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
  assert.equal(DATA_ANALYSIS_SET_THEMES.length, 8, '资料分析套组主题应为 8 类');
  assert.equal(QUANT_TEMPLATE_TOPICS.length, 16, '数量关系母题应覆盖 16 大专题');
  assert.equal(CONFUSABLE_WORD_PAIRS.length, 633, '易混词对含公开题卷扩充和语境辨析');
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

  const quantMixed = generateQuantTemplateBatch('all', 16);
  assert.equal(new Set(quantMixed.map((q) => q.subType)).size, 16, '16 题混合应覆盖 16 大母题');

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

  const eligiblePairs = CONFUSABLE_WORD_PAIRS.filter((pair) => pair.quizEnabled !== false);
  for (const id of ['cf_06', 'cf_09', 'cf_14', 'cf_16', 'cf_23', 'cf_30', 'cf_35', 'cf_36', 'cf_38', 'cf_40', 'cf_52']) {
    assert.equal(CONFUSABLE_WORD_PAIRS.find((pair) => pair.id === id)?.quizEnabled, false, `${id} 的示例存在交叠用法，应保留阅读而非强判二选一`);
  }
  const confBatch = buildConfusableQuizBatch(60);
  assert.equal(confBatch.length, eligiblePairs.length, '只对有明确差异的例句生成二选一题');
  assert.ok(!confBatch.some((question) => CONFUSABLE_WORD_PAIRS.some((pair) => pair.quizEnabled === false && question.id === `cfq_${pair.id}`)));
  for (const q of confBatch) {
    assert.equal(q.options?.length, 2);
    assert.equal(new Set(q.options.map((o) => o.label)).size, 2);
    assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
    assert.ok(!FORBIDDEN_OPTION_LETTERS.test(q.explanation));
  }
});
