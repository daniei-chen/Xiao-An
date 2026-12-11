import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ARGUMENT_PK_MICRO_DRILLS,
  DATA_MENTAL_JUDGE_DRILLS,
  LOGIC_TRANSLATION_MICRO_DRILLS,
  SHENLUN_SUBHEADING_DRILLS,
  buildArgumentPkMicroBatch,
  buildDataMentalJudgeBatch,
  buildFragmentMixBatch,
  buildLogicTranslationMicroBatch,
  buildPersonalConfusionCards,
  buildShenlunSubheadingBatch,
  classifyReactionLog,
  recommendTargetedMicroDrill,
  summarizeReactionDistribution,
} from '../dist/esm/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const LETTER_LEAK_RE = /(?:选|答案为|正确选项为)\s*[ABCD]|(?:^|[\s，。（])[ABCD]项/;
const BANNED_WORD_RE = /挖空|言语逻辑/;

function assertBankIntegrity(items, expectedOptionLen, label) {
  const ids = new Set();
  for (const d of items) {
    assert.ok(d.id && !ids.has(d.id), `${label} id 重复或为空: ${d.id}`);
    ids.add(d.id);
    assert.equal(d.options.length, expectedOptionLen, `${label} (${d.id}) 选项个数错误`);
    assert.equal(new Set(d.options).size, expectedOptionLen, `${label} (${d.id}) 选项存在重复`);
    assert.ok(Number.isInteger(d.answerIndex) && d.answerIndex >= 0 && d.answerIndex < expectedOptionLen);
    assert.ok(d.oneLineVerdict && d.explanation);
    const fullText = `${d.prompt} ${d.oneLineVerdict} ${d.explanation} ${d.options.join(' ')}`;
    assert.equal(LETTER_LEAK_RE.test(fullText), false, `${label} (${d.id}) 存在字母指代泄露`);
    assert.equal(BANNED_WORD_RE.test(fullText), false, `${label} (${d.id}) 含有禁用词`);
  }
}

test('v0.4.0 四大高失分细颗粒题库（138 题）结构、互异选项、禁字与数量边界完备', () => {
  assert.ok(LOGIC_TRANSLATION_MICRO_DRILLS.length >= 40);
  assert.ok(ARGUMENT_PK_MICRO_DRILLS.length >= 36);
  assert.ok(DATA_MENTAL_JUDGE_DRILLS.length >= 32);
  assert.ok(SHENLUN_SUBHEADING_DRILLS.length >= 30);

  assertBankIntegrity(LOGIC_TRANSLATION_MICRO_DRILLS, 4, '逻辑翻译 3 秒换算');
  assertBankIntegrity(ARGUMENT_PK_MICRO_DRILLS, 2, '削弱加强力度 PK');
  assertBankIntegrity(DATA_MENTAL_JUDGE_DRILLS, 4, '资料不动笔 10 秒速判');
  assertBankIntegrity(SHENLUN_SUBHEADING_DRILLS, 3, '申论提炼小标题');

  for (const builder of [
    buildLogicTranslationMicroBatch,
    buildArgumentPkMicroBatch,
    buildDataMentalJudgeBatch,
    buildShenlunSubheadingBatch,
  ]) {
    assert.deepEqual(builder('all', 0), []);
    assert.equal(builder('all', 6).length, 6);
    assert.throws(() => builder('all', -1));
    assert.throws(() => builder('all', 1.5));
    assert.throws(() => builder('all', Number.NaN));
  }
});

test('v0.4.0 碎片混刷兼容 13 类子题库，错题对症路由器覆盖论证与申论', () => {
  const mix = buildFragmentMixBatch(13);
  assert.equal(mix.length, 13);
  const sources = new Set(mix.map((m) => m.sourceModule));
  assert.ok(sources.size >= 7, `expected >= 7 distinct sourceModules, got ${sources.size}`);

  const logicRec = recommendTargetedMicroDrill([
    {
      id: 'm1',
      timestamp: Date.now(),
      category: 'judgment',
      subType: 'logic_translation_rule',
      subTypeLabel: '翻译推理',
      prompt: 'test',
      userAnswer: 'A',
      expectedAnswer: 'B',
      formula: 'f',
      explanation: 'e',
      mastered: false,
    },
  ], 5);
  assert.equal(logicRec.targetKey, 'logic_translation');

  const shenlunRec = recommendTargetedMicroDrill([
    {
      id: 'm2',
      timestamp: Date.now(),
      category: 'shenlun',
      subType: 'shenlun_subheading',
      subTypeLabel: '申论小标题',
      prompt: 'test',
      userAnswer: 'A',
      expectedAnswer: 'B',
      formula: 'f',
      explanation: 'e',
      mastered: false,
    },
  ], 5);
  assert.equal(shenlunRec.targetKey, 'shenlun_subheading');
});

test('v0.4.0 反应耗时分级、伪掌握捕获与个人高频错因闪卡本聚合', () => {
  assert.deepEqual(classifyReactionLog({ correct: true, elapsedSec: 7, elimClicks: 0 }), {
    tier: 'flash',
    pseudoMastered: false,
  });
  assert.deepEqual(classifyReactionLog({ correct: true, elapsedSec: 16, elimClicks: 1 }), {
    tier: 'steady',
    pseudoMastered: false,
  });
  // Slow correct (> 20s) or >= 2 elim clicks while correct => pseudoMastered
  assert.deepEqual(classifyReactionLog({ correct: true, elapsedSec: 25, elimClicks: 0 }), {
    tier: 'hesitant',
    pseudoMastered: true,
  });
  assert.deepEqual(classifyReactionLog({ correct: true, elapsedSec: 9, elimClicks: 2 }), {
    tier: 'flash',
    pseudoMastered: true,
  });
  // Wrong answers NEVER trigger pseudoMastered (they belong in mistakes!)
  assert.deepEqual(classifyReactionLog({ correct: false, elapsedSec: 35, elimClicks: 3 }), {
    tier: 'hesitant',
    pseudoMastered: false,
  });

  const dist = summarizeReactionDistribution([
    { correct: true, elapsedSec: 6, elimClicks: 0 },
    { correct: true, elapsedSec: 15, elimClicks: 2 },
    { correct: false, elapsedSec: 26, elimClicks: 1 },
  ]);
  assert.equal(dist.total, 3);
  assert.equal(dist.flashCount, 1);
  assert.equal(dist.steadyCount, 1);
  assert.equal(dist.hesitantCount, 1);
  assert.equal(dist.pseudoMasteredCount, 1);
  assert.equal(dist.avgSec, 15.7);

  const cards = buildPersonalConfusionCards([
    {
      id: 'x1',
      timestamp: 1000,
      category: 'idioms',
      subType: 'ctx',
      subTypeLabel: '逻辑填空',
      prompt: '画蛇添足错题',
      userAnswer: '多余',
      expectedAnswer: '画蛇添足',
      formula: '多此一举',
      explanation: '解析1',
      mastered: false,
    },
    {
      id: 'x2',
      timestamp: 2000,
      category: 'idioms',
      subType: 'ctx',
      subTypeLabel: '逻辑填空',
      prompt: '画蛇添足错题2',
      userAnswer: '弄巧成拙',
      expectedAnswer: '画蛇添足',
      formula: '多此一举',
      explanation: '解析2',
      mastered: false,
    },
    {
      id: 'x3',
      timestamp: 3000,
      category: 'data_analysis',
      subType: 'da',
      subTypeLabel: '资料分析',
      prompt: '已掌握题',
      userAnswer: '10%',
      expectedAnswer: '12%',
      formula: '现期/(1+r)',
      explanation: '解析3',
      mastered: true,
    },
    {
      id: 'x4',
      timestamp: 4000,
      category: 'judgment',
      subType: 'logic',
      subTypeLabel: '翻译推理',
      prompt: '除非否则错题',
      userAnswer: 'A→B',
      expectedAnswer: '¬B→A',
      formula: '否后推前',
      explanation: '解析4',
      mastered: false,
    },
  ]);

  assert.equal(cards.length, 2);
  assert.equal(cards[0].repeatCount, 2);
  assert.ok(cards[0].back.includes('画蛇添足'));
  assert.equal(cards[1].repeatCount, 1);
  assert.ok(cards.every((c) => !c.front.includes('已掌握题')));

  assert.deepEqual(buildPersonalConfusionCards([], 0), []);
  assert.throws(() => buildPersonalConfusionCards([], -1));
  assert.throws(() => buildPersonalConfusionCards([], 1.2));
});

test('searchIndex.generated.json 扩至 >= 12,950 条且覆盖 v0.4.0 四大微专练', () => {
  const indexPath = path.join(REPO_ROOT, 'apps', 'web', 'src', 'data', 'searchIndex.generated.json');
  const parsed = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  assert.ok(Array.isArray(parsed.entries));
  assert.ok(parsed.entries.length >= 12950, `expected >= 12950 entries, got ${parsed.entries.length}`);

  const badges = parsed.entries.map((e) => String(e.b || ''));
  for (const required of ['逻辑翻译', '力度 PK', '不动笔速判', '申论小标题']) {
    assert.ok(badges.some((b) => b.includes(required)), `missing badge "${required}" in searchIndex`);
  }
});
