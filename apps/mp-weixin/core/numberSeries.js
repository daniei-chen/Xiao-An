"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NUMBER_SERIES_TYPES = void 0;
exports.generateNumberSeriesQuestion = generateNumberSeriesQuestion;
exports.generateNumberSeriesBatch = generateNumberSeriesBatch;
const math_js_1 = require("./math.js");
exports.NUMBER_SERIES_TYPES = [
    { id: 'basic', label: '基础数列', desc: '等差、等比、质数与和差基础规律', tag: '12/34' },
    { id: 'multi_diff', label: '多级数列', desc: '二级/三级作差、作商寻找隐藏规律', tag: 'Δ²' },
    { id: 'power', label: '幂次数列', desc: '平方、立方及邻近加减修正（n²±k / n³±k）', tag: 'nⁿ' },
    { id: 'recurrence', label: '递推数列', desc: '前两项和、积、倍数或平方组合推后项', tag: 'f(n)' },
    { id: 'factor', label: '因数分解', desc: '拆分为连续质数/等差乘积（如 a×b）', tag: 'a×b' },
    { id: 'fraction', label: '分数数列', desc: '分子分母独立规律或反约分交叉递推', tag: 'p/q' },
    { id: 'split', label: '机械划分', desc: '多位数拆为前中后段分别观察和差倍', tag: '12|34' },
    { id: 'alternate', label: '多重数列', desc: '奇偶项交错或两两/三三分组规律', tag: '奇/偶' },
    { id: 'graphic', label: '图形数列', desc: '九宫格、圆圈四角、三角形数字矩阵', tag: '◇' },
    { id: 'periodic', label: '周期数列', desc: '循环节、周期余数与对称规律', tag: '↻' },
];
function gcd(a, b) {
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y !== 0) {
        const t = x % y;
        x = y;
        y = t;
    }
    return x || 1;
}
function formatSeries(nums, blankIndex) {
    return nums
        .map((v, i) => (i === blankIndex ? '(   )' : String(v)))
        .join(' ， ');
}
/**
 * 「交替差」读法：可见项相邻差依次为 d0、d1、d0、d1（且 d0 ≠ d1）时，
 * 这是行测里极常见的一种读法，下一项应读作 v4 + d0。
 * 返回 null 表示该形态不成立。
 */
function altDiffNext(v) {
    if (v.length < 5)
        return null;
    const d0 = v[1] - v[0];
    const d1 = v[2] - v[1];
    if (v[3] - v[2] !== d0 || v[4] - v[3] !== d1)
        return null;
    if (d0 === d1)
        return null; // 常数差就是普通等差数列，不算「交替」
    return v[4] + d0;
}
/**
 * 「奇偶分组」读法：奇位（第 1/3/5 项）本身等差时，按偶位的常数差外推下一项。
 * 返回 null 表示该形态不成立（奇位无规律或完全不动）。
 */
function parityNext(v) {
    if (v.length < 5)
        return null;
    if (v[2] - v[0] !== v[4] - v[2])
        return null;
    if (v[2] === v[0])
        return null;
    return v[3] + (v[3] - v[1]);
}
function generateNumberSeriesQuestion(type) {
    if (type === 'basic') {
        const mode = (0, math_js_1.pickRandom)(['arith', 'geom', 'prime']);
        if (mode === 'arith') {
            const start = (0, math_js_1.randInt)(3, 28);
            const step = (0, math_js_1.randInt)(4, 19) * (Math.random() < 0.25 ? -1 : 1);
            const seq = Array.from({ length: 6 }, (_, i) => start + i * step);
            const blank = (0, math_js_1.randInt)(3, 5);
            return {
                id: (0, math_js_1.uid)('ns'),
                category: 'number_series',
                subType: 'basic',
                subTypeLabel: '基础数列',
                prompt: formatSeries(seq, blank),
                subPrompt: '请填入括号中的数字',
                answerType: 'numeric',
                expectedValue: seq[blank],
                tolerancePercent: 0,
                allowNegative: seq[blank] < 0,
                formula: '等差数列：相邻两项差为常数 d',
                explanation: `公差 d = ${step}，数列为 ${seq.join(', ')}，缺失项为 ${seq[blank]}`,
            };
        }
        if (mode === 'geom') {
            const a0 = (0, math_js_1.randInt)(2, 6);
            const q = (0, math_js_1.pickRandom)([2, 3, -2]);
            const seq = Array.from({ length: 5 }, (_, i) => a0 * Math.pow(q, i));
            const blank = 4;
            return {
                id: (0, math_js_1.uid)('ns'),
                category: 'number_series',
                subType: 'basic',
                subTypeLabel: '基础数列',
                prompt: formatSeries(seq, blank),
                subPrompt: '请填入括号中的数字',
                answerType: 'numeric',
                expectedValue: seq[blank],
                tolerancePercent: 0,
                allowNegative: seq[blank] < 0,
                formula: '等比数列：后项 / 前项 = 常数 q',
                explanation: `公比 q = ${q}，下一项 = ${seq[3]} × (${q}) = ${seq[4]}`,
            };
        }
        const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41];
        // 连续质数的间隔序列里含 2,4,2,4 这种形态（如 11,13,17,19,23），此时可见 5 项的相邻差
        // 会让「交替差」和「奇偶分组」两种标准读法都给出答案——如果它和「下一个质数 + offset」
        // 不同，就是二解题。只放出两种替代读法都不冲突的窗口（35 种组合里 30 种合法）。
        let primeStartIndex = 0;
        let primeOffset = 1;
        let primeSeq = primes.slice(0, 6).map((p) => p + 1);
        let primeFound = false;
        for (let attempt = 0; attempt < 60 && !primeFound; attempt++) {
            const candStart = (0, math_js_1.randInt)(0, 6);
            const candOffset = (0, math_js_1.randInt)(1, 5);
            const candSeq = primes.slice(candStart, candStart + 6).map((p) => p + candOffset);
            const visible = candSeq.slice(0, 5);
            const candAnswer = candSeq[5];
            const alt = altDiffNext(visible);
            const parity = parityNext(visible);
            if ((alt !== null && alt !== candAnswer) || (parity !== null && parity !== candAnswer))
                continue;
            primeStartIndex = candStart;
            primeOffset = candOffset;
            primeSeq = candSeq;
            primeFound = true;
        }
        if (!primeFound) {
            // 确定性兜底：扫全部 35 种窗口取第一个无冲突的（第一个是质数 2..13 各加 1，
            // 即 3,4,6,8,12,14，交替差与奇偶分组都不成立）。
            for (let candStart = 0; candStart <= 6 && !primeFound; candStart++) {
                for (let candOffset = 1; candOffset <= 5 && !primeFound; candOffset++) {
                    const candSeq = primes.slice(candStart, candStart + 6).map((p) => p + candOffset);
                    const visible = candSeq.slice(0, 5);
                    const alt = altDiffNext(visible);
                    const parity = parityNext(visible);
                    if ((alt !== null && alt !== candSeq[5]) || (parity !== null && parity !== candSeq[5]))
                        continue;
                    primeStartIndex = candStart;
                    primeOffset = candOffset;
                    primeSeq = candSeq;
                    primeFound = true;
                }
            }
        }
        const seq = primeSeq;
        const blank = 5;
        return {
            id: (0, math_js_1.uid)('ns'),
            category: 'number_series',
            subType: 'basic',
            subTypeLabel: '基础数列',
            prompt: formatSeries(seq, blank),
            subPrompt: '请填入括号中的数字',
            answerType: 'numeric',
            expectedValue: seq[blank],
            tolerancePercent: 0,
            formula: '质数数列修正：连续质数 p + k',
            explanation: `由连续质数 ${primes.slice(primeStartIndex, primeStartIndex + 6).join(', ')} 每项加 ${primeOffset} 得到，答案 ${seq[blank]}`,
        };
    }
    if (type === 'multi_diff') {
        const mode = (0, math_js_1.pickRandom)(['d2', 'd3', 'ratio']);
        if (mode === 'd2') {
            const a0 = (0, math_js_1.randInt)(2, 18);
            const d0 = (0, math_js_1.randInt)(2, 9);
            const dd = (0, math_js_1.randInt)(2, 6);
            const seq = [a0];
            let curDiff = d0;
            for (let i = 1; i < 6; i++) {
                seq.push(seq[i - 1] + curDiff);
                curDiff += dd;
            }
            return {
                id: (0, math_js_1.uid)('ns'),
                category: 'number_series',
                subType: 'multi_diff',
                subTypeLabel: '多级数列',
                prompt: formatSeries(seq, 5),
                subPrompt: '请填入括号中的数字',
                answerType: 'numeric',
                expectedValue: seq[5],
                tolerancePercent: 0,
                formula: '一级作差后为等差数列（二级等差）',
                explanation: `相邻差分别为 ${seq.slice(1).map((v, i) => v - seq[i]).join(', ')}（公差 ${dd}），故下一项 = ${seq[4]} + ${seq[5] - seq[4]} = ${seq[5]}`,
            };
        }
        if (mode === 'd3') {
            const a0 = (0, math_js_1.randInt)(1, 10);
            const d1 = (0, math_js_1.randInt)(1, 5);
            const d2 = (0, math_js_1.randInt)(2, 5);
            const c = (0, math_js_1.randInt)(1, 3);
            const seq = [a0];
            let cur1 = d1;
            let cur2 = d2;
            for (let i = 1; i < 6; i++) {
                seq.push(seq[i - 1] + cur1);
                cur1 += cur2;
                cur2 += c;
            }
            return {
                id: (0, math_js_1.uid)('ns'),
                category: 'number_series',
                subType: 'multi_diff',
                subTypeLabel: '多级数列',
                prompt: formatSeries(seq, 5),
                subPrompt: '请填入括号中的数字',
                answerType: 'numeric',
                expectedValue: seq[5],
                tolerancePercent: 0,
                formula: '三级等差数列：做差两次后为等差数列',
                explanation: `一级差：${seq.slice(1).map((v, i) => v - seq[i]).join(', ')}；三级差恒为 ${c}，故答案 ${seq[5]}`,
            };
        }
        // multi ratio
        const a0 = (0, math_js_1.randInt)(2, 5);
        const ratios = [2, 3, 4, 5, 6];
        const seq = [a0];
        for (let i = 0; i < 5; i++)
            seq.push(seq[i] * ratios[i]);
        return {
            id: (0, math_js_1.uid)('ns'),
            category: 'number_series',
            subType: 'multi_diff',
            subTypeLabel: '多级数列',
            prompt: formatSeries(seq, 5),
            subPrompt: '请填入括号中的数字',
            answerType: 'numeric',
            expectedValue: seq[5],
            tolerancePercent: 0,
            formula: '作商数列：相邻两项之比为等差数列',
            explanation: `后项/前项依次为 ×2, ×3, ×4, ×5, ×6，故 ${seq[4]} × 6 = ${seq[5]}`,
        };
    }
    if (type === 'power') {
        const mode = (0, math_js_1.pickRandom)(['sq_const', 'sq_alt', 'cube_const', 'base_flip']);
        if (mode === 'sq_const') {
            const start = (0, math_js_1.randInt)(2, 7);
            const k = (0, math_js_1.pickRandom)([-3, -2, -1, 1, 2, 3, 5]);
            const seq = Array.from({ length: 6 }, (_, i) => (start + i) ** 2 + k);
            return {
                id: (0, math_js_1.uid)('ns'),
                category: 'number_series',
                subType: 'power',
                subTypeLabel: '幂次数列',
                prompt: formatSeries(seq, 5),
                subPrompt: '请填入括号中的数字',
                answerType: 'numeric',
                expectedValue: seq[5],
                tolerancePercent: 0,
                formula: `幂次修正：n² ${k >= 0 ? `+ ${k}` : `- ${Math.abs(k)}`}`,
                explanation: `依次为 ${start}²..${start + 5}² 后${k >= 0 ? `加 ${k}` : `减 ${Math.abs(k)}`}，(${start + 5})² ${k >= 0 ? '+' : '-'} ${Math.abs(k)} = ${seq[5]}`,
            };
        }
        if (mode === 'sq_alt') {
            const start = (0, math_js_1.randInt)(1, 5);
            const seq = Array.from({ length: 6 }, (_, i) => (start + i) ** 2 + (i % 2 === 0 ? 1 : -1));
            return {
                id: (0, math_js_1.uid)('ns'),
                category: 'number_series',
                subType: 'power',
                subTypeLabel: '幂次数列',
                prompt: formatSeries(seq, 5),
                subPrompt: '请填入括号中的数字',
                answerType: 'numeric',
                expectedValue: seq[5],
                tolerancePercent: 0,
                formula: '幂次交错修正：n² + (-1)^k',
                explanation: `依次为 ${Array.from({ length: 6 }, (_, i) => `${start + i}²${i % 2 === 0 ? '+1' : '-1'}`).join(', ')}，答案 ${seq[5]}`,
            };
        }
        if (mode === 'cube_const') {
            const start = (0, math_js_1.randInt)(1, 4);
            const k = (0, math_js_1.pickRandom)([-2, -1, 1, 2]);
            const seq = Array.from({ length: 5 }, (_, i) => (start + i) ** 3 + k);
            return {
                id: (0, math_js_1.uid)('ns'),
                category: 'number_series',
                subType: 'power',
                subTypeLabel: '幂次数列',
                prompt: formatSeries(seq, 4),
                subPrompt: '请填入括号中的数字',
                answerType: 'numeric',
                expectedValue: seq[4],
                tolerancePercent: 0,
                formula: `立方修正：n³ ${k >= 0 ? `+ ${k}` : `- ${Math.abs(k)}`}`,
                explanation: `(${start + 4})³ ${k >= 0 ? `+ ${k}` : `- ${Math.abs(k)}`} = ${seq[4]}`,
            };
        }
        // base^exp decreasing base increasing exp
        const bases = [6, 5, 4, 3, 2];
        const exps = [1, 2, 3, 4, 5];
        const offset = (0, math_js_1.randInt)(0, 2);
        const seq = bases.map((b, i) => Math.pow(b + offset, exps[i]));
        return {
            id: (0, math_js_1.uid)('ns'),
            category: 'number_series',
            subType: 'power',
            subTypeLabel: '幂次数列',
            prompt: formatSeries(seq, 4),
            subPrompt: '请填入括号中的数字',
            answerType: 'numeric',
            expectedValue: seq[4],
            tolerancePercent: 0,
            formula: '底数递减、指数递增型变幂次',
            explanation: `依次为 ${bases.map((b, i) => `${b + offset}^${exps[i]}`).join(', ')}，答案 ${seq[4]}`,
        };
    }
    if (type === 'recurrence') {
        const mode = (0, math_js_1.pickRandom)(['sum_k', 'double_prev', 'mul_add']);
        if (mode === 'sum_k') {
            // 首项与次项相同（a = b）时题面看不出从哪一项起递推，例如 3, 3, 7, 10 ...
            // 重抽到 6 项互不相同；兜底 1,2,3,5,8,13（k = 0）已验证互异。
            let k = 0;
            let seq = [1, 2, 3, 5, 8, 13];
            for (let attempt = 0; attempt < 60; attempt++) {
                const candA = (0, math_js_1.randInt)(1, 6);
                const candB = (0, math_js_1.randInt)(2, 9);
                const candK = (0, math_js_1.pickRandom)([-1, 0, 1, 2]);
                const cand = [candA, candB];
                for (let i = 2; i < 6; i++)
                    cand.push(cand[i - 1] + cand[i - 2] + candK);
                if (new Set(cand).size !== cand.length)
                    continue;
                k = candK;
                seq = cand;
                break;
            }
            return {
                id: (0, math_js_1.uid)('ns'),
                category: 'number_series',
                subType: 'recurrence',
                subTypeLabel: '递推数列',
                prompt: formatSeries(seq, 5),
                subPrompt: '请填入括号中的数字',
                answerType: 'numeric',
                expectedValue: seq[5],
                tolerancePercent: 0,
                formula: `递推和：a(n) = a(n-1) + a(n-2)${k === 0 ? '' : k > 0 ? ` + ${k}` : ` - ${Math.abs(k)}`}`,
                explanation: `${seq[3]} + ${seq[4]}${k === 0 ? '' : k > 0 ? ` + ${k}` : ` - ${Math.abs(k)}`} = ${seq[5]}`,
            };
        }
        if (mode === 'double_prev') {
            let seq = [2, 4, 10, 24, 58, 140];
            for (let attempt = 0; attempt < 60; attempt++) {
                const candA = (0, math_js_1.randInt)(2, 5);
                const candB = (0, math_js_1.randInt)(4, 10);
                const cand = [candA, candB];
                for (let i = 2; i < 6; i++)
                    cand.push(cand[i - 1] * 2 + cand[i - 2]);
                if (new Set(cand).size !== cand.length)
                    continue;
                seq = cand;
                break;
            }
            return {
                id: (0, math_js_1.uid)('ns'),
                category: 'number_series',
                subType: 'recurrence',
                subTypeLabel: '递推数列',
                prompt: formatSeries(seq, 5),
                subPrompt: '请填入括号中的数字',
                answerType: 'numeric',
                expectedValue: seq[5],
                tolerancePercent: 0,
                formula: '递推倍和：a(n) = 2×a(n-1) + a(n-2)',
                explanation: `2×${seq[4]} + ${seq[3]} = ${seq[5]}`,
            };
        }
        // 「3, 3, 10, 31」这种 a = b 的种子会让首两项重复，题面看不出从哪一项起递推。
        // 重抽到 a ≠ b 且 5 项互不相同；兜底 1,3,4,13,53 已验证互异。
        let seq = [1, 3, 4, 13, 53];
        for (let attempt = 0; attempt < 60; attempt++) {
            const candA = (0, math_js_1.randInt)(1, 3);
            const candB = (0, math_js_1.randInt)(2, 4);
            if (candA === candB)
                continue;
            const cand = [candA, candB];
            for (let i = 2; i < 5; i++)
                cand.push(cand[i - 1] * cand[i - 2] + 1);
            if (new Set(cand).size !== cand.length)
                continue;
            seq = cand;
            break;
        }
        return {
            id: (0, math_js_1.uid)('ns'),
            category: 'number_series',
            subType: 'recurrence',
            subTypeLabel: '递推数列',
            prompt: formatSeries(seq, 4),
            subPrompt: '请填入括号中的数字',
            answerType: 'numeric',
            expectedValue: seq[4],
            tolerancePercent: 0,
            formula: '递推积修正：a(n) = a(n-1) × a(n-2) + 1',
            explanation: `${seq[2]} × ${seq[3]} + 1 = ${seq[4]}`,
        };
    }
    if (type === 'factor') {
        const primes = [2, 3, 5, 7, 11, 13, 17];
        const startA = (0, math_js_1.randInt)(1, 5);
        const stepA = (0, math_js_1.randInt)(1, 3);
        const usePrime = Math.random() < 0.45;
        const seq = Array.from({ length: 6 }, (_, i) => {
            const left = startA + i * stepA;
            const right = usePrime ? primes[i] : startA + 1 + i * (stepA + 1);
            return left * right;
        });
        const desc = Array.from({ length: 6 }, (_, i) => {
            const left = startA + i * stepA;
            const right = usePrime ? primes[i] : startA + 1 + i * (stepA + 1);
            return `${left}×${right}`;
        });
        return {
            id: (0, math_js_1.uid)('ns'),
            category: 'number_series',
            subType: 'factor',
            subTypeLabel: '因数分解',
            prompt: formatSeries(seq, 5),
            subPrompt: '请填入括号中的数字',
            answerType: 'numeric',
            expectedValue: seq[5],
            tolerancePercent: 0,
            formula: '每项拆成两个子数列乘积（等差 × 等差或质数）',
            explanation: `因数分解为：${desc.join(', ')}，答案 ${seq[5]}`,
        };
    }
    if (type === 'fraction') {
        const mode = (0, math_js_1.pickRandom)(['independent', 'chain']);
        if (mode === 'independent') {
            // 真卷的分数数列每一项都是最简分数。可约分项（4/5、8/13、10/17 这种）会打断
            // 「分子 +2、分母 +4」的可见规律——考生得先约分才能看出规律，与真题形态不符。
            // 所以种子必须让 5 项各自满足 gcd(分子, 分母) = 1，且各项互异；
            // 限次重试仍找不到就落到 1/3 起步的兜底链（1/3, 3/7, 5/11, 7/15, 9/19，全最简且互异）。
            const fallbackN = 1;
            const fallbackD = 3;
            const formatReduced = (n, d) => {
                const g = gcd(n, d);
                return `${n / g}/${d / g}`;
            };
            let ns = [];
            let ds = [];
            let formatted = [];
            for (let attempt = 0; attempt < 60; attempt++) {
                const candN = (0, math_js_1.randInt)(1, 4);
                const candD = (0, math_js_1.randInt)(3, 7);
                const candNs = Array.from({ length: 5 }, (_, i) => candN + i * 2);
                const candDs = Array.from({ length: 5 }, (_, i) => candD + i * 4);
                // 逐项最简：任何一项可约分都重抽，不再只校验首项种子。
                if (!candNs.every((n, i) => gcd(n, candDs[i]) === 1))
                    continue;
                const candFormatted = candNs.map((n, i) => `${n}/${candDs[i]}`);
                if (new Set(candFormatted).size !== candFormatted.length)
                    continue;
                ns = candNs;
                ds = candDs;
                formatted = candFormatted;
                break;
            }
            if (formatted.length === 0) {
                ns = Array.from({ length: 5 }, (_, i) => fallbackN + i * 2);
                ds = Array.from({ length: 5 }, (_, i) => fallbackD + i * 4);
                formatted = ns.map((n, i) => formatReduced(n, ds[i]));
            }
            // 答案与题面同一口径：最简分数；兜底链之外的路径也过一遍约分，保证不出可约项。
            const ans = formatted[4];
            return {
                id: (0, math_js_1.uid)('ns'),
                category: 'number_series',
                subType: 'fraction',
                subTypeLabel: '分数数列',
                prompt: formatSeries(formatted, 4),
                subPrompt: '请以 a/b 形式作答（最简分数）',
                answerType: 'text',
                expectedValue: ans,
                formula: '反约分后分别观察分子、分母规律',
                explanation: `反约分后分子为 ${ns.join(', ')}（公差2），分母为 ${ds.join(', ')}（公差4），第5项为 ${ans}`,
            };
        }
        // chain fraction: next num = prev num + prev den; next den = prev den + next num
        //
        // 旧实现从任意 (n, d) 起步，可约种子（2/2、2/4）会一路带着公因子走：
        // 项被写成 2/2、3/3、2/4、6/10，答案也出现 68/110 这种未约分形式 —— 真卷不会把整数
        // 写成 2/2。这里改成先挑互质且真分数（n < d）的种子再递推：
        //   ① gcd(n+d, n+2d) = gcd(n, d)，递推不改变公因子，互质种子 ⇒ 后面每一项都最简；
        //   ② n < d 且每步分子严格增大，项值严格递增 ⇒ 约分后不可能等于 1、也不会重复；
        //   ③ 兜底用最经典的 1/2 起步链（1/2, 3/5, 8/13, 21/34, 55/89），仍满足上面三条。
        const buildChain = (n0, d0) => {
            const out = [[n0, d0]];
            for (let i = 1; i < 5; i++) {
                const [pN, pD] = out[i - 1];
                const nN = pN + pD;
                const nD = pD + nN;
                out.push([nN, nD]);
            }
            return out;
        };
        const isCleanChain = (cand) => {
            const texts = cand.map(([n, d]) => `${n}/${d}`);
            if (new Set(texts).size !== texts.length)
                return false;
            return cand.every(([n, d]) => d > 0 && n !== d && gcd(n, d) === 1);
        };
        let pairs = null;
        for (let attempt = 0; attempt < 60 && pairs === null; attempt++) {
            const n0 = (0, math_js_1.randInt)(1, 3);
            const d0 = (0, math_js_1.randInt)(n0 + 1, Math.max(n0 + 2, 5));
            const cand = buildChain(n0, d0);
            if (isCleanChain(cand))
                pairs = cand;
        }
        if (pairs === null)
            pairs = buildChain(1, 2);
        const formatted = pairs.map(([n, d]) => `${n}/${d}`);
        return {
            id: (0, math_js_1.uid)('ns'),
            category: 'number_series',
            subType: 'fraction',
            subTypeLabel: '分数数列',
            prompt: formatSeries(formatted, 4),
            subPrompt: '请以 a/b 形式作答',
            answerType: 'text',
            expectedValue: formatted[4],
            formula: '前后项分子分母交叉递推',
            explanation: `后项分子 = 前项分子+分母，后项分母 = 前项分母+本项分子，故为 ${formatted[4]}`,
        };
    }
    if (type === 'split') {
        const startL = (0, math_js_1.randInt)(11, 25);
        const diff = (0, math_js_1.randInt)(2, 6);
        const seq = Array.from({ length: 5 }, (_, i) => {
            const l = startL + i * 2;
            const r = l + diff + i;
            return Number(`${l}${r}`);
        });
        return {
            id: (0, math_js_1.uid)('ns'),
            category: 'number_series',
            subType: 'split',
            subTypeLabel: '机械划分',
            prompt: formatSeries(seq, 4),
            subPrompt: '请填入括号中的数字',
            answerType: 'numeric',
            expectedValue: seq[4],
            tolerancePercent: 0,
            formula: '多位数组成前后两段独立规律或前后段作差',
            explanation: `每项拆为前两位与后两位：前段 ${Array.from({ length: 5 }, (_, i) => startL + i * 2).join(', ')}，后段减前段依次为 ${Array.from({ length: 5 }, (_, i) => diff + i).join(', ')}，答案 ${seq[4]}`,
        };
    }
    if (type === 'alternate') {
        // 奇偶两列取值区间重叠时会出现可见项重复（如 11,25,17,23,23,21），题面就无法唯一确定分组。
        // 重抽到可见项互不相同；兜底 3,40,6,38,9,36,12 已验证互异。
        let seq = [3, 40, 6, 38, 9, 36, 12];
        for (let attempt = 0; attempt < 80; attempt++) {
            const candO0 = (0, math_js_1.randInt)(3, 12);
            const candOd = (0, math_js_1.randInt)(3, 8);
            const candE0 = (0, math_js_1.randInt)(20, 40);
            const candEd = (0, math_js_1.randInt)(2, 6) * -1;
            const cand = Array.from({ length: 7 }, (_, i) => i % 2 === 0 ? candO0 + (i / 2) * candOd : candE0 + ((i - 1) / 2) * candEd);
            if (new Set(cand).size !== cand.length)
                continue;
            seq = cand;
            break;
        }
        // 公差一律从最终数列反推，保证解析与题面永远一致。
        const od = seq[2] - seq[0];
        const ed = seq[3] - seq[1];
        return {
            id: (0, math_js_1.uid)('ns'),
            category: 'number_series',
            subType: 'alternate',
            subTypeLabel: '多重数列',
            prompt: formatSeries(seq, 6),
            subPrompt: '请填入括号中的数字',
            answerType: 'numeric',
            expectedValue: seq[6],
            tolerancePercent: 0,
            formula: '项数较多（≥7项），分奇数项、偶数项分别找规律',
            explanation: `奇数项（1,3,5,7位）公差 +${od}，偶数项公差 ${ed}，第7项 = ${seq[4]} + ${od} = ${seq[6]}`,
        };
    }
    if (type === 'graphic') {
        const shape = (0, math_js_1.pickRandom)(['grid3x3', 'circle4', 'triangle']);
        if (shape === 'grid3x3') {
            const mode = (0, math_js_1.pickRandom)(['rowSum', 'colMulAdd']);
            const rows = [];
            for (let r = 0; r < 3; r++) {
                const a = (0, math_js_1.randInt)(3, 18);
                const b = (0, math_js_1.randInt)(4, 19);
                const c = mode === 'rowSum' ? a + b : a * 2 + b;
                rows.push([a, b, c]);
            }
            const diagram = {
                shape: 'grid3x3',
                items: rows.map((row, r) => row.map((val, c) => ({
                    value: r === 2 && c === 2 ? '?' : String(val),
                    isBlank: r === 2 && c === 2,
                }))),
            };
            return {
                id: (0, math_js_1.uid)('ns'),
                category: 'number_series',
                subType: 'graphic',
                subTypeLabel: '图形数列',
                prompt: '观察九宫格每行数字规律，求 ? 处的数值',
                graphic: diagram,
                answerType: 'numeric',
                expectedValue: rows[2][2],
                tolerancePercent: 0,
                formula: mode === 'rowSum' ? '横向之和规律：第1列 + 第2列 = 第3列' : '横向倍加规律：2 × 第1列 + 第2列 = 第3列',
                explanation: mode === 'rowSum'
                    ? `每行前两数之和等于第三数：${rows[2][0]} + ${rows[2][1]} = ${rows[2][2]}`
                    : `每行 2×第一列 + 第二列 = 第三列：2×${rows[2][0]} + ${rows[2][1]} = ${rows[2][2]}`,
            };
        }
        if (shape === 'circle4') {
            // Three circles with [topLeft, topRight, bottomLeft, bottomRight] where center or bottomRight is derived
            // 两类二解/零信息要避开：①前两组样例完全相同 ⇒ 题面零信息；②「(左上+右上)×左下 = 右下」
            // 这条替代读法同时满足三组样例 ⇒ 两种规律都成立。
            const buildCircles = () => Array.from({ length: 3 }, () => {
                const tl = (0, math_js_1.randInt)(2, 9);
                const tr = (0, math_js_1.randInt)(2, 9);
                const bl = (0, math_js_1.randInt)(1, 7);
                return [tl, tr, bl, tl * tr - bl];
            });
            const circleIsClean = (groups) => {
                if (groups[0].join(',') === groups[1].join(','))
                    return false;
                return !groups.every(([tl, tr, bl, br]) => (tl + tr) * bl === br);
            };
            let groups = buildCircles();
            for (let attempt = 0; attempt < 60 && !circleIsClean(groups); attempt++) {
                groups = buildCircles();
            }
            // 兜底：三组互异且替代读法一组都不成立（3*3-2=7、(3+3)*2=12≠7，同理后两组）。
            if (!circleIsClean(groups))
                groups = [[3, 3, 2, 7], [6, 7, 4, 38], [7, 8, 5, 51]];
            const diagram = {
                shape: 'circle4',
                items: groups.map((g, gi) => g.map((v, vi) => ({
                    value: gi === 2 && vi === 3 ? '?' : String(v),
                    isBlank: gi === 2 && vi === 3,
                }))),
            };
            return {
                id: (0, math_js_1.uid)('ns'),
                category: 'number_series',
                subType: 'graphic',
                subTypeLabel: '图形数列',
                prompt: '观察四宫圆圈内对角/上下数字关系，求 ? 处数值',
                graphic: diagram,
                answerType: 'numeric',
                expectedValue: groups[2][3],
                tolerancePercent: 0,
                allowNegative: groups[2][3] < 0,
                formula: '左上 × 右上 - 左下 = 右下',
                explanation: `${groups[2][0]} × ${groups[2][1]} - ${groups[2][2]} = ${groups[2][3]}`,
            };
        }
        // triangle: [top, left, right, center]
        // 顶角 = 右底角时 (顶+左)×右 与 顶×(左+右) 同时成立（如 6,2,6 → 48），形成二解。
        // 重抽到三组样例都满足 top ≠ right；兜底三组已逐一验证两种读法结果不同。
        const buildTri = () => {
            const top = (0, math_js_1.randInt)(2, 8);
            const left = (0, math_js_1.randInt)(2, 9);
            const right = (0, math_js_1.randInt)(1, 9);
            return [top, left, right, (top + left) * right];
        };
        const triIsClean = (t) => {
            if (t[0] === t[2])
                return false;
            return t[0] * (t[1] + t[2]) !== t[3];
        };
        let tris = Array.from({ length: 3 }, buildTri);
        for (let attempt = 0; attempt < 60 && !tris.every(triIsClean); attempt++) {
            tris = Array.from({ length: 3 }, buildTri);
        }
        if (!tris.every(triIsClean))
            tris = [[2, 3, 1, 5], [3, 5, 2, 16], [4, 6, 3, 30]];
        const diagram = {
            shape: 'triangle',
            items: tris.map((t, ti) => t.map((v, vi) => ({
                value: ti === 2 && vi === 3 ? '?' : String(v),
                isBlank: ti === 2 && vi === 3,
            }))),
        };
        return {
            id: (0, math_js_1.uid)('ns'),
            category: 'number_series',
            subType: 'graphic',
            subTypeLabel: '图形数列',
            prompt: '观察三角形三顶点与中心数关系，求 ? 处数值',
            graphic: diagram,
            answerType: 'numeric',
            expectedValue: tris[2][3],
            tolerancePercent: 0,
            formula: '中心数 = (顶角 + 左底角) × 右底角',
            explanation: `(${tris[2][0]} + ${tris[2][1]}) × ${tris[2][2]} = ${tris[2][3]}`,
        };
    }
    // periodic
    const a = (0, math_js_1.randInt)(2, 9);
    const b = (0, math_js_1.randInt)(11, 19);
    const c = (0, math_js_1.randInt)(1, 8);
    const cycle = [a, b, c];
    const seq = Array.from({ length: 7 }, (_, i) => cycle[i % 3]);
    return {
        id: (0, math_js_1.uid)('ns'),
        category: 'number_series',
        subType: 'periodic',
        subTypeLabel: '周期数列',
        prompt: formatSeries(seq, 6),
        subPrompt: '请填入括号中的数字',
        answerType: 'numeric',
        expectedValue: seq[6],
        tolerancePercent: 0,
        formula: '每 k 项呈现固定周期重复或加减周期修正',
        explanation: `以 [${cycle.join(', ')}] 为周期每 3 项循环，第 7 项对应第 1 项 ${seq[6]}`,
    };
}
function generateNumberSeriesBatch(selectedTypes, count) {
    const pool = selectedTypes.length > 0 ? selectedTypes : exports.NUMBER_SERIES_TYPES.map((t) => t.id);
    const safeCount = Math.max(1, Math.min(50, count));
    return Array.from({ length: safeCount }, () => generateNumberSeriesQuestion((0, math_js_1.pickRandom)(pool)));
}
