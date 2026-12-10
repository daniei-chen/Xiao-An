import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FIXED_DATA_ANALYSIS_MATERIALS,
  QUANT_TEMPLATE_TOPICS,
  QUANT_V020_TOPICS,
  TRANSFER_SKILL_SUMMARY,
  V020_DATA_ANALYSIS_MATERIALS,
  buildEstimationStrategies,
  buildFixedDataAnalysisSet,
  buildQuantV020Question,
  detectNearestFraction,
  generateFractionFlashBatch,
  generatePowerFlashBatch,
  generateQuantTemplateBatch,
  gradeAnswer,
} from '../dist/esm/index.js';

const FORBIDDEN_OPTION_LETTERS = /(?:[A-D]项|选[A-D]|^[A-D]\.)/m;

test('v0.2.0 Wave 3：资料分析扩至 36 组 180 题，均带图表数据与全闭环判分', () => {
  assert.equal(V020_DATA_ANALYSIS_MATERIALS.length, 16);
  assert.equal(FIXED_DATA_ANALYSIS_MATERIALS.length, 36);
  assert.equal(new Set(FIXED_DATA_ANALYSIS_MATERIALS.map((m) => m.id)).size, 36);

  for (const m of V020_DATA_ANALYSIS_MATERIALS) {
    const daSet = buildFixedDataAnalysisSet(m.id);
    assert.ok(daSet, `${m.id} 必须可构建套组`);
    assert.equal(daSet.questions.length, 5);
    assert.equal(daSet.chartBars?.length, 3);
    for (const q of daSet.questions) {
      assert.equal(new Set((q.options ?? []).map((o) => o.label)).size, 4, `${q.id} 选项必须互异`);
      assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
    }
  }
});

test('v0.2.0 Wave 3：考场四大估算法教练精确匹配百化分并推荐主策略', () => {
  const frac7 = detectNearestFraction(14.3);
  assert.equal(frac7?.fracLabel, '1/7');
  const frac11 = detectNearestFraction(-9.1);
  assert.equal(frac11?.fracLabel, '1/11');
  assert.equal(detectNearestFraction(1.2), null);

  const report = buildEstimationStrategies('growth_amount', '已知现期 4280，同比增速 14.3%，求增长量', 'A*r/(1+r)');
  assert.equal(report.matchedFraction?.fracLabel, '1/7');
  assert.equal(report.strategies.length, 4);
  assert.ok(report.strategies.some((s) => s.id === 'fraction' && s.recommended));
});

test('v0.2.0 Wave 3：数量关系扩至 24 大母题（+8 新母题三步脚手架）且迁移引擎达 209 考点', () => {
  assert.equal(QUANT_V020_TOPICS.length, 8);
  assert.equal(QUANT_TEMPLATE_TOPICS.length, 24);
  assert.ok(TRANSFER_SKILL_SUMMARY.total >= 209);

  for (const t of QUANT_V020_TOPICS) {
    const customBuilt = buildQuantV020Question(t.id, (p) => ({
      id: p.topic,
      category: 'quant',
      subType: `quant_${p.topic}`,
      subTypeLabel: p.label,
      prompt: p.prompt,
      answerType: 'choice',
      expectedValue: 'A',
      options: [{ id: 'A', label: p.correctLabel }],
      hints: p.hints,
      formula: p.formula,
      explanation: p.explanation,
    }));
    assert.equal(customBuilt.hints?.length, 3);

    const qs = generateQuantTemplateBatch(t.id, 2);
    assert.equal(qs.length, 2);
    for (const q of qs) {
      assert.equal(q.options?.length, 4);
      assert.equal(new Set(q.options.map((o) => o.label)).size, 4);
      assert.equal(q.hints?.length, 3);
      assert.ok(!FORBIDDEN_OPTION_LETTERS.test(q.explanation), `${t.id} 解析不得泄露选项字母`);
      assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
    }
  }
});

test('v0.2.0 Wave 3：百化分双向闪测与平方/立方闪算（含批次数守卫）', () => {
  assert.deepEqual(generateFractionFlashBatch('mixed', 0), []);
  assert.deepEqual(generatePowerFlashBatch(0), []);
  assert.throws(() => generateFractionFlashBatch('mixed', -1), /整数/);
  assert.throws(() => generatePowerFlashBatch(2.5), /整数/);

  const fracQs = generateFractionFlashBatch('mixed', 10);
  assert.equal(fracQs.length, 10);
  for (const q of fracQs) {
    assert.equal(q.options?.length, 4);
    assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
  }

  const pwrQs = generatePowerFlashBatch(12);
  assert.equal(pwrQs.length, 12);
  for (const q of pwrQs) {
    assert.equal(q.answerType, 'numeric');
    assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
  }
});
