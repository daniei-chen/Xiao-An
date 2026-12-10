import {
  BASIC_CALC_TYPES,
  generateBasicQuestion,
  getPaceThresholds,
} from './math.js';
import type {
  BasicCalcType,
  Difficulty,
  PracticeQuestion,
  PracticeRecord,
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
