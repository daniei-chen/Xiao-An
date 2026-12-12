import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import {
  POLITICAL_THEORY_CARDS,
  THEORY_PACK_VERSION,
} from '../packages/core/dist/esm/index.js';

import {
  safeTokenEquals,
  verifyPassword,
} from './lib/cryptoAuth.mjs';
import {
  ADMIN_SESSION_COOKIE,
  DEFAULT_RATE_LIMITS,
  createAdminSessionStore,
  createRateLimiter,
  readCookie,
  sendJson,
} from './lib/httpHelpers.mjs';
import {
  extractVersionFromFilename,
  getShaCacheStats,
  readReleaseManifest,
  resolveLatestApk,
} from './lib/releaseHelpers.mjs';
import { handleMaturityPublicRoutes } from './lib/maturityRoutes.mjs';
import { handlePublicContentRoutes } from './lib/publicContentRoutes.mjs';
import { createProfileStore } from './lib/profileStore.mjs';
import {
  buildOtaManifest,
  extractBearerToken,
  readHotspotsPack,
  readJsonBody,
} from './lib/serverUtils.mjs';
import { handleAuthAndSyncRoutes } from './lib/authSyncRoutes.mjs';
import { handleAdminRoutes } from './lib/adminRoutes.mjs';
import { handlePortalAndStaticRoutes } from './lib/portalStaticRoutes.mjs';

export { getShaCacheStats };

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const defaultWebDist = path.join(rootDir, 'apps', 'web', 'dist');
const defaultPortalDir = path.join(__dirname, 'portal');
const defaultReleasesDir = path.join(rootDir, 'releases');
const defaultReleasesManifest = path.join(__dirname, 'releases.json');

function getLocalDayKey(nowMs = Date.now()) {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const start = new Date(y, d.getMonth(), d.getDate()).getTime();
  return { dayKey: `${y}-${m}-${day}`, startOfToday: start };
}

export function createSyncServer(options = {}) {
  const dataDir = options.dataDir ?? path.join(__dirname, 'data');
  const webDistDir = options.webDistDir ?? defaultWebDist;
  const portalDir = options.portalDir ?? defaultPortalDir;
  const adminDir = options.adminDir ?? path.join(__dirname, 'admin');
  const releasesDir = options.releasesDir ?? defaultReleasesDir;
  const manifestPath = options.manifestPath ?? defaultReleasesManifest;
  const dbPath = options.dbPath ?? path.join(dataDir, 'xingce.sqlite');
  const strictMode =
    typeof options.strictMode === 'boolean'
      ? options.strictMode
      : String(process.env.RELEASE_STRICT ?? '0').trim() === '1';
  const adminToken = String(options.adminToken ?? process.env.ADMIN_TOKEN ?? '').trim();
  const adminUsername =
    String(options.adminUsername ?? process.env.ADMIN_USERNAME ?? 'admin').trim() || 'admin';
  const adminPasswordHash = String(
    options.adminPasswordHash ?? process.env.ADMIN_PASSWORD_HASH ?? ''
  ).trim();
  const adminPasswordPlain = String(
    options.adminPassword ?? process.env.ADMIN_PASSWORD ?? ''
  ).trim();
  const adminSessions = createAdminSessionStore();
  const adminConfigured = () =>
    adminToken.length >= 16 || adminPasswordHash.length > 0 || adminPasswordPlain.length > 0;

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
  const store = createProfileStore(dataDir, dbPath, options.storeEngine);

  function readApkSidecar(targetReleasesDir, manifest) {
    const downloadName = manifest?.latest?.downloadName;
    if (!downloadName || typeof downloadName !== 'string') return null;
    const sidecarPath = path.join(targetReleasesDir, `${downloadName}.release-manifest.json`);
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
    let sidecarMismatch = false;
    if (strictMode && apkInfo && declaredVersion) {
      const sidecar = readApkSidecar(releasesDir, manifest);
      if (!sidecar) {
        sidecarMismatch = true;
      } else {
        const sidecarVersion = sidecar.version ? String(sidecar.version).replace(/^v/i, '') : '';
        if (sidecarVersion && sidecarVersion !== declaredVersion) {
          sidecarMismatch = true;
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
      mismatch:
        Boolean(declaredVersion && fileVersion && declaredVersion !== fileVersion) ||
        Boolean(strictMode && declaredVersion && !apkInfo) ||
        sidecarMismatch,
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
          `[xiaoan-server] ${new Date().toISOString()} ${req.method} ${rawPath} ${res.statusCode} ${
            Date.now() - startedAt
          }ms`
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
          'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, HEAD, OPTIONS',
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

      if (await handleAuthAndSyncRoutes({ req, res, pathname, store, limiter, rateLimits })) {
        return;
      }

      if (
        await handlePublicContentRoutes({
          req,
          res,
          pathname,
          store,
          extractBearerToken,
          readJsonBody,
          getLocalDayKey,
          dataDir,
          rootDir,
          webDistDir,
          readHotspotsPack,
          buildOtaManifest,
          THEORY_PACK_VERSION,
          POLITICAL_THEORY_CARDS,
        })
      ) {
        return;
      }

      if (
        await handleMaturityPublicRoutes({
          req,
          res,
          pathname,
          limiter,
          rateLimits,
          store,
          readJsonBody,
        })
      ) {
        return;
      }

      if (pathname === '/api/feedback/count' && (req.method === 'GET' || req.method === 'HEAD')) {
        sendJson(res, 200, { ok: true, total: store.countFeedback() });
        return;
      }

      if (
        await handleAdminRoutes({
          req,
          res,
          url,
          pathname,
          dataDir,
          store,
          limiter,
          adminToken,
          adminUsername,
          adminPasswordHash,
          adminPasswordPlain,
          adminSessions,
          adminConfigured,
          adminAuthenticate,
          verifyAdminPassword,
          getReleaseStatus,
        })
      ) {
        return;
      }

      if (
        await handlePortalAndStaticRoutes({
          req,
          res,
          url,
          pathname,
          store,
          limiter,
          rateLimits,
          strictMode,
          releasesDir,
          manifestPath,
          webDistDir,
          adminDir,
          portalDir,
          adminConfigured,
          adminAuthenticate,
          getReleaseStatus,
        })
      ) {
        return;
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
  const { server, db, getReleaseStatus } = createSyncServer({ accessLog });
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
  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    server.close(() => {
      try {
        db.close();
      } catch {
        // ignore double-close
      }
      process.exit(0);
    });
    setTimeout(() => {
      try {
        db.close();
      } catch {}
      process.exit(0);
    }, 5000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
