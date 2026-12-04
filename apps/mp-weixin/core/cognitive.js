"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.STROOP_COLORS = exports.COGNITIVE_GAMES = void 0;
exports.shuffleArray = shuffleArray;
exports.createSchulteGrid = createSchulteGrid;
exports.createWordSpotPuzzle = createWordSpotPuzzle;
exports.createSudokuPuzzle = createSudokuPuzzle;
exports.generateSecretDigits = generateSecretDigits;
exports.evaluateBullsCows = evaluateBullsCows;
exports.solve24 = solve24;
exports.create24Puzzle = create24Puzzle;
exports.evaluate24Expression = evaluate24Expression;
exports.createFlashMemoryTargets = createFlashMemoryTargets;
exports.createFlashMathRound = createFlashMathRound;
exports.createStroopTrial = createStroopTrial;
exports.rotateGrid90 = rotateGrid90;
exports.flipGridH = flipGridH;
exports.createShapeRotateTrial = createShapeRotateTrial;
const math_js_1 = require("./math.js");
exports.COGNITIVE_GAMES = [
    { id: 'schulte', category: '找数能力', label: '舒尔特方格', desc: '按 1→N 顺序快速点选，拓宽视幅与扫视速度' },
    { id: 'rolling_schulte', category: '找数能力', label: '滚动舒尔特', desc: '每次点击后剩余数字重新打乱，强化动态搜索' },
    { id: 'word_spot', category: '找数能力', label: '文字找茬', desc: '高频易混汉字/数字串矩阵中瞬时定位异类字' },
    { id: 'sudoku', category: '推理能力', label: '数独', desc: '4×4 / 6×6 / 9×9 行列宫唯一性逻辑推演' },
    { id: 'guess_number', category: '推理能力', label: '猜数字', desc: '经典 4 位不重复数字 1A2B 排除推理' },
    { id: 'calc_24', category: '推理能力', label: '24点', desc: '四数四则运算凑 24（内置可解发牌与题解提示）' },
    { id: 'flash_memory', category: '工作记忆', label: '瞬间记忆', desc: '方格亮灯/数字序列瞬时闪现后准确复现' },
    { id: 'flash_math', category: '工作记忆', label: '闪电心算', desc: '连续闪现数值在脑中累加，锻炼工作记忆容量' },
    { id: 'stroop', category: '注意力', label: '斯特鲁普', desc: '字义与字色冲突抗干扰快速判断' },
    { id: 'shape_rotate', category: '注意力', label: '图形旋转', desc: '识别经平面旋转后的同一图形，排除镜像干扰' },
];
function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
// 1 & 2. Schulte grid
// 上限必须显式存在：size*size 越过数组长度上限会抛 RangeError，再大一点直接 OOM 杀进程。
// 校验必须先于 Array.from，否则分配已经发生。UI 最多用到 7，这里留出余量取 20。
const SCHULTE_GRID_MAX_SIZE = 20;
function createSchulteGrid(size) {
    if (!Number.isInteger(size) || size < 1 || size > SCHULTE_GRID_MAX_SIZE) {
        throw new Error(`createSchulteGrid: size 必须是 1 到 ${SCHULTE_GRID_MAX_SIZE} 的整数，收到 ${size}`);
    }
    return shuffleArray(Array.from({ length: size * size }, (_, i) => i + 1));
}
// 3. Word spot
const WORD_PAIRS = [
    ['戊', '戌'],
    ['己', '已'],
    ['辩', '辨'],
    ['拔', '拨'],
    ['崇', '祟'],
    ['杳', '沓'],
    ['尘', '尖'],
    ['赢', '嬴'],
    ['未', '末'],
    ['买', '卖'],
    ['折', '拆'],
    ['候', '侯'],
    ['689', '698'],
    ['1818', '1881'],
];
// size 决定棋盘格数：0 会让 randInt(0, -1) 归一后返回 -1 或 0，
// 前者让 targetIndex 落到 cells[-1]（undefined，永远判不中），后者给出空棋盘。
// 校验必须先于 randInt/Array.from，否则静默产出不可玩的题。UI 只用 5/6/7，上限留足余量取 20。
const WORD_SPOT_MIN_SIZE = 1;
const WORD_SPOT_MAX_SIZE = 20;
function createWordSpotPuzzle(size = 6) {
    if (!Number.isInteger(size) || size < WORD_SPOT_MIN_SIZE || size > WORD_SPOT_MAX_SIZE) {
        throw new Error(`createWordSpotPuzzle: size 必须是 ${WORD_SPOT_MIN_SIZE} 到 ${WORD_SPOT_MAX_SIZE} 的整数，收到 ${size}`);
    }
    const [a, b] = (0, math_js_1.pickRandom)(WORD_PAIRS);
    const flip = Math.random() < 0.5;
    const normal = flip ? a : b;
    const target = flip ? b : a;
    const total = size * size;
    const targetIndex = (0, math_js_1.randInt)(0, total - 1);
    const cells = Array.from({ length: total }, (_, idx) => (idx === targetIndex ? target : normal));
    return { size, normal, target, targetIndex, cells };
}
function generateSolvedBoard(size, boxRows, boxCols) {
    const basePattern = (r, c) => (boxCols * (r % boxRows) + Math.floor(r / boxRows) + c) % size;
    const rGroups = shuffleArray(Array.from({ length: size / boxRows }, (_, i) => i));
    const cGroups = shuffleArray(Array.from({ length: size / boxCols }, (_, i) => i));
    const rows = rGroups.flatMap((g) => shuffleArray(Array.from({ length: boxRows }, (_, i) => g * boxRows + i)));
    const cols = cGroups.flatMap((g) => shuffleArray(Array.from({ length: boxCols }, (_, i) => g * boxCols + i)));
    const nums = shuffleArray(Array.from({ length: size }, (_, i) => i + 1));
    const board = [];
    for (const r of rows) {
        for (const c of cols) {
            board.push(nums[basePattern(r, c)]);
        }
    }
    return board;
}
function popcount(mask) {
    let n = 0;
    while (mask) {
        mask &= mask - 1;
        n++;
    }
    return n;
}
/**
 * Count solutions of a sudoku board, stopping early at `limit`.
 * Used to guarantee the generated puzzle has exactly one solution, so the
 * in-app "fill every cell to match solution" win condition is always reachable.
 */
function countSudokuSolutions(board, size, boxRows, boxCols, limit = 2) {
    const boxesPerRow = size / boxCols;
    const boxIndex = (r, c) => Math.floor(r / boxRows) * boxesPerRow + Math.floor(c / boxCols);
    const rows = new Array(size).fill(0);
    const cols = new Array(size).fill(0);
    const boxes = new Array(size).fill(0);
    const full = (1 << size) - 1;
    const empties = [];
    for (let i = 0; i < board.length; i++) {
        const v = board[i];
        if (v === 0) {
            empties.push(i);
            continue;
        }
        const bit = 1 << (v - 1);
        const r = Math.floor(i / size);
        const c = i % size;
        rows[r] |= bit;
        cols[c] |= bit;
        boxes[boxIndex(r, c)] |= bit;
    }
    let count = 0;
    const solve = () => {
        if (count >= limit)
            return;
        let best = -1;
        let bestMask = 0;
        let bestCount = size + 1;
        for (const idx of empties) {
            if (board[idx] !== 0)
                continue;
            const r = Math.floor(idx / size);
            const c = idx % size;
            const mask = full & ~(rows[r] | cols[c] | boxes[boxIndex(r, c)]);
            const n = popcount(mask);
            if (n === 0)
                return;
            if (n < bestCount) {
                bestCount = n;
                best = idx;
                bestMask = mask;
                if (n === 1)
                    break;
            }
        }
        if (best === -1) {
            count++;
            return;
        }
        const r = Math.floor(best / size);
        const c = best % size;
        const b = boxIndex(r, c);
        for (let v = 1; v <= size; v++) {
            const bit = 1 << (v - 1);
            if ((bestMask & bit) === 0)
                continue;
            board[best] = v;
            rows[r] |= bit;
            cols[c] |= bit;
            boxes[b] |= bit;
            solve();
            board[best] = 0;
            rows[r] &= ~bit;
            cols[c] &= ~bit;
            boxes[b] &= ~bit;
            if (count >= limit)
                return;
        }
    };
    solve();
    return count;
}
const SUDOKU_ALLOWED_SIZES = [4, 6, 9];
function createSudokuPuzzle(size = 6) {
    // 类型只管编译期；mp-weixin 里是同逻辑的纯 JS 副本，运行时必须自己把关。
    // 非法尺寸会生成 puzzle 与 solution 长度不一致的残缺题（size=5 时 puzzle 25、solution 9）。
    if (!SUDOKU_ALLOWED_SIZES.includes(size)) {
        throw new Error(`createSudokuPuzzle: size 必须是 4 / 6 / 9，收到 ${size}`);
    }
    const boxRows = size === 4 ? 2 : size === 6 ? 2 : 3;
    const boxCols = size === 4 ? 2 : size === 6 ? 3 : 3;
    const solution = generateSolvedBoard(size, boxRows, boxCols);
    const blanksCount = size === 4 ? 7 : size === 6 ? 17 : 42;
    // Dig holes one by one and only keep a removal when the puzzle still has a
    // unique solution; that guarantees the visible answer equals `solution`.
    const puzzle = [...solution];
    let removed = 0;
    for (const idx of shuffleArray(Array.from({ length: size * size }, (_, i) => i))) {
        if (removed >= blanksCount)
            break;
        const backup = puzzle[idx];
        puzzle[idx] = 0;
        if (countSudokuSolutions(puzzle, size, boxRows, boxCols, 2) === 1) {
            removed++;
        }
        else {
            puzzle[idx] = backup;
        }
    }
    return { size, boxRows, boxCols, puzzle, solution };
}
// 5. Guess Number (1A2B)
function generateSecretDigits(length = 4) {
    return shuffleArray(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'])
        .slice(0, length)
        .join('');
}
function evaluateBullsCows(secret, guess) {
    let bulls = 0;
    let cows = 0;
    const secretRest = {};
    const guessRest = {};
    const len = Math.min(secret.length, guess.length);
    for (let i = 0; i < len; i++) {
        if (guess[i] === secret[i]) {
            bulls++;
        }
        else {
            secretRest[secret[i]] = (secretRest[secret[i]] ?? 0) + 1;
            guessRest[guess[i]] = (guessRest[guess[i]] ?? 0) + 1;
        }
    }
    for (const ch of Object.keys(guessRest)) {
        cows += Math.min(secretRest[ch] ?? 0, guessRest[ch]);
    }
    return { bulls, cows };
}
function find24Internal(nodes) {
    if (nodes.length === 1) {
        return Math.abs(nodes[0].val - 24) < 1e-6 ? nodes[0].expr : null;
    }
    for (let i = 0; i < nodes.length; i++) {
        for (let j = 0; j < nodes.length; j++) {
            if (i === j)
                continue;
            const rest = nodes.filter((_, idx) => idx !== i && idx !== j);
            const a = nodes[i];
            const b = nodes[j];
            const candidates = [
                { val: a.val + b.val, expr: `(${a.expr} + ${b.expr})` },
                { val: a.val - b.val, expr: `(${a.expr} - ${b.expr})` },
                { val: a.val * b.val, expr: `(${a.expr} × ${b.expr})` },
            ];
            if (Math.abs(b.val) > 1e-6) {
                candidates.push({ val: a.val / b.val, expr: `(${a.expr} ÷ ${b.expr})` });
            }
            for (const cand of candidates) {
                const res = find24Internal([...rest, cand]);
                if (res)
                    return res;
            }
        }
    }
    return null;
}
function solve24(nums) {
    const nodes = nums.map((n) => ({ val: n, expr: String(n) }));
    return find24Internal(nodes);
}
function create24Puzzle() {
    for (let attempt = 0; attempt < 80; attempt++) {
        const numbers = Array.from({ length: 4 }, () => (0, math_js_1.randInt)(1, 13));
        const hint = solve24(numbers);
        if (hint) {
            return { numbers, hint };
        }
    }
    return { numbers: [3, 3, 8, 8], hint: '(8 ÷ (3 - (8 ÷ 3)))' };
}
function evaluate24Expression(expr, targetNumbers) {
    const normalized = expr.replace(/×/g, '*').replace(/÷/g, '/').trim();
    // `**` is exponentiation, not one of the four allowed operations
    if (!/^(?!.*\*\*)[0-9+\-*/()\s]+$/.test(normalized)) {
        return { valid: false, value: null, reason: '包含不支持的字符（仅支持整数与四则运算括号）' };
    }
    const rawTokens = normalized.match(/\d+/g) ?? [];
    if (rawTokens.some((t) => t.length > 1 && t.startsWith('0'))) {
        return { valid: false, value: null, reason: '请勿输入带前导零的数字' };
    }
    const usedNums = rawTokens.map(Number).sort((a, b) => a - b);
    const expectedNums = [...targetNumbers].sort((a, b) => a - b);
    if (usedNums.length !== expectedNums.length ||
        usedNums.some((v, i) => v !== expectedNums[i])) {
        return { valid: false, value: null, reason: '必须且只能使用给定的 4 个数字各一次' };
    }
    try {
        // Safe arithmetic parser check already ensured digits and +-*/(). only
        const val = Function(`"use strict"; return (${normalized});`)();
        if (typeof val !== 'number' || !Number.isFinite(val)) {
            return { valid: false, value: null, reason: '算式计算结果无效' };
        }
        return {
            valid: Math.abs(val - 24) < 1e-6,
            value: Math.round(val * 1000) / 1000,
            reason: Math.abs(val - 24) < 1e-6 ? undefined : `当前结果等于 ${Math.round(val * 100) / 100}，不等于 24`,
        };
    }
    catch {
        return { valid: false, value: null, reason: '算式语法有误' };
    }
}
// 7. Flash Memory grid
function createFlashMemoryTargets(gridSize = 4, targetCount = 5) {
    const total = gridSize * gridSize;
    // slice(0, targetCount) 对越界值是静默截断：-1 变成「去掉最后一个」（比请求少 1 个）、
    // 17/16 也只能给 16 个，与调用方请求的数量不符且没有任何提示，这里显式拒绝。
    if (!Number.isInteger(targetCount) || targetCount < 0 || targetCount > total) {
        throw new Error(`createFlashMemoryTargets: targetCount 必须是 0 到 ${total} 的整数（棋盘 ${gridSize}×${gridSize}），收到 ${targetCount}`);
    }
    return shuffleArray(Array.from({ length: total }, (_, i) => i)).slice(0, targetCount);
}
// 8. Flash Math
function createFlashMathRound(length = 5, maxVal = 35) {
    // length=0 时 numbers[0] 会把 Math.abs(undefined)=NaN 写进空数组并把它撑成长度 1，
    // 出题端拿到一道 NaN 题；这里显式拒绝而不是返回残缺结构。
    if (!Number.isInteger(length) || length < 1) {
        throw new Error(`createFlashMathRound: length 必须是 ≥1 的整数，收到 ${length}`);
    }
    const numbers = Array.from({ length }, () => {
        const sign = Math.random() < 0.25 ? -1 : 1;
        return sign * (0, math_js_1.randInt)(3, maxVal);
    });
    // keep first positive
    numbers[0] = Math.abs(numbers[0]);
    const answer = numbers.reduce((acc, n) => acc + n, 0);
    return { numbers, answer };
}
exports.STROOP_COLORS = [
    { id: 'red', label: '红', hex: '#E11D48' },
    { id: 'blue', label: '蓝', hex: '#2563EB' },
    { id: 'green', label: '绿', hex: '#16A34A' },
    { id: 'amber', label: '黄', hex: '#D97706' },
];
function createStroopTrial() {
    const wordObj = (0, math_js_1.pickRandom)(exports.STROOP_COLORS);
    const others = exports.STROOP_COLORS.filter((c) => c.id !== wordObj.id);
    const inkColor = Math.random() < 0.8 ? (0, math_js_1.pickRandom)(others) : wordObj;
    return {
        word: wordObj.label,
        inkColor,
        // 独立副本：返回模块常量本体时，任何消费方一次 options.sort()/原地交换都会
        // 永久改写 STROOP_COLORS，污染后续所有试验。元素本身只读，浅拷贝即可。
        options: [...exports.STROOP_COLORS],
    };
}
const CHIRAL_SHAPES = [
    [
        [0, 1, 1, 0],
        [0, 1, 0, 0],
        [0, 1, 0, 0],
        [0, 0, 1, 0],
    ],
    [
        [0, 1, 0, 0],
        [0, 1, 1, 0],
        [0, 0, 1, 1],
        [0, 0, 0, 1],
    ],
    [
        [1, 1, 0, 0],
        [0, 1, 0, 0],
        [0, 1, 1, 1],
        [0, 0, 1, 0],
    ],
    [
        [0, 1, 1, 0],
        [1, 1, 0, 0],
        [0, 1, 0, 0],
        [0, 1, 1, 0],
    ],
    [
        [1, 0, 0, 0],
        [1, 1, 1, 0],
        [0, 1, 0, 0],
        [0, 1, 1, 0],
    ],
];
function rotateGrid90(grid) {
    const n = grid.length;
    return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => grid[n - 1 - c][r]));
}
function flipGridH(grid) {
    return grid.map((row) => [...row].reverse());
}
function gridKey(grid) {
    return grid.map((r) => r.join('')).join('|');
}
function createShapeRotateTrial() {
    const base = (0, math_js_1.pickRandom)(CHIRAL_SHAPES);
    const rotCount = (0, math_js_1.randInt)(1, 3);
    let target = base;
    for (let i = 0; i < rotCount; i++)
        target = rotateGrid90(target);
    const mirror = flipGridH(base);
    const distractors = [];
    let m = mirror;
    for (let i = 0; i < 4; i++) {
        if (gridKey(m) !== gridKey(target)) {
            distractors.push(m);
        }
        m = rotateGrid90(m);
    }
    const uniqueDistractors = distractors.slice(0, 3);
    const options = shuffleArray([
        { grid: target, isMatch: true, angleLabel: `${rotCount * 90}°` },
        ...uniqueDistractors.map((g) => ({ grid: g, isMatch: false, angleLabel: '镜像干扰' })),
    ]);
    return { reference: base, options };
}
