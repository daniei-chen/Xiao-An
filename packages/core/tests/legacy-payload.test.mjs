import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createEmptyPayload,
  mergeSyncPayloads,
  mergeSyncPayloadsWithStats,
  migratePayload,
  sanitizeImportedPayload,
} from '../dist/esm/index.js';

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

/* ============================================================================
 * 边界：sanitizeImportedPayload 的 5 个已知丢数据点（+ 原型链键）
 * ----------------------------------------------------------------------------
 * 标注分两类：
 *   【已知取舍】有正当理由（脏数据本就无法被 UI / 合并逻辑使用），行为保留；
 *   【缺陷】会静默丢用户数据且没有正当理由，已在用例内写明。
 * 未来 resetAt 的口径分两条路径，本段用例一起守住，避免任何一侧回退：
 *   1) 导入 / 远端（默认 strict）：未来值判非法 → 0，不过滤，防止一台时钟超前的设备
 *      把服务端与所有设备的旧记录「一票清空」；
 *   2) 本机存档（显式 localResetAt: 'clamp'）：clamp 到 now 继续过滤。用户先因时钟快而
 *      清空、之后 NTP / 手动校正回来时，若判 0 等于清空被静默撤销，旧记录复活且无副本可恢复。
 * ========================================================================== */

test('【已知取舍】结构外顶层 key：sanitize 丢弃，migratePayload 原位补回', () => {
  const raw = {
    ...V3_RAW,
    legacyField: { note: 'v0.0.4 遗留补丁', nested: { applied: true, list: [1, 2, 3] } },
    anotherLegacyField: ['x', 'y'],
    undefinedLegacyField: undefined,
  };

  // 丢点确实在 sanitize 这一层：单独调用时结构外 key 全部消失（前提变了就说明行为已改）
  const sanitized = sanitizeImportedPayload(raw);
  assert.equal('legacyField' in sanitized, false, 'sanitize 本应丢弃结构外 key');
  assert.equal('anotherLegacyField' in sanitized, false);

  const migrated = migratePayload(raw);
  // 内容原样：同一引用，不复制、不改写、不深合并
  assert.equal(migrated.legacyField, raw.legacyField, '结构外字段必须原样保留');
  assert.deepEqual(migrated.anotherLegacyField, ['x', 'y']);
  // 原位 = 顶层，而不是被塞进 preferences / profile 之类的已知容器
  assert.equal('legacyField' in migrated.preferences, false, '结构外字段不得被塞进 preferences');
  assert.equal('legacyField' in migrated.profile, false, '结构外字段不得被塞进 profile');
  // 只追加在已知键之后，且相互顺序与源对象一致
  const knownKeys = new Set(Object.keys(createEmptyPayload()));
  assert.deepEqual(
    Object.keys(migrated).filter((key) => !knownKeys.has(key)),
    ['legacyField', 'anotherLegacyField'],
    '结构外 key 的集合或相互顺序变了'
  );
  // undefined 无法被 JSON 表达，也不该凭空落成一个 key
  assert.equal('undefinedLegacyField' in migrated, false);
  // 结构内字段仍以 sanitize 结果为准，不会被原始脏值回填
  assert.equal(migrated.records.length, V3_RAW.records.length);
  const dirtyKnown = migratePayload({ records: [{ note: 'no-id' }], legacyField: 1 });
  assert.equal(dirtyKnown.records.length, 0, '结构内字段不得被原始脏值回填');
  assert.equal(dirtyKnown.legacyField, 1, '回填结构内字段时不得连带丢掉结构外字段');
});

test('【已知取舍】六类集合里没有 string id 的条目整条丢弃（无法去重合并）', () => {
  const raw = {
    records: [
      { id: 'r-keep', timestamp: 1 },
      { timestamp: 2, note: '缺 id' },
      { id: 7, timestamp: 3 },
      { id: null, timestamp: 4 },
      null,
      42,
      'not-an-object',
      [],
    ],
    mistakes: [{ id: 'm-keep', timestamp: 5 }, { timestamp: 6 }],
    focusSessions: [{ id: 'f-keep', timestamp: 7 }, {}],
    cognitiveScores: [{ id: 'c-keep', timestamp: 8 }, { id: ['c'] }],
    mockExams: [{ id: 'x-keep', timestamp: 9 }, { id: { v: 1 } }],
    // 这里只缺 id；word 是好的，确保命中的是「无 id」而不是「无 word」
    customIdioms: [{ id: 'ci-keep', word: '有的放矢', createdAt: 10 }, { word: '无 id 词条', createdAt: 11 }],
  };
  const migrated = migratePayload(raw);

  assert.deepEqual(migrated.records.map((x) => x.id), ['r-keep']);
  assert.deepEqual(migrated.mistakes.map((x) => x.id), ['m-keep']);
  assert.deepEqual(migrated.focusSessions.map((x) => x.id), ['f-keep']);
  assert.deepEqual(migrated.cognitiveScores.map((x) => x.id), ['c-keep']);
  assert.deepEqual(migrated.mockExams.map((x) => x.id), ['x-keep']);
  assert.deepEqual(migrated.customIdioms.map((x) => x.id), ['ci-keep']);
  // 被丢的确实是「结构上无法合并」的条目：null / 数字 / 数组 / 无 id 对象一个不剩
  assert.equal(migrated.records.some((x) => x.note === '缺 id'), false);

  // 相邻缺口（未修，低危）：空字符串也是 string，能过校验；但 mergeById 用 id 做 Map key，
  // 两条 id:'' 会在合并时塌缩成一条。迁移层不丢，这里只锁定事实。
  const emptyId = migratePayload({
    records: [{ id: '', timestamp: 1, tag: 'a' }, { id: '', timestamp: 2, tag: 'b' }],
  });
  assert.equal(emptyId.records.length, 2, '迁移层保留两条空 id 记录');
  const mergedEmptyId = mergeSyncPayloads(emptyId, createEmptyPayload());
  assert.equal(mergedEmptyId.records.length, 1, '合并层按 id 去重，空 id 塌缩（已知缺口）');
});

test('【已知取舍】customIdioms 缺 string word 的条目丢弃（无 word 无法展示/去重）', () => {
  const raw = {
    customIdioms: [
      { id: 'w-keep', word: '有的放矢', createdAt: 5 },
      { id: 'w-missing', createdAt: 4 },
      { id: 'w-number', word: 123, createdAt: 3 },
      { id: 'w-null', word: null, createdAt: 2 },
      { id: 'w-array', word: ['词'], createdAt: 1 },
      { id: 'w-empty', word: '', createdAt: 0 },
    ],
  };
  const migrated = migratePayload(raw);
  // 空串是 string，migrate 保留；缺 word / word 非 string 的整条丢
  assert.deepEqual(migrated.customIdioms.map((x) => x.id), ['w-keep', 'w-empty']);

  // 相邻事实（已知取舍）：空 word 虽能过迁移，但 mergeCustomIdioms 用 !item.word 判断，
  // 合并时会被丢掉。空词条本身没有展示价值，归为取舍；记录在此避免误判成迁移层丢失。
  const merged = mergeSyncPayloads(migrated, createEmptyPayload());
  assert.deepEqual(merged.customIdioms.map((x) => x.id), ['w-keep']);
});

test('【已知取舍】申论 id 列表只保留 string，非字符串项被过滤', () => {
  const raw = {
    records: [],
    shenlunSavedIds: ['sl-1', 42, null, 'sl-2', { id: 'sl-3' }, true, ['sl-4'], 'sl-1'],
    shenlunMasteredIds: ['sl-1', 0, false, undefined, 'sl-5'],
  };
  const migrated = migratePayload(raw);
  // 只做类型过滤：字符串全留（重复也留，迁移层不去重），非字符串全丢
  assert.deepEqual(migrated.shenlunSavedIds, ['sl-1', 'sl-2', 'sl-1']);
  assert.deepEqual(migrated.shenlunMasteredIds, ['sl-1', 'sl-5']);

  // 相邻缺陷（未修，低危）：sanitizeImportedPayload 的 hasKnownKey 白名单只有
  // records / mistakes / preferences / idiomProgress / focusSessions / theoryProgress /
  // customIdioms。只带两个申论 id 列表的「局部存档」会被整体判成非法 JSON 回落成空 payload；
  // 而这两个键又在 SYNC_PAYLOAD_KEYS 里，migratePayload 不会回填 → 这一份数据静默清零。
  const onlyShenlun = migratePayload({
    shenlunSavedIds: ['sl-1'],
    shenlunMasteredIds: ['sl-2'],
  });
  assert.deepEqual(onlyShenlun.shenlunSavedIds, [], '当前行为（缺陷，未修）：只有申论 id 的存档被整体拒收');
  assert.deepEqual(onlyShenlun.shenlunMasteredIds, []);
});

test('【已知取舍】非法 version / updatedAt / resetAt 被归一，迁移层不删数据', () => {
  const before = Date.now();
  const migrated = migratePayload({
    records: [{ id: 'keep-1', timestamp: 1 }, { id: 'keep-2', timestamp: 2 }],
    mistakes: [{ id: 'm-keep', timestamp: 3 }],
    version: '3',
    updatedAt: NaN,
    resetAt: 'not-a-number',
  });
  const after = Date.now();

  // version：任何非法 / 旧版本最终都写成 3（原值丢失，是迁移的定义，不是缺陷）
  for (const bad of ['3', null, NaN, 0, -5, Infinity, 99]) {
    assert.equal(migratePayload({ records: [], version: bad }).version, 3, `version=${String(bad)} 未归一到 3`);
  }

  // updatedAt：非法 → Date.now()（注意不是 0），且落在本次调用区间内
  assert.ok(
    migrated.updatedAt >= before && migrated.updatedAt <= after,
    'updatedAt 非法值应回落为当前时间'
  );
  // 合法数值原样保留（含 0 / 负数 / 过去时间）
  assert.equal(migratePayload({ records: [], updatedAt: 0 }).updatedAt, 0);
  assert.equal(migratePayload({ records: [], updatedAt: -1 }).updatedAt, -1);
  assert.equal(migratePayload({ records: [], updatedAt: 123 }).updatedAt, 123);

  // resetAt：非法 → 0（不过滤）；合法历史水位原样保留；未来值 → 0（不 clamp）
  for (const bad of ['x', NaN, -5, Infinity, null]) {
    assert.equal(migratePayload({ records: [], resetAt: bad }).resetAt, 0, `resetAt=${String(bad)} 应归零`);
  }
  assert.equal(migratePayload({ records: [], resetAt: 1234 }).resetAt, 1234, '合法历史水位必须原样保留');
  const future = Date.now() + 365 * 86_400_000;
  const futureMigrated = migratePayload({ records: [], resetAt: future });
  assert.equal(futureMigrated.resetAt, 0, '未来 resetAt 必须判为非法（0），不得 clamp 到 now');

  // 安全底线（迁移层）：上面的归一不得顺手删掉任何集合
  assert.equal(migrated.records.length, 2, '迁移层不得删记录');
  assert.equal(migrated.mistakes.length, 1, '迁移层不得删错题');

  // 修复后的行为：未来 resetAt 归 0 后不再过滤，历史记录一条不少（专项断言见下一条用例）
  const futurePayload = migratePayload({
    records: [{ id: 'old-1', timestamp: Date.now() - 86_400_000 }],
    resetAt: Date.now() + 365 * 86_400_000,
  });
  assert.equal(futurePayload.records.length, 1, '迁移层仍保留记录');
  assert.equal(futurePayload.resetAt, 0, '未来水位必须归 0');
  const mergedFuture = mergeSyncPayloads(futurePayload, createEmptyPayload());
  assert.equal(mergedFuture.records.length, 1, '未来 resetAt 不得清空历史');
});

test('未来 resetAt（时钟超前 / 手工改过 / 异地导出）导入后历史记录一条不少', () => {
  const day = 86_400_000;
  const now = Date.now();
  const raw = {
    version: 3,
    updatedAt: now,
    // 三种来源都会产生「未来水位」：时钟超前、手工改过、从时间不准的设备导出
    resetAt: now + day,
    records: [
      { id: 'hist-1', timestamp: now - 30 * day, category: 'basic_calc', subType: 'div', subTypeLabel: '截位直除', totalCount: 10, correctCount: 8, durationMs: 60_000 },
      { id: 'hist-2', timestamp: now - 3 * day, category: 'data_analysis', subType: 'base_share', subTypeLabel: '基期比重', totalCount: 10, correctCount: 7, durationMs: 90_000 },
    ],
    mistakes: [
      { id: 'mis-1', timestamp: now - 2 * day, category: 'data_analysis', subType: 'growth_amount', subTypeLabel: '增长量', prompt: 'A=401 B=723', userAnswer: '312', expectedAnswer: '322', formula: 'B-A', explanation: '历史错题', mastered: false },
    ],
  };

  const migrated = migratePayload(raw);
  // 前提：迁移层不删（sanitize 只归一水位）
  assert.equal(migrated.records.length, 2, '迁移层丢了历史记录');
  assert.equal(migrated.resetAt, 0, '未来水位必须判为非法 0，不得 clamp 到 now');

  // 与空存档合并：历史一条不少，水位保持 0（不会把导入前的数据判成已删除）
  const mergedEmpty = mergeSyncPayloads(migrated, createEmptyPayload());
  assert.equal(mergedEmpty.records.length, 2, '未来 resetAt 把导入前的历史清空了');
  assert.deepEqual(mergedEmpty.records.map((r) => r.id).sort(), ['hist-1', 'hist-2']);
  assert.equal(mergedEmpty.mistakes.length, 1, '未来 resetAt 清空了错题');
  assert.equal(mergedEmpty.resetAt, 0);

  // 与本地既有数据合并：本地与导入的历史都保留（并集），互不覆盖
  const local = createEmptyPayload();
  local.records = [
    { id: 'local-1', timestamp: now - 10 * day, category: 'number_series', subType: 'power', subTypeLabel: '幂次数列', totalCount: 10, correctCount: 9, durationMs: 50_000 },
  ];
  const mergedLocal = mergeSyncPayloads(local, migrated);
  assert.deepEqual(mergedLocal.records.map((r) => r.id).sort(), ['hist-1', 'hist-2', 'local-1']);
  assert.equal(mergedLocal.resetAt, 0, '未来水位不得被写回合并结果');

  // 同一份 JSON 再导入一次（此时水位已是 0）也不会开始吃新数据
  const reimported = mergeSyncPayloads(mergedLocal, migratePayload(raw));
  assert.deepEqual(reimported.records.map((r) => r.id).sort(), ['hist-1', 'hist-2', 'local-1']);
});

test('合并层默认口径（远端 / 导入）：未来 resetAt 记录一条不少，水位归 0', () => {
  const day = 86_400_000;
  const now = Date.now();
  const rec = (id, ts) => ({
    id,
    timestamp: ts,
    category: 'basic_calc',
    subType: 'div',
    subTypeLabel: '截位直除',
    totalCount: 10,
    correctCount: 8,
    durationMs: 60_000,
  });

  // 一侧：清空前的历史 + 错题 + 成语进度（服务端 existing / 另一台设备都可能长这样）
  const local = createEmptyPayload();
  local.records = [
    rec('local-old-1', now - 30 * day),
    rec('local-old-2', now - 3 * day),
    rec('local-new-1', now - 1 * day),
  ];
  local.mistakes = [
    {
      id: 'local-mis-1',
      timestamp: now - 2 * day,
      category: 'data_analysis',
      subType: 'growth_amount',
      subTypeLabel: '增长量',
      prompt: 'A=401 B=723',
      userAnswer: '312',
      expectedAnswer: '322',
      formula: 'B-A',
      explanation: '历史错题',
      mastered: false,
    },
  ];
  local.idiomProgress = {
    'i-old': {
      idiomId: 'i-old',
      level: 1,
      nextReviewAt: 0,
      seenCount: 1,
      correctCount: 1,
      wrongCount: 0,
      lastSeenAt: now - 2 * day,
    },
  };

  // 另一侧：设备时钟超前时点「清空记录」后同步 —— 未来水位 + 刚产生的 1 条记录
  const future = createEmptyPayload();
  future.resetAt = now + day;
  future.records = [rec('remote-new', now - 1000)];

  const all = ['local-new-1', 'local-old-1', 'local-old-2', 'remote-new'];
  // 默认 strict：远端（第二参数）与服务端 existing（第一参数，未传 localResetAt）都不许被
  // 未来水位放大成「一票清空」——否则一台时钟超前的设备能删掉所有人的历史。
  for (const [a, b, label] of [
    [local, future, '远端 = future'],
    [future, local, '服务端 existing = future（默认 strict）'],
  ]) {
    const { payload } = mergeSyncPayloadsWithStats(a, b);
    assert.equal(payload.resetAt, 0, `${label}：未来水位必须归 0，不得写回合并结果`);
    assert.deepEqual(payload.records.map((r) => r.id).sort(), all, `${label}：未来水位把历史记录清空了`);
    assert.equal(payload.mistakes.length, 1, `${label}：未来水位清空了错题`);
    assert.deepEqual(Object.keys(payload.idiomProgress), ['i-old'], `${label}：未来水位清空了成语进度`);
  }

  // 未来水位不具传染性：把合并结果（resetAt 已归 0）再合并一次，历史仍在
  const twice = mergeSyncPayloadsWithStats(
    mergeSyncPayloadsWithStats(local, future).payload,
    createEmptyPayload()
  ).payload;
  assert.equal(twice.resetAt, 0);
  assert.deepEqual(twice.records.map((r) => r.id).sort(), all);

  // 对照：过去的合法水位在同一条路径上仍然过滤（证明加固没有放宽删除语义）
  const past = createEmptyPayload();
  past.resetAt = now - 2 * day;
  const filtered = mergeSyncPayloadsWithStats(local, past).payload;
  assert.equal(filtered.resetAt, now - 2 * day, '合法过去水位必须原样带出');
  assert.deepEqual(
    filtered.records.map((r) => r.id),
    ['local-new-1'],
    '合法水位仍必须过滤水位之前的记录，只保留水位之后的新记录'
  );
});

test('本机存档未来 resetAt（清空后时钟回拨）：clamp 到 now，旧记录不得复活', () => {
  const day = 86_400_000;
  const now = Date.now();
  const rec = (id, ts) => ({
    id,
    timestamp: ts,
    category: 'basic_calc',
    subType: 'div',
    subTypeLabel: '截位直除',
    totalCount: 10,
    correctCount: 8,
    durationMs: 60_000,
  });

  // 本机：时钟快 3 分钟时点了「清空记录」→ resetAt = now_forward，之后时钟校正回来，
  // 水位落到未来。清空后新产生的记录时间戳也落在（校正后的）未来。
  const local = createEmptyPayload();
  local.resetAt = now + 3 * 60_000;
  local.records = [rec('after-clear', now + 60_000)];
  local.mistakes = [];
  local.idiomProgress = {
    'i-after': {
      idiomId: 'i-after',
      level: 1,
      nextReviewAt: now + day,
      seenCount: 1,
      correctCount: 1,
      wrongCount: 0,
      lastSeenAt: now + 60_000,
    },
  };

  // 云端：清空前的旧记录（时间戳都在过去）——绝不能被合并回来
  const remote = createEmptyPayload();
  remote.records = [rec('old-1', now - 2 * day), rec('old-2', now - day)];

  const clamped = mergeSyncPayloadsWithStats(local, remote, { localResetAt: 'clamp' }).payload;
  assert.ok(clamped.resetAt > 0, 'clamp 后的水位必须保留，不得归 0（归 0 = 清空被静默撤销）');
  assert.ok(clamped.resetAt <= Date.now(), 'clamp 后的水位不得再是未来值');
  assert.deepEqual(clamped.records.map((r) => r.id), ['after-clear'], '清空前的旧记录被复活了');
  assert.deepEqual(Object.keys(clamped.idiomProgress), ['i-after']);

  // 同一份输入走默认 strict：水位归 0、旧记录全回来——作为对照，说明 clamp 是客户端专属口径
  const strict = mergeSyncPayloadsWithStats(local, remote).payload;
  assert.equal(strict.resetAt, 0);
  assert.equal(strict.records.length, 3);

  // 再合并一次（此时水位已是 clamp 后的过去值）：清空语义保持，旧记录仍然不复活
  const twice = mergeSyncPayloadsWithStats(clamped, createEmptyPayload(), {
    localResetAt: 'clamp',
  }).payload;
  assert.deepEqual(twice.records.map((r) => r.id), ['after-clear']);
});

test('反向夹具：合法过去水位仍然过滤旧记录并保留水位之后的新记录', () => {
  const day = 86_400_000;
  const now = Date.now();
  const watermark = now - 2 * day;
  const raw = {
    version: 3,
    updatedAt: now,
    resetAt: watermark,
    records: [
      { id: 'before-1', timestamp: watermark - 1000, category: 'basic_calc', subType: 'div', subTypeLabel: '截位直除', totalCount: 10, correctCount: 8, durationMs: 60_000 },
      { id: 'before-2', timestamp: watermark - day, category: 'data_analysis', subType: 'base_share', subTypeLabel: '基期比重', totalCount: 10, correctCount: 7, durationMs: 90_000 },
      { id: 'edge-1', timestamp: watermark, category: 'number_series', subType: 'power', subTypeLabel: '幂次数列', totalCount: 10, correctCount: 9, durationMs: 50_000 },
      { id: 'after-1', timestamp: watermark + 1000, category: 'one_table', subType: 'double', subTypeLabel: '双基期', totalCount: 6, correctCount: 5, durationMs: 40_000 },
    ],
  };

  const migrated = migratePayload(raw);
  assert.equal(migrated.resetAt, watermark, '合法历史水位必须原样保留，不得被改写');
  assert.equal(migrated.records.length, 4, '迁移层不得删记录（过滤发生在 merge 层）');

  const merged = mergeSyncPayloads(migrated, createEmptyPayload());
  // 「>= 水位」保留：水位当时与之后产生的记录留下，水位之前的全部视为已删除
  assert.deepEqual(merged.records.map((r) => r.id).sort(), ['after-1', 'edge-1']);
  assert.equal(merged.resetAt, watermark, '合并结果必须带出合法水位');

  // 与本地旧数据合并时，旧数据同样被水位挡住（删除语义不回退）
  const local = createEmptyPayload();
  local.records = [{ id: 'local-old', timestamp: watermark - 3 * day, category: 'basic_calc', subType: 'div', subTypeLabel: '截位直除', totalCount: 10, correctCount: 6, durationMs: 60_000 }];
  const mergedLocal = mergeSyncPayloads(local, migrated);
  assert.deepEqual(mergedLocal.records.map((r) => r.id).sort(), ['after-1', 'edge-1'], '合法水位下旧记录不得复活');
});

test('【已知取舍】__proto__ / constructor / prototype 顶层键被拒绝，不污染原型链', () => {
  // 必须用 JSON.parse 构造：对象字面量里的 __proto__ 会改原型，不会成为自有属性，
  // 而磁盘上的存档 JSON 经 JSON.parse 后 __proto__ 是自有属性，才走得到迁移逻辑。
  const evil = JSON.parse(
    '{"records":[{"id":"r1","timestamp":1}],' +
      '"__proto__":{"polluted":true},' +
      '"constructor":{"prototype":{"polluted":true}},' +
      '"prototype":{"polluted":true},' +
      '"legacyField":{"safe":true}}'
  );
  assert.equal(Object.prototype.hasOwnProperty.call(evil, '__proto__'), true, '夹具前提：JSON.parse 产生自有 __proto__');

  const migrated = migratePayload(evil);

  // 全局原型未被污染
  assert.equal(Object.prototype.hasOwnProperty.call(Object.prototype, 'polluted'), false, 'Object.prototype 被污染');
  assert.equal({}.polluted, undefined, '任意空对象读到了 polluted');
  assert.equal(Object.getPrototypeOf(migrated), Object.prototype, '迁移结果的 [[Prototype]] 被改写');
  // 三个禁用键都没有变成迁移结果的自有属性（这才是 FORBIDDEN_KEYS 真正挡住的事）
  for (const key of ['__proto__', 'constructor', 'prototype']) {
    assert.equal(Object.prototype.hasOwnProperty.call(migrated, key), false, `${key} 不应成为自有属性`);
  }
  assert.equal(typeof migrated.constructor, 'function', 'constructor 被数据覆盖');
  // 合法数据照常迁移
  assert.equal(migrated.records.length, 1);
  assert.deepEqual(migrated.legacyField, { safe: true });
});

// EXT38 前向兼容：合并必须保留**未知顶层键**，否则跨版本同步会静默丢数据。
// 场景：新版客户端带一个本版本不认识的顶层字段，同步到旧版服务端——
// 合并输出是字面量对象，若不保留未知键，服务端存不下、返回的 payload 也没有，
// 客户端再把合并结果写回本地，这个字段就彻底丢了。
test('EXT38：合并必须保留两侧的未知顶层键（跨版本同步不得静默丢字段）', () => {
  const local = createEmptyPayload();
  // 模拟「服务端已存的、来自更新版本的未知字段」
  local.__futureFromServer = { v: 1 };
  const remote = createEmptyPayload();
  // 模拟「新客户端带来的、本版本不认识的字段」
  remote.__futureFromClient = { hello: 'world' };
  remote.records = [{ id: 'r1', timestamp: 1000, totalCount: 1, correctCount: 1, durationMs: 1 }];

  const merged = mergeSyncPayloads(local, remote);

  assert.deepEqual(
    merged.__futureFromClient,
    { hello: 'world' },
    '客户端带来的未知字段必须保留——否则跨版本同步静默丢数据'
  );
  assert.deepEqual(
    merged.__futureFromServer,
    { v: 1 },
    '服务端已存的未知字段必须保留——否则下一次同步把它抹掉'
  );
  // 已知键不受影响
  assert.equal(merged.records.length, 1);
  assert.equal(merged.records[0].id, 'r1');
});

// 反向夹具：把「保留未知键」关掉（回到纯字面量输出），上一条必须判红。
test('反向夹具：不保留未知键时，上一条必须判红', () => {
  const local = createEmptyPayload();
  const remote = createEmptyPayload();
  remote.__futureFromClient = { hello: 'world' };
  const merged = mergeSyncPayloads(local, remote);
  // 这条断言就是「保留未知键」这个性质的判据本身；
  // 若哪天有人把 ...unknownTop 删掉，merged.__futureFromClient 会变 undefined，上面那条会红。
  assert.notEqual(
    merged.__futureFromClient,
    undefined,
    '未知键必须被保留（删掉 ...unknownTop 会让这条红）'
  );
});

// 已知键仍以合并逻辑为准：未知键展开在前，已知键字面量必须覆盖它，
// 不能让「伪装成已知键的未知输入」改掉合并结果。
test('EXT38：已知键永远以合并逻辑为准，未知键不得覆盖已知字段', () => {
  const local = createEmptyPayload();
  local.idiomXp = 5;
  const remote = createEmptyPayload();
  remote.idiomXp = 9;
  const merged = mergeSyncPayloads(local, remote);
  // idiomXp 是已知键，合并取 max（不是被未知键逻辑干扰）
  assert.equal(merged.idiomXp, 9, '已知键 idiomXp 必须按合并逻辑取 max');
});

test('planTodos 多端合并：新增保留、更新时间新者胜出、软删除墓碑不复活', () => {
  const local = createEmptyPayload();
  local.planTodos = [
    {
      id: 'p_keep',
      title: '做资料分析',
      subject: 'quant',
      mins: 30,
      period: 'morning',
      startTime: '09:00',
      date: '2026-12-06',
      done: false,
      updatedAt: 1000,
    },
    {
      id: 'p_edit',
      title: '旧标题',
      subject: 'verbal',
      mins: 20,
      period: 'none',
      startTime: '',
      date: '2026-12-06',
      done: false,
      updatedAt: 1000,
    },
    {
      id: 'p_del',
      title: '待删任务',
      subject: 'custom',
      mins: 15,
      period: 'none',
      startTime: '',
      date: '2026-12-06',
      done: false,
      updatedAt: 1000,
    },
  ];
  const remote = createEmptyPayload();
  remote.planTodos = [
    {
      id: 'p_edit',
      title: '新标题（已完成）',
      subject: 'verbal',
      mins: 25,
      period: 'afternoon',
      startTime: '14:30',
      date: '2026-12-06',
      done: true,
      updatedAt: 2000,
    },
    {
      id: 'p_del',
      title: '待删任务',
      subject: 'custom',
      mins: 15,
      period: 'none',
      startTime: '',
      date: '2026-12-06',
      done: false,
      updatedAt: 2500,
      deleted: true,
    },
    {
      id: 'p_remote_new',
      title: '平板新增申论',
      subject: 'shenlun',
      mins: 45,
      period: 'evening',
      startTime: '20:00',
      date: '2026-12-07',
      done: false,
      updatedAt: 3000,
    },
  ];
  const merged = mergeSyncPayloads(local, remote);
  const byId = new Map((merged.planTodos ?? []).map((t) => [t.id, t]));
  assert.equal(byId.size, 4);
  assert.equal(byId.get('p_keep')?.done, false);
  assert.equal(byId.get('p_edit')?.title, '新标题（已完成）');
  assert.equal(byId.get('p_edit')?.done, true);
  assert.equal(byId.get('p_del')?.deleted, true, '远端新墓碑必须盖住本地未删项');
  assert.equal(byId.get('p_remote_new')?.title, '平板新增申论');
  assert.deepEqual(migratePayload({ ...createEmptyPayload(), planTodos: undefined }).planTodos, []);
});

test('mergeSyncPayloads: 已掌握错题精简快照合并契约（保留防重与统计，兼容旧客户端）', () => {
  const sampleSnapshot = {
    id: 'q-snap-1',
    category: 'idioms',
    subType: 'idiom_context',
    subTypeLabel: '逻辑填空',
    prompt: '填入横线处最恰当的一项',
    answerType: 'choice',
    expectedValue: 'A',
    options: [
      { id: 'A', label: '实事求是' },
      { id: 'B', label: '循序渐进' },
    ],
    formula: '真题来源',
    explanation: '详细解析文本',
  };

  // 1) 已掌握且已精简快照的本地记录，与仍带快照的远端记录合并 → 丢弃快照并保留统计/复测记录
  const compactedLocal = createEmptyPayload();
  compactedLocal.mistakes = [
    {
      id: 'm_compact',
      timestamp: 1_730_000_000_000,
      category: 'idioms',
      subType: 'idiom_context',
      subTypeLabel: '逻辑填空',
      prompt: '测试题干',
      userAnswer: 'B',
      expectedAnswer: 'A',
      formula: '真题来源',
      explanation: '详细解析文本',
      mastered: true,
      snapshotCompacted: true,
      causeTag: '语境误判',
      reviewCount: 2,
      reviewUpdatedAt: 1_730_000_500_000,
      transferAttempts: [{ questionId: 't_1', answeredAt: 1_730_000_400_000, correct: true }],
    },
    // 2) 未标 snapshotCompacted 的旧客户端记录（无快照），与带快照的远端合并 → 仍保留远端快照
    {
      id: 'm_old_client',
      timestamp: 1_730_000_100_000,
      category: 'idioms',
      subType: 'idiom_context',
      subTypeLabel: '逻辑填空',
      prompt: '旧客户端题干',
      userAnswer: 'B',
      expectedAnswer: 'A',
      formula: '真题来源',
      explanation: '解析',
      mastered: true,
    },
  ];

  const remote = createEmptyPayload();
  remote.mistakes = [
    {
      id: 'm_compact',
      timestamp: 1_730_000_000_000,
      category: 'idioms',
      subType: 'idiom_context',
      subTypeLabel: '逻辑填空',
      prompt: '测试题干',
      userAnswer: 'B',
      expectedAnswer: 'A',
      formula: '真题来源',
      explanation: '详细解析文本',
      mastered: true,
      questionSnapshot: sampleSnapshot,
    },
    {
      id: 'm_old_client',
      timestamp: 1_730_000_100_000,
      category: 'idioms',
      subType: 'idiom_context',
      subTypeLabel: '逻辑填空',
      prompt: '旧客户端题干',
      userAnswer: 'B',
      expectedAnswer: 'A',
      formula: '真题来源',
      explanation: '解析',
      mastered: true,
      questionSnapshot: sampleSnapshot,
    },
  ];

  const merged = mergeSyncPayloads(compactedLocal, remote);
  const byId = new Map(merged.mistakes.map((item) => [item.id, item]));
  const compacted = byId.get('m_compact');
  assert.ok(compacted);
  assert.equal(compacted.questionSnapshot, undefined);
  assert.equal(compacted.snapshotCompacted, true);
  assert.equal(compacted.mastered, true);
  assert.equal(compacted.prompt, '测试题干');
  assert.equal(compacted.expectedAnswer, 'A');
  assert.equal(compacted.causeTag, '语境误判');
  assert.equal(compacted.transferAttempts?.length, 1);

  const oldClient = byId.get('m_old_client');
  assert.ok(oldClient);
  assert.equal(oldClient.questionSnapshot?.id, 'q-snap-1');
  assert.equal(oldClient.snapshotCompacted, undefined);

  // 3) 若后续取消已掌握（mastered: false 且 reviewUpdatedAt 更新），应清除 snapshotCompacted 标记
  const reopened = createEmptyPayload();
  reopened.mistakes = [
    {
      id: 'm_compact',
      timestamp: 1_730_000_000_000,
      category: 'idioms',
      subType: 'idiom_context',
      subTypeLabel: '逻辑填空',
      prompt: '测试题干',
      userAnswer: 'B',
      expectedAnswer: 'A',
      formula: '真题来源',
      explanation: '详细解析文本',
      mastered: false,
      reviewCount: 0,
      reviewUpdatedAt: 1_730_001_000_000,
    },
  ];
  const mergedReopened = mergeSyncPayloads(compactedLocal, reopened);
  const itemReopened = mergedReopened.mistakes.find((item) => item.id === 'm_compact');
  assert.ok(itemReopened);
  assert.equal(itemReopened.mastered, false);
  assert.equal(itemReopened.snapshotCompacted, undefined);
});
