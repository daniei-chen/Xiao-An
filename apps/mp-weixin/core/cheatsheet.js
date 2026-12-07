"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EXAM_TRAPS = exports.DEFAULT_EXAM_TIMELINE = exports.FOCUS_PRESETS = exports.CORE_FORMULAS = exports.POWER_TABLE = exports.PERCENT_FRACTIONS = void 0;
const examProfile_js_1 = require("./examProfile.js");
exports.PERCENT_FRACTIONS = [
    { fraction: '1/2', percent: '50%', decimal: 0.5 },
    { fraction: '1/3', percent: '33.3%', decimal: 1 / 3 },
    { fraction: '1/4', percent: '25%', decimal: 0.25 },
    { fraction: '1/5', percent: '20%', decimal: 0.2 },
    { fraction: '1/6', percent: '16.7%', decimal: 1 / 6 },
    { fraction: '1/7', percent: '14.3%', decimal: 1 / 7, note: '14.2857% 循环' },
    { fraction: '1/8', percent: '12.5%', decimal: 0.125 },
    { fraction: '1/9', percent: '11.1%', decimal: 1 / 9 },
    { fraction: '1/10', percent: '10%', decimal: 0.1 },
    { fraction: '1/11', percent: '9.1%', decimal: 1 / 11, note: '9.0909% 循环；与 1/9（11.1%）分母相邻易混' },
    { fraction: '1/12', percent: '8.3%', decimal: 1 / 12 },
    { fraction: '1/13', percent: '7.7%', decimal: 1 / 13 },
    { fraction: '1/14', percent: '7.1%', decimal: 1 / 14 },
    { fraction: '1/15', percent: '6.7%', decimal: 1 / 15 },
    { fraction: '1/16', percent: '6.25%', decimal: 1 / 16 },
    { fraction: '1/17', percent: '5.9%', decimal: 1 / 17 },
    { fraction: '1/18', percent: '5.6%', decimal: 1 / 18 },
    { fraction: '1/19', percent: '5.3%', decimal: 1 / 19 },
    { fraction: '1/20', percent: '5%', decimal: 0.05 },
    { fraction: '3/8', percent: '37.5%', decimal: 0.375 },
    { fraction: '5/8', percent: '62.5%', decimal: 0.625 },
    { fraction: '7/8', percent: '87.5%', decimal: 0.875 },
    { fraction: '2/7', percent: '28.6%', decimal: 2 / 7 },
    { fraction: '3/7', percent: '42.9%', decimal: 3 / 7 },
    { fraction: '2/9', percent: '22.2%', decimal: 2 / 9 },
    { fraction: '4/9', percent: '44.4%', decimal: 4 / 9 },
    { fraction: '3/11', percent: '27.3%', decimal: 3 / 11 },
];
exports.POWER_TABLE = Array.from({ length: 29 }, (_, idx) => {
    const base = idx + 1;
    return {
        base,
        square: base * base,
        cube: base <= 12 ? base * base * base : null,
    };
});
exports.CORE_FORMULAS = [
    {
        id: 'base_period',
        group: '基期与现期',
        name: '基期量',
        formula: "基期 = 现期 / (1 + r)",
        trick: '|r| ≤ 5% 可化除为乘：现期 × (1 - r)；其余截位直除或百化分。',
    },
    {
        id: 'growth_amount',
        group: '增长量与增长率',
        name: '增长量',
        formula: '增长量 = 现期 × r / (1 + r)',
        trick: '百化分核心：若 r ≈ 1/n，则增长量 ≈ 现期 / (n + 1)；若 r ≈ -1/n，则降幅 ≈ 现期 / (n - 1)。',
    },
    {
        id: 'inter_year_growth',
        group: '增长量与增长率',
        name: '隔年增长率',
        formula: 'r = r₁ + r₂ + r₁ × r₂',
        trick: '先算 r₁ + r₂，再估算百分数乘积，注意 r₁、r₂ 的正负号。',
    },
    {
        id: 'cagr',
        group: '增长量与增长率',
        name: '年均增长率',
        formula: '(1 + r)ⁿ = 末期 / 初期',
        trick: '近似公式 r ≈ (末期/初期 - 1) / n，真实值略小于估算值（n≥2）。',
    },
    {
        id: 'mix_growth',
        group: '增长量与增长率',
        name: '混合增长率',
        formula: '部分1 < 整体 < 部分2，偏向基期量大的一侧',
        trick: '十字交叉距离与基期量成反比，常见先定区间再看基期偏向。',
    },
    {
        id: 'cur_share',
        group: '比重与平均数',
        name: '现期比重 / 平均数',
        formula: 'P = 部分 A / 整体 B',
        trick: '截三位直除，或观察选项首位/量级差异。',
    },
    {
        id: 'base_share',
        group: '比重与平均数',
        name: '基期比重 / 基期平均数',
        formula: "P' = (A / B) × (1 + r₂) / (1 + r₁)",
        trick: '先算现期比重 A/B，再乘以修正系数 (1+r₂)/(1+r₁)，看比重上升还是下降排除选项。',
    },
    {
        id: 'share_diff',
        group: '比重与平均数',
        name: '两期比重差',
        formula: 'd = (A / B) × (r₁ - r₂) / (1 + r₁)',
        trick: '1. 先判方向：r₁ > r₂ 上升，r₁ < r₂ 下降；2. 结果绝对值通常小于 |r₁ - r₂|。',
    },
    {
        id: 'ratio_growth',
        group: '比重与平均数',
        name: '平均数/比值增长率',
        formula: 'k = (r₁ - r₂) / (1 + r₂)',
        trick: '部分/分子增速为 r₁，整体/分母增速为 r₂，记住除以 (1 + r₂)。',
    },
    {
        id: 'sum_diff_growth',
        group: '和差与综合',
        name: 'AB和 / 差增长率',
        formula: 'r₃ = (x₁ + x₂) / (A\' + B\')；r₄ = (x₁ - x₂) / (A\' - B\')',
        trick: '和的增长率介于 r₁ 与 r₂ 之间；差的增长率用增量差除以基期差。',
    },
    {
        id: 'quant_work',
        group: '数量母题',
        name: '工程问题 · 赋值公倍数法',
        formula: '工作总量 = 效率 × 时间（给完工时间：设总量为最小公倍数）',
        trick: '给效率比直接赋值效率（如甲:乙=3:2 则设3与2）；给多人合作天数设公倍总量为破题口。',
    },
    {
        id: 'quant_trip',
        group: '数量母题',
        name: '行程相遇与追及 / 流水行船',
        formula: '相遇 S = (v₁ + v₂)·t ｜ 追及 S = (v₁ - v₂)·t ｜ 顺逆流 v顺=v船+v水',
        trick: '两岸/多次迎面相遇第 n 次路程和 = (2n - 1)S；等距离平均速度 = 2v₁v₂ / (v₁ + v₂)。',
    },
    {
        id: 'quant_inclusion',
        group: '数量母题',
        name: '容斥原理 · 二集合 / 三集合',
        formula: '总数 - 都不 = A + B - AB ｜ A + B + C - 只含两项 - 2×三项都',
        trick: '遇到「只满足两项」选去重公式；遇到「同时满足 AB / AC / BC」用标准三项公式 A+B+C-AB-BC-AC+ABC。',
    },
    {
        id: 'quant_perm',
        group: '数量母题',
        name: '排列组合 · 捆绑 / 插空 / 错位重排',
        formula: '必须相邻先捆绑，不能相邻再插空 ｜ 错位重排 D₁=0, D₂=1, D₃=2, D₄=9, D₅=44',
        trick: '「至少选1个」优先用总情况减去「全都不选」；同素分堆（每人至少1个）用隔板法 C(n-1, m-1)。',
    },
    {
        id: 'quant_cross',
        group: '数量母题',
        name: '经济利润与溶液十字交叉',
        formula: '利润率 = 利润 / 成本 ｜ 混合浓(速/均)度比 = 交叉差值反比（分母之比）',
        trick: '打折问题先设成本 100；溶液混合/平均分混合直接写两端值与均值交叉作差得质量或人数比。',
    },
    {
        id: 'quant_cow',
        group: '数量母题',
        name: '牛吃草 / 排队抽水核心模型',
        formula: 'Y = (N - x) × T（Y 原有量，N 消耗数，x 自然增长率，T 天数）',
        trick: '列两组 (N₁-x)T₁ = (N₂-x)T₂ 秒解 x 与 Y；求「永远吃不完 / 排不完」直接取 N ≤ x。',
    },
    {
        id: 'quant_extreme',
        group: '数量母题',
        name: '最不利构造 & 数列构造（定位某项）',
        formula: '至少保证 N 个 = (N - 1) × 种类数 + 1 + 不够 N 的零头',
        trick: '「至少……才能保证……」走最不利原则（倒霉透顶 + 1）；「排名第 k 至多/至少」设第 k 项为 x 列表凑和。',
    },
    {
        id: 'quant_geo',
        group: '数量母题',
        name: '几何最值与高频直角三角形',
        formula: '周长定：越接近正方形/圆面积越大；常用勾股 (3,4,5) / (5,12,13) / (7,24,25)',
        trick: '等比缩放相似三角形面积比 = 边长比的平方，体积比 = 边长比的立方；先凑勾股数常免开方。',
    },
];
// 预设与分段流不再各自写一份分钟数：两者都从 examProfile 派生，同板块只有一个来源。
// 资料分析曾经在预设里是 20 分钟、在分段流里是 25 分钟（每题 60 秒 vs 75 秒，差 25%），
// 这种「改一处不会提醒另一处」的字面量已经删除。
exports.FOCUS_PRESETS = (0, examProfile_js_1.buildFocusPresets)(examProfile_js_1.ANHUI_2026_EXAM_PROFILE);
exports.DEFAULT_EXAM_TIMELINE = (0, examProfile_js_1.buildExamTimeline)(examProfile_js_1.ANHUI_2026_EXAM_PROFILE);
exports.EXAM_TRAPS = [
    {
        id: 'trap_time_1',
        tag: '时间陷阱',
        title: '累计 vs 当月 / 季度',
        detail: '材料给“1—8月累计”与“8月当月”，问“1—7月”或“8月日均”时务必先看清时间跨度及当月天数（28/29/30/31）。',
    },
    {
        id: 'trap_time_2',
        tag: '时间陷阱',
        title: '同比 vs 环比 · 隔年基期',
        detail: '看到“比上月/上季度”是环比，“比上年同期”是同比；问“2023年”而材料给“2025年及2024年增速”即隔年基期。',
    },
    {
        id: 'trap_unit_1',
        tag: '单位陷阱',
        title: '百分数（%）vs 百分点',
        detail: '增速差、比重差用“百分点”表示；两期比重变化问“上升/下降多少个百分点”，而非“增长百分之几”。',
    },
    {
        id: 'trap_unit_2',
        tag: '单位陷阱',
        title: '亿元/万元 · 吨/公斤 · 人次/万人',
        detail: '求平均数或倍数时，先扫一眼分子分母量级（如“亿元÷万人 = 万元/人”），防止小数点错一位落入干扰项。',
    },
    {
        id: 'trap_concept_1',
        tag: '概念混淆',
        title: '增长率 vs 增长量 · 顺差 vs 逆差',
        detail: '问“增长最快”看增长率，问“增长最多”看增长量；贸易顺差 = 出口 - 进口，进出口总额 = 出口 + 进口。',
    },
    {
        id: 'trap_concept_2',
        tag: '概念混淆',
        title: '翻番 · 成数 · 增长了N倍',
        detail: '翻 n 番即变为原来的 2ⁿ 倍；“是几倍”直接 A/B，“多几倍 / 增长了几倍” = A/B - 1；一成 = 10%。',
    },
    {
        id: 'trap_scope_1',
        tag: '范围陷阱',
        title: '部分与整体偷换 · 仅含/不含',
        detail: '注意“其中”“占全国/占规上”“城市 vs 农村”主体是否一致，图注和表下方小字常藏“不含港澳台”等限定。',
    },
    {
        id: 'trap_ask_1',
        tag: '问法陷阱',
        title: '选“正确”还是选“不能推出/错误”',
        detail: '综合分析题落笔前圈出题干最后四个字！同时遵循“先看 C/D、先易后难、不硬算复杂项”原则。',
    },
    {
        id: 'trap_concept_3',
        tag: '概念混淆',
        title: '平均数增长率（%）vs 两期比重差（百分点）',
        detail: '问「人均/亩均比上年增长百分之几」走平均数增长率 (a-b)/(1+b) 带 %；问「占……比重上升/下降多少个百分点」走 (A/B)(a-b)/(1+a) 带百分点。',
    },
    {
        id: 'trap_concept_4',
        tag: '概念混淆',
        title: '年均增长量 vs 年均增长率（初期是否前移）',
        detail: '「十二五/十四五期间」年均增长需把基期往前推 1 年（如 2021–2025 共 5 年看 2020 为基期）；若题目说「2020—2025 年间」则年份差为 5，初期即 2020。',
    },
];
