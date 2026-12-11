"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FIXED_DATA_ANALYSIS_MATERIALS = exports.DATA_ANALYSIS_SET_THEMES = void 0;
exports.buildFixedDataAnalysisSet = buildFixedDataAnalysisSet;
exports.generateDataAnalysisSet = generateDataAnalysisSet;
exports.generateDataAnalysisSetsBatch = generateDataAnalysisSetsBatch;
const cognitive_js_1 = require("./cognitive.js");
const dataAnalysisV020Sets_js_1 = require("./dataAnalysisV020Sets.js");
const math_js_1 = require("./math.js");
exports.DATA_ANALYSIS_SET_THEMES = [
    {
        id: 'retail',
        title: '社会消费品零售总额结构快报',
        unit: '亿元',
        totalName: '社会消费品零售总额',
        subNames: ['粮油食品类', '新能源汽车', '家用电器类', '体育娱乐用品'],
        baseRange: [600, 2400],
    },
    {
        id: 'industry',
        title: '规模以上重点工业增加值统计',
        unit: '亿元',
        totalName: '重点新兴产业增加值',
        subNames: ['集成电路制造', '锂离子电池', '智能终端设备', '生物医药制造'],
        baseRange: [450, 1800],
    },
    {
        id: 'hightech_inv',
        title: '高技术产业固定资产投资公报',
        unit: '亿元',
        totalName: '高技术产业投资总额',
        subNames: ['电子通信设备制造', '航空航天器制造', '信息安全软件服务', '检验检测研发服务'],
        baseRange: [500, 1600],
    },
    {
        id: 'trade',
        title: '重点口岸货物贸易出口统计',
        unit: '亿美元',
        totalName: '重点机电与绿电出口额',
        subNames: ['光伏组件', '电动载人汽车', '船舶与海工装备', '精密机床出口'],
        baseRange: [300, 1400],
    },
    {
        id: 'fiscal',
        title: '地方民生重点领域财政支出明细',
        unit: '亿元',
        totalName: '重点民生财政支出合计',
        subNames: ['教育均衡发展', '社会保障和就业', '城乡医疗卫生', '节能环保与生态'],
        baseRange: [700, 2200],
    },
    {
        id: 'logistics',
        title: '现代物流与快递业务量快报',
        unit: '亿件',
        totalName: '规模以上快递业务总量',
        subNames: ['同城快递', '异地快递', '国际及港澳台', '冷链生鲜专线'],
        baseRange: [280, 1500],
    },
    {
        id: 'tourism',
        title: '国内文旅消费与重点景区统计',
        unit: '亿元',
        totalName: '重点城市文旅消费总额',
        subNames: ['景区门票消费', '住宿餐饮消费', '研学非遗体验', '夜经济休闲区'],
        baseRange: [350, 1750],
    },
    {
        id: 'new_energy',
        title: '新能源汽车产销与配套快报',
        unit: '万辆',
        totalName: '新能源汽车重点环节产量',
        subNames: ['纯电动乘用车', '插电式混动车', '商用物流电车', '公共充电桩增量'],
        baseRange: [320, 1650],
    },
];
function makeUniqueChoiceQuestion(params) {
    const letters = ['A', 'B', 'C', 'D'];
    const seen = new Set([params.correctLabel]);
    const distractors = [];
    for (const d of params.candidateDistractors) {
        if (!seen.has(d)) {
            seen.add(d);
            distractors.push(d);
            if (distractors.length === 3)
                break;
        }
    }
    const combined = (0, cognitive_js_1.shuffleArray)([params.correctLabel, ...distractors.slice(0, 3)]);
    const correctIdx = combined.indexOf(params.correctLabel);
    const options = combined.map((label, idx) => ({
        id: letters[idx],
        label,
    }));
    return {
        id: params.id,
        category: 'data_analysis',
        subType: params.subType,
        subTypeLabel: params.subTypeLabel,
        prompt: params.prompt,
        materialText: params.materialText,
        materialTable: params.materialTable,
        answerType: 'choice',
        expectedValue: letters[correctIdx >= 0 ? correctIdx : 0],
        options,
        formula: params.formula,
        explanation: params.explanation,
    };
}
function makeNumericDistractors(val, unit, decimals = 1, allowNegative = false) {
    const fmt = (n) => `${(0, math_js_1.roundTo)(n, decimals)}${unit}`;
    const multipliers = [0.78, 0.88, 1.13, 1.26, 1.38, 0.65, 1.52];
    const out = [];
    for (const m of multipliers) {
        let candidate = (0, math_js_1.roundTo)(val * m, decimals);
        if (!allowNegative && candidate <= 0)
            candidate = (0, math_js_1.roundTo)(Math.abs(val) * m + 1.5, decimals);
        if (Math.abs(candidate - (0, math_js_1.roundTo)(val, decimals)) > (decimals === 0 ? 1 : 0.2)) {
            out.push(fmt(candidate));
        }
    }
    return out;
}
exports.FIXED_DATA_ANALYSIS_MATERIALS = [
    { id: 'library', title: '图书馆分区借阅量', unit: '册', rows: [['少儿区', 800, 1010], ['文学区', 1240, 1350], ['社科区', 600, 720]] },
    { id: 'bus', title: '郊区公交客运量', unit: '万人次', rows: [['东线', 155, 180], ['南线', 200, 186], ['西线', 112, 126]] },
    { id: 'courier', title: '分区快件揽收量', unit: '万件', rows: [['城区', 340, 412], ['城郊', 290, 327], ['乡镇', 210, 268]] },
    { id: 'energy', title: '园区分区用电量', unit: '万千瓦时', rows: [['生产区', 2250, 2090], ['仓储区', 800, 784], ['办公区', 430, 405]] },
    { id: 'museum', title: '博物馆分馆参观量', unit: '万人次', rows: [['历史馆', 72, 96], ['工业馆', 64, 81], ['自然馆', 80, 89]] },
    { id: 'training', title: '职工培训参与量', unit: '人次', rows: [['技术岗', 2370, 2740], ['服务岗', 1870, 1890], ['管理岗', 760, 830]] },
    { id: 'recycling', title: '社区可回收物回收量', unit: '吨', rows: [['废纸', 380, 364], ['塑料', 180, 215], ['金属', 90, 105]] },
    { id: 'port', title: '沿海港口集装箱吞吐量', unit: '万标箱', rows: [['外贸航线', 920, 1068], ['内贸干线', 640, 712], ['铁海联运', 240, 318]] },
    { id: 'rail', title: '城际轨道交通客流统计', unit: '万人次', rows: [['工作日通勤', 1450, 1690], ['周末休闲', 680, 815], ['节假跨城', 410, 495]] },
    { id: 'solar', title: '园区分布式新能源发电量', unit: '万千瓦时', rows: [['屋顶光伏', 560, 695], ['分散式风电', 320, 372], ['储能调峰', 150, 204]] },
    { id: 'clinic', title: '基层医疗机构接诊人次', unit: '万人次', rows: [['全科门诊', 840, 965], ['中医理疗', 310, 388], ['慢病随访', 260, 294]] },
    { id: 'cinema', title: '城市影院分时段票房收入', unit: '万元', rows: [['晚间黄金档', 760, 892], ['午后场次', 420, 468], ['早间特惠场', 180, 162]] },
    { id: 'export_agri', title: '特色农产品出口金额统计', unit: '万美元', rows: [['精深加工茶', 480, 576], ['冷链果蔬', 360, 414], ['食用菌干品', 220, 268]] },
    { id: 'park_patent', title: '高新区年度专利授权数量', unit: '件', rows: [['发明专利', 520, 648], ['实用新型', 890, 965], ['外观设计', 310, 286]] },
    { id: 'coldchain', title: '生鲜冷链中心周转货物量', unit: '万吨', rows: [['肉禽水产', 430, 502], ['乳品饮品', 290, 344], ['速冻面点', 190, 224]] },
    { id: 'water', title: '市域节水工程再生水利用', unit: '万吨', rows: [['工业冷却水', 1120, 1340], ['市政绿化水', 480, 562], ['河湖补给水', 360, 418]] },
    { id: 'hotel', title: '重点商圈酒店接待入住间夜', unit: '万间夜', rows: [['商务差旅', 610, 704], ['亲子度假', 350, 438], ['会展团队', 240, 271]] },
    { id: 'software', title: '软件园信息服务外包营收', unit: '亿元', rows: [['云原生开发', 390, 492], ['数据治理', 250, 314], ['安全运维', 170, 198]] },
    { id: 'ev_charge', title: '城市公共充电网络服务电量', unit: '万度', rows: [['高速快充站', 460, 608], ['商圈超充站', 530, 662], ['社区慢充桩', 280, 336]] },
    { id: 'bookshop', title: '公共文化空间线下图书借购', unit: '万册', rows: [['社科新书', 270, 328], ['少儿绘本', 410, 516], ['技能教辅', 340, 368]] },
    ...dataAnalysisV020Sets_js_1.V020_DATA_ANALYSIS_MATERIALS,
];
function buildFixedDataAnalysisSet(materialId) {
    const material = exports.FIXED_DATA_ANALYSIS_MATERIALS.find(item => item.id === materialId);
    if (!material)
        return null;
    const [a, b, c] = material.rows;
    const [lastTotal, thisTotal] = [1, 2].map(column => material.rows.reduce((sum, row) => sum + Number(row[column]), 0));
    const materialText = '表中给出某地连续两年的分项数据。合计为所列三个分项之和。百分数与百分点均保留一位小数。';
    const materialTable = {
        title: `${material.title}（单位为${material.unit}）`,
        headers: ['类别', '2024 年', '2025 年'],
        rows: [['合计', String(lastTotal), String(thisTotal)], ...material.rows.map(([label, previous, current]) => [label, String(previous), String(current)])],
    };
    const percent = (value) => `${(value * 100).toFixed(1)}%`;
    const points = (value) => `${(value * 100).toFixed(1)} 个百分点`;
    const amount = (value) => `${value}${material.unit}`;
    const question = (index, label, prompt, correctLabel, distractors, formula, explanation) => {
        const distractorOptions = [...distractors, ...[-5, -2, 2, 5].map(diff => correctLabel.replace(/^-?\d+(?:\.\d+)?/, value => String(Number(value) + diff)))];
        return makeUniqueChoiceQuestion({
            id: `fixed_da_${material.id}_${index}`, subType: `fixed_material_${index}`, subTypeLabel: label,
            prompt, materialText, materialTable, correctLabel, candidateDistractors: distractorOptions, formula, explanation,
        });
    };
    const share = b[2] / thisTotal;
    const lastShare = b[1] / lastTotal;
    const chartBars = material.rows.map(([label, prev, cur]) => ({
        label,
        value: cur,
        rate: (0, math_js_1.roundTo)(((cur - prev) / Math.max(1, prev)) * 100, 1),
    }));
    return {
        id: `fixed_da_${material.id}`, title: material.title, sourceStyle: '原创模拟统计', materialText, materialTable, chartBars,
        questions: [
            question(1, '增长量', `2025 年${a[0]}数据比 2024 年净增加多少？下降时用负数表示。`, amount(a[2] - a[1]), [amount(a[1] - a[2]), amount(b[2] - b[1]), amount(thisTotal - lastTotal)], '现期量减基期量', `用同一类别的两年数值相减，${a[2]} − ${a[1]} = ${amount(a[2] - a[1])}。`),
            question(2, '增长率', `2025 年${b[0]}数据的同比增长率是多少？`, percent((b[2] - b[1]) / b[1]), [percent((b[2] - b[1]) / b[2]), percent((a[2] - a[1]) / a[1]), percent((b[1] - b[2]) / b[1])], '增长量除以基期量', `2024 年 ${b[0]}为 ${amount(b[1])}，用 ${b[2]} − ${b[1]} 得到增长量，再除以 ${b[1]}，得 ${percent((b[2] - b[1]) / b[1])}。`),
            question(3, '现期比重', `2025 年${a[0]}占合计的比重是多少？`, percent(a[2] / thisTotal), [percent(a[2] / lastTotal), percent(b[2] / thisTotal), percent(a[1] / lastTotal)], '同一期分项除以合计', `同取 2025 年，${a[2]} ÷ ${thisTotal} ≈ ${percent(a[2] / thisTotal)}。`),
            question(4, '两期比重', `2025 年${b[0]}的比重比 2024 年变化多少个百分点？下降时用负数表示。`, points(share - lastShare), [points(lastShare - share), points(share / lastShare - 1), points((b[2] - b[1]) / thisTotal)], '现期比重减基期比重', `分别用同年合计作分母，计算 ${b[2]} ÷ ${thisTotal} − ${b[1]} ÷ ${lastTotal}，最后统一取舍，得 ${points(share - lastShare)}。`),
            question(5, '混合增长率', '将三类数据合计，2025 年同比变化率是多少？', percent((thisTotal - lastTotal) / lastTotal), [percent((thisTotal - lastTotal) / thisTotal), percent(material.rows.reduce((sum, [, previous, current]) => sum + (current - previous) / previous, 0) / 3), percent((c[2] - c[1]) / c[1])], '合计的增长量除以合计的基期量', `两年合计为 ${amount(lastTotal)} 与 ${amount(thisTotal)}。用（${thisTotal} − ${lastTotal}）÷ ${lastTotal} 得 ${percent((thisTotal - lastTotal) / lastTotal)}。分项基数大小不同，不能直接平均分项增速。`),
        ],
    };
}
function generateDataAnalysisSet(themeIndex) {
    const idx = themeIndex !== undefined
        ? ((Math.floor(themeIndex) % exports.DATA_ANALYSIS_SET_THEMES.length) +
            exports.DATA_ANALYSIS_SET_THEMES.length) %
            exports.DATA_ANALYSIS_SET_THEMES.length
        : (0, math_js_1.randInt)(0, exports.DATA_ANALYSIS_SET_THEMES.length - 1);
    const theme = exports.DATA_ANALYSIS_SET_THEMES[idx];
    const curYear = 2025;
    const prevYear = 2024;
    const twoYearAgo = 2023;
    // Generate 4 sub-item current values & growth rates cleanly
    const subCur = [];
    const subRate = [];
    const subPrev = [];
    for (let i = 0; i < 4; i++) {
        const val = (0, math_js_1.randInt)(theme.baseRange[0], theme.baseRange[1]);
        // Ensure distinct values & clearly separated growth rates
        const rate = (0, math_js_1.pickRandom)([-8.4, -4.2, 5.6, 8.8, 12.4, 16.5, 21.2, 26.8].filter((r) => !subRate.includes(r)));
        subCur.push(val);
        subRate.push(rate);
        subPrev.push(val / (1 + rate / 100));
    }
    const totalCur = subCur.reduce((s, v) => s + v, 0);
    const totalPrev = subPrev.reduce((s, v) => s + v, 0);
    const totalRate = (0, math_js_1.roundTo)(((totalCur - totalPrev) / totalPrev) * 100, 1);
    // Prior year (2024 vs 2023) growth rate for Q3 inter-year growth question
    const totalPrevRate = (0, math_js_1.pickRandom)([4.8, 6.5, 9.2, 11.4, -3.5]);
    // Pick highlighted sub-items cleanly
    const q1Idx = 0;
    const q2Idx = 1;
    // Choose q4Idx with clear rate gap from totalRate (>= 3.5pp)
    let q4Idx = 2;
    for (let i = 0; i < 4; i++) {
        if (Math.abs(subRate[i] - totalRate) >= 4.0) {
            q4Idx = i;
            break;
        }
    }
    const materialText = `${curYear}年，全国${theme.title}数据显示，${theme.totalName}达到 ${totalCur} ${theme.unit}，` +
        `比上年增长 ${totalRate >= 0 ? totalRate : `下降 ${Math.abs(totalRate)}`}（即同比${totalRate >= 0 ? `+${totalRate}%` : `${totalRate}%`}），` +
        `${prevYear}年该项同比增速为 ${totalPrevRate >= 0 ? `+${totalPrevRate}%` : `${totalPrevRate}%`}。` +
        `分主要类别看，全年${theme.subNames[0]}完成 ${subCur[0]} ${theme.unit}（同比 ${subRate[0] >= 0 ? `+${subRate[0]}%` : `${subRate[0]}%`}），` +
        `${theme.subNames[1]}完成 ${subCur[1]} ${theme.unit}（同比 ${subRate[1] >= 0 ? `+${subRate[1]}%` : `${subRate[1]}%`}），` +
        `${theme.subNames[2]}完成 ${subCur[2]} ${theme.unit}（同比 ${subRate[2] >= 0 ? `+${subRate[2]}%` : `${subRate[2]}%`}），` +
        `${theme.subNames[3]}完成 ${subCur[3]} ${theme.unit}（同比 ${subRate[3] >= 0 ? `+${subRate[3]}%` : `${subRate[3]}%`}）。`;
    const materialTable = {
        title: `${curYear}年 ${theme.title}（单位：${theme.unit}）`,
        headers: ['统计类别', `${curYear}年现期值`, '同比增速'],
        rows: [
            [theme.totalName, String(totalCur), `${totalRate >= 0 ? '+' : ''}${totalRate}%`],
            ...theme.subNames.map((name, i) => [
                name,
                String(subCur[i]),
                `${subRate[i] >= 0 ? '+' : ''}${subRate[i]}%`,
            ]),
        ],
    };
    // Q1: Base period value or Growth amount of sub-item 0
    const askBase = Math.random() > 0.45;
    const q1Cur = subCur[q1Idx];
    const q1Rate = subRate[q1Idx];
    const q1Exact = askBase
        ? q1Cur / (1 + q1Rate / 100)
        : (q1Cur * q1Rate) / (100 + q1Rate);
    const q1AnswerNum = (0, math_js_1.roundTo)(q1Exact, 1);
    const q1Question = makeUniqueChoiceQuestion({
        id: (0, math_js_1.uid)('daset_q1'),
        subType: askBase ? 'base_period' : 'growth_amount',
        subTypeLabel: askBase ? '套组Q1·基期量计算' : '套组Q1·增长量计算',
        prompt: askBase
            ? `（第1题）${prevYear}年「${theme.subNames[q1Idx]}」的完成值约为多少${theme.unit}？`
            : `（第1题）${curYear}年「${theme.subNames[q1Idx]}」比上年${q1Rate >= 0 ? '增长' : '减少'}约多少${theme.unit}？`,
        materialText,
        materialTable,
        correctLabel: `${askBase ? q1AnswerNum : (0, math_js_1.roundTo)(Math.abs(q1AnswerNum), 1)}${theme.unit}`,
        candidateDistractors: makeNumericDistractors(Math.abs(q1AnswerNum), theme.unit, 1, false),
        formula: askBase ? "基期量 = 现期量 ÷ (1 + 增长率)" : "增长量 = 现期量 × r ÷ (1 + r)",
        explanation: askBase
            ? `现期量 ${q1Cur}${theme.unit}，同比增速 ${q1Rate}%，故 ${prevYear}年基期量 = ${q1Cur} ÷ (1 ${q1Rate >= 0 ? '+' : '-'} ${Math.abs(q1Rate)}%) ≈ ${q1AnswerNum}${theme.unit}。`
            : `现期量 ${q1Cur}${theme.unit}，同比变化率 ${q1Rate}%，套用增长量公式得 |${q1Cur} × (${q1Rate}%) ÷ (1 + ${q1Rate}%)| ≈ ${(0, math_js_1.roundTo)(Math.abs(q1AnswerNum), 1)}${theme.unit}。`,
    });
    // Q2: Base share of sub-item 1
    const q2Cur = subCur[q2Idx];
    const q2Rate = subRate[q2Idx];
    const curSharePct = (0, math_js_1.roundTo)((q2Cur / totalCur) * 100, 1);
    const baseSharePct = (0, math_js_1.roundTo)((q2Cur / totalCur) * ((1 + totalRate / 100) / (1 + q2Rate / 100)) * 100, 1);
    const q2Question = makeUniqueChoiceQuestion({
        id: (0, math_js_1.uid)('daset_q2'),
        subType: 'base_share',
        subTypeLabel: '套组Q2·基期比重',
        prompt: `（第2题）${prevYear}年「${theme.subNames[q2Idx]}」占${theme.totalName}的比重约为（ ）。`,
        materialText,
        materialTable,
        correctLabel: `${baseSharePct}%`,
        candidateDistractors: [
            `${curSharePct}%`,
            `${(0, math_js_1.roundTo)(baseSharePct * 1.18 + 1.2, 1)}%`,
            `${(0, math_js_1.roundTo)(Math.max(1.5, baseSharePct * 0.76 - 0.8), 1)}%`,
            `${(0, math_js_1.roundTo)(baseSharePct + 5.4, 1)}%`,
            `${(0, math_js_1.roundTo)(baseSharePct + 8.7, 1)}%`,
        ],
        formula: "基期比重 = (A ÷ B) × [(1 + r_B) ÷ (1 + r_A)]",
        explanation: `现期比重 A÷B = ${q2Cur}÷${totalCur} ≈ ${curSharePct}%；乘以修正系数 (1 + ${totalRate}%) ÷ (1 + ${q2Rate}%)，可得 ${prevYear}年基期比重约为 ${baseSharePct}%。`,
    });
    // Q3: Inter-year growth rate (2025 vs 2023)
    const interGrowth = (0, math_js_1.roundTo)(totalRate + totalPrevRate + (totalRate * totalPrevRate) / 100, 1);
    const q3Question = makeUniqueChoiceQuestion({
        id: (0, math_js_1.uid)('daset_q3'),
        subType: 'inter_year_growth',
        subTypeLabel: '套组Q3·隔年增长率',
        prompt: `（第3题）与${twoYearAgo}年相比，${curYear}年${theme.totalName}的隔年增长率约为（ ）。`,
        materialText,
        materialTable,
        correctLabel: `${interGrowth}%`,
        candidateDistractors: makeNumericDistractors(Math.max(2, Math.abs(interGrowth)), '%', 1, false),
        formula: '隔年增长率 R = r₁ + r₂ + r₁ × r₂',
        explanation: `已知${curYear}年同比增速 r₁ = ${totalRate}%，${prevYear}年同比增速 r₂ = ${totalPrevRate}%，代入公式 R = ${totalRate}% + (${totalPrevRate}%) + (${totalRate}% × ${totalPrevRate}%) ≈ ${interGrowth}%。`,
    });
    // Q4: Two-period share difference
    const sCur = subCur[q4Idx];
    const sRate = subRate[q4Idx];
    const rawDiffPp = ((sCur / totalCur) * ((sRate - totalRate) / (100 + sRate))) * 100;
    const diffAbs = (0, math_js_1.roundTo)(Math.abs(rawDiffPp), 1);
    const safeDiffAbs = diffAbs < 0.2 ? 0.5 : diffAbs;
    const rose = sRate > totalRate;
    const q4Correct = `${rose ? '上升' : '下降'}了约 ${safeDiffAbs} 个百分点`;
    const q4Question = makeUniqueChoiceQuestion({
        id: (0, math_js_1.uid)('daset_q4'),
        subType: 'share_diff',
        subTypeLabel: '套组Q4·两期比重变化',
        prompt: `（第4题）与上年相比，${curYear}年「${theme.subNames[q4Idx]}」占${theme.totalName}的比重（ ）。`,
        materialText,
        materialTable,
        correctLabel: q4Correct,
        candidateDistractors: [
            `${rose ? '下降' : '上升'}了约 ${safeDiffAbs} 个百分点`,
            `${rose ? '上升' : '下降'}了约 ${(0, math_js_1.roundTo)(safeDiffAbs + Math.abs(sRate - totalRate) * 0.65 + 2.5, 1)} 个百分点`,
            `${rose ? '下降' : '上升'}了约 ${(0, math_js_1.roundTo)(safeDiffAbs + 3.2, 1)} 个百分点`,
            `${rose ? '上升' : '下降'}了约 ${(0, math_js_1.roundTo)(safeDiffAbs + 6.4, 1)} 个百分点`,
        ],
        formula: '两期比重差 = (A ÷ B) × [(r_A - r_B) ÷ (1 + r_A)]；先判方向再算幅度',
        explanation: `部分增速 r_A = ${sRate}% ${rose ? '大于' : '小于'}整体增速 r_B = ${totalRate}%，因此现期比重较上年${rose ? '上升' : '下降'}；变化幅度 ≈ (${sCur} ÷ ${totalCur}) × |${sRate}% - ${totalRate}%| ÷ (1 + ${sRate}%) × 100 ≈ ${safeDiffAbs} 个百分点。`,
    });
    // Q5: Comprehensive analysis ("能够从资料中推出的是")
    const maxCurIdx = subCur.indexOf(Math.max(...subCur));
    const minCurIdx = subCur.indexOf(Math.min(...subCur));
    const maxRateIdx = subRate.indexOf(Math.max(...subRate));
    const minRateIdx = subRate.indexOf(Math.min(...subRate));
    const trueStatement = maxCurIdx === minCurIdx
        ? `${curYear}年${theme.totalName}较${prevYear}年实现了同比${totalRate >= 0 ? '正增长' : '回落'}`
        : `${curYear}年「${theme.subNames[maxCurIdx]}」的现期规模高于「${theme.subNames[minCurIdx]}」${(0, math_js_1.roundTo)(subCur[maxCurIdx] / subCur[minCurIdx], 2) >= 1.5 ? '且超过1.5倍' : '但不足1.5倍'}`;
    const q4ActualShare = (0, math_js_1.roundTo)((subCur[maxCurIdx] / totalCur) * 100, 1);
    const wrongShare = (0, math_js_1.roundTo)(q4ActualShare + 14.5, 1);
    const false1 = `${curYear}年「${theme.subNames[maxCurIdx]}」占${theme.totalName}的比重已经超过了 ${wrongShare}%`;
    const false2 = `四个主要分项中，${curYear}年同比增速最快的是「${theme.subNames[minRateIdx]}」`;
    const false3 = `${prevYear}年${theme.totalName}高于${curYear}年现期值` + (totalRate < 0 ? '两倍以上' : '');
    const false4 = `四个分项中，现期体量最小的是「${theme.subNames[maxCurIdx]}」`;
    const q5Question = makeUniqueChoiceQuestion({
        id: (0, math_js_1.uid)('daset_q5'),
        subType: 'comprehensive',
        subTypeLabel: '套组Q5·综合分析',
        prompt: `（第5题）根据上述资料，能够从资料中准确推出的是（ ）。`,
        materialText,
        materialTable,
        correctLabel: trueStatement,
        candidateDistractors: [false1, false2, totalRate >= 0 ? false3 : false4],
        formula: '综合分析四原则：先看范围/大小，优先验证无需硬算的定性表述',
        explanation: `直接核对表格与材料数值：${trueStatement}，表述严谨成立；「${theme.subNames[maxCurIdx]}」现期占比仅 ${q4ActualShare}%（远低于 ${wrongShare}%），增速最快的是「${theme.subNames[maxRateIdx]}」，故其余三项均可直接排除。`,
    });
    const chartBars = theme.subNames.map((label, i) => ({
        label,
        value: subCur[i],
        rate: subRate[i],
    }));
    return {
        id: (0, math_js_1.uid)('daset'),
        title: `${curYear}年 ${theme.title}`,
        sourceStyle: '五题连刷真卷模拟',
        materialText,
        materialTable,
        chartBars,
        questions: [q1Question, q2Question, q3Question, q4Question, q5Question],
    };
}
function generateDataAnalysisSetsBatch(count = 1) {
    if (!Number.isInteger(count) || count < 0) {
        throw new Error(`count 必须是 ≥0 的整数，实际收到 ${count}`);
    }
    if (count === 0)
        return [];
    const start = (0, math_js_1.randInt)(0, exports.DATA_ANALYSIS_SET_THEMES.length - 1);
    const sets = [];
    for (let i = 0; i < count; i++) {
        sets.push(generateDataAnalysisSet(start + i));
    }
    return sets;
}
