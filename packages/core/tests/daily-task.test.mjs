import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDailyTaskPlan,
  advanceCheckIn,
  readCheckIn,
  daysUntilExam,
  toLocalDateString,
  EXAM_TARGET_DATE,
  DAILY_REVIEW_CAP_MINUTES,
  SECONDS_PER_REVIEW_ITEM,
  DAILY_TASK_MAX_ITEMS,
  CHECKIN_KEEP_KEYS,
  mergeSyncPayloads,
} from '../dist/esm/index.js';

/* ============================================================================
 * 今日任务卡（v0.0.8）
 * ----------------------------------------------------------------------------
 * 重点守三件容易做错的事：
 *   1. 到期复习必须真的按 10 分钟封顶截断（积压多时不劝退用户）
 *   2. 打卡不归零（断一天不归零；否则用户断签后看到 0 会直接放弃）
 *   3. 打卡状态在「清空记录」后必须保留（否则清空一次，60 天坚持归零）
 * ========================================================================== */

const NOW = Date.parse('2026-12-05T10:00:00Z');
const DAY = 86_400_000;

/** 造一条成语进度。 */
function idiom(level, nextReviewAt, extra = {}) {
  return { level, nextReviewAt, seenCount: 1, correctCount: 0, wrongCount: 0, ...extra };
}

test('到期复习按 10 分钟封顶截断，并报告积压量', () => {
  // 造 100 条到期的：远超封顶（10 分钟 ÷ 20 秒 = 30 条）
  const progress = {};
  for (let i = 0; i < 100; i += 1) {
    progress[`i_${i}`] = idiom(1, NOW - DAY, { correctCount: 1 });
  }
  const plan = buildDailyTaskPlan(progress, {}, [], NOW);
  const cap = Math.floor((DAILY_REVIEW_CAP_MINUTES * 60) / SECONDS_PER_REVIEW_ITEM);

  assert.equal(plan.review.length, cap, `到期复习应被截到 ${cap} 条（10 分钟 ÷ 20 秒）`);
  assert.equal(plan.reviewTruncated, true, '应标记为已截断');
  assert.equal(plan.reviewBacklog, 100 - cap, '积压量 = 总到期 - 截断后');
});

test('反向夹具：到期量不超过封顶时不得截断', () => {
  const progress = {};
  for (let i = 0; i < 5; i += 1) progress[`i_${i}`] = idiom(1, NOW - DAY, { correctCount: 1 });
  const plan = buildDailyTaskPlan(progress, {}, [], NOW);
  assert.equal(plan.review.length, 5);
  assert.equal(plan.reviewTruncated, false, '未超封顶不得报截断');
  assert.equal(plan.reviewBacklog, 0);
});

test('反向夹具：未到期的题不得进复习层', () => {
  const progress = { future: idiom(1, NOW + 10 * DAY, { correctCount: 1 }) };
  const plan = buildDailyTaskPlan(progress, {}, [], NOW);
  assert.equal(plan.review.length, 0, 'nextReviewAt 在未来的不得算到期');
  assert.equal(plan.reviewTruncated, false);
});

test('三层任务：到期 / 薄弱 / 新学 分类正确且不重复', () => {
  const progress = {
    due: idiom(1, NOW - DAY, { correctCount: 1 }),
    weak: idiom(1, NOW + 10 * DAY, { wrongCount: 3, correctCount: 0 }),
    ok: idiom(4, NOW + 10 * DAY, { wrongCount: 0, correctCount: 5 }),
  };
  const theory = { read: { readCount: 1, nextReviewAt: NOW + DAY } };
  const plan = buildDailyTaskPlan(progress, theory, ['card_new1', 'card_new2', 'read'], NOW);

  assert.deepEqual(plan.review.map((t) => t.id), ['due'], '只有 due 进复习层');
  assert.deepEqual(plan.weak.map((t) => t.id), ['weak'], 'weak 进薄弱层');
  assert.deepEqual(plan.fresh.map((t) => t.id), ['card_new1', 'card_new2'], '未读卡进新学层，已读的不进');

  // 三层不得有重复 id
  const all = [...plan.review, ...plan.weak, ...plan.fresh].map((t) => t.id);
  assert.equal(new Set(all).size, all.length, '三层之间不得有重复题');
});

test('总量封顶：超量时先砍新学，再砍薄弱，复习永不砍', () => {
  const progress = {};
  // 30 条到期（正好卡在 10 分钟封顶）+ 10 条薄弱 → 合计 40 > 上限 30
  for (let i = 0; i < 30; i += 1) progress[`due_${i}`] = idiom(1, NOW - DAY, { correctCount: 1 });
  for (let i = 0; i < 10; i += 1) progress[`weak_${i}`] = idiom(1, NOW + DAY, { wrongCount: 3, correctCount: 0 });
  const cards = Array.from({ length: 50 }, (_, i) => `card_${i}`);

  const plan = buildDailyTaskPlan(progress, {}, cards, NOW);
  assert.ok(plan.totalItems <= DAILY_TASK_MAX_ITEMS, `总量 ${plan.totalItems} 超过上限 ${DAILY_TASK_MAX_ITEMS}`);
  assert.equal(plan.review.length, 30, '复习层永远不砍——砍掉等于让积压继续涨');
  assert.equal(plan.weak.length, 0, '新学砍完还超，薄弱层也要砍');
  assert.equal(plan.fresh.length, 0, '新学层优先砍');
});

test('总量封顶：复习未占满时，薄弱层保留', () => {
  const progress = {};
  for (let i = 0; i < 10; i += 1) progress[`due_${i}`] = idiom(1, NOW - DAY, { correctCount: 1 });
  for (let i = 0; i < 10; i += 1) progress[`weak_${i}`] = idiom(1, NOW + DAY, { wrongCount: 3, correctCount: 0 });
  const cards = Array.from({ length: 50 }, (_, i) => `card_${i}`);

  const plan = buildDailyTaskPlan(progress, {}, cards, NOW);
  assert.equal(plan.review.length, 10);
  assert.equal(plan.weak.length, 10, '复习 + 薄弱 = 20 未超上限，薄弱层应完整保留');
  assert.equal(plan.fresh.length, 10, '剩余 10 个名额给新学');
  assert.equal(plan.totalItems, 30);
});

test('打卡：同一天重复调用只累加 todayDone，不重复加天数', () => {
  // 用本地时间构造：toLocalDateString 按本地时区判定，用 UTC 时间戳会跨天。
  const day1 = new Date(2026, 11, 5, 8, 0, 0).getTime();
  const day1Later = new Date(2026, 11, 5, 20, 0, 0).getTime();
  let s = advanceCheckIn(undefined, day1, 5);
  assert.equal(s.streakDays, 1);
  assert.equal(s.todayDone, 5);

  s = advanceCheckIn(s, day1Later, 3);
  assert.equal(s.streakDays, 1, '同一天不得重复加天数');
  assert.equal(s.todayDone, 8, 'todayDone 应累加');
});

test('打卡：跨天时天数 +1，但今日完成数归零重算', () => {
  const day1 = new Date(2026, 11, 5, 10, 0, 0).getTime();
  const day2 = new Date(2026, 11, 6, 10, 0, 0).getTime();
  const s1 = advanceCheckIn(undefined, day1, 10);
  const s2 = advanceCheckIn(s1, day2, 4);
  assert.equal(s2.streakDays, 2, '跨天 +1');
  assert.equal(s2.todayDone, 4, '新的一天 todayDone 从本次增量起算，不累加昨天');
  assert.equal(s2.lastCheckInDate, toLocalDateString(day2));
});

test('反向夹具：断签不归零（这是刻意的留存设计）', () => {
  const day1 = new Date(2026, 11, 5, 10, 0, 0).getTime();
  const day30 = new Date(2027, 0, 4, 10, 0, 0).getTime(); // 断了一个月
  const s1 = advanceCheckIn(undefined, day1, 5);
  const s2 = advanceCheckIn(s1, day30, 1);
  assert.equal(s2.streakDays, 2, '断签后天数仍 +1，不归零——归零是留存杀手');
  assert.ok(s2.streakDays > 1, '绝不能归零');
});

test('readCheckIn：缺字段与脏数据都回落到安全默认值', () => {
  assert.deepEqual(readCheckIn(undefined), { streakDays: 0, lastCheckInDate: '', todayDone: 0 });
  assert.deepEqual(readCheckIn({}), { streakDays: 0, lastCheckInDate: '', todayDone: 0 });
  assert.deepEqual(
    readCheckIn({ dailyCheckIn: { streakDays: -5, lastCheckInDate: 123, todayDone: NaN } }),
    { streakDays: 0, lastCheckInDate: '', todayDone: 0 },
    '负数 / 非字符串 / NaN 都必须归零而不是透传',
  );
  // 正常值透传
  assert.deepEqual(
    readCheckIn({ dailyCheckIn: { streakDays: 60, lastCheckInDate: '2026-12-05', todayDone: 12 } }),
    { streakDays: 60, lastCheckInDate: '2026-12-05', todayDone: 12 },
  );
});

test('打卡字段必须在「清空记录」保留项里（否则清空一次 60 天归零）', () => {
  assert.ok(
    CHECKIN_KEEP_KEYS.includes('dailyCheckIn'),
    'dailyCheckIn 必须与 idiomXp 同类处理：没有时间戳、水位管不到，清空后会被云端带回来',
  );
});

test('合并：打卡状态取最大天数，不被水位清空（真实合并行为）', () => {
  const now = Date.now();
  const local = {
    version: 3,
    updatedAt: now,
    resetAt: now - 1000, // 刚清空过学习记录
    profile: {},
    preferences: {},
    records: [],
    mistakes: [],
    focusSessions: [],
    cognitiveScores: [],
    dailyCheckIn: { streakDays: 60, lastCheckInDate: '2026-12-04', todayDone: 8 },
  };
  const remote = {
    version: 3,
    updatedAt: now - 5000,
    resetAt: 0,
    profile: {},
    preferences: {},
    records: [],
    mistakes: [],
    focusSessions: [],
    cognitiveScores: [],
    dailyCheckIn: { streakDays: 58, lastCheckInDate: '2026-12-03', todayDone: 3 },
  };

  const merged = mergeSyncPayloads(local, remote);
  assert.ok(merged.dailyCheckIn, '打卡状态不得在合并中丢失');
  assert.equal(merged.dailyCheckIn.streakDays, 60, '天数取最大，不归零');
  assert.equal(merged.dailyCheckIn.lastCheckInDate, '2026-12-04', '日期取较新');
  assert.equal(merged.dailyCheckIn.todayDone, 8, 'todayDone 取较大者');
});

test('反向夹具：合并不得把打卡天数改小（水位不该管到它）', () => {
  const now = Date.now();
  const base = {
    version: 3,
    updatedAt: now,
    profile: {},
    preferences: {},
    records: [],
    mistakes: [],
    focusSessions: [],
    cognitiveScores: [],
  };
  const merged = mergeSyncPayloads(
    { ...base, resetAt: now, dailyCheckIn: { streakDays: 30, lastCheckInDate: '2026-12-05', todayDone: 5 } },
    { ...base, resetAt: 0, dailyCheckIn: { streakDays: 10, lastCheckInDate: '2026-11-01', todayDone: 1 } }
  );
  assert.equal(merged.dailyCheckIn.streakDays, 30, '即便水位是「此刻」，打卡天数也不得被清零');
  assert.ok(merged.dailyCheckIn.streakDays >= 30);
});

test('合并：两侧都无打卡记录时保持 undefined（不凭空造 0 值记录）', () => {
  const now = Date.now();
  const base = {
    version: 3,
    updatedAt: now,
    profile: {},
    preferences: {},
    records: [],
    mistakes: [],
    focusSessions: [],
    cognitiveScores: [],
  };
  const merged = mergeSyncPayloads(base, base);
  assert.equal(merged.dailyCheckIn, undefined, '从未打卡就该是 undefined，不是 {streakDays:0}');
});

test('合并：打卡脏数据归零，不透传负数/NaN', () => {
  const now = Date.now();
  const base = {
    version: 3,
    updatedAt: now,
    profile: {},
    preferences: {},
    records: [],
    mistakes: [],
    focusSessions: [],
    cognitiveScores: [],
  };
  const merged = mergeSyncPayloads(
    { ...base, dailyCheckIn: { streakDays: -5, lastCheckInDate: 123, todayDone: NaN } },
    { ...base }
  );
  assert.equal(merged.dailyCheckIn.streakDays, 0, '负数天数必须归零');
  assert.equal(merged.dailyCheckIn.lastCheckInDate, '', '非字符串日期归空串');
  assert.equal(merged.dailyCheckIn.todayDone, 0, 'NaN 归零');
});

test('D-100 倒计时：按本地自然日算，不受时分秒影响', () => {
  const morning = new Date(2026, 11, 5, 8, 0, 0).getTime();
  const night = new Date(2026, 11, 5, 23, 59, 0).getTime();
  assert.equal(daysUntilExam(morning), daysUntilExam(night), '同一天的不同时刻结果必须一致');
  assert.equal(daysUntilExam(morning), daysUntilExam(morning, EXAM_TARGET_DATE));

  // 目标日当天应为 0
  const [y, m, d] = EXAM_TARGET_DATE.split('-').map(Number);
  assert.equal(daysUntilExam(new Date(y, m - 1, d, 12, 0, 0).getTime()), 0);
  // 目标日之后为负
  assert.ok(daysUntilExam(new Date(y, m, d, 12, 0, 0).getTime()) < 0, '过了考试日应为负数');
});

test('反向夹具：非法目标日期不得抛异常', () => {
  assert.equal(daysUntilExam(NOW, 'not-a-date'), 0);
  assert.equal(daysUntilExam(NOW, ''), 0);
});

test('空进度时任务量为 0，不报错', () => {
  const plan = buildDailyTaskPlan(undefined, undefined, [], NOW);
  assert.equal(plan.totalItems, 0);
  assert.equal(plan.totalMinutes, 0);
  assert.equal(plan.reviewTruncated, false);
  assert.equal(plan.reviewBacklog, 0);
});
