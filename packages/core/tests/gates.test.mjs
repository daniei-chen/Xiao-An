import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import * as core from '../dist/esm/index.js';

/* ============================================================================
 * 工程门禁（随 core 测试一起跑，失败即非零退出）
 * ----------------------------------------------------------------------------
 * 1) dist 新鲜度：dist/esm/index.js 的 mtime 必须不早于 src 下最新 .ts。
 *    反向夹具单独调用纯判定函数，证明「src 已改、dist 没重建」会返回 false。
 * 2) 导出棘轮：dist 运行时导出中被 tests/ 具名 import 过的比例不得低于基线。
 *    纯类型导出不出现在 JS 命名空间，天然不计入分母。
 *    只统计具名 import；本文件是量尺，不参与统计，避免量尺自证覆盖。
 * ========================================================================== */

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const CORE_DIR = path.resolve(TESTS_DIR, '..');
const REPO_DIR = path.resolve(CORE_DIR, '..', '..');
const DIST_INDEX = path.join(CORE_DIR, 'dist', 'esm', 'index.js');
const SRC_DIR = path.join(CORE_DIR, 'src');
const ROOT_PKG = path.join(REPO_DIR, 'package.json');
const CORE_PKG = path.join(CORE_DIR, 'package.json');
const SERVER_DIR = path.join(REPO_DIR, 'server');

/**
 * 纯判定函数：找出没被测试入口脚本点名的测试文件。
 * 批次 3 与批次 7 各加了测试文件却没更新 package.json 的 test 脚本，
 * 17 条断言因此长期不在门禁里——这条自检就是为防同类漏接。
 * @param {string} testScript package.json 里 scripts.test 的原文
 * @param {string[]} testFiles 仓库内测试文件的相对路径（与脚本里写法一致）
 * @returns {string[]} 未被点名的文件
 */
export function findUnlistedTestFiles(testScript, testFiles) {
  const tokens = String(testScript).split(/\s+/).filter(Boolean);
  return testFiles.filter((rel) => !tokens.includes(rel));
}

/**
 * 纯判定函数：只比较两份 mtime，方便用假映射做反向夹具。
 * @param {{ dist: number, src: number }} mtimes 毫秒时间戳
 * @returns {boolean} dist 是否不早于 src
 */
export function isDistFresh({ dist, src }) {
  return dist >= src;
}

function newestSourceMtimeMs(dir) {
  let newest = { mtimeMs: 0, file: '' };
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const nested = newestSourceMtimeMs(full);
      if (nested.mtimeMs > newest.mtimeMs) newest = nested;
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      const mtimeMs = fs.statSync(full).mtimeMs;
      if (mtimeMs > newest.mtimeMs) newest = { mtimeMs, file: full };
    }
  }
  return newest;
}

function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
}

function collectImportedRuntimeNames(runtimeExports) {
  const imported = new Set();
  for (const name of fs.readdirSync(TESTS_DIR)) {
    if (name === 'gates.test.mjs') continue;
    if (!/\.(?:mjs|js)$/.test(name)) continue;
    const source = stripComments(fs.readFileSync(path.join(TESTS_DIR, name), 'utf8'));
    const importRe = /import\s*(?:type\s*)?\{([\s\S]*?)\}\s*from\s*['"][^'"]*dist\/esm\/index\.js['"]/g;
    for (const match of source.matchAll(importRe)) {
      for (const part of match[1].split(',')) {
        const token = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim();
        if (token) imported.add(token);
      }
    }
  }
  return new Set([...imported].filter((name) => runtimeExports.includes(name)));
}

// 2026-12-05 实测：102 个运行时导出，65 个被 tests/ 具名 import（63.73%）。
// 新增运行时导出必须带测试，否则这条会红。
const MIN_RUNTIME_EXPORT_COVERAGE = 65 / 102;

test('dist 新鲜度：dist/esm/index.js 不早于 src 下最新 .ts', () => {
  assert.ok(
    fs.existsSync(DIST_INDEX),
    '缺少 packages/core/dist/esm/index.js，请先运行 npm run build:core',
  );
  const distMtimeMs = fs.statSync(DIST_INDEX).mtimeMs;
  const newest = newestSourceMtimeMs(SRC_DIR);
  assert.ok(
    isDistFresh({ dist: distMtimeMs, src: newest.mtimeMs }),
    `dist 已过期：dist=${new Date(distMtimeMs).toISOString()}，` +
      `src 最新=${new Date(newest.mtimeMs).toISOString()}（${path.relative(CORE_DIR, newest.file)}）。` +
      '请先运行 npm run build:core。',
  );
});

test('反向夹具：src 比 dist 新时必须判定为不新鲜', () => {
  // 假 mtime 映射：src 比 dist 晚 1 秒，等价于「src 改了但 dist 没重建」。
  const stale = { dist: Date.parse('2026-12-05T00:00:00Z'), src: Date.parse('2026-12-05T00:00:01Z') };
  assert.equal(isDistFresh(stale), false);

  // 同一时刻视为新鲜，避免构建与源码写入落在同一毫秒时误报。
  const same = { dist: 1_800_000_000_000, src: 1_800_000_000_000 };
  assert.equal(isDistFresh(same), true);
});

test('门禁自检：每个测试文件都必须被测试入口点名', () => {
  const rootScript = String(JSON.parse(fs.readFileSync(ROOT_PKG, 'utf8')).scripts?.test ?? '');
  const coreScript = String(JSON.parse(fs.readFileSync(CORE_PKG, 'utf8')).scripts?.test ?? '');

  const coreNames = fs.readdirSync(TESTS_DIR).filter((name) => name.endsWith('.test.mjs')).sort();
  const serverNames = fs.readdirSync(SERVER_DIR).filter((name) => name.endsWith('.test.mjs')).sort();

  // 6 个 core 测试 + 1 个 server 测试；数量低于 7 说明有测试文件被误删或改名
  assert.ok(
    coreNames.length + serverNames.length >= 7,
    `测试文件数量异常：core=${coreNames.join(', ')} server=${serverNames.join(', ')}`,
  );

  const rootMissing = findUnlistedTestFiles(rootScript, [
    ...coreNames.map((name) => `packages/core/tests/${name}`),
    ...serverNames.map((name) => `server/${name}`),
  ]);
  assert.deepEqual(rootMissing, [], `这些测试文件没接进根 npm test，等于不在门禁里：${rootMissing.join(', ')}`);

  const coreMissing = findUnlistedTestFiles(coreScript, coreNames.map((name) => `tests/${name}`));
  assert.deepEqual(coreMissing, [], `这些测试文件没接进 core 工作区的 test：${coreMissing.join(', ')}`);
});

test('反向夹具：漏接的测试文件必须被判定出来', () => {
  const script = 'npm run build:core && node --test packages/core/tests/core.test.mjs server/server.test.mjs';

  // 全部点名 → 空
  assert.deepEqual(
    findUnlistedTestFiles(script, ['packages/core/tests/core.test.mjs', 'server/server.test.mjs']),
    [],
  );

  // 多出一个没点名的文件 → 必须被抓出来
  assert.deepEqual(
    findUnlistedTestFiles(script, [
      'packages/core/tests/core.test.mjs',
      'packages/core/tests/idiom-id-migration.test.mjs',
      'server/server.test.mjs',
    ]),
    ['packages/core/tests/idiom-id-migration.test.mjs'],
  );
});

test('导出棘轮：运行时导出被 tests/ 具名 import 的比例不低于基线', () => {
  const runtimeExports = Object.keys(core).filter((name) => name !== 'default').sort();
  assert.ok(runtimeExports.length > 0, 'dist 没有运行时导出，请检查构建产物');

  const imported = collectImportedRuntimeNames(runtimeExports);
  const covered = runtimeExports.filter((name) => imported.has(name));
  const ratio = covered.length / runtimeExports.length;
  const uncovered = runtimeExports.filter((name) => !imported.has(name));

  assert.ok(
    ratio >= MIN_RUNTIME_EXPORT_COVERAGE,
    `运行时导出覆盖率 ${covered.length}/${runtimeExports.length} = ${(ratio * 100).toFixed(2)}%，` +
      `低于基线 ${(MIN_RUNTIME_EXPORT_COVERAGE * 100).toFixed(2)}%。` +
      `新增运行时导出必须带测试；未覆盖：${uncovered.join(', ')}`,
  );
});
