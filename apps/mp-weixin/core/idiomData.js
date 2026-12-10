"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IDIOM_LIBRARY = exports.IDIOM_GROUPS = void 0;
const verbalVocabulary_js_1 = require("./verbalVocabulary.js");
const verbalSampleVocabulary_js_1 = require("./verbalSampleVocabulary.js");
const majorVocabularyData_js_1 = require("./majorVocabularyData.js");
const v023VocabularyData_js_1 = require("./v023VocabularyData.js");
const v024VocabularyData_js_1 = require("./v024VocabularyData.js");
const v060VocabularyData_js_1 = require("./v060VocabularyData.js");
const idiomEnrichment_js_1 = require("./idiomEnrichment.js");
const RAW_IDIOM_GROUPS = [
    {
        "index": 1,
        "title": "中华文明 传统文化",
        "count": 5
    },
    {
        "index": 2,
        "title": "文化传承",
        "count": 10
    },
    {
        "index": 3,
        "title": "改革创新",
        "count": 7
    },
    {
        "index": 4,
        "title": "守旧不创新",
        "count": 5
    },
    {
        "index": 5,
        "title": "做法、构思创新",
        "count": 11
    },
    {
        "index": 6,
        "title": "按规矩办事",
        "count": 6
    },
    {
        "index": 7,
        "title": "形势危险",
        "count": 5
    },
    {
        "index": 8,
        "title": "处境困难",
        "count": 11
    },
    {
        "index": 9,
        "title": "事物出现、发展、衰落",
        "count": 22
    },
    {
        "index": 10,
        "title": "竞争比较",
        "count": 12
    },
    {
        "index": 11,
        "title": "能力不足",
        "count": 10
    },
    {
        "index": 12,
        "title": "印象和效果",
        "count": 9
    },
    {
        "index": 13,
        "title": "搭档配合",
        "count": 8
    },
    {
        "index": 14,
        "title": "工作开展顺序",
        "count": 4
    },
    {
        "index": 15,
        "title": "错误抉择和方向",
        "count": 9
    },
    {
        "index": 16,
        "title": "错误做法 （寓言故事）",
        "count": 10
    },
    {
        "index": 17,
        "title": "教育、影响、批评",
        "count": 13
    },
    {
        "index": 18,
        "title": "正确做法",
        "count": 13
    },
    {
        "index": 19,
        "title": "工作、学习状态",
        "count": 22
    },
    {
        "index": 20,
        "title": "错误做法",
        "count": 10
    },
    {
        "index": 21,
        "title": "某些国家的错误做法",
        "count": 16
    },
    {
        "index": 22,
        "title": "国家安定与动荡",
        "count": 7
    },
    {
        "index": 23,
        "title": "政策措施的评价",
        "count": 8
    },
    {
        "index": 24,
        "title": "国际国内 关系",
        "count": 15
    },
    {
        "index": 25,
        "title": "政府 优秀做法",
        "count": 10
    },
    {
        "index": 26,
        "title": "合理规划",
        "count": 4
    },
    {
        "index": 27,
        "title": "成功与失败",
        "count": 11
    },
    {
        "index": 28,
        "title": "自然会发生",
        "count": 5
    },
    {
        "index": 29,
        "title": "领导力",
        "count": 14
    },
    {
        "index": 30,
        "title": "正义精神 和做法",
        "count": 9
    },
    {
        "index": 31,
        "title": "顺势造势",
        "count": 7
    },
    {
        "index": 32,
        "title": "干部易犯 错误",
        "count": 22
    },
    {
        "index": 33,
        "title": "办公、管理相关",
        "count": 6
    },
    {
        "index": 34,
        "title": "对待错误 的态度",
        "count": 12
    },
    {
        "index": 35,
        "title": "改变与不变",
        "count": 18
    },
    {
        "index": 36,
        "title": "提早准备和补救",
        "count": 10
    },
    {
        "index": 37,
        "title": "空谈与虚幻",
        "count": 8
    },
    {
        "index": 38,
        "title": "建筑相关",
        "count": 6
    },
    {
        "index": 39,
        "title": "来者众多",
        "count": 13
    },
    {
        "index": 40,
        "title": "人多热闹",
        "count": 9
    },
    {
        "index": 41,
        "title": "好坏掺杂",
        "count": 7
    },
    {
        "index": 42,
        "title": "流行与名声",
        "count": 13
    },
    {
        "index": 43,
        "title": "调查相关",
        "count": 5
    },
    {
        "index": 44,
        "title": "与传播、 传闻相关",
        "count": 11
    },
    {
        "index": 45,
        "title": "很常见 不奇怪",
        "count": 7
    },
    {
        "index": 46,
        "title": "与消失、 重现相关",
        "count": 13
    },
    {
        "index": 47,
        "title": "明显、含糊相关",
        "count": 13
    },
    {
        "index": 48,
        "title": "重视、重要相关",
        "count": 17
    },
    {
        "index": 49,
        "title": "熟悉、了解、知晓相关",
        "count": 13
    },
    {
        "index": 50,
        "title": "看法 一致与否",
        "count": 11
    },
    {
        "index": 51,
        "title": "从细节 看全貌",
        "count": 9
    },
    {
        "index": 52,
        "title": "“演”相关",
        "count": 6
    },
    {
        "index": 53,
        "title": "看事情透彻",
        "count": 11
    },
    {
        "index": 54,
        "title": "技艺精湛",
        "count": 7
    },
    {
        "index": 55,
        "title": "对事情的 态度与评价",
        "count": 7
    },
    {
        "index": 56,
        "title": "“钱”相关",
        "count": 9
    },
    {
        "index": 57,
        "title": "数量多与少",
        "count": 13
    },
    {
        "index": 58,
        "title": "相同与不同",
        "count": 13
    },
    {
        "index": 59,
        "title": "与观看欣赏相关",
        "count": 10
    },
    {
        "index": 60,
        "title": "顾忌和 无所顾忌",
        "count": 6
    },
    {
        "index": 61,
        "title": "“说”相关",
        "count": 16
    },
    {
        "index": 62,
        "title": "“听”相关",
        "count": 7
    },
    {
        "index": 63,
        "title": "自我评价 不当",
        "count": 7
    },
    {
        "index": 64,
        "title": "“写”相关",
        "count": 12
    },
    {
        "index": 65,
        "title": "“心态” 相关",
        "count": 11
    },
    {
        "index": 66,
        "title": "近似成语",
        "count": 24
    },
    {
        "index": 67,
        "title": "真题高频·实干与坚持",
        "count": 11
    },
    {
        "index": 68,
        "title": "真题高频·逆境与突破",
        "count": 11
    },
    {
        "index": 69,
        "title": "真题高频·呈现与境界",
        "count": 11
    },
    {
        "index": 70,
        "title": "真题高频·规则与评判",
        "count": 11
    }
];
const RAW_IDIOM_LIBRARY = [
    {
        "id": "id_01_源远流长",
        "groupIndex": 1,
        "groupTitle": "中华文明 传统文化",
        "subGroup": "中华文明 传统文化",
        "word": "源远流长",
        "explanation": "源头远，水流长。也比喻历史悠久。"
    },
    {
        "id": "id_01_连绵不绝",
        "groupIndex": 1,
        "groupTitle": "中华文明 传统文化",
        "subGroup": "中华文明 传统文化",
        "word": "连绵不绝",
        "explanation": "连续而不中断。"
    },
    {
        "id": "id_01_博大精深",
        "groupIndex": 1,
        "groupTitle": "中华文明 传统文化",
        "subGroup": "中华文明 传统文化",
        "word": "博大精深",
        "explanation": "博大：广大。精深：精湛深刻。形容学识、思想、理论广博丰富，精湛深刻。"
    },
    {
        "id": "id_01_历久弥新",
        "groupIndex": 1,
        "groupTitle": "中华文明 传统文化",
        "subGroup": "中华文明 传统文化",
        "word": "历久弥新",
        "explanation": "弥：更加。指经历长久的时间而更加鲜活，更加有活力，更显价值。"
    },
    {
        "id": "id_01_兼收并蓄",
        "groupIndex": 1,
        "groupTitle": "中华文明 传统文化",
        "subGroup": "中华文明 传统文化",
        "word": "兼收并蓄",
        "explanation": "并：一起。蓄：积聚、储存。对不同的人或事物都能同时收容、保留。"
    },
    {
        "id": "id_02_一脉相承",
        "groupIndex": 2,
        "groupTitle": "文化传承",
        "subGroup": "传承不间断",
        "word": "一脉相承",
        "explanation": "一脉：指一个血统或一个派系。相承：相续传承。由一个血统或一个派别世代相传承袭下来。比喻人或事物间的传承关系。也作“一脉相传”“一脉相通”。"
    },
    {
        "id": "id_02_血脉相通",
        "groupIndex": 2,
        "groupTitle": "文化传承",
        "subGroup": "传承不间断",
        "word": "血脉相通",
        "explanation": "血脉：血统。原指有血缘亲属关系。也比喻极亲近的关系。"
    },
    {
        "id": "id_02_薪火相传",
        "groupIndex": 2,
        "groupTitle": "文化传承",
        "subGroup": "传承不间断",
        "word": "薪火相传",
        "explanation": "比喻学问和技艺代代相传。比喻师生授受不绝，或种族、血统、文化精神的传承，绵延不尽。"
    },
    {
        "id": "id_02_不绝如缕",
        "groupIndex": 2,
        "groupTitle": "文化传承",
        "subGroup": "传承不间断",
        "word": "不绝如缕",
        "explanation": "像一根细线那样连着，差一点儿就要断了。1.形容形势十分危急。2.形容声音微弱而悠长。（现常被用来形容不断绝）",
        "extraGroups": [
            62
        ]
    },
    {
        "id": "id_02_陈陈相因",
        "groupIndex": 2,
        "groupTitle": "文化传承",
        "subGroup": "传承不间断",
        "word": "陈陈相因",
        "explanation": "粮仓里的米谷一年接一年地堆积起来。比喻沿袭老一套，没有改进。"
    },
    {
        "id": "id_02_口耳相传",
        "groupIndex": 2,
        "groupTitle": "文化传承",
        "subGroup": "传承方式",
        "word": "口耳相传",
        "explanation": "口说耳听，递相传授。"
    },
    {
        "id": "id_02_后继无人",
        "groupIndex": 2,
        "groupTitle": "文化传承",
        "subGroup": "传承方式",
        "word": "后继无人",
        "explanation": "继：继续，继承。没有继承的人。形容事业缺少接班人。"
    },
    {
        "id": "id_02_难以为继",
        "groupIndex": 2,
        "groupTitle": "文化传承",
        "subGroup": "传承方式",
        "word": "难以为继",
        "explanation": "难以继续下去。"
    },
    {
        "id": "id_02_继往开来",
        "groupIndex": 2,
        "groupTitle": "文化传承",
        "subGroup": "传承方式",
        "word": "继往开来",
        "explanation": "继承前人的事业，开辟未来的道路。"
    },
    {
        "id": "id_02_承上启下",
        "groupIndex": 2,
        "groupTitle": "文化传承",
        "subGroup": "传承方式",
        "word": "承上启下",
        "explanation": "接续上面的，引起下面的。也指诗文中连接沟通文字的字句，使文字自然过渡。"
    },
    {
        "id": "id_03_推陈出新",
        "groupIndex": 3,
        "groupTitle": "改革创新",
        "subGroup": "改良旧的换新的",
        "word": "推陈出新",
        "explanation": "推去旧的，产生新的。后多指在文化艺术方面去掉旧的糟粕，吸取其精华，创造出新的来。（多形容文化但不绝对）",
        "examTip": "多形容文化但不绝对"
    },
    {
        "id": "id_03_吐故纳新",
        "groupIndex": 3,
        "groupTitle": "改革创新",
        "subGroup": "改良旧的换新的",
        "word": "吐故纳新",
        "explanation": "纳：使进入、吸入。道家的养生术，吐出浊气，吸进新鲜空气。后多比喻扬弃旧的，吸收新的。（事物在发展中呈现新的面貌）"
    },
    {
        "id": "id_03_革故鼎新",
        "groupIndex": 3,
        "groupTitle": "改革创新",
        "subGroup": "改良旧的换新的",
        "word": "革故鼎新",
        "explanation": "革：除去。鼎新：立新。指革除旧的，建立新的。多指改朝换代或重大变革。（多政治角度）"
    },
    {
        "id": "id_03_弃旧图新",
        "groupIndex": 3,
        "groupTitle": "改革创新",
        "subGroup": "改良旧的换新的",
        "word": "弃旧图新",
        "explanation": "抛弃旧的，谋求新的。多指由坏的转向好的，离开错误的道路走向正确的道路。"
    },
    {
        "id": "id_03_去芜存菁",
        "groupIndex": 3,
        "groupTitle": "改革创新",
        "subGroup": "改良旧的换新的",
        "word": "去芜存菁",
        "explanation": "除去杂质、保留精华。"
    },
    {
        "id": "id_03_除旧布新",
        "groupIndex": 3,
        "groupTitle": "改革创新",
        "subGroup": "改良旧的换新的",
        "word": "除旧布新",
        "explanation": "清除旧的，建立新的；以新的代替旧的。"
    },
    {
        "id": "id_03_激浊扬清",
        "groupIndex": 3,
        "groupTitle": "改革创新",
        "subGroup": "改良旧的换新的",
        "word": "激浊扬清",
        "explanation": "强调通过主动干预清除负面因素并弘扬正面价值，侧重点在于“激”与“扬”的联动作用，既包含对浑浊、消极现象的批判与清除，又包含对清澈、积极价值的彰显与推广。"
    },
    {
        "id": "id_04_墨守成规",
        "groupIndex": 4,
        "groupTitle": "守旧不创新",
        "subGroup": "形容守旧 不创新",
        "word": "墨守成规",
        "explanation": "形容因循守旧，不肯改变。"
    },
    {
        "id": "id_04_抱残守缺",
        "groupIndex": 4,
        "groupTitle": "守旧不创新",
        "subGroup": "形容守旧 不创新",
        "word": "抱残守缺",
        "explanation": "残、缺：不完整。1.固守陈旧残缺的东西不放，形容保守，不知改进。2.保存虽有残缺但仍有价值的古物。"
    },
    {
        "id": "id_04_因循守旧",
        "groupIndex": 4,
        "groupTitle": "守旧不创新",
        "subGroup": "形容守旧 不创新",
        "word": "因循守旧",
        "explanation": "因循：沿用旧办法。指一直沿用旧办法而不加改变。（指新与旧）"
    },
    {
        "id": "id_04_固步自封",
        "groupIndex": 4,
        "groupTitle": "守旧不创新",
        "subGroup": "形容守旧 不创新",
        "word": "固步自封",
        "explanation": "封：限制在一定的范围内。比喻因循守旧，安于现状，不求创新进取。（侧重开放与封闭）",
        "examTip": "侧重开放与封闭"
    },
    {
        "id": "id_04_食古不化",
        "groupIndex": 4,
        "groupTitle": "守旧不创新",
        "subGroup": "形容守旧 不创新",
        "word": "食古不化",
        "explanation": "读书、作画一味学习古人，拘泥陈法，不善于灵活运用。指对所学的古代知识理解得不透，不善于按现在的情况来运用。"
    },
    {
        "id": "id_05_另辟蹊径",
        "groupIndex": 5,
        "groupTitle": "做法、构思创新",
        "subGroup": "形容创新、独特",
        "word": "另辟蹊径",
        "explanation": "另外开辟一条路。比喻另创一种风格或方法。"
    },
    {
        "id": "id_05_标新立异",
        "groupIndex": 5,
        "groupTitle": "做法、构思创新",
        "subGroup": "形容创新、独特",
        "word": "标新立异",
        "explanation": "标：表明。异：独特，与众不同。原意为表明新颖的义理，提出与众不同的见解。后指故意提出新奇的见解，表示自己与众不同。（主观上故意性；辨析感情色彩）"
    },
    {
        "id": "id_05_与时俱进",
        "groupIndex": 5,
        "groupTitle": "做法、构思创新",
        "subGroup": "形容创新、独特",
        "word": "与时俱进",
        "explanation": "时：时间。俱：一起，一同。进：前进。与时间一起前进。指不断进取，永不停滞。"
    },
    {
        "id": "id_05_剑走偏锋",
        "groupIndex": 5,
        "groupTitle": "做法、构思创新",
        "subGroup": "形容创新、独特",
        "word": "剑走偏锋",
        "explanation": "指不走常规，找一些新的、不同以往的办法来解决问题，以求出奇制胜。"
    },
    {
        "id": "id_05_不拘一格",
        "groupIndex": 5,
        "groupTitle": "做法、构思创新",
        "subGroup": "形容创新、独特",
        "word": "不拘一格",
        "explanation": "不拘泥于一种规格、方式，比喻打破常规。"
    },
    {
        "id": "id_05_匠心独运",
        "groupIndex": 5,
        "groupTitle": "做法、构思创新",
        "subGroup": "心思独特、创新",
        "word": "匠心独运",
        "explanation": "匠心：精巧的心思。具有独到的创造性。多指文学艺术的创作构思。同“独具匠心”“匠心独运”。（侧重文艺创作的心思巧妙）",
        "examTip": "侧重文艺创作的心思巧妙"
    },
    {
        "id": "id_05_别出心裁",
        "groupIndex": 5,
        "groupTitle": "做法、构思创新",
        "subGroup": "心思独特、创新",
        "word": "别出心裁",
        "explanation": "心裁：内心的决断。另外想出与众不同的办法、主意。也作“独出心裁”。（侧重想法构思巧妙）",
        "examTip": "侧重想法构思巧妙"
    },
    {
        "id": "id_05_独树一帜",
        "groupIndex": 5,
        "groupTitle": "做法、构思创新",
        "subGroup": "与众不同",
        "word": "独树一帜",
        "explanation": "单独树起一面旗帜。比喻创造独特风格，自成一家。同“别树一帜”。（侧重风格）",
        "examTip": "侧重风格"
    },
    {
        "id": "id_05_自成一家",
        "groupIndex": 5,
        "groupTitle": "做法、构思创新",
        "subGroup": "与众不同",
        "word": "自成一家",
        "explanation": "指在某一方面的学问或技术有独到的见解或独特的做法，能自成体系。"
    },
    {
        "id": "id_05_别开生面",
        "groupIndex": 5,
        "groupTitle": "做法、构思创新",
        "subGroup": "与众不同",
        "word": "别开生面",
        "explanation": "比喻另外开创新的局面或新的形式。"
    },
    {
        "id": "id_05_不落窠臼",
        "groupIndex": 5,
        "groupTitle": "做法、构思创新",
        "subGroup": "与众不同",
        "word": "不落窠臼",
        "explanation": "意为不落俗套，有独创风格（多用于形容文章或艺术作品）",
        "examTip": "多用于形容文章或艺术作品"
    },
    {
        "id": "id_06_按部就班",
        "groupIndex": 6,
        "groupTitle": "按规矩办事",
        "subGroup": "形容 按规矩办事",
        "word": "按部就班",
        "explanation": "部：类别。班：次序。原指写文章按类别安排文义，按顺序组织文辞。后指按照一定的次序或部置进行。（中性词）",
        "examTip": "中性词",
        "tone": "中性"
    },
    {
        "id": "id_06_循规蹈矩",
        "groupIndex": 6,
        "groupTitle": "按规矩办事",
        "subGroup": "形容 按规矩办事",
        "word": "循规蹈矩",
        "explanation": "循：依照。规：圆规。蹈：踩。矩：曲尺。规、矩是定方圆的标准规则，借指行为的准则。原指遵守规矩，不敢违反。后指拘守旧准则，不敢稍作变动。（中性词）",
        "examTip": "中性词",
        "tone": "中性"
    },
    {
        "id": "id_06_循规拘礼",
        "groupIndex": 6,
        "groupTitle": "按规矩办事",
        "subGroup": "形容 按规矩办事",
        "word": "循规拘礼",
        "explanation": "遵循规则，拘泥礼节。"
    },
    {
        "id": "id_06_照本宣科",
        "groupIndex": 6,
        "groupTitle": "按规矩办事",
        "subGroup": "形容 按规矩办事",
        "word": "照本宣科",
        "explanation": "原指照着书本或讲稿逐字宣读。引申为机械执行既定规则或文本内容，完全依赖书面指示而缺乏实际调整，批判其缺乏创造性。"
    },
    {
        "id": "id_06_循序渐进",
        "groupIndex": 6,
        "groupTitle": "按规矩办事",
        "subGroup": "有步骤 有条理",
        "word": "循序渐进",
        "explanation": "循：顺，按照。序：次序。指事物的发展或学习工作等按照一定的步骤逐渐深入或提高。"
    },
    {
        "id": "id_06_有条不紊",
        "groupIndex": 6,
        "groupTitle": "按规矩办事",
        "subGroup": "有步骤 有条理",
        "word": "有条不紊",
        "explanation": "条：条理。紊：乱。形容办事很有条理。"
    },
    {
        "id": "id_07_岌岌可危",
        "groupIndex": 7,
        "groupTitle": "形势危险",
        "subGroup": "形势危险",
        "word": "岌岌可危",
        "explanation": "岌岌：山高陡峭，就要倒下的样子。形容非常危险，快要倾覆或灭亡。"
    },
    {
        "id": "id_07_危如累卵",
        "groupIndex": 7,
        "groupTitle": "形势危险",
        "subGroup": "形势危险",
        "word": "危如累卵",
        "explanation": "比喻形势非常危险，如同堆起来的蛋，随时都有塌下打碎的可能。"
    },
    {
        "id": "id_07_命悬一线",
        "groupIndex": 7,
        "groupTitle": "形势危险",
        "subGroup": "形势危险",
        "word": "命悬一线",
        "explanation": "处境危险，随时可能丧失生命。"
    },
    {
        "id": "id_07_风雨飘摇",
        "groupIndex": 7,
        "groupTitle": "形势危险",
        "subGroup": "形势危险",
        "word": "风雨飘摇",
        "explanation": "飘摇：飘荡。在风雨中飘荡不定。比喻局势动荡不安，很不稳定。"
    },
    {
        "id": "id_07_危在旦夕",
        "groupIndex": 7,
        "groupTitle": "形势危险",
        "subGroup": "侧重时间",
        "word": "危在旦夕",
        "explanation": "旦夕：早晨和晚上，形容时间短。形容危险就在眼前。"
    },
    {
        "id": "id_08_望而生畏",
        "groupIndex": 8,
        "groupTitle": "处境困难",
        "subGroup": "不敢前进",
        "word": "望而生畏",
        "explanation": "指看见了就害怕。"
    },
    {
        "id": "id_08_望而却步",
        "groupIndex": 8,
        "groupTitle": "处境困难",
        "subGroup": "不敢前进",
        "word": "望而却步",
        "explanation": "却步：不敢前进，往后退。形容遇到危险、困难或力所不及的事就往后退缩。（侧重行为上的退却，多因为害怕、惊讶、震撼、犹豫、顾虑等）",
        "examTip": "侧重行为上的退却，多因为害怕、惊讶、震撼、犹豫、顾虑等"
    },
    {
        "id": "id_08_畏葸不前",
        "groupIndex": 8,
        "groupTitle": "处境困难",
        "subGroup": "不敢前进",
        "word": "畏葸不前",
        "explanation": "畏惧退缩，不敢前进。"
    },
    {
        "id": "id_08_骑虎难下",
        "groupIndex": 8,
        "groupTitle": "处境困难",
        "subGroup": "不好抉择",
        "word": "骑虎难下",
        "explanation": "骑在虎背上难以下来。比喻事情遇到困难，迫于形势不能中止，陷入进退两难的境地。（侧重同一件事已经开始了就难以停止）",
        "examTip": "侧重同一件事已经开始了就难以停止"
    },
    {
        "id": "id_08_进退维谷",
        "groupIndex": 8,
        "groupTitle": "处境困难",
        "subGroup": "不好抉择",
        "word": "进退维谷",
        "explanation": "谷：困窘。指前进或后退都处于困难境地。形容进退两难。同“进退两难”“进退失据”。（侧重很难抉择）",
        "examTip": "侧重很难抉择"
    },
    {
        "id": "id_08_进退失据",
        "groupIndex": 8,
        "groupTitle": "处境困难",
        "subGroup": "不好抉择",
        "word": "进退失据",
        "explanation": "前进后退都失去依据，形容处境为难、无处容身。",
        "examTip": "侧重处境为难、无处容身"
    },
    {
        "id": "id_08_瞻前顾后",
        "groupIndex": 8,
        "groupTitle": "处境困难",
        "subGroup": "不好抉择",
        "word": "瞻前顾后",
        "explanation": "多用于形容顾虑太多，犹豫不决。"
    },
    {
        "id": "id_08_踟蹰不前",
        "groupIndex": 8,
        "groupTitle": "处境困难",
        "subGroup": "不好抉择",
        "word": "踟蹰不前",
        "explanation": "迟疑不决，不敢前进。"
    },
    {
        "id": "id_08_裹足不前",
        "groupIndex": 8,
        "groupTitle": "处境困难",
        "subGroup": "不好抉择",
        "word": "裹足不前",
        "explanation": "比喻因心存顾虑而停止行动或不敢向前，与踟蹰不前相比停滞程度更彻底，暗示难以突破。"
    },
    {
        "id": "id_08_举步维艰",
        "groupIndex": 8,
        "groupTitle": "处境困难",
        "subGroup": "处境艰难",
        "word": "举步维艰",
        "explanation": "抬脚行走十分困难。形容已陷入十分艰难的处境。"
    },
    {
        "id": "id_08_寸步难行",
        "groupIndex": 8,
        "groupTitle": "处境困难",
        "subGroup": "处境艰难",
        "word": "寸步难行",
        "explanation": "寸步：很短的距离。一步也难以行走。形容行走十分困难。也形容陷入困难境地，无法进行活动。（程度较重）",
        "examTip": "程度较重"
    },
    {
        "id": "id_09_层出不穷",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "出现、萌生",
        "word": "层出不穷",
        "explanation": "层出：接连出现。穷：尽。接连出现，没有穷尽。（主语是事物）",
        "examTip": "主语是事物"
    },
    {
        "id": "id_09_风起云涌",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "出现、萌生",
        "word": "风起云涌",
        "explanation": "形容雄浑磅礴之势；也比喻事物迅速发展，声势浩大。"
    },
    {
        "id": "id_09_方兴未艾",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "出现、萌生",
        "word": "方兴未艾",
        "explanation": "事物正在发展，尚未达到止境。"
    },
    {
        "id": "id_09_雨后春笋",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "出现、萌生",
        "word": "雨后春笋",
        "explanation": "春天下雨后竹笋长得又多又快，比喻新生事物大量涌现和蓬勃发展。（侧重数量多）",
        "examTip": "侧重数量多"
    },
    {
        "id": "id_09_横空出世",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "出现、萌生",
        "word": "横空出世",
        "explanation": "形容人或物高大，横在空中，浮出人世，或比喻卓尔不群。（侧重突出、明显）",
        "examTip": "侧重突出、明显"
    },
    {
        "id": "id_09_异军突起",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "出现、萌生",
        "word": "异军突起",
        "explanation": "异军：另一支军队。比喻一支新生力量突然崛起。（侧重新生事物）",
        "examTip": "侧重新生事物"
    },
    {
        "id": "id_09_应运而生",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "出现、萌生",
        "word": "应运而生",
        "explanation": "应运：应天命。指顺应天命而降生。后泛指顺应时机而产生。"
    },
    {
        "id": "id_09_高歌猛进",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "发展势头好",
        "word": "高歌猛进",
        "explanation": "高声歌唱，勇猛前进；形容在前进的道路上，充满乐观精神。"
    },
    {
        "id": "id_09_如火如荼",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "发展势头好",
        "word": "如火如荼",
        "explanation": "原比喻军容之盛，现在形容旺盛、热烈或激烈。"
    },
    {
        "id": "id_09_如日中天",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "发展势头好",
        "word": "如日中天",
        "explanation": "像太阳正运行到正午。比喻正发展到最兴盛的阶段。"
    },
    {
        "id": "id_09_势如破竹",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "发展势头好",
        "word": "势如破竹",
        "explanation": "势：形势。破竹：劈开竹子。形势如同劈竹子一样，劈开头上几节，下面各节就顺着刀口裂开了。后用来形容节节胜利，毫无阻碍。"
    },
    {
        "id": "id_09_突飞猛进",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "发展势头好",
        "word": "突飞猛进",
        "explanation": "形容发展十分迅速。"
    },
    {
        "id": "id_09_一日千里",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "形容发展迅速",
        "word": "一日千里",
        "explanation": "一天跑一千里。比喻进步、发展很快。"
    },
    {
        "id": "id_09_日新月异",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "形容发展迅速",
        "word": "日新月异",
        "explanation": "形容发展变化很快，新事物、新气象不断出现。"
    },
    {
        "id": "id_09_日渐式微",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "逐渐衰落",
        "word": "日渐式微",
        "explanation": "事物逐渐地由兴盛而衰落。"
    },
    {
        "id": "id_09_每况愈下",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "逐渐衰落",
        "word": "每况愈下",
        "explanation": "指情况越来越坏，越来越糟糕。（也可形容身体或精神越来越糟糕）",
        "examTip": "也可形容身体或精神越来越糟糕"
    },
    {
        "id": "id_09_江河日下",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "逐渐衰落",
        "word": "江河日下",
        "explanation": "长江大河的水，日夜流向下游而不止。比喻事物日趋衰落，情况一天不如一天。（多指国势等事物发展趋势）"
    },
    {
        "id": "id_09_水涨船高",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "其他",
        "word": "水涨船高",
        "explanation": "水位上涨，船体也随着上升。比喻事物随着它所凭借的基础而增长。"
    },
    {
        "id": "id_09_此消彼长",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "其他",
        "word": "此消彼长",
        "explanation": "指这个下降，那个上升。"
    },
    {
        "id": "id_09_波澜壮阔",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "其他",
        "word": "波澜壮阔",
        "explanation": "原形容水面辽阔，现比喻声势雄壮或规模宏大。"
    },
    {
        "id": "id_09_柳暗花明",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "其他",
        "word": "柳暗花明",
        "explanation": "垂柳浓密，鲜花夺目。形容柳树成荫，繁花似锦的春天景象。也比喻在困难中遇到转机。"
    },
    {
        "id": "id_09_拨云见日",
        "groupIndex": 9,
        "groupTitle": "事物出现、发展、衰落",
        "subGroup": "其他",
        "word": "拨云见日",
        "explanation": "拨开乌云见到太阳。比喻冲破黑暗见到光明。也比喻疑团消除，心里顿时明白。"
    },
    {
        "id": "id_10_相形见绌",
        "groupIndex": 10,
        "groupTitle": "竞争比较",
        "subGroup": "和别人相比较",
        "word": "相形见绌",
        "explanation": "形：对照，比较。绌：不够，不足。跟同类的人或同类事物相比较，显出很不足。"
    },
    {
        "id": "id_10_出类拔萃",
        "groupIndex": 10,
        "groupTitle": "竞争比较",
        "subGroup": "和别人相比较",
        "word": "出类拔萃",
        "explanation": "出：超出。类：同类。拔：高出。萃：指聚在一起的人或物。指人的品德才能出众，高出同类之上。（侧重能力或品德）（高于同类）",
        "examTip": "侧重能力或品德"
    },
    {
        "id": "id_10_无与伦比",
        "groupIndex": 10,
        "groupTitle": "竞争比较",
        "subGroup": "和别人相比较",
        "word": "无与伦比",
        "explanation": "指事物非常完美，没有能够与它相比的同类的东西。"
    },
    {
        "id": "id_10_脱颖而出",
        "groupIndex": 10,
        "groupTitle": "竞争比较",
        "subGroup": "表现突出",
        "word": "脱颖而出",
        "explanation": "颖：细长物体的尖端。比喻才能完全显露出来。（侧重能力）（明显地）",
        "examTip": "侧重能力"
    },
    {
        "id": "id_10_崭露头角",
        "groupIndex": 10,
        "groupTitle": "竞争比较",
        "subGroup": "表现突出",
        "word": "崭露头角",
        "explanation": "崭：高出。比喻突出地显露出才能。（侧重能力）",
        "examTip": "侧重能力"
    },
    {
        "id": "id_10_大显身手",
        "groupIndex": 10,
        "groupTitle": "竞争比较",
        "subGroup": "表现突出",
        "word": "大显身手",
        "explanation": "显：表露，表现。身手：本领。充分显示出本领和才能。"
    },
    {
        "id": "id_10_望其项背",
        "groupIndex": 10,
        "groupTitle": "竞争比较",
        "subGroup": "赶得上 赶不上",
        "word": "望其项背",
        "explanation": "项：脖子的后部。能够看到别人的颈项和脊背。比喻有能力赶得上。（常用于否定句：难以...无法...不能...）",
        "examTip": "常用于否定句：难以...无法...不能..."
    },
    {
        "id": "id_10_望尘莫及",
        "groupIndex": 10,
        "groupTitle": "竞争比较",
        "subGroup": "赶得上 赶不上",
        "word": "望尘莫及",
        "explanation": "莫：不能。及：到，赶上。指望见前面人马扬起的尘土而追赶不上。比喻远远落在后面，相差甚远。也用以表示自谦。"
    },
    {
        "id": "id_10_相提并论",
        "groupIndex": 10,
        "groupTitle": "竞争比较",
        "subGroup": "同等地位",
        "word": "相提并论",
        "explanation": "把不同的人或不同的事情放在一起谈论或看待。（侧重于评价几个人或事物之间有没有差距/能否比得上。多用于否定句中）",
        "examTip": "侧重于评价几个人或事物之间有没有差距/能否比得上。多用于否定句中"
    },
    {
        "id": "id_10_同日而语",
        "groupIndex": 10,
        "groupTitle": "竞争比较",
        "subGroup": "同等地位",
        "word": "同日而语",
        "explanation": "指相提并论。（侧重于强调时间上的对比，多形容与自身的比较。现有时也有例外）（多用于否定句中）",
        "examTip": "侧重于强调时间上的对比，多形容与自身的比较。现有时也有例外 · 多用于否定句中"
    },
    {
        "id": "id_10_等量齐观",
        "groupIndex": 10,
        "groupTitle": "竞争比较",
        "subGroup": "同等地位",
        "word": "等量齐观",
        "explanation": "等：同等。齐：一样。把不同的事物一律同等看待。"
    },
    {
        "id": "id_10_一概而论",
        "groupIndex": 10,
        "groupTitle": "竞争比较",
        "subGroup": "同等地位",
        "word": "一概而论",
        "explanation": "用同一标准来对待或处理（多用于否定）：不能...",
        "examTip": "多用于否定"
    },
    {
        "id": "id_11_力有未逮",
        "groupIndex": 11,
        "groupTitle": "能力不足",
        "subGroup": "能力有限",
        "word": "力有未逮",
        "explanation": "有意愿却做不到。"
    },
    {
        "id": "id_11_爱莫能助",
        "groupIndex": 11,
        "groupTitle": "能力不足",
        "subGroup": "能力有限",
        "word": "爱莫能助",
        "explanation": "爱：爱惜。莫：不。虽然心中关切同情，却没有力量帮助。"
    },
    {
        "id": "id_11_鞭长莫及",
        "groupIndex": 11,
        "groupTitle": "能力不足",
        "subGroup": "能力有限",
        "word": "鞭长莫及",
        "explanation": "及：到。原意是鞭子虽长，也不能打马肚子。比喻相隔太远，力量达不到。（有时会用于形容“虽有能力，但能力有限”）",
        "examTip": "有时会用于形容“虽有能力，但能力有限”"
    },
    {
        "id": "id_11_望洋兴叹",
        "groupIndex": 11,
        "groupTitle": "能力不足",
        "subGroup": "能力有限",
        "word": "望洋兴叹",
        "explanation": "望洋：仰视的样子。仰望海神而兴叹。原指在伟大事物面前感叹自己的渺小。现多比喻做事时因力不胜任或没有条件而感到无可奈何。"
    },
    {
        "id": "id_11_回天乏术",
        "groupIndex": 11,
        "groupTitle": "能力不足",
        "subGroup": "能力有限",
        "word": "回天乏术",
        "explanation": "回天：比喻力量大，能移转极难挽回的时势。乏术：缺少方法。比喻局势或病情严重，已无法挽救。"
    },
    {
        "id": "id_11_捉襟见肘",
        "groupIndex": 11,
        "groupTitle": "能力不足",
        "subGroup": "应付不了",
        "word": "捉襟见肘",
        "explanation": "捉襟：整理衣襟。肘：胳膊肘儿。形容衣裳破旧。也比喻困难很多，应付不过来。（侧重人力、物力等资源有限）",
        "examTip": "侧重人力、物力等资源有限"
    },
    {
        "id": "id_11_顾此失彼",
        "groupIndex": 11,
        "groupTitle": "能力不足",
        "subGroup": "应付不了",
        "word": "顾此失彼",
        "explanation": "顾了这个，丢了那个。形容忙乱或慌张的情景。（指考虑不周全）"
    },
    {
        "id": "id_11_左支右绌",
        "groupIndex": 11,
        "groupTitle": "能力不足",
        "subGroup": "应付不了",
        "word": "左支右绌",
        "explanation": "支：支持。绌：屈曲，引申为不足。原指弯弓射箭的姿势，左手支持，右手屈曲。指力量不足，应付了这方面，那方面又出了问题。（侧重能力有限，应付不过来）",
        "examTip": "侧重能力有限，应付不过来"
    },
    {
        "id": "id_11_独木难支",
        "groupIndex": 11,
        "groupTitle": "能力不足",
        "subGroup": "应付不了",
        "word": "独木难支",
        "explanation": "一根木头支不住高大的房子。比喻一个人的力量单薄，维持不住全局。"
    },
    {
        "id": "id_11_应接不暇",
        "groupIndex": 11,
        "groupTitle": "能力不足",
        "subGroup": "应付不了",
        "word": "应接不暇",
        "explanation": "暇：空闲。原指景物很多，顾不上观赏。后形容太繁忙，应付不过来。（主语是人）（侧重人或事物太多忙不过来）",
        "examTip": "主语是人 · 侧重人或事物太多忙不过来"
    },
    {
        "id": "id_12_浮光掠影",
        "groupIndex": 12,
        "groupTitle": "印象和效果",
        "subGroup": "形容学习粗浅",
        "word": "浮光掠影",
        "explanation": "浮光：水面上的反光。掠影：一闪而过的影子。比喻因事物很快消逝而使人对它的印象不深。（侧重抽象语境）",
        "examTip": "侧重抽象语境"
    },
    {
        "id": "id_12_走马观花",
        "groupIndex": 12,
        "groupTitle": "印象和效果",
        "subGroup": "形容学习粗浅",
        "word": "走马观花",
        "explanation": "走马：骑马快跑。比喻观察事物或者了解情况不深入细致。（侧重于用眼看具体事物的过程）（一般不形容读书）",
        "examTip": "侧重于用眼看具体事物的过程 · 一般不形容读书"
    },
    {
        "id": "id_12_蜻蜓点水",
        "groupIndex": 12,
        "groupTitle": "印象和效果",
        "subGroup": "形容学习粗浅",
        "word": "蜻蜓点水",
        "explanation": "比喻进行某些动作时只轻轻接触表面。也比喻肤浅不深入。"
    },
    {
        "id": "id_12_浅尝辄止",
        "groupIndex": 12,
        "groupTitle": "印象和效果",
        "subGroup": "形容学习粗浅",
        "word": "浅尝辄止",
        "explanation": "辄：立即，就。只略微尝试一下就停止。比喻做事不求深入。（侧重停止）",
        "examTip": "侧重停止"
    },
    {
        "id": "id_12_囫囵吞枣",
        "groupIndex": 12,
        "groupTitle": "印象和效果",
        "subGroup": "形容学习粗浅",
        "word": "囫囵吞枣",
        "explanation": "囫囵：整个的。把枣子整个吞下。比喻笼统地接受，不加分析、甄别，不求甚解。"
    },
    {
        "id": "id_12_不求甚解",
        "groupIndex": 12,
        "groupTitle": "印象和效果",
        "subGroup": "形容学习粗浅",
        "word": "不求甚解",
        "explanation": "甚：很，极。原指读书只领会要旨，不必在一字一句上下功夫。后指只求懂个大概，不去深入理会。"
    },
    {
        "id": "id_12_举一反三",
        "groupIndex": 12,
        "groupTitle": "印象和效果",
        "subGroup": "形容学到一点就能推知更多",
        "word": "举一反三",
        "explanation": "反：类推，推论。指举出一件事，就可以触类旁通，类推出许多同类事物来。（侧重于具象的事物层面）（侧重类推）",
        "examTip": "侧重于具象的事物层面 · 侧重类推"
    },
    {
        "id": "id_12_融会贯通",
        "groupIndex": 12,
        "groupTitle": "印象和效果",
        "subGroup": "形容学到一点就能推知更多",
        "word": "融会贯通",
        "explanation": "融会：融合。贯通：全面透彻地了解。指把各方面的知识、道理融合贯穿，从而获得对事物全面、透彻的理解和领悟。（侧重融合）",
        "examTip": "侧重融合"
    },
    {
        "id": "id_12_触类旁通",
        "groupIndex": 12,
        "groupTitle": "印象和效果",
        "subGroup": "形容学到一点就能推知更多",
        "word": "触类旁通",
        "explanation": "触：接触。通：通晓。指掌握了某一事物的规律或知识，就能够以此类推，了解同类的其他事物。（侧重于抽象的思维层面）（侧重类推）",
        "examTip": "侧重于抽象的思维层面 · 侧重类推"
    },
    {
        "id": "id_13_相辅相成",
        "groupIndex": 13,
        "groupTitle": "搭档配合",
        "subGroup": "合作配合",
        "word": "相辅相成",
        "explanation": "辅：辅助，帮助。指两种事物互相辅助，互相促成，缺一不可。"
    },
    {
        "id": "id_13_相得益彰",
        "groupIndex": 13,
        "groupTitle": "搭档配合",
        "subGroup": "合作配合",
        "word": "相得益彰",
        "explanation": "相得：互相投合。益：更加。彰：明显。两个人或两件事相互配合，双方的能力和作用更能显示出来。"
    },
    {
        "id": "id_13_锦上添花",
        "groupIndex": 13,
        "groupTitle": "搭档配合",
        "subGroup": "合作配合",
        "word": "锦上添花",
        "explanation": "在有彩色花纹的丝织品上再绣上花朵。比喻美上加美，喜上加喜。"
    },
    {
        "id": "id_13_珠联璧合",
        "groupIndex": 13,
        "groupTitle": "搭档配合",
        "subGroup": "合作配合",
        "word": "珠联璧合",
        "explanation": "珠联：像珍珠一样串在一起。璧合：像碧玉一样合在一起。原指一种日月重合、五星相联的天相。后多比喻美好的人及事物凑在一起。同“珠连璧合”。（侧重结合）",
        "examTip": "侧重结合"
    },
    {
        "id": "id_13_互为表里",
        "groupIndex": 13,
        "groupTitle": "搭档配合",
        "subGroup": "合作配合",
        "word": "互为表里",
        "explanation": "甲为乙的外表，乙为甲的内里；比喻互相依存，互相接受。（与“相为表里”同义，题目中不互为干扰项）"
    },
    {
        "id": "id_13_交相辉映",
        "groupIndex": 13,
        "groupTitle": "搭档配合",
        "subGroup": "二者都好",
        "word": "交相辉映",
        "explanation": "各种光亮、色彩相互照耀、映射。常用于形容美好的景象。"
    },
    {
        "id": "id_13_相映成趣",
        "groupIndex": 13,
        "groupTitle": "搭档配合",
        "subGroup": "二者都好",
        "word": "相映成趣",
        "explanation": "映：映衬。趣：意趣。相互衬托着，显得很有情趣，很有意思。"
    },
    {
        "id": "id_13_双峰并峙",
        "groupIndex": 13,
        "groupTitle": "搭档配合",
        "subGroup": "二者都好",
        "word": "双峰并峙",
        "explanation": "两座高大的山峰彼此对立地耸立着。这个成语不仅用来形容自然界的景观，也常用于比喻在某一领域或文化上同时达到极高成就的两个人物或事物。"
    },
    {
        "id": "id_14_并行不悖",
        "groupIndex": 14,
        "groupTitle": "工作开展顺序",
        "subGroup": "工作开展顺序",
        "word": "并行不悖",
        "explanation": "悖：违反，违背。指同时进行而互相不违背。"
    },
    {
        "id": "id_14_齐头并进",
        "groupIndex": 14,
        "groupTitle": "工作开展顺序",
        "subGroup": "工作开展顺序",
        "word": "齐头并进",
        "explanation": "指几方面同时前进。"
    },
    {
        "id": "id_14_双管齐下",
        "groupIndex": 14,
        "groupTitle": "工作开展顺序",
        "subGroup": "工作开展顺序",
        "word": "双管齐下",
        "explanation": "管：笔管。比喻一件事同时采用两种办法或两件事同时进行。"
    },
    {
        "id": "id_14_并驾齐驱",
        "groupIndex": 14,
        "groupTitle": "工作开展顺序",
        "subGroup": "工作开展顺序",
        "word": "并驾齐驱",
        "explanation": "并驾：几匹马并排在一起拉车。齐驱：共同快跑。比喻相互之间不相上下。"
    },
    {
        "id": "id_15_本末倒置",
        "groupIndex": 15,
        "groupTitle": "错误抉择和方向",
        "subGroup": "错误抉择",
        "word": "本末倒置",
        "explanation": "本：树根。末：树梢。比喻把事情的轻重主次颠倒了过来。"
    },
    {
        "id": "id_15_舍本逐末",
        "groupIndex": 15,
        "groupTitle": "错误抉择和方向",
        "subGroup": "错误抉择",
        "word": "舍本逐末",
        "explanation": "舍：放弃。本：根本。逐：追求。末：枝节。比喻放弃根本，追求末节，轻重主次倒置。"
    },
    {
        "id": "id_15_喧宾夺主",
        "groupIndex": 15,
        "groupTitle": "错误抉择和方向",
        "subGroup": "错误抉择",
        "word": "喧宾夺主",
        "explanation": "喧：吵吵嚷嚷。客人的声音压倒了主人的声音。比喻外来的或次要的事物占据了原有的或主要的事物的位置。"
    },
    {
        "id": "id_15_因小失大",
        "groupIndex": 15,
        "groupTitle": "错误抉择和方向",
        "subGroup": "错误抉择",
        "word": "因小失大",
        "explanation": "因：为了。指为了小的利益造成大的损失。"
    },
    {
        "id": "id_15_因噎废食",
        "groupIndex": 15,
        "groupTitle": "错误抉择和方向",
        "subGroup": "错误抉择",
        "word": "因噎废食",
        "explanation": "废：停止。比喻因为碰到挫折，连该做的事情也不做了。"
    },
    {
        "id": "id_15_背道而驰",
        "groupIndex": 15,
        "groupTitle": "错误抉择和方向",
        "subGroup": "相悖、相反",
        "word": "背道而驰",
        "explanation": "背：逆着。道：道路。向着相反的道路奔驰。比喻彼此方向目标完全相反。也比喻背离正确的目标，朝相反的方向走。"
    },
    {
        "id": "id_15_南辕北辙",
        "groupIndex": 15,
        "groupTitle": "错误抉择和方向",
        "subGroup": "相悖、相反",
        "word": "南辕北辙",
        "explanation": "辕：车辕，车前驾牲口的直木。辙：车轮经过留下的痕迹。本要往南边去却驾车向北。比喻行动和目的截然相反。（多形容同一个主语、侧重目标与做法相反）",
        "examTip": "多形容同一个主语、侧重目标与做法相反"
    },
    {
        "id": "id_15_分道扬镳",
        "groupIndex": 15,
        "groupTitle": "错误抉择和方向",
        "subGroup": "相悖、相反",
        "word": "分道扬镳",
        "explanation": "道：道路。镳：马嚼子。分开道路，驱马前进。指分道而行。也比喻思想、志趣不同而各人干各人的事。也作“扬镳分路”。"
    },
    {
        "id": "id_15_缘木求鱼",
        "groupIndex": 15,
        "groupTitle": "错误抉择和方向",
        "subGroup": "相悖、相反",
        "word": "缘木求鱼",
        "explanation": "缘木：爬树。比喻方向、方法不对，就不可能达到目的。（侧重方法错误）",
        "examTip": "侧重方法错误"
    },
    {
        "id": "id_16_拔苗助长",
        "groupIndex": 16,
        "groupTitle": "错误做法 （寓言故事）",
        "subGroup": "错误做法",
        "word": "拔苗助长",
        "explanation": "比喻违反事物的发展规律，急于求成，反而坏事。也作“揠苗助长”。"
    },
    {
        "id": "id_16_越俎代庖",
        "groupIndex": 16,
        "groupTitle": "错误做法 （寓言故事）",
        "subGroup": "错误做法",
        "word": "越俎代庖",
        "explanation": "越：超过。俎：古代盛牛羊等祭品的器具。庖：厨师。比喻处理超过自己职权范围的事情。"
    },
    {
        "id": "id_16_削足适履",
        "groupIndex": 16,
        "groupTitle": "错误做法 （寓言故事）",
        "subGroup": "错误做法",
        "word": "削足适履",
        "explanation": "履：鞋。鞋小脚大，把脚削去一块来凑合鞋的大小。比喻不合理地迁就凑合或不顾具体条件，生搬硬套。"
    },
    {
        "id": "id_16_闭门造车",
        "groupIndex": 16,
        "groupTitle": "错误做法 （寓言故事）",
        "subGroup": "错误做法",
        "word": "闭门造车",
        "explanation": "关起门来造车子。比喻不管客观情况如何，只凭主观愿望办事。（多形容不开放、自我封闭）",
        "examTip": "多形容不开放、自我封闭"
    },
    {
        "id": "id_16_刻舟求剑",
        "groupIndex": 16,
        "groupTitle": "错误做法 （寓言故事）",
        "subGroup": "错误做法",
        "word": "刻舟求剑",
        "explanation": "求：寻找。比喻拘泥、不变通，不懂得根据实际情况处理问题。也比喻徒劳无功，达不到目的。"
    },
    {
        "id": "id_16_守株待兔",
        "groupIndex": 16,
        "groupTitle": "错误做法 （寓言故事）",
        "subGroup": "错误做法",
        "word": "守株待兔",
        "explanation": "株：树桩子。比喻心存侥幸，不劳而获。也比喻死守狭隘经验，不知变通。"
    },
    {
        "id": "id_16_掩耳盗铃",
        "groupIndex": 16,
        "groupTitle": "错误做法 （寓言故事）",
        "subGroup": "错误做法",
        "word": "掩耳盗铃",
        "explanation": "掩：掩盖，遮盖。比喻自欺欺人。同“掩耳偷铃”。"
    },
    {
        "id": "id_16_邯郸学步",
        "groupIndex": 16,
        "groupTitle": "错误做法 （寓言故事）",
        "subGroup": "错误做法",
        "word": "邯郸学步",
        "explanation": "比喻一味地模仿别人，不仅没学到本事，反而把原来的本事也丢了。"
    },
    {
        "id": "id_16_东施效颦",
        "groupIndex": 16,
        "groupTitle": "错误做法 （寓言故事）",
        "subGroup": "错误做法",
        "word": "东施效颦",
        "explanation": "比喻盲目地胡乱模仿，效果适得其反。"
    },
    {
        "id": "id_16_与虎谋皮",
        "groupIndex": 16,
        "groupTitle": "错误做法 （寓言故事）",
        "subGroup": "错误做法",
        "word": "与虎谋皮",
        "explanation": "跟老虎商量取下它的皮来，比喻跟坏人商量要其牺牲自己的利益，是绝对办不到的。"
    },
    {
        "id": "id_17_潜移默化",
        "groupIndex": 17,
        "groupTitle": "教育、影响、批评",
        "subGroup": "影响感化",
        "word": "潜移默化",
        "explanation": "潜：暗中。默：毫无声息。指受到外来影响而在不知不觉中发生变化（侧重长时间）",
        "examTip": "侧重长时间"
    },
    {
        "id": "id_17_耳濡目染",
        "groupIndex": 17,
        "groupTitle": "教育、影响、批评",
        "subGroup": "影响感化",
        "word": "耳濡目染",
        "explanation": "濡：沾染。因经常听到看到而不知不觉受到影响。同“耳染目濡”“目染耳濡” “目濡耳染”。（侧重身处某种外在环境中）",
        "examTip": "侧重身处某种外在环境中"
    },
    {
        "id": "id_17_如沐春风",
        "groupIndex": 17,
        "groupTitle": "教育、影响、批评",
        "subGroup": "影响感化",
        "word": "如沐春风",
        "explanation": "通常用来形容人感到非常舒适和愉悦。它的意思是像沐浴在春风里一样，感受到舒适的感觉。"
    },
    {
        "id": "id_17_润物无声",
        "groupIndex": 17,
        "groupTitle": "教育、影响、批评",
        "subGroup": "影响感化",
        "word": "润物无声",
        "explanation": "指有大胸怀者，做了贡献而不张扬，默默奉献。（也指文化教育等对人的潜移默化的影响）"
    },
    {
        "id": "id_17_成风化人",
        "groupIndex": 17,
        "groupTitle": "教育、影响、批评",
        "subGroup": "影响感化",
        "word": "成风化人",
        "explanation": "成风，倡树一种社会风气。化人，感染人、影响人、教育人。通过倡导树立一种社会风气来影响、教育感化社会大众。"
    },
    {
        "id": "id_17_耳提面命",
        "groupIndex": 17,
        "groupTitle": "教育、影响、批评",
        "subGroup": "教育和批评",
        "word": "耳提面命",
        "explanation": "“耳提”，提着耳朵叮嘱；“面命”，当面指教，形容教诲殷切。多指（长辈对晚辈、上级对下级）恳切地教导。"
    },
    {
        "id": "id_17_苦口婆心",
        "groupIndex": 17,
        "groupTitle": "教育、影响、批评",
        "subGroup": "教育和批评",
        "word": "苦口婆心",
        "explanation": "用来形容一个人善意且耐心地反复劝导他人。"
    },
    {
        "id": "id_17_循循善诱",
        "groupIndex": 17,
        "groupTitle": "教育、影响、批评",
        "subGroup": "教育和批评",
        "word": "循循善诱",
        "explanation": "循循：有次序的样子。诱：引导。指善于有步骤地引导别人。多形容教育得法。"
    },
    {
        "id": "id_17_诲人不倦",
        "groupIndex": 17,
        "groupTitle": "教育、影响、批评",
        "subGroup": "教育和批评",
        "word": "诲人不倦",
        "explanation": "诲：教诲，教导。教导人时很有耐心而不知疲倦。"
    },
    {
        "id": "id_17_春风化雨",
        "groupIndex": 17,
        "groupTitle": "教育、影响、批评",
        "subGroup": "教育和批评",
        "word": "春风化雨",
        "explanation": "宜于万物生长的和风，适时的雨。后用来比喻良好的教育。多用来称颂师长对学生及晚辈潜移默化的教诲。（也可用来形容文化或教育等对人的影响）",
        "examTip": "也可用来形容文化或教育等对人的影响"
    },
    {
        "id": "id_17_和风细雨",
        "groupIndex": 17,
        "groupTitle": "教育、影响、批评",
        "subGroup": "教育和批评",
        "word": "和风细雨",
        "explanation": "比喻耐心地和颜悦色地批评或劝说。"
    },
    {
        "id": "id_17_醍醐灌顶",
        "groupIndex": 17,
        "groupTitle": "教育、影响、批评",
        "subGroup": "醒悟、感悟",
        "word": "醍醐灌顶",
        "explanation": "比喻给人灌输智慧，使人从迷惑中醒悟或彻底觉悟。也比喻舒适畅快。"
    },
    {
        "id": "id_17_振聋发聩",
        "groupIndex": 17,
        "groupTitle": "教育、影响、批评",
        "subGroup": "醒悟、感悟",
        "word": "振聋发聩",
        "explanation": "比喻唤醒糊涂麻木之人。"
    },
    {
        "id": "id_18_条分缕析",
        "groupIndex": 18,
        "groupTitle": "正确做法",
        "subGroup": "分析问题",
        "word": "条分缕析",
        "explanation": "缕：线。一条条分析。形容分析得有条理，很细致。"
    },
    {
        "id": "id_18_抽丝剥茧",
        "groupIndex": 18,
        "groupTitle": "正确做法",
        "subGroup": "分析问题",
        "word": "抽丝剥茧",
        "explanation": "丝得一根一根地抽，茧得一层一层地剥；形容分析事物极为细致，而且一步一步很有层次。"
    },
    {
        "id": "id_18_深入浅出",
        "groupIndex": 18,
        "groupTitle": "正确做法",
        "subGroup": "分析问题",
        "word": "深入浅出",
        "explanation": "指讲话或文章的内容深刻，语言文字却浅显易懂。"
    },
    {
        "id": "id_18_纲举目张",
        "groupIndex": 18,
        "groupTitle": "正确做法",
        "subGroup": "抓住问题关键",
        "word": "纲举目张",
        "explanation": "指提起大网的总绳一撒，所有的网眼就都张开。比喻抓住事物的主要环节，就可带动一切。"
    },
    {
        "id": "id_18_提纲挈领",
        "groupIndex": 18,
        "groupTitle": "正确做法",
        "subGroup": "抓住问题关键",
        "word": "提纲挈领",
        "explanation": "抓住事物的关键部分或者核心要点，然后用简洁明了的方式进行概述或表达。"
    },
    {
        "id": "id_18_以一持万",
        "groupIndex": 18,
        "groupTitle": "正确做法",
        "subGroup": "抓住问题关键",
        "word": "以一持万",
        "explanation": "用来形容抓住了关键的环节或因素，从而能够控制和影响整个局面。它强调的是在处理问题时识别并把握住核心部分的重要性，以此来驾驭复杂的情况或者广泛的领域。"
    },
    {
        "id": "id_18_博采众长",
        "groupIndex": 18,
        "groupTitle": "正确做法",
        "subGroup": "向他人学习",
        "word": "博采众长",
        "explanation": "博采：广泛搜集采纳。从多方面吸取各家的长处。"
    },
    {
        "id": "id_18_见贤思齐",
        "groupIndex": 18,
        "groupTitle": "正确做法",
        "subGroup": "向他人学习",
        "word": "见贤思齐",
        "explanation": "指见到有才德的人就想着与他齐平。"
    },
    {
        "id": "id_18_量力而行",
        "groupIndex": 18,
        "groupTitle": "正确做法",
        "subGroup": "踏实的做法",
        "word": "量力而行",
        "explanation": "指根据自身的实际能力和条件来决定行动的范围，做事不要超过自己的能力范围，以免出现意外问题。"
    },
    {
        "id": "id_18_厚积薄发",
        "groupIndex": 18,
        "groupTitle": "正确做法",
        "subGroup": "踏实的做法",
        "word": "厚积薄发",
        "explanation": "厚积：充分积累。薄发：少量地慢慢地释放。形容积累丰富的学问而不轻易表现出来。"
    },
    {
        "id": "id_18_当仁不让",
        "groupIndex": 18,
        "groupTitle": "正确做法",
        "subGroup": "勇于承担责任义务",
        "word": "当仁不让",
        "explanation": "当：面对。仁：符合道义的事。后指遇到应该做的事，勇于承当，不推诿。（侧重情理上）",
        "examTip": "侧重情理上"
    },
    {
        "id": "id_18_义不容辞",
        "groupIndex": 18,
        "groupTitle": "正确做法",
        "subGroup": "勇于承担责任义务",
        "word": "义不容辞",
        "explanation": "义：道义。辞：推辞。道义上不容许推辞。指理应接受。（侧重良心、道义上）",
        "examTip": "侧重良心、道义上"
    },
    {
        "id": "id_18_责无旁贷",
        "groupIndex": 18,
        "groupTitle": "正确做法",
        "subGroup": "勇于承担责任义务",
        "word": "责无旁贷",
        "explanation": "责：责任。贷：推卸。指自己应尽的责任，不能推给别人。（侧重责任、职责上）",
        "examTip": "侧重责任、职责上"
    },
    {
        "id": "id_19_如履薄冰",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "工作谨慎 认真",
        "word": "如履薄冰",
        "explanation": "履：踩，走过。形容战战兢兢、小心谨慎的样子。"
    },
    {
        "id": "id_19_兢兢业业",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "工作谨慎 认真",
        "word": "兢兢业业",
        "explanation": "原形容畏惧的样子。后多用来形容小心谨慎、不敢懈怠的样子。"
    },
    {
        "id": "id_19_殚精竭虑",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "尽心钻研 学习",
        "word": "殚精竭虑",
        "explanation": "殚：竭尽。用尽精力和心思。"
    },
    {
        "id": "id_19_呕心沥血",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "尽心钻研 学习",
        "word": "呕心沥血",
        "explanation": "呕：吐。沥：滴。形容费尽心思。"
    },
    {
        "id": "id_19_苦心孤诣",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "尽心钻研 学习",
        "word": "苦心孤诣",
        "explanation": "苦心：用尽心思。诣：（学业、技能等）所达到的程度。孤诣：别人达不到的程度。指尽心竭力钻研，达到了别人所达不到的地步。也指为了达到目的而费尽心思。"
    },
    {
        "id": "id_19_废寝忘食",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "尽心钻研 学习",
        "word": "废寝忘食",
        "explanation": "顾不上睡觉，忘记了吃饭。形容对某事专心致志。"
    },
    {
        "id": "id_19_皓首穷经",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "尽心钻研 学习",
        "word": "皓首穷经",
        "explanation": "皓：白。穷经：彻底钻研经书。钻研经籍直到人老头白。也作“白首穷经”。（也可形容长期钻研）",
        "examTip": "也可形容长期钻研"
    },
    {
        "id": "id_19_心无旁骛",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "尽心钻研 学习",
        "word": "心无旁骛",
        "explanation": "旁：另外的。骛：追求。心思没有另外的追求，形容心思集中，专心致志。"
    },
    {
        "id": "id_19_乐此不疲",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "尽心钻研 学习",
        "word": "乐此不疲",
        "explanation": "因酷爱干某事而不感觉厌烦。形容对某事特别爱好而沉浸其中。"
    },
    {
        "id": "id_19_挖空心思",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "尽心钻研 学习",
        "word": "挖空心思",
        "explanation": "想方设法，费尽心机。（多含贬义）",
        "examTip": "多含贬义",
        "tone": "贬义"
    },
    {
        "id": "id_19_夜以继日",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "抓紧时间、勤奋",
        "word": "夜以继日",
        "explanation": "日夜不停地做某事。多形容十分勤奋、勤恳、忙碌。"
    },
    {
        "id": "id_19_焚膏继晷",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "抓紧时间、勤奋",
        "word": "焚膏继晷",
        "explanation": "焚：点燃。膏：灯油或蜡烛。继：接续。晷：日影、日光。点燃灯烛来接替日光照明，形容夜以继日地用功读书或努力工作。"
    },
    {
        "id": "id_19_夙兴夜寐",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "抓紧时间、勤奋",
        "word": "夙兴夜寐",
        "explanation": "夙：早。兴：起来。寐：睡觉。早起晚睡，形容勤奋辛劳。"
    },
    {
        "id": "id_19_目不窥园",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "抓紧时间、勤奋",
        "word": "目不窥园",
        "explanation": "窥：看。形容学习专心致志，十分刻苦。"
    },
    {
        "id": "id_19_风餐露宿",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "辛苦奔波",
        "word": "风餐露宿",
        "explanation": "在风中吃饭，在露天住宿。形容旅途中的辛苦劳累。"
    },
    {
        "id": "id_19_筚路蓝缕",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "辛苦奔波",
        "word": "筚路蓝缕",
        "explanation": "筚路：柴车。蓝缕：又旧又破的衣服。意思是驾着柴车穿着破旧衣服去开辟山林。现用来形容创业的艰难与辛苦。（也可形容事情发展的初期阶段）",
        "examTip": "也可形容事情发展的初期阶段"
    },
    {
        "id": "id_19_披星戴月",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "辛苦奔波",
        "word": "披星戴月",
        "explanation": "身披星光，头顶月色。形容早出晚归或连夜赶路。"
    },
    {
        "id": "id_19_栉风沐雨",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "辛苦奔波",
        "word": "栉风沐雨",
        "explanation": "栉：梳头。沐：洗头。形容人辛苦地四处奔波。"
    },
    {
        "id": "id_19_摩顶放踵",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "辛苦奔波",
        "word": "摩顶放踵",
        "explanation": "从头顶到脚跟都擦伤了。形容不辞劳苦，不顾身体。"
    },
    {
        "id": "id_19_胼手胝足",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "辛苦奔波",
        "word": "胼手胝足",
        "explanation": "手脚生茧。形容劳动十分辛勤。"
    },
    {
        "id": "id_19_孜孜不倦",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "勤勉不懈怠",
        "word": "孜孜不倦",
        "explanation": "孜孜：勤奋的样子。形容勤奋、不知疲倦。"
    },
    {
        "id": "id_19_孜孜以求",
        "groupIndex": 19,
        "groupTitle": "工作、学习状态",
        "subGroup": "勤勉不懈怠",
        "word": "孜孜以求",
        "explanation": "孜孜：勤勉的样子。不知疲倦地探求。"
    },
    {
        "id": "id_20_过犹不及",
        "groupIndex": 20,
        "groupTitle": "错误做法",
        "subGroup": "不能这样做",
        "word": "过犹不及",
        "explanation": "过：过分。不及：不够。事情做得过了头，就跟做得不够一样，都不合适。"
    },
    {
        "id": "id_20_矫枉过正",
        "groupIndex": 20,
        "groupTitle": "错误做法",
        "subGroup": "不能这样做",
        "word": "矫枉过正",
        "explanation": "矫枉：矫正弯曲。指纠正偏失错误，超过了应有的限度。"
    },
    {
        "id": "id_20_于事无补",
        "groupIndex": 20,
        "groupTitle": "错误做法",
        "subGroup": "不能这样做",
        "word": "于事无补",
        "explanation": "指某种言行对于解决问题没有帮助。"
    },
    {
        "id": "id_20_作茧自缚",
        "groupIndex": 20,
        "groupTitle": "错误做法",
        "subGroup": "不能这样做",
        "word": "作茧自缚",
        "explanation": "蚕吐丝作茧，把自己包在里面。比喻自己束缚了自己或使自己陷入困境。"
    },
    {
        "id": "id_20_扬汤止沸",
        "groupIndex": 20,
        "groupTitle": "错误做法",
        "subGroup": "不能这样做",
        "word": "扬汤止沸",
        "explanation": "把开水从锅中舀出来，再倒回去，以阻止锅中的水沸腾。比喻不能解决根本问题的做法。"
    },
    {
        "id": "id_20_隔靴搔痒",
        "groupIndex": 20,
        "groupTitle": "错误做法",
        "subGroup": "不能这样做",
        "word": "隔靴搔痒",
        "explanation": "比喻说话、做事、写文章不中肯，没有抓住关键。"
    },
    {
        "id": "id_20_临渊羡鱼",
        "groupIndex": 20,
        "groupTitle": "错误做法",
        "subGroup": "不能这样做",
        "word": "临渊羡鱼",
        "explanation": "比喻有欲望想得到某种东西，但却没有实际行动。"
    },
    {
        "id": "id_20_有恃无恐",
        "groupIndex": 20,
        "groupTitle": "错误做法",
        "subGroup": "不能这样做",
        "word": "有恃无恐",
        "explanation": "因有所依仗而毫不害怕。"
    },
    {
        "id": "id_20_堂而皇之",
        "groupIndex": 20,
        "groupTitle": "错误做法",
        "subGroup": "不能这样做",
        "word": "堂而皇之",
        "explanation": "形容公然而毫不掩饰（多含贬义），强调表面上的正当性或气势宏大，可能隐含虚伪或掩饰。",
        "examTip": "多含贬义",
        "tone": "贬义"
    },
    {
        "id": "id_20_明目张胆",
        "groupIndex": 20,
        "groupTitle": "错误做法",
        "subGroup": "不能这样做",
        "word": "明目张胆",
        "explanation": "强调公开、毫无顾忌地做坏事，带有明显的贬义。"
    },
    {
        "id": "id_21_画地为牢",
        "groupIndex": 21,
        "groupTitle": "某些国家的错误做法",
        "subGroup": "不能这样做",
        "word": "画地为牢",
        "explanation": "牢：牢狱。在地上画个圈儿，作为牢狱。比喻局限在小圈子里活动。"
    },
    {
        "id": "id_21_以邻为壑",
        "groupIndex": 21,
        "groupTitle": "某些国家的错误做法",
        "subGroup": "不能这样做",
        "word": "以邻为壑",
        "explanation": "壑：深沟。意为把邻国当成排洪水的沟壑。后用来比喻把困难、灾祸推给别人。（多宏观语境，国家、城市、地区等）",
        "examTip": "多宏观语境，国家、城市、地区等",
        "extraGroups": [
            24
        ]
    },
    {
        "id": "id_21_穿凿附会",
        "groupIndex": 21,
        "groupTitle": "某些国家的错误做法",
        "subGroup": "不能这样做",
        "word": "穿凿附会",
        "explanation": "把讲不通的或不相干的道理、事情硬扯在一起进行解释。"
    },
    {
        "id": "id_21_亦步亦趋",
        "groupIndex": 21,
        "groupTitle": "某些国家的错误做法",
        "subGroup": "不能这样做",
        "word": "亦步亦趋",
        "explanation": "步：走。趋：快走。比喻因缺乏主见，任何事都模仿、追随他人。（侧重行动）",
        "examTip": "侧重行动"
    },
    {
        "id": "id_21_唯利是图",
        "groupIndex": 21,
        "groupTitle": "某些国家的错误做法",
        "subGroup": "不能这样做",
        "word": "唯利是图",
        "explanation": "唯：只有。图：图谋，追求。只要有利可图，什么事都干。"
    },
    {
        "id": "id_21_隔岸观火",
        "groupIndex": 21,
        "groupTitle": "某些国家的错误做法",
        "subGroup": "旁观、得利",
        "word": "隔岸观火",
        "explanation": "指站在对岸观望火灾。用来比喻对别人的急难不加救助，而采取看热闹的态度。"
    },
    {
        "id": "id_21_置身事外",
        "groupIndex": 21,
        "groupTitle": "某些国家的错误做法",
        "subGroup": "旁观、得利",
        "word": "置身事外",
        "explanation": "置：安放。把自己放在事情之外。形容毫不关心。"
    },
    {
        "id": "id_21_袖手旁观",
        "groupIndex": 21,
        "groupTitle": "某些国家的错误做法",
        "subGroup": "旁观、得利",
        "word": "袖手旁观",
        "explanation": "袖手：把手揣在袖子里。比喻置身事外，既不过问，也不协助别人。（侧重从旁边看）",
        "examTip": "侧重从旁边看"
    },
    {
        "id": "id_21_作壁上观",
        "groupIndex": 21,
        "groupTitle": "某些国家的错误做法",
        "subGroup": "旁观、得利",
        "word": "作壁上观",
        "explanation": "原指双方交战，自己站在壁垒上旁观。后多比喻站在一旁看着，不动手帮助。"
    },
    {
        "id": "id_21_坐收渔利",
        "groupIndex": 21,
        "groupTitle": "某些国家的错误做法",
        "subGroup": "旁观、得利",
        "word": "坐收渔利",
        "explanation": "比喻利用别人的矛盾而从中获利。"
    },
    {
        "id": "id_21_坐享其成",
        "groupIndex": 21,
        "groupTitle": "某些国家的错误做法",
        "subGroup": "旁观、得利",
        "word": "坐享其成",
        "explanation": "意思为自己不出力而享受别人取得的成果。"
    },
    {
        "id": "id_21_竭泽而渔",
        "groupIndex": 21,
        "groupTitle": "某些国家的错误做法",
        "subGroup": "过度开发",
        "word": "竭泽而渔",
        "explanation": "排尽湖中或池中的水捕鱼。比喻取利只顾眼前，不作长远打算。"
    },
    {
        "id": "id_21_杀鸡取卵",
        "groupIndex": 21,
        "groupTitle": "某些国家的错误做法",
        "subGroup": "过度开发",
        "word": "杀鸡取卵",
        "explanation": "卵：蛋。为了要得到蛋，不惜把鸡杀了。比喻贪图眼前微小的好处而损害长远的利益。"
    },
    {
        "id": "id_21_寅吃卯粮",
        "groupIndex": 21,
        "groupTitle": "某些国家的错误做法",
        "subGroup": "过度开发",
        "word": "寅吃卯粮",
        "explanation": "寅年吃了卯年的粮食。比喻经济困难，入不敷出。（侧重由于有困难而提前预支）",
        "examTip": "侧重由于有困难而提前预支"
    },
    {
        "id": "id_21_饮鸩止渴",
        "groupIndex": 21,
        "groupTitle": "某些国家的错误做法",
        "subGroup": "过度开发",
        "word": "饮鸩止渴",
        "explanation": "鸩：毒酒。比喻用有害的方法解决面临的困难，而不顾后果。"
    },
    {
        "id": "id_21_急功近利",
        "groupIndex": 21,
        "groupTitle": "某些国家的错误做法",
        "subGroup": "过度开发",
        "word": "急功近利",
        "explanation": "功：成功。近：眼前的。急于求成，贪图眼前的成效和利益。"
    },
    {
        "id": "id_22_颠沛流离",
        "groupIndex": 22,
        "groupTitle": "国家安定与动荡",
        "subGroup": "生活不如意",
        "word": "颠沛流离",
        "explanation": "颠沛：跌倒，比喻困顿，受挫折。流离：流转离散。形容生活困苦，流落异乡，无安身之所。（可指人，也可指物）",
        "examTip": "可指人，也可指物"
    },
    {
        "id": "id_22_流离失所",
        "groupIndex": 22,
        "groupTitle": "国家安定与动荡",
        "subGroup": "生活不如意",
        "word": "流离失所",
        "explanation": "失所：失去安身之处。形容到处流浪，没有安身的地方。（多指因灾荒、战乱等导致的失去居所）"
    },
    {
        "id": "id_22_背井离乡",
        "groupIndex": 22,
        "groupTitle": "国家安定与动荡",
        "subGroup": "生活不如意",
        "word": "背井离乡",
        "explanation": "背：离开。井：家宅。指被迫离开家乡，到外地求生。（也指主动离开家乡，到外地生活/工作）"
    },
    {
        "id": "id_22_安居乐业",
        "groupIndex": 22,
        "groupTitle": "国家安定与动荡",
        "subGroup": "社会安定",
        "word": "安居乐业",
        "explanation": "安：安定。乐：喜爱，愉快。业：职业。指安定愉快地生活和劳动。"
    },
    {
        "id": "id_22_海晏河清",
        "groupIndex": 22,
        "groupTitle": "国家安定与动荡",
        "subGroup": "社会安定",
        "word": "海晏河清",
        "explanation": "晏：平静。黄河水清了，大海没有浪了。比喻天下太平。"
    },
    {
        "id": "id_22_安土重迁",
        "groupIndex": 22,
        "groupTitle": "国家安定与动荡",
        "subGroup": "社会安定",
        "word": "安土重迁",
        "explanation": "土：乡土。重：看得重，不轻易。安于本乡本土，不愿轻易迁移。"
    },
    {
        "id": "id_22_国泰民安",
        "groupIndex": 22,
        "groupTitle": "国家安定与动荡",
        "subGroup": "社会安定",
        "word": "国泰民安",
        "explanation": "泰：太平。国家太平，人民生活安定。形容社会安定，人民生活幸福。"
    },
    {
        "id": "id_23_立竿见影",
        "groupIndex": 23,
        "groupTitle": "政策措施的评价",
        "subGroup": "有效果",
        "word": "立竿见影",
        "explanation": "在阳光下竖起竹竿，立刻就能看到它的影子。比喻效果显著迅速。"
    },
    {
        "id": "id_23_一劳永逸",
        "groupIndex": 23,
        "groupTitle": "政策措施的评价",
        "subGroup": "有效果",
        "word": "一劳永逸",
        "explanation": "逸：安逸。指辛苦一次把事情办好，以后就不用费力了。"
    },
    {
        "id": "id_23_行之有效",
        "groupIndex": 23,
        "groupTitle": "政策措施的评价",
        "subGroup": "有效果",
        "word": "行之有效",
        "explanation": "之：代词，它，指办法、措施等。效：成效，效果。实行起来有成效。指某种方法或措施已经实行过，证明很有效用。"
    },
    {
        "id": "id_23_一蹴而就",
        "groupIndex": 23,
        "groupTitle": "政策措施的评价",
        "subGroup": "有效果",
        "word": "一蹴而就",
        "explanation": "蹴：踏。就：成功。踏一步就可以获得成功，比喻事情很容易做。（多用于否定句中）",
        "examTip": "多用于否定句中"
    },
    {
        "id": "id_23_迎刃而解",
        "groupIndex": 23,
        "groupTitle": "政策措施的评价",
        "subGroup": "解决问题",
        "word": "迎刃而解",
        "explanation": "比喻主要问题解决了，其他的问题就很容易解决。"
    },
    {
        "id": "id_23_事半功倍",
        "groupIndex": 23,
        "groupTitle": "政策措施的评价",
        "subGroup": "解决问题",
        "word": "事半功倍",
        "explanation": "事：所要做的事情，指措施。功：功效。形容费力小，收效大。"
    },
    {
        "id": "id_23_釜底抽薪",
        "groupIndex": 23,
        "groupTitle": "政策措施的评价",
        "subGroup": "解决问题",
        "word": "釜底抽薪",
        "explanation": "釜：锅。薪：柴。从锅底下抽出柴火。比喻从根本上解决问题。"
    },
    {
        "id": "id_23_标本兼治",
        "groupIndex": 23,
        "groupTitle": "政策措施的评价",
        "subGroup": "解决问题",
        "word": "标本兼治",
        "explanation": "标本：事物的枝节和根本。从枝节和根本方面都得到治理。"
    },
    {
        "id": "id_24_休戚与共",
        "groupIndex": 24,
        "groupTitle": "国际国内 关系",
        "subGroup": "同呼吸 共命运",
        "word": "休戚与共",
        "explanation": "休：欢乐，吉庆。戚：忧愁，悲哀。指忧喜祸福彼此共同承担。形容关系密切同甘共苦。"
    },
    {
        "id": "id_24_同舟共济",
        "groupIndex": 24,
        "groupTitle": "国际国内 关系",
        "subGroup": "融洽和谐",
        "word": "同舟共济",
        "explanation": "济：渡过。同乘一条船过河。比喻齐心协力渡过困难。"
    },
    {
        "id": "id_24_同心同德",
        "groupIndex": 24,
        "groupTitle": "国际国内 关系",
        "subGroup": "融洽和谐",
        "word": "同心同德",
        "explanation": "思想统一，信念一致。形容大家团结一条心。"
    },
    {
        "id": "id_24_和衷共济",
        "groupIndex": 24,
        "groupTitle": "国际国内 关系",
        "subGroup": "融洽和谐",
        "word": "和衷共济",
        "explanation": "衷：内心。和衷：指同心。大家同心渡过江河。比喻同心协力，渡过难关。现也可比喻齐心协力。"
    },
    {
        "id": "id_24_水乳交融",
        "groupIndex": 24,
        "groupTitle": "国际国内 关系",
        "subGroup": "融洽和谐",
        "word": "水乳交融",
        "explanation": "水和乳汁融合在一起。比喻意气相投、感情融洽。（侧重融合）",
        "examTip": "侧重融合"
    },
    {
        "id": "id_24_相濡以沫",
        "groupIndex": 24,
        "groupTitle": "国际国内 关系",
        "subGroup": "融洽和谐",
        "word": "相濡以沫",
        "explanation": "濡：沾湿，浸润。沫：唾沫。意为泉水干涸，鱼用唾沫相互湿润。后比喻在困境中用微薄的力量相互帮助。"
    },
    {
        "id": "id_24_守望相助",
        "groupIndex": 24,
        "groupTitle": "国际国内 关系",
        "subGroup": "和邻居的 关系",
        "word": "守望相助",
        "explanation": "守：防守。望：瞭望。指彼此关照，互相帮助。"
    },
    {
        "id": "id_24_一衣带水",
        "groupIndex": 24,
        "groupTitle": "国际国内 关系",
        "subGroup": "和邻居的 关系",
        "word": "一衣带水",
        "explanation": "原形容像一条衣带那样狭窄的河流。现比喻仅隔一水，极其邻近。"
    },
    {
        "id": "id_24_唇齿相依",
        "groupIndex": 24,
        "groupTitle": "国际国内 关系",
        "subGroup": "和邻居的 关系",
        "word": "唇齿相依",
        "explanation": "嘴唇与牙齿互相依存。比喻关系极为密切。"
    },
    {
        "id": "id_24_波诡云谲",
        "groupIndex": 24,
        "groupTitle": "国际国内 关系",
        "subGroup": "世界局势",
        "word": "波诡云谲",
        "explanation": "好像云彩和水波那样，形态不可捉摸。"
    },
    {
        "id": "id_24_风云变幻",
        "groupIndex": 24,
        "groupTitle": "国际国内 关系",
        "subGroup": "世界局势",
        "word": "风云变幻",
        "explanation": "风、云：风和云，比喻变幻动荡的局势。变幻：变化不定。像风和云那样变化莫测。比喻局势多变或情况复杂。"
    },
    {
        "id": "id_24_纵横捭阖",
        "groupIndex": 24,
        "groupTitle": "国际国内 关系",
        "subGroup": "世界局势",
        "word": "纵横捭阖",
        "explanation": "纵横：用游说来联合。捭阖：开合。指在政治、外交上运用手段进行联合或分化。"
    },
    {
        "id": "id_24_沆瀣一气",
        "groupIndex": 24,
        "groupTitle": "国际国内 关系",
        "subGroup": "坏人坏事",
        "word": "沆瀣一气",
        "explanation": "泛指臭味相投的人结合在一起。"
    },
    {
        "id": "id_24_同流合污",
        "groupIndex": 24,
        "groupTitle": "国际国内 关系",
        "subGroup": "坏人坏事",
        "word": "同流合污",
        "explanation": "原指言行与不良的习俗、世道相合。后指跟坏人一起干坏事。"
    },
    {
        "id": "id_25_因地制宜",
        "groupIndex": 25,
        "groupTitle": "政府 优秀做法",
        "subGroup": "有针对性",
        "word": "因地制宜",
        "explanation": "根据不同地方的基本情况，制定相应的办法。"
    },
    {
        "id": "id_25_量体裁衣",
        "groupIndex": 25,
        "groupTitle": "政府 优秀做法",
        "subGroup": "有针对性",
        "word": "量体裁衣",
        "explanation": "按身材裁剪衣服。也比喻按实际情况办事。"
    },
    {
        "id": "id_25_对症下药",
        "groupIndex": 25,
        "groupTitle": "政府 优秀做法",
        "subGroup": "有针对性",
        "word": "对症下药",
        "explanation": "医生针对病症开方用药。比喻针对问题所在确定解决方法。"
    },
    {
        "id": "id_25_有的放矢",
        "groupIndex": 25,
        "groupTitle": "政府 优秀做法",
        "subGroup": "有针对性",
        "word": "有的放矢",
        "explanation": "的：箭靶。矢：箭。对着靶子射箭。比喻目的性强，有针对性。"
    },
    {
        "id": "id_25_因势利导",
        "groupIndex": 25,
        "groupTitle": "政府 优秀做法",
        "subGroup": "发挥职能",
        "word": "因势利导",
        "explanation": "因：顺着。势：趋势。利导：引导。指顺着事物的发展趋势而加以引导。（褒义）",
        "examTip": "褒义",
        "tone": "褒义"
    },
    {
        "id": "id_25_保驾护航",
        "groupIndex": 25,
        "groupTitle": "政府 优秀做法",
        "subGroup": "发挥职能",
        "word": "保驾护航",
        "explanation": "保护某事物能让其正常发展。"
    },
    {
        "id": "id_25_穿针引线",
        "groupIndex": 25,
        "groupTitle": "政府 优秀做法",
        "subGroup": "发挥职能",
        "word": "穿针引线",
        "explanation": "使线的一头通过针眼。比喻从中联系、拉拢。"
    },
    {
        "id": "id_25_广开言路",
        "groupIndex": 25,
        "groupTitle": "政府 优秀做法",
        "subGroup": "正确做法",
        "word": "广开言路",
        "explanation": "广：扩大。言路：进言的道路。指尽量给下面创造发表意见的条件。"
    },
    {
        "id": "id_25_集思广益",
        "groupIndex": 25,
        "groupTitle": "政府 优秀做法",
        "subGroup": "正确做法",
        "word": "集思广益",
        "explanation": "集：集中。思：想法，智慧。广：扩大。益：益处，效果。指集中众人的智慧，可以收到更好的效果。"
    },
    {
        "id": "id_25_正本清源",
        "groupIndex": 25,
        "groupTitle": "政府 优秀做法",
        "subGroup": "正确做法",
        "word": "正本清源",
        "explanation": "正本：从根本上整顿。清源：从源头上清理。从根本上整顿，从源头上清理。比喻从根本上加以整顿清理。"
    },
    {
        "id": "id_26_降本增效",
        "groupIndex": 26,
        "groupTitle": "合理规划",
        "subGroup": "节约成本",
        "word": "降本增效",
        "explanation": "在企业管理中通过一系列措施来实现成本的降低和效益的增加。"
    },
    {
        "id": "id_26_精打细算",
        "groupIndex": 26,
        "groupTitle": "合理规划",
        "subGroup": "节约成本",
        "word": "精打细算",
        "explanation": "精密地计划，详细地计算。指在使用人力、物力时计算得很精细。"
    },
    {
        "id": "id_26_细水长流",
        "groupIndex": 26,
        "groupTitle": "合理规划",
        "subGroup": "节约成本",
        "word": "细水长流",
        "explanation": "比喻节约使用财物，使经常不缺用。也比喻一点一滴不间断地做某件事，精细安排，长远打算。"
    },
    {
        "id": "id_26_量入为出",
        "groupIndex": 26,
        "groupTitle": "合理规划",
        "subGroup": "节约成本",
        "word": "量入为出",
        "explanation": "入：收入。根据收入的情况来安排支出。"
    },
    {
        "id": "id_27_触手可及",
        "groupIndex": 27,
        "groupTitle": "成功与失败",
        "subGroup": "轻松成功",
        "word": "触手可及",
        "explanation": "伸手便可接触到。形容距离很近。"
    },
    {
        "id": "id_27_唾手可得",
        "groupIndex": 27,
        "groupTitle": "成功与失败",
        "subGroup": "轻松成功",
        "word": "唾手可得",
        "explanation": "唾手：往手上吐唾沫。比喻极容易得到。"
    },
    {
        "id": "id_27_手到擒来",
        "groupIndex": 27,
        "groupTitle": "成功与失败",
        "subGroup": "轻松成功",
        "word": "手到擒来",
        "explanation": "擒：捉拿。一出手就把人捉住。形容做事毫不费力或很有把握。"
    },
    {
        "id": "id_27_信手拈来",
        "groupIndex": 27,
        "groupTitle": "成功与失败",
        "subGroup": "轻松成功",
        "word": "信手拈来",
        "explanation": "信手：随手。拈：用两三个手指头捏东西。随手拿来，多指写文章时能自由纯熟地选用词语或应用典故、素材，用不着怎么思考。（多用于引用资料、数据、典故等）（也可形容做事不费力）",
        "examTip": "多用于引用资料、数据、典故等 · 也可形容做事不费力"
    },
    {
        "id": "id_27_游刃有余",
        "groupIndex": 27,
        "groupTitle": "成功与失败",
        "subGroup": "轻松成功",
        "word": "游刃有余",
        "explanation": "比喻工作熟练，实际经验很丰富，解决困难问题毫不费事。"
    },
    {
        "id": "id_27_束手无策",
        "groupIndex": 27,
        "groupTitle": "成功与失败",
        "subGroup": "没能成功",
        "word": "束手无策",
        "explanation": "策：办法。手被捆住，无法应对。形容遇到问题没有解决的办法。"
    },
    {
        "id": "id_27_一筹莫展",
        "groupIndex": 27,
        "groupTitle": "成功与失败",
        "subGroup": "没能成功",
        "word": "一筹莫展",
        "explanation": "筹：计策。展：施展。一点计策也施展不出。形容没有一点办法。"
    },
    {
        "id": "id_27_功亏一篑",
        "groupIndex": 27,
        "groupTitle": "成功与失败",
        "subGroup": "没能成功",
        "word": "功亏一篑",
        "explanation": "篑：盛土的筐，指一筐土。后用来比喻做事情只差最后一点而前功尽弃。"
    },
    {
        "id": "id_27_适得其反",
        "groupIndex": 27,
        "groupTitle": "成功与失败",
        "subGroup": "没能成功",
        "word": "适得其反",
        "explanation": "适：恰好。结果与愿望恰好相反。（侧重取得反面结果）",
        "examTip": "侧重取得反面结果"
    },
    {
        "id": "id_27_功败垂成",
        "groupIndex": 27,
        "groupTitle": "成功与失败",
        "subGroup": "没能成功",
        "word": "功败垂成",
        "explanation": "垂：接近，将要。事情在将要成功的时候失败了。含惋惜意。"
    },
    {
        "id": "id_27_失之交臂",
        "groupIndex": 27,
        "groupTitle": "成功与失败",
        "subGroup": "没能成功",
        "word": "失之交臂",
        "explanation": "交臂：胳膊碰胳膊，指擦肩而过。形容当面错过。"
    },
    {
        "id": "id_28_理所当然",
        "groupIndex": 28,
        "groupTitle": "自然会发生",
        "subGroup": "事情发生 合乎情理",
        "word": "理所当然",
        "explanation": "指从道理上讲，应该如此。"
    },
    {
        "id": "id_28_顺理成章",
        "groupIndex": 28,
        "groupTitle": "自然会发生",
        "subGroup": "事情发生 合乎情理",
        "word": "顺理成章",
        "explanation": "比喻随着某种情况的发展而自然产生的结果。"
    },
    {
        "id": "id_28_天经地义",
        "groupIndex": 28,
        "groupTitle": "自然会发生",
        "subGroup": "事情发生 合乎情理",
        "word": "天经地义",
        "explanation": "指天地间理所当然而不能改变的道理。也指理所当然，不容置疑的问题。"
    },
    {
        "id": "id_28_水到渠成",
        "groupIndex": 28,
        "groupTitle": "自然会发生",
        "subGroup": "事情发生 合乎情理",
        "word": "水到渠成",
        "explanation": "当水流到某处时，自然会形成一条水道。比喻当条件成熟时，事情会自然成功，并不需要强求。"
    },
    {
        "id": "id_28_顺其自然",
        "groupIndex": 28,
        "groupTitle": "自然会发生",
        "subGroup": "事情发生 合乎情理",
        "word": "顺其自然",
        "explanation": "顺着事物本来的性质自然发展。"
    },
    {
        "id": "id_29_高屋建瓴",
        "groupIndex": 29,
        "groupTitle": "领导力",
        "subGroup": "眼界高 考虑全",
        "word": "高屋建瓴",
        "explanation": "建：倾倒。瓴：水瓶。从高屋脊上往下倒瓶中的水。形容居高临下，不可阻挡的形势。"
    },
    {
        "id": "id_29_高瞻远瞩",
        "groupIndex": 29,
        "groupTitle": "领导力",
        "subGroup": "眼界高 考虑全",
        "word": "高瞻远瞩",
        "explanation": "瞻：望。瞩：注视。登高望远。形容目光远大。（更宏观）"
    },
    {
        "id": "id_29_深谋远虑",
        "groupIndex": 29,
        "groupTitle": "领导力",
        "subGroup": "眼界高 考虑全",
        "word": "深谋远虑",
        "explanation": "计谋深远，考虑周密。"
    },
    {
        "id": "id_29_审时度势",
        "groupIndex": 29,
        "groupTitle": "领导力",
        "subGroup": "眼界高 考虑全",
        "word": "审时度势",
        "explanation": "审：详查，观察。时：当前情况。度：估计。势：发展趋势。观察时机，估计发展趋势。用来指对形势有洞察力。"
    },
    {
        "id": "id_29_运筹帷幄",
        "groupIndex": 29,
        "groupTitle": "领导力",
        "subGroup": "筹划全面",
        "word": "运筹帷幄",
        "explanation": "筹：谋划。帷幄：古代军队中的帐幕。指在帐幕中谋划计策。后指在后方指挥、筹划。"
    },
    {
        "id": "id_29_统筹兼顾",
        "groupIndex": 29,
        "groupTitle": "领导力",
        "subGroup": "筹划全面",
        "word": "统筹兼顾",
        "explanation": "统一筹划，全面照顾。"
    },
    {
        "id": "id_29_身体力行",
        "groupIndex": 29,
        "groupTitle": "领导力",
        "subGroup": "以身作则",
        "word": "身体力行",
        "explanation": "身：亲身。体：体验。指亲身体验，努力实践。"
    },
    {
        "id": "id_29_亲力亲为",
        "groupIndex": 29,
        "groupTitle": "领导力",
        "subGroup": "以身作则",
        "word": "亲力亲为",
        "explanation": "亲自参与，不由别人来代替。"
    },
    {
        "id": "id_29_克己奉公",
        "groupIndex": 29,
        "groupTitle": "领导力",
        "subGroup": "以身作则",
        "word": "克己奉公",
        "explanation": "克己：约束自己。奉公：以公事为重。克制自己的私心，一心为公。"
    },
    {
        "id": "id_29_以身作则",
        "groupIndex": 29,
        "groupTitle": "领导力",
        "subGroup": "以身作则",
        "word": "以身作则",
        "explanation": "身：自身。则：榜样。自己以行动给大家做出榜样。"
    },
    {
        "id": "id_29_上行下效",
        "groupIndex": 29,
        "groupTitle": "领导力",
        "subGroup": "上下效法（多含贬义）",
        "word": "上行下效",
        "explanation": "行：做。效：效法。指上面的人怎么做，下面的人就跟着怎么干。（多含贬义，指盲目效仿上级的不良做法）",
        "examTip": "多含贬义，不能用于褒扬“以身作则”的正面语境",
        "tone": "贬义"
    },
    {
        "id": "id_29_事必躬亲",
        "groupIndex": 29,
        "groupTitle": "领导力",
        "subGroup": "以身作则",
        "word": "事必躬亲",
        "explanation": "躬亲：亲自做。凡事都一定要自己亲自去做。"
    },
    {
        "id": "id_29_一以贯之",
        "groupIndex": 29,
        "groupTitle": "领导力",
        "subGroup": "始终坚持",
        "word": "一以贯之",
        "explanation": "指做人做事，按照一个道理，从始至终都不会改变。贯：一直，习惯。"
    },
    {
        "id": "id_29_矢志不渝",
        "groupIndex": 29,
        "groupTitle": "领导力",
        "subGroup": "始终坚持",
        "word": "矢志不渝",
        "explanation": "矢：誓。渝：改变。指立下志愿，绝不改变。"
    },
    {
        "id": "id_30_前仆后继",
        "groupIndex": 30,
        "groupTitle": "正义精神 和做法",
        "subGroup": "形容 英勇无畏",
        "word": "前仆后继",
        "explanation": "指前面的人倒下了，后面的人继续跟上去。英勇斗争，不怕牺牲。"
    },
    {
        "id": "id_30_视死如归",
        "groupIndex": 30,
        "groupTitle": "正义精神 和做法",
        "subGroup": "形容 英勇无畏",
        "word": "视死如归",
        "explanation": "把死看得像回家一样平常。形容不怕牺牲生命。"
    },
    {
        "id": "id_30_大义凛然",
        "groupIndex": 30,
        "groupTitle": "正义精神 和做法",
        "subGroup": "形容 英勇无畏",
        "word": "大义凛然",
        "explanation": "大义：正义。凛然：令人敬畏的样子。形容为了坚持真理而表现出的严峻不可侵犯的样子。"
    },
    {
        "id": "id_30_踔厉奋发",
        "groupIndex": 30,
        "groupTitle": "正义精神 和做法",
        "subGroup": "形容 振作奋发",
        "word": "踔厉奋发",
        "explanation": "形容精神振奋，斗志昂扬。"
    },
    {
        "id": "id_30_笃行不怠",
        "groupIndex": 30,
        "groupTitle": "正义精神 和做法",
        "subGroup": "形容 振作奋发",
        "word": "笃行不怠",
        "explanation": "切实履行自己所学的内容，不感到倦怠。"
    },
    {
        "id": "id_30_赓续前行",
        "groupIndex": 30,
        "groupTitle": "正义精神 和做法",
        "subGroup": "形容 振作奋发",
        "word": "赓续前行",
        "explanation": "指不断地延续和发展，保持进步的态度和生活方式。"
    },
    {
        "id": "id_30_奋楫争先",
        "groupIndex": 30,
        "groupTitle": "正义精神 和做法",
        "subGroup": "形容 振作奋发",
        "word": "奋楫争先",
        "explanation": "奋力划动船桨的人争先恐后走在前头。"
    },
    {
        "id": "id_30_砥砺前行",
        "groupIndex": 30,
        "groupTitle": "正义精神 和做法",
        "subGroup": "形容克服 困难前进",
        "word": "砥砺前行",
        "explanation": "经历磨练，克服困难，往前进步的意思。"
    },
    {
        "id": "id_30_勇毅前行",
        "groupIndex": 30,
        "groupTitle": "正义精神 和做法",
        "subGroup": "形容克服 困难前进",
        "word": "勇毅前行",
        "explanation": "勇敢并且坚毅地向前进步或发展。"
    },
    {
        "id": "id_31_顺势而为",
        "groupIndex": 31,
        "groupTitle": "顺势造势",
        "subGroup": "顺势",
        "word": "顺势而为",
        "explanation": "顺应形势做事情。"
    },
    {
        "id": "id_31_大势所趋",
        "groupIndex": 31,
        "groupTitle": "顺势造势",
        "subGroup": "顺势",
        "word": "大势所趋",
        "explanation": "大势：整个局势。趋：趋向。整个局势发展的方向。"
    },
    {
        "id": "id_31_势在必行",
        "groupIndex": 31,
        "groupTitle": "顺势造势",
        "subGroup": "顺势",
        "word": "势在必行",
        "explanation": "势：形势。客观形势决定必须这样做。"
    },
    {
        "id": "id_31_随波逐流",
        "groupIndex": 31,
        "groupTitle": "顺势造势",
        "subGroup": "顺势",
        "word": "随波逐流",
        "explanation": "随：跟着。逐：追赶。随着波浪起伏，跟着流水飘荡。比喻自己没有主见，只是随着别人走。"
    },
    {
        "id": "id_31_因陋就简",
        "groupIndex": 31,
        "groupTitle": "顺势造势",
        "subGroup": "顺势",
        "word": "因陋就简",
        "explanation": "指在条件有限的情况下，利用现有简陋条件将就办事，强调适应环境而非追求完善。该成语褒贬取决于“简”的合理性-灵活务实则褒，降低标准则贬。"
    },
    {
        "id": "id_31_推波助澜",
        "groupIndex": 31,
        "groupTitle": "顺势造势",
        "subGroup": "造势",
        "word": "推波助澜",
        "explanation": "澜：大的波浪。比喻推动、助长事物的声势及发展。（中性词）",
        "examTip": "中性词",
        "tone": "中性"
    },
    {
        "id": "id_31_顺水推舟",
        "groupIndex": 31,
        "groupTitle": "顺势造势",
        "subGroup": "造势",
        "word": "顺水推舟",
        "explanation": "舟：船。顺着水流的方向推船。比喻顺应某个趋势说话办事。"
    },
    {
        "id": "id_32_好高骛远",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "爱慕名利 不务实",
        "word": "好高骛远",
        "explanation": "骛：追求。指不切实际地追求过高、过远的目标。"
    },
    {
        "id": "id_32_好大喜功",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "爱慕名利 不务实",
        "word": "好大喜功",
        "explanation": "喜欢做大事、立大功。多形容浮夸、不切实际的行为。"
    },
    {
        "id": "id_32_沽名钓誉",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "爱慕名利 不务实",
        "word": "沽名钓誉",
        "explanation": "比喻故意矫情做作。用手段猎取名声或赞誉。"
    },
    {
        "id": "id_32_附庸风雅",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "爱慕名利 不务实",
        "word": "附庸风雅",
        "explanation": "附庸：依傍，追随。风雅：泛指诗歌。指缺乏文化修养的人为了装点门面而结交文人，参加有关文化活动，以示自己有一定的文化素养（装文化人）"
    },
    {
        "id": "id_32_独善其身",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "只顾自己 自扫门前雪",
        "word": "独善其身",
        "explanation": "不得志时也要注意自身的修养。后指只顾保持自身修养而不顾他人或全局。（语境要素：个人与外部的对比、保全保护）",
        "examTip": "语境要素：个人与外部的对比、保全保护"
    },
    {
        "id": "id_32_明哲保身",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "只顾自己 自扫门前雪",
        "word": "明哲保身",
        "explanation": "明哲：聪明有智慧。指聪明有智慧之人，善于趋安避危，保全自身。也指为保全个人利益而回避原则问题的处世态度。"
    },
    {
        "id": "id_32_虚与委蛇",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "虚伪、敷衍、谄媚",
        "word": "虚与委蛇",
        "explanation": "虚：不真实，假意。与：跟。委蛇：敷衍。指对人虚情假意，敷衍应酬。"
    },
    {
        "id": "id_32_委曲求全",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "虚伪、敷衍、谄媚",
        "word": "委曲求全",
        "explanation": "曲意迁就，以求事成，或保全大局。"
    },
    {
        "id": "id_32_敷衍塞责",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "虚伪、敷衍、谄媚",
        "word": "敷衍塞责",
        "explanation": "敷衍：马虎应付。塞责：搪塞责任。做事马虎，应付一下以搪塞责任。"
    },
    {
        "id": "id_32_曲意逢迎",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "虚伪、敷衍、谄媚",
        "word": "曲意逢迎",
        "explanation": "曲意：违背本意。违背自己的本心，千方百计迎合或讨好别人。"
    },
    {
        "id": "id_32_投其所好",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "虚伪、敷衍、谄媚",
        "word": "投其所好",
        "explanation": "迎合别人的喜好。"
    },
    {
        "id": "id_32_阿谀奉承",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "虚伪、敷衍、谄媚",
        "word": "阿谀奉承",
        "explanation": "阿谀：为讨好而说好听的话。奉承：恭维别人。为讨好而说好听的话恭维别人。"
    },
    {
        "id": "id_32_趋炎附势",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "虚伪、敷衍、谄媚",
        "word": "趋炎附势",
        "explanation": "趋：奔走。炎：热，比喻权势。奉承和依附有权有势的人。"
    },
    {
        "id": "id_32_如蚁附膻",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "虚伪、敷衍、谄媚",
        "word": "如蚁附膻",
        "explanation": "附：趋附。膻：羊肉的气味。像蚂蚁趋附羊肉一般。比喻许多臭味相投的人追求不好的事物。也比喻许多人依附有钱有势的人。"
    },
    {
        "id": "id_32_兴师动众",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "错误政策",
        "word": "兴师动众",
        "explanation": "指大规模出兵。现多指动用很多人力做某件事。"
    },
    {
        "id": "id_32_劳民伤财",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "错误政策",
        "word": "劳民伤财",
        "explanation": "既使人民劳苦，又耗费钱财。现也指滥用人力物力。"
    },
    {
        "id": "id_32_朝令夕改",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "错误政策",
        "word": "朝令夕改",
        "explanation": "早上颁布的政令，晚上就改了。形容政令无常。也形容主张、办法等经常改变。"
    },
    {
        "id": "id_32_粗枝大叶",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "不认真",
        "word": "粗枝大叶",
        "explanation": "比喻工作粗糙，不认真细致。"
    },
    {
        "id": "id_32_大而化之",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "不认真",
        "word": "大而化之",
        "explanation": "原指把真诚、善良、完美的品德发扬光大，使人的思想品德得以完美。后用来形容做事大大咧咧，不谨慎，不细致。"
    },
    {
        "id": "id_32_具体而微",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "不认真",
        "word": "具体而微",
        "explanation": "具体：各部分已大体具备。微：微小。指事物的各个组成部分大体都有了，不过形状和规模比较小些。"
    },
    {
        "id": "id_32_哗众取宠",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "其他错误",
        "word": "哗众取宠",
        "explanation": "用浮夸的言词或做作的行动去迎合群众，以博取好感和支持。"
    },
    {
        "id": "id_32_重蹈覆辙",
        "groupIndex": 32,
        "groupTitle": "干部易犯 错误",
        "subGroup": "其他错误",
        "word": "重蹈覆辙",
        "explanation": "本义为再走翻过车的老路（蹈：踏上。覆：翻倒。辙：车轮压出的痕迹）比喻不吸取失败的教训，重犯以前的错误。"
    },
    {
        "id": "id_33_尾大不掉",
        "groupIndex": 33,
        "groupTitle": "办公、管理相关",
        "subGroup": "形容工作 开展的局面 形势不好",
        "word": "尾大不掉",
        "explanation": "掉：摇动，摆动。比喻属下势力强大，不服从指挥调度。也比喻事情前轻后重，难以驾驭的现象。"
    },
    {
        "id": "id_33_各行其是",
        "groupIndex": 33,
        "groupTitle": "办公、管理相关",
        "subGroup": "形容工作 开展的局面 形势不好",
        "word": "各行其是",
        "explanation": "指各人按照自己认为正确的去做。"
    },
    {
        "id": "id_33_各自为政",
        "groupIndex": 33,
        "groupTitle": "办公、管理相关",
        "subGroup": "形容工作 开展的局面 形势不好",
        "word": "各自为政",
        "explanation": "各人按自己的主张办事。（多用来形容工作，单位之间、部门之间）",
        "examTip": "多用来形容工作，单位之间、部门之间"
    },
    {
        "id": "id_33_如鱼得水",
        "groupIndex": 33,
        "groupTitle": "办公、管理相关",
        "subGroup": "形容人 工作的状态",
        "word": "如鱼得水",
        "explanation": "好像鱼得到水一样。比喻得到跟自己非常投合的人或对自己很适合的环境。"
    },
    {
        "id": "id_33_面面俱到",
        "groupIndex": 33,
        "groupTitle": "办公、管理相关",
        "subGroup": "形容人 工作的状态",
        "word": "面面俱到",
        "explanation": "各方面都照顾得很周到。也指不仅各方面都照顾到，而且每一个方面都处理得很得当。"
    },
    {
        "id": "id_33_独当一面",
        "groupIndex": 33,
        "groupTitle": "办公、管理相关",
        "subGroup": "形容人 工作的状态",
        "word": "独当一面",
        "explanation": "指单独负责一个方面的工作或任务。"
    },
    {
        "id": "id_34_从谏如流",
        "groupIndex": 34,
        "groupTitle": "对待错误 的态度",
        "subGroup": "谦虚接受 建议",
        "word": "从谏如流",
        "explanation": "谏：直言规劝。听从规劝像流水一样自然。形容乐于接受别人的批评意见。"
    },
    {
        "id": "id_34_从善如流",
        "groupIndex": 34,
        "groupTitle": "对待错误 的态度",
        "subGroup": "谦虚接受 建议",
        "word": "从善如流",
        "explanation": "从：听从。善：好的，正确的。如流：好像流水向下，形容迅速。形容能迅速地接受别人的好意见。"
    },
    {
        "id": "id_34_闻过则喜",
        "groupIndex": 34,
        "groupTitle": "对待错误 的态度",
        "subGroup": "谦虚接受 建议",
        "word": "闻过则喜",
        "explanation": "过：过失。则：就。听到别人批评自己的缺点或错误，表示欢迎和高兴。指虚心接受意见。"
    },
    {
        "id": "id_34_虚怀若谷",
        "groupIndex": 34,
        "groupTitle": "对待错误 的态度",
        "subGroup": "谦虚接受 建议",
        "word": "虚怀若谷",
        "explanation": "虚：谦虚。谷：山谷。胸怀像山谷一样深广。形容十分谦虚，能容纳别人的意见。"
    },
    {
        "id": "id_34_文过饰非",
        "groupIndex": 34,
        "groupTitle": "对待错误 的态度",
        "subGroup": "遮掩错误",
        "word": "文过饰非",
        "explanation": "文、饰：掩饰。过、非：错误。用漂亮的言词掩饰自己的过失和错误。"
    },
    {
        "id": "id_34_怙恶不悛",
        "groupIndex": 34,
        "groupTitle": "对待错误 的态度",
        "subGroup": "遮掩错误",
        "word": "怙恶不悛",
        "explanation": "怙：依靠，依仗。悛：改过，悔改。坚持作恶，不肯悔改。"
    },
    {
        "id": "id_34_欲盖弥彰",
        "groupIndex": 34,
        "groupTitle": "对待错误 的态度",
        "subGroup": "遮掩错误",
        "word": "欲盖弥彰",
        "explanation": "盖：遮掩。弥：更加。彰：明显。想遮盖坏事的真相，结果反而更明显地暴露出来。"
    },
    {
        "id": "id_34_刚愎自用",
        "groupIndex": 34,
        "groupTitle": "对待错误 的态度",
        "subGroup": "不考虑别人建议",
        "word": "刚愎自用",
        "explanation": "愎：任性。刚愎：强硬固执。自用：自以为是。十分固执自信，不考虑别人的意见。"
    },
    {
        "id": "id_34_固执己见",
        "groupIndex": 34,
        "groupTitle": "对待错误 的态度",
        "subGroup": "不考虑别人建议",
        "word": "固执己见",
        "explanation": "顽固地坚持自己的意见，不肯改变。"
    },
    {
        "id": "id_34_洗心革面",
        "groupIndex": 34,
        "groupTitle": "对待错误 的态度",
        "subGroup": "彻底改变",
        "word": "洗心革面",
        "explanation": "洗心：指清除坏思想。革面：改变旧面貌。比喻彻底悔改。"
    },
    {
        "id": "id_34_脱胎换骨",
        "groupIndex": 34,
        "groupTitle": "对待错误 的态度",
        "subGroup": "彻底改变",
        "word": "脱胎换骨",
        "explanation": "比喻通过教育，思想得到彻底改造。"
    },
    {
        "id": "id_34_改头换面",
        "groupIndex": 34,
        "groupTitle": "对待错误 的态度",
        "subGroup": "彻底改变",
        "word": "改头换面",
        "explanation": "1.原为佛教语。指众生在轮回中形变神不变。2.指改变面目。3.指改正错误。4.比喻只改变形式，而内容、实质不变。"
    },
    {
        "id": "id_35_一成不变",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "不变",
        "word": "一成不变",
        "explanation": "成：形成。指事物一形成就不再改变。多用于否定句中。"
    },
    {
        "id": "id_35_亘古不变",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "不变",
        "word": "亘古不变",
        "explanation": "从古至今永远也不会改变。多褒义。",
        "tone": "褒义"
    },
    {
        "id": "id_35_改弦更张",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "改变",
        "word": "改弦更张",
        "explanation": "更：改换。张：给乐器上弦。改换、调整乐器上的弦，使声音和谐。比喻改革制度或变更计划、方法。"
    },
    {
        "id": "id_35_改弦易辙",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "改变",
        "word": "改弦易辙",
        "explanation": "改弦：更换琴弦。易：改变。辙：车轮压过的痕迹，指道路。比喻改变方向或做法。"
    },
    {
        "id": "id_35_变幻莫测",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "变化多、快",
        "word": "变幻莫测",
        "explanation": "变幻：没有规则地改变。变化奇特，不可预测。"
    },
    {
        "id": "id_35_瞬息万变",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "变化多、快",
        "word": "瞬息万变",
        "explanation": "瞬：一眨眼。息：一呼吸。在极短时间里就发生很多变化。形容变化很多很快。"
    },
    {
        "id": "id_35_经久不衰",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "长时间 繁荣昌盛",
        "word": "经久不衰",
        "explanation": "经历很长时间仍然保持旺盛，不衰退。"
    },
    {
        "id": "id_35_长盛不衰",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "长时间 繁荣昌盛",
        "word": "长盛不衰",
        "explanation": "长久兴盛而不衰败，比喻长时间保持旺盛的势头。"
    },
    {
        "id": "id_35_今非昔比",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "变化巨大",
        "word": "今非昔比",
        "explanation": "现在不能和过去相比。形容变化大。（多形容现在比过去好）",
        "examTip": "多形容现在比过去好"
    },
    {
        "id": "id_35_天翻地覆",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "变化巨大",
        "word": "天翻地覆",
        "explanation": "覆：翻过来。形容变化巨大。也形容闹得很凶。"
    },
    {
        "id": "id_35_时过境迁",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "变化巨大",
        "word": "时过境迁",
        "explanation": "境：环境。迁：变迁。时间过去了，环境或情况也随之改变了。"
    },
    {
        "id": "id_35_沧海桑田",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "变化巨大",
        "word": "沧海桑田",
        "explanation": "沧海：大海。桑田：种桑树的地。大海变为桑田，桑田变为大海。比喻世事变化非常大。"
    },
    {
        "id": "id_35_斗转星移",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "变化巨大",
        "word": "斗转星移",
        "explanation": "斗：北斗星。1.表示一夜之间时间的推移。后也指岁月流逝。"
    },
    {
        "id": "id_35_白云苍狗",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "变化巨大",
        "word": "白云苍狗",
        "explanation": "苍：青色，泛指青黑色。比喻世事变化无常。"
    },
    {
        "id": "id_35_恍如隔世",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "变化巨大",
        "word": "恍如隔世",
        "explanation": "恍：仿佛。世：三十年为一世。仿佛隔了一个时代。一种因人事或景物变化很大而引起的感触。"
    },
    {
        "id": "id_35_根深蒂固",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "难以改变",
        "word": "根深蒂固",
        "explanation": "蒂：草木之根。比喻基础稳固。（中性）（侧重深）",
        "examTip": "中性 · 侧重深",
        "tone": "中性"
    },
    {
        "id": "id_35_积习难改",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "难以改变",
        "word": "积习难改",
        "explanation": "积习：指多年养成的习惯。长期形成的某种习惯，很难改变。"
    },
    {
        "id": "id_35_积重难返",
        "groupIndex": 35,
        "groupTitle": "改变与不变",
        "subGroup": "难以改变",
        "word": "积重难返",
        "explanation": "积：积习。返：返回，回头。积习深重，难以改变。多指长期存在的恶习，弊端已经发展到了难以革除的地步。（侧重时间久）",
        "examTip": "侧重时间久"
    },
    {
        "id": "id_36_未雨绸缪",
        "groupIndex": 36,
        "groupTitle": "提早准备和补救",
        "subGroup": "前期准备",
        "word": "未雨绸缪",
        "explanation": "绸缪：缠绕，引申指修缮。比喻事先做好防备工作。"
    },
    {
        "id": "id_36_常备不懈",
        "groupIndex": 36,
        "groupTitle": "提早准备和补救",
        "subGroup": "前期准备",
        "word": "常备不懈",
        "explanation": "时刻准备着，毫不松懈。"
    },
    {
        "id": "id_36_防患未然",
        "groupIndex": 36,
        "groupTitle": "提早准备和补救",
        "subGroup": "前期准备",
        "word": "防患未然",
        "explanation": "患：灾祸。未然：没有这样，指没有发生。在祸患还没有发生之前就进行防备。"
    },
    {
        "id": "id_36_防微杜渐",
        "groupIndex": 36,
        "groupTitle": "提早准备和补救",
        "subGroup": "前期准备",
        "word": "防微杜渐",
        "explanation": "微：细小，指事物的苗头。杜：杜绝，堵塞。渐：事物的开头。指在不良的事物刚刚露出苗头时，就加以制止和杜绝，不让它发展下去。"
    },
    {
        "id": "id_36_居安思危",
        "groupIndex": 36,
        "groupTitle": "提早准备和补救",
        "subGroup": "前期准备",
        "word": "居安思危",
        "explanation": "处在安定的环境时而能想到可能会出现的危难。"
    },
    {
        "id": "id_36_曲突徙薪",
        "groupIndex": 36,
        "groupTitle": "提早准备和补救",
        "subGroup": "前期准备",
        "word": "曲突徙薪",
        "explanation": "原义是把烟囱改建成弯的，把灶旁的柴草搬走。比喻事先采取措施，才能防止灾祸。在句子中可充当作谓语、定语。"
    },
    {
        "id": "id_36_高枕无忧",
        "groupIndex": 36,
        "groupTitle": "提早准备和补救",
        "subGroup": "准备得当没有忧虑",
        "word": "高枕无忧",
        "explanation": "垫高枕头睡觉，无所忧虑。"
    },
    {
        "id": "id_36_临渴掘井",
        "groupIndex": 36,
        "groupTitle": "提早准备和补救",
        "subGroup": "出现问题 进行补救",
        "word": "临渴掘井",
        "explanation": "临：接近。感到口渴才挖井。比喻平时没有准备，事到临头才想办法。"
    },
    {
        "id": "id_36_江心补漏",
        "groupIndex": 36,
        "groupTitle": "提早准备和补救",
        "subGroup": "出现问题 进行补救",
        "word": "江心补漏",
        "explanation": "指船到江心才补漏洞。比喻临到紧急关头才设法补救，为时已晚。偏正式结构，在句中一般作谓语、定语。"
    },
    {
        "id": "id_36_亡羊补牢",
        "groupIndex": 36,
        "groupTitle": "提早准备和补救",
        "subGroup": "出现问题 进行补救",
        "word": "亡羊补牢",
        "explanation": "指丢失了再去修补羊圈，还不算晚。后用来比喻出了问题以后及时想法补救，以免继续受损失。也指出了问题才想法补救，已经太晚了。"
    },
    {
        "id": "id_37_纸上谈兵",
        "groupIndex": 37,
        "groupTitle": "空谈与虚幻",
        "subGroup": "不靠谱的 做法",
        "word": "纸上谈兵",
        "explanation": "兵：用兵之道。比喻空谈理论，不能解决实际问题。（侧重只有理论而没有行动）",
        "examTip": "侧重只有理论而没有行动"
    },
    {
        "id": "id_37_无根之木",
        "groupIndex": 37,
        "groupTitle": "空谈与虚幻",
        "subGroup": "不靠谱的 做法",
        "word": "无根之木",
        "explanation": "比喻没有根据或基础的事物。"
    },
    {
        "id": "id_37_坐而论道",
        "groupIndex": 37,
        "groupTitle": "空谈与虚幻",
        "subGroup": "不靠谱的 做法",
        "word": "坐而论道",
        "explanation": "坐着空谈大道理。指口头说说，不见行动。"
    },
    {
        "id": "id_37_水中捞月",
        "groupIndex": 37,
        "groupTitle": "空谈与虚幻",
        "subGroup": "不靠谱的 做法",
        "word": "水中捞月",
        "explanation": "指在水中捞月亮。比喻去做根本做不到的事情，只能徒劳无功。含贬义。",
        "tone": "贬义"
    },
    {
        "id": "id_37_画饼充饥",
        "groupIndex": 37,
        "groupTitle": "空谈与虚幻",
        "subGroup": "不靠谱的 做法",
        "word": "画饼充饥",
        "explanation": "画个饼子来解饿。本比喻徒有虚名而于实际无好处。后多用来比喻以空想来安慰自己。"
    },
    {
        "id": "id_37_空中楼阁",
        "groupIndex": 37,
        "groupTitle": "空谈与虚幻",
        "subGroup": "实现不了",
        "word": "空中楼阁",
        "explanation": "悬在空中的楼阁。比喻脱离实际的理论、计划或空想。"
    },
    {
        "id": "id_37_镜花水月",
        "groupIndex": 37,
        "groupTitle": "空谈与虚幻",
        "subGroup": "实现不了",
        "word": "镜花水月",
        "explanation": "镜子里的花，水里的月亮。比喻虚幻的东西。"
    },
    {
        "id": "id_37_海市蜃楼",
        "groupIndex": 37,
        "groupTitle": "空谈与虚幻",
        "subGroup": "实现不了",
        "word": "海市蜃楼",
        "explanation": "比喻虚无缥缈而不实际存在的事物，也比喻不可企及的虚无的梦想。"
    },
    {
        "id": "id_38_错落有致",
        "groupIndex": 38,
        "groupTitle": "建筑相关",
        "subGroup": "形容建筑 排列",
        "word": "错落有致",
        "explanation": "形容事物的布局虽然参差不齐，但却极有情趣，使人看了有好感。"
    },
    {
        "id": "id_38_鳞次栉比",
        "groupIndex": 38,
        "groupTitle": "建筑相关",
        "subGroup": "形容建筑 排列",
        "word": "鳞次栉比",
        "explanation": "鳞：鱼鳞。次：次序。栉：梳子和篦子的总称。比：排列。像鱼鳞或梳篦的齿那样紧密地排列着。形容建筑物等密集、排列整齐的样子。"
    },
    {
        "id": "id_38_星罗棋布",
        "groupIndex": 38,
        "groupTitle": "建筑相关",
        "subGroup": "形容建筑 排列",
        "word": "星罗棋布",
        "explanation": "像天空中的星星和棋盘上的棋子一样罗列、分布着。形容数量众多，散布的范围很广。"
    },
    {
        "id": "id_38_美轮美奂",
        "groupIndex": 38,
        "groupTitle": "建筑相关",
        "subGroup": "建筑美",
        "word": "美轮美奂",
        "explanation": "形容建筑物雄伟壮观，富丽堂皇。也形容雕刻或建筑艺术的精美效果。"
    },
    {
        "id": "id_38_富丽堂皇",
        "groupIndex": 38,
        "groupTitle": "建筑相关",
        "subGroup": "建筑美",
        "word": "富丽堂皇",
        "explanation": "形容建筑物宏伟豪华。"
    },
    {
        "id": "id_38_雕梁画柱",
        "groupIndex": 38,
        "groupTitle": "建筑相关",
        "subGroup": "建筑美",
        "word": "雕梁画柱",
        "explanation": "彩绘装饰得十分华丽的房屋。"
    },
    {
        "id": "id_39_接踵而至",
        "groupIndex": 39,
        "groupTitle": "来者众多",
        "subGroup": "形容到来",
        "word": "接踵而至",
        "explanation": "指人们前脚跟着后脚，接连不断地来，形容人接连而来或事情持续发生。"
    },
    {
        "id": "id_39_络绎不绝",
        "groupIndex": 39,
        "groupTitle": "来者众多",
        "subGroup": "形容到来",
        "word": "络绎不绝",
        "explanation": "络绎：前后相接、连续不断的样子。形容车船人马等前后相接，往来不断。"
    },
    {
        "id": "id_39_纷至沓来",
        "groupIndex": 39,
        "groupTitle": "来者众多",
        "subGroup": "形容到来",
        "word": "纷至沓来",
        "explanation": "纷：众多。沓：又多又重复。形容连续不断地纷纷到来。"
    },
    {
        "id": "id_39_蜂拥而至",
        "groupIndex": 39,
        "groupTitle": "来者众多",
        "subGroup": "形容到来",
        "word": "蜂拥而至",
        "explanation": "像一窝蜂似地一拥而来。形容很多人乱哄哄地朝一个地方聚拢。"
    },
    {
        "id": "id_39_门庭若市",
        "groupIndex": 39,
        "groupTitle": "来者众多",
        "subGroup": "形容人多、人少",
        "word": "门庭若市",
        "explanation": "门庭：门口和庭院。若：如，好像。门口和庭院就像集市一样，热闹非凡。形容往来的人很多。"
    },
    {
        "id": "id_39_无人问津",
        "groupIndex": 39,
        "groupTitle": "来者众多",
        "subGroup": "形容人多、人少",
        "word": "无人问津",
        "explanation": "津：渡口。没有人来询问渡口。比喻没人过问、受到冷落。（形容某事物受冷落、无人理睬。程度较重）",
        "examTip": "形容某事物受冷落、无人理睬。程度较重"
    },
    {
        "id": "id_39_门庭冷落",
        "groupIndex": 39,
        "groupTitle": "来者众多",
        "subGroup": "形容人多、人少",
        "word": "门庭冷落",
        "explanation": "形容十分冷落，宾客稀少。（与“门可罗雀”同义，题目中不互为干扰项）"
    },
    {
        "id": "id_39_门可罗雀",
        "groupIndex": 39,
        "groupTitle": "来者众多",
        "subGroup": "形容人多、人少",
        "word": "门可罗雀",
        "explanation": "罗：张网捕捉。大门之前可以张起网来捕麻雀。形容十分冷落，宾客稀少。（与“门庭冷落”同义，题目中不互为干扰项）"
    },
    {
        "id": "id_39_人迹罕至",
        "groupIndex": 39,
        "groupTitle": "来者众多",
        "subGroup": "形容人多、人少",
        "word": "人迹罕至",
        "explanation": "罕：少。指偏僻荒凉、少有人到的地方。（侧重偏僻荒凉）",
        "examTip": "侧重偏僻荒凉"
    },
    {
        "id": "id_39_不期而遇",
        "groupIndex": 39,
        "groupTitle": "来者众多",
        "subGroup": "偶遇",
        "word": "不期而遇",
        "explanation": "没约定而意外相遇。"
    },
    {
        "id": "id_39_萍水相逢",
        "groupIndex": 39,
        "groupTitle": "来者众多",
        "subGroup": "偶遇",
        "word": "萍水相逢",
        "explanation": "比喻从不认识的人偶然相遇。"
    },
    {
        "id": "id_39_不期而至",
        "groupIndex": 39,
        "groupTitle": "来者众多",
        "subGroup": "偶遇",
        "word": "不期而至",
        "explanation": "指事先没有约定而意外到来，没有预料地到来。"
    },
    {
        "id": "id_39_如影随形",
        "groupIndex": 39,
        "groupTitle": "来者众多",
        "subGroup": "一同出现",
        "word": "如影随形",
        "explanation": "好像影子总是跟着身体一样。比喻两个人关系亲密，常在一起。"
    },
    {
        "id": "id_40_熙熙攘攘",
        "groupIndex": 40,
        "groupTitle": "人多热闹",
        "subGroup": "形容人多、热闹",
        "word": "熙熙攘攘",
        "explanation": "熙熙：和乐的样子。攘攘：乱纷纷的样子。形容人来人往，纷杂拥挤。"
    },
    {
        "id": "id_40_人山人海",
        "groupIndex": 40,
        "groupTitle": "人多热闹",
        "subGroup": "形容人多、热闹",
        "word": "人山人海",
        "explanation": "形容聚集的人非常多。"
    },
    {
        "id": "id_40_车水马龙",
        "groupIndex": 40,
        "groupTitle": "人多热闹",
        "subGroup": "形容人多、热闹",
        "word": "车水马龙",
        "explanation": "车像流水，马如游龙。形容车马来来往往的热闹景象。"
    },
    {
        "id": "id_40_川流不息",
        "groupIndex": 40,
        "groupTitle": "人多热闹",
        "subGroup": "形容人多、热闹",
        "word": "川流不息",
        "explanation": "形容行人、车马很多，像流水一样连续不断。"
    },
    {
        "id": "id_40_万人空巷",
        "groupIndex": 40,
        "groupTitle": "人多热闹",
        "subGroup": "形容人多、热闹",
        "word": "万人空巷",
        "explanation": "空巷：街道里弄里的人全部走空。指家家户户的人都从巷里出来了。多形容庆祝、欢迎等盛况。"
    },
    {
        "id": "id_40_孑然一身",
        "groupIndex": 40,
        "groupTitle": "人多热闹",
        "subGroup": "形容孤独",
        "word": "孑然一身",
        "explanation": "孑然：孤单的样子。指孤身一人。",
        "examTip": "中性词，只表示孤身一人，不带褒贬"
    },
    {
        "id": "id_40_茕茕孑立",
        "groupIndex": 40,
        "groupTitle": "人多热闹",
        "subGroup": "形容孤独",
        "word": "茕茕孑立",
        "explanation": "茕茕：孤单，无依靠。孑立：孤立。形容一个人孤苦伶仃，无依无靠。"
    },
    {
        "id": "id_40_形影相吊",
        "groupIndex": 40,
        "groupTitle": "人多热闹",
        "subGroup": "形容孤独",
        "word": "形影相吊",
        "explanation": "吊：慰问。只有自己的身体和影子相互慰问。形容无依无靠，非常孤单。"
    },
    {
        "id": "id_40_形单影只",
        "groupIndex": 40,
        "groupTitle": "人多热闹",
        "subGroup": "形容孤独",
        "word": "形单影只",
        "explanation": "只：指单独。形容孤独，没有伴侣。"
    },
    {
        "id": "id_41_参差不齐",
        "groupIndex": 41,
        "groupTitle": "好坏掺杂",
        "subGroup": "好坏都有",
        "word": "参差不齐",
        "explanation": "参差：高低、长短、大小不齐的样子。形容不一致、有差别。（多搭配水平、质量、进展等）",
        "examTip": "多搭配水平、质量、进展等"
    },
    {
        "id": "id_41_泥沙俱下",
        "groupIndex": 41,
        "groupTitle": "好坏掺杂",
        "subGroup": "好坏都有",
        "word": "泥沙俱下",
        "explanation": "俱：都。比喻人或事物好坏混杂在一起。（侧重量大且好坏都有）",
        "examTip": "侧重量大且好坏都有"
    },
    {
        "id": "id_41_良莠不齐",
        "groupIndex": 41,
        "groupTitle": "好坏掺杂",
        "subGroup": "好坏都有",
        "word": "良莠不齐",
        "explanation": "莠：狗尾草，比喻坏人。指好人、坏人混在一起。（形容人或事物）（与“鱼龙混杂”同义，题目中不互为干扰项）",
        "examTip": "形容人或事物"
    },
    {
        "id": "id_41_鱼龙混杂",
        "groupIndex": 41,
        "groupTitle": "好坏掺杂",
        "subGroup": "好坏都有",
        "word": "鱼龙混杂",
        "explanation": "比喻坏人和好人混在一起。（形容人或事物）（与“良莠不齐”同义，题目中不互为干扰项）",
        "examTip": "形容人或事物"
    },
    {
        "id": "id_41_鱼目混珠",
        "groupIndex": 41,
        "groupTitle": "好坏掺杂",
        "subGroup": "好坏都有",
        "word": "鱼目混珠",
        "explanation": "用鱼眼睛假冒珍珠。比喻以假乱真。（也可指以次充好）",
        "examTip": "也可指以次充好"
    },
    {
        "id": "id_41_滥竽充数",
        "groupIndex": 41,
        "groupTitle": "好坏掺杂",
        "subGroup": "好坏都有",
        "word": "滥竽充数",
        "explanation": "比喻没有真实本领的人，混在行家队伍里充数。也比喻以次充好。（可用于自谦）"
    },
    {
        "id": "id_41_买椟还珠",
        "groupIndex": 41,
        "groupTitle": "好坏掺杂",
        "subGroup": "不分好坏",
        "word": "买椟还珠",
        "explanation": "椟：木匣子。还：退还。比喻没有眼光，不识货，取舍失当。"
    },
    {
        "id": "id_42_蔚然成风",
        "groupIndex": 42,
        "groupTitle": "流行与名声",
        "subGroup": "流行",
        "word": "蔚然成风",
        "explanation": "蔚然：草木茂盛的样子。形容一种事物逐渐发展流行，形成风气。（多含褒义）",
        "examTip": "多含褒义",
        "tone": "褒义"
    },
    {
        "id": "id_42_风靡一时",
        "groupIndex": 42,
        "groupTitle": "流行与名声",
        "subGroup": "流行",
        "word": "风靡一时",
        "explanation": "靡：倒下。风靡：风一吹，就随之倒下。形容某一种事物在一个时期内非常流行。（中性）",
        "examTip": "中性",
        "tone": "中性"
    },
    {
        "id": "id_42_如雷贯耳",
        "groupIndex": 42,
        "groupTitle": "流行与名声",
        "subGroup": "名声大",
        "word": "如雷贯耳",
        "explanation": "形容人的名声很大。"
    },
    {
        "id": "id_42_炙手可热",
        "groupIndex": 42,
        "groupTitle": "流行与名声",
        "subGroup": "名声大",
        "word": "炙手可热",
        "explanation": "炙：烤。手一靠近就感觉很烫，比喻气焰盛，权势大。"
    },
    {
        "id": "id_42_名噪一时",
        "groupIndex": 42,
        "groupTitle": "流行与名声",
        "subGroup": "名声大",
        "word": "名噪一时",
        "explanation": "一时名声很大。指名声传扬于一个时期。"
    },
    {
        "id": "id_42_闻名遐迩",
        "groupIndex": 42,
        "groupTitle": "流行与名声",
        "subGroup": "名声大",
        "word": "闻名遐迩",
        "explanation": "形容名声很大，主要指远近闻名。"
    },
    {
        "id": "id_42_靡然成风",
        "groupIndex": 42,
        "groupTitle": "流行与名声",
        "subGroup": "不好的流行、名声",
        "word": "靡然成风",
        "explanation": "指相互跟风，群起效尤而形成风气，贬义词，多指不好的风气。",
        "tone": "贬义"
    },
    {
        "id": "id_42_大行其道",
        "groupIndex": 42,
        "groupTitle": "流行与名声",
        "subGroup": "不好的流行、名声",
        "word": "大行其道",
        "explanation": "新潮事物流行成为一种风尚。（中性，多贬义）",
        "examTip": "中性，多贬义",
        "tone": "贬义"
    },
    {
        "id": "id_42_甚嚣尘上",
        "groupIndex": 42,
        "groupTitle": "流行与名声",
        "subGroup": "不好的流行、名声",
        "word": "甚嚣尘上",
        "explanation": "甚：很。嚣：喧闹。尘上：尘土飞扬。形容对某事议论纷纷。（中性词，多贬义）",
        "examTip": "中性词，多贬义",
        "tone": "贬义"
    },
    {
        "id": "id_42_煊赫一时",
        "groupIndex": 42,
        "groupTitle": "流行与名声",
        "subGroup": "不好的流行、名声",
        "word": "煊赫一时",
        "explanation": "在一段时期内名声威势很盛，含贬义。",
        "tone": "贬义"
    },
    {
        "id": "id_42_趋之若鹜",
        "groupIndex": 42,
        "groupTitle": "流行与名声",
        "subGroup": "追逐",
        "word": "趋之若鹜",
        "explanation": "鹜：鸭子。像鸭子一样成群地跑过去。比喻很多人争相追逐、趋附。含贬义。（现在有时非贬义）",
        "examTip": "现在有时非贬义",
        "tone": "贬义"
    },
    {
        "id": "id_42_声名鹊起",
        "groupIndex": 42,
        "groupTitle": "流行与名声",
        "subGroup": "突然出名",
        "word": "声名鹊起",
        "explanation": "鹊起：喻指名声大作。形容名声迅速提高。"
    },
    {
        "id": "id_42_名声大噪",
        "groupIndex": 42,
        "groupTitle": "流行与名声",
        "subGroup": "突然出名",
        "word": "名声大噪",
        "explanation": "名声广泛地传播开去。噪：传扬。"
    },
    {
        "id": "id_43_按图索骥",
        "groupIndex": 43,
        "groupTitle": "调查相关",
        "subGroup": "追寻真相",
        "word": "按图索骥",
        "explanation": "做事死守教条，而不懂得变通。依据一定的线索去寻找事物。"
    },
    {
        "id": "id_43_刨根问底",
        "groupIndex": 43,
        "groupTitle": "调查相关",
        "subGroup": "追寻真相",
        "word": "刨根问底",
        "explanation": "比喻追究底细。"
    },
    {
        "id": "id_43_顺藤摸瓜",
        "groupIndex": 43,
        "groupTitle": "调查相关",
        "subGroup": "追寻真相",
        "word": "顺藤摸瓜",
        "explanation": "摸：寻找。比喻按照某个线索查究事情。"
    },
    {
        "id": "id_43_披沙拣金",
        "groupIndex": 43,
        "groupTitle": "调查相关",
        "subGroup": "追寻真相",
        "word": "披沙拣金",
        "explanation": "从大量材料中挑选精华。"
    },
    {
        "id": "id_43_捕风捉影",
        "groupIndex": 43,
        "groupTitle": "调查相关",
        "subGroup": "追寻真相",
        "word": "捕风捉影",
        "explanation": "比喻说话或做事时用似是而非的迹象做根据。"
    },
    {
        "id": "id_44_以讹传讹",
        "groupIndex": 44,
        "groupTitle": "与传播、 传闻相关",
        "subGroup": "不同的 传播方式",
        "word": "以讹传讹",
        "explanation": "把本来就不正确的话又错误地传出去，结果越传越错。"
    },
    {
        "id": "id_44_无孔不入",
        "groupIndex": 44,
        "groupTitle": "与传播、 传闻相关",
        "subGroup": "不同的 传播方式",
        "word": "无孔不入",
        "explanation": "比喻见空子就钻，利用一切漏洞或机会（多指做坏事）。"
    },
    {
        "id": "id_44_铺天盖地",
        "groupIndex": 44,
        "groupTitle": "与传播、 传闻相关",
        "subGroup": "不同的 传播方式",
        "word": "铺天盖地",
        "explanation": "形容来势猛，声势大，到处都是。"
    },
    {
        "id": "id_44_道听途说",
        "groupIndex": 44,
        "groupTitle": "与传播、 传闻相关",
        "subGroup": "不同的 传播方式",
        "word": "道听途说",
        "explanation": "途：道路。在路上听来的话，又在路上向人传播。指没有根据的传言。"
    },
    {
        "id": "id_44_街谈巷议",
        "groupIndex": 44,
        "groupTitle": "与传播、 传闻相关",
        "subGroup": "不同的 传播方式",
        "word": "街谈巷议",
        "explanation": "指人们在街头巷尾闲谈议论。也指街头巷尾人们的议论。"
    },
    {
        "id": "id_44_稗官野史",
        "groupIndex": 44,
        "groupTitle": "与传播、 传闻相关",
        "subGroup": "不同的 传播方式",
        "word": "稗官野史",
        "explanation": "小说及不见经传的逸闻琐事的著述。"
    },
    {
        "id": "id_44_逸闻轶事",
        "groupIndex": 44,
        "groupTitle": "与传播、 传闻相关",
        "subGroup": "不同的 传播方式",
        "word": "逸闻轶事",
        "explanation": "指世人不大知道而感兴趣的传闻和故事。"
    },
    {
        "id": "id_44_脍炙人口",
        "groupIndex": 44,
        "groupTitle": "与传播、 传闻相关",
        "subGroup": "传播广泛 或深入",
        "word": "脍炙人口",
        "explanation": "比喻好的诗文或事物为众人所喜爱和传诵。"
    },
    {
        "id": "id_44_津津乐道",
        "groupIndex": 44,
        "groupTitle": "与传播、 传闻相关",
        "subGroup": "传播广泛 或深入",
        "word": "津津乐道",
        "explanation": "指很有兴趣地谈论。"
    },
    {
        "id": "id_44_喜闻乐见",
        "groupIndex": 44,
        "groupTitle": "与传播、 传闻相关",
        "subGroup": "传播广泛 或深入",
        "word": "喜闻乐见",
        "explanation": "喜欢听，乐意看。形容很受欢迎。"
    },
    {
        "id": "id_44_深入人心",
        "groupIndex": 44,
        "groupTitle": "与传播、 传闻相关",
        "subGroup": "传播广泛 或深入",
        "word": "深入人心",
        "explanation": "指思想、理论等广泛地得到人们的理解和接受。"
    },
    {
        "id": "id_45_司空见惯",
        "groupIndex": 45,
        "groupTitle": "很常见 不奇怪",
        "subGroup": "不同人群不同态度",
        "word": "司空见惯",
        "explanation": "比喻常见之事，不足为奇。"
    },
    {
        "id": "id_45_屡见不鲜",
        "groupIndex": 45,
        "groupTitle": "很常见 不奇怪",
        "subGroup": "不同人群不同态度",
        "word": "屡见不鲜",
        "explanation": "经常见到，并不新鲜。"
    },
    {
        "id": "id_45_不足为奇",
        "groupIndex": 45,
        "groupTitle": "很常见 不奇怪",
        "subGroup": "不同人群不同态度",
        "word": "不足为奇",
        "explanation": "不值得奇怪。指某些现象或事物很平常，没有什么特别的。"
    },
    {
        "id": "id_45_习以为常",
        "groupIndex": 45,
        "groupTitle": "很常见 不奇怪",
        "subGroup": "不同人群不同态度",
        "word": "习以为常",
        "explanation": "常做某种事情或常见某种现象，成了习惯，就觉得很平常了。"
    },
    {
        "id": "id_45_见怪不怪",
        "groupIndex": 45,
        "groupTitle": "很常见 不奇怪",
        "subGroup": "不同人群不同态度",
        "word": "见怪不怪",
        "explanation": "看到奇异的事物，镇定自若，不大惊小怪。"
    },
    {
        "id": "id_45_无独有偶",
        "groupIndex": 45,
        "groupTitle": "很常见 不奇怪",
        "subGroup": "不同人群不同态度",
        "word": "无独有偶",
        "explanation": "虽然罕见，但是不止一个，还有可以配对的。表示两件事或两个人十分相似。"
    },
    {
        "id": "id_45_习焉不察",
        "groupIndex": 45,
        "groupTitle": "很常见 不奇怪",
        "subGroup": "不同人群不同态度",
        "word": "习焉不察",
        "explanation": "指经常接触某种事物，反而觉察不到其中存在的问题。"
    },
    {
        "id": "id_46_灰飞烟灭",
        "groupIndex": 46,
        "groupTitle": "与消失、 重现相关",
        "subGroup": "消失或失去",
        "word": "灰飞烟灭",
        "explanation": "比喻人或事物迅即消失。"
    },
    {
        "id": "id_46_化为乌有",
        "groupIndex": 46,
        "groupTitle": "与消失、 重现相关",
        "subGroup": "消失或失去",
        "word": "化为乌有",
        "explanation": "乌有：虚幻，不存在。指变得什么都没有。"
    },
    {
        "id": "id_46_子虚乌有",
        "groupIndex": 46,
        "groupTitle": "与消失、 重现相关",
        "subGroup": "消失或失去",
        "word": "子虚乌有",
        "explanation": "指假设的、不存在的事情。"
    },
    {
        "id": "id_46_稍纵即逝",
        "groupIndex": 46,
        "groupTitle": "与消失、 重现相关",
        "subGroup": "消失或失去",
        "word": "稍纵即逝",
        "explanation": "纵：放松。逝：消失。稍微一放松就消失了。形容时间或机会很容易失掉。"
    },
    {
        "id": "id_46_昙花一现",
        "groupIndex": 46,
        "groupTitle": "与消失、 重现相关",
        "subGroup": "消失或失去",
        "word": "昙花一现",
        "explanation": "比喻人或事物存在的时间很短，刚一出现就迅速消失了。"
    },
    {
        "id": "id_46_销声匿迹",
        "groupIndex": 46,
        "groupTitle": "与消失、 重现相关",
        "subGroup": "消失或失去",
        "word": "销声匿迹",
        "explanation": "销声：消除声音。匿迹：隐匿踪迹。指隐藏起来或不公开露面。"
    },
    {
        "id": "id_46_烟消云散",
        "groupIndex": 46,
        "groupTitle": "与消失、 重现相关",
        "subGroup": "消失或失去",
        "word": "烟消云散",
        "explanation": "比喻事物全部消失。"
    },
    {
        "id": "id_46_偃旗息鼓",
        "groupIndex": 46,
        "groupTitle": "与消失、 重现相关",
        "subGroup": "消失或失去",
        "word": "偃旗息鼓",
        "explanation": "偃：放倒。息：停息。放倒旗帜，停止击鼓，指军队为不暴露目标而隐蔽行动或停止作战。后也比喻事情中止。"
    },
    {
        "id": "id_46_死灰复燃",
        "groupIndex": 46,
        "groupTitle": "与消失、 重现相关",
        "subGroup": "消失后 又出现",
        "word": "死灰复燃",
        "explanation": "死灰：冷却了的灰。燃：烧。冷却的灰又重新烧起来。比喻失势的人又重新得势。也比喻已经消亡的事物又重新活动起来。多含贬义。",
        "tone": "贬义"
    },
    {
        "id": "id_46_卷土重来",
        "groupIndex": 46,
        "groupTitle": "与消失、 重现相关",
        "subGroup": "消失后 又出现",
        "word": "卷土重来",
        "explanation": "卷土：卷起尘土。形容人马奔跑之状。比喻失败以后又重新恢复势力。也比喻消失了的人或事物重新出现。（中性，多贬义）",
        "examTip": "中性，多贬义",
        "tone": "贬义"
    },
    {
        "id": "id_46_沉渣泛起",
        "groupIndex": 46,
        "groupTitle": "与消失、 重现相关",
        "subGroup": "消失后 又出现",
        "word": "沉渣泛起",
        "explanation": "渣：渣滓。泛：浮。已经沉到水底的渣滓又漂浮了起来。比喻已经绝迹了的腐朽、陈旧事物又重新出现。（贬义）",
        "examTip": "贬义",
        "tone": "贬义"
    },
    {
        "id": "id_46_土崩瓦解",
        "groupIndex": 46,
        "groupTitle": "与消失、 重现相关",
        "subGroup": "分裂",
        "word": "土崩瓦解",
        "explanation": "比喻事物的分裂。像土崩塌，瓦破碎一样，不可收拾。比喻彻底垮台。"
    },
    {
        "id": "id_46_分崩离析",
        "groupIndex": 46,
        "groupTitle": "与消失、 重现相关",
        "subGroup": "分裂",
        "word": "分崩离析",
        "explanation": "分：分开。崩：倒塌。离析：离散。形容家庭、集团、组织或国家分崩瓦解。"
    },
    {
        "id": "id_47_毋庸置疑",
        "groupIndex": 47,
        "groupTitle": "明显、含糊相关",
        "subGroup": "形容很明显",
        "word": "毋庸置疑",
        "explanation": "毋：无。庸：用。置疑：怀疑。用不着怀疑。"
    },
    {
        "id": "id_47_显而易见",
        "groupIndex": 47,
        "groupTitle": "明显、含糊相关",
        "subGroup": "形容很明显",
        "word": "显而易见",
        "explanation": "事情或道理非常明显，极容易看清楚。"
    },
    {
        "id": "id_47_不言而喻",
        "groupIndex": 47,
        "groupTitle": "明显、含糊相关",
        "subGroup": "形容很明显",
        "word": "不言而喻",
        "explanation": "喻：明白。不用说什么就能明白。"
    },
    {
        "id": "id_47_昭然若揭",
        "groupIndex": 47,
        "groupTitle": "明显、含糊相关",
        "subGroup": "形容很明显",
        "word": "昭然若揭",
        "explanation": "昭然：明显、显著的样子。揭：原意为高举，现也指揭开。形容真相毕露，所有一切都已显现了出来。"
    },
    {
        "id": "id_47_彰明较著",
        "groupIndex": 47,
        "groupTitle": "明显、含糊相关",
        "subGroup": "形容很明显",
        "word": "彰明较著",
        "explanation": "形容极其明显，很容易看清楚。"
    },
    {
        "id": "id_47_有目共睹",
        "groupIndex": 47,
        "groupTitle": "明显、含糊相关",
        "subGroup": "形容很明显",
        "word": "有目共睹",
        "explanation": "形容人人都可以看到，极其明显。"
    },
    {
        "id": "id_47_一目了然",
        "groupIndex": 47,
        "groupTitle": "明显、含糊相关",
        "subGroup": "形容很明显",
        "word": "一目了然",
        "explanation": "一眼就看得很清楚。形容事物、事情原委很清晰，一看就知道是怎么回事。",
        "extraGroups": [
            53
        ]
    },
    {
        "id": "id_47_大张旗鼓",
        "groupIndex": 47,
        "groupTitle": "明显、含糊相关",
        "subGroup": "形容很明显",
        "word": "大张旗鼓",
        "explanation": "形容进攻的声势和规模很大。也形容群众活动声势和规模很大。"
    },
    {
        "id": "id_47_语焉不详",
        "groupIndex": 47,
        "groupTitle": "明显、含糊相关",
        "subGroup": "形容不明显",
        "word": "语焉不详",
        "explanation": "虽然提到了，但说得不详细。"
    },
    {
        "id": "id_47_讳莫如深",
        "groupIndex": 47,
        "groupTitle": "明显、含糊相关",
        "subGroup": "形容不明显",
        "word": "讳莫如深",
        "explanation": "原意为事件重大，讳而不言。后指把事情隐瞒得很紧。"
    },
    {
        "id": "id_47_暗度陈仓",
        "groupIndex": 47,
        "groupTitle": "明显、含糊相关",
        "subGroup": "形容不明显",
        "word": "暗度陈仓",
        "explanation": "指暗中进行某种活动。"
    },
    {
        "id": "id_47_不露声色",
        "groupIndex": 47,
        "groupTitle": "明显、含糊相关",
        "subGroup": "形容不明显",
        "word": "不露声色",
        "explanation": "心里面的计划或者想法并不通过言语和面部表情直接表现出来。"
    },
    {
        "id": "id_47_闪烁其词",
        "groupIndex": 47,
        "groupTitle": "明显、含糊相关",
        "subGroup": "形容不明显",
        "word": "闪烁其词",
        "explanation": "指说话故意含糊其辞、回避真相或要害问题，带有遮掩或推诿的意味。"
    },
    {
        "id": "id_48_视而不见",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "不重视",
        "word": "视而不见",
        "explanation": "睁着眼睛看，却什么也没看见。指不注意，不重视。也指不理睬，看见了当作没看见。"
    },
    {
        "id": "id_48_置若罔闻",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "不重视",
        "word": "置若罔闻",
        "explanation": "置：放，指放在一边。若：好像。罔：没有。放在一边，好像没有听到。指不加理睬。"
    },
    {
        "id": "id_48_熟视无睹",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "不重视",
        "word": "熟视无睹",
        "explanation": "熟视：细看，经常看。睹：看见。看惯了就像没看见一样。也指对眼前的事物或现象漠不关心。"
    },
    {
        "id": "id_48_闭目塞听",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "不重视",
        "word": "闭目塞听",
        "explanation": "塞：堵塞。闭着眼睛，堵住耳朵。指不与外界接触，脱离实际。"
    },
    {
        "id": "id_48_充耳不闻",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "不重视",
        "word": "充耳不闻",
        "explanation": "充：塞住。形容故意不听别人的话。也形容对某些事漠不关心。（主观上故意或不重视）"
    },
    {
        "id": "id_48_置之不理",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "不重视",
        "word": "置之不理",
        "explanation": "置：放置。理：理睬。指放在一边而不予理睬。"
    },
    {
        "id": "id_48_嗤之以鼻",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "不重视",
        "word": "嗤之以鼻",
        "explanation": "嗤：讥笑。用鼻子发出笑声，表示轻蔑，不以为然。"
    },
    {
        "id": "id_48_视如敝屣",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "不重视",
        "word": "视如敝屣",
        "explanation": "敝屣：破鞋子。像破烂鞋子一样看待。比喻非常轻视。"
    },
    {
        "id": "id_48_不屑一顾",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "不重视",
        "word": "不屑一顾",
        "explanation": "不屑：认为不值得。顾：回头看。不值得一看，表示轻视、看不起。"
    },
    {
        "id": "id_48_束之高阁",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "不重视",
        "word": "束之高阁",
        "explanation": "阁：放东西的架子。把东西捆绑起来，放在高高的架子上。比喻弃置不用。（多形容有价值的东西）",
        "examTip": "多形容有价值的东西"
    },
    {
        "id": "id_48_爱不释手",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "重视",
        "word": "爱不释手",
        "explanation": "释：放下。喜爱得舍不得放手。"
    },
    {
        "id": "id_48_手不释卷",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "重视",
        "word": "手不释卷",
        "explanation": "手中一直拿着书籍片刻不放。形容勤勉好学或读书入迷。"
    },
    {
        "id": "id_48_视若珍宝",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "重视",
        "word": "视若珍宝",
        "explanation": "形容十分珍爱，将其当成无价之宝。"
    },
    {
        "id": "id_48_奉为圭臬",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "重视",
        "word": "奉为圭臬",
        "explanation": "奉：信奉，尊奉。圭臬：比喻法度或准则。指把某些事物或言论尊奉为准则。"
    },
    {
        "id": "id_48_举足轻重",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "是否重要",
        "word": "举足轻重",
        "explanation": "形容有实力，地位重要，能左右局势的发展。"
    },
    {
        "id": "id_48_无足轻重",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "是否重要",
        "word": "无足轻重",
        "explanation": "没有它并不轻些，有它也并不重些。指无关紧要。"
    },
    {
        "id": "id_48_细枝末节",
        "groupIndex": 48,
        "groupTitle": "重视、重要相关",
        "subGroup": "是否重要",
        "word": "细枝末节",
        "explanation": "比喻事情或问题的细小而无关紧要的部分。"
    },
    {
        "id": "id_49_驾轻就熟",
        "groupIndex": 49,
        "groupTitle": "熟悉、了解、知晓相关",
        "subGroup": "形容很熟悉",
        "word": "驾轻就熟",
        "explanation": "比喻对所做的事情熟悉，办起来容易。"
    },
    {
        "id": "id_49_轻车熟路",
        "groupIndex": 49,
        "groupTitle": "熟悉、了解、知晓相关",
        "subGroup": "形容很熟悉",
        "word": "轻车熟路",
        "explanation": "驾着负载很轻的车子，走熟悉的道路。比喻事情又轻松又熟悉，办起来很容易。"
    },
    {
        "id": "id_49_了如指掌",
        "groupIndex": 49,
        "groupTitle": "熟悉、了解、知晓相关",
        "subGroup": "形容很熟悉",
        "word": "了如指掌",
        "explanation": "了：明了，明白。指掌：指着手掌。指对事物的了解非常清楚，像把东西放在手掌里让人看一样。"
    },
    {
        "id": "id_49_耳熟能详",
        "groupIndex": 49,
        "groupTitle": "熟悉、了解、知晓相关",
        "subGroup": "形容很熟悉",
        "word": "耳熟能详",
        "explanation": "详：详细地说出来。指听得多了，也就能详尽地讲述出来。"
    },
    {
        "id": "id_49_如数家珍",
        "groupIndex": 49,
        "groupTitle": "熟悉、了解、知晓相关",
        "subGroup": "形容很熟悉",
        "word": "如数家珍",
        "explanation": "家珍：家中收藏的珍宝。如同数自己家藏的珍宝那样清楚。形容对所讲述的东西非常熟悉。"
    },
    {
        "id": "id_49_烂熟于心",
        "groupIndex": 49,
        "groupTitle": "熟悉、了解、知晓相关",
        "subGroup": "形容很熟悉",
        "word": "烂熟于心",
        "explanation": "烂：程度很深。心中有数，十分熟悉。"
    },
    {
        "id": "id_49_妇孺皆知",
        "groupIndex": 49,
        "groupTitle": "熟悉、了解、知晓相关",
        "subGroup": "谁都知道",
        "word": "妇孺皆知",
        "explanation": "孺：小孩。妇女、小孩全都知道。指众所周知。"
    },
    {
        "id": "id_49_家喻户晓",
        "groupIndex": 49,
        "groupTitle": "熟悉、了解、知晓相关",
        "subGroup": "谁都知道",
        "word": "家喻户晓",
        "explanation": "喻：知道，明白。家家户户都知道。形容人人皆知。"
    },
    {
        "id": "id_49_不甚了了",
        "groupIndex": 49,
        "groupTitle": "熟悉、了解、知晓相关",
        "subGroup": "不知道",
        "word": "不甚了了",
        "explanation": "指心里不太明白，不是很清楚。"
    },
    {
        "id": "id_49_默默无闻",
        "groupIndex": 49,
        "groupTitle": "熟悉、了解、知晓相关",
        "subGroup": "不知道",
        "word": "默默无闻",
        "explanation": "指做事无声无息，无人知晓，做了好事不声张，不图名利，没人知道。"
    },
    {
        "id": "id_49_鲜为人知",
        "groupIndex": 49,
        "groupTitle": "熟悉、了解、知晓相关",
        "subGroup": "不知道",
        "word": "鲜为人知",
        "explanation": "鲜：少。为：被。知：知道。很少有人知道。"
    },
    {
        "id": "id_49_匪夷所思",
        "groupIndex": 49,
        "groupTitle": "熟悉、了解、知晓相关",
        "subGroup": "难以想象、相信",
        "word": "匪夷所思",
        "explanation": "形容人的思想、言谈、技艺、事情等离奇，超出寻常，指行为举止离奇古怪，超出常情，不是一般人根据常理所能想象的。"
    },
    {
        "id": "id_49_不可思议",
        "groupIndex": 49,
        "groupTitle": "熟悉、了解、知晓相关",
        "subGroup": "难以想象、相信",
        "word": "不可思议",
        "explanation": "指无法想象，难以理解。"
    },
    {
        "id": "id_50_各持己见",
        "groupIndex": 50,
        "groupTitle": "看法 一致与否",
        "subGroup": "不同人群 不同态度",
        "word": "各持己见",
        "explanation": "持：抓住不放。各人都坚持自己的意见。"
    },
    {
        "id": "id_50_众说纷纭",
        "groupIndex": 50,
        "groupTitle": "看法 一致与否",
        "subGroup": "不同人群 不同态度",
        "word": "众说纷纭",
        "explanation": "纷纭：多而杂乱。人多嘴杂，议论纷纷。（侧重观点多）",
        "examTip": "侧重观点多"
    },
    {
        "id": "id_50_莫衷一是",
        "groupIndex": 50,
        "groupTitle": "看法 一致与否",
        "subGroup": "不同人群 不同态度",
        "word": "莫衷一是",
        "explanation": "莫：不能。衷：折衷，判断。是：对。不能判定哪个对，哪个不对。也指意见纷纭，分歧很大，不能得出一致的结论。（侧重观点难以统一）",
        "examTip": "侧重观点难以统一"
    },
    {
        "id": "id_50_不置可否",
        "groupIndex": 50,
        "groupTitle": "看法 一致与否",
        "subGroup": "不同人群 不同态度",
        "word": "不置可否",
        "explanation": "置：搁置，安放。可否：可以不可以。不说可以，也不说不可以。指不表明自己的态度。"
    },
    {
        "id": "id_50_模棱两可",
        "groupIndex": 50,
        "groupTitle": "看法 一致与否",
        "subGroup": "不同人群 不同态度",
        "word": "模棱两可",
        "explanation": "模棱：含糊，不明确。两可：可以这样，也可以那样。指不表示明确的态度，或没有明确的主张。"
    },
    {
        "id": "id_50_针锋相对",
        "groupIndex": 50,
        "groupTitle": "看法 一致与否",
        "subGroup": "不同人群 不同态度",
        "word": "针锋相对",
        "explanation": "针尖对锋芒。比喻双方在策略、论点及行动方式等方面尖锐对立。"
    },
    {
        "id": "id_50_各执一词",
        "groupIndex": 50,
        "groupTitle": "看法 一致与否",
        "subGroup": "不同人群 不同态度",
        "word": "各执一词",
        "explanation": "指不同的人或群体持有不同的说法或观点，且这些观点往往相互对立，强调多方观点的对立与争论。核心在于展现不同立场间的矛盾冲突，常用于描述公开争论或复杂局面。"
    },
    {
        "id": "id_50_见仁见智",
        "groupIndex": 50,
        "groupTitle": "看法 一致与否",
        "subGroup": "不同人群 不同态度",
        "word": "见仁见智",
        "explanation": "对同一事物或问题，不同的人因立场、角度或认知差异会产生不同的理解和看法。强调观点的主观性和多样性，常用于表达对分歧的包容态度。"
    },
    {
        "id": "id_50_人心所向",
        "groupIndex": 50,
        "groupTitle": "看法 一致与否",
        "subGroup": "众人对某一个人态度",
        "word": "人心所向",
        "explanation": "人民群众所拥护的、向往的事物或者方向。"
    },
    {
        "id": "id_50_不负众望",
        "groupIndex": 50,
        "groupTitle": "看法 一致与否",
        "subGroup": "众人对某一个人态度",
        "word": "不负众望",
        "explanation": "为人所信服，很争气，不辜负大家的期望。"
    },
    {
        "id": "id_50_不孚众望",
        "groupIndex": 50,
        "groupTitle": "看法 一致与否",
        "subGroup": "众人对某一个人态度",
        "word": "不孚众望",
        "explanation": "孚：信服。不能使群众信服。"
    },
    {
        "id": "id_51_一孔之见",
        "groupIndex": 51,
        "groupTitle": "从细节 看全貌",
        "subGroup": "看法片面",
        "word": "一孔之见",
        "explanation": "从一个小孔里看到的事物。比喻片面的观点见解。多谦称自己的看法。"
    },
    {
        "id": "id_51_管窥蠡测",
        "groupIndex": 51,
        "groupTitle": "从细节 看全貌",
        "subGroup": "看法片面",
        "word": "管窥蠡测",
        "explanation": "管中视天，以瓢量海水，比喻眼光狭小，见识不广或不自量力。（中性词）（侧重整体与部分对比）",
        "examTip": "中性词 · 侧重整体与部分对比",
        "tone": "中性"
    },
    {
        "id": "id_51_盲人摸象",
        "groupIndex": 51,
        "groupTitle": "从细节 看全貌",
        "subGroup": "看法片面",
        "word": "盲人摸象",
        "explanation": "比喻看问题不全面，以偏概全。（现更多用字面义，形容做一件事毫无头绪地摸索）",
        "examTip": "现更多用字面义，形容做一件事毫无头绪地摸索"
    },
    {
        "id": "id_51_管中窥豹",
        "groupIndex": 51,
        "groupTitle": "从细节 看全貌",
        "subGroup": "看法片面",
        "word": "管中窥豹",
        "explanation": "从管中看豹。比喻见识狭小，看不到全面。（也可以比喻只看事物的一部分而推测全貌）（中性词）（侧重整体与部分对比）",
        "examTip": "也可以比喻只看事物的一部分而推测全貌 · 中性词 · 侧重整体与部分对比",
        "tone": "中性"
    },
    {
        "id": "id_51_坐井观天",
        "groupIndex": 51,
        "groupTitle": "从细节 看全貌",
        "subGroup": "看法片面",
        "word": "坐井观天",
        "explanation": "比喻眼界不开阔，见识不广。"
    },
    {
        "id": "id_51_一叶障目",
        "groupIndex": 51,
        "groupTitle": "从细节 看全貌",
        "subGroup": "看法片面",
        "word": "一叶障目",
        "explanation": "眼睛被一片树叶挡住，指看不到事物的全貌。"
    },
    {
        "id": "id_51_断章取义",
        "groupIndex": 51,
        "groupTitle": "从细节 看全貌",
        "subGroup": "看法片面",
        "word": "断章取义",
        "explanation": "引用他人文章或谈话，只截取其中一段的意思，而不顾全文或原意。"
    },
    {
        "id": "id_51_一叶知秋",
        "groupIndex": 51,
        "groupTitle": "从细节 看全貌",
        "subGroup": "能从小处 推全局",
        "word": "一叶知秋",
        "explanation": "比喻发现一点预兆就知道事物将来的发展趋向。（侧重从预兆推知未来）",
        "examTip": "侧重从预兆推知未来"
    },
    {
        "id": "id_51_见微知著",
        "groupIndex": 51,
        "groupTitle": "从细节 看全貌",
        "subGroup": "能从小处 推全局",
        "word": "见微知著",
        "explanation": "指看到事物的苗头，就能知道它的未来发展趋势和实质。（侧重大小对比）",
        "examTip": "侧重大小对比"
    },
    {
        "id": "id_52_绘声绘色",
        "groupIndex": 52,
        "groupTitle": "“演”相关",
        "subGroup": "形容 表演呈现",
        "word": "绘声绘色",
        "explanation": "形容描写、叙事生动逼真。"
    },
    {
        "id": "id_52_活灵活现",
        "groupIndex": 52,
        "groupTitle": "“演”相关",
        "subGroup": "形容 表演呈现",
        "word": "活灵活现",
        "explanation": "形容神情逼真、传神，使人有亲眼所见的感觉。"
    },
    {
        "id": "id_52_惟妙惟肖",
        "groupIndex": 52,
        "groupTitle": "“演”相关",
        "subGroup": "形容 表演呈现",
        "word": "惟妙惟肖",
        "explanation": "形容描写、模仿得非常逼真。"
    },
    {
        "id": "id_52_栩栩如生",
        "groupIndex": 52,
        "groupTitle": "“演”相关",
        "subGroup": "形容 表演呈现",
        "word": "栩栩如生",
        "explanation": "指艺术形象非常逼真，如同活的一样。"
    },
    {
        "id": "id_52_有声有色",
        "groupIndex": 52,
        "groupTitle": "“演”相关",
        "subGroup": "形容 表演呈现",
        "word": "有声有色",
        "explanation": "形容说话或表演精彩生动。"
    },
    {
        "id": "id_52_一板一眼",
        "groupIndex": 52,
        "groupTitle": "“演”相关",
        "subGroup": "形容 表演呈现",
        "word": "一板一眼",
        "explanation": "比喻言行、行动有条理或合规矩。也指做事死板，不懂得灵活掌握。"
    },
    {
        "id": "id_53_远见卓识",
        "groupIndex": 53,
        "groupTitle": "看事情透彻",
        "subGroup": "见解 精准正确",
        "word": "远见卓识",
        "explanation": "有远大的眼光和卓越的见解。"
    },
    {
        "id": "id_53_真知灼见",
        "groupIndex": 53,
        "groupTitle": "看事情透彻",
        "subGroup": "见解 精准正确",
        "word": "真知灼见",
        "explanation": "（灼:明白，透彻）指正确而透彻的认识，高明的见解。"
    },
    {
        "id": "id_53_鞭辟入里",
        "groupIndex": 53,
        "groupTitle": "看事情透彻",
        "subGroup": "见解 精准正确",
        "word": "鞭辟入里",
        "explanation": "形容做学问切实，今多形容分析问题透彻，切中要害。"
    },
    {
        "id": "id_53_一针见血",
        "groupIndex": 53,
        "groupTitle": "看事情透彻",
        "subGroup": "见解 精准正确",
        "word": "一针见血",
        "explanation": "比喻说话直截了当，切中要害。"
    },
    {
        "id": "id_53_一语中的",
        "groupIndex": 53,
        "groupTitle": "看事情透彻",
        "subGroup": "见解 精准正确",
        "word": "一语中的",
        "explanation": "指一句话就说中要害，一句话就说清了事情的重点。"
    },
    {
        "id": "id_53_一语成谶",
        "groupIndex": 53,
        "groupTitle": "看事情透彻",
        "subGroup": "见解 精准正确",
        "word": "一语成谶",
        "explanation": "就是一句（不好的）话说中了，就是“不幸而言中”（不吉利的事情，诅咒别人似的）"
    },
    {
        "id": "id_53_字字珠玑",
        "groupIndex": 53,
        "groupTitle": "看事情透彻",
        "subGroup": "见解 精准正确",
        "word": "字字珠玑",
        "explanation": "比喻说话或文章的词句非常优美，就像每个字都是珍贵的珍珠一样。"
    },
    {
        "id": "id_53_洞若观火",
        "groupIndex": 53,
        "groupTitle": "看事情透彻",
        "subGroup": "看事情透彻",
        "word": "洞若观火",
        "explanation": "洞：透彻。指清楚得就像看火一样，形容观察事物透彻分明。"
    },
    {
        "id": "id_53_明察秋毫",
        "groupIndex": 53,
        "groupTitle": "看事情透彻",
        "subGroup": "看事情透彻",
        "word": "明察秋毫",
        "explanation": "形容人精明，目光敏锐，能洞察一切。"
    },
    {
        "id": "id_53_一览无余",
        "groupIndex": 53,
        "groupTitle": "看事情透彻",
        "subGroup": "看事情透彻",
        "word": "一览无余",
        "explanation": "览：看。余：剩余。形容一下子就可以看清楚。（侧重看的全）",
        "examTip": "侧重看的全"
    },
    {
        "id": "id_54_巧夺天工",
        "groupIndex": 54,
        "groupTitle": "技艺精湛",
        "subGroup": "技艺 十分精湛",
        "word": "巧夺天工",
        "explanation": "夺：压倒，胜过。人工的精巧胜过天然。形容技艺精妙高超。"
    },
    {
        "id": "id_54_精雕细琢",
        "groupIndex": 54,
        "groupTitle": "技艺精湛",
        "subGroup": "技艺 十分精湛",
        "word": "精雕细琢",
        "explanation": "精心细致地雕刻琢磨。形容做事仔细用心。多指艺术品的创作。"
    },
    {
        "id": "id_54_鬼斧神工",
        "groupIndex": 54,
        "groupTitle": "技艺精湛",
        "subGroup": "技艺 十分精湛",
        "word": "鬼斧神工",
        "explanation": "形容技艺高超神妙。（侧重非人工的）",
        "examTip": "侧重非人工的"
    },
    {
        "id": "id_54_炉火纯青",
        "groupIndex": 54,
        "groupTitle": "技艺精湛",
        "subGroup": "技艺 十分精湛",
        "word": "炉火纯青",
        "explanation": "比喻功夫达到了纯熟完美的境界。"
    },
    {
        "id": "id_54_登堂入室",
        "groupIndex": 54,
        "groupTitle": "技艺精湛",
        "subGroup": "技艺 十分精湛",
        "word": "登堂入室",
        "explanation": "比喻学识由浅入深，逐步达到很高的成就。",
        "extraGroups": [
            66
        ]
    },
    {
        "id": "id_54_登峰造极",
        "groupIndex": 54,
        "groupTitle": "技艺精湛",
        "subGroup": "技艺 十分精湛",
        "word": "登峰造极",
        "explanation": "比喻学问、技艺等已达到最高的境界。"
    },
    {
        "id": "id_54_目无全牛",
        "groupIndex": 54,
        "groupTitle": "技艺精湛",
        "subGroup": "技艺 十分精湛",
        "word": "目无全牛",
        "explanation": "比喻技艺熟练到了得心应手的境界。"
    },
    {
        "id": "id_55_大有可为",
        "groupIndex": 55,
        "groupTitle": "对事情的 态度与评价",
        "subGroup": "对人或事的评价",
        "word": "大有可为",
        "explanation": "比喻指前途极有希望，值得去做。"
    },
    {
        "id": "id_55_无可厚非",
        "groupIndex": 55,
        "groupTitle": "对事情的 态度与评价",
        "subGroup": "对人或事的评价",
        "word": "无可厚非",
        "explanation": "不可过分指责，表示虽有缺点，但是可以理解或原谅。"
    },
    {
        "id": "id_55_无可非议",
        "groupIndex": 55,
        "groupTitle": "对事情的 态度与评价",
        "subGroup": "对人或事的评价",
        "word": "无可非议",
        "explanation": "没有什么可以指责的，表示言行合乎情理。可用来形容人、事、思想、行动、品质等。"
    },
    {
        "id": "id_55_差强人意",
        "groupIndex": 55,
        "groupTitle": "对事情的 态度与评价",
        "subGroup": "对人或事的评价",
        "word": "差强人意",
        "explanation": "差：尚，稍微。强：振奋。还算能振奋心意。形容大致上还能够令人满意。"
    },
    {
        "id": "id_55_毋庸讳言",
        "groupIndex": 55,
        "groupTitle": "对事情的 态度与评价",
        "subGroup": "对人或事的评价",
        "word": "毋庸讳言",
        "explanation": "指用不着隐讳，可以直说的内容。毋庸指不用。"
    },
    {
        "id": "id_55_缄口不言",
        "groupIndex": 55,
        "groupTitle": "对事情的 态度与评价",
        "subGroup": "对人或事的评价",
        "word": "缄口不言",
        "explanation": "缄：封闭。言：说话。封住嘴巴，不开口说话。"
    },
    {
        "id": "id_55_乏善可陈",
        "groupIndex": 55,
        "groupTitle": "对事情的 态度与评价",
        "subGroup": "对人或事的评价",
        "word": "乏善可陈",
        "explanation": "善：良好成绩。陈：陈述，告诉。指没有什么好的可以称道的。"
    },
    {
        "id": "id_56_身无长物",
        "groupIndex": 56,
        "groupTitle": "“钱”相关",
        "subGroup": "贫穷",
        "word": "身无长物",
        "explanation": "除自身外再没有多余的东西。形容贫穷。"
    },
    {
        "id": "id_56_一文不名",
        "groupIndex": 56,
        "groupTitle": "“钱”相关",
        "subGroup": "贫穷",
        "word": "一文不名",
        "explanation": "形容人非常贫困，一文钱都没有。"
    },
    {
        "id": "id_56_一穷二白",
        "groupIndex": 56,
        "groupTitle": "“钱”相关",
        "subGroup": "贫穷",
        "word": "一穷二白",
        "explanation": "穷：指物质基础差。白：指文化和科学落后。比喻基础差，底子薄。"
    },
    {
        "id": "id_56_积贫积弱",
        "groupIndex": 56,
        "groupTitle": "“钱”相关",
        "subGroup": "贫穷",
        "word": "积贫积弱",
        "explanation": "长期积累的贫困衰弱，形容极度的贫困和弱小。或指以前的行为导致现在的衰弱局面。"
    },
    {
        "id": "id_56_筚门圭窦",
        "groupIndex": 56,
        "groupTitle": "“钱”相关",
        "subGroup": "贫穷",
        "word": "筚门圭窦",
        "explanation": "形容住室极其简陋。"
    },
    {
        "id": "id_56_桑枢瓮牖",
        "groupIndex": 56,
        "groupTitle": "“钱”相关",
        "subGroup": "贫穷",
        "word": "桑枢瓮牖",
        "explanation": "用桑树做门轴，用瓦罐做窗户。比喻贫苦之家。"
    },
    {
        "id": "id_56_肥马轻裘",
        "groupIndex": 56,
        "groupTitle": "“钱”相关",
        "subGroup": "富有",
        "word": "肥马轻裘",
        "explanation": "裘：皮衣。骑肥壮的马，穿轻暖的皮衣。形容阔绰。"
    },
    {
        "id": "id_56_钟鸣鼎食",
        "groupIndex": 56,
        "groupTitle": "“钱”相关",
        "subGroup": "富有",
        "word": "钟鸣鼎食",
        "explanation": "击钟列鼎而食。形容贵族的豪华排场。"
    },
    {
        "id": "id_56_养尊处优",
        "groupIndex": 56,
        "groupTitle": "“钱”相关",
        "subGroup": "富有",
        "word": "养尊处优",
        "explanation": "指生活在有人伺候、条件优裕的环境中。"
    },
    {
        "id": "id_57_凤毛麟角",
        "groupIndex": 57,
        "groupTitle": "数量多与少",
        "subGroup": "形容少",
        "word": "凤毛麟角",
        "explanation": "比喻珍贵而稀少的人或事物。"
    },
    {
        "id": "id_57_寥若晨星",
        "groupIndex": 57,
        "groupTitle": "数量多与少",
        "subGroup": "形容少",
        "word": "寥若晨星",
        "explanation": "稀少得好像清晨的星星一样。形容很少。"
    },
    {
        "id": "id_57_车载斗量",
        "groupIndex": 57,
        "groupTitle": "数量多与少",
        "subGroup": "形容多",
        "word": "车载斗量",
        "explanation": "比喻数量多，不可胜数，多指不足为奇，很常见。"
    },
    {
        "id": "id_57_不胜枚举",
        "groupIndex": 57,
        "groupTitle": "数量多与少",
        "subGroup": "形容多",
        "word": "不胜枚举",
        "explanation": "不能够一个一个地全部列举出来。形容数量很多。（多用于形容举例子/枚举时）",
        "examTip": "多用于形容举例子/枚举时"
    },
    {
        "id": "id_57_俯拾即是",
        "groupIndex": 57,
        "groupTitle": "数量多与少",
        "subGroup": "形容多",
        "word": "俯拾即是",
        "explanation": "形容到处都有，很容易取得。"
    },
    {
        "id": "id_57_数不胜数",
        "groupIndex": 57,
        "groupTitle": "数量多与少",
        "subGroup": "形容多",
        "word": "数不胜数",
        "explanation": "形容数量极多，数也数不完。"
    },
    {
        "id": "id_57_不一而足",
        "groupIndex": 57,
        "groupTitle": "数量多与少",
        "subGroup": "形容多",
        "word": "不一而足",
        "explanation": "不是一事一物能够使之满足的。后也用来形容所说的事物或现象不止一种，而是很多，不能一一列举。"
    },
    {
        "id": "id_57_五花八门",
        "groupIndex": 57,
        "groupTitle": "数量多与少",
        "subGroup": "形容多",
        "word": "五花八门",
        "explanation": "比喻变化多端或花样繁多。"
    },
    {
        "id": "id_57_包罗万象",
        "groupIndex": 57,
        "groupTitle": "数量多与少",
        "subGroup": "形容多",
        "word": "包罗万象",
        "explanation": "形容内容丰富，应有尽有。"
    },
    {
        "id": "id_57_林林总总",
        "groupIndex": 57,
        "groupTitle": "数量多与少",
        "subGroup": "形容多",
        "word": "林林总总",
        "explanation": "林林：众多的样子。总总：众多而杂乱的样子。形容众多。"
    },
    {
        "id": "id_57_汗牛充栋",
        "groupIndex": 57,
        "groupTitle": "数量多与少",
        "subGroup": "形容书多",
        "word": "汗牛充栋",
        "explanation": "形容藏书或者著作极多。"
    },
    {
        "id": "id_57_浩如烟海",
        "groupIndex": 57,
        "groupTitle": "数量多与少",
        "subGroup": "形容书多",
        "word": "浩如烟海",
        "explanation": "形容事物（多指书籍、文献等）数量繁多，极其丰富。"
    },
    {
        "id": "id_57_卷帙浩繁",
        "groupIndex": 57,
        "groupTitle": "数量多与少",
        "subGroup": "形容书多",
        "word": "卷帙浩繁",
        "explanation": "形容书籍很多或一部书的篇幅很长。"
    },
    {
        "id": "id_58_如出一辙",
        "groupIndex": 58,
        "groupTitle": "相同与不同",
        "subGroup": "一样",
        "word": "如出一辙",
        "explanation": "好像出自同一车辙。比喻两种事物非常相似。（或两种以上事物）"
    },
    {
        "id": "id_58_不约而同",
        "groupIndex": 58,
        "groupTitle": "相同与不同",
        "subGroup": "没沟通过却得出同样的结果",
        "word": "不约而同",
        "explanation": "原意是事先没有约定而一齐前来会合。后用来指没有事先商量约定而彼此的看法或言行相同。（侧重行为上）",
        "examTip": "侧重行为上"
    },
    {
        "id": "id_58_不谋而合",
        "groupIndex": 58,
        "groupTitle": "相同与不同",
        "subGroup": "没沟通过却得出同样的结果",
        "word": "不谋而合",
        "explanation": "谋：商量。合：相同。事先没有商量而彼此的做法或意见却相同。（侧重思想上）",
        "examTip": "侧重思想上"
    },
    {
        "id": "id_58_殊途同归",
        "groupIndex": 58,
        "groupTitle": "相同与不同",
        "subGroup": "没沟通过却得出同样的结果",
        "word": "殊途同归",
        "explanation": "殊：不同的。途：道路，途径。归：趋向。从不同的道路，走到同一个目的地。比喻采取不同的方法而得到相同的结果。"
    },
    {
        "id": "id_58_异曲同工",
        "groupIndex": 58,
        "groupTitle": "相同与不同",
        "subGroup": "没沟通过却得出同样的结果",
        "word": "异曲同工",
        "explanation": "曲：曲调。工：工巧，精致。比喻不同人的文艺作品同样精彩。也比喻不同的做法有同样的好的效果。"
    },
    {
        "id": "id_58_大相径庭",
        "groupIndex": 58,
        "groupTitle": "相同与不同",
        "subGroup": "不同",
        "word": "大相径庭",
        "explanation": "指彼此相差很远或截然不同。"
    },
    {
        "id": "id_58_泾渭分明",
        "groupIndex": 58,
        "groupTitle": "相同与不同",
        "subGroup": "不同",
        "word": "泾渭分明",
        "explanation": "比喻界限清楚、是非分明。"
    },
    {
        "id": "id_58_相去甚远",
        "groupIndex": 58,
        "groupTitle": "相同与不同",
        "subGroup": "差距大",
        "word": "相去甚远",
        "explanation": "互相之间存在很大差异和距离。"
    },
    {
        "id": "id_58_判若云泥",
        "groupIndex": 58,
        "groupTitle": "相同与不同",
        "subGroup": "差距大",
        "word": "判若云泥",
        "explanation": "高低差别就像天上的云彩和地下的泥土那样悬殊。"
    },
    {
        "id": "id_58_天壤之别",
        "groupIndex": 58,
        "groupTitle": "相同与不同",
        "subGroup": "差距大",
        "word": "天壤之别",
        "explanation": "指高天和平地的区别。极言差别之大。"
    },
    {
        "id": "id_58_各有千秋",
        "groupIndex": 58,
        "groupTitle": "相同与不同",
        "subGroup": "不分高下",
        "word": "各有千秋",
        "explanation": "各自有其可以长久流传的价值。也比喻各有各的优点和特色。"
    },
    {
        "id": "id_58_平分秋色",
        "groupIndex": 58,
        "groupTitle": "相同与不同",
        "subGroup": "不分高下",
        "word": "平分秋色",
        "explanation": "原指昼和夜平均分占秋天景色。后比喻双方各得一半。也比喻两方平手，不分上下。"
    },
    {
        "id": "id_58_分庭抗礼",
        "groupIndex": 58,
        "groupTitle": "相同与不同",
        "subGroup": "不分高下",
        "word": "分庭抗礼",
        "explanation": "庭：庭院。抗：对等。客人与主人分立在庭的两侧，以平等的地位相对行礼。后用来比喻彼此地位或势力相等，平起平坐或互相对立。"
    },
    {
        "id": "id_59_蔚为大观",
        "groupIndex": 59,
        "groupTitle": "与观看欣赏相关",
        "subGroup": "美好事物（主语是物）",
        "word": "蔚为大观",
        "explanation": "蔚：茂盛。大观：盛大的景象。发展成为盛大壮观的景象。形容事物美好繁多，给人一种盛大的印象。（与“洋洋大观”同义，题目中不互为干扰项）"
    },
    {
        "id": "id_59_洋洋大观",
        "groupIndex": 59,
        "groupTitle": "与观看欣赏相关",
        "subGroup": "美好事物（主语是物）",
        "word": "洋洋大观",
        "explanation": "洋洋：盛大、众多的样子。大观：丰富多彩的景象。形容美好的事物众多丰盛。（与“蔚为大观”同义，题目中不互为干扰项）"
    },
    {
        "id": "id_59_琳琅满目",
        "groupIndex": 59,
        "groupTitle": "与观看欣赏相关",
        "subGroup": "美好事物（主语是物）",
        "word": "琳琅满目",
        "explanation": "琳琅：美玉。所见皆美玉。比喻杰出人才、好文章或精美物品很多。（多形容商品）",
        "examTip": "多形容商品"
    },
    {
        "id": "id_59_引人入胜",
        "groupIndex": 59,
        "groupTitle": "与观看欣赏相关",
        "subGroup": "美好事物（主语是物）",
        "word": "引人入胜",
        "explanation": "引：吸引。胜：胜地。带人进入风景优美的地方。形容风景、作品很吸引人。"
    },
    {
        "id": "id_59_叹为观止",
        "groupIndex": 59,
        "groupTitle": "与观看欣赏相关",
        "subGroup": "对美景欣赏（主语是人）",
        "word": "叹为观止",
        "explanation": "叹：赞叹。观止：看到这里就停止，不再看别的了，称赞所看的事物尽善尽美。赞美所看到的事物好到了极点。"
    },
    {
        "id": "id_59_赏心悦目",
        "groupIndex": 59,
        "groupTitle": "与观看欣赏相关",
        "subGroup": "对美景欣赏（主语是人）",
        "word": "赏心悦目",
        "explanation": "悦目：看了舒服。指看到美好的景色而心情愉快。"
    },
    {
        "id": "id_59_目不暇接",
        "groupIndex": 59,
        "groupTitle": "与观看欣赏相关",
        "subGroup": "对美景欣赏（主语是人）",
        "word": "目不暇接",
        "explanation": "暇：空闲。接：接触。眼睛来不及看。形容吸引人的事物很多，看不过来。（主语是人）",
        "examTip": "主语是人"
    },
    {
        "id": "id_59_眼花缭乱",
        "groupIndex": 59,
        "groupTitle": "与观看欣赏相关",
        "subGroup": "对美景欣赏（主语是人）",
        "word": "眼花缭乱",
        "explanation": "缭乱：纷乱。因看到繁杂的事物而感到迷乱。（主语是人）",
        "examTip": "主语是人"
    },
    {
        "id": "id_59_心驰神往",
        "groupIndex": 59,
        "groupTitle": "与观看欣赏相关",
        "subGroup": "对美景欣赏（主语是人）",
        "word": "心驰神往",
        "explanation": "驰：奔驰。心神奔向所向往的事物。形容一心向往。"
    },
    {
        "id": "id_59_魂牵梦萦",
        "groupIndex": 59,
        "groupTitle": "与观看欣赏相关",
        "subGroup": "对美景欣赏（主语是人）",
        "word": "魂牵梦萦",
        "explanation": "在梦魂中还牵挂萦绕着。形容思念深切，无法排遣。"
    },
    {
        "id": "id_60_噤若寒蝉",
        "groupIndex": 60,
        "groupTitle": "顾忌和 无所顾忌",
        "subGroup": "有顾虑",
        "word": "噤若寒蝉",
        "explanation": "比喻因害怕有所顾虑而不敢说话。"
    },
    {
        "id": "id_60_谈虎色变",
        "groupIndex": 60,
        "groupTitle": "顾忌和 无所顾忌",
        "subGroup": "有顾虑",
        "word": "谈虎色变",
        "explanation": "比喻一提起可怕的事情，脸色就变了。"
    },
    {
        "id": "id_60_畏首畏尾",
        "groupIndex": 60,
        "groupTitle": "顾忌和 无所顾忌",
        "subGroup": "有顾虑",
        "word": "畏首畏尾",
        "explanation": "形容做事胆小，多所猜忌顾虑，畏缩不前。"
    },
    {
        "id": "id_60_投鼠忌器",
        "groupIndex": 60,
        "groupTitle": "顾忌和 无所顾忌",
        "subGroup": "有顾虑",
        "word": "投鼠忌器",
        "explanation": "比喻做事有顾忌，不敢放手干。"
    },
    {
        "id": "id_60_肆意妄为",
        "groupIndex": 60,
        "groupTitle": "顾忌和 无所顾忌",
        "subGroup": "毫无顾忌",
        "word": "肆意妄为",
        "explanation": "指不顾一切由着自己的性子胡作非为。"
    },
    {
        "id": "id_60_肆无忌惮",
        "groupIndex": 60,
        "groupTitle": "顾忌和 无所顾忌",
        "subGroup": "毫无顾忌",
        "word": "肆无忌惮",
        "explanation": "非常放肆，毫无顾忌和畏惧。"
    },
    {
        "id": "id_61_侃侃而谈",
        "groupIndex": 61,
        "groupTitle": "“说”相关",
        "subGroup": "形容 说话言辞",
        "word": "侃侃而谈",
        "explanation": "侃侃：理直气壮，从容不迫。形容理直气壮、从容不迫地说话。（褒义词）",
        "examTip": "褒义词",
        "tone": "褒义"
    },
    {
        "id": "id_61_高谈阔论",
        "groupIndex": 61,
        "groupTitle": "“说”相关",
        "subGroup": "形容 说话言辞",
        "word": "高谈阔论",
        "explanation": "指漫无边际地大发言论。（多含贬义）",
        "examTip": "多含贬义",
        "tone": "贬义"
    },
    {
        "id": "id_61_夸夸其谈",
        "groupIndex": 61,
        "groupTitle": "“说”相关",
        "subGroup": "形容 说话言辞",
        "word": "夸夸其谈",
        "explanation": "说话或写文章浮夸、不切实际。"
    },
    {
        "id": "id_61_口若悬河",
        "groupIndex": 61,
        "groupTitle": "“说”相关",
        "subGroup": "形容 说话言辞",
        "word": "口若悬河",
        "explanation": "说话滔滔不绝，像河水倾泄一样，形容能说善辩，话语不断。"
    },
    {
        "id": "id_61_巧舌如簧",
        "groupIndex": 61,
        "groupTitle": "“说”相关",
        "subGroup": "形容 说话言辞",
        "word": "巧舌如簧",
        "explanation": "舌头灵巧，能言善辩，形容能说会道，善于狡辩。"
    },
    {
        "id": "id_61_巧言令色",
        "groupIndex": 61,
        "groupTitle": "“说”相关",
        "subGroup": "形容 说话言辞",
        "word": "巧言令色",
        "explanation": "形容那些擅长使用花言巧语和伪善的面容来取悦他人的人。（含贬义）",
        "examTip": "含贬义",
        "tone": "贬义"
    },
    {
        "id": "id_61_娓娓道来",
        "groupIndex": 61,
        "groupTitle": "“说”相关",
        "subGroup": "形容 说话言辞",
        "word": "娓娓道来",
        "explanation": "是一种说话的方式，意思是不紧不慢地、从容地讲述。"
    },
    {
        "id": "id_61_信口雌黄",
        "groupIndex": 61,
        "groupTitle": "“说”相关",
        "subGroup": "形容 说话言辞",
        "word": "信口雌黄",
        "explanation": "比喻不顾事实，随口乱说。"
    },
    {
        "id": "id_61_人云亦云",
        "groupIndex": 61,
        "groupTitle": "“说”相关",
        "subGroup": "学别人",
        "word": "人云亦云",
        "explanation": "云：说。人家怎么说，自己也跟着怎么说。指没有主见或创见。（侧重于说）",
        "examTip": "侧重于说"
    },
    {
        "id": "id_61_拾人牙慧",
        "groupIndex": 61,
        "groupTitle": "“说”相关",
        "subGroup": "学别人",
        "word": "拾人牙慧",
        "explanation": "拾：捡取。牙慧：指别人说过的话。比喻袭用他人的意见或言论。"
    },
    {
        "id": "id_61_推心置腹",
        "groupIndex": 61,
        "groupTitle": "“说”相关",
        "subGroup": "形容坦诚",
        "word": "推心置腹",
        "explanation": "把赤诚的心交给人家。比喻真心待人。"
    },
    {
        "id": "id_61_开诚布公",
        "groupIndex": 61,
        "groupTitle": "“说”相关",
        "subGroup": "形容坦诚",
        "word": "开诚布公",
        "explanation": "表示坦白无私，真诚相待，能诚恳坦率地提出自己的看法。"
    },
    {
        "id": "id_61_披肝沥胆",
        "groupIndex": 61,
        "groupTitle": "“说”相关",
        "subGroup": "形容坦诚",
        "word": "披肝沥胆",
        "explanation": "比喻对人对事非常忠诚。"
    },
    {
        "id": "id_61_老调重弹",
        "groupIndex": 61,
        "groupTitle": "“说”相关",
        "subGroup": "重复性表达",
        "word": "老调重弹",
        "explanation": "比喻已经说过的话再说过，也指说话或文章没有新意。"
    },
    {
        "id": "id_61_陈词滥调",
        "groupIndex": 61,
        "groupTitle": "“说”相关",
        "subGroup": "重复性表达",
        "word": "陈词滥调",
        "explanation": "陈旧、空泛、不切实际的论调。"
    },
    {
        "id": "id_61_老生常谈",
        "groupIndex": 61,
        "groupTitle": "“说”相关",
        "subGroup": "重复性表达",
        "word": "老生常谈",
        "explanation": "比喻听厌了的没有新鲜意思的话。（也做中性）",
        "examTip": "也做中性",
        "tone": "中性"
    },
    {
        "id": "id_62_此起彼伏",
        "groupIndex": 62,
        "groupTitle": "“听”相关",
        "subGroup": "声音 到处都是",
        "word": "此起彼伏",
        "explanation": "表示频繁地出现或产生。（多形容声音或事物接连不断出现）",
        "examTip": "多形容声音或事物接连不断出现"
    },
    {
        "id": "id_62_经久不息",
        "groupIndex": 62,
        "groupTitle": "“听”相关",
        "subGroup": "声音 到处都是",
        "word": "经久不息",
        "explanation": "经过长时间停不下来。"
    },
    {
        "id": "id_62_震耳欲聋",
        "groupIndex": 62,
        "groupTitle": "“听”相关",
        "subGroup": "声音大",
        "word": "震耳欲聋",
        "explanation": "形容声音很大，耳朵都快震聋了。"
    },
    {
        "id": "id_62_人声鼎沸",
        "groupIndex": 62,
        "groupTitle": "“听”相关",
        "subGroup": "声音大",
        "word": "人声鼎沸",
        "explanation": "形容人群的声音吵吵嚷嚷，就像煮开了锅一样。"
    },
    {
        "id": "id_62_沸反盈天",
        "groupIndex": 62,
        "groupTitle": "“听”相关",
        "subGroup": "声音大",
        "word": "沸反盈天",
        "explanation": "像沸腾的水那样翻滚着，响声充满了空间。形容喧哗吵闹，一片混乱。（程度稍重）",
        "examTip": "程度稍重"
    },
    {
        "id": "id_62_穿云裂石",
        "groupIndex": 62,
        "groupTitle": "“听”相关",
        "subGroup": "声音大",
        "word": "穿云裂石",
        "explanation": "穿破云天，震裂石头。形容声音高亢嘹亮。"
    },
    {
        "id": "id_63_妄自菲薄",
        "groupIndex": 63,
        "groupTitle": "自我评价 不当",
        "subGroup": "形容自卑",
        "word": "妄自菲薄",
        "explanation": "妄：不合理地，无根据地。菲薄：轻视，瞧不起。毫无根据地小看自己。形容自轻自贱。"
    },
    {
        "id": "id_63_自惭形秽",
        "groupIndex": 63,
        "groupTitle": "自我评价 不当",
        "subGroup": "形容自卑",
        "word": "自惭形秽",
        "explanation": "惭：惭愧。形：形象，模样。秽：邪恶，丑陋。因为自己模样丑陋而感到惭愧。也泛指自己觉得不如别人而感到惭愧。"
    },
    {
        "id": "id_63_自暴自弃",
        "groupIndex": 63,
        "groupTitle": "自我评价 不当",
        "subGroup": "形容自卑",
        "word": "自暴自弃",
        "explanation": "暴：损害。弃：抛弃。指自己糟蹋自己，自己看不起自己，甘心于落后。（程度较重）",
        "examTip": "程度较重"
    },
    {
        "id": "id_63_自怨自艾",
        "groupIndex": 63,
        "groupTitle": "自我评价 不当",
        "subGroup": "形容自卑",
        "word": "自怨自艾",
        "explanation": "自怨：悔恨自己的错误。自艾：改正自己的错误。原指悔恨并且改正自己的错误，后多指悔恨。（埋怨自己）"
    },
    {
        "id": "id_63_怨天尤人",
        "groupIndex": 63,
        "groupTitle": "自我评价 不当",
        "subGroup": "形容自卑",
        "word": "怨天尤人",
        "explanation": "怨：怨恨。天：指命运。尤：责怪。指遇到挫折、麻烦时一味抱怨命运和别人，而不寻找自身的原因。（埋怨他人）"
    },
    {
        "id": "id_63_夜郎自大",
        "groupIndex": 63,
        "groupTitle": "自我评价 不当",
        "subGroup": "形容自负",
        "word": "夜郎自大",
        "explanation": "比喻妄自尊大。"
    },
    {
        "id": "id_63_盛气凌人",
        "groupIndex": 63,
        "groupTitle": "自我评价 不当",
        "subGroup": "形容自负",
        "word": "盛气凌人",
        "explanation": "盛气：骄横的气势。凌：欺负。指以骄横的气势欺负人。"
    },
    {
        "id": "id_64_佶屈聱牙",
        "groupIndex": 64,
        "groupTitle": "“写”相关",
        "subGroup": "形容文辞",
        "word": "佶屈聱牙",
        "explanation": "佶屈：曲折。聱牙：不顺口。指文章读起来不顺口。"
    },
    {
        "id": "id_64_入木三分",
        "groupIndex": 64,
        "groupTitle": "“写”相关",
        "subGroup": "形容文辞",
        "word": "入木三分",
        "explanation": "形容书法笔力强劲。后也比喻看问题精辟、深刻。（也可形容对人物的描写刻画形象深刻）",
        "examTip": "也可形容对人物的描写刻画形象深刻"
    },
    {
        "id": "id_64_只言片语",
        "groupIndex": 64,
        "groupTitle": "“写”相关",
        "subGroup": "形容文辞",
        "word": "只言片语",
        "explanation": "简短零碎的话语、文字。形容语言文字数量极少。"
    },
    {
        "id": "id_64_春秋笔法",
        "groupIndex": 64,
        "groupTitle": "“写”相关",
        "subGroup": "形容文章、笔调",
        "word": "春秋笔法",
        "explanation": "即用笔曲折而意含褒贬的写作手法。"
    },
    {
        "id": "id_64_皮里阳秋",
        "groupIndex": 64,
        "groupTitle": "“写”相关",
        "subGroup": "形容文章、笔调",
        "word": "皮里阳秋",
        "explanation": "藏在心里不说出来的言论，表面上不直接发表评论，但实际上内心有着褒贬不同的看法。"
    },
    {
        "id": "id_64_微言大义",
        "groupIndex": 64,
        "groupTitle": "“写”相关",
        "subGroup": "形容文章、笔调",
        "word": "微言大义",
        "explanation": "包含在精微语言里的深刻的道理。"
    },
    {
        "id": "id_64_字斟句酌",
        "groupIndex": 64,
        "groupTitle": "“写”相关",
        "subGroup": "形容文章、笔调",
        "word": "字斟句酌",
        "explanation": "用来形容人在写作或说话时的态度非常认真和细致，对于每一个字词和句子都会进行仔细地考虑和推敲。"
    },
    {
        "id": "id_64_连篇累牍",
        "groupIndex": 64,
        "groupTitle": "“写”相关",
        "subGroup": "形容文章、笔调",
        "word": "连篇累牍",
        "explanation": "形容篇幅过多，文词冗长。"
    },
    {
        "id": "id_64_一气呵成",
        "groupIndex": 64,
        "groupTitle": "“写”相关",
        "subGroup": "形容 表达流畅",
        "word": "一气呵成",
        "explanation": "1.形容文章的气势首尾贯通。2.形容完成整个工作的过程中不间断，不松懈。"
    },
    {
        "id": "id_64_倚马可待",
        "groupIndex": 64,
        "groupTitle": "“写”相关",
        "subGroup": "形容 表达流畅",
        "word": "倚马可待",
        "explanation": "倚靠着即将出征的战马起草文件，却可以立等完稿。形容文思敏捷，文章写得快。"
    },
    {
        "id": "id_64_一挥而就",
        "groupIndex": 64,
        "groupTitle": "“写”相关",
        "subGroup": "形容 表达流畅",
        "word": "一挥而就",
        "explanation": "指才思敏捷，写字、作文或画画速度很快。"
    },
    {
        "id": "id_64_文不加点",
        "groupIndex": 64,
        "groupTitle": "“写”相关",
        "subGroup": "形容 表达流畅",
        "word": "文不加点",
        "explanation": "文章不用涂改，一气写成。形容文思敏捷，写作技巧高超。"
    },
    {
        "id": "id_65_随遇而安",
        "groupIndex": 65,
        "groupTitle": "“心态” 相关",
        "subGroup": "心态好",
        "word": "随遇而安",
        "explanation": "随：顺从。遇：境遇。安：安然。处在任何环境中，都能安然自得，感到满足。"
    },
    {
        "id": "id_65_安之若素",
        "groupIndex": 65,
        "groupTitle": "“心态” 相关",
        "subGroup": "心态好",
        "word": "安之若素",
        "explanation": "素：平常。指身处逆境、遭到困难或遭受挫折时能泰然处之，跟平常一样。"
    },
    {
        "id": "id_65_安贫乐道",
        "groupIndex": 65,
        "groupTitle": "“心态” 相关",
        "subGroup": "心态好",
        "word": "安贫乐道",
        "explanation": "道：主张，思想。安于贫穷，以坚持自己的信念为乐。旧时士大夫所主张的为人处世之道。"
    },
    {
        "id": "id_65_泰然处之",
        "groupIndex": 65,
        "groupTitle": "“心态” 相关",
        "subGroup": "心态好",
        "word": "泰然处之",
        "explanation": "泰然：安然，不以为意的样子。处：处理，对待。形容毫不在意，沉着镇定。"
    },
    {
        "id": "id_65_从容不迫",
        "groupIndex": 65,
        "groupTitle": "“心态” 相关",
        "subGroup": "心态好",
        "word": "从容不迫",
        "explanation": "从容：不慌不忙，很镇静。不迫：不急促。不慌不忙，沉着镇定。"
    },
    {
        "id": "id_65_神色自若",
        "groupIndex": 65,
        "groupTitle": "“心态” 相关",
        "subGroup": "心态好",
        "word": "神色自若",
        "explanation": "外表神态自然，不显露紧张或慌乱，侧重于外在表情的平稳，不因外界影响而变化。"
    },
    {
        "id": "id_65_无所适从",
        "groupIndex": 65,
        "groupTitle": "“心态” 相关",
        "subGroup": "心态慌",
        "word": "无所适从",
        "explanation": "适：往。从：跟随。不知听从哪一个好。指不知该怎么办。（侧重面临选择）",
        "examTip": "侧重面临选择"
    },
    {
        "id": "id_65_如坐针毡",
        "groupIndex": 65,
        "groupTitle": "“心态” 相关",
        "subGroup": "心态慌",
        "word": "如坐针毡",
        "explanation": "像坐在插着针的毡子上。形容心神不定，坐立不安。"
    },
    {
        "id": "id_65_如芒在背",
        "groupIndex": 65,
        "groupTitle": "“心态” 相关",
        "subGroup": "心态慌",
        "word": "如芒在背",
        "explanation": "如同芒刺扎于背上，形容焦躁的心情。"
    },
    {
        "id": "id_65_手足无措",
        "groupIndex": 65,
        "groupTitle": "“心态” 相关",
        "subGroup": "心态慌",
        "word": "手足无措",
        "explanation": "措：安放。手脚不知放到哪里才好。形容举止慌乱，或无法应对。"
    },
    {
        "id": "id_65_杯弓蛇影",
        "groupIndex": 65,
        "groupTitle": "“心态” 相关",
        "subGroup": "心态慌",
        "word": "杯弓蛇影",
        "explanation": "将映在酒杯里的弓影误认为蛇。比喻因疑神疑鬼而引起恐惧。"
    },
    {
        "id": "id_66_弹冠相庆",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "弹冠相庆",
        "explanation": "弹冠：掸掉帽子上的灰尘。指即将做官而互相庆贺，多用于贬义。"
    },
    {
        "id": "id_66_额手相庆",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "额手相庆",
        "explanation": "额手：把手举到额头上。把手举到额头上互相庆贺。"
    },
    {
        "id": "id_66_优胜劣汰",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "优胜劣汰",
        "explanation": "指生物在生存竞争中适应力强的保存下来，适应力差的被淘汰。"
    },
    {
        "id": "id_66_弱肉强食",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "弱肉强食",
        "explanation": "弱者的肉是强者的食物。比喻弱者被强者所欺凌、吞并等。（常用于形容竞争）",
        "examTip": "常用于形容竞争"
    },
    {
        "id": "id_66_粉墨登场",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "粉墨登场",
        "explanation": "化好妆登台演戏。也比喻登上政治舞台，含讥讽义。（字面义时为中性词，比喻义时为贬义词）",
        "examTip": "字面义时为中性词，比喻义时为贬义词",
        "tone": "贬义"
    },
    {
        "id": "id_66_百家争鸣",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "百家争鸣",
        "explanation": "比喻各种学术派别竞相争辩鸣放。"
    },
    {
        "id": "id_66_百花齐放",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "百花齐放",
        "explanation": "各色的鲜花一齐开放。后多比喻文艺上不同的形式和风格自由地发展。"
    },
    {
        "id": "id_66_耸人听闻",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "耸人听闻",
        "explanation": "耸：惊动。指故意夸大或捏造事实，使人听后感到震惊。"
    },
    {
        "id": "id_66_骇人听闻",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "骇人听闻",
        "explanation": "骇：震惊。使人听了非常吃惊、害怕。"
    },
    {
        "id": "id_66_不易之论",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "不易之论",
        "explanation": "易:更改。指不可更改的言论。"
    },
    {
        "id": "id_66_不刊之论",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "不刊之论",
        "explanation": "刊：削，修改。不可改动或不可磨灭的言论。"
    },
    {
        "id": "id_66_朝乾夕惕",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "朝乾夕惕",
        "explanation": "形容一天到晚勤奋谨慎，没有一点疏忽懈怠。"
    },
    {
        "id": "id_66_夕惕若厉",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "夕惕若厉",
        "explanation": "朝夕戒惧，如临危境，不敢稍懈。"
    },
    {
        "id": "id_66_曲高和寡",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "曲高和寡",
        "explanation": "意为曲调越高深，能跟着唱的人越少。比喻思想、言行、文艺作品等高深，不能为多数人所理解接受。"
    },
    {
        "id": "id_66_阳春白雪",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "阳春白雪",
        "explanation": "指高雅、不通俗的文学艺术。"
    },
    {
        "id": "id_66_戎马倥偬",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "戎马倥偬",
        "explanation": "形容军务繁忙。"
    },
    {
        "id": "id_66_厉兵秣马",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "厉兵秣马",
        "explanation": "磨好兵器，喂好马。形容准备战斗。"
    },
    {
        "id": "id_66_不容置喙",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "不容置喙",
        "explanation": "不容许插嘴。"
    },
    {
        "id": "id_66_不容置疑",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "不容置疑",
        "explanation": "不允许加以怀疑。指绝对真实可信。"
    },
    {
        "id": "id_66_移花接木",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "移花接木",
        "explanation": "把枝条、嫩芽从一种花木嫁接到另一种花木上。比喻暗中更换。"
    },
    {
        "id": "id_66_偷梁换柱",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "偷梁换柱",
        "explanation": "比喻暗中耍手段改变事物内容，以假代真，以劣代优。"
    },
    {
        "id": "id_66_李代桃僵",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "李代桃僵",
        "explanation": "比喻兄弟相爱相助，患难与共。也比喻以此代彼（多贬义）或代人受过。",
        "examTip": "多贬义",
        "tone": "贬义"
    },
    {
        "id": "id_66_张冠李戴",
        "groupIndex": 66,
        "groupTitle": "近似成语",
        "subGroup": "近似成语",
        "word": "张冠李戴",
        "explanation": "比喻弄错了事实或对象（主观上故意或者不故意）"
    },
    {
        "id": "id_67_脚踏实地",
        "groupIndex": 67,
        "groupTitle": "真题高频·实干与坚持",
        "subGroup": "务实行动",
        "word": "脚踏实地",
        "explanation": "比喻做事踏实、认真，一步一个脚印，不浮躁空谈。",
        "examTip": "安徽2022真题高频：强调每个人切切实实的行动"
    },
    {
        "id": "id_67_持之以恒",
        "groupIndex": 67,
        "groupTitle": "真题高频·实干与坚持",
        "subGroup": "长期坚持",
        "word": "持之以恒",
        "explanation": "长久坚持下去，不半途而废。（与“久久为功”同义，题目中不互为干扰项）",
        "examTip": "侧重时间持久、不间断"
    },
    {
        "id": "id_67_久久为功",
        "groupIndex": 67,
        "groupTitle": "真题高频·实干与坚持",
        "subGroup": "长期坚持",
        "word": "久久为功",
        "explanation": "持之以恒、锲而不舍、驰而不息地长期努力以成大功。（与“持之以恒”同义，题目中不互为干扰项）",
        "examTip": "公考申论与言语极高频，强调长期战略定力"
    },
    {
        "id": "id_67_守正创新",
        "groupIndex": 67,
        "groupTitle": "真题高频·实干与坚持",
        "subGroup": "传承创新",
        "word": "守正创新",
        "explanation": "恪守正道、坚持根本原则的同时勇于开拓创新。",
        "examTip": "既守根本又求突破，常用于文化、改革与理论语境"
    },
    {
        "id": "id_67_一往无前",
        "groupIndex": 67,
        "groupTitle": "真题高频·实干与坚持",
        "subGroup": "奋进姿态",
        "word": "一往无前",
        "explanation": "一直往前，无所阻挡。形容勇猛无畏地前进。",
        "examTip": "侧重毫无畏惧的冲劲，与“砥砺前行（经磨炼前行）”区分"
    },
    {
        "id": "id_67_风雨兼程",
        "groupIndex": 67,
        "groupTitle": "真题高频·实干与坚持",
        "subGroup": "奋进姿态",
        "word": "风雨兼程",
        "explanation": "在风雨中加倍赶路，形容不避艰难、日夜兼程向前。",
        "examTip": "侧重环境恶劣仍不停歇"
    },
    {
        "id": "id_67_克勤克俭",
        "groupIndex": 67,
        "groupTitle": "真题高频·实干与坚持",
        "subGroup": "勤勉作风",
        "word": "克勤克俭",
        "explanation": "既能勤劳，又能节俭。",
        "examTip": "必须同时包含“勤劳+节俭”，若无节俭语境则慎选"
    },
    {
        "id": "id_67_勤学苦练",
        "groupIndex": 67,
        "groupTitle": "真题高频·实干与坚持",
        "subGroup": "勤勉作风",
        "word": "勤学苦练",
        "explanation": "认真学习，刻苦训练。多指习得本领、技艺的过程。",
        "examTip": "强调学习训练阶段，不用于形容日常岗位坚守"
    },
    {
        "id": "id_67_源源不断",
        "groupIndex": 67,
        "groupTitle": "真题高频·实干与坚持",
        "subGroup": "持续供给",
        "word": "源源不断",
        "explanation": "形容接连不断、连绵不绝，常搭配“动力、滋养、供给”。",
        "examTip": "安徽2025真题正解：为职业生涯提供源源不断的滋养"
    },
    {
        "id": "id_67_滔滔不竭",
        "groupIndex": 67,
        "groupTitle": "真题高频·实干与坚持",
        "subGroup": "持续供给",
        "word": "滔滔不竭",
        "explanation": "像流水一样连续不断，也多形容说话连续不断或文思奔涌。",
        "examTip": "多修饰水流或言辞，搭配“滋养”不如“源源不断”自然"
    },
    {
        "id": "id_67_张弛有度",
        "groupIndex": 67,
        "groupTitle": "真题高频·实干与坚持",
        "subGroup": "节奏把控",
        "word": "张弛有度",
        "explanation": "松紧有度、劳逸结合，办事收放恰到好处。",
        "examTip": "侧重紧张与松弛的节奏平衡"
    },
    {
        "id": "id_68_退无可退",
        "groupIndex": 68,
        "groupTitle": "真题高频·逆境与突破",
        "subGroup": "绝境处境",
        "word": "退无可退",
        "explanation": "已经到了最后关头，没有丝毫退路。",
        "examTip": "安徽2023真题正解：沙丘逼近居民点，已退无可退"
    },
    {
        "id": "id_68_山穷水尽",
        "groupIndex": 68,
        "groupTitle": "真题高频·逆境与突破",
        "subGroup": "绝境处境",
        "word": "山穷水尽",
        "explanation": "山和水都到了尽头，比喻无路可走、陷入绝境。",
        "examTip": "侧重彻底陷入绝境、毫无办法"
    },
    {
        "id": "id_68_绝地反击",
        "groupIndex": 68,
        "groupTitle": "真题高频·逆境与突破",
        "subGroup": "逆境反攻",
        "word": "绝地反击",
        "explanation": "在极其危险或毫无退路的绝境中发起强有力反击并扭转局面。",
        "examTip": "安徽2023真题正解：与“退无可退”“逼沙丘后退”严密对应"
    },
    {
        "id": "id_68_背水一战",
        "groupIndex": 68,
        "groupTitle": "真题高频·逆境与突破",
        "subGroup": "逆境反攻",
        "word": "背水一战",
        "explanation": "比喻处于绝境之中，为求生路而决一死战，不留退路。",
        "examTip": "侧重下定决心拼死一战，未直接体现“逼退反攻”方向"
    },
    {
        "id": "id_68_孤注一掷",
        "groupIndex": 68,
        "groupTitle": "真题高频·逆境与突破",
        "subGroup": "逆境反攻",
        "word": "孤注一掷",
        "explanation": "把所有的钱一次押上去，比喻在危急时用尽所有力量作最后一次冒险。",
        "examTip": "偏贬义，含赌博冒险意味",
        "tone": "贬义"
    },
    {
        "id": "id_68_迎难而上",
        "groupIndex": 68,
        "groupTitle": "真题高频·逆境与突破",
        "subGroup": "逆境反攻",
        "word": "迎难而上",
        "explanation": "遇到困难不退缩，主动迎着困难前进克服。",
        "examTip": "褒义常规词，程度轻于“绝地反击”",
        "tone": "褒义"
    },
    {
        "id": "id_68_不进则退",
        "groupIndex": 68,
        "groupTitle": "真题高频·逆境与突破",
        "subGroup": "竞争紧迫",
        "word": "不进则退",
        "explanation": "不前进就要后退，强调竞争激烈、不能停步。",
        "examTip": "侧重竞争态势，不用于客观危机逼近"
    },
    {
        "id": "id_68_进退自如",
        "groupIndex": 68,
        "groupTitle": "真题高频·逆境与突破",
        "subGroup": "游刃有余",
        "word": "进退自如",
        "explanation": "前进和后退都很自如，形容行动灵活、掌控全局，既能进攻获利又能及时规避风险。",
        "examTip": "安徽2026真题正解：对应“捕食效率最大化（进）+风险降至最低（退）”"
    },
    {
        "id": "id_68_攻守兼备",
        "groupIndex": 68,
        "groupTitle": "真题高频·逆境与突破",
        "subGroup": "游刃有余",
        "word": "攻守兼备",
        "explanation": "进攻和防守两方面都具备很强实力，多用于军事、博弈或投资策略。",
        "examTip": "侧重“攻+防”兼有，不同于“进+退”灵活"
    },
    {
        "id": "id_68_悬而未决",
        "groupIndex": 68,
        "groupTitle": "真题高频·逆境与突破",
        "subGroup": "难题未解",
        "word": "悬而未决",
        "explanation": "挂在那里，没有解决。形容问题、争议长期搁置尚未有定论。",
        "examTip": "安徽2026真题正解：搭配“至今悬而未决的电车难题”"
    },
    {
        "id": "id_68_争论不休",
        "groupIndex": 68,
        "groupTitle": "真题高频·逆境与突破",
        "subGroup": "难题未解",
        "word": "争论不休",
        "explanation": "争辩讨论没完没了，侧重“争吵/讨论”的动作过程。",
        "examTip": "修饰“难题”本身不如“悬而未决”贴切"
    },
    {
        "id": "id_69_光怪陆离",
        "groupIndex": 69,
        "groupTitle": "真题高频·呈现与境界",
        "subGroup": "丰富多样",
        "word": "光怪陆离",
        "explanation": "形容奇形怪状、五颜六色、现象奇特繁杂。",
        "examTip": "偏奇特怪诞，不可简单等同于褒义的“丰富多彩”"
    },
    {
        "id": "id_69_形形色色",
        "groupIndex": 69,
        "groupTitle": "真题高频·呈现与境界",
        "subGroup": "丰富多样",
        "word": "形形色色",
        "explanation": "形容事物种类繁多，各式各样（多修饰具体人、物或现象）。",
        "examTip": "中性词，与“林林总总（多形容众多纷繁）”常互为干扰项"
    },
    {
        "id": "id_69_五彩斑斓",
        "groupIndex": 69,
        "groupTitle": "真题高频·呈现与境界",
        "subGroup": "丰富多样",
        "word": "五彩斑斓",
        "explanation": "形容色彩非常鲜艳灿烂、错杂繁多。",
        "examTip": "严格限定视觉色彩，不可修饰抽象历史进程"
    },
    {
        "id": "id_69_流光溢彩",
        "groupIndex": 69,
        "groupTitle": "真题高频·呈现与境界",
        "subGroup": "丰富多样",
        "word": "流光溢彩",
        "explanation": "形容光彩流动闪烁、色彩极其华美。",
        "examTip": "侧重灯光、珠宝、夜景等光影视觉效果"
    },
    {
        "id": "id_69_汹涌澎湃",
        "groupIndex": 69,
        "groupTitle": "真题高频·呈现与境界",
        "subGroup": "宏大气势",
        "word": "汹涌澎湃",
        "explanation": "形容水流奔腾翻涌声势浩大，也比喻声势或情感极为猛烈。",
        "examTip": "多形容潮水、情绪或危机浪潮，不如“波澜壮阔”适合“现代化进程”"
    },
    {
        "id": "id_69_跃然纸上",
        "groupIndex": 69,
        "groupTitle": "真题高频·呈现与境界",
        "subGroup": "生动呈现",
        "word": "跃然纸上",
        "explanation": "活跃地呈现在纸面上，形容文学或绘画描写极为生动逼真。",
        "examTip": "对象限于文字、图画中的形象，不可作定语修饰“文学经典”本身"
    },
    {
        "id": "id_69_心领神会",
        "groupIndex": 69,
        "groupTitle": "真题高频·呈现与境界",
        "subGroup": "理解沟通",
        "word": "心领神会",
        "explanation": "不必明说就已经深刻领会其意旨。",
        "examTip": "安徽2025真题正解：文学作为语汇帮不同民族彼此理解、心领神会"
    },
    {
        "id": "id_69_心心相印",
        "groupIndex": 69,
        "groupTitle": "真题高频·呈现与境界",
        "subGroup": "理解沟通",
        "word": "心心相印",
        "explanation": "彼此的心意完全一致、相互契合。",
        "examTip": "程度比“心领神会”重，多指感情深厚、思想高度一致"
    },
    {
        "id": "id_69_无所不在",
        "groupIndex": 69,
        "groupTitle": "真题高频·呈现与境界",
        "subGroup": "广泛存在",
        "word": "无所不在",
        "explanation": "到处都存在，没有任何地方没有。",
        "examTip": "安徽2023真题正解：对应“充盈整个汉语文章体式”"
    },
    {
        "id": "id_69_更仆难尽",
        "groupIndex": 69,
        "groupTitle": "真题高频·呈现与境界",
        "subGroup": "数量极多",
        "word": "更仆难尽",
        "explanation": "同“更仆难数”，原指谈话时间太长，侍从换了班还说不完，形容人或事物太多，数也数不清。",
        "examTip": "侧重数量多到数不清，不同于“到处都有（无所不在）”"
    },
    {
        "id": "id_69_独具慧眼",
        "groupIndex": 69,
        "groupTitle": "真题高频·呈现与境界",
        "subGroup": "眼光见识",
        "word": "独具慧眼",
        "explanation": "能看到别人看不到的东西，形容眼光敏锐、见解高超。",
        "examTip": "侧重识别与鉴赏眼光，不用于形容工艺另创新路"
    },
    {
        "id": "id_70_应有之义",
        "groupIndex": 70,
        "groupTitle": "真题高频·规则与评判",
        "subGroup": "必然内涵",
        "word": "应有之义",
        "explanation": "本来就应当包含的意义、内容或责任。",
        "examTip": "安徽2026真题正解：传递正确价值观念是史诗剧创制的应有之义"
    },
    {
        "id": "id_70_金科玉律",
        "groupIndex": 70,
        "groupTitle": "真题高频·规则与评判",
        "subGroup": "权威准则",
        "word": "金科玉律",
        "explanation": "原指完善严谨的法律条文，现比喻不可变更的信条或法则（常含讽刺僵化意味）。（与“玉圭金臬”同义，题目中不互为干扰项）",
        "examTip": "程度极重，常用于反面语境“不能奉为金科玉律”"
    },
    {
        "id": "id_70_玉圭金臬",
        "groupIndex": 70,
        "groupTitle": "真题高频·规则与评判",
        "subGroup": "权威准则",
        "word": "玉圭金臬",
        "explanation": "比喻极高的准则或法度，同“金科玉律”，书面极生僻。（与“金科玉律”同义，题目中不互为干扰项）",
        "examTip": "安徽2026真题干扰项，语境无“不可更改法则”意则排除"
    },
    {
        "id": "id_70_不二之选",
        "groupIndex": 70,
        "groupTitle": "真题高频·规则与评判",
        "subGroup": "唯一选择",
        "word": "不二之选",
        "explanation": "没有第二种选择，指最恰当、唯一的选择。",
        "examTip": "强调众多方案中唯一最佳的选择"
    },
    {
        "id": "id_70_秉笔直评",
        "groupIndex": 70,
        "groupTitle": "真题高频·规则与评判",
        "subGroup": "公正客观",
        "word": "秉笔直评",
        "explanation": "如实客观、不偏不倚地执笔评论历史或人物（近“秉笔直书”）。",
        "examTip": "安徽2025真题正解：对应“太史公曰彰显客观公正的史学观”"
    },
    {
        "id": "id_70_直言不讳",
        "groupIndex": 70,
        "groupTitle": "真题高频·规则与评判",
        "subGroup": "坦率表达",
        "word": "直言不讳",
        "explanation": "说话直率，毫不隐瞒顾忌。",
        "examTip": "侧重敢说不怕得罪人，不侧重“客观公正无私”"
    },
    {
        "id": "id_70_兼听则明",
        "groupIndex": 70,
        "groupTitle": "真题高频·规则与评判",
        "subGroup": "虚心纳谏",
        "word": "兼听则明",
        "explanation": "听取多方面的意见，才能明辨是非（后句常接“偏信则暗”）。",
        "examTip": "侧重广泛听取各方意见，与“闻过则喜（听到批评就高兴）”区分"
    },
    {
        "id": "id_70_相为表里",
        "groupIndex": 70,
        "groupTitle": "真题高频·规则与评判",
        "subGroup": "相互关系",
        "word": "相为表里",
        "explanation": "互为外部表现和内部实质，形容两者关系极为密切、不可分割。（与“互为表里”同义，题目中不互为干扰项）",
        "examTip": "强调表象与内里关系，不同于“相得益彰（互相配合效果更好）”"
    },
    {
        "id": "id_70_可圈可点",
        "groupIndex": 70,
        "groupTitle": "真题高频·规则与评判",
        "subGroup": "值得称赞",
        "word": "可圈可点",
        "explanation": "原指文章精彩值得圈点，现形容表现优秀、值得肯定称赞。",
        "examTip": "多形容表现或成绩本身，搭配“闪光点”不如“令人赞叹”自然"
    },
    {
        "id": "id_70_无一例外",
        "groupIndex": 70,
        "groupTitle": "真题高频·规则与评判",
        "subGroup": "毫无例外",
        "word": "无一例外",
        "explanation": "全都是这样，没有一个例外的。",
        "examTip": "安徽2025真题正解：对应“均居于核心地位”"
    },
    {
        "id": "id_70_千篇一律",
        "groupIndex": 70,
        "groupTitle": "真题高频·规则与评判",
        "subGroup": "雷同僵化",
        "word": "千篇一律",
        "explanation": "一千篇文章一个样，指公式化、毫无变化和新意。",
        "examTip": "贬义词，强调机械雷同缺乏变化",
        "tone": "贬义"
    }
];
function normClarityKey(word) {
    return String(word || '').replace(/[\s·•、，。；：！？!?,.;:“”"'（）()【】[\]]+/g, '').trim();
}
const MERGED_RES = (() => {
    const seen = new Set();
    const libs = [];
    for (const item of RAW_IDIOM_LIBRARY) {
        const key = normClarityKey(item.word);
        if (!key || seen.has(key))
            continue;
        seen.add(key);
        const over = idiomEnrichment_js_1.IDIOM_CLARITY_OVERRIDES[item.word] ?? idiomEnrichment_js_1.IDIOM_CLARITY_OVERRIDES[key];
        libs.push(over
            ? {
                ...item,
                explanation: over.explanation,
                tone: over.tone,
                collocation: over.collocation,
                ...(over.distinction ? { distinction: over.distinction } : {}),
                ...(over.examTip ? { examTip: over.examTip } : {}),
            }
            : item);
    }
    const legacyLexicon = idiomEnrichment_js_1.HIGH_FREQ_TWO_CHAR_LEXICON.map((entry, index) => ({
        ...entry, id: `lexicon_${entry.word}`, groupIndex: 137 + Math.floor(index / 20),
        groupTitle: `高频实词 · ${Math.floor(index / 20) + 1}`, subGroup: '实词辨析', relatedWords: [],
    }));
    const sourcedVocabulary = [...v023VocabularyData_js_1.V023_VOCABULARY, ...v024VocabularyData_js_1.V024_VOCABULARY, ...v060VocabularyData_js_1.V060_VOCABULARY];
    for (const extra of [...idiomEnrichment_js_1.EXTRA_HIGH_FREQ_IDIOMS, ...verbalVocabulary_js_1.CORPUS_IDIOM_ADDITIONS, ...verbalSampleVocabulary_js_1.SAMPLE_VOCABULARY, ...majorVocabularyData_js_1.MAJOR_VOCABULARY, ...legacyLexicon, ...sourcedVocabulary]) {
        const key = normClarityKey(extra.word);
        if (!key || seen.has(key))
            continue;
        seen.add(key);
        const over = idiomEnrichment_js_1.IDIOM_CLARITY_OVERRIDES[extra.word] ?? idiomEnrichment_js_1.IDIOM_CLARITY_OVERRIDES[key];
        libs.push(over
            ? {
                ...extra,
                explanation: over.explanation,
                tone: over.tone,
                collocation: over.collocation,
                ...(over.distinction ? { distinction: over.distinction } : {}),
                ...(over.examTip ? { examTip: over.examTip } : {}),
            }
            : extra);
    }
    const groupCountMap = new Map();
    for (const entry of libs) {
        groupCountMap.set(entry.groupIndex, (groupCountMap.get(entry.groupIndex) ?? 0) + 1);
    }
    const sampleGroups = [...new Map([...verbalSampleVocabulary_js_1.SAMPLE_VOCABULARY, ...majorVocabularyData_js_1.MAJOR_VOCABULARY, ...legacyLexicon, ...sourcedVocabulary].map((entry) => [entry.groupIndex, { index: entry.groupIndex, title: entry.groupTitle, count: 0 }])).values()];
    const groups = [...RAW_IDIOM_GROUPS, ...idiomEnrichment_js_1.EXTRA_IDIOM_GROUPS, { index: 74, title: '十年语料·高频补全', count: 0 }, ...sampleGroups]
        .map((g) => ({
        ...g,
        count: groupCountMap.get(g.index) ?? g.count,
    }))
        .filter((g) => g.count > 0);
    return { libs, groups };
})();
exports.IDIOM_GROUPS = MERGED_RES.groups;
exports.IDIOM_LIBRARY = MERGED_RES.libs;
