import { shuffleArray } from './cognitive.js';
import { pickRandom, randInt, roundTo, uid } from './math.js';
import { MaterialTable, PracticeQuestion, QuestionOption } from './types.js';

/* ============================================================================
 * 资料分析整篇 5 题真卷套组引擎
 * ----------------------------------------------------------------------------
 * 每套生成 1 份自洽的文字+表格复合统计材料（总量 + 4 个分项，现期/增速完全自洽），
 * 连出 5 道真实国省考节奏小题：
 *   Q1 基期量 / 增长量计算
 *   Q2 现期比重 / 基期比重
 *   Q3 倍数关系 / 隔年增长率
 *   Q4 两期比重变化（上升/下降多少个百分点）
 *   Q5 综合分析（「能够从资料中推出的是」，1真3假均由精确数值严格推出）
 * ========================================================================== */

export interface DataAnalysisSetTheme {
  id: string;
  title: string;
  unit: string;
  totalName: string;
  subNames: [string, string, string, string];
  baseRange: [number, number];
}

export const DATA_ANALYSIS_SET_THEMES: DataAnalysisSetTheme[] = [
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
];

export interface DataAnalysisSet {
  id: string;
  title: string;
  sourceStyle: string;
  materialText: string;
  materialTable: MaterialTable;
  questions: PracticeQuestion[];
}

function makeUniqueChoiceQuestion(params: {
  id: string;
  subType: string;
  subTypeLabel: string;
  prompt: string;
  materialText: string;
  materialTable: MaterialTable;
  correctLabel: string;
  candidateDistractors: string[];
  formula: string;
  explanation: string;
}): PracticeQuestion {
  const letters = ['A', 'B', 'C', 'D'] as const;
  const seen = new Set<string>([params.correctLabel]);
  const distractors: string[] = [];
  for (const d of params.candidateDistractors) {
    if (!seen.has(d)) {
      seen.add(d);
      distractors.push(d);
      if (distractors.length === 3) break;
    }
  }
  const combined = shuffleArray([params.correctLabel, ...distractors.slice(0, 3)]);
  const correctIdx = combined.indexOf(params.correctLabel);
  const options: QuestionOption[] = combined.map((label, idx) => ({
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

function makeNumericDistractors(val: number, unit: string, decimals = 1, allowNegative = false): string[] {
  const fmt = (n: number) => `${roundTo(n, decimals)}${unit}`;
  const multipliers = [0.78, 0.88, 1.13, 1.26, 1.38, 0.65, 1.52];
  const out: string[] = [];
  for (const m of multipliers) {
    let candidate = roundTo(val * m, decimals);
    if (!allowNegative && candidate <= 0) candidate = roundTo(Math.abs(val) * m + 1.5, decimals);
    if (Math.abs(candidate - roundTo(val, decimals)) > (decimals === 0 ? 1 : 0.2)) {
      out.push(fmt(candidate));
    }
  }
  return out;
}

export function generateDataAnalysisSet(themeIndex?: number): DataAnalysisSet {
  const idx =
    themeIndex !== undefined
      ? ((Math.floor(themeIndex) % DATA_ANALYSIS_SET_THEMES.length) +
          DATA_ANALYSIS_SET_THEMES.length) %
        DATA_ANALYSIS_SET_THEMES.length
      : randInt(0, DATA_ANALYSIS_SET_THEMES.length - 1);
  const theme = DATA_ANALYSIS_SET_THEMES[idx];

  const curYear = 2025;
  const prevYear = 2024;
  const twoYearAgo = 2023;

  // Generate 4 sub-item current values & growth rates cleanly
  const subCur: number[] = [];
  const subRate: number[] = [];
  const subPrev: number[] = [];
  for (let i = 0; i < 4; i++) {
    const val = randInt(theme.baseRange[0], theme.baseRange[1]);
    // Ensure distinct values & clearly separated growth rates
    const rate = pickRandom([-8.4, -4.2, 5.6, 8.8, 12.4, 16.5, 21.2, 26.8].filter((r) => !subRate.includes(r)));
    subCur.push(val);
    subRate.push(rate);
    subPrev.push(val / (1 + rate / 100));
  }

  const totalCur = subCur.reduce((s, v) => s + v, 0);
  const totalPrev = subPrev.reduce((s, v) => s + v, 0);
  const totalRate = roundTo(((totalCur - totalPrev) / totalPrev) * 100, 1);
  // Prior year (2024 vs 2023) growth rate for Q3 inter-year growth question
  const totalPrevRate = pickRandom([4.8, 6.5, 9.2, 11.4, -3.5]);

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

  const materialText =
    `${curYear}年，全国${theme.title}数据显示，${theme.totalName}达到 ${totalCur} ${theme.unit}，` +
    `比上年增长 ${totalRate >= 0 ? totalRate : `下降 ${Math.abs(totalRate)}`}（即同比${totalRate >= 0 ? `+${totalRate}%` : `${totalRate}%`}），` +
    `${prevYear}年该项同比增速为 ${totalPrevRate >= 0 ? `+${totalPrevRate}%` : `${totalPrevRate}%`}。` +
    `分主要类别看，全年${theme.subNames[0]}完成 ${subCur[0]} ${theme.unit}（同比 ${subRate[0] >= 0 ? `+${subRate[0]}%` : `${subRate[0]}%`}），` +
    `${theme.subNames[1]}完成 ${subCur[1]} ${theme.unit}（同比 ${subRate[1] >= 0 ? `+${subRate[1]}%` : `${subRate[1]}%`}），` +
    `${theme.subNames[2]}完成 ${subCur[2]} ${theme.unit}（同比 ${subRate[2] >= 0 ? `+${subRate[2]}%` : `${subRate[2]}%`}），` +
    `${theme.subNames[3]}完成 ${subCur[3]} ${theme.unit}（同比 ${subRate[3] >= 0 ? `+${subRate[3]}%` : `${subRate[3]}%`}）。`;

  const materialTable: MaterialTable = {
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
  const q1AnswerNum = roundTo(q1Exact, 1);
  const q1Question = makeUniqueChoiceQuestion({
    id: uid('daset_q1'),
    subType: askBase ? 'base_period' : 'growth_amount',
    subTypeLabel: askBase ? '套组Q1·基期量计算' : '套组Q1·增长量计算',
    prompt: askBase
      ? `（第1题）${prevYear}年「${theme.subNames[q1Idx]}」的完成值约为多少${theme.unit}？`
      : `（第1题）${curYear}年「${theme.subNames[q1Idx]}」比上年${q1Rate >= 0 ? '增长' : '减少'}约多少${theme.unit}？`,
    materialText,
    materialTable,
    correctLabel: `${askBase ? q1AnswerNum : roundTo(Math.abs(q1AnswerNum), 1)}${theme.unit}`,
    candidateDistractors: makeNumericDistractors(
      Math.abs(q1AnswerNum),
      theme.unit,
      1,
      false,
    ),
    formula: askBase ? "基期量 = 现期量 ÷ (1 + 增长率)" : "增长量 = 现期量 × r ÷ (1 + r)",
    explanation: askBase
      ? `现期量 ${q1Cur}${theme.unit}，同比增速 ${q1Rate}%，故 ${prevYear}年基期量 = ${q1Cur} ÷ (1 ${q1Rate >= 0 ? '+' : '-'} ${Math.abs(q1Rate)}%) ≈ ${q1AnswerNum}${theme.unit}。`
      : `现期量 ${q1Cur}${theme.unit}，同比变化率 ${q1Rate}%，套用增长量公式得 |${q1Cur} × (${q1Rate}%) ÷ (1 + ${q1Rate}%)| ≈ ${roundTo(Math.abs(q1AnswerNum), 1)}${theme.unit}。`,
  });

  // Q2: Base share of sub-item 1
  const q2Cur = subCur[q2Idx];
  const q2Rate = subRate[q2Idx];
  const curSharePct = roundTo((q2Cur / totalCur) * 100, 1);
  const baseSharePct = roundTo(
    (q2Cur / totalCur) * ((1 + totalRate / 100) / (1 + q2Rate / 100)) * 100,
    1,
  );
  const q2Question = makeUniqueChoiceQuestion({
    id: uid('daset_q2'),
    subType: 'base_share',
    subTypeLabel: '套组Q2·基期比重',
    prompt: `（第2题）${prevYear}年「${theme.subNames[q2Idx]}」占${theme.totalName}的比重约为（ ）。`,
    materialText,
    materialTable,
    correctLabel: `${baseSharePct}%`,
    candidateDistractors: [
      `${curSharePct}%`,
      `${roundTo(baseSharePct * 1.18 + 1.2, 1)}%`,
      `${roundTo(Math.max(1.5, baseSharePct * 0.76 - 0.8), 1)}%`,
      `${roundTo(baseSharePct + 5.4, 1)}%`,
      `${roundTo(baseSharePct + 8.7, 1)}%`,
    ],
    formula: "基期比重 = (A ÷ B) × [(1 + r_B) ÷ (1 + r_A)]",
    explanation: `现期比重 A÷B = ${q2Cur}÷${totalCur} ≈ ${curSharePct}%；乘以修正系数 (1 + ${totalRate}%) ÷ (1 + ${q2Rate}%)，可得 ${prevYear}年基期比重约为 ${baseSharePct}%。`,
  });

  // Q3: Inter-year growth rate (2025 vs 2023)
  const interGrowth = roundTo(
    totalRate + totalPrevRate + (totalRate * totalPrevRate) / 100,
    1,
  );
  const q3Question = makeUniqueChoiceQuestion({
    id: uid('daset_q3'),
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
  const diffAbs = roundTo(Math.abs(rawDiffPp), 1);
  const safeDiffAbs = diffAbs < 0.2 ? 0.5 : diffAbs;
  const rose = sRate > totalRate;
  const q4Correct = `${rose ? '上升' : '下降'}了约 ${safeDiffAbs} 个百分点`;
  const q4Question = makeUniqueChoiceQuestion({
    id: uid('daset_q4'),
    subType: 'share_diff',
    subTypeLabel: '套组Q4·两期比重变化',
    prompt: `（第4题）与上年相比，${curYear}年「${theme.subNames[q4Idx]}」占${theme.totalName}的比重（ ）。`,
    materialText,
    materialTable,
    correctLabel: q4Correct,
    candidateDistractors: [
      `${rose ? '下降' : '上升'}了约 ${safeDiffAbs} 个百分点`,
      `${rose ? '上升' : '下降'}了约 ${roundTo(safeDiffAbs + Math.abs(sRate - totalRate) * 0.65 + 2.5, 1)} 个百分点`,
      `${rose ? '下降' : '上升'}了约 ${roundTo(safeDiffAbs + 3.2, 1)} 个百分点`,
      `${rose ? '上升' : '下降'}了约 ${roundTo(safeDiffAbs + 6.4, 1)} 个百分点`,
    ],
    formula: '两期比重差 = (A ÷ B) × [(r_A - r_B) ÷ (1 + r_A)]；先判方向再算幅度',
    explanation: `部分增速 r_A = ${sRate}% ${rose ? '大于' : '小于'}整体增速 r_B = ${totalRate}%，因此现期比重较上年${rose ? '上升' : '下降'}；变化幅度 ≈ (${sCur} ÷ ${totalCur}) × |${sRate}% - ${totalRate}%| ÷ (1 + ${sRate}%) × 100 ≈ ${safeDiffAbs} 个百分点。`,
  });

  // Q5: Comprehensive analysis ("能够从资料中推出的是")
  const maxCurIdx = subCur.indexOf(Math.max(...subCur));
  const minCurIdx = subCur.indexOf(Math.min(...subCur));
  const maxRateIdx = subRate.indexOf(Math.max(...subRate));
  const minRateIdx = subRate.indexOf(Math.min(...subRate));

  const trueStatement =
    maxCurIdx === minCurIdx
      ? `${curYear}年${theme.totalName}较${prevYear}年实现了同比${totalRate >= 0 ? '正增长' : '回落'}`
      : `${curYear}年「${theme.subNames[maxCurIdx]}」的现期规模高于「${theme.subNames[minCurIdx]}」${roundTo(subCur[maxCurIdx] / subCur[minCurIdx], 2) >= 1.5 ? '且超过1.5倍' : '但不足1.5倍'}`;

  const q4ActualShare = roundTo((subCur[maxCurIdx] / totalCur) * 100, 1);
  const wrongShare = roundTo(q4ActualShare + 14.5, 1);

  const false1 = `${curYear}年「${theme.subNames[maxCurIdx]}」占${theme.totalName}的比重已经超过了 ${wrongShare}%`;
  const false2 = `四个主要分项中，${curYear}年同比增速最快的是「${theme.subNames[minRateIdx]}」`;
  const false3 = `${prevYear}年${theme.totalName}高于${curYear}年现期值` + (totalRate < 0 ? '两倍以上' : '');
  const false4 = `四个分项中，现期体量最小的是「${theme.subNames[maxCurIdx]}」`;

  const q5Question = makeUniqueChoiceQuestion({
    id: uid('daset_q5'),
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

  return {
    id: uid('daset'),
    title: `${curYear}年 ${theme.title}`,
    sourceStyle: '五题连刷真卷模拟',
    materialText,
    materialTable,
    questions: [q1Question, q2Question, q3Question, q4Question, q5Question],
  };
}

export function generateDataAnalysisSetsBatch(count = 1): DataAnalysisSet[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`count 必须是 ≥0 的整数，实际收到 ${count}`);
  }
  if (count === 0) return [];
  const start = randInt(0, DATA_ANALYSIS_SET_THEMES.length - 1);
  const sets: DataAnalysisSet[] = [];
  for (let i = 0; i < count; i++) {
    sets.push(generateDataAnalysisSet(start + i));
  }
  return sets;
}
