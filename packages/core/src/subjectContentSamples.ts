import type { CommonSenseDrill } from './commonSense.js';
import type { AnalogyDrill, DefinitionDrill } from './judgment.js';
import type { ContentReview } from './contentReview.js';

const review: ContentReview = { status: 'reviewed', revision: 'sample-20261208-r1', checkedAt: '2026-12-08', checks: ['source', 'uniqueness', 'analysis'] };
const sourceRefs = [{ label: '小岸原创专项样板', location: '关系与定义条件由题干明示，解析为本地编辑说明' }];

export const SAMPLE_ANALOGY_DRILLS: AnalogyDrill[] = [
  {
    id: 'sample_analogy_1', topic: '包容组成', stem: '书页 ∶ 书籍',
    options: ['砖块 ∶ 墙体', '小说 ∶ 文学', '教师 ∶ 教室', '钥匙 ∶ 开门'], answerIndex: 0,
    rule: '组成部分在前，所组成的整体在后',
    analysis: '书页是书籍的组成部分，砖块是墙体的组成部分，方向一致。小说属于文学的一种，是种属关系；教师在教室授课，是职业与活动场所关系；钥匙用于开门，是工具与用途关系。不能只因两个词有关联，就忽略关联的具体性质。', review, sourceRefs,
  },
  {
    id: 'sample_analogy_2', topic: '功能场所', stem: '滤网 ∶ 过滤',
    options: ['雨伞 ∶ 遮雨', '画笔 ∶ 颜料', '书柜 ∶ 书籍', '温度 ∶ 温度计'], answerIndex: 0,
    rule: '工具在前，其直接功能在后',
    analysis: '滤网用来过滤，雨伞用来遮雨，均为工具对应其直接功能。画笔与颜料是配合使用的物品，书柜与书籍是容纳物与被容纳物；温度与温度计则是测量对象在前、工具在后，关系和方向都与题干不同。', review, sourceRefs,
  },
  {
    id: 'sample_analogy_3', topic: '并列反对', stem: '买 ∶ 卖',
    options: ['借入 ∶ 借出', '炎热 ∶ 寒冷', '奔跑 ∶ 行走', '书写 ∶ 阅读'], answerIndex: 0,
    rule: '同一交易关系中双方相对的行为',
    analysis: '买与卖是同一交换关系中相对双方的行为，借入与借出同样从双方角度描述一项借贷行为。炎热与寒冷是相反状态，奔跑与行走是两种移动方式，书写与阅读是有关联的活动，都缺少同一交易两端互相对应的结构。', review, sourceRefs,
  },
  {
    id: 'sample_analogy_4', topic: '因果条件', stem: '方案 ∶ 修订 ∶ 完善',
    options: ['文稿 ∶ 校对 ∶ 纠错', '清扫 ∶ 地面 ∶ 保洁', '档案 ∶ 目录 ∶ 馆藏', '论证 ∶ 结论 ∶ 证据'], answerIndex: 0,
    rule: '依次为处理对象、处理动作、直接目的',
    analysis: '对方案作修订是为了使其完善，对文稿作校对是为了纠错，三词位置逐一对应。清扫是动作却放在首位，次序不同；档案、目录、馆藏之间没有居中的处理动作；论证、结论、证据也不构成对象、动作、目的的同序结构。', review, sourceRefs,
  },
];

export const SAMPLE_DEFINITION_DRILLS: DefinitionDrill[] = [
  {
    id: 'sample_definition_1', term: '闭环反馈（本题约定）',
    definition: '本题把闭环反馈定义为：接收具体问题、采取针对措施，并将处理结果告知提出问题的人。三个环节缺一不可。',
    question: '根据本题定义，下列属于闭环反馈的是哪一项？',
    options: ['居民报修路灯，物业更换灯泡后向该居民说明已修复', '物业收到报修后登记，但尚未安排维修', '物业自行巡检修灯，未收到任何人报修', '居民报修后路灯已修好，但无人向其反馈结果'], answerIndex: 0,
    keyElements: '具体问题的接收＋针对措施＋向提出者告知结果',
    analysis: '报修、换灯和向报修居民说明结果，完整满足三个环节。只登记缺少措施和结果反馈；自行巡检没有接收提出的问题；修好却不向报修者反馈仍缺最后环节。定义由本题明确约定，不将任意一种改进都当作闭环反馈。', review, sourceRefs,
  },
  {
    id: 'sample_definition_2', term: '协同处置（本题约定）',
    definition: '本题把协同处置定义为：两个或以上部门围绕同一具体问题分工，并实际交换处置信息。仅在同一地点办公不算。',
    question: '根据本题定义，下列属于协同处置的是哪一项？',
    options: ['供水和道路部门分工处理同一路段漏水，并实时交换进度', '两个部门在同一大楼办公，各处理不同投诉且不交流', '一个部门内部两名员工处理同一投诉', '两个部门均研究漏水问题，却始终没有交换信息'], answerIndex: 0,
    keyElements: '至少两个部门＋同一具体问题＋分工＋实际信息交换',
    analysis: '供水和道路部门针对同一漏水问题分工且交换进度，四个要件齐全。同楼办公却问题不同、无交流，不符合；一部门两员工不满足部门数量；分别研究却没有信息交换，也缺明示要件。不能用人数多或地点接近替代部门协作。', review, sourceRefs,
  },
  {
    id: 'sample_definition_3', term: '主动提示（本题约定）',
    definition: '本题把主动提示定义为：服务方在用户提出求助之前，根据当前操作中已发现的具体困难，给出可执行的下一步建议。',
    question: '根据本题定义，下列属于主动提示的是哪一项？',
    options: ['用户尚未求助，工作人员发现其卡在身份验证，立即说明下一步操作', '用户询问后，工作人员才说明下一步操作', '工作人员未观察操作，仅循环播放与当前任务无关的广告', '发现用户操作困难，但只说不要着急而未给出办法'], answerIndex: 0,
    keyElements: '求助之前＋发现当前具体困难＋给出可执行建议',
    analysis: '在用户求助前发现验证困难并说明下一步，三个要件都具备。求助后解答缺少提前性；无关广告缺少当前具体困难及针对建议；只作安慰没有可执行步骤。服务态度友好本身不能代替本题定义要求的操作建议。', review, sourceRefs,
  },
  {
    id: 'sample_definition_4', term: '重复核验（本题约定）',
    definition: '本题把重复核验定义为：针对同一结果，至少再次使用原始材料独立检查，并记录本次检查结论。只复述他人结论不算。',
    question: '根据本题定义，下列属于重复核验的是哪一项？',
    options: ['针对首次校对的同一日期结果，第二位校对者重新查阅原件，独立复核并记录结论', '第二位人员只读前人的结论后签字', '检查者回忆原件内容，但没有再次查阅材料', '第二位人员重新查了原件，却没有记录检查结论'], answerIndex: 0,
    keyElements: '同一结果＋再次查原始材料＋独立检查＋记录结论',
    analysis: '再次查原件、独立检查同一日期并记录结果，符合全部要件。只读前人结论不独立；仅靠回忆没有再次使用原始材料；重新查阅却不记录仍缺明示条件。本题按约定定义判断，不将签字或重复说一遍当作重新核验。', review, sourceRefs,
  },
];

const philosophySource = '《公基》《常识》系统课（上册非法律部分）·20260201版';
export const SAMPLE_COMMON_SENSE_DRILLS: CommonSenseDrill[] = [
  {
    id: 'sample_common_1', topic: '哲学',
    question: '种植者先检测各块土地的实际含水量，再决定浇水方案，而不是照搬去年的用量。这主要体现了什么要求？',
    options: ['从客观实际出发作决策', '主观愿望决定土壤条件', '规律可以随意创造', '只要经验丰富就不需调查'], answerIndex: 0,
    rule: `${philosophySource}·物质与意识，PDF第12页（讲义第7页）`,
    analysis: '先调查土壤状况再制定方案，强调以客观实际作为认识和行动依据。主观愿望不能决定土地含水量，规律也不能随意创造；经验可提供参考，却不能替代对当前条件的调查。本题重点是决策依据，不是把过去经验一概否定。', review,
    sourceRefs: [{ label: philosophySource, location: 'PDF第12页（讲义第7页），物质与意识的辩证关系；场景与选项为原创' }],
  },
  {
    id: 'sample_common_2', topic: '哲学',
    question: '研究人员有明确目标，并通过实验改进设备，最终提高生产效率。这说明意识对物质的作用应如何实现？',
    options: ['通过实践把正确认识转化为改造世界的力量', '只要有愿望便可直接产生设备', '意识能够任意改变客观规律', '意识与行动之间没有联系'], answerIndex: 0,
    rule: `${philosophySource}·意识与实践，PDF第12、14页（讲义第7、9页）`,
    analysis: '目标和认识通过实验、改进设备等实践活动影响现实，体现意识的能动作用需要实践中介。愿望不能直接产生设备，能动性也不意味着任意改变规律；否认意识与行动联系则抹去认识对实践的指导。题目兼顾能动作用和客观条件。', review,
    sourceRefs: [{ label: philosophySource, location: 'PDF第12、14页（讲义第7、9页），正确意识指导实践、实践是发挥能动性的基本途径' }],
  },
  {
    id: 'sample_common_3', topic: '哲学',
    question: '零件性能都很好，但安装位置不合理，整机反而无法工作；重新协调各部分后，功能得到恢复。材料主要说明什么？',
    options: ['整体功能受各部分及其结构关系影响', '整体功能必然等于各部分功能简单相加', '只要某个零件优秀，整机就必然优秀', '整体与部分互不影响'], answerIndex: 0,
    rule: `${philosophySource}·整体与部分，PDF第14—15页（讲义第9—10页）`,
    analysis: '各零件性能不变而结构改变使整机功能变化，说明整体功能与部分之间的组织方式有关。不能机械相加，也不能用单一零件优秀推导整体必然优秀；互不影响更与装配改变整机功能的事实矛盾。本题不把整体优势写成无条件必然。', review,
    sourceRefs: [{ label: philosophySource, location: 'PDF第14—15页（讲义第9—10页），整体与部分的依存、影响及方法论；样板保留结构条件' }],
  },
  {
    id: 'sample_common_4', topic: '哲学',
    question: '某项训练在适当范围内有益，但超过身体承受限度反而造成损伤。要避免“过”和“不及”，应着重把握什么？',
    options: ['事物的度，坚持适度原则', '任何时候都完全不改变数量', '只看数量，不看性质和条件', '主观愿望越强，承受限度越不存在'], answerIndex: 0,
    rule: `${philosophySource}·适度原则，PDF第16页（讲义第11页）`,
    analysis: '同一训练在一定范围内有益，超出承受限度却带来损伤，重点是把握维持性质和适宜状态的数量界限。适度不等于停止一切数量变化，也不能只看数量而忽略条件；主观愿望更不能取消身体的客观限制。', review,
    sourceRefs: [{ label: philosophySource, location: 'PDF第16页（讲义第11页），质量互变的方法论、适度原则' }],
  },
  {
    id: 'sample_common_5', topic: '哲学',
    question: '草木的生长需要水分、温度等条件。人可以通过灌溉改善条件，却不能仅凭愿望让草木任意生长。这主要表明什么？',
    options: ['发挥主观能动性应尊重客观规律和条件', '尊重规律意味着人只能消极等待', '人能自由创造或取消自然规律', '意识能够脱离物质直接制造生长结果'], answerIndex: 0,
    rule: `${philosophySource}·规律客观性，PDF第13—14页（讲义第8—9页）`,
    analysis: '灌溉说明人可以主动利用和改善条件，生长仍受水温等条件制约则说明必须尊重客观规律。消极等待否认能动性，自由创造规律和仅凭意识制造结果又夸大能动性。材料要求在尊重规律的基础上积极行动。', review,
    sourceRefs: [{ label: philosophySource, location: 'PDF第13—14页（讲义第8—9页），规律客观性与主观能动性的辩证关系' }],
  },
  {
    id: 'sample_common_6', topic: '哲学',
    question: '上游用水变化会影响下游生态，下游治理也会反馈到全流域管理。因此制定治理方案应采取什么观点？',
    options: ['联系的观点，统筹相关环节及条件', '孤立的观点，只处理本地一处', '认为任意两事之间都必然有同样联系', '用主观想象替代对具体联系的调查'], answerIndex: 0,
    rule: `${philosophySource}·普遍联系，PDF第14—15页（讲义第9—10页）`,
    analysis: '上下游相互影响，要求把各环节放在流域联系中统筹考虑。孤立处理忽视真实关联；联系的普遍性不等于任何两事间都存在同样的直接联系；联系还要按客观情况调查，不能用想象任意拼接。正确观点需落实到具体条件。', review,
    sourceRefs: [{ label: philosophySource, location: 'PDF第14—15页（讲义第9—10页），联系的特点与方法论' }],
  },
];
