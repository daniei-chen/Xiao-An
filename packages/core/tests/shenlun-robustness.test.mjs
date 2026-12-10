import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DOC_FORMAT_QUIZ,
  FORMAL_TERM_PAIRS,
  SHENLUN_EXAM_REDLINES,
  SHENLUN_FORMAT_QUICK_RULES,
  buildDocFormatQuizBatch,
} from '../dist/esm/index.js';

/* ============================================================================
 * 申论题库：公文格式小测组卷的越界入参 + 速记规则与文书表的口径一致
 * ----------------------------------------------------------------------------
 * 1) buildDocFormatQuizBatch 的 count 越界必须显式拒绝。
 *    旧实现是 shuffleArray(DOC_FORMAT_QUIZ).slice(0, Math.min(count, len))，
 *    count 为负时 slice(0, -1) 变成「去掉最后一项」：-1 返回 15 题、-5 返回 11 题，
 *    与调用方要的数量完全不符且没有任何提示（与认知生成器同一类 bug）。
 * 2) qr_full 的 signalWords 曾把「正式致辞」列入需落款的全格式，
 *    与本文件 doc_jianghua「现场口头宣读文书，一般不写落款和日期」直接矛盾。
 * ========================================================================== */

test('buildDocFormatQuizBatch：负数 / 非整数 / NaN 必须抛错', () => {
  for (const bad of [-1, -5, -16, 2.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(
      () => buildDocFormatQuizBatch(bad),
      /count 必须是 ≥0 的整数/,
      `count=${bad} 应当抛错`,
    );
  }
});

test('反向夹具：合法 count 照旧工作，且不污染题库', () => {
  const before = DOC_FORMAT_QUIZ.map((q) => q.id);

  assert.equal(buildDocFormatQuizBatch(0).length, 0, 'count=0 应返回空批次');
  assert.equal(buildDocFormatQuizBatch(8).length, 8);
  assert.equal(buildDocFormatQuizBatch(16).length, DOC_FORMAT_QUIZ.length);
  // 超出题库总数时按总数截断，不报错
  assert.equal(buildDocFormatQuizBatch(999).length, DOC_FORMAT_QUIZ.length);

  // 多次组卷不得改动题库顺序或内容
  for (let i = 0; i < 20; i++) buildDocFormatQuizBatch(16);
  assert.deepEqual(
    DOC_FORMAT_QUIZ.map((q) => q.id),
    before,
    '组卷不得污染 DOC_FORMAT_QUIZ',
  );

  // 返回的每道题都是题库里的原题，且 id 不重复
  const batch = buildDocFormatQuizBatch(16);
  const ids = new Set(batch.map((q) => q.id));
  assert.equal(ids.size, batch.length, '同一批次 id 不得重复');
  for (const q of batch) {
    assert.ok(
      DOC_FORMAT_QUIZ.some((orig) => orig.id === q.id && orig.question === q.question),
      `批次里的 ${q.id} 必须是题库原题`,
    );
  }
});

test('速记规则与文书表口径一致：口头宣讲类不写落款', () => {
  const qrFull = SHENLUN_FORMAT_QUICK_RULES.find((r) => r.id === 'qr_full');
  assert.ok(qrFull, 'qr_full 必须存在');

  // qr_full 是「需落款的全格式」底牌，不得把口头宣讲类文书列进去
  for (const spoken of ['致辞', '讲话稿', '发言稿', '推介词', '宣讲']) {
    assert.ok(
      !qrFull.signalWords.includes(spoken),
      `qr_full 的 signalWords 不应包含口头宣讲类「${spoken}」，否则与文书表矛盾`,
    );
  }

  // 同时必须明确指向 ② 号底牌，避免用户看到「致辞」时无处可查
  assert.match(qrFull.pitfall, /致辞|讲话稿/, 'qr_full 应当提示口头宣讲走另一张底牌');
});

test('反向夹具：16 道小测的答案位置分布与选项完整性', () => {
  assert.equal(DOC_FORMAT_QUIZ.length, 16);

  const posCount = [0, 0, 0, 0];
  for (const q of DOC_FORMAT_QUIZ) {
    assert.equal(q.options.length, 4, `${q.id} 必须有 4 个选项`);
    assert.equal(new Set(q.options).size, 4, `${q.id} 的 4 个选项必须互不相同`);
    assert.ok(
      Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex <= 3,
      `${q.id} 的 answerIndex 必须在 0..3`,
    );
    posCount[q.answerIndex] += 1;
  }

  // 答案不得全挤在一个位置
  assert.ok(
    Math.max(...posCount) <= 6,
    `答案位置分布过于集中：${posCount.join('/')}`,
  );
});

test('申论红线 10 条（小题 6 条 + 大作文 4 条）与 200 组规范词对照表完整性', () => {
  assert.equal(SHENLUN_EXAM_REDLINES.length, 10, '必须收齐 10 条考场红线');
  assert.equal(SHENLUN_EXAM_REDLINES.filter((r) => r.group === '小题六条').length, 6);
  assert.equal(SHENLUN_EXAM_REDLINES.filter((r) => r.group === '大作文四条').length, 4);
  assert.equal(new Set(SHENLUN_EXAM_REDLINES.map((r) => r.id)).size, 10);
  for (const r of SHENLUN_EXAM_REDLINES) {
    assert.ok(r.rule.trim().length > 10 && r.badSample.trim().length > 5 && r.goodSample.trim().length > 5);
  }

  assert.equal(FORMAL_TERM_PAIRS.length, 200, '规范词替换表应扩充至 200 组');
  assert.equal(new Set(FORMAL_TERM_PAIRS.map((p) => p.id)).size, 200);
  for (const pair of FORMAL_TERM_PAIRS) {
    assert.ok(pair.casual.trim().length > 0 && pair.formal.trim().length > 0);
  }
});
