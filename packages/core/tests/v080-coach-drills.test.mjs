import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DATA_3STEP_CHAIN_DRILLS,
  GRAPHIC_TWIN_BRANCH_DRILLS,
  SHENLUN_HIGHLIGHT_TRANSLATE_DRILLS,
  applyMistakeReviewOutcome,
  buildDailyCoachPrescription,
  buildFragmentMixBatch,
  buildWordExamChainBatches,
  classifyMistakeMasteryState,
  computeExamPhaseStrategy,
  createEmptyPayload,
  generateAutoDraftCardsFromMistakes,
  mergeSyncPayloads,
  parseExternalStudyNotes,
  recommendTargetedMicroDrill,
  shuffleDrillOptions,
} from '../dist/esm/index.js';

const NOW = Date.UTC(2026, 11, 12, 8, 0, 0);

test('v0.8.0 computeExamPhaseStrategy maps >60d foundation, 15-60d speedup, <=14d sprint, and null fallback', () => {
  const f = computeExamPhaseStrategy('2027-03-15', NOW);
  assert.equal(f.phase, 'foundation');
  assert.ok((f.daysLeft ?? 0) > 60);

  const s = computeExamPhaseStrategy('2027-01-10', NOW);
  assert.equal(s.phase, 'speedup');
  assert.ok((s.daysLeft ?? 0) >= 15 && (s.daysLeft ?? 0) <= 60);

  const sp = computeExamPhaseStrategy('2026-12-20', NOW);
  assert.equal(sp.phase, 'sprint');
  assert.ok((sp.daysLeft ?? 99) <= 14);

  const none = computeExamPhaseStrategy(undefined, NOW);
  assert.equal(none.phase, 'speedup');
  assert.equal(none.daysLeft, null);
});

test('v0.8.0 applyMistakeReviewOutcome requires >=6 char mnemonic on red cards and desensitizes after 3 confident passes', () => {
  const baseMistake = {
    id: 'm_red_1',
    timestamp: NOW - 10_000,
    category: 'data_analysis',
    subType: 'tp',
    subTypeLabel: '两期比重',
    prompt: '2025年软件收入占服务业比重变化',
    userAnswer: '12%',
    expectedAnswer: '+0.65个百分点',
    formula: '(A/B)*(a-b)/(1+a)',
    explanation: '先看a>b再缩A/B',
    mastered: false,
    wrongCount: 3,
  };
  assert.equal(classifyMistakeMasteryState(baseMistake), 'red_card');

  // Locked until >=6 char mnemonic is present
  const pass1Locked = applyMistakeReviewOutcome(baseMistake, true, false, '太短', NOW + 1000);
  assert.equal(pass1Locked.needsMnemonicLock, true);
  assert.equal(pass1Locked.item.mastered, false);

  // Supplying >=6 char mnemonic unlocks progression
  const p1 = applyMistakeReviewOutcome(baseMistake, true, false, '比重差一定小于增速差', NOW + 2000);
  assert.equal(p1.needsMnemonicLock, false);
  assert.equal(p1.streak, 1);
  assert.equal(p1.item.mastered, false);

  // Uncertain answer resets desensitizedStreak to 0
  const unc = applyMistakeReviewOutcome(p1.item, true, true, undefined, NOW + 3000);
  assert.equal(unc.streak, 0);
  assert.equal(unc.item.uncertain, true);

  // 3 confident passes trigger desensitized mastery
  const s1 = applyMistakeReviewOutcome(unc.item, true, false, undefined, NOW + 4000);
  const s2 = applyMistakeReviewOutcome(s1.item, true, false, undefined, NOW + 5000);
  const s3 = applyMistakeReviewOutcome(s2.item, true, false, undefined, NOW + 6000);
  assert.equal(s3.streak, 3);
  assert.equal(s3.newlyDesensitized, true);
  assert.equal(s3.item.mastered, true);
  assert.equal(classifyMistakeMasteryState(s3.item), 'desensitized');

  // Failing resets streak and increments wrongCount
  const fail = applyMistakeReviewOutcome(s2.item, false, false, undefined, NOW + 7000);
  assert.equal(fail.streak, 0);
  assert.equal(fail.wrongCount, 4);
  assert.equal(fail.item.mastered, false);
});

test('v0.8.0 generateAutoDraftCardsFromMistakes skips mastered/dismissed/duplicates and builds cloze back', () => {
  const drafts = generateAutoDraftCardsFromMistakes(
    [
      {
        id: 'm_draft_1',
        timestamp: NOW,
        category: 'idioms',
        subType: 'context',
        subTypeLabel: '逻辑填空',
        prompt: '治理内涝不能只靠______的应急手段',
        userAnswer: '釜底抽薪',
        expectedAnswer: '扬汤止沸',
        formula: '治标不治本',
        explanation: '扬汤止沸比喻办法不彻底',
        mastered: false,
        wrongCount: 2,
      },
      {
        id: 'm_draft_dismissed',
        timestamp: NOW,
        category: 'idioms',
        subType: 'context',
        subTypeLabel: '逻辑填空',
        prompt: '已忽略的草稿',
        userAnswer: 'A',
        expectedAnswer: 'B',
        formula: 'F',
        explanation: 'E',
        mastered: false,
        wrongCount: 2,
        autoCardDismissed: true,
      },
    ],
    []
  );
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].mistakeId, 'm_draft_1');
  assert.match(drafts[0].back, /\{\{扬汤止沸\}\}/);
  assert.equal(
    generateAutoDraftCardsFromMistakes(
      [
        {
          id: 'm_draft_1',
          timestamp: NOW,
          category: 'idioms',
          subType: 'context',
          subTypeLabel: '逻辑填空',
          prompt: '治理内涝不能只靠______的应急手段',
          userAnswer: '釜底抽薪',
          expectedAnswer: '扬汤止沸',
          formula: '治标不治本',
          explanation: '扬汤止沸比喻办法不彻底',
          mastered: false,
          wrongCount: 2,
        },
      ],
      [
        {
          id: 'existing_1',
          front: '治理内涝不能只靠______的应急手段',
          back: 'b',
          tag: 't',
          source: 'auto_mistake:m_draft_1',
          createdAt: NOW,
          updatedAt: NOW,
        },
      ]
    ).length,
    0
  );
});

test('v0.8.0 buildDailyCoachPrescription prioritizes red cards in sprint phase', () => {
  const base = createEmptyPayload();
  const data = {
    ...base,
    preferences: { ...base.preferences, targetExamDate: '2026-12-20' },
    mistakes: [
      {
        id: 'mr_1',
        timestamp: NOW,
        category: 'judgment',
        subType: 'graphic_twin',
        subTypeLabel: '双图分流',
        prompt: '黑块平移还是黑白运算',
        userAnswer: '黑白运算',
        expectedAnswer: '平移',
        formula: '个数相等看位置',
        explanation: '个数相等优先平移',
        mastered: false,
        wrongCount: 3,
      },
    ],
  };
  const rx = buildDailyCoachPrescription(data, NOW);
  assert.equal(rx.strategy.phase, 'sprint');
  assert.equal(rx.redCardCount, 1);
  assert.equal(rx.steps.length, 3);
  assert.equal(rx.steps[0].routeHint, 'red_cards');
});

test('v0.8.0 parseExternalStudyNotes parses Fenbi, WeRead, Anki TSV and auto bulk fallback', () => {
  const fenbi = parseExternalStudyNotes(
    '【题目】两期比重上升的条件是什么？\n【答案】部分增速大于整体增速\n【解析】即 a > b',
    'auto',
    NOW
  );
  assert.equal(fenbi.formatDetected, 'fenbi');
  assert.equal(fenbi.cards.length, 1);
  assert.match(fenbi.cards[0].back, /\{\{部分增速大于整体增速\}\}/);

  const weread = parseExternalStudyNotes(
    '◆ 政策延续性是营商环境的稳定器。\n想法：对应申论“新官不理旧账”痛点。',
    'auto',
    NOW
  );
  assert.equal(weread.formatDetected, 'weread');
  assert.equal(weread.cards.length, 1);

  const anki = parseExternalStudyNotes(
    '行政复议申请期限<br>起算点\t自知道行政行为之日起<b>60日</b>内\t行政法',
    'auto',
    NOW
  );
  assert.equal(anki.formatDetected, 'anki');
  assert.equal(anki.cards.length, 1);
  assert.ok(!anki.cards[0].front.includes('<br>'));
  assert.ok(!anki.cards[0].back.includes('<b>'));

  const bulk = parseExternalStudyNotes('正反对照 :: 记住区别 :: 自建', 'auto', NOW);
  assert.equal(bulk.formatDetected, 'bulk');
  assert.equal(bulk.cards.length, 1);
});

test('v0.8.0 advanced drill banks, word-chain grouping, non-mutating shuffle and micro-hub integration', () => {
  const chains = buildWordExamChainBatches({ limit: 10 });
  assert.equal(chains.length, 10);
  for (const ch of chains) {
    assert.ok(ch.drills.length >= 3, `${ch.word} chain should contain >= 3 drills`);
  }

  assert.equal(DATA_3STEP_CHAIN_DRILLS.length, 30);
  assert.equal(GRAPHIC_TWIN_BRANCH_DRILLS.length, 24);
  assert.equal(SHENLUN_HIGHLIGHT_TRANSLATE_DRILLS.length, 30);

  for (const d of DATA_3STEP_CHAIN_DRILLS) {
    for (const st of [d.step1Type, d.step2Formula, d.step3Estimate]) {
      assert.equal(new Set(st.options).size, 4, `${d.id} unique options`);
      assert.ok(st.answerIndex >= 0 && st.answerIndex < 4);
    }
    assert.ok(!/[A-D]项|选[A-D]/.test(d.detailExplanation), `${d.id} explanation avoids option letter`);
  }

  for (const g of GRAPHIC_TWIN_BRANCH_DRILLS) {
    assert.equal(new Set(g.options).size, 4, `${g.id} unique options`);
    assert.ok(g.answerIndex >= 0 && g.answerIndex < 4);
  }

  for (const s of SHENLUN_HIGHLIGHT_TRANSLATE_DRILLS) {
    assert.equal(new Set(s.options).size, 4, `${s.id} unique options`);
    assert.equal(s.segments.filter((seg) => seg.isTarget).length, 1, `${s.id} single target seg`);
    assert.equal(s.options[s.answerIndex], s.normativeTerm, `${s.id} normativeTerm matches answer`);
  }

  // shuffleDrillOptions keeps exact correct string and never mutates original array
  const firstGraphic = GRAPHIC_TWIN_BRANCH_DRILLS[0];
  const snapshotOpts = [...firstGraphic.options];
  const expectedText = firstGraphic.options[firstGraphic.answerIndex];
  for (let i = 0; i < 20; i++) {
    const sh = shuffleDrillOptions(firstGraphic.options, firstGraphic.answerIndex);
    assert.equal(sh.options[sh.answerIndex], expectedText);
  }
  assert.deepEqual(firstGraphic.options, snapshotOpts);

  const mix = buildFragmentMixBatch(18);
  assert.equal(mix.length, 18);
  const rec = recommendTargetedMicroDrill(
    [
      {
        id: 'm_sl_t',
        timestamp: NOW,
        category: 'shenlun',
        subType: 'shenlun_translate',
        subTypeLabel: '申论划词转译',
        prompt: 'p',
        userAnswer: 'u',
        expectedAnswer: 'e',
        formula: 'f',
        explanation: 'x',
        mastered: false,
      },
    ],
    6
  );
  assert.equal(rec.targetKey, 'shenlun_translate');
  assert.equal(rec.items.length, 6);
});

test('v0.8.0 storage merge preserves desensitizedStreak, wrongCount, autoCardDismissed and drillPrefs', () => {
  const local = createEmptyPayload();
  local.mistakes = [
    {
      id: 'm_sync_1',
      timestamp: NOW,
      category: 'data_analysis',
      subType: 'da3',
      subTypeLabel: '资料三步',
      prompt: 'p',
      userAnswer: 'u',
      expectedAnswer: 'e',
      formula: 'f',
      explanation: 'x',
      mastered: false,
      wrongCount: 2,
      desensitizedStreak: 1,
      autoCardDismissed: true,
      reviewUpdatedAt: NOW + 100,
    },
  ];
  local.auxiliaryState = {
    updatedAt: NOW + 100,
    drillPrefs: { oneHandMode: true, warmPaper: true, bedtimeAudioMode: false },
  };
  const remote = createEmptyPayload();
  remote.mistakes = [
    {
      id: 'm_sync_1',
      timestamp: NOW,
      category: 'data_analysis',
      subType: 'da3',
      subTypeLabel: '资料三步',
      prompt: 'p',
      userAnswer: 'u',
      expectedAnswer: 'e',
      formula: 'f',
      explanation: 'x',
      mastered: true,
      wrongCount: 3,
      desensitizedStreak: 3,
      reviewUpdatedAt: NOW + 500,
    },
  ];
  const merged = mergeSyncPayloads(local, remote);
  assert.equal(merged.mistakes[0].wrongCount, 3);
  assert.equal(merged.mistakes[0].desensitizedStreak, 3);
  assert.equal(merged.mistakes[0].autoCardDismissed, true);
  assert.equal(merged.auxiliaryState?.drillPrefs?.oneHandMode, true);
  assert.equal(merged.auxiliaryState?.drillPrefs?.warmPaper, true);
});
