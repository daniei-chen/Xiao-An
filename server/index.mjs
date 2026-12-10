import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import {
  DEFAULT_PROFILE,
  POLITICAL_THEORY_CARDS,
  THEORY_PACK_VERSION,
  createEmptyPayload,
  mergeSyncPayloads,
  mergeSyncPayloadsWithStats,
} from '../packages/core/dist/esm/index.js';

let DatabaseSync = null;
try {
  const sqliteMod = await import('node:sqlite');
  DatabaseSync = sqliteMod.DatabaseSync;
} catch {
  DatabaseSync = null;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const defaultWebDist = path.join(rootDir, 'apps', 'web', 'dist');
const defaultPortalDir = path.join(__dirname, 'portal');
const defaultReleasesDir = path.join(rootDir, 'releases');
const defaultReleasesManifest = path.join(__dirname, 'releases.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.apk': 'application/vnd.android.package-archive',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'text/xml; charset=utf-8',
};

const shaCache = new Map();
const shaCacheStats = { hits: 0, misses: 0, fresh: 0 };

// 缓存命中统计：只用于诊断与测试（证明 /api/release 真的走了缓存而不是每次重算）。
export function getShaCacheStats() {
  return { ...shaCacheStats, size: shaCache.size };
}

// 缓存键必须包含 ctimeMs：`cp -p` / `rsync -a` 会保留 mtime，新包字节数相同时
// 旧的 size+mtime 键会命中旧 hash，把上一个包的 SHA 发出去 → 客户端校验失败拒装，
// 而服务端日志一切正常。ctimeMs 无法被 utimes/cp -p 伪造，能挡住这条路径。
// options.fresh=true 时跳过缓存直接重算——只留给显式对账（/api/release?reconcile=1，
// 需管理凭据）：APK 5MB+ 时每次同步读盘 + SHA256 要 10–25ms，公开端点扛不住刷。
function getFileSha256(filePath, stat, options = {}) {
  const key = `${filePath}:${stat.size}:${stat.mtimeMs}:${stat.ctimeMs}`;
  if (!options.fresh) {
    const cached = shaCache.get(key);
    if (cached) {
      shaCacheStats.hits += 1;
      return cached;
    }
    shaCacheStats.misses += 1;
  } else {
    shaCacheStats.fresh += 1;
  }
  const hash = crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
  if (shaCache.size > 16) shaCache.clear();
  shaCache.set(key, hash);
  return hash;
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// 读不到（或读坏）发布清单时返回 null，由调用方决定降级方式。
// 以前这里返回一份编造的 2.2.0-beta.1 / versionCode 7 清单，会把一个根本不存在的
// 版本发给客户端，客户端拿着假版本号永远检测不到更新。
function readReleaseManifest(manifestPath) {
  try {
    if (!fs.existsSync(manifestPath)) return null;
    const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || !parsed.latest) return null;
    return parsed;
  } catch {
    return null;
  }
}

// 严格模式（RELEASE_STRICT=1）：只认清单里点名的那个 APK，绝不按 mtime 猜。
// 非严格模式（默认）保留历史行为：清单点名的文件不在时，取 releases/ 里 mtime 最新的 APK。
function resolveLatestApk(releasesDir, manifest, strictMode = false) {
  const declaredName = manifest?.latest?.filename;
  if (declaredName) {
    const declaredPath = path.join(releasesDir, declaredName);
    if (fs.existsSync(declaredPath) && fs.statSync(declaredPath).isFile()) {
      return {
        filename: declaredName,
        fullPath: declaredPath,
        stat: fs.statSync(declaredPath),
      };
    }
  }
  if (strictMode) return null;
  if (!fs.existsSync(releasesDir)) return null;
  const apks = fs
    .readdirSync(releasesDir)
    .filter((f) => f.toLowerCase().endsWith('.apk'))
    .map((f) => {
      const fullPath = path.join(releasesDir, f);
      return { filename: f, fullPath, stat: fs.statSync(fullPath) };
    })
    .filter((x) => x.stat.isFile())
    .sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs);
  return apks[0] ?? null;
}

function extractVersionFromFilename(filename, fallback) {
  const stem = String(filename || '').replace(/\.apk$/i, '');
  const m = stem.match(/v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?)/i);
  return m ? m[1] : fallback;
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, salt, expectedHash) {
  if (!salt || !expectedHash) return false;
  try {
    const derived = crypto.scryptSync(String(password), String(salt), 64);
    const expected = Buffer.from(String(expectedHash), 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

// ===== 内测邀请码：8 位，去掉易混字符 0/O/1/I/L，展示与存储格式为 XXXX-XXXX =====
const INVITE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function normalizeInviteCode(raw) {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (cleaned.length !== 8) return null;
  return `${cleaned.slice(0, 4)}-${cleaned.slice(4)}`;
}

function generateInviteCode() {
  let out = '';
  while (out.length < 8) {
    const byte = crypto.randomInt(0, 256);
    if (byte >= 248) continue; // 31 * 8 = 248，丢弃尾部避免取模偏差
    out += INVITE_ALPHABET[byte % INVITE_ALPHABET.length];
  }
  return `${out.slice(0, 4)}-${out.slice(4)}`;
}

function sanitizeUsername(raw) {
  const cleaned = String(raw || '').trim().toLowerCase();
  if (!/^[a-z0-9_]{3,24}$/.test(cleaned)) return null;
  return cleaned;
}

function sanitizeNickname(raw, fallback = DEFAULT_PROFILE.nickname) {
  const cleaned = String(raw ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 24);
  return cleaned || fallback;
}

function sanitizeAvatarUrl(raw) {
  if (raw == null || raw === '') return undefined;
  const str = String(raw).trim();
  if (!str) return undefined;
  if (str.length > 360 * 1024) return null; // invalid: too large
  if (/^https?:\/\/[^\s]{4,1024}$/i.test(str)) return str;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(str)) return str;
  return null;
}

function sanitizeAvatarPreset(raw) {
  const allowed = ['bear-default', 'bear-scholar', 'bear-calm', 'bear-spark', 'bear-night', 'bear-lotus'];
  const s = String(raw || '').trim();
  return allowed.includes(s) ? s : 'bear-default';
}

function publicUserView(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username || undefined,
    nickname: row.nickname || DEFAULT_PROFILE.nickname,
    avatarUrl: row.avatar_url || undefined,
    avatarPreset: row.avatar_preset || 'bear-default',
    authProvider: row.auth_provider || 'account',
    wechatBound: Boolean(row.wechat_openid),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getLocalDayKey(nowMs = Date.now()) {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const start = new Date(y, d.getMonth(), d.getDate()).getTime();
  return { dayKey: `${y}-${m}-${day}`, startOfToday: start };
}

function normalizeAnnouncement(raw) {
  const title = String(raw?.title || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 60);
  const body = String(raw?.body || '').replace(/[\r]+/g, '').trim().slice(0, 240);
  const enabled = Boolean(raw?.enabled) && Boolean(title || body);
  return {
    title: enabled ? title : String(raw?.title || '').trim().slice(0, 60),
    body: enabled ? body : String(raw?.body || '').trim().slice(0, 240),
    enabled,
    updatedAt: raw?.updatedAt ? Number(raw.updatedAt) : null,
    updatedBy: raw?.updatedBy ? String(raw.updatedBy).slice(0, 40) : null,
  };
}

function summarizeUserStudyToday(payload, startOfToday) {
  const sessions = Array.isArray(payload?.focusSessions) ? payload.focusSessions : [];
  const records = Array.isArray(payload?.records) ? payload.records : [];
  let focusSeconds = 0;
  let lastActiveAt = Number(payload?.updatedAt || 0) || 0;
  for (const s of sessions) {
    if (!s || typeof s !== 'object') continue;
    const ts = Number(s.timestamp || 0);
    if (ts > lastActiveAt) lastActiveAt = ts;
    if (ts >= startOfToday && Number.isFinite(Number(s.actualSeconds)) && Number(s.actualSeconds) > 0) {
      focusSeconds += Number(s.actualSeconds);
    }
  }
  let questionsToday = 0;
  for (const r of records) {
    if (!r || typeof r !== 'object') continue;
    const ts = Number(r.timestamp || 0);
    if (ts > lastActiveAt) lastActiveAt = ts;
    if (ts >= startOfToday && Number.isFinite(Number(r.totalCount)) && Number(r.totalCount) > 0) {
      questionsToday += Math.trunc(Number(r.totalCount));
    }
  }
  const focusMinutes = focusSeconds > 0 ? Math.max(1, Math.round(focusSeconds / 60)) : 0;
  return {
    focusMinutes,
    questionsToday,
    checkedIn: focusMinutes > 0 || questionsToday > 0,
    lastActiveAt,
  };
}

function buildUserDetailSummary(userRow, payload, syncAt, syncBytes) {
  const records = Array.isArray(payload?.records) ? payload.records : [];
  const mistakes = Array.isArray(payload?.mistakes) ? payload.mistakes : [];
  const focusSessions = Array.isArray(payload?.focusSessions) ? payload.focusSessions : [];
  const planTodos = Array.isArray(payload?.planTodos) ? payload.planTodos.filter((t) => !t?.deleted) : [];
  const mockExams = Array.isArray(payload?.mockExams) ? payload.mockExams : [];
  const totalQuestions = records.reduce((sum, r) => sum + Math.max(0, Number(r?.totalCount || 0)), 0);
  const focusSecondsTotal = focusSessions.reduce((sum, s) => sum + Math.max(0, Number(s?.actualSeconds || 0)), 0);
  const masteredMistakesCount = mistakes.filter((m) => Boolean(m?.mastered)).length;
  const planDoneCount = planTodos.filter((t) => Boolean(t?.done)).length;

  const recentPool = [];
  for (const r of records) {
    if (!r) continue;
    recentPool.push({
      kind: 'practice',
      label: String(r.subType || r.category || '专项练习'),
      meta: `${Math.max(0, Number(r.correctCount || 0))}/${Math.max(0, Number(r.totalCount || 0))} 题`,
      timestamp: Number(r.timestamp || 0),
    });
  }
  for (const s of focusSessions) {
    if (!s) continue;
    recentPool.push({
      kind: 'focus',
      label: String(s.label || '专注计时'),
      meta: `${Math.max(1, Math.round(Number(s.actualSeconds || 0) / 60))} 分钟`,
      timestamp: Number(s.timestamp || 0),
    });
  }
  recentPool.sort((a, b) => b.timestamp - a.timestamp);

  return {
    id: userRow.id,
    username: userRow.username ?? undefined,
    nickname: userRow.nickname || DEFAULT_PROFILE.nickname,
    authProvider: userRow.auth_provider || 'account',
    inviteCode: userRow.invite_code ?? undefined,
    compliant: Boolean(userRow.compliant),
    createdAt: userRow.created_at,
    updatedAt: userRow.updated_at,
    syncedAt: syncAt ?? null,
    syncBytes: Number(syncBytes || 0),
    lastAppVersion: userRow.last_app_version ?? null,
    lastVersionCode: userRow.last_version_code ?? null,
    lastSeenAt: userRow.last_seen_at ?? null,
    stats: {
      recordsCount: records.length,
      totalQuestions,
      mistakesCount: mistakes.length,
      masteredMistakesCount,
      focusSessionsCount: focusSessions.length,
      focusMinutesTotal: Math.round(focusSecondsTotal / 60),
      planTodosCount: planTodos.length,
      planDoneCount,
      mockExamsCount: mockExams.length,
    },
    recentActivities: recentPool.slice(0, 5),
  };
}

function createProfileStore(dataDir, dbPath, storeEngine) {
  fs.mkdirSync(dataDir, { recursive: true });
  const SESSION_TTL_MS = 30 * 24 * 3600_000;
  // 滑动续期：会话剩余寿命不足 15 天时，在下次使用时顺手延到 30 天（token 不变）。
  // 旧行为是「30 天到期即删行并返回 null」，用户表现为第 31 天被静默登出，且提示写在「我的」页。
  const SESSION_RENEW_THRESHOLD_MS = 15 * 24 * 3600_000;
  // ===== 存储引擎钉死（v0.0.7 S1）=====
  // 旧行为是 `if (DatabaseSync)`——问的是「能不能用 sqlite」，而不是「数据在哪」。
  // 一旦 Node 升级/降级导致 node:sqlite 不可用，服务会静默切到 JSON 引擎，
  // 表现为「云端数据凭空清零」（SQLite 里的档案一个都读不到）。
  // 现在三层判定：① 显式 storeEngine / XIAOAN_STORE（对「原始值」做白名单校验，非法即拒启动；
  // 两者都给了又不一致也拒启动，避免「以为钉的是 sqlite，实际跑的是 json」）；
  // ② data/engine.marker 存在就以它为准（marker=json 时即使有 node:sqlite 也用 json）；
  // ③ 都没有才按可用性判定，并原子写一次 marker（只写一次，显式指定时绝不写）。
  const rawEngineOption =
    storeEngine === undefined || storeEngine === null ? '' : String(storeEngine).trim();
  const rawEngineFromEnv = String(process.env.XIAOAN_STORE ?? '').trim();
  // 白名单校验必须发生在「过滤」之前：旧写法先过滤成 null 再判断非法，条件恒为假，
  // 于是 storeEngine: 'mysql' / XIAOAN_STORE=sqlite2 会静默降级为按可用性判定——
  // 云上一旦 node:sqlite 缺失就悄悄切 JSON，表现为数据凭空清零。
  for (const [source, raw] of [
    ['storeEngine', rawEngineOption],
    ['XIAOAN_STORE', rawEngineFromEnv],
  ]) {
    if (raw && raw !== 'sqlite' && raw !== 'json') {
      console.error(`[xiaoan-server] ${source} 只能是 sqlite 或 json，收到：${raw}`);
      process.exit(78);
    }
  }
  if (rawEngineOption && rawEngineFromEnv && rawEngineOption !== rawEngineFromEnv) {
    console.error(
      `[xiaoan-server] 存储引擎配置冲突：storeEngine=${rawEngineOption} 但 XIAOAN_STORE=${rawEngineFromEnv}。` +
        '两者必须一致，拒绝启动以免读写到错误的存储。'
    );
    process.exit(78);
  }
  const explicitEngine = rawEngineOption || rawEngineFromEnv || null;
  const markerPath = path.join(dataDir, 'engine.marker');
  let markerEngine = null;
  // 只有 ENOENT（文件确实不存在）才允许「按可用性判定 + 写 marker」。
  // 权限 / IO 错误 / JSON 损坏一律拒启动：静默当不存在会重写 marker，
  // 把 sqlite 库当 json 用，云端看起来就是「数据被清空」。
  try {
    const rawMarker = fs.readFileSync(markerPath, 'utf8');
    let parsed;
    try {
      parsed = JSON.parse(rawMarker);
    } catch (err) {
      console.error(
        `[xiaoan-server] ${markerPath} 存在但不是合法 JSON（${err.message}），拒绝启动。` +
          '请人工确认数据实际在 sqlite 还是 json 文件里，修正或删除 marker 后再启动。'
      );
      process.exit(78);
    }
    if (!parsed || (parsed.engine !== 'sqlite' && parsed.engine !== 'json')) {
      console.error(
        `[xiaoan-server] ${markerPath} 内容非法（engine=${JSON.stringify(parsed?.engine)}），拒绝启动。` +
          '请人工确认数据实际在 sqlite 还是 json 文件里，修正或删除 marker 后再启动。'
      );
      process.exit(78);
    }
    markerEngine = parsed.engine;
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      markerEngine = null;
    } else {
      console.error(
        `[xiaoan-server] ${markerPath} 存在但读不出来（${err.code || err.message}），拒绝启动。` +
          '引擎不明时静默降级会读写错存储，导致云端数据看起来被清空。'
      );
      process.exit(78);
    }
  }
  if (explicitEngine && markerEngine && explicitEngine !== markerEngine) {
    console.error(
      `[xiaoan-server] 显式指定的引擎（${explicitEngine}）与 ${markerPath}（${markerEngine}）不一致，拒绝启动。` +
        '确认数据实际在哪套存储后：要么改回正确引擎，要么删除 marker 再启动。'
    );
    process.exit(78);
  }
  const useSqlite = explicitEngine ? explicitEngine === 'sqlite' : markerEngine ? markerEngine === 'sqlite' : Boolean(DatabaseSync);
  if (useSqlite && !DatabaseSync) {
    console.error(
      `[xiaoan-server] 需要 sqlite 引擎但当前 Node（${process.version}）没有 node:sqlite。` +
        '为避免静默切到 JSON 引擎导致云端数据看起来被清空，服务拒绝启动。' +
        '请装回带 node:sqlite 的 Node，或确认数据确实在 JSON 文件里后删除 data/engine.marker。'
    );
    process.exit(78);
  }
  if (!explicitEngine && !markerEngine) {
    try {
      fs.writeFileSync(
        `${markerPath}.tmp`,
        JSON.stringify({ engine: useSqlite ? 'sqlite' : 'json', createdAt: Date.now(), node: process.version }),
        'utf8'
      );
      fs.renameSync(`${markerPath}.tmp`, markerPath);
    } catch {
      // marker 写不进去不影响本次启动；下次仍按可用性判定
    }
  }
  if (useSqlite) {
    const db = new DatabaseSync(dbPath);
    // WAL + busy_timeout：读不再阻塞写，并发写会等待而不是直接抛 SQLITE_BUSY；
    // synchronous=NORMAL 是 WAL 的标准搭配（断电最多丢最后一条事务，不会损坏库文件）。
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA busy_timeout = 5000;');
    db.exec('PRAGMA synchronous = NORMAL;');
    db.exec(`
      CREATE TABLE IF NOT EXISTS sync_profiles (
        sync_key TEXT PRIMARY KEY,
        payload_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS feedback_entries (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        target_id TEXT,
        target_title TEXT,
        message TEXT NOT NULL,
        app_version TEXT,
        version_code INTEGER,
        status TEXT NOT NULL DEFAULT 'open',
        admin_note TEXT,
        handled_at INTEGER,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE,
        password_hash TEXT,
        password_salt TEXT,
        nickname TEXT NOT NULL,
        avatar_url TEXT,
        avatar_preset TEXT,
        auth_provider TEXT NOT NULL DEFAULT 'account',
        wechat_openid TEXT UNIQUE,
        compliant INTEGER NOT NULL DEFAULT 0,
        last_app_version TEXT,
        last_version_code INTEGER,
        last_seen_at INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS user_sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS invite_codes (
        code TEXT PRIMARY KEY,
        max_uses INTEGER NOT NULL DEFAULT 1,
        used_count INTEGER NOT NULL DEFAULT 0,
        note TEXT,
        expires_at INTEGER,
        disabled INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS study_cheers (
        id TEXT PRIMARY KEY,
        day_key TEXT NOT NULL,
        from_user_id TEXT NOT NULL,
        to_user_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        UNIQUE(day_key, from_user_id, to_user_id)
      );
      CREATE TABLE IF NOT EXISTS admin_audit_logs (
        id TEXT PRIMARY KEY,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        target TEXT,
        detail TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sync_snapshots (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        label TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        payload_json TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_sync_snapshots_user ON sync_snapshots(user_id, created_at DESC);
    `);
    // 旧库升级：补列（已存在则忽略）
    for (const ddl of [
      'ALTER TABLE users ADD COLUMN invite_code TEXT;',
      'ALTER TABLE users ADD COLUMN compliant INTEGER NOT NULL DEFAULT 0;',
      'ALTER TABLE users ADD COLUMN last_app_version TEXT;',
      'ALTER TABLE users ADD COLUMN last_version_code INTEGER;',
      'ALTER TABLE users ADD COLUMN last_seen_at INTEGER;',
      "ALTER TABLE feedback_entries ADD COLUMN status TEXT NOT NULL DEFAULT 'open';",
      'ALTER TABLE feedback_entries ADD COLUMN admin_note TEXT;',
      'ALTER TABLE feedback_entries ADD COLUMN handled_at INTEGER;',
      'ALTER TABLE sync_snapshots ADD COLUMN note TEXT;',
    ]) {
      try {
        db.exec(ddl);
      } catch {
        // column already exists
      }
    }
    // ===== 合规标记：一次性回填（v0.0.7 修复）=====
    // v0.0.6 这里每次启动都跑 `UPDATE users SET compliant = 1 WHERE compliant = 0`，
    // 会把管理员在后台「取消合规」的结果在重启后重新置 1，等于手动取消无效。
    // 现在加两条限制：
    //   ① 只补「邀请码制度上线前」的老账号（invite_code IS NULL）；凭邀请码注册的账号由注册路由直接写 compliant=1。
    //   ② 整段回填只执行一次，用 meta 表记标记 —— 只做 ① 不够：老账号正是 invite_code IS NULL 的那一批，
    //      它们被管理员手动取消后再重启，翻回旧条件仍然会被重新置 1。② 才是真正修掉「重启即还原」的那一条。
    db.exec('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);');
    const COMPLIANT_BACKFILL_KEY = 'migration:compliant_backfill_v1';
    const backfillMark = db.prepare('SELECT value FROM meta WHERE key = ?').get(COMPLIANT_BACKFILL_KEY);
    if (!backfillMark) {
      db.exec('UPDATE users SET compliant = 1 WHERE invite_code IS NULL AND compliant = 0;');
      db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)').run(
        COMPLIANT_BACKFILL_KEY,
        String(Date.now())
      );
    }
    const selectStmt = db.prepare('SELECT payload_json, updated_at FROM sync_profiles WHERE sync_key = ?');
    const upsertStmt = db.prepare(`
      INSERT INTO sync_profiles (sync_key, payload_json, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(sync_key) DO UPDATE SET
        payload_json = excluded.payload_json,
        updated_at = excluded.updated_at
    `);
    const countStmt = db.prepare('SELECT COUNT(*) as total FROM sync_profiles');
    const insertFeedbackStmt = db.prepare(`
      INSERT INTO feedback_entries (id, kind, target_id, target_title, message, app_version, version_code, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const countFeedbackStmt = db.prepare('SELECT COUNT(*) as total FROM feedback_entries');
    const listFeedbackStmt = db.prepare(
      'SELECT * FROM feedback_entries ORDER BY created_at DESC, rowid DESC LIMIT ?'
    );
    const selectUserByUsernameStmt = db.prepare('SELECT * FROM users WHERE username = ?');
    const selectUserByIdStmt = db.prepare('SELECT * FROM users WHERE id = ?');
    const selectUserByWechatStmt = db.prepare('SELECT * FROM users WHERE wechat_openid = ?');
    const countUsersStmt = db.prepare('SELECT COUNT(*) as total FROM users');
    const insertUserStmt = db.prepare(`
      INSERT INTO users (id, username, password_hash, password_salt, nickname, avatar_url, avatar_preset, auth_provider, wechat_openid, invite_code, compliant, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const updateUserProfileStmt = db.prepare(`
      UPDATE users SET nickname = ?, avatar_url = ?, avatar_preset = ?, updated_at = ? WHERE id = ?
    `);
    const updateUserClientVersionStmt = db.prepare(`
      UPDATE users
      SET last_app_version = COALESCE(?, last_app_version),
          last_version_code = COALESCE(?, last_version_code),
          last_seen_at = ?
      WHERE id = ?
    `);
    const updateUserPasswordStmt = db.prepare(`
      UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?
    `);
    const insertSessionStmt = db.prepare(`
      INSERT INTO user_sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)
    `);
    const selectSessionStmt = db.prepare('SELECT user_id, expires_at FROM user_sessions WHERE token_hash = ?');
    const deleteSessionStmt = db.prepare('DELETE FROM user_sessions WHERE token_hash = ?');
    const renewSessionStmt = db.prepare('UPDATE user_sessions SET expires_at = ? WHERE token_hash = ?');
    const pruneSessionsStmt = db.prepare('DELETE FROM user_sessions WHERE expires_at < ?');
    // ===== 内测邀请码 & 账号注销 =====
    const selectInviteStmt = db.prepare('SELECT * FROM invite_codes WHERE code = ?');
    const consumeInviteStmt = db.prepare(`
      UPDATE invite_codes
      SET used_count = used_count + 1
      WHERE code = ? AND disabled = 0 AND used_count < max_uses
        AND (expires_at IS NULL OR expires_at > ?)
    `);
    const listInvitesStmt = db.prepare('SELECT * FROM invite_codes ORDER BY created_at DESC LIMIT ?');
    const insertInviteStmt = db.prepare(`
      INSERT INTO invite_codes (code, max_uses, used_count, note, expires_at, disabled, created_at)
      VALUES (?, ?, 0, ?, ?, 0, ?)
    `);
    const disableInviteStmt = db.prepare('UPDATE invite_codes SET disabled = ? WHERE code = ?');
    const listUsersStmt = db.prepare(
      'SELECT id, username, nickname, auth_provider, invite_code, created_at, updated_at FROM users ORDER BY created_at DESC LIMIT ?'
    );
    const deleteUserStmt = db.prepare('DELETE FROM users WHERE id = ?');
    const deleteUserSessionsStmt = db.prepare('DELETE FROM user_sessions WHERE user_id = ?');
    const deleteUserPayloadStmt = db.prepare('DELETE FROM sync_profiles WHERE sync_key = ?');
    const insertSnapshotStmt = db.prepare(`
      INSERT INTO sync_snapshots (id, user_id, label, size_bytes, payload_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const listSnapshotsStmt = db.prepare(`
      SELECT id, user_id, label, note, size_bytes, payload_json, created_at
      FROM sync_snapshots WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?
    `);
    const getSnapshotStmt = db.prepare(
      'SELECT id, user_id, label, note, size_bytes, payload_json, created_at FROM sync_snapshots WHERE id = ? AND user_id = ?'
    );
    const updateSnapshotNoteStmt = db.prepare(
      'UPDATE sync_snapshots SET note = ? WHERE id = ? AND user_id = ?'
    );
    const deleteSnapshotByIdStmt = db.prepare('DELETE FROM sync_snapshots WHERE id = ?');
    const deleteUserSnapshotsStmt = db.prepare('DELETE FROM sync_snapshots WHERE user_id = ?');
    // ===== 管理后台：用户（含云端数据概况）、反馈处理、统计 =====
    const listUsersAdminStmt = db.prepare(`
      SELECT u.id, u.username, u.nickname, u.auth_provider, u.invite_code, u.compliant,
             u.created_at, u.updated_at,
             p.updated_at AS sync_at, length(p.payload_json) AS sync_bytes
      FROM users u
      LEFT JOIN sync_profiles p ON p.sync_key = ('user:' || u.id)
      ORDER BY u.created_at DESC
      LIMIT ?
    `);
    const setUserCompliantStmt = db.prepare('UPDATE users SET compliant = ?, updated_at = ? WHERE id = ?');
    const listFeedbackAdminStmt = db.prepare(
      'SELECT * FROM feedback_entries ORDER BY created_at DESC, rowid DESC LIMIT ?'
    );
    const updateFeedbackStmt = db.prepare(
      'UPDATE feedback_entries SET status = ?, admin_note = ?, handled_at = ? WHERE id = ?'
    );
    const selectMetaStmt = db.prepare('SELECT value FROM meta WHERE key = ?');
    const upsertMetaStmt = db.prepare(`
      INSERT INTO meta (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `);
    const insertCheerStmt = db.prepare(`
      INSERT OR IGNORE INTO study_cheers (id, day_key, from_user_id, to_user_id, created_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    const listCheersByDayStmt = db.prepare(
      'SELECT from_user_id, to_user_id FROM study_cheers WHERE day_key = ?'
    );
    const countCheersForTargetStmt = db.prepare(
      'SELECT COUNT(*) AS total FROM study_cheers WHERE day_key = ? AND to_user_id = ?'
    );
    const insertAuditLogStmt = db.prepare(`
      INSERT INTO admin_audit_logs (id, actor, action, target, detail, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const listAuditLogsStmt = db.prepare(
      'SELECT * FROM admin_audit_logs ORDER BY created_at DESC, rowid DESC LIMIT ?'
    );
    const listStudyUsersStmt = db.prepare(`
      SELECT u.id, u.nickname, u.avatar_url, u.avatar_preset, u.updated_at, u.last_seen_at,
             p.payload_json
      FROM users u
      LEFT JOIN sync_profiles p ON p.sync_key = ('user:' || u.id)
      WHERE u.compliant = 1 OR u.id = ?
      ORDER BY COALESCE(u.last_seen_at, u.updated_at) DESC
      LIMIT 40
    `);

    return {
      engine: 'sqlite',
      get(key) {
        const row = selectStmt.get(key);
        return row ? JSON.parse(row.payload_json) : null;
      },
      set(key, payload) {
        upsertStmt.run(key, JSON.stringify(payload), payload.updatedAt);
      },
      count() {
        const row = countStmt.get();
        return row ? row.total : 0;
      },
      countUsers() {
        const row = countUsersStmt.get();
        return row ? row.total : 0;
      },
      findUserByUsername(username) {
        return selectUserByUsernameStmt.get(username) ?? null;
      },
      findUserById(id) {
        return selectUserByIdStmt.get(id) ?? null;
      },
      findUserByWechatOpenId(openId) {
        return selectUserByWechatStmt.get(openId) ?? null;
      },
      createUser(user) {
        insertUserStmt.run(
          user.id,
          user.username ?? null,
          user.password_hash ?? null,
          user.password_salt ?? null,
          user.nickname,
          user.avatar_url ?? null,
          user.avatar_preset ?? 'bear-default',
          user.auth_provider ?? 'account',
          user.wechat_openid ?? null,
          user.invite_code ?? null,
          user.compliant ? 1 : 0,
          user.created_at,
          user.updated_at
        );
        return selectUserByIdStmt.get(user.id);
      },
      updateUserProfile(id, patch) {
        const cur = selectUserByIdStmt.get(id);
        if (!cur) return null;
        const nextNickname = patch.nickname !== undefined ? patch.nickname : cur.nickname;
        const nextAvatarUrl = patch.avatar_url !== undefined ? patch.avatar_url : cur.avatar_url;
        const nextAvatarPreset = patch.avatar_preset !== undefined ? patch.avatar_preset : cur.avatar_preset;
        const updatedAt = Date.now();
        updateUserProfileStmt.run(nextNickname, nextAvatarUrl ?? null, nextAvatarPreset ?? 'bear-default', updatedAt, id);
        return selectUserByIdStmt.get(id);
      },
      touchUserClientVersion(id, appVersion, versionCode, seenAt = Date.now()) {
        if (!id) return;
        updateUserClientVersionStmt.run(appVersion ?? null, versionCode ?? null, seenAt, id);
      },
      updateUserPassword(id, passwordHash, passwordSalt) {
        return Number(updateUserPasswordStmt.run(passwordHash, passwordSalt, Date.now(), id).changes) === 1;
      },
      revokeUserSessions(userId) {
        if (!userId) return;
        deleteUserSessionsStmt.run(userId);
      },
      createSession(userId) {
        const now = Date.now();
        pruneSessionsStmt.run(now);
        const token = crypto.randomBytes(32).toString('base64url');
        insertSessionStmt.run(hashToken(token), userId, now, now + SESSION_TTL_MS);
        return token;
      },
      resolveSession(token) {
        if (!token) return null;
        const h = hashToken(token);
        const row = selectSessionStmt.get(h);
        if (!row) return null;
        const now = Date.now();
        if (row.expires_at < now) {
          deleteSessionStmt.run(h);
          return null;
        }
        // 滑动续期：剩余不足 15 天就延到 30 天。只延寿命，token 不变，客户端无感。
        if (row.expires_at - now < SESSION_RENEW_THRESHOLD_MS) {
          renewSessionStmt.run(now + SESSION_TTL_MS, h);
        }
        return selectUserByIdStmt.get(row.user_id) ?? null;
      },
      revokeSession(token) {
        if (!token) return;
        deleteSessionStmt.run(hashToken(token));
      },
      addFeedback(entry) {
        insertFeedbackStmt.run(
          entry.id,
          entry.kind,
          entry.targetId ?? null,
          entry.targetTitle ?? null,
          entry.message,
          entry.appVersion ?? null,
          entry.versionCode ?? null,
          entry.createdAt
        );
      },
      countFeedback() {
        const row = countFeedbackStmt.get();
        return row ? row.total : 0;
      },
      listFeedback(limit = 50) {
        return listFeedbackStmt.all(limit).map((row) => ({
          id: row.id,
          kind: row.kind,
          targetId: row.target_id ?? undefined,
          targetTitle: row.target_title ?? undefined,
          message: row.message,
          appVersion: row.app_version ?? undefined,
          versionCode: row.version_code ?? undefined,
          createdAt: row.created_at,
        }));
      },
      findInviteCode(code) {
        return selectInviteStmt.get(code) ?? null;
      },
      consumeInviteCode(code, nowMs = Date.now()) {
        const info = consumeInviteStmt.run(code, nowMs);
        return Number(info.changes) === 1;
      },
      listInviteCodes(limit = 100) {
        return listInvitesStmt.all(limit).map((row) => ({
          code: row.code,
          maxUses: row.max_uses,
          usedCount: row.used_count,
          note: row.note ?? '',
          expiresAt: row.expires_at ?? null,
          disabled: Boolean(row.disabled),
          createdAt: row.created_at,
        }));
      },
      createInviteCode(entry) {
        insertInviteStmt.run(
          entry.code,
          entry.maxUses,
          entry.note ?? null,
          entry.expiresAt ?? null,
          entry.createdAt
        );
        return selectInviteStmt.get(entry.code) ?? null;
      },
      setInviteCodeDisabled(code, disabled) {
        return Number(disableInviteStmt.run(disabled ? 1 : 0, code).changes) === 1;
      },
      listUsers(limit = 100) {
        return listUsersStmt.all(limit).map((row) => ({
          id: row.id,
          username: row.username ?? undefined,
          nickname: row.nickname,
          authProvider: row.auth_provider,
          inviteCode: row.invite_code ?? undefined,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        }));
      },
      deleteUser(userId) {
        deleteUserSessionsStmt.run(userId);
        deleteUserPayloadStmt.run(`user:${userId}`);
        deleteUserSnapshotsStmt.run(userId);
        return Number(deleteUserStmt.run(userId).changes) === 1;
      },
      saveSyncSnapshot(userId, label, payloadObj) {
        const serialized = JSON.stringify(payloadObj);
        const id = `snap_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
        const createdAt = Date.now();
        const sizeBytes = Buffer.byteLength(serialized, 'utf8');
        insertSnapshotStmt.run(id, userId, String(label || '云端备份').slice(0, 64), sizeBytes, serialized, createdAt);
        const all = listSnapshotsStmt.all(userId, 50);
        for (const extra of all.slice(5)) {
          deleteSnapshotByIdStmt.run(extra.id);
        }
        return {
          id,
          label: String(label || '云端备份').slice(0, 64),
          note: '',
          sizeBytes,
          createdAt,
          recordCount: Array.isArray(payloadObj?.records) ? payloadObj.records.length : 0,
          mistakeCount: Array.isArray(payloadObj?.mistakes) ? payloadObj.mistakes.length : 0,
        };
      },
      listSyncSnapshots(userId, limit = 10) {
        return listSnapshotsStmt.all(userId, Math.min(20, Math.max(1, Number(limit) || 10))).map((row) => {
          let recordCount = 0;
          let mistakeCount = 0;
          try {
            const p = JSON.parse(row.payload_json);
            recordCount = Array.isArray(p?.records) ? p.records.length : 0;
            mistakeCount = Array.isArray(p?.mistakes) ? p.mistakes.length : 0;
          } catch {
            // ignore parse error
          }
          return {
            id: row.id,
            label: row.label,
            note: row.note || '',
            sizeBytes: row.size_bytes,
            createdAt: row.created_at,
            recordCount,
            mistakeCount,
          };
        });
      },
      getSyncSnapshot(userId, snapshotId) {
        const row = getSnapshotStmt.get(snapshotId, userId);
        if (!row) return null;
        try {
          return {
            id: row.id,
            label: row.label,
            note: row.note || '',
            sizeBytes: row.size_bytes,
            createdAt: row.created_at,
            payload: JSON.parse(row.payload_json),
          };
        } catch {
          return null;
        }
      },
      updateSyncSnapshotNote(userId, snapshotId, note) {
        const clean = String(note ?? '').trim().slice(0, 120);
        return Number(updateSnapshotNoteStmt.run(clean, snapshotId, userId).changes) === 1;
      },
      getUserSyncStats(userId) {
        const prof = db
          .prepare('SELECT updated_at, length(payload_json) AS bytes FROM sync_profiles WHERE sync_key = ?')
          .get(`user:${userId}`);
        const snapRow = db
          .prepare('SELECT COUNT(*) AS cnt, COALESCE(SUM(size_bytes), 0) AS bytes FROM sync_snapshots WHERE user_id = ?')
          .get(userId);
        return {
          profileBytes: Number(prof?.bytes || 0),
          updatedAt: prof?.updated_at ?? null,
          snapshotCount: Number(snapRow?.cnt || 0),
          snapshotBytes: Number(snapRow?.bytes || 0),
          maxSnapshots: 5,
        };
      },
      listUsersAdmin(limit = 200) {
        return listUsersAdminStmt.all(limit).map((row) => ({
          id: row.id,
          username: row.username ?? undefined,
          nickname: row.nickname,
          authProvider: row.auth_provider,
          inviteCode: row.invite_code ?? undefined,
          compliant: Boolean(row.compliant),
          createdAt: row.created_at,
          updatedAt: row.updated_at,
          syncedAt: row.sync_at ?? null,
          syncBytes: Number(row.sync_bytes ?? 0),
        }));
      },
      setUserCompliant(userId, compliant) {
        return Number(setUserCompliantStmt.run(compliant ? 1 : 0, Date.now(), userId).changes) === 1;
      },
      listFeedbackAdmin(limit = 200) {
        return listFeedbackAdminStmt.all(limit).map((row) => ({
          id: row.id,
          kind: row.kind,
          targetId: row.target_id ?? undefined,
          targetTitle: row.target_title ?? undefined,
          message: row.message,
          appVersion: row.app_version ?? undefined,
          versionCode: row.version_code ?? undefined,
          status: row.status || 'open',
          adminNote: row.admin_note ?? '',
          handledAt: row.handled_at ?? null,
          createdAt: row.created_at,
        }));
      },
      updateFeedback(id, patch) {
        const cur = db.prepare('SELECT * FROM feedback_entries WHERE id = ?').get(id);
        if (!cur) return null;
        const status = patch.status === undefined ? cur.status || 'open' : String(patch.status);
        const note =
          patch.adminNote === undefined ? cur.admin_note ?? null : String(patch.adminNote).slice(0, 500);
        const handledAt =
          patch.handledAt === undefined
            ? cur.handled_at ?? null
            : patch.handledAt === null
              ? null
              : Number(patch.handledAt);
        updateFeedbackStmt.run(status, note, handledAt, id);
        const row = db.prepare('SELECT * FROM feedback_entries WHERE id = ?').get(id);
        return {
          id: row.id,
          kind: row.kind,
          message: row.message,
          status: row.status || 'open',
          adminNote: row.admin_note ?? '',
          handledAt: row.handled_at ?? null,
          createdAt: row.created_at,
        };
      },
      adminStats() {
        const users = db.prepare('SELECT compliant, created_at, last_app_version, last_version_code, last_seen_at FROM users').all();
        const feedback = db.prepare('SELECT status, created_at FROM feedback_entries').all();
        const syncs = db.prepare('SELECT updated_at, length(payload_json) AS bytes FROM sync_profiles').all();
        const invites = db.prepare('SELECT max_uses, used_count, disabled FROM invite_codes').all();
        const snapStats = db
          .prepare('SELECT COUNT(*) AS total, COALESCE(SUM(size_bytes), 0) AS bytes, COUNT(DISTINCT user_id) AS users FROM sync_snapshots')
          .get();
        const now = Date.now();
        return {
          usersTotal: users.length,
          usersCompliant: users.filter((u) => Boolean(u.compliant)).length,
          invitesTotal: invites.length,
          invitesAvailable: invites.filter((c) => !c.disabled && Number(c.used_count) < Number(c.max_uses)).length,
          invitesUsed: invites.reduce((s, c) => s + Number(c.used_count), 0),
          feedbackTotal: feedback.length,
          feedbackOpen: feedback.filter((x) => (x.status || 'open') === 'open').length,
          syncProfiles: syncs.length,
          syncBytes: syncs.reduce((s, x) => s + Number(x.bytes || 0), 0),
          syncSnapshotsTotal: Number(snapStats?.total || 0),
          syncSnapshotsBytes: Number(snapStats?.bytes || 0),
          syncSnapshotUsers: Number(snapStats?.users || 0),
          userCreatedAt: users.map((u) => u.created_at),
          feedbackCreatedAt: feedback.map((x) => x.created_at),
          syncUpdatedAt: syncs.map((x) => x.updated_at),
          clientVersions: aggregateClientVersions(users),
          now,
        };
      },
      getAnnouncement() {
        const row = selectMetaStmt.get('site:announcement');
        if (!row) return normalizeAnnouncement({ enabled: false, title: '', body: '' });
        try {
          return normalizeAnnouncement(JSON.parse(row.value));
        } catch {
          return normalizeAnnouncement({ enabled: false, title: '', body: '' });
        }
      },
      setAnnouncement(data) {
        const next = normalizeAnnouncement(data);
        upsertMetaStmt.run('site:announcement', JSON.stringify(next));
        return next;
      },
      listStudyRoomMembers(viewerUserId, dayKey, startOfToday) {
        const rows = listStudyUsersStmt.all(viewerUserId);
        const dayCheers = listCheersByDayStmt.all(dayKey);
        const cheerCountByTarget = new Map();
        const cheeredByViewer = new Set();
        for (const ch of dayCheers) {
          cheerCountByTarget.set(ch.to_user_id, (cheerCountByTarget.get(ch.to_user_id) || 0) + 1);
          if (ch.from_user_id === viewerUserId) cheeredByViewer.add(ch.to_user_id);
        }
        return rows
          .map((row) => {
            let parsed = null;
            if (row.payload_json) {
              try {
                parsed = JSON.parse(row.payload_json);
              } catch {
                parsed = null;
              }
            }
            const summary = summarizeUserStudyToday(parsed, startOfToday);
            return {
              userId: row.id,
              nickname: row.nickname || DEFAULT_PROFILE.nickname,
              avatarUrl: row.avatar_url || undefined,
              avatarPreset: row.avatar_preset || 'bear-default',
              isSelf: row.id === viewerUserId,
              checkedIn: summary.checkedIn,
              focusMinutes: summary.focusMinutes,
              questionsToday: summary.questionsToday,
              cheersToday: cheerCountByTarget.get(row.id) || 0,
              cheeredByMe: cheeredByViewer.has(row.id),
              lastActiveAt: Math.max(summary.lastActiveAt, Number(row.last_seen_at || row.updated_at || 0)),
            };
          })
          .sort((a, b) => {
            if (a.checkedIn !== b.checkedIn) return a.checkedIn ? -1 : 1;
            const scoreA = a.focusMinutes * 2 + a.questionsToday;
            const scoreB = b.focusMinutes * 2 + b.questionsToday;
            if (scoreB !== scoreA) return scoreB - scoreA;
            return b.lastActiveAt - a.lastActiveAt;
          })
          .slice(0, 30);
      },
      cheerStudyMate(fromUserId, toUserId, dayKey) {
        const id = `ch_${crypto.randomBytes(6).toString('hex')}`;
        const info = insertCheerStmt.run(id, dayKey, fromUserId, toUserId, Date.now());
        const cnt = countCheersForTargetStmt.get(dayKey, toUserId);
        return {
          alreadyCheered: Number(info.changes) === 0,
          cheersToday: Number(cnt?.total || 0),
        };
      },
      getUserDetailAdmin(userId) {
        const userRow = selectUserByIdStmt.get(userId);
        if (!userRow) return null;
        const syncRow = selectStmt.get(`user:${userId}`);
        let payload = null;
        let syncBytes = 0;
        let syncAt = null;
        if (syncRow) {
          syncAt = syncRow.updated_at ?? null;
          syncBytes = Buffer.byteLength(String(syncRow.payload_json || ''), 'utf8');
          try {
            payload = JSON.parse(syncRow.payload_json);
          } catch {
            payload = null;
          }
        }
        return buildUserDetailSummary(userRow, payload, syncAt, syncBytes);
      },
      addAuditLog(entry) {
        const id = `aud_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
        insertAuditLogStmt.run(
          id,
          String(entry.actor || 'admin').slice(0, 40),
          String(entry.action || 'unknown').slice(0, 48),
          entry.target ? String(entry.target).slice(0, 120) : null,
          entry.detail ? String(entry.detail).slice(0, 240) : null,
          Date.now()
        );
      },
      listAuditLogs(limit = 80) {
        return listAuditLogsStmt.all(limit).map((row) => ({
          id: row.id,
          actor: row.actor,
          action: row.action,
          target: row.target ?? '',
          detail: row.detail ?? '',
          createdAt: row.created_at,
        }));
      },
      close() {
        db.close();
      },
    };
  }

  // Graceful JSON persistence fallback for Node 18/20 servers without node:sqlite
  const jsonPath = path.join(dataDir, 'sync_profiles.json');
  const feedbackJsonPath = path.join(dataDir, 'feedback_entries.json');
  const usersJsonPath = path.join(dataDir, 'users.json');
  const sessionsJsonPath = path.join(dataDir, 'user_sessions.json');
  const invitesJsonPath = path.join(dataDir, 'invite_codes.json');
  const studyCheersJsonPath = path.join(dataDir, 'study_cheers.json');
  const auditLogsJsonPath = path.join(dataDir, 'admin_audit_logs.json');
  const snapshotsJsonPath = path.join(dataDir, 'sync_snapshots.json');
  const map = new Map();
  const usersMap = new Map();
  const sessionsMap = new Map();
  const invitesMap = new Map();
  const snapshotsMap = new Map();
  let feedbackList = [];
  let studyCheersList = [];
  let auditLogsList = [];
  if (fs.existsSync(jsonPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      for (const [k, v] of Object.entries(parsed || {})) {
        map.set(k, v);
      }
    } catch {
      // start fresh if corrupted
    }
  }
  if (fs.existsSync(feedbackJsonPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(feedbackJsonPath, 'utf8'));
      if (Array.isArray(parsed)) feedbackList = parsed;
    } catch {
      feedbackList = [];
    }
  }
  if (fs.existsSync(usersJsonPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(usersJsonPath, 'utf8'));
      for (const [k, v] of Object.entries(parsed || {})) {
        usersMap.set(k, v);
      }
    } catch {
      // start fresh
    }
  }
  // 合规回填：与 SQLite 引擎同语义 —— 只执行一次，且只补邀请码制度上线前的老账号（无 invite_code）。
  // 不再每次启动把所有 compliant=0 的账号重新置 1，否则后台「取消合规」重启后失效。
  const metaJsonPath = path.join(dataDir, 'meta.json');
  const COMPLIANT_BACKFILL_KEY = 'migration:compliant_backfill_v1';
  let storeMeta = {};
  if (fs.existsSync(metaJsonPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(metaJsonPath, 'utf8'));
      if (parsed && typeof parsed === 'object') storeMeta = parsed;
    } catch {
      storeMeta = {};
    }
  }
  if (!storeMeta[COMPLIANT_BACKFILL_KEY]) {
    let changed = false;
    for (const [id, u] of usersMap.entries()) {
      if (!u.compliant && (u.invite_code === null || u.invite_code === undefined)) {
        usersMap.set(id, { ...u, compliant: 1 });
        changed = true;
      }
    }
    // flushUsers / flushFile 都是在下方才用 const 定义的（此时仍在 TDZ），这里不能调用它们，
    // 否则 JSON 引擎（无 node:sqlite 的环境）首次回填老账号会直接 ReferenceError 起不来。
    // 因此做一次与 flushFile 等价的原子写：先写 .tmp 再 rename。
    if (changed) {
      const tmpUsersPath = `${usersJsonPath}.tmp`;
      fs.writeFileSync(tmpUsersPath, JSON.stringify(Object.fromEntries(usersMap.entries())), 'utf8');
      fs.renameSync(tmpUsersPath, usersJsonPath);
    }
    storeMeta[COMPLIANT_BACKFILL_KEY] = String(Date.now());
    try {
      fs.writeFileSync(metaJsonPath, JSON.stringify(storeMeta));
    } catch {
      // 标记写入失败时最多再回填一次，不会造成数据损坏
    }
  }
  if (fs.existsSync(sessionsJsonPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(sessionsJsonPath, 'utf8'));
      for (const [k, v] of Object.entries(parsed || {})) {
        sessionsMap.set(k, v);
      }
    } catch {
      // start fresh
    }
  }
  if (fs.existsSync(invitesJsonPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(invitesJsonPath, 'utf8'));
      for (const [k, v] of Object.entries(parsed || {})) {
        invitesMap.set(k, v);
      }
    } catch {
      // start fresh
    }
  }
  if (fs.existsSync(studyCheersJsonPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(studyCheersJsonPath, 'utf8'));
      if (Array.isArray(parsed)) studyCheersList = parsed;
    } catch {
      studyCheersList = [];
    }
  }
  if (fs.existsSync(auditLogsJsonPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(auditLogsJsonPath, 'utf8'));
      if (Array.isArray(parsed)) auditLogsList = parsed;
    } catch {
      auditLogsList = [];
    }
  }
  if (fs.existsSync(snapshotsJsonPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(snapshotsJsonPath, 'utf8'));
      for (const [k, v] of Object.entries(parsed || {})) {
        if (Array.isArray(v)) snapshotsMap.set(k, v);
      }
    } catch {
      // start fresh
    }
  }
  const flushFile = (targetPath, obj) => {
    const tmp = `${targetPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(obj), 'utf8');
    fs.renameSync(tmp, targetPath);
  };
  const flush = () => flushFile(jsonPath, Object.fromEntries(map.entries()));
  const flushFeedback = () => flushFile(feedbackJsonPath, feedbackList);
  const flushUsers = () => flushFile(usersJsonPath, Object.fromEntries(usersMap.entries()));
  const flushSessions = () => flushFile(sessionsJsonPath, Object.fromEntries(sessionsMap.entries()));
  const flushInvites = () => flushFile(invitesJsonPath, Object.fromEntries(invitesMap.entries()));
  const flushMeta = () => flushFile(metaJsonPath, storeMeta);
  const flushCheers = () => flushFile(studyCheersJsonPath, studyCheersList);
  const flushAuditLogs = () => flushFile(auditLogsJsonPath, auditLogsList);
  const flushSnapshots = () => flushFile(snapshotsJsonPath, Object.fromEntries(snapshotsMap.entries()));

  return {
    engine: 'json',
    get(key) {
      return map.get(key) ?? null;
    },
    set(key, payload) {
      map.set(key, payload);
      flush();
    },
    count() {
      return map.size;
    },
    countUsers() {
      return usersMap.size;
    },
    findUserByUsername(username) {
      for (const u of usersMap.values()) {
        if (u.username === username) return u;
      }
      return null;
    },
    findUserById(id) {
      return usersMap.get(id) ?? null;
    },
    findUserByWechatOpenId(openId) {
      for (const u of usersMap.values()) {
        if (u.wechat_openid === openId) return u;
      }
      return null;
    },
    createUser(user) {
      usersMap.set(user.id, { ...user, compliant: user.compliant ? 1 : 0 });
      flushUsers();
      return usersMap.get(user.id);
    },
    updateUserProfile(id, patch) {
      const cur = usersMap.get(id);
      if (!cur) return null;
      const next = {
        ...cur,
        nickname: patch.nickname !== undefined ? patch.nickname : cur.nickname,
        avatar_url: patch.avatar_url !== undefined ? patch.avatar_url : cur.avatar_url,
        avatar_preset: patch.avatar_preset !== undefined ? patch.avatar_preset : cur.avatar_preset,
        updated_at: Date.now(),
      };
      usersMap.set(id, next);
      flushUsers();
      return next;
    },
    touchUserClientVersion(id, appVersion, versionCode, seenAt = Date.now()) {
      const cur = usersMap.get(id);
      if (!cur) return;
      usersMap.set(id, {
        ...cur,
        last_app_version: appVersion ?? cur.last_app_version ?? null,
        last_version_code: versionCode ?? cur.last_version_code ?? null,
        last_seen_at: seenAt,
      });
      flushUsers();
    },
    updateUserPassword(id, passwordHash, passwordSalt) {
      const cur = usersMap.get(id);
      if (!cur) return false;
      usersMap.set(id, {
        ...cur,
        password_hash: passwordHash,
        password_salt: passwordSalt,
        updated_at: Date.now(),
      });
      flushUsers();
      return true;
    },
    revokeUserSessions(userId) {
      let changed = false;
      for (const [k, s] of sessionsMap.entries()) {
        if (s.user_id === userId) {
          sessionsMap.delete(k);
          changed = true;
        }
      }
      if (changed) flushSessions();
    },
    createSession(userId) {
      const now = Date.now();
      for (const [k, s] of sessionsMap.entries()) {
        if (s.expires_at < now) sessionsMap.delete(k);
      }
      const token = crypto.randomBytes(32).toString('base64url');
      sessionsMap.set(hashToken(token), { user_id: userId, created_at: now, expires_at: now + SESSION_TTL_MS });
      flushSessions();
      return token;
    },
    resolveSession(token) {
      if (!token) return null;
      const h = hashToken(token);
      const s = sessionsMap.get(h);
      if (!s) return null;
      const now = Date.now();
      if (s.expires_at < now) {
        sessionsMap.delete(h);
        flushSessions();
        return null;
      }
      // 滑动续期：与 SQLite 分支同语义（剩余不足 15 天就延到 30 天）。
      if (s.expires_at - now < SESSION_RENEW_THRESHOLD_MS) {
        sessionsMap.set(h, { ...s, expires_at: now + SESSION_TTL_MS });
        flushSessions();
      }
      return usersMap.get(s.user_id) ?? null;
    },
    revokeSession(token) {
      if (!token) return;
      sessionsMap.delete(hashToken(token));
      flushSessions();
    },
    addFeedback(entry) {
      feedbackList.unshift(entry);
      if (feedbackList.length > 500) feedbackList.length = 500;
      flushFeedback();
    },
    countFeedback() {
      return feedbackList.length;
    },
    listFeedback(limit = 50) {
      return feedbackList.slice(0, limit);
    },
    findInviteCode(code) {
      return invitesMap.get(code) ?? null;
    },
    consumeInviteCode(code, nowMs = Date.now()) {
      const cur = invitesMap.get(code);
      if (!cur || cur.disabled) return false;
      if (cur.used_count >= cur.max_uses) return false;
      if (cur.expires_at != null && cur.expires_at <= nowMs) return false;
      invitesMap.set(code, { ...cur, used_count: cur.used_count + 1 });
      flushInvites();
      return true;
    },
    listInviteCodes(limit = 100) {
      return [...invitesMap.values()]
        .sort((a, b) => b.created_at - a.created_at)
        .slice(0, limit)
        .map((row) => ({
          code: row.code,
          maxUses: row.max_uses,
          usedCount: row.used_count,
          note: row.note ?? '',
          expiresAt: row.expires_at ?? null,
          disabled: Boolean(row.disabled),
          createdAt: row.created_at,
        }));
    },
    createInviteCode(entry) {
      const row = {
        code: entry.code,
        max_uses: entry.maxUses,
        used_count: 0,
        note: entry.note ?? null,
        expires_at: entry.expiresAt ?? null,
        disabled: 0,
        created_at: entry.createdAt,
      };
      invitesMap.set(entry.code, row);
      flushInvites();
      return row;
    },
    setInviteCodeDisabled(code, disabled) {
      const cur = invitesMap.get(code);
      if (!cur) return false;
      invitesMap.set(code, { ...cur, disabled: disabled ? 1 : 0 });
      flushInvites();
      return true;
    },
    listUsers(limit = 100) {
      return [...usersMap.values()]
        .sort((a, b) => b.created_at - a.created_at)
        .slice(0, limit)
        .map((u) => ({
          id: u.id,
          username: u.username ?? undefined,
          nickname: u.nickname,
          authProvider: u.auth_provider ?? 'account',
          inviteCode: u.invite_code ?? undefined,
          createdAt: u.created_at,
          updatedAt: u.updated_at,
        }));
    },
    deleteUser(userId) {
      for (const [k, s] of sessionsMap.entries()) {
        if (s.user_id === userId) sessionsMap.delete(k);
      }
      flushSessions();
      map.delete(`user:${userId}`);
      flush();
      if (snapshotsMap.delete(userId)) flushSnapshots();
      const removed = usersMap.delete(userId);
      // 必须落盘：只删内存 usersMap 的话 users.json 里账号还在，
      // 进程一重启（JSON 引擎每次启动都从 users.json 重载）账号就复活——
      // 用户以为注销了，实际还能用原密码登录。三个调用点（自助注销 / 邀请码回滚 / 管理员删除）都走这里。
      if (removed) flushUsers();
      return removed;
    },
    saveSyncSnapshot(userId, label, payloadObj) {
      const serialized = JSON.stringify(payloadObj);
      const entry = {
        id: `snap_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
        label: String(label || '云端备份').slice(0, 64),
        note: '',
        sizeBytes: Buffer.byteLength(serialized, 'utf8'),
        createdAt: Date.now(),
        payload: JSON.parse(serialized),
      };
      const cur = snapshotsMap.get(userId) || [];
      const next = [entry, ...cur].slice(0, 5);
      snapshotsMap.set(userId, next);
      flushSnapshots();
      return {
        id: entry.id,
        label: entry.label,
        note: '',
        sizeBytes: entry.sizeBytes,
        createdAt: entry.createdAt,
        recordCount: Array.isArray(payloadObj?.records) ? payloadObj.records.length : 0,
        mistakeCount: Array.isArray(payloadObj?.mistakes) ? payloadObj.mistakes.length : 0,
      };
    },
    listSyncSnapshots(userId, limit = 10) {
      const cur = snapshotsMap.get(userId) || [];
      return cur.slice(0, Math.min(20, Math.max(1, Number(limit) || 10))).map((item) => ({
        id: item.id,
        label: item.label,
        note: item.note || '',
        sizeBytes: item.sizeBytes,
        createdAt: item.createdAt,
        recordCount: Array.isArray(item.payload?.records) ? item.payload.records.length : 0,
        mistakeCount: Array.isArray(item.payload?.mistakes) ? item.payload.mistakes.length : 0,
      }));
    },
    getSyncSnapshot(userId, snapshotId) {
      const cur = snapshotsMap.get(userId) || [];
      const found = cur.find((s) => s.id === snapshotId);
      if (!found) return null;
      return {
        id: found.id,
        label: found.label,
        note: found.note || '',
        sizeBytes: found.sizeBytes,
        createdAt: found.createdAt,
        payload: found.payload,
      };
    },
    updateSyncSnapshotNote(userId, snapshotId, note) {
      const cur = snapshotsMap.get(userId);
      if (!cur || !cur.length) return false;
      const idx = cur.findIndex((s) => s.id === snapshotId);
      if (idx < 0) return false;
      const clean = String(note ?? '').trim().slice(0, 120);
      cur[idx] = { ...cur[idx], note: clean };
      snapshotsMap.set(userId, cur);
      flushSnapshots();
      return true;
    },
    getUserSyncStats(userId) {
      const p = map.get(`user:${userId}`);
      const cur = snapshotsMap.get(userId) || [];
      const profileBytes = p ? Buffer.byteLength(JSON.stringify(p), 'utf8') : 0;
      const snapshotBytes = cur.reduce((sum, s) => sum + Number(s.sizeBytes || 0), 0);
      return {
        profileBytes,
        updatedAt: p?.updatedAt ?? null,
        snapshotCount: cur.length,
        snapshotBytes,
        maxSnapshots: 5,
      };
    },
    listUsersAdmin(limit = 200) {
      return [...usersMap.values()]
        .sort((a, b) => b.created_at - a.created_at)
        .slice(0, limit)
        .map((u) => {
          const p = map.get(`user:${u.id}`);
          return {
            id: u.id,
            username: u.username ?? undefined,
            nickname: u.nickname,
            authProvider: u.auth_provider ?? 'account',
            inviteCode: u.invite_code ?? undefined,
            compliant: Boolean(u.compliant),
            createdAt: u.created_at,
            updatedAt: u.updated_at,
            syncedAt: p ? p.updatedAt ?? null : null,
            syncBytes: p ? JSON.stringify(p).length : 0,
          };
        });
    },
    setUserCompliant(userId, compliant) {
      const cur = usersMap.get(userId);
      if (!cur) return false;
      usersMap.set(userId, { ...cur, compliant: compliant ? 1 : 0, updated_at: Date.now() });
      flushUsers();
      return true;
    },
    listFeedbackAdmin(limit = 200) {
      return feedbackList.slice(0, limit).map((e) => ({
        id: e.id,
        kind: e.kind,
        targetId: e.targetId ?? undefined,
        targetTitle: e.targetTitle ?? undefined,
        message: e.message,
        appVersion: e.appVersion ?? undefined,
        versionCode: e.versionCode ?? undefined,
        status: e.status || 'open',
        adminNote: e.adminNote ?? '',
        handledAt: e.handledAt ?? null,
        createdAt: e.createdAt,
      }));
    },
    updateFeedback(id, patch) {
      const idx = feedbackList.findIndex((e) => e.id === id);
      if (idx < 0) return null;
      const cur = feedbackList[idx];
      const next = {
        ...cur,
        status: patch.status === undefined ? cur.status || 'open' : String(patch.status),
        adminNote:
          patch.adminNote === undefined ? cur.adminNote ?? '' : String(patch.adminNote).slice(0, 500),
        handledAt:
          patch.handledAt === undefined
            ? cur.handledAt ?? null
            : patch.handledAt === null
              ? null
              : Number(patch.handledAt),
      };
      feedbackList[idx] = next;
      flushFeedback();
      return next;
    },
    adminStats() {
      const users = [...usersMap.values()];
      const invites = [...invitesMap.values()];
      const syncs = [...map.entries()].map(([k, v]) => ({ key: k, updatedAt: v?.updatedAt ?? 0 }));
      let syncSnapshotsTotal = 0;
      let syncSnapshotsBytes = 0;
      let syncSnapshotUsers = 0;
      for (const list of snapshotsMap.values()) {
        if (Array.isArray(list) && list.length > 0) {
          syncSnapshotUsers += 1;
          syncSnapshotsTotal += list.length;
          for (const item of list) {
            syncSnapshotsBytes += Number(item.sizeBytes || 0);
          }
        }
      }
      return {
        usersTotal: users.length,
        usersCompliant: users.filter((u) => Boolean(u.compliant)).length,
        invitesTotal: invites.length,
        invitesAvailable: invites.filter((c) => !c.disabled && c.used_count < c.max_uses).length,
        invitesUsed: invites.reduce((s, c) => s + Number(c.used_count), 0),
        feedbackTotal: feedbackList.length,
        feedbackOpen: feedbackList.filter((x) => (x.status || 'open') === 'open').length,
        syncProfiles: syncs.length,
        syncBytes: [...map.values()].reduce((s, v) => s + JSON.stringify(v).length, 0),
        syncSnapshotsTotal,
        syncSnapshotsBytes,
        syncSnapshotUsers,
        userCreatedAt: users.map((u) => u.created_at),
        feedbackCreatedAt: feedbackList.map((x) => x.createdAt),
        syncUpdatedAt: syncs.map((x) => x.updatedAt),
        clientVersions: aggregateClientVersions(users),
        now: Date.now(),
      };
    },
    getAnnouncement() {
      const raw = storeMeta['site:announcement'];
      if (!raw) return normalizeAnnouncement({ enabled: false, title: '', body: '' });
      try {
        return normalizeAnnouncement(typeof raw === 'string' ? JSON.parse(raw) : raw);
      } catch {
        return normalizeAnnouncement({ enabled: false, title: '', body: '' });
      }
    },
    setAnnouncement(data) {
      const next = normalizeAnnouncement(data);
      storeMeta['site:announcement'] = next;
      flushMeta();
      return next;
    },
    listStudyRoomMembers(viewerUserId, dayKey, startOfToday) {
      const cheerCountByTarget = new Map();
      const cheeredByViewer = new Set();
      for (const ch of studyCheersList) {
        if (ch.day_key !== dayKey) continue;
        cheerCountByTarget.set(ch.to_user_id, (cheerCountByTarget.get(ch.to_user_id) || 0) + 1);
        if (ch.from_user_id === viewerUserId) cheeredByViewer.add(ch.to_user_id);
      }
      return [...usersMap.values()]
        .filter((u) => Boolean(u.compliant) || u.id === viewerUserId)
        .sort((a, b) => Number(b.last_seen_at || b.updated_at || 0) - Number(a.last_seen_at || a.updated_at || 0))
        .slice(0, 40)
        .map((u) => {
          const p = map.get(`user:${u.id}`) ?? null;
          const summary = summarizeUserStudyToday(p, startOfToday);
          return {
            userId: u.id,
            nickname: u.nickname || DEFAULT_PROFILE.nickname,
            avatarUrl: u.avatar_url || undefined,
            avatarPreset: u.avatar_preset || 'bear-default',
            isSelf: u.id === viewerUserId,
            checkedIn: summary.checkedIn,
            focusMinutes: summary.focusMinutes,
            questionsToday: summary.questionsToday,
            cheersToday: cheerCountByTarget.get(u.id) || 0,
            cheeredByMe: cheeredByViewer.has(u.id),
            lastActiveAt: Math.max(summary.lastActiveAt, Number(u.last_seen_at || u.updated_at || 0)),
          };
        })
        .sort((a, b) => {
          if (a.checkedIn !== b.checkedIn) return a.checkedIn ? -1 : 1;
          const scoreA = a.focusMinutes * 2 + a.questionsToday;
          const scoreB = b.focusMinutes * 2 + b.questionsToday;
          if (scoreB !== scoreA) return scoreB - scoreA;
          return b.lastActiveAt - a.lastActiveAt;
        })
        .slice(0, 30);
    },
    cheerStudyMate(fromUserId, toUserId, dayKey) {
      const exists = studyCheersList.some(
        (ch) => ch.day_key === dayKey && ch.from_user_id === fromUserId && ch.to_user_id === toUserId
      );
      if (!exists) {
        studyCheersList.unshift({
          id: `ch_${crypto.randomBytes(6).toString('hex')}`,
          day_key: dayKey,
          from_user_id: fromUserId,
          to_user_id: toUserId,
          created_at: Date.now(),
        });
        if (studyCheersList.length > 2000) studyCheersList.length = 2000;
        flushCheers();
      }
      const cheersToday = studyCheersList.filter(
        (ch) => ch.day_key === dayKey && ch.to_user_id === toUserId
      ).length;
      return { alreadyCheered: exists, cheersToday };
    },
    getUserDetailAdmin(userId) {
      const u = usersMap.get(userId);
      if (!u) return null;
      const p = map.get(`user:${userId}`) ?? null;
      const syncAt = p ? p.updatedAt ?? null : null;
      const syncBytes = p ? Buffer.byteLength(JSON.stringify(p), 'utf8') : 0;
      return buildUserDetailSummary(u, p, syncAt, syncBytes);
    },
    addAuditLog(entry) {
      auditLogsList.unshift({
        id: `aud_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
        actor: String(entry.actor || 'admin').slice(0, 40),
        action: String(entry.action || 'unknown').slice(0, 48),
        target: entry.target ? String(entry.target).slice(0, 120) : '',
        detail: entry.detail ? String(entry.detail).slice(0, 240) : '',
        createdAt: Date.now(),
      });
      if (auditLogsList.length > 500) auditLogsList.length = 500;
      flushAuditLogs();
    },
    listAuditLogs(limit = 80) {
      return auditLogsList.slice(0, limit);
    },
    close() {
      // no-op
    },
  };
}

function sanitizeSyncKey(raw) {
  const cleaned = String(raw || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,64}$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

// ===== Lightweight in-memory rate limiting (single process, zero dependency) =====
const DEFAULT_RATE_LIMITS = {
  loginPerIp: { max: 20, windowMs: 10 * 60_000 },
  loginPerAccount: { max: 8, windowMs: 15 * 60_000 },
  registerPerIp: { max: 10, windowMs: 60 * 60_000 },
  feedbackPerIp: { max: 30, windowMs: 60 * 60_000 },
  syncPerIp: { max: 120, windowMs: 60_000 },
};

// ===== 管理后台会话：登录后发 HttpOnly Cookie（8 小时），同时返回 token 供脚本使用 =====
const ADMIN_SESSION_TTL_MS = 8 * 3600_000;
const ADMIN_SESSION_COOKIE = 'xiaoan_admin_session';

function createAdminSessionStore() {
  const sessions = new Map();
  const prune = (now) => {
    for (const [k, s] of sessions) {
      if (s.expiresAt <= now) sessions.delete(k);
    }
  };
  return {
    create(username) {
      const now = Date.now();
      prune(now);
      const token = crypto.randomBytes(32).toString('base64url');
      sessions.set(hashToken(token), { username, createdAt: now, expiresAt: now + ADMIN_SESSION_TTL_MS });
      return { token, expiresAt: now + ADMIN_SESSION_TTL_MS };
    },
    resolve(token) {
      if (!token) return null;
      const key = hashToken(token);
      const s = sessions.get(key);
      if (!s) return null;
      if (s.expiresAt <= Date.now()) {
        sessions.delete(key);
        return null;
      }
      return s;
    },
    revoke(token) {
      if (token) sessions.delete(hashToken(token));
    },
    size() {
      prune(Date.now());
      return sessions.size;
    },
  };
}

function readCookie(req, name) {
  const raw = String(req.headers.cookie || '');
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return '';
      }
    }
  }
  return '';
}

function isHttpsRequest(req) {
  return (
    String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https' ||
    Boolean(req.socket && req.socket.encrypted)
  );
}

// 近 N 天按天计数（服务端本地时区的自然日）
function buildDailySeries(timestamps, days, nowMs) {
  const dayMs = 24 * 3600_000;
  const startOfToday = new Date(nowMs);
  startOfToday.setHours(0, 0, 0, 0);
  const start = startOfToday.getTime() - (days - 1) * dayMs;
  const buckets = new Array(days).fill(0);
  for (const raw of timestamps || []) {
    const t = Number(raw);
    if (!Number.isFinite(t) || t < start) continue;
    const idx = Math.min(days - 1, Math.floor((t - start) / dayMs));
    if (idx >= 0) buckets[idx] += 1;
  }
  return { start, buckets };
}

function createRateLimiter() {
  const buckets = new Map();
  function prune(now) {
    for (const [key, entry] of buckets) {
      if (entry.resetAt <= now) buckets.delete(key);
    }
  }
  return {
    check(key, maxHits, windowMs) {
      const now = Date.now();
      if (buckets.size > 4096) prune(now);
      const entry = buckets.get(key);
      if (!entry || entry.resetAt <= now) {
        buckets.set(key, { hits: 1, resetAt: now + windowMs });
        return { allowed: true, remaining: maxHits - 1, retryAfterSec: 0 };
      }
      entry.hits += 1;
      if (entry.hits > maxHits) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
        };
      }
      return { allowed: true, remaining: maxHits - entry.hits, retryAfterSec: 0 };
    },
    // Read-only lock probe used before verifying a password, so a locked account is
    // rejected even when the submitted password happens to be correct.
    peek(key, maxHits) {
      const now = Date.now();
      const entry = buckets.get(key);
      if (!entry || entry.resetAt <= now) return { locked: false, retryAfterSec: 0 };
      if (entry.hits >= maxHits) {
        return { locked: true, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
      }
      return { locked: false, retryAfterSec: 0 };
    },
    reset(key) {
      buckets.delete(key);
    },
    size() {
      return buckets.size;
    },
  };
}

// Behind Nginx: X-Real-IP is overwritten by the proxy, and the last X-Forwarded-For entry is
// the address Nginx appended. Anything a client sends itself comes first and is not trusted.
function getClientIp(req) {
  const realIp = String(req.headers['x-real-ip'] || '').trim();
  if (realIp) return realIp;
  const forwarded = String(req.headers['x-forwarded-for'] || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (forwarded.length > 0) return forwarded[forwarded.length - 1];
  return req.socket?.remoteAddress || 'unknown';
}

function safeTokenEquals(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Content-Encoding, X-Sync-Key, X-Admin-Token, Authorization, X-App-Version, X-App-Version-Code',
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

const SYNC_BUCKETS = [
  'records',
  'mistakes',
  'idiomProgress',
  'planTodos',
  'focusSessions',
  'theoryProgress',
  'lectureProgress',
  'preferences',
  'profile',
];

function computeSyncBucketHashes(payload) {
  const out = {};
  for (const key of SYNC_BUCKETS) {
    const val = payload && Object.prototype.hasOwnProperty.call(payload, key) ? payload[key] : null;
    out[key] = crypto.createHash('sha256').update(JSON.stringify(val)).digest('hex').slice(0, 12);
  }
  return out;
}

function sendCompressedJson(req, res, status, data, extraHeaders = {}) {
  const raw = JSON.stringify(data);
  const acceptGzip = String(req?.headers?.['accept-encoding'] || '').toLowerCase().includes('gzip');
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Content-Encoding, X-Sync-Key, X-Admin-Token, Authorization, X-App-Version, X-App-Version-Code',
    'Vary': 'Accept-Encoding',
    ...extraHeaders,
  };
  if (acceptGzip && Buffer.byteLength(raw, 'utf8') >= 512) {
    const gz = zlib.gzipSync(raw);
    headers['Content-Encoding'] = 'gzip';
    res.writeHead(status, headers);
    res.end(gz);
    return;
  }
  res.writeHead(status, headers);
  res.end(raw);
}

function extractBearerToken(req) {
  const raw = String(req.headers.authorization || '').trim();
  if (!raw.toLowerCase().startsWith('bearer ')) return null;
  const tok = raw.slice(7).trim();
  return tok.length >= 16 && tok.length <= 256 ? tok : null;
}

function safeDecodeURIComponent(value) {
  try {
    return decodeURIComponent(String(value ?? ''));
  } catch {
    return null;
  }
}

function readJsonBody(req, limitBytes = 4 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limitBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        let buf = Buffer.concat(chunks);
        const enc = String(req.headers?.['content-encoding'] || '').toLowerCase();
        if (enc.includes('gzip') && buf.length > 0) {
          buf = zlib.gunzipSync(buf, { maxOutputLength: 8 * 1024 * 1024 });
        }
        const raw = buf.toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

const INVALID_URI = Symbol('INVALID_URI');

function resolveSafeFile(baseDir, relPath) {
  const resolvedBase = path.resolve(baseDir);
  const decoded = safeDecodeURIComponent(relPath || '/');
  if (decoded === null) return INVALID_URI;
  const cleaned = decoded.replace(/^\/+/, '');
  const target = path.resolve(resolvedBase, cleaned);
  if (target !== resolvedBase && !target.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return target;
}

function userSyncKey(userId) {
  return `user:${userId}`;
}

function generateTempPassword(length = 8) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  while (out.length < length) {
    const idx = crypto.randomInt(0, chars.length);
    out += chars[idx];
  }
  return out;
}

function extractClientVersion(req, body) {
  const rawVer = String(req?.headers?.['x-app-version'] ?? body?.appVersion ?? '').trim();
  const appVersion = /^[0-9A-Za-z._-]{1,32}$/.test(rawVer) ? rawVer : null;
  const rawCode = Number(req?.headers?.['x-app-version-code'] ?? body?.versionCode);
  const versionCode = Number.isInteger(rawCode) && rawCode > 0 ? rawCode : null;
  return { appVersion, versionCode };
}

function aggregateClientVersions(users) {
  const buckets = new Map();
  for (const u of users || []) {
    const version = u?.last_app_version ? String(u.last_app_version) : '未上报 / 旧版';
    const versionCode = u?.last_version_code == null ? null : Number(u.last_version_code);
    const seenAt = u?.last_seen_at == null ? null : Number(u.last_seen_at);
    const key = `${version}::${versionCode ?? ''}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      if (seenAt != null && (existing.lastSeenAt == null || seenAt > existing.lastSeenAt)) {
        existing.lastSeenAt = seenAt;
      }
    } else {
      buckets.set(key, {
        version,
        versionCode,
        count: 1,
        lastSeenAt: seenAt,
      });
    }
  }
  return [...buckets.values()].sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return (b.versionCode ?? -1) - (a.versionCode ?? -1);
  });
}

function syncProfileIntoPayload(userRow, payload) {
  const next = { ...(payload || createEmptyPayload()) };
  const serverUpdatedAt = Number(userRow.updated_at || Date.now());
  const existingProfile = next.profile || { ...DEFAULT_PROFILE };
  const useUserRow = serverUpdatedAt >= Number(existingProfile.updatedAt || 0);
  next.profile = {
    nickname: useUserRow ? userRow.nickname : existingProfile.nickname || userRow.nickname,
    avatarUrl: useUserRow ? userRow.avatar_url || undefined : existingProfile.avatarUrl,
    avatarPreset: useUserRow ? userRow.avatar_preset || 'bear-default' : existingProfile.avatarPreset || 'bear-default',
    authProvider: userRow.auth_provider || 'account',
    accountUsername: userRow.username || undefined,
    wechatBound: Boolean(userRow.wechat_openid),
    updatedAt: Math.max(serverUpdatedAt, Number(existingProfile.updatedAt || 0)),
  };
  next.updatedAt = Math.max(Number(next.updatedAt || 0), Date.now());
  return next;
}

function serveStaticFile(req, res, filePath, cacheControl = 'no-cache') {
  const ext = path.extname(filePath).toLowerCase();
  const stat = fs.statSync(filePath);
  const headers = {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff',
  };
  res.writeHead(200, headers);
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
}

function serveApkWithRange(req, res, apkInfo, downloadName) {
  const { fullPath, filename, stat } = apkInfo;
  const total = stat.size;
  const asciiName = (downloadName || 'xiaoan-latest.apk').replace(/[^a-zA-Z0-9._-]/g, '-');
  const utf8Name = encodeURIComponent(filename);
  const etag = `"${stat.size}-${Math.trunc(stat.mtimeMs)}"`;
  const baseHeaders = {
    'Content-Type': 'application/vnd.android.package-archive',
    'Content-Disposition': `attachment; filename="${asciiName}"; filename*=UTF-8''${utf8Name}`,
    'Accept-Ranges': 'bytes',
    ETag: etag,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': '*',
  };

  const rangeHeader = req.headers.range;
  if (rangeHeader && typeof rangeHeader === 'string') {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (match) {
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(total - 1, Number.parseInt(match[2], 10)) : total - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < total) {
        const chunkSize = end - start + 1;
        res.writeHead(206, {
          ...baseHeaders,
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Content-Length': chunkSize,
        });
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(fullPath, { start, end }).pipe(res);
        return;
      }
    }
    res.writeHead(416, { 'Content-Range': `bytes */${total}` });
    res.end();
    return;
  }

  res.writeHead(200, {
    ...baseHeaders,
    'Content-Length': total,
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(fullPath).pipe(res);
}

const DEFAULT_HOTSPOTS_PACK = {
  packVersion: '2026.12-genesis',
  updatedAt: '2026-12-07',
  items: [
    {
      id: 'hot_01',
      title: '全国统一大市场“五统一、一开放”纵深推进',
      dateTag: '经济改革高频',
      summary: '破除地方保护和市场分割，清理妨碍公平竞争政策措施，打通要素资源跨区域流动卡点。',
      examAngle: '常识/政治单选重点辨析“市场决定性作用 vs 政府更好发挥作用”；申论 A 卷常考营商环境与区域协同。',
      quizPrompt: '建设全国统一大市场的核心要求之一，是严禁以备案、认证等名义变相实施地方保护，从而发挥（ ）在资源配置中的决定性作用。',
      quizOptions: ['市场', '行政审批', '地方财政补贴', '行业壁垒'],
      answerIndex: 0,
      explanation: '必须坚定发挥市场在资源配置中的决定性作用，更好发挥政府宏观调控与公正监管作用。',
    },
    {
      id: 'hot_02',
      title: '因地制宜发展新质生产力与科技金融融合',
      dateTag: '科技创新焦点',
      summary: '引导“耐心资本”投早、投小、投长期、投硬科技，加速科技成果向产业链和专精特新企业转化。',
      examAngle: '高频考察“耐心资本”“全要素生产率”“科技创新与产业创新深度融合”表述。',
      quizPrompt: '关于“因地制宜发展新质生产力”，下列理解符合政策精神的是（ ）。',
      quizOptions: ['防止一哄而上、盲目照搬，根据本地产业基础与比较优势分类推进', '各地必须同时布局完全一致的未来产业项目', '只需扩建低端产能规模即可', '完全放弃传统制造业改造升级'],
      answerIndex: 0,
      explanation: '“因地制宜”强调实事求是、分类指导，既培育未来产业也运用数智绿色技术改造提升传统产业。',
    },
    {
      id: 'hot_03',
      title: '深化整治形式主义为基层减负工作条例',
      dateTag: '基层治理 B 卷',
      summary: '明确规范考核督查、清理冗余“指尖打卡”群组、严守履职事项清单边界，推动资源下沉一线。',
      examAngle: '申论 B 卷与公文写作高度相关，常要求剖析“指尖留痕”“考核异化”并提对策。',
      quizPrompt: '某镇在整治形式主义为基层减负过程中，下列做法符合要求的是（ ）。',
      quizOptions: ['整合多头报表数据一次采集多方共用，并取消无效签到留痕群', '要求网格员每天拍 6 张工作照发到 5 个群', '把所有原本属于县级部门的审批责任下放到村级', '单纯以线上积分排名代替入户实地办实事'],
      answerIndex: 0,
      explanation: '打通跨部门数据共享、精简无效留痕、编制权责清单才是实质性减负。',
    },
    {
      id: 'hot_04',
      title: '“两重”“两新”政策扩围提效促进内需修复',
      dateTag: '宏观政策必考',
      summary: '统筹推进国家重大战略实施和重点领域安全能力建设（两重），及大规模设备更新和消费品以旧换新（两新）。',
      examAngle: '常识政治多直接考“两重”“两新”准确含义，莫把以旧换新和保障性住房混淆。',
      quizPrompt: '政策语境中的“两新”是指大规模设备更新和（ ）。',
      quizOptions: ['消费品以旧换新', '新能源全面替代', '新型城镇化户籍清零', '新增建设用地翻倍'],
      answerIndex: 0,
      explanation: '“两新”即推动大规模设备更新和消费品以旧换新，是畅通国内大循环的关键抓手。',
    },
  ],
};

function readHotspotsPack(dataDir) {
  try {
    const file = path.join(dataDir, 'hotspots.json');
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
        return parsed;
      }
    }
  } catch {
    // fallback cleanly
  }
  return DEFAULT_HOTSPOTS_PACK;
}

function buildOtaManifest(webDistDir) {
  try {
    if (!fs.existsSync(webDistDir)) {
      return { otaReady: false, bundleHash: '', assetCount: 0, updatedAt: 0 };
    }
    const files = [];
    const walkDist = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walkDist(full);
        else if (entry.isFile()) files.push(full);
      }
    };
    walkDist(webDistDir);
    files.sort();
    const hasher = crypto.createHash('sha256');
    let latestMtime = 0;
    for (const f of files) {
      const st = fs.statSync(f);
      if (st.mtimeMs > latestMtime) latestMtime = st.mtimeMs;
      hasher.update(path.relative(webDistDir, f).replace(/\\/g, '/'));
      hasher.update(String(st.size));
    }
    return {
      otaReady: files.length > 0,
      bundleHash: hasher.digest('hex').slice(0, 16),
      assetCount: files.length,
      updatedAt: Math.round(latestMtime),
    };
  } catch {
    return { otaReady: false, bundleHash: '', assetCount: 0, updatedAt: 0 };
  }
}

export function createSyncServer(options = {}) {
  const dataDir = options.dataDir ?? path.join(__dirname, 'data');
  const webDistDir = options.webDistDir ?? defaultWebDist;
  const portalDir = options.portalDir ?? defaultPortalDir;
  const adminDir = options.adminDir ?? path.join(__dirname, 'admin');
  const releasesDir = options.releasesDir ?? defaultReleasesDir;
  const manifestPath = options.manifestPath ?? defaultReleasesManifest;
  const dbPath = options.dbPath ?? path.join(dataDir, 'xingce.sqlite');
  // RELEASE_STRICT=1 开启严格发版：只认清单点名的 APK，清单/APK 缺失就不下发 version。
  // 默认 0（关），保持历史行为不变——ROLLOUT 阶段先观察，别一次性改线上语义。
  const strictMode =
    typeof options.strictMode === 'boolean'
      ? options.strictMode
      : String(process.env.RELEASE_STRICT ?? '0').trim() === '1';
  const adminToken = String(options.adminToken ?? process.env.ADMIN_TOKEN ?? '').trim();
  const adminUsername =
    String(options.adminUsername ?? process.env.ADMIN_USERNAME ?? 'admin').trim() || 'admin';
  // 形如 salt:hash（scrypt，与用户密码同一套算法）；也可直接给明文 ADMIN_PASSWORD
  const adminPasswordHash = String(
    options.adminPasswordHash ?? process.env.ADMIN_PASSWORD_HASH ?? ''
  ).trim();
  const adminPasswordPlain = String(
    options.adminPassword ?? process.env.ADMIN_PASSWORD ?? ''
  ).trim();
  const adminSessions = createAdminSessionStore();
  const adminConfigured = () => adminToken.length >= 16 || adminPasswordHash.length > 0 || adminPasswordPlain.length > 0;

  // 认证优先级：Cookie 会话 → Bearer/X-Admin-Token（会话 token 或 ADMIN_TOKEN）
  function adminAuthenticate(req) {
    const cookieToken = readCookie(req, ADMIN_SESSION_COOKIE);
    if (cookieToken) {
      const s = adminSessions.resolve(cookieToken);
      if (s) return { ok: true, via: 'session', fromCookie: true, username: s.username, expiresAt: s.expiresAt };
    }
    const bearer = extractBearerToken(req);
    const headerToken = String(req.headers['x-admin-token'] || '').trim();
    for (const candidate of [bearer, headerToken]) {
      if (!candidate) continue;
      const s = adminSessions.resolve(candidate);
      if (s) return { ok: true, via: 'session', fromCookie: false, username: s.username, expiresAt: s.expiresAt };
      if (adminToken.length >= 16 && safeTokenEquals(candidate, adminToken)) {
        return { ok: true, via: 'token', fromCookie: false, username: 'token' };
      }
    }
    return { ok: false };
  }

  function verifyAdminPassword(password) {
    if (adminPasswordHash) {
      const [salt, hash] = adminPasswordHash.split(':');
      return Boolean(salt && hash) && verifyPassword(password, salt, hash);
    }
    if (adminPasswordPlain) return safeTokenEquals(password, adminPasswordPlain);
    return false;
  }
  const accessLog = options.accessLog ?? false;
  const rateLimits = { ...DEFAULT_RATE_LIMITS, ...(options.rateLimits ?? {}) };
  const limiter = createRateLimiter();
  // storeEngine：'sqlite' | 'json' | undefined（undefined = 按 data/engine.marker 或可用性判定）
  const store = createProfileStore(dataDir, dbPath, options.storeEngine);

  // 发布清单与实际安装包是否一致：manifest 声明的版本与 releases/ 里 APK 文件名版本不符时，
  // /api/release 仍会报旧版本，客户端检测不到更新。这里统一暴露给 /api/health 与启动日志。
  // 读 APK 的 sidecar（<downloadName>.release-manifest.json）。
  // 这个文件由 scripts/make-release-manifest.mjs 从 APK 字节里算出 version/versionCode/sha256/signerSha256，
  // 是「APK 自己说话」的权威来源——服务端零依赖也能据此核对真实版本，不必解二进制 AndroidManifest。
  function readApkSidecar(releasesDir, manifest) {
    const downloadName = manifest?.latest?.downloadName;
    if (!downloadName || typeof downloadName !== 'string') return null;
    const sidecarPath = path.join(releasesDir, `${downloadName}.release-manifest.json`);
    try {
      if (!fs.existsSync(sidecarPath)) return null;
      return JSON.parse(fs.readFileSync(sidecarPath, 'utf8'));
    } catch {
      return null;
    }
  }
  function getReleaseStatus() {
    const manifest = readReleaseManifest(manifestPath);
    const apkInfo = resolveLatestApk(releasesDir, manifest, strictMode);
    const declaredVersion = manifest?.latest?.version
      ? String(manifest.latest.version).replace(/^v/i, '')
      : '';
    const fileVersion = apkInfo ? extractVersionFromFilename(apkInfo.filename, '') : '';
    // 严格模式额外核对 sidecar 里的真实版本（从 APK 字节算出），而不是只信文件名。
    // 为什么：只判「清单点名的文件存在 + 文件名版本对得上」的话，「旧 APK 改名 + 手改清单」就能过。
    // publish-apk.sh 每次发布都会写 sidecar，所以严格模式下缺 sidecar 本身就是可疑信号。
    let sidecarMismatch = false;
    if (strictMode && apkInfo && declaredVersion) {
      const sidecar = readApkSidecar(releasesDir, manifest);
      if (!sidecar) {
        sidecarMismatch = true; // 严格模式拿不到权威版本 = 无法证明这个 APK 是声明的版本
      } else {
        const sidecarVersion = sidecar.version ? String(sidecar.version).replace(/^v/i, '') : '';
        if (sidecarVersion && sidecarVersion !== declaredVersion) {
          sidecarMismatch = true; // sidecar（真实版本）≠ 清单声明 → 包被换过 / 文件名被改过
        } else {
          const declaredCode = manifest?.latest?.versionCode;
          const sidecarCode = sidecar.versionCode;
          if (declaredCode != null && sidecarCode != null && Number(declaredCode) !== Number(sidecarCode)) {
            sidecarMismatch = true;
          }
        }
      }
    }
    return {
      manifest,
      apkInfo,
      declaredVersion,
      fileVersion,
      // strictMode 下清单声明的文件名解析不到实际文件（或版本对不上）都算不一致
      mismatch: Boolean(
        declaredVersion && fileVersion && declaredVersion !== fileVersion
      ) || Boolean(strictMode && declaredVersion && !apkInfo) || sidecarMismatch,
    };
  }

  const server = http.createServer(async (req, res) => {
    const startedAt = Date.now();
    if (accessLog) {
      res.on('finish', () => {
        const rawPath = String(req.url || '/')
          .split('?')[0]
          .replace(/[\x00-\x1F\x7F]/g, '?')
          .slice(0, 200);
        console.log(
          '[xiaoan-server] ' +
            new Date().toISOString() +
            ' ' +
            req.method +
            ' ' +
            rawPath +
            ' ' +
            res.statusCode +
            ' ' +
            (Date.now() - startedAt) +
            'ms'
        );
      });
    }
    try {
      let url;
      try {
        url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      } catch {
        sendJson(res, 400, { ok: false, error: 'Malformed request URL' });
        return;
      }
      const pathname = url.pathname;

      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, PATCH, HEAD, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, X-Sync-Key, X-Admin-Token, Authorization, X-App-Version, X-App-Version-Code',
        });
        res.end();
        return;
      }

      if (pathname === '/api/health' && (req.method === 'GET' || req.method === 'HEAD')) {
        const status = getReleaseStatus();
        const manifest = status.manifest;
        sendJson(res, 200, {
          ok: true,
          service: 'xiaoan-server',
          appName: manifest?.appName || '小岸',
          version: manifest?.latest?.version || null,
          storageEngine: store.engine,
          profiles: store.count(),
          users: store.countUsers(),
          feedbackCount: store.countFeedback(),
          theoryPackVersion: THEORY_PACK_VERSION,
          wechatConfigured: Boolean(process.env.WECHAT_APP_ID && process.env.WECHAT_APP_SECRET),
          apkReady: Boolean(status.apkInfo),
          apkVersion: status.fileVersion || null,
          releaseMismatch: status.mismatch,
          strictMode,
          adminFeedbackConfigured: adminToken.length >= 16,
          adminLoginConfigured: adminPasswordHash.length > 0 || adminPasswordPlain.length > 0,
          adminSessions: adminSessions.size(),
          rateLimitBuckets: limiter.size(),
          now: Date.now(),
        });
        return;
      }

      // ===== Personal Account, Profile (Avatar/Nickname), Cloud Sync & Standard WeChat OAuth =====
      if (pathname === '/api/auth/wechat/config' && (req.method === 'GET' || req.method === 'HEAD')) {
        const appId = String(process.env.WECHAT_APP_ID || '').trim();
        const appSecret = String(process.env.WECHAT_APP_SECRET || '').trim();
        const enabled = Boolean(appId && appSecret);
        const redirectUri =
          String(process.env.WECHAT_REDIRECT_URI || '').trim() ||
          `https://${req.headers.host || 'kaogong.art'}/app/`;
        sendJson(res, 200, {
          ok: true,
          enabled,
          appId: enabled ? appId : '',
          redirectUri,
          scope: 'snsapi_userinfo',
          message: enabled
            ? '微信开放平台 OAuth 已就绪，支持一键获取微信头像与昵称并自动云同步。'
            : '微信登录接口已就绪，待管理员在服务器配置 WECHAT_APP_ID 与 WECHAT_APP_SECRET 后即可启用；当前可直接使用下方「小岸账号」实现跨设备实时云同步与头像昵称自定义。',
        });
        return;
      }

      if (pathname === '/api/auth/wechat/callback' && req.method === 'POST') {
        const appId = String(process.env.WECHAT_APP_ID || '').trim();
        const appSecret = String(process.env.WECHAT_APP_SECRET || '').trim();
        if (!appId || !appSecret) {
          sendJson(res, 501, {
            ok: false,
            configured: false,
            error: '当前服务器尚未配置 WECHAT_APP_ID / WECHAT_APP_SECRET 环境变量，请配置后重试或使用小岸账号云同步。',
          });
          return;
        }
        try {
          const body = await readJsonBody(req);
          const code = String(body.code || '').trim();
          if (!code || code.length > 256) {
            sendJson(res, 400, { ok: false, error: '缺少有效的微信授权 code' });
            return;
          }
          const tokenUrl = `https://api.weixin.qq.com/sns/oauth2/access_token?appid=${encodeURIComponent(
            appId
          )}&secret=${encodeURIComponent(appSecret)}&code=${encodeURIComponent(code)}&grant_type=authorization_code`;
          const tokenRes = await fetch(tokenUrl);
          const tokenData = await tokenRes.json();
          if (!tokenRes.ok || tokenData.errcode || !tokenData.openid || !tokenData.access_token) {
            sendJson(res, 400, {
              ok: false,
              error: `微信授权换取令牌失败：${tokenData.errmsg || '请重新扫码授权'}`,
            });
            return;
          }
          let wxNickname = '微信备考伙伴';
          let wxAvatar;
          try {
            const infoUrl = `https://api.weixin.qq.com/sns/userinfo?access_token=${encodeURIComponent(
              tokenData.access_token
            )}&openid=${encodeURIComponent(tokenData.openid)}&lang=zh_CN`;
            const infoRes = await fetch(infoUrl);
            const infoData = await infoRes.json();
            if (infoRes.ok && !infoData.errcode) {
              wxNickname = sanitizeNickname(infoData.nickname, wxNickname);
              const cleanHead = sanitizeAvatarUrl(infoData.headimgurl);
              if (cleanHead) wxAvatar = cleanHead;
            }
          } catch {
            // keep safe defaults if userinfo fetch fails
          }

          const now = Date.now();
          let user = store.findUserByWechatOpenId(tokenData.openid);
          if (!user) {
            user = store.createUser({
              id: `u_${crypto.randomBytes(8).toString('hex')}`,
              username: null,
              password_hash: null,
              password_salt: null,
              nickname: wxNickname,
              avatar_url: wxAvatar ?? null,
              avatar_preset: 'bear-default',
              auth_provider: 'wechat',
              wechat_openid: tokenData.openid,
              created_at: now,
              updated_at: now,
            });
          } else {
            // Only auto-refresh WeChat avatar/nickname if user hasn't customized one later
            const patch = {};
            if (!user.avatar_url && wxAvatar) patch.avatar_url = wxAvatar;
            if (!user.nickname && wxNickname) patch.nickname = wxNickname;
            if (Object.keys(patch).length > 0) {
              user = store.updateUserProfile(user.id, patch) || user;
            }
          }

          const key = userSyncKey(user.id);
          const serverPayload = store.get(key) ?? createEmptyPayload();
          const merged = body.payload
            ? mergeSyncPayloads(serverPayload, body.payload)
            : serverPayload;
          const finalPayload = syncProfileIntoPayload(user, merged);
          store.set(key, finalPayload);
          const token = store.createSession(user.id);
          sendJson(res, 200, {
            ok: true,
            token,
            user: publicUserView(user),
            payload: finalPayload,
            syncedAt: Date.now(),
          });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '微信登录失败' });
        }
        return;
      }

      if (pathname === '/api/auth/register' && req.method === 'POST') {
        try {
          const ipCheck = limiter.check(
            `register:ip:${getClientIp(req)}`,
            rateLimits.registerPerIp.max,
            rateLimits.registerPerIp.windowMs
          );
          if (!ipCheck.allowed) {
            sendJson(
              res,
              429,
              { ok: false, error: '注册请求过于频繁，请稍后再试', retryAfterSec: ipCheck.retryAfterSec },
              { 'Retry-After': String(ipCheck.retryAfterSec) }
            );
            return;
          }
          const body = await readJsonBody(req);
          // 内测期：注册必须凭邀请码，先校验邀请码再校验账号名，避免无码者枚举已注册账号
          const inviteCode = normalizeInviteCode(body.inviteCode);
          if (!inviteCode) {
            sendJson(res, 400, {
              ok: false,
              error: '注册需要邀请码（8 位，形如 ABCD-EFGH），请向小岸管理员索取',
            });
            return;
          }
          const invite = store.findInviteCode(inviteCode);
          if (
            !invite ||
            invite.disabled ||
            Number(invite.used_count) >= Number(invite.max_uses) ||
            (invite.expires_at != null && Number(invite.expires_at) <= Date.now())
          ) {
            sendJson(res, 403, { ok: false, error: '邀请码无效、已用完或已过期' });
            return;
          }
          const username = sanitizeUsername(body.username);
          const password = String(body.password || '');
          if (!username) {
            sendJson(res, 400, { ok: false, error: '账号名需为 3~24 位字母、数字或下划线' });
            return;
          }
          if (password.length < 6 || password.length > 72) {
            sendJson(res, 400, { ok: false, error: '密码长度需在 6~72 位之间' });
            return;
          }
          if (store.findUserByUsername(username)) {
            sendJson(res, 409, { ok: false, error: '该账号名已被注册，请直接登录或换一个名称' });
            return;
          }
          const avatarUrl = sanitizeAvatarUrl(body.avatarUrl);
          if (avatarUrl === null) {
            sendJson(res, 400, { ok: false, error: '头像格式不支持或图片超过 360KB 上限' });
            return;
          }
          const now = Date.now();
          const { salt, hash } = hashPassword(password);
          const user = store.createUser({
            id: `u_${crypto.randomBytes(8).toString('hex')}`,
            username,
            password_hash: hash,
            password_salt: salt,
            nickname: sanitizeNickname(body.nickname, username),
            avatar_url: avatarUrl ?? null,
            avatar_preset: sanitizeAvatarPreset(body.avatarPreset),
            auth_provider: 'account',
            wechat_openid: null,
            invite_code: inviteCode,
            // 凭有效邀请码注册即视为合规
            compliant: 1,
            created_at: now,
            updated_at: now,
          });
          // 占用名额与建号之间若有并发，第二次占用会失败：回滚刚建的用户，保证「一个名额一个号」
          if (!store.consumeInviteCode(inviteCode)) {
            store.deleteUser(user.id);
            sendJson(res, 403, { ok: false, error: '邀请码刚刚被用完，请换一个邀请码重试' });
            return;
          }
          const cv = extractClientVersion(req, body);
          if (cv.appVersion || cv.versionCode) {
            store.touchUserClientVersion(user.id, cv.appVersion, cv.versionCode, now);
          }
          const key = userSyncKey(user.id);
          const initialPayload = body.payload
            ? mergeSyncPayloads(createEmptyPayload(), body.payload)
            : createEmptyPayload();
          const finalPayload = syncProfileIntoPayload(user, initialPayload);
          store.set(key, finalPayload);
          const token = store.createSession(user.id);
          sendJson(res, 200, {
            ok: true,
            token,
            user: publicUserView(store.findUserById(user.id) || user),
            payload: finalPayload,
            syncedAt: Date.now(),
          });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '注册失败' });
        }
        return;
      }

      if (pathname === '/api/auth/login' && req.method === 'POST') {
        try {
          const ipCheck = limiter.check(
            `login:ip:${getClientIp(req)}`,
            rateLimits.loginPerIp.max,
            rateLimits.loginPerIp.windowMs
          );
          if (!ipCheck.allowed) {
            sendJson(
              res,
              429,
              { ok: false, error: '登录尝试过于频繁，请稍后再试', retryAfterSec: ipCheck.retryAfterSec },
              { 'Retry-After': String(ipCheck.retryAfterSec) }
            );
            return;
          }
          const body = await readJsonBody(req);
          const username = sanitizeUsername(body.username);
          const password = String(body.password || '');
          if (!username || !password) {
            sendJson(res, 400, { ok: false, error: '请输入账号名和密码' });
            return;
          }
          const accountKey = `login:acct:${username}`;
          const lock = limiter.peek(accountKey, rateLimits.loginPerAccount.max);
          if (lock.locked) {
            sendJson(
              res,
              429,
              { ok: false, error: '该账号登录失败次数过多，请稍后再试', retryAfterSec: lock.retryAfterSec },
              { 'Retry-After': String(lock.retryAfterSec) }
            );
            return;
          }
          const user = store.findUserByUsername(username);
          if (!user || !verifyPassword(password, user.password_salt, user.password_hash)) {
            limiter.check(
              accountKey,
              rateLimits.loginPerAccount.max,
              rateLimits.loginPerAccount.windowMs
            );
            sendJson(res, 401, { ok: false, error: '账号或密码不正确' });
            return;
          }
          limiter.reset(accountKey);
          const cv = extractClientVersion(req, body);
          store.touchUserClientVersion(user.id, cv.appVersion, cv.versionCode, Date.now());
          const key = userSyncKey(user.id);
          const serverPayload = store.get(key) ?? createEmptyPayload();
          const merged = body.payload
            ? mergeSyncPayloads(serverPayload, body.payload)
            : serverPayload;
          const finalPayload = syncProfileIntoPayload(user, merged);
          store.set(key, finalPayload);
          const token = store.createSession(user.id);
          sendJson(res, 200, {
            ok: true,
            token,
            user: publicUserView(user),
            payload: finalPayload,
            syncedAt: Date.now(),
          });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '登录失败' });
        }
        return;
      }

      if (pathname === '/api/auth/logout' && req.method === 'POST') {
        const token = extractBearerToken(req);
        if (token) store.revokeSession(token);
        sendJson(res, 200, { ok: true });
        return;
      }

      if (pathname === '/api/auth/change-password' && req.method === 'POST') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return;
        }
        try {
          const body = await readJsonBody(req, 16 * 1024);
          const currentPassword = String(body.currentPassword || '');
          const newPassword = String(body.newPassword || '');
          if (user.password_hash && !verifyPassword(currentPassword, user.password_salt, user.password_hash)) {
            sendJson(res, 401, { ok: false, error: '当前密码不正确' });
            return;
          }
          if (newPassword.length < 6 || newPassword.length > 128) {
            sendJson(res, 400, { ok: false, error: '新密码长度需在 6 到 128 位之间' });
            return;
          }
          const { salt, hash } = hashPassword(newPassword);
          store.updateUserPassword(user.id, hash, salt);
          store.revokeUserSessions(user.id);
          const nextToken = store.createSession(user.id);
          sendJson(res, 200, { ok: true, token: nextToken, message: '密码修改成功' });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '修改密码失败' });
        }
        return;
      }

      if (pathname === '/api/auth/reset-password' && req.method === 'POST') {
        try {
          const ipCheck = limiter.check(
            `reset:ip:${getClientIp(req)}`,
            rateLimits.loginPerIp.max,
            rateLimits.loginPerIp.windowMs
          );
          if (!ipCheck.allowed) {
            sendJson(
              res,
              429,
              { ok: false, error: '操作过于频繁，请稍后再试', retryAfterSec: ipCheck.retryAfterSec },
              { 'Retry-After': String(ipCheck.retryAfterSec) }
            );
            return;
          }
          const body = await readJsonBody(req, 16 * 1024);
          const username = sanitizeUsername(body.username);
          const normalizedInvite = normalizeInviteCode(body.inviteCode);
          const newPassword = String(body.newPassword || '');
          if (!username || !normalizedInvite) {
            sendJson(res, 400, { ok: false, error: '请输入正确的账号名和 8 位注册邀请码' });
            return;
          }
          if (newPassword.length < 6 || newPassword.length > 128) {
            sendJson(res, 400, { ok: false, error: '新密码长度需在 6 到 128 位之间' });
            return;
          }
          const accountKey = `reset:acct:${username}`;
          const lock = limiter.peek(accountKey, rateLimits.loginPerAccount.max);
          if (lock.locked) {
            sendJson(
              res,
              429,
              { ok: false, error: '尝试次数过多，请稍后再试', retryAfterSec: lock.retryAfterSec },
              { 'Retry-After': String(lock.retryAfterSec) }
            );
            return;
          }
          const user = store.findUserByUsername(username);
          const storedInvite = user?.invite_code ? normalizeInviteCode(user.invite_code) : null;
          if (!user || !storedInvite || !safeTokenEquals(storedInvite, normalizedInvite)) {
            limiter.check(accountKey, rateLimits.loginPerAccount.max, rateLimits.loginPerAccount.windowMs);
            sendJson(res, 401, {
              ok: false,
              error: '账号名或注册邀请码不正确（未绑定邀请码的老账号请联系管理员重置）',
            });
            return;
          }
          limiter.reset(accountKey);
          const { salt, hash } = hashPassword(newPassword);
          store.updateUserPassword(user.id, hash, salt);
          store.revokeUserSessions(user.id);
          sendJson(res, 200, { ok: true, message: '密码已重置，请使用新密码登录' });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '重置密码失败' });
        }
        return;
      }

      // 账号注销：删除用户、会话与云端同步数据（本机数据由客户端自行保留）
      if (pathname === '/api/auth/delete-account' && req.method === 'POST') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return;
        }
        try {
          const body = await readJsonBody(req, 16 * 1024);
          const password = String(body.password || '');
          if (user.password_hash && !verifyPassword(password, user.password_salt, user.password_hash)) {
            sendJson(res, 401, { ok: false, error: '密码不正确，账号未注销' });
            return;
          }
          store.deleteUser(user.id);
          sendJson(res, 200, { ok: true, deleted: true });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '注销失败' });
        }
        return;
      }

      if (pathname === '/api/auth/me' && req.method === 'GET') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return;
        }
        sendJson(res, 200, { ok: true, user: publicUserView(user) });
        return;
      }

      if (pathname === '/api/auth/profile' && (req.method === 'PATCH' || req.method === 'POST')) {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '请先登录后修改云端资料' });
          return;
        }
        try {
          const body = await readJsonBody(req, 512 * 1024);
          const patch = {};
          if (body.nickname !== undefined) {
            patch.nickname = sanitizeNickname(body.nickname, user.nickname);
          }
          if (body.avatarUrl !== undefined) {
            const cleanUrl = sanitizeAvatarUrl(body.avatarUrl);
            if (cleanUrl === null) {
              sendJson(res, 400, { ok: false, error: '头像格式不支持或超过 360KB 大小限制' });
              return;
            }
            patch.avatar_url = cleanUrl ?? null;
          }
          if (body.avatarPreset !== undefined) {
            patch.avatar_preset = sanitizeAvatarPreset(body.avatarPreset);
          }
          const updated = store.updateUserProfile(user.id, patch) || user;
          const key = userSyncKey(updated.id);
          const curPayload = store.get(key) ?? createEmptyPayload();
          const syncedPayload = syncProfileIntoPayload(updated, curPayload);
          store.set(key, syncedPayload);
          sendJson(res, 200, { ok: true, user: publicUserView(updated), profile: syncedPayload.profile });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '更新资料失败' });
        }
        return;
      }

      if (pathname === '/api/account/sync' && req.method === 'GET') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return;
        }
        const cv = extractClientVersion(req, null);
        store.touchUserClientVersion(user.id, cv.appVersion, cv.versionCode, Date.now());
        const key = userSyncKey(user.id);
        const payload = syncProfileIntoPayload(user, store.get(key) ?? createEmptyPayload());
        sendJson(res, 200, { ok: true, user: publicUserView(user), payload, syncedAt: Date.now() });
        return;
      }

      if (pathname === '/api/account/sync' && req.method === 'POST') {
        const token = extractBearerToken(req);
        let user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return;
        }
        try {
          const body = await readJsonBody(req);
          const incoming = body.payload || createEmptyPayload();
          // If client edited profile offline and has a newer updatedAt, adopt it safely
          if (incoming.profile && Number(incoming.profile.updatedAt || 0) > Number(user.updated_at || 0)) {
            const patch = {
              nickname: sanitizeNickname(incoming.profile.nickname, user.nickname),
              avatar_preset: sanitizeAvatarPreset(incoming.profile.avatarPreset),
            };
            const cleanAvatar = sanitizeAvatarUrl(incoming.profile.avatarUrl);
            if (cleanAvatar !== null) {
              patch.avatar_url = cleanAvatar ?? null;
            }
            user = store.updateUserProfile(user.id, patch) || user;
          }
          const key = userSyncKey(user.id);
          const existing = store.get(key) ?? createEmptyPayload();
          const { payload: merged, dropped } = mergeSyncPayloadsWithStats(existing, incoming);
          const finalPayload = syncProfileIntoPayload(user, merged);
          store.set(key, finalPayload);
          const cv = extractClientVersion(req, body);
          store.touchUserClientVersion(user.id, cv.appVersion, cv.versionCode, Date.now());
          sendJson(res, 200, {
            ok: true,
            user: publicUserView(user),
            payload: finalPayload,
            syncedAt: Date.now(),
            // 超出上限被截断的条目数：客户端据此提示用户，不再静默丢数据。
            dropped,
          });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '云同步失败' });
        }
        return;
      }

      // ===== 云同步 v2：分桶哈希增量同步 + gzip 压缩 + 最近 5 份云端时光机快照 =====
      if (pathname === '/api/account/sync/v2' && req.method === 'POST') {
        const token = extractBearerToken(req);
        let user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return;
        }
        try {
          const body = await readJsonBody(req);
          const incoming = body.payload || createEmptyPayload();
          if (incoming.profile && Number(incoming.profile.updatedAt || 0) > Number(user.updated_at || 0)) {
            const patch = {
              nickname: sanitizeNickname(incoming.profile.nickname, user.nickname),
              avatar_preset: sanitizeAvatarPreset(incoming.profile.avatarPreset),
            };
            const cleanAvatar = sanitizeAvatarUrl(incoming.profile.avatarUrl);
            if (cleanAvatar !== null) {
              patch.avatar_url = cleanAvatar ?? null;
            }
            user = store.updateUserProfile(user.id, patch) || user;
          }
          const key = userSyncKey(user.id);
          const existing = store.get(key) ?? createEmptyPayload();
          const prevHashes = computeSyncBucketHashes(existing);
          const { payload: merged, dropped } = mergeSyncPayloadsWithStats(existing, incoming);
          const finalPayload = syncProfileIntoPayload(user, merged);
          store.set(key, finalPayload);
          const nextHashes = computeSyncBucketHashes(finalPayload);
          const clientHashes = body.bucketHashes && typeof body.bucketHashes === 'object' ? body.bucketHashes : null;
          const changedBuckets = SYNC_BUCKETS.filter((b) => !clientHashes || clientHashes[b] !== nextHashes[b]);
          const storeChanged = SYNC_BUCKETS.some((b) => prevHashes[b] !== nextHashes[b]);
          const hasMeaningfulExisting =
            Array.isArray(existing.records) && existing.records.length > 0 ||
            Array.isArray(existing.mistakes) && existing.mistakes.length > 0 ||
            Object.keys(existing.idiomProgress || {}).length > 0;
          if (body.createSnapshot === true || (storeChanged && hasMeaningfulExisting)) {
            const label = typeof body.snapshotLabel === 'string' && body.snapshotLabel.trim()
              ? body.snapshotLabel.trim()
              : `自动快照 (${new Date().toLocaleDateString('zh-CN')})`;
            store.saveSyncSnapshot(user.id, label, finalPayload);
          }
          const cv = extractClientVersion(req, body);
          store.touchUserClientVersion(user.id, cv.appVersion, cv.versionCode, Date.now());
          const deltaPayload = body.deltaOnly
            ? Object.fromEntries(changedBuckets.map((b) => [b, finalPayload[b]]))
            : undefined;
          const responseData = {
            ok: true,
            user: publicUserView(user),
            bucketHashes: nextHashes,
            changedBuckets,
            snapshotCount: store.listSyncSnapshots(user.id, 5).length,
            syncedAt: Date.now(),
            dropped,
          };
          if (body.deltaOnly) {
            responseData.deltaPayload = deltaPayload;
          } else {
            responseData.payload = finalPayload;
          }
          sendCompressedJson(req, res, 200, responseData);
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '云同步 v2 失败' });
        }
        return;
      }

      if (pathname === '/api/account/snapshots' && req.method === 'GET') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          snapshots: store.listSyncSnapshots(user.id, 10),
        });
        return;
      }

      if (pathname === '/api/account/snapshots/restore' && req.method === 'POST') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return;
        }
        try {
          const body = await readJsonBody(req, 64 * 1024);
          const snapshotId = String(body.snapshotId || '').trim();
          if (!snapshotId) {
            sendJson(res, 400, { ok: false, error: '缺少 snapshotId' });
            return;
          }
          const snap = store.getSyncSnapshot(user.id, snapshotId);
          if (!snap || !snap.payload) {
            sendJson(res, 404, { ok: false, error: '云端快照不存在或无权访问' });
            return;
          }
          const key = userSyncKey(user.id);
          const current = store.get(key);
          if (current) {
            store.saveSyncSnapshot(user.id, '回滚前自动保护快照', current);
          }
          const restored = syncProfileIntoPayload(user, { ...snap.payload, updatedAt: Date.now() });
          store.set(key, restored);
          sendCompressedJson(req, res, 200, {
            ok: true,
            user: publicUserView(user),
            restoredId: snap.id,
            payload: restored,
            snapshots: store.listSyncSnapshots(user.id, 5),
            syncedAt: Date.now(),
          });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '恢复云端快照失败' });
        }
        return;
      }

      if (pathname === '/api/account/snapshots/note' && req.method === 'POST') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return;
        }
        try {
          const body = await readJsonBody(req, 16 * 1024);
          const snapshotId = String(body.snapshotId || '').trim();
          if (!snapshotId) {
            sendJson(res, 400, { ok: false, error: '缺少 snapshotId' });
            return;
          }
          const note = body.note == null ? '' : String(body.note);
          const updated = store.updateSyncSnapshotNote(user.id, snapshotId, note);
          if (!updated) {
            sendJson(res, 404, { ok: false, error: '云端快照不存在或无权访问' });
            return;
          }
          sendJson(res, 200, {
            ok: true,
            snapshots: store.listSyncSnapshots(user.id, 10),
          });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '更新快照备注失败' });
        }
        return;
      }

      if (pathname === '/api/account/sync/stats' && req.method === 'GET') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          stats: store.getUserSyncStats(user.id),
        });
        return;
      }

      // ===== 公开全端温柔公告 & 熟人自习室（伴学加油） =====
      if (pathname === '/api/announcement' && (req.method === 'GET' || req.method === 'HEAD')) {
        const ann = store.getAnnouncement();
        sendJson(res, 200, {
          ok: true,
          announcement: ann.enabled
            ? ann
            : { enabled: false, title: '', body: '', updatedAt: ann.updatedAt ?? null },
        });
        return;
      }

      if (pathname === '/api/study-room' && req.method === 'GET') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '请先登录后进入熟人自习室' });
          return;
        }
        const { dayKey, startOfToday } = getLocalDayKey();
        const members = store.listStudyRoomMembers(user.id, dayKey, startOfToday);
        const activeTodayCount = members.filter((m) => m.checkedIn).length;
        const ann = store.getAnnouncement();
        sendJson(res, 200, {
          ok: true,
          dayKey,
          activeTodayCount,
          members,
          announcement: ann.enabled
            ? ann
            : { enabled: false, title: '', body: '', updatedAt: ann.updatedAt ?? null },
        });
        return;
      }

      if (pathname === '/api/study-room/cheer' && req.method === 'POST') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '请先登录后再给伙伴加油' });
          return;
        }
        try {
          const body = await readJsonBody(req, 8 * 1024);
          const targetUserId = String(body.targetUserId || '').trim();
          if (!targetUserId) {
            sendJson(res, 400, { ok: false, error: '缺少目标用户 id' });
            return;
          }
          if (targetUserId === user.id) {
            sendJson(res, 400, { ok: false, error: '自己不用给自己点加油啦，去点点伙伴吧' });
            return;
          }
          const target = store.findUserById(targetUserId);
          if (!target) {
            sendJson(res, 404, { ok: false, error: '未找到该自习伙伴' });
            return;
          }
          const { dayKey } = getLocalDayKey();
          const result = store.cheerStudyMate(user.id, targetUserId, dayKey);
          sendJson(res, 200, {
            ok: true,
            dayKey,
            targetUserId,
            alreadyCheered: result.alreadyCheered,
            cheersToday: result.cheersToday,
          });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '加油失败' });
        }
        return;
      }

      // Curated Political Theory Pack API (read-only, offline-fallback friendly)
      if (pathname === '/api/content/theory' && (req.method === 'GET' || req.method === 'HEAD')) {
        sendJson(res, 200, {
          ok: true,
          version: THEORY_PACK_VERSION,
          updatedAt: '2026-12-04',
          count: POLITICAL_THEORY_CARDS.length,
          cards: POLITICAL_THEORY_CARDS,
        });
        return;
      }

      // Monthly Current Affairs Hotspots Hot-Update Pack
      if (pathname === '/api/content/hotspots' && (req.method === 'GET' || req.method === 'HEAD')) {
        const pack = readHotspotsPack(dataDir);
        sendJson(res, 200, {
          ok: true,
          packVersion: pack.packVersion,
          updatedAt: pack.updatedAt,
          count: pack.items.length,
          items: pack.items,
        });
        return;
      }

      // Lightweight OTA Web/Capacitor Bundle Manifest
      if (pathname === '/api/ota/manifest' && (req.method === 'GET' || req.method === 'HEAD')) {
        const authority = (() => {
          try {
            return JSON.parse(fs.readFileSync(path.join(rootDir, 'version.json'), 'utf8'));
          } catch {
            return {};
          }
        })();
        const ota = buildOtaManifest(webDistDir);
        sendJson(res, 200, {
          ok: true,
          otaReady: ota.otaReady,
          version: String(authority.version || '0.0.15'),
          versionCode: Number(authority.versionCode || 25),
          bundleHash: ota.bundleHash,
          assetCount: ota.assetCount,
          updatedAt: ota.updatedAt,
        });
        return;
      }

      // Lightweight Content Errata & Suggestion Feedback Endpoint
      if (pathname === '/api/feedback/count' && (req.method === 'GET' || req.method === 'HEAD')) {
        sendJson(res, 200, { ok: true, total: store.countFeedback() });
        return;
      }

      // ===== 管理后台登录 / 登出 =====
      if (pathname === '/api/admin/login' && req.method === 'POST') {
        if (!adminPasswordHash && !adminPasswordPlain) {
          sendJson(res, 503, {
            ok: false,
            configured: false,
            error: '服务器尚未配置管理员密码（ADMIN_PASSWORD_HASH），后台登录不可用',
          });
          return;
        }
        const ipCheck = limiter.check(`adminlogin:ip:${getClientIp(req)}`, 10, 15 * 60_000);
        if (!ipCheck.allowed) {
          sendJson(
            res,
            429,
            { ok: false, error: '登录尝试过于频繁，请稍后再试', retryAfterSec: ipCheck.retryAfterSec },
            { 'Retry-After': String(ipCheck.retryAfterSec) }
          );
          return;
        }
        try {
          const body = await readJsonBody(req, 8 * 1024);
          const username = String(body.username || '').trim();
          const password = String(body.password || '');
          // 账号名与密码都用常量时间比较，避免逐字符探测
          const okUser = safeTokenEquals(username, adminUsername);
          const okPass = verifyAdminPassword(password);
          if (!okUser || !okPass) {
            sendJson(res, 401, { ok: false, error: '账号或密码不正确' });
            return;
          }
          limiter.reset(`adminlogin:ip:${getClientIp(req)}`);
          const session = adminSessions.create(adminUsername);
          store.addAuditLog({
            actor: adminUsername,
            action: 'admin_login',
            target: adminUsername,
            detail: '管理员登录后台',
          });
          const secure = isHttpsRequest(req) ? '; Secure' : '';
          sendJson(
            res,
            200,
            {
              ok: true,
              username: adminUsername,
              token: session.token,
              expiresAt: session.expiresAt,
            },
            {
              'Set-Cookie':
                `${ADMIN_SESSION_COOKIE}=${session.token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(
                  ADMIN_SESSION_TTL_MS / 1000
                )}${secure}`,
            }
          );
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '登录失败' });
        }
        return;
      }

      if (pathname === '/api/admin/logout' && req.method === 'POST') {
        const token = readCookie(req, ADMIN_SESSION_COOKIE) || extractBearerToken(req);
        adminSessions.revoke(token);
        sendJson(
          res,
          200,
          { ok: true },
          { 'Set-Cookie': `${ADMIN_SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0` }
        );
        return;
      }

      // ===== 管理后台 API：账号密码会话（Cookie/Bearer）或 ADMIN_TOKEN =====
      if (pathname.startsWith('/api/admin/')) {
        if (!adminConfigured()) {
          sendJson(res, 503, {
            ok: false,
            configured: false,
            error: '服务器尚未配置管理员口令（ADMIN_PASSWORD_HASH 或 ADMIN_TOKEN），管理后台不可用',
          });
          return;
        }
        const auth = adminAuthenticate(req);
        if (!auth.ok) {
          sendJson(res, 401, { ok: false, error: '登录已失效，请重新登录' });
          return;
        }
        // Cookie 会话下的写操作要求自定义头，阻断跨站表单伪造
        if (auth.fromCookie && req.method !== 'GET' && String(req.headers['x-admin-request'] || '') !== '1') {
          sendJson(res, 403, { ok: false, error: '缺少 X-Admin-Request 请求头（跨站保护）' });
          return;
        }

        if (pathname === '/api/admin/session' && req.method === 'GET') {
          sendJson(res, 200, {
            ok: true,
            username: auth.username,
            via: auth.via,
            expiresAt: auth.expiresAt ?? null,
            loginConfigured: adminPasswordHash.length > 0 || adminPasswordPlain.length > 0,
          });
          return;
        }

        if (pathname === '/api/admin/overview' && req.method === 'GET') {
          const stats = store.adminStats();
          const now = stats.now || Date.now();
          const days = 7;
          const reg = buildDailySeries(stats.userCreatedAt, days, now);
          const fb = buildDailySeries(stats.feedbackCreatedAt, days, now);
          const sy = buildDailySeries(stats.syncUpdatedAt, days, now);
          const release = getReleaseStatus();
          sendJson(res, 200, {
            ok: true,
            now,
            seriesStart: reg.start,
            days,
            users: {
              total: stats.usersTotal,
              compliant: stats.usersCompliant,
              nonCompliant: stats.usersTotal - stats.usersCompliant,
            },
            invites: {
              total: stats.invitesTotal,
              available: stats.invitesAvailable,
              used: stats.invitesUsed,
            },
            feedback: { total: stats.feedbackTotal, open: stats.feedbackOpen },
            sync: { profiles: stats.syncProfiles, bytes: stats.syncBytes },
            syncV2: {
              snapshots: stats.syncSnapshotsTotal || 0,
              snapshotBytes: stats.syncSnapshotsBytes || 0,
              usersWithSnapshots: stats.syncSnapshotUsers || 0,
            },
            trends: {
              registrations: reg.buckets,
              feedback: fb.buckets,
              syncs: sy.buckets,
            },
            clientVersions: stats.clientVersions || [],
            system: {
              version: release.manifest?.latest?.version || null,
              versionCode:
                release.manifest?.latest?.versionCode == null
                  ? null
                  : Number(release.manifest.latest.versionCode),
              apkReady: Boolean(release.apkInfo),
              apkVersion: release.fileVersion || null,
              apkBytes: release.apkInfo ? release.apkInfo.stat.size : 0,
              releaseMismatch: release.mismatch,
              storageEngine: store.engine,
              rateLimitBuckets: limiter.size(),
              adminSessions: adminSessions.size(),
              wechatConfigured: Boolean(process.env.WECHAT_APP_ID && process.env.WECHAT_APP_SECRET),
            },
          });
          return;
        }

        if (pathname === '/api/admin/invites' && req.method === 'GET') {
          const limitRaw = Number(url.searchParams.get('limit') || 100);
          const limit = Number.isFinite(limitRaw)
            ? Math.min(500, Math.max(1, Math.trunc(limitRaw)))
            : 100;
          sendJson(res, 200, { ok: true, codes: store.listInviteCodes(limit) });
          return;
        }

        if (pathname === '/api/admin/invites' && req.method === 'POST') {
          try {
            const body = await readJsonBody(req, 64 * 1024);
            const countRaw = Number(body.count ?? 1);
            const count = Number.isFinite(countRaw)
              ? Math.min(50, Math.max(1, Math.trunc(countRaw)))
              : 1;
            const maxUsesRaw = Number(body.maxUses ?? 1);
            const maxUses = Number.isFinite(maxUsesRaw)
              ? Math.min(500, Math.max(1, Math.trunc(maxUsesRaw)))
              : 1;
            const note = String(body.note || '').trim().slice(0, 120);
            const daysRaw = Number(body.expiresInDays ?? 0);
            const days = Number.isFinite(daysRaw)
              ? Math.min(3650, Math.max(0, Math.trunc(daysRaw)))
              : 0;
            const now = Date.now();
            const expiresAt = days > 0 ? now + days * 24 * 3600_000 : null;
            const created = [];
            for (let i = 0; i < count; i += 1) {
              let code = null;
              for (let attempt = 0; attempt < 8; attempt += 1) {
                const candidate = generateInviteCode();
                if (!store.findInviteCode(candidate)) {
                  code = candidate;
                  break;
                }
              }
              if (!code) continue;
              const row = store.createInviteCode({ code, maxUses, note, expiresAt, createdAt: now });
              if (row) {
                created.push({
                  code,
                  maxUses,
                  usedCount: 0,
                  note,
                  expiresAt,
                  disabled: false,
                  createdAt: now,
                });
              }
            }
            if (created.length === 0) {
              sendJson(res, 500, { ok: false, error: '生成邀请码失败，请重试' });
              return;
            }
            store.addAuditLog({
              actor: auth.username,
              action: 'create_invites',
              target: created.map((c) => c.code).join(','),
              detail: `生成 ${created.length} 个邀请码（每码 ${maxUses} 次${note ? ' · ' + note : ''}）`,
            });
            sendJson(res, 200, { ok: true, codes: created });
          } catch (err) {
            sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '创建邀请码失败' });
          }
          return;
        }

        if (pathname === '/api/admin/invites' && req.method === 'PATCH') {
          try {
            const body = await readJsonBody(req, 16 * 1024);
            const code = normalizeInviteCode(body.code);
            if (!code) {
              sendJson(res, 400, { ok: false, error: '邀请码格式不正确' });
              return;
            }
            const disabled = Boolean(body.disabled);
            if (!store.setInviteCodeDisabled(code, disabled)) {
              sendJson(res, 404, { ok: false, error: '邀请码不存在' });
              return;
            }
            store.addAuditLog({
              actor: auth.username,
              action: 'toggle_invite',
              target: code,
              detail: disabled ? '停用邀请码' : '启用邀请码',
            });
            sendJson(res, 200, { ok: true, code, disabled });
          } catch (err) {
            sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '更新邀请码失败' });
          }
          return;
        }

        if (pathname === '/api/admin/users' && req.method === 'GET') {
          const limitRaw = Number(url.searchParams.get('limit') || 200);
          const limit = Number.isFinite(limitRaw)
            ? Math.min(500, Math.max(1, Math.trunc(limitRaw)))
            : 200;
          const q = String(url.searchParams.get('q') || '').trim().toLowerCase();
          const compliantFilter = url.searchParams.get('compliant');
          let users = store.listUsersAdmin(limit);
          if (q) {
            users = users.filter(
              (u) =>
                String(u.username || '').toLowerCase().includes(q) ||
                String(u.nickname || '').toLowerCase().includes(q) ||
                String(u.inviteCode || '').toLowerCase().includes(q)
            );
          }
          if (compliantFilter === '1' || compliantFilter === '0') {
            const want = compliantFilter === '1';
            users = users.filter((u) => u.compliant === want);
          }
          sendJson(res, 200, { ok: true, total: store.countUsers(), users });
          return;
        }

        if (pathname === '/api/admin/users' && req.method === 'PATCH') {
          try {
            const body = await readJsonBody(req, 16 * 1024);
            const id = String(body.id || '').trim();
            if (!id) {
              sendJson(res, 400, { ok: false, error: '缺少用户 id' });
              return;
            }
            if (body.compliant === undefined) {
              sendJson(res, 400, { ok: false, error: '没有可更新的字段' });
              return;
            }
            const compliant = Boolean(body.compliant);
            if (!store.setUserCompliant(id, compliant)) {
              sendJson(res, 404, { ok: false, error: '用户不存在' });
              return;
            }
            store.addAuditLog({
              actor: auth.username,
              action: 'toggle_user_compliant',
              target: id,
              detail: compliant ? '恢复合规' : '取消合规',
            });
            sendJson(res, 200, { ok: true, id, compliant });
          } catch (err) {
            sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '更新失败' });
          }
          return;
        }

        if (pathname === '/api/admin/users' && req.method === 'DELETE') {
          try {
            const body = await readJsonBody(req, 16 * 1024);
            const id = String(body.id || '').trim();
            const confirmUsername = String(body.confirmUsername || '').trim();
            const target = store.findUserById(id);
            if (!target) {
              sendJson(res, 404, { ok: false, error: '用户不存在' });
              return;
            }
            // 删除是不可逆操作：必须回填该账号名确认
            if (!confirmUsername || confirmUsername !== (target.username || '')) {
              sendJson(res, 400, { ok: false, error: '请输入正确的账号名以确认删除' });
              return;
            }
            store.deleteUser(id);
            store.addAuditLog({
              actor: auth.username,
              action: 'delete_user',
              target: target.username || id,
              detail: '删除用户及云端数据',
            });
            sendJson(res, 200, { ok: true, deleted: true, id });
          } catch (err) {
            sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '删除失败' });
          }
          return;
        }

        if (pathname === '/api/admin/users/reset-password' && req.method === 'POST') {
          try {
            const body = await readJsonBody(req, 16 * 1024);
            const id = String(body.id || '').trim();
            if (!id) {
              sendJson(res, 400, { ok: false, error: '缺少用户 id' });
              return;
            }
            const target = store.findUserById(id);
            if (!target) {
              sendJson(res, 404, { ok: false, error: '用户不存在' });
              return;
            }
            const customRaw = body.newPassword == null ? '' : String(body.newPassword).trim();
            if (customRaw && (customRaw.length < 6 || customRaw.length > 128)) {
              sendJson(res, 400, { ok: false, error: '临时密码长度需在 6 到 128 位之间' });
              return;
            }
            const temporaryPassword = customRaw || generateTempPassword(8);
            const { salt, hash } = hashPassword(temporaryPassword);
            store.updateUserPassword(target.id, hash, salt);
            store.revokeUserSessions(target.id);
            store.addAuditLog({
              actor: auth.username,
              action: 'reset_user_password',
              target: target.username || target.id,
              detail: customRaw ? '指定新密码重置并吊销旧会话' : '生成随机临时密码并吊销旧会话',
            });
            sendJson(res, 200, {
              ok: true,
              id: target.id,
              username: target.username || '',
              temporaryPassword,
            });
          } catch (err) {
            sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '重置密码失败' });
          }
          return;
        }

        if (pathname === '/api/admin/feedback' && req.method === 'GET') {
          const limitRaw = Number(url.searchParams.get('limit') || 200);
          const limit = Number.isFinite(limitRaw)
            ? Math.min(500, Math.max(1, Math.trunc(limitRaw)))
            : 200;
          const kind = String(url.searchParams.get('kind') || '').trim();
          const status = String(url.searchParams.get('status') || '').trim();
          let entries = store.listFeedbackAdmin(limit);
          if (kind) entries = entries.filter((e) => e.kind === kind);
          if (status) entries = entries.filter((e) => e.status === status);
          sendJson(res, 200, {
            ok: true,
            total: store.countFeedback(),
            entries,
          });
          return;
        }

        if (pathname === '/api/admin/feedback' && req.method === 'PATCH') {
          try {
            const body = await readJsonBody(req, 32 * 1024);
            const id = String(body.id || '').trim();
            if (!id) {
              sendJson(res, 400, { ok: false, error: '缺少反馈 id' });
              return;
            }
            const patch = {};
            if (body.status !== undefined) {
              const s = String(body.status);
              if (!['open', 'handled'].includes(s)) {
                sendJson(res, 400, { ok: false, error: '状态只能是 open 或 handled' });
                return;
              }
              patch.status = s;
              patch.handledAt = s === 'handled' ? Date.now() : null;
            }
            if (body.adminNote !== undefined) {
              patch.adminNote = String(body.adminNote).slice(0, 500);
            }
            const updated = store.updateFeedback(id, patch);
            if (!updated) {
              sendJson(res, 404, { ok: false, error: '反馈不存在' });
              return;
            }
            store.addAuditLog({
              actor: auth.username,
              action: 'update_feedback',
              target: id,
              detail: `状态=${updated.status}${updated.adminNote ? ' · ' + updated.adminNote : ''}`,
            });
            sendJson(res, 200, { ok: true, entry: updated });
          } catch (err) {
            sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '更新失败' });
          }
          return;
        }

        if (pathname === '/api/admin/announcement' && req.method === 'GET') {
          sendJson(res, 200, { ok: true, announcement: store.getAnnouncement() });
          return;
        }

        if (pathname === '/api/admin/announcement' && req.method === 'POST') {
          try {
            const body = await readJsonBody(req, 16 * 1024);
            const title = String(body.title || '').replace(/[\r\n\t]+/g, ' ').trim();
            const content = String(body.body || '').trim();
            if (title.length > 60) {
              sendJson(res, 400, { ok: false, error: '公告标题最多 60 字' });
              return;
            }
            if (content.length > 240) {
              sendJson(res, 400, { ok: false, error: '公告正文最多 240 字' });
              return;
            }
            const next = store.setAnnouncement({
              title,
              body: content,
              enabled: Boolean(body.enabled) && Boolean(title || content),
              updatedAt: Date.now(),
              updatedBy: auth.username,
            });
            store.addAuditLog({
              actor: auth.username,
              action: 'update_announcement',
              target: next.enabled ? next.title || '公告' : '下线公告',
              detail: next.enabled ? `发布公告：${(next.title || next.body).slice(0, 60)}` : '已下线/清空全端公告',
            });
            sendJson(res, 200, { ok: true, announcement: next });
          } catch (err) {
            sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '保存公告失败' });
          }
          return;
        }

        if (
          pathname.startsWith('/api/admin/users/') &&
          pathname.endsWith('/detail') &&
          req.method === 'GET'
        ) {
          const encodedId = pathname.slice('/api/admin/users/'.length, -'/detail'.length);
          const userId = safeDecodeURIComponent(encodedId);
          if (!userId || userId.includes('/')) {
            sendJson(res, 400, { ok: false, error: '用户 id 格式不正确' });
            return;
          }
          const detail = store.getUserDetailAdmin(userId);
          if (!detail) {
            sendJson(res, 404, { ok: false, error: '用户不存在' });
            return;
          }
          sendJson(res, 200, { ok: true, detail });
          return;
        }

        if (pathname === '/api/admin/audit-logs' && req.method === 'GET') {
          const limitRaw = Number(url.searchParams.get('limit') || 80);
          const limit = Number.isFinite(limitRaw)
            ? Math.min(200, Math.max(1, Math.trunc(limitRaw)))
            : 80;
          sendJson(res, 200, { ok: true, logs: store.listAuditLogs(limit) });
          return;
        }

        if (pathname === '/api/admin/hotspots' && req.method === 'PUT') {
          try {
            const body = await readJsonBody(req, 128 * 1024);
            const items = Array.isArray(body.items) ? body.items : null;
            if (!items || items.length === 0) {
              sendJson(res, 400, { ok: false, error: 'items 必须为非空数组' });
              return;
            }
            const pack = {
              packVersion: String(body.packVersion || `hot-${new Date().toISOString().slice(0, 10)}`),
              updatedAt: new Date().toISOString().slice(0, 10),
              items,
            };
            fs.mkdirSync(dataDir, { recursive: true });
            fs.writeFileSync(path.join(dataDir, 'hotspots.json'), JSON.stringify(pack, null, 2), 'utf8');
            store.addAuditLog({
              actor: auth.username,
              action: 'update_hotspots',
              target: pack.packVersion,
              detail: `热更新时政月报共 ${items.length} 条`,
            });
            sendJson(res, 200, { ok: true, ...pack });
          } catch (err) {
            sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '保存热点包失败' });
          }
          return;
        }

        sendJson(res, 404, { ok: false, error: '未知的管理后台接口' });
        return;
      }

      // 管理员读取反馈列表（账号密码会话或 ADMIN_TOKEN）
      if (pathname === '/api/feedback' && req.method === 'GET') {
        if (!adminConfigured()) {
          sendJson(res, 503, {
            ok: false,
            configured: false,
            error: '服务器尚未配置管理员口令，暂时无法读取反馈列表',
          });
          return;
        }
        const auth = adminAuthenticate(req);
        if (!auth.ok) {
          sendJson(res, 401, { ok: false, error: '登录已失效，请重新登录' });
          return;
        }
        const limitRaw = Number(url.searchParams.get('limit') || 50);
        const limit = Number.isFinite(limitRaw)
          ? Math.min(200, Math.max(1, Math.trunc(limitRaw)))
          : 50;
        sendJson(res, 200, {
          ok: true,
          total: store.countFeedback(),
          limit,
          entries: store.listFeedback(limit),
        });
        return;
      }

      if (pathname === '/api/feedback' && req.method === 'POST') {
        try {
          const fbCheck = limiter.check(
            `feedback:ip:${getClientIp(req)}`,
            rateLimits.feedbackPerIp.max,
            rateLimits.feedbackPerIp.windowMs
          );
          if (!fbCheck.allowed) {
            sendJson(
              res,
              429,
              { ok: false, error: '反馈提交过于频繁，请稍后再试', retryAfterSec: fbCheck.retryAfterSec },
              { 'Retry-After': String(fbCheck.retryAfterSec) }
            );
            return;
          }
          const body = await readJsonBody(req, 64 * 1024);
          const rawKind = String(body.kind || 'suggestion').trim();
          // invite = 官网邀请码申请表（复用本接口，零新表零迁移）；未知 kind 仍归一为 suggestion。
          const kind = ['errata', 'suggestion', 'bug', 'invite'].includes(rawKind) ? rawKind : 'suggestion';
          const message = String(body.message || '').trim();
          if (message.length < 2 || message.length > 1000) {
            sendJson(res, 400, { ok: false, error: '反馈内容长度需在 2 到 1000 字之间' });
            return;
          }
          const entry = {
            id: `fb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
            kind,
            targetId: body.targetId ? String(body.targetId).slice(0, 100) : undefined,
            targetTitle: body.targetTitle ? String(body.targetTitle).slice(0, 160) : undefined,
            message,
            appVersion: body.appVersion ? String(body.appVersion).slice(0, 40) : undefined,
            versionCode: Number.isFinite(Number(body.versionCode)) ? Number(body.versionCode) : undefined,
            createdAt: Date.now(),
          };
          store.addFeedback(entry);
          sendJson(res, 200, { ok: true, id: entry.id, total: store.countFeedback() });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Bad request' });
        }
        return;
      }

      if (pathname === '/api/release' && (req.method === 'GET' || req.method === 'HEAD')) {
        // 显式对账通道：?reconcile=1 跳过 SHA 缓存直接重算，只对持管理凭据的运维开放。
        // 客户端启动检测更新永远走缓存（不传 reconcile）；APK 5MB+ 时每请求同步读盘 +
        // SHA256 要 10–25ms 并阻塞事件循环，公开无认证端点扛不住 50–100 req/s 的刷。
        const wantsReconcile = url.searchParams.get('reconcile') === '1';
        if (wantsReconcile && !(adminConfigured() && adminAuthenticate(req).ok)) {
          sendJson(res, 403, {
            ok: false,
            error: 'reconcile 需要管理员凭据（X-Admin-Token / Authorization / 管理会话 Cookie）',
          });
          return;
        }
        const status = getReleaseStatus();
        const { manifest, apkInfo } = status;
        // 权威版本只来自 releases.json；清单缺失时不再编造，最多退回 APK 文件名里的版本。
        // 严格模式下清单声明的版本与 APK 实际版本对不上，也一律不下发 version——
        // 宁可让客户端走 offline 降级，也不发一个对不上的版本号出去。
        const fileVersion = status.fileVersion;
        const manifestVersion = status.declaredVersion;
        const versionConflict = Boolean(
          strictMode && manifestVersion && fileVersion && manifestVersion !== fileVersion
        );
        const declaredVersion = manifestVersion || fileVersion;
        // 严格模式下只要有任何不一致（文件名版本对不上 / 清单点名的包缺失 / sidecar 真实版本对不上），
        // 都不下发 version——否则「旧 APK 改名 + 手改清单」仍会被下发一个假版本号。
        const versionAllowed =
          !versionConflict &&
          (!strictMode || !status.mismatch) &&
          Boolean(declaredVersion) &&
          (!strictMode || Boolean(apkInfo));
        const rawVersionCode = manifest?.latest?.versionCode;
        const versionCode = rawVersionCode == null ? null : Number(rawVersionCode);
        const versionFields = versionAllowed
          ? { version: declaredVersion, ...(versionCode == null ? {} : { versionCode }) }
          : {};
        const forceUpdate = Boolean(manifest?.latest?.forceUpdate);

        if (!apkInfo) {
          sendJson(res, 200, {
            ok: true,
            apkReady: false,
            appName: manifest?.appName || '小岸',
            slogan: manifest?.slogan || '公考这一路，小岸陪着你',
            subtitle: manifest?.subtitle || '',
            ...versionFields,
            channel: manifest?.latest?.channel ?? 'release',
            forceUpdate,
            releaseDate: manifest?.latest?.releaseDate ?? new Date().toISOString().slice(0, 10),
            minAndroid: manifest?.latest?.minAndroid ?? 'Android 8.0+',
            filename:
              manifest?.latest?.filename ||
              (declaredVersion ? `小岸-v${declaredVersion}.apk` : '小岸.apk'),
            downloadName:
              manifest?.latest?.downloadName ||
              (declaredVersion ? `xiaoan-v${declaredVersion}.apk` : 'xiaoan.apk'),
            sizeBytes: 0,
            sizeText: '待发布打包',
            sha256: '',
            updatedAt: Date.now(),
            downloadUrl: '/download/apk',
            mirrorDownloadUrl: manifest?.latest?.mirrorDownloadUrl || '',
            portalUrl: '/',
            webAppUrl: '/app/',
            highlights: manifest?.latest?.highlights ?? [],
            history: manifest?.history ?? [],
          });
          return;
        }

        const version = manifestVersion || fileVersion;
        const downloadName =
          manifest?.latest?.downloadName ||
          (version ? `xiaoan-v${version}.apk` : 'xiaoan.apk');
        // SHA 来自缓存（key 含 ctimeMs）：换包后 stat 变化必然换 key，不会发旧哈希；
        // 只有 ?reconcile=1（管理凭据）才绕过缓存重算。
        const sha256 = getFileSha256(apkInfo.fullPath, apkInfo.stat, wantsReconcile ? { fresh: true } : {});
        sendJson(res, 200, {
          ok: true,
          apkReady: true,
          appName: manifest?.appName || '小岸',
          slogan: manifest?.slogan || '公考这一路，小岸陪着你',
          subtitle: manifest?.subtitle || '',
          ...versionFields,
          channel: manifest?.latest?.channel ?? 'release',
          forceUpdate,
          releaseDate:
            manifest?.latest?.releaseDate ?? new Date(apkInfo.stat.mtimeMs).toISOString().slice(0, 10),
          minAndroid: manifest?.latest?.minAndroid ?? 'Android 8.0+',
          filename: apkInfo.filename,
          downloadName,
          sizeBytes: apkInfo.stat.size,
          sizeText: formatBytes(apkInfo.stat.size),
          sha256,
          updatedAt: apkInfo.stat.mtimeMs,
          downloadUrl: '/download/apk',
          mirrorDownloadUrl: manifest?.latest?.mirrorDownloadUrl || '',
          portalUrl: '/',
          webAppUrl: '/app/',
          highlights: manifest?.latest?.highlights ?? [],
          history: manifest?.history ?? [],
        });
        return;
      }

      if (
        (pathname === '/download/apk' ||
          (pathname.startsWith('/download/') && pathname.toLowerCase().endsWith('.apk'))) &&
        (req.method === 'GET' || req.method === 'HEAD')
      ) {
        const manifest = readReleaseManifest(manifestPath);
        let apkInfo = null;
        if (pathname === '/download/apk') {
          apkInfo = resolveLatestApk(releasesDir, manifest, strictMode);
        } else {
          const reqFile = safeDecodeURIComponent(pathname.slice('/download/'.length));
          if (reqFile === null) {
            sendJson(res, 400, { ok: false, error: 'Invalid URL encoding in download path' });
            return;
          }
          if (reqFile && !reqFile.includes('/') && !reqFile.includes('\\') && reqFile.toLowerCase().endsWith('.apk')) {
            const candidate = path.join(releasesDir, reqFile);
            if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
              apkInfo = { filename: reqFile, fullPath: candidate, stat: fs.statSync(candidate) };
            }
          }
        }
        if (!apkInfo) {
          sendJson(res, 404, { ok: false, error: 'APK file not found' });
          return;
        }
        const version = extractVersionFromFilename(
          apkInfo.filename,
          manifest?.latest?.version ? String(manifest.latest.version).replace(/^v/i, '') : ''
        );
        const downloadName =
          manifest?.latest?.filename === apkInfo.filename && manifest?.latest?.downloadName
            ? manifest.latest.downloadName
            : version
              ? `xiaoan-v${version}.apk`
              : 'xiaoan.apk';

        // Zero-copy kernel sendfile delegation when behind Nginx (supports full Range/206 & HTTP/2)
        if (req.headers['x-accel-support'] === '1') {
          const asciiName = (downloadName || 'xiaoan-latest.apk').replace(/[^a-zA-Z0-9._-]/g, '-');
          const utf8Name = encodeURIComponent(apkInfo.filename);
          res.writeHead(200, {
            'Content-Type': 'application/vnd.android.package-archive',
            'Content-Disposition': `attachment; filename="${asciiName}"; filename*=UTF-8''${utf8Name}`,
            'Cache-Control': 'no-cache',
            'X-Content-Type-Options': 'nosniff',
            'Access-Control-Allow-Origin': '*',
            'X-Accel-Redirect': `/_internal_releases/${utf8Name}`,
          });
          res.end();
          return;
        }

        serveApkWithRange(req, res, apkInfo, downloadName);
        return;
      }

      if (pathname === '/api/sync' && req.method === 'GET') {
        const syncCheck = limiter.check(
          `sync:ip:${getClientIp(req)}`,
          rateLimits.syncPerIp.max,
          rateLimits.syncPerIp.windowMs
        );
        if (!syncCheck.allowed) {
          sendJson(
            res,
            429,
            { ok: false, error: '同步请求过于频繁，请稍后再试', retryAfterSec: syncCheck.retryAfterSec },
            { 'Retry-After': String(syncCheck.retryAfterSec) }
          );
          return;
        }
        const key = sanitizeSyncKey(url.searchParams.get('key') || req.headers['x-sync-key']);
        if (!key) {
          sendJson(res, 400, { ok: false, error: 'Invalid syncKey (3-64 chars: a-zA-Z0-9_-)' });
          return;
        }
        const payload = store.get(key) ?? createEmptyPayload();
        sendJson(res, 200, { ok: true, key, payload });
        return;
      }

      if (pathname === '/api/sync' && req.method === 'POST') {
        try {
          const syncCheck = limiter.check(
            `sync:ip:${getClientIp(req)}`,
            rateLimits.syncPerIp.max,
            rateLimits.syncPerIp.windowMs
          );
          if (!syncCheck.allowed) {
            sendJson(
              res,
              429,
              { ok: false, error: '同步请求过于频繁，请稍后再试', retryAfterSec: syncCheck.retryAfterSec },
              { 'Retry-After': String(syncCheck.retryAfterSec) }
            );
            return;
          }
          const body = await readJsonBody(req);
          const key = sanitizeSyncKey(body.key || req.headers['x-sync-key']);
          if (!key) {
            sendJson(res, 400, { ok: false, error: 'Invalid syncKey (3-64 chars: a-zA-Z0-9_-)' });
            return;
          }
          const incoming = body.payload || createEmptyPayload();
          const existing = store.get(key) ?? createEmptyPayload();
          const { payload: merged, dropped } = mergeSyncPayloadsWithStats(existing, incoming);
          store.set(key, merged);
          sendJson(res, 200, { ok: true, key, payload: merged, dropped });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Bad request' });
        }
        return;
      }

      // Redirect /app -> /app/ so Vite relative ./assets/* resolve cleanly
      if (pathname === '/app') {
        res.writeHead(302, { Location: `/app/${url.search}` });
        res.end();
        return;
      }

      // Serve full interactive 「小岸」 Web App under /app/
      if (pathname.startsWith('/app/') && (req.method === 'GET' || req.method === 'HEAD')) {
        if (fs.existsSync(webDistDir)) {
          const subPath = pathname.slice('/app'.length) || '/index.html';
          const requested = subPath === '/' ? '/index.html' : subPath;
          let target = resolveSafeFile(webDistDir, requested);
          if (target === INVALID_URI) {
            sendJson(res, 400, { ok: false, error: 'Invalid URL encoding in /app path' });
            return;
          }
          if (!target || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
            target = path.join(webDistDir, 'index.html');
          }
          if (fs.existsSync(target)) {
            const isHashedAsset = subPath.startsWith('/assets/');
            serveStaticFile(
              req,
              res,
              target,
              isHashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache'
            );
            return;
          }
        }
        sendJson(res, 404, { ok: false, error: 'Web app build not found. Run npm run build:web first.' });
        return;
      }

      // Root favicon shortcuts
      if ((pathname === '/favicon.ico' || pathname === '/favicon.png') && (req.method === 'GET' || req.method === 'HEAD')) {
        const iconFile = path.join(portalDir, 'assets', 'favicon.png');
        if (fs.existsSync(iconFile)) {
          serveStaticFile(req, res, iconFile, 'public, max-age=86400');
          return;
        }
      }

      // 管理后台静态资源（/admin/ 下的 index.html / admin.css / admin.js）
      if (pathname.startsWith('/admin') && (req.method === 'GET' || req.method === 'HEAD')) {
        const subPath = pathname.slice('/admin'.length) || '/index.html';
        const requested = subPath === '/' ? '/index.html' : subPath;
        const target = resolveSafeFile(adminDir, requested);
        if (target === INVALID_URI) {
          sendJson(res, 400, { ok: false, error: 'Invalid URL encoding in /admin path' });
          return;
        }
        if (target && fs.existsSync(target) && fs.statSync(target).isFile()) {
          serveStaticFile(req, res, target, 'no-cache');
          return;
        }
        sendJson(res, 404, { ok: false, error: 'Not found' });
        return;
      }

      // Official website portal static assets (/portal/*)
      if (pathname.startsWith('/portal/') && (req.method === 'GET' || req.method === 'HEAD')) {
        const subPath = pathname.slice('/portal'.length);
        const target = resolveSafeFile(portalDir, subPath === '/' ? '/index.html' : subPath);
        if (target === INVALID_URI) {
          sendJson(res, 400, { ok: false, error: 'Invalid URL encoding in /portal path' });
          return;
        }
        if (target && fs.existsSync(target) && fs.statSync(target).isFile()) {
          const isAsset = subPath.startsWith('/assets/');
          serveStaticFile(req, res, target, isAsset ? 'public, max-age=86400' : 'no-cache');
          return;
        }
      }

      // Official landing & multi-page portal routes (/, /try, /download, /changelog, /portal, /releases)
      if (
        (pathname === '/' ||
          pathname === '/try' ||
          pathname === '/try/' ||
          pathname === '/download' ||
          pathname === '/download/' ||
          pathname === '/changelog' ||
          pathname === '/changelog/' ||
          pathname === '/portal' ||
          pathname === '/releases') &&
        (req.method === 'GET' || req.method === 'HEAD')
      ) {
        const portalIndex = path.join(portalDir, 'index.html');
        if (fs.existsSync(portalIndex)) {
          serveStaticFile(req, res, portalIndex, 'no-cache');
          return;
        }
        // Fallback to web app if portal not present
        const fallbackApp = path.join(webDistDir, 'index.html');
        if (fs.existsSync(fallbackApp)) {
          serveStaticFile(req, res, fallbackApp, 'no-cache');
          return;
        }
      }

      // SEO 基础文件（robots.txt / sitemap.xml），由官网目录提供
      if (
        (pathname === '/robots.txt' || pathname === '/sitemap.xml') &&
        (req.method === 'GET' || req.method === 'HEAD')
      ) {
        const seoFile = path.join(portalDir, pathname.slice(1));
        if (fs.existsSync(seoFile) && fs.statSync(seoFile).isFile()) {
          serveStaticFile(req, res, seoFile, 'public, max-age=3600');
          return;
        }
      }

      sendJson(res, 404, {
        ok: false,
        error: 'Not found. Visit / for 小岸官网 or /app/ for 小岸在线版.',
      });
    } catch (err) {
      console.error('[xiaoan-server] Unhandled request error:', err);
      if (!res.headersSent) {
        sendJson(res, 500, { ok: false, error: 'Internal server error' });
      } else {
        res.end();
      }
    }
  });

  return { server, db: store, getReleaseStatus };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3870);
  const host = process.env.HOST || '0.0.0.0';
  const accessLog = process.env.ACCESS_LOG !== 'off';
  const { server, getReleaseStatus } = createSyncServer({ accessLog });
  const releaseStatus = getReleaseStatus();
  if (releaseStatus.mismatch) {
    console.warn(
      '[xiaoan-server] ⚠️ releases.json 声明版本 ' +
        (releaseStatus.declaredVersion || '(空)') +
        ' 与实际安装包 ' +
        (releaseStatus.apkInfo ? releaseStatus.apkInfo.filename : '(缺失)') +
        '（' +
        (releaseStatus.fileVersion || '未知') +
        '）不一致，客户端检测不到更新，请同步更新 server/releases.json'
    );
  }
  // version.json 是唯一权威版本源，releases.json 手写但必须与之一致。
  // 只告警不拒启动：线上宁可带着提示跑起来，也不能因为一个字段缺失就起不来。
  try {
    const authorityPath = path.join(rootDir, 'version.json');
    const authority = JSON.parse(fs.readFileSync(authorityPath, 'utf8'));
    const declared = releaseStatus.manifest?.latest ?? {};
    const authorityVersion = String(authority.version ?? '').trim();
    const authorityCode = Number(authority.versionCode);
    const declaredVersion = String(declared.version ?? '').replace(/^v/i, '').trim();
    const declaredCode = Number(declared.versionCode);
    const problems = [];
    if (authorityVersion && declaredVersion && authorityVersion !== declaredVersion) {
      problems.push(`version.json=${authorityVersion} 但 releases.json=${declaredVersion}`);
    }
    if (Number.isFinite(authorityCode) && Number.isFinite(declaredCode) && authorityCode !== declaredCode) {
      problems.push(`versionCode version.json=${authorityCode} 但 releases.json=${declaredCode}`);
    }
    if (problems.length > 0) {
      console.error(
        '[xiaoan-server] ❌ 版本源头不一致：' +
          problems.join('；') +
          '。请先运行 node scripts/gen-version.mjs 并同步 server/releases.json，再重新发版。'
      );
    }
  } catch (err) {
    console.error(
      '[xiaoan-server] ❌ 读取权威版本 version.json 失败：' +
        (err instanceof Error ? err.message : String(err)) +
        '，发版一致性无法校验'
    );
  }
  server.listen(port, host, () => {
    console.log(`小岸 官网 · 在线版 · 发布服务 listening on http://${host}:${port}`);
    console.log(`  官网首页: http://localhost:${port}/`);
    console.log(`  在线网页版: http://localhost:${port}/app/`);
    console.log(`  最新 APK: http://localhost:${port}/download/apk`);
  });
}
