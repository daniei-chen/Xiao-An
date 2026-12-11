import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildFragmentMixBatch,
  recommendTargetedMicroDrill,
} from '../dist/esm/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

function makeMistake(category, subType = '', subTypeLabel = '', mastered = false) {
  return {
    id: `m_${Math.random().toString(36).slice(2, 8)}`,
    timestamp: Date.now(),
    category,
    subType,
    subTypeLabel,
    prompt: 'test prompt',
    userAnswer: 'A',
    expectedAnswer: 'B',
    formula: 'test',
    explanation: 'test explanation',
    mastered,
  };
}

test('buildFragmentMixBatch(10) mixes >= 5 distinct modules with valid fields', () => {
  const items = buildFragmentMixBatch(10);
  assert.equal(items.length, 10);
  const modules = new Set(items.map((item) => item.sourceModule));
  assert.ok(modules.size >= 5, `expected >= 5 distinct sourceModules, got ${modules.size}`);
  for (const item of items) {
    assert.ok(typeof item.id === 'string' && item.id.length > 0);
    assert.ok(typeof item.prompt === 'string' && item.prompt.length > 0);
    assert.ok(Array.isArray(item.options) && item.options.length >= 2);
    assert.ok(Number.isInteger(item.answerIndex) && item.answerIndex >= 0 && item.answerIndex < item.options.length);
    assert.ok(typeof item.oneLineVerdict === 'string' && item.oneLineVerdict.length > 0);
    assert.ok(typeof item.detailExplanation === 'string' && item.detailExplanation.length > 0);
  }
});

test('buildFragmentMixBatch validates count boundary and rejects invalid counts', () => {
  assert.deepEqual(buildFragmentMixBatch(0), []);
  assert.throws(() => buildFragmentMixBatch(-1));
  assert.throws(() => buildFragmentMixBatch(1.5));
  assert.throws(() => buildFragmentMixBatch(Number.NaN));
});

test('recommendTargetedMicroDrill falls back cleanly when active mistakes are empty', () => {
  const emptyRec = recommendTargetedMicroDrill([], 8);
  assert.equal(emptyRec.targetKey, 'fragment_mix');
  assert.equal(emptyRec.mistakeCount, 0);
  assert.equal(emptyRec.items.length, 8);

  const allMasteredRec = recommendTargetedMicroDrill(
    [makeMistake('data_analysis', 'growth', '增长率', true)],
    6
  );
  assert.equal(allMasteredRec.targetKey, 'fragment_mix');
  assert.equal(allMasteredRec.mistakeCount, 0);
  assert.equal(allMasteredRec.items.length, 6);
});

test('recommendTargetedMicroDrill routes active mistakes accurately and excludes mastered items', () => {
  const cases = [
    { mistakes: [makeMistake('data_analysis', 'da_time', '资料')], expectedKey: 'data_pitfall' },
    { mistakes: [makeMistake('idioms', 'reading_main', '片段阅读主旨')], expectedKey: 'reading_struct' },
    { mistakes: [makeMistake('idioms', 'idiom_cloze', '逻辑填空')], expectedKey: 'verbal_nuance' },
    { mistakes: [makeMistake('judgment', 'graphic_stroke', '图推笔画')], expectedKey: 'graphic_feature' },
    { mistakes: [makeMistake('judgment', 'def_single', '定义判断')], expectedKey: 'def_component' },
    { mistakes: [makeMistake('judgment', 'analogy', '类比推理')], expectedKey: 'analogy_secondary' },
    { mistakes: [makeMistake('basic_calc', 'quant_work', '数量工程')], expectedKey: 'quant_eye' },
    { mistakes: [makeMistake('theory', 'redblue', '政治理论')], expectedKey: 'theory_diff' },
    { mistakes: [makeMistake('common_sense', 'history', '常识')], expectedKey: 'cs_diff' },
  ];

  for (const c of cases) {
    const rec = recommendTargetedMicroDrill(c.mistakes, 5);
    assert.equal(rec.targetKey, c.expectedKey);
    assert.equal(rec.mistakeCount, 1);
    assert.equal(rec.items.length, 5);
  }

  // 5 mastered data_analysis + 1 active theory -> must route to theory_diff with mistakeCount 1
  const mixed = [
    makeMistake('data_analysis', 'da1', '资料', true),
    makeMistake('data_analysis', 'da2', '资料', true),
    makeMistake('data_analysis', 'da3', '资料', true),
    makeMistake('data_analysis', 'da4', '资料', true),
    makeMistake('data_analysis', 'da5', '资料', true),
    makeMistake('theory', 'oneword', '政治', false),
  ];
  const filteredRec = recommendTargetedMicroDrill(mixed, 4);
  assert.equal(filteredRec.targetKey, 'theory_diff');
  assert.equal(filteredRec.mistakeCount, 1);
  assert.equal(filteredRec.items.length, 4);

  assert.throws(() => recommendTargetedMicroDrill([], -2));
  assert.throws(() => recommendTargetedMicroDrill([], 2.5));
});

test('searchIndex.generated.json indexes >= 12,800 entries including v0.3.0 micro-drills and format bugs', () => {
  const indexPath = path.join(REPO_ROOT, 'apps', 'web', 'src', 'data', 'searchIndex.generated.json');
  const raw = fs.readFileSync(indexPath, 'utf8');
  const parsed = JSON.parse(raw);
  assert.ok(Array.isArray(parsed.entries), 'entries must be an array');
  assert.ok(parsed.entries.length >= 12800, `expected >= 12800 search entries, got ${parsed.entries.length}`);

  const badges = parsed.entries.map((entry) => String(entry.b || ''));
  for (const requiredBadge of ['双词微差', '特征图 3 秒反应', '公文格式找茬', '一字之差']) {
    assert.ok(
      badges.some((b) => b.includes(requiredBadge)),
      `searchIndex.generated.json missing entries with badge "${requiredBadge}"`
    );
  }
});
