/* ============================================================================
 * v0.2.0 Wave 5 · 政治理论 80 组「红蓝一字之差」精辨 + 讲义专题双向关联表
 * 讲义 ID 全部关联至 MARK_LECTURE_PARTS 实存条目（mk_01~mk_55, pe_01）
 * ========================================================================== */

export interface TheoryRedBluePair {
  id: string;
  topicTag: '新质生产力与经济' | '中国式现代化与改革' | '民主法治与民生' | '生态安全与外交' | '党建政绩与马哲政经';
  concept: string;
  blueAccurate: string;
  redTrap: string;
  highlightDiff: string;
  lectureTopicId: string;
}

export const THEORY_TO_LECTURE_LINK: Record<string, string[]> = {
  th_01_new_quality_productivity: ['mk_02', 'mk_09', 'mk_10'],
  th_02_chinese_modernization: ['mk_01', 'mk_28', 'mk_35'],
  th_03_reform_market_gov: ['mk_01', 'mk_06'],
  th_04_two_unwavering: ['mk_01', 'mk_09'],
  th_05_grassroots_governance: ['mk_17', 'mk_38', 'mk_42'],
  th_07_anhui_three_lands_one_area: ['mk_02', 'mk_09'],
  th_08_whole_process_democracy: ['mk_28'],
  th_09_rule_of_law_government: ['mk_22', 'mk_38'],
  th_10_unified_national_market: ['mk_01', 'mk_03'],
  th_11_rural_revitalization_qianwan: ['mk_04'],
  th_12_national_security: ['mk_26', 'mk_27'],
  th_13_silver_economy: ['mk_08', 'mk_17'],
  th_14_anhui_qianwan_and_enforcement: ['mk_04', 'mk_38'],
  th_15_fifteenth_five_year_principles: ['mk_35', 'mk_01'],
  th_16_regional_urbanization: ['mk_05', 'mk_18'],
  th_17_national_and_public_security: ['mk_26', 'mk_27'],
  th_18_factor_price_and_investment: ['mk_01', 'mk_06'],
  th_19_rural_reform_redlines: ['mk_04'],
  th_20_free_preschool_education: ['mk_17', 'mk_21'],
  th_21_cewc_five_musts: ['mk_01', 'mk_03'],
  th_22_political_economy_commodity: ['pe_01'],
  th_23_2026_gov_targets: ['mk_01', 'mk_28'],
  th_24_2026_fiscal_package: ['mk_01', 'mk_06'],
  th_25_fifteenth_five_year_outline: ['mk_35', 'mk_02'],
};

const RAW_RED_BLUE: Array<Omit<TheoryRedBluePair, 'id'>> = [
  // 1. 新质生产力与经济 (18)
  { topicTag: '新质生产力与经济', concept: '新质生产力核心标志', blueAccurate: '以全要素生产率大幅提升为核心标志', redTrap: '以劳动密集型规模扩张为核心标志', highlightDiff: '全要素生产率 ≠ 要素规模堆砌', lectureTopicId: 'mk_02' },
  { topicTag: '新质生产力与经济', concept: '新质生产力主导作用', blueAccurate: '创新起主导作用，特点是创新、关键在质优', redTrap: '资本投入起主导作用、特点在量多', highlightDiff: '主导是「创新」、关键在「质优」', lectureTopicId: 'mk_02' },
  { topicTag: '新质生产力与经济', concept: '传统产业与新质生产力', blueAccurate: '发展新质生产力不是忽视、放弃传统产业', redTrap: '淘汰全部传统制造业转投新兴赛道', highlightDiff: '先立后破、用新技术改造提升传统产业', lectureTopicId: 'mk_09' },
  { topicTag: '新质生产力与经济', concept: '因地制宜推进准则', blueAccurate: '防止一哄而上、泡沫化，也不要搞一种模式', redTrap: '各地抢建同质算力中心全面铺开', highlightDiff: '因地制宜 ≠ 照抄千城一面', lectureTopicId: 'mk_02' },
  { topicTag: '新质生产力与经济', concept: '市场与政府职责定位', blueAccurate: '市场在资源配置中起决定性作用，更好发挥政府作用', redTrap: '政府在资源配置中起决定性作用', highlightDiff: '决定性作用只能是「市场」', lectureTopicId: 'mk_01' },
  { topicTag: '新质生产力与经济', concept: '“放得活”与“管得住”', blueAccurate: '既“放得活”又“管得好/管得住”', redTrap: '只放不管、放任垄断资本无序扩张', highlightDiff: '兼顾市场效率激发与公平秩序监管', lectureTopicId: 'mk_01' },
  { topicTag: '新质生产力与经济', concept: '两个毫不动摇', blueAccurate: '巩固和发展公有制经济，鼓励、支持、引导非公有制经济发展', redTrap: '把非公有制经济纳入公有制主体地位', highlightDiff: '「巩固发展」公有制、「鼓励支持引导」非公有制', lectureTopicId: 'mk_01' },
  { topicTag: '新质生产力与经济', concept: '国有经济功能使命', blueAccurate: '国有经济控制国民经济命脉，在重要行业和关键领域占支配地位', redTrap: '民营经济应在全国所有行业占主导支配地位', highlightDiff: '公有制为主体、国有经济为主导', lectureTopicId: 'mk_01' },
  { topicTag: '新质生产力与经济', concept: '现代化产业体系着力点', blueAccurate: '坚持把发展经济的着力点放在实体经济上', redTrap: '着力点放在虚拟金融脱实向虚上', highlightDiff: '实体经济是看家本领与根基', lectureTopicId: 'mk_09' },
  { topicTag: '新质生产力与经济', concept: '全国统一大市场准则', blueAccurate: '破除地方保护和市场分割，推进要素市场化配置', redTrap: '强化区域贸易壁垒保护本土税收', highlightDiff: '五统一、一开放，破除割据', lectureTopicId: 'mk_03' },
  { topicTag: '新质生产力与经济', concept: '扩大内需战略基点', blueAccurate: '把扩大内需作为战略基点，增强消费对经济发展的基础性作用', redTrap: '依靠单纯出口拉动替代内需消费循环', highlightDiff: '消费「基础性作用」vs 投资「关键作用」', lectureTopicId: 'mk_03' },
  { topicTag: '新质生产力与经济', concept: '原始创新战略支撑', blueAccurate: '加强基础研究是实现高水平科技自立自强的迫切要求', redTrap: '只抓应用端模仿创新、压缩基础研究周期', highlightDiff: '基础研究是整个科学体系的源头', lectureTopicId: 'mk_11' },
  { topicTag: '新质生产力与经济', concept: '企业科技创新主体', blueAccurate: '强化企业科技创新主体地位，推动产学研融通创新', redTrap: '单纯依靠科研院所闭门单干脱离产业需求', highlightDiff: '企业是出题人、答题人、阅卷人核心', lectureTopicId: 'mk_12' },
  { topicTag: '新质生产力与经济', concept: '金融服务根本宗旨', blueAccurate: '坚持把金融服务实体经济作为根本宗旨', redTrap: '引导资金优先自我空转套利', highlightDiff: '做好科技、绿色、普惠、养老、数字「五篇大文章」', lectureTopicId: 'mk_06' },
  { topicTag: '新质生产力与经济', concept: '新发展阶段首要任务', blueAccurate: '高质量发展是全面建设社会主义现代化国家的首要任务', redTrap: '唯 GDP 增速快慢作为首要任务', highlightDiff: '高质量发展 = 首要任务', lectureTopicId: 'mk_01' },
  { topicTag: '新质生产力与经济', concept: '要素报酬分配原则', blueAccurate: '由市场评价贡献、按贡献决定报酬', redTrap: '取消按要素分配一律实施平均配给', highlightDiff: '尊重劳动知识技术资本管理数据贡献', lectureTopicId: 'mk_01' },
  { topicTag: '新质生产力与经济', concept: '未来产业布局原则', blueAccurate: '前瞻谋划布局量子科技、生物制造、低空经济等未来产业', redTrap: '忽略自身比较优势一刀切上马高精尖项目', highlightDiff: '梯次培育：传统升级+新兴壮大+未来超前布局', lectureTopicId: 'mk_10' },
  { topicTag: '新质生产力与经济', concept: '服务业高质量发展', blueAccurate: '推动现代服务业同先进制造业、现代农业深度融合', redTrap: '将制造业与生产性服务业割裂对立', highlightDiff: '「两业融合」提升产业链附加值', lectureTopicId: 'mk_08' },

  // 2. 中国式现代化与改革 (16)
  { topicTag: '中国式现代化与改革', concept: '党的中心任务定位', blueAccurate: '团结带领全国各族人民全面建成社会主义现代化强国、实现第二个百年奋斗目标，以中国式现代化全面推进中华民族伟大复兴', redTrap: '仅凭单一经济维度替代五位一体全局目标', highlightDiff: '核心词：「中国式现代化」全面推进民族复兴', lectureTopicId: 'mk_28' },
  { topicTag: '中国式现代化与改革', concept: '两个文明协调定位', blueAccurate: '物质文明和精神文明相协调的现代化', redTrap: '先做物质强国后补精神文化', highlightDiff: '物质富足+精神富有缺一不可', lectureTopicId: 'mk_15' },
  { topicTag: '中国式现代化与改革', concept: '改革的总目标牵引', blueAccurate: '以经济体制改革为牵引，注重系统集成、突出重点、注重改革实效', redTrap: '各项改革单兵突进互不协同', highlightDiff: '牵引是「经济体制改革」', lectureTopicId: 'mk_01' },
  { topicTag: '中国式现代化与改革', concept: '“三个更加注重”方略', blueAccurate: '更加注重系统集成，更加注重突出重点，更加注重改革实效', redTrap: '重文件数量不重基层实际体感实效', highlightDiff: '实效标尺最终由人民检验', lectureTopicId: 'mk_01' },
  { topicTag: '中国式现代化与改革', concept: '进一步全面深化改革关键原则', blueAccurate: '坚持守正创新：该改的坚决改、不该改的决不改', redTrap: '改旗易帜走封闭僵化或全盘西化老路', highlightDiff: '守的是党的领导与社会主义根本制度', lectureTopicId: 'mk_35' },
  { topicTag: '中国式现代化与改革', concept: '开放与改革互促关系', blueAccurate: '稳步扩大规则、规制、管理、标准等制度型开放', redTrap: '仅停留商品贸易低关税的传统要素开放', highlightDiff: '从商品要素流动型 → 「制度型开放」', lectureTopicId: 'mk_01' },
  { topicTag: '中国式现代化与改革', concept: '教育科技人才战略地位', blueAccurate: '教育、科技、人才是中国式现代化的基础性、战略性支撑', redTrap: '把教育与科技人才分割孤立考核', highlightDiff: '一体统筹推进良性循环', lectureTopicId: 'mk_12' },
  { topicTag: '中国式现代化与改革', concept: '共同富裕实现节奏', blueAccurate: '共同富裕是中国特色社会主义的本质要求，是一个长期的历史过程', redTrap: '同步富裕、同等富裕或杀富济贫式均平', highlightDiff: '共同富裕 ≠ 同步富裕', lectureTopicId: 'mk_17' },
  { topicTag: '中国式现代化与改革', concept: '制度成熟定型时间节点', blueAccurate: '到二〇二九年中华人民共和国成立八十周年时，完成二十届三中全会《决定》提出的改革任务', redTrap: '把 2029 年与 2035 年/本世纪中叶目标年份混用', highlightDiff: '2029（三中决定任务）vs 2035（基本实现现代化）', lectureTopicId: 'mk_35' },
  { topicTag: '中国式现代化与改革', concept: '制度型开放新高地', blueAccurate: '实施自由贸易试验区提升战略，鼓励首创性、集成式探索', redTrap: '降低标准仅靠税收洼地拼政策', highlightDiff: '关键词：「首创性、集成式」', lectureTopicId: 'mk_01' },
  { topicTag: '中国式现代化与改革', concept: '农村土地所有制红线', blueAccurate: '农村土地坚持农民集体所有制不动摇，坚持家庭承包经营基础性地位', redTrap: '允许农村集体耕地彻底私有化或买卖宅基地城镇自由流转', highlightDiff: '红线：不改集体所有制、不破耕地红线、不损农民利益', lectureTopicId: 'mk_04' },
  { topicTag: '中国式现代化与改革', concept: '二轮延包基本政策', blueAccurate: '保持农村土地承包关系稳定并长久不变，第二轮土地承包到期后再延长三十年', redTrap: '承包期满一律重新收归村办集体农场统分', highlightDiff: '二轮到期「再延长三十年」', lectureTopicId: 'mk_04' },
  { topicTag: '中国式现代化与改革', concept: '新型城镇化核心导向', blueAccurate: '推进以人为本的新型城镇化，加快农业转移人口市民化', redTrap: '重造地扩城扩张规模、忽视随迁子女教育与常住地社保覆盖', highlightDiff: '核心是「以人为本」、基本公共服务由常住地提供', lectureTopicId: 'mk_18' },
  { topicTag: '中国式现代化与改革', concept: '文化创新发展方针', blueAccurate: '坚持马克思主义基本原理同中国具体实际相结合、同中华优秀传统文化相结合', redTrap: '历史虚无主义全盘否定传统或复古照搬不化', highlightDiff: '「两个结合」及创造性转化、创新性发展', lectureTopicId: 'mk_14' },
  { topicTag: '中国式现代化与改革', concept: '粮食安全根本路径', blueAccurate: '坚持藏粮于地、藏粮于技，确保中国人的饭碗主要装中国粮', redTrap: '依靠大规模进口替代国内口粮自给底线', highlightDiff: '严守 18 亿亩耕地红线', lectureTopicId: 'mk_04' },
  { topicTag: '中国式现代化与改革', concept: '千万工程核心经验', blueAccurate: '学习运用“千万工程”经验，循序渐进、久久为功，建设宜居宜业和美乡村', redTrap: '脱离实际预算硬建大牌坊大广场形象工程', highlightDiff: '先环境整治抓手、再兴业共富、尊重农民主体', lectureTopicId: 'mk_04' },

  // 3. 民主法治与民生 (16)
  { topicTag: '民主法治与民生', concept: '全过程人民民主属性', blueAccurate: '全过程人民民主是社会主义民主政治的本质属性', redTrap: '仅限于选举日投票一刻的竞争性流程', highlightDiff: '全链条、全方位、全覆盖，最广泛最真实最管用', lectureTopicId: 'mk_28' },
  { topicTag: '民主法治与民生', concept: '依法治国与依宪治国', blueAccurate: '坚持依法治国首先要坚持依宪治国，坚持依法执政首先要坚持依宪执政', redTrap: '将普通行政规范文件置于宪法之上', highlightDiff: '宪法是国家根本法与一切活动总依据', lectureTopicId: 'mk_22' },
  { topicTag: '民主法治与民生', concept: '党与法治正确关系', blueAccurate: '党领导人民制定和实施宪法法律，党自身必须在宪法法律范围内活动', redTrap: '认为政策讲话优于生效法律效力', highlightDiff: '「党大还是法大」是伪命题；尊重宪法法律权威', lectureTopicId: 'mk_22' },
  { topicTag: '民主法治与民生', concept: '法治一体建设重点', blueAccurate: '法治国家、法治政府、法治社会一体建设（法治政府是重点与主体）', redTrap: '只抓法院审判忽视行政依法用权', highlightDiff: '「重点和主体」= 法治政府建设率先突破', lectureTopicId: 'mk_22' },
  { topicTag: '民主法治与民生', concept: '政务服务与行政执法', blueAccurate: '严格规范公正文明执法，推行轻微违法免罚与说理式执法', redTrap: '逐利执法、运动式乱罚款或过度“一刀切”停产', highlightDiff: '法理情相融：既守护规则底线，也传递执法温度', lectureTopicId: 'mk_38' },
  { topicTag: '民主法治与民生', concept: '基层社会治理核心体系', blueAccurate: '健全党组织领导的自治、法治、德治相结合的城乡基层治理体系', redTrap: '只靠行政高压管理替代群众基层自治协商', highlightDiff: '自治基础 + 法治保障 + 德治教化', lectureTopicId: 'mk_17' },
  { topicTag: '民主法治与民生', concept: '民生建设三大定性词', blueAccurate: '加强普惠性、基础性、兜底性民生建设', redTrap: '脱离财力盲目许诺高福利养懒汉', highlightDiff: '普惠性 + 基础性 + 兜底性（尽力而为、量力而行）', lectureTopicId: 'mk_17' },
  { topicTag: '民主法治与民生', concept: '常住地基本公共服务', blueAccurate: '推行由常住地登记户口提供基本公共服务制度', redTrap: '基本医疗教育仍完全卡死旧有户籍壁垒', highlightDiff: '聚焦「常住地」而非唯原籍户籍地', lectureTopicId: 'mk_18' },
  { topicTag: '民主法治与民生', concept: '就业优先定位', blueAccurate: '把高质量充分就业作为经济社会发展优先目标（最基本民生）', redTrap: '只要岗位数量凑够忽视劳动权益和匹配质量', highlightDiff: '「高质量充分就业」= 最基本民生', lectureTopicId: 'mk_20' },
  { topicTag: '民主法治与民生', concept: '银发经济与老龄战略', blueAccurate: '发展银发经济，稳妥推进渐进式延迟法定退休年龄，健全体系养老服务', redTrap: '把银发群体仅仅当作纯受助对象忽视其消费银发产业潜力', highlightDiff: '居家社区机构相协调、医养康养相结合', lectureTopicId: 'mk_17' },
  { topicTag: '民主法治与民生', concept: '健全社会保障分配梯度', blueAccurate: '初次分配注重效率并兼顾公平、再分配加强税收社保转移调节、发挥第三次分配慈善公益补充作用', redTrap: '用公益慈善三次分配强制取代税收初次或再分配职能', highlightDiff: '第三次分配重在「自愿与引导扶持」', lectureTopicId: 'mk_17' },
  { topicTag: '民主法治与民生', concept: '枫桥经验实质特征', blueAccurate: '坚持和发展新时代“枫桥经验”，立足抓早抓小、把矛盾化解在基层和萌芽状态', redTrap: '小矛盾拖大层层上交靠强制压制解决', highlightDiff: '小事不出村、大事不出镇、矛盾不上交', lectureTopicId: 'mk_17' },
  { topicTag: '民主法治与民生', concept: '基本医疗卫生公益导向', blueAccurate: '深化以公益性为导向的公立医院改革，促进优质医疗资源扩容下沉与均衡布局', redTrap: '公立医院单纯创收逐利化考核医生开大处方', highlightDiff: '公益性 + 强基层分级诊疗（县域医共体）', lectureTopicId: 'mk_19' },
  { topicTag: '民主法治与民生', concept: '教育评价改革方向', blueAccurate: '破除“唯分数、唯升学、唯文凭、唯论文、唯帽子”顽瘴痼疾', redTrap: '单纯依靠学科考试名次一刀切评价学校师资', highlightDiff: '坚持德智体美劳五育并举与立德树人根本任务', lectureTopicId: 'mk_21' },
  { topicTag: '民主法治与民生', concept: '群团与志愿社会力量', blueAccurate: '鼓励支持社会组织、志愿者、邻里网格协同参与社会救助与基层微治理', redTrap: '把政府应当承担的兜底民生责任推卸给志愿者免费替代', highlightDiff: '政府兜底主导 + 社会广泛协同补充', lectureTopicId: 'mk_17' },
  { topicTag: '民主法治与民生', concept: '法治社会全民守法载体', blueAccurate: '落实“谁执法谁普法”普法责任制，让法治精神融入日常生活习惯', redTrap: '普法仅仅是司法局发传单、与业务部门无关', highlightDiff: '谁执法谁普法、以案释法', lectureTopicId: 'mk_22' },

  // 4. 生态安全与外交 (14)
  { topicTag: '生态安全与外交', concept: '绿色低碳协同四大关键词', blueAccurate: '协同推进降碳、减污、扩绿、增长', redTrap: '运动式关停企业搞一刀切式强制降碳', highlightDiff: '降碳为总抓手、坚持生态优先节约集约绿色转型', lectureTopicId: 'mk_24' },
  { topicTag: '生态安全与外交', concept: '山水林田湖草沙本质', blueAccurate: '山水林田湖草沙是生命共同体，要坚持一体化保护和系统治理', redTrap: '头痛医头、分别划片单管树水沙互相割裂', highlightDiff: '关键词：「生命共同体」「系统治理」', lectureTopicId: 'mk_22' },
  { topicTag: '生态安全与外交', concept: '“两山”转化内在逻辑', blueAccurate: '绿水青山就是金山银山，保护生态环境就是保护生产力、改善生态环境就是发展生产力', redTrap: '把生态环境保护同经济发展绝对对立起来', highlightDiff: '生态产品价值实现机制（生态好 → 产业兴）', lectureTopicId: 'mk_24' },
  { topicTag: '生态安全与外交', concept: '双碳战略主动节奏', blueAccurate: '实现“双碳”目标是一场广泛而深刻的变革，必须立足我国富煤贫油少气能源禀赋先立后破', redTrap: '在新能源未稳定托底前盲目拆除全部煤电支撑', highlightDiff: '「碳达峰/碳中和」自己掌握节奏、不跟他人起哄', lectureTopicId: 'mk_25' },
  { topicTag: '生态安全与外交', concept: '生态环境法典定位', blueAccurate: '编纂生态环境法典，统筹污染防治与生态保护制度体系化', redTrap: '生态法只管工业废气排污，不管生物多样性与流域补偿', highlightDiff: '系统法典化、源头预防、严格损害赔偿终身追责', lectureTopicId: 'mk_22' },
  { topicTag: '生态安全与外交', concept: '总体国家安全观宗旨与根本', blueAccurate: '以人民安全为宗旨、以政治安全为根本、以经济安全为基础、以军事科技文化社会安全为保障', redTrap: '把经济安全或军事安全误作“根本”', highlightDiff: '宗旨「人民」、根本「政治」、基础「经济」', lectureTopicId: 'mk_26' },
  { topicTag: '生态安全与外交', concept: '发展与安全良性互动', blueAccurate: '实现高质量发展和高水平安全良性互动', redTrap: '为了绝对零风险无限停摆正当创新改革', highlightDiff: '安全是发展前提、发展是安全保障', lectureTopicId: 'mk_26' },
  { topicTag: '生态安全与外交', concept: '公共安全治理转型', blueAccurate: '推动公共安全治理模式向事前预防转型', redTrap: '只停留在事故发生后事后抢险与问责处分', highlightDiff: '事前预防 + 基层应急演练与隐患早排', lectureTopicId: 'mk_27' },
  { topicTag: '生态安全与外交', concept: '人工智能治理原则', blueAccurate: '坚持发展和安全并重，向善而行，防范人工智能深度伪造与算法失范风险', redTrap: '因担心安全风险全面叫停大模型技术研发', highlightDiff: '「人工智能+」赋能千行百业 + 合规监管底座', lectureTopicId: 'mk_32' },
  { topicTag: '生态安全与外交', concept: '全球治理共同理念', blueAccurate: '坚持共商共建共享的全球治理观，推动构建人类命运共同体', redTrap: '搞“小院高墙”、零和博弈或集团对抗排他规则', highlightDiff: '「共商共建共享」= 全球治理核心词', lectureTopicId: 'mk_31' },
  { topicTag: '生态安全与外交', concept: '一带一路高质量原则', blueAccurate: '统筹“硬联通”（基建）、“软联通”（规则标准）和“心联通”（人文交流）', redTrap: '仅仅输出水泥铁路项目不顾当地规则民生环保', highlightDiff: '硬 + 软 + 心三联通', lectureTopicId: 'mk_31' },
  { topicTag: '生态安全与外交', concept: '中美关系三大相处原则', blueAccurate: '相互尊重、和平共处、合作共赢', redTrap: '被迫走向所谓冷战零和冲突轨道', highlightDiff: '不冲突、不脱钩、守住底线对话合作', lectureTopicId: 'mk_30' },
  { topicTag: '生态安全与外交', concept: '金砖与上合扩员意义', blueAccurate: '壮大“全球南方”团结合作，增强新兴市场与发展中国家代表性与话语权', redTrap: '形成封闭军事同盟对抗他国', highlightDiff: '关键词：「全球南方」联合自强、开放包容不针对第三方', lectureTopicId: 'mk_33' },
  { topicTag: '生态安全与外交', concept: '海洋经济高质量发展', blueAccurate: '提高海洋资源开发能力，维护国家海洋权益，构建现代海洋产业体系', redTrap: '掠夺式近海粗放捕捞或过度填海毁坏湿地', highlightDiff: '经略海洋 + 蓝色生态修复并行', lectureTopicId: 'mk_07' },

  // 5. 党建政绩与马哲政经 (16)
  { topicTag: '党建政绩与马哲政经', concept: '正确政绩观标尺', blueAccurate: '树立和践行正确政绩观，坚持为人民出政绩、以实干出政绩', redTrap: '急功近利追求短期显绩数据、搞形象工程政绩工程', highlightDiff: '既要做让老百姓看得见的实事（显绩），更要做打基础利长远的潜绩', lectureTopicId: 'mk_38' },
  { topicTag: '党建政绩与马哲政经', concept: '基层减负长效机制', blueAccurate: '持续深化拓展整治形式主义为基层减负，健全权责清单，严治“指尖上的形式主义”', redTrap: '减负变成干部躺平不干事或甩锅不管群众诉求', highlightDiff: '减冗余填表挂牌内耗，增一线服务群众真实实效', lectureTopicId: 'mk_42' },
  { topicTag: '党建政绩与马哲政经', concept: '党的自我革命“九个以”', blueAccurate: '党领导社会革命的同时必须勇于自我革命（以跳出历史周期率为战略目标、以健全全面从严治党体系为有效途径）', redTrap: '把从严治党同经济社会高质量发展割裂', highlightDiff: '第二答案：勇于自我革命；坚持严管与厚爱结合', lectureTopicId: 'mk_39' },
  { topicTag: '党建政绩与马哲政经', concept: '三个区分开来精准容错', blueAccurate: '把推进改革中因缺乏经验先行先试出现的失误与明知故犯违纪违法区分开来', redTrap: '为避免出错一律不开新局不担当不作为', highlightDiff: '为担当者担当、为负责者负责、为干事者撑腰', lectureTopicId: 'mk_42' },
  { topicTag: '党建政绩与马哲政经', concept: '调查研究工作传家宝', blueAccurate: '坚持“四下基层”，直奔基层一线听真话、摸实情，解剖麻雀解决问题', redTrap: '提前清场踩点按脚本走的“作秀式”“盆景式”调研', highlightDiff: '没有调查就没有发言权、没有决策权', lectureTopicId: 'pe_01' },
  { topicTag: '党建政绩与马哲政经', concept: '群众路线生命线', blueAccurate: '一切为了群众，一切依靠群众，从群众中来，到群众中去', redTrap: '关门拍脑袋代替群众拍板“替民做主却脱节”', highlightDiff: '党的根本工作路线与生命线', lectureTopicId: 'mk_36' },
  { topicTag: '党建政绩与马哲政经', concept: '党建根本保证定性', blueAccurate: '党的领导是进一步全面深化改革、推进中国式现代化的根本保证', redTrap: '仅视为一般组织程序保障', highlightDiff: '「根本保证」≠ 一般保障', lectureTopicId: 'mk_36' },
  { topicTag: '党建政绩与马哲政经', concept: '发展党员十六字总要求', blueAccurate: '控制总量、优化结构、提高质量、发挥作用', redTrap: '片面追求发展数量指标不审思想入党', highlightDiff: '把政治标准放在首位', lectureTopicId: 'mk_45' },
  { topicTag: '党建政绩与马哲政经', concept: '实践与认识辩证关系', blueAccurate: '实践是认识的来源、动力、检验真理的唯一标准和最终目的', redTrap: '理论权威、权威本本或多数赞成是检验真理标准', highlightDiff: '唯物论认识核心：实践是检验真理的「唯一标准」', lectureTopicId: 'pe_01' },
  { topicTag: '党建政绩与马哲政经', concept: '主要矛盾与矛盾主要方面', blueAccurate: '抓主要矛盾解决“干什么核心重点”（如工作重心），把握矛盾主要方面决定“事物性质好坏主流”', redTrap: '把决定事物性质和评价主流说成“主要矛盾”', highlightDiff: '口诀：做重点看主矛盾，定性质看主方面', lectureTopicId: 'pe_01' },
  { topicTag: '党建政绩与马哲政经', concept: '商品二因素本质区别', blueAccurate: '使用价值是商品的自然属性（体现人与自然），价值是商品的社会属性与本质属性（抽象劳动凝结）', redTrap: '认为空气阳光也有价值，或把具体劳动视为价值唯一源泉', highlightDiff: '具体劳动造使用价值，抽象劳动造价值', lectureTopicId: 'pe_01' },
  { topicTag: '党建政绩与马哲政经', concept: '价值规律基本内容与表现形式', blueAccurate: '商品价值量由社会必要劳动时间决定；价格受供求影响围绕价值上下波动', redTrap: '商品价值由个别厂商花掉的劳动时间越多价值越高', highlightDiff: '「社会必要劳动时间」与劳动生产率成反比', lectureTopicId: 'pe_01' },
  { topicTag: '党建政绩与马哲政经', concept: '不变资本与可变资本划分', blueAccurate: '以在剩余价值生产中作用划分：生产资料属不变资本(c)，购买劳动力能增殖价值属可变资本(v)', redTrap: '把厂房机器设备也算进能直接产生剩余价值的可变资本', highlightDiff: '剩余价值全部由可变资本（劳动力）带来；机器磨损按固定/流动划分！', lectureTopicId: 'pe_01' },
  { topicTag: '党建政绩与马哲政经', concept: '绝对剩余价值与相对剩余价值', blueAccurate: '延长工作日长度属绝对剩余价值；全社会劳动生产率提高缩短必要劳动时间属相对剩余价值', redTrap: '个别企业率先提效只拿到超额剩余价值却以为是全部相对剩余', highlightDiff: '「个别提效」→超额，「全社会普遍提效」→相对', lectureTopicId: 'pe_01' },
  { topicTag: '党建政绩与马哲政经', concept: '红军长征精神核心内涵', blueAccurate: '不怕牺牲、前赴后继、独立自主、实事求是、紧紧依靠群众同人民生死相依', redTrap: '脱离实际教条指挥导致第五次反围剿失利', highlightDiff: '遵义会议独立自主挽救党挽救红军挽救革命', lectureTopicId: 'mk_55' },
  { topicTag: '党建政绩与马哲政经', concept: '二十届五中全会与十五五接续', blueAccurate: '锚定 2035 年基本实现社会主义现代化目标，编制实施好“十五五”规划接续奋进', redTrap: '2026 年即宣布全面建成社会主义现代化强国（2050目标）', highlightDiff: '两步走：2035 基本实现 → 本世纪中叶全面建成强国', lectureTopicId: 'mk_35' },
];

export const THEORY_RED_BLUE_CARDS: TheoryRedBluePair[] = RAW_RED_BLUE.map((item, idx) => ({
  id: `trb_${String(idx + 1).padStart(2, '0')}`,
  ...item,
}));
