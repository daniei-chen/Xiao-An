import { getClientIp, sendJson } from './httpHelpers.mjs';

/**
 * 公开端：轻量勘误热修补丁下发 + 用户显式触发的脱敏运行诊断上报。
 */
export async function handleMaturityPublicRoutes({
  req,
  res,
  pathname,
  limiter,
  rateLimits,
  store,
  readJsonBody,
}) {
  if (pathname === '/api/errata/patches' && (req.method === 'GET' || req.method === 'HEAD')) {
    const state = store.getErrataPatches();
    sendJson(res, 200, {
      ok: true,
      updatedAt: state.updatedAt,
      count: state.patches.length,
      patches: state.patches,
    });
    return true;
  }

  if (pathname === '/api/diagnostics' && req.method === 'POST') {
    const limitCfg = rateLimits?.diagnosticsPerIp || { max: 30, windowMs: 60 * 60_000 };
    const chk = limiter.check(`diagnostics:ip:${getClientIp(req)}`, limitCfg.max, limitCfg.windowMs);
    if (!chk.allowed) {
      sendJson(
        res,
        429,
        { ok: false, error: '诊断上报过于频繁，请稍后再试', retryAfterSec: chk.retryAfterSec },
        { 'Retry-After': String(chk.retryAfterSec) }
      );
      return true;
    }
    try {
      const body = await readJsonBody(req, 16 * 1024);
      if (!body || typeof body !== 'object') {
        sendJson(res, 400, { ok: false, error: '诊断负载格式不正确' });
        return true;
      }
      const saved = store.appendDiagnostic(body);
      sendJson(res, 200, { ok: true, id: saved.id, receivedAt: saved.receivedAt });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '诊断上报失败' });
    }
    return true;
  }

  return false;
}

/**
 * 管理后台端：勘误补丁管理 + 脱敏诊断聚合查看（已通过 adminAuthenticate 校验）。
 */
export async function handleMaturityAdminRoutes({
  req,
  res,
  url,
  pathname,
  store,
  auth,
  readJsonBody,
}) {
  if (pathname === '/api/admin/errata' && req.method === 'GET') {
    const state = store.getErrataPatches();
    sendJson(res, 200, {
      ok: true,
      updatedAt: state.updatedAt,
      count: state.patches.length,
      patches: state.patches,
    });
    return true;
  }

  if (pathname === '/api/admin/errata' && req.method === 'PUT') {
    try {
      const body = await readJsonBody(req, 32 * 1024);
      const result = store.upsertErrataPatch(body, auth.username);
      if (!result.ok) {
        sendJson(res, 400, { ok: false, error: result.error });
        return true;
      }
      store.addAuditLog({
        actor: auth.username,
        action: 'publish_errata_patch',
        target: result.item.questionId,
        detail: result.item.correctionNote.slice(0, 80),
      });
      sendJson(res, 200, {
        ok: true,
        patch: result.item,
        updatedAt: result.state.updatedAt,
        count: result.state.patches.length,
      });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '保存勘误补丁失败' });
    }
    return true;
  }

  if (pathname === '/api/admin/errata' && req.method === 'DELETE') {
    let questionId = String(url.searchParams.get('questionId') || '').trim();
    if (!questionId) {
      try {
        const body = await readJsonBody(req, 8 * 1024);
        questionId = String(body?.questionId || '').trim();
      } catch {
        questionId = '';
      }
    }
    if (!questionId) {
      sendJson(res, 400, { ok: false, error: '缺少 questionId' });
      return true;
    }
    const result = store.deleteErrataPatch(questionId);
    if (!result.removed) {
      sendJson(res, 404, { ok: false, error: '未找到对应勘误补丁' });
      return true;
    }
    store.addAuditLog({
      actor: auth.username,
      action: 'delete_errata_patch',
      target: questionId,
      detail: '下线轻量勘误补丁',
    });
    sendJson(res, 200, {
      ok: true,
      removed: true,
      updatedAt: result.state.updatedAt,
      count: result.state.patches.length,
    });
    return true;
  }

  if (pathname === '/api/admin/diagnostics' && req.method === 'GET') {
    const limit = Number(url.searchParams.get('limit') || 50);
    const summary = store.summarizeDiagnostics();
    const entries = store.listDiagnostics(limit);
    sendJson(res, 200, { ok: true, summary, entries });
    return true;
  }

  return false;
}
