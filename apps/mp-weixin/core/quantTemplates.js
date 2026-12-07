"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QUANT_TEMPLATE_TOPICS = void 0;
exports.generateQuantTemplateBatch = generateQuantTemplateBatch;
const cognitive_js_1 = require("./cognitive.js");
const math_js_1 = require("./math.js");
exports.QUANT_TEMPLATE_TOPICS = [
    {
        id: 'engineering',
        label: '工程问题',
        formula: '工作总量 = 效率 × 时间（只给时间，赋值总量为最小公倍数）',
        trick: '先算各自单位效率，再按合作天数与休息扣除求解',
    },
    {
        id: 'motion',
        label: '行程问题',
        formula: '相遇 S = (v₁ + v₂) × t；追及 S = (v₁ - v₂) × t',
        trick: '等时间看速度比，等路程速度与时间成反比',
    },
    {
        id: 'profit',
        label: '经济利润',
        formula: '售价 = 成本 × (1 + 期望利润率) × 折扣',
        trick: '未知成本时直接特值设为 100 元计算最快',
    },
    {
        id: 'inclusion',
        label: '容斥原理',
        formula: '两集合：A + B - A∩B = 总数 - 都不满足数',
        trick: '尾数法验算两集合，画文氏图标记“只满足两项”',
    },
    {
        id: 'permutation',
        label: '排列组合',
        formula: '先选后排；捆绑法处理相邻，插空法处理不相邻',
        trick: '遇到“至少一个”优先用 1 - 全不满足反面减法',
    },
    {
        id: 'geometry',
        label: '几何最值',
        formula: '相似面积比 = 边长比²；周长固定时正方形面积最大',
        trick: '熟记高频勾股数 (3,4,5) 与 (5,12,13) 避免开方',
    },
    {
        id: 'extremum',
        label: '最不利构造',
        formula: '保证成立最少取出数 = 每类最倒霉上限相加 + 1',
        trick: '看到“至少……才能保证……相同”立刻套最不利 +1',
    },
    {
        id: 'concentration',
        label: '溶液浓度',
        formula: '溶质 = 溶液质量 × 浓度；稀释前后溶质不变',
        trick: '混合浓度可用十字交叉法求两溶液质量比',
    },
];
function buildQuantChoice(params) {
    const letters = ['A', 'B', 'C', 'D'];
    const seen = new Set([params.correctLabel]);
    const uniq = [];
    for (const d of params.distractors) {
        if (!seen.has(d)) {
            seen.add(d);
            uniq.push(d);
            if (uniq.length === 3)
                break;
        }
    }
    const mixed = (0, cognitive_js_1.shuffleArray)([params.correctLabel, ...uniq.slice(0, 3)]);
    const cIdx = mixed.indexOf(params.correctLabel);
    const options = mixed.map((lbl, idx) => ({
        id: letters[idx],
        label: lbl,
    }));
    return {
        id: (0, math_js_1.uid)(`qt_${params.topic}`),
        category: 'basic_calc',
        subType: `quant_${params.topic}`,
        subTypeLabel: `数量母题·${params.label}`,
        prompt: params.prompt,
        answerType: 'choice',
        expectedValue: letters[cIdx >= 0 ? cIdx : 0],
        options,
        formula: params.formula,
        explanation: params.explanation,
    };
}
function makeEngineeringQuestion() {
    // Choose nice LCM pairs (tA, tB) where combined efficiency divides total cleanly
    const pairs = [
        [10, 15, 6],
        [12, 24, 8],
        [15, 30, 10],
        [20, 30, 12],
        [18, 36, 12],
        [12, 36, 9],
    ];
    const [tA, tB, tBoth] = (0, math_js_1.pickRandom)(pairs);
    const preDays = (0, math_js_1.randInt)(1, Math.max(2, Math.floor(tBoth / 2)));
    // Remaining fraction worked together: or make A work preDays alone, wait make it clean:
    // Actually ask exact integer days for A+B together, OR make A do work cleanly:
    // If both work for `togetherDays` and B finishes left: let total = 60 or tA*tB
    // Cleanest classic variant: 甲单独 tA 天, 乙单独 tB 天. 两队合作 tBoth 天...
    // Let's vary: 甲、乙先合作 k 天，剩余由乙单独完成，求还需几天（选整数解）!
    const k = (0, math_js_1.randInt)(2, Math.max(2, tBoth - 2));
    const remForB = ((tBoth - k) / tBoth) * tB; // wait: (1 - k*(1/tA + 1/tB)) * tB = tB*(1 - k/tBoth)
    if (Number.isInteger(remForB) && remForB > 0) {
        return buildQuantChoice({
            topic: 'engineering',
            label: '工程问题',
            prompt: `一项工程，甲队单独做需要 ${tA} 天完成，乙队单独做需要 ${tB} 天完成。现两队先合作 ${k} 天，剩余工程交由乙队单独完成，乙队还需要多少天？`,
            correctLabel: `${remForB} 天`,
            distractors: [`${remForB + 2} 天`, `${Math.max(1, remForB - 2)} 天`, `${remForB + 4} 天`, `${remForB + 5} 天`],
            formula: '赋值工作总量为两队单干时间的最小公倍数',
            explanation: `两队合作每天完成总量的 (1/${tA} + 1/${tB}) = 1/${tBoth}，合作 ${k} 天已完成 ${k}/${tBoth}，还剩 ${tBoth - k}/${tBoth}；乙队单干效率为 1/${tB}，故乙队还需 (${tBoth - k}/${tBoth}) ÷ (1/${tB}) = ${remForB} 天。`,
        });
    }
    // Fallback always exact cooperation days
    return buildQuantChoice({
        topic: 'engineering',
        label: '工程问题',
        prompt: `整理一批档案资料，甲单独整理需 ${tA} 小时完成，乙单独整理需 ${tB} 小时完成。两人同时合作，共需多少小时完成？`,
        correctLabel: `${tBoth} 小时`,
        distractors: [`${tBoth + 2} 小时`, `${tBoth - 2} 小时`, `${Math.round((tA + tB) / 2)} 小时`, `${tBoth + 4} 小时`],
        formula: '合作时间 = 1 ÷ (1/t₁ + 1/t₂)',
        explanation: `设总量为 ${tA * 2}（或公倍数），甲乙效率之和为 1/${tA} + 1/${tB} = 1/${tBoth}，因此两人合作需要 ${tBoth} 小时完工。`,
    });
}
function makeMotionQuestion() {
    const mode = Math.random() > 0.5 ? 'meet' : 'chase';
    if (mode === 'meet') {
        const v1 = (0, math_js_1.randInt)(45, 75);
        const v2 = (0, math_js_1.randInt)(35, 65);
        const t = (0, math_js_1.randInt)(2, 5);
        const dist = (v1 + v2) * t;
        return buildQuantChoice({
            topic: 'motion',
            label: '行程问题',
            prompt: `甲、乙两车同时从相距 ${dist} 千米的 A、B 两地相向而行，甲车速度为 ${v1} 千米/小时，乙车速度为 ${v2} 千米/小时，两车出发后多少小时相遇？`,
            correctLabel: `${t} 小时`,
            distractors: [`${t + 1} 小时`, `${t + 2} 小时`, `${Math.max(0.5, t - 1)} 小时`, `${t + 3} 小时`],
            formula: '相遇时间 = 路程和 ÷ 速度和',
            explanation: `两车相向而行，速度和为 ${v1} + ${v2} = ${v1 + v2} 千米/小时，因此相遇时间 = ${dist} ÷ ${v1 + v2} = ${t} 小时。`,
        });
    }
    const vSlow = (0, math_js_1.randInt)(40, 60);
    const diff = (0, math_js_1.pickRandom)([10, 15, 20, 25]);
    const vFast = vSlow + diff;
    const t = (0, math_js_1.randInt)(2, 6);
    const headStart = diff * t;
    return buildQuantChoice({
        topic: 'motion',
        label: '行程问题',
        prompt: `货车以 ${vSlow} 千米/小时的速度先行驶出 ${headStart} 千米后，客车从同一地点以 ${vFast} 千米/小时的速度沿同向追赶，客车出发多少小时后能追上货车？`,
        correctLabel: `${t} 小时`,
        distractors: [`${t + 1} 小时`, `${t + 2} 小时`, `${Math.max(1, t - 1)} 小时`, `${t + 3} 小时`],
        formula: '追及时间 = 路程差 ÷ 速度差',
        explanation: `客车比货车每小时多走 ${vFast} - ${vSlow} = ${diff} 千米，要追上相距的 ${headStart} 千米需要 ${headStart} ÷ ${diff} = ${t} 小时。`,
    });
}
function makeProfitQuestion() {
    const cost = (0, math_js_1.pickRandom)([100, 200, 150, 250]);
    const markupPct = (0, math_js_1.pickRandom)([40, 50, 60, 80]);
    const listPrice = (cost * (100 + markupPct)) / 100;
    const discount = (0, math_js_1.pickRandom)([8, 9]); // 8折 or 9折
    const sellPrice = (listPrice * discount) / 10;
    const profit = sellPrice - cost;
    return buildQuantChoice({
        topic: 'profit',
        label: '经济利润',
        prompt: `某商品进价为 ${cost} 元，按期望获得 ${markupPct}% 利润进行定价，之后打 ${discount} 折出售。该商品实际每件获利（亏损填负值）多少元？`,
        correctLabel: `${profit} 元`,
        distractors: [`${profit + 15} 元`, `${profit + 30} 元`, `${profit - 12} 元`, `${listPrice - cost} 元`],
        formula: '实得利润 = 进价 × (1 + 定价利润率) × 折扣 - 进价',
        explanation: `商品定价 = ${cost} × (1 + ${markupPct}%) = ${listPrice} 元；打 ${discount} 折后实际售价 = ${listPrice} × 0.${discount} = ${sellPrice} 元，故实获利润 = ${sellPrice} - ${cost} = ${profit} 元。`,
    });
}
function makeInclusionQuestion() {
    const total = (0, math_js_1.pickRandom)([50, 60, 80, 100]);
    const none = (0, math_js_1.randInt)(4, 12);
    const a = (0, math_js_1.randInt)(Math.floor(total * 0.45), Math.floor(total * 0.7));
    const b = (0, math_js_1.randInt)(Math.floor(total * 0.45), Math.floor(total * 0.7));
    const atLeastOne = total - none;
    // Ensure positive overlap
    const safeA = Math.min(a, atLeastOne);
    const safeB = Math.max(atLeastOne - safeA + (0, math_js_1.randInt)(5, 18), Math.floor(total * 0.4));
    const cappedB = Math.min(safeB, atLeastOne);
    const both = cappedB + safeA - atLeastOne;
    if (both <= 0) {
        // Fallback rock-solid values
        return buildQuantChoice({
            topic: 'inclusion',
            label: '容斥原理',
            prompt: `某单位 60 名员工报名兴趣班，其中 38 人报了书法，32 人报了摄影，6 人两个班都没有报，那么两个班都报的有多少人？`,
            correctLabel: '16 人',
            distractors: ['12 人', '18 人', '22 人', '10 人'],
            formula: 'A + B - A∩B = 总数 - 都不满足',
            explanation: '至少报了一个班的人数为 60 - 6 = 54 人；由两集合容斥公式得两班都报的人数 = 38 + 32 - 54 = 16 人。',
        });
    }
    return buildQuantChoice({
        topic: 'inclusion',
        label: '容斥原理',
        prompt: `某班共有 ${total} 名学员参加行测专项测试，做对数量题的有 ${safeA} 人，做对资料题的有 ${cappedB} 人，两题都未做对的有 ${none} 人。两题都做对的有多少人？`,
        correctLabel: `${both} 人`,
        distractors: [`${both + 4} 人`, `${Math.max(1, both - 4)} 人`, `${both + 8} 人`, `${both + 6} 人`],
        formula: 'A + B - A∩B = 总人数 - 都不做对',
        explanation: `至少做对一题的人数 = ${total} - ${none} = ${atLeastOne} 人；故两题都做对的人数 = ${safeA} + ${cappedB} - ${atLeastOne} = ${both} 人。`,
    });
}
function makePermutationQuestion() {
    const presets = [
        {
            prompt: '从 5 名候选人中任选 3 名组成调研小组，共有多少种不同的选法？',
            ans: '10 种',
            distractors: ['20 种', '60 种', '15 种', '12 种'],
            formula: '无序组合 C(5,3) = C(5,2) = (5×4) ÷ 2',
            explanation: '仅挑选小组成员且无职务顺序区分，使用组合数 C(5,3) = C(5,2) = 5×4÷2 = 10 种。',
        },
        {
            prompt: '盒中有 4 个红球和 2 个白球（大小质地相同），从中一次随机摸出 2 个球，摸到 2 个都是红球的概率是多少？',
            ans: '2/5',
            distractors: ['1/5', '1/3', '3/5', '4/9'],
            formula: '古典概型概率 = 满足情况数 ÷ 总情况数 = C(4,2) ÷ C(6,2)',
            explanation: '总选法 C(6,2) = 15 种，全是红球 C(4,2) = 6 种，因此概率 = 6/15 = 2/5。',
        },
        {
            prompt: '将甲、乙、丙、丁 4 名志愿者排成一列，要求甲、乙两人必须相邻站位，共有多少种不同排法？',
            ans: '12 种',
            distractors: ['24 种', '6 种', '18 种', '8 种'],
            formula: '相邻问题用捆绑法：内部全排 × 整体与余下元素全排',
            explanation: '把甲乙捆绑成 1 个整体，与丙丁共 3 个单位全排列为 A(3,3) = 6 种，甲乙内部互换有 A(2,2) = 2 种，合计 6 × 2 = 12 种。',
        },
        {
            prompt: '某密码箱的 2 位数字密码每位均为 0–9 之间的数字，若要求两位数字互不相同，共有多少种设置方法？',
            ans: '90 种',
            distractors: ['100 种', '45 种', '81 种', '72 种'],
            formula: '分步乘法原理：第一位 10 选 1 × 第二位余下 9 选 1',
            explanation: '第一位有 10 种选择，第二位不能与第一位相同只剩 9 种选择，共 10 × 9 = 90 种。',
        },
    ];
    const p = (0, math_js_1.pickRandom)(presets);
    return buildQuantChoice({
        topic: 'permutation',
        label: '排列组合',
        prompt: p.prompt,
        correctLabel: p.ans,
        distractors: p.distractors,
        formula: p.formula,
        explanation: p.explanation,
    });
}
function makeGeometryQuestion() {
    const pythagorean = [
        [6, 8, 10],
        [9, 12, 15],
        [5, 12, 13],
        [8, 15, 17],
    ];
    if (Math.random() > 0.45) {
        const [a, b, c] = (0, math_js_1.pickRandom)(pythagorean);
        const area = (a * b) / 2;
        return buildQuantChoice({
            topic: 'geometry',
            label: '几何最值',
            prompt: `已知一直角三角形的斜边长为 ${c} 厘米，其中一条直角边长为 ${a} 厘米，则该三角形的面积是多少平方厘米？`,
            correctLabel: `${area} 平方厘米`,
            distractors: [`${area * 2} 平方厘米`, `${area + 6} 平方厘米`, `${Math.max(6, area - 6)} 平方厘米`, `${c * a} 平方厘米`],
            formula: '勾股定理 a² + b² = c²；直角三角形面积 = ab ÷ 2',
            explanation: `利用常见勾股数组快速求出另一条直角边为 ${b} 厘米，因此面积 = ${a} × ${b} ÷ 2 = ${area} 平方厘米。`,
        });
    }
    const perim = (0, math_js_1.pickRandom)([40, 60, 80, 100]);
    const side = perim / 4;
    const maxArea = side * side;
    return buildQuantChoice({
        topic: 'geometry',
        label: '几何最值',
        prompt: `用一条总长为 ${perim} 米的围栏靠墙（假设四周全围成封闭矩形，周长为 ${perim} 米），所能围出矩形的最大面积是多少平方米？`,
        correctLabel: `${maxArea} 平方米`,
        distractors: [`${maxArea - 25} 平方米`, `${maxArea + 50} 平方米`, `${(perim / 2) * (perim / 2)} 平方米`, `${maxArea - 15} 平方米`],
        formula: '平面矩形周长一定时，长等于宽（即正方形）面积最大',
        explanation: `矩形周长 ${perim} 米，长+宽 = ${perim / 2} 米；均值不等式得长=宽=${side} 米时面积取得最大值 ${side} × ${side} = ${maxArea} 平方米。`,
    });
}
function makeExtremumQuestion() {
    const red = (0, math_js_1.randInt)(6, 10);
    const blue = (0, math_js_1.randInt)(5, 9);
    const green = (0, math_js_1.randInt)(4, 8);
    const targetSame = (0, math_js_1.pickRandom)([4, 5]);
    // Every color contributes min(colorCount, targetSame - 1) + 1
    const worst = Math.min(red, targetSame - 1) +
        Math.min(blue, targetSame - 1) +
        Math.min(green, targetSame - 1);
    const ans = worst + 1;
    return buildQuantChoice({
        topic: 'extremum',
        label: '最不利构造',
        prompt: `袋子里混装着红球 ${red} 个、蓝球 ${blue} 个和绿球 ${green} 个（大小手感完全一致）。至少一次摸出多少个球，才能保证一定有 ${targetSame} 个球颜色相同？`,
        correctLabel: `${ans} 个`,
        distractors: [`${ans - 1} 个`, `${ans + targetSame - 1} 个`, `${targetSame * 3} 个`, `${ans + 2} 个`],
        formula: '最不利情况总数 + 1 = 每种颜色先各取 (N - 1) 个 + 1',
        explanation: `最倒霉情况是每种颜色都摸到 ${targetSame - 1} 个（差 1 个凑够），此时已摸 ${worst} 个球；再多摸 1 个无论什么颜色必能凑成 ${targetSame} 个同色，共需 ${worst} + 1 = ${ans} 个。`,
    });
}
function makeConcentrationQuestion() {
    const w1 = (0, math_js_1.pickRandom)([100, 150, 200, 300]);
    const c1 = (0, math_js_1.pickRandom)([10, 15, 20, 25]);
    const solute = (w1 * c1) / 100;
    // Add pure water so final concentration becomes exact clean percentage
    const targetC = (0, math_js_1.pickRandom)([5, 10].filter((c) => c < c1));
    const finalW = (solute * 100) / targetC;
    const addedWater = finalW - w1;
    return buildQuantChoice({
        topic: 'concentration',
        label: '溶液浓度',
        prompt: `现有浓度为 ${c1}% 的盐水 ${w1} 克，向其中加入多少克清水，才能使盐水浓度稀释至 ${targetC}%？`,
        correctLabel: `${addedWater} 克`,
        distractors: [`${addedWater + 50} 克`, `${Math.max(20, addedWater - 40)} 克`, `${finalW} 克`, `${addedWater + 100} 克`],
        formula: '稀释前后溶质质量不变：原溶液×原浓度 = (原溶液+加水)×目标浓度',
        explanation: `原有纯盐（溶质）= ${w1} × ${c1}% = ${solute} 克；要稀释到 ${targetC}%，稀释后溶液总重需为 ${solute} ÷ ${targetC}% = ${finalW} 克，因此需加水 ${finalW} - ${w1} = ${addedWater} 克。`,
    });
}
const QUANT_GENERATORS = {
    engineering: makeEngineeringQuestion,
    motion: makeMotionQuestion,
    profit: makeProfitQuestion,
    inclusion: makeInclusionQuestion,
    permutation: makePermutationQuestion,
    geometry: makeGeometryQuestion,
    extremum: makeExtremumQuestion,
    concentration: makeConcentrationQuestion,
};
function generateQuantTemplateBatch(topic = 'all', count = 10) {
    if (!Number.isInteger(count) || count < 0) {
        throw new Error(`count 必须是 ≥0 的整数，实际收到 ${count}`);
    }
    if (count === 0)
        return [];
    if (topic !== 'all') {
        const fn = QUANT_GENERATORS[topic];
        const out = [];
        for (let i = 0; i < count; i++)
            out.push(fn());
        return out;
    }
    let bag = (0, cognitive_js_1.shuffleArray)(exports.QUANT_TEMPLATE_TOPICS.map((t) => t.id));
    const out = [];
    for (let i = 0; i < count; i++) {
        if (bag.length === 0)
            bag = (0, cognitive_js_1.shuffleArray)(exports.QUANT_TEMPLATE_TOPICS.map((t) => t.id));
        const pickedTopic = bag.pop();
        out.push(QUANT_GENERATORS[pickedTopic]());
    }
    return out;
}
