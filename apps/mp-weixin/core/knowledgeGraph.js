"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KNOWLEDGE_GRAPH_EDGES = exports.KNOWLEDGE_GRAPH_NODES = void 0;
exports.generateCountdownRoadmap = generateCountdownRoadmap;
exports.parseCustomClozeNote = parseCustomClozeNote;
const math_js_1 = require("./math.js");
exports.KNOWLEDGE_GRAPH_NODES = [
    {
        id: 'kg_center',
        label: '中国式现代化',
        cluster: 'politics',
        x: 50,
        y: 48,
        summary: '新时代新征程党的中心任务，五大中国特色与本质要求构成公考政治与申论总纲。',
        keyYears: ['二十大', '二十届三中全会'],
        relatedTerms: ['高质量发展', '共同富裕', '物质文明和精神文明相协调'],
    },
    {
        id: 'kg_reform',
        label: '进一步全面深化改革',
        cluster: 'politics',
        x: 24,
        y: 26,
        summary: '以经济体制改革为牵引，注重系统集成、突出重点与改革实效；七个聚焦统筹推进。',
        keyYears: ['二十届三中全会'],
        relatedTerms: ['关键一招', '系统集成', '守正创新'],
    },
    {
        id: 'kg_high_quality',
        label: '高质量发展',
        cluster: 'economy',
        x: 75,
        y: 24,
        summary: '全面建设社会主义现代化国家的首要任务，以新发展理念为引领。',
        keyYears: ['十四五', '十五五规划建议'],
        relatedTerms: ['新质生产力', '全国统一大市场', '高水平科技自立自强'],
    },
    {
        id: 'kg_new_quality',
        label: '新质生产力',
        cluster: 'economy',
        x: 86,
        y: 44,
        summary: '创新起主导作用，具有高科技、高效能、高质量特征，以全要素生产率大幅提升为核心标志。',
        keyYears: ['2024', '2025', '2026'],
        relatedTerms: ['因地制宜', '未来产业', '现代化产业体系'],
    },
    {
        id: 'kg_market',
        label: '有效市场与有为政府',
        cluster: 'economy',
        x: 78,
        y: 68,
        summary: '充分发挥市场在资源配置中的决定性作用，更好发挥政府作用。高频红蓝辨析考点。',
        keyYears: ['三中全会'],
        relatedTerms: ['全国统一大市场', '要素市场化', '营商环境'],
    },
    {
        id: 'kg_innovation',
        label: '教育科技人才一体',
        cluster: 'politics',
        x: 52,
        y: 16,
        summary: '全面建设社会主义现代化国家的基础性、战略性支撑，创新是第一动力、人才是第一资源。',
        keyYears: ['二十大', '三中全会'],
        relatedTerms: ['科教兴国', '人才强国', '关键核心技术攻关'],
    },
    {
        id: 'kg_democracy',
        label: '全过程人民民主',
        cluster: 'governance',
        x: 22,
        y: 52,
        summary: '社会主义民主政治的本质属性，全链条、全方位、全覆盖的民意吸纳机制。',
        keyYears: ['新时代'],
        relatedTerms: ['基层协商', '人民当家作主', '共建共治共享'],
    },
    {
        id: 'kg_rule_of_law',
        label: '全面依法治国',
        cluster: 'law',
        x: 28,
        y: 78,
        summary: '坚持依法治国、依法执政、依法行政共同推进，法治国家、法治政府、法治社会一体建设。',
        keyYears: ['宪法', '行政复议法(2024施行)'],
        relatedTerms: ['依宪治国', '权责法定', '严格规范公正文明执法'],
    },
    {
        id: 'kg_admin_law',
        label: '行政法三剑客',
        cluster: 'law',
        x: 12,
        y: 72,
        summary: '行政许可、行政处罚（新增通报批评/首违不罚）、行政复议（主渠道、一般60日）与行政诉讼（一般6个月）。',
        keyYears: ['2021', '2024'],
        relatedTerms: ['听证权利', '复议前置', '处罚与教育相结合'],
    },
    {
        id: 'kg_civil_code',
        label: '民法典核心规则',
        cluster: 'law',
        x: 14,
        y: 90,
        summary: '出生至死亡享有权利能力；8周岁与18周岁划分行为能力；普通诉讼时效3年。',
        keyYears: ['2021施行'],
        relatedTerms: ['效力待定', '无因管理', '居住权'],
    },
    {
        id: 'kg_rural',
        label: '乡村全面振兴',
        cluster: 'shenlun',
        x: 56,
        y: 82,
        summary: '学习运用“千万工程”经验，锚定粮食安全底线，发展县域富民产业与和美乡村建设。',
        keyYears: ['中央一号文件'],
        relatedTerms: ['耕地红线', '城乡融合', '农产品附加值'],
    },
    {
        id: 'kg_ecology',
        label: '绿水青山与双碳',
        cluster: 'shenlun',
        x: 82,
        y: 88,
        summary: '坚持山水林田湖草沙一体化保护和系统治理，协同推进降碳、减污、扩绿、增长。',
        keyYears: ['2030碳达峰', '2060碳中和'],
        relatedTerms: ['生态产品价值实现', '绿色转型', '系统治理'],
    },
    {
        id: 'kg_grassroots',
        label: '基层治理现代化',
        cluster: 'governance',
        x: 42,
        y: 70,
        summary: '党建引领基层治理与智慧减负，推动资源、服务、管理向基层下沉。',
        keyYears: ['B卷高频'],
        relatedTerms: ['网格化微治理', '形式主义整治', '一网通办'],
    },
    {
        id: 'kg_culture',
        label: '文化传承与文旅融合',
        cluster: 'shenlun',
        x: 36,
        y: 38,
        summary: '坚持创造性转化、创新性发展，培育沉浸式数字文旅与非遗活态保护新场景。',
        keyYears: ['两个结合'],
        relatedTerms: ['文化软实力', '微改造精提升', '文化赋能'],
    },
    {
        id: 'kg_livelihood',
        label: '民生保障与一老一小',
        cluster: 'governance',
        x: 64,
        y: 62,
        summary: '在发展中保障和改善民生，聚焦稳就业、医共体分级诊疗、社区嵌入式养老托育。',
        keyYears: ['省市A/B卷常考'],
        relatedTerms: ['普惠托育', '居家社区养老', '兜底线织密网'],
    },
    {
        id: 'kg_open',
        label: '高水平对外开放',
        cluster: 'economy',
        x: 68,
        y: 38,
        summary: '稳步扩大规则、规制、管理、标准等制度型开放，建设更高水平开放型经济新体制。',
        keyYears: ['自贸试验区', '长三角一体化'],
        relatedTerms: ['制度型开放', '跨境电商', '双向投资'],
    },
    {
        id: 'kg_safety',
        label: '统筹发展和安全',
        cluster: 'governance',
        x: 50,
        y: 94,
        summary: '坚持总体国家安全观，实现高质量发展和高水平安全良性互动，防范化解重点领域风险。',
        keyYears: ['全卷底线思维'],
        relatedTerms: ['粮食安全', '数据安全', '安全生产闭环'],
    },
    {
        id: 'kg_servant',
        label: '法治政府与公务员能力',
        cluster: 'law',
        x: 16,
        y: 36,
        summary: '树立正确政绩观，坚持实事求是、依法行政与精准服务群众的实干导向。',
        keyYears: ['行政执法C卷'],
        relatedTerms: ['首问负责', '柔性执法', '调查研究'],
    },
    {
        id: 'kg_fiscal_monetary',
        label: '财政与货币政策组合',
        cluster: 'economy',
        x: 92,
        y: 26,
        summary: '更加积极的财政政策（超长期特别国债/赤字统筹）协同适度宽松货币政策扩大内需。',
        keyYears: ['2026政策包'],
        relatedTerms: ['降准降息', '专项债', '逆周期调节'],
    },
    {
        id: 'kg_domestic_demand',
        label: '扩大内需与统一大市场',
        cluster: 'economy',
        x: 88,
        y: 58,
        summary: '增强消费基础性作用，畅通商品与要素流通，打破地方保护割据。',
        keyYears: ['中央经济工作会议'],
        relatedTerms: ['以旧换新', '首发经济', '全国统一大市场'],
    },
    {
        id: 'kg_social_security',
        label: '三次分配与就业优先',
        cluster: 'governance',
        x: 68,
        y: 78,
        summary: '以高质量充分就业为最基本民生，健全多层次社保兜底与常住地公共服务。',
        keyYears: ['十五五', '国办意见'],
        relatedTerms: ['普惠性基础性兜底性', '常住地保障', '零工权益'],
    },
    {
        id: 'kg_anti_corruption',
        label: '自我革命与正确政绩观',
        cluster: 'politics',
        x: 34,
        y: 12,
        summary: '以严明纪律作风涵养实干氛围，整治指尖形式主义与形象工程，落实三个区分开来。',
        keyYears: ['二十大', '学习教育'],
        relatedTerms: ['八项规定精神', '潜绩与显绩', '容错纠错'],
    },
    {
        id: 'kg_digital_gov',
        label: '数字政府与一网通办',
        cluster: 'governance',
        x: 38,
        y: 62,
        summary: '打通跨部门数据孤岛，推行扫码入企综合查一次、电子证照互认与基层电子台账减负。',
        keyYears: ['高效办成一件事'],
        relatedTerms: ['综合查一次', '数据共享', '智慧预警'],
    },
    {
        id: 'kg_shenlun_essay',
        label: '申论辩证立意与应用公文',
        cluster: 'shenlun',
        x: 50,
        y: 70,
        summary: '小题抓 4-6 字上位词+原词配额防超格，大作文高半层三维立意按 1:2:2 展开。',
        keyYears: ['A/B/C三卷'],
        relatedTerms: ['上位总括词', '双层结构', '先细后粗预警'],
    },
];
exports.KNOWLEDGE_GRAPH_EDGES = [
    { from: 'kg_center', to: 'kg_reform', relation: '根本动力' },
    { from: 'kg_center', to: 'kg_high_quality', relation: '首要任务' },
    { from: 'kg_center', to: 'kg_rule_of_law', relation: '重要保障' },
    { from: 'kg_center', to: 'kg_democracy', relation: '本质属性' },
    { from: 'kg_high_quality', to: 'kg_new_quality', relation: '内在引擎' },
    { from: 'kg_high_quality', to: 'kg_innovation', relation: '核心支撑' },
    { from: 'kg_high_quality', to: 'kg_market', relation: '体制保障' },
    { from: 'kg_high_quality', to: 'kg_open', relation: '制度拓展' },
    { from: 'kg_rule_of_law', to: 'kg_admin_law', relation: '法治政府' },
    { from: 'kg_rule_of_law', to: 'kg_civil_code', relation: '民事基石' },
    { from: 'kg_rule_of_law', to: 'kg_servant', relation: '执法规范' },
    { from: 'kg_democracy', to: 'kg_grassroots', relation: '落地载体' },
    { from: 'kg_grassroots', to: 'kg_livelihood', relation: '服务落点' },
    { from: 'kg_center', to: 'kg_rural', relation: '三农底盘' },
    { from: 'kg_rural', to: 'kg_ecology', relation: '生态宜居' },
    { from: 'kg_center', to: 'kg_culture', relation: '精神文明' },
    { from: 'kg_center', to: 'kg_safety', relation: '底线保障' },
    { from: 'kg_high_quality', to: 'kg_fiscal_monetary', relation: '宏观组合' },
    { from: 'kg_high_quality', to: 'kg_domestic_demand', relation: '战略基点' },
    { from: 'kg_market', to: 'kg_domestic_demand', relation: '统一要素' },
    { from: 'kg_livelihood', to: 'kg_social_security', relation: '托底保障' },
    { from: 'kg_reform', to: 'kg_anti_corruption', relation: '纪律护航' },
    { from: 'kg_center', to: 'kg_anti_corruption', relation: '政治引领' },
    { from: 'kg_servant', to: 'kg_anti_corruption', relation: '正确政绩观' },
    { from: 'kg_grassroots', to: 'kg_digital_gov', relation: '数智减负' },
    { from: 'kg_servant', to: 'kg_digital_gov', relation: '扫码查一次' },
    { from: 'kg_new_quality', to: 'kg_innovation', relation: '科教赋能' },
    { from: 'kg_culture', to: 'kg_shenlun_essay', relation: '立意涵养' },
    { from: 'kg_grassroots', to: 'kg_shenlun_essay', relation: '实务素材' },
    { from: 'kg_rural', to: 'kg_livelihood', relation: '共同富裕' },
    { from: 'kg_ecology', to: 'kg_high_quality', relation: '绿色转型' },
    { from: 'kg_safety', to: 'kg_shenlun_essay', relation: '底线思维' },
];
const SUBJECT_TASK_BANK = {
    quant: [
        { title: '资料分析一表通算 + 13 专项提速', mins: 30, linkedRoute: 'one_table' },
        { title: '行测速算 18 项直除基本功热身', mins: 20, linkedRoute: 'basic_calc' },
        { title: '数量 8 大母题 + 1 分钟秒杀实验', mins: 30, linkedRoute: 'genesis_lab' },
    ],
    verbal: [
        { title: '高频成语 + 50 题真题语境逻辑填空', mins: 25, linkedRoute: 'idioms' },
        { title: '言语片段阅读 X 光结构定位专练', mins: 25, linkedRoute: 'genesis_lab' },
    ],
    theory: [
        { title: '马克蓝字自测讲义 2 专题 + 找茬辨析', mins: 25, linkedRoute: 'theory' },
        { title: '政治理论原文对照卡 + 时政月报速览', mins: 20, linkedRoute: 'genesis_lab' },
    ],
    shenlun: [
        { title: '申论 25×N 规范词翻转 + 对策填空', mins: 25, linkedRoute: 'shenlun' },
        { title: '16 类公文格式样板与快测', mins: 20, linkedRoute: 'shenlun' },
    ],
    review: [
        { title: 'FSRS 临界遗忘 90 秒抢救 + 错题重刷', mins: 20, linkedRoute: 'cognitive_radar' },
        { title: '判断推理 SVG 图推与逻辑演绎强化', mins: 25, linkedRoute: 'judgment' },
    ],
    custom: [
        { title: '逻辑填空 + 易混成语 15 题速刷', mins: 15, linkedRoute: 'idioms' },
    ],
};
function addDaysIso(baseIso, addDays) {
    const m = baseIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const base = m
        ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
        : new Date();
    const d = new Date(base.getTime() + addDays * 86400000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function generateCountdownRoadmap(targetDateIso, dailyHours = 3, weakSubjects = ['quant', 'verbal'], nowDateIso = addDaysIso('', 0)) {
    const safeHours = Math.max(1, Math.min(10, Math.round(dailyHours)));
    const t0 = new Date(nowDateIso).getTime();
    const t1 = new Date(targetDateIso).getTime();
    const daysRemaining = Number.isFinite(t0) && Number.isFinite(t1)
        ? Math.max(1, Math.ceil((t1 - t0) / 86400000))
        : 60;
    const baseDays = Math.max(1, Math.round(daysRemaining * 0.35));
    const drillDays = Math.max(1, Math.round(daysRemaining * 0.35));
    const mockDays = Math.max(1, Math.round(daysRemaining * 0.2));
    const sprintDays = Math.max(1, daysRemaining - baseDays - drillDays - mockDays);
    const weakLabels = weakSubjects
        .map((s) => s === 'quant'
        ? '资料/数量'
        : s === 'verbal'
            ? '言语理解'
            : s === 'theory'
                ? '政治理论'
                : s === 'shenlun'
                    ? '申论工坊'
                    : '判断/复盘')
        .join('、');
    const stages = [
        {
            name: '阶段 1 · 基础扫盲与基本功定型',
            daysSpan: `第 1–${baseDays} 天`,
            focus: `优先补强薄弱科（${weakLabels || '全科均衡'}），每天固定速算 + 讲义蓝字自测打底。`,
            dailyRule: `每日 ${safeHours} 小时：60% 专项拆分 + 40% 基础记忆卡片`,
        },
        {
            name: '阶段 2 · 高频题型闭环与错因清零',
            daysSpan: `第 ${baseDays + 1}–${baseDays + drillDays} 天`,
            focus: '进入一表通算、图推 6 大规律、申论方格纸踩分点提炼，建立个人错因标签。',
            dailyRule: '每日按耗时-正确率标靶刷题，当天错题当晚进 FSRS 队列',
        },
        {
            name: '阶段 3 · 全真配时套卷与策略取舍',
            daysSpan: `第 ${baseDays + drillDays + 1}–${baseDays + drillDays + mockDays} 天`,
            focus: '每周 2–3 套 120/130 题全真模考，训练数量秒杀取舍与行测涂卡节奏。',
            dailyRule: '严格卡点交卷 + 复盘四象限「慢错/快错」黑洞题',
        },
        {
            name: '阶段 4 · 考前冲刺与临界记忆抢救',
            daysSpan: `最后 ${sprintDays} 天`,
            focus: '停刷偏难怪题，专攻 FSRS 90 秒遗忘抢救、时政月报、公文格式与申论金句。',
            dailyRule: '保持 15 分钟早晚手感热身 + 规律作息',
        },
    ];
    // Generate actionable next 7 days planTodos weighted toward weakSubjects
    const orderedSubjects = [
        ...weakSubjects,
        ...['quant', 'verbal', 'theory', 'shenlun', 'review'].filter((s) => !weakSubjects.includes(s)),
    ];
    const generatedTodos = [];
    const nowTs = Date.now();
    const tasksPerDay = safeHours >= 4 ? 3 : 2;
    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
        const dateStr = addDaysIso(nowDateIso, dayOffset);
        for (let slotIdx = 0; slotIdx < tasksPerDay; slotIdx++) {
            // Day 6 (weekend) inserts a full mock
            const subj = dayOffset === 5 && slotIdx === 0
                ? 'custom'
                : orderedSubjects[(dayOffset * tasksPerDay + slotIdx) % orderedSubjects.length];
            const pool = SUBJECT_TASK_BANK[subj];
            const tpl = pool[(dayOffset + slotIdx) % pool.length];
            const period = slotIdx === 0 ? 'morning' : slotIdx === 1 ? 'afternoon' : 'evening';
            const startTime = slotIdx === 0 ? '09:00' : slotIdx === 1 ? '14:30' : '20:00';
            generatedTodos.push({
                id: (0, math_js_1.uid)('plan_auto'),
                title: tpl.title,
                subject: subj,
                mins: tpl.mins,
                period,
                startTime,
                date: dateStr,
                done: false,
                updatedAt: nowTs,
                linkedRoute: tpl.linkedRoute,
            });
        }
    }
    return {
        daysRemaining,
        dailyHours: safeHours,
        stages,
        generatedTodos,
    };
}
/**
 * 把用户粘贴的机构笔记 / Markdown 中 `**重点**`、`==重点==`、`【重点】` 转成可点按翻开的蓝字自测卡。
 */
function parseCustomClozeNote(rawText, title = '我的自建蓝字讲义') {
    const input = String(rawText || '').trim();
    if (!input) {
        return { title: title.trim() || '我的自建蓝字讲义', segments: [], blankCount: 0 };
    }
    const pattern = /\*\*([^*\n]{1,36})\*\*|==([^=\n]{1,36})==|【([^】\n]{1,36})】/g;
    const segments = [];
    let lastIndex = 0;
    let blankCount = 0;
    for (const match of input.matchAll(pattern)) {
        const idx = match.index ?? 0;
        if (idx > lastIndex) {
            segments.push({
                text: input.slice(lastIndex, idx),
                isBlank: false,
                index: -1,
            });
        }
        const blankWord = (match[1] ?? match[2] ?? match[3] ?? '').trim();
        if (blankWord) {
            segments.push({
                text: blankWord,
                isBlank: true,
                index: blankCount,
            });
            blankCount += 1;
        }
        lastIndex = idx + match[0].length;
    }
    if (lastIndex < input.length) {
        segments.push({
            text: input.slice(lastIndex),
            isBlank: false,
            index: -1,
        });
    }
    return {
        title: title.trim() || '我的自建蓝字讲义',
        segments,
        blankCount,
    };
}
