"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.POLITICAL_THEORY_CARDS = exports.THEORY_PACK_VERSION = void 0;
exports.computeTheorySummary = computeTheorySummary;
exports.pickTodayTheoryCard = pickTodayTheoryCard;
exports.THEORY_PACK_VERSION = '2026.12.w2';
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
    {
        id: 'th_08_whole_process_democracy',
        dayTag: '第 8 篇 · 基础概念',
        scope: '基础概念',
        title: '全过程人民民主的本质属性与“最广泛、最真实、最管用”',
        sourceName: '党的二十大报告（人民网 / 共产党员网原文汇编）',
        sourceDate: '2022-10-16',
        sourceLocation: '第六部分《发展全过程人民民主，保障人民当家作主》',
        auditStatus: '已核验',
        updatedAt: '2026-12-04',
        originalQuote: '全过程人民民主是社会主义民主政治的本质属性，是最广泛、最真实、最管用的民主。必须坚定不移走中国特色社会主义政治发展道路，坚持党的领导、人民当家作主、依法治国有机统一。',
        plainExplain: '记忆这一主题抓两个高频限定词：① 定位是社会主义民主政治的“本质属性”；② 三个鲜明特征是“最广泛、最真实、最管用”。同时注意“过程民主和成果民主、程序民主和实质民主、直接民主和间接民主、人民民主和国家意志相统一”，不只是投票一瞬间的民主。',
        keyDistinction: {
            title: '“本质属性” vs “根本保证”',
            leftLabel: '全过程人民民主（本质属性）',
            leftText: '社会主义民主政治的本质属性，覆盖民主选举、协商、决策、管理、监督全链条',
            rightLabel: '党的领导（根本保证）',
            rightText: '人民当家作主和依法治国的根本保证，三者有机统一、不可分割',
        },
        quizzes: [
            {
                question: '关于全过程人民民主的表述，下列哪项准确对应党的二十大报告原话？',
                options: [
                    '全过程人民民主是社会主义民主政治的本质属性',
                    '全过程人民民主仅指选举环节的投票民主',
                    '人民当家作主是党的领导的根本保证',
                    '全过程人民民主只包含间接民主不含直接民主',
                ],
                answerIndex: 0,
                explanation: '报告原文明确界定：全过程人民民主是社会主义民主政治的本质属性，是最广泛、最真实、最管用的民主；党的领导是人民当家作主和依法治国的根本保证。',
            },
            {
                question: '下列哪组词准确概括了全过程人民民主的三个显著特征？',
                options: [
                    '最广泛、最真实、最管用',
                    '最迅速、最集中、最简约',
                    '最竞争、最自由、最分散',
                    '最程序、最间接、最单一',
                ],
                answerIndex: 0,
                explanation: '原文固定表述为“最广泛、最真实、最管用的民主”。',
            },
        ],
    },
    {
        id: 'th_09_rule_of_law_government',
        dayTag: '第 9 篇 · 基础概念',
        scope: '基础概念',
        title: '全面依法治国与“法治政府建设是重点任务和主体工程”',
        sourceName: '中央全面依法治国工作会议 / 党的二十大报告',
        sourceDate: '2022-10-16',
        sourceLocation: '第七部分《坚持全面依法治国，推进法治中国建设》',
        auditStatus: '已核验',
        updatedAt: '2026-12-04',
        originalQuote: '全面依法治国是国家治理的一场深刻革命，关系党执政兴国，关系人民幸福安康，关系党和国家长治久安。转变政府职能，优化政府职责体系和组织结构，推进机构、职能、权限、程序、责任法定化。法治政府建设是全面依法治国的重点任务和主体工程。',
        plainExplain: '考行政执法（C 卷）与政治理论时极易混淆四个定位：法治国家是“目标”，法治政府是“重点任务和主体工程”，法治社会是“基础”，公正司法是维护社会公平正义的“最后一道防线”。把这四个词对应死记，题干怎么换问法都不容易错。',
        keyDistinction: {
            title: '法治政府（主体工程） vs 法治社会（基础）',
            leftLabel: '法治政府',
            leftText: '全面依法治国的重点任务和主体工程，核心要求是职权法定、严格规范公正文明执法',
            rightLabel: '法治社会',
            rightText: '构筑法治国家的基础，重点是全民普法守法、弘扬社会主义法治精神',
        },
        quizzes: [
            {
                question: '在全面依法治国总体格局中，“重点任务和主体工程”指的是？',
                options: ['法治政府建设', '法治社会建设', '单项法规汇编', '民间调解组织建设'],
                answerIndex: 0,
                explanation: '原文明确：法治政府建设是全面依法治国的重点任务和主体工程；法治社会是构筑法治国家的基础。',
            },
            {
                question: '下列关于依法行政与司法定位的对应，哪一项是正确的？',
                options: [
                    '公正司法是维护社会公平正义的最后一道防线',
                    '严格执法是维护社会公平正义的最后一道防线',
                    '法治社会是全面依法治国的主体工程',
                    '政府职能可以超越法定权限自行创设处罚',
                ],
                answerIndex: 0,
                explanation: '“公正司法是维护社会公平正义的最后一道防线”；行政机关须坚持法无授权不可为、法定职责必须为。',
            },
        ],
    },
    {
        id: 'th_10_unified_national_market',
        dayTag: '第 10 篇 · 近期文件',
        scope: '近期文件',
        title: '构建全国统一大市场与破除地方保护和市场分割',
        sourceName: '《中共中央关于进一步全面深化改革、推进中国式现代化的决定》',
        sourceDate: '2024-07-18',
        sourceLocation: '第二部分《构建全国统一大市场》',
        auditStatus: '已核验',
        updatedAt: '2026-12-04',
        originalQuote: '推动市场基础制度规则统一、市场监管公平统一、市场设施高标准联通。加强公平竞争审查刚性约束，强化反垄断和反不正当竞争，清理和废除妨碍全国统一市场和公平竞争的各种规定和做法。规范地方招商引资法规制度，严禁违法违规给予政策优惠行为。',
        plainExplain: '理解全国统一大市场要注意避免两个误解：① “统一”不是搞计划经济、不是搞封闭的自我小循环，而是向国内外开放的公平竞争大市场；② 重点要破除地方保护、“内卷式”违规招商补贴和区域市场壁垒，实现规则统一、监管公平、设施联通。',
        keyDistinction: {
            title: '全国统一大市场 vs 封闭自我循环',
            leftLabel: '全国统一大市场',
            leftText: '畅通国内大循环、打通地方保护与要素堵点，同时面向全球高水平开放',
            rightLabel: '常见干扰误区',
            rightText: '误认为“统一大市场 = 关起门来封闭运行”或“由政府统一包办定价”',
        },
        quizzes: [
            {
                question: '关于构建全国统一大市场的要求，下列哪项符合二十届三中全会《决定》原意？',
                options: [
                    '规范地方招商引资法规制度，严禁违法违规给予政策优惠行为',
                    '鼓励各省设置本地产品准入壁垒以保护地方税源',
                    '构建全国统一大市场意味着减少对外开放、实行自我封闭',
                    '弱化公平竞争审查，由各地自行设定差异化歧视门槛',
                ],
                answerIndex: 0,
                explanation: '《决定》明确要求清理废除妨碍统一市场和公平竞争的规定做法，规范地方招商引资法规制度，严禁违法违规给予政策优惠。',
            },
        ],
    },
    {
        id: 'th_11_rural_revitalization_qianwan',
        dayTag: '第 11 篇 · 近期文件',
        scope: '近期文件',
        title: '学习运用“千万工程”经验推进乡村全面振兴（两确保、三提升、两强化）',
        sourceName: '2024 年中央一号文件（新华社受权发布）',
        sourceDate: '2024-02-03',
        sourceLocation: '文件总体框架与核心部署',
        auditStatus: '已核验',
        updatedAt: '2026-12-04',
        originalQuote: '以学习运用“千万工程”经验为引领，以确保国家粮食安全、确保不发生规模性返贫为底线，以提升乡村产业发展水平、提升乡村建设水平、提升乡村治理水平为重点，强化科技和改革双轮驱动，强化农民增收举措，打好乡村全面振兴漂亮仗。',
        plainExplain: '这句“两确保、三提升、两强化”是备考农业农村与县乡 B 卷的黄金框架：① 两条不可碰的底线——粮食安全 + 不发生规模性返贫；② 三个主攻重点——产业发展、乡村建设、乡村治理；③ 两个保障抓手——科技改革双轮驱动 + 农民增收。',
        keyDistinction: {
            title: '“两条底线” vs “三个提升重点”',
            leftLabel: '两条底线（两确保）',
            leftText: '确保国家粮食安全 + 确保不发生规模性返贫（守住稳的底盘）',
            rightLabel: '三个重点（三提升）',
            rightText: '提升乡村产业发展水平、乡村建设水平、乡村治理水平（推进进的方向）',
        },
        quizzes: [
            {
                question: '2024 年中央一号文件明确的乡村振兴“两条底线（两确保）”是？',
                options: [
                    '确保国家粮食安全、确保不发生规模性返贫',
                    '确保全域建成高楼社区、确保全部改为单一旅游村',
                    '确保取消农村承包地、确保只发展工业',
                    '确保村村复制同一模板、确保零人口流动',
                ],
                answerIndex: 0,
                explanation: '文件开宗明义：“以确保国家粮食安全、确保不发生规模性返贫为底线”。',
            },
        ],
    },
    {
        id: 'th_12_national_security',
        dayTag: '第 12 篇 · 基础概念',
        scope: '基础概念',
        title: '总体国家安全观的核心要义（以人民安全为宗旨、以政治安全为根本）',
        sourceName: '党的二十大报告 / 共产党员网《总体国家安全观学习纲要》摘要',
        sourceDate: '2022-10-16',
        sourceLocation: '第十一部分《推进国家安全体系和能力现代化》',
        auditStatus: '已核验',
        updatedAt: '2026-12-04',
        originalQuote: '必须坚定不移贯彻总体国家安全观，把维护国家安全贯穿党和国家工作各方面全过程，确保国家安全和社会稳定。我们要坚持以人民安全为宗旨、以政治安全为根本、以经济安全为基础、以军事科技文化社会安全为保障、以促进国际安全为依托。',
        plainExplain: '选择题最常把五个关键词互相调换设陷阱，用口诀一次记住：“人民是宗旨，政治是根本，经济是基础，军科文社是保障，国际安全是依托”。看题干问哪一个定语，就只对号入座那一个。',
        keyDistinction: {
            title: '“宗旨” vs “根本” vs “基础”（高频错位考点）',
            leftLabel: '人民安全（宗旨） / 政治安全（根本）',
            leftText: '出发点和落脚点是人民安全（宗旨）；国家安全的生命线是政治安全（根本）',
            rightLabel: '经济安全（基础）',
            rightText: '为其他领域安全提供物质支撑的是经济安全（基础），不要与“根本”混换',
        },
        quizzes: [
            {
                question: '总体国家安全观中，居于“根本”地位与“基础”地位的分别是？',
                options: [
                    '政治安全为根本、经济安全为基础',
                    '经济安全为根本、人民安全为基础',
                    '国际安全为根本、科技安全为基础',
                    '文化安全为根本、军事安全为基础',
                ],
                answerIndex: 0,
                explanation: '固定对应关系：以人民安全为宗旨、以政治安全为根本、以经济安全为基础、以军事科技文化社会安全为保障、以促进国际安全为依托。',
            },
        ],
    },
    {
        id: 'th_13_silver_economy',
        dayTag: '第 13 篇 · 近期文件',
        scope: '近期文件',
        title: '发展银发经济增进老年人福祉（统筹“老年阶段”与“备老阶段”）',
        sourceName: '国务院办公厅《关于发展银发经济增进老年人福祉的意见》（国办发〔2024〕1号）',
        sourceDate: '2024-01-15',
        sourceLocation: '总体要求与重点任务',
        auditStatus: '已核验',
        updatedAt: '2026-12-04',
        originalQuote: '银发经济是向老年人提供产品或服务，以及为老龄阶段做准备等一系列经济活动的总和，涉及面广、产业链长、业态多元、潜力巨大。要坚持事业与产业协同，加快银发经济规模化、标准化、集群化、品牌化发展。',
        plainExplain: '这份国家层面首个专门支持银发经济的文件，最容易被漏看的一处限定是：银发经济【不只是】服务已经年迈的老年人，也包含“为老龄阶段做准备（备老阶段）”的健康管理、养老金融、适老化家居等全周期产业，且强调养老事业（兜底普惠）与养老产业（市场多元）协同发力。',
        keyDistinction: {
            title: '养老“事业” vs 养老“产业”',
            leftLabel: '养老事业（保基本、兜底线）',
            leftText: '政府主导提供基本养老服务、失能照护与老年助餐等普惠民生保障',
            rightLabel: '养老产业（扩供给、提品质）',
            rightText: '市场主体围绕适老化改造、智慧康养、抗衰老、旅居养老拓展多元消费场景',
        },
        quizzes: [
            {
                question: '根据国办发〔2024〕1号文件，关于“银发经济”覆盖范围的理解正确的是？',
                options: [
                    '既涵盖向老年人提供产品或服务，也涵盖为老龄阶段做准备的一系列经济活动',
                    '仅限于养老院床位建设和老年助餐两项福利事业',
                    '完全交由市场自由定价，无需政府兜底保障基本养老',
                    '只面向 80 岁以上高龄失能群体，不涉及备老阶段消费',
                ],
                answerIndex: 0,
                explanation: '文件明确定义银发经济包括“向老年人提供产品或服务”和“为老龄阶段做准备”两大板块，坚持事业与产业协同发展。',
            },
        ],
    },
    {
        id: 'th_14_anhui_qianwan_and_enforcement',
        dayTag: '第 14 篇 · 安徽补充',
        scope: '安徽补充',
        title: '安徽“千村引领、万村升级”与法治化营商环境建设',
        sourceName: '安徽省公开政策文件与政府工作报告汇编',
        sourceDate: '2024-01-23',
        sourceLocation: '和美乡村建设与一流营商环境专项部署',
        auditStatus: '已核验',
        updatedAt: '2026-12-04',
        originalQuote: '坚持把学习运用“千万工程”经验作为推进乡村全面振兴的重要抓手，扎实实施“千村引领、万村升级”工程，加快建设彰显徽风皖韵的宜居宜业和美乡村；持续打造市场化、法治化、国际化一流营商环境，推行涉企“综合查一次”与惠企政策“免申即享”。',
        plainExplain: '把这条本土政策同时装进安徽 B 卷（基层乡村）与 C 卷（行政执法）工具箱：在乡村侧记住“千村引领、万村升级”和“彰显徽风皖韵、不搞千村一面”；在营商执法侧记住“免申即享”“综合查一次”“首违不罚”，既体现政策准度又契合安徽本地考情。',
        keyDistinction: {
            title: 'B 卷和美乡村抓手 vs C 卷营商执法抓手',
            leftLabel: '乡村侧（千村引领、万村升级）',
            leftText: '精品示范村引领 + 中心村升级，统筹人居环境、徽风皖韵与联农带农增收',
            rightLabel: '执法与政务侧（综合查一次 + 免申即享）',
            rightText: '以信用分级与跨部门联查为企业减负，变“企业找政策”为“政策找企业”',
        },
        quizzes: [
            {
                question: '安徽学习运用浙江“千万工程”经验实施的本土和美乡村标志性工程名称是？',
                options: [
                    '“千村引领、万村升级”工程',
                    '“百镇大拆、千村合一”工程',
                    '“单一景区全托管”工程',
                    '“全员进城清零”工程',
                ],
                answerIndex: 0,
                explanation: '安徽在全省推进乡村全面振兴中的标志性表述为“千村引领、万村升级”工程，强调建设彰显徽风皖韵的宜居宜业和美乡村。',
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
