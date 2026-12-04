import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createEmptyPayload } from '../packages/core/dist/esm/index.js';
import { createSyncServer } from './index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('sync server health, merge sync, portal, /app routing, and APK Range download', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xingce-sync-'));
  const { server, db } = createSyncServer({
    dataDir: tmpDir,
    dbPath: path.join(tmpDir, 'test.sqlite'),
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
    assert.equal(relJson.version, '0.0.4');
    assert.equal(relJson.versionCode, 14);
    assert.match(relJson.mirrorDownloadUrl, /v0\.0\.4\/xiaoan-v0\.0\.4\.apk$/);

    // 5a. Verify Nginx X-Accel-Redirect fast-path header delegation
    const accelRes = await fetch(`${baseUrl}/download/apk`, {
      headers: { 'X-Accel-Support': '1' },
    });
    assert.equal(accelRes.status, 200);
    assert.match(accelRes.headers.get('x-accel-redirect') || '', /^\/_internal_releases\/.*0\.0\.4\.apk$/);
    assert.equal(relJson.version.endsWith('.apk'), false);
    assert.ok(relJson.sizeBytes > 100000);
    assert.equal(relJson.sha256.length, 64);
    assert.ok(Array.isArray(relJson.history) && relJson.history.length >= 2);

    // 5b. Curated Political Theory Pack API (22 verified cards)
    const theoryRes = await fetch(`${baseUrl}/api/content/theory`);
    assert.equal(theoryRes.status, 200);
    const theoryJson = await theoryRes.json();
    assert.equal(theoryJson.ok, true);
    assert.equal(theoryJson.count, 22);
    assert.equal(theoryJson.cards.length, 22);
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
      body: JSON.stringify({ username: 'chen_2027', password: 'password123' }),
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
