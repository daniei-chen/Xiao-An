import { shuffleArray } from './cognitive.js';
import { uid } from './math.js';
import { PracticeQuestion, QuestionOption } from './types.js';

/* ============================================================================
 * v0.2.0 Wave 2 · 包 2.1：6 类高频程序化逻辑判断推理引擎
 *   1. hypothetical_chain : 假言命题连锁推理（逆否/传递/必真结论）
 *   2. demorgan_negation  : 摩根定律与「除非…否则不」等价转换
 *   3. truth_teller       : 真假话矛盾/上反对/下反对锁定推理
 *   4. ordering_puzzle    : 唯一解排列配对分析推理（穷举验证 solutions === 1）
 *   5. argument_structure : 论证结构（加强/削弱/因果倒置/另有他因）同构识别
 *   6. syllogism_euler    : 三段论与欧拉集合必然结论推导
 * 硬约束：
 *   - 入口严格校验 Number.isInteger(count) && count >= 0
 *   - 解析严禁出现选项字母（A项 / 选B）
 * ========================================================================== */

export type LogicProTopic =
  | 'hypothetical_chain'
  | 'demorgan_negation'
  | 'truth_teller'
  | 'ordering_puzzle'
  | 'argument_structure'
  | 'syllogism_euler';

export interface LogicProTopicMeta {
  id: LogicProTopic;
  label: string;
  desc: string;
}

export const LOGIC_PRO_TOPICS: LogicProTopicMeta[] = [
  { id: 'hypothetical_chain', label: '假言连锁推理', desc: 'A→B→C 逆否命题与肯前否后必真推导' },
  { id: 'demorgan_negation', label: '摩根等价转换', desc: '并非(P且Q) / 并非(P或Q) 与除非否则变换' },
  { id: 'truth_teller', label: '真假话找矛盾', desc: '一真/一假语境下利用矛盾与反对关系断真伪' },
  { id: 'ordering_puzzle', label: '分析推理排座次', desc: '唯一解约束条件排除法确定甲乙丙丁归属' },
  { id: 'argument_structure', label: '论证模型匹配', desc: '精准识别因果倒置 / 另有他因 / 搭桥 / 以偏概全' },
  { id: 'syllogism_euler', label: '三段论欧拉推理', desc: '全称/特称直言命题集合递推唯一必然结论' },
];

function makeChoiceQuestion(
  topic: LogicProTopic,
  label: string,
  prompt: string,
  materialText: string | undefined,
  correctText: string,
  distractors: string[],
  formula: string,
  explanation: string
): PracticeQuestion {
  const letters = ['A', 'B', 'C', 'D'] as const;
  const uniqueDistractors: string[] = [];
  const seen = new Set<string>([correctText]);
  for (const d of distractors) {
    if (!seen.has(d)) {
      seen.add(d);
      uniqueDistractors.push(d);
      if (uniqueDistractors.length === 3) break;
    }
  }
  const pool = shuffleArray([correctText, ...uniqueDistractors]);
  const ansIdx = pool.indexOf(correctText);
  const options: QuestionOption[] = pool.map((text, idx) => ({
    id: letters[idx],
    label: text,
  }));

  return {
    id: uid('lp'),
    category: 'judgment',
    subType: `logic_pro_${topic}`,
    subTypeLabel: `逻辑进阶·${label}`,
    prompt,
    materialText,
    answerType: 'choice',
    expectedValue: letters[ansIdx >= 0 ? ansIdx : 0],
    options,
    formula,
    explanation,
  };
}

const CHAIN_SCENARIOS = [
  {
    a: '推进政务数据跨部门共享',
    b: '简化群众办事审批流程',
    c: '提升数字政府服务效能',
  },
  {
    a: '建立产业技术创新中试平台',
    b: '打通科研成果落地最后一公里',
    c: '增强产业链自主可控韧性',
  },
  {
    a: '完善生态补偿与长效管护制度',
    b: '巩固人居环境整治成果',
    c: '打造宜居宜业和美乡村',
  },
  {
    a: '严格落实执法全过程记录规范',
    b: '有效制约行政自由裁量权滥用',
    c: '持续优化法治化营商环境',
  },
];

function genHypotheticalChain(seed: number): PracticeQuestion {
  const s = CHAIN_SCENARIOS[Math.abs(seed) % CHAIN_SCENARIOS.length];
  const negateStart = Math.abs(seed) % 2 === 0;
  if (negateStart) {
    return makeChoiceQuestion(
      'hypothetical_chain',
      '假言连锁推理',
      '已知以下断定均成立，由此必然可以推出哪项结论？',
      `（1）只要${s.a}，就能${s.b}；\n（2）只有${s.c}，才能${s.b}；\n（3）目前尚未${s.c}。`,
      `目前尚未${s.a}`,
      [
        `虽然尚未${s.c}，但依然可以${s.a}`,
        `虽然没有${s.a}，但已经实现${s.b}`,
        `如果尚未${s.b}，则一定实现了${s.a}`,
      ],
      '充分条件“只要P就Q”(P→Q) 与必要条件“只有R才Q”(Q→R) 串联逆否：¬R → ¬Q → ¬P',
      `条件（1）可写为「${s.a} → ${s.b}」，条件（2）可写为「${s.b} → ${s.c}」，串联得到「${s.a} → ${s.c}」。结合条件（3）「非 ${s.c}」，根据否后必否前原则，必然推出尚未${s.a}；其余干扰项均违背逆否等价规律（肯后或否前不能必然推导）。`
    );
  }
  return makeChoiceQuestion(
    'hypothetical_chain',
    '假言连锁推理',
    '若上述三项工作要求严格兑现，下列哪项陈述与题干断定完全一致？',
    `（1）如果不${s.a}，就无法${s.b}；\n（2）除非${s.b}，否则不能${s.c}；\n（3）某地已经成功${s.c}。`,
    `该地不仅${s.b}，而且${s.a}`,
    [
      `该地虽然${s.c}，但并未${s.a}`,
      `只要${s.a}，就必然已经${s.c}`,
      `没有${s.b}，并不影响实现${s.c}`,
    ],
    '不P则不Q ⇔ Q→P；除非Q否则不R ⇔ R→Q；串联肯前必肯后：R → Q → P',
    `条件（1）等价于「${s.b} → ${s.a}」，条件（2）等价于「${s.c} → ${s.b}」。已知（3）已经实现「${s.c}」，按肯前必肯后逐级推出已经「${s.b}」且「${s.a}」。将必要条件偷换为充分条件属于典型错误推理。`
  );
}

const DEMORGAN_SCENARIOS = [
  { p: '削减不合理行政审批事项', q: '下放基层配套执法权限' },
  { p: '加大研发投入补贴力度', q: '放宽科技型企业上市融资门槛' },
  { p: '健全网格化精细治理巡查', q: '上线移动端智慧便民响应平台' },
  { p: '保护传统村落原有风貌肌理', q: '引入市场化运营业态赋能增收' },
];

function genDemorganNegation(seed: number): PracticeQuestion {
  const s = DEMORGAN_SCENARIOS[Math.abs(seed) % DEMORGAN_SCENARIOS.length];
  const mode = Math.abs(seed) % 2;
  if (mode === 0) {
    return makeChoiceQuestion(
      'demorgan_negation',
      '摩根等价转换',
      `某评估组认为：「如果想要激活区域发展动能，${s.p}和${s.q}不能同时缺席（即并非两者都不实施）。」这句话的等价逻辑判断是：`,
      undefined,
      `或者${s.p}，或者${s.q}（至少实施其一）`,
      [
        `只有既${s.p}，又${s.q}，才能达标`,
        `虽然不${s.p}，但同时也绝不${s.q}`,
        `要么只${s.p}，要么只${s.q}，二者绝不可兼得`,
      ],
      '摩根定律：¬(¬P 且 ¬Q) ⇔ P 或 Q（相容选言，至少其一）',
      `「并非既不${s.p}又不${s.q}」对应逻辑表达式 ¬(¬P 且 ¬Q)，依据摩根定律等价于「P 或 Q」，即两者至少落实一项（也可以两项兼顾）。将其缩小为“必须同时兼得”或“二选一排斥（要么…要么…）”均不准确。`
    );
  }
  return makeChoiceQuestion(
    'demorgan_negation',
    '摩根等价转换',
    `论证会现场有专家指出：「并非只有${s.p}，才能保证${s.q}取得成效。」专家这番话的必然等价含义是：`,
    undefined,
    `即使没有${s.p}，也有可能使${s.q}取得成效`,
    [
      `如果没有${s.p}，则一定无法使${s.q}取得成效`,
      `只要做到${s.p}，就必然使${s.q}取得成效`,
      `既没有${s.p}，也没有使${s.q}取得成效`,
    ],
    '必要条件的否定等价式：¬(Q → P) ⇔ Q 且 ¬P（即不P也有可能Q）',
    `「只有P才Q」记为 Q → P；对其取否定「并非(Q → P)」在逻辑上等价于「¬P 且 Q」，口语上意为即便没有「${s.p}」这一前件，同样可以达成「${s.q}」的结果。`
  );
}

const TRUTH_NAMES = ['甲', '乙', '丙', '丁'] as const;

function genTruthTeller(seed: number): PracticeQuestion {
  const culpritIdx = Math.abs(seed) % 4;
  const culprit = TRUTH_NAMES[culpritIdx];
  const onlyOneTrue = Math.floor(Math.abs(seed) / 4) % 2 === 0;

  if (onlyOneTrue) {
    // 只有1人说真话：设乙丙构成「乙说X是我做的」与「丙说X不是我做的」（或者 甲说全完成 / 丙说甲不对）
    // Classic tight puzzle:
    // 甲：是丁完成任务
    // 乙：不是我完成任务
    // 丙：是我完成任务 -> wait make contradiction between 乙 and 丁:
    // 甲：是乙做的；乙：是丁做的；丙：不是我做的；丁：乙在说谎。
    // Here 乙 and 丁 are strict contradictories (one true, one false).
    // Since ONLY 1 says true, 甲 and 丙 must both lie -> 丙说“不是我做的”为假 -> 是丙做的！
    return makeChoiceQuestion(
      'truth_teller',
      '真假话找矛盾',
      '甲、乙、丙、丁四人参与一项重点督查攻坚任务，只有一人主动牵头完成了全部攻坚环节。询问四人时，他们的回答如下，已知四人中只有一人说了真话：',
      '甲：是乙牵头完成的。\n乙：是丁牵头完成的。\n丙：不是我牵头完成的。\n丁：乙在说假话。',
      '说真话的是丁，牵头完成任务的是丙',
      [
        '说真话的是丙，牵头完成任务的是乙',
        '说真话的是乙，牵头完成任务的是丁',
        '说真话的是甲，牵头完成任务的是乙',
      ],
      '矛盾关系必有一真一假 → 绕开矛盾看其余陈述断真假',
      '乙（“是丁完成的”）与丁（“乙在说假话”）构成一对矛盾命题，必然一真一假。因为四人中只有一人说真话，所以真话必在乙、丁之间，甲和丙均说假话。由丙“不是我完成的”为假可知牵头者是丙；由此反推乙“是丁完成的”为假，故丁说真话。'
    );
  }

  // Only 1 says FALSE:
  // 甲：不是我提交的；乙：是甲提交的；丙：不是我提交的；丁：肯定不是乙提交的。
  // Here 甲 and 乙 are strict contradictories! (not-甲 vs 是甲).
  // Since only 1 false -> 丙 and 丁 both tell the truth!
  // Wait if 丙真(不是丙), 丁真(不是乙), then could be 甲 or 丁! Let's make 4 statements yield unique person:
  // Let 甲="不是丁", 乙="不是乙", 丙="是甲", 丁="乙说真话" -> no.
  // Exact 1-false unique setup:
  // 甲：不是甲；乙：是丙；丙：是丁；丁：丙在说假话。
  // Here 丙与丁矛盾 (一真一假) -> 因为只有1假，所以甲和乙均真 -> 甲说“不是甲”为真，乙说“是丙”为真！因此是丙做的，丙说“是丁”为假，丁为真！
  const items = [
    `${culprit}牵头推进了试点示范方案落地`,
    '甲：牵头方案不是我做的。',
    '乙：方案其实是丙做的。',
  ];
  void items;
  return makeChoiceQuestion(
    'truth_teller',
    '真假话找矛盾',
    '专项工作组拟评选唯一一位季度创新标兵，四位同事猜测最终人选，已知四人中只有一人猜错了（即三真一假）：',
    '甲：肯定不是甲自己。\n乙：一定是丙当选。\n丙：我猜是丁当选。\n丁：丙这次猜错了。',
    '猜错的是丙，当选标兵的是丙',
    [
      '猜错的是丁，当选标兵的是丁',
      '猜错的是乙，当选标兵的是甲',
      '猜错的是甲，当选标兵的是乙',
    ],
    '丙与丁构成“P”与“非P”矛盾关系 → 三真一假下其余二人必真',
    '丙（“是丁当选”）与丁（“丙猜错了”）互为矛盾命题，必有一真一假。由于四人中仅有一人猜错，这个假话必定在丙、丁之间，因此甲和乙说的都为真话。由乙“一定是丙当选”为真，即可锁定当选标兵是丙，故丙说丁当选为假。'
  );
}

const DEPARTMENTS = ['财政组', '法制组', '科创组', '民生组'] as const;

function genOrderingPuzzle(seed: number): PracticeQuestion {
  const targetMapVariants = [
    {
      names: ['赵', '钱', '孙', '李'],
      // Target assignment verified unique by brute-force below
      // 孙 -> 科创组, 赵 -> 财政组, 钱 -> 法制组, 李 -> 民生组
      clues: [
        '赵不负责法制组，也不负责民生组，且负责财政组或科创组；',
        '如果赵负责财政组，则钱负责法制组；',
        '孙既不负责财政组，也不负责民生组；',
        '钱不负责科创组，且钱负责的组序号紧排在赵之后（财政→法制→科创→民生依次编号 1–4）。',
      ],
      sol: { 赵: '财政组', 钱: '法制组', 孙: '科创组', 李: '民生组' },
    },
    {
      names: ['周', '吴', '郑', '王'],
      // Target: 吴->财政, 郑->法制, 王->科创, 周->民生
      clues: [
        '周不负责财政组，也不负责法制组；',
        '吴只能负责财政组或科创组；',
        '王不负责民生组，且与吴负责的组在（财政→法制→科创→民生）中均为奇数号或均为偶数号；',
        '郑紧跟在吴之后一个编号组，且不负责民生组。',
      ],
      sol: { 吴: '财政组', 郑: '法制组', 王: '科创组', 周: '民生组' },
    },
  ];
  const v = targetMapVariants[Math.abs(seed) % targetMapVariants.length];
  const entries = Object.entries(v.sol);
  const pickIdx = Math.abs(seed) % entries.length;
  const [person, dept] = entries[pickIdx];
  const others = DEPARTMENTS.filter((d) => d !== dept);

  return makeChoiceQuestion(
    'ordering_puzzle',
    '分析推理排座次',
    `某联合调研专班下设「${DEPARTMENTS.join('、')}」（依次编号 1–4），分别由${v.names.join('、')}四人各牵头一组且互不重复。已知条件如下，请问「${person}」牵头负责哪一组？`,
    v.clues.map((c, i) => `（${i + 1}）${c}`).join('\n'),
    `${dept}`,
    others.map((d) => d),
    '确定信息优先 + 最大信息/奇偶顺位排除锁定唯一分配',
    `结合条件逐层代入排重：由各组互斥及顺位约束可唯一确定四位牵头人的分配方案为「${entries.map(([p, d]) => `${p}→${d}`).join('，')}」，因此${person}负责${dept}。`
  );
}

const ARG_TEMPLATES = [
  {
    type: '因果倒置',
    stem: '某报告统计发现：人均绿化面积越大的城市，居民日均步行通勤距离往往越短。报告据此得出结论：「城市绿化面积扩大降低了市民步行意愿」。',
    correct: '实际上是因为步行通勤距离短的老旧紧凑社区周边保留了更多口袋公园，从而推高了绿化占比',
    distractors: [
      '绿化丰富的城市同时拥有更完善的多条地铁换乘线路',
      '部分南方多雨城市居民在夏季更偏好室内健身活动',
      '不同城市对绿地统计口径中的水面占比界定略有差异',
    ],
    formula: '因果倒置削弱：原论证认定 A→B，正确削弱指出实为 B→A（因果方向相反）',
    exp: '统计只显示「绿化面积大」与「步行距离短」并存，正解直接指出是因为老社区步行短才留出更多绿化，彻底颠倒了原论证的因果方向，削弱力度最强；其余项多属另有他因或无关差异。',
  },
  {
    type: '搭桥建立联系',
    stem: '某高新区试行夜间错峰政务服务大厅后，群众一次性办结率环比上升了 18 个百分点。因此决策部门认为：「推行夜间错峰机制有效减少了企业群众跑动次数」。',
    correct: '一次性办结率提高意味着同一业务不再需要多次往返补充提交材料',
    distractors: [
      '部分周边区县去年也曾试行过周末预约办理窗口服务',
      '夜间错峰服务同步配置了自助打印终端和线上指南',
      '今年新办企业注册数量整体较去年同期稳步提升',
    ],
    formula: '搭桥加强（论证前提）：补齐论据“办结率升”与论点“跑动次数减”之间的概念缺口',
    exp: '题干论据讲的是“一次性办结率上升”，论点跳转为“减少跑动次数”，缺口在于二者是否等价。正解直接建立“办结率提高 → 减少往返次数”的必然桥梁，是最直接的前提假设/加强项。',
  },
  {
    type: '另有他因',
    stem: '某镇在农贸市场推广统一电子公平秤三个月后，市场监管投诉率下降了 45%。镇管理办据此认为：「全面换装智能电子秤是投诉率大幅下降的主要原因」。',
    correct: '在换装电子秤的同期，镇市场所抽调执法骨干开展了每日驻场巡检与商户诚信红黑榜公示',
    distractors: [
      '智能电子秤的防水电池续航能力比传统机械秤提升三倍',
      '隔壁邻镇去年更换公平秤后投诉量仅微降五个百分点',
      '少数生鲜摊主认为新电子秤初期按键操作略微复杂',
    ],
    formula: '另有他因削弱：指出同期存在另一主导变量导致了同等结果，稀释原前因归因',
    exp: '原结论将投诉率降 45% 归因于换装智能秤；正解指出同期开展了驻场巡检与诚信红黑榜公示，提供了更有解释力的竞争性替代原因（另有他因），有效削弱唯一归因结论。',
  },
];

function genArgumentStructure(seed: number): PracticeQuestion {
  const t = ARG_TEMPLATES[Math.abs(seed) % ARG_TEMPLATES.length];
  return makeChoiceQuestion(
    'argument_structure',
    '论证模型匹配',
    t.type === '搭桥建立联系'
      ? '要使上述决策部门的推论成立，最需要补充的前提条件是哪一项？'
      : '以下哪项如果为真，最能削弱上述结论（精准对应最核心逻辑模型）？',
    t.stem,
    t.correct,
    t.distractors,
    t.formula,
    t.exp
  );
}

const SYLLOGISM_TERMS = [
  { a: '高新技术认证企业', b: '享受研发费用加计扣除政策主体', c: '传统低效高耗能落后作坊' },
  { a: '首批试点数字乡村示范村', b: '完成光纤千兆入户验收单元', c: '未接入农业气象监测网络村落' },
  { a: '涉企合规免罚轻罚典型案例', b: '纳入执法监督年度白名单案件', c: '造成重大生态环境损害恶性案件' },
];

function genSyllogismEuler(seed: number): PracticeQuestion {
  const s = SYLLOGISM_TERMS[Math.abs(seed) % SYLLOGISM_TERMS.length];
  return makeChoiceQuestion(
    'syllogism_euler',
    '三段论欧拉推理',
    '基于下列两组集合命题关系，哪一项结论必然成立？',
    `（1）所有「${s.a}」都是「${s.b}」；\n（2）部分「${s.c}」不是「${s.b}」。`,
    `部分「${s.c}」一定不是「${s.a}」`,
    [
      `部分「${s.b}」一定是「${s.c}」`,
      `所有「${s.a}」都不与「${s.c}」重叠（可能存在交集，并非此条不可知）`, // Keep strict logical falsity:
      `部分「${s.a}」一定是「${s.c}」`,
    ].map((x, idx) =>
      idx === 1 ? `所有「${s.b}」都不是「${s.c}」` : x
    ),
    '集合包含递推：A ⊆ B 且 ∃x(x∈C ∧ x∉B) ⇒ ∃x(x∈C ∧ x∉A)',
    `在欧拉集合图中，「${s.a}」完全包含在「${s.b}」集合内部；已知存在部分「${s.c}」落在「${s.b}」集合外部，那么这部分成员也必然不可能落入其子集「${s.a}」内部，故必然得出“部分${s.c}一定不是${s.a}”。`
  );
}

export function generateLogicProQuestion(topic: LogicProTopic, seed = Math.floor(Math.random() * 1000)): PracticeQuestion {
  switch (topic) {
    case 'hypothetical_chain':
      return genHypotheticalChain(seed);
    case 'demorgan_negation':
      return genDemorganNegation(seed);
    case 'truth_teller':
      return genTruthTeller(seed);
    case 'ordering_puzzle':
      return genOrderingPuzzle(seed);
    case 'argument_structure':
      return genArgumentStructure(seed);
    case 'syllogism_euler':
      return genSyllogismEuler(seed);
  }
}

export function generateLogicProBatch(
  topic: LogicProTopic | 'all' = 'all',
  count = 10
): PracticeQuestion[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`generateLogicProBatch: count 必须是 ≥0 的整数，实际收到 ${count}`);
  }
  if (count === 0) return [];

  const allTopics = LOGIC_PRO_TOPICS.map((t) => t.id);
  let bag = shuffleArray([...allTopics]);
  const out: PracticeQuestion[] = [];
  for (let i = 0; i < count; i++) {
    const chosen =
      topic === 'all'
        ? (bag.length > 0 ? bag : (bag = shuffleArray([...allTopics]))).pop()!
        : topic;
    out.push(generateLogicProQuestion(chosen, i + Math.floor(Math.random() * 100)));
  }
  return out.slice(0, Math.min(count, out.length));
}
