import crypto from 'node:crypto';
import {
  createEmptyPayload,
  mergeSyncPayloads,
  mergeSyncPayloadsWithStats,
} from '../../packages/core/dist/esm/index.js';
import {
  hashPasswordAsync,
  normalizeInviteCode,
  publicUserView,
  safeTokenEquals,
  sanitizeAvatarPreset,
  sanitizeAvatarUrl,
  sanitizeNickname,
  sanitizeUsername,
  verifyPasswordAsync,
} from './cryptoAuth.mjs';
import { getClientIp, sendJson } from './httpHelpers.mjs';
import {
  SYNC_BUCKETS,
  computeSyncBucketHashes,
  extractBearerToken,
  extractClientVersion,
  readJsonBody,
  sendCompressedJson,
  syncProfileIntoPayload,
  userSyncKey,
} from './serverUtils.mjs';

export async function handleAuthAndSyncRoutes({ req, res, pathname, store, limiter, rateLimits }) {
  const MAX_STORED_SYNC_BYTES = 4 * 1024 * 1024;
  function enforceRateLimit(bucket, limitObj, message = '请求过于频繁，请稍后再试') {
    if (!limiter || !limitObj) return false;
    const hit = limiter.check(bucket, limitObj.max, limitObj.windowMs);
    if (!hit.allowed) {
      sendJson(
        res,
        429,
        { ok: false, error: message, retryAfterSec: hit.retryAfterSec },
        { 'Retry-After': String(hit.retryAfterSec) }
      );
      return true;
    }
    return false;
  }
  function enforceSyncLimits(userId) {
    return enforceRateLimit(`sync:user:${userId}`, rateLimits?.syncPerUser, '同步请求过于频繁，请稍后再试');
  }
  function enforceAuthSensitiveLimits(scope, userId) {
    return enforceRateLimit(
      `auth:${scope}:user:${userId}`,
      rateLimits?.authSensitivePerUser,
      '操作过于频繁，请稍后再试'
    );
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
        return true;
      }

      if (pathname === '/api/auth/wechat/callback' && req.method === 'POST') {
        if (enforceRateLimit(`wechat:ip:${getClientIp(req)}`, rateLimits?.loginPerIp)) return true;
        const appId = String(process.env.WECHAT_APP_ID || '').trim();
        const appSecret = String(process.env.WECHAT_APP_SECRET || '').trim();
        if (!appId || !appSecret) {
          sendJson(res, 501, {
            ok: false,
            configured: false,
            error: '当前服务器尚未配置 WECHAT_APP_ID / WECHAT_APP_SECRET 环境变量，请配置后重试或使用小岸账号云同步。',
          });
          return true;
        }
        try {
          const body = await readJsonBody(req);
          const code = String(body.code || '').trim();
          if (!code || code.length > 256) {
            sendJson(res, 400, { ok: false, error: '缺少有效的微信授权 code' });
            return true;
          }
          const tokenUrl = `https://api.weixin.qq.com/sns/oauth2/access_token?appid=${encodeURIComponent(
            appId
          )}&secret=${encodeURIComponent(appSecret)}&code=${encodeURIComponent(code)}&grant_type=authorization_code`;
          const tokenRes = await fetch(tokenUrl, { signal: AbortSignal.timeout(8000) });
          const tokenData = await tokenRes.json();
          if (!tokenRes.ok || tokenData.errcode || !tokenData.openid || !tokenData.access_token) {
            sendJson(res, 400, {
              ok: false,
              error: `微信授权换取令牌失败：${tokenData.errmsg || '请重新扫码授权'}`,
            });
            return true;
          }
          let wxNickname = '微信备考伙伴';
          let wxAvatar;
          try {
            const infoUrl = `https://api.weixin.qq.com/sns/userinfo?access_token=${encodeURIComponent(
              tokenData.access_token
            )}&openid=${encodeURIComponent(tokenData.openid)}&lang=zh_CN`;
            const infoRes = await fetch(infoUrl, { signal: AbortSignal.timeout(8000) });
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
        return true;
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
            return true;
          }
          const body = await readJsonBody(req);
          // 内测期：注册必须凭邀请码，先校验邀请码再校验账号名，避免无码者枚举已注册账号
          const inviteCode = normalizeInviteCode(body.inviteCode);
          if (!inviteCode) {
            sendJson(res, 400, {
              ok: false,
              error: '注册需要邀请码（8 位，形如 ABCD-EFGH），请向小岸管理员索取',
            });
            return true;
          }
          const invite = store.findInviteCode(inviteCode);
          if (
            !invite ||
            invite.disabled ||
            Number(invite.used_count) >= Number(invite.max_uses) ||
            (invite.expires_at != null && Number(invite.expires_at) <= Date.now())
          ) {
            sendJson(res, 403, { ok: false, error: '邀请码无效、已用完或已过期' });
            return true;
          }
          const username = sanitizeUsername(body.username);
          const password = String(body.password || '');
          if (!username) {
            sendJson(res, 400, { ok: false, error: '账号名需为 3~24 位字母、数字或下划线' });
            return true;
          }
          if (password.length < 6 || password.length > 72) {
            sendJson(res, 400, { ok: false, error: '密码长度需在 6~72 位之间' });
            return true;
          }
          if (store.findUserByUsername(username)) {
            sendJson(res, 409, { ok: false, error: '该账号名已被注册，请直接登录或换一个名称' });
            return true;
          }
          const avatarUrl = sanitizeAvatarUrl(body.avatarUrl);
          if (avatarUrl === null) {
            sendJson(res, 400, { ok: false, error: '头像格式不支持或图片超过 360KB 上限' });
            return true;
          }
          const now = Date.now();
          const { salt, hash } = await hashPasswordAsync(password);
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
            return true;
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
        return true;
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
            return true;
          }
          const body = await readJsonBody(req);
          const username = sanitizeUsername(body.username);
          const password = String(body.password || '');
          if (!username || !password) {
            sendJson(res, 400, { ok: false, error: '请输入账号名和密码' });
            return true;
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
            return true;
          }
          const user = store.findUserByUsername(username);
          if (!user || !(await verifyPasswordAsync(password, user.password_salt, user.password_hash))) {
            limiter.check(
              accountKey,
              rateLimits.loginPerAccount.max,
              rateLimits.loginPerAccount.windowMs
            );
            sendJson(res, 401, { ok: false, error: '账号或密码不正确' });
            return true;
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
        return true;
      }

      if (pathname === '/api/auth/logout' && req.method === 'POST') {
        const token = extractBearerToken(req);
        if (token) store.revokeSession(token);
        sendJson(res, 200, { ok: true });
        return true;
      }

      if (pathname === '/api/auth/change-password' && req.method === 'POST') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return true;
        }
        if (enforceAuthSensitiveLimits('chpwd', user.id)) return true;
        try {
          const body = await readJsonBody(req, 16 * 1024);
          const currentPassword = String(body.currentPassword || '');
          const newPassword = String(body.newPassword || '');
          if (user.password_hash && !(await verifyPasswordAsync(currentPassword, user.password_salt, user.password_hash))) {
            sendJson(res, 401, { ok: false, error: '当前密码不正确' });
            return true;
          }
          if (newPassword.length < 6 || newPassword.length > 128) {
            sendJson(res, 400, { ok: false, error: '新密码长度需在 6 到 128 位之间' });
            return true;
          }
          const { salt, hash } = await hashPasswordAsync(newPassword);
          store.updateUserPassword(user.id, hash, salt);
          store.revokeUserSessions(user.id);
          const nextToken = store.createSession(user.id);
          sendJson(res, 200, { ok: true, token: nextToken, message: '密码修改成功' });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '修改密码失败' });
        }
        return true;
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
            return true;
          }
          const body = await readJsonBody(req, 16 * 1024);
          const username = sanitizeUsername(body.username);
          const normalizedInvite = normalizeInviteCode(body.inviteCode);
          const newPassword = String(body.newPassword || '');
          if (!username || !normalizedInvite) {
            sendJson(res, 400, { ok: false, error: '请输入正确的账号名和 8 位注册邀请码' });
            return true;
          }
          if (newPassword.length < 6 || newPassword.length > 128) {
            sendJson(res, 400, { ok: false, error: '新密码长度需在 6 到 128 位之间' });
            return true;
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
            return true;
          }
          const user = store.findUserByUsername(username);
          const storedInvite = user?.invite_code ? normalizeInviteCode(user.invite_code) : null;
          if (!user || !storedInvite || !safeTokenEquals(storedInvite, normalizedInvite)) {
            limiter.check(accountKey, rateLimits.loginPerAccount.max, rateLimits.loginPerAccount.windowMs);
            sendJson(res, 401, {
              ok: false,
              error: '账号名或注册邀请码不正确（未绑定邀请码的老账号请联系管理员重置）',
            });
            return true;
          }
          const inviteRecord = store.findInviteCode(storedInvite);
          if (!inviteRecord || Number(inviteRecord.max_uses) !== 1) {
            sendJson(res, 403, {
              ok: false,
              error: '多人共用邀请码不支持自助重置密码，请联系管理员重置',
            });
            return true;
          }
          limiter.reset(accountKey);
          const { salt, hash } = await hashPasswordAsync(newPassword);
          store.updateUserPassword(user.id, hash, salt);
          store.revokeUserSessions(user.id);
          sendJson(res, 200, { ok: true, message: '密码已重置，请使用新密码登录' });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '重置密码失败' });
        }
        return true;
      }

      // 账号注销：删除用户、会话与云端同步数据（本机数据由客户端自行保留）
      if (pathname === '/api/auth/delete-account' && req.method === 'POST') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return true;
        }
        if (enforceAuthSensitiveLimits('del', user.id)) return true;
        try {
          const body = await readJsonBody(req, 16 * 1024);
          const password = String(body.password || '');
          if (user.password_hash && !(await verifyPasswordAsync(password, user.password_salt, user.password_hash))) {
            sendJson(res, 401, { ok: false, error: '密码不正确，账号未注销' });
            return true;
          }
          store.deleteUser(user.id);
          sendJson(res, 200, { ok: true, deleted: true });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '注销失败' });
        }
        return true;
      }

      if (pathname === '/api/auth/me' && req.method === 'GET') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return true;
        }
        sendJson(res, 200, { ok: true, user: publicUserView(user) });
        return true;
      }

      if (pathname === '/api/auth/profile' && (req.method === 'PATCH' || req.method === 'POST')) {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '请先登录后修改云端资料' });
          return true;
        }
        if (enforceAuthSensitiveLimits('profile', user.id)) return true;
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
              return true;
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
        return true;
      }

      if (pathname === '/api/account/sync' && req.method === 'GET') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return true;
        }
        if (enforceSyncLimits(user.id)) return true;
        const cv = extractClientVersion(req, null);
        store.touchUserClientVersion(user.id, cv.appVersion, cv.versionCode, Date.now());
        const key = userSyncKey(user.id);
        const payload = syncProfileIntoPayload(user, store.get(key) ?? createEmptyPayload());
        sendJson(res, 200, { ok: true, user: publicUserView(user), payload, syncedAt: Date.now() });
        return true;
      }

      if (pathname === '/api/account/sync' && req.method === 'POST') {
        const token = extractBearerToken(req);
        let user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return true;
        }
        if (enforceSyncLimits(user.id)) return true;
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
          if (Buffer.byteLength(JSON.stringify(finalPayload), 'utf8') > MAX_STORED_SYNC_BYTES) {
            sendJson(res, 413, { ok: false, error: '同步存档体积超过 4MB 上限，请清理部分旧记录后重试' });
            return true;
          }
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
        return true;
      }

      // ===== 云同步 v2：分桶哈希增量同步 + gzip 压缩 + 最近 5 份云端时光机快照 =====
      if (pathname === '/api/account/sync/v2' && req.method === 'POST') {
        const token = extractBearerToken(req);
        let user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return true;
        }
        if (enforceSyncLimits(user.id)) return true;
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
          if (Buffer.byteLength(JSON.stringify(finalPayload), 'utf8') > MAX_STORED_SYNC_BYTES) {
            sendJson(res, 413, { ok: false, error: '同步存档体积超过 4MB 上限，请清理部分旧记录后重试' });
            return true;
          }
          store.set(key, finalPayload);
          const nextHashes = computeSyncBucketHashes(finalPayload);
          const clientHashes = body.bucketHashes && typeof body.bucketHashes === 'object' ? body.bucketHashes : null;
          const changedBuckets = SYNC_BUCKETS.filter((b) => !clientHashes || clientHashes[b] !== nextHashes[b]);
          const storeChanged = SYNC_BUCKETS.some((b) => prevHashes[b] !== nextHashes[b]);
          const hasMeaningfulExisting =
            Array.isArray(existing.records) && existing.records.length > 0 ||
            Array.isArray(existing.mistakes) && existing.mistakes.length > 0 ||
            Object.keys(existing.idiomProgress || {}).length > 0;
          const AUTO_SNAPSHOT_INTERVAL_MS = 6 * 3600_000;
          const wantsAutoSnapshot =
            body.createSnapshot !== true &&
            storeChanged &&
            hasMeaningfulExisting &&
            Date.now() - Number(store.getLatestAutoSnapshotAt?.(user.id) || 0) >= AUTO_SNAPSHOT_INTERVAL_MS;
          if (body.createSnapshot === true || wantsAutoSnapshot) {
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
            snapshotCount: store.countSyncSnapshots?.(user.id) ?? store.listSyncSnapshots(user.id, 5).length,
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
        return true;
      }

      if (pathname === '/api/account/snapshots' && req.method === 'GET') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return true;
        }
        if (enforceSyncLimits(user.id)) return true;
        sendJson(res, 200, {
          ok: true,
          snapshots: store.listSyncSnapshots(user.id, 10),
        });
        return true;
      }

      if (pathname === '/api/account/snapshots/restore' && req.method === 'POST') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return true;
        }
        if (enforceSyncLimits(user.id)) return true;
        try {
          const body = await readJsonBody(req, 64 * 1024);
          const snapshotId = String(body.snapshotId || '').trim();
          if (!snapshotId) {
            sendJson(res, 400, { ok: false, error: '缺少 snapshotId' });
            return true;
          }
          const snap = store.getSyncSnapshot(user.id, snapshotId);
          if (!snap || !snap.payload) {
            sendJson(res, 404, { ok: false, error: '云端快照不存在或无权访问' });
            return true;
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
        return true;
      }

      if (pathname === '/api/account/snapshots/note' && req.method === 'POST') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return true;
        }
        if (enforceSyncLimits(user.id)) return true;
        try {
          const body = await readJsonBody(req, 16 * 1024);
          const snapshotId = String(body.snapshotId || '').trim();
          if (!snapshotId) {
            sendJson(res, 400, { ok: false, error: '缺少 snapshotId' });
            return true;
          }
          const note = body.note == null ? '' : String(body.note);
          const updated = store.updateSyncSnapshotNote(user.id, snapshotId, note);
          if (!updated) {
            sendJson(res, 404, { ok: false, error: '云端快照不存在或无权访问' });
            return true;
          }
          sendJson(res, 200, {
            ok: true,
            snapshots: store.listSyncSnapshots(user.id, 10),
          });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : '更新快照备注失败' });
        }
        return true;
      }

      if (pathname === '/api/account/sync/stats' && req.method === 'GET') {
        const token = extractBearerToken(req);
        const user = store.resolveSession(token);
        if (!user) {
          sendJson(res, 401, { ok: false, error: '登录态已失效，请重新登录' });
          return true;
        }
        sendJson(res, 200, {
          ok: true,
          stats: store.getUserSyncStats(user.id),
        });
        return true;
      }
  return false;
}
