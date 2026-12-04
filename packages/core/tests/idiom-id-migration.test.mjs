import assert from 'node:assert/strict';
import test from 'node:test';
import {
  IDIOM_LIBRARY,
  LEGACY_IDIOM_ID_ALIASES,
  buildIdiomStudyQueue,
  computeIdiomSummary,
  migratePayload,
  normalizeIdiomProgress,
} from '../dist/esm/index.js';

/* ============================================================================
 * 成语 id 改名迁移（老用户数据不能变成孤儿）
 * ----------------------------------------------------------------------------
 * 词形修正顺带改了 id：视如敝履→视如敝屣、百家齐放→百花齐放。
 * idiomProgress 以 id 为键，旧存档若不归一，这两条成语的复习次数 / 正确率 /
 * 下次复习时间就全部「白学」。本文件锁住四件事：
 *   1) 映射表存在，且词库确实用新 id（防止有人再改回去）；
 *   2) 旧 id 的进度原样挂到新 id，旧键不残留、idiomId 字段一并纠正；
 *   3) 新旧 id 同时存在时掌握度（level / 三个计数）取最大，排程跟随最近一次复习；
 *   4) 读取路径（统计 / 学习队列）与存档迁移（migratePayload）都真的归一了。
 * ========================================================================== */

const OLD_SHI = 'id_48_视如敝履';
const NEW_SHI = 'id_48_视如敝屣';
const OLD_BAI = 'id_66_百家齐放';
const NEW_BAI = 'id_66_百花齐放';

const LAST_SEEN = 1_700_000_000_000;
const NEXT_REVIEW = 1_800_000_000_000;

function idiomState(idiomId, overrides = {}) {
  return {
    idiomId,
    level: 4,
    nextReviewAt: NEXT_REVIEW,
    seenCount: 9,
    correctCount: 7,
    wrongCount: 2,
    streak: 3,
    lastSeenAt: LAST_SEEN,
    ...overrides,
  };
}

test('映射表存在，词库用的是新 id 而不是旧 id', () => {
  assert.deepEqual(LEGACY_IDIOM_ID_ALIASES, {
    [OLD_SHI]: NEW_SHI,
    [OLD_BAI]: NEW_BAI,
  });

  const ids = new Set(IDIOM_LIBRARY.map((item) => item.id));
  assert.ok(ids.has(NEW_SHI), '词库缺少 id_48_视如敝屣');
  assert.ok(ids.has(NEW_BAI), '词库缺少 id_66_百花齐放');
  assert.ok(!ids.has(OLD_SHI), '词库不应该再出现旧 id id_48_视如敝履');
  assert.ok(!ids.has(OLD_BAI), '词库不应该再出现旧 id id_66_百家齐放');
});

test('旧 id 的进度无损迁到新 id，旧键与旧 idiomId 都不残留', () => {
  const normalized = normalizeIdiomProgress({
    [OLD_SHI]: idiomState(OLD_SHI),
    [OLD_BAI]: idiomState(OLD_BAI, { level: 2, seenCount: 4, correctCount: 3, wrongCount: 1 }),
  });

  assert.deepEqual(Object.keys(normalized).sort(), [NEW_BAI, NEW_SHI].sort(), '旧 id 仍然残留');

  assert.deepEqual(normalized[NEW_SHI], {
    idiomId: NEW_SHI,
    level: 4,
    nextReviewAt: NEXT_REVIEW,
    seenCount: 9,
    correctCount: 7,
    wrongCount: 2,
    streak: 3,
    lastSeenAt: LAST_SEEN,
  });

  assert.equal(normalized[NEW_BAI].idiomId, NEW_BAI, '状态里的 idiomId 没跟着改');
  assert.equal(normalized[NEW_BAI].seenCount, 4);
  assert.equal(normalized[NEW_BAI].level, 2);
});

test('新旧 id 并存：掌握度取最大值，排程跟随最近一次复习', () => {
  const merged = normalizeIdiomProgress({
    // 老存档：复习 12 次、掌握到 level 5，但很久没碰
    [OLD_SHI]: idiomState(OLD_SHI, {
      level: 5,
      seenCount: 12,
      correctCount: 10,
      wrongCount: 2,
      streak: 5,
      lastSeenAt: LAST_SEEN,
      nextReviewAt: NEXT_REVIEW,
    }),
    // 新版本刚学 2 次：lastSeenAt 更晚，但不该覆盖老存档的掌握度
    [NEW_SHI]: idiomState(NEW_SHI, {
      level: 1,
      seenCount: 2,
      correctCount: 2,
      wrongCount: 0,
      streak: 1,
      lastSeenAt: LAST_SEEN + 86_400_000,
      nextReviewAt: NEXT_REVIEW + 86_400_000,
    }),
  });

  assert.deepEqual(Object.keys(merged), [NEW_SHI], '并存时仍留下旧键');
  assert.equal(merged[NEW_SHI].level, 5, 'level 必须取 max，不能因为最近只复习过一两次就退回低等级');
  assert.equal(merged[NEW_SHI].seenCount, 12);
  assert.equal(merged[NEW_SHI].correctCount, 10);
  assert.equal(merged[NEW_SHI].lastSeenAt, LAST_SEEN + 86_400_000, 'lastSeenAt 取更近的一次');
  // 排程跟随最近一次复习：不能沿用更早的旧排程，否则刚复习完的成语又被拉回「待复习」
  assert.equal(merged[NEW_SHI].nextReviewAt, NEXT_REVIEW + 86_400_000);
});

test('读取路径归一：统计把旧 id 进度算作已学，学习队列能排回到期项', () => {
  const progress = { [OLD_SHI]: idiomState(OLD_SHI) };
  const nowMs = NEXT_REVIEW + 1;

  const summary = computeIdiomSummary(progress, 0, 0, nowMs);
  assert.equal(summary.learnedCount, 1, '旧 id 的进度没被算作已学');
  assert.equal(summary.dueCount, 1, '旧 id 的到期项没被算作到期');
  assert.equal(summary.masteredCount, 1);

  const queue = buildIdiomStudyQueue(progress, { scope: 'due', count: 5, nowMs });
  assert.ok(
    queue.some((item) => item.id === NEW_SHI),
    '旧 id 的到期成语没有排进学习队列'
  );
  assert.ok(!queue.some((item) => item.id === OLD_SHI), '队列里出现了旧 id');
});

test('存档迁移（migratePayload）同样归一 idiomProgress', () => {
  const migrated = migratePayload({
    idiomProgress: { [OLD_BAI]: idiomState(OLD_BAI) },
  });
  assert.deepEqual(Object.keys(migrated.idiomProgress), [NEW_BAI]);
  assert.equal(migrated.idiomProgress[NEW_BAI].idiomId, NEW_BAI);
  assert.equal(migrated.idiomProgress[NEW_BAI].seenCount, 9);
});
