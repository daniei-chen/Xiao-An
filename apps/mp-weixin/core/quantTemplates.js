"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QUANT_TEMPLATE_TOPICS = void 0;
exports.generateQuantTemplateBatch = generateQuantTemplateBatch;
const cognitive_js_1 = require("./cognitive.js");
const math_js_1 = require("./math.js");
const quantV020Templates_js_1 = require("./quantV020Templates.js");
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
    {
        id: 'age',
        label: '年龄问题',
        formula: '两人年龄差永远不变；每过 N 年每人均长 N 岁',
        trick: '代入倍数整除特性或抓住年龄差恒定列一元方程',
    },
    {
        id: 'clock_calendar',
        label: '周期日期',
        formula: '总天数 ÷ 周期长度看余数；星期问题以 7 为周期',
        trick: '平年 365 除以 7 余 1，闰年 366 余 2；多方轮值求最小公倍数',
    },
    {
        id: 'sequence_avg',
        label: '等差平均',
        formula: '等差数列和 = 中位数 × 项数；连续奇数项和可整除项数',
        trick: '优先利用中位项乘项数，无需死记首尾项双重公式',
    },
    {
        id: 'planting_cut',
        label: '植树方阵',
        formula: '单边两端都植：棵数 = 路长 ÷ 间距 + 1；实心方阵外圈 = 4N - 4',
        trick: '爬楼梯与锯木头本质等价于段数与端点计数关系',
    },
    {
        id: 'ox_grass',
        label: '牛吃草问题',
        formula: '原有草量 Y = (牛头数 N - 草生长速度 x) × 天数 T',
        trick: '先由两组数据相减锁定每天新长草速 x，再代回求 Y',
    },
    {
        id: 'chicken_rabbit',
        label: '不定方程',
        formula: '先列总数量与总特征方程，优先看奇偶性与尾数整除',
        trick: '差量法或消元后利用系数与常数同余性质秒杀整数解',
    },
    {
        id: 'probability',
        label: '概率分步',
        formula: '分步事件概率相乘；“至少一次”反向算 1 - 全不发生概率',
        trick: '摸球/比赛先算每步独立概率或正难则反减法最快',
    },
    {
        id: 'ratio_mixture',
        label: '十字交叉',
        formula: '两组加权均值混合，交叉差之比等于对应基数（分母）之比',
        trick: '平均分/增速/男女比均直接写上下两位与总均值求差反比',
    },
    ...quantV020Templates_js_1.QUANT_V020_TOPICS,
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
        hints: params.hints,
        formula: params.formula,
        explanation: params.explanation,
    };
}
function makeEngineeringQuestion() {
    const pairs = [
        [10, 15, 6],
        [12, 24, 8],
        [15, 30, 10],
        [20, 30, 12],
        [18, 36, 12],
        [12, 36, 9],
    ];
    const [tA, tB, tBoth] = (0, math_js_1.pickRandom)(pairs);
    const k = (0, math_js_1.randInt)(2, Math.max(2, tBoth - 2));
    const remForB = ((tBoth - k) / tBoth) * tB;
    if (Number.isInteger(remForB) && remForB > 0) {
        return buildQuantChoice({
            topic: 'engineering',
            label: '工程问题',
            prompt: `一项工程，甲队单独做需要 ${tA} 天完成，乙队单独做需要 ${tB} 天完成。现两队先合作 ${k} 天，剩余工程交由乙队单独完成，乙队还需要多少天？`,
            correctLabel: `${remForB} 天`,
            distractors: [`${remForB + 2} 天`, `${Math.max(1, remForB - 2)} 天`, `${remForB + 4} 天`, `${remForB + 5} 天`],
            hints: [
                '第一步：设工程总量为两队单干时间的最小公倍数。',
                `第二步：甲每天做 1/${tA}、乙每天做 1/${tB}，合作效率为 1/${tBoth}。`,
                `第三步：扣除合作 ${k} 天完成量 ${k}/${tBoth}，用剩余工程除以乙队效率 1/${tB}。`,
            ],
            formula: '赋值工作总量为两队单干时间的最小公倍数',
            explanation: `两队合作每天完成总量的 (1/${tA} + 1/${tB}) = 1/${tBoth}，合作 ${k} 天已完成 ${k}/${tBoth}，还剩 ${tBoth - k}/${tBoth}；乙队单干效率为 1/${tB}，故乙队还需 (${tBoth - k}/${tBoth}) ÷ (1/${tB}) = ${remForB} 天。`,
        });
    }
    return buildQuantChoice({
        topic: 'engineering',
        label: '工程问题',
        prompt: `整理一批档案资料，甲单独整理需 ${tA} 小时完成，乙单独整理需 ${tB} 小时完成。两人同时合作，共需多少小时完成？`,
        correctLabel: `${tBoth} 小时`,
        distractors: [`${tBoth + 2} 小时`, `${tBoth - 2} 小时`, `${Math.round((tA + tB) / 2)} 小时`, `${tBoth + 4} 小时`],
        hints: [
            '第一步：识别多人合干工程，合作效率等于各效率之和。',
            `第二步：效率之和 = 1/${tA} + 1/${tB} = 1/${tBoth}。`,
            '第三步：用总量 1 除以合作效率和即得合作总耗时。',
        ],
        formula: '合作时间 = 1 ÷ (1/t₁ + 1/t₂)',
        explanation: `甲乙效率之和为 1/${tA} + 1/${tB} = 1/${tBoth}，因此两人合作需要 ${tBoth} 小时完工。`,
    });
}
function makeMotionQuestion() {
    if (Math.random() > 0.5) {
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
            hints: [
                '第一步：相向而行属于相遇问题，适用“路程和 = 速度和 × 时间”。',
                `第二步：求出两车速度和为 ${v1} + ${v2} = ${v1 + v2} 千米/小时。`,
                `第三步：用总距离 ${dist} 除以速度和即可得整小时结果。`,
            ],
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
        hints: [
            '第一步：同向追赶属于追及问题，先确定初始路程差与速度差。',
            `第二步：每小时缩小距离 ${vFast} - ${vSlow} = ${diff} 千米。`,
            `第三步：用初始领先距离 ${headStart} 千米除以速度差 ${diff}。`,
        ],
        formula: '追及时间 = 路程差 ÷ 速度差',
        explanation: `客车比货车每小时多走 ${vFast} - ${vSlow} = ${diff} 千米，要追上相距的 ${headStart} 千米需要 ${headStart} ÷ ${diff} = ${t} 小时。`,
    });
}
function makeProfitQuestion() {
    const cost = (0, math_js_1.pickRandom)([100, 200, 150, 250]);
    const markupPct = (0, math_js_1.pickRandom)([40, 50, 60, 80]);
    const listPrice = (cost * (100 + markupPct)) / 100;
    const discount = (0, math_js_1.pickRandom)([8, 9]);
    const sellPrice = (listPrice * discount) / 10;
    const profit = sellPrice - cost;
    return buildQuantChoice({
        topic: 'profit',
        label: '经济利润',
        prompt: `某商品进价为 ${cost} 元，按期望获得 ${markupPct}% 利润进行定价，之后打 ${discount} 折出售。该商品实际每件获利多少元？`,
        correctLabel: `${profit} 元`,
        distractors: [`${profit + 15} 元`, `${profit + 30} 元`, `${Math.max(1, profit - 12)} 元`, `${listPrice - cost} 元`],
        hints: [
            '第一步：先依据进价和加价率算出商品标价，再乘以折扣率。',
            `第二步：标价 = ${cost} × (1 + ${markupPct}%) = ${listPrice} 元，再打 ${discount} 折。`,
            `第三步：用实际售价 ${sellPrice} 元减去进价 ${cost} 元即得净利润。`,
        ],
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
    const safeA = Math.min(a, atLeastOne);
    const safeB = Math.max(atLeastOne - safeA + (0, math_js_1.randInt)(5, 18), Math.floor(total * 0.4));
    const cappedB = Math.min(safeB, atLeastOne);
    const both = cappedB + safeA - atLeastOne;
    if (both <= 0) {
        return buildQuantChoice({
            topic: 'inclusion',
            label: '容斥原理',
            prompt: `某单位 60 名员工报名兴趣班，其中 38 人报了书法，32 人报了摄影，6 人两个班都没有报，那么两个班都报的有多少人？`,
            correctLabel: '16 人',
            distractors: ['12 人', '18 人', '22 人', '10 人'],
            hints: [
                '第一步：先由“总人数 - 都不满足人数”求出至少满足一项的人数。',
                '第二步：至少报一班 = 60 - 6 = 54 人。',
                '第三步：用 38 + 32 减去 54，多加的一次恰好是两班都报人数。',
            ],
            formula: 'A + B - A∩B = 总数 - 都不满足',
            explanation: '至少报了一个班的人数为 60 - 6 = 54 人；由两集合容斥公式得两班都报的人数 = 38 + 32 - 54 = 16 人。',
        });
    }
    return buildQuantChoice({
        topic: 'inclusion',
        label: '容斥原理',
        prompt: `某班共有 ${total} 名学员参加测试，做对第一科的有 ${safeA} 人，做对第二科的有 ${cappedB} 人，两科都未做对的有 ${none} 人。两科都做对的有多少人？`,
        correctLabel: `${both} 人`,
        distractors: [`${both + 4} 人`, `${Math.max(1, both - 4)} 人`, `${both + 8} 人`, `${both + 6} 人`],
        hints: [
            '第一步：明确“A + B - 交集 = 总数 - 都不满足”。',
            `第二步：至少做对一科的人数为 ${total} - ${none} = ${atLeastOne} 人。`,
            `第三步：计算 ${safeA} + ${cappedB} - ${atLeastOne} 即得重复交集人数。`,
        ],
        formula: 'A + B - A∩B = 总人数 - 都不做对',
        explanation: `至少做对一科的人数 = ${total} - ${none} = ${atLeastOne} 人；故两科都做对的人数 = ${safeA} + ${cappedB} - ${atLeastOne} = ${both} 人。`,
    });
}
function makePermutationQuestion() {
    const presets = [
        {
            prompt: '从 5 名候选人中任选 3 名组成调研小组，共有多少种不同的选法？',
            ans: '10 种',
            distractors: ['20 种', '60 种', '15 种', '12 种'],
            hints: [
                '第一步：挑选小组成员不区分职务先后，属于无序组合 C(5,3)。',
                '第二步：利用组合性质 C(5,3) = C(5,2) 简化计算。',
                '第三步：计算 (5 × 4) ÷ 2 即得最终选法总数。',
            ],
            formula: '无序组合 C(5,3) = C(5,2) = (5×4) ÷ 2',
            explanation: '仅挑选小组成员且无职务顺序区分，使用组合数 C(5,3) = C(5,2) = 5×4÷2 = 10 种。',
        },
        {
            prompt: '将甲、乙、丙、丁 4 名志愿者排成一列，要求甲、乙两人必须相邻站位，共有多少种不同排法？',
            ans: '12 种',
            distractors: ['24 种', '6 种', '18 种', '8 种'],
            hints: [
                '第一步：要求元素“必须相邻”，优先使用捆绑法合并甲乙为 1 个整体。',
                '第二步：整体与丙、丁共 3 个单位进行全排列 A(3,3)。',
                '第三步：别忘了甲乙两人内部可以互换顺序，需再乘 A(2,2)。',
            ],
            formula: '相邻问题用捆绑法：内部全排 × 整体与余下元素全排',
            explanation: '把甲乙捆绑成 1 个整体，与丙丁共 3 个单位全排列为 A(3,3) = 6 种，甲乙内部互换有 A(2,2) = 2 种，合计 6 × 2 = 12 种。',
        },
        {
            prompt: '某密码箱的 2 位数字密码每位均为 0–9 之间的数字，若要求两位数字互不相同，共有多少种设置方法？',
            ans: '90 种',
            distractors: ['100 种', '45 种', '81 种', '72 种'],
            hints: [
                '第一步：密码每一位相互关联且分步确定，适用分步乘法原理。',
                '第二步：第一位可从 0–9 任选 10 种，第二位需排除第一位所用数字。',
                '第三步：将两步选法数 10 × 9 相乘即可。',
            ],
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
        hints: p.hints,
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
            hints: [
                '第一步：由斜边与一条直角边回忆常见勾股数组快速定出另一条直角边。',
                `第二步：斜边 ${c} 与直角边 ${a} 对应的另一条直角边为 ${b} 厘米。`,
                `第三步：直角三角形面积 = 两直角边乘积除以 2（切勿乘入斜边 ${c}）。`,
            ],
            formula: '勾股定理 a² + b² = c²；直角三角形面积 = ab ÷ 2',
            explanation: `利用常见勾股数组求出另一条直角边为 ${b} 厘米，因此面积 = ${a} × ${b} ÷ 2 = ${area} 平方厘米。`,
        });
    }
    const perim = (0, math_js_1.pickRandom)([40, 60, 80, 100]);
    const side = perim / 4;
    const maxArea = side * side;
    return buildQuantChoice({
        topic: 'geometry',
        label: '几何最值',
        prompt: `用一条总长为 ${perim} 米的围栏围成一个封闭矩形，所能围出矩形的最大面积是多少平方米？`,
        correctLabel: `${maxArea} 平方米`,
        distractors: [`${maxArea - 25} 平方米`, `${maxArea + 50} 平方米`, `${(perim / 2) * (perim / 2)} 平方米`, `${maxArea - 15} 平方米`],
        hints: [
            '第一步：周长固定的闭合矩形，遵循“均值不等式 / 正方形面积最大”原则。',
            `第二步：总周长 ${perim} 米对应正方形边长为 ${perim} ÷ 4 = ${side} 米。`,
            `第三步：计算边长平方 ${side} × ${side} 即得最大面积。`,
        ],
        formula: '平面矩形周长一定时，长等于宽（即正方形）面积最大',
        explanation: `矩形周长 ${perim} 米，长=宽=${side} 米时面积取得最大值 ${side} × ${side} = ${maxArea} 平方米。`,
    });
}
function makeExtremumQuestion() {
    const red = (0, math_js_1.randInt)(6, 10);
    const blue = (0, math_js_1.randInt)(5, 9);
    const green = (0, math_js_1.randInt)(4, 8);
    const targetSame = (0, math_js_1.pickRandom)([4, 5]);
    const worst = Math.min(red, targetSame - 1) +
        Math.min(blue, targetSame - 1) +
        Math.min(green, targetSame - 1);
    const ans = worst + 1;
    return buildQuantChoice({
        topic: 'extremum',
        label: '最不利构造',
        prompt: `袋子里混装着红球 ${red} 个、蓝球 ${blue} 个和绿球 ${green} 个（大小手感一致）。至少一次摸出多少个球，才能保证一定有 ${targetSame} 个球颜色相同？`,
        correctLabel: `${ans} 个`,
        distractors: [`${ans - 1} 个`, `${ans + targetSame - 1} 个`, `${targetSame * 3} 个`, `${ans + 2} 个`],
        hints: [
            '第一步：看到“至少……才能保证……相同”，立即使用“最倒霉情况 + 1”。',
            `第二步：每种颜色最多各摸 ${targetSame - 1} 个（共 ${worst} 个）仍未达标。`,
            `第三步：在最倒霉总数 ${worst} 基础上加 1 即为必然达标数。`,
        ],
        formula: '最不利情况总数 + 1 = 每种颜色先各取 (N - 1) 个 + 1',
        explanation: `最倒霉情况是每种颜色都摸到 ${targetSame - 1} 个，此时已摸 ${worst} 个球；再多摸 1 个无论什么颜色必能凑成 ${targetSame} 个同色，共需 ${worst} + 1 = ${ans} 个。`,
    });
}
function makeConcentrationQuestion() {
    const w1 = (0, math_js_1.pickRandom)([100, 150, 200, 300]);
    const c1 = (0, math_js_1.pickRandom)([10, 15, 20, 25]);
    const solute = (w1 * c1) / 100;
    const targetC = (0, math_js_1.pickRandom)([5, 10].filter((c) => c < c1));
    const finalW = (solute * 100) / targetC;
    const addedWater = finalW - w1;
    return buildQuantChoice({
        topic: 'concentration',
        label: '溶液浓度',
        prompt: `现有浓度为 ${c1}% 的盐水 ${w1} 克，向其中加入多少克清水，才能使盐水浓度稀释至 ${targetC}%？`,
        correctLabel: `${addedWater} 克`,
        distractors: [`${addedWater + 50} 克`, `${Math.max(20, addedWater - 40)} 克`, `${finalW} 克`, `${addedWater + 100} 克`],
        hints: [
            '第一步：加水稀释全过程中，核心不变量是“纯溶质（盐）的质量”。',
            `第二步：纯盐质量 = ${w1} × ${c1}% = ${solute} 克，对应稀释后总重 = ${solute} ÷ ${targetC}% = ${finalW} 克。`,
            `第三步：别误选稀释后总重，记得用总重 ${finalW} 克减去原溶液 ${w1} 克才是加水量。`,
        ],
        formula: '稀释前后溶质质量不变：原溶液×原浓度 = (原溶液+加水)×目标浓度',
        explanation: `原有纯盐（溶质）= ${w1} × ${c1}% = ${solute} 克；稀释后溶液总重需为 ${solute} ÷ ${targetC}% = ${finalW} 克，因此需加水 ${finalW} - ${w1} = ${addedWater} 克。`,
    });
}
function makeAgeQuestion() {
    const k = (0, math_js_1.pickRandom)([2, 3, 4]);
    const baseYearsAgo = (0, math_js_1.randInt)(4, 9);
    const childNow = baseYearsAgo + (0, math_js_1.pickRandom)([6, 8, 10]);
    const childThen = childNow - baseYearsAgo;
    const parentThen = childThen * k;
    const parentNow = parentThen + baseYearsAgo;
    return buildQuantChoice({
        topic: 'age',
        label: '年龄问题',
        prompt: `今年父亲 ${parentNow} 岁，孩子 ${childNow} 岁。多少年前，父亲的年龄恰好是孩子年龄的 ${k} 倍？`,
        correctLabel: `${baseYearsAgo} 年前`,
        distractors: [`${baseYearsAgo + 2} 年前`, `${Math.max(1, baseYearsAgo - 2)} 年前`, `${baseYearsAgo + 4} 年前`],
        hints: [
            '第一步：两人同增同减，父子年龄差始终保持不变。',
            `第二步：父子年龄差为 ${parentNow - childNow} 岁；当父亲为孩子 ${k} 倍时，年龄差等于孩子当时年龄的 ${k - 1} 倍。`,
            `第三步：求出彼时孩子年龄后，用今年年龄 ${childNow} 减去彼时年龄即可。`,
        ],
        formula: '年龄差恒定 = (倍数 - 1) × 彼时较小数',
        explanation: `父子年龄差恒为 ${parentNow} - ${childNow} = ${parentNow - childNow} 岁；${k} 倍关系时孩子当时为 (${parentNow - childNow}) ÷ (${k} - 1) = ${childThen} 岁，故在 ${childNow} - ${childThen} = ${baseYearsAgo} 年前。`,
    });
}
function makeClockCalendarQuestion() {
    const cycleA = (0, math_js_1.pickRandom)([3, 4, 5]);
    const cycleB = (0, math_js_1.pickRandom)([4, 6, 7].filter((x) => x !== cycleA));
    const lcm = (cycleA * cycleB) / (cycleA % 2 === 0 && cycleB % 2 === 0 ? 2 : 1);
    const extraDays = lcm % 7;
    const weekdays = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];
    const startIdx = (0, math_js_1.randInt)(0, 4);
    const ansDay = weekdays[(startIdx + extraDays) % 7];
    return buildQuantChoice({
        topic: 'clock_calendar',
        label: '周期日期',
        prompt: `甲每 ${cycleA} 天值一次夜班，乙每 ${cycleB} 天值一次夜班。某次两人在 ${weekdays[startIdx]} 共同值班，那么下一次两人同一天值班是星期几？`,
        correctLabel: ansDay,
        distractors: weekdays.filter((d) => d !== ansDay).slice(0, 4),
        hints: [
            '第一步：多人周期重合问题，先求两人值班间隔天数的最小公倍数。',
            `第二步：${cycleA} 与 ${cycleB} 的最小公倍数为 ${lcm} 天。`,
            `第三步：用间隔天数 ${lcm} 除以 7 取余数（余 ${extraDays} 天），从 ${weekdays[startIdx]} 往后顺推即可。`,
        ],
        formula: '下次重合间隔 = 最小公倍数；星期偏移 = 间隔天数 mod 7',
        explanation: `间隔周期为 lcm(${cycleA}, ${cycleB}) = ${lcm} 天；${lcm} ÷ 7 余 ${extraDays} 天，从 ${weekdays[startIdx]} 顺延 ${extraDays} 天恰为 ${ansDay}。`,
    });
}
function makeSequenceAvgQuestion() {
    const n = (0, math_js_1.pickRandom)([5, 7, 9]);
    const mid = (0, math_js_1.randInt)(12, 28);
    const step = (0, math_js_1.pickRandom)([2, 3, 4]);
    const total = n * mid;
    const maxTerm = mid + ((n - 1) / 2) * step;
    return buildQuantChoice({
        topic: 'sequence_avg',
        label: '等差平均',
        prompt: `有 ${n} 个连续递增的公差为 ${step} 的正整数，它们的总和等于 ${total}，其中最大的一项数值是多少？`,
        correctLabel: String(maxTerm),
        distractors: [String(mid), String(maxTerm + step), String(Math.max(1, maxTerm - step)), String(maxTerm + step * 2)],
        hints: [
            '第一步：奇数项等差数列之和 = 中间项 × 项数。',
            `第二步：中位数（第 ${(n + 1) / 2} 项）= ${total} ÷ ${n} = ${mid}。`,
            `第三步：最大项在中位数基础上再增加 ${(n - 1) / 2} 个公差 ${step}。`,
        ],
        formula: '奇数项等差数列：总和 = 项数 × 中位项；末项 = 中位项 + ((n-1)/2) × 公差',
        explanation: `中间项等于平均数 ${total} ÷ ${n} = ${mid}；从中间项往后还有 ${(n - 1) / 2} 项，因此最大项 = ${mid} + ${(n - 1) / 2} × ${step} = ${maxTerm}。`,
    });
}
function makePlantingCutQuestion() {
    const gap = (0, math_js_1.pickRandom)([4, 5, 6, 8]);
    const segs = (0, math_js_1.randInt)(8, 16);
    const roadLen = gap * segs;
    const trees = (segs + 1) * 2;
    return buildQuantChoice({
        topic: 'planting_cut',
        label: '植树方阵',
        prompt: `一条笔直的街道全长 ${roadLen} 米，计划在街道「两侧」每隔 ${gap} 米种一棵树（两端端点都要种植），共需准备多少棵树苗？`,
        correctLabel: `${trees} 棵`,
        distractors: [`${segs + 1} 棵`, `${segs * 2} 棵`, `${(segs - 1) * 2} 棵`, `${trees + 2} 棵`],
        hints: [
            '第一步：看清两个关键字：“两端都种”需 +1，且题干明确写“两侧”要乘 2。',
            `第二步：单侧分段数 = ${roadLen} ÷ ${gap} = ${segs} 段，单侧棵数 = ${segs} + 1 = ${segs + 1} 棵。`,
            `第三步：将单侧棵数 ${segs + 1} 乘以 2，即为两侧总需树苗数。`,
        ],
        formula: '两侧两端植树总棵数 = 2 × (路长 ÷ 间距 + 1)',
        explanation: `单侧共需 ${roadLen} ÷ ${gap} + 1 = ${segs + 1} 棵；题干要求在街道两侧种植，所以总计 ${segs + 1} × 2 = ${trees} 棵。`,
    });
}
function makeOxGrassQuestion() {
    const grow = (0, math_js_1.pickRandom)([2, 3, 4]);
    const initGrass = (0, math_js_1.pickRandom)([60, 72, 84, 96]);
    const d1 = (0, math_js_1.pickRandom)([6, 8]);
    const d2 = (0, math_js_1.pickRandom)([4, 3]);
    const n1 = Math.round(initGrass / d1 + grow);
    const n2 = Math.round(initGrass / d2 + grow);
    const targetOx = Math.round(initGrass / 12 + grow);
    const targetDays = initGrass / (targetOx - grow);
    // Deterministic guaranteed exact pair
    const scenarios = [
        { n1: 12, d1: 10, n2: 16, d2: 6, askN: 10, ansD: 15, x: 6, y: 60 },
        { n1: 10, d1: 20, n2: 15, d2: 10, askN: 25, ansD: 5, x: 5, y: 100 },
        { n1: 18, d1: 6, n2: 14, d2: 10, askN: 12, ansD: 15, x: 8, y: 60 },
    ];
    const sc = (targetDays && n1 !== n2 && Number.isInteger(targetDays)) ? (0, math_js_1.pickRandom)(scenarios) : (0, math_js_1.pickRandom)(scenarios);
    return buildQuantChoice({
        topic: 'ox_grass',
        label: '牛吃草问题',
        prompt: `一片牧场每天均匀长出新草。若放 ${sc.n1} 头牛可吃 ${sc.d1} 天，放 ${sc.n2} 头牛可吃 ${sc.d2} 天，那么放 ${sc.askN} 头牛可以吃多少天？`,
        correctLabel: `${sc.ansD} 天`,
        distractors: [`${sc.ansD + 3} 天`, `${Math.max(2, sc.ansD - 3)} 天`, `${sc.ansD + 6} 天`, `${sc.ansD + 5} 天`],
        hints: [
            '第一步：列核心模型 Y = (N - x) × T，其中 Y 为原有草量，x 为每日新草速。',
            `第二步：x = (${sc.n1}×${sc.d1} - ${sc.n2}×${sc.d2}) ÷ (${sc.d1} - ${sc.d2}) = ${sc.x}，进而得 Y = ${sc.y}。`,
            `第三步：代入天数列式 T = Y ÷ (${sc.askN} - x) = ${sc.y} ÷ (${sc.askN} - ${sc.x})。`,
        ],
        formula: '草速 x = (N₁T₁ - N₂T₂) ÷ (T₁ - T₂)；原草 Y = (N₁ - x) × T₁',
        explanation: `每天长草量 x = (${sc.n1}×${sc.d1} - ${sc.n2}×${sc.d2}) ÷ (${sc.d1} - ${sc.d2}) = ${sc.x} 份；原有草 Y = (${sc.n1} - ${sc.x}) × ${sc.d1} = ${sc.y} 份；${sc.askN} 头牛可吃 ${sc.y} ÷ (${sc.askN} - ${sc.x}) = ${sc.ansD} 天。`,
    });
}
function makeChickenRabbitQuestion() {
    const big = (0, math_js_1.randInt)(3, 8);
    const small = (0, math_js_1.randInt)(3, 8);
    const wBig = (0, math_js_1.pickRandom)([7, 9]);
    const wSmall = (0, math_js_1.pickRandom)([4, 6]);
    const totalSum = big * wBig + small * wSmall;
    return buildQuantChoice({
        topic: 'chicken_rabbit',
        label: '不定方程',
        prompt: `某采购单共有大号文件夹（单价 ${wBig} 元）与小号文件夹（单价 ${wSmall} 元）各若干个，总价恰好为 ${totalSum} 元。已知小号文件夹共买了 ${small} 个，那么大号文件夹买了几个？`,
        correctLabel: `${big} 个`,
        distractors: [`${big + 2} 个`, `${Math.max(1, big - 2)} 个`, `${big + 3} 个`, `${big + 4} 个`],
        hints: [
            '第一步：列不定方程或已知一项金额后直接反推另一项总金额。',
            `第二步：小号金额 = ${small} × ${wSmall} = ${small * wSmall} 元，剩余全部购买大号。`,
            `第三步：用 (${totalSum} - ${small * wSmall}) 除以单价 ${wBig} 即得大号数量。`,
        ],
        formula: 'aX + bY = 总和；已知一方数量或利用奇偶性、整除特性求解',
        explanation: `大号总价 = ${totalSum} - ${small} × ${wSmall} = ${big * wBig} 元，故大号文件夹共买了 ${big * wBig} ÷ ${wBig} = ${big} 个。`,
    });
}
function makeProbabilityQuestion() {
    const presets = [
        {
            prompt: '盒中有 4 个红球和 2 个白球（质地相同），从中一次随机摸出 2 个球，摸到 2 个都是红球的概率是多少？',
            ans: '2/5',
            distractors: ['1/5', '1/3', '3/5', '4/9'],
            hints: [
                '第一步：先求总摸法 C(6,2)，再求全部摸出红球的有利情况 C(4,2)。',
                '第二步：总选法 = (6×5)÷2 = 15 种，全是红球 = (4×3)÷2 = 6 种。',
                '第三步：计算 6 ÷ 15 并约分即可。',
            ],
            formula: '古典概型 P = 满足情况数 ÷ 总情况数',
            explanation: '总选法 C(6,2) = 15 种，全是红球 C(4,2) = 6 种，因此概率 = 6/15 = 2/5。',
        },
        {
            prompt: '某选手参加两轮独立考核，每轮通过的概率均为 0.8，那么他「至少有一轮通过」的概率是多少？',
            ans: '0.96',
            distractors: ['0.64', '0.84', '0.92', '0.80'],
            hints: [
                '第一步：遇到“至少有一轮”，首选逆向思维：1 - 两轮全都不通过。',
                '第二步：单轮未通过概率 = 1 - 0.8 = 0.2，两轮均未通过 = 0.2 × 0.2 = 0.04。',
                '第三步：用 1 减去 0.04 即得至少通过一轮的概率。',
            ],
            formula: '正难则反：P(至少一次) = 1 - P(一次都不)',
            explanation: '两轮都不通过的概率为 (1 - 0.8)² = 0.04，所以至少一轮通过的概率 = 1 - 0.04 = 0.96。',
        },
    ];
    const p = (0, math_js_1.pickRandom)(presets);
    return buildQuantChoice({
        topic: 'probability',
        label: '概率分步',
        prompt: p.prompt,
        correctLabel: p.ans,
        distractors: p.distractors,
        hints: p.hints,
        formula: p.formula,
        explanation: p.explanation,
    });
}
function makeRatioMixtureQuestion() {
    const highRate = 18;
    const lowRate = 10;
    const avgRate = (0, math_js_1.pickRandom)([12, 14, 15, 16]);
    const diffLow = avgRate - lowRate;
    const diffHigh = highRate - avgRate;
    const totalBase = 100;
    const highCount = Math.round((diffLow / (diffLow + diffHigh)) * 120);
    // Pick exact clean sets for integer counts
    const cleanSets = [
        { high: 20, low: 10, avg: 14, ratioLabel: '2 ∶ 3' }, // (14-10):(20-14)=4:6=2:3
        { high: 24, low: 12, avg: 16, ratioLabel: '1 ∶ 2' }, // (16-12):(24-16)=4:8=1:2
        { high: 18, low: 10, avg: 15, ratioLabel: '5 ∶ 3' }, // (15-10):(18-15)=5:3
    ];
    const sc = highCount > 0 && totalBase > 0 ? (0, math_js_1.pickRandom)(cleanSets) : (0, math_js_1.pickRandom)(cleanSets);
    return buildQuantChoice({
        topic: 'ratio_mixture',
        label: '十字交叉',
        prompt: `某部门男生平均效率分值为 ${sc.high} 分，女生平均分值为 ${sc.low} 分，全员总平均分为 ${sc.avg} 分。请问该部门男女生人数之比（男 ∶ 女）为多少？`,
        correctLabel: sc.ratioLabel,
        distractors: ['3 ∶ 4', '3 ∶ 2', '2 ∶ 1', '1 ∶ 3', '4 ∶ 5'].filter((r) => r !== sc.ratioLabel),
        hints: [
            '第一步：男女平均分加权混合得总平均分，直接采用十字交叉法求分母（人数）比。',
            `第二步：男生对应交叉差为 |总均 - 女均| = ${sc.avg} - ${sc.low} = ${sc.avg - sc.low}，女生对应交叉差为 ${sc.high} - ${sc.avg} = ${sc.high - sc.avg}。`,
            '第三步：将两个交叉差写成比值并化简成最简整数比。',
        ],
        formula: '人数比 男∶女 = (总均 - 女均) ∶ (男均 - 总均)',
        explanation: `由十字交叉法得男女生人数之比 = (${sc.avg} - ${sc.low}) ∶ (${sc.high} - ${sc.avg}) = ${sc.avg - sc.low} ∶ ${sc.high - sc.avg} = ${sc.ratioLabel}。`,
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
    age: makeAgeQuestion,
    clock_calendar: makeClockCalendarQuestion,
    sequence_avg: makeSequenceAvgQuestion,
    planting_cut: makePlantingCutQuestion,
    ox_grass: makeOxGrassQuestion,
    chicken_rabbit: makeChickenRabbitQuestion,
    probability: makeProbabilityQuestion,
    ratio_mixture: makeRatioMixtureQuestion,
    age_multi: () => (0, quantV020Templates_js_1.buildQuantV020Question)('age_multi', (p) => buildQuantChoice({ ...p })),
    clock_degree: () => (0, quantV020Templates_js_1.buildQuantV020Question)('clock_degree', (p) => buildQuantChoice({ ...p })),
    cube_paint_cut: () => (0, quantV020Templates_js_1.buildQuantV020Question)('cube_paint_cut', (p) => buildQuantChoice({ ...p })),
    solution_evaporate: () => (0, quantV020Templates_js_1.buildQuantV020Question)('solution_evaporate', (p) => buildQuantChoice({ ...p })),
    train_stream: () => (0, quantV020Templates_js_1.buildQuantV020Question)('train_stream', (p) => buildQuantChoice({ ...p })),
    empty_bottle: () => (0, quantV020Templates_js_1.buildQuantV020Question)('empty_bottle', (p) => buildQuantChoice({ ...p })),
    tournament_draw: () => (0, quantV020Templates_js_1.buildQuantV020Question)('tournament_draw', (p) => buildQuantChoice({ ...p })),
    sequence_construct: () => (0, quantV020Templates_js_1.buildQuantV020Question)('sequence_construct', (p) => buildQuantChoice({ ...p })),
    solution_mix: () => (0, quantV020Templates_js_1.buildQuantV020Question)('solution_mix', (p) => buildQuantChoice({ ...p })),
    linear_opt: () => (0, quantV020Templates_js_1.buildQuantV020Question)('linear_opt', (p) => buildQuantChoice({ ...p })),
    boat_roundtrip: () => (0, quantV020Templates_js_1.buildQuantV020Question)('boat_roundtrip', (p) => buildQuantChoice({ ...p })),
    ring_track: () => (0, quantV020Templates_js_1.buildQuantV020Question)('ring_track', (p) => buildQuantChoice({ ...p })),
    reverse_prob: () => (0, quantV020Templates_js_1.buildQuantV020Question)('reverse_prob', (p) => buildQuantChoice({ ...p })),
    geom_scale: () => (0, quantV020Templates_js_1.buildQuantV020Question)('geom_scale', (p) => buildQuantChoice({ ...p })),
    indefinite_eq: () => (0, quantV020Templates_js_1.buildQuantV020Question)('indefinite_eq', (p) => buildQuantChoice({ ...p })),
    matrix_square: () => (0, quantV020Templates_js_1.buildQuantV020Question)('matrix_square', (p) => buildQuantChoice({ ...p })),
    weekday_year: () => (0, quantV020Templates_js_1.buildQuantV020Question)('weekday_year', (p) => buildQuantChoice({ ...p })),
    drawer_worst: () => (0, quantV020Templates_js_1.buildQuantV020Question)('drawer_worst', (p) => buildQuantChoice({ ...p })),
    harmonic_avg: () => (0, quantV020Templates_js_1.buildQuantV020Question)('harmonic_avg', (p) => buildQuantChoice({ ...p })),
    piecewise_fee: () => (0, quantV020Templates_js_1.buildQuantV020Question)('piecewise_fee', (p) => buildQuantChoice({ ...p })),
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
