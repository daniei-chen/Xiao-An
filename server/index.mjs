import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_PROFILE,
  POLITICAL_THEORY_CARDS,
  THEORY_PACK_VERSION,
  createEmptyPayload,
  mergeSyncPayloads,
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
};

const shaCache = new Map();

function getFileSha256(filePath, size, mtimeMs) {
  const key = `${filePath}:${size}:${mtimeMs}`;
  const cached = shaCache.get(key);
  if (cached) return cached;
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

function readReleaseManifest(manifestPath) {
  try {
    if (fs.existsSync(manifestPath)) {
      return JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    }
  } catch {
    // fallback below
  }
  return {
    appName: '小岸',
    slogan: '公考这一路，小岸陪着你',
    subtitle: '行测速算 · 百词斩成语 · 思维提速 · 申论安徽三套卷',
    latest: {
      version: '2.2.0-beta.1',
      versionCode: 7,
      channel: 'beta',
      releaseDate: '2026-12-03',
      filename: '小岸-v2.2.0-beta.1.apk',
      downloadName: 'xiaoan-v2.2.0-beta.1.apk',
      minAndroid: 'Android 8.0+',
      highlights: [],
    },
    history: [],
  };
}

function resolveLatestApk(releasesDir, manifest) {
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

function createProfileStore(dataDir, dbPath) {
  fs.mkdirSync(dataDir, { recursive: true });
  const SESSION_TTL_MS = 30 * 24 * 3600_000;
  if (DatabaseSync) {
    const db = new DatabaseSync(dbPath);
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
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS user_sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      );
    `);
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
    const selectUserByUsernameStmt = db.prepare('SELECT * FROM users WHERE username = ?');
    const selectUserByIdStmt = db.prepare('SELECT * FROM users WHERE id = ?');
    const selectUserByWechatStmt = db.prepare('SELECT * FROM users WHERE wechat_openid = ?');
    const countUsersStmt = db.prepare('SELECT COUNT(*) as total FROM users');
    const insertUserStmt = db.prepare(`
      INSERT INTO users (id, username, password_hash, password_salt, nickname, avatar_url, avatar_preset, auth_provider, wechat_openid, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const updateUserProfileStmt = db.prepare(`
      UPDATE users SET nickname = ?, avatar_url = ?, avatar_preset = ?, updated_at = ? WHERE id = ?
    `);
    const insertSessionStmt = db.prepare(`
      INSERT INTO user_sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)
    `);
    const selectSessionStmt = db.prepare('SELECT user_id, expires_at FROM user_sessions WHERE token_hash = ?');
    const deleteSessionStmt = db.prepare('DELETE FROM user_sessions WHERE token_hash = ?');
    const pruneSessionsStmt = db.prepare('DELETE FROM user_sessions WHERE expires_at < ?');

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
      createSession(userId) {
        const now = Date.now();
        pruneSessionsStmt.run(now);
        const token = crypto.randomBytes(32).toString('base64url');
        insertSessionStmt.run(hashToken(token), userId, now, now + SESSION_TTL_MS);
        return token;
      },
      resolveSession(token) {
        if (!token) return null;
        const row = selectSessionStmt.get(hashToken(token));
        if (!row) return null;
        if (row.expires_at < Date.now()) {
          deleteSessionStmt.run(hashToken(token));
          return null;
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
  const map = new Map();
  const usersMap = new Map();
  const sessionsMap = new Map();
  let feedbackList = [];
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
  const flushFile = (targetPath, obj) => {
    const tmp = `${targetPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(obj), 'utf8');
    fs.renameSync(tmp, targetPath);
  };
  const flush = () => flushFile(jsonPath, Object.fromEntries(map.entries()));
  const flushFeedback = () => flushFile(feedbackJsonPath, feedbackList);
  const flushUsers = () => flushFile(usersJsonPath, Object.fromEntries(usersMap.entries()));
  const flushSessions = () => flushFile(sessionsJsonPath, Object.fromEntries(sessionsMap.entries()));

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
      usersMap.set(user.id, { ...user });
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
      if (s.expires_at < Date.now()) {
        sessionsMap.delete(h);
        flushSessions();
        return null;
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

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Sync-Key, Authorization',
  });
  res.end(JSON.stringify(data));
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
        const raw = Buffer.concat(chunks).toString('utf8');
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

export function createSyncServer(options = {}) {
  const dataDir = options.dataDir ?? path.join(__dirname, 'data');
  const webDistDir = options.webDistDir ?? defaultWebDist;
  const portalDir = options.portalDir ?? defaultPortalDir;
  const releasesDir = options.releasesDir ?? defaultReleasesDir;
  const manifestPath = options.manifestPath ?? defaultReleasesManifest;
  const dbPath = options.dbPath ?? path.join(dataDir, 'xingce.sqlite');
  const store = createProfileStore(dataDir, dbPath);

  const server = http.createServer(async (req, res) => {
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
          'Access-Control-Allow-Headers': 'Content-Type, X-Sync-Key, Authorization',
        });
        res.end();
        return;
      }

      if (pathname === '/api/health' && (req.method === 'GET' || req.method === 'HEAD')) {
        const manifest = readReleaseManifest(manifestPath);
        sendJson(res, 200, {
          ok: true,
          service: 'xiaoan-server',
          appName: manifest.appName || '小岸',
          version: manifest.latest?.version || '0.0.4',
          storageEngine: store.engine,
          profiles: store.count(),
          users: store.countUsers(),
          feedbackCount: store.countFeedback(),
          theoryPackVersion: THEORY_PACK_VERSION,
          wechatConfigured: Boolean(process.env.WECHAT_APP_ID && process.env.WECHAT_APP_SECRET),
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
          const body = await readJsonBody(req);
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
            created_at: now,
            updated_at: now,
          });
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
            user: publicUserView(user),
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
          const body = await readJsonBody(req);
          const username = sanitizeUsername(body.username);
          const password = String(body.password || '');
          if (!username || !password) {
            sendJson(res, 400, { ok: false, error: '请输入账号名和密码' });
            return;
          }
          const user = store.findUserByUsername(username);
          if (!user || !verifyPassword(password, user.password_salt, user.password_hash)) {
            sendJson(res, 401, { ok: false, error: '账号或密码不正确' });
            return;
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
          const merged = mergeSyncPayloads(existing, incoming);
          const finalPayload = syncProfileIntoPayload(user, merged);
          store.set(key, finalPayload);
          sendJson(res, 200, {
            ok: true,
            user: publicUserView(user),
            payload: finalPayload,
            syncedAt: Date.now(),
          });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '云同步失败' });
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

      // Lightweight Content Errata & Suggestion Feedback Endpoint
      if (pathname === '/api/feedback/count' && (req.method === 'GET' || req.method === 'HEAD')) {
        sendJson(res, 200, { ok: true, total: store.countFeedback() });
        return;
      }

      if (pathname === '/api/feedback' && req.method === 'POST') {
        try {
          const body = await readJsonBody(req, 64 * 1024);
          const rawKind = String(body.kind || 'suggestion').trim();
          const kind = ['errata', 'suggestion', 'bug'].includes(rawKind) ? rawKind : 'suggestion';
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
        const manifest = readReleaseManifest(manifestPath);
        const apkInfo = resolveLatestApk(releasesDir, manifest);
        const declaredVersion = manifest.latest?.version || '0.0.4';
        const versionCode = Number(manifest.latest?.versionCode ?? 14);
        const forceUpdate = Boolean(manifest.latest?.forceUpdate);

        if (!apkInfo) {
          sendJson(res, 200, {
            ok: true,
            apkReady: false,
            appName: manifest.appName || '小岸',
            slogan: manifest.slogan || '公考这一路，小岸陪着你',
            subtitle: manifest.subtitle || '',
            version: declaredVersion,
            versionCode,
            channel: manifest.latest?.channel ?? 'release',
            forceUpdate,
            releaseDate: manifest.latest?.releaseDate ?? new Date().toISOString().slice(0, 10),
            minAndroid: manifest.latest?.minAndroid ?? 'Android 8.0+',
            filename: manifest.latest?.filename || `小岸-v${declaredVersion}.apk`,
            downloadName: manifest.latest?.downloadName || `xiaoan-v${declaredVersion}.apk`,
            sizeBytes: 0,
            sizeText: '待发布打包',
            sha256: '',
            updatedAt: Date.now(),
            downloadUrl: '/download/apk',
            mirrorDownloadUrl: manifest.latest?.mirrorDownloadUrl || '',
            portalUrl: '/',
            webAppUrl: '/app/',
            highlights: manifest.latest?.highlights ?? [],
            history: manifest.history ?? [],
          });
          return;
        }

        const version = manifest.latest?.version
          ? String(manifest.latest.version).replace(/^v/i, '')
          : extractVersionFromFilename(apkInfo.filename, '0.0.4');
        const downloadName = manifest.latest?.downloadName || `xiaoan-v${version}.apk`;
        const sha256 = getFileSha256(apkInfo.fullPath, apkInfo.stat.size, apkInfo.stat.mtimeMs);
        sendJson(res, 200, {
          ok: true,
          apkReady: true,
          appName: manifest.appName || '小岸',
          slogan: manifest.slogan || '公考这一路，小岸陪着你',
          subtitle: manifest.subtitle || '',
          version,
          versionCode,
          channel: manifest.latest?.channel ?? 'release',
          forceUpdate,
          releaseDate: manifest.latest?.releaseDate ?? new Date(apkInfo.stat.mtimeMs).toISOString().slice(0, 10),
          minAndroid: manifest.latest?.minAndroid ?? 'Android 8.0+',
          filename: apkInfo.filename,
          downloadName,
          sizeBytes: apkInfo.stat.size,
          sizeText: formatBytes(apkInfo.stat.size),
          sha256,
          updatedAt: apkInfo.stat.mtimeMs,
          downloadUrl: '/download/apk',
          mirrorDownloadUrl: manifest.latest?.mirrorDownloadUrl || '',
          portalUrl: '/',
          webAppUrl: '/app/',
          highlights: manifest.latest?.highlights ?? [],
          history: manifest.history ?? [],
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
          apkInfo = resolveLatestApk(releasesDir, manifest);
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
          manifest.latest?.version || '0.0.4'
        );
        const downloadName =
          manifest.latest?.filename === apkInfo.filename && manifest.latest?.downloadName
            ? manifest.latest.downloadName
            : `xiaoan-v${version}.apk`;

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
          const body = await readJsonBody(req);
          const key = sanitizeSyncKey(body.key || req.headers['x-sync-key']);
          if (!key) {
            sendJson(res, 400, { ok: false, error: 'Invalid syncKey (3-64 chars: a-zA-Z0-9_-)' });
            return;
          }
          const incoming = body.payload || createEmptyPayload();
          const existing = store.get(key) ?? createEmptyPayload();
          const merged = mergeSyncPayloads(existing, incoming);
          store.set(key, merged);
          sendJson(res, 200, { ok: true, key, payload: merged });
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

  return { server, db: store };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3870);
  const host = process.env.HOST || '0.0.0.0';
  const { server } = createSyncServer();
  server.listen(port, host, () => {
    console.log(`小岸 官网 · 在线版 · 发布服务 listening on http://${host}:${port}`);
    console.log(`  官网首页: http://localhost:${port}/`);
    console.log(`  在线网页版: http://localhost:${port}/app/`);
    console.log(`  最新 APK: http://localhost:${port}/download/apk`);
  });
}
