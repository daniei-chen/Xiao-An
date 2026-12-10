import { shuffleArray } from './cognitive.js';
import { uid } from './math.js';
import { PracticeQuestion, QuestionOption } from './types.js';

/* ============================================================================
 * v0.2.0 Wave 2 · 包 2.2 / 2.3：3D 空间重构引擎
 *   1. 6 种正六面体标准展开图（1-4-1 十字/偏置/T型、2-3-1、2-2-2 阶梯、3-3）
 *      使用真实三维法向量 + 整数 90° 折叠旋转矩阵，按「相对面互斥 + 右手定则时针序」判定唯一正解
 *   2. 3D 积木堆叠三视图（正视图 / 俯视图 / 左视图）与空间投影计算
 * ========================================================================== */

export type SpatialNetType =
  | 'cross_141'
  | 'offset_141'
  | 't_shape_141'
  | 'step_231'
  | 'stairs_222'
  | 'double_33';

export interface SpatialNetMeta {
  id: SpatialNetType;
  label: string;
  desc: string;
  cells: [number, number][]; // 6 grid coordinates (row, col)
}

export const SPATIAL_NET_TYPES: SpatialNetMeta[] = [
  {
    id: 'cross_141',
    label: '1-4-1 十字型',
    desc: '经典对称展开图，中间四格连排',
    cells: [
      [0, 1],
      [1, 0],
      [1, 1],
      [1, 2],
      [1, 3],
      [2, 1],
    ],
  },
  {
    id: 'offset_141',
    label: '1-4-1 错位型',
    desc: '上下翼片错开分居不同列',
    cells: [
      [0, 0],
      [1, 0],
      [1, 1],
      [1, 2],
      [1, 3],
      [2, 2],
    ],
  },
  {
    id: 't_shape_141',
    label: '1-4-1 端翼型',
    desc: '翼片集中在同一端两侧',
    cells: [
      [0, 0],
      [1, 0],
      [1, 1],
      [1, 2],
      [1, 3],
      [2, 3],
    ],
  },
  {
    id: 'step_231',
    label: '2-3-1 错落型',
    desc: '两格上行 + 三格中行 + 一格下行',
    cells: [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 2],
      [1, 3],
      [2, 2],
    ],
  },
  {
    id: 'stairs_222',
    label: '2-2-2 阶梯型',
    desc: '斜向台阶状展开，找“之”字相对面',
    cells: [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 2],
      [2, 2],
      [2, 3],
    ],
  },
  {
    id: 'double_33',
    label: '3-3 双排错位',
    desc: '两排各三格错一格衔接',
    cells: [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 2],
      [1, 3],
      [1, 4],
    ],
  },
];

export interface SpatialFaceSymbol {
  id: string;
  glyph: string;
  label: string;
}

export const SPATIAL_FACE_SYMBOLS: SpatialFaceSymbol[] = [
  { id: 'tri', glyph: '▲', label: '实心三角' },
  { id: 'dot', glyph: '●', label: '实心圆' },
  { id: 'star', glyph: '★', label: '五角星' },
  { id: 'sq', glyph: '■', label: '实心方块' },
  { id: 'dia', glyph: '◆', label: '实心菱形' },
  { id: 'ring', glyph: '◎', label: '双圆环' },
];

type Vec3 = [number, number, number];

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function neg3(v: Vec3): Vec3 {
  return [-v[0] as number, -v[1] as number, -v[2] as number] as Vec3;
}

interface FoldedFaceState {
  index: number;
  row: number;
  col: number;
  symbol: SpatialFaceSymbol;
  normal: Vec3;
  u: Vec3;
  v: Vec3;
}

function foldCubeNet(cells: [number, number][], symbols: SpatialFaceSymbol[]): FoldedFaceState[] {
  const byCoord = new Map<string, number>();
  cells.forEach(([r, c], idx) => byCoord.set(`${r},${c}`, idx));

  const states = new Map<number, FoldedFaceState>();
  states.set(0, {
    index: 0,
    row: cells[0][0],
    col: cells[0][1],
    symbol: symbols[0],
    normal: [0, 0, 1],
    u: [1, 0, 0],
    v: [0, -1, 0],
  });

  const queue: number[] = [0];
  while (queue.length > 0) {
    const curIdx = queue.shift()!;
    const cur = states.get(curIdx)!;
    const neighbors: { dr: number; dc: number; normal: Vec3; u: Vec3; v: Vec3 }[] = [
      { dr: 0, dc: 1, normal: cur.u, u: neg3(cur.normal), v: cur.v },
      { dr: 0, dc: -1, normal: neg3(cur.u), u: cur.normal, v: cur.v },
      { dr: 1, dc: 0, normal: cur.v, u: cur.u, v: neg3(cur.normal) },
      { dr: -1, dc: 0, normal: neg3(cur.v), u: cur.u, v: cur.normal },
    ];
    for (const nb of neighbors) {
      const nextIdx = byCoord.get(`${cur.row + nb.dr},${cur.col + nb.dc}`);
      if (nextIdx === undefined || states.has(nextIdx)) continue;
      states.set(nextIdx, {
        index: nextIdx,
        row: cur.row + nb.dr,
        col: cur.col + nb.dc,
        symbol: symbols[nextIdx],
        normal: nb.normal,
        u: nb.u,
        v: nb.v,
      });
      queue.push(nextIdx);
    }
  }

  return Array.from(states.values()).sort((a, b) => a.index - b.index);
}

/** 校验三个面在立体视角 [Top, Front, Right] 下是否满足严格右手相邻序 */
export function isValidCubeCorner(top: FoldedFaceState, front: FoldedFaceState, right: FoldedFaceState): boolean {
  if (top.index === front.index || top.index === right.index || front.index === right.index) return false;
  return dot3(cross3(front.normal, right.normal), top.normal) === 1;
}

export interface SpatialCubeOption {
  faces: [SpatialFaceSymbol, SpatialFaceSymbol, SpatialFaceSymbol]; // [Top, Front, Right]
  isCorrect: boolean;
  defectTag: string;
}

export interface SpatialOrthoData {
  gridHeights: number[][]; // 3x3 heights (0..3)
  frontView: number[]; // len 3, max per col
  leftView: number[]; // len 3, max per row
  topView: number[][]; // 3x3 binary (0 | 1)
  askedView: 'left' | 'front';
  optionViews: number[][]; // 4 options of length-3 bar heights
}

export interface SpatialQuestion {
  id: string;
  mode: 'cube_net' | 'ortho_view';
  netType?: SpatialNetType;
  netLabel?: string;
  prompt: string;
  netCells?: { row: number; col: number; symbol: SpatialFaceSymbol }[];
  oppositePairs?: [SpatialFaceSymbol, SpatialFaceSymbol][];
  cubeOptions?: [SpatialCubeOption, SpatialCubeOption, SpatialCubeOption, SpatialCubeOption];
  orthoData?: SpatialOrthoData;
  answerIndex: 0 | 1 | 2 | 3;
  formula: string;
  explanation: string;
}

export function generateSpatialCubeQuestion(
  netType?: SpatialNetType,
  seed = Math.floor(Math.random() * 1000)
): SpatialQuestion {
  const meta =
    SPATIAL_NET_TYPES.find((t) => t.id === netType) ??
    SPATIAL_NET_TYPES[Math.abs(seed) % SPATIAL_NET_TYPES.length];
  const symbols = shuffleArray([...SPATIAL_FACE_SYMBOLS]);
  const folded = foldCubeNet(meta.cells, symbols);

  const validCorners: [FoldedFaceState, FoldedFaceState, FoldedFaceState][] = [];
  for (const t of folded) {
    for (const f of folded) {
      for (const r of folded) {
        if (isValidCubeCorner(t, f, r)) validCorners.push([t, f, r]);
      }
    }
  }
  const [cTop, cFront, cRight] = validCorners[Math.abs(seed) % validCorners.length];
  const correctOpt: SpatialCubeOption = {
    faces: [cTop.symbol, cFront.symbol, cRight.symbol],
    isCorrect: true,
    defectTag: '正确立体折合',
  };

  // Find opposite pairs for defect explanations
  const oppositePairs: [SpatialFaceSymbol, SpatialFaceSymbol][] = [];
  const usedIdx = new Set<number>();
  for (const a of folded) {
    if (usedIdx.has(a.index)) continue;
    const opp = folded.find((b) => dot3(a.normal, b.normal) === -1);
    if (opp) {
      usedIdx.add(a.index);
      usedIdx.add(opp.index);
      oppositePairs.push([a.symbol, opp.symbol]);
    }
  }

  // Distractor 1: Clockwise / Left-hand order reversal [Top, Right, Front]
  const clockwiseReversed: SpatialCubeOption = {
    faces: [cTop.symbol, cRight.symbol, cFront.symbol],
    isCorrect: false,
    defectTag: `相邻面时针顺序颠倒（${cFront.symbol.glyph} 与 ${cRight.symbol.glyph} 互换位置）`,
  };

  // Distractor 2 & 3: Opposite pairs
  const opp1 = oppositePairs[0];
  const opp2 = oppositePairs[1];
  const fillerFor1 = symbols.find((s) => s.id !== opp1[0].id && s.id !== opp1[1].id)!;
  const fillerFor2 = symbols.find((s) => s.id !== opp2[0].id && s.id !== opp2[1].id)!;
  const oppOpt1: SpatialCubeOption = {
    faces: [opp1[0], opp1[1], fillerFor1],
    isCorrect: false,
    defectTag: `出现相对面「${opp1[0].glyph}」与「${opp1[1].glyph}」同时可见`,
  };
  const oppOpt2: SpatialCubeOption = {
    faces: [fillerFor2, opp2[0], opp2[1]],
    isCorrect: false,
    defectTag: `出现相对面「${opp2[0].glyph}」与「${opp2[1].glyph}」同时可见`,
  };

  const options = shuffleArray([correctOpt, clockwiseReversed, oppOpt1, oppOpt2]) as [
    SpatialCubeOption,
    SpatialCubeOption,
    SpatialCubeOption,
    SpatialCubeOption,
  ];
  const ansIdx = options.findIndex((o) => o.isCorrect) as 0 | 1 | 2 | 3;

  return {
    id: uid('sp_cube'),
    mode: 'cube_net',
    netType: meta.id,
    netLabel: meta.label,
    prompt: `下图为「${meta.label}」六面体表面展开图，向内折合（外表面图案可见）后，哪一项与展开图完全吻合？`,
    netCells: folded.map((f) => ({ row: f.row, col: f.col, symbol: f.symbol })),
    oppositePairs,
    cubeOptions: options,
    answerIndex: ansIdx,
    formula: '空间重构双铁律：① 相对面必不同见；② 三邻面共用顶点时针方向一致（右手定则验证）',
    explanation: `该「${meta.label}」展开图中三组相对面分别为：${oppositePairs.map(([a, b]) => `${a.glyph}↔${b.glyph}`).join('、')}。排除同时出现相对面的视图及顶-前-右面时针顺序反转（${cRight.symbol.glyph}、${cFront.symbol.glyph}互换）的镜像错误后，唯一能够无缝折出的是「${cTop.symbol.glyph}（顶）/ ${cFront.symbol.glyph}（前）/ ${cRight.symbol.glyph}（右）」。`,
  };
}

export function generateOrthographicViewQuestion(
  seed = Math.floor(Math.random() * 1000)
): SpatialQuestion {
  // Deterministic non-degenerate 3x3 cube stack heights
  const presets: number[][][] = [
    [
      [2, 1, 0],
      [3, 2, 1],
      [1, 0, 2],
    ],
    [
      [1, 3, 2],
      [0, 2, 1],
      [2, 1, 0],
    ],
    [
      [3, 0, 1],
      [2, 2, 0],
      [1, 1, 3],
    ],
    [
      [1, 2, 3],
      [2, 0, 1],
      [0, 3, 2],
    ],
  ];
  const grid = presets[Math.abs(seed) % presets.length];
  const frontView = [0, 1, 2].map((col) => Math.max(grid[0][col], grid[1][col], grid[2][col]));
  const leftView = [0, 1, 2].map((row) => Math.max(grid[row][0], grid[row][1], grid[row][2]));
  const topView = grid.map((r) => r.map((h) => (h > 0 ? 1 : 0)));
  const askedView: 'left' | 'front' = Math.abs(seed) % 2 === 0 ? 'left' : 'front';
  const correctView = askedView === 'left' ? leftView : frontView;

  const candidates: number[][] = [];
  const seen = new Set<string>([correctView.join(',')]);
  const deltas = [
    [0, -1, 0],
    [-1, 0, 1],
    [1, -1, 0],
    [0, 1, -1],
    [-1, 1, 0],
    [0, 0, -1],
  ];
  for (const d of deltas) {
    const alt = correctView.map((v, i) => Math.max(0, Math.min(3, v + d[i])));
    const key = alt.join(',');
    if (!seen.has(key) && alt.some((x) => x > 0)) {
      seen.add(key);
      candidates.push(alt);
      if (candidates.length === 3) break;
    }
  }
  const optionViews = shuffleArray([correctView, ...candidates.slice(0, 3)]);
  const ansIdx = optionViews.findIndex((v) => v.join(',') === correctView.join(',')) as 0 | 1 | 2 | 3;

  return {
    id: uid('sp_ortho'),
    mode: 'ortho_view',
    prompt: `已知 3×3 底座积木塔各格叠放高度矩阵（如数字所示，0 表示空位），据此观察该积木塔，其${askedView === 'left' ? '左视图（从左向右看每行最大高度）' : '正视图（从前向后看每列最大高度）'}各列高度依次为？`,
    orthoData: {
      gridHeights: grid,
      frontView,
      leftView,
      topView,
      askedView,
      optionViews,
    },
    answerIndex: ansIdx >= 0 ? ansIdx : 0,
    formula: askedView === 'left' ? '左视图每列高度 = 俯视对应行中积木的最大层高' : '正视图每列高度 = 俯视对应列中积木的最大层高',
    explanation: `逐${askedView === 'left' ? '行' : '列'}取最高层数：${askedView === 'left' ? '第1–3行最高层数' : '第1–3列最高层数'}分别为 ${correctView.join('、')} 层，故三列柱高序列严格为 [${correctView.join(', ')}]。`,
  };
}

export function spatialQuestionToPracticeQuestion(sq: SpatialQuestion): PracticeQuestion {
  const letters = ['A', 'B', 'C', 'D'] as const;
  const options: QuestionOption[] =
    sq.mode === 'cube_net' && sq.cubeOptions
      ? sq.cubeOptions.map((opt, idx) => ({
          id: letters[idx],
          label: `顶:${opt.faces[0].glyph} 前:${opt.faces[1].glyph} 右:${opt.faces[2].glyph}`,
        }))
      : (sq.orthoData?.optionViews ?? []).map((view, idx) => ({
          id: letters[idx],
          label: `高度列 [${view.join(' - ')}]`,
        }));

  return {
    id: sq.id,
    category: 'judgment',
    subType: sq.mode === 'cube_net' ? `spatial_net_${sq.netType}` : 'spatial_ortho_view',
    subTypeLabel: sq.mode === 'cube_net' ? `空间重构·${sq.netLabel}` : '空间三视图',
    prompt: sq.prompt,
    spatialQuestion: sq,
    answerType: 'choice',
    expectedValue: letters[sq.answerIndex],
    options,
    formula: sq.formula,
    explanation: sq.explanation,
  };
}

export function generateSpatialBatch(
  mode: SpatialNetType | 'ortho_view' | 'all' = 'all',
  count = 10
): SpatialQuestion[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`generateSpatialBatch: count 必须是 ≥0 的整数，实际收到 ${count}`);
  }
  if (count === 0) return [];

  const allModes: (SpatialNetType | 'ortho_view')[] = [
    ...SPATIAL_NET_TYPES.map((t) => t.id),
    'ortho_view',
  ];
  let bag = shuffleArray([...allModes]);
  const out: SpatialQuestion[] = [];
  for (let i = 0; i < count; i++) {
    const picked =
      mode === 'all'
        ? (bag.length > 0 ? bag : (bag = shuffleArray([...allModes]))).pop()!
        : mode;
    if (picked === 'ortho_view') {
      out.push(generateOrthographicViewQuestion(i + Math.floor(Math.random() * 50)));
    } else {
      out.push(generateSpatialCubeQuestion(picked, i + Math.floor(Math.random() * 50)));
    }
  }
  return out.slice(0, Math.min(count, out.length));
}
