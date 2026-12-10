#!/usr/bin/env node
// 零依赖无头 Chrome CDP 端到端验收脚本：验证桌面平板分屏、手机首屏与核心学习路径零控制台报错。
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'apps', 'web', 'dist');

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

function findChromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const addr = s.address();
      s.close(() => resolve(addr.port));
    });
    s.on('error', reject);
  });
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      if (reqUrl.pathname === '/api/release') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ version: '0.1.0', versionCode: 40, apkReady: false, highlights: [] }));
        return;
      }
      if (reqUrl.pathname === '/api/announcement') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, announcement: { enabled: false, title: '', body: '', updatedAt: null } }));
        return;
      }
      if (reqUrl.pathname.startsWith('/api/')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
        return;
      }
      const rel = decodeURIComponent(reqUrl.pathname.replace(/^\/+/, '') || 'index.html');
      let target = path.resolve(DIST_DIR, rel);
      if (!target.startsWith(DIST_DIR) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        target = path.join(DIST_DIR, 'index.html');
      }
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream' });
      fs.createReadStream(target).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/` }));
    server.on('error', reject);
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.exceptions = [];
    this.consoleErrors = [];
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || 'CDP error'));
        else resolve(msg.result);
        return;
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        const text = msg.params?.exceptionDetails?.text || 'Uncaught exception';
        this.exceptions.push(text);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        const args = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        this.consoleErrors.push(args);
      }
    });
    await this.send('Runtime.enable');
    await this.send('Page.enable');
    await this.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || 'Eval exception');
    }
    return res.result?.value;
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

async function waitUntil(fn, timeoutMs = 10000, stepMs = 150) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const val = await fn();
    if (val) return val;
    await new Promise((r) => setTimeout(r, stepMs));
  }
  throw new Error(`waitUntil timed out after ${timeoutMs}ms`);
}

async function run() {
  assert.ok(fs.existsSync(path.join(DIST_DIR, 'index.html')), '缺少 apps/web/dist/index.html，请先运行 build:web');
  const chromePath = findChromePath();
  assert.ok(chromePath, '未找到本机 Chrome / Edge 浏览器可执行文件');

  const cdpPort = await getFreePort();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xiaoan-cdp-'));
  const { server, url } = await startStaticServer();
  const browser = spawn(
    chromePath,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--remote-allow-origins=*',
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  let client = null;
  try {
    const wsUrl = await waitUntil(async () => {
      try {
        const list = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        return page?.webSocketDebuggerUrl || null;
      } catch {
        return null;
      }
    }, 10000);

    client = new CdpClient(wsUrl);
    await client.connect();

    // 1. Mobile viewport (390x844)
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await client.send('Page.navigate', { url });

    await waitUntil(() =>
      client.eval(`(() => {
        const cards = document.querySelectorAll('.home-module');
        return cards.length >= 8 && !document.querySelector('.launch-screen');
      })()`)
    , 12000);

    const mobileSummary = await client.eval(`(() => {
      const titles = [...document.querySelectorAll('.home-module__title')].map(n => n.textContent.trim());
      return {
        cardCount: document.querySelectorAll('.home-module').length,
        titles,
        wideTablet: document.documentElement.getAttribute('data-wide-tablet'),
      };
    })()`);
    assert.ok(mobileSummary.cardCount >= 8, `手机端首页模块数异常: ${mobileSummary.cardCount}`);
    assert.ok(mobileSummary.titles.includes('言语理解与表达'), '首页必须包含「言语理解与表达」');
    assert.ok(mobileSummary.titles.includes('常识判断'), '首页必须包含「常识判断」');
    assert.equal(mobileSummary.wideTablet, 'false');

    // 2. Navigate into 常识判断 -> 时间轴与对比卡 (108 张)
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('常识判断'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('时间轴与对比卡')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('时间轴与对比卡'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('历史时间轴 (60)') && document.body.innerText.includes('高频对比卡 (48)')`)
    );

    // Return to Home first (TabletSidebar renders on main tabs, not inside practice subpages)
    await client.eval(`document.querySelector('.ios-back-btn')?.click()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('时间轴与对比卡')))`)
    );
    await client.eval(`document.querySelector('.ios-back-btn')?.click()`);
    await waitUntil(() =>
      client.eval(`document.querySelectorAll('.home-module').length >= 8`)
    );

    // 3. Switch to Wide Tablet viewport (1180x820) and test global ? & Esc shortcuts
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 1180,
      height: 820,
      deviceScaleFactor: 2,
      mobile: false,
    });
    await client.eval(`window.dispatchEvent(new Event('resize'));`);
    await waitUntil(() =>
      client.eval(`document.documentElement.getAttribute('data-wide-tablet') === 'true' && Boolean(document.querySelector('.tablet-sidebar'))`)
    );

    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: '?', text: '?', code: 'Slash', windowsVirtualKeyCode: 191, modifiers: 8 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: '?', code: 'Slash', windowsVirtualKeyCode: 191, modifiers: 8 });
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('键盘与平板效率快捷键')`)
    );

    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', windowsVirtualKeyCode: 27 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', windowsVirtualKeyCode: 27 });
    await waitUntil(() =>
      client.eval(`!document.body.innerText.includes('键盘与平板效率快捷键')`)
    );

    assert.equal(client.exceptions.length, 0, `未捕获异常: ${client.exceptions.join('; ')}`);
    assert.equal(client.consoleErrors.length, 0, `控制台错误: ${client.consoleErrors.join('; ')}`);

    console.log('[e2e-headless] ✅ 手机端 8 卡片 / 常识 108 卡 / 平板分屏 data-wide-tablet / ? 快捷键与 Esc 全部通过，0 异常 0 报错');
  } finally {
    client?.close();
    try {
      browser.kill('SIGKILL');
    } catch {
      // ignore
    }
    await new Promise((resolve) => server.close(resolve));
    await new Promise((r) => setTimeout(r, 250));
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 150 });
    } catch {
      // ignore Windows Chrome lockfile cleanup
    }
  }
}

run().catch((err) => {
  console.error('[e2e-headless] ❌ 失败:', err);
  process.exit(1);
});
