"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.POLITICAL_THEORY_CARDS = exports.THEORY_PACK_VERSION = void 0;
exports.computeTheorySummary = computeTheorySummary;
exports.pickTodayTheoryCard = pickTodayTheoryCard;
exports.THEORY_PACK_VERSION = '2026.12.w1';
/**
 * First 1-week curated Political Theory sample pack (7 cards).
 * Strictly separates verbatim/attributed original basis (originalQuote) from Xiao-An's plain explanation (plainExplain),
 * with explicit source, date, audit status, one crisp distinction, and 1-2 comprehension checks (never framed as exam-spotting).
 */
exports.POLITICAL_THEORY_CARDS = [
    {
        id: 'th_01_new_quality_productivity',
        dayTag: '第 1 篇 · 基础概念',
        scope: '基础概念',
        title: '新质生产力的基本内涵与核心标志',
        sourceName: '中共中央政治局第十一次集体学习讲话摘编（共产党员网）',
        sourceDate: '2024-01-31',
        sourceLocation: '关于“加快发展新质生产力，扎实推进高质量发展”核心论述',
        auditStatus: '已核验',
        updatedAt: '2026-12-03',
        originalQuote: '新质生产力是创新起主导作用，摆脱传统经济增长方式、生产力发展路径，具有高科技、高效能、高质量特征，符合新发展理念的先进生产力质态。它以劳动者、劳动资料、劳动对象及其优化组合的跃升为基本内涵，以全要素生产率大幅提升为核心标志。',
        plainExplain: '理解这一概念抓住三层限定：① 主导驱动力是“创新”（不是单纯拼资源、拼要素投入）；② 三个显著特征是高科技、高效能、高质量；③ 衡量是否真正形成新质生产力，核心标尺是“全要素生产率大幅提升”，而非单一产值数字扩张。',
        keyDistinction: {
            title: '基本内涵 vs 核心标志（极易混题干设问）',
            leftLabel: '基本内涵',
            leftText: '劳动者、劳动资料、劳动对象及其优化组合的跃升（生产力三要素本身的质变）',
            rightLabel: '核心标志',
            rightText: '全要素生产率大幅提升（衡量效率与质效跃迁的结果标志）',
        },
        quizzes: [
            {
                question: '关于新质生产力的表述，下列哪项对应的是其“核心标志”？',
                options: [
                    '全要素生产率大幅提升',
                    '传统要素投入规模持续扩大',
                    '劳动者数量保持高速增长',
                    '单一产业营收占比超过一半',
                ],
                answerIndex: 0,
                explanation: '原文明确限定：新质生产力以全要素生产率大幅提升为“核心标志”，以劳动者、劳动资料、劳动对象及其优化组合跃升为“基本内涵”。',
            },
            {
                question: '判断：发展新质生产力意味着可以忽略传统产业，只保留新兴和未来产业。',
                options: ['错误：传统产业改造升级也是重要阵地，需因地制宜', '正确：必须全面清退传统制造业'],
                answerIndex: 0,
                explanation: '“因地制宜发展新质生产力”明确强调防止一哄而上、泡沫化，也不要搞一种模式；用新技术改造提升传统产业同样能培育新质生产力。',
            },
        ],
    },
    {
        id: 'th_02_chinese_modernization',
        dayTag: '第 2 篇 · 基础概念',
        scope: '基础概念',
        title: '中国式现代化的五个中国特色与本质要求',
        sourceName: '党的二十大报告（人民网 / 共产党员网原文汇编）',
        sourceDate: '2022-10-16',
        sourceLocation: '第三部分《新时代新征程中国共产党的使命任务》',
        auditStatus: '已核验',
        updatedAt: '2026-12-03',
        originalQuote: '中国式现代化，是中国共产党领导的社会主义现代化，既有各国现代化的共同特征，更有基于自己国情的中国特色。中国式现代化是人口规模巨大的现代化，是全体人民共同富裕的现代化，是物质文明和精神文明相协调的现代化，是人与自然和谐共生的现代化，是走和平发展道路的现代化。',
        plainExplain: '答题与阅读时注意“两句话都要留住”：既不能否认各国现代化存在工业化、法治化等共同规律，又要准确说出我国独有的五个特征——人口规模巨大、全体人民共同富裕、两个文明相协调、人与自然和谐共生、和平发展道路。',
        keyDistinction: {
            title: '“五个中国特色” vs “首要任务”',
            leftLabel: '五个中国特色',
            leftText: '回答“中国式现代化长什么样”（人口规模、共同富裕、两个文明、人与自然、和平发展）',
            rightLabel: '首要任务',
            rightText: '高质量发展是全面建设社会主义现代化国家的首要任务（回答“推进发展的第一抓手”）',
        },
        quizzes: [
            {
                question: '下列哪一项不属于党的二十大报告概括的“中国式现代化五个中国特色”？',
                options: [
                    '高速度单一要素驱动的现代化',
                    '全体人民共同富裕的现代化',
                    '物质文明和精神文明相协调的现代化',
                    '人与自然和谐共生的现代化',
                ],
                answerIndex: 0,
                explanation: '五个中国特色强调高质量发展、共同富裕、两个文明协调、人与自然和谐共生与和平发展，而非高速度单一要素驱动。',
            },
        ],
    },
    {
        id: 'th_03_reform_market_gov',
        dayTag: '第 3 篇 · 近期文件',
        scope: '近期文件',
        title: '高水平社会主义市场经济体制中的“放得活”与“管得住”',
        sourceName: '《中共中央关于进一步全面深化改革、推进中国式现代化的决定》',
        sourceDate: '2024-07-18',
        sourceLocation: '第二部分《构建高水平社会主义市场经济体制》',
        auditStatus: '已核验',
        updatedAt: '2026-12-03',
        originalQuote: '必须更好发挥市场机制作用，创造更加公平、更有活力的市场环境，实现资源配置效率最优化和效益最大化，既“放得活”又“管得住”，更好维护市场秩序、弥补市场失灵，畅通国民经济循环，激发全社会内生动力和创新活力。',
        plainExplain: '处理政府与市场关系时，核心限定在于“两手都要稳”：市场负责在资源配置中起决定性作用（放得活），政府重在维护公平竞争秩序与弥补市场失灵（管得住），两者不是谁取代谁的对立关系。',
        keyDistinction: {
            title: '市场“决定性作用” vs 政府“更好发挥作用”',
            leftLabel: '市场机制（放得活）',
            leftText: '通过价格、供求、竞争优化资源配置，激发经营主体内生动力',
            rightLabel: '有为政府（管得住）',
            rightText: '维护公平秩序、反垄断、提供公共服务、弥补市场失灵，避免越位与缺位',
        },
        quizzes: [
            {
                question: '关于“既放得活又管得住”的理解，下列哪项更符合原文含义？',
                options: [
                    '充分发挥市场配置资源的决定性作用，同时由政府更好维护秩序和弥补市场失灵',
                    '凡是市场领域政府完全退出监管，交由企业绝对自律',
                    '为确保管得住，由政府直接替代市场决定全部商品定价',
                    '先放开不管，出现系统性风险后再转为计划调配',
                ],
                answerIndex: 0,
                explanation: '原文强调更好发挥市场机制作用与更好维护市场秩序、弥补市场失灵相统一，反对政府越位也反对监管缺位。',
            },
        ],
    },
    {
        id: 'th_04_two_unwavering',
        dayTag: '第 4 篇 · 基础概念',
        scope: '基础概念',
        title: '“两个毫不动摇”与各种所有制经济共同发展',
        sourceName: '党的二十届三中全会《决定》 / 党章与宪法基本经济制度表述',
        sourceDate: '2024-07-18',
        sourceLocation: '第二部分第（五）条《坚持和落实“两个毫不动摇”》',
        auditStatus: '已核验',
        updatedAt: '2026-12-03',
        originalQuote: '毫不动摇巩固和发展公有制经济，毫不动摇鼓励、支持、引导非公有制经济发展，保证各种所有制经济依法平等使用生产要素、公平参与市场竞争、同等受到法律保护，促进各种所有制经济优势互补、共同发展。',
        plainExplain: '常考细节在动词搭配与范围限定：对公有制经济用的是“巩固和发展”，对非公有制经济用的是“鼓励、支持、引导”；同时“平等使用要素、公平参与竞争、同等受法律保护”前面都有明确的“依法”前提。',
        keyDistinction: {
            title: '公有制动词搭配 vs 非公有制动词搭配',
            leftLabel: '公有制经济',
            leftText: '毫不动摇【巩固和发展】（主体地位、国有经济主导作用）',
            rightLabel: '非公有制经济',
            rightText: '毫不动摇【鼓励、支持、引导】（社会主义市场经济的重要组成部分）',
        },
        quizzes: [
            {
                question: '下列关于所有制经济的表述中，动词与定性完全准确的是？',
                options: [
                    '毫不动摇巩固和发展公有制经济，毫不动摇鼓励、支持、引导非公有制经济发展',
                    '毫不动摇鼓励和支持公有制经济，毫不动摇巩固和发展非公有制经济',
                    '公有制经济与非公有制经济均属于社会主义经济的主体',
                    '非公有制经济只适合在传统服务业领域参与竞争',
                ],
                answerIndex: 0,
                explanation: '准确区分：公有制经济是“巩固和发展”（占主体地位），非公有制经济是“鼓励、支持、引导”（社会主义市场经济的重要组成部分）。',
            },
        ],
    },
    {
        id: 'th_05_grassroots_governance',
        dayTag: '第 5 篇 · 近期文件',
        scope: '近期文件',
        title: '整治形式主义为基层减负与“小马拉大车”治理',
        sourceName: '《整治形式主义为基层减负若干规定》（中办、国办印发公开摘要）',
        sourceDate: '2024-08-19',
        sourceLocation: '精文减会、统筹规范督查检查考核、规范明晰基层权责',
        auditStatus: '已核验',
        updatedAt: '2026-12-03',
        originalQuote: '制定实施乡镇（街道）履行职责事项清单，健全为基层减负长效机制，切实把基层干部从繁文缛节、文山会海、迎来送往中解脱出来，让基层有更多时间和精力抓落实、服务群众。',
        plainExplain: '为基层减负不是“减责任、降标准”，而是“减掉无意义的留痕负担、明确权责边界”。把不该由乡镇和村（社区）承担的事务依法理顺，让基层把力气真正花在办实事上。',
        keyDistinction: {
            title: '“为基层减负” vs “减责任/躺平”',
            leftLabel: '精准减负',
            leftText: '精简无效报表、重复督查、指尖形式主义，建立履职事项清单实现“权责一致”',
            rightLabel: '担当履职',
            rightText: '减负的目的是“赋能增效”，腾出精力解决群众急难愁盼，而不是放松履职底线',
        },
        quizzes: [
            {
                question: '破解基层治理“小马拉大车”突出问题，最核心的制度抓手是？',
                options: [
                    '建立乡镇（街道）履行职责事项清单，明晰权责边界并推动资源下沉',
                    '取消一切基层考核与群众满意度反馈机制',
                    '将所有县直部门审批事项无条件全部下放到村委会',
                    '用新建更多微信打卡群来替代实地走访',
                ],
                answerIndex: 0,
                explanation: '权责清晰、资源匹配是破解“小马拉大车”的治本之策；盲目下放不匹配权限和指尖留痕反而会加重基层负担。',
            },
        ],
    },
    {
        id: 'th_06_unified_market',
        dayTag: '第 6 篇 · 近期文件',
        scope: '近期文件',
        title: '全国统一大市场建设的核心着力点（“五统一、一开放”）',
        sourceName: '中共中央、国务院《关于加快建设全国统一大市场的意见》及后续部署摘编',
        sourceDate: '2024-07-18',
        sourceLocation: '破除地方保护与市场分割、规范招商引资行为',
        auditStatus: '已核验',
        updatedAt: '2026-12-03',
        originalQuote: '构建全国统一大市场，强化市场基础制度规则统一，推进市场设施高标准联通，打造统一的要素和资源市场，推进商品和服务市场高水平统一，推进市场监管公平统一，进一步规范不当市场竞争和市场干预行为。',
        plainExplain: '建设全国统一大市场不是“搞闭环内循环”或“消灭地方特色”，核心是拆掉看不见的壁垒（地方保护、区域封锁、违规税收返还内卷式招商），让商品、人才、资金在全国范围内顺畅流动，同时继续推进高水平对外开放。',
        keyDistinction: {
            title: '全国统一大市场 vs 封闭国内市场 / 地方保护',
            leftLabel: '统一开放',
            leftText: '规则统一、要素自由流动、监管公平统一，同时坚持面向全球的高水平开放',
            rightLabel: '重点破除',
            rightText: '破除地方保护主义、区域市场分割以及违规优惠政策引发的“内卷式”招商竞争',
        },
        quizzes: [
            {
                question: '关于建设全国统一大市场，下列做法与政策导向一致的是？',
                options: [
                    '清理妨碍公平竞争的地方性规定，规范招商引资法规制度',
                    '要求本地政府采购优先限定只买本市注册企业产品',
                    '对外地合规企业设置额外备案门槛以保护本地税源',
                    '全国统一大市场意味着减少对外贸和外资的开放',
                ],
                answerIndex: 0,
                explanation: '限定采购本地产品和增设外地门槛属于典型的市场分割与地方保护，正是全国统一大市场重点清理的对象。',
            },
        ],
    },
    {
        id: 'th_07_anhui_three_lands_one_area',
        dayTag: '第 7 篇 · 安徽补充',
        scope: '安徽补充',
        title: '安徽“三地一区”战略定位与长三角一体化协同',
        sourceName: '安徽省推进高质量发展与长三角一体化公开政策文件摘要',
        sourceDate: '2024-10-18',
        sourceLocation: '安徽省“三地一区”战略定位核心表述',
        auditStatus: '已核验',
        updatedAt: '2026-12-03',
        originalQuote: '安徽锚定打造具有重要影响力的科技创新策源地、新兴产业聚集地、改革开放新高地和经济社会发展全面绿色转型区（简称“三地一区”），深度融入长三角一体化发展，推动科技创新和产业创新深度融合。',
        plainExplain: '备考安徽省考时，“三地一区”是最常出现在材料背景和申论立意里的坐标：记准“三地”（科创策源地、新兴产业聚集地、改革开放新高地）和“一区”（全面绿色转型区），对应到具体实践分别是量子/科大硅谷、新能源汽车/新型显示、自贸区与营商环境、大黄山/巢湖生态治理。',
        keyDistinction: {
            title: '“三地”产业科创动能 vs “一区”生态绿色底色',
            leftLabel: '三地（动能与开放）',
            leftText: '科技创新策源地 + 新兴产业聚集地 + 改革开放新高地（A卷/经济转型核心语境）',
            rightLabel: '一区（生态与转型）',
            rightText: '经济社会发展全面绿色转型区（巢湖治理、大黄山康养、绿色低碳发展语境）',
        },
        quizzes: [
            {
                question: '安徽“三地一区”战略定位中的“一区”准确表述是？',
                options: [
                    '经济社会发展全面绿色转型区',
                    '传统重化工业集中承接区',
                    '单一农业粮食生产保护区',
                    '纯旅游门票经济示范区',
                ],
                answerIndex: 0,
                explanation: '“三地一区”即科技创新策源地、新兴产业聚集地、改革开放新高地、经济社会发展全面绿色转型区。',
            },
        ],
    },
];
function computeTheorySummary(progress, cards = exports.POLITICAL_THEORY_CARDS, nowMs = Date.now()) {
    const map = progress ?? {};
    let readCount = 0;
    let savedCount = 0;
    let quizPassedCount = 0;
    let dueReviewCount = 0;
    for (const c of cards) {
        const st = map[c.id];
        if (!st)
            continue;
        if (st.readCount > 0)
            readCount++;
        if (st.saved)
            savedCount++;
        if (st.quizPassed)
            quizPassedCount++;
        if (st.readCount > 0 && st.nextReviewAt && st.nextReviewAt <= nowMs) {
            dueReviewCount++;
        }
    }
    return {
        totalCount: cards.length,
        readCount,
        savedCount,
        quizPassedCount,
        dueReviewCount,
    };
}
/**
 * Pick one calm card to study today:
 * 1) Any due-for-review card first
 * 2) Otherwise the next unread card
 * 3) If all cards have been read, calmly rotate the oldest-read card for review (never fabricates filler news).
 */
function pickTodayTheoryCard(progress, cards = exports.POLITICAL_THEORY_CARDS, nowMs = Date.now()) {
    if (cards.length === 0)
        return null;
    const map = progress ?? {};
    const due = cards
        .filter((c) => {
        const st = map[c.id];
        return st && st.readCount > 0 && st.nextReviewAt && st.nextReviewAt <= nowMs;
    })
        .sort((a, b) => (map[a.id]?.nextReviewAt ?? 0) - (map[b.id]?.nextReviewAt ?? 0));
    if (due.length > 0)
        return { card: due[0], mode: 'review' };
    const unread = cards.find((c) => !map[c.id] || map[c.id].readCount === 0);
    if (unread)
        return { card: unread, mode: 'new' };
    const oldest = [...cards].sort((a, b) => (map[a.id]?.lastReadAt ?? 0) - (map[b.id]?.lastReadAt ?? 0));
    return { card: oldest[0], mode: 'refresh' };
}
