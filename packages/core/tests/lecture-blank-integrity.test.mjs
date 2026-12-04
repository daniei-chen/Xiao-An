import assert from 'node:assert/strict';
import test from 'node:test';
import { MARK_LECTURE_PARTS } from '../dist/esm/index.js';

/* ============================================================================
 * 讲义挖空结构的自动化守卫
 * ----------------------------------------------------------------------------
 * 背景：现有测试只校验「每专题挖空数 = blankCount、合计 1817」，**不校验答案内容**。
 * 独立审计（1817 处全量结构检查 + 约 520 处人工核对）确认这些结构性质当前全部成立，
 * 但它们此前没有任何测试保护——一次误编辑就能让答案被清空、带入标点或破坏标记配对，
 * 而门禁不会红。
 *
 * 本文件把这些性质固化成断言。注意：它**不校验答案的语义正确性**
 * （那需要人工核对，审计已说明约 72% 的挖空只过了结构检查）。
 * ========================================================================== */

const CLOZE_RE = /\{\{([^{}]*)\}\}/g;
// 只拦「句读标点」被挖进答案。引号（“”‘’""''）不在此列——
// 官方术语本身常带引号（如「“两新”政策」「“双碳”」），挖空时连引号一起挖是正确做法。
const CLAUSE_PUNCT = /^[。，、；：？！,.;:?!]|[。，、；：？！,.;:?!]$/;
const PLACEHOLDER = /undefined|NaN|null|\[object|TODO|FIXME|xxx/i;

function collectBlocks() {
  const out = [];
  for (const part of MARK_LECTURE_PARTS) {
    for (const topic of part.topics) {
      topic.blocks.forEach((block, idx) => {
        out.push({ topicId: topic.id, blockIndex: idx, block });
      });
    }
  }
  return out;
}

test('讲义挖空：标记配对，无未闭合、无嵌套、无残留单花括号', () => {
  for (const { topicId, blockIndex, block } of collectBlocks()) {
    const where = `${topicId} blocks[${blockIndex}]`;
    const open = (block.match(/\{\{/g) || []).length;
    const close = (block.match(/\}\}/g) || []).length;
    assert.equal(open, close, `${where} 的 {{ 与 }} 数量不相等（未闭合或多余）`);

    const matched = block.match(CLOZE_RE) || [];
    assert.equal(
      matched.length,
      open,
      `${where} 存在嵌套或非法标记：{{ 出现 ${open} 次但只解析出 ${matched.length} 处`,
    );

    // 去掉合法挖空后不应再有残留花括号
    const stripped = block.replace(CLOZE_RE, '');
    assert.ok(!/[{}]/.test(stripped), `${where} 在合法挖空之外残留了花括号`);
  }
});

test('讲义挖空：答案非空、无占位符、无首尾空白', () => {
  let checked = 0;
  for (const { topicId, blockIndex, block } of collectBlocks()) {
    for (const m of block.matchAll(CLOZE_RE)) {
      const answer = m[1];
      const where = `${topicId} blocks[${blockIndex}]`;
      checked++;
      assert.ok(answer.length > 0, `${where} 存在空答案`);
      assert.equal(answer, answer.trim(), `${where} 的答案「${answer}」首尾有空白或换行`);
      assert.ok(
        !PLACEHOLDER.test(answer),
        `${where} 的答案残留占位符：「${answer}」`,
      );
    }
  }
  assert.ok(checked > 1800, `挖空总数异常：${checked}`);
});

test('讲义挖空：答案不落在标点边界上（不把标点挖进答案，也不拆词）', () => {
  for (const { topicId, blockIndex, block } of collectBlocks()) {
    for (const m of block.matchAll(CLOZE_RE)) {
      const answer = m[1];
      const where = `${topicId} blocks[${blockIndex}]`;
      assert.ok(
        !CLAUSE_PUNCT.test(answer),
        `${where} 的答案「${answer}」以句读标点开头或结尾（标点被挖进答案）`,
      );
      // 单字答案无法训练「辨析」，且多半是拆词
      assert.ok(answer.length >= 2, `${where} 的答案「${answer}」只有 1 个字，疑似拆词`);
    }
  }
});

test('讲义挖空：每专题实际挖空数与 blankCount 一致，合计与索引一致', () => {
  let total = 0;
  for (const part of MARK_LECTURE_PARTS) {
    for (const topic of part.topics) {
      const real = topic.blocks.reduce(
        (sum, block) => sum + (block.match(CLOZE_RE) || []).length,
        0,
      );
      assert.equal(
        real,
        topic.blankCount,
        `${topic.id} 的实际挖空数 ${real} 与 blankCount ${topic.blankCount} 不一致`,
      );
      total += real;
    }
  }
  assert.equal(total, 1817, `讲义挖空合计应为 1817，实际 ${total}`);
});

test('讲义正文：标题块不以空标题或粘连标记出现', () => {
  for (const { topicId, blockIndex, block } of collectBlocks()) {
    if (!block.startsWith('##')) continue;
    const where = `${topicId} blocks[${blockIndex}]`;
    // '## ' 之后必须有内容
    const body = block.replace(/^#+\s*/, '');
    assert.ok(body.length > 0, `${where} 是空标题`);
    // 标记与文字之间必须有空格（不得 '##文字'）
    assert.match(block, /^#{1,6}\s+\S/, `${where} 的标题标记与文字粘连`);
  }
});
