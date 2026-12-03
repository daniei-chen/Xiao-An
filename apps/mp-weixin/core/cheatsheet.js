"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EXAM_TRAPS = exports.DEFAULT_EXAM_TIMELINE = exports.FOCUS_PRESETS = exports.CORE_FORMULAS = exports.POWER_TABLE = exports.PERCENT_FRACTIONS = void 0;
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
    { fraction: '1/11', percent: '9.1%', decimal: 1 / 11, note: '9.09% 与 1/9 互为倒数镜像' },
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
];
exports.FOCUS_PRESETS = [
    { id: 'data_20', label: '资料分析考场计时', minutes: 20, tag: '建议 20 题' },
    { id: 'logic_35', label: '判断推理考场计时', minutes: 35, tag: '建议 35~40 题' },
    { id: 'verbal_30', label: '言语理解考场计时', minutes: 30, tag: '建议 35~40 题' },
    { id: 'quant_15', label: '数量关系专项限时', minutes: 15, tag: '建议 10~15 题' },
    { id: 'common_10', label: '常识判断速刷计时', minutes: 10, tag: '建议 20 题' },
    { id: 'pomodoro_25', label: '番茄深度专注', minutes: 25, tag: '自由复盘/刷题' },
    { id: 'mock_120', label: '行测全真模考', minutes: 120, tag: '120 分钟全程' },
];
exports.DEFAULT_EXAM_TIMELINE = [
    { id: 'common', label: '常识判断', minutes: 10, tip: '果断不纠结，会即选' },
    { id: 'verbal', label: '言语理解', minutes: 30, tip: '抓中心句与转折词' },
    { id: 'logic', label: '判断推理', minutes: 35, tip: '图推30秒不出先跳过' },
    { id: 'data', label: '资料分析', minutes: 25, tip: '高性价比核心，稳拿90%+' },
    { id: 'quant', label: '数量关系', minutes: 15, tip: '挑工程/行程/容斥等熟题' },
    { id: 'sheet', label: '涂卡检查', minutes: 5, tip: '核对题号填涂无错位' },
];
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
];
