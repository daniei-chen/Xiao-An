#!/usr/bin/env node
// 小岸数据库备份（v0.0.7 运维方案）—— 本轮只落盘，未部署到生产。
//
// 做什么：用 SQLite 的 VACUUM INTO 生成一致性快照（WAL 模式下 cp/rsync 热拷可能拿到
//         半写状态，或漏掉 -wal 里已提交的事务），随后对快照做 PRAGMA integrity_check，
//         并校验 users / sync_profiles / invite_codes / user_sessions 四张核心表都在快照里。
//         行数只和「备份开始时的源库基线」做提示性对比（并发写不判失败，见 main 内说明）。
//         跑完即退，无常驻进程，不修改源库。
//
// 命名规则（日备与标签备份必须互不重叠，否则标签备份会被日备清理误删）：
//   日备：      xingce-daily-YYYYMMDD-HHMMSS.sqlite      ← 参与保留策略
//   标签备份：  xingce-<tag>-YYYYMMDD-HHMMSS.sqlite      ← 永久保留，不参与清理
//   （<tag> 只允许字母/数字/下划线/短横线，且不能是纯数字、不能是 daily——
//     旧命名把 tag 追加在时间戳后面，`--tag 2` 会产出 xingce-<ts>-2.sqlite，
//     与「同秒重跑追加 -2」的日备形状撞车而被 prune 掉。）
//
// 依赖：只用 Node 内置模块 + node:sqlite（Node 22 下属实验特性，启动会打印
//       ExperimentalWarning，属正常；Node 22 若未默认启用，需 --experimental-sqlite，
//       deploy/xiaoan-backup.service 已带该参数）。
//
// 退出码：
//   0 成功
//   1 未预期异常 / 当前 Node 加载不了 node:sqlite
//   2 参数错误
//   3 源库不可读（不存在、无权限、不是有效的 SQLite 文件）
//   4 快照失败（备份目录不可写、磁盘满、VACUUM INTO 报错）
//   5 校验失败（integrity_check 未通过、快照缺少核心表，或快照全库 0 行）
//
// 用法：
//   node server/backup.mjs                      # 每日备份，日备（xingce-daily-*）保留最近 7 份
//   node server/backup.mjs --tag predeploy      # 部署前手动备份，xingce-predeploy-<ts>.sqlite 永久保留
//   node server/backup.mjs --db <path> --out-dir <dir> --keep <n>
//
// 环境变量（命令行参数优先）：
//   XIAOAN_DB          源库路径，默认 /opt/xiaoan/server/data/xingce.sqlite
//   BACKUP_DIR         备份目录，默认 /opt/xiaoan-backups
//   BACKUP_KEEP_DAILY  日备保留份数，默认 7

import fs from 'node:fs';
import path from 'node:path';

const TAG = '[xiaoan-backup]';
const TABLES = ['users', 'sync_profiles', 'invite_codes', 'user_sessions'];
const DEFAULT_DB_PATH = '/opt/xiaoan/server/data/xingce.sqlite';
const DEFAULT_BACKUP_DIR = '/opt/xiaoan-backups';
const DEFAULT_KEEP_DAILY = 7;

const log = (...parts) => console.log(TAG, ...parts);
const logError = (...parts) => console.error(TAG, ...parts);

/** 统一的失败出口：中文错误 + 约定的非零退出码 */
function fail(code, message) {
  logError(message);
  process.exit(code);
}

/**
 * 校验失败的快照必须移出「日备保留窗口」。
 *
 * 为什么：`pruneDailyBackups` 按 mtime 保留最新 keep 份日备。校验失败时快照文件已经落盘，
 * 如果留在原地，它会按 mtime 参与排序并占掉一个保留名额——keep=7 实际只剩 6 份有效备份；
 * 连续失败几次，保留窗口里就主要是坏快照，而恢复时通常取最新那份，等于备份形同虚设。
 *
 * 做法：改名为 `<原名>.failed`。
 * - 保留现场（坏快照是「为什么校验不过」的证据，直接删掉就没法排查）；
 * - `.failed` 后缀使它既不匹配日备正则（不占保留名额），也不会被当成有效备份恢复。
 *
 * VACUUM 失败路径本来就 `fs.rmSync` 删残文件（见 main 内注释「避免被误当成有效备份」），
 * 校验失败路径必须做等价的事，否则两条路径语义不一致。
 */
function quarantineSnapshot(target) {
  if (!target) return;
  const failedPath = `${target}.failed`;
  try {
    fs.renameSync(target, failedPath);
    log(`已把未通过校验的快照移出保留窗口：${path.basename(failedPath)}（保留现场，不参与日备保留与恢复）`);
  } catch (err) {
    // 改名失败（跨设备 / 权限）就退而求其次删掉：宁可丢现场，也不能让坏快照占保留名额。
    try {
      fs.rmSync(target, { force: true });
      log(`警告：无法把坏快照改名为 .failed（${err.message}），已直接删除 ${path.basename(target)}`);
    } catch (rmErr) {
      logError(`警告：坏快照既无法改名也无法删除，可能仍占用保留名额：${path.basename(target)}（${rmErr.message}）`);
    }
  }
}

/** 校验失败统一出口：先关掉仍开着的快照句柄、隔离坏快照，再按约定退出码退出。 */
function failValidation(target, message, openSnapshot) {
  // 必须先关句柄再改名：Windows 下 rename 仍被进程打开的文件会 EBUSY/EPERM
  //（Linux 没这个限制，但提前释放句柄对恢复演练也更友好）。
  if (openSnapshot) {
    try {
      openSnapshot.close();
    } catch {
      // 关闭失败不阻断隔离：后面改名失败会退化成删除并记警告
    }
  }
  quarantineSnapshot(target);
  fail(5, message);
}

function intFromEnv(name, fallback) {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isInteger(n) && n >= 1 ? n : fallback;
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** SQLite 字符串字面量：单引号翻倍，路径里出现引号也不会拼坏 SQL */
function sqlString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

/** 本地时区时间戳 YYYYMMDD-HHMMSS，与现有手工备份同构 */
function timestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  );
}

function printUsage() {
  log(
    [
      '用法：node server/backup.mjs [--tag <标签>] [--db <源库>] [--out-dir <目录>] [--keep <份数>]',
      `  默认源库：${DEFAULT_DB_PATH}`,
      `  默认目录：${DEFAULT_BACKUP_DIR}（不存在会自动创建，权限 700）`,
      `  默认保留：日备（<库名>-daily-<时间戳>.sqlite）保留最近 ${DEFAULT_KEEP_DAILY} 份`,
      '  带 --tag 的备份写成 <库名>-<tag>-<时间戳>.sqlite，永久保留、不参与清理',
      '  --tag 只允许字母/数字/下划线/短横线（不能是纯数字，也不能是 daily）',
      '  退出码：0 成功 / 1 未预期异常 / 2 参数错误 / 3 源库不可读 / 4 快照失败 / 5 校验失败',
    ].join('\n')
  );
}

function parseArgs(argv) {
  const opts = {
    db: process.env.XIAOAN_DB || DEFAULT_DB_PATH,
    outDir: process.env.BACKUP_DIR || DEFAULT_BACKUP_DIR,
    keep: intFromEnv('BACKUP_KEEP_DAILY', DEFAULT_KEEP_DAILY),
    tag: '',
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const eq = arg.indexOf('=');
    const name = eq === -1 ? arg : arg.slice(0, eq);
    const inlineValue = eq === -1 ? null : arg.slice(eq + 1);

    const takeValue = () => {
      if (inlineValue !== null) return inlineValue;
      i += 1;
      if (i >= argv.length) fail(2, `参数 ${name} 缺少取值`);
      return argv[i];
    };

    switch (name) {
      case '--db':
        opts.db = takeValue();
        break;
      case '--out-dir':
        opts.outDir = takeValue();
        break;
      case '--keep': {
        const value = takeValue();
        const n = Number.parseInt(value, 10);
        if (!Number.isInteger(n) || n < 1) fail(2, `--keep 必须是 >= 1 的整数，收到：${value}`);
        opts.keep = n;
        break;
      }
      case '--tag': {
        const value = takeValue();
        // 标签只进文件名，限制字符集避免路径穿越和奇怪文件名
        if (!/^[A-Za-z0-9_-]{1,32}$/.test(value)) {
          fail(2, `--tag 只允许字母/数字/下划线/短横线，且不超过 32 字符，收到：${value}`);
        }
        // 纯数字 tag 会和「同秒重跑追加 -2」的尾巴混淆，daily 会撞日备命名空间：
        // 两者都会被日备清理当成日备删掉，所以直接在参数层拒掉。
        if (/^\d+$/.test(value)) {
          fail(2, `--tag 不能是纯数字（会与同名冲突后缀混淆），收到：${value}`);
        }
        if (value.toLowerCase() === 'daily') {
          fail(2, '--tag 不能是 daily（日备专用前缀，会被日备清理误删）');
        }
        opts.tag = value;
        break;
      }
      case '-h':
      case '--help':
        printUsage();
        process.exit(0);
        break;
      default:
        fail(2, `未知参数：${arg}（可用：--db / --out-dir / --keep / --tag / --help）`);
    }
  }

  if (!opts.db) fail(2, '源库路径不能为空（--db 或 XIAOAN_DB）');
  if (!opts.outDir) fail(2, '备份目录不能为空（--out-dir 或 BACKUP_DIR）');

  opts.db = path.resolve(opts.db);
  opts.outDir = path.resolve(opts.outDir);
  return opts;
}

/** 源库是否存在、是否普通文件、当前用户是否可读 */
function assertSourceReadable(dbPath) {
  let stat;
  try {
    stat = fs.statSync(dbPath);
  } catch (err) {
    fail(3, `源库不可读：${dbPath}（${err.code || err.message}）`);
  }
  if (!stat.isFile()) fail(3, `源库不可读：${dbPath} 不是普通文件`);
  try {
    fs.accessSync(dbPath, fs.constants.R_OK);
  } catch (err) {
    fail(3, `源库不可读：${dbPath} 当前用户没有读权限（${err.code || err.message}）`);
  }
}

function countRows(db, table) {
  const row = db.prepare(`SELECT COUNT(*) AS n FROM "${table}"`).get();
  return Number(row.n);
}

function countAll(db) {
  const counts = {};
  for (const table of TABLES) counts[table] = countRows(db, table);
  return counts;
}

/**
 * 在一个只读事务里把四张表的行数一次读完：四张表看到的是同一个快照。
 * 只用于「基线 / 快照内部一致性」，不用于和 VACUUM 之后的行数做强相等比较
 * —— VACUUM INTO 不能跑在事务里，两次读之间必然有并发写入的窗口。
 */
function countAllInReadTransaction(db) {
  db.exec('BEGIN');
  try {
    const counts = countAll(db);
    db.exec('COMMIT');
    return counts;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // 回滚失败不覆盖原始错误
    }
    throw err;
  }
}

/**
 * 生成不冲突的目标文件名：同一秒重复执行时追加 -2、-3。
 * 日备与标签备份用互不重叠的固定形状：
 *   <库名>-daily-YYYYMMDD-HHMMSS(-N)?.sqlite      只可能是日备
 *   <库名>-<tag>-YYYYMMDD-HHMMSS(-N)?.sqlite      只可能是标签备份（tag 非纯数字、非 daily）
 * 旧命名 `<库名>-<ts>-<tag>` 会把 tag 放到时间戳后面，`--tag 2` 产出的
 * `xingce-20261205-041700-2.sqlite` 与日备冲突后缀完全同形，被清理误删。
 */
function pickTargetPath(outDir, dbBase, tag) {
  const prefix = tag ? `${dbBase}-${tag}` : `${dbBase}-daily`;
  const base = `${prefix}-${timestamp()}`;
  for (let n = 1; n <= 100; n += 1) {
    const name = `${base}${n === 1 ? '' : `-${n}`}.sqlite`;
    const target = path.join(outDir, name);
    if (!fs.existsSync(target)) return target;
  }
  fail(4, `无法生成不重复的备份文件名（目录：${outDir}）`);
}

/**
 * 日备保留策略：只清理「<库名>-daily-YYYYMMDD-HHMMSS(-N)?.sqlite」形状的文件，
 * 保留最新 keep 份。带 tag 的文件名是「<库名>-<tag>-<时间戳>.sqlite」，
 * 中间段是 tag 而不是 daily，因此永远不匹配这个正则、永久保留。
 */
function pruneDailyBackups(outDir, dbBase, keep) {
  const pattern = new RegExp(`^${escapeRegExp(dbBase)}-daily-\\d{8}-\\d{6}(-\\d+)?\\.sqlite$`);
  let names;
  try {
    names = fs.readdirSync(outDir);
  } catch (err) {
    log(`警告：无法读取备份目录，跳过清理（${err.message}）`);
    return { kept: 0, removed: [] };
  }

  // 按 mtime 降序（最新在前，同 mtime 再用文件名兜底），后面的 slice(keep) 才会
  // 删掉「最旧的」而不是「最新的」。不能只按文件名字典序：同一秒重跑会产出
  // ...-2/...-3，'.'(0x2E) 排在 '-'(0x2D) 之后，字典序会把最早那份当成最新。
  const daily = names
    .filter((name) => pattern.test(name))
    .map((name) => {
      let mtimeMs = 0;
      try {
        mtimeMs = fs.statSync(path.join(outDir, name)).mtimeMs;
      } catch {
        mtimeMs = 0;
      }
      return { name, mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name));
  const removed = [];
  for (const { name } of daily.slice(keep)) {
    try {
      fs.unlinkSync(path.join(outDir, name));
      removed.push(name);
    } catch (err) {
      log(`警告：清理旧备份失败 ${name}（${err.message}）`);
    }
  }
  return { kept: daily.length - removed.length, removed };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const tag = opts.tag;
  const dbBase = path.basename(opts.db).replace(/\.[^.]+$/, '') || 'xingce';

  let DatabaseSync;
  try {
    ({ DatabaseSync } = await import('node:sqlite'));
  } catch (err) {
    fail(
      1,
      `当前 Node（${process.version}）无法加载 node:sqlite：${err.message}\n` +
        '  Node 22 请以 --experimental-sqlite 启动（deploy/xiaoan-backup.service 已带该参数）。'
    );
  }

  assertSourceReadable(opts.db);

  let source;
  try {
    source = new DatabaseSync(opts.db, { readOnly: true });
    source.exec('PRAGMA busy_timeout = 5000;');
    // 先做一次真实读，确认它确实是可读的 SQLite 文件（open 本身不校验文件头）
    source.prepare('SELECT COUNT(*) AS n FROM sqlite_master').get();
  } catch (err) {
    fail(3, `源库不可读：无法以只读方式打开 ${opts.db}（${err.message}）`);
  }

  // 核心表不存在就没有比对基线，先明确报出来（比 VACUUM 之后才报 no such table 更清楚）
  let sourceTables;
  try {
    sourceTables = new Set(
      source
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
        .all()
        .map((row) => String(row.name))
    );
  } catch (err) {
    fail(3, `源库不可读：读取表结构失败（${err.message}）`);
  }
  const missingTables = TABLES.filter((table) => !sourceTables.has(table));
  if (missingTables.length > 0) {
    fail(5, `校验失败：源库缺少核心表（${missingTables.join('、')}），无法建立行数基线`);
  }

  let dataVersionBefore;
  try {
    dataVersionBefore = Number(source.prepare('PRAGMA data_version').get().data_version);
  } catch {
    dataVersionBefore = -1; // 只用于给并发写入加提示，取不到不影响备份
  }

  // 行数基线：VACUUM 之前在一个只读事务里把四张表一次读完（同一个快照）。
  // 只用于事后提示，不作为失败条件——见下方「为什么不再用强相等」的说明。
  let sourceCounts = null;
  try {
    sourceCounts = countAllInReadTransaction(source);
  } catch (err) {
    log(`警告：读取源库行数基线失败（${err.message}），本次跳过行数对比`);
    sourceCounts = null;
  }

  try {
    fs.mkdirSync(opts.outDir, { recursive: true, mode: 0o700 });
    if (!fs.statSync(opts.outDir).isDirectory()) {
      fail(4, `快照失败：备份路径不是目录：${opts.outDir}`);
    }
  } catch (err) {
    if (err && err.code === 'EEXIST') fail(4, `快照失败：备份路径不是目录：${opts.outDir}`);
    fail(4, `快照失败：无法创建备份目录 ${opts.outDir}（${err.message}）`);
  }

  const target = pickTargetPath(opts.outDir, dbBase, tag);
  log(`开始备份：${opts.db} -> ${target}${tag ? `（标签 ${tag}，永久保留）` : '（日备）'}`);

  try {
    // VACUUM INTO 在 SQLite 内部按读事务取一致视图，写出全新文件。
    // exec 不接受参数绑定，这里用翻倍单引号转义路径，避免拼坏 SQL。
    source.exec(`VACUUM INTO ${sqlString(target)}`);
  } catch (err) {
    try {
      fs.rmSync(target, { force: true }); // 清掉可能写了一半的残文件，避免被误当成有效备份
    } catch {
      // 清理失败不覆盖原始错误
    }
    fail(4, `快照失败：VACUUM INTO 未完成（${err.message}），源库未被修改`);
  }

  let fileSize = 0;
  try {
    fileSize = fs.statSync(target).size;
  } catch {
    failValidation(target, `校验失败：快照文件写入后不可见：${target}`);
  }
  try {
    fs.chmodSync(target, 0o600);
  } catch (err) {
    log(`警告：无法把快照权限设为 600（${err.message}），请手工 chmod 600 ${target}`);
  }

  let snapshot;
  try {
    snapshot = new DatabaseSync(target, { readOnly: true });
  } catch (err) {
    failValidation(target, `校验失败：快照无法以只读方式打开（${err.message}）`);
  }

  let integrityRows;
  try {
    integrityRows = snapshot
      .prepare('PRAGMA integrity_check')
      .all()
      .map((row) => String(Object.values(row)[0]));
  } catch (err) {
    failValidation(target, `校验失败：快照 integrity_check 执行出错（${err.message}）`, snapshot);
  }
  if (integrityRows.length !== 1 || integrityRows[0] !== 'ok') {
    const detail = integrityRows.slice(0, 5).join('；').slice(0, 500);
    failValidation(target, `校验失败：快照 integrity_check 未通过（${detail}）`, snapshot);
  }

  // 快照行数也在一个只读事务里读：快照是静态文件，这里只是让四张表看到同一个视图。
  let snapshotCounts;
  try {
    snapshotCounts = countAllInReadTransaction(snapshot);
  } catch (err) {
    failValidation(target, `校验失败：快照缺少核心表或无法计数（${err.message}）`, snapshot);
  }

  // 为什么不再用「源库行数 == 快照行数」做强判据：
  // VACUUM INTO 不能跑在事务里（SQLite 直接拒绝），所以「基线 COUNT → VACUUM → 快照 COUNT」
  // 之间必然存在并发写入窗口。合法的快照会被判失败 → prune 被跳过、timer 变红。
  // 换成不会因并发写误报的硬判据：
  //   ① 快照 integrity_check = ok（上面已判）
  //   ② 四张核心表在快照里都存在且可计数（countRows 会抛 no such table）
  //   ③ 全库四表合计 > 0（全空的快照基本等于指向了空库/坏库）
  // 单表为 0 不判失败：invite_codes 用完、user_sessions 全员登出都是合法状态。
  const invalidCounts = TABLES.filter(
    (table) => !Number.isInteger(snapshotCounts[table]) || snapshotCounts[table] < 0
  );
  if (invalidCounts.length > 0) {
    failValidation(target, `校验失败：快照行数非法（${invalidCounts.map((t) => `${t}=${snapshotCounts[t]}`).join('、')}）`, snapshot);
  }
  const totalRows = TABLES.reduce((sum, table) => sum + snapshotCounts[table], 0);
  if (totalRows <= 0) {
    failValidation(
      target,
      `校验失败：快照里四张核心表全为 0 行（${target}）。` +
        '大概率是 --db 指向了空的库文件，请确认源库路径后重跑',
      snapshot
    );
  }
  const emptyTables = TABLES.filter((table) => snapshotCounts[table] === 0);
  if (emptyTables.length > 0) {
    log(`提示：以下核心表在快照里为 0 行（合法状态，仅提示）：${emptyTables.join('、')}`);
  }

  let dataVersionAfter = dataVersionBefore;
  try {
    dataVersionAfter = Number(source.prepare('PRAGMA data_version').get().data_version);
  } catch {
    // 读不到就按「没变化」处理，只影响提示文案
  }
  if (sourceCounts) {
    const drifted = TABLES.filter((table) => snapshotCounts[table] !== sourceCounts[table]);
    if (drifted.length === 0) {
      log('校验通过：快照行数与备份开始时的源库基线一致');
    } else {
      // 只提示不失败：这是 VACUUM 期间/之后源库有提交的正常结果，快照本身是某个一致时点。
      const detail = drifted
        .map((table) => `${table} 基线 ${sourceCounts[table]} / 快照 ${snapshotCounts[table]}`)
        .join('；');
      const concurrencyHint =
        dataVersionAfter !== dataVersionBefore
          ? '备份期间源库有写入提交，属正常并发'
          : '未能观察到 data_version 变化，若持续出现请人工核对';
      log(`提示：快照与基线行数不同（${detail}）；${concurrencyHint}，不判失败`);
    }
  }

  const countsText = TABLES.map((table) => `${table}=${snapshotCounts[table]}`).join(' ');
  log(`备份完成：${target}（${(fileSize / 1024).toFixed(1)} KB）`);
  log(`校验通过：integrity_check=ok 四表齐全 ${countsText}`);

  // 关掉只读连接再清理：Windows 下删除仍被进程打开的文件会 EBUSY
  // （Linux 没这个限制，但提前释放句柄对恢复演练也更友好）。
  try {
    snapshot.close();
  } catch {
    // 关闭失败不影响备份结果
  }
  try {
    source.close();
  } catch {
    // 同上
  }

  // 日备清理与本次是否有标签无关：只清「日备形状」的文件，标签备份永远不匹配
  const { kept, removed } = pruneDailyBackups(opts.outDir, dbBase, opts.keep);
  log(
    `日备保留最近 ${opts.keep} 份${removed.length > 0 ? `，本次清理 ${removed.length} 份旧备份` : ''}` +
      `（当前 ${kept} 份）`
  );
  if (tag) log(`标签备份（${tag}）永久保留，不参与清理`);
}

try {
  await main();
} catch (err) {
  fail(1, `未预期异常：${err && err.stack ? err.stack : err}`);
}
