import fs from 'node:fs';
import path from 'node:path';
import { createEmptyPayload, mergeSyncPayloadsWithStats } from '../../packages/core/dist/esm/index.js';
import { formatBytes, getClientIp, sendJson } from './httpHelpers.mjs';
import {
  extractVersionFromFilename,
  getFileSha256,
  readReleaseManifest,
  resolveLatestApk,
} from './releaseHelpers.mjs';
import {
  INVALID_URI,
  readJsonBody,
  resolveSafeFile,
  safeDecodeURIComponent,
  sanitizeSyncKey,
  serveApkWithRange,
  serveStaticFile,
} from './serverUtils.mjs';

export async function handlePortalAndStaticRoutes({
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
}) {
      // 管理员读取反馈列表（账号密码会话或 ADMIN_TOKEN）
      if (pathname === '/api/feedback' && req.method === 'GET') {
        if (!adminConfigured()) {
          sendJson(res, 503, {
            ok: false,
            configured: false,
            error: '服务器尚未配置管理员口令，暂时无法读取反馈列表',
          });
          return true;
        }
        const auth = adminAuthenticate(req);
        if (!auth.ok) {
          sendJson(res, 401, { ok: false, error: '登录已失效，请重新登录' });
          return true;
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
        return true;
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
            return true;
          }
          const body = await readJsonBody(req, 64 * 1024);
          const rawKind = String(body.kind || 'suggestion').trim();
          // invite = 官网邀请码申请表（复用本接口，零新表零迁移）；未知 kind 仍归一为 suggestion。
          const kind = ['errata', 'suggestion', 'bug', 'invite'].includes(rawKind) ? rawKind : 'suggestion';
          const message = String(body.message || '').trim();
          if (message.length < 2 || message.length > 1000) {
            sendJson(res, 400, { ok: false, error: '反馈内容长度需在 2 到 1000 字之间' });
            return true;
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
        return true;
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
          return true;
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
          return true;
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
        return true;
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
            return true;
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
          return true;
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
          return true;
        }

        serveApkWithRange(req, res, apkInfo, downloadName);
        return true;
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
          return true;
        }
        const key = sanitizeSyncKey(url.searchParams.get('key') || req.headers['x-sync-key']);
        if (!key) {
          sendJson(res, 400, { ok: false, error: 'Invalid syncKey (3-64 chars: a-zA-Z0-9_-)' });
          return true;
        }
        const payload = store.get(key) ?? createEmptyPayload();
        sendJson(res, 200, { ok: true, key, payload });
        return true;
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
            return true;
          }
          const body = await readJsonBody(req);
          const key = sanitizeSyncKey(body.key || req.headers['x-sync-key']);
          if (!key) {
            sendJson(res, 400, { ok: false, error: 'Invalid syncKey (3-64 chars: a-zA-Z0-9_-)' });
            return true;
          }
          const incoming = body.payload || createEmptyPayload();
          const existing = store.get(key) ?? createEmptyPayload();
          const { payload: merged, dropped } = mergeSyncPayloadsWithStats(existing, incoming);
          store.set(key, merged);
          sendJson(res, 200, { ok: true, key, payload: merged, dropped });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Bad request' });
        }
        return true;
      }

      // Redirect /app -> /app/ so Vite relative ./assets/* resolve cleanly
      if (pathname === '/app') {
        res.writeHead(302, { Location: `/app/${url.search}` });
        res.end();
        return true;
      }

      // Serve full interactive 「小岸」 Web App under /app/
      if (pathname.startsWith('/app/') && (req.method === 'GET' || req.method === 'HEAD')) {
        if (fs.existsSync(webDistDir)) {
          const subPath = pathname.slice('/app'.length) || '/index.html';
          const requested = subPath === '/' ? '/index.html' : subPath;
          let target = resolveSafeFile(webDistDir, requested);
          if (target === INVALID_URI) {
            sendJson(res, 400, { ok: false, error: 'Invalid URL encoding in /app path' });
            return true;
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
            return true;
          }
        }
        sendJson(res, 404, { ok: false, error: 'Web app build not found. Run npm run build:web first.' });
        return true;
      }

      // Root favicon shortcuts
      if ((pathname === '/favicon.ico' || pathname === '/favicon.png') && (req.method === 'GET' || req.method === 'HEAD')) {
        const iconFile = path.join(portalDir, 'assets', 'favicon.png');
        if (fs.existsSync(iconFile)) {
          serveStaticFile(req, res, iconFile, 'public, max-age=86400');
          return true;
        }
      }

      // 管理后台静态资源（/admin/ 下的 index.html / admin.css / admin.js）
      if (pathname.startsWith('/admin') && (req.method === 'GET' || req.method === 'HEAD')) {
        const subPath = pathname.slice('/admin'.length) || '/index.html';
        const requested = subPath === '/' ? '/index.html' : subPath;
        const target = resolveSafeFile(adminDir, requested);
        if (target === INVALID_URI) {
          sendJson(res, 400, { ok: false, error: 'Invalid URL encoding in /admin path' });
          return true;
        }
        if (target && fs.existsSync(target) && fs.statSync(target).isFile()) {
          serveStaticFile(req, res, target, 'no-cache');
          return true;
        }
        sendJson(res, 404, { ok: false, error: 'Not found' });
        return true;
      }

      // Official website portal static assets (/portal/*)
      if (pathname.startsWith('/portal/') && (req.method === 'GET' || req.method === 'HEAD')) {
        const subPath = pathname.slice('/portal'.length);
        const target = resolveSafeFile(portalDir, subPath === '/' ? '/index.html' : subPath);
        if (target === INVALID_URI) {
          sendJson(res, 400, { ok: false, error: 'Invalid URL encoding in /portal path' });
          return true;
        }
        if (target && fs.existsSync(target) && fs.statSync(target).isFile()) {
          const isAsset = subPath.startsWith('/assets/');
          serveStaticFile(req, res, target, isAsset ? 'public, max-age=86400' : 'no-cache');
          return true;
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
          return true;
        }
        // Fallback to web app if portal not present
        const fallbackApp = path.join(webDistDir, 'index.html');
        if (fs.existsSync(fallbackApp)) {
          serveStaticFile(req, res, fallbackApp, 'no-cache');
          return true;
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
          return true;
        }
      }
  return false;
}
