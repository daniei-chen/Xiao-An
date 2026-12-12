import fs from 'node:fs';
import path from 'node:path';
import { sendJson } from './httpHelpers.mjs';

/**
 * 公开内容、全端公告、熟人自习室与 OTA 列表路由（从 server/index.mjs 抽离保持路由结构清晰）。
 */
export async function handlePublicContentRoutes({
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
}) {
  if (pathname === '/api/announcement' && (req.method === 'GET' || req.method === 'HEAD')) {
    const ann = store.getAnnouncement();
    sendJson(res, 200, {
      ok: true,
      announcement: ann.enabled
        ? ann
        : { enabled: false, title: '', body: '', updatedAt: ann.updatedAt ?? null },
    });
    return true;
  }

  if (pathname === '/api/study-room' && req.method === 'GET') {
    const token = extractBearerToken(req);
    const user = store.resolveSession(token);
    if (!user) {
      sendJson(res, 401, { ok: false, error: '请先登录后进入熟人自习室' });
      return true;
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
    return true;
  }

  if (pathname === '/api/study-room/cheer' && req.method === 'POST') {
    const token = extractBearerToken(req);
    const user = store.resolveSession(token);
    if (!user) {
      sendJson(res, 401, { ok: false, error: '请先登录后再给伙伴加油' });
      return true;
    }
    try {
      const body = await readJsonBody(req, 8 * 1024);
      const targetUserId = String(body.targetUserId || '').trim();
      if (!targetUserId) {
        sendJson(res, 400, { ok: false, error: '缺少目标用户 id' });
        return true;
      }
      if (targetUserId === user.id) {
        sendJson(res, 400, { ok: false, error: '自己不用给自己点加油啦，去点点伙伴吧' });
        return true;
      }
      const target = store.findUserById(targetUserId);
      if (!target) {
        sendJson(res, 404, { ok: false, error: '未找到该自习伙伴' });
        return true;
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
    return true;
  }

  if (pathname === '/api/content/theory' && (req.method === 'GET' || req.method === 'HEAD')) {
    sendJson(res, 200, {
      ok: true,
      version: THEORY_PACK_VERSION,
      updatedAt: '2026-12-04',
      count: POLITICAL_THEORY_CARDS.length,
      cards: POLITICAL_THEORY_CARDS,
    });
    return true;
  }

  if (pathname === '/api/content/hotspots' && (req.method === 'GET' || req.method === 'HEAD')) {
    const pack = readHotspotsPack(dataDir);
    sendJson(res, 200, {
      ok: true,
      packVersion: pack.packVersion,
      updatedAt: pack.updatedAt,
      count: pack.items.length,
      items: pack.items,
    });
    return true;
  }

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
    return true;
  }

  return false;
}
