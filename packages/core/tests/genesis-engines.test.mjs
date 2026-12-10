import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CUBE_FACES_META,
  DATA_CHART_FINDER_SETS,
  ESSAY_BUILDER_BLOCKS,
  EXTRA_HIGH_FREQ_IDIOMS,
  EXTRA_IDIOM_GROUPS,
  FSRS_DEFAULT_WEIGHTS,
  HIGH_FREQ_TWO_CHAR_LEXICON,
  IDIOM_CLARITY_OVERRIDES,
  IDIOM_CONTEXT_DRILLS,
  IDIOM_GROUPS,
  IDIOM_LIBRARY,
  KNOWLEDGE_GRAPH_EDGES,
  KNOWLEDGE_GRAPH_NODES,
  LAW_SCENARIO_DRILLS,
  PITFALL_MUSEUM,
  POLITICAL_CONFUSABLE_DRILLS,
  PROVINCE_SHENLUN_PACKS,
  QUANT_INSTANT_KILL_DRILLS,
  SHENLUN_FOUR_STEP_CASES,
  VERBAL_XRAY_CASES,
  computeCircadianRhythm,
  computeFsrsRetrievability,
  computeScorePrediction,
  computeUrgentRescueQueue,
  createEmptyPayload,
  generateCountdownRoadmap,
  generateCubeFoldQuestion,
  lookupWordClarity,
  mergeSyncPayloads,
  parseCustomClozeNote,
  sanitizeImportedPayload,
  scheduleFsrsCard,
} from '../dist/esm/index.js';

test('FSRS-5 记忆调度算法：良好评分稳步拉长稳定度，重来显著衰减稳定度', () => {
  assert.equal(FSRS_DEFAULT_WEIGHTS.initialStability.length, 4);
  const now = 1_750_000_000_000;
  const r0 = computeFsrsRetrievability(0, 3);
  const r5 = computeFsrsRetrievability(15, 3);
  assert.equal(r0, 1);
  assert.ok(r5 < r0 && r5 > 0, '随时间推移可提取率必须下降');

  const first = scheduleFsrsCard(null, 3, now, 'card_1');
  assert.equal(first.reps, 1);
  assert.ok(first.stability > 2);

  const goodNext = scheduleFsrsCard(first, 3, now + 3 * 86400_000);
  assert.ok(goodNext.stability > first.stability, '按时复习且答 Good 后稳定度应增长');

  const lapsed = scheduleFsrsCard(goodNext, 1, now + 6 * 86400_000);
  assert.ok(lapsed.stability < goodNext.stability, '答 Again 遗忘后稳定度应大幅衰减');
  assert.equal(lapsed.lapses, 1);
});

test('90秒抢救队列、24h节律分析与考场分数预测', () => {
  const now = 1_750_000_000_000;
  const queue = computeUrgentRescueQueue({}, [], {}, {}, now, 6);
  assert.equal(queue.length, 6);
  for (let i = 1; i < queue.length; i++) {
    assert.ok(queue[i - 1].retrievability <= queue[i].retrievability, '抢救队列应按最低可提取率排序');
  }

  const fakeRecs = [
    {
      id: 'rec_1',
      timestamp: new Date(2026, 11, 6, 9, 30).getTime(),
      category: 'data_analysis',
      subType: 'base_period',
      subTypeLabel: '基期',
      totalCount: 10,
      correctCount: 9,
      durationMs: 220_000,
    },
    {
      id: 'rec_2',
      timestamp: new Date(2026, 11, 6, 20, 15).getTime(),
      category: 'idioms',
      subType: 'quiz',
      subTypeLabel: '成语',
      totalCount: 10,
      correctCount: 6,
      durationMs: 180_000,
    },
  ];
  const circadian = computeCircadianRhythm(fakeRecs, []);
  assert.equal(circadian.slots.length, 6);
  assert.ok(circadian.goldenStudyLabel.includes('上午'), '应识别 9:30 的 90% 高精度上午时段');

  const pred = computeScorePrediction(fakeRecs, [], []);
  assert.equal(pred.axes.length, 6);
  assert.ok(pred.estimatedScore >= 35 && pred.estimatedScore <= 92);
  assert.equal(pred.topRoiTargets.length, 3);
  assert.ok(pred.weeklyPrescription.length >= 2);
});

test('便携成语大扩充与通俗化释义质检：800+ 零重复成语、0 短释义、180 语境题与高频双字词速查', () => {
  assert.ok(IDIOM_GROUPS.length >= 73, `应至少包含 73 个分组，实际 ${IDIOM_GROUPS.length}`);
  assert.ok(EXTRA_IDIOM_GROUPS.length >= 3, '应包含新增的第 71-73 逻辑高频补全分组');
  assert.ok(IDIOM_LIBRARY.length >= 800, `成语总库应扩容至 800+，实际 ${IDIOM_LIBRARY.length}`);
  assert.ok(IDIOM_CONTEXT_DRILLS.length >= 180, `语境逻辑填空应扩容至 180+，实际 ${IDIOM_CONTEXT_DRILLS.length}`);
  assert.ok(Object.keys(IDIOM_CLARITY_OVERRIDES).length >= 55, '模糊短释义与陷阱词应完成通俗重写');
  assert.ok(EXTRA_HIGH_FREQ_IDIOMS.length >= 80, '扩容高价值成语条目数应充足');
  assert.ok(HIGH_FREQ_TWO_CHAR_LEXICON.length >= 100, `高频两字实词速查表应达 100+，实际 ${HIGH_FREQ_TWO_CHAR_LEXICON.length}`);

  // The v0.0.23 batch keeps pinned dictionary senses verbatim. Its separate
  // provenance test checks every exact excerpt, including concise senses.
  const shortIdioms = IDIOM_LIBRARY.filter((i) => !i.id.startsWith('v023_word_') && i.explanation.trim().length <= 12);
  assert.equal(
    shortIdioms.length,
    0,
    `不允许再留存 <=12 字的晦涩/过短成语释义：${shortIdioms.map((x) => `${x.word}(${x.explanation})`).join(', ')}`
  );

  // lookupWordClarity 应同时覆盖 4 字成语与 2 字高频实词，及自定义摘录词
  const clarityIdiom = lookupWordClarity('望其项背');
  assert.ok(clarityIdiom && clarityIdiom.explanation.length > 15 && clarityIdiom.source === 'idiom');
  const clarityTwo = lookupWordClarity('统筹');
  assert.ok(clarityTwo && clarityTwo.explanation.length > 10 && clarityTwo.source === 'lexicon');
  const clarityCustom = lookupWordClarity('自建新词', [
    {
      id: 'c_1',
      groupIndex: 0,
      groupTitle: '个人清单',
      subGroup: '自建',
      word: '自建新词',
      explanation: '用户自己摘录的语境备忘条目',
      tone: '中性',
    },
  ]);
  assert.ok(clarityCustom && clarityCustom.source === 'idiom' && clarityCustom.word === '自建新词');
});

test('3D 六面体、真图表找数、言语X光、数量秒杀、政治找茬、法律情景与坑点博物馆', () => {
  assert.equal(CUBE_FACES_META.length, 6);
  for (let seed = 0; seed < 8; seed++) {
    const cube = generateCubeFoldQuestion(seed);
    assert.equal(cube.netCells.length, 6);
    assert.equal(cube.options.length, 4);
    assert.equal(cube.options.filter((o) => o.isCorrect).length, 1, '有且仅有一个折叠选项不含相对面');
    assert.ok(cube.answerIndex >= 0 && cube.answerIndex < 4);
  }

  assert.ok(DATA_CHART_FINDER_SETS.length >= 6);
  for (const s of DATA_CHART_FINDER_SETS) {
    assert.equal(s.labels.length, s.bars.length);
    assert.equal(s.options.length, 4);
  }

  assert.ok(VERBAL_XRAY_CASES.length >= 8);
  assert.ok(QUANT_INSTANT_KILL_DRILLS.length >= 12);
  assert.ok(POLITICAL_CONFUSABLE_DRILLS.length >= 16);
  assert.ok(LAW_SCENARIO_DRILLS.length >= 12);
  assert.ok(PITFALL_MUSEUM.length >= 24);
});

test('交互知识图谱、考期逆推排课与自定义蓝字自测卡解析', () => {
  assert.ok(KNOWLEDGE_GRAPH_NODES.length >= 18);
  assert.ok(KNOWLEDGE_GRAPH_EDGES.length >= 15);
  const nodeIds = new Set(KNOWLEDGE_GRAPH_NODES.map((n) => n.id));
  for (const edge of KNOWLEDGE_GRAPH_EDGES) {
    assert.ok(nodeIds.has(edge.from) && nodeIds.has(edge.to), `图谱连边指向有效节点 ${edge.from}->${edge.to}`);
  }

  const roadmap = generateCountdownRoadmap('2027-03-14', 4, ['quant', 'shenlun'], '2026-12-07');
  assert.equal(roadmap.stages.length, 4);
  assert.ok(roadmap.daysRemaining > 80);
  assert.ok(roadmap.generatedTodos.length >= 14, '每天应产出多个可导入计划项');
  assert.ok(roadmap.generatedTodos.every((t) => Boolean(t.linkedRoute)));

  const parsed = parseCustomClozeNote(
    '我国经济发展要坚持**高质量发展**，推动==新质生产力==，守好【粮食安全】底线。',
    '测试笔记'
  );
  assert.equal(parsed.blankCount, 3);
  assert.deepEqual(
    parsed.segments.filter((s) => s.isBlank).map((s) => s.text),
    ['高质量发展', '新质生产力', '粮食安全']
  );
});

test('申论多省考情包、积木破题器与四步演变案例', () => {
  assert.equal(PROVINCE_SHENLUN_PACKS.length, 4);
  assert.ok(ESSAY_BUILDER_BLOCKS.length >= 3);
  assert.ok(SHENLUN_FOUR_STEP_CASES.length >= 4);
});

test('FSRS 状态与蓝字自测卡多端增量合并同步保留', () => {
  // Sync preservation test for fsrsStates & customClozeNotes
  const merged = mergeSyncPayloads(
    {
      version: 3,
      updatedAt: 1000,
      preferences: { theme: 'system', keypadOrder: 'asc', stylusMode: false, quickFeedback: false, soundEnabled: true, serverUrl: '', syncKey: '', keypadScale: 1, keypadOffsetX: 0 },
      records: [],
      mistakes: [],
      focusSessions: [],
      cognitiveScores: [],
      fsrsStates: { c1: { cardId: 'c1', stability: 2, difficulty: 4, reps: 1, lapses: 0, lastReviewAt: 1000, dueAt: 2000 } },
    },
    {
      version: 3,
      updatedAt: 2000,
      preferences: { theme: 'system', keypadOrder: 'asc', stylusMode: false, quickFeedback: false, soundEnabled: true, serverUrl: '', syncKey: '', keypadScale: 1, keypadOffsetX: 0 },
      records: [],
      mistakes: [],
      focusSessions: [],
      cognitiveScores: [],
      fsrsStates: { c1: { cardId: 'c1', stability: 4.5, difficulty: 3.8, reps: 2, lapses: 0, lastReviewAt: 2000, dueAt: 6000 } },
      customClozeNotes: [{ id: 'n1', title: '重点', rawText: '**依法治国**', createdAt: 1000, updatedAt: 2000 }],
    }
  );
  assert.equal(merged.fsrsStates?.c1?.stability, 4.5);
  assert.equal(merged.customClozeNotes?.length, 1);

  const sanitized = sanitizeImportedPayload({
    ...createEmptyPayload(),
    planTodos: [
      {
        id: 'p_flex',
        title: '晨读积累',
        subject: 'custom',
        mins: 0,
        period: 'none',
        startTime: '',
        customTag: '  晨读  ',
        date: '2026-12-07',
        done: false,
        updatedAt: 3000,
      },
      {
        id: 'p_range',
        title: '行测专项',
        subject: 'custom',
        mins: 90,
        period: 'morning',
        startTime: '09:00',
        endTime: '10:30',
        date: '2026-12-07',
        done: false,
        updatedAt: 3000,
      },
    ],
  });
  assert.equal(sanitized.planTodos?.length, 2);
  assert.equal(sanitized.planTodos?.[0]?.mins, 0);
  assert.equal(sanitized.planTodos?.[0]?.customTag, '晨读');
  assert.equal(sanitized.planTodos?.[1]?.endTime, '10:30');
});
