/* ============================================================================
 * v0.2.0 Wave 4 · 申论 16 套真题病历深挖 + 60 上位词 + 篇幅预算 + 20 公文 + 12 辩证立意
 * 数据事实严格源自《00_16套申论作答总览与共性错因分析.md》与《申论做题死规矩.md》
 * ========================================================================== */
import type { ShenlunPracticeItem } from './shenlunWorkshop.js';
import { V100_SHENLUN_DIALECTICAL_EXTRA } from './v100ContentExpansion.js';

export interface ShenlunHighRiskCase {
  id: string;
  setCode: string;
  paperName: string;
  questionNo: string;
  questionType: '单一题' | '综合题' | '公文写作' | '文章写作';
  score: number;
  fullScore: number;
  ratePct: number;
  rootCauseTag: '先细后粗' | '缺上位词' | '脱离材料' | '格式串位' | '立意跑偏';
  symptomSummary: string;
  fixRule: string;
}

export const SHENLUN_16SET_HIGH_RISK_CASES: ShenlunHighRiskCase[] = [
  {
    id: 'hr_01',
    setCode: '第11套',
    paperName: '2024 副省级',
    questionNo: 'Q1',
    questionType: '单一题',
    score: 4.5,
    fullScore: 10,
    ratePct: 45.0,
    rootCauseTag: '缺上位词',
    symptomSummary: '抽象做法归纳失灵，只抄表层细节，漏掉「外观创新 / 匠人精神 / 品牌价值 / 细分市场」等上位词。',
    fixRule: '执行「申4」：每条必戴 4–6 字动宾上位小标题，先总括属性再挂原词。',
  },
  {
    id: 'hr_02',
    setCode: '第11套',
    paperName: '2024 副省级',
    questionNo: 'Q3',
    questionType: '单一题',
    score: 6.5,
    fullScore: 15,
    ratePct: 43.3,
    rootCauseTag: '脱离材料',
    symptomSummary: '未先破题释义「两难」心态，对策漏掉材料中明确的观念与行业趋势要点。',
    fixRule: '执行「申1+申2」：先释义题干核心矛盾词，再逐段标注「观/趋/策」不漏要点。',
  },
  {
    id: 'hr_03',
    setCode: '第12套',
    paperName: '2024 地市级',
    questionNo: 'Q4',
    questionType: '单一题',
    score: 10.5,
    fullScore: 20,
    ratePct: 52.5,
    rootCauseTag: '缺上位词',
    symptomSummary: '问题与对策没分层归类（建设 vs 运营），漏掉核心规划、运营与培训要点。',
    fixRule: '执行「申5」：先按工作性质分大块（规划建设 / 运营管理 / 人员培训），块下再分条。',
  },
  {
    id: 'hr_04',
    setCode: '第10套',
    paperName: '2023 行政执法',
    questionNo: 'Q2',
    questionType: '公文写作',
    score: 11.0,
    fullScore: 20,
    ratePct: 55.0,
    rootCauseTag: '先细后粗',
    symptomSummary: '「无人经济」发言提纲：开头成效列了 5 条占满篇幅，挤掉后半「建议」具体措施。',
    fixRule: '执行「申1」算格子配额：成效压在 1/3 篇幅内，后半建议必须留足 150+ 字写实动作。',
  },
  {
    id: 'hr_05',
    setCode: '第16套',
    paperName: '2025 行政执法',
    questionNo: 'Q4',
    questionType: '公文写作',
    score: 11.0,
    fullScore: 20,
    ratePct: 55.0,
    rootCauseTag: '先细后粗',
    symptomSummary: '西瑞药业谈话提纲：硬把铺垫（食堂菜品丰富）当成效，库房硬件抄太多挤爆问题与建议。',
    fixRule: '执行「申1+申3」：450 字严格分配「成效 120 + 问题 140 + 建议 140」，砍掉双人双锁与黄色牌细节。',
  },
  {
    id: 'hr_06',
    setCode: '第07套',
    paperName: '2022 行政执法',
    questionNo: 'Q5',
    questionType: '公文写作',
    score: 17.0,
    fullScore: 30,
    ratePct: 56.7,
    rootCauseTag: '脱离材料',
    symptomSummary: '公开信：前段大段复述事件经过，后段自行编造材料没有的处罚（给予行政处分 / 当饲料）。',
    fixRule: '严守材料边界：禁止自创超越材料权限的处罚结果或处置去向。',
  },
  {
    id: 'hr_07',
    setCode: '第04套',
    paperName: '2021 地市级',
    questionNo: 'Q4',
    questionType: '单一题',
    score: 11.5,
    fullScore: 20,
    ratePct: 57.5,
    rootCauseTag: '脱离材料',
    symptomSummary: 'Z 市人行道问题 + 建议：缺上位总括词，对策脱离材料自创（「禁止人行道有树」），漏具体做法。',
    fixRule: '对策必须从问题反推且合乎城建常识（如合理修枝/树池防护），绝不拍脑袋自创禁用。',
  },
  {
    id: 'hr_08',
    setCode: '第01套',
    paperName: '2025 行政执法',
    questionNo: 'Q4',
    questionType: '公文写作',
    score: 12.0,
    fullScore: 20,
    ratePct: 60.0,
    rootCauseTag: '先细后粗',
    symptomSummary: '同一套西瑞药业谈话提纲重做仍拿 12 分：库房铺垫过多、建议写入「强制性要求食堂节约」违背政务常识。',
    fixRule: '改掉「强制命令群众/员工」套话，改为「宣传引导、分类回收、专人维护更新橱窗」。',
  },
  {
    id: 'hr_09',
    setCode: '第14套',
    paperName: '2025 副省级',
    questionNo: 'Q2',
    questionType: '综合题',
    score: 6.0,
    fullScore: 10,
    ratePct: 60.0,
    rootCauseTag: '格式串位',
    symptomSummary: '词句理解未按「释义—分析—总结」三步展开，关键概念遗漏。',
    fixRule: '解释型综合题锁死三段式：表层本义 + 材料深意（影响/原因）+ 总结对策。',
  },
  {
    id: 'hr_10',
    setCode: '第15套',
    paperName: '2025 地市级',
    questionNo: 'Q4',
    questionType: '公文写作',
    score: 12.0,
    fullScore: 20,
    ratePct: 60.0,
    rootCauseTag: '格式串位',
    symptomSummary: '案由与建议混写（把建议放进案由），漏「重科研轻科普」核心背景，且将「元科普」误作「原科普」。',
    fixRule: '执行「申5+申6」：划清案由/问题/建议段落边界，写完留 1 分钟专查专有名词错别字。',
  },
  {
    id: 'hr_11',
    setCode: '第03套',
    paperName: '2021 副省级',
    questionNo: 'Q5',
    questionType: '文章写作',
    score: 21.0,
    fullScore: 35,
    ratePct: 60.0,
    rootCauseTag: '立意跑偏',
    symptomSummary: '改革的务实与理性主题：3 个分论点漏掉核心抽象层面，偏重复述材料案例、说理单薄。',
    fixRule: '执行「作2+作3」：比材料高半层抽离 3 个维度，分论点段按「1:2:2」分配（约 230–250 字/段）。',
  },
  {
    id: 'hr_12',
    setCode: '第11套',
    paperName: '2024 副省级',
    questionNo: 'Q5',
    questionType: '文章写作',
    score: 21.0,
    fullScore: 35,
    ratePct: 60.0,
    rootCauseTag: '立意跑偏',
    symptomSummary: '旧物修复与公众教育抽象主题：只贴故事案例当分论点，全篇复用名言与「必由之路」排比壳。',
    fixRule: '执行「作1」：同一名言全篇最多 1 次，砍掉 60 字万能排比壳，换成「为什么+机制怎么搭」真说理。',
  },
  {
    id: 'hr_13',
    setCode: '第12套',
    paperName: '2024 地市级',
    questionNo: 'Q5',
    questionType: '文章写作',
    score: 21.0,
    fullScore: 35,
    ratePct: 60.0,
    rootCauseTag: '立意跑偏',
    symptomSummary: '平凡与卓越辩证主题：分论点仅停留在单个平凡人物事迹，缺乏「坚守/积淀/超越」梯度跃升。',
    fixRule: '搭建「平凡积淀—专业突破—时代成就」三层递进分论点，每例限 50–70 字浓缩。',
  },
  {
    id: 'hr_14',
    setCode: '第14套',
    paperName: '2025 副省级',
    questionNo: 'Q5',
    questionType: '文章写作',
    score: 21.5,
    fullScore: 35,
    ratePct: 61.4,
    rootCauseTag: '立意跑偏',
    symptomSummary: '副省抽象思辨卷：分论点只中 1 个核心层面、漏 2 个层面，且多处错别字未通读校对。',
    fixRule: '执行「作4」：完稿后留 3 分钟专查错别字与写反词（如「办好事/好办事」），先保住 2–3 分卷面分。',
  },
];

export interface SuperordinateDrill {
  id: string;
  domain: '民生服务' | '数字治理' | '产业发展' | '法治监管' | '文化生态' | '基层减负';
  materialCue: string;
  naiveCopy: string;
  heading4to6: string;
  distractors: [string, string, string];
  reason: string;
}

const RAW_SUPERORDINATE_DRILLS: Array<Omit<SuperordinateDrill, 'id'>> = [
  // 1. 民生服务 (10)
  { domain: '民生服务', materialCue: '为独居老人安装一键呼救终端、开展助餐送餐与定期上门巡诊。', naiveCopy: '装一键呼救并送饭看病。', heading4to6: '优化养老服务', distractors: ['加强基础设施', '强化工业监管', '深化财税改革'], reason: '助餐、巡诊、呼叫均属养老服务供给，上位动词+宾语为「优化养老服务」。' },
  { domain: '民生服务', materialCue: '依托小程序收集职工诉求、举办职工恳谈会解决子女暑托难题。', naiveCopy: '建小程序和开会管带娃。', heading4to6: '倾听职工心声', distractors: ['扩大招商引资', '严格执法程序', '保护历史古迹'], reason: '对应《死规矩·申4》真题示例：先戴「倾听职工心声」再接小程序收集与托育落地。' },
  { domain: '民生服务', materialCue: '税务部门联合商超与社区建 15 分钟缴费服务圈，开设全天候帮办窗口。', naiveCopy: '去超市边上开周末窗口。', heading4to6: '拓展服务触角', distractors: ['实施价格管制', '收缩网点规模', '取消线下渠道'], reason: '物理下沉+延时办体现空间与时间触角延伸，比单抄「超市窗口」高半层。' },
  { domain: '民生服务', materialCue: '建立「办不成事」反映窗口，专窗督办历史遗留跨部门疑难审批。', naiveCopy: '设一个专管疑难的窗口。', heading4to6: '健全兜底问责', distractors: ['减少窗口数量', '精简人员编制', '扩大广告宣传'], reason: '「办不成事」窗口核心作用是难题兜底与反向倒逼责任落实。' },
  { domain: '民生服务', materialCue: '卫生院与三甲医院建立远程会诊，开通急救转诊绿色通道。', naiveCopy: '连网看病并设急救通道。', heading4to6: '促进医疗均衡', distractors: ['发展重化工业', '增加行政收费', '限制跨区就诊'], reason: '远程会诊与转诊绿色通道直接指向优质医疗资源下沉与均衡供给。' },
  { domain: '民生服务', materialCue: '社区开设四点半课堂、老年大学书画班及周末亲子公益课。', naiveCopy: '下午教小孩写作业并教老人画画。', heading4to6: '丰富公共供给', distractors: ['实行强制缴费', '削减文体场所', '推动地产开发'], reason: '覆盖「一老一小」多层次文教托育需求，宜用「丰富公共供给 / 健全一老一小服务」。' },
  { domain: '民生服务', materialCue: '设立新就业群体暖心驿站，提供免费饮水、手机充电、临时休憩与热饭设施。', naiveCopy: '给外卖员建屋子喝水充电。', heading4to6: '做实暖心保障', distractors: ['加重罚款标准', '禁止骑手进社区', '抬高平台抽成'], reason: '面向快递外卖员群体生活便利支持，上位概括为「做实暖心保障 / 精准关爱保障」。' },
  { domain: '民生服务', materialCue: '推行义务教育学区联盟集体备课与骨干教师轮岗交流机制。', naiveCopy: '好老师换学校上课一起备课。', heading4to6: '均衡师资配置', distractors: ['缩减办学规模', '实行末位淘汰', '提高学费标准'], reason: '校际轮岗与联合教研抓手直指师资均衡与教育公平。' },
  { domain: '民生服务', materialCue: '开通无障碍公交专线，在老旧小区单元门口加装防滑坡道与安全扶手。', naiveCopy: '改公交和装坡道扶手。', heading4to6: '推进适老无碍', distractors: ['扩建大型商圈', '严惩违章停车', '增加绿化面积'], reason: '交通专线+居家门口设施改善，上位总括词为「推进适老无碍 / 完善无障碍环境」。' },
  { domain: '民生服务', materialCue: '针对返乡农民工开展电工、育婴师、电商直播等订单式免费技能培训。', naiveCopy: '教老乡学电工和搞直播。', heading4to6: '赋能技能就业', distractors: ['鼓励盲目跨省', '削减培训预算', '取消岗位补贴'], reason: '订单式技能培训旨在提升就业匹配度与增收能力，凝练为「赋能技能就业 / 开展精准培训」。' },

  // 2. 数字治理 (10)
  { domain: '数字治理', materialCue: '接入交通信号、井盖传感与视频 AI 识别系统，24 小时自动派单处置异常。', naiveCopy: '装摄像头井盖传感器自动派单。', heading4to6: '推进智慧治理', distractors: ['依赖人工巡夜', '扩充交警编制', '减少设备投入'], reason: '传感监测+AI 识别+自动派单是典型的「智慧化治理 / 数字赋能治理」。' },
  { domain: '数字治理', materialCue: '打通医保、社保、公安多部门数据库，群众办迁移证不再跑腿开证明。', naiveCopy: '电脑联网不用自己去开证明。', heading4to6: '破除数据壁垒', distractors: ['增加纸质证明', '要求现场核验', '分割信息系统'], reason: '跨部门库打通与免开证明对应「破除数据壁垒 / 实现信息共享」。' },
  { domain: '数字治理', materialCue: '建立「扫码入企」系统，执法人员入企必扫码留痕、部门联合一次完成检查。', naiveCopy: '去企业先扫码并一起检查。', heading4to6: '规范智慧监管', distractors: ['增加抽查频次', '取消行政审批', '要求企业填报'], reason: '扫码留痕+综合查一次既体现数字化监督，又减轻企业迎检负担。' },
  { domain: '数字治理', materialCue: '在政务大厅上线数字人导办与 24 小时自助打印终端，引导老年人专人帮办。', naiveCopy: '放机器和数字人配帮办人员。', heading4to6: '数字适老并行', distractors: ['淘汰全部人工', '取消线上办事', '缩短办理时长'], reason: '智能终端提效+专人兜底适老，体现效率与温度兼顾的「数字适老并行」。' },
  { domain: '数字治理', materialCue: '上线县乡村三级通用电子台账，取消 38 个微信打卡群，数据一次填报多方共用。', naiveCopy: '删掉微信群用通用电脑表格。', heading4to6: '数字减负增效', distractors: ['增设日报打卡', '严厉问责村干', '退回手写台账'], reason: '压缩指尖形式主义并统一源头台账，上位词为「数字减负增效 / 精简报表负担」。' },
  { domain: '数字治理', materialCue: '打造 12345 热线工单智能分派引擎，对高频投诉区域自动触发专题预警。', naiveCopy: '热线用电脑分单和发提醒。', heading4to6: '强化智能预警', distractors: ['关闭投诉渠道', '延后处理周期', '由群众自行解决'], reason: '大数据分派+高频投诉前置预警，可提炼为「强化智能预警 / 提升响应精度」。' },
  { domain: '数字治理', materialCue: '推行「一网通办」电子证照库互认，企业设立核验压缩至半个工作日。', naiveCopy: '电子证照通用办证只用半天。', heading4to6: '深化一网通办', distractors: ['恢复纸质盖章', '延长公示期限', '增设前置审批'], reason: '电子证照互认+压缩审批时长正是政务服务改革的高频标准词「深化一网通办」。' },
  { domain: '数字治理', materialCue: '利用无人机航拍结合卫星遥感对比农田变化，精准识别违法占地苗头。', naiveCopy: '用无人机天上拍有没有占耕地。', heading4to6: '立体精准巡查', distractors: ['停止农业补贴', '扩大建设用地', '减少监测点位'], reason: '空天地一体化遥感巡查突出技术立体防控，概括为「立体精准巡查 / 非现场监管」。' },
  { domain: '数字治理', materialCue: '搭建线上农技问诊平台，专家通过视频连线手把手指导农户病虫害防治。', naiveCopy: '视频连线教农民怎么治虫子。', heading4to6: '科技云端助农', distractors: ['限制农药销售', '减少专家下乡', '改种单一作物'], reason: '视频连线技术指导服务农业生产，上位词为「科技云端助农 / 创新服务模式」。' },
  { domain: '数字治理', materialCue: '对城市地下管网布设液位流量传感器，汛前自动模拟内涝风险并生成清淤清单。', naiveCopy: '地下管子装探头提前算出哪会淹水。', heading4to6: '前置风险防控', distractors: ['灾后再组织抽水', '削减排水投入', '封闭路面交通'], reason: '传感器监测+灾前风险预判体现防灾减灾关口前移。' },

  // 3. 产业发展 (10)
  { domain: '产业发展', materialCue: '老茶厂聘请美院设计团队重新打造国风轻奢铁盒与便携冷泡小包装。', naiveCopy: '请人换漂亮盒子和做小包装。', heading4to6: '推动外观创新', distractors: ['压低茶叶售价', '缩减茶园面积', '放弃传统茶园'], reason: '对应 2024 副省 Q1 核心失分点：设计包装+小包装属于「外观/产品创新」。' },
  { domain: '产业发展', materialCue: '老手艺人坚持手工拣梗、炭火足火慢焙，三十年不偷减一道制作工序。', naiveCopy: '老师傅用手工挑茶不偷懒。', heading4to6: '坚守匠人精神', distractors: ['全面改用机器', '追求盲目扩产', '削减质检流程'], reason: '对应 2024 副省 Q1 高分上位词：不偷工减料、精益求精即为「坚守匠人精神」。' },
  { domain: '产业发展', materialCue: '将地方特产纳入地理标志保护，统一授权商标与溯源防伪二维码提升溢价。', naiveCopy: '贴地理标志牌和防伪码卖得贵点。', heading4to6: '提升品牌价值', distractors: ['贴牌代工贴低价', '取消产品分级', '降低质量标准'], reason: '地理标志+统一品控+防伪溯源旨在做大「品牌价值 / 商标保护」。' },
  { domain: '产业发展', materialCue: '针对年轻健身与办公熬夜群体推出零糖高蛋白系列及 5 克便携试用装。', naiveCopy: '给健身和熬夜的人做零糖小袋。', heading4to6: '深耕细分市场', distractors: ['推行单一老品', '涨价限制购买', '忽略用户画像'], reason: '按不同人群消费场景精准切割需求，上位总括为「深耕细分市场」。' },
  { domain: '产业发展', materialCue: '园区引入上下游 12 家配套企业，实现芯片封装从原料到检测不出园。', naiveCopy: '把做前后工序的厂都招进园里。', heading4to6: '强化延链补链', distractors: ['关停传统车间', '提高土地租金', '减少园区绿地'], reason: '上下游协同集聚、降本增效对应经济高频标准词「延链补链强链」。' },
  { domain: '产业发展', materialCue: '高校科研团队携带专利入股中试基地，享受成果转化收益 70% 归个人及团队。', naiveCopy: '老师拿专利入股分七成收益。', heading4to6: '加速成果转化', distractors: ['禁止教师创业', '取消专利评估', '回收科研奖励'], reason: '中试孵化+赋权激励打通科研到产品「最后一公里」，核心上位词为「加速成果转化」。' },
  { domain: '产业发展', materialCue: '引导老旧服装厂上线智能吊挂与绿色印染改造，并非一刀切关停传统制造。', naiveCopy: '老厂换新机器搞环保继续干。', heading4to6: '赋能传统焕新', distractors: ['淘汰全部制造业', '只上马虚拟概念', '扩大高耗能产线'], reason: '对应「先立后破」中央口径：数智化绿色化改造推动「传统产业焕新」。' },
  { domain: '产业发展', materialCue: '农文旅园区串联非遗手工体验、认领一分田与夜间露营市集拉动二次消费。', naiveCopy: '把做手工、种菜和露营摆在一起卖。', heading4to6: '促进业态融合', distractors: ['单一门票经济', '严格限制夜游', '拆除文旅设施'], reason: '跨界体验丰富消费链条，上位词为「促进业态融合 / 丰富消费场景」。' },
  { domain: '产业发展', materialCue: '由村集体经济合作社统一收储闲置农房，引入专业团队运营康养民宿并保底分红。', naiveCopy: '村里统一租旧房子给外边开民宿。', heading4to6: '盘活闲置资源', distractors: ['强制低价收回', '拆房复垦荒地', '禁止外来租户'], reason: '集约收储+引入运营+利益联结，凝练为「盘活闲置资源 / 壮大集体经济」。' },
  { domain: '产业发展', materialCue: '搭建政银企常态化融资对接平台，推出纯信用「科创贷」与财政贴息支持。', naiveCopy: '政府牵头让银行不用抵押借钱给企业。', heading4to6: '强化金融护航', distractors: ['严控企业贷款', '取消贴息政策', '收紧准入门槛'], reason: '解决中小微企业融资难融资贵，宜概括为「强化金融护航 / 拓宽融资渠道」。' },

  // 4. 法治监管 (10)
  { domain: '法治监管', materialCue: '制定高空抛物、电动自行车进楼入户管理办法及物业连带监督细则。', naiveCopy: '写清楚不能往楼下扔东西和推车进楼。', heading4to6: '完善制度规范', distractors: ['取消小区巡逻', '减轻物业责任', '由业主自发协调'], reason: '细化管理规约与权责边界属于典型的「完善制度规范 / 健全制度法规」。' },
  { domain: '法治监管', materialCue: '对于初次轻微违规且及时配合整改的小店免予行政罚款，下发责令改正提示单。', naiveCopy: '小店头一次犯错改了就不罚款。', heading4to6: '推行柔性执法', distractors: ['坚持顶格重罚', '取消执法检查', '口头表扬违规者'], reason: '安徽 C 卷执法必背概念：包容审慎与首违不罚应概括为「推行柔性执法」。' },
  { domain: '法治监管', materialCue: '建立违法违规企业信用黑名单，与政府采购、贷款授信和评优挂钩联合惩戒。', naiveCopy: '把违法的写上黑名单不让贷不到款。', heading4to6: '强化信用惩戒', distractors: ['简化信用评价', '实行无差别对待', '封存执法记录'], reason: '信用分级分类+联合失信惩戒，上位词为「强化信用惩戒 / 提高违法成本」。' },
  { domain: '法治监管', materialCue: '西瑞药业将危险废弃物委托给具备专业资质的第三方单位并签订书面处置合同。', naiveCopy: '花钱找有牌照的公司签合同拉走废料。', heading4to6: '规范合规处置', distractors: ['鼓励厂内焚烧', '卖给普通废品站', '随意填埋处理'], reason: '紧扣《死规矩》第 16 套 Q4 核心原词：核实资质+签书面合同 = 「规范危废处置 / 落实主体责任」。' },
  { domain: '法治监管', materialCue: '市场监管、公安、农业农村部门开展「亮证联合执法」，健全跨部门行刑衔接。', naiveCopy: '几个局一起亮证抓违法严重的送公安。', heading4to6: '深化协同执法', distractors: ['各自为战单查', '下放刑事侦查权', '减少部门联动'], reason: '联合执法+行刑衔接打破九龙治水，上位词为「深化协同执法 / 凝聚监管合力」。' },
  { domain: '法治监管', materialCue: '在社区设立法律明白人工作室，开展以案释法微课堂化解邻里与合同纠纷。', naiveCopy: '派懂法的人在小区讲案子劝和邻居。', heading4to6: '厚植基层法治', distractors: ['严厉治安拘留', '引导全部诉讼', '撤除调解室'], reason: '普法宣传与源头调解下沉基层，上位提炼为「厚植基层法治 / 强化普法调解」。' },
  { domain: '法治监管', materialCue: '严禁未佩戴安全头盔与非法改装电池上路，交警开展重点时段定点与流动查纠。', naiveCopy: '抓不戴头盔和改电池的电瓶车。', heading4to6: '严守安全底线', distractors: ['禁止电动骑行', '取消交通标志', '只重宣传不整治'], reason: '靶向查处安全隐患行为，宜总括为「严守安全底线 / 强化专项整治」。' },
  { domain: '法治监管', materialCue: '推行餐饮后厨「互联网+明厨亮灶」，群众手机下单可实时查看后厨洗切流程。', naiveCopy: '让买外卖的能在手机上看饭店洗菜做饭。', heading4to6: '引入社会监督', distractors: ['隐藏后厨加工', '仅靠内部抽检', '涨价提高卫生费'], reason: '阳光透明倒逼商家自律并动员消费者参与，概括为「引入社会监督 / 实行阳光共治」。' },
  { domain: '法治监管', materialCue: '公布行政处罚自由裁量权基准，防止同类违法出现「同案不同罚」或畸轻畸重。', naiveCopy: '规定清楚罚多少钱免得执法人员看心情罚。', heading4to6: '规范自由裁量', distractors: ['扩大执法弹性', '废止处罚条例', '允许私下议价'], reason: '压缩人为弹性空间、保障程序公平，上位标准表述为「规范自由裁量」。' },
  { domain: '法治监管', materialCue: '推行全过程执法记录仪佩戴和法制审核，重大处罚决定须经集体讨论。', naiveCopy: '带着录像机执法重要决定大家一起定。', heading4to6: '完善程序约束', distractors: ['提倡口头办案', '个人快速定案', '免除记录存档'], reason: '全程留痕+法制审核+集体讨论直接保障依法行政程序正义。' },

  // 5. 文化生态 (10)
  { domain: '文化生态', materialCue: '修缮破损的民国老街屋面，保留原始青砖肌理的同时植入独立书店与非遗工坊。', naiveCopy: '把破老房子修旧了开书店卖手艺。', heading4to6: '推动活化利用', distractors: ['全部推倒重建', '封闭谢绝参观', '改建高层商业'], reason: '保护历史风貌并注入现代业态，文化类题库标准上位词为「推动活化利用」。' },
  { domain: '文化生态', materialCue: '利用 AI 高清修复与三维扫描为敦煌脆弱洞窟建立永久数字档案库并线上漫游。', naiveCopy: '用电脑扫描老壁画存进网里给网友看。', heading4to6: '数字赋能传承', distractors: ['扩大洞窟限流拆围', '停止科研维护', '改用油漆涂描'], reason: '三维采集与云端展陈兼具保护与传播双效，凝练为「数字赋能传承」。' },
  { domain: '文化生态', materialCue: '开展「非遗进校园」与青年传承人研修班，鼓励老匠人与高职院校结对带徒。', naiveCopy: '请老师傅去学校教年轻人做手艺。', heading4to6: '培育传承梯队', distractors: ['严格家族保密', '减少非遗展演', '撤销相关专业'], reason: '解决青黄不接问题、培育新生代传人，上位概括为「培育传承梯队 / 壮大人才队伍」。' },
  { domain: '文化生态', materialCue: '实施矿山生态修复，将废弃采石场复绿改建为矿坑公园，引入生态研学游。', naiveCopy: '把挖空的山坑种树变成公园带小孩学知识。', heading4to6: '深化生态修复', distractors: ['继续加码开采', '简单填埋垃圾', '禁止市民游览'], reason: '治理伤疤+转化生态产品价值，总括词为「深化生态修复 / 践行两山转化」。' },
  { domain: '文化生态', materialCue: '推行流域上下游生态补偿协议，水质不达标由上游赔付下游、达标则由下游反哺。', naiveCopy: '水脏了上游赔下游钱、干净了下游给钱。', heading4to6: '健全生态补偿', distractors: ['关停沿线全部农业', '各自排污互不管', '仅靠环保局约谈'], reason: '横向财政利益调节机制，正是标准申论词「健全生态补偿机制」。' },
  { domain: '文化生态', materialCue: '清理湿地公园过度商业化的夜市大排档，退渔还湿恢复本地沉水植物群落。', naiveCopy: '拆掉河边大排档把鱼塘变回草地湿地。', heading4to6: '严护生态空间', distractors: ['增建滨水游乐场', '加大商业出租', '引进外来观赏鱼'], reason: '减法退出过度干扰并恢复本土生境，上位词为「严护生态空间 / 系统退渔还湿」。' },
  { domain: '文化生态', materialCue: '提炼城市红色记忆与工业遗址故事，编排沉浸式实景微剧场增强青年群体共鸣。', naiveCopy: '编排好看的短剧在老厂房里演给年轻人看。', heading4to6: '创新叙事表达', distractors: ['照本宣科念史料', '拆除老旧厂房', '只印纯文字折页'], reason: '以受众喜闻乐见方式讲活文化故事，凝练为「创新叙事表达 / 丰富传播形式」。' },
  { domain: '文化生态', materialCue: '在社区设立垃圾分类积分兑换驿站，居民按要求投放可积攒积分兑换生活用品。', naiveCopy: '分好垃圾能换洗衣粉肥皂小礼品。', heading4to6: '引导绿色习惯', distractors: ['撤掉分类垃圾桶', '全部混装清运', '直接翻倍收物业费'], reason: '正向激励培育环保意识与行动习惯，宜总结为「引导绿色习惯 / 激励公众参与」。' },
  { domain: '文化生态', materialCue: '邀请院士专家撰文用通俗易懂日常实例解读前沿科技突破，纠正「重科研轻科普」。', naiveCopy: '请大专家写接地气的文章做元科普。', heading4to6: '做强优质科普', distractors: ['减少基础科研投入', '禁止专家发声', '使用晦涩专业术语'], reason: '对应第 15 套地市 Q4「元科普」热点：推动科研与科普双翼齐飞。' },
  { domain: '文化生态', materialCue: '村规民约明确抵制大操大办高额彩礼，评比「文明家庭」「好婆婆」上红榜激励。', naiveCopy: '村里定规矩不准乱随礼并夸好人家。', heading4to6: '培育文明乡风', distractors: ['取消传统节庆', '强制干预个人婚姻', '增加宴席税费'], reason: '移风易俗、涵养乡风文明的规范概括词。' },

  // 6. 基层减负 (10)
  { domain: '基层减负', materialCue: '出台乡镇（街道）履职事项清单，明确哪些归乡镇牵头、哪些由上级部门自行承接。', naiveCopy: '列张单子写明白镇上管啥不管啥。', heading4to6: '明晰权责边界', distractors: ['向下级层层转嫁', '撤销乡镇工作站', '扩大考核加分项'], reason: '解决属地责任无限泛化问题，上位词固定为「明晰权责边界 / 实行清单管理」。' },
  { domain: '基层减负', materialCue: '推行考核精简，将多头检查合并成年度综合评估，避免年终频繁迎检做台账。', naiveCopy: '年底少来几次合并着考别光查本子。', heading4to6: '精简考核评估', distractors: ['实行每周排名', '增加材料厚重度', '禁止基层创新'], reason: '压缩无效台账考核、让基层腾出精力抓实事。' },
  { domain: '基层减负', materialCue: '严禁上级业务部门随意通过微信群临时派活要求基层一小时内报数拍照。', naiveCopy: '不准在微信群乱催表要求拍照片交差。', heading4to6: '遏制指尖返潮', distractors: ['全面禁用政务微信', '延长每日加班时限', '加重临时填报罚则'], reason: '对应基层数字减负工作简报核心痛点：严防「变相回流」，需「遏制指尖返潮」。' },
  { domain: '基层减负', materialCue: '规范村级组织门口悬挂牌子上限，清理无效「一票否决」与冗余创建示范标牌。', naiveCopy: '摘掉村委会门口多余的十几块牌子。', heading4to6: '规范挂牌清理', distractors: ['增设示范创建牌', '翻新门口灯箱', '取消窗口便民标'], reason: '典型基层减负标准举措：「清理冗余挂牌 / 遏制形式主义」。' },
  { domain: '基层减负', materialCue: '推广社区专职网格员与警格「双向联动」，复杂矛盾由民警和司法所联合下沉兜底。', naiveCopy: '网格员管不了的事叫警察和司法所一块来。', heading4to6: '强化网格联动', distractors: ['无限加码网格职责', '取消入户走访', '由社区自行强制执行'], reason: '赋能基层而非甩锅，通过条块联动解决基层有责无权难题。' },
  { domain: '基层减负', materialCue: '建立「吹哨报到」响应机制，街镇发现跨部门顽疾一键吹哨、区级职能局限时到场。', naiveCopy: '镇里解决不了点按钮叫上级局过来。', heading4to6: '健全吹哨报到', distractors: ['要求基层自行协调', '延后部门到场时间', '关闭跨级反馈'], reason: '规范称谓即「街乡吹哨、部门报到」快速响应机制。' },
  { domain: '基层减负', materialCue: '为乡镇年轻干部配备「导师帮带」，通过定期谈心缓解基层考核压力与职业倦怠。', naiveCopy: '找老同志带着新干部多聊天别泄气。', heading4to6: '加强严管厚爱', distractors: ['忽视年轻干部成长', '一律下派偏远村组', '只问结果不问难处'], reason: '传帮带+心理关怀+容错激励属于干部队伍建设的高分表述「坚持严管厚爱 / 完善激励关爱」。' },
  { domain: '基层减负', materialCue: '取消机械学习积分排名与强制打卡截图，提倡结合日常调解实绩折算培训学时。', naiveCopy: '不逼着每天手机刷分截图而是看干实事。', heading4to6: '注重实绩导向', distractors: ['提高每日打卡积分', '增加线上理论考试', '实行截图通报批评'], reason: '破除「痕迹主义」、树立重实干重实绩考核风向标。' },
  { domain: '基层减负', materialCue: '统筹办公经费与人员编制向人口密集街道倾斜，确保一线服务人员有钱有编办事。', naiveCopy: '多给街道办拨钱加人手好干活。', heading4to6: '推动资源下沉', distractors: ['回收基层经费统筹', '压减社区窗口编制', '要求志愿者替岗'], reason: '人财物向基层一线倾斜，规范概括为「推动资源下沉 / 强化基层保障」。' },
  { domain: '基层减负', materialCue: '组织村居书记赴先进示范村跟班实训一个月，回村后开展老带新数字工具实操辅导。', naiveCopy: '村支书去外地学回来再教老村干用电脑。', heading4to6: '提升实战能力', distractors: ['停发老同志补贴', '照搬外地全部模式', '只上线上网课'], reason: '针对简报中「老同志电脑实操生疏」短板，对症提炼「提升实战能力 / 强化技能赋能」。' },
];

function rotateDistractors(
  heading: string,
  distractors: [string, string, string],
  seed: number,
): { options: [string, string, string, string]; answerIndex: number } {
  const answerIndex = seed % 4;
  const arr = [...distractors];
  arr.splice(answerIndex, 0, heading);
  return {
    options: [arr[0], arr[1], arr[2], arr[3]],
    answerIndex,
  };
}

export const SHENLUN_SUPERORDINATE_DRILLS: Array<
  SuperordinateDrill & {
    options: [string, string, string, string];
    answerIndex: number;
  }
> = RAW_SUPERORDINATE_DRILLS.map((item, idx) => {
  const { options, answerIndex } = rotateDistractors(item.heading4to6, item.distractors, idx);
  return {
    id: `sl_sup_${String(idx + 1).padStart(2, '0')}`,
    ...item,
    options,
    answerIndex,
  };
});

export function buildSuperordinateBatch(
  count = 10,
  domain?: SuperordinateDrill['domain'] | '全部',
) {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError('count 必须是非负整数');
  }
  const pool =
    domain && domain !== '全部'
      ? SHENLUN_SUPERORDINATE_DRILLS.filter((d) => d.domain === domain)
      : SHENLUN_SUPERORDINATE_DRILLS;
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

/* ----------------------------------------------------------------------------
 * 包 4.3 · 复合题篇幅预算分配器（彻底防「先细后粗」挤爆格子）
 * -------------------------------------------------------------------------- */
export interface ShenlunBudgetModuleInput {
  id: string;
  label: string;
  weight: number;
  isIntroOrBackground?: boolean;
}

export interface ShenlunBudgetAllocationItem extends ShenlunBudgetModuleInput {
  allocatedChars: number;
  pct: number;
  gridRows: number;
}

export interface ShenlunSpaceBudgetResult {
  totalLimit: number;
  safeMaxChars: number;
  titleReservedChars: number;
  allocatableChars: number;
  allocations: ShenlunBudgetAllocationItem[];
  introSharePct: number;
  warnings: string[];
}

export const SHENLUN_BUDGET_PRESETS: Array<{
  id: string;
  label: string;
  totalLimit: number;
  includeTitle: boolean;
  modules: ShenlunBudgetModuleInput[];
}> = [
  {
    id: 'preset_xirui_450',
    label: '450字谈话/汇报提纲（西瑞药业模板）',
    totalLimit: 450,
    includeTitle: true,
    modules: [
      { id: 'effect', label: '成绩/亮点成效', weight: 28, isIntroOrBackground: true },
      { id: 'problem', label: '突出问题原词', weight: 36 },
      { id: 'advice', label: '可落地建议对策', weight: 36 },
    ],
  },
  {
    id: 'preset_unmanned_450',
    label: '450字发言提纲（无人经济模板）',
    totalLimit: 450,
    includeTitle: true,
    modules: [
      { id: 'effect', label: '进展成效与痛点铺垫', weight: 30, isIntroOrBackground: true },
      { id: 'advice', label: '规范与引导核心建议', weight: 70 },
    ],
  },
  {
    id: 'preset_essay_1000',
    label: '1000字大作文黄金比例（1:2:2）',
    totalLimit: 1000,
    includeTitle: true,
    modules: [
      { id: 'intro', label: '开头亮明中心论点', weight: 14, isIntroOrBackground: true },
      { id: 'arg1', label: '分论点一（道理+缩例+回扣）', weight: 25 },
      { id: 'arg2', label: '分论点二（道理+缩例+回扣）', weight: 25 },
      { id: 'arg3', label: '分论点三（道理+缩例+回扣）', weight: 24 },
      { id: 'ending', label: '结尾升华收束', weight: 12 },
    ],
  },
];

export function computeShenlunSpaceBudget(
  totalLimit: number,
  modules: ShenlunBudgetModuleInput[],
  includeTitle = true,
): ShenlunSpaceBudgetResult {
  const safeTotal = Math.max(100, Math.min(2000, Math.round(totalLimit || 450)));
  const safeMaxChars = Math.floor(safeTotal * 0.94);
  const titleReservedChars = includeTitle ? (safeTotal >= 800 ? 25 : 20) : 0;
  const closingReserve = includeTitle && safeTotal < 800 ? 15 : 0;
  const allocatableChars = Math.max(60, safeMaxChars - titleReservedChars - closingReserve);

  const positiveWeightSum = modules.reduce((sum, m) => sum + Math.max(1, m.weight), 0) || 1;
  const allocations: ShenlunBudgetAllocationItem[] = modules.map((m) => {
    const share = Math.max(1, m.weight) / positiveWeightSum;
    const allocatedChars = Math.round(allocatableChars * share);
    return {
      ...m,
      allocatedChars,
      pct: Math.round(share * 100),
      gridRows: Math.max(1, Math.ceil(allocatedChars / 25)),
    };
  });

  const introSharePct = allocations
    .filter((a) => a.isIntroOrBackground)
    .reduce((sum, a) => sum + a.pct, 0);

  const warnings: string[] = [];
  if (introSharePct > 35) {
    warnings.push(`背景/成效模块占 ${introSharePct}%（超过 35% 红线），极易重演「先细后粗」挤爆后半篇对策！`);
  }
  if (modules.length >= 2 && allocations.some((a) => a.allocatedChars < 55)) {
    warnings.push('部分核心模块不足 55 字，容易漏掉材料原词或上位小标题。');
  }

  return {
    totalLimit: safeTotal,
    safeMaxChars,
    titleReservedChars,
    allocatableChars,
    allocations,
    introSharePct,
    warnings,
  };
}

/* ----------------------------------------------------------------------------
 * 包 4.4 · 20 种公文五要素排雷清单 + 12 组辩证大作文立意 + 15 道工坊新题
 * -------------------------------------------------------------------------- */
export interface ShenlunDocChecklistItem {
  id: string;
  name: string;
  category: '全格式规范类' | '半格式实务类' | '去格式归纳类';
  needTitle: boolean;
  needSalutation: boolean;
  needBackgroundOpening: boolean;
  needClosingCall: boolean;
  needSignDate: boolean;
  redlineTrap: string;
}

export const SHENLUN_DOC_20_CHECKLIST: ShenlunDocChecklistItem[] = [
  { id: 'dc_01', name: '通知（政务/活动通知）', category: '全格式规范类', needTitle: true, needSalutation: true, needBackgroundOpening: true, needClosingCall: true, needSignDate: true, redlineTrap: '常见漏项：特此通知收尾语 + 发文单位与 XXXX年XX月XX日。' },
  { id: 'dc_02', name: '倡议书', category: '全格式规范类', needTitle: true, needSalutation: true, needBackgroundOpening: true, needClosingCall: true, needSignDate: true, redlineTrap: '切忌命令式强迫语气，结尾须写号召句+单位日期。' },
  { id: 'dc_03', name: '公开信 / 致群众一封信', category: '全格式规范类', needTitle: true, needSalutation: true, needBackgroundOpening: true, needClosingCall: true, needSignDate: true, redlineTrap: '严禁编造材料没有的处罚结果，必须有敬语称谓与落款。' },
  { id: 'dc_04', name: '复函 / 回信', category: '全格式规范类', needTitle: true, needSalutation: true, needBackgroundOpening: true, needClosingCall: true, needSignDate: true, redlineTrap: '开头先回应来信关切与感谢，再逐条写措施并附落款日期。' },
  { id: 'dc_05', name: '建议书 / 意见建议稿', category: '全格式规范类', needTitle: true, needSalutation: true, needBackgroundOpening: true, needClosingCall: true, needSignDate: true, redlineTrap: '注意受文对象顶格称谓，区分“问题案由”与“对策建议”不可混段。' },
  { id: 'dc_06', name: '感谢信', category: '全格式规范类', needTitle: true, needSalutation: true, needBackgroundOpening: true, needClosingCall: true, needSignDate: true, redlineTrap: '既写对方事迹亮点，也要表态向对方学习并含“此致敬礼”或祝颂语。' },
  { id: 'dc_07', name: '通报（表彰/整顿通报）', category: '全格式规范类', needTitle: true, needSalutation: false, needBackgroundOpening: true, needClosingCall: true, needSignDate: true, redlineTrap: '面向全系统下行通报通常不写个人化称谓，末尾须有要求与落款日期。' },
  { id: 'dc_08', name: '演讲稿 / 宣讲稿', category: '半格式实务类', needTitle: true, needSalutation: true, needBackgroundOpening: true, needClosingCall: true, needSignDate: false, redlineTrap: '口头现场表达需有称谓与“谢谢大家”式鼓劲结尾，一般不写落款日期。' },
  { id: 'dc_09', name: '发言提纲（会议交流）', category: '半格式实务类', needTitle: true, needSalutation: true, needBackgroundOpening: true, needClosingCall: true, needSignDate: false, redlineTrap: '严格执行篇幅配额！开头成效最多占 1/3，把格子留给举措与建议。' },
  { id: 'dc_10', name: '谈话/汇报提纲', category: '半格式实务类', needTitle: true, needSalutation: false, needBackgroundOpening: true, needClosingCall: true, needSignDate: false, redlineTrap: '重灾区（第16套Q4）：不把铺垫当成效，结尾补一句表态收束避免漏分。' },
  { id: 'dc_11', name: '调研报告（核心摘要）', category: '半格式实务类', needTitle: true, needSalutation: false, needBackgroundOpening: true, needClosingCall: true, needSignDate: false, redlineTrap: '结构遵循「基本情况/成效—存在问题—对策建议」，通常不落私人签名。' },
  { id: 'dc_12', name: '工作简报 / 情况反映', category: '半格式实务类', needTitle: true, needSalutation: false, needBackgroundOpening: true, needClosingCall: false, needSignDate: false, redlineTrap: '重在背景+做法成效+下步打算，无须写「各位领导：」等称谓。' },
  { id: 'dc_13', name: '新闻报道 / 通讯稿', category: '半格式实务类', needTitle: true, needSalutation: false, needBackgroundOpening: true, needClosingCall: false, needSignDate: false, redlineTrap: '须拟写吸睛双行/单行新闻标题+导语概览，严禁加落款。' },
  { id: 'dc_14', name: '推荐材料', category: '半格式实务类', needTitle: true, needSalutation: false, needBackgroundOpening: true, needClosingCall: true, needSignDate: true, redlineTrap: '第02套Q5真实教训：题干若明确「以某单位名义推荐」，必补推荐意见结尾与落款。' },
  { id: 'dc_15', name: '工作指南 / 操作指引', category: '半格式实务类', needTitle: true, needSalutation: false, needBackgroundOpening: true, needClosingCall: false, needSignDate: false, redlineTrap: '必须按工作性质合并成 3–4 个大板块（双层结构），禁把同类事项拆碎。' },
  { id: 'dc_16', name: '整改清单 / 问题台账', category: '去格式归纳类', needTitle: true, needSalutation: false, needBackgroundOpening: false, needClosingCall: false, needSignDate: false, redlineTrap: '直奔“问题序号+整改举措+时限责任”，少写空洞背景铺垫。' },
  { id: 'dc_17', name: '典型案例摘要', category: '去格式归纳类', needTitle: true, needSalutation: false, needBackgroundOpening: true, needClosingCall: false, needSignDate: false, redlineTrap: '第10套Q4教训：切忌不写小标题直接抄做法，需按「背景痛点—核心做法—经验成效」提炼。' },
  { id: 'dc_18', name: '导览解说词 / 推介词', category: '半格式实务类', needTitle: true, needSalutation: true, needBackgroundOpening: true, needClosingCall: true, needSignDate: false, redlineTrap: '保留亲切导游/讲解称呼与欢迎收尾，不加官方落款日期。' },
  { id: 'dc_19', name: '宣传手册 / 科普折页', category: '去格式归纳类', needTitle: true, needSalutation: false, needBackgroundOpening: true, needClosingCall: false, needSignDate: false, redlineTrap: '语言兼顾准确与可读性，按栏目分点呈现，无需落款日期。' },
  { id: 'dc_20', name: '短评 / 编者按', category: '去格式归纳类', needTitle: true, needSalutation: false, needBackgroundOpening: true, needClosingCall: true, needSignDate: false, redlineTrap: '短评注重「评析亮点/现象 + 亮明价值导向 + 结尾升华」，非汇报体。' },
];

export interface DialecticalEssayFramework {
  id: string;
  title: string;
  paperOrigin: string;
  trapAngle: string;
  centralThesis: string;
  dim1: string;
  dim2: string;
  dim3: string;
  ratioGuide: string;
}

export const SHENLUN_DIALECTICAL_ESSAYS: DialecticalEssayFramework[] = [
  {
    id: 'de_01',
    title: '办好事·好办事·事办好',
    paperOrigin: '《申论做题死规矩·作2》典型范本',
    trapAngle: '只按段抄医保/税务/办不成事案例，写成了三段故事复述。',
    centralThesis: '政务服务既要怀抱为民初心“办好事”，更要革除梗阻让群众“好办事”，最终实现高质效“事办好”。',
    dim1: '理念与机制破冰：打破时间、空间、流程僵化壁垒（对应全天候与代办）',
    dim2: '触角下沉与体验升级：物理+数字协同让人感知“近、快、简”（15分钟服务圈）',
    dim3: '反馈与问责闭环：制度倒逼担当不让难题悬空（办不成事反映窗口）',
    ratioGuide: '单段 230–250 字（1:2:2：道理 80–100 字 / 案例浓缩 50–70 字 / 实务回扣 60–80 字）',
  },
  {
    id: 'de_02',
    title: '改革的务实与理性',
    paperOrigin: '第03套（2021 副省级 Q5）',
    trapAngle: '抽象哲学思辨容易只抓单一成功案例，漏掉「求真务实」与「理性平衡」。',
    centralThesis: '改革既要有破冰敢闯的锐气，更离不开实事求是的务实底色与尊重规律的理性考量。',
    dim1: '尊重客观规律：拒绝一哄而上拍脑袋，先立后破谋定而后动',
    dim2: '回应现实痛点：从群众企业最小急难愁盼切入，不搞花架子形象工程',
    dim3: '兼顾长短与容错：统筹试错成本与渐进完善，让改革行稳致远',
    ratioGuide: '单段 230–250 字，案例只摘一句结果，重笔分析“为什么不务实就会翻车”。',
  },
  {
    id: 'de_03',
    title: '旧物修复与公共文化教育',
    paperOrigin: '第11套（2024 副省级 Q5）',
    trapAngle: '陷入纯粹“老手艺真辛苦”，漏掉博物馆面向公众的「育人传播」与「生活延续」维度。',
    centralThesis: '修复师以巧手延续器物物理寿命，更以公共教育唤醒时代精神归属，让旧物照亮当下生活。',
    dim1: '技术敬畏与“最少干预”：守护历史真实信息，筑牢文化传承根基',
    dim2: '走出库房面向公众：用开放工坊与讲解让冷门绝学飞入寻常生活',
    dim3: '代际共情与价值重塑：在修补旧物中安放乡愁记忆，涵养慢下来的工匠定力',
    ratioGuide: '严格禁止反复贴名言，重点对比“锁进保险柜”与“活态走进社区”。',
  },
  {
    id: 'de_04',
    title: '平凡坚守与时代卓越',
    paperOrigin: '第12套（2024 地市级 Q5）',
    trapAngle: '平铺直叙 3 个普通人故事，缺少从小我岗位到社会卓越的价值爬坡。',
    centralThesis: '卓越并非高不可攀的天赋神话，而是无数普通人在日复一日平凡坚守中淬炼出的不凡高度。',
    dim1: '择一事终一生：以微毫尺度的定力对抗浮躁，夯实平凡的厚度',
    dim2: '守正创新求微进：在细微工序持续精进技术，让日常工作孕育非凡质感',
    dim3: '微光汇炬映时代：健全尊重劳动与技能评价生态，让千行百业平凡者出彩',
    ratioGuide: '3 个分论点形成“定力—创新—制度托举”递进链，拒绝同义排比凑字。',
  },
  {
    id: 'de_05',
    title: '快节奏时代与“慢工”哲学',
    paperOrigin: '第14套（2025 副省级高频思辨）',
    trapAngle: '极端否定效率“全盘鼓吹慢”，忽略“该快则快、当慢则慢”的辩证分寸。',
    centralThesis: '现代治理与产业发展须统筹效率之“快”与品质之“慢”，在快慢相济中校准高质量发展节奏。',
    dim1: '服务响应宜“快”：审批提速、危机救治争分夺秒，托举民生获得感',
    dim2: '育人研发与生态宜“慢”：允许基础科研潜心沉淀、生态涵养循序渐进',
    dim3: '制度破除无效“内卷”：优化考核周期，不为追求短期数字牺牲长期品质',
    ratioGuide: '每段讲清一个适用边界，防止出现逻辑自相矛盾。',
  },
  {
    id: 'de_06',
    title: '执法的“刚性尺度”与“柔性温度”',
    paperOrigin: '安徽 C 卷 / 执法系列核心母题',
    trapAngle: '只讲温柔不查处，或只讲铁面严罚，偏离「刚柔并济、包容审慎」。',
    centralThesis: '现代行政执法既要挺起法治刚性脊梁护航公平底线，也要涵养包容审慎温度助力主体新生。',
    dim1: '红线领域寸步不让：对危害安全与群众利益违法行为坚持铁腕亮剑',
    dim2: '轻微首违释法引导：落实“首违不罚”与合规指导，给小微主体纠错空间',
    dim3: '阳光程序监督护航：规范自由裁量与“综合查一次”，实现法理情有机统一',
    ratioGuide: '结合“行政执法即服务”双线思维，实务延展写“合规回访”。',
  },
  {
    id: 'de_07',
    title: '发展与安全：高水平护航高质量',
    paperOrigin: '地市级 / 省考宏观高频辩证',
    trapAngle: '把安全写成了“停工保平安”的消极防御，割裂发展对安全的物质反哺。',
    centralThesis: '安全是发展的底线前提，发展是安全的根本保障，唯有统筹好两件大事方能行稳致远。',
    dim1: '筑牢底座不踩红线：把风险监测与隐患排查嵌进产业规划前端',
    dim2: '科技赋能精准防控：用非现场感知与应急预案提升安全治理效能',
    dim3: '以高质量转型固安全：淘汰高风险落后产能，以产业升级催生本质安全',
    ratioGuide: '防止前两点谈安全、第三点突兀转去谈经济增速，必须每点体现双向互动。',
  },
  {
    id: 'de_08',
    title: '传统产业“老树新芽”与新兴赛道',
    paperOrigin: '《先立后破》经济高频立意',
    trapAngle: '误解新质生产力就是全部抛弃传统制造业去追算力热点。',
    centralThesis: '培育新质生产力既要前瞻布局未来产业抢占先机，也要坚持先立后破推动传统产业焕新升级。',
    dim1: '传统并非落后包袱：用数智改造与绿色工艺唤醒万亿级基础产业活力',
    dim2: '立足禀赋拒绝盲从：因地制宜匹配科研与链条资源，戒除空壳概念跟风',
    dim3: '要素改革畅通生态：打通人才、金融、成果转化梗阻培育热带雨林式生态',
    ratioGuide: '紧凑呼应“先立后破、因地制宜”央媒表述。',
  },
  {
    id: 'de_09',
    title: '基层减负与主动担当的“加减法”',
    paperOrigin: '第07/10套 基层治理深化母题',
    trapAngle: '把“减负”庸俗化为“少干事”，漏掉减负担之后为了“干正事、增效能”的加法。',
    centralThesis: '为基层松绑减负，减去的是指尖痕迹与冗余内耗，加上的是服务群众的真功夫与担当底气。',
    dim1: '清理形式做“减法”：明晰履职清单、整治指尖回流，让干部告别表海会山',
    dim2: '赋能增权做“加法”：资源与力量实质下沉、“吹哨报到”解决权责倒挂',
    dim3: '正向激励提效能：树立重实绩考核标尺与容错保护，激发基层干事内驱力',
    ratioGuide: '加减法结构清晰，适合搭配“履职清单 / 通用台账”等实务案例浓缩。',
  },
  {
    id: 'de_10',
    title: '城市更新：保留烟火“肌理”与现代功能',
    paperOrigin: '地市级 A 卷 城市精细治理母题',
    trapAngle: '停留在拆旧建新与绿化景观表面，忽略“留住老街坊生活脉络与公共微空间”。',
    centralThesis: '人民城市更新既要精准绣花补齐功能短板，更要留住街巷烟火气与历史记忆，让城市更有归属感。',
    dim1: '微改造替代大拆大建：延续城市风貌肌理，守住社区共同历史记忆',
    dim2: '嵌入式补齐生活短板：见缝插针完善适老无碍、托育与口袋公园配套',
    dim3: '多方共治凝聚长效：以“议事小院”调动街坊参与更新与后续自主管护',
    ratioGuide: '多用“城市针灸 / 微更新 / 绣花功夫”规范词替换大白话。',
  },
  {
    id: 'de_11',
    title: '科研攻坚与“元科普”普惠',
    paperOrigin: '第15套（2025 地市级Q4/Q5延伸）',
    trapAngle: '将「元科普」误写「原科普」，或把科普当作科研大牛的“业余副业”。',
    centralThesis: '科学普及与科技创新犹如鸟之双翼；让科研主体亲自做强“元科普”，方能让创新源泉充分涌流。',
    dim1: '弥合认知鸿沟：源头科学家用通俗表达拆解前沿成果，破除伪科学谣言土壤',
    dim2: '点燃青少火种：以科研历程和求真故事涵养科学精神，厚植未来人才后备军',
    dim3: '破除评价束缚：把高质量科普成果纳入评价激励体系，扭转重研轻普惯性',
    ratioGuide: '考场自查务必核对「元科普」字形，不可写错为「原科普」。',
  },
  {
    id: 'de_12',
    title: '乡村全面振兴中的“留人”与“育才”',
    paperOrigin: '省考联考高频三农母题',
    trapAngle: '空喊“欢迎大学生回农村”，忽略了「能留住、有奔头、留得体面」配套机制。',
    centralThesis: '乡村振兴关键在人；唯有打通引才视野、厚植干事平台、做优留才生态，乡土热土方能人才辈出。',
    dim1: '产业载体筑巢：立足特色延链与微利运维，让回乡青年有高价值舞台可施展',
    dim2: '本土培育挖潜：结对实训“新农人”与土专家，唤醒农村内生人才存量',
    dim3: '生活配套留心：补齐医疗、托育与数字政务便利，破除城乡落差顾虑',
    ratioGuide: '每段最后一句话紧扣“既引凤来栖、更固巢留心”。',
  },
  ...V100_SHENLUN_DIALECTICAL_EXTRA,
];

/* ----------------------------------------------------------------------------
 * 工坊扩充 15 道全题型实战（每类新增 3 题：35 -> 50 题 / 每类满 10 题）
 * -------------------------------------------------------------------------- */
export const SHENLUN_WORKSHOP_V020_EXTRA: ShenlunPracticeItem[] = [
  // 归纳概括 +3 -> 10
  {
    id: 'slw_gg_08',
    type: '归纳概括',
    title: '传统老茶企破局困境的核心做法（戴帽练习）',
    targetChars: 180,
    maxChars: 250,
    sourceTag: '归纳概括·2024副省Q1同型专练',
    requirement: '根据给定材料，概括老字号“松溪茶庄”走出销量低迷的具体做法。不超过 250 格。',
    material: '老字号松溪茶庄曾因盒式老旧门可罗雀。新团队请设计院校推出国风铁罐与5克便携冷泡袋装；老师傅依然坚持手工挑梗、炭火足时足火慢焙；申请国家地理标志与防伪溯源码；又专门面向年轻健身与熬夜群体研发零糖冷萃茶系列，年内复购率翻倍。',
    rubricPoints: [
      { id: 'p1', keyword: '推动外观创新（小标题+原词）', summary: '联合院校设计国风罐与便携冷泡小袋装', score: 4, hitHints: ['外观创新', '产品创新', '包装', '国风', '便携'] },
      { id: 'p2', keyword: '坚守匠人精神（小标题+原词）', summary: '坚持手工拣梗、炭火足火慢焙不减工序', score: 4, hitHints: ['匠人精神', '工匠', '手工', '慢焙'] },
      { id: 'p3', keyword: '提升品牌价值（小标题+原词）', summary: '申领地理标志与启用防伪溯源二维码', score: 4, hitHints: ['品牌价值', '地理标志', '溯源'] },
      { id: 'p4', keyword: '深耕细分市场（小标题+原词）', summary: '针对健身熬夜群体定向开发零糖冷萃系列', score: 3, hitHints: ['细分市场', '精准定位', '零糖', '健身'] },
    ],
    referenceAnswer: '1. 推动外观创新。联合设计院校打造国风铁罐与便携冷泡小袋装。\n2. 坚守匠人精神。保持手工挑梗、炭火慢焙等传统核心工艺不缩水。\n3. 提升品牌价值。申请地理标志保护并上线一罐一码防伪溯源。\n4. 深耕细分市场。精准瞄准健身与办公人群研发零糖冷萃系列提升复购。',
    redlineTip: '专治第 11 套 Q1 仅拿 4.5/10 病灶：必须先写 4~6 字上位小标题（外观创新/匠人精神/品牌价值/细分市场），再接具体动词原词！',
  },
  {
    id: 'slw_gg_09',
    type: '归纳概括',
    title: '园区微电网降本增效的经验启示',
    targetChars: 170,
    maxChars: 250,
    sourceTag: '归纳概括·绿色产业母题',
    requirement: '概括工业园区微电网改造实现企业用电降本的关键举措。不超过 250 格。',
    material: '面对峰谷电价差扩大，园区整合企业闲置厂房屋顶统一铺设分布式光伏，配套建设集中共享储能站实现谷电低存峰时高用；依托数字能源调度平台实时匹配各车间负荷曲线；同时通过市场化绿电交易帮助外向型企业获取碳足迹认证突破出口壁垒。',
    rubricPoints: [
      { id: 'p1', keyword: '盘活闲置空间布设光伏', summary: '统筹利用厂房屋顶集中开发分布式光伏', score: 4, hitHints: ['屋顶', '光伏', '盘活'] },
      { id: 'p2', keyword: '配套共享储能削峰填谷', summary: '共建共享储能站实现谷充峰放降低电费', score: 4, hitHints: ['储能', '削峰', '谷'] },
      { id: 'p3', keyword: '数字平台智能精准调度', summary: '上线能源调度平台动态匹配车间用电负荷', score: 4, hitHints: ['平台', '调度', '负荷', '数字'] },
      { id: 'p4', keyword: '绿电交易助力出口认证', summary: '开展绿电交易并获碳足迹认证拓展外贸', score: 3, hitHints: ['绿电', '碳足迹', '认证'] },
    ],
    referenceAnswer: '1. 集约开发清洁电源。统筹企业闲置屋顶建设分布式光伏。\n2. 配套共享储能降费。共建共享储能设施错峰充放平抑峰谷电价。\n3. 数字智能精准调度。搭建能源管理平台动态匹配车间负荷曲线。\n4. 绿电赋能外贸增效。依托市场化绿电交易帮助企业获取碳足迹认证打破壁垒。',
    redlineTip: '注意只抄动宾短语与实质结果，不抄峰谷电价具体涨了多少分钱的过程数字背景。',
  },
  {
    id: 'slw_gg_10',
    type: '归纳概括',
    title: '分类归纳老旧街区管护堵点（避开先细后粗）',
    targetChars: 180,
    maxChars: 250,
    sourceTag: '归纳概括·分层归类专练',
    requirement: '归纳当前老旧街区公共空间长效管护中存在的突出问题（注意按类合并，不超过 250 格）。',
    material: '检查发现：老旧街区停车位与消防通道经常被周边商户私装地锁占领；部分公共健身器材年久松动、夜景灯带损毁半年无人维修，因为当初只顾建成验收没确定谁来掏钱养护；居民发现垃圾溢满只能找街道跑好几个科室反映，缺乏统一报修端口；夜间噪音投诉与摊贩占道缺乏联合巡查机制。',
    rubricPoints: [
      { id: 'p1', keyword: '空间秩序失范挤占通道', summary: '私装地锁与摊贩占道挤压停车与消防安全通道', score: 4, hitHints: ['地锁', '占道', '秩序', '消防'] },
      { id: 'p2', keyword: '建管脱节运维资金缺位', summary: '重建轻管致使受损设施久拖不修缺乏维保机制', score: 4, hitHints: ['建管', '维修', '无人', '运维'] },
      { id: 'p3', keyword: '反馈渠道不畅多头推诿', summary: '缺乏统一报修入口群众反映需反复跑多科室', score: 4, hitHints: ['反馈', '报修', '科室', '多头'] },
      { id: 'p4', keyword: '跨部门协同监管乏力', summary: '夜间噪音与市容管理缺少联合长效巡查机制', score: 3, hitHints: ['协同', '巡查', '联合'] },
    ],
    referenceAnswer: '1. 空间秩序失范。商户私装地锁、摊贩占道挤占车位及消防通道。\n2. 建管衔接脱节。只重建设验收、后续运维主体与资金缺位导致设施失修。\n3. 诉求通道梗阻。缺乏统一报修响应入口，群众反映问题多头跑腿。\n4. 协同执法偏软。夜间噪音及占道缺少常态联合巡查约束。',
    redlineTip: '专治第 12 套 Q4「归类混乱」毛病：同类设施失修合并为“建管脱节”，不逐一列器材名字凑字。',
  },

  // 提出对策 +3 -> 10
  {
    id: 'slw_dc_08',
    type: '提出对策',
    title: '规范Z市人行道树池与通行矛盾（严禁自创禁令）',
    targetChars: 200,
    maxChars: 300,
    sourceTag: '提出对策·第04套Q4矫偏专练',
    requirement: '针对 Z 市人行道通行不便问题，立足材料与城市治理常识提出可行对策。不超过 300 格。',
    material: 'Z市部分老街道原本两米宽的人行道被高大法桐粗根顶裂隆起，加上井盖突兀外露、个别临街商户私设斜坡台阶占压盲道，老人推童车行走常绊倒，群众颇有怨言；但老树又是街区遮阴风景线，居民舍不得整排砍除。',
    rubricPoints: [
      { id: 'p1', keyword: '生态友好型树池改造', summary: '加装透气镂空树池盖板平整修补隆起路面而非一砍了之', score: 4, hitHints: ['树池', '盖板', '修补', '平整'] },
      { id: 'p2', keyword: '开展井盖与盲道平整整治', summary: '推进隐形防沉降井盖替换清理违建台阶畅通盲道', score: 4, hitHints: ['井盖', '盲道', '台阶', '整治'] },
      { id: 'p3', keyword: '综合巡查与门前三包约束', summary: '落实沿街商户门前责任清单杜绝私占人行通道', score: 4, hitHints: ['门前三包', '商户', '巡查', '侵占'] },
      { id: 'p4', keyword: '保留遮阴风貌征询民意', summary: '因路施策保留老树通过居民共议微改造兼顾遮阴与畅行', score: 3, hitHints: ['绿荫', '老树', '遮阴', '微改造'] },
    ],
    referenceAnswer: '1. 开展树池生态化改造。不搞一砍了之，统一更换透水透气弹性树池篦子，对树根顶裂路面采取斜坡找平与局部扩池保树。\n2. 实施通行无碍专项整治。更换防沉降隐形井盖，集中清理商户私设台阶并重新贯通受损盲道。\n3. 健全商户共治监督。严格落实“门前三包”责任清单与城管网格日常巡查，开通随手拍快速整改渠道，兼顾绿荫留存与安全出行。',
    redlineTip: '牢记第 04 套 Q4 血泪教训：严禁脱离材料拍脑袋写出「禁止人行道种树」！对策必须兼顾「留树遮阴」与「安全平整」双目标。',
  },
  {
    id: 'slw_dc_09',
    type: '提出对策',
    title: '破除科技成果转化“不敢转、不愿转”堵点',
    targetChars: 200,
    maxChars: 300,
    sourceTag: '提出对策·地市级产业科创母题',
    requirement: '就破除高校院所科技成果转化梗阻提出针对性举措。不超过 300 格。',
    material: '某市高校大量专利沉睡在抽屉里：科研人员担心专利作价入股如果后期市场亏了会被追责国有资产流失；缺乏中试熟化车间和专业懂行懂法的技术经纪人牵线，实验室样品直奔工厂经常水土不服；职称评审仍唯论文数量，老师没有动力下企业跑市场。',
    rubricPoints: [
      { id: 'p1', keyword: '健全尽职免责消除顾虑', summary: '明确成果作价入股亏损容错尽职免责细则破不敢转', score: 4, hitHints: ['尽职免责', '容错', '追责', '顾虑'] },
      { id: 'p2', keyword: '建设公共中试基地破水土不服', summary: '布局专业中试熟化平台补齐样品到量产验证链条', score: 4, hitHints: ['中试', '熟化', '平台'] },
      { id: 'p3', keyword: '培育技术经纪人专业牵线', summary: '壮大懂技术熟市场法规的技术经纪人队伍精准对接', score: 4, hitHints: ['技术经纪人', '经纪', '对接'] },
      { id: 'p4', keyword: '改革职称评价提高转化权重', summary: '单列成果转化序列提高收益分成占比破除唯论文', score: 3, hitHints: ['职称', '评价', '分成', '唯论文'] },
    ],
    referenceAnswer: '1. 建立尽职免责机制，消除“不敢转”顾虑。出台职务科技成果赋权改革及市场化转化亏损尽职免责细则。\n2. 补强中试与经纪服务，破解“不会转”瓶颈。共建开放共享中试熟化基地，高水平培育专业技术经纪人队伍对接需求。\n3. 改革考核激励导向，激发“愿意转”动力。打破唯论文评价，把专利转化实绩纳入职称评审并大幅提高科研团队收益分配比例。',
    redlineTip: '对策类一定要用「问题一一反推」，把「怕追责」「无中试」「少经纪人」「唯论文」四颗钉子逐一拔除。',
  },
  {
    id: 'slw_dc_10',
    type: '提出对策',
    title: '整治农村校园周边“五毛零食”流动摊贩',
    targetChars: 200,
    maxChars: 300,
    sourceTag: '提出对策·行政执法实务母题',
    requirement: '提出系统治理农村中小学周边三无廉价零食隐患的可操作对策。不超过 300 格。',
    material: '农村小学放学时校门口聚集大量流动三轮车售卖无生产日期、重盐重辣的廉价零食，学生用零花钱争相购买；流动摊点见执法车就推车跑进村巷，单一靠市监局人手根本盯不过来；部分留守儿童家长和学校对食品安全危害科普宣教缺失。',
    rubricPoints: [
      { id: 'p1', keyword: '多部门联合严管流动摊点', summary: '市监城管交通学校联防联控划定校门口严管时段区域', score: 4, hitHints: ['联合', '严管', '放学', '联防'] },
      { id: 'p2', keyword: '向上游溯源断链查处窝点', summary: '追查批发供货源头与黑作坊从生产端铲除三无供货', score: 4, hitHints: ['溯源', '批发', '源头', '窝点'] },
      { id: 'p3', keyword: '规范疏堵丰富健康替代供给', summary: '在合法合规便利店引导供应安全平价健康加餐食品', score: 3, hitHints: ['疏堵', '替代', '健康', '引导'] },
      { id: 'p4', keyword: '深化家校联动食安教育', summary: '通过食安进校园和家长微信群科普培养辨识拒绝三无意识', score: 4, hitHints: ['家校', '科普', '家长', '意识'] },
    ],
    referenceAnswer: '1. 强化放学高峰联防严管。联动市场监管、公安交警与学校护学岗，划定校外红线区实行错时巡查与机动劝离。\n2. 深挖供货源头断链清源。改变单纯末端追摊贩做法，顺藤摸瓜查处批发源头及无证黑作坊。\n3. 疏堵结合开展家校食育。严禁强制令学生，而是引导校内及合规商店提供健康平价加餐，同步做实家校食品安全课与有奖监督举报。',
    redlineTip: '不可写出「禁止学生带零花钱 / 强制取缔所有小卖部」等越界对策；执法讲「源头溯源 + 联防 + 教育引导」。',
  },

  // 贯彻执行 +3 -> 10
  {
    id: 'slw_gx_08',
    type: '贯彻执行',
    title: '西瑞药业合规整改「谈话内容提纲」（450字限格实战）',
    targetChars: 420,
    maxChars: 450,
    sourceTag: '贯彻执行·第16套Q4重灾区重写',
    requirement: '假设你是监管部门执法人员，拟与西瑞药业负责人谈话。请紧扣“成效+问题+建议”撰写谈话内容提纲。不超过 450 格。',
    material: '背景：企业职工食堂菜品丰富可自由取餐。近一年公司将剧毒危废委托专业处置单位清运，核实对方资质并签书面合同；库房安装了黄色警示牌与双人双锁。但检查发现：库房新进一批废弃包装容器未及时粘贴危害标签且散落堆放；厂区垃圾未分类混放、门口环保宣传橱窗长期蒙灰未更新；食堂存在明显剩菜浪费现象。',
    rubricPoints: [
      { id: 'p1', keyword: '剔除食堂菜品丰富废铺垫', summary: '精准提取委托专业单位、核实资质、签书面合同作正面成效', score: 4, hitHints: ['专业处置', '核实资质', '书面合同', '危废'] },
      { id: 'p2', keyword: '扣紧库房标签与垃圾橱窗问题', summary: '直指未贴标签、散落堆放、垃圾未分类、橱窗蒙灰未更新', score: 4, hitHints: ['标签', '散落', '未分类', '橱窗'] },
      { id: 'p3', keyword: '落地合规建议且不强令员工', summary: '提出及时贴签分类打包、分类垃圾、专人更新橱窗及光盘引导', score: 4, hitHints: ['贴签', '分类', '专人', '引导'] },
      { id: 'p4', keyword: '结构规范字数不超 450 格', summary: '含标题及成效/问题/建议小标题且末尾补表态收束', score: 3, hitHints: ['提纲', '成效', '问题', '建议'] },
    ],
    referenceAnswer: '关于西瑞药业合规管理谈话内容提纲\n一、肯定工作成效。你司合规主体责任意识明显增强，将危废委托给专业处置单位并严格核实资质、签订书面合同，有效筑牢了制度防线。\n二、指出突出问题。一是危废暂存不规范，新进废弃包装未及时贴签且散落堆放；二是环境细节管理失位，垃圾混装未分类、环保宣传橱窗长期蒙灰停更；三是食堂仍存剩菜浪费。\n三、提出整改建议。1. 严管危废入库，做到即刻分类打包、贴全标签并同步电子台账；2. 压实环境管护，增设分类垃圾桶并安排专人定期更新维护宣传橱窗；3. 深化厉行节约，通过宣传引导按需取餐、营造“光盘”风尚而非强行处罚。\n望你司迅速对照落实整改，全面提升规范化管理水平。',
    redlineTip: '【必背实操】严守 420 字配额：成效不超过 110 字（删食堂菜品丰富与双人双锁过程！），把格子留给「未贴标签/蒙灰」与可落地建议！',
  },
  {
    id: 'slw_gx_09',
    type: '贯彻执行',
    title: '无人经济健康发展「大会发言提纲」（配额控字）',
    targetChars: 420,
    maxChars: 450,
    sourceTag: '贯彻执行·第10套Q2同型专练',
    requirement: '拟写一份关于促进无人零售与无人配送规范发展的发言提纲（重在后半建议）。不超过 450 格。',
    material: '近年来我市无人零售柜、自动驾驶配送车加速铺开，填补夜间消费空白、节约人力成本。但也出现低速配送车抢占非机动车道盲区刮擦、无人售货柜过期商品难追责退货、老年人面对纯扫码无人门店内无法购物的尴尬。亟需完善路权标准、建全质量追溯及保留适老人工兜底。',
    rubricPoints: [
      { id: 'p1', keyword: '简要压缩成效直奔核心建议', summary: '简明带过补齐夜间与降本成效，不占满前段篇幅', score: 3, hitHints: ['夜间', '人力成本', '便利'] },
      { id: 'p2', keyword: '明确无人车路权与安全标准', summary: '划定行驶时段区域标准完善保险与事故界定', score: 4, hitHints: ['路权', '标准', '保险', '非机动'] },
      { id: 'p3', keyword: '健全食品追溯与客服维权', summary: '明晰运营方质量首负责与线上快速退赔通道', score: 4, hitHints: ['追溯', '退货', '责任', '过期'] },
      { id: 'p4', keyword: '保留适老服务与人工辅助', summary: '增设一键呼叫客服与现金/友好型导购辅助设备', score: 4, hitHints: ['适老', '老年', '客服', '一键'] },
    ],
    referenceAnswer: '关于促进“无人经济”规范健康发展的发言提纲\n各位代表：\n当前我市无人零售与配送快速起势，有效填补夜间服务空白、降低人力成本。围绕破解安全与适老短板，提出以下建议：\n一、健全标准划清路权。出台低速无人车上路测试、区域时段及险种责任细则，严防抢道刮擦隐患。\n二、压实食安溯源责任。明确运营企业产品质量第一责任，建立批号动态巡查、临期自动锁柜及扫码快速赔付机制。\n三、坚持效率与温情并行。保留适老化现金与简化界面入口，配备“一键呼叫”远程人工客服协助解决老人购物难题，推动无人经济更有序、更有温度发展。',
    redlineTip: '专治第 10 套 Q2 仅 11/20 分教训：成效只用 1 句话约 45 字，剩余 80% 篇幅全打在「路权—溯源—适老」三大建议上！',
  },
  {
    id: 'slw_gx_10',
    type: '贯彻执行',
    title: '科普与科研并重提案说明（「案由/建议」分区）',
    targetChars: 330,
    maxChars: 400,
    sourceTag: '贯彻执行·第15套Q4矫偏专练',
    requirement: '撰写一份“支持一线科学家投身元科普”提案概要，严格区分“案由（问题背景）”与“建议”。不超过 400 格。',
    material: '当前我国重大科技创新成果涌现，但社会存在明显的“重科研、轻科普”倾向：部分高校科研院所评价只算期刊论文不算科普贡献；面向大众传播前瞻科学的优质“元科普”作品稀缺，导致网络伪科学屡禁不止。须将其纳入评价考核并设立创作专项支持。',
    rubricPoints: [
      { id: 'p1', keyword: '严守格式边界不把建议塞进案由', summary: '案由段专注陈述背景问题，建议段分条提出解决方案', score: 4, hitHints: ['案由', '建议', '重科研'] },
      { id: 'p2', keyword: '精准书写「元科普」专有名词', summary: '准确辨析并书写“元科普”绝不误作“原科普”', score: 4, hitHints: ['元科普'] },
      { id: 'p3', keyword: '评价机制纳入科普权重', summary: '把高水平科普代表作纳进科研职称与绩效评估', score: 4, hitHints: ['评价', '考核', '职称'] },
      { id: 'p4', keyword: '建立专项基金鼓励科研人员创作', summary: '设立资助计划搭建全媒体直通传播渠道', score: 3, hitHints: ['专项', '传播', '创作'] },
    ],
    referenceAnswer: '关于大力支持一线科学家投身“元科普”创作的提案\n一、案由（问题与背景）：当前我国科技创新成果密集，但普遍存在“重科研、轻科普”短板：评价机制未认科普实绩，一线大牛参与动力不足，高质量“元科普”稀缺导致伪科学有机可乘。\n二、具体建议：\n1. 改革评价激励导向。将优质“元科普”著作纳入科研考核与职称代表作清单。\n2. 加大创作要素保障。在重大科研项目中单列科普传播经费与时间配额，鼓励源头专家用通俗表达讲活科学故事。',
    redlineTip: '专治第 15 套 Q4 丢分：案由与建议严禁混写！且写完后通读复核「元科普」不要写错成「原科普」。',
  },

  // 综合分析 +3 -> 10
  {
    id: 'slw_fx_08',
    type: '综合分析',
    title: '解释“老城更新里的『留白』智慧”（三步展开）',
    targetChars: 210,
    maxChars: 300,
    sourceTag: '综合分析·第14套Q2三步结构专练',
    requirement: '谈谈你对材料中画线句“城市微更新不能塞得太满，懂得『留白』才是长久之道”的理解。不超过 300 格。',
    material: '某历史街区微更新刻意不在每块空地都盖满收费亭铺，而是留出三处共享晾晒草坪与树下石凳，预留了弹性活动空间；同时不一次性定死所有业态，为后续居民自主提出社区工坊、临时市集保留可能，街区十年来始终保持旺盛烟火气与适应力。',
    rubricPoints: [
      { id: 'p1', keyword: '第一步：表层点明含义', summary: '不追求满负荷商业填塞而是保留物理与弹性成长空间', score: 4, hitHints: ['意味', '是指', '弹性', '物理空间'] },
      { id: 'p2', keyword: '第二步：分析深层多重价值', summary: '惠及居民日常烟火（晾晒休憩）、保障未来业态迭代活力', score: 4, hitHints: ['居民', '烟火', '适应', '迭代'] },
      { id: 'p3', keyword: '突出保留多方共治余地', summary: '给群众后续参与社区改造留出自主生长表达空间', score: 4, hitHints: ['居民', '调整权', '参与', '共治'] },
      { id: 'p4', keyword: '第三步：得出对策结语', summary: '坚持微改造渐进更新兼顾当前便民与长远韧性', score: 3, hitHints: ['因此', '所以', '应', '长远'] },
    ],
    referenceAnswer: '“留白智慧”指城市更新避免过度商业填塞，刻意保留公共共享空间与未来业态弹性演变余地。\n其深意在于：一能守住日常便利与烟火气，共享草坪与石凳回应街坊真实生活需求；二能防范短期规划僵化，把空间调整权留给居民后续需求生长与新旧业态自然更替。\n因此，推进城市更新应践行渐进微改造理念，坚持问需于民、适度留白，方能兼顾民生温度与城市长期生命力。',
    redlineTip: '专治第 14 套 Q2 只拿 6/10 病灶：词句理解必须严格按「释义—分析—总结」三层段落走！',
  },
  {
    id: 'slw_fx_09',
    type: '综合分析',
    title: '破题“青年创业者的『两难』心态”（先破题释义）',
    targetChars: 210,
    maxChars: 300,
    sourceTag: '综合分析·第11套Q3同型专练',
    requirement: '材料指出部分返乡青年对创办农业合作社存在“两难”心态，请对此作出全面剖析。不超过 300 格。',
    material: '返乡青年小刘看着村里生态茶山十分动心，但迟迟下不了决心：一方觉得城里写字楼内卷心累、农业政策好很想回乡干一番；另一方又担心农业回本慢、市场风险大、周边同龄人观念不理解怕失败没面子。要帮他们打消顾虑，既要配套政策风险分担，也要重塑新型职业农民荣誉感与行业趋势信心。',
    rubricPoints: [
      { id: 'p1', keyword: '清晰破题界定「两难」两端', summary: '一端向往乡土政策机遇想干，一端担忧风险周期与观念面子不敢干', score: 4, hitHints: ['想', '不敢', '怕失败', '两端'] },
      { id: 'p2', keyword: '剖析经济风险与周期约束', summary: '农业重投入回本慢及销路抗风险能力弱构成实际阻碍', score: 4, hitHints: ['回本慢', '风险', '销路', '资金'] },
      { id: 'p3', keyword: '不漏观念偏见与行业趋势', summary: '点明社会对农业刻板低估偏见及未来现代农业趋势信心不足', score: 4, hitHints: ['观念', '面子', '趋势', '荣誉'] },
      { id: 'p4', keyword: '政策风险分担与生态破局对策', summary: '健全农业保险贴息与树立返乡创客典型破解顾虑', score: 3, hitHints: ['农险', '贴息', '新农人', '保险'] },
    ],
    referenceAnswer: '“两难”心态反映了青年既有向往乡土与政策红利的“心动想干”，又有恐惧农业风险与世俗偏见的“心怯止步”。\n深层成因有二：一是现实硬约束，农业回本周期长、市场波动与资金抗险力弱；二是隐性观念梗阻，陈旧乡土偏见使其担忧“回乡失面子”，且对智慧农业前景把握不足。\n破解此心态，既要政府补齐政策性农险与贴息贷降险兜底，更要宣传现代新农人风采与行业趋势，扭转陈旧认知、让有志青年敢创敢闯。',
    redlineTip: '专治第 11 套 Q3 漏掉「观念+行业趋势」失分：遇矛盾心态词汇题，务必把“A想怎样—B怕什么—观念与实操怎么破”全覆盖。',
  },
  {
    id: 'slw_fx_10',
    type: '综合分析',
    title: '评析“基层干部该不该搞助农直播出镜”',
    targetChars: 220,
    maxChars: 300,
    sourceTag: '综合分析·观点评析母题',
    requirement: '对于“乡镇干部该不该放下公文包站到镜头前帮老乡直播卖货”，请谈谈你的观点并分析。不超过 300 格。',
    material: '某镇分管农业的年轻副镇长周末试水助农直播，一次帮果农清空两万斤滞销滞压柑橘；但网上也质疑“干部不好好抓政务主业是不是在作秀博流量”。专家提示：非常时期政府站台是信用背书破局手段，但长久看更需建好物流分拣与培养本土村播，避免运动式个人依赖。',
    rubricPoints: [
      { id: 'p1', keyword: '亮明理性辩证态度', summary: '予以肯定同时保持清醒定位：短期救急救难、长期重在赋能机制', score: 4, hitHints: ['肯定', '辩证', '理性', '支持'] },
      { id: 'p2', keyword: '阐述正面信用背书价值', summary: '用公信力帮农产品突围解燃眉之急拉近干群关系', score: 4, hitHints: ['信用', '背书', '滞销', '干群'] },
      { id: 'p3', keyword: '剖析长期依赖与越位隐忧', summary: '若长期占主业精力或忽视品控售后反损伤政府公信力', score: 4, hitHints: ['主业', '公信力', '品控', '越位'] },
      { id: 'p4', keyword: '提出退居幕后赋能升级路径', summary: '把流量转为培养本地主播与完善供应链标准长效机制', score: 3, hitHints: ['本土主播', '供应链', '退居', '标准'] },
    ],
    referenceAnswer: '对干部助农直播应理性看待：既要肯定其为民解难的担当破局，也须警惕陷入短期流量依赖。\n积极一面在于，干部立足产地直面镜头，以政务公信力快速破解农货滞销僵局并倒逼服务一线；隐忧则在于若偏离主业或品控掉链子，将损害公信并形成“人走茶凉”。\n因此，干部直播应定位于“雪中送炭、示范探路”，最终通过培育本土“村播”、规范分拣冷链与品牌标准实现无缝交棒、长效兴农。',
    redlineTip: '观点评析最忌一边倒喊口号，高分标配：先表态—再辩证两面—最后落脚角色定位转换。',
  },

  // 大作文立意 +3 -> 10
  {
    id: 'slw_zw_08',
    type: '大作文立意',
    title: '立意拆解：「平凡微光」与「时代卓越」',
    targetChars: 240,
    maxChars: 350,
    sourceTag: '大作文立意·2024地市Q5提档专练',
    requirement: '围绕“伟大出自平凡，平凡造就伟大”，拟写大作文核心框架（含总论点+高半层 3 分论点，至少 1 个 1:2:2 展开段）。不超过 350 格。',
    material: '高铁装配钳工三十多年打磨几微米精度零件，保证万千旅客平安出行；乡村邮递员穿行大山二十余载无一错件；地方政策健全技能等级与荣誉激励，让每份日常微光汇聚出时代气象。',
    rubricPoints: [
      { id: 'p1', keyword: '比材料高半层抽象立意', summary: '不复述人物细节，按「定力—精进—制度」三维度架设分论点', score: 4, hitHints: ['定力', '精进', '制度', '平凡', '卓越'] },
      { id: 'p2', keyword: '分论点段落实 1:2:2 逻辑', summary: '含说理+一句浓缩案例（不超70字）+制度延展回扣', score: 4, hitHints: ['钳工', '微米', '生态'] },
      { id: 'p3', keyword: '克制排比壳子与名言堆砌', summary: '杜绝通篇「必由之路」套话壳子直接进入机理分析', score: 4, hitHints: ['因为', '不仅', '唯有', '并非'] },
      { id: 'p4', keyword: '规范无错别字整洁表达', summary: '标题醒目分论点句式对仗得当', score: 3, hitHints: ['【标题】', '【总论点】', '【分论点'] },
    ],
    referenceAnswer: '【标题】以平凡微光 筑时代卓越\n【总论点】卓越从不是无源之水，而是源于千万普通人对职责的久久坚守、对技艺的精微打磨与社会激励生态的正向托举。\n【分论点一（展开示例）】以“择一事终一生”之定力夯实卓越基座。浮躁最易稀释初心，唯有沉下心专注日常点滴方能滴水穿石。正如装配钳工数十年打磨微米级误差零件、山村邮递员二十年无差错穿梭崇山，正是长期笃行让微小岗位铸就稳固安全线。这提示新时代青年要远离短视虚火，做好手头每一桩小事。\n【分论点二】以“日日新又日新”之求精推动平凡蜕变。\n【分论点三】以“人人皆可出彩”之制度托举凡人微光。',
    redlineTip: '专治第 12 套 Q5 掉至 21 分：例证压缩成「装钳工数十年打磨微米部件」一句带过，腾出 140 字讲道理与制度托举！',
  },
  {
    id: 'slw_zw_09',
    type: '大作文立意',
    title: '立意拆解：「快节奏」治理中的「慢工」定力',
    targetChars: 240,
    maxChars: 350,
    sourceTag: '大作文立意·2025副省思辨提档',
    requirement: '围绕“社会求快，亦需留白与慢工”写出中心论点、高半层三维结构及一段 1:2:2 展开段。不超过 350 格。',
    material: '数字化政务追求“一秒秒批”、外卖追求“半小时必达”；但某些地方急功近利一味抢时间上新项目却仓促烂尾，反观十年磨一剑的基础科研团队、细火慢炖的古迹修缮工程却留下一流口碑。',
    rubricPoints: [
      { id: 'p1', keyword: '辨明快与慢各自适用边界', summary: '服务群众宜快如闪电，筑底长远则需慢工沉淀', score: 4, hitHints: ['快', '慢', '边界', '辩证'] },
      { id: 'p2', keyword: '破除“求快政绩观”深层分析', summary: '从制度与考核揭示为何贪图速成容易反噬高质量发展', score: 4, hitHints: ['急功近利', '考核', '政绩', '烂尾'] },
      { id: 'p3', keyword: '案例浓缩不长篇复述', summary: '科研慢工与秒批政务分别用精炼短句呈现对比', score: 4, hitHints: ['研发', '微改', '基础算法', '科研', '修缮', '秒批'] },
      { id: 'p4', keyword: '给出校准节奏治理建议', summary: '通过分类长周期考核为真正“慢工”提供容错护航', score: 3, hitHints: ['长周期', '容错', '校准'] },
    ],
    referenceAnswer: '【标题】快慢相济 校准高质量发展节奏\n【总论点】现代治理从不盲目崇拜绝对速度；唯有在便民处争分夺秒、在夯基处潜心慢工，方能让成长既有加速度更有高纯度。\n【分论点一】民生响应与流程服务须跑出“加速度”。\n【分论点二（展开示例）】科创研发与文化生态建设当持“慢工心”。有些事慢不得，有些事更急不得，违背孵化规律硬催早熟只会造出烂尾泡沫。反观十年潜心攻关基础算法的团队、精细微改不强赶工期的古建匠师，正因敬畏时间，方换来行稳致远的硬实力。政府应当推行长周期差异化考核，戒除数字速成浮躁。\n【分论点三】破除短视政绩冲动，善用制度护航久久为功。',
    redlineTip: '副省思辨作文抓手：每段把「道理—缩例—实务机制」按 1:2:2 切分，禁止只抒情不析理！',
  },
  {
    id: 'slw_zw_10',
    type: '大作文立意',
    title: '立意拆解：「执法刚性」与「治理温情」统一',
    targetChars: 240,
    maxChars: 350,
    sourceTag: '大作文立意·执法C卷终极模板',
    requirement: '立足基层执法与城市治理主题，撰写包含中心论点与三个梯度分论点的文章立意提纲。不超过 350 格。',
    material: '某区既对违法倾倒废液企业依法顶格惩处绝不姑息，又对初次忘记更新登记卡的小餐馆实行首违免罚并专员指导填表上线，周边营商满意度升至 98%。',
    rubricPoints: [
      { id: 'p1', keyword: '把握刚柔并济双翼本质', summary: '亮明刚性护航底线安全与柔性彰显执政为民本色统一', score: 4, hitHints: ['刚性', '柔性', '温度', '底线'] },
      { id: 'p2', keyword: '紧扣执法标准术语', summary: '融入首违不罚、综合查一次、说理式执法等 C 卷词', score: 4, hitHints: ['首违不罚', '综合查一次', '说理', '包容审慎'] },
      { id: 'p3', keyword: '指出程序阳光与服务导向', summary: '把制度监督与帮扶整改纳入第三维度实现法理情统一', score: 4, hitHints: ['程序', '服务', '整改', '法理情'] },
      { id: 'p4', keyword: '避免单一谈惩罚或单一谈宽容', summary: '三个分论点构成逻辑严密互支撑的治理架构', score: 3, hitHints: ['【标题】', '【分论点'] },
    ],
    referenceAnswer: '【标题】执度以刚 润民以温\n【总论点】善治之道，重在刚柔并济：既有守护公平正义与安全底线的法治铁律，又有护航微观主体成长的为民温情。\n【分论点一】以铁面刚性筑牢法治“压舱石”。在安全红线面前寸步不让，坚决纠治重大违法，方能立起规则尊严（如严打工业违法排污绝不手软）。\n【分论点二】以说理柔性铺就经营“暖心路”。在合法框架下践行包容审慎，“首违不罚”配精准帮办指导，引导轻违小微重回正轨。\n【分论点三】以阳光程序与服务协同实现“法理情”相融。推行“综合查一次”与全过程记录，做到执法即服务、整治伴引导，汇聚法治营商长久合力。',
    redlineTip: '安徽执法 C 卷拿分密码：大作文也写「首违不罚 / 综合查一次 / 执法即服务」，紧接地气绝不空泛！',
  },
];

/* ----------------------------------------------------------------------------
 * 包 4.5 · auditShenlunDraftPro 深度体检（错别字/写反词 + 重复套话 + 篇幅预算预警）
 * -------------------------------------------------------------------------- */
export interface ShenlunTypoRule {
  wrong: string;
  suggestion: string;
  originNote: string;
}

export const SHENLUN_ARCHIVE_TYPO_RULES: ShenlunTypoRule[] = [
  { wrong: '科技创 ', suggestion: '科技创新', originNote: '《死规矩·申6》真实错漏词记录' },
  { wrong: '态声', suggestion: '生态（或业态）', originNote: '《死规矩·申6》真实写反错字' },
  { wrong: '清凉卷', suggestion: '清凉度 / 清凉消费（核对原文字眼）', originNote: '《死规矩·申6》真实错别字' },
  { wrong: '全熟干温', suggestion: '全熟干燥（核对原文温度/湿度描述）', originNote: '《死规矩·申6》真实漏字错拼' },
  { wrong: '标示牌', suggestion: '标识牌', originNote: '《死规矩·申6》实务错字，常见「安全标识牌」' },
  { wrong: '原科普', suggestion: '元科普', originNote: '第15套（2025地市Q4）真实误字记录' },
  { wrong: '必由之路', suggestion: '删去空泛排比壳，直写机制原因分析', originNote: '《死规矩·作1》高频凑字套话预警' },
  { wrong: '必然选择', suggestion: '替换为「具体痛点 + 对策落地抓手」', originNote: '《死规矩·作1》高频凑字套话预警' },
  { wrong: '必经之法', suggestion: '删去空泛排比，腾出 60 字写深层分析', originNote: '《死规矩·作1》高频凑字套话预警' },
];

export interface ShenlunProAuditResult {
  charCount: number;
  maxChars: number;
  fillRatioPct: number;
  spaceStatus: 'empty' | 'under' | 'optimal' | 'tight' | 'over';
  typoHits: Array<{ wrong: string; suggestion: string; originNote: string; count: number }>;
  repeatedCliches: Array<{ phrase: string; count: number; tip: string }>;
  missingSubheadings: boolean;
  suggestions: string[];
}

const QUOTE_CLICHE_WATCHLIST = [
  '民生无小事',
  '民惟邦本',
  '民生是人民幸福之基',
  '一枝一叶总关情',
];

export function auditShenlunDraftPro(
  draft: string,
  item: Pick<ShenlunPracticeItem, 'type' | 'maxChars' | 'targetChars'>,
): ShenlunProAuditResult {
  const clean = draft.trim();
  const charCount = Array.from(clean.replace(/\r?\n/g, '')).length;
  const maxChars = Math.max(50, item.maxChars);
  const fillRatioPct = Math.round((charCount / maxChars) * 100);

  let spaceStatus: ShenlunProAuditResult['spaceStatus'] = 'optimal';
  if (charCount === 0) spaceStatus = 'empty';
  else if (charCount > maxChars) spaceStatus = 'over';
  else if (fillRatioPct >= 95) spaceStatus = 'tight';
  else if (fillRatioPct < 65) spaceStatus = 'under';

  const typoHits: ShenlunProAuditResult['typoHits'] = [];
  for (const rule of SHENLUN_ARCHIVE_TYPO_RULES) {
    const token = rule.wrong.trim();
    const parts = draft.split(token);
    if (parts.length > 1) {
      typoHits.push({
        wrong: token,
        suggestion: rule.suggestion,
        originNote: rule.originNote,
        count: parts.length - 1,
      });
    }
  }
  if (/科技创(?![新业造意])/.test(draft)) {
    typoHits.push({
      wrong: '科技创(缺字)',
      suggestion: '科技创新 / 科技创业（顺读查漏字）',
      originNote: '《死规矩·申6》防缺字核查',
      count: 1,
    });
  }

  const repeatedCliches: ShenlunProAuditResult['repeatedCliches'] = [];
  for (const q of QUOTE_CLICHE_WATCHLIST) {
    const cnt = draft.split(q).length - 1;
    if (cnt >= 2) {
      repeatedCliches.push({
        phrase: q,
        count: cnt,
        tip: '违反「作1」：同一名言全篇最多出现 1 次，重复贴用人工阅卷极易压档！',
      });
    }
  }

  const hasStructureMark = /(?:^|\n)\s*(?:[1-9][.、.]|[一二三四五六]、|【)/.test(draft);
  const missingSubheadings = charCount >= 120 && !hasStructureMark;

  const suggestions: string[] = [];
  if (spaceStatus === 'over') {
    suggestions.push(`当前已超限 ${charCount - maxChars} 字，请立即砍去场景细节并压缩并列列举，确保一字不超。`);
  } else if (spaceStatus === 'under') {
    suggestions.push(`当前篇幅仅占 ${fillRatioPct}%，建议按 85%–95% 合理铺满材料原词，避免遗漏采分要点。`);
  } else if (spaceStatus === 'tight') {
    suggestions.push(`已使用 ${fillRatioPct}% 篇幅，即将贴近上限，建议预留结尾句格子。`);
  }
  if (missingSubheadings) {
    suggestions.push('未检测到分条标号与上位小标题，请按「1. 4–6字小标题。具体原词」排版方便阅卷扫点。');
  }
  if (draft.includes('强制')) {
    suggestions.push('检测到「强制」字眼：如针对群众/食堂/员工使用「强制要求」违背政务常识，请改用引导/规范。');
  }

  return {
    charCount,
    maxChars,
    fillRatioPct,
    spaceStatus,
    typoHits,
    repeatedCliches,
    missingSubheadings,
    suggestions,
  };
}
