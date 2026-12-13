import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { POLITICAL_THEORY_CARDS, createEmptyPayload } from '../packages/core/dist/esm/index.js';
import { createSyncServer, getShaCacheStats } from './index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('sync server health, merge sync, portal, /app routing, and APK Range download', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-sync-'));
  const adminToken = 'xiaoan_admin_token_for_tests_2027';
  // 版本从 version.json 读，不写死——否则每次发版都要改测试（这正是版本号漂移的来源之一）
  const versionInfo = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', 'version.json'), 'utf8')
  );
  const { server, db } = createSyncServer({
    dataDir: tmpDir,
    dbPath: path.join(tmpDir, 'test.sqlite'),
    adminToken,
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Health check
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.appName, '小岸');

    // 2. Official Website Multi-Page Routes (/, /try, /download, /changelog)
    for (const route of ['/', '/try', '/download', '/changelog']) {
      const portalRes = await fetch(`${baseUrl}${route}`);
      assert.equal(portalRes.status, 200, `Route ${route} should return 200`);
      const portalHtml = await portalRes.text();
      assert.match(portalHtml, /公考这一路/);
      assert.match(portalHtml, /小岸陪着你/);
      assert.match(portalHtml, /\/download\/apk/);
      assert.match(portalHtml, /\/app\//);
    }

    // 3. Official Website Assets
    const mascotRes = await fetch(`${baseUrl}/portal/assets/xiaoan-mascot.jpg`, { method: 'HEAD' });
    assert.equal(mascotRes.status, 200);
    assert.equal(mascotRes.headers.get('content-type'), 'image/jpeg');

    // 4. Web App Redirect (/app -> /app/) & Serve (/app/)
    const redirRes = await fetch(`${baseUrl}/app`, { redirect: 'manual' });
    assert.equal(redirRes.status, 302);
    assert.equal(redirRes.headers.get('location'), '/app/');

    const appRes = await fetch(`${baseUrl}/app/`);
    assert.equal(appRes.status, 200);
    const appHtml = await appRes.text();
    assert.match(appHtml, /小岸/);

    // 5. Release API & Resumable APK Range Download
    const relRes = await fetch(`${baseUrl}/api/release`);
    assert.equal(relRes.status, 200);
    const relJson = await relRes.json();
    assert.equal(relJson.ok, true);
    assert.equal(relJson.version, versionInfo.version, 'release 版本必须与 version.json 一致');
    assert.equal(relJson.versionCode, versionInfo.versionCode, 'versionCode 必须与 version.json 一致');
    assert.match(
      relJson.mirrorDownloadUrl,
      new RegExp(`v${versionInfo.version.replace(/\./g, '\\.')}/xiaoan-v${versionInfo.version.replace(/\./g, '\\.')}\\.apk$`)
    );

    // 5a. Verify Nginx X-Accel-Redirect fast-path header delegation
    const accelRes = await fetch(`${baseUrl}/download/apk`, {
      headers: { 'X-Accel-Support': '1' },
    });
    assert.equal(accelRes.status, 200);
    assert.match(
      accelRes.headers.get('x-accel-redirect') || '',
      new RegExp(`^/_internal_releases/.*${versionInfo.version.replace(/\./g, '\\.')}\\.apk$`)
    );
    assert.equal(relJson.version.endsWith('.apk'), false);
    assert.ok(relJson.sizeBytes > 100000);
    assert.equal(relJson.sha256.length, 64);
    assert.ok(Array.isArray(relJson.history) && relJson.history.length >= 2);

    // 5b. Curated Political Theory Pack API
    // 不写死张数：教研补卡（22 → 25 → …）只需改题库，不必回来改测试。
    // 真正要守的是「服务端下发的数量与 core 题库一致」+「内容字段完整」。
    const theoryRes = await fetch(`${baseUrl}/api/content/theory`);
    assert.equal(theoryRes.status, 200);
    const theoryJson = await theoryRes.json();
    assert.equal(theoryJson.ok, true);
    assert.equal(theoryJson.count, theoryJson.cards.length, 'count 与 cards.length 不一致');
    assert.equal(
      theoryJson.cards.length,
      POLITICAL_THEORY_CARDS.length,
      '服务端下发的政治理论卡片数必须与 core 题库一致'
    );
    assert.ok(theoryJson.cards.length >= 22, `理论卡片不得少于 22 张，实际 ${theoryJson.cards.length}`);
    assert.ok(theoryJson.cards[0].originalQuote.length > 20);
    assert.ok(theoryJson.cards[0].plainExplain.length > 20);
    assert.ok(theoryJson.cards[0].keyDistinction.title.length > 0);
    assert.ok(theoryJson.cards[0].quizzes.length >= 1);

    // 5c. Lightweight Errata & Feedback API (validation + persistence)
    const badFb = await fetch(`${baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'errata', message: ' ' }),
    });
    assert.equal(badFb.status, 400);

    const goodFb = await fetch(`${baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'errata',
        targetId: 'th_01_new_quality_productivity',
        targetTitle: '新质生产力的基本内涵与核心标志',
        message: '测试提交一条政治理论勘误建议',
        appVersion: '0.0.2-beta.1',
        versionCode: 11,
      }),
    });
    assert.equal(goodFb.status, 200);
    const goodFbJson = await goodFb.json();
    assert.equal(goodFbJson.ok, true);
    assert.equal(goodFbJson.total, 1);

    const fbCountRes = await fetch(`${baseUrl}/api/feedback/count`);
    const fbCountJson = await fbCountRes.json();
    assert.equal(fbCountJson.total, 1);

    const headApk = await fetch(`${baseUrl}/download/apk`, { method: 'HEAD' });
    assert.equal(headApk.status, 200);
    assert.equal(headApk.headers.get('accept-ranges'), 'bytes');

    const rangeApk = await fetch(`${baseUrl}/download/apk`, {
      headers: { Range: 'bytes=0-15' },
    });
    assert.equal(rangeApk.status, 206);
    const chunk = new Uint8Array(await rangeApk.arrayBuffer());
    assert.equal(chunk.length, 16);
    // ZIP/APK magic header PK\x03\x04
    assert.equal(chunk[0], 0x50);
    assert.equal(chunk[1], 0x4b);

    // 6. Sync merge persistence
    const p1 = createEmptyPayload();
    p1.records.push({
      id: 'rec_1',
      timestamp: Date.now(),
      category: 'basic_calc',
      subType: 'div',
      subTypeLabel: '截位直除',
      totalCount: 10,
      correctCount: 9,
      durationMs: 55000,
    });

    const post1 = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'user_demo_01', payload: p1 }),
    });
    assert.equal(post1.status, 200);

    const p2 = createEmptyPayload();
    p2.focusSessions.push({
      id: 'foc_1',
      timestamp: Date.now(),
      presetId: 'data_20',
      label: '资料分析考场计时',
      targetSeconds: 1200,
      actualSeconds: 1200,
      completed: true,
    });

    const post2 = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'user_demo_01', payload: p2 }),
    });
    const mergedJson = await post2.json();
    assert.equal(mergedJson.ok, true);
    assert.equal(mergedJson.payload.records.length, 1);
    assert.equal(mergedJson.payload.focusSessions.length, 1);

    const getRes = await fetch(`${baseUrl}/api/sync?key=user_demo_01`);
    const getJson = await getRes.json();
    assert.equal(getJson.payload.records[0].id, 'rec_1');

    // 7. P0 Crash Immunity Regression: malformed %ZZ URL encoding MUST return HTTP 400 and never crash Node
    for (const badPath of ['/portal/%ZZ', '/app/%ZZ', '/download/%ZZ.apk']) {
      const badRes = await fetch(`${baseUrl}${badPath}`);
      assert.equal(badRes.status, 400, `Malformed path ${badPath} should return 400`);
      const badBody = await badRes.json();
      assert.equal(badBody.ok, false);
    }
    const aliveRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(aliveRes.status, 200, 'Server must stay alive after malformed URL requests');

    // 8. Personal Account, Avatar/Nickname Profile, Cloud Sync & WeChat OAuth Config
    const wxCfgRes = await fetch(`${baseUrl}/api/auth/wechat/config`);
    assert.equal(wxCfgRes.status, 200);
    const wxCfg = await wxCfgRes.json();
    assert.equal(wxCfg.ok, true);
    assert.equal(wxCfg.enabled, false);

    const wxCbUnconfigured = await fetch(`${baseUrl}/api/auth/wechat/callback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'demo_code' }),
    });
    assert.equal(wxCbUnconfigured.status, 501);

    // 内测期：注册必须凭邀请码，先用管理接口生成
    const seedInvites = await fetch(`${baseUrl}/api/admin/invites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ count: 2, maxUses: 1, note: 'test seed' }),
    });
    assert.equal(seedInvites.status, 200);
    const seedInviteJson = await seedInvites.json();
    assert.equal(seedInviteJson.codes.length, 2);
    assert.match(seedInviteJson.codes[0].code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);

    const regPayload = createEmptyPayload();
    regPayload.records.push({
      id: 'acc_rec_1',
      timestamp: Date.now(),
      category: 'basic_calc',
      subType: 'div',
      subTypeLabel: '截位直除',
      totalCount: 10,
      correctCount: 10,
      durationMs: 42000,
    });
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'chen_2027',
        password: 'password123',
        nickname: '陈陈上岸',
        avatarPreset: 'bear-scholar',
        inviteCode: seedInviteJson.codes[0].code,
        payload: regPayload,
      }),
    });
    assert.equal(regRes.status, 200);
    const regJson = await regRes.json();
    assert.equal(regJson.ok, true);
    assert.ok(regJson.token && regJson.token.length >= 24);
    assert.equal(regJson.user.nickname, '陈陈上岸');
    assert.equal(regJson.payload.records.length, 1);

    // Duplicate registration rejected with 409
    const dupReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'chen_2027',
        password: 'password123',
        inviteCode: seedInviteJson.codes[1].code,
      }),
    });
    assert.equal(dupReg.status, 409);

    // Profile update (nickname + custom data URL avatar)
    const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const patchRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regJson.token}`,
      },
      body: JSON.stringify({
        nickname: '江淮冲刺中',
        avatarUrl: tinyPng,
        avatarPreset: 'bear-spark',
      }),
    });
    assert.equal(patchRes.status, 200);
    const patchJson = await patchRes.json();
    assert.equal(patchJson.user.nickname, '江淮冲刺中');
    assert.equal(patchJson.user.avatarUrl, tinyPng);

    // Second device login + lossless cloud merge
    const dev2Payload = createEmptyPayload();
    dev2Payload.lectureProgress = {
      topic_01: { topicId: 'topic_01', revealedCount: 12, totalBlanks: 20, lastStudiedAt: Date.now(), mastered: true },
    };
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'chen_2027', password: 'password123', payload: dev2Payload }),
    });
    assert.equal(loginRes.status, 200);
    const loginJson = await loginRes.json();
    assert.equal(loginJson.user.nickname, '江淮冲刺中');
    assert.equal(loginJson.payload.records.length, 1);
    assert.equal(loginJson.payload.lectureProgress.topic_01.revealedCount, 12);

    // Logout revokes token
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${regJson.token}` },
    });
    assert.equal(logoutRes.status, 200);
    const meAfterLogout = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${regJson.token}` },
    });
    assert.equal(meAfterLogout.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('hardening: auth rate limiting, admin feedback listing, SEO files, and release mismatch flag', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-hardening-'));
  const releasesDir = path.join(tmpDir, 'releases');
  fs.mkdirSync(releasesDir, { recursive: true });
  fs.writeFileSync(path.join(releasesDir, '小岸-v1.2.3.apk'), Buffer.alloc(2048, 7));
  const manifestPath = path.join(tmpDir, 'releases.json');
  fs.writeFileSync(
    manifestPath,
    JSON.stringify({
      appName: '小岸',
      latest: { version: '9.9.9', versionCode: 99, filename: '小岸-v9.9.9.apk' },
      history: [],
    }),
    'utf8'
  );

  const adminToken = 'xiaoan_admin_token_for_tests_2027';
  const { server, db } = createSyncServer({
    dataDir: tmpDir,
    dbPath: path.join(tmpDir, 'test.sqlite'),
    releasesDir,
    manifestPath,
    adminToken,
    rateLimits: {
      loginPerAccount: { max: 3, windowMs: 60_000 },
    },
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  const postJson = (route, body) =>
    fetch(`${baseUrl}${route}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  const login = (username, password) => postJson('/api/auth/login', { username, password });

  try {
    // 1. Health exposes the release mismatch (manifest says 9.9.9, APK on disk is 1.2.3)
    const health = await (await fetch(`${baseUrl}/api/health`)).json();
    assert.equal(health.ok, true);
    assert.equal(health.apkReady, true);
    assert.equal(health.apkVersion, '1.2.3');
    assert.equal(health.releaseMismatch, true);
    assert.equal(health.adminFeedbackConfigured, true);

    // 内测期：注册必须凭邀请码
    const seed = await fetch(`${baseUrl}/api/admin/invites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ count: 2, maxUses: 1 }),
    });
    const seedJson = await seed.json();
    assert.equal(seedJson.codes.length, 2);

    // 2. Per-account login lockout after 3 failed attempts
    const reg = await postJson('/api/auth/register', {
      username: 'rate_locked',
      password: 'correct-horse-2027',
      inviteCode: seedJson.codes[0].code,
    });
    assert.equal(reg.status, 200);
    for (let i = 0; i < 3; i += 1) {
      const wrong = await login('rate_locked', 'wrong-password');
      assert.equal(wrong.status, 401);
    }
    const locked = await login('rate_locked', 'correct-horse-2027');
    assert.equal(locked.status, 429);
    const lockedJson = await locked.json();
    assert.equal(lockedJson.ok, false);
    assert.ok(lockedJson.retryAfterSec >= 1);
    assert.ok(Number(locked.headers.get('retry-after')) >= 1);

    // 3. A successful login resets the failure counter
    await postJson('/api/auth/register', {
      username: 'rate_resets',
      password: 'correct-horse-2027',
      inviteCode: seedJson.codes[1].code,
    });
    for (let i = 0; i < 2; i += 1) {
      const wrong = await login('rate_resets', 'wrong-password');
      assert.equal(wrong.status, 401);
    }
    const okLogin = await login('rate_resets', 'correct-horse-2027');
    assert.equal(okLogin.status, 200);
    const afterReset = await login('rate_resets', 'wrong-password');
    assert.equal(afterReset.status, 401);

    // 4. Feedback listing requires the admin token
    for (const message of ['第一条勘误：成语释义有误', '第二条建议：希望增加安徽真题']) {
      const fb = await postJson('/api/feedback', { kind: 'errata', message });
      assert.equal(fb.status, 200);
    }
    const noToken = await fetch(`${baseUrl}/api/feedback`);
    assert.equal(noToken.status, 401);
    const badToken = await fetch(`${baseUrl}/api/feedback`, {
      headers: { 'X-Admin-Token': 'wrong-token-value-1234567890' },
    });
    assert.equal(badToken.status, 401);
    const listed = await fetch(`${baseUrl}/api/feedback`, {
      headers: { 'X-Admin-Token': adminToken },
    });
    assert.equal(listed.status, 200);
    const listedJson = await listed.json();
    assert.equal(listedJson.ok, true);
    assert.equal(listedJson.total, 2);
    assert.equal(listedJson.entries.length, 2);
    assert.equal(listedJson.entries[0].message, '第二条建议：希望增加安徽真题');
    const limited = await fetch(`${baseUrl}/api/feedback?limit=1`, {
      headers: { 'X-Admin-Token': adminToken },
    });
    const limitedJson = await limited.json();
    assert.equal(limitedJson.entries.length, 1);

    // 5. SEO files are served from the portal directory
    const robots = await fetch(`${baseUrl}/robots.txt`);
    assert.equal(robots.status, 200);
    assert.match(await robots.text(), /Sitemap:/);
    const sitemap = await fetch(`${baseUrl}/sitemap.xml`);
    assert.equal(sitemap.status, 200);
    assert.match(await sitemap.text(), /<urlset/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  }
});

test('invite-only registration, admin invite management, and account deletion', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-invite-'));
  const adminToken = 'xiaoan_admin_token_for_invites_2027';
  const { server, db } = createSyncServer({
    dataDir: tmpDir,
    dbPath: path.join(tmpDir, 'test.sqlite'),
    adminToken,
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  const postJson = (route, body, headers = {}) =>
    fetch(`${baseUrl}${route}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });

  try {
    // 1. 管理接口未配置口令时不可用（另起一个没口令的服务实例验证）
    {
      const noTokenDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-invite-noadmin-'));
      const bare = createSyncServer({
        dataDir: noTokenDir,
        dbPath: path.join(noTokenDir, 'test.sqlite'),
      });
      await new Promise((resolve) => bare.server.listen(0, '127.0.0.1', resolve));
      const bareUrl = `http://127.0.0.1:${bare.server.address().port}`;
      const denied = await fetch(`${bareUrl}/api/admin/invites`);
      assert.equal(denied.status, 503);
      await new Promise((resolve) => bare.server.close(resolve));
      bare.db.close();
      fs.rmSync(noTokenDir, { recursive: true, force: true });
    }

    // 2. 没有邀请码 / 邀请码格式错误 / 邀请码不存在 → 都不能注册
    const noCode = await postJson('/api/auth/register', {
      username: 'nocode_user',
      password: 'pw-123456',
    });
    assert.equal(noCode.status, 400);
    assert.match((await noCode.json()).error, /邀请码/);

    const badFormat = await postJson('/api/auth/register', {
      username: 'badfmt_user',
      password: 'pw-123456',
      inviteCode: 'ABC',
    });
    assert.equal(badFormat.status, 400);

    const unknownCode = await postJson('/api/auth/register', {
      username: 'unknown_user',
      password: 'pw-123456',
      inviteCode: 'ZZZZ-ZZZZ',
    });
    assert.equal(unknownCode.status, 403);

    // 3. 管理接口：口令错误 401，正确才可生成
    const wrongToken = await fetch(`${baseUrl}/api/admin/invites`, {
      headers: { 'X-Admin-Token': 'not-the-admin-token-value' },
    });
    assert.equal(wrongToken.status, 401);

    const created = await fetch(`${baseUrl}/api/admin/invites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ count: 2, maxUses: 1, note: '老同学', expiresInDays: 0 }),
    });
    assert.equal(created.status, 200);
    const createdJson = await created.json();
    assert.equal(createdJson.codes.length, 2);
    const [singleUse, secondCode] = createdJson.codes.map((c) => c.code);
    for (const c of createdJson.codes) {
      assert.match(c.code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
      assert.equal(c.maxUses, 1);
      assert.equal(c.usedCount, 0);
      assert.equal(c.note, '老同学');
    }

    // 4. 单次码：第一次注册成功，第二次（另一个账号）被拒
    const okReg = await postJson('/api/auth/register', {
      username: 'invite_user_a',
      password: 'pw-123456',
      nickname: '小李',
      inviteCode: singleUse,
    });
    assert.equal(okReg.status, 200);
    const okRegJson = await okReg.json();
    assert.ok(okRegJson.token);

    const reuse = await postJson('/api/auth/register', {
      username: 'invite_user_b',
      password: 'pw-123456',
      inviteCode: singleUse,
    });
    assert.equal(reuse.status, 403);

    // 大小写与连字符容错：abcd-efgh 形式同样可用
    const lower = await postJson('/api/auth/register', {
      username: 'invite_user_c',
      password: 'pw-123456',
      inviteCode: secondCode.toLowerCase().replace('-', ''),
    });
    assert.equal(lower.status, 200);

    // 5. 列表反映用量；停用后不可用
    const listed = await fetch(`${baseUrl}/api/admin/invites`, {
      headers: { 'X-Admin-Token': adminToken },
    });
    const listedJson = await listed.json();
    assert.equal(listedJson.codes.length, 2);
    assert.equal(listedJson.codes.find((c) => c.code === singleUse).usedCount, 1);

    const multi = await fetch(`${baseUrl}/api/admin/invites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ count: 1, maxUses: 5 }),
    });
    const multiCode = (await multi.json()).codes[0].code;

    const disableRes = await fetch(`${baseUrl}/api/admin/invites`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ code: multiCode, disabled: true }),
    });
    assert.equal(disableRes.status, 200);
    const blocked = await postJson('/api/auth/register', {
      username: 'invite_user_d',
      password: 'pw-123456',
      inviteCode: multiCode,
    });
    assert.equal(blocked.status, 403);

    // 6. 账号注销：密码错误不删，正确才删；删完登录态与账号都失效
    const wrongPw = await postJson(
      '/api/auth/delete-account',
      { password: 'wrong-password' },
      { Authorization: `Bearer ${okRegJson.token}` }
    );
    assert.equal(wrongPw.status, 401);

    const stillThere = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${okRegJson.token}` },
    });
    assert.equal(stillThere.status, 200);

    const deleted = await postJson(
      '/api/auth/delete-account',
      { password: 'pw-123456' },
      { Authorization: `Bearer ${okRegJson.token}` }
    );
    assert.equal(deleted.status, 200);
    assert.equal((await deleted.json()).deleted, true);

    const meAfter = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${okRegJson.token}` },
    });
    assert.equal(meAfter.status, 401);

    const loginAfter = await postJson('/api/auth/login', {
      username: 'invite_user_a',
      password: 'pw-123456',
    });
    assert.equal(loginAfter.status, 401);

    // 7. 用户列表里不再有被注销的账号
    const users = await fetch(`${baseUrl}/api/admin/users`, {
      headers: { 'X-Admin-Token': adminToken },
    });
    const usersJson = await users.json();
    assert.equal(usersJson.users.some((u) => u.username === 'invite_user_a'), false);
    assert.equal(usersJson.users.some((u) => u.username === 'invite_user_c'), true);

    // 8. 管理后台页面可访问，且 robots.txt 屏蔽 /admin
    const adminPage = await fetch(`${baseUrl}/admin`);
    assert.equal(adminPage.status, 200);
    assert.match(await adminPage.text(), /管理后台/);
    const robots = await fetch(`${baseUrl}/robots.txt`);
    assert.match(await robots.text(), /Disallow: \/admin/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('admin backend: password login session, overview, compliant users, feedback handling, static assets', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-admin-'));
  const adminToken = 'xiaoan_admin_token_for_backend_tests_2027';
  const { server, db } = createSyncServer({
    dataDir: tmpDir,
    dbPath: path.join(tmpDir, 'test.sqlite'),
    adminToken,
    adminUsername: 'admin',
    adminPassword: 'pw-admin-2027',
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const postJson = (route, body, headers = {}) =>
    fetch(`${baseUrl}${route}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });

  try {
    // 1. 登录前：管理接口一律 401
    const before = await fetch(`${baseUrl}/api/admin/overview`);
    assert.equal(before.status, 401);

    // 2. 密码错误 / 账号名错误都拒绝，且不区分是哪一个错
    const wrongPass = await postJson('/api/admin/login', { username: 'admin', password: 'nope' });
    assert.equal(wrongPass.status, 401);
    const wrongUser = await postJson('/api/admin/login', { username: 'root', password: 'pw-admin-2027' });
    assert.equal(wrongUser.status, 401);

    // 3. 正确账号密码 → 200 + 会话 Cookie + token
    const login = await postJson('/api/admin/login', { username: 'admin', password: 'pw-admin-2027' });
    assert.equal(login.status, 200);
    const loginJson = await login.json();
    assert.equal(loginJson.ok, true);
    assert.equal(loginJson.username, 'admin');
    assert.ok(loginJson.token && loginJson.token.length >= 24);
    const setCookie = login.headers.get('set-cookie') || '';
    assert.match(setCookie, /xiaoan_admin_session=/);
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Strict/);
    const cookie = setCookie.split(';')[0];

    // 4. Cookie 会话可读概览；Bearer token 同样可用
    const overview = await fetch(`${baseUrl}/api/admin/overview`, { headers: { Cookie: cookie } });
    assert.equal(overview.status, 200);
    const ov = await overview.json();
    assert.equal(ov.ok, true);
    assert.equal(ov.days, 7);
    assert.equal(ov.trends.registrations.length, 7);
    assert.equal(ov.users.total, 0);
    assert.equal(ov.system.storageEngine, 'sqlite');
    const viaToken = await fetch(`${baseUrl}/api/admin/session`, {
      headers: { Authorization: `Bearer ${loginJson.token}` },
    });
    assert.equal(viaToken.status, 200);
    assert.equal((await viaToken.json()).username, 'admin');

    // 5. 造一个老账号（无邀请码）+ 一个新账号（有邀请码），两者都应自动合规
    const invite = await fetch(`${baseUrl}/api/admin/invites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ count: 1, maxUses: 1, note: 'admin test' }),
    });
    const code = (await invite.json()).codes[0].code;
    const reg = await postJson('/api/auth/register', {
      username: 'newbie_01',
      password: 'pw-123456',
      nickname: '新同学',
      inviteCode: code,
    });
    assert.equal(reg.status, 200);

    // 6. 用户列表：带邀请码的账号合规，可按关键词搜索
    const users = await fetch(`${baseUrl}/api/admin/users?q=newbie`, { headers: { Cookie: cookie } });
    const usersJson = await users.json();
    assert.equal(usersJson.users.length, 1);
    assert.equal(usersJson.users[0].username, 'newbie_01');
    assert.equal(usersJson.users[0].compliant, true);
    assert.equal(usersJson.users[0].inviteCode, code);

    // 7. 取消合规 → 403 无合规账号筛选为空 → 恢复合规
    const targetId = usersJson.users[0].id;
    const unmark = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-Admin-Request': '1' },
      body: JSON.stringify({ id: targetId, compliant: false }),
    });
    assert.equal(unmark.status, 200);
    const nonCompliant = await fetch(`${baseUrl}/api/admin/users?compliant=0`, { headers: { Cookie: cookie } });
    assert.equal((await nonCompliant.json()).users.length, 1);
    const mark = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-Admin-Request': '1' },
      body: JSON.stringify({ id: targetId, compliant: true }),
    });
    assert.equal(mark.status, 200);

    // 8. Cookie 会话下的写操作缺少 X-Admin-Request 头 → 403（跨站保护）
    const noHeader = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ id: targetId, compliant: false }),
    });
    assert.equal(noHeader.status, 403);

    // 9. 反馈：提交 → 列表（open）→ 标记已处理并写备注 → 筛选 handled
    for (const message of ['成语释义疑似有误', '希望增加安徽真题解析']) {
      const fb = await postJson('/api/feedback', { kind: 'errata', message });
      assert.equal(fb.status, 200);
    }
    const openList = await fetch(`${baseUrl}/api/admin/feedback?status=open`, { headers: { Cookie: cookie } });
    const openJson = await openList.json();
    assert.equal(openJson.entries.length, 2);
    const fbId = openJson.entries[0].id;
    const handled = await fetch(`${baseUrl}/api/admin/feedback`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-Admin-Request': '1' },
      body: JSON.stringify({ id: fbId, status: 'handled', adminNote: '已核对，下版修正' }),
    });
    assert.equal(handled.status, 200);
    const handledJson = await handled.json();
    assert.equal(handledJson.entry.status, 'handled');
    assert.equal(handledJson.entry.adminNote, '已核对，下版修正');
    assert.ok(handledJson.entry.handledAt > 0);
    const handledList = await fetch(`${baseUrl}/api/admin/feedback?status=handled`, { headers: { Cookie: cookie } });
    assert.equal((await handledList.json()).entries.length, 1);

    // 10. 概览里的反馈待处理数应为 1
    const ov2 = await (await fetch(`${baseUrl}/api/admin/overview`, { headers: { Cookie: cookie } })).json();
    assert.equal(ov2.feedback.total, 2);
    assert.equal(ov2.feedback.open, 1);
    assert.equal(ov2.users.total, 1);
    assert.equal(ov2.users.compliant, 1);

    // 11. 删除用户必须回填账号名；填对才删
    const wrongConfirm = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-Admin-Request': '1' },
      body: JSON.stringify({ id: targetId, confirmUsername: 'someone_else' }),
    });
    assert.equal(wrongConfirm.status, 400);
    const del = await fetch(`${baseUrl}/api/admin/users`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Cookie: cookie, 'X-Admin-Request': '1' },
      body: JSON.stringify({ id: targetId, confirmUsername: 'newbie_01' }),
    });
    assert.equal(del.status, 200);
    const afterDel = await (await fetch(`${baseUrl}/api/admin/overview`, { headers: { Cookie: cookie } })).json();
    assert.equal(afterDel.users.total, 0);

    // 12. 登出后 Cookie 失效
    const logout = await fetch(`${baseUrl}/api/admin/logout`, {
      method: 'POST',
      headers: { Cookie: cookie, 'X-Admin-Request': '1' },
    });
    assert.equal(logout.status, 200);
    const afterLogout = await fetch(`${baseUrl}/api/admin/overview`, { headers: { Cookie: cookie } });
    assert.equal(afterLogout.status, 401);

    // 13. 后台静态资源可访问，且 /admin 下的子路径不会越界
    const css = await fetch(`${baseUrl}/admin/admin.css`);
    assert.equal(css.status, 200);
    assert.match(css.headers.get('content-type') || '', /text\/css/);
    const js = await fetch(`${baseUrl}/admin/admin.js`);
    assert.equal(js.status, 200);
    // 越界路径一律 404，绝不能读到 adminDir 之外的任何文件
    for (const bad of [
      '/admin/..%2f..%2fserver%2findex.mjs',
      '/admin/%2e%2e/%2e%2e/server/index.mjs',
      '/admin/../server/index.mjs',
    ]) {
      const res = await fetch(`${baseUrl}${bad}`);
      assert.equal(res.status, 404, `Traversal ${bad} must not be served`);
      assert.equal((await res.text()).includes('createSyncServer'), false);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('pure-JS offline QR generator produces valid SVG & matrix for URLs', () => {
  const code = fs.readFileSync(path.join(__dirname, 'portal', 'qr.js'), 'utf8');
  const sandbox = { TextEncoder };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox);
  const qr = sandbox.XiaoanQR;
  assert.ok(qr && typeof qr.encodeMatrix === 'function');
  const samples = [
    'http://192.168.2.13:3870/download/apk',
    'https://xiaoan.example.cn/download/apk',
    'https://xiaoan.example.cn/app/?from=qr',
  ];
  for (const url of samples) {
    const mat = qr.encodeMatrix(url);
    assert.ok(mat.version >= 1 && mat.version <= 10);
    assert.equal(mat.size, mat.version * 4 + 17);
    // Top-left finder corner (0,0) must be dark, (1,1) white, (2,2) dark
    assert.equal(mat.modules[0][0], 1);
    assert.equal(mat.modules[1][1], 0);
    assert.equal(mat.modules[2][2], 1);
    const svg = qr.renderSvg(url);
    assert.match(svg, /^<svg /);
    assert.match(svg, /<rect /);
  }
});

test('v0.0.7 regression: 取消合规重启后保持（一次性回填）+ 清空水位在 /api/account/sync 生效', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-v007-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const adminToken = 'xiaoan_admin_token_for_v007_regression_2027';
  // 与 server/index.mjs 里的迁移标记同名：改名或删掉这条标记，本测试必须失败提醒
  const COMPLIANT_BACKFILL_KEY = 'migration:compliant_backfill_v1';

  const boot = async () => {
    const created = createSyncServer({ dataDir: tmpDir, dbPath, adminToken });
    await new Promise((resolve) => created.server.listen(0, '127.0.0.1', resolve));
    return { ...created, baseUrl: `http://127.0.0.1:${created.server.address().port}` };
  };
  const shutdown = async (inst) => {
    if (!inst) return;
    inst.server.closeAllConnections?.();
    await new Promise((resolve) => inst.server.close(resolve));
    inst.db.close();
  };
  const adminHeaders = { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken };
  const listUsers = async (inst, query = '') =>
    (await fetch(`${inst.baseUrl}/api/admin/users${query}`, { headers: { 'X-Admin-Token': adminToken } })).json();
  const setCompliant = (inst, id, compliant) =>
    fetch(`${inst.baseUrl}/api/admin/users`, {
      method: 'PATCH',
      headers: adminHeaders,
      body: JSON.stringify({ id, compliant }),
    });

  let inst = await boot();
  try {
    // ===== A. 清空水位 resetAt 在 /api/account/sync 生效 =====
    const seed = await fetch(`${inst.baseUrl}/api/admin/invites`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ count: 1, maxUses: 1, note: 'v0.0.7 regression' }),
    });
    assert.equal(seed.status, 200);
    const inviteCode = (await seed.json()).codes[0].code;

    const reg = await fetch(`${inst.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'v007watermark',
        password: 'pw-9f2c1a4b',
        nickname: '水位回归',
        inviteCode,
      }),
    });
    assert.equal(reg.status, 200);
    const regJson = await reg.json();
    const userId = regJson.user.id;
    const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${regJson.token}` };
    const syncPost = (payload) =>
      fetch(`${inst.baseUrl}/api/account/sync`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ payload }),
      });

    const T = Date.now();
    const makeRecord = (id, timestamp) => ({
      id,
      timestamp,
      category: 'basic_calc',
      subType: 'div',
      subTypeLabel: '截位直除',
      totalCount: 10,
      correctCount: 9,
      durationMs: 50000,
    });
    const makeMistake = (id, timestamp) => ({
      id,
      timestamp,
      category: 'data_analysis',
      subType: 'base',
      subTypeLabel: '基期',
      prompt: 'p',
      userAnswer: '1',
      expectedAnswer: '2',
      formula: 'f',
      explanation: 'e',
      mastered: false,
    });
    const makeFocus = (id, timestamp) => ({
      id,
      timestamp,
      presetId: 'data_20',
      label: '资料分析考场计时',
      targetSeconds: 1200,
      actualSeconds: 1200,
      completed: true,
    });

    // 第 1 次同步：云端落下「清空前」的数据
    const before = createEmptyPayload();
    before.records = [makeRecord('r1', T - 3000), makeRecord('r2', T - 2000), makeRecord('r3', T - 1000)];
    before.mistakes = [makeMistake('m_old', T - 2000)];
    before.focusSessions = [makeFocus('f_old', T - 2000)];
    const firstRes = await syncPost(before);
    assert.equal(firstRes.status, 200);
    const firstJson = await firstRes.json();
    assert.equal(firstJson.payload.records.length, 3);
    assert.equal(firstJson.payload.mistakes.length, 1);
    assert.equal(firstJson.payload.focusSessions.length, 1);

    // 第 2 次同步：客户端「清空并同步到云端」——只带水位、不带数据
    const cleared = createEmptyPayload();
    cleared.resetAt = T;
    const secondRes = await syncPost(cleared);
    assert.equal(secondRes.status, 200);
    const secondJson = await secondRes.json();
    assert.equal(secondJson.payload.records.length, 0, '清空后记录被云端复活');
    assert.equal(secondJson.payload.mistakes.length, 0, '清空后错题被云端复活');
    assert.equal(secondJson.payload.focusSessions.length, 0, '清空后专注历史被云端复活');
    assert.equal(secondJson.payload.resetAt, T, '水位必须写回响应');

    // 落库验证：重新拉取同样不含已清记录
    const pulled = await (await fetch(`${inst.baseUrl}/api/account/sync`, { headers: authHeaders })).json();
    assert.equal(pulled.payload.records.length, 0, '已清记录仍在云端库里');
    assert.equal(pulled.payload.resetAt, T, '水位没有落库');

    // 清空之后新产生的记录必须保留（不能被合并的 slice 截断挤掉）
    const afterClear = createEmptyPayload();
    afterClear.resetAt = T;
    afterClear.records = [makeRecord('after_clear', T + 1000)];
    const thirdJson = await (await syncPost(afterClear)).json();
    assert.deepEqual(thirdJson.payload.records.map((r) => r.id), ['after_clear']);

    // 离线设备回传旧数据（不带水位）不得把水位拉回 0
    const offline = createEmptyPayload();
    offline.records = [makeRecord('r1', T - 3000), makeRecord('r2', T - 2000)];
    const fourthJson = await (await syncPost(offline)).json();
    assert.deepEqual(fourthJson.payload.records.map((r) => r.id), ['after_clear'], '离线旧设备让已清记录复活');
    assert.equal(fourthJson.payload.resetAt, T, '水位被离线设备拉回 0');

    // ===== B. 后台「取消合规」重启后必须保持 =====
    const me0 = (await listUsers(inst)).users.find((u) => u.id === userId);
    assert.equal(me0.compliant, true, '凭邀请码注册的账号应自动合规');

    const unmark = await setCompliant(inst, userId, false);
    assert.equal(unmark.status, 200);
    assert.equal((await listUsers(inst, '?compliant=0')).users.length, 1);

    await shutdown(inst);
    inst = await boot();
    const meAfterRestart = (await listUsers(inst)).users.find((u) => u.id === userId);
    assert.equal(meAfterRestart.compliant, false, '重启后「取消合规」被还原（v0.0.6 缺陷回归）');
    assert.equal((await listUsers(inst, '?compliant=1')).users.length, 0);

    // ===== C. 一次性回填语义（需 node:sqlite 直接改测试库；生产即 SQLite 引擎）=====
    let DatabaseSync = null;
    try {
      ({ DatabaseSync } = await import('node:sqlite'));
    } catch {
      DatabaseSync = null;
    }
    if (DatabaseSync) {
      await shutdown(inst);
      inst = null;
      const raw = new DatabaseSync(dbPath);
      const now = Date.now();
      raw
        .prepare(
          `INSERT INTO users (id, username, password_hash, password_salt, nickname, auth_provider, invite_code, compliant, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'account', NULL, 0, ?, ?)`
        )
        .run('legacy_user_1', 'legacy_2026', 'x', 'y', '邀请码制度上线前的老账号', now, now);
      // 抹掉一次性标记，模拟「这条迁移从未跑过」：下一次启动应当回填老账号
      raw.prepare('DELETE FROM meta WHERE key = ?').run(COMPLIANT_BACKFILL_KEY);
      raw.close();

      inst = await boot();
      const afterBackfill = (await listUsers(inst)).users;
      assert.equal(
        afterBackfill.find((u) => u.id === 'legacy_user_1').compliant,
        true,
        '邀请码制度上线前的老账号应被回填为合规'
      );
      assert.equal(
        afterBackfill.find((u) => u.id === userId).compliant,
        false,
        '回填不得波及已被管理员取消合规的账号'
      );

      // 再取消老账号的合规，重启后必须保持（标记已存在 → 回填不再执行）
      assert.equal((await setCompliant(inst, 'legacy_user_1', false)).status, 200);
      await shutdown(inst);
      inst = await boot();
      const legacyAfterRestart = (await listUsers(inst)).users.find((u) => u.id === 'legacy_user_1');
      assert.equal(legacyAfterRestart.compliant, false, '老账号取消合规后重启被还原');
    }
  } finally {
    await shutdown(inst);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('S1 会话滑动续期：剩余不足 15 天时延长到 30 天；已过期仍删除（sqlite 与 json 两套引擎）', async () => {
  const DAY = 24 * 3600_000;
  const { DatabaseSync } = await import('node:sqlite');
  for (const storeEngine of ['sqlite', 'json']) {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `xingce-s1-renew-${storeEngine}-`));
    const dbPath = path.join(tmpDir, 'test.sqlite');
    const adminToken = `xiaoan_admin_token_for_s1_renew_${storeEngine}_2027`;
    const username = `s1_${storeEngine}`;
    const sessionsPath = path.join(tmpDir, 'user_sessions.json');
    const boot = async () => {
      const created = createSyncServer({ dataDir: tmpDir, dbPath, adminToken, storeEngine });
      await new Promise((resolve) => created.server.listen(0, '127.0.0.1', resolve));
      return { created, baseUrl: `http://127.0.0.1:${created.server.address().port}` };
    };
    const shutdown = async (inst) => {
      if (!inst) return;
      inst.created.server.closeAllConnections?.();
      await new Promise((resolve) => inst.created.server.close(resolve));
      inst.created.db.close?.();
    };
    // 服务停掉之后直接改存储：sqlite 用独立连接改表，json 改文件
    const readExpiry = () => {
      if (storeEngine === 'sqlite') {
        const raw = new DatabaseSync(dbPath, { readOnly: true });
        const row = raw
          .prepare('SELECT expires_at FROM user_sessions WHERE user_id = (SELECT id FROM users WHERE username = ?)')
          .get(username);
        raw.close();
        return row ? row.expires_at : null;
      }
      const first = Object.values(JSON.parse(fs.readFileSync(sessionsPath, 'utf8')))[0];
      return first ? first.expires_at : null;
    };
    const writeExpiry = (ms) => {
      if (storeEngine === 'sqlite') {
        const raw = new DatabaseSync(dbPath);
        raw
          .prepare('UPDATE user_sessions SET expires_at = ? WHERE user_id = (SELECT id FROM users WHERE username = ?)')
          .run(ms, username);
        raw.close();
        return;
      }
      const sessions = JSON.parse(fs.readFileSync(sessionsPath, 'utf8'));
      sessions[Object.keys(sessions)[0]].expires_at = ms;
      fs.writeFileSync(sessionsPath, JSON.stringify(sessions), 'utf8');
    };

    let inst = await boot();
    try {
      const invite = await fetch(`${inst.baseUrl}/api/admin/invites`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
        body: JSON.stringify({ count: 1, maxUses: 1, note: `s1 renew ${storeEngine}` }),
      });
      assert.equal(invite.status, 200);
      const code = (await invite.json()).codes[0].code;
      const reg = await fetch(`${inst.baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password: 'pw-s1-renew', nickname: '续期', inviteCode: code }),
      });
      assert.equal(reg.status, 200);
      const token = (await reg.json()).token;
      const sync = () =>
        fetch(`${inst.baseUrl}/api/account/sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ payload: createEmptyPayload() }),
        });
      await shutdown(inst);

      // ① 剩余 10 天：一次同步后必须被延长到约 30 天
      const before = Date.now();
      writeExpiry(before + 10 * DAY);
      inst = await boot();
      assert.equal((await sync()).status, 200, `${storeEngine}: 剩余 10 天的会话必须仍可用`);
      const after = readExpiry();
      assert.ok(after > before + 29 * DAY, `${storeEngine}: 必须续期到约 30 天，实际 ${after - before} ms`);
      await shutdown(inst);

      // ② 剩余 20 天：不该动（避免每次请求都写库）
      const far = Date.now() + 20 * DAY;
      writeExpiry(far);
      inst = await boot();
      assert.equal((await sync()).status, 200);
      assert.equal(readExpiry(), far, `${storeEngine}: 剩余 20 天不应续期`);
      await shutdown(inst);

      // ③ 已过期：401 且行被删除
      writeExpiry(Date.now() - 3600_000);
      inst = await boot();
      assert.equal((await sync()).status, 401, `${storeEngine}: 过期会话必须 401`);
      assert.equal(readExpiry(), null, `${storeEngine}: 过期会话必须被删除`);
    } finally {
      await shutdown(inst);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
});

test('S1 同步响应回传 dropped：超出上限时不再静默丢数据', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-s1-dropped-'));
  const adminToken = 'xiaoan_admin_token_for_s1_dropped_2027';
  const created = createSyncServer({ dataDir: tmpDir, dbPath: path.join(tmpDir, 'test.sqlite'), adminToken });
  await new Promise((resolve) => created.server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${created.server.address().port}`;
  try {
    const invite = await fetch(`${baseUrl}/api/admin/invites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ count: 1, maxUses: 1, note: 's1 dropped' }),
    });
    const code = (await invite.json()).codes[0].code;
    const reg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 's1_dropped', password: 'pw-s1-dropped', nickname: '上限', inviteCode: code }),
    });
    const token = (await reg.json()).token;
    const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

    const small = createEmptyPayload();
    small.records = [{ id: 'r1', timestamp: 1000, totalCount: 1, correctCount: 1, durationMs: 1 }];
    const j1 = await (await fetch(`${baseUrl}/api/account/sync`, { method: 'POST', headers: authHeaders, body: JSON.stringify({ payload: small }) })).json();
    assert.deepEqual(j1.dropped, { records: 0, mistakes: 0, focusSessions: 0, cognitiveScores: 0, mockExams: 0 });

    const LIMIT = 1000;
    const big = createEmptyPayload();
    big.records = Array.from({ length: LIMIT + 7 }, (_, i) => ({
      id: `r_${i}`,
      timestamp: 1_000_000 + i * 1000,
      totalCount: 1,
      correctCount: 1,
      durationMs: 1,
    }));
    const j2 = await (await fetch(`${baseUrl}/api/account/sync`, { method: 'POST', headers: authHeaders, body: JSON.stringify({ payload: big }) })).json();
    // 前一次同步已存 1 条（r1），本次再进 1007 条 → 合并后 1008 条 → 保留 1000 条 → 丢 8 条
    assert.equal(j2.dropped.records, 8, '必须回传丢弃了 8 条');
    assert.equal(j2.payload.records.length, LIMIT);
    assert.equal(Math.max(...j2.payload.records.map((r) => r.timestamp)), 1_000_000 + (LIMIT + 6) * 1000, '丢的必须是最旧的');
  } finally {
    created.server.closeAllConnections?.();
    await new Promise((resolve) => created.server.close(resolve));
    created.db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('S1 存储引擎钉死：显式指定不写 marker；未指定时按可用性判定并写一次 marker', async () => {
  const tmpJson = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-s1-engine-json-'));
  const createdJson = createSyncServer({
    dataDir: tmpJson,
    dbPath: path.join(tmpJson, 'test.sqlite'),
    adminToken: 'xiaoan_admin_token_for_s1_engine_json_2027',
    storeEngine: 'json',
  });
  try {
    assert.equal(fs.existsSync(path.join(tmpJson, 'engine.marker')), false, '显式指定时不得写 marker（防本地跑 json 毒化生产）');
    assert.equal(fs.existsSync(path.join(tmpJson, 'test.sqlite')), false, '显式 json 时不得创建 SQLite 库文件');
  } finally {
    createdJson.db.close?.();
    fs.rmSync(tmpJson, { recursive: true, force: true });
  }

  const tmpAuto = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-s1-engine-auto-'));
  const createdAuto = createSyncServer({
    dataDir: tmpAuto,
    dbPath: path.join(tmpAuto, 'test.sqlite'),
    adminToken: 'xiaoan_admin_token_for_s1_engine_auto_2027',
  });
  try {
    const markerPath = path.join(tmpAuto, 'engine.marker');
    assert.equal(fs.existsSync(markerPath), true, '未指定时必须写 marker');
    assert.equal(JSON.parse(fs.readFileSync(markerPath, 'utf8')).engine, 'sqlite');
  } finally {
    createdAuto.db.close?.();
    fs.rmSync(tmpAuto, { recursive: true, force: true });
  }
});

// 发版一致性：RELEASE_STRICT 开关、清单缺失不编造版本、SHA-256 缓存不吃旧包哈希。
// 默认（不传 strictMode / 不设 RELEASE_STRICT）必须与改造前行为一致，这里逐条钉住。
test('release strictness: default mode keeps legacy fallback, strict mode refuses to guess, sha cache keys on ctimeMs', async () => {
  const closeServer = async (server, db) => {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    db.close?.();
  };

  // 1) 默认模式：health 明确报告 strictMode=false（其余字段照旧），便于外部验证开关状态
  {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-strict-default-'));
    const created = createSyncServer({
      dataDir: tmpDir,
      dbPath: path.join(tmpDir, 'test.sqlite'),
      adminToken: 'xiaoan_admin_token_for_strict_default_2027',
    });
    const server = created.server;
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    try {
      const health = await (await fetch(`${baseUrl}/api/health`)).json();
      assert.equal(health.ok, true);
      assert.equal(health.strictMode, false, '默认模式必须报告 strictMode=false');
    } finally {
      await closeServer(server, created.db);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  // 2/3 组各自建目录：不再让第 3 组依赖第 2 组留下的文件系统状态（顺序耦合：
  // 第 2 组中途失败时 tmpDir 不会被清理，第 3 组也可能拿到半成品目录）。
  const seedStrictFixture = (label) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), `xingce-${label}-`));
    const relDir = path.join(dir, 'releases');
    fs.mkdirSync(relDir, { recursive: true });
    fs.writeFileSync(path.join(relDir, '小岸-v1.2.3.apk'), Buffer.alloc(4096, 7));
    const manPath = path.join(dir, 'releases.json');
    fs.writeFileSync(
      manPath,
      JSON.stringify({
        appName: '小岸',
        latest: { version: '2.0.0', versionCode: 20, filename: '小岸-v2.0.0.apk' },
        history: [],
      }),
      'utf8'
    );
    return { dir, relDir, manPath };
  };

  // 2) 严格模式：清单点名的包不存在 → 不发 version，/download/apk 404
  //    同样的磁盘布局在非严格模式下会退回 mtime 最新包（第 3 组），证明差异来自开关
  {
    const fx = seedStrictFixture('strict-missing');
    const created = createSyncServer({
      dataDir: fx.dir,
      dbPath: path.join(fx.dir, 'test.sqlite'),
      releasesDir: fx.relDir,
      manifestPath: fx.manPath,
      strictMode: true,
      adminToken: 'xiaoan_admin_token_for_strict_missing_2027',
    });
    const server = created.server;
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    try {
      const rel = await (await fetch(`${baseUrl}/api/release`)).json();
      assert.equal(rel.ok, true);
      assert.equal(rel.apkReady, false, '严格模式下清单点名的包缺失就必须 apkReady=false');
      assert.equal('version' in rel, false, '严格模式读不到权威版本时不得返回 version 字段');
      assert.equal('versionCode' in rel, false, '严格模式不得返回 versionCode');

      const health = await (await fetch(`${baseUrl}/api/health`)).json();
      assert.equal(health.strictMode, true);
      assert.equal(health.apkReady, false);

      const dl = await fetch(`${baseUrl}/download/apk`, { redirect: 'manual' });
      assert.equal(dl.status, 404, '严格模式不得把历史包当最新版下发');
    } finally {
      await closeServer(server, created.db);
      fs.rmSync(fx.dir, { recursive: true, force: true });
    }
  }

  // 3) 同样的磁盘布局（独立目录）、非严格模式 → 退回 mtime 最新包（改造前的行为，默认必须保留）
  {
    const fx = seedStrictFixture('strict-legacy');
    const created = createSyncServer({
      dataDir: fx.dir,
      dbPath: path.join(fx.dir, 'legacy.sqlite'),
      releasesDir: fx.relDir,
      manifestPath: fx.manPath,
      adminToken: 'xiaoan_admin_token_for_strict_legacy_2027',
    });
    const server = created.server;
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const legacyUrl = `http://127.0.0.1:${server.address().port}`;
    try {
      const rel = await (await fetch(`${legacyUrl}/api/release`)).json();
      assert.equal(rel.apkReady, true, '非严格模式保留 mtime 兜底');
      assert.equal(rel.filename, '小岸-v1.2.3.apk');
      const dl = await fetch(`${legacyUrl}/download/apk`, { method: 'HEAD' });
      assert.equal(dl.status, 200);
    } finally {
      await closeServer(server, created.db);
      fs.rmSync(fx.dir, { recursive: true, force: true });
    }
  }

  // 4) 清单整个缺失：严格模式不发 version（不编造 2.2.0-beta.1 这类假版本）
  {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-strict-nomanifest-'));
    const created = createSyncServer({
      dataDir: tmpDir,
      dbPath: path.join(tmpDir, 'test.sqlite'),
      releasesDir: path.join(tmpDir, 'releases'),
      manifestPath: path.join(tmpDir, 'missing-releases.json'),
      strictMode: true,
      adminToken: 'xiaoan_admin_token_for_strict_nomanifest_2027',
    });
    const server = created.server;
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    try {
      const rel = await (await fetch(`${baseUrl}/api/release`)).json();
      assert.equal(rel.ok, true);
      assert.equal('version' in rel, false, '清单缺失时不得编造 version');
      assert.equal(rel.apkReady, false);
    } finally {
      await closeServer(server, created.db);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  // 5) /api/release 走 SHA 缓存（键含 ctimeMs）：
  //    - 未换包时第二次请求必须命中缓存，不再读盘重算；
  //    - 同大小、同 mtime、不同内容的新包必须拿到新 sha（cp -p / rsync -a 保留 mtime，
  //      旧键会命中旧哈希 → 客户端校验失败拒装）；
  //    - 换包后再次请求又回到缓存命中；
  //    - ?reconcile=1 无管理凭据 403，有凭据时绕过缓存重算且结果与缓存一致。
  {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-sha-cache-'));
    const releasesDir = path.join(tmpDir, 'releases');
    fs.mkdirSync(releasesDir, { recursive: true });
    const apkPath = path.join(releasesDir, '小岸-v3.0.0.apk');
    fs.writeFileSync(apkPath, Buffer.alloc(4096, 7));
    const stat1 = fs.statSync(apkPath);
    const manifestPath = path.join(tmpDir, 'releases.json');
    fs.writeFileSync(
      manifestPath,
      JSON.stringify({
        appName: '小岸',
        latest: { version: '3.0.0', versionCode: 30, filename: '小岸-v3.0.0.apk' },
        history: [],
      }),
      'utf8'
    );
    const adminToken = 'xiaoan_admin_token_for_sha_cache_2027';
    const created = createSyncServer({
      dataDir: tmpDir,
      dbPath: path.join(tmpDir, 'test.sqlite'),
      releasesDir,
      manifestPath,
      adminToken,
    });
    const server = created.server;
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    try {
      const stats0 = getShaCacheStats();

      const first = await (await fetch(`${baseUrl}/api/release`)).json();
      assert.equal(first.sha256.length, 64);
      const stats1 = getShaCacheStats();
      assert.equal(stats1.misses - stats0.misses, 1, '首次请求必须缓存未命中并计算一次 SHA');
      assert.equal(stats1.fresh - stats0.fresh, 0, '普通 /api/release 不得走 fresh 重算');

      // 未换包：第二次必须命中缓存，返回同一个 sha
      const second = await (await fetch(`${baseUrl}/api/release`)).json();
      assert.equal(second.sha256, first.sha256);
      const stats2 = getShaCacheStats();
      assert.equal(stats2.hits - stats1.hits, 1, '未换包时第二次请求必须命中 SHA 缓存');
      assert.equal(stats2.misses - stats1.misses, 0, '未换包时不得重算 SHA');

      // 同字节数、不同内容的替换包，并把 mtime 强行改回原值（模拟 cp -p / rsync -a）
      // 先隔 10ms，确保 ctime 一定前进（避免极粗时间粒度下断言抖动）
      await new Promise((resolve) => setTimeout(resolve, 10));
      fs.writeFileSync(apkPath, Buffer.alloc(4096, 9));
      fs.utimesSync(apkPath, stat1.atime, stat1.mtime);
      const stat2 = fs.statSync(apkPath);
      assert.equal(stat2.size, stat1.size, '测试前提：替换包字节数必须相同');
      assert.equal(Math.round(stat2.mtimeMs), Math.round(stat1.mtimeMs), '测试前提：mtime 必须被保留');
      assert.notEqual(Math.round(stat2.ctimeMs), Math.round(stat1.ctimeMs), 'ctime 必须随写入变化');

      // 反向夹具：换内容后必须拿到新 sha（旧 ctimeMs 键不得命中）
      const third = await (await fetch(`${baseUrl}/api/release`)).json();
      assert.notEqual(third.sha256, first.sha256, '同大小同 mtime 的新包必须重新计算 SHA-256（不能吃旧缓存）');
      const stats3 = getShaCacheStats();
      assert.equal(stats3.misses - stats2.misses, 1, '换包后必须重算一次（新 ctimeMs 键未命中）');
      assert.equal(stats3.hits - stats2.hits, 0, '换包后不得命中旧键');

      const fourth = await (await fetch(`${baseUrl}/api/release`)).json();
      assert.equal(fourth.sha256, third.sha256);
      const stats4 = getShaCacheStats();
      assert.equal(stats4.hits - stats3.hits, 1, '换包后的下一次请求必须命中新键缓存');

      // 对账通道：无凭据 403；有管理凭据才允许 fresh 重算
      const forbidden = await fetch(`${baseUrl}/api/release?reconcile=1`);
      assert.equal(forbidden.status, 403, 'reconcile 无管理凭据必须 403');
      const reconciledRes = await fetch(`${baseUrl}/api/release?reconcile=1`, {
        headers: { 'X-Admin-Token': adminToken },
      });
      assert.equal(reconciledRes.status, 200);
      const reconciled = await reconciledRes.json();
      assert.equal(reconciled.sha256, third.sha256, '对账重算结果必须与缓存一致');
      const stats5 = getShaCacheStats();
      assert.equal(stats5.fresh - stats4.fresh, 1, 'reconcile 必须走 fresh 重算');
    } finally {
      await closeServer(server, created.db);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
});
test('官网邀请码申请：kind=invite 不被改写、后台可按 kind 筛选、后台渲染能解析渠道与联系方式', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-portal-invite-'));
  const adminToken = 'xiaoan_admin_token_for_portal_invite_2027';
  const created = createSyncServer({
    dataDir: tmpDir,
    dbPath: path.join(tmpDir, 'test.sqlite'),
    adminToken,
  });
  await new Promise((resolve) => created.server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${created.server.address().port}`;
  const postJson = (route, body) =>
    fetch(`${baseUrl}${route}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  const adminHeaders = { Authorization: `Bearer ${adminToken}` };

  try {
    // 1. invite 必须原样落库；未知 kind 仍归一为 suggestion（不能因为加了 invite 就放开白名单）
    const inviteMessage = '[邀请码申请][小红书] wx_test_12345 ｜ 称呼：小明';
    const inviteRes = await postJson('/api/feedback', {
      kind: 'invite',
      message: inviteMessage,
      appVersion: 'portal',
    });
    assert.equal(inviteRes.status, 200);
    await postJson('/api/feedback', { kind: 'suggestion', message: '普通建议一条' });
    await postJson('/api/feedback', { kind: 'weird-kind', message: '未知类型一条' });

    const all = await (await fetch(`${baseUrl}/api/admin/feedback?limit=300`, { headers: adminHeaders })).json();
    assert.equal(all.total, 3);
    const inviteEntry = all.entries.find((e) => e.message === inviteMessage);
    assert.ok(inviteEntry, '邀请码申请必须落库');
    assert.equal(inviteEntry.kind, 'invite', 'kind=invite 不得被改写成 suggestion');
    assert.equal(all.entries.find((e) => e.message === '未知类型一条').kind, 'suggestion');

    // 2. 后台按 kind=invite 筛选只剩申请单；total 仍是全部条数
    const onlyInvite = await (
      await fetch(`${baseUrl}/api/admin/feedback?limit=300&kind=invite`, { headers: adminHeaders })
    ).json();
    assert.equal(onlyInvite.entries.length, 1);
    assert.equal(onlyInvite.entries[0].kind, 'invite');
    assert.equal(onlyInvite.total, 3, 'total 仍是全部条数，筛选只影响 entries');

    // 3. 官网表单与后台筛选项是两份文件，靠这两条断言防漂移（任一处被改都会红）
    const portalJs = fs.readFileSync(path.join(__dirname, 'portal', 'app.js'), 'utf8');
    assert.match(portalJs, /kind: 'invite'/);
    const adminHtml = fs.readFileSync(path.join(__dirname, 'admin', 'index.html'), 'utf8');
    assert.match(adminHtml, /<option value="invite">邀请码申请<\/option>/);

    // 4. 在沙箱里真跑一遍 admin.js：走真实导航路径切到反馈视图，渲染必须解析出渠道/联系方式/称呼
    const adminJs = fs.readFileSync(path.join(__dirname, 'admin', 'admin.js'), 'utf8');
    const elements = new Map();
    const makeEl = (id) => ({
      id,
      innerHTML: '',
      textContent: '',
      value: '',
      className: '',
      disabled: false,
      style: {},
      handlers: {},
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      addEventListener(type, fn) {
        this.handlers[type] = fn;
      },
      getAttribute: () => null,
      setAttribute() {},
      querySelector: () => null,
      querySelectorAll: () => [],
      closest: () => null,
      focus() {},
      remove() {},
      appendChild() {},
    });
    const getEl = (id) => {
      if (!elements.has(id)) elements.set(id, makeEl(id));
      return elements.get(id);
    };
    const feedbackPayload = {
      ok: true,
      total: 2,
      entries: [
        {
          id: 'fb_invite_1',
          kind: 'invite',
          status: 'open',
          message: inviteMessage,
          appVersion: 'portal',
          createdAt: 1796400000000,
        },
        {
          id: 'fb_suggestion_1',
          kind: 'suggestion',
          status: 'open',
          message: '普通建议一条',
          createdAt: 1796400000001,
        },
      ],
    };
    const sandbox = {
      document: {
        getElementById: getEl,
        addEventListener() {},
        querySelectorAll: () => [],
        querySelector: () => null,
        createElement: () => makeEl('created'),
        documentElement: makeEl('html'),
        body: makeEl('body'),
        execCommand: () => true,
      },
      localStorage: { getItem: () => null, setItem() {} },
      setTimeout: () => 0,
      console,
      fetch: (url) => {
        const body = String(url).includes('/api/admin/feedback')
          ? feedbackPayload
          : { ok: true, username: 'admin' };
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });
      },
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.runInNewContext(adminJs, sandbox);

    // 等 /api/admin/session 的 then 跑完（showApp → switchView('overview')）
    await new Promise((resolve) => setImmediate(resolve));
    // 点侧栏的「反馈消息」，走真实导航路径
    getEl('nav').handlers.click({
      target: { closest: () => ({ getAttribute: () => 'feedback' }) },
    });
    await new Promise((resolve) => setImmediate(resolve));

    const rendered = getEl('fbList').innerHTML;
    assert.match(rendered, /邀请码申请/, '申请单必须有自己的类型标签');
    assert.match(rendered, /渠道：小红书/);
    assert.match(rendered, /联系方式：wx_test_12345/);
    assert.match(rendered, /称呼：小明/);
    assert.match(rendered, /对象：未指定/, '普通建议不得被当成申请单解析');
  } finally {
    created.server.closeAllConnections?.();
    await new Promise((resolve) => created.server.close(resolve));
    created.db.close?.();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// JSON 引擎注销必须落盘：只删内存 usersMap 时 users.json 里账号还在，
// 进程一重启账号就复活——用户以为注销了，实际还能用原密码登录。
// 这条必须钉死「重启后原密码登不进去」，不能只断言内存里删掉了。
test('JSON 引擎：注销账号后重启服务，原密码必须登不进去（账号不得复活）', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-json-delete-'));
  const adminToken = 'xiaoan_admin_token_for_json_delete_2027';
  const password = 'pw-json-delete-8821';

  const first = createSyncServer({
    dataDir: tmpDir,
    dbPath: path.join(tmpDir, 'test.sqlite'),
    adminToken,
    storeEngine: 'json',
  });
  await new Promise((resolve) => first.server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${first.server.address().port}`;

  let username = '';
  try {
    const inviteRes = await fetch(`${baseUrl}/api/admin/invites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ count: 1, maxUses: 1, note: 'json 注销测试', expiresInDays: 0 }),
    });
    assert.equal(inviteRes.status, 200);
    const inviteCode = (await inviteRes.json()).codes[0].code;

    username = 'jsondeluser';
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, inviteCode }),
    });
    assert.equal(regRes.status, 200, '注册应成功');
    const token = (await regRes.json()).token;
    assert.ok(token, '注册应返回 token');

    const delRes = await fetch(`${baseUrl}/api/auth/delete-account`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ password }),
    });
    assert.equal(delRes.status, 200, '注销应成功');
    assert.equal((await delRes.json()).deleted, true);

    // 断言一：users.json 落盘文件里不得再有该账号（这才是「真删了」）
    const usersOnDisk = JSON.parse(fs.readFileSync(path.join(tmpDir, 'users.json'), 'utf8'));
    const stillThere = Object.values(usersOnDisk).some((u) => u && u.username === username);
    assert.equal(stillThere, false, '注销后 users.json 里不得再有该账号——否则重启即复活');
  } finally {
    first.server.closeAllConnections?.();
    await new Promise((resolve) => first.server.close(resolve));
    first.db.close?.();
  }

  // 断言二：同一 dataDir 起第二个实例 = 模拟进程重启，原密码必须登不进去
  const second = createSyncServer({
    dataDir: tmpDir,
    dbPath: path.join(tmpDir, 'test.sqlite'),
    adminToken,
    storeEngine: 'json',
  });
  await new Promise((resolve) => second.server.listen(0, '127.0.0.1', resolve));
  const secondUrl = `http://127.0.0.1:${second.server.address().port}`;
  try {
    const loginRes = await fetch(`${secondUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    assert.equal(loginRes.status, 401, '注销后重启，原密码必须登不进去（账号复活 = 注销失效）');
  } finally {
    second.server.closeAllConnections?.();
    await new Promise((resolve) => second.server.close(resolve));
    second.db.close?.();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// 反向夹具不做成常驻测试：它要改写真实 server/index.mjs 再导入，失败时可能留下被改坏的源码。
// 「缺 flushUsers 会被判红」改为人工变异验证（见 DEV_LOG 2026-12-05 深夜条目）。

// 备份校验失败时，坏快照必须移出「日备保留窗口」。
// 为什么：pruneDailyBackups 按 mtime 保留最新 keep 份日备。校验失败时快照已落盘，
// 留在原地就会占掉一个保留名额（keep=7 实际只剩 6 份有效备份），连续失败几次窗口里就主要是坏快照。
// 这里用「四张核心表全 0 行」的合法 SQLite 库触发 totalRows<=0 校验失败（退出码 5），
// 断言：目录里不再有 *.sqlite（有效日备形状），而是出现 *.sqlite.failed。
test('备份：校验失败的快照必须隔离为 .failed，不得占用日备保留名额', async () => {
  const { spawnSync } = await import('node:child_process');
  const { DatabaseSync } = await import('node:sqlite');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-backup-quarantine-'));
  const dbPath = path.join(tmpDir, 'xingce.sqlite');
  const outDir = path.join(tmpDir, 'backups');

  // 造一个「结构合法但四张核心表全 0 行」的库：能过 integrity_check，但会触发 totalRows<=0 校验失败。
  const db = new DatabaseSync(dbPath);
  try {
    for (const t of ['users', 'sync_profiles', 'invite_codes', 'user_sessions']) {
      db.exec(`CREATE TABLE ${t} (id TEXT PRIMARY KEY)`);
    }
  } finally {
    db.close();
  }

  try {
    const res = spawnSync(
      process.execPath,
      [path.join(__dirname, 'backup.mjs'), '--db', dbPath, '--out-dir', outDir, '--keep', '2'],
      { encoding: 'utf8' }
    );
    assert.equal(res.status, 5, `空库应触发校验失败（退出码 5），实际 ${res.status}；stderr=${res.stderr}`);

    const names = fs.readdirSync(outDir);
    const validDaily = names.filter((n) => /^xingce-daily-\d{8}-\d{6}(-\d+)?\.sqlite$/.test(n));
    const failed = names.filter((n) => n.endsWith('.sqlite.failed'));
    assert.equal(
      validDaily.length,
      0,
      `校验失败的快照不得以有效日备形状留在目录里（否则会占保留名额）：${JSON.stringify(names)}`
    );
    assert.equal(failed.length, 1, `坏快照应被隔离为 .failed，实际目录：${JSON.stringify(names)}`);
    assert.match(res.stdout, /移出保留窗口/, '应记录已把坏快照移出保留窗口');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// 反向夹具：把 quarantineSnapshot 摘掉（回到修复前），上一条的判据必须判红。
// backup.mjs 只依赖 node:fs / node:path，所以可以整份拷到临时目录、改掉、真的跑一遍，
// 用行为验证判据有效——不是 grep 源码自证。
test('反向夹具：坏快照不隔离时，上一条的判据必须判红', async () => {
  const { spawnSync } = await import('node:child_process');
  const { DatabaseSync } = await import('node:sqlite');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-backup-neg-'));
  const dbPath = path.join(tmpDir, 'xingce.sqlite');
  const outDir = path.join(tmpDir, 'backups');

  const src = fs.readFileSync(path.join(__dirname, 'backup.mjs'), 'utf8').replace(/\r\n/g, '\n');
  // 修复后 failValidation 会先 quarantineSnapshot(target)。摘掉这一行 = 回到修复前的行为。
  const mutated = src.replace(
    '  quarantineSnapshot(target);\n  fail(5, message);',
    '  fail(5, message);'
  );
  assert.notEqual(mutated, src, '变异必须真的改动了源码（否则这条夹具是假的）');
  const mutatedPath = path.join(tmpDir, 'backup-mutated.mjs');
  fs.writeFileSync(mutatedPath, mutated);

  const db = new DatabaseSync(dbPath);
  try {
    for (const t of ['users', 'sync_profiles', 'invite_codes', 'user_sessions']) {
      db.exec(`CREATE TABLE ${t} (id TEXT PRIMARY KEY)`);
    }
  } finally {
    db.close();
  }

  try {
    const res = spawnSync(
      process.execPath,
      [mutatedPath, '--db', dbPath, '--out-dir', outDir, '--keep', '2'],
      { encoding: 'utf8' }
    );
    assert.equal(res.status, 5, '空库仍应触发校验失败');

    const names = fs.readdirSync(outDir);
    const validDaily = names.filter((n) => /^xingce-daily-\d{8}-\d{6}(-\d+)?\.sqlite$/.test(n));
    const failed = names.filter((n) => n.endsWith('.sqlite.failed'));
    // 修复前：坏快照以有效日备形状留在目录里，会占掉一个保留名额。
    assert.equal(validDaily.length, 1, '摘掉隔离后，坏快照必须仍以有效日备形状残留——证明上一条判据能抓到这个回归');
    assert.equal(failed.length, 0, '摘掉隔离后不应出现 .failed');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// 探活告警必须可靠送达：原实现「先写 alerted=1 再 notify，且 notify 恒返回 0」，
// webhook 临时不可用时这条「探活失败」被永久吞掉，之后每 5 分钟看到 alerted=1 直接跳过——监控等于瞎了。
// 这条用真实 healthcheck.sh + 本地 HTTP 假服务验证「未送达就不落标志、下次继续重试」。
// 注意：必须用异步 spawn —— spawnSync 会阻塞本进程事件循环，
// 脚本里的 curl 就永远等不到本进程 HTTP 服务的响应（只会 8 秒超时），测试会假失败。
test('探活：webhook 不可用时不得落盘 alerted（否则告警被永久吞掉），恢复可用后必须送达', async (t) => {
  const { spawn, spawnSync } = await import('node:child_process');
  const http = await import('node:http');
  if (spawnSync('bash', ['-c', 'true'], { encoding: 'utf8' }).status !== 0) {
    t.skip('需要 bash 才能跑 deploy/healthcheck.sh');
    return;
  }

  const hits = [];
  const server = http.createServer((req, res) => {
    if (req.url === '/unhealthy') { res.writeHead(500); res.end('down'); return; }
    if (req.url === '/hook-fail') { res.writeHead(500); res.end('reject'); return; }
    if (req.url === '/hook-ok') {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => { hits.push(body); res.writeHead(200); res.end('ok'); });
      return;
    }
    res.writeHead(404); res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-healthcheck-'));
  const stateDir = tmpDir.replace(/\\/g, '/');
  const scriptPath = path.join(__dirname, '..', 'deploy', 'healthcheck.sh').replace(/\\/g, '/');
  const readAlerted = () =>
    fs.existsSync(path.join(tmpDir, 'alerted'))
      ? fs.readFileSync(path.join(tmpDir, 'alerted'), 'utf8').trim()
      : '0';
  const run = (env) =>
    new Promise((resolve) => {
      const child = spawn('bash', [scriptPath], {
        env: { ...process.env, STATE_DIR: stateDir, CERT_CHECK: '/nonexistent-cert-check', ...env },
      });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (c) => { stdout += c; });
      child.stderr.on('data', (c) => { stderr += c; });
      child.on('close', (status) => resolve({ status, stdout, stderr }));
    });

  try {
    // A. webhook 不可用：失败告警不得落盘 alerted=1，必须保留重试
    const r1 = await run({
      HEALTH_URL: `${base}/unhealthy`,
      ALERT_WEBHOOK_URL: `${base}/hook-fail`,
      FAIL_THRESHOLD: '1',
    });
    assert.equal(r1.status, 1, `不健康应退出 1，实际 ${r1.status}；stderr=${r1.stderr}`);
    assert.notEqual(readAlerted(), '1', 'webhook 不可用时不得落盘 alerted=1——否则这条告警被永久吞掉');
    assert.match(r1.stdout, /未送达/, '应记录告警未送达并保留重试');

    // 再跑一次：必须继续重试，而不是因为 alerted=1 静默跳过
    const r2 = await run({
      HEALTH_URL: `${base}/unhealthy`,
      ALERT_WEBHOOK_URL: `${base}/hook-fail`,
      FAIL_THRESHOLD: '1',
    });
    assert.equal(r2.status, 1);
    assert.match(r2.stdout, /未送达/, '第二次仍应重试，而不是因为 alerted=1 跳过');
    assert.notEqual(readAlerted(), '1', '仍未送达时 alerted 仍不得为 1');

    // B. webhook 恢复可用：这次必须真的送达并落盘
    const r3 = await run({
      HEALTH_URL: `${base}/unhealthy`,
      ALERT_WEBHOOK_URL: `${base}/hook-ok`,
      FAIL_THRESHOLD: '1',
    });
    assert.equal(r3.status, 1);
    assert.equal(readAlerted(), '1', 'webhook 可用时必须送达并落盘 alerted=1');
    // 用「命中次数」而不是匹配中文正文：Windows Git Bash（MSYS2）下 tr/printf 会把 UTF-8 多字节
    // 搅成乱码（生产 Linux 是 UTF-8 locale，不受影响），按中文子串断言会假红。
    assert.equal(hits.length, 1, `webhook 可用时必须真的送达一次告警，实际收到 ${hits.length} 次`);
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// 引擎恢复通知只发一次：原实现 `elif [ -f engine_alerted ]` 只判文件存在、且写 0 不删文件，
// 于是引擎恢复后每 5 分钟重复发「已恢复」，直到有人手工删文件。
test('探活：存储引擎恢复通知只发一次（不得每 5 分钟重复刷屏）', async (t) => {
  const { spawn, spawnSync } = await import('node:child_process');
  const http = await import('node:http');
  if (spawnSync('bash', ['-c', 'true'], { encoding: 'utf8' }).status !== 0) {
    t.skip('需要 bash 才能跑 deploy/healthcheck.sh');
    return;
  }

  const hits = [];
  const server = http.createServer((req, res) => {
    if (req.url === '/healthy') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"ok":true,"apkReady":true,"releaseMismatch":false,"storageEngine":"sqlite"}');
      return;
    }
    if (req.url === '/hook-ok') {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => { hits.push(body); res.writeHead(200); res.end('ok'); });
      return;
    }
    res.writeHead(404); res.end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-healthcheck-engine-'));
  const stateDir = tmpDir.replace(/\\/g, '/');
  const scriptPath = path.join(__dirname, '..', 'deploy', 'healthcheck.sh').replace(/\\/g, '/');
  // 预置「之前告警过」
  fs.writeFileSync(path.join(tmpDir, 'engine_alerted'), '1\n');
  const run = () =>
    new Promise((resolve) => {
      const child = spawn('bash', [scriptPath], {
        env: {
          ...process.env,
          STATE_DIR: stateDir,
          CERT_CHECK: '/nonexistent-cert-check',
          HEALTH_URL: `${base}/healthy`,
          ALERT_WEBHOOK_URL: `${base}/hook-ok`,
        },
      });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (c) => { stdout += c; });
      child.stderr.on('data', (c) => { stderr += c; });
      child.on('close', (status) => resolve({ status, stdout, stderr }));
    });

  try {
    assert.equal((await run()).status, 0, '健康应退出 0');
    assert.equal((await run()).status, 0, '第二次健康也应退出 0');
    // 两次运行里，唯一的通知就是「引擎已恢复」（健康分支 alerted=0 不发主恢复通知）。
    // 修复前 `-f` 只判文件存在 → 第二次运行还会再发一次「已恢复」，这里会是 2。
    // 用命中次数而不是匹配中文正文（Windows Git Bash 下 UTF-8 会被 tr 搅成乱码，见上一条注释）。
    assert.equal(
      hits.length,
      1,
      `引擎恢复通知必须只发一次，实际发了 ${hits.length} 次（原实现会每 5 分钟重复）`
    );
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

// 版本口径必须统一到 version.json（唯一源）。
// 之前三处各写各的：README 徽章 v0.0.7、portal/index.html 4 处 fallback v0.0.6、
// portal/app.js 缺 version 时回退 v0.0.1 —— 官网在 /api/release 返回前（或失败时）
// 会给访客看到错误的旧版本号，GitHub 首页徽章也长期指错版本。
// 这条把「硬编码版本号必须等于 version.json」钉死，防止再次静默漂移。
test('版本口径：README / portal 硬编码版本号必须与 version.json 一致', () => {
  const versionJson = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', 'version.json'), 'utf8')
  );
  const current = versionJson.version; // 如 "0.0.8"
  const withV = `v${current}`;

  // 1. README 徽章与下载链接里的「最新版本」
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  const readmeVersions = [...readme.matchAll(/releases\/tag\/(v\d+\.\d+\.\d+)/g)].map((m) => m[1]);
  assert.ok(readmeVersions.length > 0, 'README 应有 releases/tag 链接');
  for (const v of readmeVersions) {
    assert.equal(v, withV, `README 的 releases 链接版本 ${v} 与 version.json（${withV}）不一致`);
  }

  // 2. portal/index.html 里作为「初始值」的版本号（JS 拉 /api/release 前会显示）。
  // 只钉这 4 个 id 锚定的元素，不扫全文——否则将来页面里若合法出现历史版本号（如更新日志片段）会假红。
  const portalHtml = fs.readFileSync(path.join(__dirname, 'portal', 'index.html'), 'utf8');
  for (const id of ['nav-version', 'hero-apk-badge', 'rel-version', 'cl-current-ver']) {
    const el = portalHtml.match(new RegExp(`id="${id}"[^>]*>([^<]*)<`));
    assert.ok(el, `portal/index.html 应有 id=${id} 的版本元素`);
    const found = el[1].match(/v(\d+\.\d+\.\d+)/);
    assert.ok(found, `portal/index.html 的 ${id} 应含版本号，实际内容：${el[1]}`);
    assert.equal(
      `v${found[1]}`,
      withV,
      `portal/index.html 的 ${id} 版本号 v${found[1]} 与 version.json（${withV}）不一致`
    );
  }

  // 3. portal/app.js 在 /api/release 缺 version 时的回退值
  const portalJs = fs.readFileSync(path.join(__dirname, 'portal', 'app.js'), 'utf8');
  const fallback = portalJs.match(/data\.version \? `v\$\{data\.version\}` : '(v\d+\.\d+\.\d+)'/);
  assert.ok(fallback, 'portal/app.js 应有 version 回退表达式');
  assert.equal(
    fallback[1],
    withV,
    `portal/app.js 的 version 回退值 ${fallback[1]} 与 version.json（${withV}）不一致`
  );
});

// EXT19 严格模式必须核对 APK 的真实版本（sidecar），不能只信「清单点名的文件存在 + 文件名版本对得上」。
// 否则「旧 APK 改名成新版本文件名 + 手改清单」就能过——文件名版本与清单一致，文件也存在。
// sidecar 由 make-release-manifest.mjs 从 APK 字节算出，是零依赖的权威真实版本来源。
test('EXT19 严格模式：sidecar 真实版本与清单声明不符时必须判不一致且不下发 version（挡改名旧包）', async () => {
  const mkFixture = (label, sidecarVersion) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), `xingce-${label}-`));
    const relDir = path.join(dir, 'releases');
    fs.mkdirSync(relDir, { recursive: true });
    // 磁盘上放一个「文件名版本 = 清单声明版本」的 APK（模拟改名后的旧包）
    fs.writeFileSync(path.join(relDir, '小岸-v2.0.0.apk'), Buffer.alloc(4096, 7));
    const manPath = path.join(dir, 'releases.json');
    fs.writeFileSync(
      manPath,
      JSON.stringify({
        appName: '小岸',
        latest: {
          version: '2.0.0',
          versionCode: 20,
          filename: '小岸-v2.0.0.apk',
          downloadName: 'xiaoan-v2.0.0.apk',
        },
        history: [],
      }),
      'utf8'
    );
    // sidecar 里的 version 是「从 APK 字节算出的真实版本」
    // sidecar 命名 = <downloadName>.release-manifest.json，downloadName 含 .apk（与 publish-apk.sh 一致）
    if (sidecarVersion !== null) {
      fs.writeFileSync(
        path.join(relDir, 'xiaoan-v2.0.0.apk.release-manifest.json'),
        JSON.stringify({ version: sidecarVersion, versionCode: 20, sha256: 'x', signerSha256: 'y' }),
        'utf8'
      );
    }
    return { dir, relDir, manPath };
  };

  const run = async (fx) => {
    const created = createSyncServer({
      dataDir: fx.dir,
      dbPath: path.join(fx.dir, 'test.sqlite'),
      releasesDir: fx.relDir,
      manifestPath: fx.manPath,
      strictMode: true,
      adminToken: 'xiaoan_admin_token_for_ext19_2027',
    });
    await new Promise((resolve) => created.server.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${created.server.address().port}`;
    try {
      const rel = await (await fetch(`${baseUrl}/api/release`)).json();
      const health = await (await fetch(`${baseUrl}/api/health`)).json();
      return { rel, health };
    } finally {
      created.server.closeAllConnections?.();
      await new Promise((resolve) => created.server.close(resolve));
      created.db.close?.();
      fs.rmSync(fx.dir, { recursive: true, force: true });
    }
  };

  // A) sidecar 真实版本 = 1.0.0（改名旧包）≠ 清单声明 2.0.0 → 必须判不一致且不下发 version
  const bad = await run(mkFixture('ext19-mismatch', '1.0.0'));
  assert.equal(bad.health.releaseMismatch, true, 'sidecar 真实版本与清单不符必须判 releaseMismatch=true');
  assert.equal('version' in bad.rel, false, '改名旧包不得下发 version（否则客户端拿到假版本号）');

  // B) sidecar 真实版本 = 2.0.0（正常发布）→ 不判不一致，正常下发
  const good = await run(mkFixture('ext19-ok', '2.0.0'));
  assert.equal(good.health.releaseMismatch, false, 'sidecar 真实版本与清单一致不得误判');
  assert.equal(good.rel.version, '2.0.0', '一致时正常下发 version');

  // C) 严格模式缺 sidecar → 无法证明 APK 真实版本，判不一致（publish-apk.sh 每次都会写 sidecar）
  const none = await run(mkFixture('ext19-nosidecar', null));
  assert.equal(none.health.releaseMismatch, true, '严格模式缺 sidecar 必须判不一致（无法验证真实版本）');
  assert.equal('version' in none.rel, false, '缺 sidecar 时不得下发 version');
});

test('客户端版本遥测：登录与同步携带 X-App-Version / X-App-Version-Code 必须在 /api/admin/overview 统计出 clientVersions', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-clientver-'));
  const adminToken = 'xiaoan_admin_token_clientver_test_123';
  const created = createSyncServer({
    dataDir: dir,
    dbPath: path.join(dir, 'test.sqlite'),
    adminToken,
  });
  await new Promise((resolve) => created.server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${created.server.address().port}`;
  try {
    const invRes = await fetch(`${baseUrl}/api/admin/invites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ count: 1, maxUses: 1, note: 'clientver-test' }),
    });
    const invJson = await invRes.json();
    assert.equal(invRes.status, 200);
    const inviteCode = invJson.codes[0].code;

    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-App-Version': '0.0.12',
        'X-App-Version-Code': '22',
      },
      body: JSON.stringify({
        username: 'cv_user_1',
        password: 'Password123!',
        inviteCode,
      }),
    });
    const regJson = await regRes.json();
    assert.equal(regRes.status, 200);
    assert.equal(regJson.ok, true);

    const syncRes = await fetch(`${baseUrl}/api/account/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${regJson.token}`,
        'X-App-Version': '0.0.13',
        'X-App-Version-Code': '23',
      },
      body: JSON.stringify({ payload: { records: [], mistakes: [] } }),
    });
    assert.equal(syncRes.status, 200);

    const adminRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { 'X-Admin-Token': adminToken },
    });
    const overview = await adminRes.json();
    assert.equal(adminRes.status, 200);
    assert.ok(Array.isArray(overview.clientVersions), 'overview 必须包含 clientVersions 数组');
    const found = overview.clientVersions.find((v) => v.version === '0.0.13' && v.versionCode === 23);
    assert.ok(found && found.count >= 1, '同步携带新版本后必须更新并统计到 0.0.13 (build 23)');

    // 1. 管理员重置密码：返回一次性临时密码、吊销旧会话、旧密码失效、临时密码可登录
    const resetRes = await fetch(`${baseUrl}/api/admin/users/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ id: regJson.user.id }),
    });
    const resetJson = await resetRes.json();
    assert.equal(resetRes.status, 200);
    assert.equal(resetJson.ok, true);
    assert.ok(resetJson.temporaryPassword && resetJson.temporaryPassword.length >= 6);

    const revokedSync = await fetch(`${baseUrl}/api/account/sync`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${regJson.token}` },
    });
    assert.equal(revokedSync.status, 401, '管理员重置密码后旧登录态必须立即失效');

    const oldPassLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'cv_user_1', password: 'Password123!' }),
    });
    assert.equal(oldPassLogin.status, 401);

    const tempLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'cv_user_1', password: resetJson.temporaryPassword }),
    });
    const tempLoginJson = await tempLogin.json();
    assert.equal(tempLogin.status, 200);
    assert.ok(tempLoginJson.token);

    // 2. 用户已登录修改密码：错旧密码拒收、正确旧密码返回新 token
    const badChange = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tempLoginJson.token}` },
      body: JSON.stringify({ currentPassword: 'WrongPassword!', newPassword: 'NewPass456!' }),
    });
    assert.equal(badChange.status, 401);

    const okChange = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tempLoginJson.token}` },
      body: JSON.stringify({ currentPassword: resetJson.temporaryPassword, newPassword: 'NewPass456!' }),
    });
    const okChangeJson = await okChange.json();
    assert.equal(okChange.status, 200);
    assert.ok(okChangeJson.token && okChangeJson.token !== tempLoginJson.token);

    // 3. 用户自助凭注册邀请码重置密码：错邀请码拒收，正确邀请码可重置并登录
    const badSelfReset = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'cv_user_1', inviteCode: 'XXXX-YYYY', newPassword: 'SelfReset789!' }),
    });
    assert.equal(badSelfReset.status, 401);

    const okSelfReset = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'cv_user_1', inviteCode, newPassword: 'SelfReset789!' }),
    });
    assert.equal(okSelfReset.status, 200);

    const finalLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'cv_user_1', password: 'SelfReset789!' }),
    });
    assert.equal(finalLogin.status, 200);
  } finally {
    created.server.closeAllConnections?.();
    await new Promise((resolve) => created.server.close(resolve));
    created.db.close?.();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ===== Batch 6 自动化门禁：熟人自习室 + 全端温柔公告 + 用户详情抽屉 + 审计日志（SQLite + JSON 双引擎） =====
async function startTestServer(storeEngine, dataDir, extra = {}) {
  const created = createSyncServer({
    dataDir,
    dbPath: path.join(dataDir, 'test.sqlite'),
    storeEngine,
    adminToken: extra.adminToken || 'xiaoan_admin_token_batch6_2027',
    adminUsername: extra.adminUsername || 'admin',
    adminPassword: extra.adminPassword || 'Batch6Pass!23',
  });
  await new Promise((resolve) => created.server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${created.server.address().port}`;
  const shutdown = async () => {
    created.server.closeAllConnections?.();
    await new Promise((resolve) => created.server.close(resolve));
    created.db.close?.();
  };
  return { ...created, baseUrl, shutdown };
}

async function createUserViaInvite(baseUrl, adminToken, username, nickname, payloadPatch = {}) {
  const invRes = await fetch(`${baseUrl}/api/admin/invites`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
    body: JSON.stringify({ count: 1, maxUses: 2, note: `test-${username}` }),
  });
  const invJson = await invRes.json();
  const inviteCode = invJson.codes[0].code;
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-App-Version': '0.0.14',
      'X-App-Version-Code': '24',
    },
    body: JSON.stringify({
      username,
      password: 'Password123!',
      nickname,
      inviteCode,
      payload: payloadPatch,
    }),
  });
  const regJson = await regRes.json();
  assert.equal(regRes.status, 200);
  return { token: regJson.token, user: regJson.user, inviteCode };
}

for (const engine of ['sqlite', 'json']) {
  test(`Batch 6 [${engine}] 熟人自习室鉴权与空状态兜底`, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), `xiaoan-room-auth-${engine}-`));
    const srv = await startTestServer(engine, dir);
    try {
      const unauth = await fetch(`${srv.baseUrl}/api/study-room`);
      assert.equal(unauth.status, 401);
      const cheerUnauth = await fetch(`${srv.baseUrl}/api/study-room/cheer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetUserId: 'u_none' }),
      });
      assert.equal(cheerUnauth.status, 401);

      const u1 = await createUserViaInvite(srv.baseUrl, 'xiaoan_admin_token_batch6_2027', 'solo_a', '小陈');
      const roomRes = await fetch(`${srv.baseUrl}/api/study-room`, {
        headers: { Authorization: `Bearer ${u1.token}` },
      });
      const room = await roomRes.json();
      assert.equal(roomRes.status, 200);
      assert.equal(room.ok, true);
      assert.equal(room.members.length, 1);
      assert.equal(room.members[0].isSelf, true);
      assert.equal(room.members[0].checkedIn, false);
    } finally {
      await srv.shutdown();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`Batch 6 [${engine}] 熟人自习室打卡汇总、互赞去重与持久化`, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), `xiaoan-room-cheer-${engine}-`));
    const adminToken = 'xiaoan_admin_token_batch6_2027';
    let srv = await startTestServer(engine, dir, { adminToken });
    try {
      const now = Date.now();
      const u1 = await createUserViaInvite(srv.baseUrl, adminToken, 'mate_a', '阿岸', {
        focusSessions: [{ id: 'f1', label: '番茄专注', plannedMinutes: 25, actualSeconds: 1500, completed: true, timestamp: now }],
        records: [{ id: 'r1', category: 'basic_calc', subType: 'two_mul_two', totalCount: 15, correctCount: 14, durationMs: 30000, timestamp: now }],
      });
      const u2 = await createUserViaInvite(srv.baseUrl, adminToken, 'mate_b', '桢桢', {
        records: [{ id: 'r2', category: 'verbal', subType: 'reading_fragments', totalCount: 8, correctCount: 7, durationMs: 40000, timestamp: now }],
      });

      const roomRes = await fetch(`${srv.baseUrl}/api/study-room`, {
        headers: { Authorization: `Bearer ${u1.token}` },
      });
      const room = await roomRes.json();
      assert.equal(room.ok, true);
      assert.equal(room.activeTodayCount, 2);
      const mateB = room.members.find((m) => m.userId === u2.user.id);
      assert.ok(mateB);
      assert.equal(mateB.nickname, '桢桢');
      assert.equal(mateB.questionsToday, 8);
      assert.equal(mateB.checkedIn, true);
      assert.equal('password_hash' in mateB, false, '不得泄露账号敏感字段');

      // 给自己加油返回 400
      const selfCheer = await fetch(`${srv.baseUrl}/api/study-room/cheer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u1.token}` },
        body: JSON.stringify({ targetUserId: u1.user.id }),
      });
      assert.equal(selfCheer.status, 400);

      // 目标不存在返回 404
      const missingCheer = await fetch(`${srv.baseUrl}/api/study-room/cheer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u1.token}` },
        body: JSON.stringify({ targetUserId: 'u_missing_id' }),
      });
      assert.equal(missingCheer.status, 404);

      // 首次加油成功 + 重复去重
      const c1 = await fetch(`${srv.baseUrl}/api/study-room/cheer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u1.token}` },
        body: JSON.stringify({ targetUserId: u2.user.id }),
      });
      const c1Json = await c1.json();
      assert.equal(c1.status, 200);
      assert.equal(c1Json.alreadyCheered, false);
      assert.equal(c1Json.cheersToday, 1);

      const c2 = await fetch(`${srv.baseUrl}/api/study-room/cheer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u1.token}` },
        body: JSON.stringify({ targetUserId: u2.user.id }),
      });
      const c2Json = await c2.json();
      assert.equal(c2Json.alreadyCheered, true);
      assert.equal(c2Json.cheersToday, 1);

      // 重启服务验证获赞数和打卡状态持久化
      await srv.shutdown();
      srv = await startTestServer(engine, dir, { adminToken });
      const afterRestart = await (
        await fetch(`${srv.baseUrl}/api/study-room`, { headers: { Authorization: `Bearer ${u1.token}` } })
      ).json();
      const mateBAfter = afterRestart.members.find((m) => m.userId === u2.user.id);
      assert.equal(mateBAfter.cheersToday, 1);
      assert.equal(mateBAfter.cheeredByMe, true);
    } finally {
      await srv.shutdown();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`Batch 6 [${engine}] 全端温柔公告发布、校验、重启持久化与下线`, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), `xiaoan-notice-${engine}-`));
    const adminToken = 'xiaoan_admin_token_batch6_2027';
    let srv = await startTestServer(engine, dir, { adminToken });
    try {
      const initPub = await (await fetch(`${srv.baseUrl}/api/announcement`)).json();
      assert.equal(initPub.ok, true);
      assert.equal(initPub.announcement.enabled, false);

      // 长度超限拒绝
      const tooLong = await fetch(`${srv.baseUrl}/api/admin/announcement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
        body: JSON.stringify({ enabled: true, title: '标'.repeat(65), body: '正文' }),
      });
      assert.equal(tooLong.status, 400);

      // 正常发布
      const pubSave = await fetch(`${srv.baseUrl}/api/admin/announcement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
        body: JSON.stringify({ enabled: true, title: '考前节奏提醒', body: '今晚刷完 25 题微模考早点休息' }),
      });
      assert.equal(pubSave.status, 200);

      // 重启持久化
      await srv.shutdown();
      srv = await startTestServer(engine, dir, { adminToken });
      const livePub = await (await fetch(`${srv.baseUrl}/api/announcement`)).json();
      assert.equal(livePub.announcement.enabled, true);
      assert.equal(livePub.announcement.title, '考前节奏提醒');
      assert.equal(livePub.announcement.body, '今晚刷完 25 题微模考早点休息');

      // 下线清空
      const offSave = await fetch(`${srv.baseUrl}/api/admin/announcement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
        body: JSON.stringify({ enabled: false, title: '', body: '' }),
      });
      assert.equal(offSave.status, 200);
      const offPub = await (await fetch(`${srv.baseUrl}/api/announcement`)).json();
      assert.equal(offPub.announcement.enabled, false);
    } finally {
      await srv.shutdown();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`Batch 6 [${engine}] 管理员用户详情抽屉统计准确且 404 防护`, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), `xiaoan-detail-${engine}-`));
    const adminToken = 'xiaoan_admin_token_batch6_2027';
    const srv = await startTestServer(engine, dir, { adminToken });
    try {
      const missingRes = await fetch(`${srv.baseUrl}/api/admin/users/nonexistent_u/detail`, {
        headers: { 'X-Admin-Token': adminToken },
      });
      assert.equal(missingRes.status, 404);

      const now = Date.now();
      const u1 = await createUserViaInvite(srv.baseUrl, adminToken, 'detail_u1', '小岸同学', {
        records: [
          { id: 'r1', category: 'judgment', subType: 'graphic_svg', totalCount: 10, correctCount: 8, durationMs: 20000, timestamp: now - 1000 },
          { id: 'r2', category: 'shenlun', subType: 'workshop', totalCount: 1, correctCount: 1, durationMs: 60000, timestamp: now },
        ],
        mistakes: [
          { id: 'm1', questionId: 'q1', category: 'judgment', prompt: 'p', userAnswer: 'A', correctAnswer: 'B', mastered: true, timestamp: now },
          { id: 'm2', questionId: 'q2', category: 'verbal', prompt: 'p2', userAnswer: 'C', correctAnswer: 'D', mastered: false, timestamp: now },
        ],
        focusSessions: [
          { id: 'f1', label: '番茄学习', plannedMinutes: 25, actualSeconds: 1800, completed: true, timestamp: now },
        ],
        planTodos: [
          { id: 't1', title: '做资料', subject: 'quant', mins: 25, period: 'morning', startTime: '', date: '2026-12-06', done: true, updatedAt: now },
          { id: 't2', title: '读申论', subject: 'shenlun', mins: 20, period: 'evening', startTime: '', date: '2026-12-06', done: false, updatedAt: now },
        ],
        mockExams: [{ id: 'e1', name: '微模考', date: '2026-12-06', totalScore: 80 }],
      });

      const detailRes = await fetch(`${srv.baseUrl}/api/admin/users/${encodeURIComponent(u1.user.id)}/detail`, {
        headers: { 'X-Admin-Token': adminToken },
      });
      const detailJson = await detailRes.json();
      assert.equal(detailRes.status, 200);
      assert.equal(detailJson.ok, true);
      assert.equal(detailJson.detail.stats.totalQuestions, 11);
      assert.equal(detailJson.detail.stats.mistakesCount, 2);
      assert.equal(detailJson.detail.stats.masteredMistakesCount, 1);
      assert.equal(detailJson.detail.stats.focusMinutesTotal, 30);
      assert.equal(detailJson.detail.stats.planDoneCount, 1);
      assert.equal(detailJson.detail.stats.planTodosCount, 2);
      assert.equal(detailJson.detail.stats.mockExamsCount, 1);
      assert.equal(detailJson.detail.lastAppVersion, '0.0.14');
      assert.equal(detailJson.detail.recentActivities.length, 3);
    } finally {
      await srv.shutdown();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test(`Batch 6 [${engine}] 管理员操作审计日志完整记录并持久化`, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), `xiaoan-audit-${engine}-`));
    const adminToken = 'xiaoan_admin_token_batch6_2027';
    let srv = await startTestServer(engine, dir, { adminToken });
    try {
      const u1 = await createUserViaInvite(srv.baseUrl, adminToken, 'audit_u1', '测试君');
      await fetch(`${srv.baseUrl}/api/admin/users`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
        body: JSON.stringify({ id: u1.user.id, compliant: false }),
      });
      await fetch(`${srv.baseUrl}/api/admin/users/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
        body: JSON.stringify({ id: u1.user.id }),
      });
      await fetch(`${srv.baseUrl}/api/admin/announcement`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
        body: JSON.stringify({ enabled: true, title: '审计公告', body: '已生效' }),
      });

      await srv.shutdown();
      srv = await startTestServer(engine, dir, { adminToken });
      const logsRes = await fetch(`${srv.baseUrl}/api/admin/audit-logs?limit=20`, {
        headers: { 'X-Admin-Token': adminToken },
      });
      const logsJson = await logsRes.json();
      assert.equal(logsRes.status, 200);
      const actions = logsJson.logs.map((l) => l.action);
      assert.ok(actions.includes('create_invites'));
      assert.ok(actions.includes('toggle_user_compliant'));
      assert.ok(actions.includes('reset_user_password'));
      assert.ok(actions.includes('update_announcement'));
    } finally {
      await srv.shutdown();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}

test('Batch 6 admin.js VM 沙箱回归：公告加载/保存、用户详情弹窗与系统审计日志渲染', async () => {
  const adminJs = fs.readFileSync(path.join(__dirname, 'admin', 'admin.js'), 'utf8');
  const elements = new Map();
  const makeEl = (id) => ({
    id,
    innerHTML: '',
    textContent: '',
    value: '',
    checked: false,
    className: '',
    disabled: false,
    style: {},
    handlers: {},
    classList: {
      set: new Set(),
      add(c) { this.set.add(c); },
      remove(c) { this.set.delete(c); },
      toggle(c, f) { if (f === undefined ? !this.set.has(c) : f) this.set.add(c); else this.set.delete(c); },
      contains(c) { return this.set.has(c); },
    },
    addEventListener(type, fn) { this.handlers[type] = fn; },
    getAttribute: () => null,
    setAttribute() {},
    querySelector: () => null,
    querySelectorAll: () => [],
    closest: () => null,
    focus() {},
    remove() {},
    appendChild() {},
  });
  const getEl = (id) => {
    if (!elements.has(id)) elements.set(id, makeEl(id));
    return elements.get(id);
  };
  let savedAnnouncementBody = null;
  const sandbox = {
    encodeURIComponent,
    Date,
    Math,
    Number,
    String,
    Array,
    Boolean,
    JSON,
    console,
    setTimeout: () => 0,
    localStorage: { getItem: () => null, setItem() {} },
    document: {
      getElementById: getEl,
      addEventListener() {},
      querySelectorAll: () => [],
      querySelector: () => null,
      createElement: () => makeEl('created'),
      documentElement: makeEl('html'),
      body: makeEl('body'),
      execCommand: () => true,
    },
    fetch: (url, opts) => {
      const u = String(url);
      let body = { ok: true, username: 'admin' };
      if (u.includes('/api/admin/overview')) {
        body = {
          ok: true,
          now: 1796500000000,
          seriesStart: 1796000000000,
          users: { total: 1, compliant: 1, nonCompliant: 0 },
          invites: { total: 1, available: 1, used: 0 },
          feedback: { total: 0, open: 0 },
          sync: { profiles: 1, bytes: 2048 },
          trends: { registrations: [1], feedback: [0], syncs: [1] },
          clientVersions: [],
          system: { version: '0.0.14', versionCode: 24, apkReady: true, apkBytes: 1000, releaseMismatch: false, storageEngine: 'sqlite', rateLimitBuckets: 0, adminSessions: 1, wechatConfigured: false },
        };
      } else if (u.includes('/api/admin/announcement')) {
        if (opts && opts.method === 'POST') {
          savedAnnouncementBody = JSON.parse(opts.body);
          body = { ok: true, announcement: { ...savedAnnouncementBody, updatedAt: 1796500001000, updatedBy: 'admin' } };
        } else {
          body = { ok: true, announcement: { enabled: true, title: '今日公告', body: '加油上岸', updatedAt: 1796500000000, updatedBy: 'admin' } };
        }
      } else if (u.includes('/api/admin/users/') && u.includes('/detail')) {
        body = {
          ok: true,
          detail: {
            id: 'u_demo',
            username: 'zhenzhen',
            nickname: '桢桢',
            compliant: true,
            lastAppVersion: '0.0.14',
            lastVersionCode: 24,
            syncedAt: 1796500000000,
            syncBytes: 1024,
            stats: { recordsCount: 5, totalQuestions: 42, mistakesCount: 3, masteredMistakesCount: 2, focusSessionsCount: 4, focusMinutesTotal: 95, planTodosCount: 6, planDoneCount: 4, mockExamsCount: 1 },
            recentActivities: [{ kind: 'focus', label: '番茄学习', meta: '25 分钟', timestamp: 1796500000000 }],
          },
        };
      } else if (u.includes('/api/admin/audit-logs')) {
        body = {
          ok: true,
          logs: [{ id: 'a1', actor: 'admin', action: 'update_announcement', target: '今日公告', detail: '发布公告', createdAt: 1796500000000 }],
        };
      }
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(adminJs, sandbox);

  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(getEl('noticeTitle').value, '今日公告');
  assert.equal(getEl('noticeEnabled').checked, true);

  // 触发保存公告
  getEl('noticeBody').value = '今晚练一套微模考';
  getEl('noticeSaveBtn').handlers.click();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(savedAnnouncementBody.body, '今晚练一套微模考');

  // 触发用户详情弹窗
  getEl('userRows').handlers.click({
    target: {
      closest: (sel) => (sel === '[data-user-detail]' ? { getAttribute: () => 'u_demo' } : null),
    },
  });
  await new Promise((resolve) => setImmediate(resolve));
  assert.match(getEl('modalBox').innerHTML, /桢桢 的学习概况/);
  assert.match(getEl('modalBox').innerHTML, /42 题/);

  // 切换到系统 tab 验证审计日志渲染
  getEl('nav').handlers.click({
    target: { closest: () => ({ getAttribute: () => 'system' }) },
  });
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
  assert.match(getEl('auditRows').innerHTML, /更新公告/);
});

test('Project Genesis 服务端端点：/api/content/hotspots 与 /api/ota/manifest', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xiaoan-genesis-srv-'));
  const adminToken = 'genesis_admin_secret_token_32chars_ok';
  const { server } = createSyncServer({
    dataDir: tmpDir,
    storeEngine: 'json',
    adminToken,
    accessLog: false,
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const hsRes = await fetch(`${baseUrl}/api/content/hotspots`);
    assert.equal(hsRes.status, 200);
    const hs = await hsRes.json();
    assert.equal(hs.ok, true);
    assert.ok(Array.isArray(hs.items) && hs.items.length >= 4);

    const putRes = await fetch(`${baseUrl}/api/admin/hotspots`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({
        packVersion: '2026.12-test',
        items: [{ id: 'hot_test', title: '测试热点', dateTag: '热更', summary: '摘要', examAngle: '考点', quizPrompt: '问题？', quizOptions: ['对', '错', '空', '无'], answerIndex: 0, explanation: '解析' }],
      }),
    });
    assert.equal(putRes.status, 200);
    const hsAfter = await (await fetch(`${baseUrl}/api/content/hotspots`)).json();
    assert.equal(hsAfter.packVersion, '2026.12-test');
    assert.equal(hsAfter.count, 1);

    const otaRes = await fetch(`${baseUrl}/api/ota/manifest`);
    assert.equal(otaRes.status, 200);
    const ota = await otaRes.json();
    assert.equal(ota.ok, true);
    assert.ok(typeof ota.version === 'string' && typeof ota.assetCount === 'number');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

for (const engine of ['sqlite', 'json']) {
  test(`v0.1.0 [${engine}] 云同步 v2（gzip 请求/响应 + 分桶增量 + 最多 5 份时光机快照恢复）`, async () => {
    const zlib = await import('node:zlib');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `xiaoan-sync-v2-${engine}-`));
    const adminToken = 'sync_v2_admin_secret_token_32chars_ok';
    const created = createSyncServer({
      dataDir: tmpDir,
      dbPath: path.join(tmpDir, 'xingce.sqlite'),
      storeEngine: engine,
      adminToken,
      accessLog: false,
    });
    await new Promise((resolve) => created.server.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${created.server.address().port}`;

    try {
      const invRes = await fetch(`${baseUrl}/api/admin/invites`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
        body: JSON.stringify({ count: 1, maxUses: 5, note: 'v010 sync v2' }),
      });
      const invJson = await invRes.json();
      const inviteCode = invJson.codes[0].code;

      const regRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: 'syncv2_user',
          password: 'Password123!',
          inviteCode,
          nickname: '同步测试员',
        }),
      });
      const reg = await regRes.json();
      assert.equal(reg.ok, true);
      const token = reg.token;

      // 1. Gzip compressed POST to /api/account/sync/v2
      const firstPayload = {
        ...reg.payload,
        updatedAt: Date.now(),
        records: Array.from({ length: 8 }, (_, idx) => ({
          id: `r_v2_${idx}`,
          timestamp: Date.now() - idx * 1000,
          category: 'idiom',
          subType: 'context',
          subTypeLabel: '逻辑填空',
          totalCount: 10,
          correctCount: 9,
          durationMs: 120000,
        })),
      };
      const gzReq = zlib.gzipSync(
        Buffer.from(
          JSON.stringify({
            payload: firstPayload,
            createSnapshot: true,
            snapshotLabel: '里程碑初始快照',
          }),
          'utf8'
        )
      );
      const v2Res = await fetch(`${baseUrl}/api/account/sync/v2`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Encoding': 'gzip',
          'Accept-Encoding': 'gzip',
          Authorization: `Bearer ${token}`,
        },
        body: gzReq,
      });
      assert.equal(v2Res.status, 200);
      const v2 = await v2Res.json();
      assert.equal(v2.ok, true);
      assert.equal(v2.payload.records.length, 8);
      assert.ok(v2.bucketHashes && typeof v2.bucketHashes.records === 'string');

      // 2. Push 6 additional snapshots -> verify auto-prune keeps at most 5
      for (let i = 1; i <= 6; i++) {
        await new Promise((r) => setTimeout(r, 8));
        const p = {
          ...v2.payload,
          updatedAt: Date.now(),
          records: [
            ...v2.payload.records,
            {
              id: `r_snap_${i}`,
              timestamp: Date.now(),
              category: 'quant_tpl',
              subType: 'travel',
              subTypeLabel: '行程问题',
              totalCount: 5,
              correctCount: 5,
              durationMs: 60000,
            },
          ],
        };
        const r = await fetch(`${baseUrl}/api/account/sync/v2`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ payload: p, createSnapshot: true, snapshotLabel: `快照#${i}` }),
        });
        assert.equal(r.status, 200);
      }

      const listRes = await fetch(`${baseUrl}/api/account/snapshots`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const list = await listRes.json();
      assert.equal(list.ok, true);
      assert.equal(list.snapshots.length, 5, '云端时光机必须最多保留 5 份历史快照');

      // 3. Delta-only check: when bucketHashes match, changedBuckets is empty
      const deltaRes = await fetch(`${baseUrl}/api/account/sync/v2`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          payload: v2.payload,
          bucketHashes: list.snapshots.length ? (await (await fetch(`${baseUrl}/api/account/sync/v2`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ payload: v2.payload }),
          })).json()).bucketHashes : {},
          deltaOnly: true,
        }),
      });
      const delta = await deltaRes.json();
      assert.equal(delta.ok, true);
      assert.deepEqual(delta.changedBuckets, []);

      // 4. Restore the oldest of the 5 retained snapshots
      const oldest = list.snapshots[list.snapshots.length - 1];
      const restoreRes = await fetch(`${baseUrl}/api/account/snapshots/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ snapshotId: oldest.id }),
      });
      const restored = await restoreRes.json();
      assert.equal(restored.ok, true);
      assert.equal(restored.restoredId, oldest.id);
      assert.equal(restored.payload.records.length, oldest.recordCount);

      // 5. Update snapshot note & verify 404 on unknown snapshot
      const noteTarget = restored.snapshots[0];
      const noteRes = await fetch(`${baseUrl}/api/account/snapshots/note`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ snapshotId: noteTarget.id, note: '冲刺前全量留档' }),
      });
      assert.equal(noteRes.status, 200);
      const noteData = await noteRes.json();
      assert.equal(noteData.ok, true);
      assert.equal(noteData.snapshots.find((s) => s.id === noteTarget.id)?.note, '冲刺前全量留档');

      const missingNoteRes = await fetch(`${baseUrl}/api/account/snapshots/note`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ snapshotId: 'snap_missing_id', note: 'x' }),
      });
      assert.equal(missingNoteRes.status, 404);

      // 6. Account sync storage stats endpoint
      const syncStatsRes = await fetch(`${baseUrl}/api/account/sync/stats`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(syncStatsRes.status, 200);
      const syncStatsJson = await syncStatsRes.json();
      assert.equal(syncStatsJson.ok, true);
      assert.equal(syncStatsJson.stats.snapshotCount, 5);
      assert.equal(syncStatsJson.stats.maxSnapshots, 5);
      assert.ok(syncStatsJson.stats.profileBytes > 0);
      assert.ok(syncStatsJson.stats.snapshotBytes > 0);

      // 7. Admin overview syncV2 telemetry
      const ovRes = await fetch(`${baseUrl}/api/admin/overview`, {
        headers: { 'X-Admin-Token': adminToken },
      });
      assert.equal(ovRes.status, 200);
      const ov = await ovRes.json();
      assert.equal(ov.syncV2.snapshots, 5);
      assert.equal(ov.syncV2.usersWithSnapshots, 1);
      assert.ok(ov.syncV2.snapshotBytes > 0);
    } finally {
      created.server.closeAllConnections?.();
      await new Promise((resolve) => created.server.close(resolve));
      created.db?.close?.();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
}

for (const engine of ['sqlite', 'json']) {
  test(`v0.9.0 [${engine}] 轻量勘误热修补丁 + 脱敏诊断上报与后台聚合`, async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `xingce-v090-${engine}-`));
    const dbPath = path.join(tmpDir, 'test.sqlite');
    const adminToken = 'xiaoan_v090_admin_secret_token_99';
    const created = createSyncServer({
      dataDir: tmpDir,
      dbPath,
      storeEngine: engine,
      adminToken,
      rateLimits: {
        diagnosticsPerIp: { max: 3, windowMs: 60_000 },
      },
      accessLog: false,
    });
    await new Promise((resolve) => created.server.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${created.server.address().port}`;

    try {
      // 1. Public errata patches initially empty
      const p0 = await (await fetch(`${baseUrl}/api/errata/patches`)).json();
      assert.equal(p0.ok, true);
      assert.equal(p0.count, 0);

      // 2. Unauthenticated admin PUT must fail 401
      const unauthPut = await fetch(`${baseUrl}/api/admin/errata`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: 'ic_1', correctionNote: 'nope' }),
      });
      assert.equal(unauthPut.status, 401);

      // 3. Admin publishes patch -> public sees it -> admin deletes -> public removes it
      const putRes = await fetch(`${baseUrl}/api/admin/errata`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
        body: JSON.stringify({
          questionId: 'ic_901',
          moduleTitle: '逻辑填空',
          correctionNote: '依据词典补充常见搭配差异。',
          verifiedSource: '现代汉语词典第7版',
        }),
      });
      assert.equal(putRes.status, 200);
      const putJson = await putRes.json();
      assert.equal(putJson.ok, true);
      assert.equal(putJson.count, 1);

      const p1 = await (await fetch(`${baseUrl}/api/errata/patches`)).json();
      assert.equal(p1.count, 1);
      assert.equal(p1.patches[0].questionId, 'ic_901');

      // 4. Client diagnostics POST scrubs tokens & respects rate limit
      const d1 = await fetch(`${baseUrl}/api/diagnostics`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appVersion: '0.9.0',
          versionCode: 49,
          platform: 'web',
          viewport: '390x844',
          scope: 'ReviewPage',
          errorMessage: 'Boom Bearer secret_token_xyz 13900001111',
          syncStatus: 'error',
          stats: { records: 5, mistakes: 2, cards: 3 },
        }),
      });
      assert.equal(d1.status, 200);
      await fetch(`${baseUrl}/api/diagnostics`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appVersion: '0.9.0', scope: 'Home', errorMessage: 'warn2' }),
      });
      await fetch(`${baseUrl}/api/diagnostics`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appVersion: '0.9.0', scope: 'Home', errorMessage: 'warn3' }),
      });
      const dLimited = await fetch(`${baseUrl}/api/diagnostics`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appVersion: '0.9.0', scope: 'Home', errorMessage: 'warn4' }),
      });
      assert.equal(dLimited.status, 429);

      const adminDiag = await (
        await fetch(`${baseUrl}/api/admin/diagnostics`, {
          headers: { 'X-Admin-Token': adminToken },
        })
      ).json();
      assert.equal(adminDiag.ok, true);
      assert.equal(adminDiag.summary.total, 3);
      assert.equal(adminDiag.summary.byVersion['0.9.0'], 3);
      assert.equal(adminDiag.entries.some((e) => e.errorMessage.includes('secret_token_xyz')), false);

      // 5. Delete errata patch & verify audit log
      const delRes = await fetch(`${baseUrl}/api/admin/errata?questionId=ic_901`, {
        method: 'DELETE',
        headers: { 'X-Admin-Token': adminToken },
      });
      assert.equal(delRes.status, 200);
      const p2 = await (await fetch(`${baseUrl}/api/errata/patches`)).json();
      assert.equal(p2.count, 0);

      const audit = await (
        await fetch(`${baseUrl}/api/admin/audit-logs?limit=10`, {
          headers: { 'X-Admin-Token': adminToken },
        })
      ).json();
      assert.ok(audit.logs.some((l) => l.action === 'publish_errata_patch'));
      assert.ok(audit.logs.some((l) => l.action === 'delete_errata_patch'));
    } finally {
      created.server.closeAllConnections?.();
      await new Promise((resolve) => created.server.close(resolve));
      created.db?.close?.();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
}

for (const engine of ['sqlite', 'json']) {
  test(`v1.0.0 [${engine}] 跨设备 deletedTombstones 墓碑同步防误删回流`, async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `xingce-v100-tomb-${engine}-`));
    const dbPath = path.join(tmpDir, 'test.sqlite');
    const adminToken = 'xiaoan_v100_tomb_admin_token_88';
    const created = createSyncServer({
      dataDir: tmpDir,
      dbPath,
      storeEngine: engine,
      adminToken,
      accessLog: false,
    });
    await new Promise((resolve) => created.server.listen(0, '127.0.0.1', resolve));
    const baseUrl = `http://127.0.0.1:${created.server.address().port}`;

    try {
      const invRes = await (
        await fetch(`${baseUrl}/api/admin/invites`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
          body: JSON.stringify({ count: 1, maxUses: 1, note: 'v100 tombstone' }),
        })
      ).json();
      const inviteCode = invRes.codes[0].code;
      const reg = await (
        await fetch(`${baseUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: `tomb_${engine}`,
            password: 'Password123',
            inviteCode,
            nickname: '墓碑同步用户',
          }),
        })
      ).json();
      assert.equal(reg.ok, true);
      const token = reg.token;
      const now = Date.now();

      // Device A pushes deletedTombstones for mistake:m_gone and todo:t_gone
      const pushA = await (
        await fetch(`${baseUrl}/api/account/sync/v2`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            payload: {
              ...reg.payload,
              updatedAt: now,
              deletedTombstones: {
                'mistake:m_gone': now,
                'todo:t_gone': now,
              },
            },
          }),
        })
      ).json();
      assert.equal(pushA.ok, true);
      assert.ok(pushA.payload.deletedTombstones['mistake:m_gone']);

      // Device B pushes stale payload containing m_gone & t_gone -> server filters them out
      const pushB = await (
        await fetch(`${baseUrl}/api/account/sync/v2`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            payload: {
              ...reg.payload,
              updatedAt: now - 5000,
              mistakes: [
                {
                  id: 'm_gone',
                  timestamp: now - 10_000,
                  category: 'idioms',
                  subType: 'context',
                  subTypeLabel: '逻辑填空',
                  prompt: 'stale',
                  userAnswer: 'A',
                  expectedAnswer: 'B',
                  formula: '',
                  explanation: '',
                  mastered: false,
                },
              ],
              planTodos: [
                { id: 't_gone', date: '2026-12-12', title: 'stale todo', mins: 10, done: false },
              ],
            },
          }),
        })
      ).json();
      assert.equal(pushB.ok, true);
      assert.equal(pushB.payload.mistakes.some((m) => m.id === 'm_gone'), false);
      assert.equal(pushB.payload.planTodos.some((t) => t.id === 't_gone'), false);

      // Step 3: Verify deltaOnly sync catches auxiliaryState + deletedTombstones bucket changes
      const deltaSync = await (
        await fetch(`${baseUrl}/api/account/sync/v2`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            bucketHashes: pushB.bucketHashes,
            deltaOnly: true,
            payload: {
              ...pushB.payload,
              updatedAt: now + 2000,
              deletedTombstones: {
                ...pushB.payload.deletedTombstones,
                'todo:t_delta': now + 2000,
              },
              auxiliaryState: {
                ...(pushB.payload.auxiliaryState || {}),
                updatedAt: now + 2000,
                customMemoryCards: [
                  {
                    id: 'mc_delta_1',
                    front: '增量卡片',
                    back: 'auxiliaryState delta check',
                    tag: 'v1.0.0',
                    createdAt: now + 2000,
                    updatedAt: now + 2000,
                  },
                ],
              },
            },
          }),
        })
      ).json();
      assert.equal(deltaSync.ok, true);
      assert.ok(deltaSync.changedBuckets.includes('auxiliaryState'));
      assert.ok(deltaSync.changedBuckets.includes('deletedTombstones'));
      assert.equal(deltaSync.deltaPayload.auxiliaryState.customMemoryCards[0].id, 'mc_delta_1');
      assert.ok(deltaSync.deltaPayload.deletedTombstones['todo:t_delta']);
    } finally {
      created.server.closeAllConnections?.();
      await new Promise((resolve) => created.server.close(resolve));
      created.db?.close?.();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
}

test('v1.0.0 官网首页渲染 v1.0.0 与 4 项常见问题 FAQ 手风琴', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-v100-portal-'));
  const created = createSyncServer({
    dataDir: tmpDir,
    dbPath: path.join(tmpDir, 'test.sqlite'),
    accessLog: false,
  });
  await new Promise((resolve) => created.server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${created.server.address().port}`;
  try {
    const ver = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'version.json'), 'utf8'));
    const html = await (await fetch(`${baseUrl}/`)).text();
    assert.ok(html.includes(`v${ver.version}`));
    assert.ok(html.includes('常见问题与升级说明'));
    const faqMatches = html.match(/<details class="faq-item">/g) ?? [];
    assert.equal(faqMatches.length, 4);
    const tryTabs = html.match(/data-try-mode="/g) ?? [];
    assert.equal(tryTabs.length, 5);
  } finally {
    created.server.closeAllConnections?.();
    await new Promise((resolve) => created.server.close(resolve));
    created.db?.close?.();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v1.0.1 server security: shared invite blocks self-reset, small body rejects gzip, scrubbed diagnostics & sync v2 rate limit', async () => {
  const { gzipSync } = await import('node:zlib');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-v101-sec-'));
  const adminToken = 'xiaoan_v101_sec_admin_99';
  const created = createSyncServer({
    dataDir: tmpDir,
    dbPath: path.join(tmpDir, 'test.sqlite'),
    adminToken,
    rateLimits: {
      syncPerUser: { max: 2, windowMs: 60_000 },
    },
    accessLog: false,
  });
  await new Promise((resolve) => created.server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${created.server.address().port}`;
  try {
    // 1. Create a shared (multi-use) invite code & register a user with it -> reset-password must return 403
    const invRes = await fetch(`${baseUrl}/api/admin/invites`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Token': adminToken },
      body: JSON.stringify({ count: 1, maxUses: 5 }),
    });
    assert.equal(invRes.status, 200);
    const invJson = await invRes.json();
    const sharedCode = invJson.codes[0].code;

    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inviteCode: sharedCode,
        username: 'shared_inv_user',
        password: 'password123',
      }),
    });
    assert.equal(regRes.status, 200);
    const regJson = await regRes.json();
    const userToken = regJson.token;

    const resetBlocked = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'shared_inv_user',
        inviteCode: sharedCode,
        newPassword: 'newpassword456',
      }),
    });
    assert.equal(resetBlocked.status, 403);
    const resetJson = await resetBlocked.json();
    assert.match(resetJson.error, /多人共用邀请码/);

    // 2. Small JSON endpoint (/api/diagnostics, 64KB limit) rejects Content-Encoding: gzip with HTTP 400
    const gzRes = await fetch(`${baseUrl}/api/diagnostics`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' },
      body: gzipSync(Buffer.from(JSON.stringify({ appVersion: '1.0.1', scope: 'Home', errorMessage: 'test' }))),
    });
    assert.equal(gzRes.status, 400);

    // 3. Diagnostic scrubber redacts JSON-quoted token, 18-digit ID card, and admin cookie
    const diagRes = await fetch(`${baseUrl}/api/diagnostics`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        appVersion: '1.0.1',
        scope: 'Auth',
        errorMessage: 'leak {"token":"abc_secret_tok_99"} id=11010119990101123X xiaoan_admin_session=sess_xyz_88',
      }),
    });
    assert.equal(diagRes.status, 200);
    const adminDiag = await (
      await fetch(`${baseUrl}/api/admin/diagnostics`, { headers: { 'X-Admin-Token': adminToken } })
    ).json();
    const latestMsg = adminDiag.entries[0]?.errorMessage || '';
    assert.equal(latestMsg.includes('abc_secret_tok_99'), false);
    assert.equal(latestMsg.includes('11010119990101123X'), false);
    assert.equal(latestMsg.includes('sess_xyz_88'), false);

    // 4. Per-user sync rate limit blocks 3rd /api/account/sync/v2 call within window with 429
    for (let i = 0; i < 2; i++) {
      const okSync = await fetch(`${baseUrl}/api/account/sync/v2`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userToken}` },
        body: JSON.stringify({ payload: createEmptyPayload(Date.now()) }),
      });
      assert.equal(okSync.status, 200);
    }
    const blockedSync = await fetch(`${baseUrl}/api/account/sync/v2`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userToken}` },
      body: JSON.stringify({ payload: createEmptyPayload(Date.now()) }),
    });
    assert.equal(blockedSync.status, 429);
    assert.ok(blockedSync.headers.get('Retry-After'));
  } finally {
    created.server.closeAllConnections?.();
    await new Promise((resolve) => created.server.close(resolve));
    created.db?.close?.();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('v1.0.2 sync v2 23-bucket delta, auto-snapshot 6h throttle, persistent sqlite admin_sessions & minimized /api/health', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-v102-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const adminToken = 'xiaoan_v102_admin_secret_99';
  const adminPassword = 'AdminSecretV102!';

  let created = createSyncServer({
    dataDir: tmpDir,
    dbPath,
    storeEngine: 'sqlite',
    adminToken,
    adminPassword,
    accessLog: false,
  });
  await new Promise((resolve) => created.server.listen(0, '127.0.0.1', resolve));
  let baseUrl = `http://127.0.0.1:${created.server.address().port}`;

  try {
    // 1. /api/health omits internal counters while keeping status fields
    const health = await (await fetch(`${baseUrl}/api/health`)).json();
    assert.equal(health.ok, true);
    assert.equal('profiles' in health, false);
    assert.equal('users' in health, false);
    assert.equal('feedbackCount' in health, false);
    assert.equal('adminSessions' in health, false);
    assert.equal('rateLimitBuckets' in health, false);

    // 2. Admin login creates SQLite-persisted admin_session cookie surviving server restart
    const loginAdminRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: adminPassword }),
    });
    assert.equal(loginAdminRes.status, 200);
    const setCookie = loginAdminRes.headers.get('set-cookie') || '';
    const sessionCookie = setCookie.split(';')[0];
    assert.match(sessionCookie, /^xiaoan_admin_session=.+/);

    // 3. Create invite + user -> test 23-bucket delta (shenlunSavedIds, idiomXp) & 6h auto-snapshot throttle
    const invJson = await (
      await fetch(`${baseUrl}/api/admin/invites`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: sessionCookie, 'X-Admin-Request': '1' },
        body: JSON.stringify({ count: 1, maxUses: 1 }),
      })
    ).json();
    const regJson = await (
      await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteCode: invJson.codes[0].code, username: 'v102_user', password: 'UserPass123!' }),
      })
    ).json();
    assert.equal(regJson.ok, true);
    const token = regJson.token;
    const now = Date.now();

    const s1 = await (
      await fetch(`${baseUrl}/api/account/sync/v2`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          payload: {
            ...createEmptyPayload(now),
            records: [{ id: 'r1', timestamp: now, category: 'basic_calc', subType: 'two_mul_11', subTypeLabel: '11速算', totalCount: 5, correctCount: 5, durationMs: 5000 }],
          },
        }),
      })
    ).json();
    assert.equal(s1.ok, true);
    assert.equal(s1.snapshotCount, 0);

    // Two auto syncs within 6h create at most 1 auto snapshot
    const s2 = await (
      await fetch(`${baseUrl}/api/account/sync/v2`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          bucketHashes: s1.bucketHashes,
          deltaOnly: true,
          payload: {
            ...s1.payload,
            updatedAt: now + 1000,
            shenlunSavedIds: ['sl_01'],
            idiomXp: 42,
          },
        }),
      })
    ).json();
    assert.equal(s2.ok, true);
    assert.ok(s2.changedBuckets.includes('shenlunSavedIds'));
    assert.ok(s2.changedBuckets.includes('idiomXp'));
    assert.deepEqual(s2.deltaPayload.shenlunSavedIds, ['sl_01']);
    assert.equal(s2.deltaPayload.idiomXp, 42);
    assert.equal(s2.snapshotCount, 1);

    const s3 = await (
      await fetch(`${baseUrl}/api/account/sync/v2`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          bucketHashes: s2.bucketHashes,
          deltaOnly: true,
          payload: {
            ...s1.payload,
            updatedAt: now + 2000,
            shenlunSavedIds: ['sl_01', 'sl_02'],
            idiomXp: 88,
          },
        }),
      })
    ).json();
    assert.equal(s3.ok, true);
    assert.equal(s3.snapshotCount, 1, '2nd auto sync within 6h must be throttled to 1 auto snapshot');

    // Explicit createSnapshot still bypasses auto throttle
    const s4 = await (
      await fetch(`${baseUrl}/api/account/sync/v2`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          createSnapshot: true,
          snapshotLabel: '手动关键备份',
          payload: { ...s1.payload, updatedAt: now + 3000, shenlunSavedIds: ['sl_01', 'sl_02'], idiomXp: 88 },
        }),
      })
    ).json();
    assert.equal(s4.snapshotCount, 2);

    // 4. Restart server on same dbPath -> same admin session cookie remains valid
    created.server.closeAllConnections?.();
    await new Promise((resolve) => created.server.close(resolve));
    created.db?.close?.();

    created = createSyncServer({
      dataDir: tmpDir,
      dbPath,
      storeEngine: 'sqlite',
      adminToken,
      adminPassword,
      accessLog: false,
    });
    await new Promise((resolve) => created.server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${created.server.address().port}`;

    const afterRestart = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: sessionCookie },
    });
    assert.equal(afterRestart.status, 200);
  } finally {
    created.server.closeAllConnections?.();
    await new Promise((resolve) => created.server.close(resolve));
    created.db?.close?.();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});




