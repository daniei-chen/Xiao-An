import { generateDataAnalysisSet } from './dataAnalysisSets.js';
import { buildAnalogyBatch, buildDefinitionBatch, generateLogicReasoningBatch } from './judgment.js';
import { buildCommonSenseBatch } from './commonSense.js';
import { gradeAnswer, roundTo, uid } from './math.js';
import { generateQuantTemplateBatch } from './quantTemplates.js';
import { PracticeQuestion, PracticeRecord } from './types.js';
import { buildConfusableQuizBatch, buildVerbalSentenceBatch } from './verbalExtra.js';

/* ============================================================================
 * 小岸 25 题全科微模考 + 考前 5 分钟急救包 + 行测/申论双科曲线统计
 * ========================================================================== */

export type MicroMockSectionId =
  | 'verbal'
  | 'quant'
  | 'judgment'
  | 'data_analysis'
  | 'common_sense';

export interface MicroMockSectionMeta {
  id: MicroMockSectionId;
  label: string;
  count: number;
}

export const MICRO_MOCK_SECTIONS: MicroMockSectionMeta[] = [
  { id: 'verbal', label: '言语理解与表达', count: 5 },
  { id: 'quant', label: '数量关系', count: 5 },
  { id: 'judgment', label: '判断推理', count: 5 },
  { id: 'data_analysis', label: '资料分析', count: 5 },
  { id: 'common_sense', label: '常识判断', count: 5 },
];

export interface MicroMockItem {
  index: number;
  sectionId: MicroMockSectionId;
  sectionLabel: string;
  question: PracticeQuestion;
}

export interface MicroMockPaper {
  id: string;
  title: string;
  targetSeconds: number;
  items: MicroMockItem[];
}

export interface MicroMockSectionStat {
  sectionId: MicroMockSectionId;
  sectionLabel: string;
  totalCount: number;
  correctCount: number;
  accuracyPct: number;
}

export interface MicroMockReport {
  paperId: string;
  totalCount: number;
  correctCount: number;
  accuracyPct: number;
  durationSeconds: number;
  sectionStats: MicroMockSectionStat[];
  weakestSection: MicroMockSectionStat;
  strongestSection: MicroMockSectionStat;
  wrongItems: { item: MicroMockItem; userAnswer: string; expectedAnswer: string }[];
  advice: string;
}

export function generateMicroMockPaper(): MicroMockPaper {
  const verbalQs: PracticeQuestion[] = [
    ...buildVerbalSentenceBatch('all', 3),
    ...buildConfusableQuizBatch(2),
  ];
  const quantQs: PracticeQuestion[] = generateQuantTemplateBatch('all', 5);
  const judgmentQs: PracticeQuestion[] = [
    ...generateLogicReasoningBatch(2, 'all'),
    ...buildAnalogyBatch(2, 'all'),
    ...buildDefinitionBatch(1),
  ];
  const daQs: PracticeQuestion[] = generateDataAnalysisSet().questions;
  const csQs: PracticeQuestion[] = buildCommonSenseBatch('all', 5);

  const grouped: { sectionId: MicroMockSectionId; label: string; qs: PracticeQuestion[] }[] = [
    { sectionId: 'verbal', label: '言语理解与表达', qs: verbalQs },
    { sectionId: 'quant', label: '数量关系', qs: quantQs },
    { sectionId: 'judgment', label: '判断推理', qs: judgmentQs },
    { sectionId: 'data_analysis', label: '资料分析', qs: daQs },
    { sectionId: 'common_sense', label: '常识判断', qs: csQs },
  ];

  const items: MicroMockItem[] = [];
  let idx = 0;
  for (const g of grouped) {
    for (const q of g.qs) {
      items.push({
        index: idx++,
        sectionId: g.sectionId,
        sectionLabel: g.label,
        question: q,
      });
    }
  }

  return {
    id: uid('mmock'),
    title: '小岸 25 题全科微模考',
    targetSeconds: 25 * 60,
    items,
  };
}

export function scoreMicroMockPaper(
  paper: MicroMockPaper,
  answers: Record<number, string>,
  durationSeconds: number,
): MicroMockReport {
  const wrongItems: { item: MicroMockItem; userAnswer: string; expectedAnswer: string }[] = [];
  const sectionCounts = new Map<MicroMockSectionId, { label: string; total: number; correct: number }>();

  for (const sec of MICRO_MOCK_SECTIONS) {
    sectionCounts.set(sec.id, { label: sec.label, total: 0, correct: 0 });
  }

  let totalCorrect = 0;
  for (const item of paper.items) {
    const bucket = sectionCounts.get(item.sectionId)!;
    bucket.total += 1;
    const raw = answers[item.index] ?? '';
    const res = raw ? gradeAnswer(item.question, raw) : null;
    if (res?.correct) {
      totalCorrect += 1;
      bucket.correct += 1;
    } else {
      const expectedOpt = item.question.options?.find(
        (o) => o.id.toUpperCase() === String(item.question.expectedValue).toUpperCase(),
      );
      wrongItems.push({
        item,
        userAnswer: res?.userAnswer ?? '未作答',
        expectedAnswer: expectedOpt?.label ?? String(item.question.expectedValue),
      });
    }
  }

  const sectionStats: MicroMockSectionStat[] = MICRO_MOCK_SECTIONS.map((sec) => {
    const b = sectionCounts.get(sec.id)!;
    return {
      sectionId: sec.id,
      sectionLabel: b.label,
      totalCount: b.total,
      correctCount: b.correct,
      accuracyPct: b.total > 0 ? Math.round((b.correct / b.total) * 100) : 0,
    };
  });

  const sorted = [...sectionStats].sort((a, b) => a.accuracyPct - b.accuracyPct);
  const weakestSection = sorted[0];
  const strongestSection = sorted[sorted.length - 1];
  const totalCount = paper.items.length;
  const accuracyPct = totalCount > 0 ? Math.round((totalCorrect / totalCount) * 100) : 0;

  const advice =
    accuracyPct >= 80
      ? `整体节奏稳健！建议考前再花 10 分钟复盘「${weakestSection.sectionLabel}」错题细节，稳冲高分。`
      : `本次「${weakestSection.sectionLabel}」（${weakestSection.accuracyPct}%）丢分相对集中，建议优先回到对应专项再练 1–2 组巩固。`;

  return {
    paperId: paper.id,
    totalCount,
    correctCount: totalCorrect,
    accuracyPct,
    durationSeconds: Math.max(1, Math.round(durationSeconds)),
    sectionStats,
    weakestSection,
    strongestSection,
    wrongItems,
    advice,
  };
}

/* ============================================================================
 * 考前 5 分钟急救包（4 大核心速记口袋卡）
 * ========================================================================== */

export interface FirstAidBullet {
  title: string;
  body: string;
}

export interface FirstAidSection {
  id: string;
  label: string;
  tagline: string;
  bullets: FirstAidBullet[];
}

export const PRE_EXAM_FIRST_AID_SECTIONS: FirstAidSection[] = [
  {
    id: 'da_quant',
    label: '数资秒算底牌',
    tagline: '资料先看时间与单位 · 数量优先拿母题分',
    bullets: [
      { title: '资料分析三必看', body: '看时间（同比/环比/累计/当月/隔年）；看单位（亿元/万元/百分点/%）；看范围（其中/仅含/占全国）。' },
      { title: '两期比重差两步秒', body: '先判方向：部分增速 > 整体增速即上升；再估幅度：一般小于 |r_A - r_B|。' },
      { title: '常见百化分锚点', body: '1/6≈16.7%，1/7≈14.3%，1/8=12.5%，1/9≈11.1%，1/11≈9.1%，1/12≈8.3%。' },
      { title: '数量必拿母题', body: '工程赋值最小公倍数、容斥两集合公式、经济利润设成本 100、最不利构造 = 每类(N-1)之和 + 1。' },
    ],
  },
  {
    id: 'verbal_judgment',
    label: '言语与判断口诀',
    tagline: '不纠结难字 · 紧抓主旨转折与图形五大线',
    bullets: [
      { title: '片段阅读找主旨', body: '转折/因果/必要条件句后是核心；对策句永远大于现状分析；警惕范围缩小或绝对化陷阱。' },
      { title: '易混词秒辨诀', body: '截至跟时间、截止放末尾；启用对物、起用对人；首当其冲是被迫承受，一马当先是主动带头。' },
      { title: '图形推理思维链', body: '相似看位置（平移/旋转）与黑白叠加；相异先查对称性（轴数/方向）与曲直，再数面/线/点。' },
      { title: '逻辑逆否公式', body: '只有 P 才 Q ≡ Q → P；如果 P 则 Q ≡ ¬Q → ¬P；真假题先找矛盾关系锁定一真一假。' },
    ],
  },
  {
    id: 'theory_law',
    label: '政理常识红线',
    tagline: '精准识记核心提法 · 避开偷换主体陷阱',
    bullets: [
      { title: '新质生产力三大要点', body: '科技创新起主导作用；因地制宜、先立后破、分类指导，不盲目放弃传统产业。' },
      { title: '行政处罚法关键数字', body: '通报批评属行政处罚；限制人身自由只能由“法律”设定；行政诉讼一般起诉期为六个月。' },
      { title: '民法典高频易错', body: '普通诉讼时效 3 年；遗失物招领期满 1 年无人认领归国家所有；无因管理 vs 不当得利看有无合法依据与利他意思。' },
      { title: '二十四节气与安徽情', body: '惊蛰清明看物候；安徽跨长江、淮河、新安江三大水系，巢湖全境位于安徽，醉翁亭在滁州。' },
    ],
  },
  {
    id: 'shenlun_redline',
    label: '申论提分红线',
    tagline: '要点全部来自材料 · 上位总括词必须前置',
    bullets: [
      { title: '小题踩分三步走', body: '每条开头写 6–8 字上位总括短语（动宾/偏正），紧接“主体+抓手+效果”精炼材料原词，不抄废话。' },
      { title: '公文落款死规矩', body: '倡议书/通知写全“标题+称谓+正文+落款+日期”；讲话稿/发言稿/推介词只问好致谢，不写落款！' },
      { title: '口语化禁词避坑', body: '把“老百姓/搞好/拍脑袋/扯皮/没人管”立刻换成“人民群众/扎实推进/盲目决策/推诿扯皮/监管缺位”。' },
      { title: '大作文双元防偏题', body: '题目给出 A 与 B 双元主题（如守正与创新），总标题与每个分论点都必须呼应双关键词关系。' },
    ],
  },
];

/* ============================================================================
 * 行测 + 申论 双科近 N 天学习曲线汇总
 * ========================================================================== */

export interface DualSubjectDayPoint {
  dateKey: string;
  label: string;
  xingceQuestions: number;
  xingceAcc: number | null;
  shenlunCount: number;
  shenlunPct: number | null;
}

export interface DualSubjectSummary {
  xingceQuestions: number;
  xingceAccuracy: number;
  shenlunSessions: number;
  shenlunAvgPct: number;
  dailyPoints: DualSubjectDayPoint[];
}

function localDayKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeDualSubjectTrends(
  records: PracticeRecord[],
  days = 14,
  nowMs = Date.now(),
): DualSubjectSummary {
  const safeDays = Math.max(1, Math.min(60, Math.floor(days)));
  const buckets = new Map<
    string,
    { label: string; xcTotal: number; xcCorrect: number; slSessions: number; slPctSum: number }
  >();

  for (let i = safeDays - 1; i >= 0; i--) {
    const ts = nowMs - i * 86400_000;
    const d = new Date(ts);
    const key = localDayKey(ts);
    buckets.set(key, {
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      xcTotal: 0,
      xcCorrect: 0,
      slSessions: 0,
      slPctSum: 0,
    });
  }

  let totalXcQ = 0;
  let totalXcCorrect = 0;
  let totalSlSessions = 0;
  let totalSlPctSum = 0;

  for (const r of records) {
    const key = localDayKey(r.timestamp);
    const b = buckets.get(key);
    if (r.category === 'shenlun') {
      const pct = r.totalCount > 0 ? Math.round((r.correctCount / r.totalCount) * 100) : 0;
      totalSlSessions += 1;
      totalSlPctSum += pct;
      if (b) {
        b.slSessions += 1;
        b.slPctSum += pct;
      }
    } else {
      totalXcQ += r.totalCount;
      totalXcCorrect += r.correctCount;
      if (b) {
        b.xcTotal += r.totalCount;
        b.xcCorrect += r.correctCount;
      }
    }
  }

  const dailyPoints: DualSubjectDayPoint[] = [];
  for (const [dateKey, b] of buckets.entries()) {
    dailyPoints.push({
      dateKey,
      label: b.label,
      xingceQuestions: b.xcTotal,
      xingceAcc: b.xcTotal > 0 ? roundTo((b.xcCorrect / b.xcTotal) * 100, 0) : null,
      shenlunCount: b.slSessions,
      shenlunPct: b.slSessions > 0 ? Math.round(b.slPctSum / b.slSessions) : null,
    });
  }

  return {
    xingceQuestions: totalXcQ,
    xingceAccuracy: totalXcQ > 0 ? Math.round((totalXcCorrect / totalXcQ) * 100) : 0,
    shenlunSessions: totalSlSessions,
    shenlunAvgPct: totalSlSessions > 0 ? Math.round(totalSlPctSum / totalSlSessions) : 0,
    dailyPoints,
  };
}
