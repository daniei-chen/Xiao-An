"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BASIC_CALC_TYPES = exports.DEFAULT_CUSTOM_CALC = void 0;
exports.randInt = randInt;
exports.pickRandom = pickRandom;
exports.roundTo = roundTo;
exports.uid = uid;
exports.getPaceThresholds = getPaceThresholds;
exports.evaluatePace = evaluatePace;
exports.generateCustomCalcQuestion = generateCustomCalcQuestion;
exports.generateBasicQuestion = generateBasicQuestion;
exports.generateBasicBatch = generateBasicBatch;
exports.formatQuestionsForExport = formatQuestionsForExport;
exports.gradeAnswer = gradeAnswer;
function randInt(min, max) {
    const lo = Math.min(min, max);
    const hi = Math.max(min, max);
    return Math.floor(Math.random() * (hi - lo + 1)) + lo;
}
function pickRandom(items) {
    return items[Math.floor(Math.random() * items.length)];
}
function roundTo(num, decimals = 2) {
    const factor = Math.pow(10, decimals);
    return Math.round((num + Number.EPSILON) * factor) / factor;
}
function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
function randByDigits(digits) {
    if (digits === 1)
        return randInt(2, 9);
    if (digits === 2)
        return randInt(11, 99);
    if (digits === 3)
        return randInt(105, 998);
    return randInt(1024, 9989);
}
exports.DEFAULT_CUSTOM_CALC = {
    mode: 'standard',
    firstDigits: 2,
    ops: ['+'],
    secondMode: 'digits',
    secondDigits: 2,
    fixedSecond: 15,
    rangeMin: 10,
    rangeMax: 99,
    baseMode: 'range',
    baseMin: 11,
    baseMax: 29,
    baseDigits: 2,
    powerTypes: ['square'],
};
exports.BASIC_CALC_TYPES = [
    { id: 'two_add_sub', label: '两位数加减', desc: '两位数心算加减' },
    { id: 'make_hundred', label: '凑整百练习', desc: '补数凑百瞬时反应' },
    { id: 'three_add', label: '三位数加法', desc: '三位数高位叠加' },
    { id: 'three_sub', label: '三位数减法', desc: '三位数补数减法' },
    { id: 'three_add_sub', label: '三位数加减', desc: '三位数加减混合' },
    { id: 'multi_add', label: '多数相加', desc: '4组两位数连续求和' },
    { id: 'mixed_add_sub', label: '混合加减', desc: '三项连加连减' },
    { id: 'two_mul_one', label: '两位数乘一位数', desc: '心算乘法基本功' },
    { id: 'three_mul_one', label: '三位数乘一位数', desc: '高位展开快速乘' },
    { id: 'two_mul_11', label: '两位数乘11', desc: '两边一拉中间相加' },
    { id: 'two_mul_15', label: '两位数乘15', desc: '加半添零速算法' },
    { id: 'two_mul_two', label: '两位数乘两位数', desc: '拆分与交叉速算' },
    { id: 'three_div_one', label: '三位数除一位数', desc: '首位试商直除' },
    { id: 'three_div_two', label: '三位数除两位数', desc: '标准截位直除' },
    { id: 'mul_est', label: '乘法估算', desc: '有效数字放缩估算' },
    { id: 'five_div_three', label: '五位数除三位数', desc: '数资核心截三位直除' },
    { id: 'three_div_four', label: '三位数除四位数', desc: '比重百分数直除' },
    { id: 'custom', label: '自定义', desc: '标准运算 / 幂运算定制' },
];
function getPaceThresholds(count) {
    const scale = Math.max(1, count) / 10;
    return {
        excellent: Math.round(60 * scale),
        good: Math.round(75 * scale),
        pass: Math.round(90 * scale),
    };
}
function evaluatePace(durationMs, count) {
    const seconds = durationMs / 1000;
    const t = getPaceThresholds(count);
    if (seconds <= t.excellent)
        return '优秀';
    if (seconds <= t.good)
        return '良好';
    if (seconds <= t.pass)
        return '合格';
    return '需提速';
}
function generateCustomCalcQuestion(cfg) {
    if (cfg.mode === 'power') {
        const types = cfg.powerTypes.length > 0 ? cfg.powerTypes : ['square'];
        const kind = pickRandom(types);
        const base = cfg.baseMode === 'digits'
            ? cfg.baseDigits === 1
                ? randInt(2, 9)
                : randInt(11, kind === 'cube' ? 19 : 39)
            : randInt(Math.max(1, cfg.baseMin || 2), Math.max(2, cfg.baseMax || 25));
        const ans = kind === 'square' ? base * base : base * base * base;
        return {
            id: uid('bc'),
            category: 'basic_calc',
            subType: 'custom_power',
            subTypeLabel: kind === 'square' ? '自定义·平方' : '自定义·立方',
            prompt: kind === 'square' ? `${base}² =` : `${base}³ =`,
            answerType: 'numeric',
            expectedValue: ans,
            tolerancePercent: 0,
            formula: kind === 'square' ? '熟记高频平方数' : '熟记高频立方数',
            explanation: `${base}${kind === 'square' ? '²' : '³'} = ${ans}`,
        };
    }
    const ops = cfg.ops.length > 0 ? cfg.ops : ['+'];
    const op = pickRandom(ops);
    const a = randByDigits(cfg.firstDigits);
    let b;
    if (cfg.secondMode === 'fixed') {
        b = Math.max(1, Math.round(cfg.fixedSecond || 11));
    }
    else if (cfg.secondMode === 'range') {
        b = randInt(Math.max(1, cfg.rangeMin || 1), Math.max(2, cfg.rangeMax || 99));
    }
    else {
        b = randByDigits(cfg.secondDigits);
    }
    if (op === '+') {
        return {
            id: uid('bc'),
            category: 'basic_calc',
            subType: 'custom',
            subTypeLabel: '自定义运算',
            prompt: `${a} + ${b} =`,
            answerType: 'numeric',
            expectedValue: a + b,
            tolerancePercent: 0,
            formula: '自定义加法运算',
            explanation: `${a} + ${b} = ${a + b}`,
        };
    }
    if (op === '-') {
        return {
            id: uid('bc'),
            category: 'basic_calc',
            subType: 'custom',
            subTypeLabel: '自定义运算',
            prompt: `${a} - ${b} =`,
            answerType: 'numeric',
            expectedValue: a - b,
            tolerancePercent: 0,
            allowNegative: a < b,
            formula: '自定义减法运算',
            explanation: `${a} - ${b} = ${a - b}`,
        };
    }
    if (op === '×') {
        const useTol = a >= 100 && b >= 100 ? 3 : 0;
        return {
            id: uid('bc'),
            category: 'basic_calc',
            subType: 'custom',
            subTypeLabel: '自定义运算',
            prompt: `${a} × ${b} =`,
            subPrompt: useTol ? `允许误差 ±${useTol}%` : undefined,
            answerType: 'numeric',
            expectedValue: a * b,
            tolerancePercent: useTol,
            formula: '自定义乘法运算',
            explanation: `${a} × ${b} = ${a * b}`,
        };
    }
    const exact = roundTo(a / b, 2);
    return {
        id: uid('bc'),
        category: 'basic_calc',
        subType: 'custom',
        subTypeLabel: '自定义运算',
        prompt: `${a}/${b}=`,
        subPrompt: '允许误差 ±3%（保留 1~2 位小数）',
        answerType: 'numeric',
        expectedValue: exact,
        tolerancePercent: 3,
        formula: '自定义直除运算',
        explanation: `${a} ÷ ${b} ≈ ${exact}`,
    };
}
function generateBasicQuestion(type = 'two_add_sub', difficulty = 'medium', customConfig) {
    if (type === 'custom') {
        return generateCustomCalcQuestion(customConfig ?? exports.DEFAULT_CUSTOM_CALC);
    }
    const pool = [
        'two_add_sub',
        'make_hundred',
        'three_add',
        'three_sub',
        'three_add_sub',
        'multi_add',
        'mixed_add_sub',
        'two_mul_one',
        'three_mul_one',
        'two_mul_11',
        'two_mul_15',
        'two_mul_two',
        'three_div_one',
        'three_div_two',
        'mul_est',
        'five_div_three',
        'three_div_four',
    ];
    const actual = type === 'random' ? pickRandom(pool) : type;
    switch (actual) {
        case 'two_add_sub': {
            const a = randInt(12, 98);
            const b = randInt(11, 97);
            const isAdd = Math.random() < 0.5;
            const ans = isAdd ? a + b : a - b;
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: actual,
                subTypeLabel: '两位数加减',
                prompt: `${a} ${isAdd ? '+' : '-'} ${b} =`,
                answerType: 'numeric',
                expectedValue: ans,
                tolerancePercent: 0,
                allowNegative: ans < 0,
                formula: '高位先行或凑整口算',
                explanation: `${a} ${isAdd ? '+' : '-'} ${b} = ${ans}`,
            };
        }
        case 'make_hundred': {
            const n = randInt(11, 89);
            const target = difficulty === 'hard' ? pickRandom([200, 300, 500, 1000]) : 100;
            const shown = target === 100 ? n : randInt(11, target - 11);
            const ans = target - shown;
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: actual,
                subTypeLabel: '凑整百练习',
                prompt: `${shown} + ? = ${target}`,
                subPrompt: `快速填入补数使和等于 ${target}`,
                answerType: 'numeric',
                expectedValue: ans,
                tolerancePercent: 0,
                formula: '高位凑 9，末位凑 10',
                explanation: `${target} - ${shown} = ${ans}`,
            };
        }
        case 'three_add': {
            const a = randInt(115, 988);
            const b = randInt(112, 986);
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: actual,
                subTypeLabel: '三位数加法',
                prompt: `${a} + ${b} =`,
                answerType: 'numeric',
                expectedValue: a + b,
                tolerancePercent: 0,
                formula: '百位十位个位分段叠加',
                explanation: `${a} + ${b} = ${a + b}`,
            };
        }
        case 'three_sub': {
            let a = randInt(180, 989);
            let b = randInt(112, 920);
            if (a < b && difficulty === 'easy')
                [a, b] = [b, a];
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: actual,
                subTypeLabel: '三位数减法',
                prompt: `${a} - ${b} =`,
                answerType: 'numeric',
                expectedValue: a - b,
                tolerancePercent: 0,
                allowNegative: a < b,
                formula: '分段减或凑整百补差法',
                explanation: `${a} - ${b} = ${a - b}`,
            };
        }
        case 'three_add_sub': {
            const isAdd = Math.random() < 0.5;
            const a = randInt(125, 985);
            const b = randInt(115, 965);
            const ans = isAdd ? a + b : a - b;
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: actual,
                subTypeLabel: '三位数加减',
                prompt: `${a} ${isAdd ? '+' : '-'} ${b} =`,
                answerType: 'numeric',
                expectedValue: ans,
                tolerancePercent: 0,
                allowNegative: ans < 0,
                formula: '高位对齐或整百凑整',
                explanation: `${a} ${isAdd ? '+' : '-'} ${b} = ${ans}`,
            };
        }
        case 'multi_add': {
            const count = difficulty === 'hard' ? 5 : 4;
            const nums = Array.from({ length: count }, () => randInt(18, 96));
            const ans = nums.reduce((s, x) => s + x, 0);
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: actual,
                subTypeLabel: '多数相加',
                prompt: `${nums.join(' + ')} =`,
                answerType: 'numeric',
                expectedValue: ans,
                tolerancePercent: 0,
                formula: '先凑整十或十位个位分别汇总',
                explanation: `${nums.join(' + ')} = ${ans}`,
            };
        }
        case 'mixed_add_sub': {
            const a = randInt(180, 790);
            const b = randInt(85, 450);
            const c = randInt(75, 420);
            const ans = a - b + c;
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: actual,
                subTypeLabel: '混合加减',
                prompt: `${a} - ${b} + ${c} =`,
                answerType: 'numeric',
                expectedValue: ans,
                tolerancePercent: 0,
                allowNegative: ans < 0,
                formula: '优先合并易凑整两项再加减',
                explanation: `${a} - ${b} + ${c} = ${ans}`,
            };
        }
        case 'two_mul_one': {
            const a = randInt(13, 98);
            const b = randInt(3, 9);
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: actual,
                subTypeLabel: '两位数乘一位数',
                prompt: `${a} × ${b} =`,
                answerType: 'numeric',
                expectedValue: a * b,
                tolerancePercent: 0,
                formula: '十位先乘再加个位乘积',
                explanation: `${a} × ${b} = ${a * b}`,
            };
        }
        case 'three_mul_one': {
            const a = randInt(114, 987);
            const b = randInt(3, 9);
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: actual,
                subTypeLabel: '三位数乘一位数',
                prompt: `${a} × ${b} =`,
                answerType: 'numeric',
                expectedValue: a * b,
                tolerancePercent: 0,
                formula: '百位、十位、个位依次高位累加',
                explanation: `${a} × ${b} = ${a * b}`,
            };
        }
        case 'two_mul_11': {
            const a = randInt(13, 98);
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: actual,
                subTypeLabel: '两位数乘11',
                prompt: `${a} × 11 =`,
                answerType: 'numeric',
                expectedValue: a * 11,
                tolerancePercent: 0,
                formula: '两边一拉，中间相加（满十进一）',
                explanation: `${a} × 11 = ${a * 11}`,
            };
        }
        case 'two_mul_15': {
            const a = randInt(12, 98);
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: actual,
                subTypeLabel: '两位数乘15',
                prompt: `${a} × 15 =`,
                answerType: 'numeric',
                expectedValue: a * 15,
                tolerancePercent: 0,
                formula: '原数加自身一半再乘 10（a×15 = (a + a/2)×10）',
                explanation: `(${a} + ${a / 2}) × 10 = ${a * 15}`,
            };
        }
        case 'two_mul_two': {
            const a = randInt(14, 97);
            const b = randInt(13, 96);
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: actual,
                subTypeLabel: '两位数乘两位数',
                prompt: `${a} × ${b} =`,
                answerType: 'numeric',
                expectedValue: a * b,
                tolerancePercent: 0,
                formula: '拆分乘数或交叉相乘',
                explanation: `${a} × ${b} = ${a * b}`,
            };
        }
        case 'three_div_one': {
            const a = randInt(124, 989);
            const b = randInt(3, 9);
            const ans = roundTo(a / b, 1);
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: actual,
                subTypeLabel: '三位数除一位数',
                prompt: `${a}/${b}=`,
                subPrompt: '允许误差 ±2%（保留 1 位小数）',
                answerType: 'numeric',
                expectedValue: ans,
                tolerancePercent: 2,
                formula: '高位直除留一位小数',
                explanation: `${a} ÷ ${b} ≈ ${ans}`,
            };
        }
        case 'three_div_two': {
            const a = randInt(210, 995);
            const b = randInt(13, 96);
            const ans = roundTo(a / b, 2);
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: actual,
                subTypeLabel: '三位数除两位数',
                prompt: `${a}/${b}=`,
                subPrompt: '允许误差 ±3%（保留 1~2 位小数）',
                answerType: 'numeric',
                expectedValue: ans,
                tolerancePercent: 3,
                formula: '首位试商，必要时截两位直除',
                explanation: `${a} ÷ ${b} ≈ ${ans}`,
            };
        }
        case 'mul_est': {
            const a = randInt(125, 965);
            const b = randInt(118, 895);
            const exact = a * b;
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: actual,
                subTypeLabel: '乘法估算',
                prompt: `${a} × ${b} ≈`,
                subPrompt: '允许误差 ±3%（保留有效数字放缩）',
                answerType: 'numeric',
                expectedValue: exact,
                tolerancePercent: 3,
                formula: '有效数字取前两位，一进一舍相乘补零',
                explanation: `精确值 ${exact}（±3% 内即算正确）`,
            };
        }
        case 'five_div_three': {
            const a = randInt(12500, 98600);
            const b = randInt(118, 968);
            const ans = roundTo(a / b, 1);
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: actual,
                subTypeLabel: '五位数除三位数',
                prompt: `${a}/${b}=`,
                subPrompt: '允许误差 ±3%（资料分析核心截位直除）',
                answerType: 'numeric',
                expectedValue: ans,
                tolerancePercent: 3,
                formula: '分母四舍五入留 2~3 位直接试商',
                explanation: `${a} ÷ ${b} ≈ ${ans}`,
            };
        }
        case 'three_div_four':
        default: {
            const a = randInt(125, 985);
            const b = randInt(1150, 8950);
            const pct = roundTo((a / b) * 100, 1);
            return {
                id: uid('bc'),
                category: 'basic_calc',
                subType: 'three_div_four',
                subTypeLabel: '三位数除四位数',
                prompt: `${a}/${b} = ? %`,
                subPrompt: '填写百分比数值（允许误差 ±3%）',
                answerType: 'numeric',
                expectedValue: pct,
                unit: '%',
                tolerancePercent: 3,
                minAbsTolerance: 0.05,
                formula: '分子添两零除分母，截两位或三位直除求比重',
                explanation: `${a} ÷ ${b} × 100% ≈ ${pct}%`,
            };
        }
    }
}
function generateBasicBatch(type, difficulty, count, customConfig) {
    const safeCount = Math.max(1, Math.min(100, count));
    return Array.from({ length: safeCount }, () => generateBasicQuestion(type, difficulty, customConfig));
}
function formatQuestionsForExport(title, questions) {
    const header = `【小岸 · ${title}】共 ${questions.length} 题\n导出时间：${new Date().toLocaleString()}\n${'─'.repeat(36)}\n`;
    const body = questions
        .map((q, idx) => `${String(idx + 1).padStart(2, '0')}. ${q.prompt}`)
        .join('\n');
    const answers = questions
        .map((q, idx) => `${String(idx + 1).padStart(2, '0')}. ${q.expectedValue}${q.unit ?? ''}  (${q.explanation})`)
        .join('\n');
    return `${header}\n【题目区】\n${body}\n\n${'─'.repeat(36)}\n【参考答案与解析】\n${answers}\n`;
}
function normalizeMathInput(raw) {
    // Convert full-width digits/signs/punctuation to ASCII and strip whitespace & optional trailing units
    return raw
        .replace(/[\uFF10-\uFF19]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
        .replace(/[,，]/g, '')
        .replace(/[－—–﹣]/g, '-')
        .replace(/[＋﹢]/g, '+')
        .replace(/[．。·]/g, '.')
        .replace(/[／]/g, '/')
        .replace(/[％]/g, '%')
        .replace(/\s+/g, '')
        .trim();
}
function parseSimpleFraction(s) {
    const m = /^([+-]?\d+)\/([+-]?\d+)$/.exec(s);
    if (!m)
        return null;
    const n = Number(m[1]);
    const d = Number(m[2]);
    if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0)
        return null;
    return [n, d];
}
/** 用户作答的小数位数；非纯小数写法（科学计数法等）返回 0。 */
function decimalPlacesOf(s) {
    const m = /^[+-]?\d*(?:\.(\d+))?$/.exec(s);
    return m && m[1] ? m[1].length : 0;
}
/**
 * 只接受与题目 unit 语义一致的同一个单位后缀。
 * - 题目声明了单位（% / 倍 / 元 / 万元 / 亿元 / 个百分点）：只认该单位，
 *   「个百分点」兼容「百分点」写法；带别的单位一律判错（`3.7倍` 不能当 `3.7%`）。
 * - 题目没有 unit（纯数值题，如 21 - 27 =）：不接受任何单位后缀，
 *   避免 `-6元` 被判对。用户只填数字时行为不变。
 * 返回去掉后缀后的数值串；单位不匹配返回 null。
 */
function stripUnitSuffix(s, unit) {
    const u = (unit ?? '').trim();
    // 长后缀在前，避免「亿元」被「元」抢先匹配
    const known = ['个百分点', '百分点', '亿元', '万元', '元', '%', '倍'];
    const matched = known.find((suffix) => s.length > suffix.length && s.endsWith(suffix));
    if (!u)
        return matched ? null : s;
    if (!matched)
        return s; // 只填了数字，照旧按纯数值判
    const aliases = u === '个百分点' || u === '百分点' ? ['个百分点', '百分点'] : [u];
    if (!aliases.includes(matched))
        return null;
    return s.slice(0, s.length - matched.length);
}
function gradeAnswer(question, rawInput, toleranceMultiplier = 1) {
    const trimmed = normalizeMathInput(rawInput);
    if (question.answerType === 'choice' || question.answerType === 'text') {
        const expectedStr = normalizeMathInput(String(question.expectedValue));
        let correct = trimmed.toUpperCase() === expectedStr.toUpperCase();
        // Accept mathematically equivalent fractions (e.g. 9/18 === 1/2) on fraction questions
        if (!correct && question.answerType === 'text') {
            const userFrac = parseSimpleFraction(trimmed);
            const expFrac = parseSimpleFraction(expectedStr);
            if (userFrac && expFrac) {
                correct = userFrac[0] * expFrac[1] === expFrac[0] * userFrac[1];
            }
        }
        const expectedOpt = question.answerType === 'choice'
            ? question.options?.find((o) => o.id.toUpperCase() === expectedStr.toUpperCase())
                ?? question.options?.find((o) => normalizeMathInput(o.label).toUpperCase() === expectedStr.toUpperCase())
            : undefined;
        const userOpt = question.answerType === 'choice'
            ? question.options?.find((o) => o.id.toUpperCase() === trimmed.toUpperCase())
                ?? question.options?.find((o) => normalizeMathInput(o.label).toUpperCase() === trimmed.toUpperCase())
            : undefined;
        if (expectedOpt && userOpt)
            correct = expectedOpt.id.toUpperCase() === userOpt.id.toUpperCase();
        return {
            correct,
            userAnswer: userOpt?.label ?? (trimmed || '未作答'),
            expectedDisplay: expectedOpt?.label ?? expectedStr,
            deviationPercent: null,
            absError: null,
        };
    }
    const numericStr = stripUnitSuffix(trimmed, question.unit) ?? '';
    const parsed = Number(numericStr);
    const expected = Number(question.expectedValue);
    if (!numericStr || Number.isNaN(parsed) || !Number.isFinite(parsed)) {
        return {
            correct: false,
            userAnswer: trimmed || '未作答',
            expectedDisplay: `${expected}${question.unit ?? ''}`,
            deviationPercent: null,
            absError: null,
        };
    }
    const baseTol = question.tolerancePercent ?? 0;
    const tol = baseTol > 0 ? Math.max(0.5, baseTol * toleranceMultiplier) : 0;
    const minAbs = (question.minAbsTolerance ?? 0) * toleranceMultiplier;
    const absDiff = Math.abs(parsed - expected);
    const relPct = expected === 0 ? (absDiff === 0 ? 0 : 100) : (absDiff / Math.abs(expected)) * 100;
    let correct = false;
    if (tol === 0 && minAbs === 0) {
        correct = absDiff < 1e-6;
    }
    else {
        const allowedAbs = Math.max(Math.abs(expected) * (tol / 100), minAbs);
        correct = absDiff <= allowedAbs + 1e-9;
    }
    // 自定义除法的题干承诺「保留 1~2 位小数」，但 3% 相对容差（0.09 只有 0.0027）小于
    // 1 位小数的舍入步长 0.05，会把正确舍入的 0.1 判错。这里承认「按用户所写位数正确舍入」也算对。
    if (!correct && tol > 0 && question.subType === 'custom') {
        const decimals = decimalPlacesOf(numericStr);
        if (decimals > 0 && decimals <= 2) {
            correct = Math.abs(parsed - roundTo(expected, decimals)) < 1e-9;
        }
    }
    // Avoid misleading giant relative % (e.g. 400%) when expected is tiny and graded by minAbsTolerance
    const suppressRelPct = minAbs > 0 && Math.abs(expected) < minAbs * 3 && correct;
    return {
        correct,
        userAnswer: `${numericStr}${question.unit ?? ''}`,
        expectedDisplay: `${expected}${question.unit ?? ''}`,
        deviationPercent: suppressRelPct ? null : roundTo(relPct, 2),
        absError: roundTo(absDiff, 2),
    };
}
