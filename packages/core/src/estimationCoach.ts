/* ============================================================================
 * v0.2.0 Wave 3 · 包 3.2：资料分析考场四大估算法教练
 *   1. 截位直除法（保留首两位/首三位对比）
 *   2. 百化分法（匹配 1/n 速算增长量 / 现期 / 比重）
 *   3. 假设分配法（拆解整数基期与对应增长量，避免除法）
 *   4. 差分法 / 混合居中法（用于比重差与混合增速秒判）
 * ========================================================================== */

export interface FractionCheatMatch {
  fracLabel: string;
  denominator: number;
  exactPercent: number;
}

const FRAC_TABLE: FractionCheatMatch[] = [
  { fracLabel: '1/2', denominator: 2, exactPercent: 50 },
  { fracLabel: '1/3', denominator: 3, exactPercent: 33.33 },
  { fracLabel: '1/4', denominator: 4, exactPercent: 25 },
  { fracLabel: '1/5', denominator: 5, exactPercent: 20 },
  { fracLabel: '1/6', denominator: 6, exactPercent: 16.67 },
  { fracLabel: '1/7', denominator: 7, exactPercent: 14.29 },
  { fracLabel: '1/8', denominator: 8, exactPercent: 12.5 },
  { fracLabel: '1/9', denominator: 9, exactPercent: 11.11 },
  { fracLabel: '1/10', denominator: 10, exactPercent: 10 },
  { fracLabel: '1/11', denominator: 11, exactPercent: 9.09 },
  { fracLabel: '1/12', denominator: 12, exactPercent: 8.33 },
  { fracLabel: '1/13', denominator: 13, exactPercent: 7.69 },
  { fracLabel: '1/14', denominator: 14, exactPercent: 7.14 },
  { fracLabel: '1/15', denominator: 15, exactPercent: 6.67 },
  { fracLabel: '1/16', denominator: 16, exactPercent: 6.25 },
  { fracLabel: '1/17', denominator: 17, exactPercent: 5.88 },
  { fracLabel: '1/18', denominator: 18, exactPercent: 5.56 },
  { fracLabel: '1/19', denominator: 19, exactPercent: 5.26 },
  { fracLabel: '1/20', denominator: 20, exactPercent: 5 },
];

export interface EstimationStrategyItem {
  id: 'truncate' | 'fraction' | 'assume_alloc' | 'difference';
  name: string;
  recommended: boolean;
  stepsSummary: string;
  errorBound: string;
}

export interface EstimationCoachReport {
  subType: string;
  primaryTip: string;
  matchedFraction: FractionCheatMatch | null;
  strategies: EstimationStrategyItem[];
}

export function detectNearestFraction(ratePercent: number): FractionCheatMatch | null {
  if (!Number.isFinite(ratePercent) || Math.abs(ratePercent) < 3) return null;
  const absRate = Math.abs(ratePercent);
  let best: FractionCheatMatch | null = null;
  let bestDiff = Infinity;
  for (const item of FRAC_TABLE) {
    const diff = Math.abs(item.exactPercent - absRate);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = item;
    }
  }
  return bestDiff <= 2.2 ? best : null;
}

export function buildEstimationStrategies(
  subType: string,
  prompt: string,
  formula: string
): EstimationCoachReport {
  const rateMatch = `${prompt} ${formula}`.match(/([+-]?\d+(?:\.\d+)?)\s*%/);
  const detectedRate = rateMatch ? Number(rateMatch[1]) : null;
  const matchedFrac = detectedRate !== null ? detectNearestFraction(detectedRate) : null;

  const isGrowthAmt = subType === 'growth_amount' || subType === 'fixed_material_1';
  const isBase = subType === 'base_period';
  const isShareDiff = subType === 'share_diff' || subType === 'fixed_material_4' || subType === 'base_share';
  const isCompare = subType === 'growth_compare' || subType === 'base_compare' || subType === 'frac_compare';

  const strategies: EstimationStrategyItem[] = [
    {
      id: 'truncate',
      name: '截位直除法',
      recommended: !isGrowthAmt && !matchedFrac,
      stepsSummary: isCompare
        ? '分数比较先看量级，同量级再分子分母同留两位有效数字，观察直除首位或倍率差距。'
        : '看选项差距决定截几位：选项首位不同或差 ≥10% 截分母两位；选项相近（差 <5%）分母留三位并同比例微调放缩。',
      errorBound: '留两位最大相对误差 ≤ 3%，留三位 ≤ 0.5%',
    },
    {
      id: 'fraction',
      name: '百化分秒杀',
      recommended: isGrowthAmt || matchedFrac !== null,
      stepsSummary: matchedFrac
        ? `识别增速近似 ${matchedFrac.fracLabel}（≈${matchedFrac.exactPercent}%）：若为正增长，增长量 ≈ 现期 ÷ (${matchedFrac.denominator}+1)；若下降，减少量 ≈ 现期 ÷ (${matchedFrac.denominator}-1)。`
        : '熟记 1/6(16.7%) ~ 1/16(6.25%)：遇到 14.3%≈1/7、12.5%≈1/8、9.1%≈1/11 时直接口算 A/(n±1) 秒得增长量。',
      errorBound: '百化分偏差 <0.3pp 时算式误差通常 < 2%',
    },
    {
      id: 'assume_alloc',
      name: '假设分配法',
      recommended: isBase && !matchedFrac,
      stepsSummary:
        '把现期拆为「整百/整十假设基期 + 假设增量(基期×r)」，再对剩余零头二次分配，一行加法同步求出精确基期与增长量。',
      errorBound: '分配两轮后绝对误差 < 0.2%，无需列多位数竖式除法',
    },
    {
      id: 'difference',
      name: isShareDiff ? '比重差判方向与上限' : '差分/混合居中法',
      recommended: isShareDiff || isCompare || subType === 'fixed_material_5',
      stepsSummary: isShareDiff
        ? '先比 r_部分 与 r_整体 定上升/下降，再记结果恒小于 |r_A - r_B|（正增长时）；或先算 (A/B) 再乘差值极简估量级。'
        : '混合增速必居中且偏向基期更大一方；两分数大小非常接近时用差分法：大分数分子分母减差得新分数替比较。',
      errorBound: '先判方向与量级，通常可直接秒排除 2~3 个干扰选项',
    },
  ];

  const primaryTip =
    strategies.find((s) => s.recommended)?.stepsSummary ??
    strategies[0].stepsSummary;

  return {
    subType,
    primaryTip,
    matchedFraction: matchedFrac,
    strategies,
  };
}
