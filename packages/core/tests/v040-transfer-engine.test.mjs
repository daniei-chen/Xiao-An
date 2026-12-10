import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ALL_VERBAL_TRANSFER_GROUPS,
  JUDGMENT_TRANSFER_SKILLS,
  PROCEDURAL_TRANSFER_SKILLS,
  TRANSFER_DELAY_MS,
  TRANSFER_SKILL_SUMMARY,
  V040_VERBAL_CONTEXT_GROUPS,
  buildUniversalTransferPlan,
  generateProceduralTransferQuestion,
  gradeAnswer,
  judgmentTransferVariantToQuestion,
  mergeSyncPayloads,
  resolveMistakeTransferSkill,
} from '../dist/esm/index.js';

const REPO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

const HOUR_MS = 3_600_000;
const T0 = Date.UTC(2026, 11, 10, 8, 0, 0);

test('v0.0.40 言语 + 判断 + 程序化 130 考点迁移引擎与变式质量门禁', () => {
  assert.equal(V040_VERBAL_CONTEXT_GROUPS.length, 40);
  assert.equal(ALL_VERBAL_TRANSFER_GROUPS.length, 60);
  assert.equal(JUDGMENT_TRANSFER_SKILLS.length, 40);
  assert.ok(PROCEDURAL_TRANSFER_SKILLS.length >= 101);
  assert.equal(TRANSFER_SKILL_SUMMARY.verbal, 60);
  assert.equal(TRANSFER_SKILL_SUMMARY.judgment, 40);
  assert.equal(TRANSFER_SKILL_SUMMARY.procedural, PROCEDURAL_TRANSFER_SKILLS.length);
  assert.equal(TRANSFER_SKILL_SUMMARY.total, 100 + PROCEDURAL_TRANSFER_SKILLS.length);

  // 检验 40 个判断推理考点 × 2 道独立反背答案变式
  const subCounts = { analogy: 0, definition: 0, argument: 0 };
  const skillIds = new Set();
  const variantIds = new Set();

  for (const skill of JUDGMENT_TRANSFER_SKILLS) {
    assert.ok(!skillIds.has(skill.skillId), `重复判断考点 ID: ${skill.skillId}`);
    skillIds.add(skill.skillId);
    subCounts[skill.subKind]++;
    assert.equal(skill.variants.length, 2, `${skill.skillId} 必须有 2 道独立变式`);

    const [v1, v2] = skill.variants;
    assert.notEqual(
      v1.options[v1.answerIndex],
      v2.options[v2.answerIndex],
      `${skill.skillId} 两道变式正解不能相同，防止死记硬背答案`
    );

    for (const v of skill.variants) {
      assert.ok(!variantIds.has(v.id), `重复判断变式 ID: ${v.id}`);
      variantIds.add(v.id);
      assert.equal(new Set(v.options).size, 4, `${v.id} 四个选项必须互异`);
      assert.ok(v.explanation.length >= 16, `${v.id} 解析过短`);
      assert.ok(!/选\s*[ABCD]|[ABCD]\s*项/.test(v.explanation), `${v.id} 解析泄露选项字母`);

      const pq = judgmentTransferVariantToQuestion(skill, v);
      assert.equal(pq.id, v.id);
      assert.equal(pq.answerType, 'choice');
      assert.equal(pq.options?.length, 4);
      const expectedOpt = pq.options?.find((opt) => opt.id === pq.expectedValue);
      assert.equal(expectedOpt?.label, v.options[v.answerIndex]);
      assert.equal(gradeAnswer(pq, String(pq.expectedValue)).correct, true);
    }
  }

  assert.deepEqual(subCounts, { analogy: 16, definition: 12, argument: 12 });
});

test('v0.0.40 30 个程序化考点（数资 + 图推 SVG + 数推 + 翻译）均可即时出题并可判题', () => {
  const TWO_OPTION_SKILLS = new Set(['growth_compare', 'base_compare', 'frac_compare']);
  const seenSkills = new Set();
  for (const skill of PROCEDURAL_TRANSFER_SKILLS) {
    assert.ok(!seenSkills.has(skill.skillId));
    seenSkills.add(skill.skillId);

    const slotId = `proc:${skill.skillId}:w0:v1`;
    const q1 = generateProceduralTransferQuestion(skill.skillId, slotId);
    assert.equal(q1.id, slotId);
    assert.ok(q1.prompt.length > 0);

    if (skill.skillId.startsWith('graphic_')) {
      assert.ok(q1.graphicReasoning, `${skill.skillId} 必须包含 graphicReasoning 描述符`);
      assert.equal(q1.graphicReasoning?.options.length, 4);
      assert.equal(gradeAnswer(q1, String(q1.expectedValue)).correct, true);
    } else if (skill.category === 'number_series' || skill.category === 'basic_calc') {
      assert.ok(q1.answerType === 'numeric' || q1.answerType === 'text');
      assert.equal(gradeAnswer(q1, String(q1.expectedValue)).correct, true);
    } else {
      assert.equal(q1.answerType, 'choice');
      assert.equal(q1.options?.length, TWO_OPTION_SKILLS.has(skill.skillId) ? 2 : 4);
      assert.equal(gradeAnswer(q1, String(q1.expectedValue)).correct, true);
    }

    const q2 = generateProceduralTransferQuestion(skill.skillId, `proc:${skill.skillId}:w0:v2`, q1.prompt);
    assert.equal(q2.id, `proc:${skill.skillId}:w0:v2`);
  }
});

test('v0.0.40 全科错题映射与 24h 反背答案调度状态机', () => {
  assert.equal(TRANSFER_DELAY_MS, 24 * HOUR_MS);

  const [verbalSeed, verbalV1, verbalV2] = V040_VERBAL_CONTEXT_GROUPS[0];
  const verbalMistake = {
    id: 'm_vrb_1',
    timestamp: T0,
    category: 'idioms',
    subType: 'idiom_context',
    subTypeLabel: '言语理解·逻辑填空',
    prompt: verbalSeed.sentence,
    formula: verbalSeed.keyPoint,
    questionSnapshot: {
      id: verbalSeed.id,
      category: 'idioms',
      subType: 'idiom_context',
      subTypeLabel: '言语理解·逻辑填空',
      prompt: verbalSeed.sentence,
      answerType: 'choice',
      expectedValue: ['A', 'B', 'C', 'D'][verbalSeed.answerIndex],
      options: verbalSeed.options.map((label, i) => ({ id: ['A', 'B', 'C', 'D'][i], label })),
      formula: verbalSeed.keyPoint,
      explanation: verbalSeed.analysis,
    },
  };

  const analogyMistake = {
    id: 'm_jdg_1',
    timestamp: T0 + HOUR_MS,
    category: 'judgment',
    subType: 'analogy_并列反对',
    subTypeLabel: '类比推理·并列反对',
    prompt: '严谨 ∶ 敷衍（近义反义程度对比）',
    formula: '先辨近反义方向，再看语义程度与褒贬色彩',
  };

  const graphicMistake = {
    id: 'm_proc_gfx',
    timestamp: T0 + 2 * HOUR_MS,
    category: 'judgment',
    subType: 'graphic_rotation',
    subTypeLabel: '图形推理·位置旋转',
    prompt: '判断问号处图形应顺时针旋转多少度？',
    formula: '每次顺时针旋转 90°',
  };

  const dataMistake = {
    id: 'm_proc_da',
    timestamp: T0 + 3 * HOUR_MS,
    category: 'data_analysis',
    subType: 'base_period',
    subTypeLabel: '估算前期量',
    prompt: '已知现期 2400，增速 20%，求基期量？',
    formula: '基期量 = 现期量 / (1 + r)',
  };

  const unrelatedMistake = {
    id: 'm_other',
    timestamp: T0,
    category: 'common_sense',
    subType: '常识专项',
    subTypeLabel: '常识判断',
    prompt: '某纯识记常识题',
    formula: '记忆',
  };

  assert.equal(resolveMistakeTransferSkill(verbalMistake)?.subject, 'verbal');
  assert.equal(resolveMistakeTransferSkill(analogyMistake)?.subject, 'judgment');
  assert.equal(resolveMistakeTransferSkill(graphicMistake)?.skillId, 'graphic_rotation');
  assert.equal(resolveMistakeTransferSkill(dataMistake)?.skillId, 'base_period');
  assert.equal(resolveMistakeTransferSkill(unrelatedMistake), null);

  // 未满 24h：全部处于 waiting，不能当天就测
  const tooEarly = buildUniversalTransferPlan(
    [verbalMistake, analogyMistake, graphicMistake, dataMistake, unrelatedMistake],
    T0 + 12 * HOUR_MS
  );
  assert.equal(tooEarly.queue.length, 0);
  assert.equal(tooEarly.summary.totalDue, 0);
  assert.equal(tooEarly.statusByMistake.get('m_vrb_1')?.state, 'waiting');
  assert.equal(tooEarly.statusByMistake.get('m_proc_gfx')?.state, 'waiting');
  assert.equal(tooEarly.nextDueAt, T0 + 24 * HOUR_MS);

  // 27h 后：全科 4 题全部到期，且支持按科目筛选的同时保留各科计数
  const allDue = buildUniversalTransferPlan(
    [verbalMistake, analogyMistake, graphicMistake, dataMistake],
    T0 + 27 * HOUR_MS,
    { subject: 'procedural' }
  );
  assert.equal(allDue.summary.totalDue, 4);
  assert.deepEqual(allDue.summary.bySubject, { verbal: 1, judgment: 1, procedural: 2 });
  assert.equal(allDue.queue.length, 2);
  const gfxTask = allDue.queue.find((q) => q.skillId === 'graphic_rotation');
  assert.ok(gfxTask?.question.graphicReasoning, '图形迁移任务必须带 SVG 描述符');

  // 第一次做错言语变式 1 -> 等待再冷却 24h -> 到期做变式 2 -> 也错 -> exhausted
  const verbalFailedOnce = {
    ...verbalMistake,
    transferAttempts: [{ questionId: verbalV1.id, answeredAt: T0 + 25 * HOUR_MS, correct: false }],
  };
  const cooldown = buildUniversalTransferPlan([verbalFailedOnce], T0 + 30 * HOUR_MS);
  assert.equal(cooldown.statusByMistake.get('m_vrb_1')?.state, 'waiting');
  assert.equal(cooldown.queue.length, 0);

  const retryDue = buildUniversalTransferPlan([verbalFailedOnce], T0 + 50 * HOUR_MS);
  assert.equal(retryDue.queue.length, 1);
  assert.equal(retryDue.queue[0].question.id, verbalV2.id);

  const verbalExhausted = {
    ...verbalMistake,
    transferAttempts: [
      { questionId: verbalV1.id, answeredAt: T0 + 25 * HOUR_MS, correct: false },
      { questionId: verbalV2.id, answeredAt: T0 + 50 * HOUR_MS, correct: false },
    ],
  };
  const exhaustedPlan = buildUniversalTransferPlan([verbalExhausted], T0 + 60 * HOUR_MS);
  assert.equal(exhaustedPlan.statusByMistake.get('m_vrb_1')?.state, 'exhausted');
  assert.equal(exhaustedPlan.queue.length, 0);

  // 程序化考点：通过第 0 波后，后续再出现新错题仍可开启第 1 波全新参数复测
  const procWave0Passed = {
    ...dataMistake,
    transferAttempts: [{ questionId: 'proc:base_period:w0:v1', answeredAt: T0 + 28 * HOUR_MS, correct: true }],
  };
  const newDataMistakeLater = {
    ...dataMistake,
    id: 'm_proc_da_2',
    timestamp: T0 + 30 * HOUR_MS,
  };
  const wave1Plan = buildUniversalTransferPlan([procWave0Passed, newDataMistakeLater], T0 + 55 * HOUR_MS);
  assert.equal(wave1Plan.statusByMistake.get('m_proc_da')?.state, 'passed');
  assert.equal(wave1Plan.statusByMistake.get('m_proc_da_2')?.state, 'due');
  assert.equal(wave1Plan.queue[0].question.id, 'proc:base_period:w1:v1');

  // 多端同步合并：同一错题两条迁移尝试跨端合并后不丢
  const localPayload = {
    version: 1,
    updatedAt: T0 + 50 * HOUR_MS,
    records: [],
    cognitiveScores: [],
    mistakes: [{ ...verbalFailedOnce }],
    planTasks: [],
    pomodoros: [],
    customIdioms: [],
  };
  const remotePayload = {
    ...localPayload,
    updatedAt: T0 + 51 * HOUR_MS,
    mistakes: [
      {
        ...verbalMistake,
        transferAttempts: [{ questionId: verbalV2.id, answeredAt: T0 + 50 * HOUR_MS, correct: true }],
      },
    ],
  };
  const merged = mergeSyncPayloads(localPayload, remotePayload);
  const mergedPlan = buildUniversalTransferPlan(merged.mistakes, T0 + 52 * HOUR_MS);
  assert.equal(mergedPlan.statusByMistake.get('m_vrb_1')?.state, 'passed');
});

test('v0.0.40 Vite 分包将新增全科迁移数据隔离出首屏入口', () => {
  const viteConfig = fs.readFileSync(path.join(REPO_DIR, 'apps', 'web', 'vite.config.ts'), 'utf8');
  assert.match(viteConfig, /v040VerbalTransferData/);
  assert.match(viteConfig, /v040JudgmentTransferData/);
  assert.match(viteConfig, /transferEngine/);
});
