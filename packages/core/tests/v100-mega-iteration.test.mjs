import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  MEGA_DATA_PRECISION_DRILLS,
  MEGA_JUDGMENT_PRECISION_DRILLS,
  MEGA_POLITICS_LAW_DRILLS,
  MEGA_PRECISION_DRILLS,
  MEGA_VERBAL_PRECISION_DRILLS,
  buildCardSelfQuizBatch,
  buildMegaPrecisionBatch,
  buildReflexSprintPool,
  buildSmartRadioChannels,
  computeCauseTagSniperStats,
  computeDeckHealthSummary,
  computeSevenDayFsrsLoad,
  createEmptyPayload,
  findDuplicateMemoryCardGroups,
  mergeAuxiliaryState,
  mergeDuplicateMemoryCards,
  previewFsrsFourRatings,
  sanitizeImportedPayload,
} from '../dist/esm/index.js';

const NOW = Date.UTC(2026, 11, 12, 12, 0, 0);
const DAY_MS = 86_400_000;

test('v1.0.0 mega content: 160 precision drills (40x4) have unique IDs, distinct options, and shuffle-safe audits', () => {
  assert.equal(MEGA_VERBAL_PRECISION_DRILLS.length, 40);
  assert.equal(MEGA_DATA_PRECISION_DRILLS.length, 40);
  assert.equal(MEGA_JUDGMENT_PRECISION_DRILLS.length, 40);
  assert.equal(MEGA_POLITICS_LAW_DRILLS.length, 40);
  assert.equal(MEGA_PRECISION_DRILLS.length, 160);

  const ids = new Set();
  for (const d of MEGA_PRECISION_DRILLS) {
    assert.ok(d.id.startsWith('mvp_'), `bad id ${d.id}`);
    assert.equal(ids.has(d.id), false, `duplicate id ${d.id}`);
    ids.add(d.id);
    assert.equal(d.options.length, 4);
    assert.equal(new Set(d.options).size, 4, `${d.id} options must be distinct`);
    assert.ok(d.answerIndex >= 0 && d.answerIndex < 4, `${d.id} answerIndex out of range`);
    assert.equal(d.optionAudit.length, 4, `${d.id} optionAudit must have 4 entries`);
    for (const audit of d.optionAudit) {
      assert.ok(audit.trim().length > 2, `${d.id} empty audit`);
      assert.equal(/[A-D]项|选[A-D]/.test(audit), false, `${d.id} audit leaks option letter`);
    }
    assert.equal(/[A-D]项|选[A-D]/.test(d.detailExplanation), false, `${d.id} explanation leaks option letter`);
  }

  for (const bad of [-1, 1.5, Number.NaN]) {
    assert.throws(() => buildMegaPrecisionBatch('all', bad), /count 必须是/);
    assert.throws(() => buildReflexSprintPool(bad), /count 必须是/);
  }

  const before = MEGA_PRECISION_DRILLS.map((d) => ({ id: d.id, ans: d.options[d.answerIndex] }));
  const sample = buildMegaPrecisionBatch('data', 20);
  assert.equal(sample.length, 20);
  const byId = new Map(before.map((x) => [x.id, x.ans]));
  for (const q of sample) {
    assert.equal(q.options[q.answerIndex], byId.get(q.id), `${q.id} answer shifted after shuffle`);
    assert.equal(q.optionAudit.length, 4);
  }

  const sprintPool = buildReflexSprintPool(45);
  assert.equal(sprintPool.length, 45);
});

test('v1.0.0 mega engine: FSRS 4-rating preview, deck health, duplicate merge, card-to-quiz, cause sniper & 7-day forecast', () => {
  const previews = previewFsrsFourRatings(null, 0.9, NOW);
  assert.equal(previews.length, 4);
  assert.deepEqual(
    previews.map((p) => p.rating),
    [1, 2, 3, 4]
  );
  assert.ok(previews[3].intervalDays >= previews[2].intervalDays);

  const cards = [
    { id: 'c1', front: '两期比重差公式', back: '(A/B)*(a-b)/(1+a)', tag: '资料', deck: '资料公式', starred: true, createdAt: NOW - 5000, updatedAt: NOW - 5000 },
    { id: 'c2', front: '两期比重差公式！', back: '(A/B)×(a-b)/(1+a) 分母为现期', tag: '资料', deck: '资料公式', mnemonic: '先看a-b符号', createdAt: NOW - 2000, updatedAt: NOW - 2000 },
    { id: 'c3', front: '行政复议一般期限', back: '知道或应当知道之日起60日内', tag: '法律', deck: '高频法条', createdAt: NOW - 1000, updatedAt: NOW - 1000 },
    { id: 'c4', front: '民事一般诉讼时效', back: '3年（民法典）', tag: '法律', deck: '高频法条', createdAt: NOW - 1000, updatedAt: NOW - 1000 },
    { id: 'c5', front: '公务员警告处分期', back: '6个月，不得晋升职务职级', tag: '法律', deck: '高频法条', createdAt: NOW - 1000, updatedAt: NOW - 1000 },
  ];

  const dupGroups = findDuplicateMemoryCardGroups(cards);
  assert.equal(dupGroups.length, 1);
  const merged = mergeDuplicateMemoryCards(cards);
  assert.equal(merged.mergedCount, 1);
  assert.equal(merged.cards.length, 4);
  const keptFormula = merged.cards.find((c) => c.front.includes('两期比重差公式'));
  assert.equal(keptFormula?.starred, true);
  assert.equal(keptFormula?.mnemonic, '先看a-b符号');

  const fsrsStates = {
    [`cmem:${merged.cards[0].id}`]: {
      cardId: `cmem:${merged.cards[0].id}`,
      stability: 12,
      difficulty: 4,
      reps: 4,
      lapses: 0,
      lastReviewAt: NOW - DAY_MS,
      dueAt: NOW + 5 * DAY_MS,
    },
    'cmem:c3': {
      cardId: 'cmem:c3',
      stability: 3,
      difficulty: 5,
      reps: 2,
      lapses: 0,
      lastReviewAt: NOW - DAY_MS,
      dueAt: NOW + DAY_MS + 3600_000,
    },
  };

  const health = computeDeckHealthSummary(merged.cards, fsrsStates, NOW);
  assert.equal(health.length, 2);

  assert.throws(() => buildCardSelfQuizBatch(merged.cards, { limit: -1 }), /limit 必须是/);
  const quiz = buildCardSelfQuizBatch(merged.cards, { limit: 4, seed: 42 });
  assert.equal(quiz.length, 4);
  for (const q of quiz) {
    assert.equal(q.options.length, 4);
    assert.equal(new Set(q.options).size, 4);
    assert.ok(q.answerIndex >= 0 && q.answerIndex < 4);
  }
  assert.deepEqual(buildCardSelfQuizBatch(merged.cards.slice(0, 3)), []);

  const sniper = computeCauseTagSniperStats([
    {
      id: 'm1',
      timestamp: NOW,
      category: 'data_analysis',
      subType: 'da',
      subTypeLabel: '资料',
      prompt: 'p1',
      userAnswer: 'A',
      expectedAnswer: 'B',
      formula: 'f',
      explanation: 'e',
      mastered: false,
      causeTag: '公式记错',
    },
    {
      id: 'm2',
      timestamp: NOW,
      category: 'data_analysis',
      subType: 'da',
      subTypeLabel: '资料',
      prompt: 'p2',
      userAnswer: 'A',
      expectedAnswer: 'B',
      formula: 'f',
      explanation: 'e',
      mastered: false,
      causeTag: '公式记错',
    },
    {
      id: 'm3',
      timestamp: NOW,
      category: 'idioms',
      subType: 'context',
      subTypeLabel: '言语',
      prompt: 'p3',
      userAnswer: 'A',
      expectedAnswer: 'B',
      formula: 'f',
      explanation: 'e',
      mastered: true,
      causeTag: '语境误判',
    },
  ]);
  assert.equal(sniper.length, 1);
  assert.equal(sniper[0].tag, '公式记错');
  assert.equal(sniper[0].count, 2);
  assert.equal(sniper[0].pct, 100);

  const forecast = computeSevenDayFsrsLoad(fsrsStates, NOW);
  assert.equal(forecast.days.length, 7);
  assert.equal(forecast.tomorrowDueCardIds.length, 1);
  assert.equal(forecast.tomorrowDueCardIds[0], 'cmem:c3');
});

test('v1.0.0 mega storage, 8-channel radio & version lock (1.0.0 / 50)', () => {
  const mergedAux = mergeAuxiliaryState(
    {
      updatedAt: NOW - 1000,
      reflexSprintBest: { bestScore: 120, bestStreak: 5, bestAccuracy: 80, avgMs: 2400, totalRuns: 2, updatedAt: NOW - 1000 },
    },
    {
      updatedAt: NOW,
      reflexSprintBest: { bestScore: 185, bestStreak: 7, bestAccuracy: 92, avgMs: 1900, totalRuns: 4, updatedAt: NOW },
    }
  );
  assert.equal(mergedAux?.reflexSprintBest?.bestScore, 185);
  assert.equal(mergedAux?.reflexSprintBest?.avgMs, 1900);
  assert.equal(mergedAux?.reflexSprintBest?.totalRuns, 4);

  const base = createEmptyPayload();
  const sanitized = sanitizeImportedPayload({
    ...base,
    auxiliaryState: {
      reflexSprintBest: { bestScore: 210, bestStreak: 9, bestAccuracy: 95, avgMs: 1800, totalRuns: 5, updatedAt: NOW },
    },
  });
  assert.equal(sanitized.auxiliaryState?.reflexSprintBest?.bestScore, 210);

  const channels = buildSmartRadioChannels(
    {
      mistakes: [
        {
          id: 'mr1',
          timestamp: NOW,
          category: 'theory',
          subType: 'redblue',
          subTypeLabel: '政治红蓝',
          prompt: '测试红牌错题',
          userAnswer: 'A',
          expectedAnswer: 'B',
          formula: 'f',
          explanation: 'e',
          mastered: false,
          wrongCount: 3,
          causeTag: '提法记混',
        },
      ],
      auxiliaryState: {
        customMemoryCards: [
          { id: 'pc1', front: '标星卡', back: '答案', tag: '标签', deck: '法条', starred: true, mnemonic: '口诀', createdAt: NOW, updatedAt: NOW },
        ],
      },
    },
    {}
  );
  assert.equal(channels.length, 8);
  assert.ok(channels.some((c) => c.id === 'red_card_sniper' && c.items.length >= 1));
  assert.ok(channels.some((c) => c.id === 'personal_decks' && c.items[0].tag.includes('★')));

  const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
  const ver = JSON.parse(fs.readFileSync(path.join(repoDir, 'version.json'), 'utf8'));
  assert.equal(ver.version, '1.0.0');
  assert.equal(ver.versionCode, 50);
});
