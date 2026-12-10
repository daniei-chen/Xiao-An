import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANHUI_2026_EXAM_PROFILE,
  ANHUI_CASE_MATERIALS,
  ANHUI_PAPER_PROFILES,
  BASIC_CALC_TYPES,
  COGNITIVE_GAMES,
  COMMON_SENSE_DRILLS,
  CONFUSABLE_WORD_PAIRS,
  CONTENT_STATS,
  CORE_FORMULAS,
  DATA_ANALYSIS_ITEMS,
  DEFAULT_CUSTOM_CALC,
  DEFAULT_EXAM_TIMELINE,
  DEFAULT_PROFILE,
  DOC_FORMAT_QUIZ,
  EXAM_TRAPS,
  FOCUS_PRESETS,
  FORMAL_TERM_PAIRS,
  IDIOM_CONTEXT_DRILLS,
  IDIOM_GROUPS,
  IDIOM_LIBRARY,
  MARK_LECTURE_META,
  MARK_LECTURE_TOPIC_BLANKS,
  MARK_LECTURE_PARTS,
  NUMBER_SERIES_TYPES,
  OFFICIAL_DOC_FORMATS,
  PERCENT_FRACTIONS,
  POLITICAL_THEORY_CARDS,
  POL_ECON_QUIZZES,
  READING_FRAGMENT_DRILLS,
  SHENLUN_COUNTERMEASURES,
  SHENLUN_FORMAT_QUICK_RULES,
  THEORY_PACK_VERSION,
  VERBAL_SENTENCE_DRILLS,
  buildDocFormatQuizBatch,
  buildExamTimeline,
  buildFocusPresets,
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
  getExamProfile,
  getSectionProfile,
  getSimilarWordsForDrill,
  getTotalMinutes,
  gradeAnswer,
  gradeOneTable,
  mergeSyncPayloads,
  mergeSyncPayloadsWithStats,
  normalizeIdiomWord,
  pickTodayTheoryCard,
  recordIdiomReview,
  sanitizeImportedPayload,
  solve24,
  sumStageMinutes,
  SYNC_LIMITS,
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

test('cheatsheet constants available; storage merge keeps a lossless UNION of records + mistakes', () => {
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

  // 并集契约（显式）：两端各自的收藏都要保留，任何一侧都不能丢
  const pA = createEmptyPayload();
  pA.shenlunSavedIds = ['sl_a'];
  const pB = createEmptyPayload();
  pB.shenlunSavedIds = ['sl_b'];
  assert.deepEqual([...mergeSyncPayloads(pA, pB).shenlunSavedIds].sort(), ['sl_a', 'sl_b']);
  assert.deepEqual([...mergeSyncPayloads(pB, pA).shenlunSavedIds].sort(), ['sl_a', 'sl_b']);
});

/* ============================================================================
 * 云同步「清空水位」resetAt 契约（与技术负责人对齐，2026-12-04）
 * ============================================================================
 * 只用单一水位 resetAt:number（毫秒），不用逐条墓碑——shenlunSavedIds 是纯 id 数组、
 * 没有时间戳，墓碑无法与「重新收藏」区分，会永久压制。
 *
 *   resetAt = T  ⇒  「T 之前产生的学习数据视为已删除」
 *   被过滤的集合与判定字段：records / mistakes / focusSessions / cognitiveScores /
 *     mockExams → timestamp；idiomProgress → lastSeenAt；theoryProgress → lastReadAt；
 *     lectureProgress → lastStudiedAt。保留条件统一为「该字段 >= resetAt」。
 *   不过滤：customIdioms / shenlunSavedIds / shenlunMasteredIds（清空明确保留它们）。
 *   合并取 resetAt = max(local, remote)，单调不减。
 *   双方都缺省/0 时，输出必须与今天的并集逐字段一致（回归红线）。
 *   已知不解：idiomXp / idiomBestStreak 仍是 Math.max，不随清空归零（与今天一致，非回归）。
 *   → 由此产生客户端义务（T7 锁定）：clearLocalRecords 必须保留 shenlunMasteredIds /
 *     idiomXp / idiomBestStreak，否则「本地清空 → 同步后被云端复活」。
 *
 * T1（并集保留）由上面那条 «lossless UNION» 用例承担，此处不重复。
 * T2 / T3 / T4 是删除语义的三根支柱；T3 尤其关键——它证明离线设备的旧数据
 * 不能把水位拉回 0，只测 T2 会漏掉这个真实场景。
 * ========================================================================== */

// 水位必须是「过去」时间：合并层拒绝未来水位（> Date.now() 一律归 0，与 sanitizeImportedPayload 同口径），
// 用未来常量会让下面这些用例从「验证水位过滤」退化成「验证未来值被拒绝」，反而失去守卫意义。
// 取 now - 30 天，前后偏移（-5000ms ~ +1000ms）仍是过去时间。
const RESET_T = Date.now() - 30 * 86_400_000;

const makeRecord = (id, timestamp) => ({
  id,
  timestamp,
  category: 'basic_calc',
  subType: 'div',
  subTypeLabel: '截位直除',
  totalCount: 10,
  correctCount: 9,
  durationMs: 50000,
});

test('resetAt T2：清空后旧记录不复活，水位写回输出（两种入参顺序都要成立）', () => {
  const existing = createEmptyPayload();
  existing.records = [
    makeRecord('r1', RESET_T - 3000),
    makeRecord('r2', RESET_T - 2000),
    makeRecord('r3', RESET_T - 1000),
  ];
  const cleared = createEmptyPayload();
  cleared.records = [];
  cleared.resetAt = RESET_T;

  for (const merged of [mergeSyncPayloads(existing, cleared), mergeSyncPayloads(cleared, existing)]) {
    assert.equal(merged.records.length, 0, '清空前产生的 3 条记录不得复活');
    assert.equal(merged.resetAt, RESET_T, '合并后必须带出水位');
  }
});

test('resetAt T2b：其余六个集合同样按各自时间字段过滤（不只 records）', () => {
  const old = RESET_T - 1000;
  const existing = createEmptyPayload();
  existing.records = [makeRecord('r_old', old)];
  existing.mistakes = [
    {
      id: 'm_old',
      timestamp: old,
      category: 'data_analysis',
      subType: 'base',
      subTypeLabel: '基期',
      prompt: 'p',
      userAnswer: '1',
      expectedAnswer: '2',
      formula: 'f',
      explanation: 'e',
      mastered: false,
    },
  ];
  existing.focusSessions = [
    { id: 'f_old', timestamp: old, presetId: 'data_20', label: 'x', targetSeconds: 600, actualSeconds: 600, completed: true },
  ];
  existing.cognitiveScores = [{ id: 'c_old', timestamp: old, gameId: 'sudoku', score: 80 }];
  existing.mockExams = [{ id: 'k_old', timestamp: old, name: '模考', totalScore: 100 }];
  existing.idiomProgress = {
    i_old: { idiomId: 'i_old', seenCount: 1, correctCount: 1, wrongCount: 0, level: 1, lastSeenAt: old, nextReviewAt: 0 },
  };
  existing.theoryProgress = {
    th_old: { cardId: 'th_old', readCount: 1, lastReadAt: old, saved: false },
  };
  existing.lectureProgress = {
    t_old: { topicId: 't_old', revealedCount: 1, totalBlanks: 5, lastStudiedAt: old, mastered: false },
  };

  const cleared = createEmptyPayload();
  cleared.resetAt = RESET_T;
  const merged = mergeSyncPayloads(existing, cleared);

  assert.equal(merged.records.length, 0, 'records 未按 timestamp 过滤');
  assert.equal(merged.mistakes.length, 0, 'mistakes 未按 timestamp 过滤');
  assert.equal(merged.focusSessions.length, 0, 'focusSessions 未按 timestamp 过滤');
  assert.equal(merged.cognitiveScores.length, 0, 'cognitiveScores 未按 timestamp 过滤');
  assert.equal(merged.mockExams.length, 0, 'mockExams 未按 timestamp 过滤');
  assert.deepEqual(Object.keys(merged.idiomProgress ?? {}), [], 'idiomProgress 未按 lastSeenAt 过滤');
  assert.deepEqual(Object.keys(merged.theoryProgress ?? {}), [], 'theoryProgress 未按 lastReadAt 过滤');
  assert.deepEqual(Object.keys(merged.lectureProgress ?? {}), [], 'lectureProgress 未按 lastStudiedAt 过滤');
});

test('resetAt T3：离线设备回传旧数据不得把水位拉回 0（关键用例）', () => {
  const stamps = [RESET_T - 3000, RESET_T - 2000, RESET_T - 1000];
  const ids = ['r1', 'r2', 'r3'];

  // 云上最新状态：已经清空过，水位 T
  const cloud = createEmptyPayload();
  cloud.records = stamps.map((ts, i) => makeRecord(ids[i], ts));
  cloud.resetAt = RESET_T;

  // 一台离线设备：水位仍是 0，且本地还留着清空前的 3 条记录
  const offline = createEmptyPayload();
  offline.records = stamps.map((ts, i) => makeRecord(ids[i], ts));

  for (const merged of [mergeSyncPayloads(cloud, offline), mergeSyncPayloads(offline, cloud)]) {
    assert.equal(merged.records.length, 0, '离线设备的上传让已清空的记录复活了');
    assert.equal(merged.resetAt, RESET_T, '水位必须单调不减，不能被 incoming 的 0 拉回去');
  }
});

test('resetAt T4：清空之后新增的记录要保留下来', () => {
  const cleared = createEmptyPayload();
  cleared.records = [];
  cleared.resetAt = RESET_T;

  const fresh = createEmptyPayload();
  fresh.records = [makeRecord('after_clear', RESET_T + 1000)];

  for (const merged of [mergeSyncPayloads(cleared, fresh), mergeSyncPayloads(fresh, cleared)]) {
    assert.equal(merged.records.length, 1, '水位之后的新记录被误删了');
    assert.equal(merged.records[0].id, 'after_clear');
    assert.equal(merged.resetAt, RESET_T);
  }
});

test('resetAt T5：双方都没有水位时，输出与今天的并集逐字段一致（回归红线）', () => {
  const a = createEmptyPayload();
  a.records = [makeRecord('a1', 1000)];
  a.shenlunSavedIds = ['s1'];
  a.idiomXp = 7;
  const b = createEmptyPayload();
  b.records = [makeRecord('b1', 2000)];
  b.shenlunSavedIds = ['s2'];
  b.idiomXp = 3;
  b.idiomBestStreak = 4;

  const merged = mergeSyncPayloads(a, b);

  // 除新增的 resetAt 外，输出字段集合不能有任何增删
  const shape = (p) => Object.keys(p).filter((k) => k !== 'resetAt').sort();
  assert.deepEqual(shape(merged), shape(createEmptyPayload()), '输出字段集合发生变化（resetAt 以外不应增删字段）');

  assert.equal(merged.resetAt ?? 0, 0, '双方都没有水位时 resetAt 必须为 0 或缺失');
  assert.deepEqual(merged.records.map((r) => r.id).sort(), ['a1', 'b1']);
  assert.deepEqual([...merged.shenlunSavedIds].sort(), ['s1', 's2']);
  assert.equal(merged.idiomXp, 7);
  assert.equal(merged.idiomBestStreak, 4);
});

test('resetAt T6：清空不影响个人词条与申论收藏', () => {
  const old = RESET_T - 5000;
  const existing = createEmptyPayload();
  existing.customIdioms = [
    {
      id: 'custom_old',
      groupIndex: 0,
      groupTitle: '个人记忆清单',
      subGroup: '我的摘录',
      word: '有的放矢',
      explanation: '词汇创建时间早于水位',
      isCustom: true,
      createdAt: old,
    },
  ];
  existing.shenlunSavedIds = ['sl_1', 'sl_2'];
  existing.shenlunMasteredIds = ['sl_1'];
  existing.records = [makeRecord('r_old', old)];

  const cleared = createEmptyPayload();
  cleared.resetAt = RESET_T;
  const merged = mergeSyncPayloads(existing, cleared);

  assert.equal(merged.records.length, 0, '前置条件：记录应被清空');
  assert.deepEqual(
    (merged.customIdioms ?? []).map((i) => i.id),
    ['custom_old'],
    '个人词条即使 createdAt < resetAt 也必须保留（清空不删个人词条）'
  );
  assert.deepEqual([...merged.shenlunSavedIds].sort(), ['sl_1', 'sl_2'], '申论收藏不得被清空');
  assert.deepEqual([...merged.shenlunMasteredIds].sort(), ['sl_1'], '申论已掌握不得被清空');
});

test('resetAt T7：清空保留项契约——无时间戳的三项不随水位归零（客户端必须同样保留）', () => {
  const existing = createEmptyPayload();
  existing.idiomXp = 520;
  existing.idiomBestStreak = 17;
  existing.shenlunMasteredIds = ['sl_1', 'sl_2'];
  existing.records = [makeRecord('r_old', RESET_T - 1000)];

  const cleared = createEmptyPayload();
  cleared.resetAt = RESET_T;

  for (const merged of [mergeSyncPayloads(existing, cleared), mergeSyncPayloads(cleared, existing)]) {
    assert.equal(merged.records.length, 0, '前置条件：记录应被清空');
    // 这三项没有时间戳，水位管不到，合并永远是取最大 / 并集。
    // 客户端 clearLocalRecords 若把它们清成 0 / 空数组，下一次同步必然被云端原样带回来，
    // 用户看到的就是「我明明清空了，经验值和已掌握又回来了」。
    assert.equal(merged.idiomXp, 520, 'idiomXp 会被云端 max 复活 → 客户端不得清空它');
    assert.equal(merged.idiomBestStreak, 17, 'idiomBestStreak 会被云端 max 复活 → 客户端不得清空它');
    assert.deepEqual(
      [...merged.shenlunMasteredIds].sort(),
      ['sl_1', 'sl_2'],
      '申论已掌握会被并集复活 → 客户端不得清空它'
    );
  }
});

test('resetAt T8：非法水位（字符串 / null / NaN / Infinity / 负数）归一为 0，不过滤也不落 NaN', () => {
  const existing = createEmptyPayload();
  existing.records = [makeRecord('r_keep', RESET_T - 1000)];

  for (const bad of ['abc', null, undefined, Number.NaN, Number.POSITIVE_INFINITY, -1, 0]) {
    const dirty = createEmptyPayload();
    dirty.resetAt = bad;
    const merged = mergeSyncPayloads(existing, dirty);
    assert.equal(merged.resetAt, 0, `非法水位 ${String(bad)} 必须归一为 0（否则落库变成 null）`);
    assert.equal(merged.records.length, 1, `非法水位 ${String(bad)} 不得触发过滤：宁可少删，不能误删`);
  }

  // 合法水位不受加固影响
  const good = createEmptyPayload();
  good.resetAt = RESET_T;
  assert.equal(mergeSyncPayloads(existing, good).records.length, 0, '合法水位仍必须过滤');
  assert.equal(mergeSyncPayloads(existing, good).resetAt, RESET_T, '合法水位必须原样带出');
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

test('idiom library (73 groups, 800+ unique words) and Baicizhan SRS scheduling + confusable distractors + dedup', () => {
  assert.ok(IDIOM_GROUPS.length >= 73, `应包含至少 73 组高频成语，实际 ${IDIOM_GROUPS.length}`);
  assert.ok(IDIOM_LIBRARY.length >= 800, `扩充后词库应 >= 800 词，实际 ${IDIOM_LIBRARY.length}`);
  assert.equal(IDIOM_LIBRARY.length, CONTENT_STATS.idioms, 'IDIOM_LIBRARY 数量需与 CONTENT_STATS.idioms 保持一致');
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
  assert.equal(FORMAL_TERM_PAIRS.length, 200);
  assert.equal(SHENLUN_FORMAT_QUICK_RULES.length, 4);
  for (const q of quiz) {
    assert.ok(q.answerIndex >= 0 && q.answerIndex < q.options.length);
  }
});

/**
 * 答案位置防回归。
 *
 * 背景：理论卡小测与申论公文格式小测曾经 answerIndex 一律写 0（答案永远是 A），
 * 做题的人三题就能摸出规律，等于白送分。本轮已把正确项打散到四个位置。
 *
 * 这里只锁「四个位置都至少出现过一次」，不锁具体分布——新增题目可以自由编排，
 * 但不能再整体塌回 A。具体次数会打印在失败信息里，便于定位。
 */
test('quiz answer keys never collapse to one position (theory cards / doc formats / pol-econ)', () => {
  const assertSpread = (items, label) => {
    assert.ok(items.length >= 10, `${label} 题量过少（${items.length} 道），不足以判断分布`);
    const counts = [0, 0, 0, 0];
    for (const q of items) {
      assert.ok(
        Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < 4,
        `${label} 的 answerIndex 越界：${q.answerIndex}`
      );
      counts[q.answerIndex] += 1;
    }
    const missing = counts.map((c, i) => (c === 0 ? 'ABCD'[i] : null)).filter(Boolean);
    assert.deepEqual(
      missing,
      [],
      `${label} 的答案位置塌陷，缺少 ${missing.join('/')}；当前分布 A/B/C/D = ${counts.join('/')}。` +
        ' 新增题目时请把正确项打散到四个位置。'
    );
  };

  assertSpread(
    POLITICAL_THEORY_CARDS.flatMap((card) => card.quizzes),
    '政治理论精选卡小测'
  );
  assertSpread(DOC_FORMAT_QUIZ, '申论公文格式小测');
  assertSpread(POL_ECON_QUIZZES, '政治经济学小测');
});

test('content stats mirror the real built-in libraries (first-screen bundle guard)', () => {
  assert.equal(CONTENT_STATS.logicFillDrills, IDIOM_CONTEXT_DRILLS.length);
  assert.equal(
    CONTENT_STATS.anhuiDrills,
    IDIOM_CONTEXT_DRILLS.filter((d) => d.tag === '安徽真题').length
  );
  assert.equal(CONTENT_STATS.idiomGroups, IDIOM_GROUPS.length);
  assert.equal(CONTENT_STATS.idioms, IDIOM_LIBRARY.length);
  assert.equal(CONTENT_STATS.confusablePairs, CONFUSABLE_WORD_PAIRS.length);
  assert.equal(CONTENT_STATS.verbalSentenceDrills, VERBAL_SENTENCE_DRILLS.length);
  assert.equal(CONTENT_STATS.commonSenseDrills, COMMON_SENSE_DRILLS.length);
  assert.equal(CONTENT_STATS.shenlunCountermeasures, SHENLUN_COUNTERMEASURES.length);
  assert.equal(CONTENT_STATS.officialDocFormats, OFFICIAL_DOC_FORMATS.length);
  assert.equal(CONTENT_STATS.anhuiCaseMaterials, ANHUI_CASE_MATERIALS.length);
  assert.equal(CONTENT_STATS.formalTermPairs, FORMAL_TERM_PAIRS.length);
  assert.equal(CONTENT_STATS.theoryCards, POLITICAL_THEORY_CARDS.length);
  assert.equal(
    CONTENT_STATS.readingFragments,
    READING_FRAGMENT_DRILLS.length,
    '片段阅读条数与 contentStats.readingFragments 不一致（首页会显示过期数字）'
  );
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

  // 政治理论精选包：只锁「版本号格式 + 对外公布数一致 + 内容不缩水 + id 唯一」，
  // 不写死具体张数，教研补卡（22 → 25 → …）无需回来改测试。
  assert.match(
    THEORY_PACK_VERSION,
    /^\d{4}\.\d{2}\.w\d+$/,
    `THEORY_PACK_VERSION 应形如 2026.12.w4，实际：${THEORY_PACK_VERSION}`
  );
  assert.equal(
    POLITICAL_THEORY_CARDS.length,
    CONTENT_STATS.theoryCards,
    '政治理论卡片数与 contentStats.theoryCards 不一致（首页会显示过期数字）'
  );
  assert.ok(
    POLITICAL_THEORY_CARDS.length >= 22,
    `政治理论卡片不得少于 22 张（内容不得缩水），实际 ${POLITICAL_THEORY_CARDS.length}`
  );
  const theoryCardIds = new Set();
  for (const card of POLITICAL_THEORY_CARDS) {
    assert.ok(card.sourceName && card.originalQuote && card.plainExplain);
    assert.ok(card.quizzes.length >= 1);
    assert.ok(!theoryCardIds.has(card.id), `政治理论卡片 id 重复：${card.id}`);
    theoryCardIds.add(card.id);
  }

  // Real exam context logic-fill drills (147 drills: 49 Anhui real exam + 48 hand-crafted + 40 expansion + 10 extension)
  // 用下限 + CONTENT_STATS 镜像断言，不写死精确数字：补题不该让测试变红，删题仍然会被拦住。
  assert.ok(IDIOM_CONTEXT_DRILLS.length >= 140, `逻辑填空题量异常偏少：${IDIOM_CONTEXT_DRILLS.length}`);
  const anhuiBatch = buildIdiomContextBatch('安徽真题', 20);
  assert.equal(anhuiBatch.length, 20);
  const dualBatch = buildIdiomContextBatch('双空综合', 10);
  assert.equal(dualBatch.length, 10);
  const drillIds = new Set();
  for (const d of IDIOM_CONTEXT_DRILLS) {
    assert.equal(d.options.length, 4, `Drill ${d.id} must have 4 options`);
    assert.ok(d.answerIndex >= 0 && d.answerIndex < 4, `Drill ${d.id} answerIndex out of range`);
    assert.ok(d.analysis.length > 0, `Drill ${d.id} missing analysis`);
    assert.ok(d.keyPoint && d.keyPoint.length > 0, `Drill ${d.id} missing keyPoint`);
    assert.ok(d.sentence.includes('______'), `Drill ${d.id} sentence must contain a blank`);
    assert.equal(new Set(d.options).size, 4, `Drill ${d.id} has duplicate options`);
    assert.ok(!drillIds.has(d.id), `Duplicate drill id ${d.id}`);
    drillIds.add(d.id);
  }
  // Every expansion category must be able to supply a full 10-question batch
  for (const tag of ['语境逻辑', '对象与搭配', '感情色彩', '双空综合']) {
    assert.equal(buildIdiomContextBatch(tag, 10).length, 10, `Category ${tag} cannot fill a batch`);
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


test('S1 上限：五个集合各自超出上限时保留最新的 N 条，并回传丢弃数量（绝不静默丢数据）', () => {
  const make = (n, base) =>
    Array.from({ length: n }, (_, i) => ({ id: `id_${i}`, timestamp: base + i * 1000 }));
  const cases = [
    ['records', SYNC_LIMITS.records, (p, items) => { p.records = items; }],
    ['mistakes', SYNC_LIMITS.mistakes, (p, items) => { p.mistakes = items.map((x) => ({ ...x, mastered: false })); }],
    ['focusSessions', SYNC_LIMITS.focusSessions, (p, items) => { p.focusSessions = items; }],
    ['cognitiveScores', SYNC_LIMITS.cognitiveScores, (p, items) => { p.cognitiveScores = items; }],
    ['mockExams', SYNC_LIMITS.mockExams, (p, items) => { p.mockExams = items; }],
  ];
  for (const [name, limit, fill] of cases) {
    const over = createEmptyPayload();
    fill(over, make(limit + 3, 1_000_000));
    const { payload, dropped } = mergeSyncPayloadsWithStats(createEmptyPayload(), over);
    assert.equal(payload[name].length, limit, `${name} 必须保留上限条数`);
    assert.equal(dropped[name], 3, `${name} 必须回传丢弃了 3 条`);
    // 保留的必须是最新的：最后一条时间戳最大
    const ts = payload[name].map((x) => x.timestamp);
    assert.equal(Math.max(...ts), 1_000_000 + (limit + 2) * 1000, `${name} 丢的必须是最旧的`);
  }
});

test('S1 上限：100 天备考期的真实用量不会撞线（按每天 6 组 / 20 道错题 / 5 次专注 / 1 次模考 / 3 次思维训练）', () => {
  const DAYS = 100;
  const perDay = { records: 6, mistakes: 20, focusSessions: 5, cognitiveScores: 3, mockExams: 1 };
  const p = createEmptyPayload();
  for (const [name, per] of Object.entries(perDay)) {
    p[name] = Array.from({ length: per * DAYS }, (_, i) => ({ id: `${name}_${i}`, timestamp: 1_700_000_000_000 + i * 1000 }));
  }
  const { payload, dropped } = mergeSyncPayloadsWithStats(createEmptyPayload(), p);
  for (const [name, per] of Object.entries(perDay)) {
    assert.equal(dropped[name], 0, `${name} 在 100 天内不应被截断（上限 ${SYNC_LIMITS[name]}，用量 ${per * DAYS}）`);
    assert.equal(payload[name].length, per * DAYS, `${name} 必须一条不丢`);
  }
});

test('S1 上限：未超限时 dropped 全为 0，且 mergeSyncPayloads 与 WithStats 结果一致', () => {
  const a = createEmptyPayload();
  a.records = [{ id: 'r1', timestamp: 10 }];
  const b = createEmptyPayload();
  b.records = [{ id: 'r2', timestamp: 20 }];
  // 两个函数各自取一次 Date.now() 写 updatedAt（storage.ts 的 Math.max(..., Date.now())）。
  // 两次调用跨毫秒边界时 deepEqual 会因 1ms 差偶发变红——门禁假红比漏检更伤信任。
  // 钉住时钟再比：既保留「逐字段一致」的原意（含 updatedAt），又不受真实时间影响。
  const realNow = Date.now;
  Date.now = () => 1_800_000_000_000;
  try {
    const withStats = mergeSyncPayloadsWithStats(a, b);
    assert.deepEqual(withStats.dropped, { records: 0, mistakes: 0, focusSessions: 0, cognitiveScores: 0, mockExams: 0 });
    assert.deepEqual(withStats.payload, mergeSyncPayloads(a, b));
    assert.equal(withStats.payload.updatedAt, 1_800_000_000_000, 'updatedAt 必须取当前时钟');
  } finally {
    Date.now = realNow;
  }
});

/* ============================================================================
 * S3 · 考试参数表 ↔ 专注预设 / 分段流 同源（packages/core/src/examProfile.ts）
 * ============================================================================
 * 病灶：资料分析在 FOCUS_PRESETS 是 20 分钟 / 建议 20 题，在 DEFAULT_EXAM_TIMELINE 是
 * 25 分钟（每题 60 秒 vs 75 秒，差 25%）。两处各写一份字面量，改一处不会提醒另一处。
 * 现在两张表的分钟数都从 ANHUI_2026_EXAM_PROFILE 派生，各配一条反向夹具：
 * 改动输入后同一条断言必须变红，否则守卫就是空的。
 *
 * 注意：真卷 120 分钟（profile.officialMinutes，来源「经验值」）独立存在，
 * **不参与**「合计相等」断言 —— 计划合计只累加 available 的段，允许与真卷有差值，
 * 不靠压缩某个板块去凑 120。
 * ========================================================================== */

const examProfile = getExamProfile('anhui_2026');

test('考试参数表：未核的题量一律 null（不填区间中值），每个数值都有出处', () => {
  assert.equal(getExamProfile(ANHUI_2026_EXAM_PROFILE.id), ANHUI_2026_EXAM_PROFILE);

  const politics = getSectionProfile(examProfile.id, 'politics');
  assert.ok(politics, '缺政治理论板块');
  assert.equal(politics.questionCount.value, 12, '政治理论 Q1–Q12 已过卷面');
  assert.equal(politics.questionCount.source, '回忆版已核');

  for (const id of ['common', 'quant', 'verbal', 'judgment', 'data', 'sheet']) {
    const section = getSectionProfile(examProfile.id, id);
    assert.ok(section, `缺板块 ${id}`);
    assert.equal(section.questionCount.value, null, `${id} 题量未核，必须是 null 而不是猜的数字`);
    assert.equal(section.questionCount.source, '待核实');
  }
  assert.equal(examProfile.totalQuestionCount.value, null, '总题量未核，必须是 null');
  assert.equal(examProfile.officialMinutes.value, 120);
  assert.equal(examProfile.officialMinutes.source, '经验值');
  assert.ok(
    examProfile.officialMinutes.evidence.includes('未经卷面核实'),
    '120 分钟必须写清依据（沿用 v0.0.6 分段流合计，非卷面核实）'
  );
});

test('考试参数表硬规则：null ⇔ 待核实；hardPreset 只在分钟数有依据时为 true', () => {
  const fields = [
    examProfile.officialMinutes,
    examProfile.totalQuestionCount,
    ...examProfile.sections.flatMap((s) => [s.questionCount, s.officialMinutes, s.suggestedMinutes]),
  ];
  for (const field of fields) {
    assert.equal(
      field.value === null,
      field.source === '待核实',
      `source 与值不一致：${field.evidence}`
    );
  }

  const hard = examProfile.sections.filter((s) => s.hardPreset);
  assert.deepEqual(
    hard.map((s) => [s.id, s.suggestedMinutes.value]),
    [['judgment', 32], ['data', 24]],
    '硬预设只应有判断推理 32 / 资料分析 24'
  );
  for (const section of hard) {
    assert.notEqual(section.suggestedMinutes.value, null, 'hardPreset 不能建立在待核实的分钟数上');
  }
});

test('同源断言①：分段流合计 === 参数表派生合计（只算 available 段）', () => {
  // 两条独立遍历路径（分段流数组 vs 参数表），用派生值比较，不写死 120
  assert.equal(sumStageMinutes(DEFAULT_EXAM_TIMELINE), getTotalMinutes(examProfile));

  // 反向夹具：把资料分析段的分钟数改掉，同一条断言必须变红
  const tamperedTimeline = DEFAULT_EXAM_TIMELINE.map((stage) =>
    stage.id === 'data' ? { ...stage, minutes: stage.minutes + 6 } : stage
  );
  assert.notEqual(
    sumStageMinutes(tamperedTimeline),
    getTotalMinutes(examProfile),
    '分段流被改后合计仍然相等 → 这条守卫是空的'
  );
});

test('同源断言②：硬预设分钟必须与分段流同板块同源', () => {
  const mismatches = (presets, stages) =>
    presets
      .filter((p) => p.hardPreset && p.sectionId)
      .filter((p) => {
        const stage = stages.find((s) => s.id === p.sectionId);
        return !stage || stage.minutes !== p.minutes;
      });

  const hard = FOCUS_PRESETS.filter((p) => p.hardPreset);
  // 按集合比较，不锁顺序：PRESET_SPECS 的排列顺序不是契约的一部分。
  assert.deepEqual([...hard.map((p) => p.id)].sort(), ['data_20', 'logic_35'], '硬预设只应有判断推理与资料分析');
  assert.deepEqual(
    mismatches(FOCUS_PRESETS, DEFAULT_EXAM_TIMELINE).map((p) => p.id),
    [],
    '硬预设与分段流不同源（资料 20 vs 25 就是这么来的）'
  );

  // 反向夹具：改掉硬预设的分钟数而不动分段流，同一条断言必须变红
  const tamperedPresets = FOCUS_PRESETS.map((p) =>
    p.id === 'data_20' ? { ...p, minutes: p.minutes - 5 } : p
  );
  assert.deepEqual(
    mismatches(tamperedPresets, DEFAULT_EXAM_TIMELINE).map((p) => p.id),
    ['data_20'],
    '硬预设被改后仍然通过 → 这条守卫是空的'
  );
});

test('预设 / 分段流结构契约：旧 id 保留、段 id 走新契约、题数从参数表派生', () => {
  assert.deepEqual(
    DEFAULT_EXAM_TIMELINE.map((s) => s.id),
    ['common', 'verbal', 'judgment', 'data', 'quant', 'sheet'],
    'logic → judgment 是唯一改名；顺序沿用 v0.0.6（政治理论未核，暂不铺进分段流）'
  );
  assert.deepEqual(
    FOCUS_PRESETS.map((p) => p.id),
    ['data_20', 'logic_35', 'verbal_30', 'quant_15', 'common_10', 'pomodoro_25', 'mock_120'],
    'preset 自身 id 保留不动'
  );
  assert.equal(FOCUS_PRESETS.find((p) => p.id === 'data_20').minutes, 24, '资料按给定 24 分钟');
  assert.equal(FOCUS_PRESETS.find((p) => p.id === 'logic_35').minutes, 32, '判断按 30~35 取中 32');
  assert.equal(FOCUS_PRESETS.find((p) => p.id === 'pomodoro_25').sectionId, null);
  assert.equal(FOCUS_PRESETS.find((p) => p.id === 'mock_120').sectionId, null);
  assert.equal(FOCUS_PRESETS.find((p) => p.id === 'mock_120').minutes, 120, '全真模考取真卷总时长');

  for (const preset of FOCUS_PRESETS) {
    if (preset.sectionId === null) {
      assert.equal(preset.questionCount, null, `${preset.id} 不是板块预设，题数必须 null`);
      continue;
    }
    const section = getSectionProfile(examProfile.id, preset.sectionId);
    assert.ok(section, `${preset.id} 指向不存在的板块 ${preset.sectionId}`);
    assert.equal(preset.questionCount, section.questionCount.value, `${preset.id} 题数未与参数表同源`);
  }

  // 两张表确实是参数表的纯派生结果（不是又一份手写字面量）
  assert.deepEqual(DEFAULT_EXAM_TIMELINE, buildExamTimeline(examProfile));
  assert.deepEqual(FOCUS_PRESETS, buildFocusPresets(examProfile));
});

test('讲义专题挖空数索引与真实数据逐项一致（lectureMeta 不得引用讲义正文）', () => {
  const real = new Map(
    MARK_LECTURE_PARTS.flatMap((part) => part.topics.map((topic) => [topic.id, topic.blankCount]))
  );
  assert.deepEqual(
    Object.keys(MARK_LECTURE_TOPIC_BLANKS).sort(),
    [...real.keys()].sort(),
    'lectureMeta 的专题清单必须与 markLecture 完全一致'
  );
  for (const [id, blanks] of real) {
    assert.equal(MARK_LECTURE_TOPIC_BLANKS[id], blanks, `${id} 的挖空数索引已过期`);
  }
  const sum = Object.values(MARK_LECTURE_TOPIC_BLANKS).reduce((a, b) => a + b, 0);
  assert.equal(sum, MARK_LECTURE_META.totalBlanks, '索引合计必须等于 totalBlanks');
});

/* ============================================================================
 * 回归：随机题生成器的非法入参必须显式报错，合法路径保持原样
 * ============================================================================
 * 三条缺陷的共同点是「非法入参静默产出残缺结构」，其中舒尔特超大尺寸还会先分配
 * 再崩溃（65536 → RangeError，46341 → OOM 杀进程），所以断言里绝不真的构造大数组，
 * 只验证调用会抛错。
 * ========================================================================== */
test('回归：百化分 note 真实性 + 数独/闪电心算/舒尔特对非法入参必须抛错，合法路径不变', async () => {
  const { createSchulteGrid, createFlashMathRound } = await import('../dist/esm/index.js');

  // 1. 1/11 的 note 曾写「9.09% 与 1/9 互为倒数镜像」：1/9 × 1/11 = 1/99 ≠ 1，属错知识。
  const eleventh = PERCENT_FRACTIONS.find((item) => item.fraction === '1/11');
  const ninth = PERCENT_FRACTIONS.find((item) => item.fraction === '1/9');
  assert.ok(eleventh?.note, '1/11 必须保留 note');
  assert.ok(!eleventh.note.includes('互为倒数'), `note 不得再声称互为倒数：${eleventh.note}`);
  assert.ok(!eleventh.note.includes('镜像'), `note 不得再声称镜像：${eleventh.note}`);
  assert.ok(Math.abs(eleventh.decimal * 100 - 9.0909) < 0.001, '1/11 ≈ 9.09% 必须成立');
  assert.ok(
    eleventh.note.includes('9.09') && eleventh.note.includes('11.1'),
    `note 里的数字必须对应 1/11（9.09%）与 1/9（11.1%）：${eleventh.note}`
  );
  assert.ok(ninth.decimal > eleventh.decimal, '1/9 必须大于 1/11，note 的大小比较方向才成立');

  // 2. 非法数独尺寸曾返回 puzzle 25 / solution 9 的残缺题（5）或一道没有空格的题（3）。
  for (const bad of [5, 7, 3]) {
    assert.throws(
      () => createSudokuPuzzle(bad),
      /createSudokuPuzzle: size 必须是 4 \/ 6 \/ 9/,
      `createSudokuPuzzle(${bad}) 必须抛错并写明合法取值`
    );
  }

  // 3. length=0 曾返回 { numbers: [NaN], answer: NaN }（对空数组写 numbers[0] 撑出 NaN）。
  for (const bad of [0, 2.5, -1]) {
    assert.throws(
      () => createFlashMathRound(bad, 35),
      /createFlashMathRound: length 必须是 ≥1 的整数/,
      `createFlashMathRound(${bad}, 35) 必须抛错`
    );
  }

  // 4. 超大/非整数尺寸：只断言抛错，不能触发真实分配（46341 会 OOM 杀进程）。
  for (const bad of [65536, 46341, -3, 2.5, 0, 21]) {
    assert.throws(
      () => createSchulteGrid(bad),
      /createSchulteGrid: size 必须是 1 到 20 的整数/,
      `createSchulteGrid(${bad}) 必须抛错且先校验再分配`
    );
  }

  // 5. 反向夹具：4/6/9 数独、7 阶舒尔特、5 步闪电心算必须照旧工作。
  for (const size of [4, 6, 9]) {
    const p = createSudokuPuzzle(size);
    assert.equal(p.puzzle.length, size * size);
    assert.equal(p.solution.length, size * size);
    assert.ok(p.puzzle.every((v) => Number.isInteger(v) && v >= 0 && v <= size), `size=${size} 的 puzzle 出现非法格`);
    assert.ok(p.solution.every((v) => Number.isInteger(v) && v >= 1 && v <= size), `size=${size} 的 solution 出现非法格`);
    assert.ok(p.puzzle.includes(0), `size=${size} 的题面至少要有一个空格`);
  }

  const grid = createSchulteGrid(7);
  assert.equal(grid.length, 49);
  assert.deepEqual([...grid].sort((a, b) => a - b), Array.from({ length: 49 }, (_, i) => i + 1));

  const round = createFlashMathRound(5, 35);
  assert.equal(round.numbers.length, 5);
  assert.equal(round.answer, round.numbers.reduce((acc, n) => acc + n, 0));
  assert.ok(round.numbers[0] > 0, '首项必须为正');
});

test('data_analysis: base_share 基期比重恒 ≤95% 且可独立重算；正文与解析无负号黏连', () => {
  const difficulties = ['easy', 'medium', 'hard'];
  const presentations = ['formula', 'material'];
  const parseRate = (cell) => Number.parseFloat(String(cell).replace('%', ''));

  let sampled = 0;
  let over95 = 0;
  let maxShare = 0;
  let negativeNarrative = 0;

  for (const difficulty of difficulties) {
    for (const presentation of presentations) {
      // 72 批 × 50 题 = 3600 题/组合，6 组合合计 21600 题
      for (let batchIndex = 0; batchIndex < 72; batchIndex += 1) {
        const batch = generateDataAnalysisBatch('base_share', difficulty, 50, presentation, 'fill');
        for (const q of batch) {
          sampled += 1;
          assert.equal(q.subType, 'base_share', 'base_share 题目的 subType 必须保持 base_share');
          assert.ok(q.subTypeLabel, 'base_share 题目必须带 subTypeLabel');

          let A;
          let B;
          let r1;
          let r2;
          if (presentation === 'material') {
            assert.equal(q.materialTable?.rows?.length, 2, 'material 模式必须给出两行数据表');
            const rows = q.materialTable.rows;
            A = Number(rows[0][1]);
            r1 = parseRate(rows[0][2]);
            B = Number(rows[1][1]);
            r2 = parseRate(rows[1][2]);
            // 材料表增速列保留带符号原值，负号不能被正文的“同比”措辞规则一起吞掉
            assert.equal(String(rows[0][2]), `${r1}%`, '表格增速列不得丢掉负号');
            assert.equal(String(rows[1][2]), `${r2}%`, '表格增速列不得丢掉负号');
            assert.ok(!/同比增长\s*-/.test(q.materialText), `正文不得出现“同比增长-”：${q.materialText}`);
            assert.ok(!/同比增速为\s*-/.test(q.materialText), `正文不得出现“同比增速为-”：${q.materialText}`);
            if (/同比下降/.test(q.materialText)) negativeNarrative += 1;
          } else {
            const m = /A=(\d+)\(r₁=(-?[\d.]+)%\)\s+B=(\d+)\(r₂=(-?[\d.]+)%\)/.exec(q.prompt);
            assert.ok(m, `无法从题干解析 A/B/r：${q.prompt}`);
            A = Number(m[1]);
            r1 = Number(m[2]);
            B = Number(m[3]);
            r2 = Number(m[4]);
          }

          // 用表格/题干里的展示值独立重算，不依赖 expectedValue
          const recomputed = (A / B) * ((1 + r2 / 100) / (1 + r1 / 100)) * 100;
          assert.ok(recomputed > 0, `基期比重必须为正：${recomputed}`);
          assert.ok(
            recomputed <= 95,
            `基期比重必须 ≤95%（不得出现部分大于整体）：${recomputed.toFixed(3)}（A=${A}, B=${B}, r1=${r1}%, r2=${r2}%）`
          );
          assert.ok(
            Math.abs(q.expectedValue - recomputed) <= 0.15,
            `expectedValue=${q.expectedValue} 与按表格/题干独立重算的 ${recomputed.toFixed(3)} 不符`
          );
          assert.ok(!/\+ -/.test(q.explanation), `解析不得出现“+ -”黏连：${q.explanation}`);
          assert.ok(!/ - -/.test(q.explanation), `解析不得出现“- -”黏连：${q.explanation}`);
          over95 += recomputed > 95 ? 1 : 0;
          maxShare = Math.max(maxShare, recomputed);
        }
      }
    }
  }

  assert.equal(sampled, 21600, '采样量必须覆盖 3 难度 × 2 呈现');
  assert.equal(over95, 0, `基期比重越过 95% 的题目数必须为 0，实际 ${over95}（max=${maxShare.toFixed(3)}）`);

  // 全题型正文与解析回归：负增长只写“同比下降”，且表格负号保留
  const allTypes = DATA_ANALYSIS_ITEMS.filter((item) => item.id !== 'one_table').map((item) => item.id);
  let textChecked = 0;
  let negativeAcrossTypes = 0;
  for (const type of allTypes) {
    for (const difficulty of difficulties) {
      for (const presentation of presentations) {
        for (let i = 0; i < 40; i += 1) {
          const q = generateDataAnalysisBatch(type, difficulty, 1, presentation, 'fill')[0];
          textChecked += 1;
          const text = q.materialText ?? '';
          assert.ok(!/同比增长\s*-/.test(text), `${type}/${presentation} 正文出现“同比增长-”：${text}`);
          assert.ok(!/同比增速为\s*-/.test(text), `${type}/${presentation} 正文出现“同比增速为-”：${text}`);
          assert.ok(!/\+ -/.test(q.explanation), `${type} 解析出现“+ -”黏连：${q.explanation}`);
          assert.ok(!/ - -/.test(q.explanation), `${type} 解析出现“- -”黏连：${q.explanation}`);
          if (/同比下降/.test(text)) negativeAcrossTypes += 1;
        }
      }
    }
  }
  assert.equal(textChecked, allTypes.length * 3 * 2 * 40, '全题型文案检查覆盖面不足');
  assert.ok(negativeNarrative + negativeAcrossTypes > 0, '负增长路径必须被样本覆盖（应出现“同比下降”）');
});

test('Batch 3：数量母题公式库与错题 SRS 合并语义', () => {
  const quantFormulas = CORE_FORMULAS.filter((f) => f.group === '数量母题');
  assert.ok(quantFormulas.length >= 8, '数量母题速查卡片不得少于 8 条');
  assert.ok(EXAM_TRAPS.length >= 9, '高频避坑卡应含平均数/年均对比');

  const p1 = createEmptyPayload();
  p1.mistakes.push({
    id: 'm_srs',
    timestamp: 1000,
    category: 'data_analysis',
    subType: 'base_share',
    subTypeLabel: '基期比重',
    prompt: 'A/B',
    userAnswer: '10%',
    expectedAnswer: '20%',
    formula: 'P',
    explanation: 'exp',
    mastered: false,
    causeTag: '公式记混',
    reviewCount: 1,
    nextReviewAt: 5000,
  });
  const p2 = createEmptyPayload();
  p2.mistakes.push({
    id: 'm_srs',
    timestamp: 1000,
    category: 'data_analysis',
    subType: 'base_share',
    subTypeLabel: '基期比重',
    prompt: 'A/B',
    userAnswer: '10%',
    expectedAnswer: '20%',
    formula: 'P',
    explanation: 'exp',
    mastered: true,
    reviewCount: 2,
    nextReviewAt: 9000,
  });
  const merged = mergeSyncPayloads(p1, p2);
  assert.equal(merged.mistakes.length, 1);
  assert.equal(merged.mistakes[0].mastered, true);
  assert.equal(merged.mistakes[0].reviewCount, 2);
  assert.equal(merged.mistakes[0].nextReviewAt, 9000);
  assert.equal(merged.mistakes[0].causeTag, '公式记混');
});



