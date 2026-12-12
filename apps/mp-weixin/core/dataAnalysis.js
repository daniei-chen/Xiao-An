"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DATA_ANALYSIS_ITEMS = exports.ONE_TABLE_FIELDS = void 0;
exports.generateOneTableInput = generateOneTableInput;
exports.computeOneTable = computeOneTable;
exports.gradeOneTable = gradeOneTable;
exports.generateDataAnalysisQuestion = generateDataAnalysisQuestion;
exports.convertQuestionToChoice = convertQuestionToChoice;
exports.generateDataAnalysisBatch = generateDataAnalysisBatch;
const math_js_1 = require("./math.js");
exports.ONE_TABLE_FIELDS = [
    { key: 'baseA', label: "基期A'", unit: '', formula: "A' = A / (1 + r₁)", group: 'ab', halfWidth: true },
    { key: 'baseB', label: "基期B'", unit: '', formula: "B' = B / (1 + r₂)", group: 'ab', halfWidth: true },
    { key: 'growthA', label: '增长量x1', unit: '', formula: 'x₁ = A × r₁ / (1 + r₁)', group: 'ab', halfWidth: true },
    { key: 'growthB', label: '增长量x2', unit: '', formula: 'x₂ = B × r₂ / (1 + r₂)', group: 'ab', halfWidth: true },
    { key: 'curShare', label: '现期比重P', unit: '%', formula: 'P = (A / B) × 100%', group: 'ratio' },
    {
        key: 'baseShare',
        label: "基期比重P'",
        unit: '%',
        formula: "P' = (A / B) × [(1 + r₂) / (1 + r₁)] × 100%",
        group: 'ratio',
    },
    {
        key: 'shareDiff',
        label: '两期比重差d',
        unit: '个百分点',
        formula: "d = P - P' = (A / B) × (r₁ - r₂) / (1 + r₁) × 100",
        group: 'ratio',
    },
    {
        key: 'ratioGrowth',
        label: '比值增长率k',
        unit: '%',
        formula: 'k = (r₁ - r₂) / (1 + r₂) × 100%',
        group: 'ratio',
    },
    { key: 'baseSum', label: '基期和S', unit: '', formula: "S = A' + B'", group: 'extra' },
    { key: 'baseDiff', label: '基期差D', unit: '', formula: "D = A' - B'", group: 'extra' },
    {
        key: 'interYearGrowth',
        label: '隔年增长率r',
        unit: '%',
        formula: 'r = r₁ + r₂ + r₁ × r₂',
        group: 'extra',
    },
    {
        key: 'sumGrowth',
        label: 'AB和增长率r3',
        unit: '%',
        formula: "r₃ = (x₁ + x₂) / (A' + B') × 100%",
        group: 'extra',
    },
    {
        key: 'diffGrowth',
        label: 'AB差增长率r4',
        unit: '%',
        formula: "r₄ = (x₁ - x₂) / (A' - B') × 100%",
        group: 'extra',
    },
];
function generateOneTableInput() {
    // Ensure B is larger than A so P is in typical 20%..80% and baseDiff is reliably nonzero
    for (let attempt = 0; attempt < 20; attempt++) {
        const B = (0, math_js_1.randInt)(480, 990);
        const A = (0, math_js_1.randInt)(160, Math.floor(B * 0.78));
        const sign1 = Math.random() < 0.35 ? -1 : 1;
        const sign2 = Math.random() < 0.3 ? -1 : 1;
        const r1 = (0, math_js_1.roundTo)(sign1 * (0, math_js_1.randInt)(45, 345) / 10, 1);
        const r2 = (0, math_js_1.roundTo)(sign2 * (0, math_js_1.randInt)(40, 295) / 10, 1);
        const baseA = A / (1 + r1 / 100);
        const baseB = B / (1 + r2 / 100);
        if (Math.abs(baseA - baseB) > 40 && Math.abs(r1 - r2) > 3) {
            return { A, B, r1, r2 };
        }
    }
    return { A: 401, B: 723, r1: -26.3, r2: 14.0 };
}
function computeOneTable(input) {
    const { A, B, r1, r2 } = input;
    const d1 = r1 / 100;
    const d2 = r2 / 100;
    const denom1 = Math.abs(1 + d1) < 1e-6 ? 1e-6 : 1 + d1;
    const denom2 = Math.abs(1 + d2) < 1e-6 ? 1e-6 : 1 + d2;
    const baseA = A / denom1;
    const baseB = B / denom2;
    const growthA = A - baseA;
    const growthB = B - baseB;
    const curShare = B === 0 ? 0 : (A / B) * 100;
    const baseShare = baseB === 0 ? 0 : (baseA / baseB) * 100;
    const shareDiff = curShare - baseShare;
    const ratioGrowth = ((d1 - d2) / denom2) * 100;
    const baseSum = baseA + baseB;
    const baseDiff = baseA - baseB;
    const interYearGrowth = (d1 + d2 + d1 * d2) * 100;
    const sumGrowth = Math.abs(baseSum) < 1e-6 ? 0 : ((growthA + growthB) / baseSum) * 100;
    const diffGrowth = Math.abs(baseDiff) < 1e-6 ? 0 : ((growthA - growthB) / baseDiff) * 100;
    return {
        baseA: (0, math_js_1.roundTo)(baseA, 2),
        baseB: (0, math_js_1.roundTo)(baseB, 2),
        growthA: (0, math_js_1.roundTo)(growthA, 2),
        growthB: (0, math_js_1.roundTo)(growthB, 2),
        curShare: (0, math_js_1.roundTo)(curShare, 2),
        baseShare: (0, math_js_1.roundTo)(baseShare, 2),
        shareDiff: (0, math_js_1.roundTo)(shareDiff, 2),
        ratioGrowth: (0, math_js_1.roundTo)(ratioGrowth, 2),
        baseSum: (0, math_js_1.roundTo)(baseSum, 2),
        baseDiff: (0, math_js_1.roundTo)(baseDiff, 2),
        interYearGrowth: (0, math_js_1.roundTo)(interYearGrowth, 2),
        sumGrowth: (0, math_js_1.roundTo)(sumGrowth, 2),
        diffGrowth: (0, math_js_1.roundTo)(diffGrowth, 2),
    };
}
function gradeOneTable(input, answers, tolerancePercent = 5) {
    const expectedMap = computeOneTable(input);
    return exports.ONE_TABLE_FIELDS.map((field) => {
        const raw = (answers[field.key] ?? '').trim();
        const expected = expectedMap[field.key];
        if (!raw) {
            return {
                key: field.key,
                label: field.label,
                unit: field.unit,
                userValue: '',
                expected,
                correct: false,
                filled: false,
            };
        }
        const val = Number(raw.replace(/%$/, ''));
        if (Number.isNaN(val)) {
            return {
                key: field.key,
                label: field.label,
                unit: field.unit,
                userValue: raw,
                expected,
                correct: false,
                filled: true,
            };
        }
        const allowed = Math.max(Math.abs(expected) * (tolerancePercent / 100), 0.15);
        const correct = Math.abs(val - expected) <= allowed + 1e-9;
        return {
            key: field.key,
            label: field.label,
            unit: field.unit,
            userValue: raw,
            expected,
            correct,
            filled: true,
        };
    });
}
exports.DATA_ANALYSIS_ITEMS = [
    { id: 'one_table', label: '一表通算', desc: '13项资料分析高频指标同屏综合训练', group: '综合' },
    { id: 'base_period', label: '估算前期量', desc: '已知现期与增速，截位或化除为乘求基期', group: '增长相关' },
    { id: 'growth_amount', label: '估算增长量', desc: '利用百化分 n+1 / n-1 原则快速估算增量', group: '增长相关' },
    { id: 'percent_frac', label: '百化分计算', desc: '现期与特征百分数乘除速算转换', group: '增长相关' },
    { id: 'growth_compare', label: '增量比大小', desc: '现期大增速大直接判，一大一小看乘积近似', group: '增长相关' },
    { id: 'base_compare', label: '基期比大小', desc: '比较 A₁/(1+r₁) 与 A₂/(1+r₂) 大小关系', group: '增长相关' },
    { id: 'cagr', label: '年均增长率', desc: '已知末期与初期倍数及年数估算年均增速', group: '增长相关' },
    { id: 'frac_lt_one', label: '分数计算（分子＜分母）', desc: '比重与份额快速除法（含百分比换算）', group: '比重与平均倍数' },
    { id: 'frac_gt_one', label: '分数计算（分子＞分母）', desc: '倍数与平均数快速直除计算', group: '比重与平均倍数' },
    { id: 'base_share', label: '基期比重', desc: '先算现期比重再乘修正系数 (1+r₂)/(1+r₁)', group: '比重与平均倍数' },
    { id: 'frac_compare', label: '分数比大小', desc: '横向/纵向倍率法与差分法快速比较分数', group: '比重与平均倍数' },
    { id: 'share_diff', label: '两期比重差', desc: '判断升降方向并估算变动百分点', group: '比重与平均倍数' },
    { id: 'avg_growth', label: '平均数增长率', desc: '利用 (r₁ - r₂)/(1 + r₂) 速算比值增速', group: '比重与平均倍数' },
    { id: 'mix_growth', label: '混合增长率', desc: '整体增速居于部分之间且偏向基期较大侧', group: '比重与平均倍数' },
    { id: 'inter_year_growth', label: '隔年增长率', desc: '公式 R = r₁ + r₂ + r₁ × r₂ 秒算隔年增速', group: '增长相关' },
    { id: 'inter_year_base', label: '隔年基期量', desc: '先求隔年总增速 R 再用 现期 ÷ (1 + R)', group: '增长相关' },
    { id: 'base_sum', label: '基期和估算', desc: '两项各自先求基期量后再求和（A/(1+r₁) + B/(1+r₂)）', group: '增长相关' },
    { id: 'base_diff', label: '基期差估算', desc: '两项先估算基期量再作差并核对正负号方向', group: '增长相关' },
    { id: 'growth_sum', label: '增长量和算', desc: '分别百化分求出两个子项增量再加总', group: '增长相关' },
    { id: 'annual_incr', label: '年均增长量', desc: '（末期量 - 初期量）÷ 年份差（注意是否含初期）', group: '增长相关' },
    { id: 'cum_single', label: '累计拆单月', desc: '用 1~N 月累计值减去 1~(N-1) 月累计值求单月量', group: '增长相关' },
    { id: 'contrib_rate', label: '贡献率计算', desc: '贡献率 = 部分增长量 ÷ 整体增长量 × 100%', group: '比重与平均倍数' },
    { id: 'pull_growth', label: '拉动增长点数', desc: '拉动百分点 = 部分增长量 ÷ 整体基期量 × 100', group: '比重与平均倍数' },
    { id: 'ratio_growth_calc', label: '比值增长率', desc: '总比值变化率 k = (r₁ - r₂)/(1 + r₂)', group: '比重与平均倍数' },
    { id: 'multiple_cur', label: '现期倍数/多几倍', desc: '注意“是几倍 (= A/B)”与“多几倍 (= A/B - 1)”一字坑', group: '比重与平均倍数' },
    { id: 'multiple_base', label: '基期倍数', desc: '基期倍数 = (A / B) × (1 + r₂) / (1 + r₁)', group: '比重与平均倍数' },
    { id: 'current_avg', label: '现期平均数', desc: '总量 ÷ 份数（警惕亿/万、吨/千克单位换算）', group: '比重与平均倍数' },
    { id: 'base_avg', label: '基期平均数', desc: '基期平均 = (A / B) × (1 + r₂) / (1 + r₁)', group: '比重与平均倍数' },
    { id: 'avg_diff', label: '两期平均数差', desc: '现期均 × (r₁ - r₂) / (1 + r₁) 估算绝对差值', group: '比重与平均倍数' },
    { id: 'net_export', label: '顺差与逆差', desc: '贸易顺差 = 出口 - 进口；注意区分进出口总额', group: '综合' },
    { id: 'unit_conv', label: '单位换算速除', desc: '亿元/万人 = 万元/人；万亿/亿 = 万元，锁定数量级', group: '综合' },
];
const CITIES = ['华东地区', '长三角区域', '安徽省', '江苏省', '中部省份', '重点高新区'];
const METRICS = ['高技术制造业产值', '规上工业增加值', '社会消费品零售总额', '数字经济核心产业营收', '外贸进出口总额'];
const SUB_METRICS = ['其中软件与信息服务业', '其中新能源汽车出口', '其中线上实物商品零售', '其中专精特新企业产值'];
// SUB_METRICS 统一带「其中」前缀：只有作插入语（「A 为 X；其中 B 为 Y」）时读得通。
// 一旦前面紧跟年份就成了「2024年其中软件…」，句子被年份截断，
// 所以带年份前缀的问句必须改用去掉前缀的指标名；「与上年相比，其中…」这类插入语保持原样。
const SUB_METRIC_PREFIX = '其中';
function subMetricName(subMetric) {
    return subMetric.startsWith(SUB_METRIC_PREFIX)
        ? subMetric.slice(SUB_METRIC_PREFIX.length)
        : subMetric;
}
const NICE_RATES = [
    { pct: 9.1, n: 11 },
    { pct: 11.1, n: 9 },
    { pct: 12.5, n: 8 },
    { pct: 14.3, n: 7 },
    { pct: 16.7, n: 6 },
    { pct: 20.0, n: 5 },
    { pct: 25.0, n: 4 },
    { pct: 8.3, n: 12 },
    { pct: 7.7, n: 13 },
    { pct: 6.7, n: 15 },
];
function scaleNum(difficulty, easyRange, medRange, hardRange) {
    const [min, max] = difficulty === 'easy' ? easyRange : difficulty === 'medium' ? medRange : hardRange;
    return (0, math_js_1.randInt)(min, max);
}
function makeMaterial(headline, paragraph, table) {
    return {
        materialText: `${headline}\n${paragraph}`,
        materialTable: table,
    };
}
// 负增长在正文中写“同比下降X%”，避免“同比增长-12.1%”这种读起来别扭的表述；
// 材料表格的增速列仍保留带符号原值（表里写负号是正常的）。
function describeYoY(rate) {
    return rate < 0 ? `同比下降${Math.abs(rate)}%` : `同比增长${rate}%`;
}
// 解析里的线性项统一写成“1 + 12.3%”/“1 - 12.3%”，避免“1 + -12.3%”的符号黏连。
function linearTerm(rate) {
    return rate < 0 ? `1 - ${Math.abs(rate)}%` : `1 + ${rate}%`;
}
// “r₁ - r₂”在 r₂ 为负时写成“r₁ + |r₂|”。
function subtractRate(a, b) {
    return b < 0 ? `${a}% + ${Math.abs(b)}%` : `${a}% - ${b}%`;
}
function generateDataAnalysisQuestion(type, difficulty = 'medium', presentation = 'formula') {
    const allTypes = [
        'base_period',
        'growth_amount',
        'percent_frac',
        'growth_compare',
        'base_compare',
        'cagr',
        'frac_lt_one',
        'frac_gt_one',
        'base_share',
        'frac_compare',
        'share_diff',
        'avg_growth',
        'mix_growth',
        'inter_year_growth',
        'inter_year_base',
        'base_sum',
        'base_diff',
        'growth_sum',
        'annual_incr',
        'cum_single',
        'contrib_rate',
        'pull_growth',
        'ratio_growth_calc',
        'multiple_cur',
        'multiple_base',
        'current_avg',
        'base_avg',
        'avg_diff',
        'net_export',
        'unit_conv',
    ];
    const actual = type === 'random' ? (0, math_js_1.pickRandom)(allTypes) : type;
    const city = (0, math_js_1.pickRandom)(CITIES);
    const metric = (0, math_js_1.pickRandom)(METRICS);
    const subMetric = (0, math_js_1.pickRandom)(SUB_METRICS);
    const year = 2025;
    if (actual === 'base_period') {
        const cur = scaleNum(difficulty, [240, 980], [1200, 9600], [10500, 88500]);
        const neg = Math.random() < 0.3;
        const rate = (0, math_js_1.roundTo)((neg ? -1 : 1) * (0, math_js_1.randInt)(32, 285) / 10, 1);
        const ans = (0, math_js_1.roundTo)(cur / (1 + rate / 100), 1);
        const mat = presentation === 'material'
            ? makeMaterial(`${year}年${city}${metric}统计情况：`, `${year}年，${city}${metric}为${cur}亿元，${describeYoY(rate)}（上年同期增速为${(0, math_js_1.roundTo)(rate + 2.4, 1)}%）。\n问：${year - 1}年${city}${metric}约为多少亿元？`, {
                title: `${city}核心指标（亿元）`,
                headers: ['指标', `${year}年`, '同比增长'],
                rows: [
                    [metric, `${cur}`, `${rate}%`],
                    ['全年固定资产投资', `${(0, math_js_1.randInt)(1100, 9500)}`, `${(0, math_js_1.roundTo)((0, math_js_1.randInt)(30, 150) / 10, 1)}%`],
                ],
            })
            : undefined;
        return {
            id: (0, math_js_1.uid)('da'),
            category: 'data_analysis',
            subType: 'base_period',
            subTypeLabel: '估算前期量',
            prompt: presentation === 'formula' ? `现期：${cur}  增长率：${rate}%` : `求 ${year - 1} 年${metric}（基期量）`,
            subPrompt: presentation === 'formula' ? '求基期量：？（允许误差 ±3%）' : '允许误差 ±3%',
            materialText: mat?.materialText,
            materialTable: mat?.materialTable,
            answerType: 'numeric',
            expectedValue: ans,
            tolerancePercent: 3,
            formula: '基期 = 现期 / (1 + r)',
            explanation: `${cur} / (${linearTerm(rate)}) = ${cur} / ${(0, math_js_1.roundTo)(1 + rate / 100, 3)} ≈ ${ans}`,
        };
    }
    if (actual === 'growth_amount') {
        const cur = scaleNum(difficulty, [450, 1800], [1800, 9900], [12000, 68000]);
        const picked = (0, math_js_1.pickRandom)(NICE_RATES);
        const neg = Math.random() < 0.25;
        const rate = neg ? -picked.pct : picked.pct;
        const ans = (0, math_js_1.roundTo)((cur * (rate / 100)) / (1 + rate / 100), 1);
        const mat = presentation === 'material'
            ? makeMaterial(`${year}年${city}产业经济快报：`, `${year}年全年，${city}${metric}达到${cur}亿元，${describeYoY(rate)}。\n问：${year}年该项指标比上年增减约多少亿元？`, {
                title: `${city}同比变化快报`,
                headers: ['项目', '现期总量（亿元）', '同比增速'],
                rows: [
                    [metric, `${cur}`, `${rate}%`],
                    ['地区一般公共预算收入', `${(0, math_js_1.randInt)(500, 3200)}`, `${(0, math_js_1.roundTo)((0, math_js_1.randInt)(15, 95) / 10, 1)}%`],
                ],
            })
            : undefined;
        return {
            id: (0, math_js_1.uid)('da'),
            category: 'data_analysis',
            subType: 'growth_amount',
            subTypeLabel: '估算增长量',
            prompt: presentation === 'formula' ? `现期：${cur}  增长率：${rate}%` : `求${year}年同比增长量`,
            subPrompt: '允许误差 ±3%（减少时请带负号）',
            materialText: mat?.materialText,
            materialTable: mat?.materialTable,
            answerType: 'numeric',
            expectedValue: ans,
            tolerancePercent: 3,
            minAbsTolerance: 0.5,
            allowNegative: true,
            formula: '增长量 = 现期 × r / (1 + r)',
            explanation: `|r| ≈ 1/${picked.n}，${neg ? `下降量 ≈ -${cur}/(${picked.n}-1) ≈ ${(0, math_js_1.roundTo)(-cur / (picked.n - 1), 1)}` : `增长量 ≈ ${cur}/(${picked.n}+1) ≈ ${(0, math_js_1.roundTo)(cur / (picked.n + 1), 1)}`}，精确值 ${ans}`,
        };
    }
    if (actual === 'percent_frac') {
        const picked = (0, math_js_1.pickRandom)(NICE_RATES);
        const base = scaleNum(difficulty, [210, 880], [1100, 8900], [10200, 48900]);
        const isDiv = Math.random() < 0.5;
        const ans = isDiv
            ? (0, math_js_1.roundTo)(base / (picked.pct / 100), 1)
            : (0, math_js_1.roundTo)(base * (picked.pct / 100), 1);
        return {
            id: (0, math_js_1.uid)('da'),
            category: 'data_analysis',
            subType: 'percent_frac',
            subTypeLabel: '百化分计算',
            prompt: isDiv ? `${base} ÷ ${picked.pct}% =` : `${base} × ${picked.pct}% =`,
            subPrompt: '利用百化分速算（允许误差 ±3%）',
            answerType: 'numeric',
            expectedValue: ans,
            tolerancePercent: 3,
            formula: `${picked.pct}% ≈ 1/${picked.n}`,
            explanation: isDiv
                ? `${base} ÷ (1/${picked.n}) ≈ ${base} × ${picked.n} = ${base * picked.n}（精确值 ${ans}）`
                : `${base} × (1/${picked.n}) ≈ ${(0, math_js_1.roundTo)(base / picked.n, 1)}（精确值 ${ans}）`,
        };
    }
    if (actual === 'growth_compare') {
        // 「一大一小看乘积」的估算方法要求两项同比增长量有显著差距。旧实现只在 |g1-g2| < 8
        // 时把 r2 加 6.5 重算一次且不复查差距，仍会出 0.5% 级的擦边题（A 1974.22 vs B 1985）。
        // 现在重抽到相对差 ≥5%（|g1-g2| / min(g1,g2)），并给一个满足约束的确定性兜底。
        const RELATIVE_GAP = 0.05;
        const growthOf = (a, r) => (a * (r / 100)) / (1 + r / 100);
        const relativeGap = (x, y) => Math.abs(x - y) / Math.min(x, y);
        let a1 = 0;
        let r1 = 0;
        let a2 = 0;
        let r2 = 0;
        let g1 = 0;
        let g2 = 0;
        for (let attempt = 0; attempt < 60; attempt++) {
            a1 = scaleNum(difficulty, [200, 900], [1200, 6800], [3200, 19800]);
            r1 = (0, math_js_1.roundTo)((0, math_js_1.randInt)(45, 280) / 10, 1);
            a2 = scaleNum(difficulty, [200, 900], [1200, 6800], [3200, 19800]);
            r2 = (0, math_js_1.roundTo)((0, math_js_1.randInt)(45, 280) / 10, 1);
            g1 = growthOf(a1, r1);
            g2 = growthOf(a2, r2);
            if (relativeGap(g1, g2) >= RELATIVE_GAP)
                break;
        }
        if (relativeGap(g1, g2) < RELATIVE_GAP) {
            // 兜底：1500×120% 与 800×40% 的增量约为 818.18 与 228.57，相对差 258%，远超阈值。
            a1 = 1500;
            r1 = 120;
            a2 = 800;
            r2 = 40;
            g1 = growthOf(a1, r1);
            g2 = growthOf(a2, r2);
        }
        const winner = g1 >= g2 ? 'A' : 'B';
        const mat = presentation === 'material'
            ? makeMaterial(`${year}年两项主要经济指标增长对比：`, `甲项（${metric}）现期值 ${a1} 亿元，同比增长 ${r1}%；乙项（${subMetric}）现期值 ${a2} 亿元，同比增长 ${r2}%。\n问：哪一项的同比增长量更大？`, {
                title: '甲乙指标对比表',
                headers: ['选项', '指标名称', '现期值', '增速'],
                rows: [
                    ['A · 甲项', metric, `${a1}`, `${r1}%`],
                    ['B · 乙项', subMetric, `${a2}`, `${r2}%`],
                ],
            })
            : undefined;
        return {
            id: (0, math_js_1.uid)('da'),
            category: 'data_analysis',
            subType: 'growth_compare',
            subTypeLabel: '增量比大小',
            prompt: presentation === 'formula' ? '比较两个量的同比增长量大小：' : '哪一项同比增长量更大？',
            subPrompt: `A：现期 ${a1}，增速 ${r1}%  ｜  B：现期 ${a2}，增速 ${r2}%`,
            materialText: mat?.materialText,
            materialTable: mat?.materialTable,
            answerType: 'choice',
            expectedValue: winner,
            options: [
                { id: 'A', label: `A 更大`, sublabel: `现期 ${a1} · r=${r1}%` },
                { id: 'B', label: `B 更大`, sublabel: `现期 ${a2} · r=${r2}%` },
            ],
            formula: '现期大且增速大则增量必大；一大一小可比较 现期 × r 或百化分',
            explanation: `A 增量 = ${(0, math_js_1.roundTo)(g1, 1)}，B 增量 = ${(0, math_js_1.roundTo)(g2, 1)}，故 ${winner} 更大`,
        };
    }
    if (actual === 'base_compare') {
        const a1 = scaleNum(difficulty, [220, 950], [1100, 7500], [3500, 22000]);
        const r1 = (0, math_js_1.roundTo)((0, math_js_1.randInt)(40, 320) / 10, 1);
        const b1 = a1 / (1 + r1 / 100);
        // 两基期必须拉开相对差距（≥3%），否则“首位直除”无法判断大小
        const relGap = 0.03 + Math.random() * 0.12;
        const r2 = (0, math_js_1.roundTo)((0, math_js_1.randInt)(40, 320) / 10, 1);
        const b2Target = b1 * (1 + (Math.random() < 0.5 ? 1 : -1) * relGap);
        const a2 = Math.max(10, Math.round(b2Target * (1 + r2 / 100)));
        const b2 = a2 / (1 + r2 / 100);
        const winner = b1 >= b2 ? 'A' : 'B';
        return {
            id: (0, math_js_1.uid)('da'),
            category: 'data_analysis',
            subType: 'base_compare',
            subTypeLabel: '基期比大小',
            prompt: '比较以下两项的基期量大小：',
            subPrompt: `A：${a1} / (1 + ${r1}%)  ｜  B：${a2} / (1 + ${r2}%)`,
            answerType: 'choice',
            expectedValue: winner,
            options: [
                { id: 'A', label: 'A 基期更大', sublabel: `${a1} / ${(0, math_js_1.roundTo)(1 + r1 / 100, 3)}` },
                { id: 'B', label: 'B 基期更大', sublabel: `${a2} / ${(0, math_js_1.roundTo)(1 + r2 / 100, 3)}` },
            ],
            formula: '直除首位或差分比较 A/(1+r)',
            explanation: `A 基期 ≈ ${(0, math_js_1.roundTo)(b1, 1)}，B 基期 ≈ ${(0, math_js_1.roundTo)(b2, 1)}，故 ${winner} 更大`,
        };
    }
    if (actual === 'cagr') {
        const years = (0, math_js_1.pickRandom)([3, 4, 5]);
        const trueRate = (0, math_js_1.randInt)(5, 18); // %
        const base = scaleNum(difficulty, [100, 400], [450, 1600], [1800, 5200]);
        const end = Math.round(base * Math.pow(1 + trueRate / 100, years));
        const exactPct = (0, math_js_1.roundTo)((Math.pow(end / base, 1 / years) - 1) * 100, 1);
        const mat = presentation === 'material'
            ? makeMaterial(`${year - years}—${year}年${city}${metric}发展情况：`, `${year - years}年${city}${metric}为${base}亿元，经过连续${years}年增长，${year}年达到${end}亿元。\n问：${year - years}—${year}年均增长率约为百分之几？`)
            : undefined;
        return {
            id: (0, math_js_1.uid)('da'),
            category: 'data_analysis',
            subType: 'cagr',
            subTypeLabel: '年均增长率',
            prompt: presentation === 'formula'
                ? `初期：${base}  末期：${end}  年数 n = ${years}`
                : `求 ${years} 年间年均增长率`,
            subPrompt: '求年均增长率（%）（允许误差 ±5% 或 ±1.2 个百分点）',
            materialText: mat?.materialText,
            answerType: 'numeric',
            expectedValue: exactPct,
            unit: '%',
            tolerancePercent: 5,
            minAbsTolerance: 1.2,
            formula: '(1 + r)ⁿ = 末期 / 初期；略小于 (末期/初期 - 1) / n',
            explanation: `总增幅 (${end}/${base} - 1) ≈ ${(0, math_js_1.roundTo)((end / base - 1) * 100, 1)}%，除以 ${years} 得 ${(0, math_js_1.roundTo)(((end / base - 1) * 100) / years, 1)}%，代入复利真实值约 ${exactPct}%`,
        };
    }
    if (actual === 'frac_lt_one' || actual === 'frac_gt_one') {
        const isLt = actual === 'frac_lt_one';
        const den = scaleNum(difficulty, [120, 650], [650, 4800], [2200, 18500]);
        const num = isLt
            ? Math.max(15, Math.round(den * ((0, math_js_1.randInt)(14, 86) / 100)))
            : Math.round(den * ((0, math_js_1.randInt)(118, 420) / 100));
        const pctAns = (0, math_js_1.roundTo)((num / den) * 100, 1);
        const ratioAns = (0, math_js_1.roundTo)(num / den, 2);
        const mat = presentation === 'material'
            ? makeMaterial(`${year}年${city}产业结构统计：`, isLt
                ? `${year}年${city}${metric}为${den}亿元，${subMetric}为${num}亿元。\n问：${subMetricName(subMetric)}占${metric}的比重约为百分之几？`
                : `${year}年${city}${metric}为${num}亿元，上年同期重点园区产值为${den}亿元。\n问：前者约为后者的多少倍？`)
            : undefined;
        return {
            id: (0, math_js_1.uid)('da'),
            category: 'data_analysis',
            subType: actual,
            subTypeLabel: isLt ? '分数计算（分子＜分母）' : '分数计算（分子＞分母）',
            prompt: presentation === 'formula' ? `${num} / ${den} =` : isLt ? '求所占比重（%）' : '求倍数关系',
            subPrompt: isLt ? '按百分比（%）填写，允许误差 ±3%' : '按小数值/倍数填写，允许误差 ±3%',
            materialText: mat?.materialText,
            answerType: 'numeric',
            expectedValue: isLt ? pctAns : ratioAns,
            unit: isLt ? '%' : '倍',
            tolerancePercent: 3,
            formula: isLt ? '比重 = (分子 / 分母) × 100%' : '倍数 = 分子 / 分母（截三位直除）',
            explanation: isLt
                ? `${num} ÷ ${den} × 100% ≈ ${pctAns}%`
                : `${num} ÷ ${den} ≈ ${ratioAns}`,
        };
    }
    if (actual === 'base_share') {
        let B = 0;
        let A = 0;
        let r1 = 0;
        let r2 = 0;
        let baseShare = 0;
        // 基期子项必须仍小于基期整体：r1 为负、r2 为正时修正系数可达 1.6+，
        // 会把基期比重推到 100% 以上（部分大于整体）。这里留 5 个百分点余量重抽，
        // 同时避免 99.x% 这种“看起来像 100%”的擦边题。
        for (let attempt = 0; attempt < 60; attempt++) {
            B = scaleNum(difficulty, [450, 1200], [1800, 8600], [4500, 28000]);
            A = Math.round(B * ((0, math_js_1.randInt)(18, 68) / 100));
            r1 = (0, math_js_1.roundTo)((Math.random() < 0.3 ? -1 : 1) * (0, math_js_1.randInt)(40, 240) / 10, 1);
            r2 = (0, math_js_1.roundTo)((Math.random() < 0.3 ? -1 : 1) * (0, math_js_1.randInt)(35, 220) / 10, 1);
            baseShare = (A / B) * ((1 + r2 / 100) / (1 + r1 / 100)) * 100;
            if (baseShare > 0 && baseShare <= 95)
                break;
        }
        if (!(baseShare > 0 && baseShare <= 95)) {
            // 兜底：两期增速取同一小正值，修正系数恒为 1，基期比重 = 现期比重 40%
            r1 = 2.5;
            r2 = 2.5;
            A = Math.round(B * 0.4);
            baseShare = (A / B) * 100;
        }
        const ans = (0, math_js_1.roundTo)(baseShare, 1);
        const mat = presentation === 'material'
            ? makeMaterial(`${year}年${city}工业结构公报：`, `${year}年${city}${metric}完成${B}亿元，${describeYoY(r2)}；${subMetric}完成${A}亿元，${describeYoY(r1)}。\n问：${year - 1}年${subMetricName(subMetric)}占${metric}的比重约为百分之几？`, {
                title: `${city}比重专项数据`,
                headers: ['指标', '现期（亿元）', '同比增速'],
                rows: [
                    [subMetric, `${A}`, `${r1}%`],
                    [metric, `${B}`, `${r2}%`],
                ],
            })
            : undefined;
        return {
            id: (0, math_js_1.uid)('da'),
            category: 'data_analysis',
            subType: 'base_share',
            subTypeLabel: '基期比重',
            prompt: presentation === 'formula'
                ? `A=${A}(r₁=${r1}%)  B=${B}(r₂=${r2}%)`
                : `求 ${year - 1} 年${subMetricName(subMetric)}占${metric}的比重（%）`,
            subPrompt: '求基期比重（%）（允许误差 ±4%）',
            materialText: mat?.materialText,
            materialTable: mat?.materialTable,
            answerType: 'numeric',
            expectedValue: ans,
            unit: '%',
            tolerancePercent: 4,
            minAbsTolerance: 0.6,
            formula: "基期比重 = (A / B) × (1 + r₂) / (1 + r₁)",
            explanation: `现期比重 ${(0, math_js_1.roundTo)((A / B) * 100, 2)}% × ${(0, math_js_1.roundTo)((1 + r2 / 100) / (1 + r1 / 100), 3)} ≈ ${ans}%`,
        };
    }
    if (actual === 'frac_compare') {
        const den1 = scaleNum(difficulty, [140, 680], [520, 3400], [1800, 9500]);
        const ratio = (0, math_js_1.randInt)(22, 78) / 100;
        const num1 = Math.round(den1 * ratio);
        const den2 = Math.round(den1 * ((0, math_js_1.randInt)(82, 138) / 100));
        let num2 = Math.round(den2 * (ratio + (Math.random() < 0.5 ? 0.045 : -0.045)));
        if (num1 * den2 === num2 * den1)
            num2 += 5;
        const winner = num1 / den1 > num2 / den2 ? 'A' : 'B';
        return {
            id: (0, math_js_1.uid)('da'),
            category: 'data_analysis',
            subType: 'frac_compare',
            subTypeLabel: '分数比大小',
            prompt: '比较以下两个分数的大小：',
            subPrompt: `A：${num1} / ${den1}  ｜  B：${num2} / ${den2}`,
            answerType: 'choice',
            expectedValue: winner,
            options: [
                { id: 'A', label: `A 更大 (${num1}/${den1})` },
                { id: 'B', label: `B 更大 (${num2}/${den2})` },
            ],
            formula: '直除首位 / 横向看分子分母倍数 / 差分法',
            explanation: `${num1}/${den1} ≈ ${(0, math_js_1.roundTo)((num1 / den1) * 100, 2)}%，${num2}/${den2} ≈ ${(0, math_js_1.roundTo)((num2 / den2) * 100, 2)}%，故 ${winner} 更大`,
        };
    }
    if (actual === 'share_diff') {
        const B = scaleNum(difficulty, [500, 1500], [1800, 8800], [5000, 29000]);
        const A = Math.round(B * ((0, math_js_1.randInt)(22, 72) / 100));
        const r1 = (0, math_js_1.roundTo)((0, math_js_1.randInt)(40, 260) / 10, 1);
        let r2 = (0, math_js_1.roundTo)((0, math_js_1.randInt)(30, 240) / 10, 1);
        if (Math.abs(r1 - r2) < 3.5)
            r2 = (0, math_js_1.roundTo)(r1 - 6.2, 1);
        const diff = (0, math_js_1.roundTo)(((A / B) * ((r1 - r2) / 100) / (1 + r1 / 100)) * 100, 2);
        const mat = presentation === 'material'
            ? makeMaterial(`${year}年${city}结构变动分析：`, `${year}年${city}${metric}为${B}亿元，${describeYoY(r2)}；${subMetric}为${A}亿元，${describeYoY(r1)}。\n问：与上年相比，${subMetric}占${metric}的比重变化了多少个百分点？（上升填正，下降填负）`)
            : undefined;
        return {
            id: (0, math_js_1.uid)('da'),
            category: 'data_analysis',
            subType: 'share_diff',
            subTypeLabel: '两期比重差',
            prompt: presentation === 'formula'
                ? `A=${A}(r₁=${r1}%)  B=${B}(r₂=${r2}%)`
                : '求两期比重变化（个百分点）',
            subPrompt: '上升填正数，下降填负数（允许误差 ±0.35 个百分点）',
            materialText: mat?.materialText,
            answerType: 'numeric',
            expectedValue: diff,
            unit: '个百分点',
            tolerancePercent: 8,
            minAbsTolerance: 0.35,
            allowNegative: true,
            formula: 'd = (A / B) × (r₁ - r₂) / (1 + r₁)',
            explanation: `r₁ - r₂ = ${(0, math_js_1.roundTo)(r1 - r2, 1)}%，比重${diff >= 0 ? '上升' : '下降'}约 ${Math.abs(diff)} 个百分点`,
        };
    }
    if (actual === 'avg_growth') {
        let r1 = 0;
        let r2 = 0;
        let ans = 0;
        // 近零答案的方向没有训练意义，且固定 ±0.4 会把正负号一起吞掉，故重抽
        for (let attempt = 0; attempt < 40; attempt++) {
            r1 = (0, math_js_1.roundTo)((Math.random() < 0.2 ? -1 : 1) * (0, math_js_1.randInt)(45, 290) / 10, 1);
            r2 = (0, math_js_1.roundTo)((Math.random() < 0.2 ? -1 : 1) * (0, math_js_1.randInt)(30, 220) / 10, 1);
            ans = (0, math_js_1.roundTo)(((r1 - r2) / (100 + r2)) * 100, 1);
            if (Math.abs(ans) >= 3)
                break;
        }
        if (Math.abs(ans) < 3) {
            r2 = (0, math_js_1.roundTo)(r1 - 8, 1);
            ans = (0, math_js_1.roundTo)(((r1 - r2) / (100 + r2)) * 100, 1);
        }
        const minAbs = Math.min(0.4, Math.abs(ans) * 0.5);
        const mat = presentation === 'material'
            ? makeMaterial(`${year}年${city}行业效益公报：`, `${year}年${city}${metric}${describeYoY(r1)}，同期参与统计的企业数量（或产量）${describeYoY(r2)}。\n问：${year}年平均每家企业产值（或单价）同比增长百分之几？`)
            : undefined;
        return {
            id: (0, math_js_1.uid)('da'),
            category: 'data_analysis',
            subType: 'avg_growth',
            subTypeLabel: '平均数增长率',
            prompt: presentation === 'formula'
                ? `分子增速 r₁ = ${r1}%   分母增速 r₂ = ${r2}%`
                : '求平均数同比增长率（%）',
            subPrompt: '填写百分数数值（允许误差 ±5% 或 ±0.4%）',
            materialText: mat?.materialText,
            answerType: 'numeric',
            expectedValue: ans,
            unit: '%',
            tolerancePercent: 5,
            minAbsTolerance: minAbs,
            allowNegative: true,
            formula: '平均数增长率 = (r₁ - r₂) / (1 + r₂)',
            explanation: `(${subtractRate(r1, r2)}) / (${linearTerm(r2)}) ≈ ${ans}%`,
        };
    }
    // mix_growth & v1.0.0 extended data analysis types
    if (actual !== 'mix_growth') {
        const pick2 = (e1, m1, h1) => scaleNum(difficulty, [e1, m1], [m1, h1], [h1, h1 * 2]);
        if (actual === 'inter_year_growth') {
            const r1 = (0, math_js_1.roundTo)((Math.random() < 0.25 ? -1 : 1) * (0, math_js_1.randInt)(40, 240) / 10, 1);
            const r2 = (0, math_js_1.roundTo)((0, math_js_1.randInt)(50, 220) / 10, 1);
            const ans = (0, math_js_1.roundTo)(r1 + r2 + (r1 * r2) / 100, 1);
            return {
                id: (0, math_js_1.uid)('da'),
                category: 'data_analysis',
                subType: actual,
                subTypeLabel: '隔年增长率',
                prompt: presentation === 'formula' ? `r₁=${r1}%   r₂=${r2}%（求隔年总增速）` : `${year}年较${year - 2}年增长约百分之几？`,
                subPrompt: '公式 R = r₁ + r₂ + r₁×r₂（允许误差 ±0.5%）',
                materialText: presentation === 'material' ? `${year}年${city}${metric}${describeYoY(r1)}，上年（${year - 1}年）${describeYoY(r2)}。问：${year}年比${year - 2}年增长约为多少（%）？` : undefined,
                answerType: 'numeric',
                expectedValue: ans,
                unit: '%',
                tolerancePercent: 4,
                minAbsTolerance: 0.5,
                allowNegative: true,
                formula: 'R = r₁ + r₂ + r₁ × r₂',
                explanation: `R = ${r1}% + ${r2}% + (${r1}% × ${r2}%) ≈ ${ans}%`,
            };
        }
        if (actual === 'inter_year_base') {
            const cur = pick2(320, 950, 2400);
            const r1 = (0, math_js_1.roundTo)((0, math_js_1.randInt)(60, 220) / 10, 1);
            const r2 = (0, math_js_1.roundTo)((0, math_js_1.randInt)(50, 180) / 10, 1);
            const R = r1 + r2 + (r1 * r2) / 100;
            const ans = (0, math_js_1.roundTo)(cur / (1 + R / 100), 1);
            return {
                id: (0, math_js_1.uid)('da'),
                category: 'data_analysis',
                subType: actual,
                subTypeLabel: '隔年基期量',
                prompt: presentation === 'formula' ? `现期=${cur}，r₁=${r1}%，r₂=${r2}%` : `求 ${year - 2} 年基期值`,
                subPrompt: '先算隔年总增速 R，再除 (1+R)（允许误差 ±4%）',
                materialText: presentation === 'material' ? `${year}年${city}${metric}为${cur}亿元，同比增长${r1}%，增速比上年变动后上年同期同比增长${r2}%。问：${year - 2}年约为多少亿元？` : undefined,
                answerType: 'numeric',
                expectedValue: ans,
                unit: '亿元',
                tolerancePercent: 4,
                minAbsTolerance: 2,
                formula: '隔年基期 = 现期 ÷ (1 + r₁ + r₂ + r₁r₂)',
                explanation: `先求 R = ${(0, math_js_1.roundTo)(R, 2)}%，隔年基期 ≈ ${cur} ÷ ${(0, math_js_1.roundTo)(1 + R / 100, 3)} ≈ ${ans}`,
            };
        }
        if (actual === 'base_sum' || actual === 'base_diff') {
            const isDiff = actual === 'base_diff';
            const A = pick2(450, 1200, 2800);
            const B = isDiff ? Math.round(A * ((0, math_js_1.randInt)(35, 70) / 100)) : pick2(300, 900, 2100);
            const r1 = (0, math_js_1.roundTo)((0, math_js_1.randInt)(50, 220) / 10, 1);
            const r2 = (0, math_js_1.roundTo)((0, math_js_1.randInt)(40, 180) / 10, 1);
            const baseA = A / (1 + r1 / 100);
            const baseB = B / (1 + r2 / 100);
            const ans = (0, math_js_1.roundTo)(isDiff ? baseA - baseB : baseA + baseB, 1);
            return {
                id: (0, math_js_1.uid)('da'),
                category: 'data_analysis',
                subType: actual,
                subTypeLabel: isDiff ? '基期差估算' : '基期和估算',
                prompt: presentation === 'formula' ? `A=${A}(r₁=${r1}%)  ${isDiff ? '−' : '+'}  B=${B}(r₂=${r2}%)` : isDiff ? '求基期差 A\' - B\'' : '求基期和 A\' + B\'',
                subPrompt: '各自估算基期后相加减（允许误差 ±4%）',
                materialText: presentation === 'material' ? `${year}年${city}工业增加值${A}亿元（同比增长${r1}%），服务业增加值${B}亿元（同比增长${r2}%）。问：${year - 1}年二者之${isDiff ? '差' : '和'}约为多少亿元？` : undefined,
                answerType: 'numeric',
                expectedValue: ans,
                unit: '亿元',
                tolerancePercent: 4,
                minAbsTolerance: 5,
                allowNegative: isDiff && ans < 0,
                formula: `基期${isDiff ? '差' : '和'} = A/(1+r₁) ${isDiff ? '-' : '+'} B/(1+r₂)`,
                explanation: `A' ≈ ${(0, math_js_1.roundTo)(baseA, 1)}，B' ≈ ${(0, math_js_1.roundTo)(baseB, 1)}，结果 ≈ ${ans}`,
            };
        }
        if (actual === 'growth_sum') {
            const A = pick2(240, 840, 2400);
            const B = pick2(200, 720, 1800);
            const n1 = (0, math_js_1.pickRandom)(NICE_RATES);
            const n2 = (0, math_js_1.pickRandom)(NICE_RATES);
            const g1 = A / (n1.n + 1);
            const g2 = B / (n2.n + 1);
            const ans = (0, math_js_1.roundTo)(g1 + g2, 1);
            return {
                id: (0, math_js_1.uid)('da'),
                category: 'data_analysis',
                subType: actual,
                subTypeLabel: '增长量和算',
                prompt: presentation === 'formula' ? `A=${A}(${n1.pct}%) + B=${B}(${n2.pct}%) 增量和` : '求两项同比增长量之和',
                subPrompt: '百化分分别算增量再相加（允许误差 ±6%）',
                materialText: presentation === 'material' ? `${year}年${city}一季度营收${A}亿元（+${n1.pct}%），二季度营收${B}亿元（+${n2.pct}%）。问：两个季度累计同比增加约为多少亿元？` : undefined,
                answerType: 'numeric',
                expectedValue: ans,
                unit: '亿元',
                tolerancePercent: 6,
                minAbsTolerance: 2,
                formula: '总增量 = A/(n₁+1) + B/(n₂+1)',
                explanation: `百化分：${n1.pct}%≈1/${n1.n} 得增量 ${(0, math_js_1.roundTo)(g1, 1)}；${n2.pct}%≈1/${n2.n} 得增量 ${(0, math_js_1.roundTo)(g2, 1)}，合计 ≈ ${ans}`,
            };
        }
        if (actual === 'annual_incr') {
            const years = (0, math_js_1.randInt)(3, 5);
            const base = pick2(180, 620, 1800);
            const end = base + years * (0, math_js_1.randInt)(18, 95);
            const ans = (0, math_js_1.roundTo)((end - base) / years, 1);
            return {
                id: (0, math_js_1.uid)('da'),
                category: 'data_analysis',
                subType: actual,
                subTypeLabel: '年均增长量',
                prompt: presentation === 'formula' ? `初期=${base}，${years}年后末期=${end}` : `求 ${year - years}–${year} 年年均增长量`,
                subPrompt: '（末期 - 初期）÷ 年份差（允许误差 ±2%）',
                materialText: presentation === 'material' ? `${year - years}年${city}${metric}为${base}亿元，${year}年增长至${end}亿元。问：${year - years}—${year}年该指标年均增长多少亿元？` : undefined,
                answerType: 'numeric',
                expectedValue: ans,
                unit: '亿元',
                tolerancePercent: 2,
                minAbsTolerance: 1,
                formula: '年均增长量 = (末期 - 初期) ÷ (末期年份 - 初期年份)',
                explanation: `(${end} - ${base}) ÷ ${years} = ${ans} 亿元/年`,
            };
        }
        if (actual === 'cum_single') {
            const prevCum = pick2(650, 2200, 6200);
            const single = (0, math_js_1.randInt)(95, 580);
            const curCum = prevCum + single;
            return {
                id: (0, math_js_1.uid)('da'),
                category: 'data_analysis',
                subType: actual,
                subTypeLabel: '累计拆单月',
                prompt: presentation === 'formula' ? `1-5月=${curCum}，1-4月=${prevCum}（求5月单月）` : '求 5 月单月完成额',
                subPrompt: '累计相减直接得单月值（精准口算）',
                materialText: presentation === 'material' ? `${year}年 1—5 月${city}${metric}累计完成${curCum}亿元，其中 1—4 月累计完成${prevCum}亿元。问：5 月当月完成多少亿元？` : undefined,
                answerType: 'numeric',
                expectedValue: single,
                unit: '亿元',
                tolerancePercent: 1,
                minAbsTolerance: 1,
                formula: '第 N 月单月量 = 1~N 月累计 − 1~(N-1) 月累计',
                explanation: `${curCum} - ${prevCum} = ${single} 亿元`,
            };
        }
        if (actual === 'contrib_rate' || actual === 'pull_growth') {
            const isContrib = actual === 'contrib_rate';
            const totalBase = pick2(500, 1800, 4800);
            const partInc = Math.round(totalBase * ((0, math_js_1.randInt)(4, 15) / 100));
            const totalInc = Math.round(partInc * ((0, math_js_1.randInt)(14, 38) / 10));
            const ans = (0, math_js_1.roundTo)(isContrib ? (partInc / totalInc) * 100 : (partInc / totalBase) * 100, 1);
            return {
                id: (0, math_js_1.uid)('da'),
                category: 'data_analysis',
                subType: actual,
                subTypeLabel: isContrib ? '贡献率计算' : '拉动增长点数',
                prompt: presentation === 'formula'
                    ? isContrib ? `部分增量=${partInc}  整体增量=${totalInc}` : `部分增量=${partInc}  整体基期=${totalBase}`
                    : isContrib ? '求部分对整体的贡献率（%）' : '求拉动整体增长多少个百分点',
                subPrompt: isContrib ? '部分增量 ÷ 整体增量（允许误差 ±4%）' : '部分增量 ÷ 整体基期（允许误差 ±0.5 个百分点）',
                materialText: presentation === 'material'
                    ? isContrib
                        ? `${year}年全国行业总增量为${totalInc}亿元，其中高技术产业新增${partInc}亿元。问：高技术产业对总增量的贡献率约为百分之几？`
                        : `${year - 1}年总产值为${totalBase}亿元，${year}年其中重点园区产值增加${partInc}亿元。问：重点园区拉动总产值增长多少个百分点？`
                    : undefined,
                answerType: 'numeric',
                expectedValue: ans,
                unit: isContrib ? '%' : '个百分点',
                tolerancePercent: 4,
                minAbsTolerance: 0.4,
                formula: isContrib ? '贡献率 = 部分增长量 ÷ 整体增长量' : '拉动增长 = 部分增长量 ÷ 整体基期量',
                explanation: isContrib ? `${partInc} ÷ ${totalInc} × 100% ≈ ${ans}%` : `${partInc} ÷ ${totalBase} × 100 ≈ ${ans} 个百分点`,
            };
        }
        if (actual === 'ratio_growth_calc' || actual === 'multiple_cur' || actual === 'multiple_base' || actual === 'current_avg' || actual === 'base_avg' || actual === 'avg_diff') {
            const B = pick2(180, 520, 1600);
            const A = Math.round(B * ((0, math_js_1.randInt)(135, 380) / 100));
            const r1 = (0, math_js_1.roundTo)((0, math_js_1.randInt)(50, 240) / 10, 1);
            let r2 = (0, math_js_1.roundTo)((0, math_js_1.randInt)(25, 160) / 10, 1);
            if (Math.abs(r1 - r2) < 3)
                r2 = (0, math_js_1.roundTo)(Math.max(1.5, r1 - 5.5), 1);
            const isDiff = actual === 'avg_diff';
            const isRatio = actual === 'ratio_growth_calc';
            const isMultCur = actual === 'multiple_cur';
            const isMultBase = actual === 'multiple_base';
            const isCurAvg = actual === 'current_avg';
            const val = isRatio
                ? (0, math_js_1.roundTo)(((r1 - r2) / (100 + r2)) * 100, 1)
                : isMultCur
                    ? (0, math_js_1.roundTo)(A / B - 1, 2) // 专门考察“多几倍”陷阱！
                    : isMultBase
                        ? (0, math_js_1.roundTo)((A / B) * ((1 + r2 / 100) / (1 + r1 / 100)), 2)
                        : isCurAvg
                            ? (0, math_js_1.roundTo)(A / B, 2)
                            : isDiff
                                ? (0, math_js_1.roundTo)((A / B) * ((r1 - r2) / 100) / (1 + r1 / 100), 2)
                                : (0, math_js_1.roundTo)((A / B) * ((1 + r2 / 100) / (1 + r1 / 100)), 2);
            const labelMap = {
                ratio_growth_calc: '比值增长率',
                multiple_cur: '现期倍数/多几倍',
                multiple_base: '基期倍数',
                current_avg: '现期平均数',
                base_avg: '基期平均数',
                avg_diff: '两期平均数差',
            };
            return {
                id: (0, math_js_1.uid)('da'),
                category: 'data_analysis',
                subType: actual,
                subTypeLabel: labelMap[actual],
                prompt: presentation === 'formula'
                    ? isRatio ? `r₁=${r1}%  r₂=${r2}%` : `A=${A}(r₁=${r1}%)  B=${B}(r₂=${r2}%)`
                    : isMultCur ? `A 比 B 多多少倍？` : `求${labelMap[actual]}`,
                subPrompt: isMultCur ? '注意题干问“多几倍”= A/B - 1（允许 ±4%）' : '精确或截三位估填（允许误差 ±4%）',
                materialText: presentation === 'material'
                    ? isMultCur
                        ? `${year}年${city}高技术产业产值${A}亿元，传统园区产值${B}亿元。问：前者比后者多多少倍？（填小数）`
                        : `${year}年${city}总营收${A}万元（同比增长${r1}%），从业人员/企业数${B}个（同比增长${r2}%）。问：当年或基期对应${labelMap[actual]}约为多少？`
                    : undefined,
                answerType: 'numeric',
                expectedValue: val,
                unit: isRatio ? '%' : isMultCur || isMultBase ? '倍' : '',
                tolerancePercent: 5,
                minAbsTolerance: 0.15,
                allowNegative: isRatio || isDiff,
                formula: isMultCur ? '多几倍 = A/B - 1' : isRatio || isDiff ? '两期比值变化看 (r₁ - r₂)/(1 + r₁/r₂)' : '基期比值 = (A/B) × (1+r₂)/(1+r₁)',
                explanation: `代入参数计算结果约为 ${val}${isRatio ? '%' : isMultCur || isMultBase ? '倍' : ''}`,
            };
        }
        if (actual === 'net_export') {
            const exp = pick2(620, 1900, 4800);
            const imp = Math.round(exp * ((0, math_js_1.randInt)(55, 88) / 100));
            const ans = exp - imp;
            return {
                id: (0, math_js_1.uid)('da'),
                category: 'data_analysis',
                subType: actual,
                subTypeLabel: '顺差与逆差',
                prompt: presentation === 'formula' ? `出口=${exp}，进口=${imp}（求贸易顺差）` : '求当年货物贸易顺差额',
                subPrompt: '顺差 = 出口 − 进口（精准计算）',
                materialText: presentation === 'material' ? `${year}年${city}外贸出口总额${exp}亿元，进口总额${imp}亿元。问：实现货物贸易顺差多少亿元？` : undefined,
                answerType: 'numeric',
                expectedValue: ans,
                unit: '亿元',
                tolerancePercent: 1,
                minAbsTolerance: 1,
                formula: '贸易顺差 = 出口额 − 进口额（进出口总额 = 出口 + 进口）',
                explanation: `${exp} - ${imp} = ${ans} 亿元`,
            };
        }
        // unit_conv
        const billion = pick2(120, 480, 1280);
        const tenK = (0, math_js_1.randInt)(25, 160);
        const ans = (0, math_js_1.roundTo)(billion / tenK, 2); // 亿元/万人 = 万元/人
        return {
            id: (0, math_js_1.uid)('da'),
            category: 'data_analysis',
            subType: 'unit_conv',
            subTypeLabel: '单位换算速除',
            prompt: presentation === 'formula' ? `${billion} 亿元 ÷ ${tenK} 万人 = ?（万元/人）` : '求人均产值（万元/人）',
            subPrompt: '提示：1 亿 ÷ 1 万 = 1 万，即直接数值相除得万元/人！',
            materialText: presentation === 'material' ? `${year}年${city}${metric}共 ${billion} 亿元，从业规模 ${tenK} 万人。问：平均每人创造产值约为多少万元？` : undefined,
            answerType: 'numeric',
            expectedValue: ans,
            unit: '万元',
            tolerancePercent: 3,
            minAbsTolerance: 0.2,
            formula: '亿元 ÷ 万人 = 万元/人（10⁸ ÷ 10⁴ = 10⁴）',
            explanation: `单位自动对消得 ${billion} ÷ ${tenK} ≈ ${ans} 万元/人`,
        };
    }
    // mix_growth
    const b1 = scaleNum(difficulty, [200, 800], [600, 3500], [1500, 9000]);
    const b2 = Math.round(b1 * ((0, math_js_1.randInt)(45, 220) / 100));
    const r1 = (0, math_js_1.roundTo)((0, math_js_1.randInt)(40, 180) / 10, 1);
    const r2 = (0, math_js_1.roundTo)(r1 + (0, math_js_1.randInt)(55, 165) / 10, 1);
    const x1 = b1 * (r1 / 100);
    const x2 = b2 * (r2 / 100);
    const cur1 = Math.round(b1 + x1);
    const cur2 = Math.round(b2 + x2);
    // 题干展示的是取整后的 cur1/cur2，答案必须按展示值反推，否则会出现 0.1pp 级偏差
    const base1Shown = cur1 / (1 + r1 / 100);
    const base2Shown = cur2 / (1 + r2 / 100);
    const mixAns = (0, math_js_1.roundTo)(((cur1 + cur2 - (base1Shown + base2Shown)) / (base1Shown + base2Shown)) * 100, 1);
    const mat = presentation === 'material'
        ? makeMaterial(`${year}年上半年与下半年分阶段统计：`, `上半年${city}${metric}为${cur1}亿元，同比增长${r1}%；下半年为${cur2}亿元，同比增长${r2}%。\n问：全年${metric}同比增长率约为百分之几？`)
        : undefined;
    return {
        id: (0, math_js_1.uid)('da'),
        category: 'data_analysis',
        subType: 'mix_growth',
        subTypeLabel: '混合增长率',
        prompt: presentation === 'formula'
            ? `部分1：现期=${cur1} (r₁=${r1}%)  ｜  部分2：现期=${cur2} (r₂=${r2}%)`
            : '求全年混合增长率（%）',
        subPrompt: '用线段法偏向估算（允许误差 ±5% 或 ±0.5%）',
        materialText: mat?.materialText,
        answerType: 'numeric',
        expectedValue: mixAns,
        unit: '%',
        tolerancePercent: 5,
        minAbsTolerance: 0.5,
        formula: '混合增速介于 r₁ 与 r₂ 之间，偏向基期量大的一侧',
        explanation: `中间值为 ${(0, math_js_1.roundTo)((r1 + r2) / 2, 1)}%，按基期权重加权得整体增速约 ${mixAns}%`,
    };
}
function buildRealisticAbcdOptions(exactValue, unit, difficulty, allowNegative = false, allowedAbs = 0) {
    // Real civil service exam option spacing:
    // easy: ~12-18% gap (first-digit truncation), medium: ~5-8% gap (2-digit), hard: ~2-3.5% gap (3-digit)
    const stepRatio = difficulty === 'easy'
        ? 0.14
        : difficulty === 'medium'
            ? 0.065
            : 0.028;
    const absVal = Math.abs(exactValue);
    const decimals = unit === '个百分点' || unit === '倍' ? 2 : absVal < 100 ? 1 : 0;
    const defaultMinGap = decimals === 2 ? 0.1 : decimals === 1 ? 0.4 : 3;
    // 相邻选项间距必须大于 2 倍判题容差，否则干扰项本身也会被判对
    const minGap = Math.max(defaultMinGap, allowedAbs * 2);
    const baseStep = Math.max(absVal * stepRatio, decimals === 2 ? 0.35 : decimals === 1 ? 0.8 : 6, minGap);
    const exactRounded = (0, math_js_1.roundTo)(exactValue, decimals);
    // 用“最小刻度”为单位的整数运算，保证四舍五入后仍然严格唯一且升序
    const unitStep = Math.pow(10, -decimals);
    const exactUnits = Math.round(exactRounded / unitStep);
    const minGapUnits = Math.max(1, Math.ceil(minGap / unitStep - 1e-9));
    const baseStepUnits = Math.max(minGapUnits, Math.round(baseStep / unitStep));
    // For strictly positive metrics, avoid picking a high correctPos that would force negative distractors
    const positiveOnly = !allowNegative && exactRounded > 0;
    const minPosUnits = positiveOnly ? minGapUnits : -Infinity;
    let correctPos = (0, math_js_1.randInt)(0, 3);
    if (positiveOnly) {
        const room = exactUnits - minPosUnits;
        const maxSlotsBelow = Math.min(3, Math.floor(room / Math.max(minGapUnits, Math.round(baseStepUnits * 1.15))));
        correctPos = (0, math_js_1.randInt)(0, Math.max(0, maxSlotsBelow));
    }
    const nextStep = () => Math.max(minGapUnits, Math.round(baseStepUnits * (0.88 + Math.random() * 0.24)));
    let answerPos = correctPos;
    let values = [];
    for (let attempt = 0; attempt < 20; attempt++) {
        values = new Array(4).fill(exactUnits);
        for (let i = correctPos - 1; i >= 0; i--) {
            values[i] = values[i + 1] - nextStep();
        }
        for (let i = correctPos + 1; i < 4; i++) {
            values[i] = values[i - 1] + nextStep();
        }
        if (!positiveOnly || values[0] >= minPosUnits)
            break;
        // 下方空间不足：把答案放在 A，避免出现非正选项
        answerPos = 0;
        values = new Array(4).fill(exactUnits);
        for (let i = 1; i < 4; i++)
            values[i] = values[i - 1] + nextStep();
        break;
    }
    // Final strict ascending guard (ensures uniqueness even after any clamping)
    for (let i = 1; i < 4; i++) {
        if (values[i] <= values[i - 1])
            values[i] = values[i - 1] + minGapUnits;
    }
    const letters = ['A', 'B', 'C', 'D'];
    const unitSuffix = unit ? (unit === '个百分点' ? ' 个百分点' : unit) : '';
    const options = letters.map((letter, idx) => ({
        id: letter,
        label: `${letter}. ${(0, math_js_1.roundTo)(values[idx] * unitStep, decimals)}${unitSuffix}`,
    }));
    return { options, answerLetter: letters[answerPos] };
}
function convertQuestionToChoice(question, difficulty) {
    if (question.answerType !== 'numeric')
        return question;
    const numVal = Number(question.expectedValue);
    if (Number.isNaN(numVal))
        return question;
    // 与 gradeAnswer 完全一致的口径，保证选项间距覆盖判题容差
    const baseTol = question.tolerancePercent ?? 0;
    const tol = baseTol > 0 ? Math.max(0.5, baseTol) : 0;
    const allowedAbs = Math.max(Math.abs(numVal) * (tol / 100), question.minAbsTolerance ?? 0);
    const { options, answerLetter } = buildRealisticAbcdOptions(numVal, question.unit, difficulty, Boolean(question.allowNegative) || numVal < 0, allowedAbs);
    const gapHint = difficulty === 'easy'
        ? '选项首位差距较大 · 适合截两位秒杀'
        : difficulty === 'medium'
            ? '选项次位接近 · 建议截三位直除'
            : '选项高度接近 · 需精算或差分判断';
    return {
        ...question,
        subPrompt: gapHint,
        answerType: 'choice',
        expectedValue: answerLetter,
        options,
    };
}
function generateDataAnalysisBatch(type, difficulty, count, presentation, answerMode = 'fill') {
    const safeCount = Math.max(1, Math.min(50, count));
    return Array.from({ length: safeCount }, () => {
        const q = generateDataAnalysisQuestion(type, difficulty, presentation);
        return answerMode === 'choice' ? convertQuestionToChoice(q, difficulty) : q;
    });
}
