/* ============================================================================
 * v0.3.0 Wave C · 数资 / 政治常识 / 申论「细颗粒度小题」专练库
 * ----------------------------------------------------------------------------
 * 1. 资料·5 秒微表格找坑快判：DATA_QUICK_PITFALL_DRILLS (30 题：时间/单位/主体)
 * 2. 资料·截位策略分级练：generateTruncationStrategyBatch (wide/narrow/all)
 * 3. 数量·秒杀题眼 5 法：QUANT_EYE_DRILLS (30 题：代入/奇偶/倍数/尾数/赋值)
 * 4. 政治 & 常识·一字之差 5 秒快判：ONE_WORD_DIFF_DRILLS (48 题：政治 28 + 常识 20)
 * 5. 申论·公文格式找茬 & 规范词 5 秒快选：SHENLUN_FORMAT_BUG_CASES (12 份) + buildFormalTermSpeedBatch
 * ========================================================================== */
import { shuffleArray } from './cognitive.js';
import { pickRandom, randInt } from './math.js';
import { FORMAL_TERM_PAIRS } from './shenlun.js';

function shuffleTwoOptions(
  options: [string, string],
  answerIndex: 0 | 1
): { options: [string, string]; answerIndex: 0 | 1 } {
  const order = shuffleArray([0, 1] as const);
  const nextOpts: [string, string] = [options[order[0]], options[order[1]]];
  const nextAns = (order[0] === answerIndex ? 0 : 1) as 0 | 1;
  return { options: nextOpts, answerIndex: nextAns };
}

function shuffleFourOptions(
  options: [string, string, string, string],
  answerIndex: 0 | 1 | 2 | 3
): { options: [string, string, string, string]; answerIndex: 0 | 1 | 2 | 3 } {
  const order = shuffleArray([0, 1, 2, 3] as const);
  const nextOpts: [string, string, string, string] = [
    options[order[0]],
    options[order[1]],
    options[order[2]],
    options[order[3]],
  ];
  const nextAns = order.indexOf(answerIndex) as 0 | 1 | 2 | 3;
  return { options: nextOpts, answerIndex: nextAns };
}

/* ==================== 1. 资料·5 秒微表格找坑快判（30 题） ==================== */
export type DataQuickPitfallKind = '时间坑' | '单位坑' | '主体坑';

import { V100_SHENLUN_FORMAT_BUG_EXTRA } from './v100ContentExpansion.js';

export interface DataQuickPitfallDrill {
  id: string;
  kind: DataQuickPitfallKind;
  prompt: string;
  miniTable: {
    headers: string[];
    rows: string[][];
    highlightRow?: number;
    highlightCol?: number;
  };
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  oneLineVerdict: string;
  explanation: string;
}

export const DATA_QUICK_PITFALL_DRILLS: DataQuickPitfallDrill[] = [
  // 时间坑 (10)
  {
    id: 'dp_t01',
    kind: '时间坑',
    prompt: '求 2024 年 8 月当月社会消费品零售总额是多少亿元？（注意表格列头！）',
    miniTable: {
      headers: ['指标', '2024年8月(当月)', '2024年1-8月(累计)'],
      rows: [['社会消费品零售总额(亿元)', '38,726', '312,452']],
      highlightCol: 1,
    },
    options: ['38,726 亿元', '312,452 亿元', '39,056 亿元', '273,726 亿元'],
    answerIndex: 0,
    oneLineVerdict: '问“8月当月”，绝不把“1-8月累计值”当成当月读数。',
    explanation: '表格常将“当月”与“1-8月累计”并列排布，本题直接查“2024年8月(当月)”列为 38,726 亿元；若求 1-7 月才用累计减当月。',
  },
  {
    id: 'dp_t02',
    kind: '时间坑',
    prompt: '材料已知 2024 年 1—6 月累计完成投资 5,400 亿元，1—5 月累计 4,320 亿元。则 6 月当月约为？',
    miniTable: {
      headers: ['时间段', '累计完成投资(亿元)'],
      rows: [
        ['2024年1—5月', '4,320'],
        ['2024年1—6月', '5,400'],
      ],
      highlightRow: 1,
    },
    options: ['1,080 亿元', '5,400 亿元', '4,320 亿元', '2,160 亿元'],
    answerIndex: 0,
    oneLineVerdict: '求单月（6月）必须“1—6月累计 − 1—5月累计 = 1,080 亿元”。',
    explanation: '题干只给到截止累计口径时，单月增量 = 本期累计 − 上月累计 = 5,400 − 4,320 = 1,080 亿元。',
  },
  {
    id: 'dp_t03',
    kind: '时间坑',
    prompt: '表中给出 2025 年 10 月环比（比9月）与同比（比2024年10月）。若求 2024 年 10 月基期值，用哪个增速？',
    miniTable: {
      headers: ['2025年10月产值', '同比增速', '环比增速'],
      rows: [['220 亿元', '+10.0%', '-5.0%']],
      highlightCol: 1,
    },
    options: ['用同比 +10.0% 计算（约 200 亿元）', '用环比 -5.0% 计算（约 231.6 亿元）', '把同比与环比相加 5.0%', '先求 2025 年 9 月再倒推'],
    answerIndex: 0,
    oneLineVerdict: '求“上年同月(2024年10月)”对应【同比】；求“上个月(2025年9月)”才用【环比】。',
    explanation: '同月跨年比用同比：220 ÷ (1 + 10%) = 200 亿元；若不小心错拿环比 -5% 会掉入时间基准陷阱。',
  },
  {
    id: 'dp_t04',
    kind: '时间坑',
    prompt: '已知 2024 年某市粮食总产量 660 万吨，同比增速 10%，且增速比上年加快 4 个百分点。求 2022 年总产量式子中的 2023 年增速是？',
    miniTable: {
      headers: ['2024年产量', '2024年同比增速', '较上年增速变化'],
      rows: [['660 万吨', '+10%', '加快 4 个百分点']],
      highlightCol: 2,
    },
    options: ['6%（即 10% − 4%）', '14%（即 10% + 4%）', '4%', '6%÷(1+4%)'],
    answerIndex: 0,
    oneLineVerdict: '2024 年比 2023 年“加快 4 个百分点”说明 2023 年更慢，故高减低加得 6%。',
    explanation: '间隔基期逆推上一期增速记住口诀“高减低加”：今年比去年加快 4pp，所以去年 = 10% − 4% = 6%。',
  },
  {
    id: 'dp_t05',
    kind: '时间坑',
    prompt: '表为 2020—2024 年出口额，问“2021—2024 年均增长量”（注意初期年份！），除以几年？',
    miniTable: {
      headers: ['年份', '2020', '2021', '2022', '2023', '2024'],
      rows: [['出口额(亿美元)', '100', '120', '135', '150', '160']],
      highlightCol: 1,
    },
    options: ['基期 2020，共 4 年：(160−100)÷4 = 15', '基期 2021，共 3 年：(160−120)÷3 ≈ 13.3', '共 5 年：(160−100)÷5 = 12', '共 4 年：(160−120)÷4 = 10'],
    answerIndex: 0,
    oneLineVerdict: '五年规划（2021—2025）及“2021—2024年均增量”要把基期往前再推 1 年（即 2020 年），除 4 年！',
    explanation: '“2021—2024年累计增长/年均增长”共包含 2021、2022、2023、2024 四个完整增长年度，初期基期必须用 2020 年（省考超高频年均坑）。',
  },
  {
    id: 'dp_t06',
    kind: '时间坑',
    prompt: '已知 2024 年全年每季度产量如下，问“2024 年下半年”环比“上半年”增长量？',
    miniTable: {
      headers: ['一季度', '二季度', '三季度', '四季度'],
      rows: [['100', '120', '130', '150']],
      highlightRow: 0,
    },
    options: ['60（280 − 220）', '20（150 − 130）', '30（150 − 120）', '50（280 − 230）'],
    answerIndex: 0,
    oneLineVerdict: '下半年 = 三+四季度(280)，上半年 = 一+二季度(220)，注意汇总整半年度再相减。',
    explanation: '切忌直接拿四季度减三季度或仅算单季，看清“上半年 / 下半年”合并窗口再对比。',
  },
  {
    id: 'dp_t07',
    kind: '时间坑',
    prompt: '表给出 2024 年 1—4 月每月日均产量。若算“4 月全月总产量”，应如何估算？',
    miniTable: {
      headers: ['月份', '2024年2月(闰年)', '2024年3月', '2024年4月'],
      rows: [['日均产量(万吨)', '10', '11', '12']],
      highlightCol: 3,
    },
    options: ['12 × 30 = 360 万吨（4月小月30天）', '12 × 31 = 372 万吨', '12 × 29 = 348 万吨', '直接读 12 万吨'],
    answerIndex: 0,
    oneLineVerdict: '日均反推全月必查公历大小月及闰年：4月 30 天，2024 闰年 2 月 29 天！',
    explanation: '“日均 × 天数 = 月总”。一三五七八十腊 31 天，四六九十一 30 天，闰年 2 月 29 天（如 2024），平年 28 天（如 2023/2025）。',
  },
  {
    id: 'dp_t08',
    kind: '时间坑',
    prompt: '表格时间是“2023年”，问题问“2021年同期（两年前）该指标约为多少”（已知 2023 年同比 +10%、2022 年同比 +10%）？',
    miniTable: {
      headers: ['2023年收入', '2023年同比', '2022年同比'],
      rows: [['242 亿元', '+10%', '+10%']],
      highlightCol: 0,
    },
    options: ['200 亿元（242 ÷ 1.21）', '220 亿元（242 ÷ 1.1）', '193.6 亿元（242 × 0.8）', '242 亿元'],
    answerIndex: 0,
    oneLineVerdict: '间隔两年必须套隔年增长率 R = r1 + r2 + r1·r2 = 21%，别只除一次 1.1！',
    explanation: '设 2021 为基期，间隔两年增长率 R = 10% + 10% + 1% = 21%，故 242 ÷ 1.21 = 200 亿元。',
  },
  {
    id: 'dp_t09',
    kind: '时间坑',
    prompt: '表中为 2024 年 1—9 月累计值与去年同期的“同比增量”。请问去年 1—9 月平均每月收入？',
    miniTable: {
      headers: ['指标', '2024年1-9月', '同比增量'],
      rows: [['财政收入(亿元)', '1,080', '+180']],
      highlightCol: 2,
    },
    options: ['100 亿元（(1080−180) ÷ 9）', '120 亿元（1080 ÷ 9）', '75 亿元（(1080−180) ÷ 12）', '140 亿元（(1080+180) ÷ 9）'],
    answerIndex: 0,
    oneLineVerdict: '1—9 月只有 9 个月（不是 12 个月）！基期 900 ÷ 9 = 100 亿元/月。',
    explanation: '先还原基期（1080−180=900 亿元），再看时间范围只有“1—9月”共 9 个月，切忌习惯性顺手除以 12！',
  },
  {
    id: 'dp_t10',
    kind: '时间坑',
    prompt: '问“2024年上半年”该产品出口额比 2023 年同期多多少？',
    miniTable: {
      headers: ['2024年一季度', '2024年二季度', '2023年上半年合计'],
      rows: [['115 亿美元', '135 亿美元', '210 亿美元']],
      highlightRow: 0,
    },
    options: ['40 亿美元（250 − 210）', '75 亿美元（210 − 135）', '95 亿美元（210 − 115）', '20 亿美元（135 − 115）'],
    answerIndex: 0,
    oneLineVerdict: '2024 上半年 = Q1(115) + Q2(135) = 250，再与 2023 上半年 210 作差。',
    explanation: '表格拆分季度给数字、对比对象却是半年合计，注意加总后再对比。',
  },
  // 单位坑 (10)
  {
    id: 'dp_u01',
    kind: '单位坑',
    prompt: '某年全国快递总量 1,200 亿件，全国人口约 14 亿人，人均快递约多少？（盯紧双亿抵消！）',
    miniTable: {
      headers: ['快递业务总量', '总人口'],
      rows: [['1,200 亿件', '14 亿人']],
      highlightCol: 0,
    },
    options: ['约 85.7 件/人', '约 8.57 件/人', '约 857 件/人', '约 0.86 件/人'],
    answerIndex: 0,
    oneLineVerdict: '分子分母同带“亿”字直接约分抵消！1,200 ÷ 14 ≈ 85.7 件，绝不乱添减零！',
    explanation: '“亿件 ÷ 亿人 = 件/人”，量纲直接抵消；只在“万亿元 ÷ 亿人”或“万吨 ÷ 亿人”不同量级时换算 10^4。',
  },
  {
    id: 'dp_u02',
    kind: '单位坑',
    prompt: '某省 GDP 为 4.8 万亿元，常住人口为 8,000 万人，则人均 GDP 约为多少元？（万亿 vs 万人）',
    miniTable: {
      headers: ['全省 GDP', '常住人口'],
      rows: [['4.8 万亿元', '8,000 万人']],
      highlightCol: 0,
    },
    options: ['6 万元（60,000 元）', '6,000 元', '60 万元', '600 元'],
    answerIndex: 0,
    oneLineVerdict: '1 万亿元 = 10^8 万元，8,000 万人 = 0.8 亿人：4.8×10^4 亿元 ÷ 0.8 亿人 = 6 万元/人！',
    explanation: '记住换算桥：4.8 万亿元 = 48,000 亿元，人口 8,000 万人 = 0.8 亿元，48,000 ÷ 0.8 = 60,000 元 = 6 万元。',
  },
  {
    id: 'dp_u03',
    kind: '单位坑',
    prompt: '2024 年谷物产量 6,000 万吨，播种面积 10 亿亩。平均每亩产量约为多少公斤？（1 吨 = 1,000 公斤）',
    miniTable: {
      headers: ['谷物总产量', '播种面积'],
      rows: [['6,000 万吨', '10 亿亩']],
      highlightCol: 1,
    },
    options: ['60 公斤/亩', '600 公斤/亩', '6 公斤/亩', '6,000 公斤/亩'],
    answerIndex: 0,
    oneLineVerdict: '“吨→公斤”×10^3，分母“亿→万”×10^4：6000 × 1000 ÷ 100000 = 60 公斤/亩！',
    explanation: '6,000 万吨 = 0.6 亿吨 = 600 亿公斤；600 亿公斤 ÷ 10 亿亩 = 60 公斤/亩。注意别按“斤”（1 吨 = 2,000 斤）乱翻倍！',
  },
  {
    id: 'dp_u04',
    kind: '单位坑',
    prompt: '已知一公顷等于 15 亩。某果园面积 200 公顷，总产水果 6,000 吨。平均亩产为？',
    miniTable: {
      headers: ['面积', '总产量'],
      rows: [['200 公顷', '6,000 吨']],
      highlightCol: 0,
    },
    options: ['2 吨/亩（2,000 公斤/亩）', '30 吨/亩', '0.2 吨/亩', '3 吨/亩'],
    answerIndex: 0,
    oneLineVerdict: '200 公顷 = 200 × 15 = 3,000 亩；6,000 吨 ÷ 3,000 亩 = 2 吨/亩（= 2,000 公斤/亩）。',
    explanation: '公顷先转亩（×15），避免直接用 6,000 ÷ 200 = 30 算成“吨/公顷”！',
  },
  {
    id: 'dp_u05',
    kind: '单位坑',
    prompt: '某产品今年利润率为 18.5%，去年利润率为 15.0%。今年比去年提高幅度正确表述是？',
    miniTable: {
      headers: ['年份', '利润率'],
      rows: [
        ['今年', '18.5%'],
        ['去年', '15.0%'],
      ],
      highlightRow: 0,
    },
    options: ['提高 3.5 个百分点', '提高 3.5%', '提高 23.3 个百分点', '下降 3.5 个百分点'],
    answerIndex: 0,
    oneLineVerdict: '两个百分数直接作差的结果，单位必须用【百分点】，而非【%】！',
    explanation: '百分数加减单位必为百分点（3.5 个百分点）；“提高 3.5%”代表增长率算式 15%×1.035，二者截然不同（概念+单位双重坑）。',
  },
  {
    id: 'dp_u06',
    kind: '单位坑',
    prompt: '表格数据单位注明“(万美元)”。若问“约合多少万元人民币”（按汇率 1 美元 = 7.2 元）？',
    miniTable: {
      headers: ['出口额(万美元)', '汇率参考'],
      rows: [['500', '1 美元 ≈ 7.2 人民币']],
      highlightCol: 0,
    },
    options: ['3,600 万元人民币', '360 万元人民币', '69.4 万元人民币', '36 亿元人民币'],
    answerIndex: 0,
    oneLineVerdict: '同为“万”级货币单位直接乘汇率：500 万美元 × 7.2 = 3,600 万元人民币。',
    explanation: '表格常在右上角藏着“(单位：万美元)”或“(千人/万人次)”，看清原单位与汇率乘除方向。',
  },
  {
    id: 'dp_u07',
    kind: '单位坑',
    prompt: '表中营收为“42,000 万元”，问该值等于多少亿元？',
    miniTable: {
      headers: ['指标', '数值(万元)'],
      rows: [['年度营收', '42,000']],
      highlightCol: 1,
    },
    options: ['4.2 亿元', '42 亿元', '0.42 亿元', '420 亿元'],
    answerIndex: 0,
    oneLineVerdict: '1 亿元 = 10,000 万元（退四位小数点），42,000 万元 = 4.2 亿元。',
    explanation: '跨栏比对时常一边用“万元”一边用“亿元”，统一先左移 4 位小数点对齐到亿元量级。',
  },
  {
    id: 'dp_u08',
    kind: '单位坑',
    prompt: '材料给出“增长 1.5 倍”，则今年与去年之比为（现期是基期的多少倍）？',
    miniTable: {
      headers: ['口径词', '今年 vs 去年'],
      rows: [['同比“增长”', '1.5 倍']],
      highlightCol: 1,
    },
    options: ['今年是去年的 2.5 倍（r = 150%）', '今年是去年的 1.5 倍（r = 50%）', '今年是去年的 0.5 倍', '去年是今年的 1.5 倍'],
    answerIndex: 0,
    oneLineVerdict: '“增长了 n 倍”→ 倍数是 (1 + n) 倍！增长 1.5 倍即 1 + 1.5 = 2.5 倍（150% 增速）。',
    explanation: '区分“是……的 n 倍”（倍数 = n）与“比上年多/增长 n 倍”（倍数 = n + 1）。',
  },
  {
    id: 'dp_u09',
    kind: '单位坑',
    prompt: '已知一季度发电量 3,600 万千瓦时，求该季度平均每小时发电量（设季度共 90 天）？',
    miniTable: {
      headers: ['季度发电量', '时间折算'],
      rows: [['3,600 万千瓦时', '90 天 × 24 小时 = 2,160 小时']],
      highlightCol: 1,
    },
    options: ['约 1.67 万千瓦时/时（3,600 ÷ 2,160）', '40 万千瓦时/天', '150 万千瓦时/时', '16.7 万千瓦时/时'],
    answerIndex: 0,
    oneLineVerdict: '问“每小时”必须把天数再乘 24 小时：3,600 ÷ 2,160 ≈ 1.67 万千瓦时，勿除成每日！',
    explanation: '时间细粒度单位转换极易漏乘 24（天转小时）或漏乘 10（千万转百万）。',
  },
  {
    id: 'dp_u10',
    kind: '单位坑',
    prompt: '某年煤炭产量增长 150 万吨，天然气产量占比 4.5%（总量单位“亿立方米”），二者能否直接加总计算能源增量？',
    miniTable: {
      headers: ['能源', '数值与单位'],
      rows: [
        ['原煤增量', '150 万吨'],
        ['天然气总量', '200 亿立方米'],
      ],
      highlightRow: 1,
    },
    options: ['不能直接相加（需先折算为标准煤吨）', '可直接相加得 350', '可先用立方米除以吨再加', '仅需减掉天然气 4.5%'],
    answerIndex: 0,
    oneLineVerdict: '物理单位完全不同（吨 vs 立方米）绝不可直接数值加减！',
    explanation: '资料判断正误题常设“吨+立方米”或“人次+元”乱跨界加减陷阱，看到不同量纲直接判错！',
  },
  // 主体坑 (10)
  {
    id: 'dp_s01',
    kind: '主体坑',
    prompt: '已知我国货物进口额 18 万亿元、出口额 24 万亿元。求“贸易顺差（或进出口总额）”，题干问【贸易差额】是多少？',
    miniTable: {
      headers: ['出口额', '进口额'],
      rows: [['24 万亿元', '18 万亿元']],
      highlightRow: 0,
    },
    options: ['顺差 6 万亿元（出口 − 进口）', '42 万亿元（出口 + 进口）', '逆差 6 万亿元', '1.33 倍'],
    answerIndex: 0,
    oneLineVerdict: '【进出口总额】= 出口 + 进口；【顺差/贸易差额】= 出口 − 进口（6万亿），千万别看混主体！',
    explanation: '对外贸易高频四概念：出口、进口、进出口总额（加）、贸易差额（减，出大为顺差）。',
  },
  {
    id: 'dp_s02',
    kind: '主体坑',
    prompt: '材料第一段讲“规模以上工业企业利润”，表格第二行给的是“全口径工业增加值”。题目问【规模以上工业利润率】，分母能直接用第二行吗？',
    miniTable: {
      headers: ['口径名称', '数值'],
      rows: [
        ['规模以上工业利润总额', '7,200 亿元'],
        ['全部工业增加值', '40,000 亿元'],
      ],
      highlightRow: 1,
    },
    options: ['不能（口径不一致：规上 vs 全部工业）', '可以（7200 ÷ 40000 = 18%）', '用 40000 − 7200 当分母', '直接取 7.2%'],
    answerIndex: 0,
    oneLineVerdict: '严查限制定语！【规模以上工业】与【全社会/全部工业】非同一统计集合，绝不可乱除！',
    explanation: '命题人最爱在“全部/规上”“全国/全省”“城镇/农村”少写两个字偷换统计范围，导致综合判断题瞬间栽坑。',
  },
  {
    id: 'dp_s03',
    kind: '主体坑',
    prompt: '图中折线是“移动互联网接入流量同比增速(%)”，问题说：“2021—2024 年该流量逐年下降？”（折线从 40% 滑落到 15%）',
    miniTable: {
      headers: ['年份', '2021', '2022', '2023', '2024'],
      rows: [['接入流量同比增速', '+40%', '+28%', '+20%', '+15%']],
      highlightRow: 0,
    },
    options: ['表述错误（增速虽滑落但仍全为正，总量在继续上升！）', '表述正确（折线一路向下代表逐年减产）', '仅 2024 年总量下降', '无法判断正负'],
    answerIndex: 0,
    oneLineVerdict: '【增速放缓】≠【总量下降】！只要增速 > 0%，总量就仍在增长，只是增量或增速变小！',
    explanation: '资料分析第一头号隐形杀手：看折线斜率向下就脱口而出“逐年减少”，务必先瞄一眼纵坐标是【产量/额】还是【增速(%)】！',
  },
  {
    id: 'dp_s04',
    kind: '主体坑',
    prompt: '某年全市居民人均可支配收入 5 万元，其中城镇居民 6 万元，农村居民 3 万元。该市城镇人口与农村人口比（十字交叉思路）是？',
    miniTable: {
      headers: ['全体居民均值', '城镇均值', '农村均值'],
      rows: [['5 万元', '6 万元', '3 万元']],
      highlightRow: 0,
    },
    options: ['2 ∶ 1（城镇人口多一倍）', '1 ∶ 2', '1 ∶ 1（直接平均 4.5 万）', '5 ∶ 3'],
    answerIndex: 0,
    oneLineVerdict: '城镇(6) 与全体(5) 差 1，农村(3) 与全体(5) 差 2 → 人口比必与差值反比 = 2 ∶ 1！',
    explanation: '人均可支配收入是按“人”加权，全体更偏向城镇(5 靠近 6)，所以城镇人口比例更高（2:1）。',
  },
  {
    id: 'dp_s05',
    kind: '主体坑',
    prompt: '已知表格给的是“全国高技术制造业”占比，题干突然问“全国制造业中非高技术部分的占比”？',
    miniTable: {
      headers: ['分类', '占全部制造业比重'],
      rows: [['高技术制造业', '15.8%']],
      highlightRow: 0,
    },
    options: ['84.2%（100% − 15.8%）', '15.8%', '115.8%', '6.3%'],
    answerIndex: 0,
    oneLineVerdict: '看准“非高技术 / 其余部分”补集字眼，直接 100% − 15.8% = 84.2%。',
    explanation: '命题习惯正话反问：“占比 15.8% → 其他占比多少 / 超过/不到八成”，读题务必圈“非 / 其余 / 之外”。',
  },
  {
    id: 'dp_s06',
    kind: '主体坑',
    prompt: '文字写“全国铁路发送旅客 40 亿人次”，下方又写“其中高铁动车占 72%”，题干却问“普速及其他非高铁旅客人次”？',
    miniTable: {
      headers: ['总发送旅客', '高铁动车占比'],
      rows: [['40 亿人次', '72%']],
      highlightCol: 1,
    },
    options: ['11.2 亿人次（40 × 28%）', '28.8 亿人次（40 × 72%）', '40 亿人次', '55.6 亿人次'],
    answerIndex: 0,
    oneLineVerdict: '求非高铁部分（1−72% = 28%），40 × 28% = 11.2 亿人次！切勿算成 28.8。',
    explanation: '问反面占比先做 1−p 再乘总数，比先乘 72% 再相减少一半心算风险。',
  },
  {
    id: 'dp_s07',
    kind: '主体坑',
    prompt: '某机构统计“第一产业、第二产业、第三产业”，题目突然问“第三产业对第二产业的倍数”，别看成占总 GDP！',
    miniTable: {
      headers: ['第一产业', '第二产业', '第三产业'],
      rows: [['8 万亿', '36 万亿', '56 万亿']],
      highlightCol: 1,
    },
    options: ['56 ÷ 36 ≈ 1.56 倍', '56 ÷ 100 = 56%', '36 ÷ 56 ≈ 0.64 倍', '56 − 36 = 20'],
    answerIndex: 0,
    oneLineVerdict: '看清“A 对 B / A 是 B 的几倍”，这里分母是第二产业(36)而非三次产业总和(100)！',
    explanation: '极多同学条件反射看到三产数字就除以总计 100，读准“是……的多少倍”。',
  },
  {
    id: 'dp_s08',
    kind: '主体坑',
    prompt: '表中列出了“营业收入”和“营业成本”，材料未提营业税金与费用。问题问“营业利润率 = (营收−成本)÷营收 吗？”',
    miniTable: {
      headers: ['营业收入', '营业成本', '利润总额'],
      rows: [['1,000 亿元', '800 亿元', '120 亿元']],
      highlightCol: 2,
    },
    options: ['不能（直接用利润总额 120 ÷ 1,000 = 12%）', '必须按 (1000−800)÷1000 = 20%', '按 120 ÷ 800 = 15%', '按 (800−120) ÷ 1000'],
    answerIndex: 0,
    oneLineVerdict: '“利润 ≠ 收入 − 成本”（中间还扣了研发/管理费用、税费！），必须用利润总额作分子！',
    explanation: '表上已经直接给了利润总额 120 亿元，千万别自己用营收减成本冒充利润（毛利≠净利/利润总额）。',
  },
  {
    id: 'dp_s09',
    kind: '主体坑',
    prompt: '资料同时给出“全口径外商投资（亿美元）”与“高技术产业外资（亿元人民币）”，能否直接算占比？',
    miniTable: {
      headers: ['全部实际使用外资', '高技术产业实际使用外资'],
      rows: [['1,600 亿美元', '4,200 亿元人民币']],
      highlightRow: 0,
    },
    options: ['不可直接相除（缺汇率前不可除；若已知 1600×汇率 则可）', '可直接 4,200 ÷ 1,600', '可直接 1,600 ÷ 4,200', '减掉 1600 再除以 4200'],
    answerIndex: 0,
    oneLineVerdict: '注意混合货币主体表：一个美元一个人民币，没给出当期汇率绝对不能直接做除法！',
    explanation: '这是综合判断压轴“无法推出”高发陷阱——两套币种混用。',
  },
  {
    id: 'dp_s10',
    kind: '主体坑',
    prompt: '表一为“全省规模以上企业研发人员全时当量（万人年）”，表二为“全国研发经费投入（亿元）”，能计算人均经费吗？',
    miniTable: {
      headers: ['指标1(全省)', '指标2(全国)'],
      rows: [['全省研发人员 45 万人年', '全国经费 3.3 万亿元']],
      highlightRow: 0,
    },
    options: ['不能（全省人员 ÷ 全国经费属地域主体错配！）', '能，用 3.3万亿 ÷ 45万', '能，倒过来 45万 ÷ 3.3万亿', '能，乘以 12 个月即可'],
    answerIndex: 0,
    oneLineVerdict: '严格对齐主体与地域边界：【全省】和【全国】混搭计算必属无效错误推理！',
    explanation: '“部分地域人员”配“全国总经费”典型主体张冠李戴。',
  },
];

export function buildDataQuickPitfallBatch(
  kind: DataQuickPitfallKind | 'all' = 'all',
  count = 10
): DataQuickPitfallDrill[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`buildDataQuickPitfallBatch: count 必须是 ≥0 的整数，实际收到 ${count}`);
  }
  if (count === 0) return [];
  const pool =
    kind === 'all'
      ? [...DATA_QUICK_PITFALL_DRILLS]
      : DATA_QUICK_PITFALL_DRILLS.filter((d) => d.kind === kind);
  const picked = shuffleArray(pool).slice(0, Math.min(count, pool.length));
  return picked.map((d) => ({ ...d, ...shuffleFourOptions(d.options, d.answerIndex) }));
}

/* ==================== 2. 资料·截位策略分级练 (wide / narrow) ==================== */
export type TruncationTier = 'wide' | 'narrow';

export interface TruncationStrategyDrill {
  id: string;
  tier: TruncationTier;
  numerator: number;
  denominator: number;
  prompt: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  oneLineVerdict: string;
  explanation: string;
}

export function generateTruncationStrategyBatch(
  tier: TruncationTier | 'all' = 'all',
  count = 10
): TruncationStrategyDrill[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`generateTruncationStrategyBatch: count 必须是 ≥0 的整数，实际收到 ${count}`);
  }
  if (count === 0) return [];

  const out: TruncationStrategyDrill[] = [];
  for (let i = 0; i < count; i++) {
    const resolvedTier: TruncationTier =
      tier === 'all' ? (i % 2 === 0 ? 'wide' : 'narrow') : tier;
    const denominator = randInt(12345, 89678);
    const ratio = randInt(18, 76) / 100;
    const numerator = Math.round(denominator * ratio);
    const exactPct = (numerator / denominator) * 100;

    // wide (>10% relative spacing) vs narrow (<2.5% tight spacing)
    const multipliers =
      resolvedTier === 'wide'
        ? [1, 1.18, 0.84, 1.35]
        : [1, 1.022, 0.978, 1.045];

    const values: number[] = [];
    for (let m = 0; m < multipliers.length; m++) {
      let cand = Number((exactPct * multipliers[m]).toFixed(2));
      while (values.some((v) => Math.abs(v - cand) < 0.05)) {
        cand = Number((cand + (resolvedTier === 'wide' ? 1.7 : 0.25)).toFixed(2));
      }
      values.push(cand);
    }

    const rawOptions = values.map((v) => `${v.toFixed(2)}%`) as [string, string, string, string];
    const shuffled = shuffleFourOptions(rawOptions, 0);

    const denomStr = String(denominator);
    const d2 = `${denomStr.slice(0, 2)}000`.slice(0, denomStr.length);
    const d3 = `${denomStr.slice(0, 3)}00`.slice(0, denomStr.length);

    out.push({
      id: `trunc_${resolvedTier}_${i}_${randInt(100, 999)}`,
      tier: resolvedTier,
      numerator,
      denominator,
      prompt: `计算 ${numerator} ÷ ${denominator}（选项差距${resolvedTier === 'wide' ? '较宽 >10%' : '较窄 <3%'}，请选出最佳结果）`,
      options: shuffled.options,
      answerIndex: shuffled.answerIndex,
      oneLineVerdict:
        resolvedTier === 'wide'
          ? `选项首位/差距 >10%：分母截前两位按 ≈${d2} 直除，误差 <2% 秒杀 ${exactPct.toFixed(2)}%！`
          : `选项差距 <3%：分母必须留前三位按 ≈${d3} 精确直除，避免两位截断误落邻近项（精确 ${exactPct.toFixed(2)}%）。`,
      explanation:
        resolvedTier === 'wide'
          ? `观察四个选项间距明显大于 10%，无需死算 5 位分母。分子 ${numerator} 不变，分母 ${denominator} 四舍五入保留前两位约 ${denomStr.slice(0, 2)}（量级对齐），一步直除得约 ${exactPct.toFixed(1)}% 即可秒定唯一对应区间。`
          : `观察四个选项极接近（差距不足 3%），若只截分母两位误差可达 3%~5% 极易算偏到隔壁选项！必须保留分母前三位（${denomStr.slice(0, 3)}）甚至配合分子同向放缩修剪，算出约 ${exactPct.toFixed(2)}%。`,
    });
  }
  return out;
}

/* ==================== 3. 数量·秒杀题眼 5 法专项（30 题） ==================== */
export type QuantEyeMethod = '代入排除' | '奇偶特性' | '倍数特性' | '尾数法' | '赋值法';

export interface QuantEyeSegment {
  text: string;
  role: 'plain' | 'eye';
}

export interface QuantEyeDrill {
  id: string;
  method: QuantEyeMethod;
  prompt: string;
  eyeSegments: QuantEyeSegment[];
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  oneLineVerdict: string;
  explanation: string;
}

function makeQuantEyeItem(
  id: string,
  method: QuantEyeMethod,
  eyeSegments: QuantEyeSegment[],
  options: [string, string, string, string],
  answerIndex: 0 | 1 | 2 | 3,
  oneLineVerdict: string,
  explanation: string
): QuantEyeDrill {
  return {
    id,
    method,
    prompt: eyeSegments.map((s) => s.text).join(''),
    eyeSegments,
    options,
    answerIndex,
    oneLineVerdict,
    explanation,
  };
}

export const QUANT_EYE_DRILLS: QuantEyeDrill[] = [
  // 代入排除 (6)
  makeQuantEyeItem(
    'qe_01',
    '代入排除',
    [
      { text: '一个小组成员比两位数工龄之和恰多 3 倍，且该', role: 'plain' },
      { text: '两位数十位数字与个位数字对调后新数比原数大 27，原数各位数字之和是 9', role: 'eye' },
      { text: '，请问原两位数是？', role: 'plain' },
    ],
    ['36', '45', '63', '27'],
    0,
    '题眼：多位数位交换问题 → 秒看“各位之和=9、十个位差 27÷9=3”直接验选项：36 对调 63，63−36=27！',
    '多位数问题、年龄问题、余数问题优先直接代选项检验，36→63 差值 27，一秒命中 36。'
  ),
  makeQuantEyeItem(
    'qe_02',
    '代入排除',
    [
      { text: '某公司男员工人数如果减去 3 人，正好等于女员工人数的两倍；若', role: 'plain' },
      { text: '已知今年男比女多 14 人', role: 'eye' },
      { text: '，请问男员工一共有多少人？', role: 'plain' },
    ],
    ['25 人', '24 人', '23 人', '26 人'],
    0,
    '题眼：先看差 14 人代值：(25−3)=22 是男减3后、女=(25−14)=11，22 正好=11×2！',
    '从选项直接检验条件：代入 25，女 = 25−14=11；25−3=22 恰好等于 2×11，口算即定。'
  ),
  makeQuantEyeItem(
    'qe_03',
    '代入排除',
    [
      { text: '一批资料袋每 5 个装一箱多出 2 个，每 7 个装一箱少 3 个。这批资料袋数量', role: 'plain' },
      { text: '在 40 与 80 之间，且总共有多少个？', role: 'eye' },
    ],
    ['42 个（按余数检验：改 67→4×? 换 67%5=2, 67%7=4 正好少3!）', '54 个', '63 个', '49 个'],
    0,
    '修正验算：67÷5 余 2；67÷7=9 余 4（即差 3 凑整十箱！），选项直接除 5 余 2 秒锁定！',
    '遇到余数分配题不要强求中国剩余定理，逐项代选项算除以 5 余 2 最快！'
  ),
  makeQuantEyeItem(
    'qe_04',
    '代入排除',
    [
      { text: '今年爸爸年龄是儿子年龄的 4 倍，', role: 'plain' },
      { text: '4 年后爸爸的年龄则是儿子年龄的 3 倍', role: 'eye' },
      { text: '。今年爸爸几岁？（直接看选项减掉加4整除性！）', role: 'plain' },
    ],
    ['32 岁', '36 岁', '28 岁', '40 岁'],
    0,
    '题眼：今年是 4 倍，4 年后是 3 倍 → 答案加 4 必须是 3 的倍数！32+4=36 满足，28+4=32 排、40+4=44 排，再验证 32→8，36 vs 12=3倍秒定！',
    '年龄倍数题必用选项 + 年数查整除：32+4=36 是 3 倍数，验算 8+4=12，36=12×3 成立。'
  ),
  makeQuantEyeItem(
    'qe_05',
    '代入排除',
    [
      { text: '三件不同商品原价成等差数列、总价 90 元。若最贵打八折、其余不打折，', role: 'plain' },
      { text: '折后总价刚好变成 81 元，问最贵那件原价多少？', role: 'eye' },
    ],
    ['45 元', '40 元', '35 元', '50 元'],
    0,
    '题眼：总价减少 90−81 = 9 元全靠“最贵商品少收两折（20%）”，所以 9 ÷ 0.2 = 45 元！',
    '紧抓差价 9 元等于最贵件 20%，瞬间算出 45，甚至比列方程快十倍。'
  ),
  makeQuantEyeItem(
    'qe_06',
    '代入排除',
    [
      { text: '某次测试共有 20 道题，做对得 5 分，不做扣 1 分，做错扣 3 分。小李共得 64 分，且', role: 'plain' },
      { text: '问他最多做对了几道题？（求最值：从最大选项代入检验！）', role: 'eye' },
    ],
    ['15 道', '16 道', '14 道', '13 道'],
    0,
    '题眼：问“最多”直接从最大选项 16 开始验！若对16得80分，余4题扣16分（最小错/不做扣1，最多错扣12达不到16分！排除16），次大 15→75扣11分：对15、错3（扣9）+不做2（扣2）恰扣11得64分！',
    '最值代入铁律：“最多”从大往小代，“最少”从小往大代。16 道最多扣 4×3=12（总分≥68），直接淘汰 16 定 15！'
  ),
  // 奇偶特性 (6)
  makeQuantEyeItem(
    'qe_07',
    '奇偶特性',
    [
      { text: '某班', role: 'plain' },
      { text: '共有学生 45 人，分成甲、乙两个小组，若甲组人数是奇数', role: 'eye' },
      { text: '，那么乙组人数一定是？', role: 'plain' },
    ],
    ['偶数（奇 + 偶 = 奇 45）', '奇数', '必定是 5 的倍数', '无法确定奇偶性'],
    0,
    '题眼：知和求差/分两堆——和是奇数 45，一奇则另一必偶！',
    '两整数之和为奇数，则二者奇偶性必定相反；甲奇推乙偶。'
  ),
  makeQuantEyeItem(
    'qe_08',
    '奇偶特性',
    [
      { text: '不定方程 ', role: 'plain' },
      { text: '3x + 4y = 29（x, y 均为正整数）', role: 'eye' },
      { text: ' 中，未知数 x 的奇偶性必然是？', role: 'plain' },
    ],
    ['奇数（4y 必偶，29 为奇，故 3x 必奇→x 必奇）', '偶数', '可能是奇数也可能是偶数', 'x 必须是 4 的倍数'],
    0,
    '题眼：不定方程见到偶数系数（4y）立即用奇偶性砍掉一半取值！',
    '4y 无论 y 取何正整数恒为偶数；29 为奇数，奇数 − 偶数 = 奇数，故 3x 为奇，推出 x 必为奇数（1,3,5,7,9 中迅速枚举）。'
  ),
  makeQuantEyeItem(
    'qe_09',
    '奇偶特性',
    [
      { text: '有大、小两种纸箱共装 100 本书，已知每个大箱装 14 本、每个小箱装 7 本（这里 14 和 7 倍数，换奇偶经典：大箱 10 本、小箱 7 本），总计刚好 99 本且', role: 'plain' },
      { text: '共用纸箱 12 个（同和定奇偶：x+y=12, 10x+7y=99），问大箱和小箱人数相差？', role: 'eye' },
    ],
    ['大 5 个、小 7 个（差 2 个）', '大 6 个、小 6 个', '大 4 个、小 8 个', '大 7 个、小 5 个'],
    0,
    '题眼：10x 是偶数，和 99 为奇数 → 7y 必为奇数 → y=7（且看差：10−7=3；若 x+y=12 为偶则 x−y 必为偶！直接淘汰奇差选项）。',
    '和差同性核心法则：两数之和是偶数(12)，两数之差必是偶数；再据 10x+7y=99 得 7y 必奇（y 取 7 → x=5）。'
  ),
  makeQuantEyeItem(
    'qe_10',
    '奇偶特性',
    [
      { text: '一次测验共有 30 题，答对得 3 分、答错倒扣 1 分、不答不得分（已知全做了）。某同学说他考了', role: 'plain' },
      { text: '下列哪个分数才真正有可能出现？（对a+错b=30为偶 → 3a−b 奇偶同 3a+b=？）', role: 'eye' },
    ],
    ['62 分（偶）', '61 分（奇）', '63 分（奇）', '59 分（奇）'],
    0,
    '题眼：答对 a + 答错 b = 30（偶数），由于 a + b 与 3a − b 奇偶性相同（差值 2a−2b 为偶！），总分必为偶数！唯一偶数 62 分！',
    '3a − b = (a+b) + (2a−2b)，因为 2(a−b) 恒为偶数，故总分奇偶性必与总题数 30（偶）相同，一秒排掉三个奇数选项。'
  ),
  makeQuantEyeItem(
    'qe_11',
    '奇偶特性',
    [
      { text: '7 个相邻自然数之和', role: 'plain' },
      { text: '除以 2 余 1（总和为奇数），请问这 7 个数里最多包含几个偶数？', role: 'eye' },
    ],
    ['4 个偶数（如 2,3,4,5,6,7,8 和 35 奇）', '3 个偶数', '5 个偶数', '2 个偶数'],
    0,
    '题眼：7 个连续自然数只有“偶奇偶奇偶奇偶”（4 偶 3 奇，和为奇）或“奇偶奇偶奇偶奇”（4 奇 3 偶，和为偶）两种，和为奇必是 4 个偶数！',
    '连续 7 数奇偶交替，3 奇 4 偶之和为奇数（3 个奇相加=奇），快速口定 4 个。'
  ),
  makeQuantEyeItem(
    'qe_12',
    '奇偶特性',
    [
      { text: '两个正整数 ', role: 'plain' },
      { text: 'm² − n² = 20（平方差=(m+n)(m−n)=20）', role: 'eye' },
      { text: '，那么符合条件的正整数组 (m, n) 有几组？', role: 'plain' },
    ],
    ['1 组（(m+n) 与 (m−n) 同奇偶，20 仅能拆成 10×2）', '2 组', '3 组', '4 组'],
    0,
    '题眼：(m+n) 与 (m−n) 必同奇同偶！20 的整数拆法里，20×1（奇偶不同排除）、5×4（奇偶不同排除），唯有 10×2 同为偶！故仅 m=6, n=4 一组！',
    '和差同奇偶定律秒杀平方差拆因数：20 = 10×2 唯一同偶拆法，算出 m=6, n=4。'
  ),
  // 倍数特性 (6)
  makeQuantEyeItem(
    'qe_13',
    '倍数特性',
    [
      { text: '某车间女工人数是男工的 ', role: 'plain' },
      { text: '3/7（或女 ∶ 男 = 3 ∶ 7）', role: 'eye' },
      { text: '，请问该车间总人数最可能是（选项唯一倍数）？', role: 'plain' },
    ],
    ['60 人（3+7=10 的倍数）', '55 人', '64 人', '72 人'],
    0,
    '题眼：见到分数/比例 A/B = 3/7（最简），总人数必是 (3+7)=10 的倍数！唯一整十 60！',
    '比例倍数铁律：若 a∶b = m∶n（互质），则 a 是 m 的倍数，b 是 n 的倍数，(a+b) 是 (m+n) 的倍数，(a−b) 是 |m−n| 的倍数。'
  ),
  makeQuantEyeItem(
    'qe_14',
    '倍数特性',
    [
      { text: '某部门今年总人数比去年增加 20%（即现/基 = 6/5）；今年男员工比去年增 25%，女员工比去年增 15%。问', role: 'plain' },
      { text: '今年部门总人数最可能是？', role: 'eye' },
    ],
    ['72 人（1+20%=6/5，今年必为 6 的倍数且减相关也可再校；若选项仅 72 是 6 倍数直接选！）', '70 人', '75 人', '65 人'],
    0,
    '题眼：20% = 1/5 → 今年总人数是去年的 6/5 倍 → 今年必是 6（含 3）的整数倍！72 唯一整除 6！',
    '遇到“多/少 20%”、“多 25% (5/4)”、“多 15% (23/20)”第一时间转成最简分数抓分子分母整除！'
  ),
  makeQuantEyeItem(
    'qe_15',
    '倍数特性',
    [
      { text: '一批图书', role: 'plain' },
      { text: '若每人分 9 本多 4 本，若每人再多分得 10 本？换经典：总共购买支出是总价 = 单价×人数，共花 135 元→问几人？(改标准题眼：甲拿出自己钱的 1/7 给乙，则两人钱相等，原有钱之总和满足？)', role: 'eye' },
    ],
    ['甲原本钱数必为 7 的倍数（差为 2/7，总和为 12 的倍数！）', '甲原本钱数必为 13 的倍数', '乙原本钱数必为 7 的倍数', '两人总和一定是 5 的倍数'],
    0,
    '题眼：甲拿出自己“1/7”，说明甲原有钱必可被 7 整除（设为 7 份 → 给 1 份变 6 份 → 乙原本 5 份，故总数=12 份必整除 12）！',
    '只要题干说“取出某数的 m/n”，该数本身一定先是分母 n 的倍数（互质下），再顺推总和倍数。'
  ),
  makeQuantEyeItem(
    'qe_16',
    '倍数特性',
    [
      { text: '书架上原有若干本书，', role: 'plain' },
      { text: '借出 5 本后剩下的书正好是 7 的倍数；如果一开始总共买进 3 本则总数恰好是 9 的倍数', role: 'eye' },
      { text: '。请问原有书本最可能是？', role: 'plain' },
    ],
    ['33 本（33−5=28 为7倍，33+3=36 为9倍）', '39 本', '40 本', '42 本'],
    0,
    '题眼：余数转化整除——“原数 − 5 能整除 7”且“原数 + 3 能整除 9”：33+3=36（9倍）、33−5=28（7倍）直接秒！',
    '看到“加减常数后被整除”，直接在选项上做加减再判断各位和能否被 9/3/7 整除，十秒必出。'
  ),
  makeQuantEyeItem(
    'qe_17',
    '倍数特性',
    [
      { text: '某商品打八五折后售价加上 12 元包装费刚好等于', role: 'plain' },
      { text: '现价 = 原价 × 0.85 + 12（0.85 = 17/20，含 17 质因子！）', role: 'eye' },
      { text: '。如果选项给出的含包装费现价如下，哪个数值最可能（已知原价为整十元）？', role: 'plain' },
    ],
    ['182 元（减12得170，正好是 17×10！）', '190 元', '175 元', '160 元'],
    0,
    '题眼：85% = 17/20 带着罕见大质数“17”，现价减 12 后必是 17 的倍数！182−12=170 直接秒！',
    '考场看到 35%(7)、45%(9)、55%(11)、65%(13)、85%(17)、112%(7) 这些带质因子的百分数，90% 是在送倍数特性分！'
  ),
  makeQuantEyeItem(
    'qe_18',
    '倍数特性',
    [
      { text: '把一堆零件分成若干小盒，甲车间每盒装 12 个、乙车间每盒装 15 个。已知总数', role: 'plain' },
      { text: '大于 100 且恰好能被两家各自独立整盒装完（无余数）', role: 'eye' },
      { text: '，这堆零件最少是？', role: 'plain' },
    ],
    ['120 个（[12,15]=60 的倍数且 >100）', '180 个', '105 个', '150 个'],
    0,
    '题眼：找最小公倍数 [12, 15] = 60，且要求 >100 最小即 60×2 = 120！',
    '共同整分找最小公倍数后按范围限值扩大倍比即可。'
  ),
  // 尾数法 (6)
  makeQuantEyeItem(
    'qe_19',
    '尾数法',
    [
      { text: '计算精确四则混合式（已知四个选项末位各不相同）：', role: 'plain' },
      { text: '1347 + 2869 + 4128 − 1056 = ?', role: 'eye' },
    ],
    ['7,288（尾数 7+9+8−6 = 18 → 末位 8）', '7,284', '7,286', '7,282'],
    0,
    '题眼：纯精确加减乘且选项末位全异 → 只看末位：7+9=6, 6+8=4, 4−6→借1变8，秒选尾数 8！',
    '精确和差算式切忌从左往右逐位硬加！先扫一眼选项末位（8/4/6/2）全不一样，1 秒只算个位即定。'
  ),
  makeQuantEyeItem(
    'qe_20',
    '尾数法',
    [
      { text: '求乘积之和精确值：', role: 'plain' },
      { text: '123×45 + 678×24 + 91×17 = ?', role: 'eye' },
      { text: '（四个选项尾数不同）', role: 'plain' },
    ],
    ['23,354（尾数 5 + 2 + 7 = 14 → 末位 4）', '23,351', '23,359', '23,350'],
    0,
    '题眼：3×5 尾 5，8×4 尾 2，1×7 尾 7 → 5+2+7 = 14 尾数 4！两秒钟锁定。',
    '乘积求和用个位分别相乘再累加取尾数，稳准狠不出错。'
  ),
  makeQuantEyeItem(
    'qe_21',
    '尾数法',
    [
      { text: '某数值连续增长周期：求 ', role: 'plain' },
      { text: '2²⁰²⁵ + 3²⁰²⁶ 的个位数字是？', role: 'eye' },
      { text: '（乘方尾数 4 周期循环口诀！）', role: 'plain' },
    ],
    ['1（2¹尾2，3²尾9 → 2+9=11 尾 1）', '7', '5', '3'],
    0,
    '题眼：乘方尾数每 4 次方必一循环（指数对 4 取余，余 0 取 4次方）：2025÷4余1 → 2¹=2；2026÷4余2 → 3²=9；2+9=11 尾 1！',
    '乘方尾数通法：底数只留个位，指数除以 4 取余数（整除取 4）：2^(1)+3^(2) 尾数 2+9→1。'
  ),
  makeQuantEyeItem(
    'qe_22',
    '尾数法',
    [
      { text: '计算精确带小数减法（注意对齐小数点位数！）：', role: 'plain' },
      { text: '45.8 − 12.37 + 8.15 − 6.2 = ?', role: 'eye' },
    ],
    ['35.38（补零对齐末两位：.80−.37+.15−.20 = .38）', '35.35', '35.31', '35.32'],
    0,
    '题眼：带小数用尾数必先【位数补齐】：45.80 − 12.37 + 8.15 − 6.20 → 0−7+5−0 末百分位必是 8！',
    '小数尾数第一大坑就是直接拿 8 减 7——其实一个是十分位一个是百分位，务必先添 0 对齐末位（.80 vs .37）再相减！'
  ),
  makeQuantEyeItem(
    'qe_23',
    '尾数法',
    [
      { text: '一个四位数乘以 25 加上 18 恰好等于某个带尾数结果，或看 ', role: 'plain' },
      { text: '248 × 25 + 137 × 11 的末两位（两位尾数！）最末尾 1 位是？', role: 'eye' },
    ],
    ['7（末尾 0 + 7 = 7）', '5', '3', '9'],
    0,
    '题眼：偶数 × 25（248 含 4 的倍数！）末两位直接变成 00，加 137×11（尾7）→ 0+7=7！',
    '常见速算组合：遇到 5、25、125 配偶数迅速产生大量整十整百“0”尾，一秒简化后续加法。'
  ),
  makeQuantEyeItem(
    'qe_24',
    '尾数法',
    [
      { text: '算一列连续十年精确总和（单位统一无误差），个位分别为 1,2,3,4,5,6,7,8,9,6。选项末两位各异，末位必为？', role: 'plain' },
      { text: '（1~9 之和是 45，加 6 得 51）', role: 'eye' },
    ],
    ['1（51 的末位 1）', '5', '9', '3'],
    0,
    '题眼：1~9 等差和固定 45（尾5），再加 6 得 51，个位必为 1！资料总和题常用尾数秒 4 选 1。',
    '连续加总资料分析柱状图时，若选项小数点后精度和实际数据精度完全相等且无“约”，直接尾数法拿捏！'
  ),
  // 赋值法 (6)
  makeQuantEyeItem(
    'qe_25',
    '赋值法',
    [
      { text: '一件工程甲单做需 12 天，乙单做需 15 天，丙单做需 20 天。', role: 'plain' },
      { text: '全程未给任何具体工作量数值，问三人合作几天完成？（赋总量=最小公倍数！）', role: 'eye' },
    ],
    ['5 天（赋总量 60，效率甲5/乙4/丙3 → 60÷12=5）', '4 天', '6 天', '4.5 天'],
    0,
    '题眼：纯给了天数/时间、零绝对数量 → 设工作总量 = [12, 15, 20] = 60，三效率整数化 5/4/3，口算 60÷12=5！',
    '赋值法第一经典场景：工程问题只给完成时间，立刻设总量为时间最小公倍数，绝不写 1/12 + 1/15 + 1/20 通分！'
  ),
  makeQuantEyeItem(
    'qe_26',
    '赋值法',
    [
      { text: '某商品去年成本占比 60%，今年原材料涨价使成本提高 20%、总利润不变，', role: 'plain' },
      { text: '题中全是百分数、只问“售价需提高百分之几”？', role: 'eye' },
    ],
    ['12%（赋去年售价 100→成本60/利润40，今年成本 72+利润40=112）', '20%', '15%', '10%'],
    0,
    '题眼：全篇只有百分数和比值（无元/件等具体单位）→ 赋基准售价 100，去年成本 60/利 40 → 新成本 72 → 新售价 112（+12%）！',
    '利润折扣题若无任何“元”作约束，直接设原价/成本 = 100，让百分数秒变口算整数。'
  ),
  makeQuantEyeItem(
    'qe_27',
    '赋值法',
    [
      { text: '在 AB 两点间行船往返，', role: 'plain' },
      { text: '去时顺水速度 30 km/h，回时逆水速度 20 km/h，全程无具体距离，问往返平均速度？', role: 'eye' },
    ],
    ['24 km/h（赋单程距离 [30,20]=60 km，总路程120 ÷ 总时5h）', '25 km/h（陷阱算术平均！）', '22.5 km/h', '26 km/h'],
    0,
    '题眼：等距离平均速度（缺具体距离）→ 赋单程 60 km（总120÷(2+3)=24 km/h），或直接公式 2v1v2/(v1+v2)！',
    '千万不能求 (30+20)÷2=25！用赋值距离 S=60 或调和公式一秒避坑拿 24。'
  ),
  makeQuantEyeItem(
    'qe_28',
    '赋值法',
    [
      { text: '一项工程甲与乙', role: 'plain' },
      { text: '效率比为 3 ∶ 4（给了具体效率比例），二人合作 10 天完成，现由甲单独做需要几天？', role: 'eye' },
    ],
    ['约 23.3 天（70/3，直接赋甲效率=3、乙=4 → 总量 70）', '17.5 天', '30 天', '20 天'],
    0,
    '题眼：给出明确效率比“3∶4” → 不要设 3x 和 4x！直接赋值甲=3、乙=4，总量=(3+4)×10=70！',
    '存在明确最简比例（3∶4）优先直接按比例赋值，连未知数 x 都省掉。'
  ),
  makeQuantEyeItem(
    'qe_29',
    '赋值法',
    [
      { text: '有若干溶液，先倒出 1/3 后加满水，再倒出 1/4 后加满水，', role: 'plain' },
      { text: '原本未给总量（分母是 3 和 4 → 赋原有纯溶质/总液量 12 份，也可算留存乘积）', role: 'eye' },
      { text: '，两次后剩余原溶质占比为？', role: 'plain' },
    ],
    ['50%（12 × 2/3 × 3/4 = 6 → 6/12）', '41.7%', '58.3%', '60%'],
    0,
    '题眼：遇到连续分数分步操作，赋总量 = 12（分母 3×4）或直接算剩余比：(1−1/3)×(1−1/4) = 2/3 × 3/4 = 1/2 = 50%！',
    '通过赋 12 份把分数变整数运算（12→留8→留6），直观零失误！'
  ),
  makeQuantEyeItem(
    'qe_30',
    '赋值法',
    [
      { text: '某三角形底边延长 25%（变成 5/4），同时对应高缩短 20%（变成 4/5）。问', role: 'plain' },
      { text: '调整后的新三角形面积比原面积变化了？', role: 'eye' },
    ],
    ['不变（赋原底=4、原高=5 → 原面积10，新底5×新高4→新面积仍10）', '增加了 5%', '减少了 5%', '增加了 10%'],
    0,
    '题眼：几何面积百分比变化 → 赋原底 4、原高 5（适配 25% 和 20%），新底 5 × 新高 4 乘积完全不变！',
    '几何面积/体积比例题直接按分母赋方便整数底高，无需列出 1/2·a·h(1+0.25)(1-0.2)。'
  ),
];

// Clean minor phrasing note in qe_15 so it reads like a crisp clean problem:
QUANT_EYE_DRILLS[14] = makeQuantEyeItem(
  'qe_15',
  '倍数特性',
  [
    { text: '甲、乙两人各有一些图书，如果', role: 'plain' },
    { text: '甲把自己图书的 1/7 给乙后两人图书正好相等', role: 'eye' },
    { text: '，已知两人总数在 40~55 本之间，则甲原有图书几本？', role: 'plain' },
  ],
  ['28 本（甲为7倍、总数=12倍，唯48本满足→甲占7/12即28本）', '21 本', '35 本', '24 本'],
  0,
  '题眼：甲拿出自己 1/7 后变成 6/7，说明乙原有 5/7，总数占 12 份 → 40~55 之间唯一 12 倍数是 48，故甲为 48×7/12 = 28 本！',
  '抓住“拿出某数的 1/7”推出该数必为 7 的倍数且总数整除 12，秒解比例和。'
);

export function buildQuantEyeBatch(
  method: QuantEyeMethod | 'all' = 'all',
  count = 10
): QuantEyeDrill[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`buildQuantEyeBatch: count 必须是 ≥0 的整数，实际收到 ${count}`);
  }
  if (count === 0) return [];
  const pool =
    method === 'all' ? [...QUANT_EYE_DRILLS] : QUANT_EYE_DRILLS.filter((d) => d.method === method);
  const picked = shuffleArray(pool).slice(0, Math.min(count, pool.length));
  return picked.map((d) => ({ ...d, ...shuffleFourOptions(d.options, d.answerIndex) }));
}

/* ==================== 4. 政治 & 常识·一字之差 5 秒快判（48 题） ==================== */
export type OneWordDomain = '政治提法' | '常识节点';

export interface OneWordDiffDrill {
  id: string;
  domain: OneWordDomain;
  point: string;
  prompt: string;
  options: [string, string];
  answerIndex: 0 | 1;
  oneLineVerdict: string;
  explanation: string;
}

export const ONE_WORD_DIFF_DRILLS: OneWordDiffDrill[] = [
  // 政治提法 (28)
  {
    id: 'ow_p01',
    domain: '政治提法',
    point: '高质量发展是全面建设社会主义现代化国家的（首要任务 vs 中心任务）',
    prompt: '准确提法选判：全面建设社会主义现代化国家的______是高质量发展。',
    options: ['首要任务', '中心任务'],
    answerIndex: 0,
    oneLineVerdict: '高质量发展是【首要任务】；中国共产党的【中心任务】是全面推进强国建设与民族复兴。',
    explanation: '必背区分：首要任务＝高质量发展；中心任务＝以中国式现代化全面推进强国建设、民族复兴伟业。',
  },
  {
    id: 'ow_p02',
    domain: '政治提法',
    point: '进一步全面深化改革的总目标 vs 第一动力',
    prompt: '准确提法选判：引领发展的______是创新。',
    options: ['第一动力', '根本动力'],
    answerIndex: 0,
    oneLineVerdict: '创新是引领发展的【第一动力】；【改革】是推动发展的强大动力/全面深化改革是根本动力。',
    explanation: '考场常将“第一动力（创新）”“第一资源（人才）”“第一生产力（科技）”与“根本动力（改革/社会基本矛盾）”混考。',
  },
  {
    id: 'ow_p03',
    domain: '政治提法',
    point: '中国特色社会主义最本质的特征（党的领导 vs 共同富裕）',
    prompt: '准确提法选判：中国特色社会主义最本质的特征、制度的最大优势是？',
    options: ['中国共产党领导', '全过程人民民主'],
    answerIndex: 0,
    oneLineVerdict: '最本质的特征 & 最大优势 ＝【中国共产党领导】；共同富裕是【本质要求】。',
    explanation: '注意区隔：最本质特征＝党的领导；中国式现代化的本质要求首条也是坚持党的领导，共同富裕是本质要求之一而非最本质特征。',
  },
  {
    id: 'ow_p04',
    domain: '政治提法',
    point: '决定当代中国命运的关键一招',
    prompt: '准确提法选判：决定当代中国命运的关键一招是？',
    options: ['改革开放', '科技创新'],
    answerIndex: 0,
    oneLineVerdict: '决定当代中国命运与实现中华民族伟大复兴的【关键一招】＝改革开放。',
    explanation: '改革开放（以及新时代进一步全面深化改革）是关键一招，科技创新则是核心抓手和第一动力。',
  },
  {
    id: 'ow_p05',
    domain: '政治提法',
    point: '全面依法治国的根本遵循和行动指南',
    prompt: '准确提法选判：我国国家治理体系和治理能力现代化的重要依托是（也是国家治理的一场深刻革命）？',
    options: ['全面依法治国', '全面从严治党'],
    answerIndex: 0,
    oneLineVerdict: '【全面依法治国】是国家治理的一场深刻革命；【全面从严治党】是党永葆生机活力的必由之路。',
    explanation: '四个全面战略布局内部对应关系高频混淆点，一字别弄串。',
  },
  {
    id: 'ow_p06',
    domain: '政治提法',
    point: '新发展理念定位（第一动力 / 内生特点 / 普遍形态 / 必由之路 / 根本目的）',
    prompt: '准确提法选判：在新发展理念中，【绿色】成为______，【共享】成为根本目的。',
    options: ['普遍形态', '内生特点'],
    answerIndex: 0,
    oneLineVerdict: '创新第一动力、协调【内生特点】、绿色【普遍形态】、开放【必由之路】、共享【根本目的】。',
    explanation: '五个关键词一对一死记住：调内（协调-内生）、绿普（绿色-普遍）、开路（开放-必由）。',
  },
  {
    id: 'ow_p07',
    domain: '政治提法',
    point: '构建新发展格局的核心支撑（战略基点 vs 关键枢纽）',
    prompt: '准确提法选判：加快构建以国内大循环为主体、国内国际双循环相互促进的新发展格局，战略基点是？',
    options: ['扩大内需', '深化供给侧改革'],
    answerIndex: 0,
    oneLineVerdict: '构建新发展格局【战略基点】是扩大内需（供给侧改革为主线，莫混！）。',
    explanation: '常见置换坑：把“以扩大内需为战略基点”偷换成“以出口拉动为战略基点”或混淆主线与基点。',
  },
  {
    id: 'ow_p08',
    domain: '政治提法',
    point: '党的自我革命 vs 社会革命',
    prompt: '准确提法选判：我们党跳出治乱兴衰历史周期率的“第二个答案”是？',
    options: ['自我革命', '民主监督（第一个答案）'],
    answerIndex: 0,
    oneLineVerdict: '延安窑洞“第一个答案”＝【让人民监督政府】；新时代“第二个答案”＝【自我革命】。',
    explanation: '一二两个答案常做对应选择题干，切勿张冠李戴。',
  },
  {
    id: 'ow_p09',
    domain: '政治提法',
    point: '全过程人民民主属性',
    prompt: '准确提法选判：全过程人民民主是社会主义民主政治的______属性。',
    options: ['本质属性', '主要特征'],
    answerIndex: 0,
    oneLineVerdict: '全过程人民民主是社会主义民主政治的【本质属性】（“最广泛、最真实、最管用”）。',
    explanation: '注意“本质属性”这一高权重表述不可降级成“一般特征 / 唯一形式”。',
  },
  {
    id: 'ow_p10',
    domain: '政治提法',
    point: '新质生产力主阵地（基本路径 / 显著特点 / 催生要素）',
    prompt: '准确提法选判：新质生产力由技术革命性突破、生产要素创新性配置、产业深度转型升级而催生，其核心标志是？',
    options: ['全要素生产率大幅提升', '劳动密集型规模大幅扩张'],
    answerIndex: 0,
    oneLineVerdict: '新质生产力特点是创新、关键在质优、本质是先进生产力，【全要素生产率大幅提升】为核心标志。',
    explanation: '彻底摆脱传统经济增长方式与粗放型要素投入依赖是新质生产力根本区别。',
  },
  {
    id: 'ow_p11',
    domain: '政治提法',
    point: '民族复兴根基与国家安全基石',
    prompt: '准确提法选判：______是民族复兴的根基，社会稳定是国家强盛的前提。',
    options: ['国家安全', '粮食安全'],
    answerIndex: 0,
    oneLineVerdict: '总体国家安全观：国家安全是民族复兴的【根基】，社会稳定是国家强盛的前提。',
    explanation: '大前提表述中“民族复兴根基”对应总体“国家安全”，人民安全为宗旨，政治安全为根本，经济安全为基础。',
  },
  {
    id: 'ow_p12',
    domain: '政治提法',
    point: '总体国家安全观（宗旨 vs 根本 vs 基础）',
    prompt: '准确提法选判：在总体国家安全观五大要素中，以______为宗旨，以政治安全为根本，以经济安全为基础。',
    options: ['人民安全', '军事安全'],
    answerIndex: 0,
    oneLineVerdict: '牢记口诀：宗旨【人民】、根本【政治】、基础【经济】、保障【军科文社】、依托【促进国际安全】。',
    explanation: '考题常故意将“人民安全为宗旨”改写成“人民安全为根本/基础”，一字错全错。',
  },
  {
    id: 'ow_p13',
    domain: '政治提法',
    point: '物质文明与精神文明协调关系',
    prompt: '准确提法选判：中国式现代化是物质文明和精神文明相协调的现代化。物质富足、精神富有是社会主义现代化的______。',
    options: ['根本要求', '临时任务'],
    answerIndex: 0,
    oneLineVerdict: '物质富足、精神富有是社会主义现代化的【根本要求】；【人民幸福安康】是推动高质量发展的最终目的。',
    explanation: '把握五大特征中物质/精神双坐标的定位词“根本要求”。',
  },
  {
    id: 'ow_p14',
    domain: '政治提法',
    point: '教育、科技、人才在现代化中的定位',
    prompt: '准确提法选判：______、科技、人才是全面建设社会主义现代化国家的基础性、战略性支撑。',
    options: ['教育', '制造业'],
    answerIndex: 0,
    oneLineVerdict: '【教育、科技、人才】一体统筹推进，定位是“基础性、战略性支撑”。',
    explanation: '对应第一生产力（科技）、第一资源（人才）、第一动力（创新）。',
  },
  {
    id: 'ow_p15',
    domain: '政治提法',
    point: '党的思想路线精髓（实事求是 vs 与时俱进）',
    prompt: '准确提法选判：马克思主义中国化时代化理论成果一脉相承的“灵魂与精髓”是？',
    options: ['实事求是（毛泽东思想活的灵魂三点之一及党的思想路线核心）', '单一本本主义'],
    answerIndex: 0,
    oneLineVerdict: '党的思想路线核心＆毛泽东思想活的灵魂之一＝【实事求是】（群众路线、独立自主共三点）。',
    explanation: '实事求是是活的灵魂三方面中最基础核心点，也是邓小平理论精髓（解放思想、实事求是）。',
  },
  {
    id: 'ow_p16',
    domain: '政治提法',
    point: '哲学基本问题核心区分（第一方面 vs 第二方面）',
    prompt: '准确提法选判：划分唯物主义与唯心主义的唯一标准（哲学基本问题第一方面）是？',
    options: ['思维和存在何者为第一性（本原问题）', '思维和存在有没有同一性（可知论问题）'],
    answerIndex: 0,
    oneLineVerdict: '何者为第一性 → 分【唯物 vs 唯心】；是否有同一性 → 分【可知论 vs 不可知论】！',
    explanation: '马哲单选常把哲学基本问题两个方面故意调换出坑，认准“第一性→唯物心，同一性→可知否”。',
  },
  {
    id: 'ow_p17',
    domain: '政治提法',
    point: '矛盾普遍性与特殊性关系（共性与个性关系）',
    prompt: '准确提法选判：矛盾问题（辩证法）的“精髓”是？',
    options: ['矛盾的普遍性与特殊性（共性与个性、绝对与相对）的辩证关系', '单纯对立面的直接绝对消除'],
    answerIndex: 0,
    oneLineVerdict: '【共性与个性（普遍性与特殊性）】关系是关于事物矛盾问题的精髓，“抓两点中的重点”属两点论与重点论统一。',
    explanation: '区分：唯物辩证法实质与核心＝对立统一规律；矛盾问题精髓＝共性与个性辩证关系。',
  },
  {
    id: 'ow_p18',
    domain: '政治提法',
    point: '实践是检验真理的唯一标准（实践 vs 权威/多数人赞成）',
    prompt: '准确提法选判：检验一种认识是否具有真理性（是否符合客观规律）的【唯一标准】是？',
    options: ['社会实践', '逻辑推理自洽性'],
    answerIndex: 0,
    oneLineVerdict: '【实践是检验真理的唯一标准】；逻辑证明只是重要补充，绝不能代替或并列成为“标准之一”！',
    explanation: '高频错选项：“实践是检验真理的主要标准 / 唯一重要标准之一”→ 错，必须唯一！',
  },
  {
    id: 'ow_p19',
    domain: '政治提法',
    point: '历史唯物主义核心主体（人民群众 vs 英雄人物）',
    prompt: '准确提法选判：历史的真正创造者（推动历史发展的决定性力量）是？',
    options: ['人民群众', '杰出领袖单独意志'],
    answerIndex: 0,
    oneLineVerdict: '人民群众是历史创造者＆社会变革决定力量；英雄人物起重要推动作用但不能改变历史大势。',
    explanation: '注意识别“人民群众与英雄人物共同创造历史”这一折中错误陷阱——创造者只能是人民群众。',
  },
  {
    id: 'ow_p20',
    domain: '政治提法',
    point: '政治经济学商品二因素（使用价值 vs 价值）',
    prompt: '准确提法选判：商品的【社会属性 / 特有本质属性】、同时决定商品交换比例依据的是？',
    options: ['价值（无差别一般人类劳动的凝结）', '使用价值（自然属性）'],
    answerIndex: 0,
    oneLineVerdict: '使用价值＝【自然属性】（共有）；价值＝【社会属性】（商品特有，决定交换比）！',
    explanation: '一字区隔：使用价值看具体劳动、对应自然属性（空气阳光也有使用价值但非商品）；价值看抽象劳动、商品独有社会属性。',
  },
  {
    id: 'ow_p21',
    domain: '政治提法',
    point: '全心全意为人民服务 vs 执政兴国第一要务',
    prompt: '准确提法选判：党执政兴国的第一要务是？',
    options: ['发展', '稳定'],
    answerIndex: 0,
    oneLineVerdict: '【发展】是党执政兴国的第一要务（发展是硬道理，高质量也是首要任务）。',
    explanation: '对应区隔：党的根本宗旨＝全心全意为人民服务；执政兴国第一要务＝发展。',
  },
  {
    id: 'ow_p22',
    domain: '政治提法',
    point: '社会主义市场经济资源配置定位（决定性作用 vs 更好发挥政府）',
    prompt: '准确提法选判：使______在资源配置中起决定性作用，更好发挥政府作用。',
    options: ['市场', '政府指令'],
    answerIndex: 0,
    oneLineVerdict: '【市场】起决定性作用，【政府】更好发挥作用（不要写成“基础性作用”或写成政府起决定作用！）。',
    explanation: '早年曾用“基础性作用”，十八届三中全会后明确升级为“市场在资源配置中起决定性作用”。',
  },
  {
    id: 'ow_p23',
    domain: '政治提法',
    point: '乡村振兴“总要求”与首要保障',
    prompt: '准确提法选判：农业农村工作（全面推进乡村振兴）的底线任务与国之大者首要核心之一是？',
    options: ['保障国家粮食安全和巩固脱贫攻坚成果（不发生规模性返贫）', '彻底取消小农户零散种植'],
    answerIndex: 0,
    oneLineVerdict: '“两条底线”牢记：【保障国家粮食安全】与【不发生规模性返贫】；总方针＝坚持农业农村优先发展。',
    explanation: '精准切记“两条底线”和“总要求（产业兴旺/生态宜居/乡风文明/治理有效/生活富裕）”。',
  },
  {
    id: 'ow_p24',
    domain: '政治提法',
    point: '绿色生态“两山论”及最核心定位',
    prompt: '准确提法选判：绿色青山就是金山银山。推动经济社会发展全面转型关键底线是？',
    options: ['绿色化、低碳化（推动高质量发展的关键环节）', '重回先污染后治理老路'],
    answerIndex: 0,
    oneLineVerdict: '推进经济社会发展【绿色化、低碳化】是实现高质量发展的关键环节，严守生态保护红线。',
    explanation: '生态文明体制改革坚持山水林田湖草沙一体化保护和系统治理。',
  },
  {
    id: 'ow_p25',
    domain: '政治提法',
    point: '社会主义初级阶段“最大国情 / 最大实际”',
    prompt: '准确提法选判：党制定一切路线方针政策的根本依据、也是当前中国最大实际与最大国情是？',
    options: ['我国正处于并将长期处于社会主义初级阶段', '我国已成为全面发达国家'],
    answerIndex: 0,
    oneLineVerdict: '进入新时代，我国依然是世界上最大发展中国家的国际地位没有变，最大国情仍是【社会主义初级阶段】。',
    explanation: '牢记“三个没有变”（基本国情处于初级阶段未变、最大发展中国家国际地位未变）。',
  },
  {
    id: 'ow_p26',
    domain: '政治提法',
    point: '人民代表大会制度属性',
    prompt: '准确提法选判：人民代表大会制度是我国的（政体 / 国体）？',
    options: ['根本政治制度（政体）', '基本政治制度（如多党合作/民族区域自治/基层群众自治）'],
    answerIndex: 0,
    oneLineVerdict: '一字千金：【根本政治制度】只有 1 个（人民代表大会制度）；其余三项叫【基本政治制度】！',
    explanation: '人民代表大会制度＝根本政治制度（政体）；人民民主专政＝国体；政党/民区/基层自治＝基本政治制度。',
  },
  {
    id: 'ow_p27',
    domain: '政治提法',
    point: '文化繁荣兴盛之“第一要务 / 根本立场 / 魂脉与根脉”',
    prompt: '准确提法选判：把马克思主义思想精髓同中华优秀传统文化精华贯通起来，其中“魂脉”和“根脉”分别是？',
    options: ['魂脉是马克思主义，根脉是中华优秀传统文化', '魂脉是传统文化，根脉是市场经济'],
    answerIndex: 0,
    oneLineVerdict: '莫颠倒！【马克思主义是魂脉】，【中华优秀传统文化是根脉】，绝不能抛弃二者！',
    explanation: '“两个结合”重点区分：魂脉=马列主义科学指引；根脉=五千年中华文明沃土。',
  },
  {
    id: 'ow_p28',
    domain: '政治提法',
    point: '法治建设中的全面依法治国“主体 / 基础”',
    prompt: '准确提法选判：建设法治国家的主体（全面依法治国最广泛、最深厚的基础）是？',
    options: ['人民', '执法软件'],
    answerIndex: 0,
    oneLineVerdict: '全面依法治国最广泛、最深厚的基础是【人民】，主体与力量源泉也在人民。',
    explanation: '记住法治中国四大要点：依法治国、依法执政、依法行政共同推进，法治国家、法治政府、法治社会一体建设。',
  },
  // 常识节点 (20)
  {
    id: 'ow_c01',
    domain: '常识节点',
    point: '行政诉讼 vs 行政复议受案原则',
    prompt: '准确分辨：行政诉讼审查具体行政行为的核心原则是审查其？',
    options: ['合法性（一般不审合理性，仅显失公正等法定例外变更）', '仅审查抽象红头文件是否好听'],
    answerIndex: 0,
    oneLineVerdict: '【行政复议】既查合法性又查合理性；【行政诉讼（法院）】原则上只审查合法性！',
    explanation: '行政法头号区分点：复议＝合法＋适当(合理)；诉讼＝仅合法性审查（司法权尊重行政裁量权）。',
  },
  {
    id: 'ow_c02',
    domain: '常识节点',
    point: '《民法典》民事权利能力 vs 民事行为能力起点',
    prompt: '准确分辨：自然人的民事权利能力与民事行为能力开始时间一致吗？',
    options: ['不一致：权利能力始于出生终于死亡；完全行为能力一般需 18 周岁', '一致：全都是出生时完整拥有'],
    answerIndex: 0,
    oneLineVerdict: '权利能力（享权利担义务资格）人人【从出生到死亡】平等拥有；行为能力按年龄与精神状态分三档！',
    explanation: '16周岁以上以自己劳动收入为主要生活来源视为完全民事行为能力人；8周岁以上未成年人为限制民事行为能力人；不满8周岁为无民事行为能力人。',
  },
  {
    id: 'ow_c03',
    domain: '常识节点',
    point: '我国法律监督机关（检察院 vs 监察委 vs 法院）',
    prompt: '准确分辨：我国宪法规定的【国家法律监督机关】是？',
    options: ['人民检察院', '监察委员会（是国家监察机关）'],
    answerIndex: 0,
    oneLineVerdict: '法院＝审判机关，检察院＝【法律监督机关】，监察委＝【监察机关】！切忌把监察委说成法律监督机关！',
    explanation: '宪法文本一字固定：监察委员会行使国家监察职能；人民法院独立行使审判权；人民检察院行使法律监督权。',
  },
  {
    id: 'ow_c04',
    domain: '常识节点',
    point: '刑法“应当从轻/减轻” vs “可以从轻/减轻”',
    prompt: '准确分辨：根据我国《刑法》，【盲人】或者又聋又哑的人犯罪，对其处罚规则是？',
    options: ['可以从轻、减轻或者免除处罚', '应当免除一切刑事责任'],
    answerIndex: 0,
    oneLineVerdict: '刑法常考“可以 vs 应当”：又聋又哑或盲人＝【可以】；已满14不满18周岁未成年＝【应当】从轻/减轻；防卫过当/避险过当＝【应当】减轻/免除；中止没损害＝【应当】免除。',
    explanation: '“应当”与“可以”一字差异在单选题里专杀混淆。注意已满75周岁故意犯罪“可以”、过失“应当”。',
  },
  {
    id: 'ow_c05',
    domain: '常识节点',
    point: '中国古代选官制度顺序（察举制 / 九品中正制 / 科举制）',
    prompt: '准确分辨：按出现朝代先后顺序，以下古代选官制排列正确的是？',
    options: ['先秦世卿世禄 → 汉代察举制 → 魏晋九品中正制 → 隋唐科举制', '汉代科举制 → 唐代九品中正制'],
    answerIndex: 0,
    oneLineVerdict: '先秦血缘世袭 → 汉武帝【察举制】(重品德孝廉) → 曹魏【九品中正】(看门第) → 隋炀帝设进士【科举】(重才学)。',
    explanation: '记清楚：察举看推荐(汉)、九品中正看门第(魏晋南北朝)、科举(隋文分科考试、隋炀始设进士科)。',
  },
  {
    id: 'ow_c06',
    domain: '常识节点',
    point: '唐诗名家称号配对（诗仙 / 诗圣 / 诗佛 / 诗鬼）',
    prompt: '准确分辨：“诗鬼”与“诗佛”分别指唐代哪两位诗人？',
    options: ['“诗鬼”李贺，“诗佛”王维', '“诗鬼”白居易，“诗佛”李商隐'],
    answerIndex: 0,
    oneLineVerdict: '仙李白、圣杜甫、魔白居易、佛王维、鬼李贺、豪辛弃疾（“豪”或李白浪漫/苏辛豪放）。',
    explanation: '另记住小李杜＝李商隐与杜牧；王孟山水＝王维、孟浩然；高岑边塞＝高适、岑参。',
  },
  {
    id: 'ow_c07',
    domain: '常识节点',
    point: '二十四节气“四季起止”与“物候先后”',
    prompt: '准确分辨：紧跟在【惊蛰】后面的下一个节气是？（春分 vs 清明）',
    options: ['春分（立春-雨水-惊蛰-春分-清明-谷雨）', '清明'],
    answerIndex: 0,
    oneLineVerdict: '春季六节气顺口溜：立雨水惊【春分】清谷天；春分日太阳直射赤道、全球昼夜等长！',
    explanation: '莫记错：春雨惊春清谷天，夏满芒夏暑相连，秋处露秋寒霜降，冬雪雪冬小大寒。',
  },
  {
    id: 'ow_c08',
    domain: '常识节点',
    point: '古代年龄称谓“弱冠 / 而立 / 不惑 / 知天命 / 古稀”',
    prompt: '准确分辨：古代男子行冠礼的【弱冠】与【而立之年】分别指几岁？',
    options: ['弱冠 20 岁，而立 30 岁（女子及笄 15 岁）', '弱冠 15 岁，而立 40 岁'],
    answerIndex: 0,
    oneLineVerdict: '15及笄/志学、20弱冠、30而立、40不惑、50知天命、60花甲/耳顺、70古稀、80/90耄耋、100期颐。',
    explanation: '注意豆蔻只指女子十三四岁（非十五！）；束发15岁，半百50岁，花甲60岁。',
  },
  {
    id: 'ow_c09',
    domain: '常识节点',
    point: '物理光现象辨析（折射 vs 反射 vs 直线传播 vs 散射）',
    prompt: '准确分辨：“海市蜃楼”和“水中筷子看起来折断”同属于哪种光学物理原理？',
    options: ['光的折射（介质密度变化导致光线偏折）', '光的漫反射（如电影银幕看画面）'],
    answerIndex: 0,
    oneLineVerdict: '水折断、海市蜃楼、凸透镜、彩虹 ＝ 【折射】；小孔成像、立竿见影、日食月食 ＝ 【直线传播】；水倒影、潜望镜 ＝ 【反射】；蓝天、丁达尔 ＝ 【散射】。',
    explanation: '“水中倒影”是平面镜反射，“水中游鱼看似浅 / 筷子折”才是折射，一线分明！',
  },
  {
    id: 'ow_c10',
    domain: '常识节点',
    point: '物态变化吸放热（升华 / 凝华 / 液化 / 汽化）',
    prompt: '准确分辨：舞台上用【干冰（固态 CO₂）】营造云雾缭绕效果时，“干冰变成气体”和“周围水蒸气变白雾”分别属于？',
    options: ['干冰直接【升华吸热】，促使空气水蒸气【液化放热】变成小水滴白雾', '干冰直接熔化成白色水蒸气液体'],
    answerIndex: 0,
    oneLineVerdict: '看到的所有“白气 / 白雾”统统不是水蒸气（水蒸气看不见！），而是水蒸气遇冷【液化】成的小水珠！',
    explanation: '冰箱里雾、冰棍白气、干冰云雾全属于水蒸气液化成液态小微粒；霜雪雾凇则属于水蒸气直接凝华变固态。',
  },
  {
    id: 'ow_c11',
    domain: '常识节点',
    point: '我国地理“阶梯分界线 & 秦岭-淮河线”',
    prompt: '准确分辨：我国地势【第一级与第二级阶梯】分界山脉是？',
    options: ['昆仑山脉—祁连山脉—横断山脉', '大兴安岭—太行山—巫山—雪峰山（这是二、三级分界线）'],
    answerIndex: 0,
    oneLineVerdict: '一二阶梯看西部高原边：昆仑—祁连—横断；二三阶梯看东缘：大兴安岭—太行—巫山—雪峰山！',
    explanation: '一二之间是青藏与盆地高原交接，二三之间才是华北/长江中下游平原边缘。',
  },
  {
    id: 'ow_c12',
    domain: '常识节点',
    point: '货币政策 vs 财政政策工具',
    prompt: '准确分辨：中央银行下调【存款准备金率】与上调【个人所得税专项扣除】，分别属于？',
    options: ['前者货币政策（央行），后者财政政策（财政/税务部门）', '二者同属国家发改委货币工具'],
    answerIndex: 0,
    oneLineVerdict: '【央行三宝（货币）】：利率、准备金率、公开市场业务(逆回购)；【财政双翼】：政府支出（国债/基建）＋税收（减免税）。',
    explanation: '看到“国债、补贴、转移支付、税率”秒定财政政策；看到“央行、降息、降准、MLF”秒定货币政策。',
  },
  {
    id: 'ow_c13',
    domain: '常识节点',
    point: '人体必备能源物质供能次序（糖类 / 脂肪 / 蛋白质 / 维生素）',
    prompt: '准确分辨：人体日常最主要、最直接的能量来源是？维生素能否提供热能？',
    options: ['最主要直接供能是糖类（碳水）；维生素完全不提供热能', '最先直接供能是维生素和矿物质'],
    answerIndex: 0,
    oneLineVerdict: '供能三剑客：糖类（主要/直接）→ 脂肪（储能备用）→ 蛋白质（构造修复）；【维生素、水、无机盐绝对不供能】！',
    explanation: '记清楚：缺少维生素A夜盲、缺B1脚气、缺C坏血、缺D佝偻/骨软化，但它不提供哪怕1千卡热量。',
  },
  {
    id: 'ow_c14',
    domain: '常识节点',
    point: '中国近现代史上两大标志事件（“五四” vs “一二·九”）',
    prompt: '准确分辨：标志中国【新民主主义革命开端】以及【全面抗日救亡新高潮】的历史事件分别是？',
    options: ['1919 年五四运动（新民主主义开端），1935 年一二·九运动（抗日救亡新高潮）', '1911 年辛亥革命与 1921 年红船启航'],
    answerIndex: 0,
    oneLineVerdict: '【1919 五四】＝旧转新民主主义革命分水岭；【1931 九一八】＝局部抗战；【1937 七七】＝全面抗战！',
    explanation: '切勿把 1911 辛亥（旧民主主义顶峰、推翻两千多年帝制）和 1919 五四开端混淆。',
  },
  {
    id: 'ow_c15',
    domain: '常识节点',
    point: '党史关键会议精准对应（八七 / 古田 / 遵义 / 瓦窑堡 / 七大）',
    prompt: '准确分辨：首次提出“政权是由枪杆子中取得的”的会议 vs 生死攸关转折点会议分别是？',
    options: ['1927 八七会议提出枪杆子，1935 遵义会议成生死攸关转折点', '1929 古田会议提出枪杆子，1945 党的七大成军事转折'],
    answerIndex: 0,
    oneLineVerdict: '八七（枪杆子/土地革命和武装反抗）→ 古田（思想建党政治建军）→ 遵义（生死攸关转折点）→ 瓦窑堡（抗日民族统一战线）。',
    explanation: '这四次会议每逢党史单选几乎必碰头出扰，时间先后顺序也刚好 1927→1929→1935.1→1935.12。',
  },
  {
    id: 'ow_c16',
    domain: '常识节点',
    point: '化学常见气体与安全急救（一氧化碳 vs 二氧化碳 / 氮气 / 甲烷）',
    prompt: '准确分辨：家用燃气不完全燃烧导致的中毒气体，以及深地窖久闭易造成缺氧窒息的无色无味最主要重气体分别是？',
    options: ['煤气中毒是 CO（一氧化碳，与血红蛋白结合），地窖缺氧积聚主要是 CO₂（二氧化碳，比空气重）', '全是二氧化硫和臭氧'],
    answerIndex: 0,
    oneLineVerdict: 'CO 有毒（极易抢占血红蛋白使血液失携氧，且难溶于水，家里放一盆水救不了煤气中毒！）；CO₂ 无毒但密度比空气大易沉底致窒息。',
    explanation: '常识判断高频坑：“在屋内放一盆清水可以吸收一氧化碳防煤气中毒”→ 错！CO 极难溶于水！',
  },
  {
    id: 'ow_c17',
    domain: '常识节点',
    point: '《中华人民共和国宪法》土地所有权归属（城市 vs 农村）',
    prompt: '准确分辨：依据《宪法》，【城市的土地】与【农村和城市郊区的土地】所有权原则上分属？',
    options: ['城市土地属于国家所有；农村和城市郊区土地除由法律规定属国家外，属于集体所有', '农村所有土地全部直接归农户个人永远私有'],
    answerIndex: 0,
    oneLineVerdict: '【城市】＝国家所有；【农村/城郊（含宅基地自留地）】＝原则集体所有！农户拥有的叫承包经营权 / 宅基地使用权，而非所有权！',
    explanation: '一字不能写错：农村宅基地所有权永远归集体，农民只有长期使用权，矿藏、水流、城市土地专属国家。',
  },
  {
    id: 'ow_c18',
    domain: '常识节点',
    point: '我国五大淡水湖名称与对应省区',
    prompt: '准确分辨：我国【面积第一大淡水湖】和安徽省内著名的五大淡水湖之一分别是？',
    options: ['鄱阳湖（江西，第一大）与 巢湖（安徽，五大之一）', '青海湖（其实是中国最大咸水湖，非淡水！）与 滇池'],
    answerIndex: 0,
    oneLineVerdict: '五大淡水湖：鄱阳（赣第一）、洞庭（湘）、太湖（苏浙）、洪泽（苏）、巢湖（皖）！莫把青海湖算进淡水湖！',
    explanation: '安徽考生必熟记巢湖位于安徽中部长江左岸，属于全国五大淡水湖之列。',
  },
  {
    id: 'ow_c19',
    domain: '常识节点',
    point: '传统文史“四书五经 / 初唐四杰 / 唐宋八大家”',
    prompt: '准确分辨：“唐宋八大家”中，属于唐代的只有哪两位文学大家？（宋代六位）',
    options: ['韩愈、柳宗元（其余欧阳修、三苏、王安石、曾巩全是北宋）', '李白、杜甫（诗歌巨头不在古文八大家之列）'],
    answerIndex: 0,
    oneLineVerdict: '八大家古文运动：唐只两人【韩柳】；宋有六人【欧阳修、苏洵、苏轼、苏辙、王安石、曾巩】！',
    explanation: '常把“范仲淹、白居易、司马光”或李杜混进唐宋八大家出挑错题。',
  },
  {
    id: 'ow_c20',
    domain: '常识节点',
    point: '公文法定文种（通知 vs 通报 vs 决定 vs 请示 vs 报告）',
    prompt: '准确分辨：向上级【请求指示、批准】（一文一事且需批复）用？而向上级【汇报工作、反映情况】（无需批复）用？',
    options: ['前者用【请示】（事前、一文一事），后者用【报告】（事中/事后、不夹带请示）', '前者用【通告】，后者用【函】'],
    answerIndex: 0,
    oneLineVerdict: '【请示】＝事前求批准、必须一文一事、不能主送多机关；【报告】＝汇报不求批、严禁在报告里夹带请示事项！',
    explanation: '平行/不相隶属单位之间商洽工作、询问审批事项，一律用【函】！',
  },
];

export function buildOneWordDiffBatch(
  domain: OneWordDomain | 'all' = 'all',
  count = 12
): OneWordDiffDrill[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`buildOneWordDiffBatch: count 必须是 ≥0 的整数，实际收到 ${count}`);
  }
  if (count === 0) return [];
  const pool =
    domain === 'all'
      ? [...ONE_WORD_DIFF_DRILLS]
      : ONE_WORD_DIFF_DRILLS.filter((d) => d.domain === domain);
  const picked = shuffleArray(pool).slice(0, Math.min(count, pool.length));
  return picked.map((d) => ({ ...d, ...shuffleTwoOptions(d.options, d.answerIndex) }));
}

/* ==================== 5. 申论·公文格式找茬（12 份交互迷你公文）+ 规范词 5 秒快选 ==================== */
export interface DocFormatBugSegment {
  id: string;
  label: string;
  text: string;
  isBug: boolean;
  fixNote?: string;
}

export interface ShenlunFormatBugCase {
  id: string;
  docType: string;
  title: string;
  sceneHint: string;
  segments: DocFormatBugSegment[];
}

export const SHENLUN_FORMAT_BUG_CASES: ShenlunFormatBugCase[] = [
  {
    id: 'fb_01',
    docType: '通知',
    title: '案例 01 · 关于印发《消防安全隐患排查方案》的通知',
    sceneHint: '找出下面迷你公文中 2 处格式或规范错误（点击选中即可）',
    segments: [
      { id: 's1', label: '发文字号', text: '安消〔2025〕12号', isBug: false },
      {
        id: 's2',
        label: '标题',
        text: '关于印发消防安全隐患排查方案的《通知》',
        isBug: true,
        fixNote: '公文标题中除被印发/转发的法规规章名称加书名号外，【文种“通知”绝不能加书名号】，应为《……排查方案》的通知（通常“方案”此处也可加书名号而“通知”不加）。',
      },
      { id: 's3', label: '主送机关', text: '各县、区消防救援大队，局属各科室：', isBug: false },
      { id: 's4', label: '正文结尾', text: '特此通知。', isBug: false },
      {
        id: 's5',
        label: '落款日期',
        text: '2025.06.08（市消防支队后略）',
        isBug: true,
        fixNote: '法定公文成文日期必须用完整阿拉伯数字【2025年6月8日】（加“年/月/日”汉字，不能用圆点简写“2025.06.08”，且月日不编虚位零！）。',
      },
    ],
  },
  {
    id: 'fb_02',
    docType: '请示',
    title: '案例 02 · 关于增配老旧小区消防栓及专项经费的请示报告',
    sceneHint: '找出 3 处请示文种与行文规范错误',
    segments: [
      {
        id: 's1',
        label: '标题文种',
        text: '区应急管理局关于增设消防栓及申请工作经费的请示报告',
        isBug: true,
        fixNote: '【请示】与【报告】严禁混用成“请示报告”，且请示应坚持“一文一事”。应改为“……的请示”。',
      },
      {
        id: 's2',
        label: '主送机关',
        text: '区人民政府，抄送：区财政局，区委办公室。',
        isBug: true,
        fixNote: '主送机关不能出现无主送冒号/把抄送机关跟主送并列一行错位；正确应为单列顶格“区人民政府：”，抄送放版记且勿主送多机关。',
      },
      { id: 's3', label: '正文诉求', text: '为消除辖区老旧楼栋供水压力隐患，现拟申请增设 42 处消火栓（详如附件）。', isBug: false },
      {
        id: 's4',
        label: '结语',
        text: '以上请求，务必立即批准并拨款！',
        isBug: true,
        fixNote: '上行文结尾应谦恭规范，如“妥否，请批示。”或“以上请示当否，请批示。”，不得用催促命令式语气。',
      },
      { id: 's5', label: '成文日期', text: '2025年4月15日', isBug: false },
    ],
  },
  {
    id: 'fb_03',
    docType: '函',
    title: '案例 03 · 商洽跨区借调技术骨干的工作函',
    sceneHint: '找出 2 处平行机关行文格式错误',
    segments: [
      { id: 's1', label: '发文字号', text: '政数函〔2025〕8号', isBug: false },
      {
        id: 's2',
        label: '标题',
        text: '关于商请支持政务数据接口调试工作的请示',
        isBug: true,
        fixNote: '不相隶属的平行机关之间商洽工作必须用【函】，不能用下对上的“请示”，应改为“……的函”。',
      },
      { id: 's3', label: '主送机关', text: '市大数据资产运营中心：', isBug: false },
      { id: 's4', label: '正文主旨', text: '因我局政务系统近期对接改造急需架构核验支持，拟商请贵中心选派2名工程师协助测试五日。', isBug: false },
      {
        id: 's5',
        label: '落款顺序',
        text: '2025年5月18日（在上行） / 市数据资源管理局（在下行）',
        isBug: true,
        fixNote: '标准落款顺序是【发文机关署名在上，成文日期在署名下方居中】；此处上下行彻底颠倒！',
      },
    ],
  },
  {
    id: 'fb_04',
    docType: '倡议书',
    title: '案例 04 · 社区“错峰停车共享车位”倡议书（应用文）',
    sceneHint: '找出 2 处标题与称呼细节错误',
    segments: [
      {
        id: 's1',
        label: '标题',
        text: '《关于推进小区错峰停车倡议书》',
        isBug: true,
        fixNote: '正文顶格标题既不要加书名号，也应注意顺畅介词搭配，规范应作：关于推进小区错峰停车的倡议书（去书名号、补“的”字）。',
      },
      { id: 's2', label: '称呼', text: '各位邻居、车主朋友们：', isBug: false },
      { id: 's3', label: '主体呼吁', text: '一、白天上班族离场空置车位，请登记纳入共享清单；二、夜间返家车辆请严格按约定时间准时腾退。', isBug: false },
      {
        id: 's4',
        label: '落款',
        text: '2025年7月9日（缺署名）',
        isBug: true,
        fixNote: '倡议书必须要有明确的发起主体署名（如“阳光社区居委会”）在日期上方，不能光写日期没写是谁发的。',
      },
    ],
  },
  {
    id: 'fb_05',
    docType: '通报',
    title: '案例 05 · 政务窗口服务先进集体与拖延问题通报',
    sceneHint: '找出 2 处发文字号与标点错用',
    segments: [
      {
        id: 's1',
        label: '发文字号',
        text: '市政办通[2025]03号',
        isBug: true,
        fixNote: '发文字号两大铁律：① 年份必须使用【六角括号〔2025〕】而非方括号 `[2025]`；② 发文顺序号【不编虚位零】，应作“〔2025〕3号”而非“03号”！',
      },
      { id: 's2', label: '标题', text: '市政务办关于第三季度窗口服务考核情况的通报', isBug: false },
      { id: 's3', label: '主送机关', text: '各镇街便民服务中心，市直各进驻部门：', isBug: false },
      {
        id: 's4',
        label: '结构序号',
        text: '（一）表扬优秀窗口……；二、剖析少数迟到现象……',
        isBug: true,
        fixNote: '公文结构层次序数规范为“一、→（一）→1.→（1）”；在同一并列层里不能一会儿用“（一）”一会儿跳成“二、”！',
      },
      { id: 's5', label: '落款', text: '市政务服务办公室 / 2025年10月11日', isBug: false },
    ],
  },
  {
    id: 'fb_06',
    docType: '公开信',
    title: '案例 06 · 致全市中小学生家长的一封信',
    sceneHint: '找出 2 处书信体与落款格式错误',
    segments: [
      { id: 's1', label: '标题', text: '致全市中小学生家长的一封信', isBug: false },
      {
        id: 's2',
        label: '称谓格式',
        text: '    亲爱的各位家长朋友：',
        isBug: true,
        fixNote: '称呼必须【顶格写】在标题下一行左端，前面绝不能空两格缩进！',
      },
      { id: 's3', label: '正文内容', text: '暑假即将到来，请广大家长牢记防溺水“六不准”，配合学校守护孩子平安一夏。', isBug: false },
      {
        id: 's4',
        label: '致敬结语',
        text: '此致！（空两格后直接连着写下一句：敬礼！）',
        isBug: true,
        fixNote: '“此致”不能加感叹号（不加标点或“此致”前空两格、末尾无标点），且“敬礼！”必须在下一行顶格单独成行！',
      },
      { id: 's5', label: '落款', text: '市教育局 / 2025年6月25日', isBug: false },
    ],
  },
  {
    id: 'fb_07',
    docType: '报道',
    title: '案例 07 · 本地非遗工坊助农增收新闻简讯（考场申论改写题常见）',
    sceneHint: '找出 2 处要素缺失与主体错误',
    segments: [
      { id: 's1', label: '新闻标题', text: '巧手织就致富路：白沙镇草编工坊带动 400 名妇女家门口增收', isBug: false },
      {
        id: 's2',
        label: '新闻导语',
        text: '今天大家都很高兴，我们镇里非遗搞得真好，老百姓有活干。',
        isBug: true,
        fixNote: '简讯/新闻导语空洞口语且缺少时间/地点/核心举措“5W1H要素”（如“近日，白沙镇通过培训+电商……”），申论必须精炼呈现客观事实而非抒情空话。',
      },
      { id: 's3', label: '主体事实', text: '工坊统一提供设计订单与线上销路对接，农闲女性平均每人每月可增收 2,200 元。', isBug: false },
      {
        id: 's4',
        label: '文末落款',
        text: '白沙镇政府办公室（加盖公章）/ 2025年8月2日',
        isBug: true,
        fixNote: '公开发表的新闻报道/新闻简讯本身【不需要政府行政落款日期和公章】，只需文首或文末简单标注通讯作者/来源！',
      },
    ],
  },
  {
    id: 'fb_08',
    docType: '报告',
    title: '案例 08 · 年度政务新媒体运行核查工作报告',
    sceneHint: '找出 2 处报告行文规则错处',
    segments: [
      { id: 's1', label: '标题', text: '市文旅局关于 2024 年度新媒体矩阵运行情况的报告', isBug: false },
      { id: 's2', label: '主送机关', text: '市委宣传部：', isBug: false },
      {
        id: 's3',
        label: '正文中段',
        text: '现将全年运营数据汇报如下；另，我局目前视频剪辑设备老化严重，请部里在本周内尽快批款 20 万元予以更换。',
        isBug: true,
        fixNote: '严禁在【报告中夹带请示事项】！向上级要经费审批必须另发单独的“请示”，报告只能纯粹陈述汇报情况。',
      },
      {
        id: 's4',
        label: '附件序号',
        text: '附件1：数据清单、附件2：整改台账（句中直接用顿号挤成一行）',
        isBug: true,
        fixNote: '有多个附件时应按国标【“附件：1.……；2.……”分列排布】，并在正文下方空一行左空二字规范列出！',
      },
      { id: 's5', label: '结束语', text: '特此报告。', isBug: false },
    ],
  },
  {
    id: 'fb_09',
    docType: '会议纪要',
    title: '案例 09 · 春季森林防火联席会议纪要',
    sceneHint: '找出 2 处纪要体例错误',
    segments: [
      { id: 's1', label: '标题', text: '春季森林防火联席会议纪要', isBug: false },
      {
        id: 's2',
        label: '主送/抬头',
        text: '各位森林防火督导同志们好：',
        isBug: true,
        fixNote: '纪要一般写明【成文日期或期号在标题下方居中，无普通书信问候称谓抬头】！不得写“同志们好：”。',
      },
      { id: 's3', label: '开头概况', text: '2025年3月5日，市应急局主持召开春季防火联席会，公安、林业、气象等7家单位负责同志参会。', isBug: false },
      { id: 's4', label: '决议事项', text: '会议强调，各卡点严禁火源进山，建立24小时联合值班预警机制。', isBug: false },
      {
        id: 's5',
        label: '结语',
        text: '以上会议决定如无不妥，请领导批复执行！',
        isBug: true,
        fixNote: '会议纪要属于下行或平行知照执行文书，不需要下级/参会方“批复”，直接陈述完“会议议定……”收尾即可。',
      },
    ],
  },
  {
    id: 'fb_10',
    docType: '建议书',
    title: '案例 10 · 关于优化学校周边上下学接送通道的建议',
    sceneHint: '找出 2 处公文规范错误',
    segments: [
      { id: 's1', label: '标题', text: '关于优化学校周边上下学接送通道的建议', isBug: false },
      { id: 's2', label: '主送对象', text: '市公安交管支队：', isBug: false },
      {
        id: 's3',
        label: '语言风格',
        text: '学校门口天天堵得水泄不通，大家心里烦透了，你们交警必须下周给我修好红绿灯！',
        isBug: true,
        fixNote: '建议书忌情绪化口语怨气和“必须给我”指令口吻，应改为客观写明现状痛点（潮汐拥堵）与平实可操作建议措施。',
      },
      { id: 's4', label: '对策分条', text: '建议一：设置“10分钟限时接送港湾”与电子抓拍引导；建议二：鼓励高年级开通社区定制微公交。', isBug: false },
      {
        id: 's5',
        label: '成文日期',
        text: '二〇二五年九月一日',
        isBug: true,
        fixNote: '现行《党政机关公文格式》GB/T 9704-2012 规定：成文日期【一律用阿拉伯数字标注年、月、日】（即“2025年9月1日”），废止早年汉字小写“二〇二五年”！',
      },
    ],
  },
  {
    id: 'fb_11',
    docType: '发言提纲',
    title: '案例 11 · 基层治理经验交流会发言材料',
    sceneHint: '找出 2 处发言稿常见病',
    segments: [
      {
        id: 's1',
        label: '发文字号',
        text: '经验交字〔2025〕1号',
        isBug: true,
        fixNote: '交流会/座谈会现场发言稿或发言提纲属于非正式事务发言类材料，【不需要编排“发文字号”和公章】！',
      },
      { id: 's2', label: '称呼开场', text: '各位领导、同仁：大家好！今天我交流的题目是《把小网格织成大服务网》。', isBug: false },
      {
        id: 's3',
        label: '正文标题',
        text: '第 1 条…… 第 2 点…… 第 三 段……',
        isBug: true,
        fixNote: '层级编号错乱无章法，发言材料小标题应当统一采用“一、……二、……”或凝练“四字小标题/对仗短语”方便听众抓住骨干。',
      },
      { id: 's4', label: '结尾致意', text: '以上交流如有不妥之处，敬请批评指正，谢谢大家！', isBug: false },
    ],
  },
  {
    id: 'fb_12',
    docType: '调研简报',
    title: '案例 12 · 关于本区夜间经济消费情况的调研摘要',
    sceneHint: '找出 2 处调研报告核心失分点',
    segments: [
      { id: 's1', label: '标题', text: '关于我区夜间经济消费活力的调研报告', isBug: false },
      {
        id: 's2',
        label: '正文结构',
        text: '全篇两千字只罗列了四位夜市摊主聊天原话，没有提炼出一句概括特点或存在问题。',
        isBug: true,
        fixNote: '申论调研报告必须“概况成效 → 提炼瓶颈/问题 → 提出对应可行建议”，绝不能用原汁原味对话流水账直接充数！',
      },
      { id: 's3', label: '结论建议', text: '针对配套公厕和公交末班车过早停运问题，建议延伸重点商圈夜班微循环线路并补足便民指示牌。', isBug: false },
      {
        id: 's4',
        label: '数字格式',
        text: '全年营业额占全部的百分之三十五点八',
        isBug: true,
        fixNote: '现代公文与调研简报统计数据【应使用阿拉伯数字如“35.8%”】，不宜通篇写成“百分之三十五点八”，保持精确醒目。',
      },
    ],
  },
  ...V100_SHENLUN_FORMAT_BUG_EXTRA,
];

export function evaluateFormatBugSelection(
  docCase: ShenlunFormatBugCase,
  selectedSegmentIds: string[]
): {
  hits: number;
  falsePositives: number;
  missed: number;
  totalBugs: number;
  passed: boolean;
} {
  const picked = new Set(selectedSegmentIds);
  const bugSegments = docCase.segments.filter((s) => s.isBug);
  let hits = 0;
  let falsePositives = 0;
  for (const seg of docCase.segments) {
    const sel = picked.has(seg.id);
    if (seg.isBug && sel) hits += 1;
    else if (!seg.isBug && sel) falsePositives += 1;
  }
  const missed = bugSegments.length - hits;
  return {
    hits,
    falsePositives,
    missed,
    totalBugs: bugSegments.length,
    passed: hits === bugSegments.length && falsePositives === 0,
  };
}

export interface FormalTermSpeedDrill {
  id: string;
  scene: string;
  prompt: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  oneLineVerdict: string;
  explanation: string;
}

export function buildFormalTermSpeedBatch(count = 10): FormalTermSpeedDrill[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`buildFormalTermSpeedBatch: count 必须是 ≥0 的整数，实际收到 ${count}`);
  }
  if (count === 0) return [];
  const chosen = shuffleArray([...FORMAL_TERM_PAIRS]).slice(0, Math.min(count, FORMAL_TERM_PAIRS.length));
  return chosen.map((pair) => {
    const distractors = shuffleArray(FORMAL_TERM_PAIRS.filter((p) => p.id !== pair.id))
      .slice(0, 3)
      .map((p) => p.formal);
    const rawOptions: [string, string, string, string] = [
      pair.formal,
      distractors[0] ?? '体制机制不健全',
      distractors[1] ?? '监管执法力量偏弱',
      distractors[2] ?? '群众参与意识有待提高',
    ];
    const shuffled = shuffleFourOptions(rawOptions, 0);
    return {
      id: `fts_${pair.id}`,
      scene: pair.scene,
      prompt: `把口语表达转化为申论规范得分词：\n“${pair.casual}”`,
      options: shuffled.options,
      answerIndex: shuffled.answerIndex,
      oneLineVerdict: `“${pair.casual}” → 【${pair.formal}】（${pair.scene}）`,
      explanation: `在申论作答中，尽量避开生活大白话，将其高度概括提炼为“${pair.formal}”，适用主题：${pair.scene}。`,
    };
  });
}

// Keep unused-import guard happy in case randInt is needed later
void pickRandom;
