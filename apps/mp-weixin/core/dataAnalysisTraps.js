"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DATA_TRAP_KINDS = void 0;
exports.generateDataTrapBatch = generateDataTrapBatch;
const cognitive_js_1 = require("./cognitive.js");
const math_js_1 = require("./math.js");
exports.DATA_TRAP_KINDS = [
    { id: 'spot_read', label: '10秒定位找数', desc: '多行多列快速扫描与极值排序' },
    { id: 'time_trap', label: '时间陷阱', desc: '基期/现期、累计与当月、间隔年份错位' },
    { id: 'unit_trap', label: '单位陷阱', desc: '亿元/万元换算、百分点与百分号辨析' },
    { id: 'scope_trap', label: '范围陷阱', desc: '总计 vs 其中、进出口 vs 顺逆差、主体混同' },
    { id: 'concept_trap', label: '概念陷阱', desc: '同比 vs 环比、增长 vs 翻番、成数比例' },
];
const SECTORS = ['智能装备制造', '绿色能源装机', '现代物流枢纽', '数字创意产业', '跨境电商贸易'];
function buildTrapQuestion(params) {
    const letters = ['A', 'B', 'C', 'D'];
    const seen = new Set([params.correctLabel]);
    const distractors = [];
    for (const c of params.candidates) {
        if (!seen.has(c)) {
            seen.add(c);
            distractors.push(c);
            if (distractors.length === 3)
                break;
        }
    }
    const mixed = (0, cognitive_js_1.shuffleArray)([params.correctLabel, ...distractors.slice(0, 3)]);
    const cIdx = mixed.indexOf(params.correctLabel);
    const options = mixed.map((lbl, idx) => ({
        id: letters[idx],
        label: lbl,
    }));
    return {
        id: (0, math_js_1.uid)(`trap_${params.kind}`),
        category: 'data_analysis',
        subType: `trap_${params.kind}`,
        subTypeLabel: `资料特训·${params.label}`,
        prompt: params.prompt,
        materialText: params.materialText,
        materialTable: params.materialTable,
        answerType: 'choice',
        expectedValue: letters[cIdx >= 0 ? cIdx : 0],
        options,
        formula: params.formula,
        explanation: params.explanation,
    };
}
function makeSpotReadQuestion() {
    const cities = ['甲市', '乙市', '丙市', '丁市', '戊市'];
    const vals = cities.map(() => (0, math_js_1.randInt)(120, 880));
    while (new Set(vals).size < 5) {
        vals[(0, math_js_1.randInt)(0, 4)] += (0, math_js_1.randInt)(1, 35);
    }
    const rates = cities.map(() => (0, math_js_1.roundTo)((0, math_js_1.randInt)(-90, 260) / 10, 1));
    while (new Set(rates).size < 5) {
        rates[(0, math_js_1.randInt)(0, 4)] = (0, math_js_1.roundTo)(rates[0] + (0, math_js_1.randInt)(15, 45) / 10, 1);
    }
    const askMaxRate = Math.random() > 0.5;
    let targetIdx = 0;
    for (let i = 1; i < cities.length; i++) {
        if (askMaxRate ? rates[i] > rates[targetIdx] : vals[i] < vals[targetIdx]) {
            targetIdx = i;
        }
    }
    const table = {
        title: '五城重点产业季度运行简表',
        headers: ['城市', '本季产值（亿元）', '同比增速（%）'],
        rows: cities.map((c, i) => [c, String(vals[i]), `${rates[i] >= 0 ? '+' : ''}${rates[i]}%`]),
    };
    return buildTrapQuestion({
        kind: 'spot_read',
        label: '10秒定位找数',
        prompt: askMaxRate
            ? '请快速扫表定位：五个城市中，本季同比增速最快的是（ ）。'
            : '请快速扫表定位：五个城市中，本季产值规模最小的是（ ）。',
        materialText: '下表统计了五个城市本季度重点产业产值与同比增速，无需复杂计算，请快速准确读数。',
        materialTable: table,
        correctLabel: cities[targetIdx],
        candidates: cities.filter((_, i) => i !== targetIdx),
        formula: '10秒找数原则：先锁定目标列，再纵向极值比大小，警惕正负号混淆',
        explanation: askMaxRate
            ? `纵向扫描「同比增速」一列，${cities[targetIdx]} 达到 ${rates[targetIdx] >= 0 ? '+' : ''}${rates[targetIdx]}%，居五城首位（注意负数增速城市表示下降）。`
            : `纵向扫描「本季产值」一列，${cities[targetIdx]} 仅 ${vals[targetIdx]} 亿元，为五城中最小值。`,
    });
}
function makeTimeTrapQuestion() {
    const sector = (0, math_js_1.pickRandom)(SECTORS);
    const v2025 = (0, math_js_1.randInt)(320, 680);
    const v2024 = (0, math_js_1.randInt)(240, 490);
    const v2023 = (0, math_js_1.randInt)(180, 390);
    const diff = v2025 - v2024;
    const wrongGap = v2025 - v2023;
    const wrongPrev = v2024 - v2023;
    const askPrevYear = Math.random() > 0.4;
    const table = {
        title: `${sector} 2023—2025 年统计（亿元）`,
        headers: ['指标', '2023 年', '2024 年', '2025 年'],
        rows: [[sector, String(v2023), String(v2024), String(v2025)]],
    };
    const correctNum = askPrevYear ? v2024 : diff;
    return buildTrapQuestion({
        kind: 'time_trap',
        label: '时间陷阱',
        prompt: askPrevYear
            ? `（警惕时间）资料显示 2025 年${sector}完成 ${v2025} 亿元，则其「上年同期（2024年）」规模比 2023 年增长多少？不对，问 2024 年实际完成额是多少亿元？`
            : `（警惕时间）2024 年${sector}比 2023 年净增多少亿元？注意审清问句年份！`,
        materialText: `下表给出 2023—2025 年全国${sector}逐年规模变化，请重点核对问句所指年份。`,
        materialTable: table,
        correctLabel: `${askPrevYear ? v2024 : wrongPrev} 亿元`,
        candidates: [
            `${v2025} 亿元`,
            `${v2023} 亿元`,
            `${Math.abs(wrongGap)} 亿元`,
            `${Math.abs(correctNum + 45)} 亿元`,
            `${Math.abs(diff) + 12} 亿元`,
        ],
        formula: '时间排雷：圈出题干年份与“同比/环比/累计/当月”时间限定词后再代列',
        explanation: askPrevYear
            ? `题干先铺垫 2025 年现期干扰项（${v2025}），但设问直接问 2024 年同期数值，查表 2024 年列即为 ${v2024} 亿元。`
            : `问句询问的是「2024 年比 2023 年」增量，应取 ${v2024} − ${v2023} = ${wrongPrev} 亿元，不可误用 2025 年列数据。`,
    });
}
function makeUnitTrapQuestion() {
    const totalYi = (0, math_js_1.randInt)(40, 120); // 亿元
    const partWan = (0, math_js_1.randInt)(12000, 86000); // 万元
    const ratioPct = (0, math_js_1.roundTo)((partWan / (totalYi * 10000)) * 100, 2);
    const trapNoConv = (0, math_js_1.roundTo)((partWan / totalYi) * 100, 1);
    const table = {
        title: '重点项目资金结构表',
        headers: ['项目层级', '资金规模', '计量单位'],
        rows: [
            ['全域总投入', String(totalYi), '亿元'],
            ['专项研发补助', String(partWan), '万元'],
        ],
    };
    return buildTrapQuestion({
        kind: 'unit_trap',
        label: '单位陷阱',
        prompt: '专项研发补助占全域总投入的比重约为多少？（切记统一量纲后再算！）',
        materialText: '注意表中两行指标使用了不同的计量单位（1 亿元 = 10,000 万元）。',
        materialTable: table,
        correctLabel: `${ratioPct}%`,
        candidates: [
            `${(0, math_js_1.roundTo)(ratioPct * 10, 2)}%`,
            `${(0, math_js_1.roundTo)(Math.max(0.1, ratioPct * 0.1), 2)}%`,
            `${trapNoConv}%`,
            `${(0, math_js_1.roundTo)(ratioPct + 6.5, 2)}%`,
        ],
        formula: '单位排雷：见到 亿元/万元、% / 个百分点、吨/公斤 先统一量纲再除',
        explanation: `1 亿元 = 10,000 万元。将全域总投入 ${totalYi} 亿元换算为 ${totalYi * 10000} 万元后，比重 = ${partWan} ÷ ${totalYi * 10000} × 100% ≈ ${ratioPct}%。若忽略“万/亿”差值，量级会错偏 10000 倍或 10 倍。`,
    });
}
function makeScopeTrapQuestion() {
    const imp = (0, math_js_1.randInt)(240, 560);
    const exp = (0, math_js_1.randInt)(320, 740);
    while (Math.abs(imp - exp) < 40) {
        // guarantee non-trivial surplus
        break;
    }
    const totalTrade = imp + exp + 25;
    const expFixed = exp + 25;
    const trueSurplus = expFixed - imp;
    const table = {
        title: '某省季度货物贸易统计（亿元）',
        headers: ['贸易口径', '本季金额'],
        rows: [
            ['货物进出口总额', String(totalTrade)],
            ['其中：出口额', String(expFixed)],
            ['其中：进口额', String(imp)],
        ],
    };
    return buildTrapQuestion({
        kind: 'scope_trap',
        label: '范围陷阱',
        prompt: '该省本季度货物贸易实现顺差多少亿元？（顺差 = 出口额 − 进口额，切勿误拿“进出口总额”减去某一项）',
        materialText: '下表分别列出了进出口总额与分项进出口额，请严格区分总体与分项口径。',
        materialTable: table,
        correctLabel: `${trueSurplus} 亿元`,
        candidates: [
            `${totalTrade - expFixed} 亿元`,
            `${totalTrade - imp} 亿元`,
            `${expFixed + imp} 亿元`,
            `${Math.abs(trueSurplus) + 88} 亿元`,
        ],
        formula: '范围排雷：进出口总额 = 出口 + 进口；顺差 = 出口 − 进口（分清总体与分项）',
        explanation: `本季度出口 ${expFixed} 亿元、进口 ${imp} 亿元，顺差 = ${expFixed} − ${imp} = ${trueSurplus} 亿元；常见错误是拿“进出口总额 − 进口”（得到的其实是出口额）或“进出口总额 − 出口”。`,
    });
}
function makeConceptTrapQuestion() {
    const base = (0, math_js_1.randInt)(100, 260);
    const doubles = (0, math_js_1.pickRandom)([1, 2, 3]);
    const factor = Math.pow(2, doubles);
    const cur = base * factor;
    const wrongFactor = cur;
    const table = {
        title: '五年规划累计指标对比（万户）',
        headers: ['年份', '市场主体数量'],
        rows: [
            ['基期年', String(base)],
            ['规划期末', String(cur)],
        ],
    };
    return buildTrapQuestion({
        kind: 'concept_trap',
        label: '概念陷阱',
        prompt: `规划期末市场主体数量较基期年「翻了几番」？（注意“翻 n 番”是变为原来的 2^n 倍，而非 n 倍）`,
        materialText: `基期年市场主体为 ${base} 万户，规划期末跃升至 ${cur} 万户（即原来的 ${factor} 倍）。`,
        materialTable: table,
        correctLabel: `翻了 ${doubles} 番`,
        candidates: [
            `翻了 ${factor} 番`,
            `翻了 ${doubles + 2} 番`,
            `增长 ${doubles} 倍`,
            `仅为基期的 ${Math.max(1, wrongFactor % 3 + 5)} 倍`,
        ].slice(0, 4),
        formula: '概念排雷：翻 1 番 = ×2（增 100%），翻 2 番 = ×4（增 300%），翻 n 番 = ×2^n',
        explanation: `规划期末为基期的 ${cur} ÷ ${base} = ${factor} 倍。因为 2^${doubles} = ${factor}，所以准确表述是「翻了 ${doubles} 番」（并非翻了 ${factor} 番）。`,
    });
}
function generateDataTrapBatch(kind = 'all', count = 10) {
    if (!Number.isInteger(count) || count < 0) {
        throw new Error(`count 必须是 ≥0 的整数，实际收到 ${count}`);
    }
    if (count === 0)
        return [];
    const makers = {
        spot_read: makeSpotReadQuestion,
        time_trap: makeTimeTrapQuestion,
        unit_trap: makeUnitTrapQuestion,
        scope_trap: makeScopeTrapQuestion,
        concept_trap: makeConceptTrapQuestion,
    };
    if (kind !== 'all') {
        const fn = makers[kind];
        return Array.from({ length: count }, () => fn());
    }
    let bag = (0, cognitive_js_1.shuffleArray)(exports.DATA_TRAP_KINDS.map((k) => k.id));
    const out = [];
    for (let i = 0; i < count; i++) {
        if (bag.length === 0)
            bag = (0, cognitive_js_1.shuffleArray)(exports.DATA_TRAP_KINDS.map((k) => k.id));
        out.push(makers[bag.pop()]());
    }
    return out;
}
