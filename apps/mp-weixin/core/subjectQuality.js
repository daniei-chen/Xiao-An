"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QUALITY_POLITICAL_COMBOS = exports.QUALITY_COMMON_DRILLS = void 0;
const review = {
    status: 'reviewed', revision: 'subject-quality-20261209-r1', checkedAt: '2026-12-09',
    checks: ['source', 'uniqueness', 'analysis'],
    note: '逐项对照讲义页码及所列原文依据，题目与解析为原创专项。',
};
const lawLabel = '《公基》《常识》系统课（下册法律部分）·20260201版';
const civilCodeUrl = 'https://www.court.gov.cn/zixun/xiangqing/233181.html';
exports.QUALITY_COMMON_DRILLS = [
    {
        id: 'quality_common_01', topic: '法律',
        question: '6周岁的小林独自接受邻居赠送的一本图书，赠与未附任何义务，也未经法定代理人代理。仅就小林独立实施的接受赠与行为，根据《民法典》应认定为哪种效力？',
        options: ['无效', '因纯获利益而当然有效', '经法定代理人追认后才有效的效力待定行为', '有效，但法定代理人可以任意撤销'], answerIndex: 0,
        rule: '无民事行为能力与限制民事行为能力的适用边界',
        analysis: '小林不满8周岁，适用第二十条及第一百四十四条，无民事行为能力人独立实施的民事法律行为无效。纯获利益行为可独立有效，是第十九条、第一百四十五条对限制民事行为能力人的规则，不能直接用于6周岁儿童。效力待定及有效后撤销也不是本题的法律后果。题干限定独立接受，排除了由法定代理人代理接受的情形。',
        review, sourceRefs: [
            { label: lawLabel, location: 'PDF第53页（讲义第50页），三类民事行为能力；题目与解析为原创' },
            { label: '《中华人民共和国民法典》，最高人民法院公布全文', url: civilCodeUrl, location: '第十九条、第二十条、第一百四十四条及第一百四十五条，2026-12-09核对' },
        ],
    },
    {
        id: 'quality_common_02', topic: '法律',
        question: '15周岁且能辨认自己行为的小周接受姑姑无偿赠送的图书，未附任何付款、劳动或其他义务，父母尚未表示意见。根据《民法典》，该行为如何认定？',
        options: ['属于纯获利益的行为，可以独立实施并有效', '所有未成年人接受赠与均无效', '须等待父母追认，现处于效力待定状态', '须等小周年满18周岁才发生效力'], answerIndex: 0,
        rule: '限制民事行为能力人的纯获利益行为',
        analysis: '小周属于限制民事行为能力人，但本题赠与不附负担，属于纯获利益，依第十九条、第一百四十五条可以独立实施并有效。不能把未成年人一概等同无民事行为能力人，也不能把超出能力范围的其他行为需要同意或追认的规则套到纯获利益行为。年满18周岁不是本题行为生效的等待条件。',
        review, sourceRefs: [
            { label: lawLabel, location: 'PDF第53页（讲义第50页），限制民事行为能力；题目与解析为原创' },
            { label: '《中华人民共和国民法典》，最高人民法院公布全文', url: civilCodeUrl, location: '第十九条、第一百四十五条，2026-12-09核对' },
        ],
    },
    {
        id: 'quality_common_03', topic: '法律',
        question: '成年人张某具有完全民事行为能力，与愿意担任监护人的朋友书面协商，确定将来由朋友担任监护人。根据《民法典》第三十三条，该朋友何时履行约定的监护职责？',
        options: ['张某丧失或者部分丧失民事行为能力时', '双方书面协议签订时，无论张某能力状况如何', '张某退休时，无论张某能力状况如何', '张某死亡后，作为遗产管理人履行监护职责'], answerIndex: 0,
        rule: '意定监护的约定主体、形式与履职条件',
        analysis: '第三十三条允许具有完全民事行为能力的成年人事先以书面形式协商确定监护人，履职条件是本人丧失或者部分丧失民事行为能力。协议签订只是预先安排，退休不当然意味着能力丧失，死亡后的遗产管理也不能替代对在世自然人的监护。朋友愿意并经书面协商符合题设，不能误以为只有近亲属才可担任。',
        review, sourceRefs: [
            { label: lawLabel, location: 'PDF第54页（讲义第51页），意定监护；题目与解析为原创' },
            { label: '《中华人民共和国民法典》，最高人民法院公布全文', url: civilCodeUrl, location: '第三十三条，2026-12-09核对' },
        ],
    },
    {
        id: 'quality_common_04', topic: '法律',
        question: '甲乙于3月1日订立有效的书面居住权合同，甲于3月5日交付住宅，乙于3月10日实际入住，双方于3月15日办理居住权登记。根据《民法典》，居住权自何时设立？',
        options: ['3月15日登记时', '3月1日合同生效时', '3月5日住宅交付时', '3月10日实际入住时'], answerIndex: 0,
        rule: '居住权自登记时设立',
        analysis: '第三百六十八条明确居住权自登记时设立，故为3月15日。订立有效合同、交付住宅、实际入住是不同的事实，均不能替代居住权登记。尤其不要套用地役权自合同生效时设立的规则，居住权的物权设立时间有独立规定。',
        review, sourceRefs: [
            { label: lawLabel, location: 'PDF第62页（讲义第59页），居住权与地役权；题目与解析为原创' },
            { label: '《中华人民共和国民法典》，最高人民法院公布全文', url: civilCodeUrl, location: '第三百六十七条、第三百六十八条及第三百七十四条，2026-12-09核对' },
        ],
    },
    {
        id: 'quality_common_05', topic: '法律',
        question: '关于《民法典》规定的居住权，下列说法正确的是哪一项？',
        options: ['原则上无偿设立，但当事人可以另行约定有偿设立', '只要住宅所有权人同意，居住权本身就可以转让', '居住权人死亡后，其继承人当然继承该居住权', '设立居住权的住宅即使另有约定也一律不得出租'], answerIndex: 0,
        rule: '居住权的有偿约定、转让继承与出租例外分别判断',
        analysis: '第三百六十八条规定居住权无偿设立，但当事人另有约定的除外。第三百六十九条分别规定居住权不得转让、继承，以及住宅原则上不得出租但当事人另有约定除外。不能把出租的约定例外移植为居住权转让、继承的例外，也不能抹去出租本身的约定例外。',
        review, sourceRefs: [
            { label: lawLabel, location: 'PDF第62页（讲义第59页），居住权；题目与解析为原创' },
            { label: '《中华人民共和国民法典》，最高人民法院公布全文', url: civilCodeUrl, location: '第三百六十八条及第三百六十九条，2026-12-09核对' },
        ],
    },
    {
        id: 'quality_common_06', topic: '法律',
        question: '邻居出差期间住宅水管爆裂，李某没有法定或约定义务，无法及时联系邻居，为避免其财物受损，请人紧急关阀维修并支付合理必要费用。该管理符合邻居真实意思。根据《民法典》，李某可提出哪项请求？',
        options: ['请求邻居偿还为管理事务支出的必要费用', '只能自行负担，因为双方没有委托合同', '当然取得与专业维修公司相同标准的服务报酬', '因未取得事先授权而必须赔偿邻居全部财物价值'], answerIndex: 0,
        rule: '无因管理的必要费用与服务报酬区分',
        analysis: '题设具备没有法定或约定义务、为避免他人利益受损而管理他人事务且符合受益人真实意思的条件，依第九百七十九条可请求偿还必要费用。无事先委托并不排除该请求权，但必要费用不等同当然取得服务报酬。题干没有管理过失或造成损害，不能凭未获事先授权就推定承担全部财产赔偿。',
        review, sourceRefs: [
            { label: lawLabel, location: 'PDF第64页（讲义第61页），无因管理；题目与解析为原创' },
            { label: '《中华人民共和国民法典》，最高人民法院公布全文', url: civilCodeUrl, location: '第九百七十九条，2026-12-09核对' },
        ],
    },
    {
        id: 'quality_common_07', topic: '法律',
        question: '某普通债权诉讼时效尚余4个月时，发生不可抗力，依法构成不能行使请求权的障碍，持续2个月后障碍消除，期间无其他事由。根据《民法典》第一百九十四条，时效期间何时届满？',
        options: ['自障碍消除之日起满6个月', '自障碍消除之日起仅再经过原剩余4个月', '自障碍消除之日起重新计算完整3年', '障碍消除之日立即届满'], answerIndex: 0,
        rule: '诉讼时效中止后的六个月期间',
        analysis: '障碍发生于时效最后6个月内，且依法不能行使请求权，构成中止。第一百九十四条明确，自中止原因消除之日起满6个月时效届满，不是简单补回原余4个月，也不是中断后重新计算完整3年。障碍期间的经过不会使请求权在消除当天立即失去时效保护。',
        review, sourceRefs: [
            { label: lawLabel, location: 'PDF第79页（讲义第76页），诉讼时效中止；题目与解析为原创' },
            { label: '《中华人民共和国民法典》，最高人民法院公布全文', url: civilCodeUrl, location: '第一百九十四条及第一百九十五条，2026-12-09核对' },
        ],
    },
    {
        id: 'quality_common_08', topic: '法律',
        question: '借款债务的诉讼时效期间已经届满，乙明知此事仍自愿向债权人甲清偿，随后仅以时效届满为由请求甲返还款项。根据《民法典》，下列判断正确的是哪一项？',
        options: ['乙已经自愿履行，不得以时效届满为由请求返还', '时效届满后债务自动消灭，甲收款构成不当得利', '只要乙事后反悔，甲就必须无条件返还', '即使乙自愿履行，人民法院也应主动适用时效并判甲返还'], answerIndex: 0,
        rule: '时效抗辩与自愿履行后不得请求返还',
        analysis: '第一百九十二条规定，时效届满时义务人可提出不履行义务的抗辩，但已经自愿履行的不得请求返还。时效届满不等于债权债务自动消灭，事后反悔也不能推翻已自愿清偿的效果。第一百九十三条还明确法院不得主动适用诉讼时效规定，故不能把抗辩权理解为法院必须主动追缴已付款项。',
        review, sourceRefs: [
            { label: lawLabel, location: 'PDF第79页（讲义第76页），诉讼时效届满后果；题目与解析为原创' },
            { label: '《中华人民共和国民法典》，最高人民法院公布全文', url: civilCodeUrl, location: '第一百九十二条及第一百九十三条，2026-12-09核对' },
        ],
    },
];
const reportUrl = 'https://app.www.gov.cn/govdata/gov/202210/25/493662/article.html';
exports.QUALITY_POLITICAL_COMBOS = [
    {
        id: 'quality_political_01', title: '中国式现代化的并列关系与限定范围', topicTag: '二十大报告 · 原文关系',
        stem: '依据党的二十大报告关于中国式现代化的表述，下列判断正确的有哪几项？', mode: 'correct',
        statements: [
            { num: '①', text: '共同富裕的范围限定为全体人民', isCorrect: true, reason: '报告列举的是全体人民共同富裕的现代化，不能将其缩减为局部人群或部分地区。', cardId: 'th_02_chinese_modernization' },
            { num: '②', text: '物质文明和精神文明相协调属于五个中国特色', isCorrect: true, reason: '报告将两个文明相协调列为一项中国特色，两个方面共同构成该项完整表述。', cardId: 'th_02_chinese_modernization' },
            { num: '③', text: '有了基于国情的中国特色，就不再具有各国现代化的共同特征', isCorrect: false, reason: '原文同时保留共同特征和中国特色，强调国情不能推出否定共同特征这一结论。', cardId: 'th_02_chinese_modernization' },
            { num: '④', text: '人与自然和谐共生应当替换为单纯追求物质产量增长', isCorrect: false, reason: '人与自然和谐共生是独立的中国特色，单纯产量增长没有保留该关系限定，替换不成立。', cardId: 'th_02_chinese_modernization' },
        ],
        options: ['①②', '①③', '②④', '①②④'], answerIndex: 0,
        analysis: '①②分别保留全体人民的范围和两个文明相协调的关系。③把并存关系改成互斥，④用单一产量指标替换人与自然的关系，都改变原文。判断时应比较每条的主体、范围和关系，不能只凭出现现代化或发展等关键词选择。',
        sourceCardIds: ['th_02_chinese_modernization'], review, sourceRefs: [
            { label: '《2027国考政治理论考前聚焦（完整版）》', location: 'PDF第9页，中国式现代化五个中国特色；本题为原创组合判断' },
            { label: '党的二十大报告全文，中国政府网转载', url: reportUrl, location: '第三部分；并对照已核卡片 th_02，2026-12-09复核' },
        ],
    },
    {
        id: 'quality_political_02', title: '全过程人民民主的定位与完整表述', topicTag: '二十大报告 · 民主',
        stem: '根据已核原文卡片与讲义对应部分，下列判断正确的有哪几项？', mode: 'correct',
        statements: [
            { num: '①', text: '全过程人民民主是社会主义民主政治的本质属性', isCorrect: true, reason: '原文的主体是全过程人民民主，定位是社会主义民主政治的本质属性，二者对应完整。', cardId: 'th_08_whole_process_democracy' },
            { num: '②', text: '其三个特征可表述为最广泛、最真实、最管用', isCorrect: true, reason: '这三个限定词与卡片所引原文一致，答题时需要保留原有词语及其并列关系。', cardId: 'th_08_whole_process_democracy' },
            { num: '③', text: '发展全过程人民民主需要坚持党的领导、人民当家作主、依法治国有机统一', isCorrect: true, reason: '二十大报告在阐明全过程人民民主后明确要求这三个方面有机统一，不能将其中任何一项删去。', cardId: 'th_08_whole_process_democracy' },
            { num: '④', text: '最广泛、最真实、最有效是上述三个特征的原文表述', isCorrect: false, reason: '最有效虽是常见评价词，却替换了原文的最管用，不能当作题目要求的原文对应。', cardId: 'th_08_whole_process_democracy' },
        ],
        options: ['①②③', '①②④', '②③④', '①③④'], answerIndex: 0,
        analysis: '①②③的主体、定位及限定词与原文对应，④仅改动一个词却使原文核对不成立。本题问原文关系及表述，不能把含义相近的常用评价词直接替换入固定概括，也应避免把根本保证与本质属性的主体对调。',
        sourceCardIds: ['th_08_whole_process_democracy'], review, sourceRefs: [
            { label: '《八、发展全过程人民民主思维导图》', location: 'PDF第1页，全过程人民民主与党的领导；本题为原创组合判断' },
            { label: '党的二十大报告全文，中国政府网转载', url: reportUrl, location: '第六部分；并对照已核卡片 th_08，2026-12-09复核' },
        ],
    },
    {
        id: 'quality_political_03', title: '两步走战略安排的时间与程度', topicTag: '二十大报告 · 战略安排',
        stem: '依据党的二十大报告关于全面建成社会主义现代化强国的战略安排，下列判断正确的有哪几项？', mode: 'correct',
        statements: [
            { num: '①', text: '从二〇二〇年到二〇三五年的目标是基本实现社会主义现代化', isCorrect: true, reason: '报告第一步的时间范围与目标分别是二〇二〇年至二〇三五年、基本实现社会主义现代化，须同时对应。' },
            { num: '②', text: '从二〇三五年到本世纪中叶，把我国建成富强民主文明和谐美丽的社会主义现代化强国', isCorrect: true, reason: '报告第二步对应二〇三五年至本世纪中叶，目标为建成社会主义现代化强国，五个限定词不能遗漏。' },
            { num: '③', text: '到二〇三五年，人均国内生产总值达到中等发达国家水平属于总体目标', isCorrect: true, reason: '报告二〇三五年总体目标中，以人均国内生产总值对应达到中等发达国家水平，不能省去人均这一口径。' },
            { num: '④', text: '到二〇三五年，全体人民共同富裕基本实现，是报告对这一时间点的表述', isCorrect: false, reason: '报告二〇三五年目标的表述是全体人民共同富裕取得更为明显的实质性进展，该表述不能替换为基本实现。' },
        ],
        options: ['①②③', '①②④', '①③④', '②③④'], answerIndex: 0,
        analysis: '①②核对两步走的起止时间及目标程度，③核对人均口径，均与报告一致。④把取得更为明显的实质性进展替换为基本实现，提前了目标程度。两者都涉及共同富裕，但对应时间点和实现程度不同，不能仅凭关键词相同判断。',
        sourceCardIds: ['th_02_chinese_modernization'], review, sourceRefs: [
            { label: '《二、以中国式现代化全面推进中华民族伟大复兴思维导图》', location: 'PDF第1页，强国建设与两步走目标；本题为原创组合判断' },
            { label: '党的二十大报告全文，中国政府网转载', url: reportUrl, location: '第三部分，两步走战略安排、二〇三五年目标及本世纪中叶展望，2026-12-09核对' },
        ],
    },
    {
        id: 'quality_political_04', title: '现代化中国特色与本质要求的层次', topicTag: '二十大报告 · 概念层次',
        stem: '依据党的二十大报告，比较中国式现代化的中国特色、本质要求与发展任务，下列对应正确的有哪几项？', mode: 'correct',
        statements: [
            { num: '①', text: '走和平发展道路属于中国式现代化的五个中国特色', isCorrect: true, reason: '报告五个中国特色的最后一项为走和平发展道路的现代化，与题目要求的中国特色层次对应。', cardId: 'th_02_chinese_modernization' },
            { num: '②', text: '创造人类文明新形态属于报告列出的中国式现代化本质要求', isCorrect: true, reason: '报告本质要求的列举以创造人类文明新形态收束，这一表述不能被误归入五个中国特色的清单。', cardId: 'th_02_chinese_modernization' },
            { num: '③', text: '高质量发展是全面建设社会主义现代化国家的首要任务', isCorrect: true, reason: '报告第四部分直接将高质量发展与全面建设社会主义现代化国家的首要任务对应，主体和定位须完整。' },
            { num: '④', text: '发展全过程人民民主属于报告列出的五个中国特色之一', isCorrect: false, reason: '发展全过程人民民主出现在本质要求的列举中，五个中国特色没有这一项，不能混合两组概括的清单。' },
        ],
        options: ['①②③', '①②④', '①③④', '②③④'], answerIndex: 0,
        analysis: '①来自五个中国特色，②来自本质要求，③来自全面建设社会主义现代化国家的首要任务。④的内容本身是正确要求，但所配的五个中国特色这一层次错误。此类题应同时核对内容与所属概括，不能把所有正面表述放进同一清单。',
        sourceCardIds: ['th_02_chinese_modernization'], review, sourceRefs: [
            { label: '《二、以中国式现代化全面推进中华民族伟大复兴思维导图》', location: 'PDF第1页，特征与本质要求；本题为原创组合判断' },
            { label: '党的二十大报告全文，中国政府网转载', url: reportUrl, location: '第三部分，中国式现代化；第四部分，高质量发展，2026-12-09核对' },
        ],
    },
];
