// Generated from verbal-corpus.json. Evidence is loaded only for an expanded word.
import indexRows from './verbalFrequencyIndex.json';
export const VERBAL_CORPUS_META = {
  "startYear": 2017,
  "endYear": 2026,
  "paperCount": 392,
  "regionCount": 32,
  "provincialRegionCount": 31,
  "nationalPaperCount": 25,
  "nationalQuestions": 249,
  "appearances": 5438,
  "uniqueQuestions": 2012,
  "excludedQuestions": 75,
  "wordCount": 7492,
  "recurrentWordCount": 1783,
  "answerUncertainQuestions": 0,
  "byYear": {
    "2017": 258,
    "2018": 300,
    "2019": 318,
    "2020": 171,
    "2021": 181,
    "2022": 182,
    "2023": 172,
    "2024": 182,
    "2025": 142,
    "2026": 106
  },
  "papersByYear": {
    "2017": 41,
    "2018": 43,
    "2019": 49,
    "2020": 42,
    "2021": 43,
    "2022": 36,
    "2023": 36,
    "2024": 36,
    "2025": 36,
    "2026": 30
  },
  "sourceUrl": "https://github.com/Sireneason/xingce-quiz",
  "sourceRevision": "a56ec4dc22fbf4b759cc40b05638401e0ddbb901",
  "corpusSha256": "68efeb11645256e4465b779f9eeeeeaf0ca6576ff60d2859f27f221420170176",
  "note": "2017—2026 年国考及各地省考公开回忆资料样本，覆盖 31 个省级地区。题干去标点、选项排序后去重，同词同题只计一次。词频指选项出现题数，参考答案词频另计。词形不合并，含多字短语。题序为言语模块内题序。样本并非全国历年全部试卷，未收录题目和文字变体可能影响统计。"
};
export interface VerbalFrequencySummary { word: string; questionCount: number; answerCount: number; nationalCount: number; nationalAnswerCount: number; }
const rows = indexRows as [string, number, number, number, number][];
export const VERBAL_FREQUENCY_INDEX: VerbalFrequencySummary[] = rows.map(([word, questionCount, answerCount, nationalCount, nationalAnswerCount]) => ({ word, questionCount, answerCount, nationalCount, nationalAnswerCount }));
