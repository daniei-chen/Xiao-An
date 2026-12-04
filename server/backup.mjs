#!/usr/bin/env node
// 小岸数据库备份（v0.0.7 运维方案）—— 本轮只落盘，未部署到生产。
//
// 做什么：用 SQLite 的 VACUUM INTO 生成一致性快照（WAL 模式下 cp/rsync 热拷可能拿到
//         半写状态，或漏掉 -wal 里已提交的事务），随后对快照做 PRAGMA integrity_check，
//         并比对 users / sync_profiles / invite_codes / user_sessions 四张表的行数。
//         跑完即退，无常驻进程，不修改源库。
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
//   5 校验失败（integrity_check 未通过，或四张表行数与源库不一致）
//
// 用法：
//   node server/backup.mjs                      # 每日备份，日备保留最近 7 份
//   node server/backup.mjs --tag predeploy      # 部署前手动备份，永久保留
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
      `  默认保留：日备最近 ${DEFAULT_KEEP_DAILY} 份；带 --tag 的备份永久保留、不参与清理`,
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

/** 生成不冲突的目标文件名：同一秒重复执行时追加 -2、-3 */
function pickTargetPath(outDir, dbBase, tag) {
  const base = `${dbBase}-${timestamp()}${tag ? `-${tag}` : ''}`;
  for (let n = 1; n <= 100; n += 1) {
    const name = `${base}${n === 1 ? '' : `-${n}`}.sqlite`;
    const target = path.join(outDir, name);
    if (!fs.existsSync(target)) return target;
  }
  fail(4, `无法生成不重复的备份文件名（目录：${outDir}）`);
}

/**
 * 日备保留策略：只清理「xingce-YYYYMMDD-HHMMSS(-N)?.sqlite」形状的文件，保留最新 keep 份。
 * predeploy 等带标签的文件名多一段字母后缀，不匹配这个正则，因此永久保留。
 */
function pruneDailyBackups(outDir, dbBase, keep) {
  const pattern = new RegExp(`^${escapeRegExp(dbBase)}-\\d{8}-\\d{6}(-\\d+)?\\.sqlite$`);
  let names;
  try {
    names = fs.readdirSync(outDir);
  } catch (err) {
    log(`警告：无法读取备份目录，跳过清理（${err.message}）`);
    return { kept: 0, removed: [] };
  }

  const daily = names.filter((name) => pattern.test(name)).sort().reverse();
  const removed = [];
  for (const name of daily.slice(keep)) {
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

  // 行数基线在快照之后读：并发写入的窗口缩到「VACUUM 内部事务 → 这条 COUNT」，
  // 比先数源库再 VACUUM（窗口多出整个 VACUUM 时长）误报概率低得多。
  let sourceCounts;
  try {
    sourceCounts = countAll(source);
  } catch (err) {
    fail(5, `校验失败：读取源库行数出错（${err.message}）`);
  }

  let fileSize = 0;
  try {
    fileSize = fs.statSync(target).size;
  } catch {
    fail(5, `校验失败：快照文件写入后不可见：${target}`);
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
    fail(5, `校验失败：快照无法以只读方式打开（${err.message}）`);
  }

  let integrityRows;
  try {
    integrityRows = snapshot
      .prepare('PRAGMA integrity_check')
      .all()
      .map((row) => String(Object.values(row)[0]));
  } catch (err) {
    fail(5, `校验失败：快照 integrity_check 执行出错（${err.message}）`);
  }
  if (integrityRows.length !== 1 || integrityRows[0] !== 'ok') {
    const detail = integrityRows.slice(0, 5).join('；').slice(0, 500);
    fail(5, `校验失败：快照 integrity_check 未通过（${detail}）`);
  }

  let snapshotCounts;
  try {
    snapshotCounts = countAll(snapshot);
  } catch (err) {
    fail(5, `校验失败：快照缺少核心表或无法计数（${err.message}）`);
  }

  let dataVersionAfter = dataVersionBefore;
  try {
    dataVersionAfter = Number(source.prepare('PRAGMA data_version').get().data_version);
  } catch {
    // 读不到就按「没变化」处理，只影响提示文案
  }
  const mismatched = TABLES.filter((table) => snapshotCounts[table] !== sourceCounts[table]);
  if (mismatched.length > 0) {
    const detail = mismatched
      .map((table) => `${table} 源库 ${sourceCounts[table]} / 快照 ${snapshotCounts[table]}`)
      .join('；');
    const concurrencyHint =
      dataVersionAfter !== dataVersionBefore
        ? '；备份期间源库有写入提交，可能是并发写入导致，请重跑一次'
        : '';
    fail(5, `校验失败：快照行数与源库不一致（${detail}）${concurrencyHint}`);
  }

  const countsText = TABLES.map((table) => `${table}=${snapshotCounts[table]}`).join(' ');
  log(`备份完成：${target}（${(fileSize / 1024).toFixed(1)} KB）`);
  log(`校验通过：integrity_check=ok ${countsText}`);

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
