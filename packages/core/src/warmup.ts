import { generateDataAnalysisQuestion } from './dataAnalysis.js';
import { generateBasicQuestion, pickRandom } from './math.js';
import { generateNumberSeriesQuestion } from './numberSeries.js';
import { BasicCalcType, DataAnalysisType, NumberSeriesType, PracticeQuestion } from './types.js';

const WARMUP_BASIC: BasicCalcType[] = [
  'two_mul_11',
  'two_mul_15',
  'three_div_two',
  'five_div_three',
  'three_div_four',
  'make_hundred',
  'multi_add',
];

const WARMUP_DATA: DataAnalysisType[] = [
  'base_period',
  'growth_amount',
  'percent_frac',
  'base_share',
  'share_diff',
  'avg_growth',
  'frac_compare',
];

const WARMUP_SERIES: NumberSeriesType[] = [
  'multi_diff',
  'power',
  'recurrence',
  'factor',
  'graphic',
  'alternate',
];

/**
 * Generates a curated 10-question 5-minute daily warmup:
 * 4 basic speed calc + 4 data analysis formulas + 2 number series.
 */
export function generateDailyWarmupBatch(): PracticeQuestion[] {
  const basic = Array.from({ length: 4 }, () =>
    generateBasicQuestion(pickRandom(WARMUP_BASIC), 'medium')
  );
  const data = Array.from({ length: 4 }, () =>
    generateDataAnalysisQuestion(pickRandom(WARMUP_DATA), 'medium', 'formula')
  );
  const series = Array.from({ length: 2 }, () =>
    generateNumberSeriesQuestion(pickRandom(WARMUP_SERIES))
  );
  return [...basic, ...data, ...series];
}
