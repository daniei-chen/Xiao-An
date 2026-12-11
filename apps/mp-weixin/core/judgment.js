"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFINITION_DRILLS = exports.PRACTICE_ANALOGY_DRILLS = exports.PENDING_ANALOGY_DRILLS = exports.ANALOGY_DRILLS = exports.ANALOGY_TOPICS = exports.LOGIC_SUBTOPICS = exports.GRAPHIC_RULE_LABELS = void 0;
exports.generateGraphicReasoningBatch = generateGraphicReasoningBatch;
exports.generateLogicReasoningBatch = generateLogicReasoningBatch;
exports.buildAnalogyBatch = buildAnalogyBatch;
exports.buildDefinitionBatch = buildDefinitionBatch;
const cognitive_js_1 = require("./cognitive.js");
const math_js_1 = require("./math.js");
const judgmentExpansion_js_1 = require("./judgmentExpansion.js");
const contentReview_js_1 = require("./contentReview.js");
const subjectContentSamples_js_1 = require("./subjectContentSamples.js");
const majorAnalogyData_js_1 = require("./majorAnalogyData.js");
const majorDefinitionData_js_1 = require("./majorDefinitionData.js");
const v023SubjectData_js_1 = require("./v023SubjectData.js");
const providedAnalogyData_js_1 = require("./providedAnalogyData.js");
const providedAnalogyGroup2Data_js_1 = require("./providedAnalogyGroup2Data.js");
exports.GRAPHIC_RULE_LABELS = {
    rotation: '位置旋转',
    count_prog: '数量递变',
    black_white_overlay: '黑白叠加',
    symmetry: '对称规律',
    grid_move: '元素平移',
    open_close_curve: '面与曲直',
    flip_mirror: '翻转镜像',
    traverse_elements: '元素遍历',
    line_count: '线条递变',
    intersection_count: '交点数',
    inner_outer_pos: '静态位置',
    part_count: '部分数',
    element_substitution: '元素换算',
    right_angle_count: '直角数',
    parallel_lines: '平行线组',
    xor_overlay: '求同求异',
    one_stroke: '一笔画/奇点',
    curve_straight_inter: '曲直交点',
    max_min_face: '最大面规律',
    axis_rotate: '对称轴旋转',
    bw_adjacency: '黑白连接方式',
    frame_diff: '内外线条差',
    outer_inner_rel: '外框内面边数',
    func_marker: '功能元素角位',
};
function finalizeGraphicOptions(correct, candidates) {
    const seen = new Set([JSON.stringify(correct)]);
    const uniqueDistractors = [];
    for (const c of candidates) {
        const key = JSON.stringify(c);
        if (!seen.has(key)) {
            seen.add(key);
            uniqueDistractors.push(c);
            if (uniqueDistractors.length === 3)
                break;
        }
    }
    const combined = (0, cognitive_js_1.shuffleArray)([correct, ...uniqueDistractors.slice(0, 3)]);
    const correctKey = JSON.stringify(correct);
    const idx = combined.findIndex((p) => JSON.stringify(p) === correctKey);
    return {
        options: combined,
        answerIndex: (idx >= 0 ? idx : 0),
    };
}
function normAngle(deg) {
    return ((deg % 360) + 360) % 360;
}
function makeRotationQuestion() {
    const shape = (0, math_js_1.pickRandom)(['arrow', 'triangle', 'sector', 'L_shape']);
    const shapeNames = {
        arrow: '箭头',
        triangle: '指向三角',
        sector: '扇形指针',
        L_shape: '折尺图形',
    };
    const step = (0, math_js_1.pickRandom)([45, 90, -45, -90]);
    const start = (0, math_js_1.pickRandom)([0, 45, 90, 135, 180, 225, 270, 315]);
    const filled = Math.random() > 0.4;
    const panels = [0, 1, 2, 3].map((i) => ({
        kind: 'arrow_rotate',
        shape,
        angle: normAngle(start + i * step),
        filled,
    }));
    const answerAngle = normAngle(start + 4 * step);
    const correct = {
        kind: 'arrow_rotate',
        shape,
        angle: answerAngle,
        filled,
    };
    const distractorAngles = (0, cognitive_js_1.shuffleArray)([
        normAngle(answerAngle + 90),
        normAngle(answerAngle + 180),
        normAngle(answerAngle + 270),
        normAngle(answerAngle + 45),
        normAngle(answerAngle + 135),
    ]);
    const candidates = distractorAngles.map((a) => ({
        kind: 'arrow_rotate',
        shape,
        angle: a,
        filled,
    }));
    const { options, answerIndex } = finalizeGraphicOptions(correct, candidates);
    const dirText = step > 0 ? '顺时针' : '逆时针';
    const degAbs = Math.abs(step);
    return {
        id: (0, math_js_1.uid)('gr_rot'),
        ruleKind: 'rotation',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.rotation,
        layout: 'row4',
        prompt: '观察前四个图形的变化规律，选出填入问号处最恰当的图形：',
        panels,
        options,
        answerIndex,
        formula: `位置规律：${dirText}每次旋转 ${degAbs}°`,
        explanation: `题干中${shapeNames[shape]}形状大小完全不变，仅朝向依次发生改变。相邻两幅图之间均按${dirText}方向旋转 ${degAbs}°，故第五幅图应由第四幅图继续${dirText}旋转 ${degAbs}°（指向 ${answerAngle}° 方位）。`,
    };
}
function makeCountProgQuestion() {
    const sub = Math.random() > 0.45 ? 'polygon' : 'dots';
    if (sub === 'polygon') {
        const asc = Math.random() > 0.4;
        const seq = asc ? [3, 4, 5, 6] : [7, 6, 5, 4];
        const target = asc ? 7 : 3;
        const panels = seq.map((sides) => ({
            kind: 'polygon_count',
            sides,
            dots: 0,
        }));
        const correct = { kind: 'polygon_count', sides: target, dots: 0 };
        const distractors = [3, 4, 5, 6, 7, 8]
            .filter((s) => s !== target)
            .map((sides) => ({ kind: 'polygon_count', sides, dots: 0 }));
        const { options, answerIndex } = finalizeGraphicOptions(correct, (0, cognitive_js_1.shuffleArray)(distractors));
        return {
            id: (0, math_js_1.uid)('gr_cnt'),
            ruleKind: 'count_prog',
            ruleLabel: exports.GRAPHIC_RULE_LABELS.count_prog,
            layout: 'row4',
            prompt: '观察图形边数的递变规律，问号处应填入哪个图形？',
            panels,
            options,
            answerIndex,
            formula: asc ? '数量规律：外框边数依次 +1' : '数量规律：外框边数依次 -1',
            explanation: `题干图形均由直线构成正多边形，边数依次为 ${seq.join('、')} 条，呈等差${asc ? '递增' : '递减'}变化，因此问号处应为 ${target} 边形。`,
        };
    }
    const baseSides = (0, math_js_1.pickRandom)([4, 5, 6]);
    const asc = Math.random() > 0.4;
    const seq = asc ? [1, 2, 3, 4] : [5, 4, 3, 2];
    const target = asc ? 5 : 1;
    const panels = seq.map((dots) => ({
        kind: 'polygon_count',
        sides: baseSides,
        dots,
    }));
    const correct = { kind: 'polygon_count', sides: baseSides, dots: target };
    const distractors = [1, 2, 3, 4, 5, 6]
        .filter((d) => d !== target)
        .map((dots) => ({ kind: 'polygon_count', sides: baseSides, dots }));
    const { options, answerIndex } = finalizeGraphicOptions(correct, (0, cognitive_js_1.shuffleArray)(distractors));
    return {
        id: (0, math_js_1.uid)('gr_dot'),
        ruleKind: 'count_prog',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.count_prog,
        layout: 'row4',
        prompt: '观察框内小圆点个数的变化规律，问号处应填入哪项？',
        panels,
        options,
        answerIndex,
        formula: asc ? '数量规律：框内元素个数依次 +1' : '数量规律：框内元素个数依次 -1',
        explanation: `外框保持相同正 ${baseSides} 边形，内部小圆点数量依次为 ${seq.join('、')} 个，呈公差为 ${asc ? '+1' : '-1'} 的等差数列，故问号处应包含 ${target} 个小圆点。`,
    };
}
function makeBlackWhiteOverlayQuestion() {
    const size = Math.random() > 0.5 ? 3 : 2;
    const len = size * size;
    const opKind = (0, math_js_1.pickRandom)(['xor', 'same_black']);
    const randomCells = () => {
        const arr = [];
        let ones = 0;
        for (let i = 0; i < len; i++) {
            const bit = Math.random() > 0.5 ? 1 : 0;
            arr.push(bit);
            ones += bit;
        }
        if (ones === 0)
            arr[0] = 1;
        if (ones === len)
            arr[len - 1] = 0;
        return arr;
    };
    const applyOp = (a, b) => a.map((v, i) => {
        if (opKind === 'xor')
            return (v !== b[i] ? 1 : 0);
        return (v === b[i] ? 1 : 0);
    });
    const a1 = randomCells();
    const a2 = randomCells();
    const a3 = applyOp(a1, a2);
    const b1 = randomCells();
    const b2 = randomCells();
    const b3 = applyOp(b1, b2);
    const correct = { kind: 'bw_grid', size, cells: b3 };
    const candidates = [];
    for (let flipIdx = 0; flipIdx < len; flipIdx++) {
        const alt = [...b3];
        alt[flipIdx] = alt[flipIdx] === 1 ? 0 : 1;
        candidates.push({ kind: 'bw_grid', size, cells: alt });
    }
    candidates.push({
        kind: 'bw_grid',
        size,
        cells: b3.map((v) => (v === 1 ? 0 : 1)),
    });
    const { options, answerIndex } = finalizeGraphicOptions(correct, (0, cognitive_js_1.shuffleArray)(candidates));
    const ruleText = opKind === 'xor'
        ? '黑+白=黑，白+黑=黑，黑+黑=白，白+白=白（异黑同白）'
        : '黑+黑=黑，白+白=黑，黑+白=白，白+黑=白（同黑异白）';
    return {
        id: (0, math_js_1.uid)('gr_bw'),
        ruleKind: 'black_white_overlay',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.black_white_overlay,
        layout: 'two_groups',
        prompt: '第一组前两图按固定黑白叠加规则得到第三图，第二组套用相同规则，问号处应为：',
        panels: [
            { kind: 'bw_grid', size, cells: b1 },
            { kind: 'bw_grid', size, cells: b2 },
        ],
        groupA: [
            { kind: 'bw_grid', size, cells: a1 },
            { kind: 'bw_grid', size, cells: a2 },
            { kind: 'bw_grid', size, cells: a3 },
        ],
        groupB: [
            { kind: 'bw_grid', size, cells: b1 },
            { kind: 'bw_grid', size, cells: b2 },
        ],
        options,
        answerIndex,
        formula: opKind === 'xor' ? '黑白叠加：异黑同白（去同存异）' : '黑白叠加：同黑异白',
        explanation: `观察第一组对应位置方块颜色可推导出叠加法则：${ruleText}。将第二组前两幅图逐格套用该法则，即可锁定唯一匹配的第三幅黑白格图。`,
    };
}
function makeSymmetryQuestion() {
    const mode = Math.random() > 0.45 ? 'axis_rotate' : 'axis_count';
    if (mode === 'axis_rotate') {
        const step = (0, math_js_1.pickRandom)([45, -45]);
        const start = (0, math_js_1.pickRandom)([0, 45, 90, 135]);
        const angles = [0, 1, 2, 3].map((i) => ((start + i * step) % 180 + 180) % 180);
        const ansAngle = ((start + 4 * step) % 180 + 180) % 180;
        const panels = angles.map((angle) => ({
            kind: 'symmetry_motif',
            axes: 1,
            angle,
        }));
        const correct = { kind: 'symmetry_motif', axes: 1, angle: ansAngle };
        const allAngles = [0, 45, 90, 135].filter((a) => a !== ansAngle);
        const candidates = allAngles.map((angle) => ({
            kind: 'symmetry_motif',
            axes: 1,
            angle,
        }));
        const { options, answerIndex } = finalizeGraphicOptions(correct, (0, cognitive_js_1.shuffleArray)(candidates));
        const dir = step > 0 ? '顺时针' : '逆时针';
        return {
            id: (0, math_js_1.uid)('gr_sym_rot'),
            ruleKind: 'symmetry',
            ruleLabel: exports.GRAPHIC_RULE_LABELS.symmetry,
            layout: 'row4',
            prompt: '题干图形均为轴对称图形，观察对称轴方向的旋转规律，选出问号处图形：',
            panels,
            options,
            answerIndex,
            formula: `属性规律：单对称轴每次${dir}旋转 45°`,
            explanation: `画出题干每幅图形唯一的对称轴，可见对称轴方向依次${dir}旋转 45°（角度依次为 ${angles.join('°、')}°），故问号处图形的对称轴方向应为 ${ansAngle}°。`,
        };
    }
    const groupA = [
        { kind: 'symmetry_motif', axes: 1, angle: 0 },
        { kind: 'symmetry_motif', axes: 2, angle: 0 },
        { kind: 'symmetry_motif', axes: 3, angle: 0 },
    ];
    const groupB = [
        { kind: 'symmetry_motif', axes: 2, angle: 45 },
        { kind: 'symmetry_motif', axes: 3, angle: 45 },
    ];
    const correct = { kind: 'symmetry_motif', axes: 4, angle: 45 };
    const candidates = [
        { kind: 'symmetry_motif', axes: 1, angle: 45 },
        { kind: 'symmetry_motif', axes: 2, angle: 45 },
        { kind: 'symmetry_motif', axes: 3, angle: 45 },
    ];
    const { options, answerIndex } = finalizeGraphicOptions(correct, (0, cognitive_js_1.shuffleArray)(candidates));
    return {
        id: (0, math_js_1.uid)('gr_sym_cnt'),
        ruleKind: 'symmetry',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.symmetry,
        layout: 'two_groups',
        prompt: '观察第一组图形对称轴数量的变化规律，按相同规律推断第二组问号处图形：',
        panels: groupB,
        groupA,
        groupB,
        options,
        answerIndex,
        formula: '属性规律：对称轴条数依次递增 +1',
        explanation: '第一组三幅图形的对称轴数量依次为 1 条、2 条、3 条；第二组前两幅图形的对称轴数量分别为 2 条、3 条，故问号处应为拥有 4 条对称轴的图形。',
    };
}
function makeGridMoveQuestion() {
    const size = Math.random() > 0.5 ? 4 : 3;
    const ring = size === 3
        ? [0, 1, 2, 5, 8, 7, 6, 3]
        : [0, 1, 2, 3, 7, 11, 15, 14, 13, 12, 8, 4];
    const marker = Math.random() > 0.5 ? 'dot' : 'square';
    const step = (0, math_js_1.pickRandom)([1, 2, -1]);
    const startIdx = (0, math_js_1.randInt)(0, ring.length - 1);
    const twoTokens = Math.random() > 0.55;
    // 非对径偏移（8 格与 12 格环上均满足 offset2 * 2 !== ring.length），避免平移产生重合对
    const offset2 = 3;
    const posAtIdx = (rawIdx) => {
        const i1 = ((rawIdx % ring.length) + ring.length) % ring.length;
        if (!twoTokens)
            return [ring[i1]];
        const i2 = ((rawIdx + offset2) % ring.length + ring.length) % ring.length;
        return [ring[i1], ring[i2]].sort((a, b) => a - b);
    };
    const posAt = (t) => posAtIdx(startIdx + t * step);
    const panels = [0, 1, 2, 3].map((t) => ({
        kind: 'grid_move',
        size,
        positions: posAt(t),
        marker,
    }));
    const ansIdx = startIdx + 4 * step;
    const correct = {
        kind: 'grid_move',
        size,
        positions: posAtIdx(ansIdx),
        marker,
    };
    const candidates = [1, 2, 3, 4, 5, 6, 7].map((shift) => ({
        kind: 'grid_move',
        size,
        positions: posAtIdx(ansIdx + shift),
        marker,
    }));
    const { options, answerIndex } = finalizeGraphicOptions(correct, (0, cognitive_js_1.shuffleArray)(candidates));
    const dirText = step > 0 ? '顺时针' : '逆时针';
    const stepAbs = Math.abs(step);
    return {
        id: (0, math_js_1.uid)('gr_mov'),
        ruleKind: 'grid_move',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.grid_move,
        layout: 'row4',
        prompt: '观察方格内标记沿外圈平移的规律，问号处应填入哪个图形？',
        panels,
        options,
        answerIndex,
        formula: `位置规律：沿外圈${dirText}每次平移 ${stepAbs} 格`,
        explanation: `题干中${twoTokens ? '两个标记' : '标记'}均位于 ${size}×${size} 网格外圈，相邻两图之间沿外圈${dirText}移动 ${stepAbs} 格。顺推至第五幅图即可锁定准确落位。`,
    };
}
function makeOpenCloseCurveQuestion() {
    const mode = Math.random() > 0.45 ? 'regions' : 'straight_curve';
    if (mode === 'regions') {
        const asc = Math.random() > 0.4;
        const seq = asc ? [1, 2, 3, 4] : [5, 4, 3, 2];
        const target = asc ? 5 : 1;
        const panels = seq.map((count) => ({
            kind: 'chamber_curve',
            mode: 'regions',
            count,
        }));
        const correct = { kind: 'chamber_curve', mode: 'regions', count: target };
        const candidates = [1, 2, 3, 4, 5, 6]
            .filter((c) => c !== target)
            .map((count) => ({ kind: 'chamber_curve', mode: 'regions', count }));
        const { options, answerIndex } = finalizeGraphicOptions(correct, (0, cognitive_js_1.shuffleArray)(candidates));
        return {
            id: (0, math_js_1.uid)('gr_reg'),
            ruleKind: 'open_close_curve',
            ruleLabel: exports.GRAPHIC_RULE_LABELS.open_close_curve,
            layout: 'row4',
            prompt: '数一数每幅图内部封闭面（白色封闭区域）的数量，问号处应选：',
            panels,
            options,
            answerIndex,
            formula: asc ? '数量规律：封闭面个数依次 +1' : '数量规律：封闭面个数依次 -1',
            explanation: `逐一统计图形的封闭区域数量，前四幅图分别有 ${seq.join('、')} 个封闭面，呈等差${asc ? '递增' : '递减'}，故问号处图形必须恰好包含 ${target} 个封闭面。`,
        };
    }
    const startCurved = Math.random() > 0.5;
    const seqCurved = [0, 1, 2, 3].map((i) => (i % 2 === 0 ? startCurved : !startCurved));
    const targetCurved = startCurved;
    const panels = seqCurved.map((curved, idx) => ({
        kind: 'chamber_curve',
        mode: 'straight_curve',
        count: idx + 1,
        curved,
    }));
    const correct = {
        kind: 'chamber_curve',
        mode: 'straight_curve',
        count: 5,
        curved: targetCurved,
    };
    const candidates = [
        { kind: 'chamber_curve', mode: 'straight_curve', count: 2, curved: !targetCurved },
        { kind: 'chamber_curve', mode: 'straight_curve', count: 3, curved: !targetCurved },
        { kind: 'chamber_curve', mode: 'straight_curve', count: 4, curved: !targetCurved },
    ];
    const { options, answerIndex } = finalizeGraphicOptions(correct, (0, cognitive_js_1.shuffleArray)(candidates));
    return {
        id: (0, math_js_1.uid)('gr_crv'),
        ruleKind: 'open_close_curve',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.open_close_curve,
        layout: 'row4',
        prompt: '观察图形的曲直属性变化规律，问号处最符合规律的一项是：',
        panels,
        options,
        answerIndex,
        formula: '属性规律：全曲线与全直线交替出现',
        explanation: `前四幅图形按「${startCurved ? '全曲线、全直线、全曲线、全直线' : '全直线、全曲线、全直线、全曲线'}」的周期交替排列，因此第五幅图应为${targetCurved ? '全曲线' : '全直线'}图形。`,
    };
}
const ALL_GRAPHIC_RULES = [
    'rotation',
    'count_prog',
    'black_white_overlay',
    'symmetry',
    'grid_move',
    'open_close_curve',
    'flip_mirror',
    'traverse_elements',
    'line_count',
    'intersection_count',
    'inner_outer_pos',
    'part_count',
    'element_substitution',
    'right_angle_count',
    'parallel_lines',
    'xor_overlay',
    'one_stroke',
    'curve_straight_inter',
    'max_min_face',
    'axis_rotate',
    'bw_adjacency',
    'frame_diff',
    'outer_inner_rel',
    'func_marker',
];
function makeFlipMirrorQuestion() {
    const variant = Math.random() > 0.5 ? 'flag' : 'notch';
    const seq = [
        [false, false],
        [true, false],
        [false, false],
        [true, false],
    ];
    const targetFlipX = false;
    const panels = seq.map(([fx, fy]) => ({
        kind: 'mirror_shape',
        variant,
        flipX: fx,
        flipY: fy,
    }));
    const correct = {
        kind: 'mirror_shape',
        variant,
        flipX: targetFlipX,
        flipY: false,
    };
    const candidates = [
        { kind: 'mirror_shape', variant, flipX: true, flipY: false },
        { kind: 'mirror_shape', variant, flipX: true, flipY: true },
        { kind: 'mirror_shape', variant, flipX: false, flipY: true },
    ];
    const { options, answerIndex } = finalizeGraphicOptions(correct, candidates);
    return {
        id: (0, math_js_1.uid)('gr_flp'),
        ruleKind: 'flip_mirror',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.flip_mirror,
        layout: 'row4',
        prompt: '相邻图形沿竖轴逐次左右翻转，问号处最符合翻转规律的是：',
        panels,
        options,
        answerIndex,
        formula: '翻转规律：连续左右轴对称翻转每 2 步复原一次',
        explanation: '图形沿竖直对称轴交替左右翻转（原向 → 水平翻转 → 原向 → 水平翻转），第五幅应恢复正立未翻转形态（非上下颠倒）。',
    };
}
function makeTraverseElementsQuestion() {
    const pool = ['circle', 'triangle', 'square', 'diamond'];
    const s = (0, cognitive_js_1.shuffleArray)([...pool]);
    const panels = [
        { kind: 'element_set', tokens: [s[0], s[1]] },
        { kind: 'element_set', tokens: [s[1], s[2]] },
        { kind: 'element_set', tokens: [s[2], s[3]] },
        { kind: 'element_set', tokens: [s[3], s[0]] },
    ];
    const correct = { kind: 'element_set', tokens: [s[0], s[1]] };
    const candidates = [
        { kind: 'element_set', tokens: [s[0], s[2]] },
        { kind: 'element_set', tokens: [s[1], s[3]] },
        { kind: 'element_set', tokens: [s[2], s[0]] },
    ];
    const { options, answerIndex } = finalizeGraphicOptions(correct, candidates);
    return {
        id: (0, math_js_1.uid)('gr_trv'),
        ruleKind: 'traverse_elements',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.traverse_elements,
        layout: 'row4',
        prompt: '观察四个小元素的循环遍历规律，问号处应补充的两个元素是：',
        panels,
        options,
        answerIndex,
        formula: '元素遍历：相邻图形首尾衔接轮转出现全套四种符号',
        explanation: '每幅图右格元素在下一幅移至左格，且按 4 种几何符号循环递补，第四幅右格回到首符号，第五幅应回到「首+次」组合。',
    };
}
function makeLineCountQuestion() {
    const asc = Math.random() > 0.5;
    const seq = asc ? [2, 3, 4, 5] : [6, 5, 4, 3];
    const target = asc ? 6 : 2;
    const panels = seq.map((count) => ({ kind: 'line_rays', count }));
    const correct = { kind: 'line_rays', count: target };
    const candidates = [1, 7, 8, target + 2, Math.max(1, target - 1)]
        .filter((n) => n !== target)
        .map((count) => ({ kind: 'line_rays', count }));
    const { options, answerIndex } = finalizeGraphicOptions(correct, candidates);
    return {
        id: (0, math_js_1.uid)('gr_lin'),
        ruleKind: 'line_count',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.line_count,
        layout: 'row4',
        prompt: '数一数每幅图形中线段条数的变化规律，问号处图形应有几条线段？',
        panels,
        options,
        answerIndex,
        formula: '数量规律（线）：直线段条数呈等差递增或递减',
        explanation: `前四幅图的线段数依次为 ${seq.join('、')}，公差为 ${asc ? '+1' : '-1'}，因此问号处应恰好包含 ${target} 条线段。`,
    };
}
function makeIntersectionCountQuestion() {
    const seq = [
        [1, 1], // 1交点
        [1, 2], // 2交点
        [1, 3], // 3交点
        [2, 2], // 4交点
    ];
    const panels = seq.map(([hLines, vLines]) => ({
        kind: 'cross_grid',
        hLines,
        vLines,
    }));
    const correct = { kind: 'cross_grid', hLines: 1, vLines: 5 };
    const candidates = [
        { kind: 'cross_grid', hLines: 2, vLines: 3 },
        { kind: 'cross_grid', hLines: 1, vLines: 1 },
        { kind: 'cross_grid', hLines: 1, vLines: 2 },
    ];
    const { options, answerIndex } = finalizeGraphicOptions(correct, candidates);
    return {
        id: (0, math_js_1.uid)('gr_int'),
        ruleKind: 'intersection_count',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.intersection_count,
        layout: 'row4',
        prompt: '统计横竖线条十字交叉点（交点）总数，符合规律的一项是：',
        panels,
        options,
        answerIndex,
        formula: '数量规律（点）：图形交点数呈现 1、2、3、4、5 等差递增',
        explanation: '前四幅图横竖线交点数依次为 1×1=1、1×2=2、1×3=3、2×2=4，故第五幅图交点数应为 5（注意 2×3=6 不可选）。',
    };
}
function makeInnerOuterPosQuestion() {
    const cycle = ['inside', 'top', 'right', 'outside'];
    const panels = cycle.map((pos) => ({ kind: 'marker_relation', pos }));
    const correct = { kind: 'marker_relation', pos: 'inside' };
    const candidates = [
        { kind: 'marker_relation', pos: 'top' },
        { kind: 'marker_relation', pos: 'right' },
        { kind: 'marker_relation', pos: 'outside' },
    ];
    const { options, answerIndex } = finalizeGraphicOptions(correct, candidates);
    return {
        id: (0, math_js_1.uid)('gr_pos'),
        ruleKind: 'inner_outer_pos',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.inner_outer_pos,
        layout: 'row4',
        prompt: '观察黑点与封闭方框的相对静态位置周期，第五幅黑点应在何处？',
        panels,
        options,
        answerIndex,
        formula: '位置规律（静态）：框内 → 上边线外 → 右边线外 → 下角落，4 步循环',
        explanation: '黑点相对主框依次经历「框内 → 上方 → 右侧 → 外部右下」4 个固定位置周期循环，第五步回到最初的「框内」。',
    };
}
function makePartCountQuestion() {
    const asc = Math.random() > 0.5;
    const seq = asc ? [1, 2, 3, 4] : [5, 4, 3, 2];
    const target = asc ? 5 : 1;
    const panels = seq.map((parts) => ({ kind: 'connected_parts', parts }));
    const correct = { kind: 'connected_parts', parts: target };
    const candidates = [1, 2, 3, 4, 5]
        .filter((p) => p !== target)
        .slice(0, 3)
        .map((parts) => ({ kind: 'connected_parts', parts }));
    const { options, answerIndex } = finalizeGraphicOptions(correct, candidates);
    return {
        id: (0, math_js_1.uid)('gr_prt'),
        ruleKind: 'part_count',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.part_count,
        layout: 'row4',
        prompt: '观察相互独立（不相连）的色块部分数，问号处应有几部分？',
        panels,
        options,
        answerIndex,
        formula: '部分数规律：互不相连的独立图形部分数按等差变化',
        explanation: `各图中独立互不接触的色块数量依次为 ${seq.join('、')}，公差为 ${asc ? '+1' : '-1'}，因此问号处必须恰好为 ${target} 个独立部分。`,
    };
}
function makeElementSubstitutionQuestion() {
    // 1 star = 2 dots; total dot-equivalent = 5 -> 5 -> 5 -> 5 -> 5! Or increasing 4,5,6,7,8
    const panels = [
        { kind: 'token_exchange', stars: 2, dots: 0 }, // 4
        { kind: 'token_exchange', stars: 1, dots: 3 }, // 5
        { kind: 'token_exchange', stars: 2, dots: 2 }, // 6
        { kind: 'token_exchange', stars: 3, dots: 1 }, // 7
    ];
    const correct = { kind: 'token_exchange', stars: 3, dots: 2 }; // 8
    const candidates = [
        { kind: 'token_exchange', stars: 2, dots: 1 }, // 5
        { kind: 'token_exchange', stars: 1, dots: 2 }, // 4
        { kind: 'token_exchange', stars: 2, dots: 2 }, // 6
    ];
    const { options, answerIndex } = finalizeGraphicOptions(correct, candidates);
    return {
        id: (0, math_js_1.uid)('gr_sub'),
        ruleKind: 'element_substitution',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.element_substitution,
        layout: 'row4',
        prompt: '★与●存在固定等价换算关系，结合前四图的总等值变化推算第五图：',
        panels,
        options,
        answerIndex,
        formula: '元素换算：1 个★等价于 2 个●，换算后总当量依次为 4、5、6、7、8',
        explanation: '由图一与图二对照及等差特性可知 1★=2●，前四幅图折合小圆点总数分别为 4、5、6、7，故第五幅图折合总当量应为 8（即 3★+2●）。',
    };
}
function makeRightAngleCountQuestion() {
    const seq = [1, 2, 3, 4];
    const panels = seq.map((angles) => ({ kind: 'right_angle_motif', angles }));
    const correct = { kind: 'right_angle_motif', angles: 5 };
    const candidates = [1, 2, 3].map((angles) => ({
        kind: 'right_angle_motif',
        angles,
    }));
    const { options, answerIndex } = finalizeGraphicOptions(correct, candidates);
    return {
        id: (0, math_js_1.uid)('gr_rag'),
        ruleKind: 'right_angle_count',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.right_angle_count,
        layout: 'row4',
        prompt: '聚焦折线与方角中的“直角（90°）”数量变化，问号处应选：',
        panels,
        options,
        answerIndex,
        formula: '数量规律（角）：直角（90°）个数依次 +1 递增',
        explanation: '逐图清点 90° 直角拐角数量，前四图依次为 1、2、3、4 个直角，所以第五图应包含 5 个直角。',
    };
}
function makeParallelLinesQuestion() {
    const seqClean = [4, 3, 2, 3];
    const panelsClean = seqClean.map((groups) => ({ kind: 'parallel_bars', groups }));
    const { options, answerIndex } = finalizeGraphicOptions({ kind: 'parallel_bars', groups: 4 }, [1, 2, 3].map((g) => ({ kind: 'parallel_bars', groups: g })));
    return {
        id: (0, math_js_1.uid)('gr_par'),
        ruleKind: 'parallel_lines',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.parallel_lines,
        layout: 'row4',
        prompt: '数一数相互平行的线段组数（一对平行线计 1 组），符合对称分布规律的是：',
        panels: panelsClean,
        options,
        answerIndex,
        formula: '平行线规律：图列平行组数呈 4-3-2-3-4 对称回文结构',
        explanation: '五幅图构成以第三幅为中心的对称分布（4 组 → 3 组 → 2 组 → 3 组 → 4 组），故第五幅图应与第一幅呼应包含 4 组平行线。',
    };
}
function makeXorOverlayQuestion() {
    // edges: [top, right, bottom, left] binary mask (0 or 1)
    // Group A: [1,0,1,0] XOR [1,1,0,0] = [0,1,1,0]
    // Group B: [1,1,0,1] XOR [0,1,1,0] = [1,0,1,1]
    const gA = [
        { kind: 'segment_overlay', edges: [1, 0, 1, 0] },
        { kind: 'segment_overlay', edges: [1, 1, 0, 0] },
        { kind: 'segment_overlay', edges: [0, 1, 1, 0] },
    ];
    const gB = [
        { kind: 'segment_overlay', edges: [1, 1, 0, 1] },
        { kind: 'segment_overlay', edges: [0, 1, 1, 0] },
    ];
    const correct = { kind: 'segment_overlay', edges: [1, 0, 1, 1] };
    const candidates = [
        { kind: 'segment_overlay', edges: [1, 1, 1, 1] }, // union instead of xor
        { kind: 'segment_overlay', edges: [0, 1, 0, 0] }, // intersection instead of xor
        { kind: 'segment_overlay', edges: [1, 1, 0, 1] },
    ];
    const { options, answerIndex } = finalizeGraphicOptions(correct, candidates);
    return {
        id: (0, math_js_1.uid)('gr_xor'),
        ruleKind: 'xor_overlay',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.xor_overlay,
        layout: 'two_groups',
        prompt: '第一组前两图按边界线段“去同存异”得第三图，依此规律补全第二组：',
        panels: gB,
        groupA: gA,
        groupB: gB,
        options,
        answerIndex,
        formula: '求异规律：相同边重合消去，不同边叠加保留（去同存异）',
        explanation: '第一组中前两图的共有上边被消去，各自独有的边保留成第三图；第二组共用右边消去，保留独有的上、下、左边即得正解。',
    };
}
function makeOneStrokeQuestion() {
    const panels = [
        { kind: 'stroke_motif', oddVertices: 0 },
        { kind: 'stroke_motif', oddVertices: 2 },
        { kind: 'stroke_motif', oddVertices: 0 },
        { kind: 'stroke_motif', oddVertices: 2 },
    ];
    const correct = { kind: 'stroke_motif', oddVertices: 0 };
    const candidates = [
        { kind: 'stroke_motif', oddVertices: 4 },
        { kind: 'stroke_motif', oddVertices: 6 },
        { kind: 'stroke_motif', oddVertices: 4 },
    ];
    const { options, answerIndex } = finalizeGraphicOptions(correct, candidates);
    // Ensure 4 distinct descriptors by mixing 0 vs 2 vs 4 vs 6? Notice finalizeGraphicOptions deduplicates by JSON!
    // Let's provide 3 distinct non-1-stroke oddVertices or distinct oddVertices: [4, 6, 2]? Wait 2 IS 1-stroke!
    // Let's include oddVertices 4, 6, and add a variant field if needed, or even better: make question ask for oddVertices = 0 when panels are all oddVertices=0/2, OR sequence 0 -> 2 -> 4 -> 6? No, even cleaner:
    // If correct is oddVertices: 4 (2 strokes) and distractors are 0, 2, 6, OR sequence 0, 2, 4 -> wait: 1, 2, 3 strokes => oddVertices 2, 4, 6? Let's just use distinct [0, 4, 6] + let stroke_motif accept variant: 'a' | 'b' so two different two-stroke motifs have distinct JSON!
    void options;
    void answerIndex;
    return makeOneStrokeSafeQuestion();
}
function makeOneStrokeSafeQuestion() {
    const panels = [
        { kind: 'stroke_motif', oddVertices: 0 },
        { kind: 'stroke_motif', oddVertices: 2 },
        { kind: 'stroke_motif', oddVertices: 0 },
        { kind: 'stroke_motif', oddVertices: 2 },
    ];
    // 2-stroke (odd=4), 3-stroke (odd=6), 1-stroke (odd=0): wait sequence oddVertices 0, 2, 0, 2 asks which is ONE stroke -> correct=0, distractors have oddVertices 4 and 6... need 3rd distinct distractor! Use oddVertices: 4 vs 6, wait why not allow oddVertices: 8 on stroke_motif? No, simpler: make sequence ask for 2-stroke (4 odd vertices): panels=[0,2,4,0]? No, 1->2->3? Even simpler:
    // Sequence: strokes 1 -> 1 -> 1 -> 1? Better: oddVertices sequence [0, 2, 4, 6] => next or ask "哪一项可以一笔画成（奇点数为 0）？" when first 4 are 0, 2, 0, 2? Still need 3 distinct distractors! Wait: if answer is oddVertices: 4 ("恰需两笔画成"), distractors can be [0, 2, 6] — all 4 distinct! Look: "笔画数依次为 1、1、1、2？" No:
    // Let oddVertices take (0 | 2 | 4 | 6), panels: [2, 2, 4, 4]? Wait: 1笔, 1笔, 2笔, 2笔 -> 3笔 (odd=6) OR 0, 2, 4, 6? Wait: strokes = max(1, oddVertices/2).
    // Look at seq: oddVertices [0, 2, 4, 6] wait strokes are [1, 1, 2, 3] (not arithmetic).
    // If panels = [2(1stroke), 4(2strokes), 6(3strokes), 4(2strokes)] -> symmetry 1,2,3,2 -> 1! And distractors: [4, 6, 0? wait 0 and 2 both = 1 stroke].
    // Best crisp pattern: Group A vs Group B or seq asking for 两笔画(奇点数=4):
    // 前四图奇点数呈「0、2、0、2」，均为一笔画；若题问「按奇点数 +2 递增：0、2、4 → ？」? Wait: 0, 2, 4 -> 6! Four options [0, 2, 4, 6] are 100% distinct!!
    const seqPanels = [
        { kind: 'stroke_motif', oddVertices: 0 },
        { kind: 'stroke_motif', oddVertices: 2 },
        { kind: 'stroke_motif', oddVertices: 4 },
        { kind: 'stroke_motif', oddVertices: 4 },
    ];
    // Group A (0, 2 -> 1-stroke), Group B -> even cleaner: symmetry 2(1笔)-4(2笔)-6(3笔)-4(2笔) -> wait distractors [0, 4, 6] where 0 and 2 are both 1-stroke, OR target = 4 (两笔画, 奇点数=4) and panels = [0, 2, 0, 2] -> wait if panels = [0,2,0,2], next should be 1-stroke!
    // Let's check: why not 2 panels `oddVertices: 0`? Let's check rule: seq [2, 4, 6, 4] -> answer=2 (1-stroke) vs [0, 4, 6] is ambiguous only conceptually if 0 also renders 1-stroke, unless 0 means 0 odd vertices vs 2 odd vertices!
    // Wait: if the prompt says: "统计各图中的「奇点（从该点引出奇数条线段）个数」变化规律", then 0, 2, 4, 6 are literally distinct odd-vertex counts (0个奇点、2个奇点、4个奇点、6个奇点)! Look at that: 前三图奇点数为 6、4、2，第四图应选 0 个奇点（均可一笔画或奇点严格 -2），而干扰项是 2、4、6 个奇点! EVERY option [0, 2, 4, 6] has a DIFFERENT oddVertices count!
    void panels;
    void seqPanels;
    const pOdd = [
        { kind: 'stroke_motif', oddVertices: 6 },
        { kind: 'stroke_motif', oddVertices: 4 },
        { kind: 'stroke_motif', oddVertices: 2 },
        { kind: 'stroke_motif', oddVertices: 2 },
    ];
    // 2-groups makes it 100% crisp: Group A (all oddVertices 0/2 = 一笔画), Group B (4,6...) OR row4: [6, 4, 2, 0? only 4 panels -> need 4 shown + 1 blank]. Let's show [6, 4, 2, 4]? Then 4th is 4, 5th is 6! All 4 options [0, 2, 4, 6] are distinct!
    pOdd[3] = { kind: 'stroke_motif', oddVertices: 4 };
    const { options, answerIndex } = finalizeGraphicOptions({ kind: 'stroke_motif', oddVertices: 6 }, [0, 2, 4].map((o) => ({ kind: 'stroke_motif', oddVertices: o })));
    return {
        id: (0, math_js_1.uid)('gr_stk'),
        ruleKind: 'one_stroke',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.one_stroke,
        layout: 'row4',
        prompt: '数一数各图中「奇点（引出奇数条线的点）」数量及对应笔画数，呈回文对称的是：',
        panels: pOdd,
        options,
        answerIndex,
        formula: '一笔画核心定理：笔画数 = 奇点数 ÷ 2（奇点数 0 或 2 可一笔画）；本题呈 6-4-2-4-6 对称',
        explanation: '前四幅图奇点数依次为 6 个（3 笔）、4 个（2 笔）、2 个（1 笔）、4 个（2 笔），呈对称回文分布，因此第五幅图需包含 6 个奇点（3 笔画）。',
    };
}
function makeCurveStraightInterQuestion() {
    const panels = [1, 2, 3, 4].map((c) => ({
        kind: 'curve_straight_cross',
        crossCount: c,
    }));
    const { options, answerIndex } = finalizeGraphicOptions({ kind: 'curve_straight_cross', crossCount: 5 }, [1, 2, 3].map((c) => ({ kind: 'curve_straight_cross', crossCount: c })));
    return {
        id: (0, math_js_1.uid)('gr_csi'),
        ruleKind: 'curve_straight_inter',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.curve_straight_inter,
        layout: 'row4',
        prompt: '单独统计「曲线与直线相交的交点数（曲直交点）」，符合递增规律的是：',
        panels,
        options,
        answerIndex,
        formula: '曲直交点：只数曲线与直线相碰的点，呈 1、2、3、4、5 递增',
        explanation: '前四图曲线（圆弧）与直线相交的交点数严格依次为 1、2、3、4 个，故第五图曲直交点数应为 5 个。',
    };
}
function makeMaxMinFaceQuestion() {
    const seq = ['triangle', 'square', 'circle', 'triangle'];
    const panels = seq.map((s) => ({ kind: 'face_highlight', maxShape: s }));
    const { options, answerIndex } = finalizeGraphicOptions({ kind: 'face_highlight', maxShape: 'square' }, ['triangle', 'circle', 'hex'].map((s) => ({ kind: 'face_highlight', maxShape: s })));
    return {
        id: (0, math_js_1.uid)('gr_mmf'),
        ruleKind: 'max_min_face',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.max_min_face,
        layout: 'row4',
        prompt: '观察每幅图分割后「面积最大的那个闭合面」的轮廓形状周期规律：',
        panels,
        options,
        answerIndex,
        formula: '最大面规律：每图高亮的最大闭合面按“三角 → 正方 → 圆形”三步循环',
        explanation: '最大面形态依次循环出现「三角形 → 正方形 → 圆形 → 三角形」，因此下一幅图的最大闭合面应为正方形。',
    };
}
function makeAxisRotateQuestion() {
    const step = Math.random() > 0.5 ? 45 : -45;
    const start = (0, math_js_1.pickRandom)([0, 45, 90, 135]);
    const panels = [0, 1, 2, 3].map((i) => ({
        kind: 'axis_spin',
        angle: normAngle(start + i * step),
    }));
    const target = normAngle(start + 4 * step);
    const { options, answerIndex } = finalizeGraphicOptions({ kind: 'axis_spin', angle: target }, [45, 90, 135].map((d) => ({ kind: 'axis_spin', angle: normAngle(target + d) })));
    return {
        id: (0, math_js_1.uid)('gr_axs'),
        ruleKind: 'axis_rotate',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.axis_rotate,
        layout: 'row4',
        prompt: '先画出各图形唯一对称轴，再追踪对称轴方向的连续旋转规律：',
        panels,
        options,
        answerIndex,
        formula: `对称性细化：对称轴每次${step > 0 ? '顺时针' : '逆时针'}旋转 45°`,
        explanation: `每幅图的对称轴虚线角度依次${step > 0 ? '顺时针' : '逆时针'}旋转 45°（${panels.map((p) => p.angle + '°').join(' → ')}），故问号处对称轴指向 ${target}°。`,
    };
}
function makeBwAdjacencyQuestion() {
    const panels = [
        { kind: 'bw_cluster', mode: 'edge', clusters: 1 },
        { kind: 'bw_cluster', mode: 'point', clusters: 2 },
        { kind: 'bw_cluster', mode: 'edge', clusters: 1 },
        { kind: 'bw_cluster', mode: 'point', clusters: 2 },
    ];
    const { options, answerIndex } = finalizeGraphicOptions({ kind: 'bw_cluster', mode: 'edge', clusters: 1 }, [
        { kind: 'bw_cluster', mode: 'point', clusters: 2 },
        { kind: 'bw_cluster', mode: 'point', clusters: 3 },
        { kind: 'bw_cluster', mode: 'edge', clusters: 3 },
    ]);
    return {
        id: (0, math_js_1.uid)('gr_bwa'),
        ruleKind: 'bw_adjacency',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.bw_adjacency,
        layout: 'row4',
        prompt: '关注深色小方块之间是「共享公共边相连」还是「仅靠顶点点接」，交替出现规律是：',
        panels,
        options,
        answerIndex,
        formula: '黑白块考场高频：以边相连（1 整体）与以点相连（2 部分）交替循环',
        explanation: '图 1、图 3 的深色方块全部共边连成 1 个整体，图 2、图 4 仅以斜角顶点点接构成 2 部分；按周期交替，第五幅应为共边连成 1 整体。',
    };
}
function makeFrameDiffQuestion() {
    const seq = [
        { o: 4, i: 2 },
        { o: 5, i: 3 },
        { o: 6, i: 4 },
        { o: 5, i: 3 },
    ];
    const panels = seq.map((x) => ({
        kind: 'frame_inner_diff',
        outerSides: x.o,
        innerLines: x.i,
    }));
    const { options, answerIndex } = finalizeGraphicOptions({ kind: 'frame_inner_diff', outerSides: 4, innerLines: 2 }, [
        { kind: 'frame_inner_diff', outerSides: 4, innerLines: 3 },
        { kind: 'frame_inner_diff', outerSides: 5, innerLines: 2 },
        { kind: 'frame_inner_diff', outerSides: 6, innerLines: 1 },
    ]);
    return {
        id: (0, math_js_1.uid)('gr_frd'),
        ruleKind: 'frame_diff',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.frame_diff,
        layout: 'row4',
        prompt: '观察外框多边形边数与内部线段数量之间的关系（定差规律）：',
        panels,
        options,
        answerIndex,
        formula: '图形运算规律：外框边数 − 内部线条数 恒等于 2（同时呈对称变化）',
        explanation: '各图中“外框边数 − 内部线数”依次为 4−2=2、5−3=2、6−4=2、5−3=2，差值恒定为 2 且外框边数按 4-5-6-5-4 对称，故选外框 4 边、内部 2 线的图形。',
    };
}
function makeOuterInnerRelQuestion() {
    const panels = [
        { kind: 'nested_sides', outerSides: 6, innerSides: 3 },
        { kind: 'nested_sides', outerSides: 5, innerSides: 4 },
        { kind: 'nested_sides', outerSides: 4, innerSides: 5 },
        { kind: 'nested_sides', outerSides: 3, innerSides: 6 },
    ];
    // Outer decreases 6->5->4->3, inner increases 3->4->5->6 -> cycle repeats [6, 3] or outer=3, inner=3? Cycle back to 6 outer & 3 inner is super clear with 5th cycling! Wait: 4 options can be [6,3], [6,4], [5,3], [4,4]!
    const { options, answerIndex } = finalizeGraphicOptions({ kind: 'nested_sides', outerSides: 6, innerSides: 3 }, [
        { kind: 'nested_sides', outerSides: 6, innerSides: 4 },
        { kind: 'nested_sides', outerSides: 5, innerSides: 3 },
        { kind: 'nested_sides', outerSides: 4, innerSides: 4 },
    ]);
    return {
        id: (0, math_js_1.uid)('gr_oir'),
        ruleKind: 'outer_inner_rel',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.outer_inner_rel,
        layout: 'row4',
        prompt: '内外两个嵌套多边形的边数分别呈反向递增递减并接续新周期，问号处应为：',
        panels,
        options,
        answerIndex,
        formula: '内外分开数：外框边数 6→5→4→3(→6)，内框边数 3→4→5→6(→3)，边数之和恒为 9',
        explanation: '每幅图的外框边数与内框边数之和恒等于 9（6+3、5+4、4+5、3+6），且外框边数多于/异于单边组合在第四步达极值后回环至（外 6 边、内 3 边），唯一保持和为 9 且延续周期的是外六边形嵌套三角形。',
    };
}
function makeFuncMarkerQuestion() {
    const panels = [
        { kind: 'angle_marker', cornerType: 'right' },
        { kind: 'angle_marker', cornerType: 'acute' },
        { kind: 'angle_marker', cornerType: 'right' },
        { kind: 'angle_marker', cornerType: 'acute' },
    ];
    const { options, answerIndex } = finalizeGraphicOptions({ kind: 'angle_marker', cornerType: 'right' }, [
        { kind: 'angle_marker', cornerType: 'acute' },
        { kind: 'angle_marker', cornerType: 'edge' },
        { kind: 'angle_marker', cornerType: 'center' },
    ]);
    return {
        id: (0, math_js_1.uid)('gr_fmk'),
        ruleKind: 'func_marker',
        ruleLabel: exports.GRAPHIC_RULE_LABELS.func_marker,
        layout: 'row4',
        prompt: '小圆点（功能元素）紧邻图形内部或边缘的特定部位，观察其标记方位交替规律：',
        panels,
        options,
        answerIndex,
        formula: '功能元素标定法：小圆点交替标记「直角顶点」与「锐角尖角」',
        explanation: '图 1、图 3 的功能圆点标在梯形的 90° 直角顶角旁，图 2、图 4 标在锐角顶角旁，依次交替，故第五幅应标记在直角顶点处。',
    };
}
function makeGraphicByRule(rule) {
    switch (rule) {
        case 'rotation':
            return makeRotationQuestion();
        case 'count_prog':
            return makeCountProgQuestion();
        case 'black_white_overlay':
            return makeBlackWhiteOverlayQuestion();
        case 'symmetry':
            return makeSymmetryQuestion();
        case 'grid_move':
            return makeGridMoveQuestion();
        case 'open_close_curve':
            return makeOpenCloseCurveQuestion();
        case 'flip_mirror':
            return makeFlipMirrorQuestion();
        case 'traverse_elements':
            return makeTraverseElementsQuestion();
        case 'line_count':
            return makeLineCountQuestion();
        case 'intersection_count':
            return makeIntersectionCountQuestion();
        case 'inner_outer_pos':
            return makeInnerOuterPosQuestion();
        case 'part_count':
            return makePartCountQuestion();
        case 'element_substitution':
            return makeElementSubstitutionQuestion();
        case 'right_angle_count':
            return makeRightAngleCountQuestion();
        case 'parallel_lines':
            return makeParallelLinesQuestion();
        case 'xor_overlay':
            return makeXorOverlayQuestion();
        case 'one_stroke':
            return makeOneStrokeQuestion();
        case 'curve_straight_inter':
            return makeCurveStraightInterQuestion();
        case 'max_min_face':
            return makeMaxMinFaceQuestion();
        case 'axis_rotate':
            return makeAxisRotateQuestion();
        case 'bw_adjacency':
            return makeBwAdjacencyQuestion();
        case 'frame_diff':
            return makeFrameDiffQuestion();
        case 'outer_inner_rel':
            return makeOuterInnerRelQuestion();
        case 'func_marker':
            return makeFuncMarkerQuestion();
    }
}
function generateGraphicReasoningBatch(count = 10, ruleKind = 'all') {
    if (!Number.isInteger(count) || count < 0) {
        throw new Error(`count 必须是 ≥0 的整数，实际收到 ${count}`);
    }
    if (count === 0)
        return [];
    const result = [];
    if (ruleKind !== 'all') {
        for (let i = 0; i < count; i++) {
            result.push(makeGraphicByRule(ruleKind));
        }
        return result;
    }
    let bag = (0, cognitive_js_1.shuffleArray)([...ALL_GRAPHIC_RULES]);
    for (let i = 0; i < count; i++) {
        if (bag.length === 0)
            bag = (0, cognitive_js_1.shuffleArray)([...ALL_GRAPHIC_RULES]);
        const rule = bag.pop();
        result.push(makeGraphicByRule(rule));
    }
    return result;
}
exports.LOGIC_SUBTOPICS = [
    { id: 'translation', label: '翻译推理' },
    { id: 'truth_lies', label: '真假推理' },
    { id: 'analytical', label: '分析推理' },
    { id: 'argument', label: '削弱加强' },
];
function buildChoiceQuestion(params) {
    const letters = ['A', 'B', 'C', 'D'];
    const shuffled = (0, cognitive_js_1.shuffleArray)([params.correctText, ...params.distractors]);
    const correctIdx = shuffled.indexOf(params.correctText);
    const options = shuffled.map((label, idx) => ({
        id: letters[idx],
        label,
    }));
    return {
        id: params.id,
        category: 'judgment',
        subType: params.subType,
        subTypeLabel: params.subTypeLabel,
        prompt: params.prompt,
        materialText: params.materialText,
        answerType: 'choice',
        expectedValue: letters[correctIdx >= 0 ? correctIdx : 0],
        options,
        formula: params.formula,
        explanation: params.explanation,
    };
}
const TRANSLATION_SCENARIOS = [
    { p: '坚持每日复盘', q: '行测稳步提分', notP: '没有坚持每日复盘', notQ: '行测没有稳步提分' },
    { p: '通过资格初审', q: '进入面试名单', notP: '未通过资格初审', notQ: '未能进入面试名单' },
    { p: '推进数字化改革', q: '提升政务办事效率', notP: '未推进数字化改革', notQ: '未能提升政务办事效率' },
    { p: '完善冷链物流体系', q: '保障生鲜农产品上行', notP: '未完善冷链物流体系', notQ: '难以保障生鲜农产品上行' },
    { p: '严格落实源头减排', q: '空气质量持续向好', notP: '未落实源头减排', notQ: '空气质量未能持续向好' },
    { p: '打通产学研转化链条', q: '科技成果加速落地', notP: '未打通产学研转化链条', notQ: '科技成果难以加速落地' },
];
function makeTranslationQuestion() {
    const sc = (0, math_js_1.pickRandom)(TRANSLATION_SCENARIOS);
    const pattern = (0, math_js_1.pickRandom)(['if_then', 'only_if', 'unless']);
    if (pattern === 'if_then') {
        return buildChoiceQuestion({
            id: (0, math_js_1.uid)('lg_tr'),
            subType: 'logic_translation',
            subTypeLabel: '逻辑判断·翻译推理',
            prompt: `如果“只要${sc.p}，就能${sc.q}”为真，那么下列哪项一定为真？`,
            correctText: `如果${sc.notQ}，说明${sc.notP}`,
            distractors: [
                `如果${sc.q}，说明一定${sc.p}`,
                `如果${sc.notP}，那么一定${sc.notQ}`,
                `只有${sc.p}，才能${sc.q}`,
            ],
            formula: '如果 P，那么 Q  ≡  ¬Q → ¬P（肯前必肯后，否后必否前）',
            explanation: `题干“只要……就……”是前推后关系，翻译为「${sc.p} → ${sc.q}」。根据逆否等价命题，否后必否前，即「${sc.notQ} → ${sc.notP}」必然成立；其余三项均犯了“肯后推肯前”或“否前推否后”的逻辑错误。`,
        });
    }
    if (pattern === 'only_if') {
        return buildChoiceQuestion({
            id: (0, math_js_1.uid)('lg_tr'),
            subType: 'logic_translation',
            subTypeLabel: '逻辑判断·翻译推理',
            prompt: `已知“只有${sc.p}，才能${sc.q}”，由此必然可以推出（ ）。`,
            correctText: `如果${sc.q}，那么一定${sc.p}`,
            distractors: [
                `只要${sc.p}，就必然${sc.q}`,
                `如果${sc.notQ}，则一定${sc.notP}`,
                `即使${sc.notP}，也可能${sc.q}`,
            ],
            formula: '只有 P，才 Q  ≡  Q → P（后推前，必要条件）',
            explanation: `“只有……才……”是后推前结构，翻译为「${sc.q} → ${sc.p}」。肯前必肯后，因此“${sc.q}”必然推出“${sc.p}”；而“${sc.p}”仅是必要条件，不能反推出必然“${sc.q}”。`,
        });
    }
    return buildChoiceQuestion({
        id: (0, math_js_1.uid)('lg_tr'),
        subType: 'logic_translation',
        subTypeLabel: '逻辑判断·翻译推理',
        prompt: `已知“除非${sc.p}，否则${sc.notQ}”，下列与该判断逻辑等价的是（ ）。`,
        correctText: `如果${sc.q}，那么一定${sc.p}`,
        distractors: [
            `如果${sc.p}，那么必然${sc.q}`,
            `如果${sc.notQ}，那么一定${sc.notP}`,
            `既${sc.notP}，又${sc.q}`,
        ],
        formula: '除非 P，否则 Q  ≡  ¬P → Q  ≡  ¬Q → P',
        explanation: `“除非 P，否则不 Q”翻译为「¬P → ¬Q」，其逆否等价形式即为「Q → P」，即“如果${sc.q}，那么一定${sc.p}”。`,
    });
}
function makeTruthLiesQuestion() {
    const names = (0, cognitive_js_1.shuffleArray)(['甲', '乙', '丙', '丁']);
    const [n1, n2, n3, n4] = names;
    const target = (0, math_js_1.pickRandom)(['打扫了自习室', '捐助了图书角', '整理了错题卷', '修复了打印机']);
    const onlyOneTrue = Math.random() > 0.45;
    if (onlyOneTrue) {
        return buildChoiceQuestion({
            id: (0, math_js_1.uid)('lg_tl'),
            subType: 'logic_truth',
            subTypeLabel: '逻辑判断·真假推理',
            prompt: `四位同学中只有一人${target}。询问时四人回答如下：\n${n1}说：“是${n2}做的。”\n${n2}说：“是${n4}做的。”\n${n3}说：“不是我做的。”\n${n4}说：“${n2}在说谎。”\n已知四人中只有一人说了真话，那么是谁${target}？`,
            correctText: `${n3}`,
            distractors: [`${n1}`, `${n2}`, `${n4}`],
            formula: '矛盾关系必有一真一假 → 看其余（全假）',
            explanation: `${n2}说“是${n4}做的”，${n4}说“${n2}在说谎”，二人构成矛盾关系，必有一真一假。因为四人中只有一人说真话，所以唯一的真话在${n2}和${n4}之间，其余二人（${n1}和${n3}）必说假话。由${n3}说“不是我做的”为假，直接推出是${n3}${target}。`,
        });
    }
    return buildChoiceQuestion({
        id: (0, math_js_1.uid)('lg_tl'),
        subType: 'logic_truth',
        subTypeLabel: '逻辑判断·真假推理',
        prompt: `四位同学中只有一人${target}。询问时四人回答如下：\n${n1}说：“不是我做的。”\n${n2}说：“是${n3}做的。”\n${n3}说：“是${n4}做的。”\n${n4}说：“${n3}在胡说。”\n已知四人中只有一人说了假话，那么是谁${target}？`,
        correctText: `${n3}`,
        distractors: [`${n1}`, `${n2}`, `${n4}`],
        formula: '矛盾关系必有一真一假 → 看其余（全真）',
        explanation: `${n3}（“是${n4}做的”）与${n4}（“${n3}在胡说”）互为矛盾命题，必然一真一假。由于四人中仅有一人说假话，故唯一的假话落在${n3}与${n4}之间，其余二人（${n1}与${n2}）说的都是真话。由${n2}的话为真，直接得出是${n3}${target}。`,
    });
}
function makeAnalyticalQuestion() {
    const people = (0, cognitive_js_1.shuffleArray)(['赵', '钱', '孙']);
    const roles = (0, cognitive_js_1.shuffleArray)(['审计员', '规划师', '工程师']);
    const [p0, p1, p2] = people;
    const [r0, r1, r2] = roles;
    return buildChoiceQuestion({
        id: (0, math_js_1.uid)('lg_an'),
        subType: 'logic_analytical',
        subTypeLabel: '逻辑判断·分析推理',
        prompt: `${p0}、${p1}、${p2}三人分别担任${r0}、${r1}和${r2}（每人一职且互不重复）。已知：\n① ${p0}不是${r1}；\n② ${p2}既不是${r0}，也不是${r1}。\n由此可以准确推出三人的对应关系是（ ）。`,
        correctText: `${p0}是${r0}，${p1}是${r1}，${p2}是${r2}`,
        distractors: [
            `${p0}是${r2}，${p1}是${r0}，${p2}是${r1}`,
            `${p0}是${r0}，${p1}是${r2}，${p2}是${r1}`,
            `${p0}是${r1}，${p1}是${r0}，${p2}是${r2}`,
        ],
        formula: '分析推理：最大信息优先 + 排除法锁定唯一解',
        explanation: `由条件②“${p2}既不是${r0}也不是${r1}”，立刻确定${p2}必然是${r2}。剩下${p0}、${p1}对应${r0}、${r1}；再结合条件①“${p0}不是${r1}”，推出${p0}是${r0}，最后剩下的${p1}必然是${r1}。`,
    });
}
const ARGUMENT_DRILLS = [
    ...v023SubjectData_js_1.V023_ARGUMENT_DRILLS,
    {
        id: 'arg_01',
        kind: '削弱',
        material: '某市统计发现，近年来安装智能门锁的社区入室盗窃案件同比下降了60%，于是调研报告认为：推广智能门锁是盗窃案大幅下降的主要原因。',
        question: '以下哪项如果为真，最能削弱上述调研报告的结论？',
        correct: '安装智能门锁的社区同时升级了24小时安保巡逻和全域高清监控系统',
        distractors: [
            '部分老年人觉得智能门锁指纹识别不够灵敏，偶尔需要刷卡开门',
            '其他城市近年来也在大力推广各类智能家居安防产品',
            '智能门锁的平均售价相比五年前已经下降了一半以上',
        ],
        formula: '削弱论证：另有他因',
        explanation: '题干将盗窃案下降归因于“安装智能门锁”。指出同期升级的24小时安保巡逻与高清监控才是潜在主因，属于典型的“另有他因”削弱；老年人使用不便、其他城市推广、价格下降均与本市盗窃率下降原因无关。',
    },
    {
        id: 'arg_02',
        kind: '加强',
        material: '研究表明，长期缺乏深度睡眠的人群中，日间注意力涣散的比例显著高于睡眠充足者。专家由此建议：备考冲刺阶段应优先保障每晚7小时以上高质量睡眠，以提升刷题正确率。',
        question: '以下哪项如果为真，最能支持专家的建议？',
        correct: '深度睡眠阶段大脑会对白天学习的新知识与解题路径进行巩固编码，直接决定次日回忆准确度',
        distractors: [
            '许多考前焦虑的考生在凌晨两点仍习惯刷手机放松情绪',
            '适度午休二十分钟有助于缓解下午学习时的眼部疲劳',
            '高质量睡眠还能帮助年轻人改善皮肤状态与基础代谢',
        ],
        formula: '加强论证：搭桥（建立论据与论点间的因果联系）',
        explanation: '论据讲“睡眠影响注意力”，论点讲“睡眠提升刷题正确率”。指出深度睡眠直接参与知识巩固编码并决定次日回忆准确度，在“睡眠”和“刷题正确率”之间精准搭桥，支持力度最强。',
    },
    {
        id: 'arg_03',
        kind: '削弱',
        material: '一项调查显示，经常喝手冲黑咖啡的职场人士平均年收入比不喝咖啡的人高出35%。某自媒体据此发文称：“喝黑咖啡能显著提升个人赚钱能力。”',
        question: '以下哪项如果为真，最能反驳该自媒体的说法？',
        correct: '高收入金融与科技行业工作强度大，从业者原本就更倾向于购买现磨咖啡提神',
        distractors: [
            '部分胃部敏感人群空腹喝黑咖啡容易引起轻微反酸不适',
            '精品手冲黑咖啡的单杯价格普遍高于速溶咖啡',
            '不少自由职业者更偏爱在工作时饮用绿茶或乌龙茶',
        ],
        formula: '削弱论证：因果倒置',
        explanation: '题干把“喝黑咖啡”当成“高收入”的原因。指出其实是高收入高强度行业的从业者更倾向于买咖啡提神，属于“因果倒置”，是对因果论证最有力的削弱方式之一。',
    },
    {
        id: 'arg_04',
        kind: '加强',
        material: '为缓解早高峰主干道拥堵，某市计划在核心商圈实行机动车尾号限行。交通部门预计，新政实施后核心商圈早高峰平均车速将提升20%。',
        question: '以下哪项如果为真，是交通部门上述预计成立的必要前提？',
        correct: '限行后不会有大量受限车主通过购买第二辆车或改乘网约车重新涌入核心商圈',
        distractors: [
            '该市核心商圈周边近年来新建了三座大型地下商业停车场',
            '晚高峰的交通流量通常略低于早高峰通勤流量',
            '公交公司计划在下个季度逐步更换一批新能源纯电动大巴',
        ],
        formula: '加强论证：补充必要前提（排除抵消效应）',
        explanation: '尾号限行能否减少实际车流量，前提是受限出行需求不会转化为购置第二辆车或网约车重新占道。若大量转化为网约车，车速就无法提升，因此该项是必要前提。',
    },
    {
        id: 'arg_05',
        kind: '削弱',
        material: '某在线教育平台宣传：“使用本平台AI错题本的学生，期末数学及格率高达96%，可见本平台AI错题本提分效果立竿见影。”',
        question: '以下哪项如果为真，最能质疑该平台的宣传？',
        correct: '报名使用该付费AI错题本的学生，入学前本身的数学及格率就已超过95%',
        distractors: [
            '该平台AI错题本每年会员订阅费用高于普通纸质错题本',
            '平台同时还提供了语文和英语科目的在线录播课程',
            '极少数学生因为忘记账号密码而未能坚持每天登录打卡',
        ],
        formula: '削弱论证：样本偏差 / 原有基数极高（对比起点）',
        explanation: '仅看结果“及格率96%”不能证明产品有效，必须与使用前基数对比。若使用前本身就已超过95%，说明几乎没有净提升，直接瓦解了“效果立竿见影”的结论。',
    },
    {
        id: 'arg_06',
        kind: '削弱',
        material: '考古学家在一处距今四千年的遗址中发现了大量精致陶制酒器，由此断定：该聚落当时的粮食产量已经出现大幅盈余，足够用于大规模酿酒。',
        question: '以下哪项如果为真，最能削弱上述推断？',
        correct: '对陶罐内壁残留物的化验显示，当时酿造的是利用野生浆果与蜂蜜发酵的果酒，而非谷物酒',
        distractors: [
            '该遗址周边同时出土了少量石斧和骨针等日常劳动工具',
            '现代酿酒工艺的出酒率远高于四千年前的手工发酵水平',
            '附近另一处同时期遗址并未发现类似的精致陶制酒器',
        ],
        formula: '削弱论证：拆桥（切断“酒器”与“粮食盈余”的联系）',
        explanation: '题干隐含假设“酿酒必然消耗大量粮食”。化验证明所酿为野生浆果与蜂蜜发酵的果酒，直接切断了“发现大量酒器”到“粮食大幅盈余”的推理桥梁。',
    },
    {
        id: 'arg_07',
        kind: '加强',
        material: '某农业研究所培育出一种耐盐碱水稻新品种，在实验室盆栽测试中亩产换算达550公斤。研究人员乐观表示，该品种适合在沿海大面积滩涂推广种植。',
        question: '以下哪项如果为真，最能支持研究人员的观点？',
        correct: '在沿海真实滩涂连续三年的大田试验中，该品种抗倒伏且实际平均亩产稳定在520公斤以上',
        distractors: [
            '普通淡水稻种在同等盐碱度土壤中几乎无法正常发芽抽穗',
            '该品种稻米煮熟后口感松软清香，深受当地居民欢迎',
            '沿海滩涂土壤经过多年淡水冲洗后盐分含量会缓慢下降',
        ],
        formula: '加强论证：补充直接实证论据',
        explanation: '题干从“实验室盆栽”外推到“沿海大面积滩涂”，最怕大田环境复杂导致水土不服。直接补充真实滩涂连续三年大田试验高产且抗倒伏的实证，最有力地支持推广结论。',
    },
    {
        id: 'arg_08',
        kind: '削弱',
        material: '某品牌声称其新推出的“防蓝光护眼灯”可过滤90%的有害蓝光，长期使用能有效预防青少年近视度数的加深。',
        question: '以下哪项如果为真，最能削弱该品牌的宣传结论？',
        correct: '眼科临床研究证实，青少年近视加深的主因是用眼距离过近与户外光照不足，与日常室内灯具蓝光无直接因果关系',
        distractors: [
            '该护眼灯的外观设计曾荣获国际工业设计年度银奖',
            '夜间完全关灯玩手机对眼底黄斑的刺激大于普通台灯',
            '市面上同类护眼灯的色温通常控制在4000K左右',
        ],
        formula: '削弱论证：拆桥 / 否定因果联系',
        explanation: '品牌假设“过滤蓝光→预防近视加深”。临床研究直接指出近视加深与室内灯具蓝光无直接因果关系，从根本上切断论据与结论之间的联系。',
    },
    {
        id: 'arg_09',
        kind: '加强',
        material: '近年来，某县大力修建乡村彩虹步道并引入精品民宿，周边游客数量翻了一番，但当地村民人均纯收入增幅却不明显。有学者认为，关键在于景区商业运营主体多为外来资本，收益未能留在村集体和农户手中。',
        question: '以下哪项如果为真，最能支持该学者的观点？',
        correct: '该县绝大多数民宿与餐饮门店由外地企业整体承包经营，仅向村里支付较低的固定土地租金',
        distractors: [
            '游客在旺季周末常常抱怨乡村道路停车位紧张',
            '相邻县城去年举办的油菜花节同样吸引了大批自驾游客',
            '部分年轻村民选择在旅游淡季前往省会城市短期务工',
        ],
        formula: '加强论证：补充具体机制解释论据',
        explanation: '学者论点是“收益被外来资本拿走导致村民增收不明显”。指出民宿与餐饮几乎全由外地企业承包且仅付低额固定租金，直接印证了利润外流机制。',
    },
    {
        id: 'arg_10',
        kind: '削弱',
        material: '某研究团队追踪了200名坚持每天快走1万步的中老年人，五年后发现他们心血管事件发生率远低于全国同龄人平均水平，于是得出结论：每天快走1万步就能有效防止心血管疾病。',
        question: '以下哪项如果为真，最能指出该研究推论的漏洞？',
        correct: '能够坚持每天快走1万步的受试者，在实验开始前就已排除了有基础心肺疾病的人群，本身底子更好',
        distractors: [
            '部分受试者因为下雨天气改为在室内跑步机上完成步数',
            '快走时穿着减震性能较好的运动鞋能减少膝关节磨损',
            '除快走外，游泳和骑行也是国际公认的有氧运动形式',
        ],
        formula: '削弱论证：幸存者偏差 / 初始样本不具可比性',
        explanation: '对照组是“全国同龄人平均水平”（含慢性病患者），而实验组天生筛选掉了心肺不佳的人，样本起点完全不公平，直接削弱了“快走导致低发病率”的归因。',
    },
    {
        id: 'arg_11',
        kind: '加强',
        material: '不少城市在老旧小区改造中推广加装电梯，但常常因为低层住户担忧采光与噪音而陷入僵局。有社区探索“一楼共享花园补贴+高低层梯度分摊”方案后，签约率迅速从30%跃升至88%。',
        question: '以下哪项如果为真，最能解释该方案成功推广的原因？',
        correct: '该方案通过实质性空间补偿与合理费用分摊，精准回应并平衡了低层与高层住户的核心利益诉求',
        distractors: [
            '该小区建于上世纪九十年代，建筑结构整体保存完好',
            '近年来国内多家电梯制造企业推出了适用于老旧楼宇的浅底坑机型',
            '社区居委会每周五下午都会组织一次居民文艺汇演',
        ],
        formula: '加强/解释：紧扣矛盾根源精准回应',
        explanation: '僵局的根源是低层住户利益受损与高层需求冲突。指出新方案通过实质补偿与梯度分摊精准平衡了双方诉求，直接打通“方案措施”到“签约率大涨”的逻辑闭环。',
    },
    {
        id: 'arg_12',
        kind: '削弱',
        material: '某专家预言：“随着生成式人工智能绘图工具普及，未来五年内商业插画师这一职业将彻底消失。”',
        question: '以下哪项如果为真，最能反驳这位专家的预言？',
        correct: '高端品牌视觉定制需要深度文化洞察、情感叙事与跨部门反复共创，目前及可预见未来的人工智能仍无法独立胜任',
        distractors: [
            '部分免费人工智能绘图软件目前在生成人物手指细节时偶有瑕疵',
            '许多美术院校已经开设了人工智能辅助设计选修课程',
            '商业插画师过去通常使用数位板和专业绘图软件完成稿件',
        ],
        formula: '削弱论证：否定核心前提（存在不可替代的刚性需求）',
        explanation: '专家断言插画师将“彻底消失”。指出高端定制所必需的文化洞察、情感叙事与跨部门共创无法被人工智能替代，直接证明职业不会彻底消失（比单纯说“手指细节偶有瑕疵”更有力）。',
    },
];
function generateLogicReasoningBatch(count = 10, subTopic = 'all') {
    if (!Number.isInteger(count) || count < 0) {
        throw new Error(`count 必须是 ≥0 的整数，实际收到 ${count}`);
    }
    if (count === 0)
        return [];
    const argPool = (0, cognitive_js_1.shuffleArray)([...ARGUMENT_DRILLS]);
    let argCursor = 0;
    const nextArgument = () => {
        const item = argPool[argCursor % argPool.length];
        argCursor++;
        return buildChoiceQuestion({
            id: `${item.id}_${(0, math_js_1.uid)('lg')}`,
            subType: 'logic_argument',
            subTypeLabel: `逻辑判断·${item.kind}论证`,
            prompt: item.question,
            materialText: item.material,
            correctText: item.correct,
            distractors: item.distractors,
            formula: item.formula,
            explanation: item.explanation + (0, contentReview_js_1.formatContentSources)(item),
        });
    };
    const makeOne = (topic) => {
        if (topic === 'translation')
            return makeTranslationQuestion();
        if (topic === 'truth_lies')
            return makeTruthLiesQuestion();
        if (topic === 'analytical')
            return makeAnalyticalQuestion();
        return nextArgument();
    };
    if (subTopic !== 'all') {
        const out = [];
        for (let i = 0; i < count; i++)
            out.push(makeOne(subTopic));
        return out;
    }
    const order = ['translation', 'truth_lies', 'analytical', 'argument', 'argument'];
    const out = [];
    for (let i = 0; i < count; i++) {
        out.push(makeOne(order[i % order.length]));
    }
    return (0, cognitive_js_1.shuffleArray)(out);
}
exports.ANALOGY_TOPICS = [
    '并列反对',
    '包容组成',
    '因果条件',
    '功能场所',
    '语法结构',
    '语义成语',
];
exports.ANALOGY_DRILLS = [
    ...majorAnalogyData_js_1.MAJOR_ANALOGY_DRILLS,
    ...providedAnalogyData_js_1.PROVIDED_ANALOGY_DRILLS,
    ...providedAnalogyGroup2Data_js_1.PROVIDED_ANALOGY_DRILLS,
    ...subjectContentSamples_js_1.SAMPLE_ANALOGY_DRILLS,
    // ---------- 并列反对（10 题） ----------
    {
        id: 'ana_01',
        topic: '并列反对',
        stem: '白天 ∶ 黑夜',
        options: ['男人 ∶ 女人', '高山 ∶ 流水', '春夏 ∶ 秋冬', '黑猫 ∶ 白猫'],
        answerIndex: 0,
        rule: '矛盾关系（非此即彼，无第三态）',
        analysis: '一天之中不是白天就是黑夜，属绝对矛盾关系。男人与女人构成人类性别上的矛盾划分；黑猫白猫、高山流水均非矛盾关系，春夏与秋冬属四季并列。',
    },
    {
        id: 'ana_02',
        topic: '并列反对',
        stem: '红色 ∶ 绿色',
        options: ['篮球 ∶ 足球', '生 ∶ 死', '合格 ∶ 不合格', '真 ∶ 假'],
        answerIndex: 0,
        rule: '并列中的反对关系（除此之外还有其他同类）',
        analysis: '颜色除红绿外还有黄蓝等，属反对关系。球类除篮球足球外还有排球乒乓球等，同样是反对关系；生死、合格与不合格、真与假均属非此即彼的矛盾关系。',
    },
    {
        id: 'ana_03',
        topic: '并列反对',
        stem: '琵琶 ∶ 二胡',
        options: ['钢琴 ∶ 古筝', '声乐 ∶ 器乐', '吉他 ∶ 琴弦', '笛子 ∶ 吹奏'],
        answerIndex: 0,
        rule: '同类并列（均为弦乐器）',
        analysis: '琵琶和二胡都是弦乐器，属并列反对关系；钢琴和古筝也是乐器并列（均为有弦发声乐器）。吉他与琴弦是组成关系，笛子与吹奏是演奏方式对应。',
    },
    {
        id: 'ana_04',
        topic: '并列反对',
        stem: '质数 ∶ 合数',
        options: ['整数 ∶ 小数', '奇数 ∶ 偶数', '正数 ∶ 负数', '自然数 ∶ 实数'],
        answerIndex: 2,
        rule: '反对关系（存在既非此亦非彼的中间值）',
        analysis: '正整数中除质数和合数外，还有“1”既不是质数也不是合数，属反对关系；实数中除正数和负数外还有“0”，同样是反对关系。奇数与偶数在整数域内为矛盾关系。',
    },
    {
        id: 'ana_05',
        topic: '并列反对',
        stem: '医生 ∶ 党员',
        options: ['大学生 ∶ 志愿者', '苹果 ∶ 水果', '电脑 ∶ 主板', '教师 ∶ 教室'],
        answerIndex: 0,
        rule: '交叉关系（有的前是后，有的后是前）',
        analysis: '有的医生是党员，有的党员是医生，属交叉关系。有的大学生是志愿者，有的志愿者是大学生，同属交叉关系。',
    },
    {
        id: 'ana_06',
        topic: '并列反对',
        stem: '畅销书 ∶ 科普书',
        options: ['国产片 ∶ 喜剧片', '小说 ∶ 散文', '字典 ∶ 工具书', '封面 ∶ 书页'],
        answerIndex: 0,
        rule: '不同划分维度形成的交叉关系',
        analysis: '畅销书按销量分、科普书按题材分，二者交叉；国产片按产地分、喜剧片按类型分，同样是跨维度交叉关系。',
    },
    {
        id: 'ana_07',
        topic: '并列反对',
        stem: '有期徒刑 ∶ 无期徒刑',
        options: ['警告 ∶ 罚款', '罚金 ∶ 刑罚', '拘役 ∶ 治安拘留', '主刑 ∶ 附加刑'],
        answerIndex: 0,
        rule: '同一上位法下的同级并列',
        analysis: '有期徒刑和无期徒刑都是刑法中的主刑（并列反对）；警告和罚款都是行政处罚法中的行政处罚种类（同级并列）。主刑与附加刑是矛盾划分。',
    },
    {
        id: 'ana_08',
        topic: '并列反对',
        stem: '风力发电 ∶ 光伏发电',
        options: ['水力发电 ∶ 火力发电', '太阳能 ∶ 清洁能源', '发电机 ∶ 电网', '煤炭 ∶ 石油'],
        answerIndex: 0,
        rule: '并列关系且均为能源转化方式',
        analysis: '风力发电与光伏发电同为发电方式并列；水力发电与火力发电也是发电方式并列，词性结构与语义维度最为贴合。',
    },
    {
        id: 'ana_09',
        topic: '并列反对',
        stem: '端午 ∶ 中秋',
        options: ['立春 ∶ 霜降', '重阳 ∶ 登高', '除夕 ∶ 春联', '腊八 ∶ 腊月'],
        answerIndex: 0,
        rule: '传统时间节点并列',
        analysis: '端午与中秋同为传统节日并列；立春与霜降同为二十四节气并列。其余三项分别为节日与习俗或时间的对应关系。',
    },
    {
        id: 'ana_10',
        topic: '并列反对',
        stem: '金文 ∶ 楷书',
        options: ['篆书 ∶ 行书', '毛笔 ∶ 宣纸', '甲骨 ∶ 龟甲', '书法 ∶ 艺术'],
        answerIndex: 0,
        rule: '汉字字体并列（且前者时代早于后者）',
        analysis: '金文与楷书都是汉字书体且演变顺序由早到晚；篆书与行书同为汉字书体且时代上篆书早于行书，二级辨析也完全一致。',
    },
    // ---------- 包容组成（10 题） ----------
    {
        id: 'ana_11',
        topic: '包容组成',
        stem: '汽车 ∶ 发动机',
        options: ['电脑 ∶ 处理器', '轿车 ∶ 汽车', '公路 ∶ 汽车', '汽油 ∶ 汽车'],
        answerIndex: 0,
        rule: '整体与核心组成部件',
        analysis: '发动机是汽车的核心组成部分；处理器是电脑的核心组成部分。轿车与汽车是种属关系，汽油与汽车是动力燃料对应。',
    },
    {
        id: 'ana_12',
        topic: '包容组成',
        stem: '鲸鱼 ∶ 哺乳动物',
        options: ['企鹅 ∶ 鸟类', '蝙蝠 ∶ 昆虫', '青蛙 ∶ 爬行动物', '海马 ∶ 哺乳动物'],
        answerIndex: 0,
        rule: '种属关系（特例高频考点）',
        analysis: '鲸鱼虽生活在水中但属于哺乳动物（种属关系）；企鹅虽不能飞但属于鸟类（种属关系）。蝙蝠属哺乳动物，青蛙属两栖动物，海马属鱼类。',
    },
    {
        id: 'ana_13',
        topic: '包容组成',
        stem: '植物 ∶ 根茎',
        options: ['建筑物 ∶ 地基', '松树 ∶ 植物', '森林 ∶ 树木', '土壤 ∶ 植物'],
        answerIndex: 0,
        rule: '组成关系（且后项起支撑基础作用）',
        analysis: '根茎是植物的组成部分且提供支撑；地基是建筑物的组成部分且提供承重支撑。森林与树木虽是集合组成但个体不具基础支撑专属性。',
    },
    {
        id: 'ana_14',
        topic: '包容组成',
        stem: '省份 ∶ 安徽',
        options: ['直辖市 ∶ 重庆', '合肥 ∶ 安徽', '长江 ∶ 流域', '省会 ∶ 城市'],
        answerIndex: 0,
        rule: '属种关系（前大后小，后者属于前者）',
        analysis: '安徽是一个省份（后项属于前项）；重庆是一个直辖市（后项属于前项）。合肥与安徽是组成关系（地理包含），省会与城市顺序相反。',
    },
    {
        id: 'ana_15',
        topic: '包容组成',
        stem: '交响乐团 ∶ 小提琴手',
        options: ['篮球队 ∶ 控球后卫', '医院 ∶ 患者', '剧场 ∶ 观众', '音乐 ∶ 乐谱'],
        answerIndex: 0,
        rule: '集体与内部成员组成',
        analysis: '小提琴手是交响乐团的内部组成成员；控球后卫是篮球队的内部组成成员。患者与医院、观众与剧场是服务场所对应，并非内部固定成员。',
    },
    {
        id: 'ana_16',
        topic: '包容组成',
        stem: '太阳系 ∶ 地球',
        options: ['银河系 ∶ 太阳系', '月亮 ∶ 卫星', '赤道 ∶ 地球', '宇宙 ∶ 黑洞'],
        answerIndex: 0,
        rule: '天体系统包含（组成关系）',
        analysis: '地球是太阳系的组成部分；太阳系是银河系的组成部分，且二者均为天体系统逐级包含。月亮与卫星是种属关系。',
    },
    {
        id: 'ana_17',
        topic: '包容组成',
        stem: '诉讼法 ∶ 刑事诉讼法',
        options: ['民法 ∶ 合同编', '宪法 ∶ 刑法', '法官 ∶ 法院', '证据 ∶ 判决'],
        answerIndex: 0,
        rule: '法律体系包容/组成（前大后小）',
        analysis: '刑事诉讼法属于诉讼法范畴，合同编属于民法（民法典）组成部分，均体现前大后小的法律部门包容结构；宪法与刑法是母法与子法关系。',
    },
    {
        id: 'ana_18',
        topic: '包容组成',
        stem: '字典 ∶ 偏旁部首',
        options: ['地图 ∶ 比例尺', '书店 ∶ 字典', '汉字 ∶ 汉语', '目录 ∶ 章节'],
        answerIndex: 0,
        rule: '工具载体的必备构成要素',
        analysis: '偏旁部首索引是字典的重要构成部分；比例尺是地图的必备构成要素。',
    },
    {
        id: 'ana_19',
        topic: '包容组成',
        stem: '五谷 ∶ 稻谷',
        options: ['六畜 ∶ 耕牛', '蔬菜 ∶ 番茄', '果实 ∶ 种子', '农田 ∶ 庄稼'],
        answerIndex: 0,
        rule: '传统文化集合概念与具体成员',
        analysis: '五谷包含稻谷，六畜（马牛羊猪狗鸡）包含耕牛，二者均对应古代特定数字统称与具体代表项。',
    },
    {
        id: 'ana_20',
        topic: '包容组成',
        stem: '细胞 ∶ 细胞核',
        options: ['原子 ∶ 原子核', '分子 ∶ 物质', '血液 ∶ 血管', '组织 ∶ 器官'],
        answerIndex: 0,
        rule: '微观结构整体与核心组成部分',
        analysis: '细胞核是细胞的核心组成结构；原子核是原子的核心组成结构，构词与科学层级高度一致。',
    },
    // ---------- 因果条件（10 题） ----------
    {
        id: 'ana_21',
        topic: '因果条件',
        stem: '暴雨 ∶ 洪涝',
        options: ['干旱 ∶ 减产', '台风 ∶ 地震', '雾霾 ∶ 口罩', '阳光 ∶ 雨露'],
        answerIndex: 0,
        rule: '自然现象导致负面后果（因果关系）',
        analysis: '持续暴雨导致洪涝灾害；持续干旱导致农作物减产，均为自然条件引发的不利后果。台风与地震是并列灾害。',
    },
    {
        id: 'ana_22',
        topic: '因果条件',
        stem: '摩擦 ∶ 生热',
        options: ['蒸发 ∶ 吸热', '燃烧 ∶ 火焰', '通电 ∶ 电线', '重力 ∶ 质量'],
        answerIndex: 0,
        rule: '物理过程与必然伴随的热学结果',
        analysis: '摩擦必然导致生热，蒸发必然伴随吸热，均是确定的物理过程与热学效应对应。',
    },
    {
        id: 'ana_23',
        topic: '因果条件',
        stem: '报名 ∶ 考试 ∶ 录用',
        options: ['起草 ∶ 审议 ∶ 颁布', '春天 ∶ 夏天 ∶ 冬天', '播种 ∶ 灌溉 ∶ 丰收', '开机 ∶ 联网 ∶ 关机'],
        answerIndex: 0,
        rule: '严格程序上的时间顺承与必要环节',
        analysis: '报名、考试、录用是依次递进的规范流程；起草、审议、颁布同样是立法与公文生效的严格顺承程序，逻辑紧密度最高。',
    },
    {
        id: 'ana_24',
        topic: '因果条件',
        stem: '年满十八周岁 ∶ 享有选举权',
        options: ['取得驾照 ∶ 合法驾车', '下雨 ∶ 地面湿', '坚持跑步 ∶ 身体健康', '考试满分 ∶ 被录取'],
        answerIndex: 0,
        rule: '必要条件（没前者一定没后者）',
        analysis: '年满十八周岁是享有选举权的必要非充分条件（还须为中国公民且未被剥夺政治权利）；取得驾照是合法驾车的必要非充分条件（还须遵守交规、非酒驾等）。',
    },
    {
        id: 'ana_25',
        topic: '因果条件',
        stem: '水落 ∶ 石出',
        options: ['唇亡 ∶ 齿寒', '风平 ∶ 浪静', '山穷 ∶ 水尽', '花好 ∶ 月圆'],
        answerIndex: 0,
        rule: '成语内部因果关系',
        analysis: '因为水落下去，所以石头露出来（因果）；因为嘴唇没了，所以牙齿受寒（因果）。风平浪静、山穷水尽、花好月圆均为并列结构。',
    },
    {
        id: 'ana_26',
        topic: '因果条件',
        stem: '酒驾 ∶ 吊销驾照',
        options: ['违约 ∶ 赔偿损失', '超速 ∶ 减速带', '逃票 ∶ 火车站', '迟到 ∶ 闹钟'],
        answerIndex: 0,
        rule: '违法/违规行为与对应法律后果',
        analysis: '酒驾会承担吊销驾照的法律后果；违约会承担赔偿损失的民事责任，均属行为与法律后果的因果对应。',
    },
    {
        id: 'ana_27',
        topic: '因果条件',
        stem: '细菌感染 ∶ 发烧',
        options: ['血糖偏低 ∶ 头晕', '感冒 ∶ 退烧药', '失眠 ∶ 熬夜', '体检 ∶ 化验'],
        answerIndex: 0,
        rule: '病因与临床症状（前因后果）',
        analysis: '细菌感染可引起发烧症状；血糖偏低可引起头晕症状。失眠与熬夜因果顺序不稳定，感冒与退烧药是病症与药物对应。',
    },
    {
        id: 'ana_28',
        topic: '因果条件',
        stem: '刻苦钻研 ∶ 功成名就',
        options: ['敷衍塞责 ∶ 酿成大错', '虚怀若谷 ∶ 骄傲自满', '坚持不懈 ∶ 持之以恒', '胸有成竹 ∶ 信心满满'],
        answerIndex: 0,
        rule: '行为态度导致结果（前因后果）',
        analysis: '因为刻苦钻研所以功成名就；因为敷衍塞责所以酿成大错，均为前因后果。其余三项为反义或近义关系。',
    },
    {
        id: 'ana_29',
        topic: '因果条件',
        stem: '物以稀为贵 ∶ 供不应求',
        options: ['水涨船高 ∶ 成本上升', '一叶障目 ∶ 不见泰山', '画蛇添足 ∶ 多此一举', '掩耳盗铃 ∶ 自欺欺人'],
        answerIndex: 0,
        rule: '经济/客观现象与背后成因',
        analysis: '供不应求导致物以稀为贵（结果∶原因）；成本上升导致售价水涨船高（结果∶原因）。一叶障目是不见泰山的原因，顺序相反。',
    },
    {
        id: 'ana_30',
        topic: '因果条件',
        stem: '光合作用 ∶ 氧气',
        options: ['发酵作用 ∶ 酒精', '呼吸作用 ∶ 肺部', '温室效应 ∶ 二氧化碳', '酸雨 ∶ 二氧化硫'],
        answerIndex: 0,
        rule: '生物化学反应与产物（过程∶生成物）',
        analysis: '光合作用产生氧气，酒精发酵产生酒精，均为“反应过程 ∶ 生成物”。温室效应和酸雨后项是致因气体而非反应产物。',
    },
    // ---------- 功能场所（10 题） ----------
    {
        id: 'ana_31',
        topic: '功能场所',
        stem: '温度计 ∶ 测量体温',
        options: ['指南针 ∶ 辨别方向', '书架 ∶ 书籍', '白醋 ∶ 调味', '耳机 ∶ 手机'],
        answerIndex: 0,
        rule: '专用工具与核心功能（动宾短语）',
        analysis: '温度计的核心功能是测量体温，指南针的核心功能是辨别方向，且功能表达均为动宾结构。白醋是食材而非仪器工具。',
    },
    {
        id: 'ana_32',
        topic: '功能场所',
        stem: '白醋 ∶ 消毒',
        options: ['汽油 ∶ 去渍', '体温计 ∶ 测温', '铁锤 ∶ 敲打', '橡皮 ∶ 擦字'],
        answerIndex: 0,
        rule: '物品的次要/衍生功能（非主要功能）',
        analysis: '白醋主要功能是调味，消毒是次要衍生功能；汽油主要功能是作燃料，去渍是次要衍生功能。体温计测温、铁锤敲打、橡皮擦字都是主要功能。',
    },
    {
        id: 'ana_33',
        topic: '功能场所',
        stem: '法官 ∶ 法庭 ∶ 审案',
        options: ['教师 ∶ 教室 ∶ 授课', '厨师 ∶ 菜刀 ∶ 切菜', '快递员 ∶ 快递 ∶ 派送', '医生 ∶ 处方 ∶ 治病'],
        answerIndex: 0,
        rule: '职业 ∶ 工作场所 ∶ 核心职责',
        analysis: '法官在法庭审案，教师在教室授课，三词均严格遵循“职业主体 ∶ 工作场所 ∶ 核心工作内容”。其余三项中间项均为工具或对象而非场所。',
    },
    {
        id: 'ana_34',
        topic: '功能场所',
        stem: '小麦 ∶ 面粉 ∶ 馒头',
        options: ['大豆 ∶ 豆浆 ∶ 豆腐', '木材 ∶ 桌椅 ∶ 家具', '棉花 ∶ 衣服 ∶ 棉田', '铁矿 ∶ 钢铁 ∶ 桥梁'],
        answerIndex: 0,
        rule: '农产品原料逐级加工成食品',
        analysis: '小麦加工成面粉再制成馒头；大豆加工成豆浆再点卤制成豆腐，不仅都是加工链条，且同属食品领域一级匹配。',
    },
    {
        id: 'ana_35',
        topic: '功能场所',
        stem: '剪刀 ∶ 布匹',
        options: ['锯子 ∶ 木头', '画笔 ∶ 画家', '钥匙 ∶ 门锁', '眼镜 ∶ 镜片'],
        answerIndex: 0,
        rule: '切割类工具与被加工材料',
        analysis: '剪刀用来裁剪布匹，锯子用来锯断木头，均是工具与被切割加工材料的对应。钥匙与门锁是配套使用而非加工消耗。',
    },
    {
        id: 'ana_36',
        topic: '功能场所',
        stem: '图书馆 ∶ 借阅',
        options: ['博物馆 ∶ 展览', '电影院 ∶ 爆米花', '操场 ∶ 跑道', '车站 ∶ 火车'],
        answerIndex: 0,
        rule: '公共文化场所与核心功能活动',
        analysis: '图书馆的核心功能是供人借阅书籍，博物馆的核心功能是陈列展览文物，均为公益文化场所与核心活动对应。',
    },
    {
        id: 'ana_37',
        topic: '功能场所',
        stem: '陶瓷 ∶ 黏土',
        options: ['玻璃 ∶ 石英砂', '酒杯 ∶ 玻璃', '毛衣 ∶ 织布机', '宣纸 ∶ 书法'],
        answerIndex: 0,
        rule: '成品与经过化学烧制转化的主要原料',
        analysis: '陶瓷由黏土高温烧制（化学变化）而成；玻璃由石英砂等高温熔融（化学变化）而成。酒杯由玻璃物理成型，变化性质不同。',
    },
    {
        id: 'ana_38',
        topic: '功能场所',
        stem: '信号灯 ∶ 指挥交通',
        options: ['防洪堤 ∶ 抵御洪水', '急救车 ∶ 医院', '灭火器 ∶ 火灾', '斑马线 ∶ 行人'],
        answerIndex: 0,
        rule: '公共设施与核心防护/引导职能',
        analysis: '信号灯用于指挥交通，防洪堤用于抵御洪水，均为公共设施与动宾式核心职能的精准对应。',
    },
    {
        id: 'ana_39',
        topic: '功能场所',
        stem: '导航仪 ∶ 卫星',
        options: ['收音机 ∶ 无线电波', '手电筒 ∶ 开关', '计算器 ∶ 按键', '书包 ∶ 拉链'],
        answerIndex: 0,
        rule: '终端设备与赖以工作的信号来源',
        analysis: '导航仪依赖接收卫星信号工作；收音机依赖接收无线电波信号工作。其余三项都是设备与自身零件的组成关系。',
    },
    {
        id: 'ana_40',
        topic: '功能场所',
        stem: '冰箱 ∶ 保鲜',
        options: ['空调 ∶ 调温', '洗衣机 ∶ 衣服', '微波炉 ∶ 厨房', '电视机 ∶ 遥控器'],
        answerIndex: 0,
        rule: '家用电器与核心功能',
        analysis: '冰箱的核心功能是保鲜，空调的核心功能是调节温度，都是家电与动词性核心功能对应。',
    },
    // ---------- 语法结构（10 题） ----------
    {
        id: 'ana_41',
        topic: '语法结构',
        stem: '发现 ∶ 问题',
        options: ['化解 ∶ 矛盾', '阳光 ∶ 灿烂', '美丽 ∶ 乡村', '认真 ∶ 审题'],
        answerIndex: 0,
        rule: '动宾关系（动词 + 宾语）',
        analysis: '“发现问题”与“化解矛盾”均为标准动宾短语。阳光灿烂为主谓，美丽乡村与认真审题为偏正。',
    },
    {
        id: 'ana_42',
        topic: '语法结构',
        stem: '春风 ∶ 拂面',
        options: ['旭日 ∶ 东升', '保护 ∶ 环境', '碧绿 ∶ 湖水', '迅速 ∶ 撤离'],
        answerIndex: 0,
        rule: '主谓关系（自然景物主语 + 动作谓语）',
        analysis: '“春风拂面”和“旭日东升”均为主谓结构，且主语均为自然景象。保护环境是动宾，其余两项是偏正。',
    },
    {
        id: 'ana_43',
        topic: '语法结构',
        stem: '崎岖 ∶ 山路',
        options: ['清澈 ∶ 溪流', '攀登 ∶ 高峰', '河水 ∶ 奔腾', '安静 ∶ 喧闹'],
        answerIndex: 0,
        rule: '定中偏正结构（形容词修饰名词）',
        analysis: '“崎岖的山路”和“清澈的溪流”均为形容词修饰自然景物名词的偏正短语。',
    },
    {
        id: 'ana_44',
        topic: '语法结构',
        stem: '调查 ∶ 研究',
        options: ['讨论 ∶ 交流', '学习 ∶ 成绩', '认真 ∶ 仔细', '阅读 ∶ 书籍'],
        answerIndex: 0,
        rule: '并列动词结构',
        analysis: '调查与研究都是动词且语义并列；讨论与交流也是并列动词。认真仔细为并列形容词，阅读书籍为动宾。',
    },
    {
        id: 'ana_45',
        topic: '语法结构',
        stem: '严格 ∶ 执行',
        options: ['精准 ∶ 施策', '绿色 ∶ 发展', '深化 ∶ 改革', '制度 ∶ 完善'],
        answerIndex: 0,
        rule: '状中偏正（副/形修饰动词）',
        analysis: '“严格地执行”与“精准地施策”均为修饰动作的状中偏正结构，高频见于政务与申论语境。',
    },
    {
        id: 'ana_46',
        topic: '语法结构',
        stem: '愚公 ∶ 移山',
        options: ['精卫 ∶ 填海', '夸父 ∶ 逐日与后羿射日', '亡羊 ∶ 补牢', '掩耳 ∶ 盗铃'],
        answerIndex: 0,
        rule: '主谓宾典故结构（神话人物 + 动宾）',
        analysis: '愚公移山、精卫填海均为“神话人物主语 + 动宾动作”的经典四字典故结构。亡羊补牢与掩耳盗铃为连动/目的结构，无人物主语。',
    },
    {
        id: 'ana_47',
        topic: '语法结构',
        stem: '斩草 ∶ 除根',
        options: ['杀鸡 ∶ 儆猴', '起早 ∶ 贪黑', '左顾 ∶ 右盼', '欢天 ∶ 喜地'],
        answerIndex: 0,
        rule: '方式与目的（为了后者而做前者）',
        analysis: '斩草是为了除根，杀鸡是为了儆猴，前后两半均为“方式 ∶ 目的”的连动关系。其余三项均为并列结构。',
    },
    {
        id: 'ana_48',
        topic: '语法结构',
        stem: '开源 ∶ 节流',
        options: ['增收 ∶ 减支', '南辕 ∶ 北辙', '雪中 ∶ 送炭', '锦上 ∶ 添花'],
        answerIndex: 0,
        rule: '反义/互补并列动宾结构',
        analysis: '开源（增加来源）与节流（减少消耗）是一正一反互补并列的动宾词组；增收与减支结构与语义完全一一对应。',
    },
    {
        id: 'ana_49',
        topic: '语法结构',
        stem: '守株 ∶ 待兔',
        options: ['缘木 ∶ 求鱼', '高山 ∶ 流水', '鸟语 ∶ 花香', '惊天 ∶ 动地'],
        answerIndex: 0,
        rule: '方式目的关系且含贬义/徒劳意味',
        analysis: '守着树桩是为了等兔子，爬到树上是为了找鱼，均是方式目的结构且比喻方法错误徒劳无功。',
    },
    {
        id: 'ana_50',
        topic: '语法结构',
        stem: '声东 ∶ 击西',
        options: ['围魏 ∶ 救赵', '画饼 ∶ 充饥', '按图 ∶ 索骥', '刻舟 ∶ 求剑'],
        answerIndex: 0,
        rule: '兵法谋略中的手段与目的（褒/中性）',
        analysis: '声东是为了击西，围魏是为了救赵，同属兵法三十六计中的方式目的结构；画饼充饥与刻舟求剑均带明显贬义。',
    },
    // ---------- 语义成语（10 题） ----------
    {
        id: 'ana_51',
        topic: '语义成语',
        stem: '雪中送炭 ∶ 锦上添花',
        options: ['未雨绸缪 ∶ 亡羊补牢', '精益求精 ∶ 粗制滥造', '实事求是 ∶ 脚踏实地', '画蛇添足 ∶ 多此一举'],
        answerIndex: 0,
        rule: '均为褒义/中性但适用时机形成对比',
        analysis: '雪中送炭在困境急需时帮扶，锦上添花在已有优势时添彩，二者语义相近但时机不同；未雨绸缪（事前预防）与亡羊补牢（事后补救）同样均为正向做法但时机形成鲜明对比。',
    },
    {
        id: 'ana_52',
        topic: '语义成语',
        stem: '坚如磐石 ∶ 脆弱不堪',
        options: ['高瞻远瞩 ∶ 鼠目寸光', '一尘不染 ∶ 冰清玉洁', '举一反三 ∶ 触类旁通', '风驰电掣 ∶ 健步如飞'],
        answerIndex: 0,
        rule: '反义关系且前褒后贬',
        analysis: '坚如磐石与脆弱不堪互为反义，前者褒义后者贬义；高瞻远瞩（眼光长远，褒）与鼠目寸光（目光短浅，贬）完全吻合。',
    },
    {
        id: 'ana_53',
        topic: '语义成语',
        stem: '不刊之论 ∶ 正确',
        options: ['首当其冲 ∶ 最先受冲击', '万人空巷 ∶ 冷清', '差强人意 ∶ 不满意', '目无全牛 ∶ 眼光狭隘'],
        answerIndex: 0,
        rule: '高频易误用成语与真实含义对应',
        analysis: '不刊之论意为不可删改的至理名言（正确），首当其冲意为最先受到攻击或遭遇灾难；万人空巷形容盛大热闹，差强人意指大体上还能让人满意，目无全牛形容技艺纯熟。',
    },
    {
        id: 'ana_54',
        topic: '语义成语',
        stem: '破釜沉舟 ∶ 项羽',
        options: ['卧薪尝胆 ∶ 勾践', '草船借箭 ∶ 曹操', '三顾茅庐 ∶ 孙权', '闻鸡起舞 ∶ 岳飞'],
        answerIndex: 0,
        rule: '历史典故与核心主人公对应',
        analysis: '破釜沉舟对应巨鹿之战的项羽；卧薪尝胆对应越王勾践。草船借箭对应诸葛亮，三顾茅庐对应刘备，闻鸡起舞对应祖逖。',
    },
    {
        id: 'ana_55',
        topic: '语义成语',
        stem: '沧海一粟 ∶ 微不足道',
        options: ['鳞毛凤角 ∶ 罕见珍贵', '口若悬河 ∶ 沉默寡言', '半途而废 ∶ 持之以恒', '南辕北辙 ∶ 殊途同归'],
        answerIndex: 0,
        rule: '近义比喻（前者形象比喻后者）',
        analysis: '沧海一粟比喻极其渺小微不足道；鳞毛凤角（凤毛麟角）比喻稀少而珍贵。其余三项均是反义关系。',
    },
    {
        id: 'ana_56',
        topic: '语义成语',
        stem: '果断 ∶ 武断',
        options: ['团结 ∶ 勾结', '优秀 ∶ 卓越', '懒惰 ∶ 勤奋', '温柔 ∶ 粗暴'],
        answerIndex: 0,
        rule: '感情色彩褒贬对立的近义词对',
        analysis: '果断（褒）与武断（贬）行为表象接近但感情色彩截然相反；团结（褒）与勾结（贬）同样是褒贬对立的同域词对。',
    },
    {
        id: 'ana_57',
        topic: '语义成语',
        stem: '青出于蓝 ∶ 荀子',
        options: ['庖丁解牛 ∶ 庄子', '塞翁失马 ∶ 韩非子', '守株待兔 ∶ 孟子', '刻舟求剑 ∶ 老子'],
        answerIndex: 0,
        rule: '先秦典籍与名句/寓言出处',
        analysis: '青出于蓝出自《荀子·劝学》；庖丁解牛出自《庄子·养生主》。塞翁失马出自《淮南子》，守株待兔出自《韩非子》，刻舟求剑出自《吕氏春秋》。',
    },
    {
        id: 'ana_58',
        topic: '语义成语',
        stem: '一箭双雕 ∶ 一举两得',
        options: ['见微知著 ∶ 一叶知秋', '南辕北辙 ∶ 齐头并进', '循序渐进 ∶ 拔苗助长', '居安思危 ∶ 高枕无忧'],
        answerIndex: 0,
        rule: '近义成语（均为褒义）',
        analysis: '一箭双雕与一举两得意思高度相近；见微知著与一叶知秋都指通过细小苗头预见整体趋势。其余三项皆为反义关系。',
    },
    {
        id: 'ana_59',
        topic: '语义成语',
        stem: '豆蔻 ∶ 十三四岁女子',
        options: ['弱冠 ∶ 二十岁男子', '而立 ∶ 四十岁', '花甲 ∶ 八十岁', '古稀 ∶ 六十岁'],
        answerIndex: 0,
        rule: '古代年龄称谓精准对应',
        analysis: '豆蔻指女子十三四岁，弱冠指男子二十岁行冠礼。而立为三十岁，不惑为四十岁，花甲为六十岁，古稀为七十岁。',
    },
    {
        id: 'ana_60',
        topic: '语义成语',
        stem: '桃李 ∶ 学生',
        options: ['桑梓 ∶ 家乡', '巾帼 ∶ 男子', '须眉 ∶ 女子', '杏林 ∶ 教育界'],
        answerIndex: 0,
        rule: '古代借代文化称谓',
        analysis: '桃李借代学生，桑梓借代家乡。巾帼指代女子，须眉指代男子，杏林指代医学界（杏坛才指教育界）。',
    },
    ...judgmentExpansion_js_1.ANALOGY_EXPANSION_DRILLS,
    ...v023SubjectData_js_1.V023_ANALOGY_DRILLS,
];
/** User handout items awaiting independent review, kept out of normal practice batches. */
exports.PENDING_ANALOGY_DRILLS = exports.ANALOGY_DRILLS.filter((drill) => drill.review?.status === 'pending');
/** Normal practice excludes pending items. Legacy items may lack review metadata. */
exports.PRACTICE_ANALOGY_DRILLS = exports.ANALOGY_DRILLS.filter((drill) => drill.review?.status !== 'pending');
function buildAnalogyBatch(count = 15, topic = 'all') {
    if (!Number.isInteger(count) || count < 0) {
        throw new Error(`count 必须是 ≥0 的整数，实际收到 ${count}`);
    }
    const pool = topic === 'all'
        ? exports.PRACTICE_ANALOGY_DRILLS
        : exports.PRACTICE_ANALOGY_DRILLS.filter((d) => d.topic === topic);
    const picked = (0, cognitive_js_1.shuffleArray)(pool).slice(0, Math.min(count, pool.length));
    const letters = ['A', 'B', 'C', 'D'];
    return picked.map((item) => {
        const answerLabel = item.options[item.answerIndex];
        const shuffled = (0, cognitive_js_1.shuffleArray)([...item.options]);
        const correctIdx = shuffled.indexOf(answerLabel);
        const options = shuffled.map((label, idx) => ({
            id: letters[idx],
            label,
        }));
        const sources = item.sourceRefs?.length ? item.sourceRefs : item.sourceRef ? [{
                label: item.sourceRef.label,
                location: [item.sourceRef.pages, item.sourceRef.note].filter(Boolean).join('\n'),
            }] : [];
        return {
            id: item.id,
            category: 'judgment',
            subType: `analogy_${item.topic}`,
            subTypeLabel: `类比推理·${item.topic}`,
            prompt: `请选出与题干词组逻辑关系最为贴近的一项：\n「${item.stem}」`,
            answerType: 'choice',
            expectedValue: letters[correctIdx >= 0 ? correctIdx : 0],
            options,
            formula: item.rule,
            explanation: item.analysis + (0, contentReview_js_1.formatContentSources)({ sourceRefs: sources }),
        };
    });
}
exports.DEFINITION_DRILLS = [
    ...v023SubjectData_js_1.V023_DEFINITION_DRILLS,
    ...majorDefinitionData_js_1.MAJOR_DEFINITION_DRILLS,
    ...subjectContentSamples_js_1.SAMPLE_DEFINITION_DRILLS,
    {
        id: 'def_01',
        term: '破窗效应',
        definition: '破窗效应是指如果环境中的不良现象被放任存在，会诱使人们仿效，甚至变本加厉，最终导致整体秩序恶化。',
        question: '根据上述定义，下列属于破窗效应的是（ ）。',
        options: [
            '小区草坪边缘被踩出一条小路后物业未及时修复，不久大家都从草坪抄近道导致整片草皮秃掉',
            '某商店为了促销在橱窗上贴满醒目打折海报，吸引了大批顾客进店选购',
            '老张发现自家阳台玻璃出现细微裂缝，担心大风吹碎便立刻请师傅更换了整块玻璃',
            '某班级制定了严格的迟到扣分制度后，全班同学的早读出勤率显著提升',
        ],
        answerIndex: 0,
        keyElements: '不良现象被放任 → 诱使仿效 → 秩序进一步恶化',
        analysis: '草坪初被踩踏（不良现象）未获及时修复（放任），引发更多人效仿最终整片秃掉（恶化），完全契合三要素。及时换玻璃和严格制度均属于主动干预纠偏。',
    },
    {
        id: 'def_02',
        term: '踢猫效应',
        definition: '踢猫效应是指人的不满情绪和糟糕心情，一般会沿着等级和强弱组成的社会关系链条依次传递，由金字塔尖一直扩散到最底层，无处发泄的最弱小元素则成为最终的受害者。',
        question: '根据上述定义，下列体现踢猫效应的是（ ）。',
        options: [
            '科长被领导批评后在会上责骂小李，小李回家因晚饭太咸冲孩子发火，孩子气得一脚踢翻了玩具箱',
            '小陈考试没发挥好，独自去操场跑了五公里出了一身汗后心情平复了许多',
            '某公司老板在年终大会上给全体员工加发奖金，大家兴高采烈地分享了这份喜悦',
            '老王在菜市场和摊贩因缺斤少两发生争执，市场管理员及时赶来调解化解了矛盾',
        ],
        answerIndex: 0,
        keyElements: '负面情绪 + 沿强弱链条逐级向下传递',
        analysis: '领导→科长→小李→孩子→玩具箱，完美呈现负面情绪沿层级由强向弱逐级迁怒传递的链条；跑步是自我排解，发奖金是正向情绪，调解争执未发生情绪迁怒传递。',
    },
    {
        id: 'def_03',
        term: '沉没成本',
        definition: '沉没成本是指以往发生的、但与当前决策无关的费用；无论当前作出何种选择，这些已经付出且不可收回的时间、金钱或精力都无法挽回。',
        question: '根据上述定义，下列决策中明显受到沉没成本误区干扰的是（ ）。',
        options: [
            '小赵花50元买了电影票，看二十分钟发现剧情非常无聊，却想着“票都买了不能浪费”硬着头皮煎熬看完全场',
            '某企业对比两套研发方案后，果断放弃高耗能旧工艺并投入资金引进高效节能新设备',
            '小周对比多家超市价格后，选择去步行多花五分钟但蔬菜更新鲜便宜的农贸市场买菜',
            '小吴提前一个月退掉了临时有事无法乘坐的高铁票，按规定成功拿回了大部分票款',
        ],
        answerIndex: 0,
        keyElements: '已付出不可收回的成本 + 影响当前理性止损决策',
        analysis: '50元电影票已不可退回，硬撑看完反而多搭进两小时糟糕体验，典型被沉没成本绑架。退票拿回票款属于可收回成本，其余两项属正常前瞻权衡。',
    },
    {
        id: 'def_04',
        term: '边际效用递减',
        definition: '边际效用递减是指在一定时间内，在其他商品消费数量保持不变的条件下，随着消费者对某种商品消费量的连续增加，消费者从该商品连续增加的每一消费单位中所得到的效用增量（满足感）是递减的。',
        question: '根据上述定义，下列最能体现边际效用递减的是（ ）。',
        options: [
            '饥肠辘辘的小明吃第一碗牛肉面觉得美味无比，吃第二碗觉得刚好，吃第三碗时已经觉得腻味难以下咽',
            '某收藏家集齐了一套五枚纪念币中的前四枚，为了得到最后一枚愿意出比前四枚高得多的价格',
            '同一款羽绒服在寒冬腊月的售价远高于盛夏反季清仓时的价格',
            '小孙坚持每天背诵二十个成语，三个月后言语理解正确率稳步上升',
        ],
        answerIndex: 0,
        keyElements: '一定时间内 + 连续增加同一消费品 + 每新增一单位的满足感下降',
        analysis: '第一碗、第二碗、第三碗牛肉面带来递减的满足感，是边际效用递减的经典例证。集邮/集纪念币因完整性带来递增效用属于典型例外。',
    },
    {
        id: 'def_05',
        term: '逆向选择',
        definition: '逆向选择是指在买卖双方信息不对称的情况下，拥有信息优势的一方隐瞒真实质量，导致市场上劣质商品或高风险主体驱逐优质商品或低风险主体的现象。',
        question: '根据上述定义，下列属于逆向选择的是（ ）。',
        options: [
            '二手车市场买家分不清事故车与精品车，只愿按平均低价出价，结果精品车主纷纷退出市场，剩下的大多是问题车',
            '某手机厂商公开宣布全系新品降价500元，引发消费者线上排队抢购',
            '某顾客网购了一件羊毛衫，收到货后觉得尺码偏大便通过七天无理由退货办理了换码',
            '某餐厅坚持使用透明开放式厨房，让食客现场监督食材加工全过程，生意越来越红火',
        ],
        answerIndex: 0,
        keyElements: '交易前信息不对称 + 劣品驱逐良品',
        analysis: '二手车“柠檬市场”中，买家因信息劣势压低均价，导致优质车主离场、劣质车充斥市场，正是逆向选择核心机制。透明厨房则是在消除信息不对称。',
    },
    {
        id: 'def_06',
        term: '道德风险',
        definition: '道德风险是指在达成契约或交易之后，由于一方的行为难以被完全监督，该方可能采取不利于另一方的隐藏行动或懈怠行为，将风险转嫁给对方。',
        question: '根据上述定义，下列属于道德风险的是（ ）。',
        options: [
            '某车主给汽车买齐全额盗抢险和车损险后，不再注意锁车门，经常将车随意停放在无监控的偏僻路边',
            '某水果商贩在称重前偷偷把不新鲜的苹果压在包装箱底层卖给顾客',
            '小刘在签订租房合同前仔细检查了水电燃气表读数并拍照留存',
            '某银行在审批贷款前要求借款人提供完整的收入流水和征信报告',
        ],
        answerIndex: 0,
        keyElements: '签约/交易之后 + 缺乏监督 + 放松防范转嫁风险',
        analysis: '投保（达成契约）之后车主放松防盗警惕，将车辆被盗损坏的风险转嫁给保险公司，属典型道德风险。注意区分：交易前隐瞒质量是逆向选择，交易后松懈是道德风险。',
    },
    {
        id: 'def_07',
        term: '行政不作为',
        definition: '行政不作为是指行政主体负有法定作为义务，并且具备履行该义务的现实可能性，但在程序上逾期不履行或明确拒绝履行该义务的违法行为。',
        question: '根据上述定义，下列构成行政不作为的是（ ）。',
        options: [
            '某餐馆提交完备材料申请食品经营许可证，市场监管部门在法定期限内既未核发也未书面告知不予许可理由',
            '某公民向税务局递交申请，要求税务局为其办理结婚登记手续，税务局告知其应去民政部门办理',
            '突发特大泥石流冲毁所有进山公路，交通执法人员因道路完全中断未能在一小时内赶到山谷现场',
            '某执法局依法对占道经营且屡教不改的商贩作出了罚款二百元的行政处罚决定',
        ],
        answerIndex: 0,
        keyElements: '负有法定职责 + 具备履行可能 + 逾期不履行/拒绝履行',
        analysis: '市场监管部门对食品经营许可负有法定审批义务且材料完备，却逾期无答复，构成行政不作为。税务局无权办结婚登记（非法定职责）；特大泥石流阻断道路（无现实履行可能）。',
    },
    {
        id: 'def_08',
        term: '无因管理',
        definition: '无因管理是指没有法定的或者约定的义务，为避免他人利益受损失而自愿为他人管理事务或提供服务的行为。',
        question: '根据上述定义，下列构成无因管理的是（ ）。',
        options: [
            '邻居出差期间突发暴雨，老张怕邻居晾在院里的棉被淋湿，主动翻过矮墙帮忙收进避雨屋檐下',
            '消防员接到火警电话后冲入火场奋力扑救居民住宅大火',
            '物业保洁阿姨按劳动合同每天清晨清扫小区公共楼道',
            '小郑错把同事的电动车当成自己的骑去修理店更换了新刹车片',
        ],
        answerIndex: 0,
        keyElements: '无法定/约定义务 + 主观上为他人利益 + 客观管理行为',
        analysis: '老张对邻居棉被无法定或约定义务，纯粹为了避免邻居受损而主动收被，构成无因管理。消防员有法定义务，保洁阿姨有约定义务，小郑误当自己财物缺乏“为他人利益”的主观意思。',
    },
    {
        id: 'def_09',
        term: '不当得利',
        definition: '不当得利是指得利人没有法律根据，取得不当利益，致使他人受到损失的法律事实。',
        question: '根据上述定义，下列属于不当得利的是（ ）。',
        options: [
            '银行转账时客户输错一位卡号，将三万元误转入陌生人账户，该陌生人拒绝退还',
            '小杨在商场周年庆抽奖活动中凭借购物小票幸运抽中一台扫地机器人',
            '某房产因市政规划新修地铁站而在一年内市场估价上涨了二十万元',
            '奶奶在孙子考上大学时自愿赠予孙子五千元作为入学贺礼',
        ],
        answerIndex: 0,
        keyElements: '没有法律根据 + 一方获利 + 他方受损 + 因果关系',
        analysis: '陌生人平白多收三万元缺乏任何合同或法定依据，同时直接造成误转人三万元损失，构成不当得利。抽奖、赠与有合法根据，地铁升值属反射利益未造成特定他方财产减少。',
    },
    {
        id: 'def_10',
        term: '首因效应',
        definition: '首因效应又称第一印象效应，是指交往双方在初次接触时所获得的最初信息，会在对方头脑中留下深刻印象，并对后续的整体评价产生强烈主导作用。',
        question: '根据上述定义，下列体现首因效应的是（ ）。',
        options: [
            '面试官见到首位考生着装整洁、谈吐落落大方，之后即便该考生有一道专业题答得略显仓促，面试官依然给了较高综合评价',
            '小孙和老陈共事五年一直关系融洽，但上周因一次报销小事争执后，小孙觉得老陈其实非常小气',
            '某商品因为请了知名体育冠军代言，销量在短短一周内翻了三倍',
            '小王在超市看到标价99元的保温杯，觉得比100元便宜了好多便果断买下',
        ],
        answerIndex: 0,
        keyElements: '初次接触的第一印象 + 主导后续整体评价',
        analysis: '面试初次见面建立的极佳第一印象主导了后续综合打分，是典型的首因效应。共事五年因最近一次争执改变看法属于“近因效应”；冠军代言偏向“晕轮/名人效应”。',
    },
    {
        id: 'def_11',
        term: '近因效应',
        definition: '近因效应是指在多种信息连续呈现或长期交往过程中，最近一次新近获得的信息比早期信息对人的印象形成与决策判断产生更大影响的现象。',
        question: '根据上述定义，下列体现近因效应的是（ ）。',
        options: [
            '某员工前十一个月业绩平平，仅在年终考核前一个月签下一笔大单，主管在年度评优时便给了他最高评级',
            '小李第一次去某家餐馆就吃到一道特别咸的菜，从此再也没踏进过那家餐馆',
            '某品牌坚持三十年只做手工皮鞋，在老顾客心中树立了可靠耐用的口碑',
            '两位初次见面的网友因为都喜欢同一部电影而很快成为无话不谈的好友',
        ],
        answerIndex: 0,
        keyElements: '长期多阶段信息 + 最新近信息覆盖早期表现',
        analysis: '考核前最近一个月的大单盖过了前十一个月的平平表现，正是近因效应。第一次吃咸菜从此不去属于首因效应。',
    },
    {
        id: 'def_12',
        term: '锚定效应',
        definition: '锚定效应是指人们在对未知事物进行定量评估或决策时，往往会过度依赖最先获得的某一参考数值（即“锚”），即便该数值与实际情况并无必然联系。',
        question: '根据上述定义，下列商家策略利用了锚定效应的是（ ）。',
        options: [
            '服装店在售价299元的风衣吊牌上印着“原价1299元，限时特惠299元”，让顾客觉得捡了大便宜',
            '奶茶店推出“集满十张消费贴纸免费兑换任意一杯饮品”的会员活动',
            '生鲜超市每晚八点半后将当天未售完的叶菜全部半价清空以减少损耗',
            '书店在收银台旁边免费提供热茶和休息座椅，提升顾客逛店舒适度',
        ],
        answerIndex: 0,
        keyElements: '先给出一个参考数值（锚） + 引导后续价值评估偏差',
        analysis: '先亮出高额“原价1299元”在顾客脑中设下价格锚点，使299元显得极具性价比，是商业中最典型的锚定效应应用。',
    },
    {
        id: 'def_13',
        term: '公地悲剧',
        definition: '公地悲剧是指多个个体在缺乏明确产权约束或有效协作机制的情况下，各自出于自身利益最大化过度使用有限的公共资源，最终导致公共资源枯竭、所有使用者共同受损的困境。',
        question: '根据上述定义，下列属于公地悲剧的是（ ）。',
        options: [
            '某公共湖泊未设禁渔期和捕捞限额，周边渔民都担心自己少捕就吃亏而竞相用绝户网捕捞，三年后湖中鱼群几乎绝迹',
            '某公司花巨资研发的新芯片技术未申请专利，很快被竞争对手逆向仿制上市',
            '公园里的古树因遭遇罕见特大冰雹灾害导致树冠大面积折断',
            '小何将自己私家车停在购买的专属地下车位上，拒绝邻居临时借停',
        ],
        answerIndex: 0,
        keyElements: '有限公共资源 + 缺乏约束 + 各自理性过度索取 → 资源枯竭共损',
        analysis: '公共湖泊无捕捞限制，渔民各自竞相过度捕捞最终导致鱼群绝迹、人人无鱼可捕，完美对应公地悲剧。冰雹属自然灾害，专属车位属私有产权。',
    },
    {
        id: 'def_14',
        term: '绿色壁垒',
        definition: '绿色壁垒是指在国际贸易中，进口国以保护生态环境、自然资源及人类动植物健康为名，制定极其严苛的环境技术标准或检疫法规，实质上用来限制外国商品进入本国市场的非关税贸易障碍。',
        question: '根据上述定义，下列属于绿色壁垒的是（ ）。',
        options: [
            '某国突然对进口茶叶新增数十项远超国际通行标准的农药残留检测指标，导致发展中国家优质茶叶出口锐减',
            '某国对所有进口豪华燃油汽车统一加征30%的从价进口关税',
            '某市环保部门依法责令辖区内一家超标排放工业废水的化工厂停产整顿',
            '某企业主动采用可降解玉米淀粉包装盒出口甜品，赢得海外消费者好评',
        ],
        answerIndex: 0,
        keyElements: '国际贸易 + 环保/健康名义 + 严苛非关税标准限制进口',
        analysis: '以远超国际标准的农残检测指标实质阻挡外国茶叶进口，属于典型非关税绿色壁垒。加征关税是关税壁垒，责令本国辖区化工厂停产不涉国际贸易。',
    },
    {
        id: 'def_15',
        term: '蝴蝶效应',
        definition: '蝴蝶效应是指在一个复杂动力系统中，初始条件的微小变化经过一系列连锁反应和逐级放大，能够带动整个系统产生长期且巨大的连锁反应。',
        question: '根据上述定义，下列最贴合蝴蝶效应的是（ ）。',
        options: [
            '某关键芯片工厂因一颗微小温控传感器失灵停产一周，随后引发全球多家车企缺芯减产与供应链价格剧烈波动',
            '两列相向而行的动车因为调度系统精准控制，按预定时刻表平稳交会',
            '某景区在国庆长假期间单日接待游客量突破十万人次，门票收入创下历史新高',
            '小陈坚持每天提前十分钟出门上班，一年下来从未发生过迟到记录',
        ],
        answerIndex: 0,
        keyElements: '复杂系统 + 微小初始变动 + 连锁放大成巨大后果',
        analysis: '一颗微小传感器故障经全球产业链层层放大导致全球车企减产与价格波动，精准呈现微小初值触发宏观连锁效应的特征。',
    },
    {
        id: 'def_16',
        term: '霍桑效应',
        definition: '霍桑效应是指当人们意识到自己正在被他人关注、观察或重视时，会刻意改变自己的行为方式，往往表现出更高的积极性或更好的工作绩效。',
        question: '根据上述定义，下列体现霍桑效应的是（ ）。',
        options: [
            '车间工人得知总部调研组本周专门来记录他们的装配流程后，无论照明调亮还是调暗，大家的组装效率都明显提高',
            '某长跑运动员在高原训练基地坚持集训两个月后，心肺耐力与比赛成绩大幅提升',
            '办公室更换了更安静的静音键盘后，同事们午休时的睡眠质量有所改善',
            '小马因为连续加班三天缺乏睡眠，在整理报表时出现了两处小数点录入错误',
        ],
        answerIndex: 0,
        keyElements: '意识到被关注/观察 + 主动改变表现提升绩效',
        analysis: '工人因感受到总部调研组的专门关注，不管物理照明条件如何变化效率都提升，正是霍桑实验得出的核心现象。',
    },
    {
        id: 'def_17',
        term: '棘轮效应',
        definition: '棘轮效应是指人的消费习惯形成之后具有不可逆性，易于向上调整而难于向下调整；即便后续收入出现下降，消费者仍倾向于维持原有的较高消费水平。',
        question: '根据上述定义，下列体现棘轮效应的是（ ）。',
        options: [
            '老周此前年薪丰厚习惯了出入高档餐厅与购买名牌，后来行业下行收入减半，他仍不愿降低生活档次甚至动用积蓄维持开支',
            '小郑升职加薪后立刻将每月定投理财的金额提高了一倍，日常生活依然保持简朴',
            '某超市发现鸡蛋涨价后，不少精打细算的顾客转而多买鸭蛋或豆腐替代',
            '大学生小唐刚参加工作拿到第一个月工资后，给父母买了一台按摩椅',
        ],
        answerIndex: 0,
        keyElements: '消费习惯“由俭入奢易，由奢入俭难” + 收入下降仍维持高消费',
        analysis: '收入减半后依旧难以调低既有消费标准、宁动积蓄也不降档，精准对应消费棘轮的不可逆性。',
    },
    {
        id: 'def_18',
        term: '表见代理',
        definition: '表见代理是指行为人虽然没有代理权，但由于本人的行为造成了足以使善意第三人相信行为人具有代理权的客观表象，法律为保护交易安全，规定该代理行为直接对本人发生效力。',
        question: '根据上述定义，下列构成表见代理的是（ ）。',
        options: [
            '采购员小钱离职时公司未收回其盖有公章的空白介绍信，小钱持该介绍信向老合作供货商订购了一批原材料，供货商不知其已离职而依约发货',
            '小冯私刻了一枚某知名地产公司的假公章，骗取不知情商家二十万元定金',
            '小孙明知朋友早已从甲公司辞职，仍故意与其签订低价采购甲公司库存设备的合同',
            '公司正式授权财务总监王某全权代表公司签署年度银行授信协议',
        ],
        answerIndex: 0,
        keyElements: '无代理权 + 存在可信权利外观（与本人有关） + 第三人善意无过失',
        analysis: '离职未收回真实盖章介绍信形成可信代理外观，老供货商善意信赖并履约，构成表见代理。私刻假公章与本人无关属刑事诈骗；明知已辞职则第三人非善意；正式授权属于有权代理。',
    },
    {
        id: 'def_19',
        term: '内卷化',
        definition: '内卷化是指一种系统、行业或群体在外部总量没有扩张、也没有实现技术或模式突破的情况下，内部成员为了争夺有限存量资源而不断增加低效精雕细琢与过度竞争，导致边际收益持续下降的状态。',
        question: '根据上述定义，下列属于内卷化现象的是（ ）。',
        options: [
            '某教研组规定听课笔记字数计入考核，教师们为了争前几名把原本简明的备课要点抄写成几万字花式排版，实际教学质量却毫无提升',
            '某新能源车企投入巨额资金研发出能量密度翻倍的固态电池，成功开辟了全新海外高端市场',
            '某农技站引进滴灌节水系统后，单位面积用水量下降40%而水果甜度与产量双双提高',
            '两家相邻书店错位经营，一家专注儿童绘本亲子阅读，另一家主营学术社科沙龙，各自客流稳定增长',
        ],
        answerIndex: 0,
        keyElements: '无增量/无创新突破 + 内部过度精细消耗 + 边际效益停滞或下降',
        analysis: '将备课笔记堆砌成几万字花式排版只为争夺内部考核名次而教学毫无进步，属典型的低效存量内耗；研发突破、滴灌提效、错位经营均实现了增量或效率跃升。',
    },
    {
        id: 'def_20',
        term: '正当防卫',
        definition: '正当防卫是指为了使国家、公共利益、本人或者他人的人身、财产和其他权利免受正在进行的不法侵害，而采取的制止不法侵害、对不法侵害人造成损害且未明显超过必要限度的行为。',
        question: '根据上述定义，下列属于正当防卫的是（ ）。',
        options: [
            '下班途中李某见一名歹徒正持棍殴打路人并抢夺提包，立刻上前夺下木棍并将歹徒推倒制服，致歹徒轻微擦伤',
            '张某在街头与人发生口角后，次日清晨带人堵在对方家门口将对方打成轻伤',
            '赵某发现小偷翻窗入室行窃，将已经放弃偷盗抱头蹲地求饶的小偷连续殴打致重伤',
            '王某驾车途中为躲避突然冲出的失控大货车，紧急打方向盘撞坏了路边商铺的招牌',
        ],
        answerIndex: 0,
        keyElements: '针对正在进行的不法侵害 + 针对侵害人本人 + 未明显超过必要限度',
        analysis: '李某见义勇为制止正在发生的暴力抢劫且仅致轻微擦伤，完全符合正当防卫要件。次日报复属事后防卫；殴打已放弃反抗求饶者致重伤属防卫过当或故意伤害；躲避大货车撞坏第三人招牌属紧急避险。',
    },
];
function buildDefinitionBatch(count = 10) {
    if (!Number.isInteger(count) || count < 0) {
        throw new Error(`count 必须是 ≥0 的整数，实际收到 ${count}`);
    }
    const picked = (0, cognitive_js_1.shuffleArray)(exports.DEFINITION_DRILLS).slice(0, Math.min(count, exports.DEFINITION_DRILLS.length));
    const letters = ['A', 'B', 'C', 'D'];
    return picked.map((item) => {
        const answerLabel = item.options[item.answerIndex];
        const shuffled = (0, cognitive_js_1.shuffleArray)([...item.options]);
        const correctIdx = shuffled.indexOf(answerLabel);
        const options = shuffled.map((label, idx) => ({
            id: letters[idx],
            label,
        }));
        return {
            id: item.id,
            category: 'judgment',
            subType: 'definition_judgment',
            subTypeLabel: `定义判断·${item.term}`,
            prompt: item.question,
            materialText: `【${item.term}】${item.definition}`,
            answerType: 'choice',
            expectedValue: letters[correctIdx >= 0 ? correctIdx : 0],
            options,
            formula: `拆解要素：${item.keyElements}`,
            explanation: item.analysis + (0, contentReview_js_1.formatContentSources)(item),
        };
    });
}
