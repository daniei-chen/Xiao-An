import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CONFUSABLE_WORD_PAIRS,
  DATA_ANALYSIS_SET_THEMES,
  QUANT_TEMPLATE_TOPICS,
  VERBAL_SENTENCE_DRILLS,
  buildConfusableQuizBatch,
  buildVerbalSentenceBatch,
  generateDataAnalysisSet,
  generateDataAnalysisSetsBatch,
  generateQuantTemplateBatch,
  gradeAnswer,
} from '../dist/esm/index.js';

const FORBIDDEN_OPTION_LETTERS = /(?:[A-D]项|选[A-D]|^[A-D]\.)/m;

test('Batch 3 题库规模与结构完整性', () => {
  assert.equal(DATA_ANALYSIS_SET_THEMES.length, 5, '资料分析套组主题应为 5 类');
  assert.equal(QUANT_TEMPLATE_TOPICS.length, 8, '数量关系母题应覆盖 8 大专题');
  assert.equal(CONFUSABLE_WORD_PAIRS.length, 40, '高频易混词对扩展至 40 组');
  assert.equal(VERBAL_SENTENCE_DRILLS.length, 20, '言语病句与排序应共 20 题');
  assert.equal(
    VERBAL_SENTENCE_DRILLS.filter((d) => d.kind === '病句辨析').length,
    10,
  );
  assert.equal(
    VERBAL_SENTENCE_DRILLS.filter((d) => d.kind === '语句排序').length,
    10,
  );
});

test('Batch 3 组卷函数的 count 越界校验（batch-guard）', () => {
  const builders = [
    (c) => generateDataAnalysisSetsBatch(c),
    (c) => generateQuantTemplateBatch('all', c),
    (c) => buildVerbalSentenceBatch('all', c),
    (c) => buildConfusableQuizBatch(c),
  ];
  for (const fn of builders) {
    assert.deepEqual(fn(0), [], 'count=0 应返回空数组');
    for (const bad of [-1, -8, 2.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.throws(() => fn(bad), /count 必须是 ≥0 的整数/);
    }
  }
});

test('资料分析整篇 5 题套组：表格自洽、5题互异选项、可判分且无字母指代', () => {
  const sets = generateDataAnalysisSetsBatch(5);
  assert.equal(sets.length, 5);

  for (let i = 0; i < 5; i++) {
    const s = i === 0 ? generateDataAnalysisSet(0) : sets[i];
    assert.equal(s.questions.length, 5, '每套材料必须固定含 5 道连续小题');
    assert.ok(s.materialText.length > 40);
    assert.equal(s.materialTable.rows.length, 5, '表格 1 行总计 + 4 行分项');

    for (const q of s.questions) {
      assert.equal(q.category, 'data_analysis');
      assert.equal(q.options?.length, 4, `${q.id} 必须有 4 个选项`);
      assert.equal(
        new Set(q.options.map((o) => o.label)).size,
        4,
        `${q.id} 四个选项必须互不相同`,
      );
      assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
      assert.ok(!FORBIDDEN_OPTION_LETTERS.test(q.explanation), `${q.id} 解析不得含选项字母`);
    }
  }
});

test('数量 8 大母题 + 言语病句排序 + 易混双选：全覆盖且无原库污染', () => {
  for (const meta of QUANT_TEMPLATE_TOPICS) {
    const batch = generateQuantTemplateBatch(meta.id, 3);
    assert.equal(batch.length, 3);
    for (const q of batch) {
      assert.equal(q.category, 'basic_calc');
      assert.equal(q.options?.length, 4);
      assert.equal(new Set(q.options.map((o) => o.label)).size, 4);
      assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
      assert.ok(!FORBIDDEN_OPTION_LETTERS.test(q.explanation));
    }
  }

  const quantMixed = generateQuantTemplateBatch('all', 8);
  assert.equal(new Set(quantMixed.map((q) => q.subType)).size, 8, '8 题混合应覆盖 8 大母题');

  const sentenceBefore = VERBAL_SENTENCE_DRILLS.map((d) => ({ id: d.id, answerIndex: d.answerIndex }));
  const sentenceBatch = buildVerbalSentenceBatch('all', 20);
  assert.equal(sentenceBatch.length, 20);
  for (const q of sentenceBatch) {
    assert.equal(q.category, 'idioms');
    assert.equal(q.options?.length, 4);
    assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
    assert.ok(!FORBIDDEN_OPTION_LETTERS.test(q.explanation));
  }
  assert.deepEqual(
    VERBAL_SENTENCE_DRILLS.map((d) => ({ id: d.id, answerIndex: d.answerIndex })),
    sentenceBefore,
  );

  const confBatch = buildConfusableQuizBatch(40);
  assert.equal(confBatch.length, 40, '40 组易混词均须可生成二选一测验题');
  for (const q of confBatch) {
    assert.equal(q.options?.length, 2);
    assert.equal(new Set(q.options.map((o) => o.label)).size, 2);
    assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
    assert.ok(!FORBIDDEN_OPTION_LETTERS.test(q.explanation));
  }
});
