import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildKnowledgeLinksForMistake,
  buildSmartRadioChannels,
  computeExamTimeSavingsLedger,
  createEmptyPayload,
  deriveAutoFsrsRating,
  mergeAuxiliaryState,
  mergeSyncPayloads,
  parseSharedTextToCard,
  sanitizeImportedPayload,
} from '../dist/esm/index.js';

const DAY_MS = 86_400_000;

test('deriveAutoFsrsRating: 区分秒杀、稳健与伪掌握降级', () => {
  const wrong = deriveAutoFsrsRating({ correct: false, elapsedSec: 3, elimClicks: 0 });
  assert.equal(wrong.rating, 1);
  assert.equal(wrong.pseudoMastered, false);

  const flash = deriveAutoFsrsRating({ correct: true, elapsedSec: 4, elimClicks: 0 });
  assert.equal(flash.rating, 4);
  assert.equal(flash.tier, 'flash');
  assert.equal(flash.pseudoMastered, false);

  const steady = deriveAutoFsrsRating({ correct: true, elapsedSec: 10, elimClicks: 1 });
  assert.equal(steady.rating, 3);
  assert.equal(steady.tier, 'steady');
  assert.equal(steady.pseudoMastered, false);

  const slowRight = deriveAutoFsrsRating({ correct: true, elapsedSec: 18, elimClicks: 0 });
  assert.equal(slowRight.rating, 2);
  assert.equal(slowRight.tier, 'hesitant');
  assert.equal(slowRight.pseudoMastered, true);

  const hesitantClicks = deriveAutoFsrsRating({ correct: true, elapsedSec: 7, elimClicks: 2 });
  assert.equal(hesitantClicks.rating, 2);
  assert.equal(hesitantClicks.pseudoMastered, true);
});

test('computeExamTimeSavingsLedger: 客观计算近7日提速折算与短板', () => {
  const now = Date.UTC(2026, 11, 11, 12, 0, 0);
  const records = [
    {
      id: 'rec_prev',
      timestamp: now - 10 * DAY_MS,
      category: 'data_analysis',
      subType: 'base_period',
      subTypeLabel: '基期计算',
      totalCount: 10,
      correctCount: 7,
      durationMs: 120_000, // 12s/题
    },
    {
      id: 'rec_recent',
      timestamp: now - 2 * DAY_MS,
      category: 'data_analysis',
      subType: 'base_period',
      subTypeLabel: '基期计算',
      totalCount: 10,
      correctCount: 9,
      durationMs: 80_000, // 8s/题
    },
  ];
  const mistakes = [
    {
      id: 'm1',
      timestamp: now - DAY_MS,
      category: 'idioms',
      subType: 'idiom_context',
      subTypeLabel: '逻辑填空',
      prompt: '画饼充饥与望梅止渴',
      userAnswer: '望梅止渴',
      expectedAnswer: '画饼充饥',
      formula: '空想 vs 慰藉',
      explanation: '辨析',
      mastered: false,
      uncertain: true,
    },
    {
      id: 'm2',
      timestamp: now - DAY_MS,
      category: 'judgment',
      subType: 'logic_basic',
      subTypeLabel: '逻辑判断',
      prompt: '逆否命题',
      userAnswer: 'A',
      expectedAnswer: 'B',
      formula: '否后推否前',
      explanation: '解析',
      mastered: true,
    },
  ];
  const fsrsStates = {
    'micro:x1': {
      cardId: 'micro:x1',
      stability: 1.2,
      difficulty: 5.6,
      reps: 1,
      lapses: 0,
      lastReviewAt: now - 3600_000,
      dueAt: now + DAY_MS,
    },
  };

  const ledger = computeExamTimeSavingsLedger(records, mistakes, fsrsStates, now);
  assert.equal(ledger.recent7dCount, 10);
  assert.equal(ledger.prevAvgSec, 12);
  assert.equal(ledger.recentAvgSec, 8);
  assert.equal(ledger.savedSecPerQuestion, 4);
  assert.equal(ledger.projectedExamMinutesSaved, 8.7);
  assert.equal(ledger.masteredCount, 1);
  assert.equal(ledger.activeMistakeCount, 1);
  assert.equal(ledger.pseudoMasteredCount, 2);
  assert.equal(ledger.topWeaknesses[0].category, 'idioms');
});

test('parseSharedTextToCard & buildKnowledgeLinksForMistake: 识别结构并生成跨模块链接', () => {
  const sampleIdioms = [
    {
      id: 'id_1',
      word: '相辅相成',
      explanation: '两件事物互相配合，互相辅助，缺一不可。',
      distinction: '相辅相成强调缺一不可；相得益彰强调结合后更好。',
      exampleSentence: '制度约束与激励机制应当相辅相成。',
    },
  ];

  const matched = parseSharedTextToCard('相辅相成：重点记搭配语境', sampleIdioms);
  assert.equal(matched.word, '相辅相成');
  assert.equal(matched.matchedIdiomId, 'id_1');
  assert.ok(matched.explanation.includes('词典：两件事物互相配合'));

  const vsParsed = parseSharedTextToCard('遏制 vs 抑制：对象不同', []);
  assert.equal(vsParsed.word, '遏制 vs 抑制');
  assert.equal(vsParsed.distinction, '对象不同');

  const links = buildKnowledgeLinksForMistake({
    id: 'm_verbal',
    timestamp: Date.now(),
    category: 'idioms',
    subType: 'idiom_context',
    subTypeLabel: '逻辑填空',
    prompt: '填入最恰当的一项',
    userAnswer: 'A',
    expectedAnswer: '相辅相成',
    formula: '配合',
    explanation: '解析',
    mastered: false,
  });
  assert.ok(links.some((l) => l.kind === 'idiom_search' && l.query === '相辅相成'));
  assert.ok(links.some((l) => l.kind === 'micro_drill'));
  assert.ok(links.some((l) => l.kind === 'radio'));
});

test('buildSmartRadioChannels: 离线生成 6 个公考磨耳朵电台频道（含私人笔记台与法条公式台）', () => {
  const payload = createEmptyPayload();
  payload.mistakes.push({
    id: 'm1',
    timestamp: Date.now(),
    category: 'theory',
    subType: 'theory_combo',
    subTypeLabel: '政治组合',
    prompt: '关于实事求是的理解',
    userAnswer: 'A',
    expectedAnswer: 'B',
    formula: '思想路线',
    explanation: '详解',
    mastered: false,
  });
  const channels = buildSmartRadioChannels(payload, {
    confusablePairs: [{ id: 'p1', words: ['制定', '制订'], diff: '正式颁布 vs 草拟' }],
    redBlueCards: [{ id: 'rb1', statement: '实践是检验真理的唯一标准', verdict: true, correction: '准确' }],
    shenlunTerms: [{ id: 'sl1', spoken: '老百姓办事不用跑很多趟', formal: '最多跑一次' }],
  });
  assert.equal(channels.length, 8);
  assert.equal(channels[0].items.length, 1);
  assert.equal(channels[1].items.length, 1);
  assert.equal(channels[2].items.length, 1);
  assert.equal(channels[3].items.length, 1);
  assert.equal(channels[4].id, 'personal_notes');
});

test('auxiliaryState: 合并、导入校验与 resetAt 清空水位保护', () => {
  const now = Date.now() - 10_000;
  const local = createEmptyPayload();
  local.auxiliaryState = {
    shenlunFormatPassedIds: ['fb_01'],
    shenlunWorkshopDrafts: { sl_01: '草稿一' },
    lectureBookmarks: ['mk_01'],
    drillPrefs: { fastFlow: true, readingDensity: 'compact' },
    updatedAt: now - 1000,
  };
  const remote = createEmptyPayload();
  remote.auxiliaryState = {
    shenlunFormatPassedIds: ['fb_02'],
    shenlunWorkshopDrafts: { sl_01: '新版草稿一', sl_02: '草稿二' },
    lectureWeakIds: ['mk_09'],
    drillPrefs: { oledBlack: true, readingDensity: 'large' },
    updatedAt: now,
  };

  const merged = mergeSyncPayloads(local, remote);
  assert.deepEqual(merged.auxiliaryState?.shenlunFormatPassedIds?.sort(), ['fb_01', 'fb_02']);
  assert.equal(merged.auxiliaryState?.shenlunWorkshopDrafts?.sl_01, '新版草稿一');
  assert.equal(merged.auxiliaryState?.shenlunWorkshopDrafts?.sl_02, '草稿二');
  assert.deepEqual(merged.auxiliaryState?.lectureBookmarks, ['mk_01']);
  assert.deepEqual(merged.auxiliaryState?.lectureWeakIds, ['mk_09']);
  assert.equal(merged.auxiliaryState?.drillPrefs?.fastFlow, true);
  assert.equal(merged.auxiliaryState?.drillPrefs?.readingDensity, 'large');
  assert.equal(merged.auxiliaryState?.drillPrefs?.oledBlack, true);

  // resetAt 水位高于 remote.auxiliaryState.updatedAt 时，清空前的旧 auxiliaryState 不复活
  const clearedLocal = createEmptyPayload();
  clearedLocal.resetAt = now + 5000;
  const afterClear = mergeSyncPayloads(clearedLocal, remote);
  assert.equal(afterClear.auxiliaryState, undefined);

  // 原型污染与恶意字段清洗
  const sanitized = sanitizeImportedPayload({
    auxiliaryState: {
      shenlunFormatPassedIds: ['fb_01', '', 123],
      shenlunWorkshopDrafts: { ok: '有效文本', empty: '   ' },
      drillPrefs: { readingDensity: 'invalid', oledBlack: true },
      updatedAt: 12345,
    },
  });
  assert.deepEqual(sanitized?.auxiliaryState?.shenlunFormatPassedIds, ['fb_01']);
  assert.deepEqual(sanitized?.auxiliaryState?.shenlunWorkshopDrafts, { ok: '有效文本' });
  assert.equal(sanitized?.auxiliaryState?.drillPrefs?.readingDensity, undefined);
  assert.equal(sanitized?.auxiliaryState?.drillPrefs?.oledBlack, true);

  const directMerged = mergeAuxiliaryState(
    { cheatsheetPins: ['p1'], updatedAt: 10 },
    { cheatsheetPins: ['p2'], updatedAt: 20 }
  );
  assert.deepEqual(directMerged?.cheatsheetPins?.sort(), ['p1', 'p2']);
});
