import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { MARK_LECTURE_PARTS, SHENLUN_WORKSHOP_ITEMS } from '../dist/esm/index.js';
import {
  OFFLINE_GROUP_ORDER,
  buildOfflineManifest,
  classifyOfflineAsset,
} from '../../../scripts/gen-offline-manifest.mjs';

const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_DIR = path.resolve(TESTS_DIR, '..', '..', '..');

const GLOBAL_SEARCH_PATH = path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'GlobalSearchModal.tsx');
const IDIOM_PAGE_PATH = path.join(REPO_DIR, 'apps', 'web', 'src', 'pages', 'IdiomStudyPage.tsx');
const CONFUSABLE_VIEW_PATH = path.join(REPO_DIR, 'apps', 'web', 'src', 'pages', 'verbal', 'VerbalConfusableView.tsx');
const SEARCH_INDEX_PATH = path.join(REPO_DIR, 'apps', 'web', 'src', 'data', 'searchIndex.generated.json');
const VERBAL_LINK_PATH = path.join(REPO_DIR, 'apps', 'web', 'src', 'data', 'verbalLinkIndex.generated.json');
const VERSION_GEN_PATH = path.join(REPO_DIR, 'apps', 'web', 'src', 'utils', 'version.generated.ts');
const SW_PATH = path.join(REPO_DIR, 'apps', 'web', 'public', 'sw.js');
const THEME_CSS_PATH = path.join(REPO_DIR, 'apps', 'web', 'src', 'styles', 'theme.css');

/**
 * 纯判定函数：检测源码中是否从 `@xingce/core` 运行时静态引入了禁止的题库符号或任意非 type import。
 */
export function findForbiddenCoreImports(source, forbiddenSymbols, { forbidAllRuntimeCore = false } = {}) {
  const hits = [];
  const importRe = /import\s+(type\s+)?\{([^}]*)\}\s+from\s+['"]@xingce\/core['"]/g;
  for (const match of source.matchAll(importRe)) {
    const isTypeOnly = Boolean(match[1]);
    if (isTypeOnly) continue;
    const names = match[2]
      .split(',')
      .map((s) => s.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim())
      .filter(Boolean);
    if (forbidAllRuntimeCore && names.length > 0) {
      hits.push(...names);
      continue;
    }
    for (const name of names) {
      if (forbiddenSymbols.includes(name)) {
        hits.push(name);
      }
    }
  }
  return hits;
}

test('v0.30 包1.1：离线预编译搜索索引新鲜、格式正确且覆盖 55 专题讲义与 35 题申论工坊', () => {
  assert.ok(fs.existsSync(SEARCH_INDEX_PATH), '缺少 searchIndex.generated.json');
  assert.ok(fs.existsSync(VERBAL_LINK_PATH), '缺少 verbalLinkIndex.generated.json');

  const searchPayload = JSON.parse(fs.readFileSync(SEARCH_INDEX_PATH, 'utf8'));
  assert.equal(searchPayload.version, 1);
  assert.equal(searchPayload.total, searchPayload.entries.length);

  const lectureTopicIds = new Set(MARK_LECTURE_PARTS.flatMap((p) => p.topics.map((t) => t.id)));
  const indexedLectures = searchPayload.entries.filter((e) => e.k.startsWith('ml_'));
  assert.equal(
    indexedLectures.length,
    lectureTopicIds.size,
    `讲义搜索索引条数 ${indexedLectures.length} 与 MARK_LECTURE_PARTS (${lectureTopicIds.size}) 不一致`
  );
  for (const entry of indexedLectures) {
    assert.equal(entry.a?.kind, 'route');
    assert.equal(entry.a?.route?.view, 'theory');
    assert.ok(lectureTopicIds.has(entry.a?.route?.initialLectureTopicId));
  }

  const workshopIds = new Set(SHENLUN_WORKSHOP_ITEMS.map((i) => i.id));
  const indexedWorkshop = searchPayload.entries.filter((e) => e.k.startsWith('slw_'));
  assert.equal(indexedWorkshop.length, workshopIds.size);
  for (const entry of indexedWorkshop) {
    assert.equal(entry.a?.kind, 'route');
    assert.equal(entry.a?.route?.view, 'shenlun');
    assert.equal(entry.a?.route?.initialTab, 'workshop');
    assert.ok(workshopIds.has(entry.a?.route?.initialWorkshopId));
  }

  // 验证 CLI --check 脚本一致性（内部自带新鲜度判定）
  const out = execFileSync(
    process.execPath,
    [path.join(REPO_DIR, 'scripts', 'build-search-index.mjs'), '--check'],
    { encoding: 'utf8' }
  );
  assert.match(out, /索引一致/);
});

test('v0.30 包1.1/1.2：GlobalSearchModal、IdiomStudyPage 与 VerbalConfusableView 不得静态引入重题库', () => {
  const searchSrc = fs.readFileSync(GLOBAL_SEARCH_PATH, 'utf8');
  assert.deepEqual(
    findForbiddenCoreImports(searchSrc, [], { forbidAllRuntimeCore: true }),
    [],
    'GlobalSearchModal.tsx 不应运行时静态 import @xingce/core'
  );

  const idiomSrc = fs.readFileSync(IDIOM_PAGE_PATH, 'utf8');
  assert.deepEqual(
    findForbiddenCoreImports(idiomSrc, [
      'IDIOM_CONTEXT_DRILLS',
      'CONFUSABLE_WORD_PAIRS',
      'READING_FRAGMENT_DRILLS',
      'VERBAL_SENTENCE_DRILLS',
      'buildConfusableQuizBatch',
      'buildVerbalSentenceBatch',
    ]),
    [],
    'IdiomStudyPage.tsx 不得静态 import 重型题库数组，应通过 CONTENT_STATS 与懒加载子模块解耦'
  );

  const confSrc = fs.readFileSync(CONFUSABLE_VIEW_PATH, 'utf8');
  assert.deepEqual(
    findForbiddenCoreImports(confSrc, ['IDIOM_CONTEXT_DRILLS']),
    [],
    'VerbalConfusableView.tsx 不得静态 import IDIOM_CONTEXT_DRILLS'
  );

  // 反向夹具：证明违规静态引入会被拦截
  const badSample = `
    import { IdiomEntry } from '@xingce/core';
    import { IDIOM_CONTEXT_DRILLS, CONFUSABLE_WORD_PAIRS } from '@xingce/core';
  `;
  const caught = findForbiddenCoreImports(badSample, ['IDIOM_CONTEXT_DRILLS', 'CONFUSABLE_WORD_PAIRS']);
  assert.deepEqual(caught, ['IDIOM_CONTEXT_DRILLS', 'CONFUSABLE_WORD_PAIRS']);
});

test('v0.30 包1.3：非首屏 CSS 已从 theme.css 拆离并随组件引入', () => {
  const themeCss = fs.readFileSync(THEME_CSS_PATH, 'utf8');
  assert.equal(themeCss.includes('.shenlun-grid-paper'), false, 'shenlun-grid 样式应已移出 theme.css');
  assert.equal(themeCss.includes('.launch-screen'), false, 'launch-screen 样式应已移出 theme.css');
  assert.equal(themeCss.includes('.idiom-flip-scene'), false, 'idiom-flip 样式应已移出 theme.css');
  assert.equal(themeCss.includes('.xiaoan-fx-wrap'), false, 'xiaoan-fx 样式应已移出 theme.css');
  assert.ok(themeCss.includes('.tile-pressable'), '公共 .tile-pressable 应保留在 theme.css');
  assert.ok(themeCss.includes('.profile-entry'), '我的列表 .profile-entry 应保留在 theme.css');

  for (const name of ['shenlun-grid.css', 'launch-screen.css', 'cognitive-fx.css', 'mascot-fx.css']) {
    const file = path.join(REPO_DIR, 'apps', 'web', 'src', 'styles', name);
    assert.ok(fs.existsSync(file), `缺少拆分后的样式文件 ${name}`);
  }
});

test('v0.30 包1.4：SW_CACHE_NAME 严格同步，且 gen-offline-manifest 正确分组与过滤', () => {
  const verTs = fs.readFileSync(VERSION_GEN_PATH, 'utf8');
  const swJs = fs.readFileSync(SW_PATH, 'utf8');
  const verMatch = verTs.match(/export const SW_CACHE_NAME = '([^']+)';/);
  const swMatch = swJs.match(/const CACHE_NAME = '([^']+)';/);
  assert.ok(verMatch && swMatch, 'version.generated.ts 与 sw.js 必须声明缓存桶常量');
  assert.equal(verMatch[1], swMatch[1], '前端 SW_CACHE_NAME 必须与 sw.js CACHE_NAME 完全一致');

  // 确认 8 个分类均能覆盖
  assert.equal(classifyOfflineAsset('index.html'), 'core');
  assert.equal(classifyOfflineAsset('assets/data-idioms-123.js'), 'verbal');
  assert.equal(classifyOfflineAsset('assets/data-judgment-123.js'), 'judgment');
  assert.equal(classifyOfflineAsset('assets/data-common-sense-123.js'), 'common_sense');
  assert.equal(classifyOfflineAsset('assets/data-mark-lecture-123.js'), 'theory');
  assert.equal(classifyOfflineAsset('assets/ShenlunPage-123.js'), 'shenlun');
  assert.equal(classifyOfflineAsset('assets/data-da-sets-123.js'), 'corpus');
  assert.equal(classifyOfflineAsset('assets/data-search-index-123.js'), 'search');

  const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'xiaoan-offline-manifest-'));
  try {
    fs.mkdirSync(path.join(tmpDist, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(tmpDist, 'index.html'), '<!doctype html>', 'utf8');
    fs.writeFileSync(path.join(tmpDist, 'sw.js'), '// skip me', 'utf8');
    fs.writeFileSync(path.join(tmpDist, 'offline-manifest.json'), '{}', 'utf8');
    fs.writeFileSync(path.join(tmpDist, 'assets', 'index-abc.js'), 'console.log(1)', 'utf8');
    fs.writeFileSync(path.join(tmpDist, 'assets', 'index-abc.js.map'), '{}', 'utf8');
    fs.writeFileSync(path.join(tmpDist, 'assets', 'data-idioms-xyz.js'), 'export const x=1;', 'utf8');
    fs.writeFileSync(path.join(tmpDist, 'assets', 'data-search-index-xyz.js'), '{"entries":[]}', 'utf8');

    const manifest = buildOfflineManifest({
      distDir: tmpDist,
      version: '0.0.30',
      versionCode: 36,
      cacheName: 'xiaoan-web-assets-v0.0.30-36',
    });

    assert.equal(manifest.totalFiles, 4, '应排除 sw.js、offline-manifest.json 和 .map');
    assert.equal(manifest.groups.length, OFFLINE_GROUP_ORDER.length);
    const allPaths = manifest.groups.flatMap((g) => g.files.map((f) => f.path));
    assert.equal(allPaths.includes('./sw.js'), false);
    assert.equal(allPaths.includes('./assets/index-abc.js.map'), false);
    assert.ok(allPaths.includes('./assets/data-idioms-xyz.js'));
    assert.ok(allPaths.includes('./assets/data-search-index-xyz.js'));
  } finally {
    fs.rmSync(tmpDist, { recursive: true, force: true });
  }
});
