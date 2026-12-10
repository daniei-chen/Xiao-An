import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  DATA_ANALYSIS_SET_THEMES,
  DATA_TRAP_KINDS,
  FIXED_DATA_ANALYSIS_MATERIALS,
  GRAPHIC_RULE_LABELS,
  QUANT_TEMPLATE_TOPICS,
  buildAdaptiveSpeedBatch,
  buildFixedDataAnalysisSet,
  diagnoseSpeedCalc,
  generateDataAnalysisSetsBatch,
  generateDataTrapBatch,
  generateGraphicReasoningBatch,
  generateQuantTemplateBatch,
  gradeAnswer,
} from '../dist/esm/index.js';

const REPO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const FORBIDDEN_OPTION_LETTERS = /(?:[A-D]项|选[A-D]|^[A-D]\.)/m;

test('v0.0.50 包3.1：速算三维诊断与自适应配速（含入参守卫与瓶颈归因）', () => {
  const emptyReport = diagnoseSpeedCalc([], 'standard');
  assert.equal(emptyReport.totalQuestions, 0);
  assert.equal(emptyReport.precisionScore, 80);

  const lowAccRecords = [
    {
      id: 'r1',
      timestamp: Date.now() - 1000,
      category: 'basic_calc',
      subType: 'five_div_three',
      subTypeLabel: '五位数除三位数',
      totalCount: 10,
      correctCount: 6,
      durationMs: 70_000,
    },
  ];
  const accReport = diagnoseSpeedCalc(lowAccRecords, 'strict');
  assert.equal(accReport.accuracyScore, 60);
  assert.equal(accReport.bottleneck, 'accuracy');
  assert.equal(accReport.recommendedDifficulty, 'easy');
  assert.equal(accReport.weakestSkills[0].subType, 'five_div_three');

  const slowRecords = [
    {
      id: 'r2',
      timestamp: Date.now(),
      category: 'basic_calc',
      subType: 'two_mul_15',
      subTypeLabel: '两位数乘15',
      totalCount: 10,
      correctCount: 9,
      durationMs: 140_000,
    },
  ];
  const speedReport = diagnoseSpeedCalc(slowRecords, 'standard');
  assert.equal(speedReport.bottleneck, 'speed');
  assert.ok(speedReport.avgSecPerQuestion >= 14);

  assert.deepEqual(buildAdaptiveSpeedBatch(lowAccRecords, 0).questions, []);
  for (const bad of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => buildAdaptiveSpeedBatch([], bad), /count 必须是 ≥0 的整数/);
  }

  const plan = buildAdaptiveSpeedBatch(lowAccRecords, 10, 'strict');
  assert.equal(plan.questions.length, 10);
  assert.equal(plan.focusTypes[0], 'five_div_three');
  assert.equal(plan.difficulty, 'easy');
  for (const q of plan.questions) {
    assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
  }
});

test('v0.0.50 包3.2：36 组固定资料材料 + 8 主题图表套组 + 10 秒找数陷阱特训', () => {
  assert.equal(FIXED_DATA_ANALYSIS_MATERIALS.length, 36);
  assert.equal(DATA_ANALYSIS_SET_THEMES.length, 8);
  assert.equal(DATA_TRAP_KINDS.length, 5);

  for (const m of FIXED_DATA_ANALYSIS_MATERIALS) {
    const set = buildFixedDataAnalysisSet(m.id);
    assert.ok(set, m.id);
    assert.equal(set.chartBars?.length, 3, `${m.id} 必须附带 3 条图表对照数据`);
  }

  const themeSets = generateDataAnalysisSetsBatch(8);
  assert.equal(themeSets.length, 8);
  for (const s of themeSets) {
    assert.equal(s.chartBars?.length, 4);
    assert.equal(s.questions.length, 5);
  }

  assert.deepEqual(generateDataTrapBatch('all', 0), []);
  for (const bad of [-2, 0.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => generateDataTrapBatch('all', bad), /count 必须是 ≥0 的整数/);
  }

  for (const kindMeta of DATA_TRAP_KINDS) {
    const qs = generateDataTrapBatch(kindMeta.id, 3);
    assert.equal(qs.length, 3);
    for (const q of qs) {
      assert.equal(q.options?.length, 4);
      assert.equal(new Set(q.options.map((o) => o.label)).size, 4, `${q.id} 选项必须互异`);
      assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
      assert.ok(!FORBIDDEN_OPTION_LETTERS.test(q.explanation), `${q.id} 解析泄露选项字母`);
    }
  }
});

test('v0.0.50 包3.3：24 大数量母题全部配齐三步脚手架且可判分无泄题', () => {
  assert.equal(QUANT_TEMPLATE_TOPICS.length, 24);
  for (const topic of QUANT_TEMPLATE_TOPICS) {
    const batch = generateQuantTemplateBatch(topic.id, 2);
    assert.equal(batch.length, 2);
    for (const q of batch) {
      assert.equal(q.options?.length, 4);
      assert.equal(new Set(q.options.map((o) => o.label)).size, 4);
      assert.equal(q.hints?.length, 3, `${topic.id} 必须提供 3 步渐进提示`);
      for (const h of q.hints ?? []) {
        assert.ok(h.length >= 10, `${topic.id} 提示过短`);
        assert.ok(!FORBIDDEN_OPTION_LETTERS.test(h), `${topic.id} 提示不得泄露选项字母`);
      }
      assert.ok(!FORBIDDEN_OPTION_LETTERS.test(q.explanation), `${topic.id} 解析不得泄露选项字母`);
      assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
    }
  }
});

test('v0.0.50 包3.4：24 条图推规律全部可生成互异选项且 GraphicReasoningSvg 完整渲染对应分支', () => {
  const rules = Object.keys(GRAPHIC_RULE_LABELS);
  assert.equal(rules.length, 24);

  const svgSource = fs.readFileSync(
    path.join(REPO_DIR, 'apps', 'web', 'src', 'components', 'GraphicReasoningSvg.tsx'),
    'utf8'
  );

  for (const rule of rules) {
    const batch = generateGraphicReasoningBatch(3, rule);
    assert.equal(batch.length, 3);
    for (const q of batch) {
      assert.equal(q.options.length, 4);
      assert.equal(new Set(q.options.map((o) => JSON.stringify(o))).size, 4);
      assert.ok(!FORBIDDEN_OPTION_LETTERS.test(q.explanation), `${rule} 解析不得泄露选项字母`);
      const usedKind = q.panels[0]?.kind ?? q.groupA?.[0]?.kind;
      assert.ok(usedKind && svgSource.includes(`descriptor.kind === '${usedKind}'`), `SVG 组件缺少 ${usedKind} 分支`);
    }
  }
});
