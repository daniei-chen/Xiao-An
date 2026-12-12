import fs from 'node:fs';
import path from 'node:path';
import {
  generateInviteCode,
  hashPassword,
  normalizeInviteCode,
  safeTokenEquals,
} from './cryptoAuth.mjs';
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_MS,
  getClientIp,
  isHttpsRequest,
  readCookie,
  sendJson,
} from './httpHelpers.mjs';
import { handleMaturityAdminRoutes } from './maturityRoutes.mjs';
import {
  buildDailySeries,
  extractBearerToken,
  generateTempPassword,
  readJsonBody,
  safeDecodeURIComponent,
} from './serverUtils.mjs';

export async function handleAdminRoutes({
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
}) {
      // ===== 管理后台登录 / 登出 =====
      if (pathname === '/api/admin/login' && req.method === 'POST') {
        if (!adminPasswordHash && !adminPasswordPlain) {
          sendJson(res, 503, {
            ok: false,
            configured: false,
            error: '服务器尚未配置管理员密码（ADMIN_PASSWORD_HASH），后台登录不可用',
          });
          return true;
        }
        const ipCheck = limiter.check(`adminlogin:ip:${getClientIp(req)}`, 10, 15 * 60_000);
        if (!ipCheck.allowed) {
          sendJson(
            res,
            429,
            { ok: false, error: '登录尝试过于频繁，请稍后再试', retryAfterSec: ipCheck.retryAfterSec },
            { 'Retry-After': String(ipCheck.retryAfterSec) }
          );
          return true;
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
            return true;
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
        return true;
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
        return true;
      }

      // ===== 管理后台 API：账号密码会话（Cookie/Bearer）或 ADMIN_TOKEN =====
      if (pathname.startsWith('/api/admin/')) {
        if (!adminConfigured()) {
          sendJson(res, 503, {
            ok: false,
            configured: false,
            error: '服务器尚未配置管理员口令（ADMIN_PASSWORD_HASH 或 ADMIN_TOKEN），管理后台不可用',
          });
          return true;
        }
        const auth = adminAuthenticate(req);
        if (!auth.ok) {
          sendJson(res, 401, { ok: false, error: '登录已失效，请重新登录' });
          return true;
        }
        // Cookie 会话下的写操作要求自定义头，阻断跨站表单伪造
        if (auth.fromCookie && req.method !== 'GET' && String(req.headers['x-admin-request'] || '') !== '1') {
          sendJson(res, 403, { ok: false, error: '缺少 X-Admin-Request 请求头（跨站保护）' });
          return true;
        }

        if (pathname === '/api/admin/session' && req.method === 'GET') {
          sendJson(res, 200, {
            ok: true,
            username: auth.username,
            via: auth.via,
            expiresAt: auth.expiresAt ?? null,
            loginConfigured: adminPasswordHash.length > 0 || adminPasswordPlain.length > 0,
          });
          return true;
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
          return true;
        }

        if (pathname === '/api/admin/invites' && req.method === 'GET') {
          const limitRaw = Number(url.searchParams.get('limit') || 100);
          const limit = Number.isFinite(limitRaw)
            ? Math.min(500, Math.max(1, Math.trunc(limitRaw)))
            : 100;
          sendJson(res, 200, { ok: true, codes: store.listInviteCodes(limit) });
          return true;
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
              return true;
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
          return true;
        }

        if (pathname === '/api/admin/invites' && req.method === 'PATCH') {
          try {
            const body = await readJsonBody(req, 16 * 1024);
            const code = normalizeInviteCode(body.code);
            if (!code) {
              sendJson(res, 400, { ok: false, error: '邀请码格式不正确' });
              return true;
            }
            const disabled = Boolean(body.disabled);
            if (!store.setInviteCodeDisabled(code, disabled)) {
              sendJson(res, 404, { ok: false, error: '邀请码不存在' });
              return true;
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
          return true;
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
          return true;
        }

        if (pathname === '/api/admin/users' && req.method === 'PATCH') {
          try {
            const body = await readJsonBody(req, 16 * 1024);
            const id = String(body.id || '').trim();
            if (!id) {
              sendJson(res, 400, { ok: false, error: '缺少用户 id' });
              return true;
            }
            if (body.compliant === undefined) {
              sendJson(res, 400, { ok: false, error: '没有可更新的字段' });
              return true;
            }
            const compliant = Boolean(body.compliant);
            if (!store.setUserCompliant(id, compliant)) {
              sendJson(res, 404, { ok: false, error: '用户不存在' });
              return true;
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
          return true;
        }

        if (pathname === '/api/admin/users' && req.method === 'DELETE') {
          try {
            const body = await readJsonBody(req, 16 * 1024);
            const id = String(body.id || '').trim();
            const confirmUsername = String(body.confirmUsername || '').trim();
            const target = store.findUserById(id);
            if (!target) {
              sendJson(res, 404, { ok: false, error: '用户不存在' });
              return true;
            }
            // 删除是不可逆操作：必须回填该账号名确认
            if (!confirmUsername || confirmUsername !== (target.username || '')) {
              sendJson(res, 400, { ok: false, error: '请输入正确的账号名以确认删除' });
              return true;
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
          return true;
        }

        if (pathname === '/api/admin/users/reset-password' && req.method === 'POST') {
          try {
            const body = await readJsonBody(req, 16 * 1024);
            const id = String(body.id || '').trim();
            if (!id) {
              sendJson(res, 400, { ok: false, error: '缺少用户 id' });
              return true;
            }
            const target = store.findUserById(id);
            if (!target) {
              sendJson(res, 404, { ok: false, error: '用户不存在' });
              return true;
            }
            const customRaw = body.newPassword == null ? '' : String(body.newPassword).trim();
            if (customRaw && (customRaw.length < 6 || customRaw.length > 128)) {
              sendJson(res, 400, { ok: false, error: '临时密码长度需在 6 到 128 位之间' });
              return true;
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
          return true;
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
          return true;
        }

        if (pathname === '/api/admin/feedback' && req.method === 'PATCH') {
          try {
            const body = await readJsonBody(req, 32 * 1024);
            const id = String(body.id || '').trim();
            if (!id) {
              sendJson(res, 400, { ok: false, error: '缺少反馈 id' });
              return true;
            }
            const patch = {};
            if (body.status !== undefined) {
              const s = String(body.status);
              if (!['open', 'handled'].includes(s)) {
                sendJson(res, 400, { ok: false, error: '状态只能是 open 或 handled' });
                return true;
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
              return true;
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
          return true;
        }

        if (pathname === '/api/admin/announcement' && req.method === 'GET') {
          sendJson(res, 200, { ok: true, announcement: store.getAnnouncement() });
          return true;
        }

        if (pathname === '/api/admin/announcement' && req.method === 'POST') {
          try {
            const body = await readJsonBody(req, 16 * 1024);
            const title = String(body.title || '').replace(/[\r\n\t]+/g, ' ').trim();
            const content = String(body.body || '').trim();
            if (title.length > 60) {
              sendJson(res, 400, { ok: false, error: '公告标题最多 60 字' });
              return true;
            }
            if (content.length > 240) {
              sendJson(res, 400, { ok: false, error: '公告正文最多 240 字' });
              return true;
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
          return true;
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
            return true;
          }
          const detail = store.getUserDetailAdmin(userId);
          if (!detail) {
            sendJson(res, 404, { ok: false, error: '用户不存在' });
            return true;
          }
          sendJson(res, 200, { ok: true, detail });
          return true;
        }

        if (pathname === '/api/admin/audit-logs' && req.method === 'GET') {
          const limitRaw = Number(url.searchParams.get('limit') || 80);
          const limit = Number.isFinite(limitRaw)
            ? Math.min(200, Math.max(1, Math.trunc(limitRaw)))
            : 80;
          sendJson(res, 200, { ok: true, logs: store.listAuditLogs(limit) });
          return true;
        }

        if (pathname === '/api/admin/hotspots' && req.method === 'PUT') {
          try {
            const body = await readJsonBody(req, 128 * 1024);
            const items = Array.isArray(body.items) ? body.items : null;
            if (!items || items.length === 0) {
              sendJson(res, 400, { ok: false, error: 'items 必须为非空数组' });
              return true;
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
          return true;
        }

        if (
          await handleMaturityAdminRoutes({
            req,
            res,
            url,
            pathname,
            store,
            auth,
            readJsonBody,
          })
        ) {
          return true;
        }

        sendJson(res, 404, { ok: false, error: '未知的管理后台接口' });
        return true;
      }
  return false;
}
