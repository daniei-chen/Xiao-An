import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANALOGY_DRILLS,
  ANALOGY_TOPICS,
  COMMON_SENSE_DRILLS,
  COMMON_SENSE_TOPICS,
  DEFINITION_DRILLS,
  GRAPHIC_RULE_LABELS,
  LOGIC_SUBTOPICS,
  PRACTICE_ANALOGY_DRILLS,
  buildAnalogyBatch,
  buildCommonSenseBatch,
  buildDefinitionBatch,
  generateGraphicReasoningBatch,
  generateLogicReasoningBatch,
  gradeAnswer,
} from '../dist/esm/index.js';

const FORBIDDEN_OPTION_LETTERS = /(?:[A-D]项|选[A-D]|^[A-D]\.)/m;

test('题库规模与专题完整性：类比 541 题，其中 523 题可组卷，定义 640 题、常识新增经济专项', () => {
  assert.equal(ANALOGY_DRILLS.length, 541);
  assert.equal(PRACTICE_ANALOGY_DRILLS.length, 523);
  const expectedAnalogyTopicCounts = {
    并列反对: 15,
    包容组成: 14,
    因果条件: 13,
    功能场所: 12,
    语法结构: 11,
    语义成语: 17,
  };
  for (const topic of ANALOGY_TOPICS) {
    const count = ANALOGY_DRILLS.filter((d) => d.topic === topic && !/^(major_|provided_|v023_analogy_)/.test(d.id)).length;
    assert.equal(count, expectedAnalogyTopicCounts[topic], `类比专题「${topic}」题量口径异常`);
  }

  const expansion = ANALOGY_DRILLS.filter((d) => d.sourceRef?.kind === 'provided_handout');
  assert.equal(expansion.length, 80, '用户提供类比题本扩展总量应包含既有 18 道与本批 62 道');
  for (const d of expansion) {
    assert.ok(d.sourceRef?.label && d.sourceRef.pages, `${d.id} 缺少题本页码来源`);
    assert.ok(d.analysis.length >= 70, `${d.id} 解析过短，无法支撑关系辨析`);
    assert.ok(!FORBIDDEN_OPTION_LETTERS.test(d.analysis), `${d.id} 解析不得依赖运行时选项字母`);
  }
  assert.equal(ANALOGY_DRILLS.filter((d) => d.id.startsWith('provided_')).length, 62);
  assert.equal(ANALOGY_DRILLS.filter((d) => d.id.startsWith('provided_') && d.review?.status === 'pending').length, 18);

  assert.equal(DEFINITION_DRILLS.length, 640);

  assert.equal(COMMON_SENSE_DRILLS.length, 1193);
  assert.equal(COMMON_SENSE_DRILLS.filter(item => item.topic === '经济').length, 51);
  const expectedCommonTopicCounts = { 法律: 28, 历史人文: 20, 科技地理: 20, 哲学: 26, 经济: 42 };
  for (const topic of COMMON_SENSE_TOPICS) {
    const count = COMMON_SENSE_DRILLS.filter((d) => d.topic === topic && !d.id.startsWith('major_')).length;
    assert.equal(count, expectedCommonTopicCounts[topic], `常识专题「${topic}」数量须与样板扩充一致`);
  }

  const philosophy = COMMON_SENSE_DRILLS.filter((d) => d.topic === '哲学');
  assert.equal(philosophy.length, 26, '20 道讲义题和 6 道原创情境样板');
  assert.equal(new Set(philosophy.map((d) => d.id)).size, philosophy.length, '哲学题 id 不得重复');
  for (const d of philosophy) {
    assert.match(d.rule, /上册非法律部分/);
    assert.ok(d.analysis.length >= 60, `${d.id} 原理解析过短，无法支撑复盘`);
    assert.ok(!FORBIDDEN_OPTION_LETTERS.test(d.analysis), `${d.id} 解析不得依赖运行时选项字母`);
  }
});

test('越界 count 校验与零值边界（batch-guard 契约）', () => {
  const builders = [
    (c) => generateGraphicReasoningBatch(c),
    (c) => generateLogicReasoningBatch(c),
    (c) => buildAnalogyBatch(c),
    (c) => buildDefinitionBatch(c),
    (c) => buildCommonSenseBatch('all', c),
  ];

  for (const fn of builders) {
    assert.deepEqual(fn(0), [], 'count=0 应返回空数组');
    for (const bad of [-1, -10, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.throws(() => fn(bad), /count 必须是 ≥0 的整数/);
    }
  }
});

test('图形推理：24 大规律全部可生成、选项严格 4 选且互异、解析无选项字母', () => {
  const rules = Object.keys(GRAPHIC_RULE_LABELS);
  assert.equal(rules.length, 24);

  const mixed = generateGraphicReasoningBatch(24, 'all');
  assert.equal(mixed.length, 24);
  const coveredRules = new Set(mixed.map((q) => q.ruleKind));
  assert.equal(coveredRules.size, 24, '24 题混合应覆盖全部 24 类图推规律');

  for (const rule of rules) {
    const batch = generateGraphicReasoningBatch(4, rule);
    assert.equal(batch.length, 4);
    for (const q of batch) {
      assert.equal(q.options.length, 4);
      assert.ok(q.answerIndex >= 0 && q.answerIndex <= 3);
      const serialized = q.options.map((o) => JSON.stringify(o));
      assert.equal(new Set(serialized).size, 4, `图推 ${q.id} (${rule}) 四个选项必须互不相同`);
      assert.ok(!FORBIDDEN_OPTION_LETTERS.test(q.explanation), `图推 ${q.id} 解析不得含选项字母`);
    }
  }
});

test('逻辑判断、类比推理、定义判断与常识判断：判分全闭环且无原库污染', () => {
  const logicAll = generateLogicReasoningBatch(12, 'all');
  assert.equal(logicAll.length, 12);
  for (const topic of LOGIC_SUBTOPICS) {
    const subBatch = generateLogicReasoningBatch(3, topic.id);
    assert.equal(subBatch.length, 3);
    for (const q of subBatch) {
      assert.equal(q.category, 'judgment');
      assert.equal(q.options?.length, 4);
      assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
      assert.ok(!FORBIDDEN_OPTION_LETTERS.test(q.explanation), `逻辑 ${q.id} 解析不得含选项字母`);
    }
  }

  const analogyBefore = ANALOGY_DRILLS.map((d) => ({ id: d.id, answerIndex: d.answerIndex }));
  const analogyBatch = buildAnalogyBatch(30, 'all');
  assert.equal(analogyBatch.length, 30);
  for (const q of analogyBatch) {
    assert.equal(q.category, 'judgment');
    assert.equal(new Set(q.options?.map((o) => o.label)).size, 4);
    assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
    assert.ok(!FORBIDDEN_OPTION_LETTERS.test(q.explanation), `类比 ${q.id} 解析不得含选项字母`);
  }
  assert.deepEqual(
    ANALOGY_DRILLS.map((d) => ({ id: d.id, answerIndex: d.answerIndex })),
    analogyBefore,
    '类比组卷不得修改原题库',
  );

  const defBatch = buildDefinitionBatch(20);
  assert.equal(defBatch.length, 20);
  for (const q of defBatch) {
    assert.equal(q.category, 'judgment');
    assert.equal(q.options?.length, 4);
    assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
    assert.ok(!FORBIDDEN_OPTION_LETTERS.test(q.explanation), `定义 ${q.id} 解析不得含选项字母`);
  }

  const csBefore = COMMON_SENSE_DRILLS.map((d) => ({ id: d.id, answerIndex: d.answerIndex }));
  const csBatch = buildCommonSenseBatch('法律', 15);
  assert.equal(csBatch.length, 15);
  for (const q of csBatch) {
    assert.equal(q.category, 'common_sense');
    assert.equal(q.subType, '法律');
    assert.equal(new Set(q.options?.map((o) => o.label)).size, 4);
    assert.equal(gradeAnswer(q, String(q.expectedValue)).correct, true);
    assert.ok(!FORBIDDEN_OPTION_LETTERS.test(q.explanation), `常识 ${q.id} 解析不得含选项字母`);
  }
  assert.deepEqual(
    COMMON_SENSE_DRILLS.map((d) => ({ id: d.id, answerIndex: d.answerIndex })),
    csBefore,
    '常识组卷不得修改原题库',
  );
});
