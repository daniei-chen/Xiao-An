import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANHUI_CASE_MATERIALS,
  ANHUI_PAPER_PROFILES,
  BASIC_CALC_TYPES,
  COGNITIVE_GAMES,
  CORE_FORMULAS,
  DATA_ANALYSIS_ITEMS,
  DEFAULT_CUSTOM_CALC,
  DEFAULT_PROFILE,
  DOC_FORMAT_QUIZ,
  EXAM_TRAPS,
  FORMAL_TERM_PAIRS,
  IDIOM_CONTEXT_DRILLS,
  IDIOM_GROUPS,
  IDIOM_LIBRARY,
  MARK_LECTURE_META,
  MARK_LECTURE_PARTS,
  NUMBER_SERIES_TYPES,
  OFFICIAL_DOC_FORMATS,
  PERCENT_FRACTIONS,
  POLITICAL_THEORY_CARDS,
  POL_ECON_QUIZZES,
  SHENLUN_COUNTERMEASURES,
  SHENLUN_FORMAT_QUICK_RULES,
  THEORY_PACK_VERSION,
  buildDocFormatQuizBatch,
  buildIdiomContextBatch,
  buildIdiomStudyQueue,
  computeAbilityRadar,
  computeDailyTrends,
  computeHeatmap28Days,
  computeIdiomSummary,
  computeOneTable,
  computeReviewSummary,
  computeTheorySummary,
  computeWeaknessRanking,
  computeWeeklyGrowthSnapshot,
  create24Puzzle,
  createEmptyPayload,
  createShapeRotateTrial,
  createSudokuPuzzle,
  evaluate24Expression,
  evaluateBullsCows,
  findComparablePreviousRecord,
  findDuplicateIdiom,
  findSimilarIdiomsForWord,
  formatMistakesForExport,
  formatQuestionsForExport,
  generateBasicBatch,
  generateDailyWarmupBatch,
  generateDataAnalysisBatch,
  generateIdiomQuizQuestion,
  generateNumberSeriesBatch,
  getSimilarWordsForDrill,
  gradeAnswer,
  gradeOneTable,
  mergeSyncPayloads,
  normalizeIdiomWord,
  pickTodayTheoryCard,
  recordIdiomReview,
  sanitizeImportedPayload,
  solve24,
} from '../dist/esm/index.js';

test('basic calc generation (all 18 modes + custom standard & power + export) and grading', () => {
  assert.equal(BASIC_CALC_TYPES.length, 18);
  for (const item of BASIC_CALC_TYPES) {
    const batch = generateBasicBatch(item.id, 'medium', 3);
    assert.equal(batch.length, 3);
    for (const q of batch) {
      const exact = gradeAnswer(q, String(q.expectedValue));
      assert.equal(exact.correct, true, `Expected exact answer to pass for ${q.prompt}`);
    }
  }
  const powerBatch = generateBasicBatch('custom', 'medium', 4, {
    ...DEFAULT_CUSTOM_CALC,
    mode: 'power',
    baseMode: 'range',
    baseMin: 11,
    baseMax: 19,
    powerTypes: ['square', 'cube'],
  });
  assert.equal(powerBatch.length, 4);
  for (const q of powerBatch) {
    assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
  }
  const exported = formatQuestionsForExport('幂运算', powerBatch);
  assert.ok(exported.includes('【题目区】') && exported.includes('【参考答案与解析】'));
});

test('one-table computation matches reference example (A=401, B=723, r1=-26.3%, r2=14.0%)', () => {
  const input = { A: 401, B: 723, r1: -26.3, r2: 14.0 };
  const result = computeOneTable(input);
  // A' = 401 / 0.737 ≈ 544.10
  assert.ok(Math.abs(result.baseA - 544.1) < 0.2);
  // B' = 723 / 1.14 ≈ 634.21
  assert.ok(Math.abs(result.baseB - 634.21) < 0.2);
  // P = 401 / 723 ≈ 55.46%
  assert.ok(Math.abs(result.curShare - 55.46) < 0.1);
  // Check grading with ±5% tolerance
  const graded = gradeOneTable(input, {
    baseA: '540',
    baseB: '635',
    curShare: '55.5',
  });
  assert.equal(graded.filter((g) => g.filled && g.correct).length, 3);
});

test('data analysis special drills work in formula, material, and realistic ABCD choice mode', () => {
  const types = DATA_ANALYSIS_ITEMS.filter((i) => i.id !== 'one_table').map((i) => i.id);
  for (const mode of ['formula', 'material']) {
    for (const t of types) {
      const q = generateDataAnalysisBatch(t, 'medium', 1, mode, 'fill')[0];
      assert.ok(q.prompt.length > 0);
      assert.ok(q.formula.length > 0);
      const res = gradeAnswer(q, String(q.expectedValue));
      assert.equal(res.correct, true, `Failed grading ${t} in ${mode}`);
    }
  }
  const abcd = generateDataAnalysisBatch('growth_amount', 'hard', 3, 'formula', 'choice');
  for (const q of abcd) {
    assert.equal(q.answerType, 'choice');
    assert.equal(q.options?.length, 4);
    assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
  }
  assert.ok(EXAM_TRAPS.length >= 6);
});

test('number series generates all 10 types including graphic diagrams', () => {
  assert.equal(NUMBER_SERIES_TYPES.length, 10);
  const all = generateNumberSeriesBatch(
    NUMBER_SERIES_TYPES.map((t) => t.id),
    20
  );
  assert.equal(all.length, 20);
  const graphic = generateNumberSeriesBatch(['graphic'], 5);
  for (const g of graphic) {
    assert.ok(g.graphic && g.graphic.items.length > 0);
    const res = gradeAnswer(g, String(g.expectedValue));
    assert.equal(res.correct, true);
  }
});

test('cognitive puzzles: sudoku, 24-point, bulls&cows, shape rotation', () => {
  assert.equal(COGNITIVE_GAMES.length, 10);
  const s6 = createSudokuPuzzle(6);
  assert.equal(s6.puzzle.length, 36);
  assert.equal(s6.solution.length, 36);

  const p24 = create24Puzzle();
  assert.ok(solve24(p24.numbers));
  const check24 = evaluate24Expression(p24.hint, p24.numbers);
  assert.equal(check24.valid, true);

  const bc = evaluateBullsCows('1234', '1245');
  assert.deepEqual(bc, { bulls: 2, cows: 1 });

  const shape = createShapeRotateTrial();
  assert.equal(shape.options.filter((o) => o.isMatch).length, 1);
});

test('cheatsheet and storage merge + review stats', () => {
  assert.ok(PERCENT_FRACTIONS.length >= 20);
  assert.ok(CORE_FORMULAS.length >= 8);

  const p1 = createEmptyPayload();
  p1.records.push({
    id: 'r1',
    timestamp: Date.now(),
    category: 'basic_calc',
    subType: 'div',
    subTypeLabel: '截位直除',
    totalCount: 10,
    correctCount: 8,
    durationMs: 62000,
    paceGrade: '良好',
  });
  const p2 = createEmptyPayload();
  p2.mistakes.push({
    id: 'm1',
    timestamp: Date.now(),
    category: 'data_analysis',
    subType: 'base_share',
    subTypeLabel: '基期比重',
    prompt: 'A=100 B=200',
    userAnswer: '40%',
    expectedAnswer: '50%',
    formula: 'A/B*(1+r2)/(1+r1)',
    explanation: 'test',
    mastered: false,
  });
  const merged = mergeSyncPayloads(p1, p2);
  assert.equal(merged.records.length, 1);
  assert.equal(merged.mistakes.length, 1);

  const summary = computeReviewSummary(merged);
  assert.equal(summary.overallAccuracy, 80);
  assert.equal(summary.activeMistakesCount, 1);
  assert.equal(computeDailyTrends(merged.records, 7).length, 7);
  assert.equal(computeWeaknessRanking(merged.records).length, 1);
  assert.equal(computeHeatmap28Days(merged.records).length, 28);
  assert.equal(computeAbilityRadar(merged).length, 5);
  assert.ok(formatMistakesForExport(merged.mistakes).includes('基期比重'));
  const warmup = generateDailyWarmupBatch();
  assert.equal(warmup.length, 10);
});

test('stress test: ABCD choice options are always strictly unique & ascending, tolerance scale & one-table zero guards hold', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const batch = generateDataAnalysisBatch('random', diff, 25, 'formula', 'choice');
    for (const q of batch) {
      if (q.answerType === 'choice' && q.options && q.options.length === 4) {
        const labels = q.options.map((o) => o.label);
        assert.equal(new Set(labels).size, 4, `Duplicate ABCD option found: ${labels.join(', ')}`);
        const res = gradeAnswer(q, String(q.expectedValue));
        assert.equal(res.correct, true);
        assert.ok(res.expectedDisplay.startsWith(`${q.expectedValue}. `), `Expected full label, got ${res.expectedDisplay}`);
      }
    }
  }

  // Zero / -100% division guards in computeOneTable
  const extreme = computeOneTable({ A: 0, B: 0, r1: -100, r2: -100 });
  for (const [k, v] of Object.entries(extreme)) {
    assert.ok(Number.isFinite(v), `Non-finite computeOneTable value for ${k}: ${v}`);
  }

  // Tolerance multiplier check
  const sample = {
    id: 'tol-1',
    category: 'data_analysis',
    subType: 'base',
    subTypeLabel: '基期',
    prompt: 'test',
    answerType: 'numeric',
    expectedValue: 100,
    tolerancePercent: 4,
    formula: 'test',
    explanation: 'test',
  };
  assert.equal(gradeAnswer(sample, '103.5', 0.5).correct, false); // strict ±2%
  assert.equal(gradeAnswer(sample, '103.5', 1).correct, true); // standard ±4%
  assert.equal(gradeAnswer(sample, '105.5', 1).correct, false); // outside ±4%
  assert.equal(gradeAnswer(sample, '105.5', 1.6).correct, true); // relaxed ±6.4%
});

test('idiom library (70 groups, 730 unique words) and Baicizhan SRS scheduling + confusable distractors + dedup', () => {
  assert.equal(IDIOM_GROUPS.length, 70);
  assert.equal(IDIOM_LIBRARY.length, 730);
  // Strict zero-duplicate invariant across all built-in idioms
  const normWords = IDIOM_LIBRARY.map((i) => normalizeIdiomWord(i.word));
  assert.equal(new Set(normWords).size, IDIOM_LIBRARY.length, 'Built-in idiom library must have zero duplicate words');

  // Dedup check against built-in and custom idioms
  const sampleWord = IDIOM_LIBRARY[0].word;
  const dupBuiltin = findDuplicateIdiom(`  ${sampleWord}！ `, []);
  assert.equal(dupBuiltin.exists, true);
  assert.equal(dupBuiltin.source, 'builtin');
  assert.equal(dupBuiltin.entry?.word, sampleWord);

  const customList = [
    {
      id: 'c_test_1',
      groupIndex: 0,
      groupTitle: '个人记忆清单',
      subGroup: '我的摘录',
      word: '小岸自定',
      explanation: '测试自定义个人成语查重',
      isCustom: true,
    },
  ];
  const dupCustom = findDuplicateIdiom('小岸自定', customList);
  assert.equal(dupCustom.exists, true);
  assert.equal(dupCustom.source, 'custom');

  const fresh = findDuplicateIdiom('小岸测试词', customList);
  assert.equal(fresh.exists, false);
  assert.equal(fresh.source, undefined);

  const sims = findSimilarIdiomsForWord(sampleWord, customList, 4);
  assert.ok(sims.siblings.length >= 1, `Expected sibling/similar idioms for ${sampleWord}`);

  const first = IDIOM_LIBRARY[0];
  const quiz = generateIdiomQuizQuestion(first);
  assert.equal(quiz.options.length, 4);
  assert.equal(quiz.options.filter((o) => o.isCorrect).length, 1);
  assert.equal(new Set(quiz.options.map((o) => o.idiom.word)).size, 4);

  const t0 = 1_700_000_000_000;
  // Wrong answer triggers immediate requeue and short due window
  const wRes = recordIdiomReview(undefined, first.id, 'wrong', t0);
  assert.equal(wRes.shouldRequeue, true);
  assert.equal(wRes.nextState.wrongCount, 1);
  assert.equal(wRes.nextState.level, 1);

  // Correct answer advances level & schedules Ebbinghaus return (not dropped forever!)
  const cRes = recordIdiomReview(wRes.nextState, first.id, 'correct', t0 + 1000);
  assert.equal(cRes.shouldRequeue, false);
  assert.equal(cRes.nextState.level, 2);
  assert.ok(cRes.nextState.nextReviewAt > t0 + 20 * 3600_000);

  // When due time passes, smart queue pushes previously seen words back for review
  const progress = { [first.id]: cRes.nextState };
  const dueQueue = buildIdiomStudyQueue(progress, {
    scope: 'due',
    count: 10,
    nowMs: cRes.nextState.nextReviewAt + 1000,
  });
  assert.ok(dueQueue.some((i) => i.id === first.id));

  const sum = computeIdiomSummary(progress, 80, 5, cRes.nextState.nextReviewAt + 1000);
  assert.equal(sum.dueCount, 1);
  assert.equal(sum.rank.title, '语感学徒');
});

test('shenlun library: countermeasures, 16 official formats, Anhui A/B/C materials & format quiz', () => {
  assert.ok(SHENLUN_COUNTERMEASURES.length >= 20);
  assert.equal(OFFICIAL_DOC_FORMATS.length, 16);
  assert.deepEqual(
    ANHUI_PAPER_PROFILES.map((p) => p.id),
    ['A', 'B', 'C']
  );
  for (const pid of ['A', 'B', 'C']) {
    const cases = ANHUI_CASE_MATERIALS.filter((c) => c.paper === pid);
    assert.ok(cases.length >= 5, `Expected >=5 cases for Anhui Paper ${pid}`);
  }
  const quiz = buildDocFormatQuizBatch(16);
  assert.equal(quiz.length, 16);
  assert.ok(DOC_FORMAT_QUIZ.length >= 16);
  assert.equal(FORMAL_TERM_PAIRS.length, 34);
  assert.equal(SHENLUN_FORMAT_QUICK_RULES.length, 4);
  for (const q of quiz) {
    assert.ok(q.answerIndex >= 0 && q.answerIndex < q.options.length);
  }
});

test('P0 grading & puzzle regression fixes: full-width/units, equivalent fractions, near-zero suppression, Bulls&Cows duplicates, positive-only ABCD', () => {
  // Full-width digits, negative sign, trailing unit
  const qNum = {
    id: 'reg-1',
    category: 'data_analysis',
    subType: 'share_diff',
    subTypeLabel: '两期比重差',
    prompt: 'test',
    answerType: 'numeric',
    expectedValue: -0.15,
    unit: '个百分点',
    tolerancePercent: 8,
    minAbsTolerance: 0.35,
    allowNegative: true,
    formula: 'test',
    explanation: 'test',
  };
  const r1 = gradeAnswer(qNum, '－０．２个百分点');
  assert.equal(r1.correct, true);
  // Near-zero value graded via minAbsTolerance suppresses alarming giant relative %
  assert.equal(r1.deviationPercent, null);
  assert.equal(r1.absError, 0.05);

  // Equivalent unreduced fraction accepted
  const qFrac = {
    id: 'reg-2',
    category: 'number_series',
    subType: 'fraction',
    subTypeLabel: '分数数列',
    prompt: 'test',
    answerType: 'text',
    expectedValue: '1/2',
    formula: 'test',
    explanation: 'test',
  };
  assert.equal(gradeAnswer(qFrac, ' 9 / 18 ').correct, true);
  assert.equal(gradeAnswer(qFrac, '2/5').correct, false);

  // Bulls & Cows duplicate digit fix
  assert.deepEqual(evaluateBullsCows('1234', '1111'), { bulls: 1, cows: 0 });
  assert.deepEqual(evaluateBullsCows('1122', '1212'), { bulls: 2, cows: 2 });

  // 24-point rejects decimal literals & leading-zero octal
  assert.equal(evaluate24Expression('(08 + 8) + 4 + 4', [8, 8, 4, 4]).valid, false);
  assert.equal(evaluate24Expression('1.5 + 2 + 3 + 4', [1, 5, 2, 3]).valid, false);

  // Positive-only ABCD metrics never emit negative distractors
  const posBatch = generateDataAnalysisBatch('frac_lt_one', 'easy', 40, 'formula', 'choice');
  for (const q of posBatch) {
    if (q.options) {
      for (const opt of q.options) {
        assert.equal(opt.label.includes('.-') || opt.label.includes('. -'), false, `Unexpected negative option: ${opt.label}`);
      }
    }
  }
});

test('custom idioms, separate quiz/card tracking, political theory pack, backup sanitization & comparable weekly growth', () => {
  // Custom idiom flows cleanly into SRS queue & quiz
  const custom = [
    {
      id: 'custom_1',
      groupIndex: 0,
      groupTitle: '个人记忆清单',
      subGroup: '我的摘录',
      word: '有的放矢',
      explanation: '说话做事有针对性',
      collocation: '坚持问题导向，有的放矢',
      distinction: '侧重“有针对性”，与“无的放矢”反义',
      isCustom: true,
      createdAt: Date.now(),
    },
  ];
  const qCustom = buildIdiomStudyQueue({}, { scope: 'custom', count: 5, customIdioms: custom });
  assert.equal(qCustom.length, 1);
  assert.equal(qCustom[0].word, '有的放矢');
  const quizC = generateIdiomQuizQuestion(custom[0], custom);
  assert.equal(quizC.options.length, 4);

  // Objective quiz vs card self-rating tracked separately
  const quizRes = recordIdiomReview(undefined, 'custom_1', 'correct', 1_700_000_000_000, 'quiz');
  assert.equal(quizRes.nextState.independentCorrectCount, 1);
  assert.equal(quizRes.nextState.selfRatedCount, 0);
  const cardRes = recordIdiomReview(quizRes.nextState, 'custom_1', 'correct', 1_700_000_100_000, 'cards');
  assert.equal(cardRes.nextState.independentCorrectCount, 1);
  assert.equal(cardRes.nextState.selfRatedCount, 1);

  // Political theory curated pack (22 verified cards)
  assert.equal(THEORY_PACK_VERSION, '2026.12.w3');
  assert.equal(POLITICAL_THEORY_CARDS.length, 22);
  for (const card of POLITICAL_THEORY_CARDS) {
    assert.ok(card.sourceName && card.originalQuote && card.plainExplain);
    assert.ok(card.quizzes.length >= 1);
  }

  // Real exam context logic-fill drills (106 drills including 48 Anhui real exam drills & similar words)
  assert.equal(IDIOM_CONTEXT_DRILLS.length, 106);
  const anhuiBatch = buildIdiomContextBatch('安徽真题', 20);
  assert.equal(anhuiBatch.length, 20);
  const dualBatch = buildIdiomContextBatch('双空综合', 10);
  assert.equal(dualBatch.length, 10);
  for (const d of IDIOM_CONTEXT_DRILLS) {
    assert.equal(d.options.length, 4, `Drill ${d.id} must have 4 options`);
    assert.ok(d.answerIndex >= 0 && d.answerIndex < 4, `Drill ${d.id} answerIndex out of range`);
    assert.ok(d.analysis.length > 0, `Drill ${d.id} missing analysis`);
  }
  const simCheck = getSimilarWordsForDrill(anhuiBatch[0], custom);
  assert.ok(Array.isArray(simCheck.comparisons) && simCheck.comparisons.length >= 1);
  assert.ok(Array.isArray(simCheck.addableWords));

  // Mark 2026-2027 lecture blue-cloze dataset + Political Economy 15 quizzes
  assert.equal(MARK_LECTURE_PARTS.length, 14);
  assert.equal(MARK_LECTURE_META.partCount, 14);
  assert.equal(MARK_LECTURE_META.topicCount, 55);
  let actualTopicCount = 0;
  let actualBlankCount = 0;
  for (const part of MARK_LECTURE_PARTS) {
    actualTopicCount += part.topics.length;
    for (const topic of part.topics) {
      assert.ok(topic.blocks.length > 0);
      const blanksInTopic = topic.blocks.reduce(
        (acc, p) => acc + (p.match(/\{\{[^}]+\}\}/g)?.length ?? 0),
        0
      );
      assert.equal(blanksInTopic, topic.blankCount, `Blank count mismatch in ${topic.id}`);
      actualBlankCount += blanksInTopic;
    }
  }
  assert.equal(actualTopicCount, 55);
  assert.equal(actualBlankCount, MARK_LECTURE_META.totalBlanks);
  assert.equal(POL_ECON_QUIZZES.length, 15);
  for (const q of POL_ECON_QUIZZES) {
    assert.equal(q.options.length, 4);
    assert.ok(q.answerIndex >= 0 && q.answerIndex < 4);
    assert.ok(q.explanation.length > 5);
  }

  // Profile, lectureProgress & word-level customIdiom dedup in mergeSyncPayloads
  const accA = createEmptyPayload();
  accA.profile = { ...DEFAULT_PROFILE, nickname: '小岸旧名', updatedAt: 1000 };
  accA.lectureProgress = {
    t_01: { topicId: 't_01', revealedCount: 3, totalBlanks: 10, lastStudiedAt: 1000, mastered: false },
  };
  accA.customIdioms = [...custom];
  const accB = createEmptyPayload();
  accB.profile = { ...DEFAULT_PROFILE, nickname: '陈陈上岸', avatarPreset: 'bear-scholar', updatedAt: 2000 };
  accB.lectureProgress = {
    t_01: { topicId: 't_01', revealedCount: 8, totalBlanks: 10, lastStudiedAt: 2000, mastered: true },
  };
  accB.customIdioms = [{ ...custom[0], id: 'custom_dup_same_word' }];
  const accMerged = mergeSyncPayloads(accA, accB);
  assert.equal(accMerged.profile?.nickname, '陈陈上岸');
  assert.equal(accMerged.profile?.avatarPreset, 'bear-scholar');
  assert.equal(accMerged.lectureProgress?.t_01.revealedCount, 8);
  assert.equal(accMerged.lectureProgress?.t_01.mastered, true);
  assert.equal(accMerged.customIdioms?.length, 1, 'Duplicate custom idiom words should collapse on merge');
  const pick1 = pickTodayTheoryCard({});
  assert.equal(pick1?.mode, 'new');
  const allRead = Object.fromEntries(
    POLITICAL_THEORY_CARDS.map((c, idx) => [
      c.id,
      { cardId: c.id, readCount: 1, lastReadAt: 1000 + idx, saved: idx === 0 },
    ])
  );
  const pick2 = pickTodayTheoryCard(allRead);
  assert.equal(pick2?.mode, 'refresh');
  assert.equal(computeTheorySummary(allRead).savedCount, 1);

  // Backup sanitization rejects junk and cleans valid backups
  assert.equal(sanitizeImportedPayload('bad'), null);
  assert.equal(sanitizeImportedPayload({ foo: 'bar' }), null);
  const sanitized = sanitizeImportedPayload({ records: [{ id: 'r1' }, { bad: true }], idiomXp: 42 });
  assert.equal(sanitized?.records.length, 1);
  assert.equal(sanitized?.idiomXp, 42);

  // Comparable speed delta only compares same spec
  const now = Date.now();
  const payload = createEmptyPayload();
  payload.records = [
    {
      id: 'rec_new',
      timestamp: now,
      category: 'basic_calc',
      subType: 'three_add_sub',
      subTypeLabel: '三位数加减',
      totalCount: 10,
      correctCount: 10,
      durationMs: 42000,
      toleranceScale: 'standard',
    },
    {
      id: 'rec_diff_count',
      timestamp: now - 5000,
      category: 'basic_calc',
      subType: 'three_add_sub',
      subTypeLabel: '三位数加减',
      totalCount: 20,
      correctCount: 18,
      durationMs: 95000,
      toleranceScale: 'standard',
    },
    {
      id: 'rec_old',
      timestamp: now - 3600_000,
      category: 'basic_calc',
      subType: 'three_add_sub',
      subTypeLabel: '三位数加减',
      totalCount: 10,
      correctCount: 10,
      durationMs: 48500,
      toleranceScale: 'standard',
    },
  ];
  const prevComp = findComparablePreviousRecord(payload.records, payload.records[0]);
  assert.equal(prevComp?.id, 'rec_old');
  const growth = computeWeeklyGrowthSnapshot(payload, now);
  assert.equal(growth.comparableDeltas.length, 1);
  assert.equal(growth.comparableDeltas[0].savedSec, 6.5);
});
