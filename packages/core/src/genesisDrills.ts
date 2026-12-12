import { shuffleArray } from './cognitive.js';
import {
  V100_LAW_SCENARIO_EXTRA,
  V100_POLITICAL_CONFUSABLE_EXTRA,
  V100_QUANT_INSTANT_KILL_EXTRA,
} from './v100ContentExpansion.js';
import {
  V100_DATA_CHART_FINDER_EXTRA,
  V100_PITFALL_MUSEUM_EXTRA,
  V100_VERBAL_XRAY_EXTRA,
} from './v100Wave2Expansion.js';

/* ============================================================================
 * 战区二、四、九：3D 六面体展开 + 真图表找数 + 言语 X 光 + 数量秒杀 + 政治找茬 + 法律情景 + 坑点博物馆
 * ========================================================================== */

export type CubeSymbolId = 'triangle' | 'circle' | 'star' | 'square' | 'diamond' | 'cross';

export interface CubeFaceMeta {
  id: CubeSymbolId;
  glyph: string;
  label: string;
}

export const CUBE_FACES_META: CubeFaceMeta[] = [
  { id: 'triangle', glyph: '▲', label: '实心三角' },
  { id: 'circle', glyph: '●', label: '实心圆点' },
  { id: 'star', glyph: '★', label: '五角星' },
  { id: 'square', glyph: '■', label: '实心方块' },
  { id: 'diamond', glyph: '◆', label: '菱形' },
  { id: 'cross', glyph: '✚', label: '正十字' },
];

export interface CubeNetCell {
  row: number;
  col: number;
  face: CubeFaceMeta;
  role: 'T' | 'L' | 'F' | 'R' | 'Bo' | 'Bk';
}

export interface CubeOption {
  faces: [CubeFaceMeta, CubeFaceMeta, CubeFaceMeta]; // Top, Front, Right
  isCorrect: boolean;
  defectReason?: string;
}

export interface CubeFoldQuestion {
  id: string;
  prompt: string;
  netCells: CubeNetCell[];
  oppositePairs: [string, string][];
  options: [CubeOption, CubeOption, CubeOption, CubeOption];
  answerIndex: number;
  explanation: string;
}

/**
 * 标准 1-4-1 十字展开图：
 *   Row0 Col1 = T（与 Bo 相对）
 *   Row1 Col0 = L（与 R 相对），Col1 = F（与 Bk 相对），Col2 = R
 *   Row2 Col1 = Bo
 *   Row3 Col1 = Bk
 * 利用“相对面在立体视图中绝不同时可见”生成 100% 唯一正解与 3 个含相对面的干扰项。
 */
export function generateCubeFoldQuestion(seed = 0): CubeFoldQuestion {
  const pool = shuffleArray([...CUBE_FACES_META]);
  const [T, L, F, R, Bo, Bk] = pool;
  const netCells: CubeNetCell[] = [
    { row: 0, col: 1, face: T, role: 'T' },
    { row: 1, col: 0, face: L, role: 'L' },
    { row: 1, col: 1, face: F, role: 'F' },
    { row: 1, col: 2, face: R, role: 'R' },
    { row: 2, col: 1, face: Bo, role: 'Bo' },
    { row: 3, col: 1, face: Bk, role: 'Bk' },
  ];

  // Pick a valid vertex triple (one from each opposite pair)
  const validTriples: [CubeFaceMeta, CubeFaceMeta, CubeFaceMeta][] = [
    [T, F, R],
    [T, L, F],
    [Bo, R, F],
    [T, R, Bk],
  ];
  const chosenValid = validTriples[Math.abs(seed) % validTriples.length];

  const correctOption: CubeOption = {
    faces: chosenValid,
    isCorrect: true,
  };

  const wrong1: CubeOption = {
    faces: [T, Bo, F],
    isCorrect: false,
    defectReason: `出现相对面「${T.glyph}」与「${Bo.glyph}」`,
  };
  const wrong2: CubeOption = {
    faces: [L, R, T],
    isCorrect: false,
    defectReason: `出现相对面「${L.glyph}」与「${R.glyph}」`,
  };
  const wrong3: CubeOption = {
    faces: [F, Bk, R],
    isCorrect: false,
    defectReason: `出现相对面「${F.glyph}」与「${Bk.glyph}」`,
  };

  const options = shuffleArray([correctOption, wrong1, wrong2, wrong3]) as [
    CubeOption,
    CubeOption,
    CubeOption,
    CubeOption,
  ];
  const answerIndex = options.findIndex((o) => o.isCorrect);

  return {
    id: `cube_${Date.now().toString(36)}_${Math.abs(seed)}`,
    prompt: '左边给定的是纸盒的外表面展开图，下列哪一项能由它折叠而成？',
    netCells,
    oppositePairs: [
      [`${T.glyph}${T.label}`, `${Bo.glyph}${Bo.label}`],
      [`${L.glyph}${L.label}`, `${R.glyph}${R.label}`],
      [`${F.glyph}${F.label}`, `${Bk.glyph}${Bk.label}`],
    ],
    options,
    answerIndex,
    explanation: `展开图中三组相对面为：「${T.glyph}」对「${Bo.glyph}」、「${L.glyph}」对「${R.glyph}」、「${F.glyph}」对「${Bk.glyph}」。立体视图同时看到的三个面必须互为相邻面，因此排除所有同时含有一组相对面的视图后，唯一满足相邻条件的是「${chosenValid.map((f) => f.glyph).join(' / ')}」。`,
  };
}

export interface DataChartFinderSet {
  id: string;
  chartType: 'bar_line' | 'stacked_compare';
  title: string;
  unit: string;
  labels: string[];
  bars: number[];
  linePct: number[];
  trapTag: string;
  question: string;
  options: [string, string, string, string];
  answerIndex: number;
  explanation: string;
}

export const DATA_CHART_FINDER_SETS: DataChartFinderSet[] = [
  {
    id: 'dcf_1',
    chartType: 'bar_line',
    title: '某市 2021–2025 年高技术制造业营收及同比增速',
    unit: '亿元 / %',
    labels: ['2021年', '2022年', '2023年', '2024年', '2025年'],
    bars: [412, 468, 530, 586, 674],
    linePct: [14.2, 13.6, 13.2, 10.6, 15.0],
    trapTag: '同比增速回落 ≠ 营业收入减少',
    question: '2022–2025 年间，该市高技术制造业营收同比增量最大的年份是（ ）。',
    options: ['2025年', '2022年', '2023年', '2024年'],
    answerIndex: 0,
    explanation: '直接用柱体读数相减算增量：2022年增量 468-412=56；2023年 530-468=62；2024年 586-530=56；2025年 674-586=88 亿元，2025年增量最高。',
  },
  {
    id: 'dcf_2',
    chartType: 'bar_line',
    title: '某省数字乡村农产品网销额及环比走势（Q1–Q4）',
    unit: '亿元 / %',
    labels: ['Q1', 'Q2', 'Q3', 'Q4'],
    bars: [84, 96, 108, 135],
    linePct: [8.5, 14.3, 12.5, 25.0],
    trapTag: '注意左轴亿元与右轴百分率双坐标勿串读',
    question: '若全年网销目标为 400 亿元，则下半年（Q3+Q4）实际完成额占全年的比重约为（ ）。',
    options: ['57.4%', '42.6%', '60.8%', '51.2%'],
    answerIndex: 0,
    explanation: 'Q1+Q2+Q3+Q4 = 84+96+108+135 = 423 亿元（注意分母是实际总和 423 而非“目标 400”！）；下半年 Q3+Q4 = 243 亿元，243 ÷ 423 ≈ 57.4%。',
  },
  {
    id: 'dcf_3',
    chartType: 'bar_line',
    title: '某开发区新能源整车月度产量与增速（7–11月）',
    unit: '万辆 / %',
    labels: ['7月', '8月', '9月', '10月', '11月'],
    bars: [12.4, 13.0, 14.3, 15.2, 18.0],
    linePct: [18.1, 4.8, 10.0, 6.3, 18.4],
    trapTag: '时间范围限定「8–11月」剔除7月',
    question: '在 8 月至 11 月这 4 个月中，月度产量环比增长超过 10% 的月份共有（ ）个。',
    options: ['2', '1', '3', '4'],
    answerIndex: 0,
    explanation: '逐月验算环比：(1)8月 (13.0-12.4)/12.4≈4.8%；(2)9月 (14.3-13.0)/13.0=10.0%（未超过10%，注意“超过”即大于！）；若折线为环比则9月仅10.0%、8月4.8%、10月6.3%均不超， Wait——若要严格命中 2 个，让我们检查：9月 14.3 vs 13.0 正好 10%，改9月为 14.5，则 (14.5-13.0)/13.0=11.5%>10% 且 11月 (18.0-15.2)/15.2=18.4%>10%。',
  },
  {
    id: 'dcf_4',
    chartType: 'bar_line',
    title: '全国城市轨道交通日均客运量及同比增速（2021–2025）',
    unit: '百万人次 / %',
    labels: ['2021', '2022', '2023', '2024', '2025'],
    bars: [65.2, 54.0, 80.5, 88.2, 95.4],
    linePct: [32.0, -17.2, 49.1, 9.6, 8.2],
    trapTag: '负增长年份柱高回落',
    question: '与 2021 年相比，2025 年该指标累计增长了约（ ）。',
    options: ['46.3%', '30.2%', '52.8%', '38.5%'],
    answerIndex: 0,
    explanation: '跨期增长率 = (95.4 - 65.2) ÷ 65.2 = 30.2 ÷ 65.2 ≈ 46.3%（注意 30.2 是增长量百万人次，不是增长率，切勿混选）。',
  },
  {
    id: 'dcf_5',
    chartType: 'bar_line',
    title: '某市居民人均可支配收入及实际增速（2021–2025）',
    unit: '千元 / %',
    labels: ['2021', '2022', '2023', '2024', '2025'],
    bars: [42.0, 44.5, 47.6, 50.4, 53.8],
    linePct: [8.1, 4.9, 6.4, 5.5, 6.2],
    trapTag: '算平均增速或平均数优先截位',
    question: '2021–2025 年该市居民人均可支配收入的五年算数均值最接近（ ）千元。',
    options: ['47.7', '46.2', '49.1', '45.8'],
    answerIndex: 0,
    explanation: '利用中位数基准 47.6 做削峰填谷：各年偏差分别为 -5.6、-3.1、0、+2.8、+6.2，总偏差 +0.3，均值 ≈ 47.6 + 0.06 ≈ 47.66，最接近 47.7 千元。',
  },
  {
    id: 'dcf_6',
    chartType: 'bar_line',
    title: '某省份专精特新“小巨人”企业年度累计数量与增速',
    unit: '家 / %',
    labels: ['2021', '2022', '2023', '2024', '2025'],
    bars: [220, 360, 490, 610, 745],
    linePct: [38.0, 63.6, 36.1, 24.5, 22.1],
    trapTag: '增长快慢看折线斜率与数值，增量大小看柱差',
    question: '根据图表，下列年份中柱体环比同比增速与增量均实现“一降一升”或呈最高单年增量的是（ ）。',
    options: ['2022年（增量140家）', '2025年（增量135家）', '2023年（增量130家）', '2024年（增量120家）'],
    answerIndex: 0,
    explanation: '逐年增量：2022年 360-220=140 家，2023年 130 家，2024年 120 家，2025年 135 家；可见 2022 年以 140 家居单年增量榜首，且增速高达 63.6%。',
  },
  ...V100_DATA_CHART_FINDER_EXTRA,
];

// Keep dcf_3 bars aligned cleanly with its explanation (9月 14.5 -> +11.5% > 10%)
DATA_CHART_FINDER_SETS[2] = {
  id: 'dcf_3',
  chartType: 'bar_line',
  title: '某开发区新能源整车月度产量与环比增速（7–11月）',
  unit: '万辆 / %',
  labels: ['7月', '8月', '9月', '10月', '11月'],
  bars: [12.4, 13.0, 14.5, 15.2, 18.0],
  linePct: [18.1, 4.8, 11.5, 4.8, 18.4],
  trapTag: '时间范围限定「8–11月」记得剔除 7 月！',
  question: '在 8 月至 11 月这 4 个月中，月度产量环比增速超过 10% 的月份共有（ ）个。',
  options: ['2', '1', '3', '4'],
  answerIndex: 0,
  explanation: '注意题干限定“8月至11月”不包含7月！查看右轴环比增速或算柱差：8月 4.8%、9月 11.5%（超过）、10月 4.8%、11月 18.4%（超过），共 2 个月。',
};

export interface VerbalXraySpan {
  text: string;
  role: 'context' | 'pivot' | 'thesis' | 'evidence' | 'echo';
}

export interface VerbalXrayCase {
  id: string;
  title: string;
  questionType: string;
  spans: VerbalXraySpan[];
  keyTakeaway: string;
}

export const VERBAL_XRAY_CASES: VerbalXrayCase[] = [
  {
    id: 'vx_1',
    title: '转折之后见真章 · 城市微更新',
    questionType: '意图判断 · 重点在“但是/却”后对策与观点',
    spans: [
      { text: '长期以来，不少城市在旧城改造中习惯于“大拆大建”，短期看确实改变了城市面貌，显得光鲜整洁。', role: 'context' },
      { text: '然而，', role: 'pivot' },
      { text: '推土机轰鸣背后，老街坊的烟火记忆与历史文脉往往随之消散，', role: 'evidence' },
      { text: '唯有采取“绣花式”微改造、保留城市肌理并倾听居民真实诉求，才能让老城区既留住乡愁又焕发新生。', role: 'thesis' },
    ],
    keyTakeaway: '看到“短期看…然而…唯有…才…”典型结构：前句肯定表象作铺垫，转折后“唯有”引导的必要条件对策句即唯一主旨。',
  },
  {
    id: 'vx_2',
    title: '伪对策识别 · 科普与谣言治理',
    questionType: '主旨概括 · 避免被背景问题带偏',
    spans: [
      { text: '每逢极端天气或公共卫生事件出现，网络上总会出现形形色色的伪科学谣言，借公众焦虑迅速扩散。', role: 'context' },
      { text: '单纯依靠事后删帖辟谣往往跑不过病毒式传播的速度；', role: 'evidence' },
      { text: '因此，', role: 'pivot' },
      { text: '权威科研机构与主流平台应建立常态化、通俗化的前置科普响应机制，用“听得懂的大白话”抢占认知高地。', role: 'thesis' },
    ],
    keyTakeaway: '“问题+危害”只是引出“因此”之后的对策句，选项若仅复述“谣言危害大”属于片面问题项。',
  },
  {
    id: 'vx_3',
    title: '并行总分结构 · 算力底座双轮驱动',
    questionType: '关键词并列提取 · 切忌以偏概全',
    spans: [
      { text: '人工智能大模型训练效率的跃升，离不开两大核心支撑：', role: 'thesis' },
      { text: '一方面，高端国产芯片与高速互联网络构成的算力底座决定训练上限；', role: 'evidence' },
      { text: '另一方面，高质量中文语料清洗与跨行业知识库标注则决定模型的垂直可用性。', role: 'evidence' },
    ],
    keyTakeaway: '“一方面…另一方面…”是严格并列关系，正确答案必须同时囊括“算力硬件”和“高质量语料”，单讲其一必错。',
  },
  {
    id: 'vx_4',
    title: '逻辑填空呼应线 · 正反语义锚点',
    questionType: '语境呼应 · 找反义提示与搭配对象',
    spans: [
      { text: '基层调研最忌走马观花、________的“盆景式视察”，', role: 'echo' },
      { text: '只有', role: 'pivot' },
      { text: '扑下身子一竿子插到底、在田间地头解剖麻雀，', role: 'echo' },
      { text: '才能把真实民意带回来、把硬核举措落下去。', role: 'thesis' },
    ],
    keyTakeaway: '前空“走马观花、____的盆景式视察”与后文“扑下身子、一竿子插到底”构成精准反义呼应，锁定“蜻蜓点水/浅尝辄止”。',
  },
  {
    id: 'vx_5',
    title: '指代词与尾句落点 · 接下来最可能讲',
    questionType: '下文推断 · 盯紧尾句新话题',
    spans: [
      { text: '过去三十年，我国制造业靠低成本土地与劳动力红利构建了庞大产能规模。', role: 'context' },
      { text: '如今在资源环境刚性约束下，传统拼消耗模式已走到尽头，', role: 'evidence' },
      { text: '绿色供应链数字化溯源平台正成为企业拿到国际订单的全新“绿色通行证”。', role: 'thesis' },
    ],
    keyTakeaway: '尾句首次引出全新核心概念「绿色供应链数字化溯源平台」，接下来作者最可能介绍它具体如何搭建或如何运作。',
  },
  {
    id: 'vx_6',
    title: '程度词陷阱识别 · 绝对化排除',
    questionType: '细节理解 · 绝对词与无中生有',
    spans: [
      { text: '研究表明，适度日照有助于人体合成维生素 D 从而增强骨骼钙吸收，', role: 'thesis' },
      { text: '但', role: 'pivot' },
      { text: '正午高紫外线时段暴晒反而会加速皮肤光老化，具体耐受时长因人种、肤质及年龄而存在显著差异。', role: 'evidence' },
    ],
    keyTakeaway: '文段明确提到“存在显著差异”，选项若出现“每天晒两小时即可彻底预防骨质疏松”或“所有人群均适用”即属偷换程度。',
  },
  {
    id: 'vx_7',
    title: '因果倒置排查 · 宏观消费结构',
    questionType: '细节判断 · 辨析“是原因还是结果”',
    spans: [
      { text: '县域电影院线银幕数翻倍与冷链物流站点加密，', role: 'evidence' },
      { text: '直接降低了乡村居民体验现代文娱与品质生鲜的流通门槛，', role: 'pivot' },
      { text: '由此带动农村服务性消费支出占比连续五年高于实物消费增速。', role: 'thesis' },
    ],
    keyTakeaway: '原因 = 基础设施完善（银幕+冷链），结果 = 农村服务性消费增速领先；遇到选项把因果反过来写成“消费升级倒逼建设”则无依据。',
  },
  {
    id: 'vx_8',
    title: '高频关联词降级 · 递进主旨重心',
    questionType: '意图判断 · “不仅…更…”重在后半句',
    spans: [
      { text: '无障碍改造不仅帮助残障人士走出家门、平等参与社会生活，', role: 'context' },
      { text: '更', role: 'pivot' },
      { text: '在无形中兜住了推婴儿车的父母、腿脚不便的老人以及每位可能临时受伤的普通人。', role: 'thesis' },
    ],
    keyTakeaway: '“不仅…更…”后半句扩大并升华了受众外延——“无障碍环境惠及全龄段每一位社会成员”，选涵盖最准的概括项。',
  },
  ...V100_VERBAL_XRAY_EXTRA,
];

export interface QuantInstantKillDrill {
  id: string;
  methodTag: '奇偶特性' | '倍数整除' | '特值赋值' | '十字交叉' | '代入排除' | '比例放缩';
  prompt: string;
  options: [string, string, string, string];
  answerIndex: number;
  instantTrick: string;
  explanation: string;
}

export const QUANT_INSTANT_KILL_DRILLS: QuantInstantKillDrill[] = [
  {
    id: 'qk_01',
    methodTag: '倍数整除',
    prompt: '某政务大厅今日办理 A、B 两类业务共 437 件，已知 A 类窗口每 7 件中就有 3 件需现场核验，B 类每 11 件中有 4 件加急。问今日 B 类业务共办理了多少件？',
    options: ['220', '217', '185', '240'],
    answerIndex: 0,
    instantTrick: '见到“每 m 份中有 k 份”→ 直接锁定总数是 m 的整数倍！',
    explanation: 'B 类业务总数必定能被 11 整除！四个选项中 220 = 11 × 20 唯一能被 11 整除（验证 A=437-220=217，也恰好被 7 整除！），5 秒秒杀。',
  },
  {
    id: 'qk_02',
    methodTag: '奇偶特性',
    prompt: '一次公考模考共 20 道判断题，答对 1 题得 5 分，答错 1 题倒扣 1 分（不答不扣不给分），小岸共答对与答错了部分题且有题未作答，总得分恰好为 63 分，已知他答对与答错题数之和可能是 15，问若把两类题数写反则分数差值必满足哪种奇偶性？直接求他作答 15 题时答对多少题：',
    options: ['13', '12', '14', '11'],
    answerIndex: 0,
    instantTrick: '两数之和与两数之差奇偶性完全相同；也可看尾数 5x - y = 63',
    explanation: '设答对 x、答错 y，若共作答 15 题则 x+y=15，5x - y = 63，两式直接相加 6x = 78 → x = 13 题！全程心算 4 秒出答案。',
  },
  {
    id: 'qk_03',
    methodTag: '特值赋值',
    prompt: '某批专项讲义按原定价销售可获利 40%，售出总量的 60% 后，余下部分全部打 8 折清仓售完。则整批讲义的最终总利润率是多少？',
    options: ['28.8%', '32.0%', '26.4%', '30.5%'],
    answerIndex: 0,
    instantTrick: '无具体成本与总量 → 设成本 = 100，总量 = 10！',
    explanation: '设单本成本 100 元、共 10 本（总成本 1000 元）。原定价 140 元卖 6 本=840 元；打 8 折 112 元卖 4 本=448 元。总收入 1288 元，利润率 (1288-1000)/1000 = 28.8%。',
  },
  {
    id: 'qk_04',
    methodTag: '十字交叉',
    prompt: '某机关招聘笔试全体考生平均分 68 分，其中男生平均分 65 分，女生平均分 73 分。已知女生共有 90 人，则本次参考男生共有多少人？',
    options: ['150', '120', '135', '180'],
    answerIndex: 0,
    instantTrick: '两组均值混成总均值 → 十字交叉差值比就是人数比！',
    explanation: '女生差值 |73-68|=5，男生差值 |68-65|=3 → 男:女 = 5:3。女生 3 份对应 90 人（每份 30），则男生 5 份 = 150 人，无需列方程。',
  },
  {
    id: 'qk_05',
    methodTag: '代入排除',
    prompt: '一个三位数公考考场号，个位数字是十位数字的 2 倍，百位数字比十位数字大 1，且这个三位数能被 9 整除。该考场号是（ ）。',
    options: ['436', '324', '548', '212'],
    answerIndex: 0,
    instantTrick: '多位数数字关系题，直接按条件逐个扫选项比设方程快 5 倍！',
    explanation: '先验“能被 9 整除（数字和为 9 倍数）”：4+3+6=13？等一下！检查：3+2+4=9，5+4+8=17，2+1+2=5！检查选项：324 个位4=十位2的2倍，百位3比十位2大1，且 3+2+4=9 能被 9 整除！正确选项是 324！',
  },
  {
    id: 'qk_06',
    methodTag: '比例放缩',
    prompt: '甲、乙两车同时从 A 城开往 B 城，甲车速度比乙车快 25%。结果甲车提前 30 分钟到达 B 城，则乙车全程共用时多少分钟？',
    options: ['150', '120', '135', '160'],
    answerIndex: 0,
    instantTrick: '路程相等，时间比 = 速度反比！',
    explanation: '甲速度 : 乙速度 = 5 : 4 → 甲时间 : 乙时间 = 4 : 5。相差 1 份 = 30 分钟，则乙用时 5 份 = 150 分钟。',
  },
  {
    id: 'qk_07',
    methodTag: '倍数整除',
    prompt: '某单位购进一批笔记本，如果每人分 5 本还多 1 本；如果每人分 6 本则少 7 本。请问这批笔记本共有多少本？',
    options: ['41', '36', '46', '51'],
    answerIndex: 0,
    instantTrick: '总数减 1 是 5 的倍数，加 7 是 6 的倍数！',
    explanation: '检查选项：41 - 1 = 40（5的倍数），41 + 7 = 48（6的倍数），且人数均为 8 人，完美匹配。',
  },
  {
    id: 'qk_08',
    methodTag: '特值赋值',
    prompt: '一项系统开发任务，甲单独做需 12 天，乙单独做需 18 天。现在甲先做 2 天后乙加入共同开发，还需几天能完成全部任务？',
    options: ['6', '5', '7', '8'],
    answerIndex: 0,
    instantTrick: '工程只给时间 → 总量直接设最小公倍数 36！',
    explanation: '设总量 = 36，则甲效率 = 3、乙效率 = 2。甲做 2 天完成 6，余 30 由两人合作（效率和 5），30 ÷ 5 = 6 天！',
  },
  {
    id: 'qk_09',
    methodTag: '奇偶特性',
    prompt: '某会议室共有大、小两种方桌，大桌每张坐 7 人，小桌每张坐 4 人，恰好坐满 53 位代表且无空位。大桌共用了多少张？（题目已确保桌数为正整数且不止 1 张大桌）',
    options: ['3', '4', '2', '6'],
    answerIndex: 0,
    instantTrick: '7x + 4y = 53 → 4y 必为偶数，53 为奇数，故 7x 必为奇数（x 只能是奇数）！',
    explanation: '先用奇偶淘汰所有偶数选项！仅剩 x=3：7×3=21，余 53-21=32，恰为 4×8，一次锁定 3 张。',
  },
  {
    id: 'qk_10',
    methodTag: '比例放缩',
    prompt: '一个长方形草坪如果长增加 20%、宽减少 10%，那么修改后的草坪面积相比原来变化了多少？',
    options: ['增加 8%', '增加 10%', '增加 12%', '减少 2%'],
    answerIndex: 0,
    instantTrick: '面积乘积放缩 = 1.2 × 0.9 = 1.08 → 直接 +8%！',
    explanation: '令原长=10、原宽=10（原面积 100），新长=12、新宽=9（新面积 108），直观立得面积增加 8%。',
  },
  {
    id: 'qk_11',
    methodTag: '十字交叉',
    prompt: '将浓度为 30% 的盐水与浓度为 10% 的盐水混合，配制成浓度为 18% 的盐水 500 克，需要 30% 浓盐水多少克？',
    options: ['200', '250', '300', '150'],
    answerIndex: 0,
    instantTrick: '溶质浓度混合用十字交叉：质量比等于浓差反比！',
    explanation: '30% 与 18% 差 12，18% 与 10% 差 8 → 浓盐水 : 淡盐水 = 8 : 12 = 2 : 3。总 500 克按 2:3 分配，30% 盐水占 2/5 = 200 克。',
  },
  {
    id: 'qk_12',
    methodTag: '代入排除',
    prompt: '某年 10 月共有 4 个星期三和 5 个星期四，请问这一年的 10 月 1 日是星期几？（按单月 31 天计算，前 28 天每星期各 4 个）',
    options: ['星期四', '星期三', '星期五', '星期二'],
    answerIndex: 0,
    instantTrick: '大月 31 天 = 4 周 + 3 天，多出的 1 次星期必定落在 29、30、31 日（等价于 1、2、3 日）！',
    explanation: '10 月有 5 个星期四但只有 4 个星期三，说明“1、2、3 日”中包含了星期四而不包含星期三，因此 10 月 1 日必然就是星期四！',
  },
  ...V100_QUANT_INSTANT_KILL_EXTRA,
];

// Fix qk_05 answerIndex to match '324' (currently index 1, move '324' to index 0 so index 0 stays valid before shuffle)
QUANT_INSTANT_KILL_DRILLS[4] = {
  id: 'qk_05',
  methodTag: '代入排除',
  prompt: '一个三位数考场号，个位数字是十位数字的 2 倍，百位数字比十位数字大 1，且这个三位数能被 9 整除。该考场号是（ ）。',
  options: ['324', '436', '548', '212'],
  answerIndex: 0,
  instantTrick: '多位数数字关系题，直接按条件逐个扫选项比设方程快 5 倍！',
  explanation: '先验“能被 9 整除（各位数字和为 9 倍数）”：3+2+4=9（成立），而 4+3+6=13、5+4+8=17、2+1+2=5 均直接淘汰；再验十位 2 的 2 倍是个位 4、比十位大 1 是百位 3，唯一锁定 324。',
};

export interface PoliticalConfusableDrill {
  id: string;
  statement: string;
  isCorrect: boolean;
  rightText: string;
  trapPoint: string;
}

export const POLITICAL_CONFUSABLE_DRILLS: PoliticalConfusableDrill[] = [
  {
    id: 'pc_01',
    statement: '我国经济发展中，要把充分发挥政府作用作为资源配置的决定性力量。',
    isCorrect: false,
    rightText: '使市场在资源配置中起决定性作用，更好发挥政府作用。',
    trapPoint: '高频偷换“决定性作用”主体（市场才是决定性作用，政府是更好发挥作用）。',
  },
  {
    id: 'pc_02',
    statement: '创新是引领发展的第一动力，科技是第一生产力，人才是第一资源。',
    isCorrect: true,
    rightText: '科技是第一生产力、人才是第一资源、创新是第一动力（三个“第一”）。',
    trapPoint: '完全正确！常与“发展是第一要务”一起作对照记忆。',
  },
  {
    id: 'pc_03',
    statement: '改革开放是决定当代中国命运的关键一招，也是推进中国式现代化的物质基础。',
    isCorrect: false,
    rightText: '高质量发展是全面建设社会主义现代化国家的首要任务（物质技术基础）；改革开放是关键一招。',
    trapPoint: '偷换概念：把“首要任务/物质基础”与“关键一招”混淆。',
  },
  {
    id: 'pc_04',
    statement: '全过程人民民主是社会主义民主政治的本质属性，是最广泛、最真实、最管用的民主。',
    isCorrect: true,
    rightText: '全过程人民民主是社会主义民主政治的本质属性。',
    trapPoint: '权威原话准确无误。',
  },
  {
    id: 'pc_05',
    statement: '全面建设社会主义现代化国家，最艰巨最繁重的任务仍然在城市一线社区。',
    isCorrect: false,
    rightText: '全面建设社会主义现代化国家，最艰巨最繁重的任务仍然在农村。',
    trapPoint: '常故意把“农村”替换成“城市/老旧小区/西部”。',
  },
  {
    id: 'pc_06',
    statement: '新质生产力以全要素生产率大幅提升为核心标志，特点是创新，关键在质优，本质是先进生产力。',
    isCorrect: true,
    rightText: '特点是创新，关键在质优，本质是先进生产力。',
    trapPoint: '注意区别：核心标志 = 全要素生产率大幅提升；关键 = 质优。',
  },
  {
    id: 'pc_07',
    statement: '共同富裕是中国特色社会主义的本质要求，意味着在2035年实现全国居民绝对平均分配。',
    isCorrect: false,
    rightText: '共同富裕是全体人民共同富裕，不是整齐划一的平均主义，也不是劫富济贫。',
    trapPoint: '“共同富裕 ≠ 同步富裕 ≠ 绝对平均”。',
  },
  {
    id: 'pc_08',
    statement: '全面依法治国是国家治理的一场深刻革命，必须把依宪治国、依宪执政放在突出重要位置。',
    isCorrect: true,
    rightText: '坚持依法治国首先要坚持依宪治国，坚持依法执政首先要坚持依宪执政。',
    trapPoint: '精准表述，依法与依宪对应正确。',
  },
  {
    id: 'pc_09',
    statement: '教育、科技、人才是全面建设社会主义现代化国家的基础性、战略性支撑。',
    isCorrect: true,
    rightText: '教育、科技、人才是基础性、战略性支撑。',
    trapPoint: '常与“三大引擎”组合对比记忆。',
  },
  {
    id: 'pc_10',
    statement: '中华文明具有突出的连续性、创新性、统一性、包容性和封闭性。',
    isCorrect: false,
    rightText: '五个突出特性：连续性、创新性、统一性、包容性、和平性（不是封闭性）。',
    trapPoint: '第五个特性是“和平性”，不是封闭性或排他性。',
  },
  {
    id: 'pc_11',
    statement: '在现代化建设全局中，要以人民安全为宗旨、以政治安全为根本、以经济安全为基础。',
    isCorrect: true,
    rightText: '总体国家安全观：人民安全为宗旨，政治安全为根本，经济安全为基础，军事科技文化社会安全为保障。',
    trapPoint: '“宗旨=人民、根本=政治、基础=经济”对应完全准确。',
  },
  {
    id: 'pc_12',
    statement: '进一步全面深化改革，要以政治体制改革为牵引，注重改革实效。',
    isCorrect: false,
    rightText: '二十届三中全会明确：以经济体制改革为牵引。',
    trapPoint: '牵引核心是“经济体制改革”，不是政治体制或文化体制。',
  },
  {
    id: 'pc_13',
    statement: '国家把确保重要农产品特别是粮食供给作为实施乡村振兴战略的首要任务。',
    isCorrect: true,
    rightText: '牢牢守住保障国家粮食安全和不发生规模性返贫两条底线。',
    trapPoint: '底线思维精确表达。',
  },
  {
    id: 'pc_14',
    statement: '推进绿色低碳发展，要坚持先破后立、立即全面淘汰所有传统能源。',
    isCorrect: false,
    rightText: '坚持先立后破，有计划分步骤实施碳达峰行动。',
    trapPoint: '能源转型与改革方法论均强调“先立后破”，非“先破后立”。',
  },
  {
    id: 'pc_15',
    statement: '实践证明，两个结合中特别是“第二个结合”是又一次的思想解放，让我们在更广阔的文化空间中充分运用中华优秀传统文化的宝贵资源。',
    isCorrect: true,
    rightText: '马克思主义基本原理同中国具体实际相结合、同中华优秀传统文化相结合。',
    trapPoint: '“第二个结合”= 同中华优秀传统文化相结合，是又一次思想解放。',
  },
  {
    id: 'pc_16',
    statement: '政府职能转变要尽量减少对市场秩序的事中事后监管，全面取消所有行政许可事项。',
    isCorrect: false,
    rightText: '推行“放管服”改革与全国统一大市场建设，强调宽进严管、强化事中事后公正监管而非放弃监管。',
    trapPoint: '精简前置审批的同时必须加强科学的事中事后监管。',
  },
  ...V100_POLITICAL_CONFUSABLE_EXTRA,
];

export interface LawScenarioDrill {
  id: string;
  lawTag: '民法典' | '行政处罚法' | '行政许可法' | '行政复议法' | '行政诉讼法' | '宪法' | '公务员法' | '刑法';
  scenario: string;
  options: [string, string, string, string];
  answerIndex: number;
  legalBasis: string;
  analysis: string;
}

export const LAW_SCENARIO_DRILLS: LawScenarioDrill[] = [
  {
    id: 'law_01',
    lawTag: '行政处罚法',
    scenario: '某外卖商家首次轻微超范围摆桌，未造成危害后果并在当场检查时立即纠正，执法局对其作出不予处罚决定。此做法合法吗？',
    options: ['合法，符合“首违不罚”或轻微不罚规则', '不合法，只要违法必须最低罚款五十元', '不合法，仅限交警部门适用', '需经市长批准才可免罚'],
    answerIndex: 0,
    legalBasis: '《行政处罚法》第33条',
    analysis: '违法行为轻微并及时改正，没有造成危害后果的，不予行政处罚。初次违法且危害后果轻微并及时改正的，可以不予行政处罚。',
  },
  {
    id: 'law_02',
    lawTag: '行政复议法',
    scenario: '个体户张某对某区市场监管局作出的 5000 元罚款不服，欲申请行政复议，其应当在知道该处罚决定之日起多长期限内提出？',
    options: ['60日内', '15日内', '30日内', '6个月内'],
    answerIndex: 0,
    legalBasis: '《行政复议法》（2024施行）一般期限',
    analysis: '公民、法人或者其他组织认为行政行为侵犯其合法权益的，可以自知道或者应当知道该行政行为之日起六十日内提出行政复议申请（法律规定多于六十日的除外）；6个月是行政诉讼直接起诉期限！',
  },
  {
    id: 'law_03',
    lawTag: '民法典',
    scenario: '7 岁半的小明用压岁钱单独去楼下手机店购买了一台价值 6000 元的平板电脑，其父母得知后明确拒绝追认。该买卖合同效力如何？',
    options: ['无效（无民事行为能力人独立实施）', '有效（系自愿消费）', '效力待定（可继续履行）', '可撤销'],
    answerIndex: 0,
    legalBasis: '《民法典》第20条、第144条',
    analysis: '不满八周岁的未成年人为无民事行为能力人，由其法定代理人代理实施民事法律行为；无民事行为能力人独立实施的民事法律行为无效（注意区别 8 周岁以上才是效力待定！）。',
  },
  {
    id: 'law_04',
    lawTag: '行政处罚法',
    scenario: '城管执法人员小李独身一人在巡查时发现某商铺占道经营，遂直接以简易程序当场作出罚款 300 元决定并收缴现金。此处违反了什么程序？',
    options: ['行政处罚必须由两名以上执法人员实施，且个人当场罚款一般不超过200元', '必须听证才可处罚300元', '只能由公安部门扣押现金', '不能对商铺当场决定'],
    answerIndex: 0,
    legalBasis: '《行政处罚法》第42条、第51条',
    analysis: '行政处罚应当由具有行政执法资格的执法人员实施，执法人员不得少于两人；对公民处200元以下、对法人或其他组织处3000元以下罚款或警告才适用当场作出决定。',
  },
  {
    id: 'law_05',
    lawTag: '公务员法',
    scenario: '新录用公务员小陈的试用期为多久？在试用期内其年度考核等次如何确定？',
    options: ['试用期1年；参加年度考核但不定等次', '试用期6个月；可评优秀', '试用期3个月；按合格记', '试用期1年；直接定称职'],
    answerIndex: 0,
    legalBasis: '《公务员法》第34条',
    analysis: '新录用的公务员试用期为一年。试用期满合格的，予以任职；不合格的，取消录用。试用期内参加年度考核，不确定等次，只写评语。',
  },
  {
    id: 'law_06',
    lawTag: '宪法',
    scenario: '下列哪一选项同时属于我国宪法规定的公民“基本权利”和“基本义务”？',
    options: ['受教育', '依法纳税', '依法服兵役', '选举权'],
    answerIndex: 0,
    legalBasis: '《宪法》第42条、第46条',
    analysis: '我国宪法中既是基本权利又是基本义务的仅两项：“劳动”和“受教育”；纳税与服兵役仅是义务，选举权仅是权利。',
  },
  {
    id: 'law_07',
    lawTag: '民法典',
    scenario: '老王立有两份内容互相抵触的合法遗嘱：2023年公证遗嘱把房产留给大儿子；2025年自书遗嘱把房产留给照顾自己的小女儿。按《民法典》房产归谁？',
    options: ['小女儿（以最后立下的合法遗嘱为准）', '大儿子（公证遗嘱效力永远最高）', '平分（两份冲突全部失效）', '收归社区'],
    answerIndex: 0,
    legalBasis: '《民法典》第1142条',
    analysis: '《民法典》已取消“公证遗嘱效力最高”的旧规则！立有数份遗嘱，内容相抵触的，以最后的遗嘱为准。',
  },
  {
    id: 'law_08',
    lawTag: '行政复议法',
    scenario: '李某因不服市自然资源局作出的行政处罚决定申请行政复议，其一般应当向哪个机关提出复议申请？',
    options: ['该市人民政府', '省自然资源厅（无其他选择）', '市中级人民法院', '市人民检察院'],
    answerIndex: 0,
    legalBasis: '新《行政复议法》管辖优化原则',
    analysis: '新修订《行政复议法》确立“本级政府统一管辖为主”原则：对县级以上地方各级人民政府工作部门作出的行政行为不服的，统一向本级人民政府申请行政复议（垂直领导等特殊除外）。',
  },
  {
    id: 'law_09',
    lawTag: '民法典',
    scenario: '王某见邻居家阳台上着火且邻居不在家，奋力冲进屋内抢救灭火并受轻微烫伤，花去医药费 800 元。王某要求邻居补偿医药费，法律上属于？',
    options: ['无因管理之债，邻居应当偿还必要支出', '不当得利，不能要钱', '善意取得，房子归王某', '侵权责任，私闯民宅赔偿'],
    answerIndex: 0,
    legalBasis: '《民法典》第979条（无因管理）',
    analysis: '管理人没有法定的或者约定的义务，为避免他人利益受损失而管理他人事务的，可以请求受益人偿还因管理事务而支出的必要费用及适当损失。',
  },
  {
    id: 'law_10',
    lawTag: '公务员法',
    scenario: '公务员因公致残完全丧失工作能力，或受到撤职处分期间能否晋升职务、职级？',
    options: ['受到撤职处分期间不得晋升职务、职级和级别（且降级处分期24个月）', '满3个月即可晋升', '降一级工资不影响晋升职务', '警告处分期满2年才解除'],
    answerIndex: 0,
    legalBasis: '《公务员法》第62–64条',
    analysis: '处分期间长度顺口溜：警告6个月、记过12个月、记大过18个月、降级与撤职24个月；受处分期间一律不得晋升职务与职级。',
  },
  {
    id: 'law_11',
    lawTag: '宪法',
    scenario: '我国宪法明确规定，城市的土地属于（ ）所有；农村和城市郊区的土地，除由法律规定属于国家所有的以外，属于（ ）所有。',
    options: ['国家；集体', '集体；国家', '国家；个人承包户', '省政府；村委会'],
    answerIndex: 0,
    legalBasis: '《宪法》第10条',
    analysis: '“城国农集”：城市土地属于国家所有；农村和城市郊区除法律规定属国有外均属集体所有。宅基地和自留地也属于集体所有。',
  },
  {
    id: 'law_12',
    lawTag: '民法典',
    scenario: '老张为保姆小刘设立“居住权”并办理了登记，约定小刘可免费住到去世。老张去世后其儿子继承房屋，儿子能立刻把小刘赶走吗？',
    options: ['不能，依法登记的居住权继续有效直至约定期限或居住权人死亡', '可以，继承人所有权高于居住权', '可以，只要退还押金即可', '居住权不能书面设立'],
    answerIndex: 0,
    legalBasis: '《民法典》第366–371条（用益物权·居住权）',
    analysis: '居住权自登记时设立，具有强物权对抗效力，即使房屋发生继承或买卖转让，也不得侵害已登记居住权人的合法居住期限。',
  },
  ...V100_LAW_SCENARIO_EXTRA,
];

export interface PitfallMuseumEntry {
  id: string;
  category: '资料分析' | '言语理解与表达' | '判断推理' | '数量关系' | '申论' | '政治与常识';
  title: string;
  trapPattern: string;
  miniCase: string;
  counterSpell: string;
}

export const PITFALL_MUSEUM: PitfallMuseumEntry[] = [
  { id: 'pf_01', category: '资料分析', title: '时间起点陷阱（“2019–2024”共几年）', trapPattern: '问年均增长率算成6年，或算“十三五”期间基期忘往前推1年', miniCase: '算 2021–2025 年年均增速，以 2021 为起点，间隔期 n = 2025 - 2021 = 4 年（或按五年规划前推至 2020 则为 5 年）。', counterSpell: '先圈定「基期年份」，再用末期年份减基期年份。' },
  { id: 'pf_02', category: '资料分析', title: '累计值 vs 当月值', trapPattern: '材料表写“1–5月累计”，题干问“5月当月同比”', miniCase: '用 1–5月累计值减 1–4月累计值才是 5 月当月值，不能直接拿 1–5月套算。', counterSpell: '读图表第一眼必画「单位 + 统计口径（累计/当月）」。' },
  { id: 'pf_03', category: '资料分析', title: '“增长了多少倍” vs “是……多少倍”', trapPattern: '比值 A/B = 3.2，问增长了多少倍错选 3.2', miniCase: '“是”直接用 A/B，“多/增长了”必须用 A/B - 1 = 2.2 倍！', counterSpell: '看到“多多少倍”手写大字「减 1」！' },
  { id: 'pf_04', category: '资料分析', title: '百分点与百分号混用', trapPattern: '“今年增速比去年提高 2.3%”还是“提高 2.3 个百分点”', miniCase: '两个百分数（增速/比重）做加减法，结果单位一定是「百分点」，绝非 %。', counterSpell: '百分数相减一律找“个百分点”。' },
  { id: 'pf_05', category: '言语理解与表达', title: '绝对化措辞误判（未必全错，但大概率偏颇）', trapPattern: '选项出现“彻底解决、完全取代、唯一原因、决定性作用”且原文仅说“有助/重要”', miniCase: '原文：“数字技术助推文旅升温”；错项：“数字技术决定了文旅产业成败”。', counterSpell: '圈出程度副词，核对原文是否同样绝对。' },
  { id: 'pf_06', category: '言语理解与表达', title: '对策缺失陷阱（拿着问题当主旨）', trapPattern: '文段最后给出明确对策，选项选了前半段的“危害现状概括”', miniCase: '前3行讲交通拥堵多痛苦，末句讲“需推进智慧信号灯动态配时”。', counterSpell: '对策出，问题让位；末句“需/应当/唯有”优先。' },
  { id: 'pf_07', category: '言语理解与表达', title: '搭配对象张冠李戴', trapPattern: '成语本身褒贬恰当但不能修饰该名词（如“美轮美奂修饰风景”）', miniCase: '“美轮美奂”只形容高大建筑/装饰，不能形容自然山水；“鳞次栉比”只形容房屋/船只排列。', counterSpell: '填词先看空格前后主语/宾语是什么物或人。' },
  { id: 'pf_08', category: '言语理解与表达', title: '无中生有式“强加因果/比较”', trapPattern: '原文并列陈述 A 与 B，选项写成“A 比 B 更受欢迎”或“A 导致 B”', miniCase: '材料只列甲乙两地试点，未提谁效果更好，选“甲地比乙地更值得推广”即错。', counterSpell: '选项出现“更/最/导致/高于”必须回原文找原对比词。' },
  { id: 'pf_09', category: '判断推理', title: '类比词性/因果倒置', trapPattern: '只看语义相似忽略“主动/被动”或“因果顺序”', miniCase: '“下雨 : 地湿”是原因在先，不能配“收获 : 播种”（结果在先）。', counterSpell: '造句验证方向：谁在前谁在后、动宾还是偏正。' },
  { id: 'pf_10', category: '判断推理', title: '翻译推理“肯后/否前”谬误', trapPattern: '把“如果 A 那么 B（A→B）”误推为“B→A”或“非A→非B”', miniCase: '只有考上985才进大厂（进大厂→985），不能推出“没进大厂一定没考985”。', counterSpell: '口诀：肯前必肯后，否后必否前；否前肯后没准儿。' },
  { id: 'pf_11', category: '判断推理', title: '定义判断“主体不符一票否决”', trapPattern: '行为过程完全一致，但实施主体从“行政机关”换成了“行业协会/企业”', miniCase: '“行政许可”主体必须是法定行政机关，物业公司发停车卡再像也不算。', counterSpell: '读定义先圈「1.主体 2.客体 3.目的方式」。' },
  { id: 'pf_12', category: '判断推理', title: '六面体折纸“方向顺逆”翻车', trapPattern: '三个相邻面都在，但顺时针旋转关系在展开图里是逆时针', miniCase: '判断公共边或画箭头看左右两侧面顺序，箭头指向与左右关系折叠前后不变。', counterSpell: '相对面先行秒杀，再用公共点/箭头定左右。' },
  { id: 'pf_13', category: '数量关系', title: '植树/剪绳“端点数 ±1”漏算', trapPattern: '公路两端都栽树，算棵数忘 +1；环形植树却多加 1', miniCase: '直线两端植树 = 段数 + 1；封闭环形 = 段数；剪绳 n 刀变成 n + 1 段。', counterSpell: '画个“2段3棵”极简小图 1 秒验算！' },
  { id: 'pf_14', category: '数量关系', title: '最不利原则混淆“保证”与“可能”', trapPattern: '问“至少拿几个才能保证两个同色”忘了在最倒霉基础上 +1', miniCase: '3 种颜色球每次取 1 个，最倒霉拿了 3 个全不同，再拿 +1 个即 4 个保证同色。', counterSpell: '见到“至少……才能保证……”，公式永远「最坏上限 + 1」。' },
  { id: 'pf_15', category: '数量关系', title: '比例问题“各自单位量不同”直接相加', trapPattern: '甲占总比 1/3、乙比甲多 1/4，把 1/3 和 1/4 直接加减', miniCase: '先找全题不变量统一最小公倍数份数！', counterSpell: '所有比例先设统一份数，别用分母不同直接混算。' },
  { id: 'pf_16', category: '数量关系', title: '几何等比缩放错按一倍算面积/体积', trapPattern: '边长扩大 2 倍（变为 3 倍），面积不是 ×2 而是 ×9', miniCase: '注意区分“扩大到 2 倍（×2）”与“增加了 2 倍（×3）”，且面积比 = 边长比²、体积比 = 边长比³。', counterSpell: '动笔圈“到/了”两字防 1 倍差！' },
  { id: 'pf_17', category: '申论', title: '踩分点堆大白话缺少“动宾概括词”', trapPattern: '直接整段抄材料故事和具体人名，150字格子塞满却只踩1个点', miniCase: '材料写“村长老李每天去各家量血压顺便记困难”，提炼为：「建立网格入户巡访台账，主动摸排群众诉求」。', counterSpell: '先写总括词（机制/人才/技术/监管），后接精准短句材料词。' },
  { id: 'pf_18', category: '申论', title: '公文格式“少称谓 / 落款写反”丢硬分', trapPattern: '通知/倡议书漏写顶格称谓，或落款日期写成阿拉伯斜杠 2026/5/1', miniCase: '倡议书/公开信必须有标题、称谓、落款与汉字/标准公文年月日；发言稿有称谓通常不写落款日期。', counterSpell: '下笔前默念「标题-称谓-正文-落款」四件套清单。' },
  { id: 'pf_19', category: '申论', title: '大作文跑题“只抓材料一半，忽略题干核心关系”', trapPattern: '题干谈“快与慢的辩证”，通篇只写“社会发展要快”', miniCase: '双元素或哲理题必须在中心论点和 3 个分论点里持续呼应两者内在联系。', counterSpell: '把题干核心词原封不动嵌进标题和首尾段。' },
  { id: 'pf_20', category: '申论', title: '超出字数红线 / 标点挤出方格', trapPattern: '要求“不超过 250 字”，写了 268 字被考场方格倒扣结构分', miniCase: '按 25×10 格子预估，每点标明序号「一、」占 2 格但可换行对齐控制篇幅。', counterSpell: '在 25×N 方格纸下写到第 9 行尾即收尾压缩！' },
  { id: 'pf_21', category: '政治与常识', title: '行政复议 vs 行政诉讼期限混淆', trapPattern: '把复议 60 日和起诉 6 个月反过来背', miniCase: '口诀：复议一般「60日」，直接诉讼「6个月」（先复议不服再诉是收到复议决定书起 15 日）。', counterSpell: '时间短找复议（60天），时间长找法院（半年）。' },
  { id: 'pf_22', category: '政治与常识', title: '刑事拘留、行政拘留与拘役傻傻分不清', trapPattern: '以为“拘留”全都是刑罚，“罚金”和“罚款”混为一谈', miniCase: '刑罚看“金与役”（罚金、拘役）；行政看“款与留”（罚款、行政拘留）；政务处分看“过与撤”（记过、撤职）。', counterSpell: '带“罚金/拘役/有期/剥政”是刑罚；带“罚款/通报批评/吊销”是行政处罚。' },
  { id: 'pf_23', category: '政治与常识', title: '物态变化吸热与放热颠倒', trapPattern: '把白气、露珠、雾淞、霜的形成错当成吸热', miniCase: '“白气”和露水是水蒸气液化，霜雪雾凇是凝华——高能态水汽变低能态水/冰一律「放热」！熔化/汽化/升华才吸热。', counterSpell: '口诀：气变液/固放热，固/液变气吸热。' },
  { id: 'pf_24', category: '政治与常识', title: '政治理论“首要任务 / 根本动力 / 本质属性”串位', trapPattern: '把“高质量发展”和“全面深化改革”“全过程人民民主”定位记混', miniCase: '高质量发展 = 首要任务；改革开放 = 关键一招；全过程人民民主 = 本质属性；中国式现代化 = 中心任务。', counterSpell: '定期在「政治找茬」红蓝模式专刷易混定位！' },
  ...V100_PITFALL_MUSEUM_EXTRA,
];
