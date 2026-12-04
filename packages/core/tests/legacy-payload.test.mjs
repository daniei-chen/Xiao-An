import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyPayload, migratePayload } from '../dist/esm/index.js';

/* ============================================================================
 * 升级无损：旧存档 JSON → 当前 SyncPayload
 * ----------------------------------------------------------------------------
 * 覆盖 v1 / v2 / v3 三代本机存档。每个用例的检查口径一致：
 *   - 六类集合 + 两个经验值 + 两个申论 id 列表逐项不丢（长度 / id 集合 / 逐条内容）；
 *   - 旧版没有的字段补成 createEmptyPayload() 默认值（空对象 / 空数组 / 0）；
 *   - preferences.targetExamDate 的 2027-03-13 → 2027-03-14 迁移生效；
 *   - 顶层字段集合与当前结构完全一致（不得多也不得少）。
 * 最后一条反向断言把 v3 的 records 删掉一条，证明上面的「不丢」检查会红。
 * ========================================================================== */

const EXAM_NAME = '2027安徽省考';
const LEGACY_EXAM_DATE = '2027-03-13';
const FIXED_EXAM_DATE = '2027-03-14';

/** v1：没有 theoryProgress，也没有 lectureProgress */
const V1_RAW = {
  version: 1,
  updatedAt: 1_720_000_000_000,
  resetAt: 0,
  profile: {
    nickname: 'v1 旧版用户',
    avatarPreset: 'xiaoan',
    authProvider: 'local',
    updatedAt: 1_700_000_000_000,
  },
  preferences: {
    theme: 'dark',
    keypadOrder: 'shuffle',
    stylusMode: true,
    quickFeedback: true,
    soundEnabled: false,
    serverUrl: 'https://legacy-1.example.com',
    syncKey: 'legacy-sync-key-1',
    keypadScale: 1.15,
    keypadOffsetX: -6,
    targetExamName: EXAM_NAME,
    targetExamDate: LEGACY_EXAM_DATE,
    toleranceScale: 'relaxed',
    dailyMinutesBudget: 10,
  },
  records: [
    {
      id: 'v1-rec-1',
      timestamp: 1_719_999_000_000,
      category: 'basic_calc',
      subType: 'div',
      subTypeLabel: '截位直除',
      totalCount: 20,
      correctCount: 17,
      durationMs: 90_000,
      paceGrade: '良好',
      difficulty: 'medium',
    },
    {
      id: 'v1-rec-2',
      timestamp: 1_719_998_000_000,
      category: 'data_analysis',
      subType: 'base_share',
      subTypeLabel: '基期比重',
      totalCount: 10,
      correctCount: 8,
      durationMs: 120_000,
      answerMode: 'fill',
    },
  ],
  mistakes: [
    {
      id: 'v1-mis-1',
      timestamp: 1_719_997_000_000,
      category: 'data_analysis',
      subType: 'growth_amount',
      subTypeLabel: '增长量',
      prompt: 'A=401 B=723',
      userAnswer: '312',
      expectedAnswer: '322',
      formula: 'B-A',
      explanation: 'v1 解析',
      mastered: false,
    },
  ],
  focusSessions: [
    {
      id: 'v1-focus-1',
      timestamp: 1_719_996_000_000,
      presetId: 'data_20',
      label: '资料分析 20 分钟',
      targetSeconds: 1200,
      actualSeconds: 1180,
      completed: true,
      note: 'v1 专注',
    },
  ],
  cognitiveScores: [
    {
      id: 'v1-cog-1',
      timestamp: 1_719_995_000_000,
      gameId: 'sudoku',
      gameLabel: '数独',
      score: 88,
      metricText: '6x6 88 分',
      durationMs: 300_000,
    },
  ],
  mockExams: [
    {
      id: 'v1-mock-1',
      timestamp: 1_719_994_000_000,
      title: '2026 国考模考',
      totalScore: 62.5,
      dataAcc: 80,
      logicAcc: 70,
      note: 'v1 模考',
    },
  ],
  idiomProgress: {
    'idiom-v1-1': {
      idiomId: 'idiom-v1-1',
      level: 3,
      nextReviewAt: 1_720_100_000_000,
      seenCount: 12,
      correctCount: 10,
      wrongCount: 2,
      streak: 4,
      lastSeenAt: 1_719_999_500_000,
      independentCorrectCount: 8,
      hintCorrectCount: 2,
      selfRatedCount: 1,
    },
  },
  idiomXp: 120,
  idiomBestStreak: 9,
  customIdioms: [
    {
      id: 'v1-custom-1',
      groupIndex: 0,
      groupTitle: '个人记忆清单',
      subGroup: '我的摘录',
      word: '有的放矢',
      explanation: 'v1 个人词条',
      tone: '中性',
      isCustom: true,
      createdAt: 1_719_000_000_000,
    },
  ],
  shenlunSavedIds: ['sl-v1-1', 'sl-v1-2'],
  shenlunMasteredIds: ['sl-v1-1'],
};

/** v2：有 theoryProgress，没有 lectureProgress */
const V2_RAW = {
  version: 2,
  updatedAt: 1_730_000_000_000,
  resetAt: 0,
  profile: {
    nickname: 'v2 用户',
    avatarPreset: 'xiaoan',
    authProvider: 'account',
    accountUsername: 'chen',
    updatedAt: 1_725_000_000_000,
  },
  preferences: {
    theme: 'light',
    keypadOrder: 'asc',
    stylusMode: false,
    quickFeedback: false,
    soundEnabled: true,
    serverUrl: 'https://legacy-2.example.com',
    syncKey: 'legacy-sync-key-2',
    keypadScale: 1,
    keypadOffsetX: 0,
    targetExamName: EXAM_NAME,
    targetExamDate: LEGACY_EXAM_DATE,
    toleranceScale: 'strict',
    dailyMinutesBudget: 5,
  },
  records: [
    {
      id: 'v2-rec-1',
      timestamp: 1_729_999_000_000,
      category: 'number_series',
      subType: 'power',
      subTypeLabel: '幂次数列',
      totalCount: 15,
      correctCount: 13,
      durationMs: 200_000,
      evaluationKind: 'objective',
    },
    {
      id: 'v2-rec-2',
      timestamp: 1_729_998_000_000,
      category: 'idioms',
      subType: 'mixed',
      subTypeLabel: '成语辨析',
      totalCount: 30,
      correctCount: 26,
      durationMs: 400_000,
    },
    {
      id: 'v2-rec-3',
      timestamp: 1_729_997_000_000,
      category: 'cognitive',
      subType: 'stroop',
      subTypeLabel: '斯特鲁普',
      totalCount: 1,
      correctCount: 1,
      durationMs: 60_000,
    },
  ],
  mistakes: [
    {
      id: 'v2-mis-1',
      timestamp: 1_729_996_000_000,
      category: 'number_series',
      subType: 'power',
      subTypeLabel: '幂次数列',
      prompt: '2, 8, 27, ?',
      userAnswer: '64',
      expectedAnswer: '64',
      formula: 'n^3',
      explanation: 'v2 解析 1',
      mastered: false,
    },
    {
      id: 'v2-mis-2',
      timestamp: 1_729_995_000_000,
      category: 'idioms',
      subType: 'mixed',
      subTypeLabel: '成语辨析',
      prompt: '成语辨析',
      userAnswer: 'A',
      expectedAnswer: 'B',
      formula: '无',
      explanation: 'v2 解析 2',
      mastered: true,
    },
  ],
  focusSessions: [
    {
      id: 'v2-focus-1',
      timestamp: 1_729_994_000_000,
      presetId: 'deep_45',
      label: '深度专注 45 分钟',
      targetSeconds: 2700,
      actualSeconds: 2700,
      completed: true,
    },
  ],
  cognitiveScores: [
    {
      id: 'v2-cog-1',
      timestamp: 1_729_993_000_000,
      gameId: 'stroop',
      gameLabel: '斯特鲁普',
      score: 94,
      metricText: '94 分',
      durationMs: 60_000,
    },
  ],
  mockExams: [
    {
      id: 'v2-mock-1',
      timestamp: 1_729_992_000_000,
      title: '2026 省考模考',
      totalScore: 68,
      commonAcc: 75,
    },
  ],
  idiomProgress: {
    'idiom-v2-1': {
      idiomId: 'idiom-v2-1',
      level: 5,
      nextReviewAt: 1_731_000_000_000,
      seenCount: 40,
      correctCount: 36,
      wrongCount: 4,
      streak: 11,
      lastSeenAt: 1_729_999_500_000,
      slashed: true,
    },
  },
  idiomXp: 340,
  idiomBestStreak: 14,
  customIdioms: [
    {
      id: 'v2-custom-1',
      groupIndex: 1,
      groupTitle: '个人记忆清单',
      subGroup: '我的摘录',
      word: '一蹴而就',
      explanation: 'v2 个人词条',
      collocation: '一蹴而就地解决',
      isCustom: true,
      createdAt: 1_726_000_000_000,
    },
  ],
  shenlunSavedIds: ['sl-v2-1'],
  shenlunMasteredIds: [],
  theoryProgress: {
    'theory-v2-1': {
      cardId: 'theory-v2-1',
      readCount: 3,
      lastReadAt: 1_729_990_000_000,
      saved: true,
      quizPassed: true,
      nextReviewAt: 1_731_000_000_000,
    },
  },
};

/** v3：当前完整结构 */
const V3_RAW = {
  version: 3,
  updatedAt: 1_740_000_000_000,
  resetAt: 1_735_000_000_000,
  profile: {
    nickname: 'v3 用户',
    avatarPreset: 'xiaoan',
    authProvider: 'wechat',
    wechatBound: true,
    updatedAt: 1_739_000_000_000,
  },
  preferences: {
    theme: 'dark',
    keypadOrder: 'desc',
    stylusMode: false,
    quickFeedback: true,
    soundEnabled: true,
    serverUrl: 'https://legacy-3.example.com',
    syncKey: 'legacy-sync-key-3',
    keypadScale: 1.3,
    keypadOffsetX: 8,
    targetExamName: EXAM_NAME,
    targetExamDate: LEGACY_EXAM_DATE,
    toleranceScale: 'standard',
    dailyMinutesBudget: 3,
  },
  records: [
    {
      id: 'v3-rec-1',
      timestamp: 1_739_999_000_000,
      category: 'theory',
      subType: 'card',
      subTypeLabel: '政治理论卡片',
      totalCount: 8,
      correctCount: 7,
      durationMs: 150_000,
    },
    {
      id: 'v3-rec-2',
      timestamp: 1_739_998_000_000,
      category: 'one_table',
      subType: 'double',
      subTypeLabel: '双基期',
      totalCount: 6,
      correctCount: 5,
      durationMs: 110_000,
    },
    {
      id: 'v3-rec-3',
      timestamp: 1_739_997_000_000,
      category: 'basic_calc',
      subType: 'mul_est',
      subTypeLabel: '乘法估算',
      totalCount: 40,
      correctCount: 38,
      durationMs: 300_000,
    },
  ],
  mistakes: [
    {
      id: 'v3-mis-1',
      timestamp: 1_739_996_000_000,
      category: 'theory',
      subType: 'card',
      subTypeLabel: '政治理论卡片',
      prompt: '卡片辨析',
      userAnswer: 'A',
      expectedAnswer: 'C',
      formula: '无',
      explanation: 'v3 解析 1',
      mastered: false,
    },
    {
      id: 'v3-mis-2',
      timestamp: 1_739_995_000_000,
      category: 'one_table',
      subType: 'double',
      subTypeLabel: '双基期',
      prompt: '基期比重',
      userAnswer: '40%',
      expectedAnswer: '50%',
      formula: 'A/B*(1+r2)/(1+r1)',
      explanation: 'v3 解析 2',
      mastered: true,
    },
  ],
  focusSessions: [
    {
      id: 'v3-focus-1',
      timestamp: 1_739_994_000_000,
      presetId: 'sprint_25',
      label: '冲刺 25 分钟',
      targetSeconds: 1500,
      actualSeconds: 1500,
      completed: true,
    },
    {
      id: 'v3-focus-2',
      timestamp: 1_739_993_000_000,
      presetId: 'deep_45',
      label: '深度专注 45 分钟',
      targetSeconds: 2700,
      actualSeconds: 1200,
      completed: false,
      note: '中途打断',
    },
  ],
  cognitiveScores: [
    {
      id: 'v3-cog-1',
      timestamp: 1_739_992_000_000,
      gameId: 'shape_rotate',
      gameLabel: '图形旋转',
      variant: 'triangle',
      score: 91,
      metricText: '91 分',
      durationMs: 90_000,
    },
  ],
  mockExams: [
    {
      id: 'v3-mock-1',
      timestamp: 1_739_991_000_000,
      title: '2027 国考模考',
      totalScore: 71,
      dataAcc: 85,
      logicAcc: 78,
      verbalAcc: 60,
      quantAcc: 72,
      commonAcc: 66,
      note: 'v3 模考',
    },
  ],
  idiomProgress: {
    'idiom-v3-1': {
      idiomId: 'idiom-v3-1',
      level: 2,
      nextReviewAt: 1_741_000_000_000,
      seenCount: 6,
      correctCount: 5,
      wrongCount: 1,
      streak: 2,
      lastSeenAt: 1_739_999_800_000,
    },
    'idiom-v3-2': {
      idiomId: 'idiom-v3-2',
      level: 5,
      nextReviewAt: 1_745_000_000_000,
      seenCount: 50,
      correctCount: 47,
      wrongCount: 3,
      streak: 20,
      lastSeenAt: 1_739_999_900_000,
      slashed: true,
    },
  },
  idiomXp: 520,
  idiomBestStreak: 17,
  customIdioms: [
    {
      id: 'v3-custom-1',
      groupIndex: 2,
      groupTitle: '个人记忆清单',
      subGroup: '我的摘录',
      word: '按部就班',
      explanation: 'v3 个人词条 1',
      isCustom: true,
      createdAt: 1_736_000_000_000,
    },
    {
      id: 'v3-custom-2',
      groupIndex: 2,
      groupTitle: '个人记忆清单',
      subGroup: '我的摘录',
      word: '水到渠成',
      explanation: 'v3 个人词条 2',
      isCustom: true,
      createdAt: 1_736_500_000_000,
    },
  ],
  shenlunSavedIds: ['sl-v3-1', 'sl-v3-2'],
  shenlunMasteredIds: ['sl-v3-2'],
  theoryProgress: {
    'theory-v3-1': {
      cardId: 'theory-v3-1',
      readCount: 4,
      lastReadAt: 1_739_999_700_000,
      saved: true,
      quizPassed: false,
    },
    'theory-v3-2': {
      cardId: 'theory-v3-2',
      readCount: 1,
      lastReadAt: 1_739_000_000_000,
      saved: false,
      quizPassed: true,
      nextReviewAt: 1_742_000_000_000,
    },
  },
  lectureProgress: {
    'lecture-v3-1': {
      topicId: 'lecture-v3-1',
      revealedCount: 8,
      totalBlanks: 12,
      lastStudiedAt: 1_739_999_600_000,
      mastered: false,
    },
    'lecture-v3-2': {
      topicId: 'lecture-v3-2',
      revealedCount: 12,
      totalBlanks: 12,
      lastStudiedAt: 1_739_999_500_000,
      mastered: true,
    },
  },
};

function assertArrayLossless(label, actual, expected) {
  assert.ok(Array.isArray(actual), `${label} 迁移后不是数组`);
  assert.equal(actual.length, expected.length, `${label} 长度 ${actual.length} ≠ 原存档 ${expected.length}`);
  assert.deepEqual(
    actual.map((item) => item.id).sort(),
    expected.map((item) => item.id).sort(),
    `${label} 的 id 集合变了`
  );
  // 逐条深度相等（同时守住顺序，迁移不得重排）
  assert.deepEqual(actual, expected, `${label} 的条目内容或顺序变了`);
}

function assertMapLossless(label, actual, expected) {
  assert.ok(actual && typeof actual === 'object' && !Array.isArray(actual), `${label} 迁移后不是对象`);
  assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort(), `${label} 的 key 集合变了`);
  for (const [key, value] of Object.entries(expected)) {
    assert.deepEqual(actual[key], value, `${label}.${key} 内容变了`);
  }
}

function assertIdListLossless(label, actual, expected) {
  assert.ok(Array.isArray(actual), `${label} 迁移后不是数组`);
  assert.deepEqual([...actual].sort(), [...expected].sort(), `${label} 丢了 id`);
}

function assertCoreLossless(raw, migrated) {
  assert.equal(migrated.version, 3, 'version 必须迁移到当前结构版本 3');
  assert.equal(migrated.updatedAt, raw.updatedAt, 'updatedAt 被改写');
  assert.equal(migrated.resetAt, raw.resetAt, 'resetAt 被改写');
  assert.equal(migrated.profile.nickname, raw.profile.nickname, 'profile.nickname 丢了');
  assert.equal(migrated.profile.updatedAt, raw.profile.updatedAt, 'profile.updatedAt 丢了');

  assertArrayLossless('records', migrated.records, raw.records);
  assertArrayLossless('mistakes', migrated.mistakes, raw.mistakes);
  assertArrayLossless('focusSessions', migrated.focusSessions, raw.focusSessions);
  assertArrayLossless('cognitiveScores', migrated.cognitiveScores, raw.cognitiveScores);
  assertArrayLossless('mockExams', migrated.mockExams, raw.mockExams);
  assertArrayLossless('customIdioms', migrated.customIdioms, raw.customIdioms);
  assertMapLossless('idiomProgress', migrated.idiomProgress, raw.idiomProgress);
  assertIdListLossless('shenlunSavedIds', migrated.shenlunSavedIds, raw.shenlunSavedIds);
  assertIdListLossless('shenlunMasteredIds', migrated.shenlunMasteredIds, raw.shenlunMasteredIds);

  assert.equal(migrated.idiomXp, raw.idiomXp, 'idiomXp 丢了');
  assert.equal(migrated.idiomBestStreak, raw.idiomBestStreak, 'idiomBestStreak 丢了');
  assert.equal(migrated.preferences.theme, raw.preferences.theme, 'preferences.theme 丢了');
  assert.equal(migrated.preferences.dailyMinutesBudget, raw.preferences.dailyMinutesBudget);
  assert.equal(migrated.preferences.targetExamName, raw.preferences.targetExamName);
  assert.equal(migrated.preferences.targetExamDate, FIXED_EXAM_DATE, 'targetExamDate 未迁移到 2027-03-14');

  // 顶层字段集合必须与当前结构一致（迁移后既不能少字段，也不该凭空多字段）
  assert.deepEqual(
    Object.keys(migrated).sort(),
    Object.keys(createEmptyPayload()).sort(),
    '迁移后的顶层字段集合与当前 SyncPayload 不一致'
  );
}

test('v1 存档（无 theoryProgress / lectureProgress）迁移后一位数据都不丢', () => {
  assert.equal('theoryProgress' in V1_RAW, false, '夹具前提：v1 没有 theoryProgress');
  assert.equal('lectureProgress' in V1_RAW, false, '夹具前提：v1 没有 lectureProgress');

  const migrated = migratePayload(V1_RAW);
  assertCoreLossless(V1_RAW, migrated);

  // 新结构有、旧存档没有 → 补默认值，而不是 undefined
  assert.deepEqual(migrated.theoryProgress, {}, 'v1 缺少的 theoryProgress 必须补成空对象');
  assert.deepEqual(migrated.lectureProgress, {}, 'v1 缺少的 lectureProgress 必须补成空对象');
  assert.equal(migrated.idiomXp, 120);
  assert.equal(migrated.idiomBestStreak, 9);
});

test('v2 存档（有 theoryProgress、无 lectureProgress）迁移后一位数据都不丢', () => {
  assert.equal('lectureProgress' in V2_RAW, false, '夹具前提：v2 没有 lectureProgress');

  const migrated = migratePayload(V2_RAW);
  assertCoreLossless(V2_RAW, migrated);

  assertMapLossless('theoryProgress', migrated.theoryProgress, V2_RAW.theoryProgress);
  assert.deepEqual(migrated.lectureProgress, {}, 'v2 缺少的 lectureProgress 必须补成空对象');
  assert.equal(migrated.idiomXp, 340);
  assert.equal(migrated.idiomBestStreak, 14);
});

test('v3 存档（当前完整结构）迁移是恒等映射，且日期迁移仍生效', () => {
  const migrated = migratePayload(V3_RAW);
  assertCoreLossless(V3_RAW, migrated);

  assertMapLossless('theoryProgress', migrated.theoryProgress, V3_RAW.theoryProgress);
  assertMapLossless('lectureProgress', migrated.lectureProgress, V3_RAW.lectureProgress);
  assert.equal(migrated.idiomXp, 520);
  assert.equal(migrated.idiomBestStreak, 17);

  // 日期迁移的判定条件包含考试名称：换了考试名称后不得改动用户的日期
  const otherExam = migratePayload({
    ...V3_RAW,
    preferences: { ...V3_RAW.preferences, targetExamName: '其他考试' },
  });
  assert.equal(otherExam.preferences.targetExamDate, LEGACY_EXAM_DATE, '非 2027 安徽省考不得改动日期');
});

test('迁移保留结构外字段（旧版遗留 key 不能被静默吞掉）', () => {
  const withLegacyFields = {
    ...V1_RAW,
    legacyOnlyPatch: { note: 'v0.0.4 遗留补丁', applied: true },
    anotherLegacyField: [1, 2, 3],
  };
  const migrated = migratePayload(withLegacyFields);
  assert.deepEqual(migrated.legacyOnlyPatch, { note: 'v0.0.4 遗留补丁', applied: true });
  assert.deepEqual(migrated.anotherLegacyField, [1, 2, 3]);
  // 结构内字段照旧
  assertArrayLossless('records', migrated.records, V1_RAW.records);
});

test('反向断言：v3 删掉一条记录后迁移结果必须也少那一条（守卫不是空的）', () => {
  const intact = migratePayload(V3_RAW);
  const removed = V3_RAW.records[V3_RAW.records.length - 1];
  const trimmedRaw = { ...V3_RAW, records: V3_RAW.records.slice(0, -1) };
  const trimmed = migratePayload(trimmedRaw);

  assert.equal(intact.records.length, V3_RAW.records.length);
  assert.equal(trimmed.records.length, V3_RAW.records.length - 1, '删掉一条后迁移结果数量没有变化，说明断言是空守卫');
  assert.equal(trimmed.records.some((item) => item.id === removed.id), false, '被删掉的记录又出现了');
  assert.equal(intact.records.some((item) => item.id === removed.id), true, '原始夹具里本来就该有这条记录');
});
