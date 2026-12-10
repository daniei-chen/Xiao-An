import { DATA_ANALYSIS_ITEMS, convertQuestionToChoice, generateDataAnalysisQuestion } from './dataAnalysis.js';
import { DATA_TRAP_KINDS, DataTrapKind, generateDataTrapBatch } from './dataAnalysisTraps.js';
import {
  ALL_VERBAL_TRANSFER_GROUPS,
  IdiomContextDrill,
  idiomDrillToPracticeQuestion,
} from './idiomContextDrills.js';
import {
  GRAPHIC_RULE_LABELS,
  GraphicReasoningQuestion,
  GraphicRuleKind,
  generateGraphicReasoningBatch,
  generateLogicReasoningBatch,
} from './judgment.js';
import { LOGIC_PRO_TOPICS, LogicProTopic, generateLogicProQuestion } from './logicProEngine.js';
import { BASIC_CALC_TYPES, generateBasicQuestion } from './math.js';
import { NUMBER_SERIES_TYPES, generateNumberSeriesQuestion } from './numberSeries.js';
import { QUANT_TEMPLATE_TOPICS, QuantTemplateTopic, generateQuantTemplateBatch } from './quantTemplates.js';
import {
  SPATIAL_NET_TYPES,
  SpatialNetType,
  generateOrthographicViewQuestion,
  generateSpatialCubeQuestion,
  spatialQuestionToPracticeQuestion,
} from './spatialEngine.js';
import type { BasicCalcType, DataAnalysisType, MistakeItem, NumberSeriesType, PracticeQuestion } from './types.js';
import {
  JUDGMENT_TRANSFER_SKILLS,
  JudgmentTransferSkill,
  JudgmentTransferVariant,
  judgmentTransferVariantToQuestion,
} from './v040JudgmentTransferData.js';

/** 隔天迁移复测冷却窗口：24 小时，严格阻断“同日刷出记住的题” */
export const TRANSFER_DELAY_MS = 86_400_000;

export type TransferSubject = 'verbal' | 'judgment' | 'procedural';

export type TransferMistakeInput = Pick<
  MistakeItem,
  'id' | 'timestamp' | 'category' | 'subType' | 'subTypeLabel' | 'prompt' | 'formula' | 'questionSnapshot' | 'transferAttempts'
>;

export type UniversalTransferStatus =
  | {
      state: 'waiting' | 'due';
      dueAt: number;
      skillId: string;
      skillLabel: string;
      subject: TransferSubject;
    }
  | {
      state: 'passed' | 'exhausted';
      skillId: string;
      skillLabel: string;
      subject: TransferSubject;
    };

export interface ProceduralTransferSkillDef {
  skillId: string;
  label: string;
  category: 'data_analysis' | 'quant' | 'judgment' | 'number_series' | 'basic_calc';
  matchSubTypes: string[];
}

const DATA_ANALYSIS_PROCEDURAL_SKILLS: ProceduralTransferSkillDef[] = DATA_ANALYSIS_ITEMS
  .filter((item): item is typeof item & { id: Exclude<DataAnalysisType, 'random'> } => item.id !== 'one_table')
  .map((item) => ({
    skillId: item.id,
    label: `资料·${item.label}`,
    category: 'data_analysis' as const,
    matchSubTypes: item.id === 'cagr' ? ['cagr', 'inter_year_growth'] : [item.id],
  }));

const QUANT_PROCEDURAL_SKILLS: ProceduralTransferSkillDef[] = QUANT_TEMPLATE_TOPICS.map((topic) => ({
  skillId: `quant_${topic.id}`,
  label: `数量·${topic.label}`,
  category: 'quant' as const,
  matchSubTypes: [`quant_${topic.id}`, topic.id],
}));

const GRAPHIC_PROCEDURAL_SKILLS: ProceduralTransferSkillDef[] = (
  Object.keys(GRAPHIC_RULE_LABELS) as GraphicRuleKind[]
).map((ruleKind) => ({
  skillId: `graphic_${ruleKind}`,
  label: `图推·${GRAPHIC_RULE_LABELS[ruleKind]}`,
  category: 'judgment' as const,
  matchSubTypes: [`graphic_${ruleKind}`],
}));

const DATA_TRAP_PROCEDURAL_SKILLS: ProceduralTransferSkillDef[] = DATA_TRAP_KINDS.map((t) => ({
  skillId: `trap_${t.id}`,
  label: `找数陷阱·${t.label}`,
  category: 'data_analysis' as const,
  matchSubTypes: [`trap_${t.id}`, `da_trap_${t.id}`],
}));

const NUMBER_SERIES_PROCEDURAL_SKILLS: ProceduralTransferSkillDef[] = NUMBER_SERIES_TYPES.map((t) => ({
  skillId: `ns_${t.id}`,
  label: `数推·${t.label}`,
  category: 'number_series' as const,
  matchSubTypes: [`ns_${t.id}`, t.id],
}));

const BASIC_CALC_PROCEDURAL_SKILLS: ProceduralTransferSkillDef[] = BASIC_CALC_TYPES
  .filter((t): t is typeof t & { id: Exclude<BasicCalcType, 'custom' | 'random'> } => t.id !== 'custom' && t.id !== 'random')
  .map((t) => ({
    skillId: `calc_${t.id}`,
    label: `速算·${t.label}`,
    category: 'basic_calc' as const,
    matchSubTypes: [t.id, `calc_${t.id}`],
  }));

const SPATIAL_PROCEDURAL_SKILLS: ProceduralTransferSkillDef[] = [
  ...SPATIAL_NET_TYPES.map((t) => ({
    skillId: `spatial_net_${t.id}`,
    label: `空间·${t.label}`,
    category: 'judgment' as const,
    matchSubTypes: [`spatial_net_${t.id}`],
  })),
  {
    skillId: 'spatial_ortho_view',
    label: '空间·积木三视图',
    category: 'judgment',
    matchSubTypes: ['spatial_ortho_view'],
  },
];

const EXTRA_PROCEDURAL_SKILLS: ProceduralTransferSkillDef[] = [
  {
    skillId: 'logic_translation',
    label: '逻辑·翻译推理',
    category: 'judgment',
    matchSubTypes: ['logic_translation'],
  },
  {
    skillId: 'logic_truth',
    label: '逻辑·真假推理',
    category: 'judgment',
    matchSubTypes: ['logic_truth', 'logic_truth_lies'],
  },
  {
    skillId: 'logic_analytical',
    label: '逻辑·分析推理',
    category: 'judgment',
    matchSubTypes: ['logic_analytical'],
  },
  ...LOGIC_PRO_TOPICS.map((t) => ({
    skillId: `logic_pro_${t.id}`,
    label: `逻辑进阶·${t.label}`,
    category: 'judgment' as const,
    matchSubTypes: [`logic_pro_${t.id}`],
  })),
];

/**
 * 程序化迁移考点（TransferEngine v3，覆盖 200+ 全科精细考点）：
 * 13 资料公式 + 5 找数陷阱 + 16(→24) 数量母题 + 24 图推 + 10 数推 + 9 逻辑 + 7 空间 + 17 速算
 */
export const PROCEDURAL_TRANSFER_SKILLS: ProceduralTransferSkillDef[] = [
  ...DATA_ANALYSIS_PROCEDURAL_SKILLS,
  ...DATA_TRAP_PROCEDURAL_SKILLS,
  ...QUANT_PROCEDURAL_SKILLS,
  ...GRAPHIC_PROCEDURAL_SKILLS,
  ...NUMBER_SERIES_PROCEDURAL_SKILLS,
  ...SPATIAL_PROCEDURAL_SKILLS,
  ...BASIC_CALC_PROCEDURAL_SKILLS,
  ...EXTRA_PROCEDURAL_SKILLS,
];

export const TRANSFER_SKILL_SUMMARY = {
  verbal: ALL_VERBAL_TRANSFER_GROUPS.length,
  judgment: JUDGMENT_TRANSFER_SKILLS.length,
  procedural: PROCEDURAL_TRANSFER_SKILLS.length,
  total:
    ALL_VERBAL_TRANSFER_GROUPS.length +
    JUDGMENT_TRANSFER_SKILLS.length +
    PROCEDURAL_TRANSFER_SKILLS.length,
} as const;

export interface ResolvedTransferSkill {
  subject: TransferSubject;
  skillId: string;
  skillLabel: string;
  variantIds: string[];
}

export interface UniversalTransferTask {
  mistakeId: string;
  skillId: string;
  skillLabel: string;
  subject: TransferSubject;
  dueAt: number;
  question: PracticeQuestion;
}

export interface UniversalTransferPlan {
  queue: UniversalTransferTask[];
  statusByMistake: Map<string, UniversalTransferStatus>;
  nextDueAt?: number;
  summary: {
    totalDue: number;
    bySubject: Record<TransferSubject, number>;
  };
}

const VERBAL_BY_SEED_ID = new Map<
  string,
  { seed: IdiomContextDrill; variants: IdiomContextDrill[]; skillId: string; skillLabel: string }
>();
for (const [seed, ...variants] of ALL_VERBAL_TRANSFER_GROUPS) {
  const skillId = `verbal_${seed.id}`;
  const skillLabel = seed.transferSkill || '言语语境迁移';
  const entry = { seed, variants, skillId, skillLabel };
  VERBAL_BY_SEED_ID.set(seed.id, entry);
  for (const variant of variants) {
    VERBAL_BY_SEED_ID.set(variant.id, entry);
  }
}

const JUDGMENT_BY_VARIANT_ID = new Map<string, JudgmentTransferSkill>();
for (const skill of JUDGMENT_TRANSFER_SKILLS) {
  for (const variant of skill.variants) {
    JUDGMENT_BY_VARIANT_ID.set(variant.id, skill);
  }
}

const JUDGMENT_BY_SUBKIND: Record<JudgmentTransferSkill['subKind'], JudgmentTransferSkill[]> = {
  analogy: JUDGMENT_TRANSFER_SKILLS.filter((s) => s.subKind === 'analogy'),
  definition: JUDGMENT_TRANSFER_SKILLS.filter((s) => s.subKind === 'definition'),
  argument: JUDGMENT_TRANSFER_SKILLS.filter((s) => s.subKind === 'argument'),
};

const PROCEDURAL_BY_SKILL_ID = new Map(PROCEDURAL_TRANSFER_SKILLS.map((s) => [s.skillId, s]));
const PROCEDURAL_BY_SUBTYPE = new Map<string, ProceduralTransferSkillDef>();
for (const skill of PROCEDURAL_TRANSFER_SKILLS) {
  for (const st of skill.matchSubTypes) {
    PROCEDURAL_BY_SUBTYPE.set(st, skill);
  }
}

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function matchJudgmentSkillByKeywords(
  candidates: JudgmentTransferSkill[],
  haystack: string,
  fallbackSeed: string
): JudgmentTransferSkill {
  let best: JudgmentTransferSkill | null = null;
  let bestScore = 0;
  for (const skill of candidates) {
    let score = 0;
    for (const kw of skill.matchKeywords) {
      if (kw && haystack.includes(kw)) score++;
    }
    if (score > bestScore) {
      bestScore = score;
      best = skill;
    }
  }
  if (best) return best;
  return candidates[stableHash(fallbackSeed) % candidates.length];
}

function inferDataAnalysisSkillFromText(haystack: string): ProceduralTransferSkillDef {
  if (haystack.includes('年均')) return PROCEDURAL_BY_SKILL_ID.get('cagr')!;
  if (haystack.includes('混合')) return PROCEDURAL_BY_SKILL_ID.get('mix_growth')!;
  if (haystack.includes('平均数增长率')) return PROCEDURAL_BY_SKILL_ID.get('avg_growth')!;
  if (haystack.includes('两期比重') || haystack.includes('比重差')) return PROCEDURAL_BY_SKILL_ID.get('share_diff')!;
  if (haystack.includes('基期比重')) return PROCEDURAL_BY_SKILL_ID.get('base_share')!;
  if (haystack.includes('增长量')) return PROCEDURAL_BY_SKILL_ID.get('growth_amount')!;
  return PROCEDURAL_BY_SKILL_ID.get('base_period')!;
}

/**
 * 将全科任意一道错题映射至 130 个精细迁移考点之一（无法迁移的泛题型返回 null）。
 */
export function resolveMistakeTransferSkill(mistake: TransferMistakeInput): ResolvedTransferSkill | null {
  const snap = mistake.questionSnapshot;
  const seedId = snap?.id;

  // 1. 言语理解（60 考点）
  if (seedId && VERBAL_BY_SEED_ID.has(seedId)) {
    const entry = VERBAL_BY_SEED_ID.get(seedId)!;
    return {
      subject: 'verbal',
      skillId: entry.skillId,
      skillLabel: entry.skillLabel,
      variantIds: entry.variants.map((v) => v.id),
    };
  }

  const subType = snap?.subType || mistake.subType || '';
  const subTypeLabel = snap?.subTypeLabel || mistake.subTypeLabel || '';
  const category = snap?.category || mistake.category;
  const haystack = `${subTypeLabel} ${snap?.prompt || mistake.prompt || ''} ${snap?.formula || mistake.formula || ''} ${snap?.explanation || ''}`;

  // 2. 判断推理独立变式库（40 考点）
  if (seedId && JUDGMENT_BY_VARIANT_ID.has(seedId)) {
    const skill = JUDGMENT_BY_VARIANT_ID.get(seedId)!;
    return {
      subject: 'judgment',
      skillId: skill.skillId,
      skillLabel: `判断·${skill.label}`,
      variantIds: skill.variants.map((v) => v.id),
    };
  }

  if (subType.startsWith('analogy') || subType === 'transfer_analogy') {
    const skill = matchJudgmentSkillByKeywords(JUDGMENT_BY_SUBKIND.analogy, haystack, mistake.prompt || mistake.id);
    return {
      subject: 'judgment',
      skillId: skill.skillId,
      skillLabel: `类比·${skill.label}`,
      variantIds: skill.variants.map((v) => v.id),
    };
  }

  if (subType === 'definition_judgment' || subType === 'transfer_definition') {
    const skill = matchJudgmentSkillByKeywords(JUDGMENT_BY_SUBKIND.definition, haystack, mistake.prompt || mistake.id);
    return {
      subject: 'judgment',
      skillId: skill.skillId,
      skillLabel: `定义·${skill.label}`,
      variantIds: skill.variants.map((v) => v.id),
    };
  }

  if (subType === 'logic_argument' || subType === 'transfer_argument' || subTypeLabel.includes('论证')) {
    const skill = matchJudgmentSkillByKeywords(JUDGMENT_BY_SUBKIND.argument, haystack, mistake.prompt || mistake.id);
    return {
      subject: 'judgment',
      skillId: skill.skillId,
      skillLabel: `论证·${skill.label}`,
      variantIds: skill.variants.map((v) => v.id),
    };
  }

  // 3. 程序化可再生考点（TransferEngine v3）
  if (subType && PROCEDURAL_BY_SUBTYPE.has(subType)) {
    const skill = PROCEDURAL_BY_SUBTYPE.get(subType)!;
    // Prevent generic subType ids colliding across unrelated categories
    if (skill.category === 'number_series' && category !== 'number_series') {
      return null;
    }
    if (skill.category === 'basic_calc' && category !== 'basic_calc') {
      return null;
    }
    return {
      subject: 'procedural',
      skillId: skill.skillId,
      skillLabel: skill.label,
      variantIds: [`proc:${skill.skillId}:w0:v1`, `proc:${skill.skillId}:w0:v2`],
    };
  }

  if (category === 'data_analysis' && (subType === 'one_table' || subType === 'comprehensive' || subType.startsWith('fixed_material_'))) {
    const skill = inferDataAnalysisSkillFromText(haystack);
    return {
      subject: 'procedural',
      skillId: skill.skillId,
      skillLabel: skill.label,
      variantIds: [`proc:${skill.skillId}:w0:v1`, `proc:${skill.skillId}:w0:v2`],
    };
  }

  if (category === 'judgment' && subType === 'graphic_reasoning') {
    const idx = stableHash(mistake.prompt || mistake.id) % GRAPHIC_PROCEDURAL_SKILLS.length;
    const skill = GRAPHIC_PROCEDURAL_SKILLS[idx];
    return {
      subject: 'procedural',
      skillId: skill.skillId,
      skillLabel: skill.label,
      variantIds: [`proc:${skill.skillId}:w0:v1`, `proc:${skill.skillId}:w0:v2`],
    };
  }

  return null;
}

function graphicQuestionToPracticeQuestion(
  g: GraphicReasoningQuestion,
  slotQuestionId: string
): PracticeQuestion {
  const letters = ['A', 'B', 'C', 'D'] as const;
  return {
    id: slotQuestionId,
    category: 'judgment',
    subType: `graphic_${g.ruleKind}`,
    subTypeLabel: `图推迁移·${g.ruleLabel}`,
    prompt: g.prompt,
    graphicReasoning: g,
    answerType: 'choice',
    expectedValue: letters[g.answerIndex],
    options: letters.map((id) => ({ id, label: `图形 ${id}` })),
    formula: g.formula,
    explanation: g.explanation,
  };
}

/**
 * 为 30 个程序化考点之一即时生成全新参数/图形/题面变式，规避原题面防背答案。
 */
export function generateProceduralTransferQuestion(
  skillId: string,
  slotQuestionId: string,
  excludePrompt?: string
): PracticeQuestion {
  const skill = PROCEDURAL_BY_SKILL_ID.get(skillId);
  if (!skill) {
    throw new Error(`未知的程序化迁移考点: ${skillId}`);
  }

  let candidate: PracticeQuestion | null = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    let generated: PracticeQuestion;
    if (skill.category === 'data_analysis') {
      if (skillId.startsWith('trap_')) {
        const trapKind = skillId.replace(/^trap_/, '') as DataTrapKind;
        generated = generateDataTrapBatch(trapKind, 1)[0];
      } else {
        const raw = generateDataAnalysisQuestion(skillId as Exclude<DataAnalysisType, 'random'>, 'medium', 'formula');
        generated = convertQuestionToChoice(raw, 'medium');
      }
    } else if (skill.category === 'quant') {
      const topic = skillId.replace(/^quant_/, '') as QuantTemplateTopic;
      generated = generateQuantTemplateBatch(topic, 1)[0];
    } else if (skill.category === 'basic_calc') {
      const calcType = skillId.replace(/^calc_/, '') as BasicCalcType;
      generated = generateBasicQuestion(calcType, 'medium');
    } else if (skillId.startsWith('graphic_')) {
      const ruleKind = skillId.replace(/^graphic_/, '') as GraphicRuleKind;
      const g = generateGraphicReasoningBatch(1, ruleKind)[0];
      generated = graphicQuestionToPracticeQuestion(g, slotQuestionId);
    } else if (skill.category === 'number_series') {
      const nsType = skillId.replace(/^ns_/, '') as NumberSeriesType;
      generated = generateNumberSeriesQuestion(nsType);
    } else if (skillId === 'spatial_ortho_view') {
      generated = spatialQuestionToPracticeQuestion(generateOrthographicViewQuestion());
    } else if (skillId.startsWith('spatial_net_')) {
      const net = skillId.replace(/^spatial_net_/, '') as SpatialNetType;
      generated = spatialQuestionToPracticeQuestion(generateSpatialCubeQuestion(net));
    } else if (skillId.startsWith('logic_pro_')) {
      const lpTopic = skillId.replace(/^logic_pro_/, '') as LogicProTopic;
      generated = generateLogicProQuestion(lpTopic);
    } else if (skillId === 'logic_truth') {
      generated = generateLogicReasoningBatch(1, 'truth_lies')[0];
    } else if (skillId === 'logic_analytical') {
      generated = generateLogicReasoningBatch(1, 'analytical')[0];
    } else {
      generated = generateLogicReasoningBatch(1, 'translation')[0];
    }
    candidate = {
      ...generated,
      id: slotQuestionId,
      subTypeLabel: generated.subTypeLabel || skill.label,
    };
    if (!excludePrompt || candidate.prompt !== excludePrompt) {
      break;
    }
  }

  return candidate!;
}

const STATIC_VARIANT_QUESTION_FACTORY = new Map<string, () => PracticeQuestion>();
for (const [seed, ...variants] of ALL_VERBAL_TRANSFER_GROUPS) {
  for (const v of variants) {
    STATIC_VARIANT_QUESTION_FACTORY.set(`${seed.id}::${v.id}`, () => idiomDrillToPracticeQuestion(v));
  }
}
for (const skill of JUDGMENT_TRANSFER_SKILLS) {
  for (const v of skill.variants) {
    const capturedSkill: JudgmentTransferSkill = skill;
    const capturedVariant: JudgmentTransferVariant = v;
    STATIC_VARIANT_QUESTION_FACTORY.set(`${skill.skillId}::${v.id}`, () =>
      judgmentTransferVariantToQuestion(capturedSkill, capturedVariant)
    );
  }
}

/**
 * 构建全科统一「反背答案」隔天迁移复测计划：
 * 覆盖 60 言语 + 40 判断推理 + 30 数资图推程序化考点 = 130 考点。
 */
export function buildUniversalTransferPlan(
  mistakes: TransferMistakeInput[],
  now: number,
  opts?: { subject?: 'all' | TransferSubject }
): UniversalTransferPlan {
  const statusByMistake = new Map<string, UniversalTransferStatus>();
  const grouped = new Map<
    string,
    { resolved: ResolvedTransferSkill; mistakes: TransferMistakeInput[]; seedId?: string }
  >();

  for (const mistake of mistakes) {
    if (!Number.isFinite(mistake.timestamp)) continue;
    const resolved = resolveMistakeTransferSkill(mistake);
    if (!resolved) continue;
    const groupKey =
      resolved.subject === 'verbal'
        ? `verbal::${mistake.questionSnapshot?.id && VERBAL_BY_SEED_ID.has(mistake.questionSnapshot.id) ? VERBAL_BY_SEED_ID.get(mistake.questionSnapshot.id)!.seed.id : resolved.skillId}`
        : `${resolved.subject}::${resolved.skillId}`;
    const existing = grouped.get(groupKey);
    if (existing) {
      existing.mistakes.push(mistake);
    } else {
      grouped.set(groupKey, {
        resolved,
        mistakes: [mistake],
        seedId: mistake.questionSnapshot?.id,
      });
    }
  }

  const allReady: UniversalTransferTask[] = [];
  let nextDueAt: number | undefined;
  const bySubject: Record<TransferSubject, number> = {
    verbal: 0,
    judgment: 0,
    procedural: 0,
  };

  for (const { resolved, mistakes: group } of grouped.values()) {
    const isProcedural = resolved.subject === 'procedural';
    const rawAttempts = group
      .flatMap((item) => (Array.isArray(item.transferAttempts) ? item.transferAttempts : []))
      .filter(
        (attempt) =>
          attempt &&
          typeof attempt.questionId === 'string' &&
          Number.isFinite(attempt.answeredAt) &&
          typeof attempt.correct === 'boolean'
      )
      .sort((a, b) => a.answeredAt - b.answeredAt || Number(a.correct) - Number(b.correct));

    let passedAt = -Infinity;
    let passedWaveCount = 0;

    if (isProcedural) {
      const procPrefix = `proc:${resolved.skillId}:`;
      const relevant = rawAttempts.filter((a) => a.questionId.startsWith(procPrefix));
      const usedInWave = new Set<string>();
      for (const attempt of relevant) {
        if (attempt.correct) {
          passedAt = attempt.answeredAt;
          passedWaveCount++;
          usedInWave.clear();
        } else {
          usedInWave.add(attempt.questionId);
        }
      }

      const pending = group
        .filter((item) => {
          if (item.timestamp > passedAt) return true;
          statusByMistake.set(item.id, {
            state: 'passed',
            skillId: resolved.skillId,
            skillLabel: resolved.skillLabel,
            subject: resolved.subject,
          });
          return false;
        })
        .sort((a, b) => a.timestamp - b.timestamp || a.id.localeCompare(b.id));

      if (!pending.length) continue;

      const wavePrefix = `proc:${resolved.skillId}:w${passedWaveCount}:`;
      const waveSlots = [`${wavePrefix}v1`, `${wavePrefix}v2`];
      const waveAttempts = relevant.filter(
        (a) => a.questionId.startsWith(wavePrefix) || a.answeredAt >= pending[0].timestamp
      );
      const usedSlots = new Set<string>();
      let lastFailureAt = -Infinity;
      for (const attempt of waveAttempts) {
        usedSlots.add(attempt.questionId);
        if (!attempt.correct) lastFailureAt = Math.max(lastFailureAt, attempt.answeredAt);
      }

      const nextSlot = waveSlots.find((id) => !usedSlots.has(id));
      if (!nextSlot) {
        for (const item of pending) {
          statusByMistake.set(item.id, {
            state: 'exhausted',
            skillId: resolved.skillId,
            skillLabel: resolved.skillLabel,
            subject: resolved.subject,
          });
        }
        continue;
      }

      const dueAt = Math.max(pending[0].timestamp, lastFailureAt) + TRANSFER_DELAY_MS;
      const state = now >= dueAt ? 'due' : 'waiting';
      for (const item of pending) {
        statusByMistake.set(item.id, {
          state,
          dueAt,
          skillId: resolved.skillId,
          skillLabel: resolved.skillLabel,
          subject: resolved.subject,
        });
      }
      if (state === 'due') {
        const latestPending = pending[pending.length - 1];
        const question = generateProceduralTransferQuestion(
          resolved.skillId,
          nextSlot,
          latestPending.questionSnapshot?.prompt || latestPending.prompt
        );
        bySubject.procedural++;
        allReady.push({
          mistakeId: latestPending.id,
          skillId: resolved.skillId,
          skillLabel: resolved.skillLabel,
          subject: 'procedural',
          dueAt,
          question,
        });
      } else {
        nextDueAt = nextDueAt === undefined ? dueAt : Math.min(nextDueAt, dueAt);
      }
      continue;
    }

    // Static curated pools (Verbal 60 groups + Judgment 40 skills)
    const variantIds = new Set(resolved.variantIds);
    const attempts = rawAttempts.filter((a) => variantIds.has(a.questionId));
    const used = new Set<string>();
    let lastFailureAt = -Infinity;
    for (const attempt of attempts) {
      if (used.has(attempt.questionId)) continue;
      used.add(attempt.questionId);
      if (attempt.correct) passedAt = attempt.answeredAt;
      else lastFailureAt = attempt.answeredAt;
    }

    const pending = group
      .filter((item) => {
        if (item.timestamp > passedAt) return true;
        statusByMistake.set(item.id, {
          state: 'passed',
          skillId: resolved.skillId,
          skillLabel: resolved.skillLabel,
          subject: resolved.subject,
        });
        return false;
      })
      .sort((a, b) => a.timestamp - b.timestamp || a.id.localeCompare(b.id));

    if (!pending.length) continue;

    const nextVariantId = resolved.variantIds.find((id) => !used.has(id));
    if (!nextVariantId) {
      for (const item of pending) {
        statusByMistake.set(item.id, {
          state: 'exhausted',
          skillId: resolved.skillId,
          skillLabel: resolved.skillLabel,
          subject: resolved.subject,
        });
      }
      continue;
    }

    const dueAt = Math.max(pending[0].timestamp, lastFailureAt) + TRANSFER_DELAY_MS;
    const state = now >= dueAt ? 'due' : 'waiting';
    for (const item of pending) {
      statusByMistake.set(item.id, {
        state,
        dueAt,
        skillId: resolved.skillId,
        skillLabel: resolved.skillLabel,
        subject: resolved.subject,
      });
    }
    if (state === 'due') {
      const latestPending = pending[pending.length - 1];
      const factoryKey =
        resolved.subject === 'verbal'
          ? `${resolved.skillId.replace(/^verbal_/, '')}::${nextVariantId}`
          : `${resolved.skillId}::${nextVariantId}`;
      const question = STATIC_VARIANT_QUESTION_FACTORY.get(factoryKey)!();
      bySubject[resolved.subject]++;
      allReady.push({
        mistakeId: latestPending.id,
        skillId: resolved.skillId,
        skillLabel: resolved.skillLabel,
        subject: resolved.subject,
        dueAt,
        question,
      });
    } else {
      nextDueAt = nextDueAt === undefined ? dueAt : Math.min(nextDueAt, dueAt);
    }
  }

  allReady.sort((a, b) => a.dueAt - b.dueAt || a.skillId.localeCompare(b.skillId));
  const filterSubject = opts?.subject;
  const queue =
    filterSubject && filterSubject !== 'all'
      ? allReady.filter((item) => item.subject === filterSubject)
      : allReady;

  return {
    queue,
    statusByMistake,
    nextDueAt,
    summary: {
      totalDue: allReady.length,
      bySubject,
    },
  };
}
