import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_PROFILE, createEmptyPayload, mergeSyncPayloads } from '../../packages/core/dist/esm/index.js';
import {
  generateInviteCode,
  hashToken,
  normalizeInviteCode,
  publicUserView,
} from './cryptoAuth.mjs';
import { createMaturityStoreMethods } from './maturityStore.mjs';
import { aggregateClientVersions } from './serverUtils.mjs';

let DatabaseSync = null;
try {
  const sqliteMod = await import('node:sqlite');
  DatabaseSync = sqliteMod.DatabaseSync;
} catch {
  DatabaseSync = null;
}

export function getLocalDayKey(nowMs = Date.now()) {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const start = new Date(y, d.getMonth(), d.getDate()).getTime();
  return { dayKey: `${y}-${m}-${day}`, startOfToday: start };
}

export function normalizeAnnouncement(raw) {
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

export function summarizeUserStudyToday(payload, startOfToday) {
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

export function buildUserDetailSummary(userRow, payload, syncAt, syncBytes) {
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

export function createProfileStore(dataDir, dbPath, storeEngine) {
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
      CREATE TABLE IF NOT EXISTS admin_sessions (
        token_hash TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      );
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
    const countSnapshotsStmt = db.prepare('SELECT COUNT(*) AS cnt FROM sync_snapshots WHERE user_id = ?');
    const latestAutoSnapshotStmt = db.prepare(
      "SELECT MAX(created_at) AS ts FROM sync_snapshots WHERE user_id = ? AND label LIKE '自动快照%'"
    );
    const insertAdminSessionStmt = db.prepare(`
      INSERT INTO admin_sessions (token_hash, username, created_at, expires_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(token_hash) DO UPDATE SET
        username = excluded.username,
        created_at = excluded.created_at,
        expires_at = excluded.expires_at
    `);
    const selectAdminSessionStmt = db.prepare('SELECT username, created_at, expires_at FROM admin_sessions WHERE token_hash = ?');
    const deleteAdminSessionStmt = db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?');
    const pruneAdminSessionsStmt = db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?');
    const countAdminSessionsStmt = db.prepare('SELECT COUNT(*) AS cnt FROM admin_sessions WHERE expires_at > ?');
    const withImmediateTx = (fn) => {
      db.exec('BEGIN IMMEDIATE;');
      try {
        const res = fn();
        db.exec('COMMIT;');
        return res;
      } catch (err) {
        try {
          db.exec('ROLLBACK;');
        } catch {
          // ignore rollback errors
        }
        throw err;
      }
    };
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
        return withImmediateTx(() => {
          deleteUserSessionsStmt.run(userId);
          deleteUserPayloadStmt.run(`user:${userId}`);
          deleteUserSnapshotsStmt.run(userId);
          return Number(deleteUserStmt.run(userId).changes) === 1;
        });
      },
      saveSyncSnapshot(userId, label, payloadObj) {
        const serialized = JSON.stringify(payloadObj);
        const id = `snap_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
        const createdAt = Date.now();
        const sizeBytes = Buffer.byteLength(serialized, 'utf8');
        const cleanLabel = String(label || '云端备份').slice(0, 64);
        withImmediateTx(() => {
          insertSnapshotStmt.run(id, userId, cleanLabel, sizeBytes, serialized, createdAt);
          const all = listSnapshotsStmt.all(userId, 50);
          for (const extra of all.slice(5)) {
            deleteSnapshotByIdStmt.run(extra.id);
          }
        });
        return {
          id,
          label: cleanLabel,
          note: '',
          sizeBytes,
          createdAt,
          recordCount: Array.isArray(payloadObj?.records) ? payloadObj.records.length : 0,
          mistakeCount: Array.isArray(payloadObj?.mistakes) ? payloadObj.mistakes.length : 0,
        };
      },
      countSyncSnapshots(userId) {
        const row = countSnapshotsStmt.get(userId);
        return Math.min(5, Number(row?.cnt || 0));
      },
      getLatestAutoSnapshotAt(userId) {
        const row = latestAutoSnapshotStmt.get(userId);
        return Number(row?.ts || 0);
      },
      createAdminSession(tokenHash, username, createdAt, expiresAt) {
        pruneAdminSessionsStmt.run(createdAt);
        insertAdminSessionStmt.run(tokenHash, username, createdAt, expiresAt);
      },
      resolveAdminSession(tokenHash, nowMs = Date.now()) {
        const row = selectAdminSessionStmt.get(tokenHash);
        if (!row) return null;
        if (Number(row.expires_at) <= nowMs) {
          deleteAdminSessionStmt.run(tokenHash);
          return null;
        }
        return {
          username: row.username,
          createdAt: Number(row.created_at),
          expiresAt: Number(row.expires_at),
        };
      },
      revokeAdminSession(tokenHash) {
        deleteAdminSessionStmt.run(tokenHash);
      },
      countAdminSessions(nowMs = Date.now()) {
        pruneAdminSessionsStmt.run(nowMs);
        const row = countAdminSessionsStmt.get(nowMs);
        return Number(row?.cnt || 0);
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
      ...createMaturityStoreMethods(
        (key) => selectMetaStmt.get(key)?.value,
        (key, val) => upsertMetaStmt.run(key, typeof val === 'string' ? val : JSON.stringify(val))
      ),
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
  const adminSessionsMap = new Map();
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
    countSyncSnapshots(userId) {
      return Math.min(5, (snapshotsMap.get(userId) || []).length);
    },
    getLatestAutoSnapshotAt(userId) {
      const list = snapshotsMap.get(userId) || [];
      let maxTs = 0;
      for (const s of list) {
        if (typeof s.label === 'string' && s.label.startsWith('自动快照') && Number(s.createdAt) > maxTs) {
          maxTs = Number(s.createdAt);
        }
      }
      return maxTs;
    },
    createAdminSession(tokenHash, username, createdAt, expiresAt) {
      for (const [k, s] of adminSessionsMap.entries()) {
        if (s.expiresAt <= createdAt) adminSessionsMap.delete(k);
      }
      adminSessionsMap.set(tokenHash, { username, createdAt, expiresAt });
    },
    resolveAdminSession(tokenHash, nowMs = Date.now()) {
      const s = adminSessionsMap.get(tokenHash);
      if (!s) return null;
      if (s.expiresAt <= nowMs) {
        adminSessionsMap.delete(tokenHash);
        return null;
      }
      return s;
    },
    revokeAdminSession(tokenHash) {
      adminSessionsMap.delete(tokenHash);
    },
    countAdminSessions(nowMs = Date.now()) {
      for (const [k, s] of adminSessionsMap.entries()) {
        if (s.expiresAt <= nowMs) adminSessionsMap.delete(k);
      }
      return adminSessionsMap.size;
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
    ...createMaturityStoreMethods(
      (key) => storeMeta[key],
      (key, val) => {
        storeMeta[key] = val;
        flushMeta();
      }
    ),
    close() {
      // no-op
    },
  };
}
