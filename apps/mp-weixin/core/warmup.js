"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateDailyWarmupBatch = generateDailyWarmupBatch;
const dataAnalysis_js_1 = require("./dataAnalysis.js");
const math_js_1 = require("./math.js");
const numberSeries_js_1 = require("./numberSeries.js");
const WARMUP_BASIC = [
    'two_mul_11',
    'two_mul_15',
    'three_div_two',
    'five_div_three',
    'three_div_four',
    'make_hundred',
    'multi_add',
];
const WARMUP_DATA = [
    'base_period',
    'growth_amount',
    'percent_frac',
    'base_share',
    'share_diff',
    'avg_growth',
    'frac_compare',
];
const WARMUP_SERIES = [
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
function generateDailyWarmupBatch() {
    const basic = Array.from({ length: 4 }, () => (0, math_js_1.generateBasicQuestion)((0, math_js_1.pickRandom)(WARMUP_BASIC), 'medium'));
    const data = Array.from({ length: 4 }, () => (0, dataAnalysis_js_1.generateDataAnalysisQuestion)((0, math_js_1.pickRandom)(WARMUP_DATA), 'medium', 'formula'));
    const series = Array.from({ length: 2 }, () => (0, numberSeries_js_1.generateNumberSeriesQuestion)((0, math_js_1.pickRandom)(WARMUP_SERIES)));
    return [...basic, ...data, ...series];
}
