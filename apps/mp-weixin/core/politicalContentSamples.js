"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SAMPLE_POLITICAL_COMBOS = void 0;
const review = { status: 'reviewed', revision: 'sample-20261208-r1', checkedAt: '2026-12-08', checks: ['source', 'uniqueness', 'analysis'] };
const reportUrl = 'https://app.www.gov.cn/govdata/gov/202210/25/493662/article.html';
exports.SAMPLE_POLITICAL_COMBOS = [
    {
        id: 'sample_political_1', title: '新质生产力：内涵与标志的区分', topicTag: '概念辨析 · 2024年论述',
        stem: '根据既有核验卡片中的新质生产力表述，下列判断正确的有哪几项？', mode: 'correct',
        statements: [
            { num: '①', text: '创新在新质生产力中起主导作用', isCorrect: true, reason: '对应已核原文对创新主导地位的表述。', cardId: 'th_01_new_quality_productivity' },
            { num: '②', text: '仅增加劳动者数量就足以定义新质生产力', isCorrect: false, reason: '基本内涵涉及劳动者、劳动资料、劳动对象及其优化组合的跃升，不能缩减为单一数量增长。', cardId: 'th_01_new_quality_productivity' },
            { num: '③', text: '核心标志是全要素生产率大幅提升', isCorrect: true, reason: '核心标志与基本内涵是不同层次，须按原表述辨认。', cardId: 'th_01_new_quality_productivity' },
            { num: '④', text: '高产量本身就能替代对质态和效率的判断', isCorrect: false, reason: '单纯产量增加不能代替创新主导、质态跃升和全要素生产率提升。', cardId: 'th_01_new_quality_productivity' },
        ],
        options: ['①③', '①②', '②④', '②③④'], answerIndex: 0,
        analysis: '创新主导与全要素生产率提升分别对应关键定位和核心标志，因此①③成立。②把要素及其优化组合的跃升缩成劳动者数量，④又以单一产量取代质量和效率，均丢失原文限定。本题依据2024年已核论述编写，不以未核的新增表述替换原依据。',
        sourceCardIds: ['th_01_new_quality_productivity'], review,
        sourceRefs: [{ label: '习近平关于发展新质生产力的论述，国家发展改革委转载', url: 'https://www.ndrc.gov.cn/xwdt/ztzl/NEW_srxxgcjjpjjsx/jjsxyjqk/tszl/xzscl/202405/t20240520_1386337_ext.html', location: '基本内涵、核心标志段' }],
    },
    {
        id: 'sample_political_2', title: '中国式现代化：共同特征与中国特色', topicTag: '二十大报告 · 现代化',
        stem: '对卡片所引中国式现代化表述的理解，下列正确的有哪几项？', mode: 'correct',
        statements: [
            { num: '①', text: '既承认各国现代化有共同特征，也强调基于国情的中国特色', isCorrect: true, reason: '原文同时保留共同特征与中国特色两方面。', cardId: 'th_02_chinese_modernization' },
            { num: '②', text: '物质文明与精神文明相协调属于其中国特色', isCorrect: true, reason: '对应五个中国特色中的一项。', cardId: 'th_02_chinese_modernization' },
            { num: '③', text: '只要强调中国特色，就必须否认现代化的共同特征', isCorrect: false, reason: '将原文同时成立的两个方面错误对立。', cardId: 'th_02_chinese_modernization' },
            { num: '④', text: '只要部分人富裕，就算实现中国式现代化要求的共同富裕', isCorrect: false, reason: '共同富裕的范围是全体人民，不能用部分人的富裕替代。', cardId: 'th_02_chinese_modernization' },
        ],
        options: ['①②', '②③', '①④', '③④'], answerIndex: 0,
        analysis: '①保留共同特征和中国特色的统一，②准确对应两个文明相协调，所以两项正确。③把兼有关系改成互斥，④又把全体人民共同富裕缩减为部分人富裕，都改变了原意。复习时应逐项核对关系和范围，避免只记零散关键词而漏掉完整表述。',
        sourceCardIds: ['th_02_chinese_modernization'], review,
        sourceRefs: [{ label: '党的二十大报告全文，中国政府网转载', url: reportUrl, location: '第三部分，中国式现代化段' }],
    },
    {
        id: 'sample_political_3', title: '民主与法治：定位词核对', topicTag: '二十大报告 · 民主法治',
        stem: '根据两张已核卡片，下列定位判断正确的有哪几项？', mode: 'correct',
        statements: [
            { num: '①', text: '全过程人民民主是社会主义民主政治的本质属性', isCorrect: true, reason: '对应报告关于全过程人民民主的定位。', cardId: 'th_08_whole_process_democracy' },
            { num: '②', text: '全过程人民民主只包含选举，不涉及协商、管理与监督', isCorrect: false, reason: '把全过程压缩为单一环节，遗漏卡片中的全链条内涵。', cardId: 'th_08_whole_process_democracy' },
            { num: '③', text: '法治政府建设是全面依法治国的重点任务和主体工程', isCorrect: true, reason: '对应报告关于法治政府建设的定位，不能错换主体。', cardId: 'th_09_rule_of_law_government' },
            { num: '④', text: '可以把上述主体工程中的法治政府直接换成法治社会', isCorrect: false, reason: '卡片明确区分法治政府与法治社会的定位，替换后不符原文。', cardId: 'th_09_rule_of_law_government' },
        ],
        options: ['①③', '①②③', '②④', '③④'], answerIndex: 0,
        analysis: '①③分别对应民主本质属性与法治政府主体工程，均有已核原文支持。②遗漏全过程民主的多个环节，④则偷换定位中的主体。此类题要把主体和定位词一起记忆，不宜只见本质属性或主体工程便脱离对象作答。',
        sourceCardIds: ['th_08_whole_process_democracy', 'th_09_rule_of_law_government'], review,
        sourceRefs: [{ label: '党的二十大报告全文，中国政府网转载', url: reportUrl, location: '第六、第七部分' }],
    },
    {
        id: 'sample_political_4', title: '市场与政府：防止绝对化理解', topicTag: '三中全会决定 · 改革',
        stem: '依据已核市场与政府关系卡片，下列理解正确的有哪几项？', mode: 'correct',
        statements: [
            { num: '①', text: '发挥市场机制作用有助于提高资源配置效率', isCorrect: true, reason: '对应放得活的一面及资源配置效率的要求。', cardId: 'th_03_reform_market_gov' },
            { num: '②', text: '管得住意味着政府必须代替市场决定全部资源配置', isCorrect: false, reason: '政府维护秩序、弥补市场失灵，不能替代市场包办一切。', cardId: 'th_03_reform_market_gov' },
            { num: '③', text: '放得活可以与维护市场秩序、弥补市场失灵相统一', isCorrect: true, reason: '卡片同时保留市场活力和政府治理作用。', cardId: 'th_03_reform_market_gov' },
            { num: '④', text: '只要强调市场作用，就应取消维护公平竞争的职责', isCorrect: false, reason: '把市场和政府的作用绝对对立，丢失维护秩序的要求。', cardId: 'th_03_reform_market_gov' },
        ],
        options: ['①③', '②③', '①②④', '②④'], answerIndex: 0,
        analysis: '①③把市场活力、资源配置效率与政府维护秩序统一起来，符合卡片依据。②把管得住扩大为政府替代全部市场配置，④又从强调市场推出取消治理职责，两者都属于将不同作用绝对对立。判断时应保留原文中既放得活又管得住的完整关系。',
        sourceCardIds: ['th_03_reform_market_gov'], review,
    },
];
