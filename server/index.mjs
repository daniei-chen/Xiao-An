import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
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

function createProfileStore(dataDir, dbPath) {
  fs.mkdirSync(dataDir, { recursive: true });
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
  const map = new Map();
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
  const flush = () => {
    const tmp = `${jsonPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(map.entries())), 'utf8');
    fs.renameSync(tmp, jsonPath);
  };
  const flushFeedback = () => {
    const tmp = `${feedbackJsonPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(feedbackList), 'utf8');
    fs.renameSync(tmp, feedbackJsonPath);
  };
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
    'Access-Control-Allow-Methods': 'GET, POST, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Sync-Key',
  });
  res.end(JSON.stringify(data));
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

function resolveSafeFile(baseDir, relPath) {
  const resolvedBase = path.resolve(baseDir);
  const cleaned = decodeURIComponent(relPath || '/').replace(/^\/+/, '');
  const target = path.resolve(resolvedBase, cleaned);
  if (target !== resolvedBase && !target.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return target;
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
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Sync-Key',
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
        version: manifest.latest?.version || '2.2.0-beta.1',
        storageEngine: store.engine,
        profiles: store.count(),
        feedbackCount: store.countFeedback(),
        theoryPackVersion: THEORY_PACK_VERSION,
        now: Date.now(),
      });
      return;
    }

    // Curated Political Theory 1-Week Sample Pack API (read-only, offline-fallback friendly)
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
      const declaredVersion = manifest.latest?.version || '0.0.1';
      const versionCode = Number(manifest.latest?.versionCode ?? 10);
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
        : extractVersionFromFilename(apkInfo.filename, '0.0.1');
      const downloadName =
        manifest.latest?.downloadName || `xiaoan-v${version}.apk`;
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
        const reqFile = decodeURIComponent(pathname.slice('/download/'.length));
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
        manifest.latest?.version || '2.2.0-beta.1'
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
