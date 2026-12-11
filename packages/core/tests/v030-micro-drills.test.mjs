import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANALOGY_SECONDARY_DRILLS,
  DATA_QUICK_PITFALL_DRILLS,
  DEFINITION_COMPONENT_DRILLS,
  GRAPHIC_FEATURE_TRIGGER_DRILLS,
  ONE_WORD_DIFF_DRILLS,
  QUANT_EYE_DRILLS,
  READING_STRUCTURE_DRILLS,
  SHENLUN_FORMAT_BUG_CASES,
  VERBAL_PAIR_NUANCE_DRILLS,
  buildAnalogySecondaryBatch,
  buildDataQuickPitfallBatch,
  buildDefinitionComponentBatch,
  buildFormalTermSpeedBatch,
  buildGraphicFeatureTriggerBatch,
  buildOneWordDiffBatch,
  buildQuantEyeBatch,
  buildReadingStructureBatch,
  buildVerbalPairNuanceBatch,
  evaluateFormatBugSelection,
  generateTruncationStrategyBatch,
} from '../dist/esm/index.js';

const BANNED_COPY_RE = /挖空|言语逻辑/;
const OPTION_LEAK_RE = /(?:^|[^\u4e00-\u9fa5A-Za-z])(?:选|选择|应选|答案[为是]?)[ABCD](?=$|[^\u4e00-\u9fa5A-Za-z])/;

function assertDrillQuality(list, label) {
  for (const item of list) {
    assert.ok(item.id && typeof item.id === 'string', `${label}: 缺少 id`);
    assert.ok(Array.isArray(item.options) && item.options.length >= 2, `${label}/${item.id}: 选项数量异常`);
    assert.equal(
      new Set(item.options).size,
      item.options.length,
      `${label}/${item.id}: 存在重复选项`
    );
    assert.ok(
      item.options.every((opt) => typeof opt === 'string' && opt.trim().length > 0),
      `${label}/${item.id}: 存在空选项`
    );
    assert.ok(
      Number.isInteger(item.answerIndex) &&
        item.answerIndex >= 0 &&
        item.answerIndex < item.options.length,
      `${label}/${item.id}: answerIndex 越界 (${item.answerIndex})`
    );
    assert.ok(
      typeof item.oneLineVerdict === 'string' && item.oneLineVerdict.trim().length >= 4,
      `${label}/${item.id}: 缺少 oneLineVerdict`
    );
    assert.ok(
      typeof item.explanation === 'string' && item.explanation.trim().length >= 6,
      `${label}/${item.id}: 缺少 explanation`
    );
    const joined = `${item.oneLineVerdict}\n${item.explanation}\n${item.options.join('\n')}`;
    assert.equal(BANNED_COPY_RE.test(joined), false, `${label}/${item.id}: 含禁用词`);
    assert.equal(
      OPTION_LEAK_RE.test(`${item.oneLineVerdict}\n${item.explanation}`),
      false,
      `${label}/${item.id}: 解析泄露固定字母选项，乱序后会出错`
    );
  }
}

test('细颗粒度题库容量与分科配比准确', () => {
  assert.equal(VERBAL_PAIR_NUANCE_DRILLS.length, 40);
  assert.equal(READING_STRUCTURE_DRILLS.length, 32);
  assert.equal(GRAPHIC_FEATURE_TRIGGER_DRILLS.length, 24);
  assert.equal(ANALOGY_SECONDARY_DRILLS.length, 36);
  assert.equal(DEFINITION_COMPONENT_DRILLS.length, 24);
  assert.equal(DATA_QUICK_PITFALL_DRILLS.length, 30);
  assert.equal(QUANT_EYE_DRILLS.length, 30);
  assert.equal(ONE_WORD_DIFF_DRILLS.length, 48);
  assert.equal(
    ONE_WORD_DIFF_DRILLS.filter((d) => d.domain === '政治提法').length,
    28
  );
  assert.equal(
    ONE_WORD_DIFF_DRILLS.filter((d) => d.domain === '常识节点').length,
    20
  );
  assert.equal(SHENLUN_FORMAT_BUG_CASES.length, 12);
});

test('所有组卷与生成函数严格校验 count 且不污染源题库', () => {
  const builders = [
    ['buildVerbalPairNuanceBatch', (n) => buildVerbalPairNuanceBatch('all', n)],
    ['buildReadingStructureBatch', (n) => buildReadingStructureBatch('all', n)],
    ['buildGraphicFeatureTriggerBatch', (n) => buildGraphicFeatureTriggerBatch(n)],
    ['buildAnalogySecondaryBatch', (n) => buildAnalogySecondaryBatch('all', n)],
    ['buildDefinitionComponentBatch', (n) => buildDefinitionComponentBatch(n)],
    ['buildDataQuickPitfallBatch', (n) => buildDataQuickPitfallBatch('all', n)],
    ['generateTruncationStrategyBatch', (n) => generateTruncationStrategyBatch('all', n)],
    ['buildQuantEyeBatch', (n) => buildQuantEyeBatch('all', n)],
    ['buildOneWordDiffBatch', (n) => buildOneWordDiffBatch('all', n)],
    ['buildFormalTermSpeedBatch', (n) => buildFormalTermSpeedBatch(n)],
  ];

  const verbalBefore = VERBAL_PAIR_NUANCE_DRILLS.map((d) => `${d.id}:${d.answerIndex}:${d.options.join('|')}`);
  const dataBefore = DATA_QUICK_PITFALL_DRILLS.map((d) => `${d.id}:${d.answerIndex}:${d.options.join('|')}`);

  for (const [name, fn] of builders) {
    assert.deepEqual(fn(0), [], `${name}(0) 应返回空数组`);
    for (const bad of [-1, -5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.throws(() => fn(bad), /整数|count/, `${name}(${bad}) 必须抛错`);
    }
    const sample = fn(4);
    assert.equal(sample.length, 4, `${name}(4) 应返回 4 题`);
  }

  for (let i = 0; i < 15; i++) {
    buildVerbalPairNuanceBatch('all', 20);
    buildDataQuickPitfallBatch('all', 20);
  }
  assert.deepEqual(
    VERBAL_PAIR_NUANCE_DRILLS.map((d) => `${d.id}:${d.answerIndex}:${d.options.join('|')}`),
    verbalBefore,
    '组卷不得污染双词微差题库'
  );
  assert.deepEqual(
    DATA_QUICK_PITFALL_DRILLS.map((d) => `${d.id}:${d.answerIndex}:${d.options.join('|')}`),
    dataBefore,
    '组卷不得污染资料微表题库'
  );
});

test('所有题库项均满足唯一选项、合法答案与去字母泄露约束', () => {
  assertDrillQuality(VERBAL_PAIR_NUANCE_DRILLS, 'VERBAL_PAIR_NUANCE_DRILLS');
  assertDrillQuality(READING_STRUCTURE_DRILLS, 'READING_STRUCTURE_DRILLS');
  assertDrillQuality(GRAPHIC_FEATURE_TRIGGER_DRILLS, 'GRAPHIC_FEATURE_TRIGGER_DRILLS');
  assertDrillQuality(ANALOGY_SECONDARY_DRILLS, 'ANALOGY_SECONDARY_DRILLS');
  assertDrillQuality(DEFINITION_COMPONENT_DRILLS, 'DEFINITION_COMPONENT_DRILLS');
  assertDrillQuality(DATA_QUICK_PITFALL_DRILLS, 'DATA_QUICK_PITFALL_DRILLS');
  assertDrillQuality(QUANT_EYE_DRILLS, 'QUANT_EYE_DRILLS');
  assertDrillQuality(ONE_WORD_DIFF_DRILLS, 'ONE_WORD_DIFF_DRILLS');
  assertDrillQuality(buildFormalTermSpeedBatch(20), 'buildFormalTermSpeedBatch');
});

test('高亮切片可无损还原题干原文且至少含 1 处非 plain 标注', () => {
  for (const d of READING_STRUCTURE_DRILLS) {
    assert.equal(
      d.segments.map((s) => s.text).join(''),
      d.prompt,
      `主旨结构题 ${d.id} 切片拼接与原文不一致`
    );
    assert.ok(d.segments.some((s) => s.role !== 'plain'), `主旨结构题 ${d.id} 缺少语义高亮`);
  }

  for (const d of DEFINITION_COMPONENT_DRILLS) {
    assert.equal(
      d.components.map((c) => c.text).join(''),
      d.prompt,
      `定义成分题 ${d.id} 切片拼接与原文不一致`
    );
    assert.ok(d.components.some((c) => c.role !== 'plain'), `定义成分题 ${d.id} 缺少要素高亮`);
  }

  for (const d of QUANT_EYE_DRILLS) {
    assert.equal(
      d.eyeSegments.map((s) => s.text).join(''),
      d.prompt,
      `数量题眼题 ${d.id} 切片拼接与原文不一致`
    );
    assert.ok(d.eyeSegments.some((s) => s.role !== 'plain'), `数量题眼题 ${d.id} 缺少题眼高亮`);
  }
});

test('特征图 3 秒反应题 SVG 描述符完整，资料截位生成器 500 轮 Fuzz 零异常', () => {
  for (const d of GRAPHIC_FEATURE_TRIGGER_DRILLS) {
    assert.ok(Array.isArray(d.panels) && d.panels.length >= 2, `${d.id}: SVG 面板不足`);
    for (const panel of d.panels) {
      assert.ok(panel.kind && typeof panel.kind === 'string', `${d.id}: panel.kind 缺失`);
    }
  }

  for (const d of DATA_QUICK_PITFALL_DRILLS) {
    assert.ok(
      d.miniTable.headers.length >= 2 &&
        d.miniTable.rows.length >= 1 &&
        d.miniTable.rows.every((r) => r.length === d.miniTable.headers.length),
      `${d.id}: 微表格维度异常`
    );
  }

  for (let i = 0; i < 500; i++) {
    const tier = i % 3 === 0 ? 'wide' : i % 3 === 1 ? 'narrow' : 'all';
    const batch = generateTruncationStrategyBatch(tier, 4);
    assert.equal(batch.length, 4);
    for (const item of batch) {
      assert.ok(Number.isFinite(item.numerator) && item.numerator > 0);
      assert.ok(Number.isFinite(item.denominator) && item.denominator > 0);
      assert.equal(new Set(item.options).size, 4, `截位生成器选项重复: ${item.options.join(' / ')}`);
      assert.equal(item.options.some((o) => /NaN|Infinity|undefined/.test(o)), false);
      assert.ok(item.answerIndex >= 0 && item.answerIndex < 4);
    }
  }
});

test('申论 12 份公文格式找茬案例结构合法且判分准确', () => {
  for (const docCase of SHENLUN_FORMAT_BUG_CASES) {
    const bugs = docCase.segments.filter((s) => s.isBug);
    const clean = docCase.segments.filter((s) => !s.isBug);
    assert.ok(bugs.length >= 1, `${docCase.id}: 至少需包含 1 处格式错误`);
    assert.ok(clean.length >= 1, `${docCase.id}: 至少需包含 1 处合规基准段`);
    for (const b of bugs) {
      assert.ok(b.fixNote && b.fixNote.trim().length >= 8, `${docCase.id}/${b.id}: 缺少 fixNote`);
    }

    const perfect = evaluateFormatBugSelection(
      docCase,
      bugs.map((b) => b.id)
    );
    assert.equal(perfect.passed, true, `${docCase.id}: 全中错误应判 passed=true`);
    assert.equal(perfect.hits, bugs.length);
    assert.equal(perfect.missed, 0);
    assert.equal(perfect.falsePositives, 0);

    const pickedWithWrong = evaluateFormatBugSelection(docCase, [
      ...bugs.map((b) => b.id),
      clean[0].id,
    ]);
    assert.equal(pickedWithWrong.passed, false, `${docCase.id}: 误选合规段应判 passed=false`);
    assert.equal(pickedWithWrong.falsePositives, 1);

    if (bugs.length > 1) {
      const missedOne = evaluateFormatBugSelection(docCase, [bugs[0].id]);
      assert.equal(missedOne.passed, false, `${docCase.id}: 漏选应判 passed=false`);
      assert.equal(missedOne.missed, bugs.length - 1);
    }
  }
});
