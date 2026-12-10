import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildQuadrantRescueBatch,
  classifyMistakeQuadrant,
  computeForgettingForecast,
  computeIntervalForRetention,
  computeMistakeQuadrants,
  computeUniversalRescueQueue,
  normalizeDesiredRetention,
  scheduleFsrsCardPro,
} from '../dist/esm/index.js';

const NOW = Date.UTC(2026, 11, 10, 12, 0, 0);
const DAY = 86_400_000;

test('v0.2.0 Wave 1：目标留存率反解间隔严格单调递减（95% < 90% < 85%）', () => {
  assert.equal(normalizeDesiredRetention(0.84), 0.85);
  assert.equal(normalizeDesiredRetention(0.9), 0.9);
  assert.equal(normalizeDesiredRetention(0.96), 0.95);

  const i85 = computeIntervalForRetention(10, 0.85);
  const i90 = computeIntervalForRetention(10, 0.9);
  const i95 = computeIntervalForRetention(10, 0.95);
  assert.ok(i95 < i90 && i90 < i85, `期望 i95(${i95}) < i90(${i90}) < i85(${i85})`);

  const card95 = scheduleFsrsCardPro(null, 3, NOW, 'c_95', 0.95);
  const card85 = scheduleFsrsCardPro(null, 3, NOW, 'c_85', 0.85);
  assert.ok(card95.dueAt < card85.dueAt, '高目标留存率到期时间应更早');
});

test('v0.2.0 Wave 1：全域 7 类学习资产抢救队列支持全量聚合与分类筛选', () => {
  const payload = {
    mistakes: [
      {
        id: 'm_due',
        timestamp: NOW - 4 * DAY,
        category: 'data_analysis',
        subType: 'base_period',
        subTypeLabel: '基期量',
        prompt: '基期求值题',
        userAnswer: '100',
        expectedAnswer: '110',
        formula: 'A/(1+r)',
        explanation: '注意正负号',
        mastered: false,
        nextReviewAt: NOW - DAY,
      },
    ],
    customIdioms: [
      {
        id: 'cu_1',
        groupIndex: 0,
        groupTitle: '个人词条',
        subGroup: '自定义',
        word: '久久为功',
        explanation: '持之以恒推进落实',
        isCustom: true,
        createdAt: NOW - 3 * DAY,
      },
    ],
    idiomProgress: {
      idiom_1: {
        idiomId: 'idiom_1',
        level: 1,
        nextReviewAt: NOW - DAY,
        seenCount: 2,
        correctCount: 1,
        wrongCount: 1,
        streak: 0,
        lastSeenAt: NOW - 3 * DAY,
      },
    },
    theoryProgress: {
      th_01: {
        cardId: 'th_01',
        readCount: 1,
        lastReadAt: NOW - 2 * DAY,
        quizPassed: false,
        nextReviewAt: NOW - DAY,
      },
    },
    shenlunSavedIds: ['ft_01'],
  };

  const options = {
    limit: 20,
    commonSenseCards: [{ id: 'cs_tl_01', category: '历史', title: '商鞅变法', subtitle: '前356年', keyPoint: '废井田开阡陌' }],
    shenlunTerms: [{ id: 'ft_01', spoken: '老百姓很满意', formal: '群众获得感持续增强', domain: '民生' }],
    lectureWeakTopics: [{ id: 'mk_01', title: '马克专题一', partTitle: '总论', summary: '高频核心词' }],
    fsrsStates: {},
  };

  const all = computeUniversalRescueQueue(
    { ...payload, fsrsStates: { 'cs_card:cs_tl_01': { cardId: 'cs_card:cs_tl_01', stability: 1, difficulty: 5, reps: 1, lapses: 0, lastReviewAt: NOW - 2 * DAY, dueAt: NOW } } },
    NOW,
    options
  );
  const kinds = new Set(all.map((x) => x.kind));
  assert.ok(kinds.has('mistake'));
  assert.ok(kinds.has('custom_idiom'));
  assert.ok(kinds.has('shenlun_term'));
  assert.ok(kinds.has('lecture_weak'));
  assert.ok(kinds.has('common_sense_card'));

  const onlyShenlun = computeUniversalRescueQueue(payload, NOW, { ...options, filterKind: 'shenlun_term' });
  assert.equal(onlyShenlun.length, 1);
  assert.equal(onlyShenlun[0].kind, 'shenlun_term');
  assert.throws(() => computeUniversalRescueQueue(payload, NOW, { limit: -1 }), /整数/);
});

test('v0.2.0 Wave 1：未来 14 天遗忘负荷预测与错题四象限诊断聚类', () => {
  const mistakes = [
    {
      id: 'm1',
      timestamp: NOW - 5 * DAY,
      category: 'verbal',
      subType: 'idiom_context',
      subTypeLabel: '逻辑填空',
      prompt: '紧急红区题',
      userAnswer: 'A',
      expectedAnswer: 'B',
      formula: '转折关系',
      explanation: '解析',
      mastered: false,
      nextReviewAt: NOW - DAY,
      questionSnapshot: {
        id: 'q1',
        category: 'verbal',
        subType: 'idiom_context',
        subTypeLabel: '逻辑填空',
        prompt: '题干1',
        answerType: 'choice',
        expectedValue: 'op1',
        options: [{ id: 'op1', label: '甲' }, { id: 'op2', label: '乙' }],
        formula: '转折',
        explanation: '解析',
      },
    },
    {
      id: 'm2',
      timestamp: NOW - 2 * DAY,
      category: 'judgment',
      subType: 'logic_reasoning',
      subTypeLabel: '逻辑判断',
      prompt: '顽固多次错题',
      userAnswer: 'A',
      expectedAnswer: 'C',
      formula: '削弱',
      explanation: '解析',
      mastered: false,
      reviewCount: 3,
      nextReviewAt: NOW + 3 * DAY,
    },
    {
      id: 'm3',
      timestamp: NOW - 0.1 * DAY,
      category: 'data_analysis',
      subType: 'base_period',
      subTypeLabel: '基期',
      prompt: '粗心或蒙对题',
      userAnswer: '10',
      expectedAnswer: '100',
      formula: 'A/(1+r)',
      explanation: '解析',
      mastered: false,
      uncertain: true,
      causeTag: '看错时间/单位',
      nextReviewAt: NOW + 4 * DAY,
    },
  ];

  assert.equal(classifyMistakeQuadrant(mistakes[0], undefined, NOW), 'urgent_rescue');
  assert.equal(classifyMistakeQuadrant(mistakes[1], undefined, NOW), 'stubborn');
  assert.equal(classifyMistakeQuadrant(mistakes[2], undefined, NOW), 'careless');

  const quadrants = computeMistakeQuadrants(mistakes, {}, NOW);
  assert.equal(quadrants.find((q) => q.id === 'urgent_rescue')?.count, 1);
  assert.equal(quadrants.find((q) => q.id === 'stubborn')?.count, 1);
  assert.equal(quadrants.find((q) => q.id === 'careless')?.count, 1);

  const batch = buildQuadrantRescueBatch(mistakes, {}, 'urgent_rescue', 5, NOW);
  assert.equal(batch.mistakeIds.length, 1);
  assert.equal(batch.questions.length, 1);
  assert.throws(() => buildQuadrantRescueBatch(mistakes, {}, 'urgent_rescue', 1.5, NOW), /整数/);

  const forecast = computeForgettingForecast({ mistakes }, NOW, 14);
  assert.equal(forecast.days, 14);
  assert.equal(forecast.dailyForecast.length, 14);
  assert.ok(forecast.totalTracked >= 3);
  assert.ok(forecast.suggestedDailyQuota >= 5);
});
