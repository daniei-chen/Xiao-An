import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

/* ============================================================================
 * 硬约束静态检查（随 core 测试一起跑，失败即非零退出）
 * ----------------------------------------------------------------------------
 * 为什么需要：这三条此前只靠人记，而任一条被无意识改动的后果都是灾难级——
 *   1) androidScheme 改成 https → WebView origin 变化 → localStorage 读不到
 *      → 所有用户本地数据「凭空消失」（比换签名更容易被无意识踩到）
 *   2) build.gradle 里出现 signingConfig → 换签名 → 朋友无法覆盖安装 + 丢本地记录
 *   3) versionCode 不再从 version.json 读 → 版本号回到「三处字面量各自漂移」
 *
 * 做法：读源码文本做结构判定，不引入任何解析依赖（硬约束：不引重依赖）。
 * 每条都配反向夹具：把「违规写法」喂进纯判定函数必须判为违规，
 * 否则这条守卫就是永远通过的假阳性（本轮已因复刻守卫吃过一次亏）。
 * ========================================================================== */

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const CORE_DIR = path.resolve(TESTS_DIR, '..');
const REPO_DIR = path.resolve(CORE_DIR, '..', '..');
const CAPACITOR_CONFIG = path.join(REPO_DIR, 'apps', 'web', 'capacitor.config.ts');
const APP_BUILD_GRADLE = path.join(REPO_DIR, 'apps', 'web', 'android', 'app', 'build.gradle');
const VERSION_JSON = path.join(REPO_DIR, 'version.json');

function stripComments(source) {
  return String(source)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
}

function readText(file) {
  assert.ok(fs.existsSync(file), `缺少文件：${file}`);
  return fs.readFileSync(file, 'utf8');
}

/**
 * 纯判定：capacitor.config.ts 的 androidScheme 是否为 'http'。
 * Capacitor 的默认值是 https；这里必须显式写死 'http'。
 * @param {string} source 配置文件原文
 * @returns {{ ok: boolean, reason: string }}
 */
export function checkAndroidScheme(source) {
  const code = stripComments(source);
  const match = code.match(/androidScheme\s*:\s*(['"])([^'"]*)\1/);
  if (!match) {
    return { ok: false, reason: '找不到 androidScheme 配置项（未显式声明时 Capacitor 默认 https）' };
  }
  if (match[2] !== 'http') {
    return { ok: false, reason: `androidScheme 是 '${match[2]}'，必须保持 'http'` };
  }
  return { ok: true, reason: '' };
}

/**
 * 纯判定：app/build.gradle 里不得出现 signingConfig（换签名的入口）。
 * @param {string} source build.gradle 原文
 * @returns {{ ok: boolean, reason: string }}
 */
export function checkNoSigningConfig(source) {
  const code = stripComments(source);
  if (/\bsigningConfig\b/.test(code)) {
    return { ok: false, reason: 'build.gradle 出现 signingConfig：换签名会导致无法覆盖安装并丢本地记录' };
  }
  return { ok: true, reason: '' };
}

/**
 * 纯判定：build.gradle 的 versionCode / versionName 必须来自 version.json，不得写死字面量。
 * @param {string} source build.gradle 原文
 * @returns {{ ok: boolean, reason: string }}
 */
export function checkVersionFromJson(source) {
  const code = stripComments(source);
  if (!/version\.json/.test(code)) {
    return { ok: false, reason: 'build.gradle 没有引用 version.json' };
  }
  if (!/versionCode\s+xiaoanVersionCode/.test(code)) {
    return { ok: false, reason: 'versionCode 没有用 xiaoanVersionCode（可能退回字面量）' };
  }
  if (!/versionName\s+xiaoanVersionName/.test(code)) {
    return { ok: false, reason: 'versionName 没有用 xiaoanVersionName（可能退回字面量）' };
  }
  // 写死字面量是历史缺陷：versionCode 16 / versionName '0.0.6' 这类直接赋值
  const literal = code.match(/versionCode\s+(\d+)/);
  if (literal) {
    return { ok: false, reason: `versionCode 写死成字面量 ${literal[1]}，必须从 version.json 读` };
  }
  return { ok: true, reason: '' };
}

test('硬约束：capacitor.config.ts 的 androidScheme 必须保持 http', () => {
  const result = checkAndroidScheme(readText(CAPACITOR_CONFIG));
  assert.ok(
    result.ok,
    `${result.reason}。改成 https 会让 WebView origin 变化、localStorage 读不到，` +
      '表现为所有用户本地数据凭空消失。',
  );
});

test('反向夹具：androidScheme 被改成 https 或缺失时必须判为违规', () => {
  assert.equal(checkAndroidScheme("server: { androidScheme: 'https' }").ok, false);
  assert.equal(checkAndroidScheme('server: { androidScheme: "https" }').ok, false);
  // 未显式声明 → Capacitor 默认 https，同样违规
  assert.equal(checkAndroidScheme('server: { cleartext: true }').ok, false);
  // 注释里的 https 不算数（避免把说明文字误判成配置）
  assert.equal(checkAndroidScheme("// androidScheme: 'https'\nserver: { androidScheme: 'http' }").ok, true);
  // 正确写法必须放行
  assert.equal(checkAndroidScheme("server: { androidScheme: 'http', cleartext: true }").ok, true);
});

test('硬约束：app/build.gradle 不得出现 signingConfig（不许换签名）', () => {
  const result = checkNoSigningConfig(readText(APP_BUILD_GRADLE));
  assert.ok(
    result.ok,
    `${result.reason}。当前所有版本共用同一把 debug keystore，换签名后朋友无法覆盖安装、本地记录丢失。`,
  );
});

test('反向夹具：build.gradle 出现 signingConfig 时必须判为违规', () => {
  assert.equal(checkNoSigningConfig('android { signingConfig signingConfigs.release }').ok, false);
  assert.equal(checkNoSigningConfig('signingConfig = signingConfigs.debug').ok, false);
  // 注释里提到不算
  assert.equal(checkNoSigningConfig('// 不要加 signingConfig\nandroid { }').ok, true);
  assert.equal(checkNoSigningConfig('android { buildTypes { debug { } } }').ok, true);
});

test('硬约束：versionCode / versionName 必须从 version.json 读，不得写死', () => {
  const result = checkVersionFromJson(readText(APP_BUILD_GRADLE));
  assert.ok(
    result.ok,
    `${result.reason}。历史上 versionCode / versionName 三处字面量各自漂移过，` +
      'version.json 是唯一权威源。',
  );
});

test('反向夹具：versionCode 写死字面量或不再读 version.json 时必须判为违规', () => {
  assert.equal(checkVersionFromJson('android { versionCode 17\nversionName "0.0.7" }').ok, false);
  assert.equal(
    checkVersionFromJson("def f = file('version.json')\nversionCode xiaoanVersionCode").ok,
    false,
    '缺 versionName 也要判违规',
  );
  assert.equal(
    checkVersionFromJson("def f = file('version.json')\nversionName xiaoanVersionName").ok,
    false,
    '缺 versionCode 也要判违规',
  );
  // 完全不引用 version.json
  assert.equal(checkVersionFromJson('android { versionCode xiaoanVersionCode\nversionName xiaoanVersionName }').ok, false);
  // 正确写法放行
  const good = [
    "def xiaoanVersionFile = file('../../../../version.json')",
    'def xiaoanVersion = new groovy.json.JsonSlurper().parse(xiaoanVersionFile)',
    'def xiaoanVersionCode = (xiaoanVersion.versionCode ?: 0) as int',
    "def xiaoanVersionName = (xiaoanVersion.version ?: '').toString()",
    'versionCode xiaoanVersionCode',
    'versionName xiaoanVersionName',
  ].join('\n');
  assert.equal(checkVersionFromJson(good).ok, true);
});

test('硬约束：version.json 的 versionCode 必须是正整数且与 version 形态匹配', () => {
  const parsed = JSON.parse(readText(VERSION_JSON));
  assert.ok(Number.isInteger(parsed.versionCode) && parsed.versionCode > 0, 'versionCode 必须是正整数');
  assert.match(
    String(parsed.version),
    /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?$/,
    'version 形如 0.0.7 / 0.0.7-beta.1',
  );
});
