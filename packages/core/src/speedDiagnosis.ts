import { shuffleArray } from './cognitive.js';
import {
  BASIC_CALC_TYPES,
  generateBasicQuestion,
  getPaceThresholds,
  randInt,
  uid,
} from './math.js';
import type {
  BasicCalcType,
  Difficulty,
  PracticeQuestion,
  PracticeRecord,
  QuestionOption,
} from './types.js';

export type ToleranceScale = 'strict' | 'standard' | 'relaxed';

export interface SpeedSkillStat {
  subType: string;
  label: string;
  rounds: number;
  questions: number;
  accuracy: number;
  avgSec: number;
  score: number;
}

export interface SpeedDiagnosisReport {
  totalQuestions: number;
  accuracyScore: number;
  speedScore: number;
  precisionScore: number;
  overallScore: number;
  avgSecPerQuestion: number;
  recommendedDifficulty: Difficulty;
  bottleneck: 'accuracy' | 'speed' | 'precision' | 'balanced';
  prescription: string;
  weakestSkills: SpeedSkillStat[];
}

export interface AdaptiveSpeedPlan {
  report: SpeedDiagnosisReport;
  focusTypes: Exclude<BasicCalcType, 'custom' | 'random'>[];
  difficulty: Difficulty;
  questions: PracticeQuestion[];
}

const DEFAULT_HIGH_YIELD_TYPES: Exclude<BasicCalcType, 'custom' | 'random'>[] = [
  'two_add_sub',
  'three_div_two',
  'five_div_three',
  'three_div_four',
  'two_mul_11',
];

const BASIC_TYPE_IDS = new Set<string>(
  BASIC_CALC_TYPES.filter((t) => t.id !== 'custom').map((t) => t.id)
);

function clampScore(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

/**
 * 速算三维诊断：从准确率、单题配速、误差容限三个维度评估速算短板。
 */
export function diagnoseSpeedCalc(
  records: PracticeRecord[],
  toleranceScale: ToleranceScale = 'standard'
): SpeedDiagnosisReport {
  const relevant = records.filter(
    (r) =>
      r.totalCount > 0 &&
      (r.category === 'basic_calc' || r.category === 'data_analysis') &&
      r.evaluationKind !== 'self_rated'
  );

  const tolBaseline = toleranceScale === 'strict' ? 100 : toleranceScale === 'standard' ? 80 : 60;

  if (relevant.length === 0) {
    return {
      totalQuestions: 0,
      accuracyScore: 0,
      speedScore: 0,
      precisionScore: tolBaseline,
      overallScore: 0,
      avgSecPerQuestion: 0,
      recommendedDifficulty: 'medium',
      bottleneck: 'balanced',
      prescription: '暂无速算记录，建议先完成一组 10 题摸底，系统将自动定位加减/直除短板并匹配配速。',
      weakestSkills: [],
    };
  }

  let totalQ = 0;
  let totalCorrect = 0;
  let totalMs = 0;

  const bySkill = new Map<
    string,
    { label: string; rounds: number; questions: number; correct: number; durationMs: number }
  >();

  for (const r of relevant) {
    totalQ += r.totalCount;
    totalCorrect += r.correctCount;
    totalMs += Math.max(0, r.durationMs);

    const existing = bySkill.get(r.subType) ?? {
      label: r.subTypeLabel || r.subType,
      rounds: 0,
      questions: 0,
      correct: 0,
      durationMs: 0,
    };
    existing.rounds += 1;
    existing.questions += r.totalCount;
    existing.correct += r.correctCount;
    existing.durationMs += Math.max(0, r.durationMs);
    bySkill.set(r.subType, existing);
  }

  const rawAcc = (totalCorrect / Math.max(1, totalQ)) * 100;
  const avgSec = totalMs / 1000 / Math.max(1, totalQ);
  const benchmark = getPaceThresholds(10);
  const excellentPerQ = benchmark.excellent / 10; // 6s
  const passPerQ = benchmark.pass / 10; // 9s

  const accuracyScore = clampScore(rawAcc);
  let speedScore: number;
  if (avgSec <= excellentPerQ) {
    speedScore = 100;
  } else if (avgSec <= passPerQ) {
    speedScore = clampScore(100 - ((avgSec - excellentPerQ) / Math.max(0.5, passPerQ - excellentPerQ)) * 30);
  } else {
    speedScore = clampScore(70 - (avgSec - passPerQ) * 5);
  }

  const precisionScore = clampScore(tolBaseline * 0.55 + rawAcc * 0.45);
  const overallScore = clampScore(accuracyScore * 0.45 + speedScore * 0.35 + precisionScore * 0.2);

  const recommendedDifficulty: Difficulty =
    accuracyScore < 75 ? 'easy' : accuracyScore >= 92 && speedScore >= 80 ? 'hard' : 'medium';

  let bottleneck: SpeedDiagnosisReport['bottleneck'] = 'balanced';
  let prescription = '三维表现均衡，建议保持每日 10 题直除与估算热身，逐步向严格容差（±1.5%）过渡。';

  if (accuracyScore < 80 && accuracyScore <= speedScore) {
    bottleneck = 'accuracy';
    prescription = `准确率偏低（${accuracyScore}%），建议降速至“一般/简单”先稳住首位试商与进退位，达 88% 后再提速。`;
  } else if (speedScore < 75 && speedScore < accuracyScore) {
    bottleneck = 'speed';
    prescription = `准确率达标但单题偏慢（均 ${Math.round(avgSec * 10) / 10}s），建议练截两位直除与凑整补数，压缩到 6s/题以内。`;
  } else if (toleranceScale === 'relaxed' || precisionScore < 72) {
    bottleneck = 'precision';
    prescription = '计算精度存在波动（容差档偏宽或小数位数不稳），建议在三位数/五位数直除中留足三位有效数字。';
  }

  const weakestSkills: SpeedSkillStat[] = Array.from(bySkill.entries())
    .map(([subType, s]) => {
      const acc = clampScore((s.correct / Math.max(1, s.questions)) * 100);
      const sec = Math.round(((s.durationMs / 1000) / Math.max(1, s.questions)) * 10) / 10;
      const spd = clampScore(100 - Math.max(0, sec - excellentPerQ) * 7);
      return {
        subType,
        label: s.label,
        rounds: s.rounds,
        questions: s.questions,
        accuracy: acc,
        avgSec: sec,
        score: clampScore(acc * 0.65 + spd * 0.35),
      };
    })
    .sort((a, b) => a.score - b.score || a.accuracy - b.accuracy || b.avgSec - a.avgSec)
    .slice(0, 6);

  return {
    totalQuestions: totalQ,
    accuracyScore,
    speedScore,
    precisionScore,
    overallScore,
    avgSecPerQuestion: Math.round(avgSec * 10) / 10,
    recommendedDifficulty,
    bottleneck,
    prescription,
    weakestSkills,
  };
}

/**
 * 基于三维诊断结果构建自适应配速训练：优先抽选薄弱基础题型，无历史则给高频热身组合。
 */
export function buildAdaptiveSpeedBatch(
  records: PracticeRecord[],
  count = 10,
  toleranceScale: ToleranceScale = 'standard'
): AdaptiveSpeedPlan {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`count 必须是 ≥0 的整数，实际收到 ${count}`);
  }

  const report = diagnoseSpeedCalc(records, toleranceScale);
  const weakBasicTypes = report.weakestSkills
    .map((s) => s.subType)
    .filter((id): id is Exclude<BasicCalcType, 'custom' | 'random'> => BASIC_TYPE_IDS.has(id));

  const focusTypes: Exclude<BasicCalcType, 'custom' | 'random'>[] = [];
  for (const id of weakBasicTypes) {
    if (!focusTypes.includes(id)) focusTypes.push(id);
    if (focusTypes.length >= 3) break;
  }
  for (const fallback of DEFAULT_HIGH_YIELD_TYPES) {
    if (focusTypes.length >= 3) break;
    if (!focusTypes.includes(fallback)) focusTypes.push(fallback);
  }

  if (count === 0) {
    return {
      report,
      focusTypes,
      difficulty: report.recommendedDifficulty,
      questions: [],
    };
  }

  const questions: PracticeQuestion[] = [];
  for (let i = 0; i < count; i++) {
    const typeId = focusTypes[i % focusTypes.length];
    questions.push(generateBasicQuestion(typeId, report.recommendedDifficulty));
  }

  return {
    report,
    focusTypes,
    difficulty: report.recommendedDifficulty,
    questions,
  };
}

const FLASH_FRACTIONS: { frac: string; pct: number }[] = [
  { frac: '1/2', pct: 50 },
  { frac: '1/3', pct: 33.3 },
  { frac: '1/4', pct: 25 },
  { frac: '1/5', pct: 20 },
  { frac: '1/6', pct: 16.7 },
  { frac: '1/7', pct: 14.3 },
  { frac: '1/8', pct: 12.5 },
  { frac: '1/9', pct: 11.1 },
  { frac: '1/10', pct: 10 },
  { frac: '1/11', pct: 9.1 },
  { frac: '1/12', pct: 8.3 },
  { frac: '1/13', pct: 7.7 },
  { frac: '1/14', pct: 7.1 },
  { frac: '1/15', pct: 6.7 },
  { frac: '1/16', pct: 6.25 },
  { frac: '1/17', pct: 5.9 },
  { frac: '1/18', pct: 5.6 },
  { frac: '1/19', pct: 5.3 },
  { frac: '1/20', pct: 5 },
];

export function generateFractionFlashBatch(
  direction: 'pct_to_frac' | 'frac_to_pct' | 'mixed' = 'mixed',
  count = 10
): PracticeQuestion[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`count 必须是 ≥0 的整数，实际收到 ${count}`);
  }
  if (count === 0) return [];

  const letters = ['A', 'B', 'C', 'D'] as const;
  let bag = shuffleArray([...FLASH_FRACTIONS]);
  const out: PracticeQuestion[] = [];
  for (let i = 0; i < count; i++) {
    if (bag.length === 0) bag = shuffleArray([...FLASH_FRACTIONS]);
    const item = bag.pop()!;
    const askFrac = direction === 'pct_to_frac' ? true : direction === 'frac_to_pct' ? false : i % 2 === 0;
    const peers = shuffleArray(FLASH_FRACTIONS.filter((x) => x.frac !== item.frac)).slice(0, 3);
    const rawOptions = askFrac
      ? [item.frac, ...peers.map((p) => p.frac)]
      : [`${item.pct}%`, ...peers.map((p) => `${p.pct}%`)];
    const correctLabel = rawOptions[0];
    const shuffled = shuffleArray(rawOptions);
    const ansIdx = shuffled.indexOf(correctLabel);
    const options: QuestionOption[] = shuffled.map((label, idx) => ({ id: letters[idx], label }));
    out.push({
      id: uid('ffr'),
      category: 'basic_calc',
      subType: 'fraction_flash',
      subTypeLabel: '百化分瞬时闪测',
      prompt: askFrac
        ? `百分数 ${item.pct}% 对应的最接近核心分数是哪一项？`
        : `常见分数 ${item.frac} 对应的百分数是多少？`,
      answerType: 'choice',
      expectedValue: letters[ansIdx >= 0 ? ansIdx : 0],
      options,
      formula: '高频百化分口诀：1/6≈16.7%，1/7≈14.3%，1/8=12.5%，1/11≈9.1%，1/14≈7.1%',
      explanation: `牢记 ${item.frac} ≈ ${item.pct}% 即可在求增长量 A×r/(1+r) 时一秒化为 A ÷ (分母 + 1)。`,
    });
  }
  return out;
}

export function generatePowerFlashBatch(count = 10): PracticeQuestion[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`count 必须是 ≥0 的整数，实际收到 ${count}`);
  }
  if (count === 0) return [];

  const out: PracticeQuestion[] = [];
  for (let i = 0; i < count; i++) {
    const isCube = i % 4 === 3;
    if (isCube) {
      const base = randInt(2, 10);
      const ans = base * base * base;
      out.push({
        id: uid('pwr'),
        category: 'basic_calc',
        subType: 'power_flash',
        subTypeLabel: '立方数闪算',
        prompt: `${base}³ =`,
        answerType: 'numeric',
        expectedValue: ans,
        tolerancePercent: 0,
        formula: '熟记 1³~10³ 高频立方表，数字推理幂次数列秒破',
        explanation: `${base} × ${base} × ${base} = ${ans}`,
      });
    } else {
      const base = randInt(11, 29);
      const ans = base * base;
      out.push({
        id: uid('pwr'),
        category: 'basic_calc',
        subType: 'power_flash',
        subTypeLabel: '平方数闪算',
        prompt: `${base}² =`,
        answerType: 'numeric',
        expectedValue: ans,
        tolerancePercent: 0,
        formula: '平方尾数与邻近规律：(20±k)² 或 11²~29² 条件反射记忆',
        explanation: `${base} × ${base} = ${ans}`,
      });
    }
  }
  return out;
}
