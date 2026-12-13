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
        res.end(JSON.stringify({ version: '1.0.0', versionCode: 50, apkReady: false, highlights: [] }));
        return;
      }
      if (reqUrl.pathname === '/api/announcement') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, announcement: { enabled: false, title: '', body: '', updatedAt: null } }));
        return;
      }
      if (reqUrl.pathname === '/api/errata/patches') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, updatedAt: 0, count: 0, patches: [] }));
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

    const assertNoOverflow = async (label) => {
      const dims = await client.eval(`(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }))()`);
      assert.ok(
        dims.scrollWidth <= dims.innerWidth + 1,
        `${label} 发生横向溢出: scrollWidth=${dims.scrollWidth}, innerWidth=${dims.innerWidth}`
      );
    };

    await assertNoOverflow('390x844 手机首页');

    // 1b. v0.9.0 新用户 30 秒极简建档（冷启动 0 记录自动弹出 → 勾选载入 10 张起步记忆卡并进入雷达）
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('30 秒极简建档') && document.body.innerText.includes('开启今日第 1 步')`)
    );
    await assertNoOverflow('390x844 30 秒建档弹窗');
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('开启今日第 1 步'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('未来 14 天遗忘负荷预测')`)
    );

    // Helper to return to 8-card Home cleanly
    const isHomeReady = `Boolean(document.querySelectorAll('.home-module').length === 8 && document.body.innerText.includes('言语理解与表达') && document.body.innerText.includes('FSRS'))`;
    const backToHome = async () => {
      for (let step = 0; step < 4; step += 1) {
        const atHome = await client.eval(isHomeReady);
        if (atHome) return;
        await client.eval(`(document.querySelector('.ios-back-btn') || document.querySelector('.ios-nav-bar button'))?.click()`);
        await new Promise((r) => setTimeout(r, 220));
      }
      await waitUntil(() => client.eval(isHomeReady));
    };

    await backToHome();

    // 2. Navigate into 常识判断 -> 时间轴与对比卡 (v0.2.0 扩容后)
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('常识判断'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('时间轴 / 对比')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('时间轴 / 对比'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('时间轴 (') && document.body.innerText.includes('法条数字 (60)')`)
    );
    await backToHome();

    // 2.1 常识 -> 一字之差快判 (MicroDrillRunner)
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('常识判断'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('一字之差快判')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('一字之差快判'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('.micro-card') && document.querySelectorAll('.micro-option').length >= 2)`)
    );
    await assertNoOverflow('常识一字之差快判');
    await backToHome();

    // 2.2 言语理解与表达 -> 双词微差快判
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('言语理解与表达'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('双词微差快判')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('双词微差快判'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('button')].find(b => b.textContent.includes('开始极速微专练')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('开始极速微专练'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('.micro-card') && document.querySelectorAll('.micro-option').length === 2)`)
    );
    await client.eval(`document.querySelectorAll('.micro-option')[1]?.click()`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('.micro-verdict'))`)
    );
    await assertNoOverflow('言语双词微差快判');
    await backToHome();

    // 3. FSRS 抢救 & 雷达 (15 秒首次定标卡 + 未来 14 天遗忘预测 + 四象限诊断 + 90 秒冲刺)
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('FSRS'));
      if (!btn) throw new Error('找不到 FSRS 入口卡片');
      btn.click();
    })()`);
    try {
      await waitUntil(() =>
        client.eval(`document.body.innerText.includes('未来 14 天遗忘负荷预测') && document.body.innerText.includes('错题四象限诊断聚类') && document.body.innerText.includes('90 秒冲刺')`)
      );
      await client.eval(`(() => {
        const saveBtn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('保存并开始'));
        if (saveBtn) saveBtn.click();
      })()`);
    } catch (err) {
      const snap = await client.eval(`document.body.innerText.slice(0, 300)`).catch(() => '');
      throw new Error(`${err.message} | screen=${JSON.stringify(snap)}`);
    }
    await backToHome();

    // 4. 判断推理 (含 3D 空间 / 24 图推 / 6 类逻辑 Pro)
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('判断推理'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.querySelectorAll('.home-module').length >= 3 && document.body.innerText.includes('图形推理')`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('特征图 3 秒反应'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('button')].find(b => b.textContent.includes('开始极速微专练')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('开始极速微专练'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('.micro-card svg') && document.querySelectorAll('.micro-option').length === 4)`)
    );
    await assertNoOverflow('判断特征图 3 秒反应');
    await backToHome();

    // 4b. 判断推理 -> 翻译推理 3 秒换算 -> 开启限时挑战倒计时条
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('判断推理'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('翻译推理 3 秒换算')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('翻译推理 3 秒换算'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('button')].find(b => b.textContent.includes('开始极速微专练')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('开始极速微专练'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('button')].find(b => b.textContent.includes('限时挑战') || b.textContent.includes('限时 ')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('限时挑战') || b.textContent.includes('限时 '));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('.micro-timed-track'))`)
    );
    await assertNoOverflow('翻译推理限时挑战');
    await backToHome();

    // 5. 行测速算 (确保百化分紧接基础计算) -> 资料分析 -> 不动笔 10 秒速判
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('行测速算'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('资料分析') && document.body.innerText.includes('百化分')`)
    );
    const hasRemovedCard = await client.eval(`document.body.innerText.includes('高频专项直达（一键 10 题）')`);
    assert.equal(hasRemovedCard, false, '行测速算页不得重新出现高频专项直达卡片');
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(el => el.textContent.includes('13 专项训练'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('不动笔 10 秒速判')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('不动笔 10 秒速判'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('.micro-table'))`)
    );
    await assertNoOverflow('资料不动笔 10 秒速判');
    await backToHome();

    // 6. 申论宝库 -> 切换「工坊」检查 50 题格子纸工坊
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('申论宝库'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('工坊')`)
    );
    await client.eval(`(() => {
      const tab = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '工坊');
      if (tab) tab.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('A4 纸') || document.body.innerText.includes('格子纸')`)
    );
    await client.eval(`(() => {
      const tab = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '格式');
      if (tab) tab.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('button')].find(b => b.textContent.includes('公文格式找茬')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('公文格式找茬'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('.doc-paper') && document.querySelectorAll('.doc-hotspot').length >= 3)`)
    );
    await client.eval(`document.querySelector('.doc-hotspot')?.click()`);
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('提交找茬核对'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('命中') || document.body.innerText.includes('全部命中')`)
    );
    await assertNoOverflow('申论公文格式找茬');
    await backToHome();

    // 6b. 申论宝库 -> 安徽 -> 材料提炼小标题 (30 题)
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('申论宝库'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('button')].find(b => b.textContent.trim() === '安徽'))`)
    );
    await client.eval(`(() => {
      const tab = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '安徽');
      if (tab) tab.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('button')].find(b => b.textContent.includes('材料提炼小标题')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('材料提炼小标题'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.querySelectorAll('.micro-option').length === 3`)
    );
    await assertNoOverflow('申论材料提炼小标题');
    await backToHome();

    // 7. 政治理论 -> 红蓝 -> 单手闪卡翻面 -> 随身磨耳朵
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('政治理论'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('红蓝')`)
    );
    await client.eval(`(() => {
      const tab = [...document.querySelectorAll('button')].find(b => b.textContent.includes('红蓝'));
      if (tab) tab.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('button')].find(b => b.textContent.includes('单手闪卡')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('单手闪卡'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('.flash-card')) && document.body.innerText.includes('朗读')`)
    );
    await client.eval(`document.querySelector('.flash-card')?.click()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('已翻面')`)
    );
    await client.eval(`(() => {
      const knownBtn = [...document.querySelectorAll('.flash-actions button')].find(b => b.textContent.includes('秒懂过关'));
      if (knownBtn) knownBtn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('[aria-label="撤回上一张"]'))`)
    );
    await client.eval(`document.querySelector('[aria-label="撤回上一张"]')?.click()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('· 1/')`)
    );
    await assertNoOverflow('单手闪卡流');
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('磨耳朵'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('.audio-player-card')) && document.body.innerText.includes('重听本条')`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('开始磨耳朵'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('暂停朗读')`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('暂停朗读'));
      if (btn) btn.click();
    })()`);
    await assertNoOverflow('随身磨耳朵模式');
    await backToHome();

    // 7b. FSRS 雷达 -> 今日目标进度条 + 3 分钟碎片混刷 -> 排除划线 + 单题配速胶囊
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('FSRS'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('[aria-label="今日刷题目标进度"]')) && Boolean([...document.querySelectorAll('button')].find(b => b.textContent.includes('通勤 3 分钟')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('通勤 3 分钟'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('.opt-elim-btn') && document.querySelector('.micro-pace-pill'))`)
    );
    await client.eval(`document.querySelector('.opt-elim-btn')?.click()`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('.micro-option--eliminated'))`)
    );
    const paceBefore = await client.eval(`document.querySelector('.micro-pace-pill')?.textContent?.trim() || ''`);
    await client.eval(`document.querySelector('.micro-pace-pill')?.click()`);
    await waitUntil(() =>
      client.eval(`(document.querySelector('.micro-pace-pill')?.textContent?.trim() || '') !== ${JSON.stringify(paceBefore)}`)
    );
    await client.eval(`document.querySelector('.errata-trigger-btn')?.click()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('单题快速纠错')`)
    );
    await client.eval(`document.querySelector('[aria-label="关闭纠错"]')?.click()`);
    await waitUntil(() =>
      client.eval(`!document.body.innerText.includes('单题快速纠错')`)
    );
    await assertNoOverflow('3 分钟碎片混刷');
    await backToHome();

    // 8. Global Search v2 分片按需加载 (Ctrl+K 打开 -> 切换公式/陷阱分片搜「增长」-> 关闭)
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75, modifiers: 2 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75, modifiers: 2 });
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('.modal-backdrop input'))`)
    );
    await client.eval(`(() => {
      const chip = [...document.querySelectorAll('.modal-backdrop button.chip')].find(b => b.textContent.includes('公式/陷阱'));
      if (chip) chip.click();
      document.querySelector('.modal-backdrop input')?.focus();
    })()`);
    await client.send('Input.insertText', { text: '增长' });
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('公式') && Boolean([...document.querySelectorAll('.modal-backdrop button')].find(b => b.textContent.includes('预览')))`)
    );
    await client.eval(`(() => {
      const pbtn = [...document.querySelectorAll('.modal-backdrop button')].find(b => b.textContent.trim() === '预览');
      if (pbtn) pbtn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('直达该专项')`)
    );
    await client.eval(`(() => {
      const cbtn = [...document.querySelectorAll('.modal-backdrop button')].find(b => b.textContent.trim() === '收起');
      if (cbtn) cbtn.click();
    })()`);
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75, modifiers: 2 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75, modifiers: 2 });
    await waitUntil(() =>
      client.eval(`!document.querySelector('.modal-backdrop input')`)
    );

    const switchMobileTab = async (tabLabel) => {
      await client.eval(`(() => {
        const btn = [...document.querySelectorAll('.floating-tab-bar button')].find(b => b.textContent.includes(${JSON.stringify(tabLabel)}));
        if (!btn) throw new Error('找不到底部标签: ' + ${JSON.stringify(tabLabel)});
        btn.click();
      })()`);
    };

    // 9. Bottom tab -> 专注标签页 (25/5 番茄循环 + 白噪音)
    await switchMobileTab('专注');
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('25/5 番茄循环') && document.body.innerText.includes('音色：')`)
    );

    // 10. Bottom tab -> 复盘标签页 (考场提分省时账本 + 本周同环比 + A4折页 + 考前7天专属易错手册)
    await switchMobileTab('复盘');
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('考场提分') && document.body.innerText.includes('本周 vs 上周同环比') && document.body.innerText.includes('A4 折页') && document.body.innerText.includes('导出全部错题 .csv') && document.body.innerText.includes('预览手册')`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('预览手册'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('打印 / 存 PDF')`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.modal-backdrop button')].find(b => b.textContent.trim() === '关闭');
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`!document.body.innerText.includes('打印 / 存 PDF')`)
    );
    await client.eval(`(() => {
      const tab = [...document.querySelectorAll('button')].find(b => b.textContent.includes('错题本'));
      if (tab) tab.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('靶向诊断工具') && document.body.innerText.includes('顽固红牌') && document.body.innerText.includes('高级筛选')`)
    );
    await client.eval(`(() => {
      const fbtn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '高级筛选');
      if (fbtn) fbtn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('错题高级筛选') && document.body.innerText.includes('仅未复测 (0次)')`)
    );
    await client.eval(`(() => {
      const cbtn = document.querySelector('button[aria-label="关闭错题高级筛选"]');
      if (cbtn) cbtn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`!document.body.innerText.includes('错题高级筛选')`)
    );
    await client.eval(`(() => {
      const heatTab = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '数据概览');
      if (heatTab) heatTab.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('button')].find(b => b.textContent.trim() === '热力'))`)
    );
    await client.eval(`(() => {
      const hBtn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '热力');
      if (hBtn) hBtn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('近 28 天活跃')`)
    );
    await client.eval(`(() => {
      const cell = [...document.querySelectorAll('button[title$=" 题"]')].pop();
      if (cell) cell.click();
    })()`);
    await waitUntil(() =>
      client.eval(`!document.body.innerText.includes('点按任意日期格子可查看当日明细')`)
    );

    // 10b. 学习页 -> FSRS 抢救 & 雷达 -> 考期阶段胶囊/今日提分处方 + 黄金通关流 + 「此刻开刷」3 切片 + 6 频道睡前极简 OLED 电台
    await switchMobileTab('学习');
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('FSRS'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('此刻开刷') && document.body.innerText.includes('黄金通关流') && document.body.innerText.includes('第1步 ·') && document.body.innerText.includes('睡前磨耳朵')`)
    );
    await assertNoOverflow('390x844 FSRS驾驶舱');
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('睡前磨耳朵'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('政治红蓝秒判台') && document.body.innerText.includes('法条数字 & 资料公式台') && document.body.innerText.includes('睡前极简') && document.body.innerText.includes('单条循环')`)
    );
    await assertNoOverflow('390x844 6频道离线电台');
    await client.eval(`(() => {
      const minBtn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('睡前极简'));
      if (minBtn) minBtn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('退出极简') && document.body.innerText.includes('已听懂')`)
    );
    await assertNoOverflow('390x844 睡前极简OLED电台');
    await client.eval(`(() => {
      const exitMin = [...document.querySelectorAll('button')].find(b => b.textContent.includes('退出极简'));
      if (exitMin) exitMin.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('政治红蓝秒判台')`)
    );
    await client.eval(`document.querySelector('.ios-back-btn')?.click()`);
    await new Promise((r) => setTimeout(r, 200));
    await client.eval(`document.querySelector('.ios-nav-bar button')?.click()`);
    await new Promise((r) => setTimeout(r, 200));

    // 10c. 学习页 -> 硬核小题实验室 -> 智能切卡批量导入 BottomSheet；资料10秒三步连环 / 判断双图分流 / 申论划词转译 / 言语一词多题串刷
    await switchMobileTab('学习');
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('硬核'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('创世纪硬核实验室') && document.body.innerText.includes('记忆卡(')`)
    );
    await client.eval(`(() => {
      const tab = [...document.querySelectorAll('button')].find(b => b.textContent.includes('记忆卡('));
      if (tab) tab.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('私人记忆卡资产库')`)
    );
    await client.eval(`(() => {
      const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes('智能导入'));
      if (b) b.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('智能切卡批量导入') && document.body.innerText.includes('粉笔错题')`)
    );
    await client.eval(`(() => {
      const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes('导入 ') && x.textContent.includes('张记忆卡'));
      if (b) b.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('3D 单手闪卡') && document.body.innerText.includes('反向抽测') && document.body.innerText.includes('A4 折页') && document.body.innerText.includes('两期比重差')`)
    );
    await backToHome();

    // 10d. 资料分析 -> 10 秒三步连环（不动笔）
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('行测速算'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('button')].find(b => b.textContent.includes('13 专项训练')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('13 专项训练'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('10 秒三步连环')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('10 秒三步连环'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('资料 10 秒三步连环') && document.body.innerText.includes('第1步（3秒判题型）')`)
    );
    await assertNoOverflow('390x844 资料10秒三步连环');
    await backToHome();

    // 10e. 判断推理 -> 易混特征图·双图分流树
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('判断推理'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('双图分流树')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('双图分流树'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('图 A') && document.body.innerText.includes('图 B') && document.querySelectorAll('.twin-graphic-pane svg').length === 2`)
    );
    await assertNoOverflow('390x844 图推双图分流树');
    await backToHome();

    // 10f. 言语 -> 十年真题·一词多题串刷 & 申论 -> 微段落划词→规范转译
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('言语理解与表达'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('一词多题串刷')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('一词多题串刷'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('选择高频实词/成语连续对比') && document.body.innerText.includes('第 1 /')`)
    );
    await assertNoOverflow('390x844 一词多题串刷');
    await backToHome();

    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.home-module')].find(el => el.textContent.includes('申论'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('button')].find(b => b.textContent.includes('安徽')))`)
    );
    await client.eval(`(() => {
      const tab = [...document.querySelectorAll('button')].find(b => b.textContent.includes('安徽'));
      if (tab) tab.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('button')].find(b => b.textContent.includes('微段落划词')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('微段落划词'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('微段落划词') && document.querySelectorAll('.shenlun-seg-btn').length >= 2`)
    );
    await assertNoOverflow('390x844 申论划词规范转译');
    await backToHome();

    // 11. Bottom tab -> 我的标签页 -> 阅读排版密度/OLED护眼 & 离线题库缓存 & 本机档案与备份
    await switchMobileTab('我的');
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('离线题库缓存') && document.body.innerText.includes('本机档案与备份')`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.profile-entry')].find(el => el.textContent.includes('学习偏好'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('阅读排版密度') && document.body.innerText.includes('深色纯黑 OLED 护眼') && document.body.innerText.includes('每日目标题量') && document.body.innerText.includes('每日温和提醒（纯本地）')`)
    );
    await client.eval(`(() => {
      const remBtn = document.querySelector('button[aria-label="每日温和提醒（纯本地）"]');
      if (remBtn) remBtn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('20:30 晚间')`)
    );
    await client.eval(`(() => {
      const compactBtn = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === '紧凑');
      if (compactBtn) compactBtn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.documentElement.dataset.density === 'compact'`)
    );
    await client.eval(`(document.querySelector('[aria-label="返回我的"]') || document.querySelector('.ios-back-btn'))?.click()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('本机档案与备份')`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.profile-entry')].find(el => el.textContent.includes('本机档案与备份'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('纯本地安全存储') && document.body.innerText.includes('导出 Anki 卡片包 (.tsv)') && document.body.innerText.includes('查看隐私与数据主权说明') && document.body.innerText.includes('存储与离线缓存诊断')`)
    );
    await client.eval(`(() => {
      const clearBtn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('清理静态资源缓存'));
      if (clearBtn) clearBtn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('已清理') || document.body.innerText.includes('无需清理') || document.body.innerText.includes('CacheStorage')`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('查看隐私与数据主权说明'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('隐私与数据主权说明') && document.body.innerText.includes('38 题')`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('我已了解'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`!document.body.innerText.includes('题库隔离与不编造边界')`)
    );
    await client.eval(`(document.querySelector('[aria-label="返回我的"]') || document.querySelector('.ios-back-btn') || document.querySelector('.ios-nav-bar button'))?.click()`);
    await new Promise((r) => setTimeout(r, 200));

    // 11b. 复盘 -> 成长里程碑卡 + 纯本地备考战报图 Canvas 双模板切换
    await switchMobileTab('复盘');
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('备考成长里程碑') && Boolean([...document.querySelectorAll('button')].find(b => b.textContent.includes('生成战报图')))`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('生成战报图'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`(() => { const c = document.querySelector('.v090-report-canvas-wrap canvas'); return Boolean(c && c.width === 750 && c.height === 1000); })()`)
    );
    await client.eval(`(() => {
      const msBtn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('成长里程碑海报'));
      if (msBtn) msBtn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('成长里程碑海报')`)
    );
    await assertNoOverflow('390x844 备考战报图弹窗');
    await client.eval(`document.querySelector('[aria-label="关闭战报"]')?.click()`);
    await waitUntil(() =>
      client.eval(`!document.body.innerText.includes('纯本地备考战报图')`)
    );

    // 12. Switch to Wide Tablet viewport (1180x820) and test global ? & Esc shortcuts
    await switchMobileTab('学习');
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
    await assertNoOverflow('1180x820 平板分屏');

    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: '?', text: '?', code: 'Slash', windowsVirtualKeyCode: 191, modifiers: 8 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: '?', code: 'Slash', windowsVirtualKeyCode: 191, modifiers: 8 });
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('键盘与平板效率快捷键') && document.body.innerText.includes('犹豫/蒙对') && document.body.innerText.includes('收进个人记忆卡')`)
    );

    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', windowsVirtualKeyCode: 27 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', windowsVirtualKeyCode: 27 });
    await waitUntil(() =>
      client.eval(`!document.body.innerText.includes('键盘与平板效率快捷键')`)
    );

    // 12b. Ctrl+K / 搜索栏 -> 验证 GlobalSearchModal 「收卡」与「预览」闭环
    await client.eval(`document.querySelector('[aria-label*="搜索"]')?.click()`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('input[type="search"]'))`)
    );
    await client.eval(`(() => {
      const inp = document.querySelector('input[type="search"]');
      if (!inp) return;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(inp, '容斥');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('button')].find(b => b.textContent.includes('收卡')))`)
    );
    await client.eval(`(() => {
      const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes('收卡'));
      if (b) b.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean([...document.querySelectorAll('button')].find(b => b.textContent.includes('已收')))`)
    );
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', windowsVirtualKeyCode: 27 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', windowsVirtualKeyCode: 27 });
    await waitUntil(() =>
      client.eval(`!document.querySelector('input[type="search"]')`)
    );

    // 13a. Path 31: 全局 > 指令面板 -> 60 秒条件反射极限冲刺作答一题
    await client.eval(`document.querySelector('[aria-label*="搜索"]')?.click()`);
    await waitUntil(() => client.eval(`Boolean(document.querySelector('input[type="search"]'))`));
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('指令'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('60 秒条件反射极限冲刺') && document.body.innerText.includes('8 频道')`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('60 秒条件反射极限冲刺'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('[aria-label="60 秒条件反射极限冲刺"]'))`)
    );
    await assertNoOverflow('60 秒条件反射冲刺弹窗');
    await client.eval(`(() => {
      const dlg = document.querySelector('[aria-label="60 秒条件反射极限冲刺"]');
      const opt = [...(dlg?.querySelectorAll('button') || [])].find(b => /^[ABCD]\./.test(b.textContent.trim()));
      if (opt) opt.click();
    })()`);
    await client.eval(`document.querySelector('[aria-label="关闭冲刺"]')?.click()`);
    await waitUntil(() =>
      client.eval(`!document.querySelector('[aria-label="60 秒条件反射极限冲刺"]')`)
    );

    // 13b. Path 32 & 33: 硬核小题实验室 -> 言语微差 40 题逐项判据 + 记忆卡 DeckHealthPanel
    await backToHome();
    await client.eval(`(() => {
      const el = [...document.querySelectorAll('.home-module')].find(n => n.textContent.includes('硬核小题实验室'));
      if (el) el.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('四科 160 题精题特训') && document.body.innerText.includes('言语微差 40题')`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('言语微差 40题'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('.micro-card') && document.querySelectorAll('.micro-option').length >= 4)`)
    );
    await client.eval(`document.querySelector('.micro-option')?.click()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('展开逐项判据（4 项）')`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('展开逐项判据'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('收起逐项判据')`)
    );
    await assertNoOverflow('160题精题逐项判据');
    await client.eval(`document.querySelector('.ios-back-btn')?.click()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('四科 160 题精题特训')`)
    );
    await client.eval(`(() => {
      const tab = [...document.querySelectorAll('button')].find(b => b.textContent.includes('记忆卡('));
      if (tab) tab.click();
    })()`);
    await waitUntil(() =>
      client.eval(`document.body.innerText.includes('卡组健康度总览') && document.body.innerText.includes('私人卡 4 选 1 自测')`)
    );
    await assertNoOverflow('DeckHealthPanel 卡组健康度总览');

    // 13c. Path 34: v1.0.1 P0 regressions (> ArrowDown+Enter, Esc closes CheatsheetModal, warmPaper .card bg)
    await backToHome();
    await client.eval(`document.querySelector('[aria-label="公式、闪卡与避坑速查"]')?.click()`);
    await waitUntil(() => client.eval(`Boolean(document.querySelector('[aria-label="高频速查与闪卡"]'))`));
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', windowsVirtualKeyCode: 27 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', windowsVirtualKeyCode: 27 });
    await waitUntil(() => client.eval(`!document.querySelector('[aria-label="高频速查与闪卡"]')`));

    await client.eval(`document.querySelector('[aria-label*="搜索"]')?.click()`);
    await waitUntil(() => client.eval(`Boolean(document.querySelector('input[type="search"]'))`));
    await client.eval(`(() => {
      const inp = document.querySelector('input[type="search"]');
      if (!inp) return;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(inp, '>');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await waitUntil(() => client.eval(`document.body.innerText.includes('60 秒条件反射极限冲刺')`));
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowDown', windowsVirtualKeyCode: 40 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowDown', windowsVirtualKeyCode: 40 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', windowsVirtualKeyCode: 13 });
    await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', windowsVirtualKeyCode: 13 });
    await waitUntil(() =>
      client.eval(`!document.querySelector('input[type="search"]') && document.body.innerText.includes('FSRS-5 Pro')`)
    );
    await backToHome();

    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await client.eval(`window.dispatchEvent(new Event('resize'));`);
    await waitUntil(() =>
      client.eval(`Boolean(document.querySelector('.floating-tab-bar'))`)
    );
    await switchMobileTab('我的');
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('.profile-entry')].find(el => el.textContent.includes('学习偏好'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() => client.eval(`Boolean(document.querySelector('[aria-label="护眼暖纸色主题"]'))`));
    await client.eval(`document.querySelector('[aria-label="护眼暖纸色主题"]')?.click()`);
    await waitUntil(() =>
      client.eval(`(() => {
        const card = document.querySelector('.card');
        return card ? getComputedStyle(card).backgroundColor === 'rgb(255, 252, 243)' : false;
      })()`)
    );
    await client.eval(`document.querySelector('[aria-label="护眼暖纸色主题"]')?.click()`);

    // 13d. Path 35: v1.0.2 移动端减负与无障碍验证 (偏好 3 分组 + Switch、申论滚动切页、雷达抢救置顶、复盘错题折叠诊断)
    const prefsA11y = await client.eval(`(() => {
      const txt = document.body.innerText;
      const hasGroups = txt.includes('外观与护眼') && txt.includes('刷题手感与节奏') && txt.includes('提醒与每日目标');
      const switches = [...document.querySelectorAll('.toggle-switch')];
      const allSwitchA11y = switches.length >= 6 && switches.every(el => el.getAttribute('role') === 'switch' && (el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-checked') === 'false'));
      return { hasGroups, allSwitchA11y, count: switches.length };
    })()`);
    assert.equal(prefsA11y.hasGroups, true, 'ProfilePage prefs should render 3 grouped sections');
    assert.equal(prefsA11y.allSwitchA11y, true, `All toggle switches should have role=switch and aria-checked (got ${JSON.stringify(prefsA11y)})`);

    await switchMobileTab('学习');
    await backToHome();
    await client.eval(`(() => {
      const el = [...document.querySelectorAll('.home-module')].find(n => n.textContent.includes('申论'));
      if (el) el.click();
    })()`);
    await waitUntil(() => client.eval(`Boolean(document.querySelector('[role="tablist"][aria-label="申论专项切换"]'))`));
    await assertNoOverflow('390x844 申论滚动切页');

    await backToHome();
    await client.eval(`(() => {
      const el = [...document.querySelectorAll('.home-module')].find(n => n.textContent.includes('FSRS'));
      if (el) el.click();
    })()`);
    await waitUntil(() =>
      client.eval(`(() => {
        const txt = document.body.innerText;
        return txt.includes('全域遗忘抢救队列') && txt.includes('阶段处方') && txt.indexOf('全域遗忘抢救队列') < txt.indexOf('此刻开刷');
      })()`)
    );
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('黄金通关流'));
      if (btn) btn.click();
    })()`);

    await backToHome();
    await switchMobileTab('复盘');
    await waitUntil(() => client.eval(`Boolean([...document.querySelectorAll('button')].find(b => b.textContent.includes('错题本')))`));
    await client.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('错题本'));
      if (btn) btn.click();
    })()`);
    await waitUntil(() => client.eval(`document.body.innerText.includes('靶向诊断工具')`));
    const hasDupMatrix = await client.eval(`document.body.innerText.includes('全科「速度 × 正确率」四象限诊断')`);
    assert.equal(hasDupMatrix, false, 'Mistakes tab should not duplicate Overview speedAccMatrix');

    assert.equal(client.exceptions.length, 0, `未捕获异常: ${client.exceptions.join('; ')}`);
    assert.equal(client.consoleErrors.length, 0, `控制台错误: ${client.consoleErrors.join('; ')}`);

    console.log('[e2e-headless] ✅ 35 条端到端路径（v1.0.2 偏好Switch分组/申论滚动Tab/雷达抢救置顶/复盘去重 + v1.0.1/v1.0.0 全链路）全部通过，0 异常 0 报错');
  } finally {
    if (client) {
      try {
        if (client.exceptions.length || client.consoleErrors.length) {
          console.error('[e2e-headless] exceptions:', client.exceptions, 'consoleErrors:', client.consoleErrors);
        }
      } catch {
        // ignore
      }
      client.close();
    }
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
