import type { GraphicPanelDescriptor } from './judgment.js';
import { V100_GRAPHIC_TWIN_BRANCH_EXTRA } from './v100ContentExpansion.js';
import { IDIOM_CONTEXT_DRILLS, type IdiomContextDrill } from './idiomContextDrills.js';
import { getVerbalWordFrequency, type VerbalWordFrequency } from './verbalCorpus.js';

/**
 * Shuffle 4 fixed options without mutating the source bank and track the new answerIndex
 * (plus synchronized optionAudit when provided).
 */
export function shuffleDrillOptions(
  options: readonly [string, string, string, string],
  answerIndex: number,
  optionAudit?: readonly string[]
): { options: [string, string, string, string]; answerIndex: number; optionAudit?: string[] } {
  const hasSyncAudit = Array.isArray(optionAudit) && optionAudit.length === options.length;
  const tagged = options.map((text, idx) => ({
    text,
    isCorrect: idx === answerIndex,
    audit: hasSyncAudit ? optionAudit[idx] : undefined,
  }));
  for (let i = tagged.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tagged[i], tagged[j]] = [tagged[j], tagged[i]];
  }
  const nextOpts = tagged.map((t) => t.text) as [string, string, string, string];
  const nextAns = tagged.findIndex((t) => t.isCorrect);
  return {
    options: nextOpts,
    answerIndex: nextAns >= 0 ? nextAns : answerIndex,
    ...(hasSyncAudit ? { optionAudit: tagged.map((t) => t.audit ?? '') } : {}),
  };
}

export interface WordExamChainBatch {
  word: string;
  questionCount: number;
  answerCount: number;
  corpusFrequency: VerbalWordFrequency | null;
  drills: IdiomContextDrill[];
}

export interface DataThreeStepStage {
  prompt: string;
  options: [string, string, string, string];
  answerIndex: number;
}

export interface DataThreeStepChainDrill {
  id: string;
  topic: '基期与现期' | '增长率与隔年/混合' | '比重与两期比较' | '平均数与倍数';
  material: string;
  question: string;
  step1Type: DataThreeStepStage;
  step2Formula: DataThreeStepStage;
  step3Estimate: DataThreeStepStage;
  oneLineVerdict: string;
  detailExplanation: string;
}

export interface GraphicTwinBranchDrill {
  id: string;
  pairTitle: string;
  triggerCue: string;
  panelA: GraphicPanelDescriptor;
  panelAHint: string;
  panelB: GraphicPanelDescriptor;
  panelBHint: string;
  prompt: string;
  options: [string, string, string, string];
  answerIndex: number;
  oneLineVerdict: string;
  detailExplanation: string;
}

export interface ShenlunHighlightSegment {
  id: string;
  text: string;
  isTarget?: boolean;
}

export interface ShenlunHighlightTranslateDrill {
  id: string;
  theme: '基层治理' | '乡村振兴' | '营商环境' | '生态保护' | '数字政府';
  prompt: string;
  segments: ShenlunHighlightSegment[];
  colloquialPhrase: string;
  normativeTerm: string;
  options: [string, string, string, string];
  answerIndex: number;
  scoringSentence: string;
  oneLineVerdict: string;
  detailExplanation: string;
}

/**
 * Group verified context drills (>= 3 appearances per word) paired with 10-year corpus frequency evidence
 * so users can compare how the same high-frequency word behaves across multiple authentic exam stems.
 */
export function buildWordExamChainBatches(options: {
  weakWords?: string[];
  limit?: number;
} = {}): WordExamChainBatch[] {
  const limit = options.limit ?? 24;
  if (!Number.isInteger(limit) || limit < 0) {
    throw new Error(`buildWordExamChainBatches: limit 必须是 ≥0 的整数，实际收到 ${limit}`);
  }
  if (limit === 0) return [];

  const weakSet = new Set(
    (options.weakWords ?? []).map((w) => String(w).trim()).filter(Boolean)
  );
  const byWord = new Map<string, { all: IdiomContextDrill[]; answers: number }>();

  for (const drill of IDIOM_CONTEXT_DRILLS) {
    const seenInDrill = new Set<string>();
    const ansWordSet = new Set(
      String(drill.options[drill.answerIndex] ?? '')
        .split(/\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2)
    );
    for (const opt of drill.options) {
      for (const token of String(opt).split(/\s+/)) {
        const w = token.trim();
        if (w.length < 2 || seenInDrill.has(w)) continue;
        seenInDrill.add(w);
        const bucket = byWord.get(w) ?? { all: [], answers: 0 };
        bucket.all.push(drill);
        if (ansWordSet.has(w)) bucket.answers += 1;
        byWord.set(w, bucket);
      }
    }
  }

  const candidates: WordExamChainBatch[] = [];
  for (const [word, bucket] of byWord.entries()) {
    if (bucket.all.length < 3) continue;
    const sortedDrills = [...bucket.all].sort((a, b) => {
      const aHasSource = a.sourceTag || a.sourceRef?.kind === 'verified_exam' ? 1 : 0;
      const bHasSource = b.sourceTag || b.sourceRef?.kind === 'verified_exam' ? 1 : 0;
      if (aHasSource !== bHasSource) return bHasSource - aHasSource;
      const aIsAns = String(a.options[a.answerIndex] ?? '').includes(word) ? 1 : 0;
      const bIsAns = String(b.options[b.answerIndex] ?? '').includes(word) ? 1 : 0;
      return bIsAns - aIsAns;
    });

    candidates.push({
      word,
      questionCount: bucket.all.length,
      answerCount: bucket.answers,
      corpusFrequency: getVerbalWordFrequency(word),
      drills: sortedDrills.slice(0, 5),
    });
  }

  candidates.sort((a, b) => {
    const aWeak = weakSet.has(a.word) ? 1 : 0;
    const bWeak = weakSet.has(b.word) ? 1 : 0;
    if (aWeak !== bWeak) return bWeak - aWeak;
    const aFreq = a.corpusFrequency?.questionCount ?? 0;
    const bFreq = b.corpusFrequency?.questionCount ?? 0;
    if (b.answerCount !== a.answerCount) return b.answerCount - a.answerCount;
    if (bFreq !== aFreq) return bFreq - aFreq;
    return b.questionCount - a.questionCount;
  });

  return candidates.slice(0, limit);
}

/**
 * 30 data-analysis 10-second 3-step reflection chains (Step 1 Type -> Step 2 Formula -> Step 3 Shortcut).
 */
export const DATA_3STEP_CHAIN_DRILLS: DataThreeStepChainDrill[] = [
  {
    id: 'da3_01',
    topic: '基期与现期',
    material: '2025 年安徽省高技术制造业增加值 4,280 亿元，同比增长 14.2%。',
    question: '求 2024 年安徽省高技术制造业增加值约为多少亿元？',
    step1Type: {
      prompt: '第1步（3秒判题型）：本题核心考点是？',
      options: ['基期量计算', '现期增长量', '两期比重差', '隔年增长率'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：正确算式结构是？',
      options: ['4280 ÷ (1 + 14.2%)', '4280 × (1 + 14.2%)', '4280 ÷ 14.2%', '4280 × 14.2% ÷ (1 + 14.2%)'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：最稳妥的不动笔口诀是？',
      options: ['14.2%≈1/7，转化为4280×7/8≈3745', '直接4280×(1−14.2%)精确等于3672', '4280÷0.142≈30140', '截位43×14≈602'],
      answerIndex: 0,
    },
    oneLineVerdict: '已知现期与 r 求基期：A/(1+r)，见到 14.2% 立刻转 1/7 乘 7/8 秒锁 3748 附近。',
    detailExplanation: '14.2% 极接近百化分 1/7 (14.29%)，故 1+r ≈ 8/7，倒数乘以 7/8 可在 4 秒内心算得 4280×7÷8 = 3745（精确值约 3747.8），不可直接套用化除为乘因为 r > 5% 误差会扩大。',
  },
  {
    id: 'da3_02',
    topic: '基期与现期',
    material: '2025 年某市进出口总额 6,120 亿元，同比增长 3.2%。',
    question: '求 2024 年该市进出口总额约为多少亿元？',
    step1Type: {
      prompt: '第1步（3秒判题型）：本题考点判定为？',
      options: ['小增长率基期量', '年均增长率', '现期比重', '基期倍数'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：对应算式为？',
      options: ['6120 ÷ (1 + 3.2%)', '6120 ÷ (1 - 3.2%)', '6120 × 3.2%', '6120 × (1 + 3.2%)'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：针对 |r| ≤ 5% 的秒杀口诀？',
      options: ['化除为乘：6120×(1−3.2%)≈6120−196=5924', '强行用6120×(1+3.2%)≈6316', '忽略3.2%直接选6120', '百化分1/31.25再乘30'],
      answerIndex: 0,
    },
    oneLineVerdict: '|r| ≤ 5% 稳用化除为乘：A/(1+r) ≈ A(1−r)，实算仅多偏约 r²（约 0.1%）。',
    detailExplanation: '当增长率绝对值不超过 5% 时，A/(1+r) 可快速近似为 A−A×r，6120×3.2%≈195.8，6120−196=5924（精确值约 5930.2），心算只需 4 秒。',
  },
  {
    id: 'da3_03',
    topic: '基期与现期',
    material: '2025 年某区规模以上工业利润 840 亿元，同比增长 25.0%。',
    question: '2025 年该区规上工业利润比 2024 年增加了多少亿元？',
    step1Type: {
      prompt: '第1步（3秒判题型）：题干问“增加了多少亿元”，考点是？',
      options: ['已知现期求增长量', '已知现期求基期', '求增长率', '求现期倍数'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：增长量标准公式？',
      options: ['840 ÷ (1 + 25%) × 25%', '840 × 25%', '840 ÷ 25%', '840 × (1 + 25%)'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：r = 1/n 口诀秒杀？',
      options: ['25%=1/4，增长量=840÷(4+1)=168', '直接840÷4=210', '840÷3=280', '840×(1−25%)=630'],
      answerIndex: 0,
    },
    oneLineVerdict: 'r = +1/n 时，增长量 = 现期 / (n + 1)；见 25%(1/4) 直接除以 5 得 168！',
    detailExplanation: '百化分求增长量核心口诀：r = +1/n 则 Δ = A/(n+1)；r = -1/n 则降幅 Δ = A/(n-1)。这里 n=4，直接 840÷5 = 168 亿元零误差秒杀。',
  },
  {
    id: 'da3_04',
    topic: '基期与现期',
    material: '2025 年某市煤炭消费量 1,350 万吨，同比下降 16.7%。',
    question: '2025 年该市煤炭消费量比 2024 年减少了多少万吨？',
    step1Type: {
      prompt: '第1步（3秒判题型）：题干问减少量，考点属于？',
      options: ['负增长率求减少量', '正增长量', '两期平均数差', '基期比重'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：减少量算式应写为？',
      options: ['1350 ÷ (1 - 16.7%) × 16.7%', '1350 × 16.7%', '1350 ÷ (1 + 16.7%) × 16.7%', '1350 ÷ 16.7%'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：r = -1/n 秒杀口诀？',
      options: ['16.7%≈1/6，减少量=1350÷(6−1)=270', '1350÷(6+1)≈193', '1350÷6=225', '1350×16.7%≈225'],
      answerIndex: 0,
    },
    oneLineVerdict: '负增长率 r = −1/n 时，减少量 = 现期 / (n − 1)！16.7%≈1/6 立刻除以 5 得 270。',
    detailExplanation: '16.7% 对应 1/6，负号对应分母用 n−1 即 6−1=5，1350÷5=270 万吨；切勿按正增长误用 n+1 算出 193。',
  },
  {
    id: 'da3_05',
    topic: '基期与现期',
    material: '2025 年全国快递业务量 1,620 亿件，2024 年为 1,350 亿件，若按此同比增速保持不变。',
    question: '预计 2026 年全国快递业务量约为多少亿件？',
    step1Type: {
      prompt: '第1步（3秒判题型）：“按同比增速不变预测下一年”考的是？',
      options: ['现期量递推（保持增长率不变）', '保持增长量不变', '平均数增长率', '基期差值'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：保持增速不变时的公式？',
      options: ['1620² ÷ 1350', '1620 + (1620 - 1350)', '1350² ÷ 1620', '(1620 - 1350) ÷ 1620'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：先心算现期增速再乘现期？',
      options: ['增量270÷1350=20%，故2026=1620×1.2=1944', '按增量不变1620+270=1890', '270÷1620≈16.7%再乘1620', '直接1620×1.35=2187'],
      answerIndex: 0,
    },
    oneLineVerdict: '保持增速不变：下期 = 现期 × (现期/基期)；先求 r = 270/1350 = 20%，1620×1.2 = 1944！',
    detailExplanation: '题干明确“保持同比增速不变”，而非“增长量不变”，故不能简单加 270 得 1890；1350 增至 1620 正好增 270 即 +20%，次年再增 20% 为 1620 + 324 = 1944 亿件。',
  },
  {
    id: 'da3_06',
    topic: '基期与现期',
    material: '2025 年某省软件业务收入 5,400 亿元，比 2024 年增长 1,080 亿元；同期电子信息制造收入 8,100 亿元，同比增长 12.5%。',
    question: '2024 年该省两项合计收入（基期和）约为多少亿元？',
    step1Type: {
      prompt: '第1步（3秒判题型）：本题属于？',
      options: ['基期和计算（现期减增量 + 百化分基期）', '现期比重', '混合增长率', '两期平均数差'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：正确列式组合是？',
      options: ['(5400 - 1080) + 8100 ÷ (1 + 12.5%)', '5400 ÷ (1 + 1080%) + 8100 × 87.5%', '(5400 + 8100) ÷ (1 + 12.5%)', '5400 + 8100 - 1080'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：利用 12.5%=1/8 快速心算？',
      options: ['4320 + 8100×8/9 = 4320 + 7200 = 11520', '4320 + 8100×7/8 = 11408', '5400 + 7200 = 12600', '4320 + 8100÷8 = 5332'],
      answerIndex: 0,
    },
    oneLineVerdict: '12.5%=1/8 时，A/(1+1/8)=A×8/9！8100×8/9=7200 整除秒出。',
    detailExplanation: '前半部分已直接给出增长量 1,080，基期即 5400−1080=4320；后半部分 1+12.5%=9/8，倒数为 8/9，8100×8÷9=7200，合计 11,520 亿元。',
  },
  {
    id: 'da3_07',
    topic: '基期与现期',
    material: '2025 年一季度某市餐饮收入 180 亿元，2024 年一季度为 150 亿元；全年目标为 800 亿元。',
    question: '按 2025 年一季度同比增速推算，二至四季度的基期或下期应如何拆算？若一季度比去年增多少个百分点，先求 2024 年二到四季度占比。若问“2025年一季度同比增速若保持到二季度（去年二季度200亿）”，二季度现期预计为？',
    step1Type: {
      prompt: '第1步（3秒判题型）：依据已知量推算另一时段的同比增速现期，属于？',
      options: ['现期量套算（B期基期 × (1 + A期同比r)）', '间隔增长率', '比重差', '基期差'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：先算 r 再乘去年二季度？',
      options: ['200 × (180 ÷ 150)', '200 + (180 - 150)', '180 × (200 ÷ 150)', '200 ÷ (180 ÷ 150)'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：比例倍数直乘？',
      options: ['180/150=1.2，200×1.2=240', '200+30=230', '150/180×200≈167', '200×1.3=260'],
      answerIndex: 0,
    },
    oneLineVerdict: '先锁定比值 180/150=1.2（增长20%），再套 200×1.2=240 亿元。',
    detailExplanation: '一季度同比倍数为 180÷150=1.2（即增长 20%），二季度去年基期为 200 亿元，按同增速即 200×1.2=240 亿元。',
  },
  {
    id: 'da3_08',
    topic: '基期与现期',
    material: '2025 年某省粮食总产量 4,150 万吨，比上年减产 2.0%。',
    question: '2024 年该省粮食总产量约为多少万吨？',
    step1Type: {
      prompt: '第1步（3秒判题型）：“比上年减产 2.0%”求上年，考点是？',
      options: ['负小增长率基期量', '正小增长率基期', '现期减少量', '隔年增长'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：算式应当是？',
      options: ['4150 ÷ (1 - 2.0%)', '4150 ÷ (1 + 2.0%)', '4150 × (1 - 2.0%)', '4150 ÷ 2.0%'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：|r|=2%≤5% 化除为乘？',
      options: ['4150×(1+2%)=4150+83=4233（略大于4233）', '4150×(1−2%)=4067', '4150+200=4350', '4150÷2=2075'],
      answerIndex: 0,
    },
    oneLineVerdict: '负小 r 化除为乘变加号：A/(1−r) ≈ A(1+r)，且精确值略大于估算值！',
    detailExplanation: '由于 (1−r)(1+r) = 1−r² < 1，因此 1/(1−r) 总是略大于 1+r。4150×1.02 = 4233，精确值 4150÷0.98 ≈ 4234.7，比 4233 略大一点点。',
  },
  {
    id: 'da3_09',
    topic: '增长率与隔年/混合',
    material: '2025 年某市旅游总收入同比增长 18.0%，2024 年同比增长 10.0%。',
    question: '2025 年该市旅游总收入比 2023 年增长了百分之多少？',
    step1Type: {
      prompt: '第1步（3秒判题型）：跨一年求增长率（2025 vs 2023），考点是？',
      options: ['隔年增长率', '年均增长率', '混合增长率', '增长量比较'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：隔年增长率公式？',
      options: ['18% + 10% + 18% × 10%', '18% + 10%', '18% + 10% - 18% × 10%', '(18% + 10%) ÷ 2'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：口算交叉项直接秒？',
      options: ['28% + 1.8% = 29.8%', '18%+10%=28.0%', '28% − 1.8% = 26.2%', '18%×10%=1.8%'],
      answerIndex: 0,
    },
    oneLineVerdict: '隔年增长率 R = r1 + r2 + r1×r2，切记加乘积项 18%×10% = +1.8%！',
    detailExplanation: '命题高频故意把 r1+r2 = 28% 设成干扰选项；正确算式是 18% + 10% + 0.18×0.10 = 29.8%。',
  },
  {
    id: 'da3_10',
    topic: '增长率与隔年/混合',
    material: '2025 年某省房地产开发投资同比下降 8.0%，2024 年同比下降 5.0%。',
    question: '2025 年该省房地产开发投资比 2023 年变化了多少？',
    step1Type: {
      prompt: '第1步（3秒判题型）：连续两年负增长求跨年变动，考点是？',
      options: ['带负号隔年增长率', '平均降幅', '两期比重差', '基期倍数'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：注意负负得正的公式是？',
      options: ['-8% + (-5%) + (-8%) × (-5%)', '-8% - 5% - 8% × 5%', '(-8% - 5%) ÷ 2', '8% × 5%'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：负负得正心算结果？',
      options: ['−13% + 0.4% = −12.6%（下降12.6%）', '−13% − 0.4% = −13.4%', '直接相加 −13.0%', '下降 4.0%'],
      answerIndex: 0,
    },
    oneLineVerdict: '双负隔年：r1 + r2 + r1×r2 中负负得正，降幅比 −13% 略小，得 −12.6%！',
    detailExplanation: '(-8%) + (-5%) = -13%，(-8%)×(-5%) = +0.4%，两者相加为 -12.6%，即下降 12.6%，比简单相加少降 0.4 个百分点。',
  },
  {
    id: 'da3_11',
    topic: '增长率与隔年/混合',
    material: '2025 年上半年某市一般公共预算收入 420 亿元，同比增长 6.0%；下半年 580 亿元，同比增长 11.0%。',
    question: '2025 年全年该市一般公共预算收入同比增速最可能落在哪个区间？',
    step1Type: {
      prompt: '第1步（3秒判题型）：已知上下半年（部分）增速求全年（整体）增速，考的是？',
      options: ['混合增长率居中偏向口诀', '隔年增长率', '平均数增长率', '两期比重差'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：混合判定第一步先卡范围与偏向？',
      options: ['整体r介于6%与11%之间，且580>420偏向11%即(8.5%, 11%)', '直接(6%+11%)÷2=8.5%', '用11%−6%=5.0%', '介于6%与8.5%之间'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：若用十字/线段法精细估算？',
      options: ['量比近4:6，距8.5%再偏高约0.5%→约8.9%', '精确必须等于6.5%', '直接11%−2%=9.8%', '必然大于11%'],
      answerIndex: 0,
    },
    oneLineVerdict: '混合 r 居中（6%~11%），且偏向基期大的一侧（下半年580>上半年420，故>8.5%）！',
    detailExplanation: '整体增速一定介于两部分增速之间，中位数为 8.5%；下半年现期 580 明显大于上半年 420 且增速差小，基期同样下半年更大，因此整体增速必严格落在 (8.5%, 11%) 内（约 8.85%）。',
  },
  {
    id: 'da3_12',
    topic: '增长率与隔年/混合',
    material: '2025 年全年某省社会消费品零售总额同比增长 7.2%，其中城镇同比增长 6.5%，乡村同比增长 9.3%。',
    question: '2024 年该省城镇与乡村社零额的基期比值最接近多少？',
    step1Type: {
      prompt: '第1步（3秒判题型）：已知整体和两部分的增长率，反推两部分基期比例，考点是？',
      options: ['混合增长率十字交叉（线段法）求基期量之比', '现期比重', '两期平均数', '隔年增长'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：城镇与乡村距整体距离反比列式？',
      options: ['基期比(城:乡) = (9.3% - 7.2%) : (7.2% - 6.5%)', '现期比(城:乡) = 6.5% : 9.3%', '基期比 = (7.2% - 6.5%) : (9.3% - 7.2%)', '基期比 = 9.3% : 6.5%'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：距离反比秒出结果？',
      options: ['距离比0.7%:2.1%=1:3，故基期量反比为 3:1', '距离比1:3，故基期比为 1:3', '城镇更小约为 1:2', '无法比较约 1:1'],
      answerIndex: 0,
    },
    oneLineVerdict: '混合线段法求的是【基期量】之比，且“距谁近谁基期大”：7.2% 离 6.5% 仅 0.7，城:乡=3:1！',
    detailExplanation: '城镇 6.5% 与整体 7.2% 仅差 0.7 个百分点，乡村 9.3% 与整体差 2.1 个百分点；由距离与基期量成反比，城镇基期 : 乡村基期 = 2.1 : 0.7 = 3 : 1。',
  },
  {
    id: 'da3_13',
    topic: '增长率与隔年/混合',
    material: '2025 年前三季度某区研发经费支出 45.0 亿元，同比增长 12.0%；全年研发经费支出 65.0 亿元，同比增长 10.0%。',
    question: '2025 年四季度该区研发经费支出同比增速范围是？',
    step1Type: {
      prompt: '第1步（3秒判题型）：已知总体(全年)与一部分(前三季度)，求另一部分(四季度)增速？',
      options: ['混合增长率逆向推部分', '隔年增长率', '平均数增长率', '基期倍数'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：先用大小偏向确定上下界？',
      options: ['全年10%居中，前三季12%>10% → 四季度必 < 10%', '四季度必在 10%~12% 之间', '四季度必 > 12%', '四季度恰好等于 10%'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：估算具体约值？',
      options: ['四季度现期20亿，约45:20≈9:4，距离差2%×9/4=4.5% → 约5.5%', '距10%偏2% → 约8.0%', '45÷65≈69% → 约−12%', '只能等于0%'],
      answerIndex: 0,
    },
    oneLineVerdict: '整体在中间！已知总体 10% 与部分 12%，另一部分一定比 10% 更低，按量比 45:20 拉出约 5.5%！',
    detailExplanation: '前三季度基期约 40.2 亿、四季度现期 20 亿（基期约 19 亿），量比约 2.1:1；前三季度高出整体 2%，四季度应低于整体约 2%×2.1≈4.2%，即约 5.8%（严格精确约 5.7%）。',
  },
  {
    id: 'da3_14',
    topic: '增长率与隔年/混合',
    material: '2025 年某市快递单量 14.4 亿件，2024 年为 12.0 亿件；2023 年为 10.0 亿件。',
    question: '2025 年该市快递单量的同比增速比 2024 年变化了多少？',
    step1Type: {
      prompt: '第1步（3秒判题型）：对比连续两年的同比增长率变化，考点是？',
      options: ['两年增速作差（百分点比较）', '隔年增长率', '两期比重差', '年均增长量'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：分别写出两年增长率算式？',
      options: ['(14.4-12.0)/12.0 与 (12.0-10.0)/10.0', '(14.4-12.0)/14.4 与 (12.0-10.0)/12.0', '14.4/10.0 - 1', '(14.4-10.0)/2'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：口算各自增速并比较？',
      options: ['2.4/12=20% 与 2.0/10=20%，增速持平（相差0个百分点）', '增量2.4>2.0，故增速加快', '2025比2024慢2个百分点', '2025为44%'],
      answerIndex: 0,
    },
    oneLineVerdict: '增速看“增量/基期”而非只看增量绝对值：2.4/12=20% 与 2.0/10=20% 刚好持平！',
    detailExplanation: '高频陷阱是用增量 2.4>2.0 误判为提速；分别除各自基期后 2.4÷12.0=20%，2.0÷10.0=20%，二者完全持平。',
  },
  {
    id: 'da3_15',
    topic: '增长率与隔年/混合',
    material: '某市居民人均消费支出 2021 年为 2.0 万元，2025 年为 2.8 万元。',
    question: '若计算 2021—2025 年年均增长率 r，在已知 (1+10%)⁴ ≈ 1.464、1.088⁴ ≈ 1.400 时如何估算？',
    step1Type: {
      prompt: '第1步（3秒判题型）：“XXXX—YYYY 年均增长率”，考点判定为？',
      options: ['年均增长率（差值年限 n = 4）', '隔年增长率', '年均增长量', '平均数增长率'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：年均增长率关系式？',
      options: ['(1 + r)⁴ = 2.8 ÷ 2.0 = 1.4', '(1 + r)⁵ = 1.4', 'r = (2.8 - 2.0) ÷ 2.0 ÷ 4', 'r = 4 × (2.8 ÷ 2.0)'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：结合增量均摊上界排选项？',
      options: ['总增速40%÷4=10%是严格上界，真值必<10%，即约8.8%', '直接40%÷4=10.0%', '40%÷5=8.0%', '必然高于10%'],
      answerIndex: 0,
    },
    oneLineVerdict: '年均增长率必【严格小于】总增长率/n（40%/4=10% 是死上界），秒排 ≥10% 选 8.8%！',
    detailExplanation: '由二项展开 (1+r)^n = 1 + nr + C(n,2)r² + ... > 1 + nr，因此年均增长率 r 恒小于总增长率÷n（当 r>0 时），10% 为严格上界，故锁定略小于 10% 的 8.8%。',
  },
  {
    id: 'da3_16',
    topic: '增长率与隔年/混合',
    material: '2025 年 1—11 月某省规模以上服务业营收 7,200 亿元，同比增长 9.0%；2025 年 1—12 月累计营收 7,950 亿元，同比增长 9.6%。',
    question: '2025 年 12 月当月该省规上服务业营收同比增速与 9.6% 相比如何？',
    step1Type: {
      prompt: '第1步（3秒判题型）：1—11 月累计 + 12 月当月 = 全年累计，属于？',
      options: ['累计拆分当月混合增长率', '隔年增长率', '平均数差', '基期和'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：先判定当月相对累计增速的位置？',
      options: ['12月拉高整体(9.0%→9.6%) → 12月增速必 > 9.6%', '12月增速介于 9.0% 和 9.6% 之间', '12月增速必 < 9.0%', '12月增速必等于 0.6%'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：利用 7200:750≈9.6:1 反拉估算？',
      options: ['距整体差0.6%×(9.6/1)≈5.8% → 约15%~16%', '直接9.6%+0.6%=10.2%', '9.6%×2=19.2%', '约7.5%'],
      answerIndex: 0,
    },
    oneLineVerdict: '累计由 9.0% 被 12 月拉升到 9.6%，12 月必然 > 9.6%，且因只占约 1/10 量级，涨幅会放大约 10 倍至 15%+！',
    detailExplanation: '12 月现期约 750 亿，1—11 月约 7,200 亿（基期约 9.6 倍），故 12 月增速需比全年高出约 0.6%×9.6 ≈ 5.8 个百分点，即约 15.4%。',
  },
  {
    id: 'da3_17',
    topic: '比重与两期比较',
    material: '2025 年安徽省软件及信息技术服务业收入 1,800 亿元，同比增长 18.0%；全省服务业总增加值 28,000 亿元，同比增长 6.0%。',
    question: '2025 年该省软件收入占全省服务业总增加值的比重与 2024 年相比上升还是下降？',
    step1Type: {
      prompt: '第1步（3秒判题型）：“比重与上年相比上升/下降”考点是？',
      options: ['两期比重方向判断（看部分增速 a 与整体增速 b）', '基期比重精确计算', '平均数增长率', '隔年增长'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：方向判断核心不等式？',
      options: ['a = 18.0% > b = 6.0% → 比重上升', 'a > b → 比重下降', '只看 1800 < 28000 → 下降', '看 18% − 6% = 12% → 上升 12 个百分点'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：若进一步问“变化约多少个百分点”？',
      options: ['变化量 < |a−b|=12个百分点，具体约 (1800/28000)×12%/1.18 ≈ +0.65个百分点', '直接等于18%−6%=+12个百分点', '约 +6.4 个百分点', '约 +1.8 个百分点'],
      answerIndex: 0,
    },
    oneLineVerdict: '两期比重：a > b 必上升，且上升幅度必【小于】(a−b)（因还需乘 A/B），这里仅约 +0.65 个百分点！',
    detailExplanation: '两期比重差公式为 (A/B) × (a−b)/(1+a)。因 A/B ≈ 6.4% < 1 且 1+a > 1，差值必然远小于 a−b = 12%，约 0.65 个百分点。',
  },
  {
    id: 'da3_18',
    topic: '比重与两期比较',
    material: '2025 年某市高新技术产业产值 3,200 亿元，占全市规上工业总产值的 40.0%；其中该市高新产值同比增长 15.0%，全市规上工业总产值同比增长 5.0%。',
    question: '2025 年该市高新技术产业产值占规上工业比重比 2024 年变化了多少个百分点？',
    step1Type: {
      prompt: '第1步（3秒判题型）：题干已直接给出“现期比重 40%”与两个增速，考点是？',
      options: ['两期比重差计算', '基期比重', '现期比重', '平均数增长率'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：套用现期比重的两期比重差算式？',
      options: ['40% × (15% - 5%) ÷ (1 + 15%)', '40% × (15% - 5%) ÷ (1 + 5%)', '40% × (15% + 5%) ÷ (1 + 15%)', '15% - 5%'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：两步心算直接锁定？',
      options: ['40%×10%=4个百分点，再除以1.15 → 约上升3.5个百分点', '直接40%×10%=上升4.0个百分点', '15%−5%=上升10.0个百分点', '上升 0.35 个百分点'],
      answerIndex: 0,
    },
    oneLineVerdict: '先看符号 (+10%)，再算 40%×10% = 4%，再除以 (1+15%) 略缩小至约 3.48 个百分点！',
    detailExplanation: '注意分母是 1 + 部分增速 a (1.15)，不是 1 + b！4 ÷ 1.15 ≈ 3.48 个百分点，方向为上升，常考把 4.0 个百分点设为未除以 1.15 的干扰项。',
  },
  {
    id: 'da3_19',
    topic: '比重与两期比较',
    material: '2025 年某省线上零售额 2,400 亿元，同比增长 20.0%；全省社零总额 12,000 亿元，同比增长 5.0%。',
    question: '2024 年该省线上零售额占全省社零总额的比重是多少？',
    step1Type: {
      prompt: '第1步（3秒判题型）：求去年的占比，考点是？',
      options: ['基期比重计算', '两期比重差', '现期比重', '混合增长率'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：基期比重拆项公式？',
      options: ['(2400 ÷ 12000) × (1 + 5%) ÷ (1 + 20%)', '(2400 ÷ 12000) × (1 + 20%) ÷ (1 + 5%)', '2400 ÷ 12000', '(2400 ÷ 12000) × (20% - 5%)'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：现期比重乘修正因子？',
      options: ['现期20% × (1.05/1.20) = 20% × 7/8 = 17.5%', '现期20% × (1.20/1.05) ≈ 22.9%', '20% − 15% = 5.0%', '12000÷2400 = 20%'],
      answerIndex: 0,
    },
    oneLineVerdict: '基期比重 = (A/B) × (1+b)/(1+a)；先看 1.05/1.20 < 1 说明去年比重比 20% 小，20%×(1.05/1.2)=17.5% 整除！',
    detailExplanation: '2025 年现期比重 2400/12000 = 20%；因部分增速 20% > 整体 5%，现期比去年高，故去年更低。20% × 1.05 ÷ 1.20 = 21% ÷ 1.2 = 17.5%。',
  },
  {
    id: 'da3_20',
    topic: '比重与两期比较',
    material: '2025 年某省农产品出口 90 亿元，同比增长 10.0%；全省出口总额 1,500 亿元，同比增长 10.0%。',
    question: '2025 年农产品出口占全省出口总额比重与上年相比？',
    step1Type: {
      prompt: '第1步（3秒判题型）：部分增速与整体增速相等时的两期比重判定？',
      options: ['两期比重持平检验', '必须先算出去年具体值', '基期差', '间隔增长'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：判据关系式为？',
      options: ['a = 10.0% = b → 比重差 = 0，完全持平', '因90远小于1500 → 比重下降', 'a×b=1% → 上升1个百分点', '无法判断'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：现期与基期比重值直接等于？',
      options: ['均等于 90/1500 = 6.0%，变化 0 个百分点', '现期 6%，基期 6.6%', '现期 6%，基期 5.4%', '上升 0.6 个百分点'],
      answerIndex: 0,
    },
    oneLineVerdict: 'a = b 时，(1+b)/(1+a) = 1，基期比重与现期比重完全相等（均 6.0%）！',
    detailExplanation: '当且仅当部分增长率等于整体增长率时，比重不发生任何变化；不必再去把 90÷1.1 和 1500÷1.1 算出来。',
  },
  {
    id: 'da3_21',
    topic: '比重与两期比较',
    material: '2025 年某市夜间经济消费额占社零总额的比重为 28.0%，同比增长率为 22.0%；全市社零总额同比增长 11.0%。',
    question: '2024 年该市夜间经济消费额占比约为多少？',
    step1Type: {
      prompt: '第1步（3秒判题型）：已知现期比重(28%)与部分/整体增速求去年比重，考点是？',
      options: ['已知现期比重求基期比重', '两期比重差', '现期比重', '平均数增长率'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：公式为？',
      options: ['28% × (1 + 11%) ÷ (1 + 22%)', '28% × (1 + 22%) ÷ (1 + 11%)', '28% − (22% − 11%)', '28% ÷ (1 + 22%)'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：利用 1.11/1.22 与约分心算？',
      options: ['28%×1.11/1.22≈28%×0.91≈25.5%', '28%−11%=17.0%', '28%×1.22/1.11≈30.8%', '28%÷1.22≈23.0%'],
      answerIndex: 0,
    },
    oneLineVerdict: '1.11/1.22 = 111/122 ≈ 1−11/122 ≈ 0.91，28%×0.91 = 25.48% ≈ 25.5%！',
    detailExplanation: '先把 1.11/1.22 视为 (1.22−0.11)/1.22 = 1 − 11/122 ≈ 1 − 9% = 0.91，28% × (1 − 9%) ≈ 25.5%，3 秒即可精准估算。',
  },
  {
    id: 'da3_22',
    topic: '比重与两期比较',
    material: '2025 年某市第一、二、三产业增加值占比分别变化，已知当年地区生产总值同比增长 5.5%，第二产业增加值同比下降 1.2%。',
    question: '2025 年该市第二产业占 GDP 比重与上年相比如何变化？',
    step1Type: {
      prompt: '第1步（3秒判题型）：负部分增速 vs 正整体增速的比重方向判断？',
      options: ['两期比重升降定性判断', '隔年增长率', '平均数差', '基期倍数'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：比较部分 a 与整体 b 的符号关系？',
      options: ['a = -1.2% < b = 5.5% → 比重必下降', '只看差值 5.5−1.2>0 → 比重上升', '因一降一升无法判断', '比重上升 6.7 个百分点'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：注意差值 |a−b| 的大小？',
      options: ['a−b = −6.7%，比重下降（下降幅度小于6.7个百分点）', '比重上升 4.3 个百分点', '比重下降 1.2 个百分点', '比重恰下降 6.7 个百分点'],
      answerIndex: 0,
    },
    oneLineVerdict: '带负号比较：-1.2% < +5.5% 且差为 -6.7%，部分拖累整体故比重【必下降】！',
    detailExplanation: '部分增速低于整体增速时比重必然下降，-1.2% 低于 +5.5% 达 6.7 个百分点，因此比重一定下降，且下降百分点小于 6.7%。',
  },
  {
    id: 'da3_23',
    topic: '比重与两期比较',
    material: '2025 年某地专利授权 4.8 万件（同比 +20%），其中发明专利 1.2 万件（同比 +30%），实用新型 3.0 万件（同比 +15%）。',
    question: '与 2024 年相比，2025 年发明专利与实用新型占比的变化方向分别是？',
    step1Type: {
      prompt: '第1步（3秒判题型）：多项细分部分占同一整体的两期比重同屏对比？',
      options: ['多子项两期比重方向快判', '基期和比较', '增长量倍数', '年均增长'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：同时拿各子项增速对比总体 20%？',
      options: ['发明30%>20%（升）；实用15%<20%（降）', '两者都是正增长故比重都升', '发明1.2<实用3.0故发明比重降', '两者都不变'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：不需要算具体数值即可一秒出？',
      options: ['发明占比上升、实用新型占比下降', '发明占比下降、实用新型占比上升', '两者占比同时上升', '两者占比同时下降'],
      answerIndex: 0,
    },
    oneLineVerdict: '看比重变化只盯【增速】，与体量大小无关：跑赢大盘(30%>20%)就升，跑输(15%<20%)就降！',
    detailExplanation: '高频误区是觉得“都是正增长占比就升”或“体量小就降”；其实只要对比子项增速与总体增速 20%，30%>20% 必升，15%<20% 必降。',
  },
  {
    id: 'da3_24',
    topic: '平均数与倍数',
    material: '2025 年某省港口完成货物吞吐量 6.6 亿吨，同比增长 10.0%；挂靠货运船舶 3.0 万艘次，同比增长 20.0%。',
    question: '2025 年平均每艘次船舶货物吞吐量与 2024 年相比变化了百分之多少？',
    step1Type: {
      prompt: '第1步（3秒判题型）：问“平均每……变化了百分之多少（%）”，考点是？',
      options: ['平均数的增长率（(a−b)/(1+b)）', '两期平均数差', '两期比重差', '基期平均数'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：认清分子 A(货物) 与分母 B(艘次) 后套公式？',
      options: ['(10% - 20%) ÷ (1 + 20%)', '(20% - 10%) ÷ (1 + 10%)', '(10% - 20%) ÷ (1 + 10%)', '10% - 20%'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：心算分式结果？',
      options: ['−10% ÷ 1.2 ≈ −8.3%（下降约8.3%）', '−10%（直接相减）', '+8.3%（分子分母弄反）', '−10% ÷ 1.1 ≈ −9.1%'],
      answerIndex: 0,
    },
    oneLineVerdict: '平均数增长率 = (a−b)/(1+b)！“每艘次吞吐量”中艘次是分母 b=20%，故 (10%−20%)/1.2 = −8.3%！',
    detailExplanation: '口诀：“平均每后作分母”，每艘次所以船舶艘次是分母 B (b=20%)；分母增速大于分子故均值下降，−10%÷1.2 = −8.33%。',
  },
  {
    id: 'da3_25',
    topic: '平均数与倍数',
    material: '2025 年某市医院总诊疗 4,400 万人次，同比增长 10.0%；全市执业医师 20 万人，同比增长 10.0%。',
    question: '2025 年平均每位执业医师诊疗人次同比增长率为多少？',
    step1Type: {
      prompt: '第1步（3秒判题型）：分子增速 a = 分母增速 b 的平均数增长率判断？',
      options: ['平均数增长率零值特判', '两期比重差', '基期倍数', '隔年增长'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：套 (a−b)/(1+b)？',
      options: ['(10% - 10%) ÷ (1 + 10%) = 0%', '4400 ÷ 20 = 220%', '10% + 10% = 20%', '220 × 10% = 22%'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：直接零计算秒锁？',
      options: ['0%（基本持平/不变）', '上升 10%', '上升 1%', '下降 10%'],
      answerIndex: 0,
    },
    oneLineVerdict: 'a = b 时，无论是比重差还是平均数增长率都严格为 0%！',
    detailExplanation: '诊疗人次与医师人数同增 10.0%，分子分母同比例扩大，人均诊疗量完全不变（2024 年同样为 4000/18.18 ≈ 220 人次/人）。',
  },
  {
    id: 'da3_26',
    topic: '平均数与倍数',
    material: '2025 年某省铁路客运周转量 1,260 亿人公里，同比增长 15.0%；旅客发送量 3.0 亿人，同比增长 5.0%。',
    question: '2025 年该省铁路旅客平均运距（=周转量/发送量）比 2024 年增加了多少公里？',
    step1Type: {
      prompt: '第1步（3秒判题型）：问平均运距“增加了多少【公里】（有单位）”考的是？',
      options: ['两期平均数差（(A/B)×(a−b)/(1+a)）', '平均数增长率（%）', '基期平均数', '现期倍数'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：注意分母为 1+a 而非 1+b！',
      options: ['(126000 ÷ 300) × (15% - 5%) ÷ (1 + 15%)', '(126000 ÷ 300) × (15% - 5%) ÷ (1 + 5%)', '(15% - 5%) ÷ (1 + 5%)', '126000 ÷ 300'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：先求现期均值再乘差比？',
      options: ['现期均值420公里 × 10% ÷ 1.15 ≈ 36.5公里', '420 × 10% = 42.0公里', '10% ÷ 1.05 ≈ 9.5公里', '420 + 42 = 462公里'],
      answerIndex: 0,
    },
    oneLineVerdict: '问【带单位差】用两期差公式 (A/B)×(a−b)/(1+a)：420 × 10% ÷ 1.15 ≈ 36.5 公里！',
    detailExplanation: '1260 亿人公里 ÷ 3.0 亿人 = 420 公里/人；千万注意分清：问【%】分母用 1+b，问【具体单位差】分母用 1+a（420÷11.5 ≈ 36.5 公里）。',
  },
  {
    id: 'da3_27',
    topic: '平均数与倍数',
    material: '2025 年某市新能源车销量 42 万辆，同比增长 40.0%；燃油车销量 30 万辆，同比增长 5.0%。',
    question: '2025 年该市新能源车销量是燃油车的倍数比 2024 年变化了多少？先求 2024 年新能源车销量是燃油车的多少倍？',
    step1Type: {
      prompt: '第1步（3秒判题型）：求去年的 A/B 倍数，考点是？',
      options: ['基期倍数计算（与基期比重同构）', '现期倍数', '“多几倍”需再减1', '隔年增长'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：基期倍数列式？',
      options: ['(42 ÷ 30) × (1 + 5%) ÷ (1 + 40%)', '(42 ÷ 30) × (1 + 40%) ÷ (1 + 5%)', '42 ÷ 30', '(42 ÷ 30) - 1'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：先算现期 1.4 倍再约分？',
      options: ['1.4 × 1.05 ÷ 1.40 = 1.05 倍（2024年恰好为1.05倍）', '1.4 × 1.40 ÷ 1.05 ≈ 1.87倍', '1.40 − 1.00 = 0.40倍', '42 ÷ 30 = 1.40倍'],
      answerIndex: 0,
    },
    oneLineVerdict: '发现 42/30 = 1.4 恰好与分母 1+40% = 1.4 约掉！基期倍数直接 = 1.05 倍！',
    detailExplanation: '先化简比值 42/30 = 1.4，再乘 (1.05)/(1.40)，1.4 分子分母直接抵消，秒得 1.05 倍（若题目问“多几倍”记得减 1 得 0.05 倍）。',
  },
  {
    id: 'da3_28',
    topic: '平均数与倍数',
    material: '2025 年某省夏粮播种面积 3,600 万亩，总产量 1,584 万吨；2024 年播种面积 3,600 万亩，总产量 1,440 万吨。',
    question: '2025 年该省夏粮单位面积产量比上年增长了多少（% / 公斤每亩）？若问增长率，增速为？',
    step1Type: {
      prompt: '第1步（3秒判题型）：面积不变情况下看单产增长率，属于？',
      options: ['分母不变时的平均数增长率直算', '必须先乘1000化为公斤再算', '两期比重差', '基期和'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：分母增速 b = 0 时最简式？',
      options: ['总产量增速 a = (1584 - 1440) ÷ 1440（因 b=0）', '(1584 - 1440) ÷ 3600', '(1584 ÷ 1440) × (3600 ÷ 1584)', '1584 ÷ 1440'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：口算秒锁？',
      options: ['144 ÷ 1440 = +10.0%（零换算秒出）', '4.4%（未约分算错）', '+14.4%', '+9.1%'],
      answerIndex: 0,
    },
    oneLineVerdict: '单产增长率 = (a−b)/(1+b)，当播种面积不变（b=0）时，单产增速就是总产增速 144/1440 = 10%！',
    detailExplanation: '无需费时把万吨/万亩换算成公斤/亩，增长率是无量纲比值且分母面积两年均为 3600 万亩（b=0），直接算总产量增速 144÷1440 = 10.0% 即可。',
  },
  {
    id: 'da3_29',
    topic: '比重与两期比较',
    material: '2025 年某省数字经济核心产业增加值 9,600 亿元，同比增长 16.0%；全省 GDP 为 48,000 亿元，同比增长 6.0%。',
    question: '若保持两者各自增速不变，2025 年数字经济占 GDP 比重较上年提高约几个百分点？',
    step1Type: {
      prompt: '第1步（3秒判题型）：现期比重 9600/48000 与两期变化判断？',
      options: ['两期比重差计算（整数比例约分）', '混合增长率', '隔年增长率', '基期倍数'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：写出两期比重差全式？',
      options: ['(9600 ÷ 48000) × (16% - 6%) ÷ (1 + 16%)', '(9600 ÷ 48000) × (16% + 6%)', '16% - 6%', '(9600 ÷ 48000) ÷ 1.06'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：先约掉 9600/48000 = 20%？',
      options: ['20% × 10% ÷ 1.16 = 2% ÷ 1.16 ≈ 1.72个百分点', '20% × 10% = 2.0个百分点', '16% − 6% = 10个百分点', '0.17个百分点'],
      answerIndex: 0,
    },
    oneLineVerdict: '9600/48000 = 1/5 = 20%，20%×10% = 2%，再除以 1.16 得 1.72 个百分点（远小于 2%）！',
    detailExplanation: '观察数字 96×5=480 可 1 秒约出 20% 现期比重，乘以 10% 增速差得 2 个百分点，最后除以 1.16（≈缩小 14%）得约 1.72 个百分点。',
  },
  {
    id: 'da3_30',
    topic: '平均数与倍数',
    material: '2025 年某市跨境电商交易额 240 亿元，比 2024 年增长 20.0%；同期全市外贸总额 1,000 亿元，2024 年为 960 亿元。',
    question: '2025 年该市外贸总额是跨境电商交易额的多少倍（与“多多少倍”区分）？若问“高出多少倍”，答案是？',
    step1Type: {
      prompt: '第1步（3秒判题型）：看清题眼“高出多少倍 / 多几倍”，属于？',
      options: ['倍数与增长率换算陷阱（高出几倍 = 倍数 − 1）', '两期比重差', '基期倍数', '混合增长'],
      answerIndex: 0,
    },
    step2Formula: {
      prompt: '第2步（3秒选列式）：“外贸总额比跨境电商高出多少倍”对应算式？',
      options: ['1000 ÷ 240 - 1', '1000 ÷ 240', '(1000 - 960) ÷ 240', '240 ÷ 1000'],
      answerIndex: 0,
    },
    step3Estimate: {
      prompt: '第3步（4秒选估算法）：约分后切记减 1？',
      options: ['1000/240 = 25/6 ≈ 4.17 倍 → 高出 4.17 − 1 ≈ 3.17 倍', '直接等于 4.17 倍', '等于 4.0 倍', '等于 2.17 倍'],
      answerIndex: 0,
    },
    oneLineVerdict: '是 A 的 B 倍 = A/B (4.17)；比 A【多/高出】几倍 = A/B − 1 (3.17)！永远比“是几倍”小 1！',
    detailExplanation: '考场最经典的一字之差坑：“是几倍”直接 1000÷240 ≈ 4.17，“多/高出几倍”等同于增长率语义，必须减 1 得 3.17 倍。',
  },
];

/**
 * 24 pairs of easily confused SVG graphical feature triggers ("twin branch drills").
 */
export const GRAPHIC_TWIN_BRANCH_DRILLS: GraphicTwinBranchDrill[] = [
  {
    id: 'gtb_01',
    pairTitle: '连通与一笔画 vs 封闭面数',
    triggerCue: '见到网格/多奇点线条图先数奇点还数面？',
    panelA: { kind: 'stroke_motif', oddVertices: 2 },
    panelAHint: '“日/田”字出头线条与少奇点图',
    panelB: { kind: 'chamber_curve', mode: 'regions', count: 4 },
    panelBHint: '规整多格封闭小窟窿分割',
    prompt: '面对左(图A)右(图B)两种高频图形外观，3 秒分流判断最稳妥的是？',
    options: [
      '图A 2 个奇点优先试一笔画；图B 封闭区间整齐优先数面数(4个)',
      '图A 数对称轴；图B 必须全部算元素换算',
      '两图全都先数直角数量再看平移',
      '图A 看黑白叠加；图B 只能算外框边数',
    ],
    answerIndex: 0,
    oneLineVerdict: '出头线/日田变形 → 奇点一笔画；规整封闭小窟窿 → 面数量。',
    detailExplanation: '看到类似“日”字变形、切点/端点明显的连续线条（左图 2 奇点）优先数奇点（0 或 2 即一笔画）；右图小区域划分均匀饱满时，第一时间数封闭面个数（4 个）。',
  },
  {
    id: 'gtb_02',
    pairTitle: '黑块平移 vs 黑白叠加',
    triggerCue: '同是黑白格：什么时候数平移，什么时候算叠加？',
    panelA: { kind: 'grid_move', size: 3, positions: [0, 4], marker: 'square' },
    panelAHint: '各行黑块数量完全一致（均2块）',
    panelB: { kind: 'bw_grid', size: 3, cells: [1, 0, 1, 1, 1, 0, 0, 1, 0] },
    panelBHint: '每幅图黑块数量忽多忽少不等',
    prompt: '同为 3×3 黑白格子图，见到图A与图B的第一反应分流应为？',
    options: [
      '黑块个数相等(图A)走平移/旋转；个数不等(图B)走黑白运算或相邻/部分数',
      '只要是黑白格就一律按黑+白=黑计算',
      '黑块相等(图A)走求同求异；不等(图B)走顺时针步长平移',
      '两图都直接看一笔画奇点',
    ],
    answerIndex: 0,
    oneLineVerdict: '黑白格铁律：数目相同看位置(平移旋转)，数目不同看叠加/连接/部分！',
    detailExplanation: '这是图推第一分流树：图A每幅图黑块数相同（比如都是 2 块）90% 考平移或旋转；图B黑块数波动较大（如 3、5、4）优先考虑黑白运算叠加或黑块部分数/邻边数。',
  },
  {
    id: 'gtb_03',
    pairTitle: '对称轴数量 vs 对称轴方向旋转',
    triggerCue: '全部图都轴对称时，下一步往哪分流？',
    panelA: { kind: 'symmetry_motif', axes: 2, angle: 0 },
    panelAHint: '多对称轴图形（横竖/米字）',
    panelB: { kind: 'axis_spin', angle: 45 },
    panelBHint: '单对称轴明显歪斜旋转（0°/45°/90°）',
    prompt: '题干全部为明显轴对称图形，面临图A与图B两条支路应如何区分？',
    options: [
      '先画对称轴：图A看轴数量(1/2/3/4)；图B单轴角度递增优先看轴旋转(如每次45°)',
      '图A只能数直线；图B一定是元素遍历',
      '对称图永远只区分轴对称和中心对称',
      '图A看曲直交点；图B看最大面形状',
    ],
    answerIndex: 0,
    oneLineVerdict: '见到对称先把每图轴画出来！数量变看轴数，角度歪看轴旋转。',
    detailExplanation: '画轴法一秒出路：左图呈正交多轴（轴数为 2），优先排查 1、2、4 递增或对称性分类；右图单轴呈 45° 斜倾，直接追踪每幅图对称轴是否逆/顺时针旋转 45°。',
  },
  {
    id: 'gtb_04',
    pairTitle: '黑块连接方式 vs 黑块部分数',
    triggerCue: '黑白块聚在一起 vs 散成好几坨',
    panelA: { kind: 'bw_cluster', mode: 'point', clusters: 2 },
    panelAHint: '黑块之间仅靠顶点/公共边贴连',
    panelB: { kind: 'connected_parts', parts: 3 },
    panelBHint: '彼此完全断开的多块独立黑体',
    prompt: '同样数量不等的黑白散块图，图A与图B分别触发哪条细分考点？',
    options: [
      '图A关注黑白块点连接/边连接与聚类群数；图B明显断开看独立部分数(3部分)',
      '图A与图B都必须做行内黑白相减',
      '图A看外框周长；图B看圆圈旋转角度',
      '两图全考内切圆半径变化',
    ],
    answerIndex: 0,
    oneLineVerdict: '贴在一起看点连接/边连接(图A)；明显断开成几坨直接数部分数(图B)。',
    detailExplanation: '当黑白运算行不通时，若黑块之间存在明显“仅角对角点连”或“共线边连”（图A）优先看连接方式；若明显拆散成几团不相连（图B 呈 3 部分）直接数黑块部分数或白球部分数。',
  },
  {
    id: 'gtb_05',
    pairTitle: '曲直交点 vs 封闭曲直属性',
    triggerCue: '圆圈穿过直线 vs 独立曲直字母/图形',
    panelA: { kind: 'curve_straight_cross', crossCount: 3 },
    panelAHint: '直线清晰穿透或相切曲线内部/边缘',
    panelB: { kind: 'chamber_curve', mode: 'straight_curve', count: 2, curved: true },
    panelBHint: '纯净曲线与纯净直线分界明显',
    prompt: '图A（直线穿圆）与图B（纯直与纯曲对比）在 3 秒内应如何分流？',
    options: [
      '图A直线与圆相交明显优先数曲直交点(3个)；图B未密集交叉先定性看全直/全曲/曲直结合',
      '图A一定数角；图B一定要用对称轴旋转',
      '两图都要计算直角三角形面积',
      '图A看部分数；图B看黑白叠加',
    ],
    answerIndex: 0,
    oneLineVerdict: '线穿圆 → 数曲直交点；直曲分离各自立门户 → 判曲直属性或曲线数。',
    detailExplanation: '只要出现圆弧与折线/长直线频繁交叉穿透（图A 3 个曲直交点），优先盯住曲直交点数；若曲直并未刻意穿插相切（图B），先定性区分全曲/全直/曲+直。',
  },
  {
    id: 'gtb_06',
    pairTitle: '十字交点数 vs 横竖平行线组',
    triggerCue: '网格交错纵横线怎么不和平行线混淆？',
    panelA: { kind: 'cross_grid', hLines: 2, vLines: 3 },
    panelAHint: '横竖穿插、多十字出头交叉',
    panelB: { kind: 'parallel_bars', groups: 2 },
    panelBHint: '成双成对明显等距平行线段',
    prompt: '看到图A和图B都是直线组成，快速区分交点数与平行线组数的依据是？',
    options: [
      '图A横竖穿透产生大量十字交叉(2×3=6交点)看交点数；图B强调方向成对看平行线组数(2组)',
      '图A只能数黑块；图B只能看镜像翻转',
      '两图全都只按总笔画一笔画处理',
      '图A看最大面；图B看内角和',
    ],
    answerIndex: 0,
    oneLineVerdict: '大量正交十字架 → 交点数；成对整齐不相交的斜/横线 → 平行线组数！',
    detailExplanation: '横竖密集穿插且出头显著优先数交点（或框内交点）；若刻意画成等距平行的斜杠组/双横杠且少交叉（图B 2 组平行线），优先数平行线组数或直角数。',
  },
  {
    id: 'gtb_07',
    pairTitle: '功能元素位置标定 vs 元素换算',
    triggerCue: '都有小白点/小星：一个定方位，一个当筹码？',
    panelA: { kind: 'marker_relation', pos: 'inside' },
    panelAHint: '独立小点每次只出现在一个图形内部/某角/某边上',
    panelB: { kind: 'token_exchange', stars: 1, dots: 3 },
    panelBHint: '仅含 2 种高频重复小符号且总数来回涨跌',
    prompt: '图A与图B都出现小符号，如何 3 秒辨明功能标定与元素换算？',
    options: [
      '图A单一小标记紧贴主图形→看功能元素(点在面内/锐角处)；图B仅两种小图反复增减→列 1★=n● 等式换算',
      '图A做等式代换；图B看对称轴旋转',
      '两图都无脑数线条总数',
      '两图全都看元素遍历',
    ],
    answerIndex: 0,
    oneLineVerdict: '1 个小白点+1 个复杂大框 → 功能定位；全图只有两三种小图形跳来跳去 → 数量或换算！',
    detailExplanation: '功能元素（小白点/小箭头）总是“附身”在某个大主图上标记相对位置（如钝角/锐角、最大面内、交集区）；元素换算则全图由两种小符号反复排列构成，总数量不呈简单递增时列图2=图1+图3等差换算式。',
  },
  {
    id: 'gtb_08',
    pairTitle: '静态内外方位 vs 最大面特征',
    triggerCue: '大图形套小图形时，怎么区分位置与最大面？',
    panelA: { kind: 'polygon_count', sides: 6, dots: 2 },
    panelAHint: '大框与小元素分离或点数+外边数成关系',
    panelB: { kind: 'face_highlight', maxShape: 'triangle' },
    panelBHint: '一个大轮廓被分割后某块高亮最大面',
    prompt: '面对嵌套或分割封闭图形，图A与图B的优先观察重点有何差异？',
    options: [
      '图A外框边数与内部点数/元素独立→算外框边数±内部点数；图B网格分割显出最大面→看最大面形状/边数/属性',
      '图A只能数笔画；图B只能平移',
      '图A看求同；图B看直角',
      '两图完全等价没有区别',
    ],
    answerIndex: 0,
    oneLineVerdict: '独立外框+小点 → 框边数与点数联动；被斜线切成多块 → 盯最大面或最小面！',
    detailExplanation: '外框多边形配合内部清晰小点，常考外框边数等于内部元素数或与点数作差；整个图被内部线段分割成大小不等几块时（且面数相同），高频转考最大面与外框是否相似或边数相等。',
  },
  {
    id: 'gtb_09',
    pairTitle: '元素遍历 vs 元素求同/求异',
    triggerCue: '每行小元素很多，何时看遍历，何时看去同存异？',
    panelA: { kind: 'element_set', tokens: ['circle', 'triangle', 'square'] },
    panelAHint: '独立小图排成一行，种类按组齐步出现',
    panelB: { kind: 'segment_overlay', edges: [1, 1, 0, 1] },
    panelBHint: '线条骨架高度重叠，前两图重合后边消失或保留',
    prompt: '在九宫格/两组图题型中，见到图A与图B应分别走哪条分支？',
    options: [
      '图A种类数量固定排排站→看元素遍历(缺啥补啥)；图B相同轮廓局部加减线条→看叠加求同或求异',
      '图A做线段异或；图B看元素遍历',
      '两图全都只看对称性',
      '图A看直角数；图B看部分数',
    ],
    answerIndex: 0,
    oneLineVerdict: '离散小图案排排坐缺哪个补哪个 → 元素遍历；骨架位置高度重合删减线 → 求同求异！',
    detailExplanation: '外貌相同且位置一致的线条骨架高度提示加减同异（如前两图共有的边留下来或消掉）；相互分散的几种标准图形在每行每列等概率轮换出现则直接走元素遍历。',
  },
  {
    id: 'gtb_10',
    pairTitle: '旋转与翻转镜像识别',
    triggerCue: '图案形状完全相同，如何 2 秒区分旋转还是上下/左右翻转？',
    panelA: { kind: 'arrow_rotate', shape: 'L_shape', angle: 90, filled: true },
    panelAHint: 'L形顺时针转90°后长短边顺逆走向不变',
    panelB: { kind: 'mirror_shape', variant: 'flag', flipX: true, flipY: false },
    panelBHint: '旗帜水平镜像后朝向发生左右手定则反转',
    prompt: '图A（L形旋转）与图B（旗帜翻折）在平面内怎么一眼分清？',
    options: [
      '用时针法（如顺时针画长短边）：时针方向不变(图A)是旋转；顺逆时针反转(图B)是翻转镜像',
      '只要图案方向变了就一定算顺时针旋转 90°',
      '图A只能数直角；图B只能看一笔画',
      '左右对称图形也能通过时针法区分正反',
    ],
    answerIndex: 0,
    oneLineVerdict: '平面不对称图形必杀技——时针法：方向不变是【旋转】，时针颠倒是【翻转】！',
    detailExplanation: '顺着主杆到旗角（或长边到短边）画弧箭头，旋转无论转多少度时针走向永远不变；只要做了左右或上下翻转，顺时针立刻变成逆时针。',
  },
  {
    id: 'gtb_11',
    pairTitle: '直角数 vs 外框+射线线条数',
    triggerCue: '多折线垂直相交 vs 中心放射状线段',
    panelA: { kind: 'right_angle_motif', angles: 3 },
    panelAHint: '大量工整 L/T/十字 90° 直角边角',
    panelB: { kind: 'line_rays', count: 4 },
    panelBHint: '由中心或折点发出的清晰独立射线',
    prompt: '同样线数不多不少的简洁线图，见到图A与图B优先数什么？',
    options: [
      '图A“十/工/折尺”垂直显著优先数直角(3个)；图B放射/出头线明显优先数直线或出头数(4条)',
      '图A必须看曲直；图B必须做黑白叠加',
      '两图优先数最大面形状',
      '图A看元素遍历；图B看部分数',
    ],
    answerIndex: 0,
    oneLineVerdict: '横平竖直多垂直拐角 → 直角数；放射或出头独立线段 → 线数量/出头数！',
    detailExplanation: '出题人特意把图形画成横平竖直、像十字架或折尺（甚至出现多余直角改造），强烈提示数直角个数（如 1, 2, 3, 4）；放射发散线条则看线段数（4 条）或笔画。',
  },
  {
    id: 'gtb_12',
    pairTitle: '外框内面差值 vs 单一封闭面数',
    triggerCue: '外框有明显多边形棱角时不要只数里面的面！',
    panelA: { kind: 'frame_inner_diff', outerSides: 5, innerLines: 3 },
    panelAHint: '外五边形清晰包住内部三条线段构成三角形',
    panelB: { kind: 'chamber_curve', mode: 'regions', count: 5 },
    panelBHint: '圆形内部均匀划分多个小格',
    prompt: '图A（内外双多边形）与图B（单框切分多格）的快速区分判断是？',
    options: [
      '图A内外框明显各自成形→算外框边数与内部边/面数之差(5−3=2)；图B单框内切分多格→直接数面数量(5个)',
      '图A与图B都要算内角和',
      '图A数奇点；图B看对称轴旋转',
      '图A看黑白聚类；图B看平行线',
    ],
    answerIndex: 0,
    oneLineVerdict: '明显套着双层多边形 → 查【外边数−内边数】或外内边比；单框分割多房间 → 数面数！',
    detailExplanation: '近五年联考高频考“外框多边形边数”与“内部线条数/面数”作差相等或递增（图A 5−3=2）；圆形等无棱角外框内部切分只数面数。',
  },
  {
    id: 'gtb_13',
    pairTitle: '多边形边数递变 vs 对称轴数递变',
    triggerCue: '正多边形怎么判断是在考边数还是对称轴数？',
    panelA: { kind: 'polygon_count', sides: 4, dots: 0 },
    panelAHint: '普通三角形→四边形→五边形等规律序列',
    panelB: { kind: 'symmetry_motif', axes: 3, angle: 30 },
    panelBHint: '正等边/星芒等高对称图形混合出现',
    prompt: '多边形出现在图推序列中，区分“数边数”与“数对称轴数”的线索是？',
    options: [
      '若非对称多边形混入（如梯形/直角三角）多考边数；若全是高对称正形/非多边形(如圆/H/Z)则考对称轴数',
      '正多边形永远只数边数不可能考对称轴',
      '圆的边数是 0 所以不可能是对称规律',
      '只要有三角形就一定是一笔画',
    ],
    answerIndex: 0,
    oneLineVerdict: '混入歪多边形 → 看边数；全员高度对称或出现纯弧线图 → 看对称轴数/对称性！',
    detailExplanation: '判断树关键一刀：如果题干前几幅里有普通直角梯形、斜三角形，它们没有对称轴但边数明确，故看边数；如果出现圆、字母 X/H 或星形与多边形混排，则直接按对称轴数量走。',
  },
  {
    id: 'gtb_14',
    pairTitle: '斜角旋转 vs 黑白网格步长',
    triggerCue: '网格中单个小箭头/点移动，看整体旋转还是网格步数？',
    panelA: { kind: 'arrow_rotate', shape: 'sector', angle: 135, filled: true },
    panelAHint: '以圆心为轴的连续扇形/指针角度偏转',
    panelB: { kind: 'grid_move', size: 4, positions: [1, 6, 11], marker: 'dot' },
    panelBHint: '4×4 十六宫格内黑点按行/斜/内外圈走格',
    prompt: '同属动态位置题，图A（同心圆扇形）与图B（4×4方格点）的做题节奏区别是？',
    options: [
      '图A看圆心旋转角度(每次45°/90°)；图B 4×4 宫格先分内外圈（12外框格+4内核心格）再算步数',
      '图B只能用黑+白=黑公式',
      '图A一定按左右平移规律走',
      '图A与图B都必须算交点总数',
    ],
    answerIndex: 0,
    oneLineVerdict: '扇形指针 → 转角度数；十六宫格(4×4) → 第一时间划分“外圈 12 格 + 内圈 4 格”各自绕圈走！',
    detailExplanation: '16 宫格（图B）若按行/列走不通，90% 是内外圈独立顺/逆时针平移，务必用“内圈4格单独圈、外圈12格单独圈”来数步长。',
  },
  {
    id: 'gtb_15',
    pairTitle: '曲直交点 vs 框内交点',
    triggerCue: '既有圆框又有内穿线时，分不清数框内交点还是曲直交点？',
    panelA: { kind: 'curve_straight_cross', crossCount: 2 },
    panelAHint: '折线和圆弧只在圆周/内部产生少量直曲碰撞',
    panelB: { kind: 'frame_inner_diff', outerSides: 4, innerLines: 4 },
    panelBHint: '明显外框+内部复杂交叉折线，框上有切出点',
    prompt: '面对有外框且有交叉线的图A、图B，交点细分考点的优先试错顺序是？',
    options: [
      '图A圆弧明显优先数曲直交点；图B外框封闭显著先数框内交点，不行再看框上交点',
      '直接全部数包括端点的所有顶点数',
      '只看小黑点有几个',
      '全按元素遍历判断',
    ],
    answerIndex: 0,
    oneLineVerdict: '总交点没规律 → 立马切两刀：① 曲直交点（圆+直）、② 框内交点（所有图都有封闭外框）！',
    detailExplanation: '总交点数若为杂乱数列，常见两大细化规律：有明显圆弧配直线优先查“曲直交点”；每幅图都有清晰单一外框时，优先查“外框内部交点”。',
  },
  {
    id: 'gtb_16',
    pairTitle: '一笔画常见伪装 vs 真两笔画',
    triggerCue: '4 奇点或两个分离封闭图形怎么别误数成一笔画？',
    panelA: { kind: 'stroke_motif', oddVertices: 0 },
    panelAHint: '0 奇点单一连通图（日字旁/圆切多边形）',
    panelB: { kind: 'stroke_motif', oddVertices: 4 },
    panelBHint: '4 奇点连通图（明显“田”字交叉或四出头）',
    prompt: '对比图A（0奇点）与图B（4奇点），最小笔画数判断完全正确的是？',
    options: [
      '图A 连通且 0 奇点 → 1 笔画；图B 4 奇点 → 最少 4÷2 = 2 笔画',
      '0 奇点意味着无法一笔画成',
      '4 奇点因为只有 1 个连通块所以依然是 1 笔画',
      '图A 是 2 笔画，图B 是 4 笔画',
    ],
    answerIndex: 0,
    oneLineVerdict: '连通图最少笔画 = 奇点数÷2（0奇点算1笔）！经典“田”字有 4 个 T 字形 3 线奇点，必为 2 笔画！',
    detailExplanation: '奇点指从该点引出【奇数条】线段的交点（别漏端点也是 1 线奇点！）。0 或 2 奇点均为 1 笔画；4 奇点为 2 笔画；若图像断开成两块各自闭合（各0奇点），则两块之和为 2 笔画。',
  },
  {
    id: 'gtb_17',
    pairTitle: '黑白面积占半 vs 黑白对称',
    triggerCue: '黑白格子总数相同但不像在平移，还可能考什么？',
    panelA: { kind: 'bw_grid', size: 2, cells: [1, 0, 0, 1] },
    panelAHint: '黑块恰好构成斜对角/中心对称分布',
    panelB: { kind: 'bw_cluster', mode: 'edge', clusters: 1 },
    panelBHint: '黑块严丝合缝共边连成整体',
    prompt: '当黑白格平移无规律时，图A（整体斜对角对称）与图B（大块连成一片）的两条救命支路是？',
    options: [
      '图A先查整体黑/白对称性（中心/轴对称）；图B查黑块共边连成 1 部分或相连面积',
      '放弃思考直接跳过',
      '图A和图B只能硬算九宫格加减',
      '一定考察每格像素圆角大小',
    ],
    answerIndex: 0,
    oneLineVerdict: '黑白格“平移不动+数量不搭叠加”四大救命口诀：对称、部分数、点/边连接、面积占比！',
    detailExplanation: '近年省考国考最爱反常规黑白格：黑块排列明显呈斜轴或中心对称（图A）看整体对称；黑块高度粘连（图B）看部分数与点边连接方式。',
  },
  {
    id: 'gtb_18',
    pairTitle: '功能点“点压线” vs “点落角”',
    triggerCue: '功能点没落在里面而是压在边界/角落，看什么细分？',
    panelA: { kind: 'marker_relation', pos: 'top' },
    panelAHint: '小白点卡在正上方或最外边界交点上',
    panelB: { kind: 'right_angle_motif', angles: 2 },
    panelBHint: '标定点邻近锐角/钝角或最长边/最短边',
    prompt: '当黑/白小标记每图都在“外部或边角”时，分组题最常考的细化分流是？',
    options: [
      '重点看功能标记所处特征：压在直线/曲线上、最大角/最小角处、还是最长边/最短边一侧',
      '功能点位置固定不会分左右两边',
      '直接无视小点只数大图形边数',
      '把小点当成黑块做黑白叠加',
    ],
    answerIndex: 0,
    oneLineVerdict: '功能元素进阶细化 3 问：① 标定直/曲交点？② 标定锐/直/钝角？③ 标定长边/短边或最大/最小面？',
    detailExplanation: '初级考“点在图形内还是图形外”；进阶（如国考/联考）每图点都在里面或边上时，必考它标记的是“最长边 vs 最短边”“锐角 vs 钝角”或“仅相交区域的面积大小”。',
  },
  {
    id: 'gtb_19',
    pairTitle: '元素种类不变换顺序 vs 元素换代',
    triggerCue: '同样出现 2 个三角形 + 1 个圆，还是不同组合？',
    panelA: { kind: 'element_set', tokens: ['triangle', 'triangle', 'circle'] },
    panelAHint: '三五小元素中含成对重复小元素',
    panelB: { kind: 'element_set', tokens: ['square', 'diamond', 'circle'] },
    panelBHint: '每个小元素互不相同且每幅图增/换 1 个',
    prompt: '小离散元素混排时，图A（含重复小图）与图B（全部互异小图）的分流方向是？',
    options: [
      '图A先数元素个数(3)与种类数(2)，排查“素种类/个数递增”或相邻相同元素传递；图B全互异重点看每幅图“只换走1个元素”的局部遍历',
      '图A必须算直角；图B必须一笔画',
      '只要是小符号就全做等式换算',
      '图A与图B都只看对称性',
    ],
    answerIndex: 0,
    oneLineVerdict: '离散小元素三步走：先数总个数→再数种类数（图A 3个2种）→种类都不等时看【相邻两图保留几个相同元素】（图B）！',
    detailExplanation: '这是素规律最稳决策树：如果数完个数和种类都不递变，立刻比对图1和图2之间是不是永远保留 1 个或 2 个完全相同的元素（即递推替换）。',
  },
  {
    id: 'gtb_20',
    pairTitle: '求同存异 vs 黑白叠加（空框与线条）',
    triggerCue: '去同存异时经常会同时结合旋转！',
    panelA: { kind: 'segment_overlay', edges: [1, 0, 1, 1] },
    panelAHint: '前两图先顺时针转90°再把共有边擦掉',
    panelB: { kind: 'bw_grid', size: 2, cells: [1, 1, 0, 0] },
    panelBHint: '纯实心黑白格直接套四则定义表',
    prompt: '九宫格第 3 幅图线条看似和前 2 幅对不上号时，图A与图B的防卡壳策略是？',
    options: [
      '图A线图若直接加减差一格，立刻检查“图1先旋转/翻转后再与图2求异”；图B黑白块优先直接按同位黑白表相加',
      '九宫格绝不可能叠加后再旋转',
      '遇到对不上号只能放弃第一行规律改数曲直',
      '两图全都数一笔画奇点',
    ],
    answerIndex: 0,
    oneLineVerdict: '线图求异差一点对不上 → 十有八九先【旋转/翻转】再求同求异（国考常见组合技）！',
    detailExplanation: '现在考场单考“直接求异”偏简单，常把第一幅图顺时针旋转 90° 或上下翻转后再与第二幅图叠加去同存异。做题时先拿一个独有短棱角验位置，一秒识别是否藏了先旋转。',
  },
  {
    id: 'gtb_21',
    pairTitle: '对称轴与图形线/点关系',
    triggerCue: '所有图都只有 1 条对称轴且轴旋转也没规律时？',
    panelA: { kind: 'axis_spin', angle: 90 },
    panelAHint: '竖直对称轴恰好与原图内某条线完全重合',
    panelB: { kind: 'symmetry_motif', axes: 1, angle: 0 },
    panelBHint: '对称轴穿过几个封闭面或经过几个交点',
    prompt: '所有图均单轴对称且角度也没形成递增，进阶必考哪条分流（如图A vs 图B）？',
    options: [
      '看“对称轴与原图关系”：对称轴是否和原图某条线重合、或穿过几个封闭面、或两图对称轴平行/垂直',
      '单轴对称只要角度没递增就一定不考对称',
      '改数整个图形的所有端点数',
      '强行套用黑白叠加运算',
    ],
    answerIndex: 0,
    oneLineVerdict: '单轴对称角度无规律时 → 看轴与原图关系：轴过几面 / 过几交点 / 轴是否重合原线条！',
    detailExplanation: '省国考近三年最高频升级考法：画出对称轴后，看这条轴穿过原图形 1 个还是 2 个面、压在原图一条实线上还是空白穿过、或是每幅图由两部分拼成，看两部分的轴是平行还是垂直。',
  },
  {
    id: 'gtb_22',
    pairTitle: '直线数 vs 曲线数（横竖分家）',
    triggerCue: '全直线图总笔画无规律，可能是横线/竖线分开数！',
    panelA: { kind: 'cross_grid', hLines: 3, vLines: 2 },
    panelAHint: '清晰仅有水平横线与垂直竖线且均变',
    panelB: { kind: 'line_rays', count: 5 },
    panelBHint: '全直线杂向多折线无明显横竖分离',
    prompt: '全直线多边形图形总直线数杂乱无章时，对照图A与图B应迅速转向？',
    options: [
      '图A横竖极规整→分别数“横线数 vs 竖线数”找等差或相等；图B杂向线段→转数封闭面、角或内外部线差',
      '只要总直线数不对就一定是一笔画',
      '图A一定考面积相等',
      '图B只能按黑白格处理',
    ],
    answerIndex: 0,
    oneLineVerdict: '全图只由横线+竖线组成且总线数没规律 → 拆开数【横线数】和【竖线数】（作差或递增）！',
    detailExplanation: '考场细化考法：很多图特意用全横线和竖线组成（像梯架/汉字偏旁/方框折线），总直线数乱跳，其实横线数 − 竖线数恒等于 1 或横线单独呈 1、2、3、4 递增。',
  },
  {
    id: 'gtb_23',
    pairTitle: '内外图形“相交/相切/相离” vs “公共边长”',
    triggerCue: '每幅图都是两个分离或紧贴的简单多边形',
    panelA: { kind: 'bw_cluster', mode: 'edge', clusters: 2 },
    panelAHint: '两块紧密共用公共边或相交重合',
    panelB: { kind: 'frame_inner_diff', outerSides: 6, innerLines: 4 },
    panelBHint: '一个套在另一个内部且两者毫无接触',
    prompt: '遇到每幅图都恰好由“两个独立基础图形”组成时，图A与图B各自高频考点为？',
    options: [
      '图A若共边紧贴→看公共边条数/最长边还是最短边重合；图B若完全内包或相离→看内外边数大小关系与对称轴夹角',
      '两图都只看一共有几个面',
      '图A必须求外接圆半径',
      '图B必须算元素换算',
    ],
    answerIndex: 0,
    oneLineVerdict: '两图形紧贴共边 → 看公共边数/长短边重合；两图分开套娃 → 看内外边数比或各自对称轴平行/垂直！',
    detailExplanation: '双图形拼接（图A）高频考两组图形贴在一起的“公共边数量”或“大图的边是否完全包住小图最短边”；双图形内含不接触（图B）高频考外部图形边数减去内部边数或两图对称轴方向夹角。',
  },
  {
    id: 'gtb_24',
    pairTitle: '元素数量相等时的局部形状细节 vs 面边数',
    triggerCue: '所有图都有恰好 4 个面，面数一致后怎么破局？',
    panelA: { kind: 'face_highlight', maxShape: 'hex' },
    panelAHint: '4个面里每次总有一块最大面的轮廓最突出',
    panelB: { kind: 'chamber_curve', mode: 'regions', count: 4 },
    panelBHint: '所有封闭面大小差不多，如全三角形分割',
    prompt: '当数出每幅图面数全部相同（如都是 4 个面）而卡住时，对比图A与图B的破局路径是？',
    options: [
      '图A面大小悬殊→看最大面(或最小面)的形状/边数/对称性是否与外框一致；图B面大小相近→看所有面的形状（全是三角形/含四边形个）或相同面有几个',
      '面数相等就说明这题不是面的规律，彻底放弃面',
      '直接转头看平移步长',
      '必须重新去数所有斜角弧度',
    ],
    answerIndex: 0,
    oneLineVerdict: '面数全相等时别慌！这是面细化黄金信号：① 盯最大面特征/相似外框（图A）；② 数三角形面/相同形状面个数（图B）！',
    detailExplanation: '面上常考的“全等面数破局三件套”：1. 最大面/最小面的边数或与外框相似；2. 面的形状分布（例如全都是三角形面，或有几个相同三角形）；3. 每个面相接边数。',
  },
  ...V100_GRAPHIC_TWIN_BRANCH_EXTRA,
];

/**
 * 30 Shenlun micro-paragraph highlight-to-normative-term translation drills.
 */
export const SHENLUN_HIGHLIGHT_TRANSLATE_DRILLS: ShenlunHighlightTranslateDrill[] = [
  {
    id: 'slht_01',
    theme: '基层治理',
    prompt: '请先在段落中点击找出【待规范转译的口语现象句】，再选择最恰当的申论规范表述：',
    segments: [
      { id: 's1', text: '老旧小区加装电梯后，' },
      { id: 's2', text: '居委会干部每天跑上跑下帮着收维保费、联系维修师傅，但大家还是各说各话、互不让步，', isTarget: true },
      { id: 's3', text: '长远看必须把业委会和网格员的协商规矩建起来。' },
    ],
    colloquialPhrase: '各说各话、互不让步',
    normativeTerm: '多元主体诉求协调不畅',
    options: [
      '多元主体诉求协调不畅',
      '数字底座数据壁垒高筑',
      '基层执法自由裁量权滥用',
      '产业同质化无序竞争加剧',
    ],
    answerIndex: 0,
    scoringSentence: '健全多方协商共建机制，破解多元主体诉求协调不畅问题。',
    oneLineVerdict: '“各说各话、互不让步” → 规范提炼为【多元主体诉求协调不畅】（机制抓手：健全多方协商共建机制）。',
    detailExplanation: '材料用日常口语描述邻里/多方无法达成共识，申论得分需升格为治理主体关系的专业表达“多元主体诉求协调不畅”或“共建共治合力不足”。',
  },
  {
    id: 'slht_02',
    theme: '基层治理',
    prompt: '点击段落里的口语现象描述，并匹配准确的申论采分规范词：',
    segments: [
      { id: 's1', text: '小李反映，为了办一张小餐饮经营许可，' },
      { id: 's2', text: '材料前前后后交了五六遍，先跑市场监管又去消防和环保，三个窗口各要一份复印件，', isTarget: true },
      { id: 's3', text: '前后花了两周多才批下来。' },
    ],
    colloquialPhrase: '三个窗口各要一份、材料交了五六遍',
    normativeTerm: '跨部门数据壁垒与重复审批',
    options: [
      '跨部门数据壁垒与重复审批',
      '农村公共文化供给匮乏',
      '生态环境补偿机制不健全',
      '新就业形态劳动保障缺位',
    ],
    answerIndex: 0,
    scoringSentence: '破除跨部门数据壁垒，推行“一网通办”以消减重复审批。',
    oneLineVerdict: '“各要一份、跑多个窗口交多遍” → 规范直译为【跨部门数据壁垒与重复审批】。',
    detailExplanation: '“跑多个窗口、交多次相同材料”在申论政务服务题中标准对应“数据共享不畅/部门协同不足/重复提交与多头审批”，对策则是“一网通办”“一件事一次办”。',
  },
  {
    id: 'slht_03',
    theme: '乡村振兴',
    prompt: '点选段落中描述核心痛点的口语句，并完成规范词转译：',
    segments: [
      { id: 's1', text: '秋收以后桃农丰产却愁销路，' },
      { id: 's2', text: '鲜桃摘下来全是挑着筐去镇上零散现卖，既没有统一分级包装也没有冷库暂存，', isTarget: true },
      { id: 's3', text: '不到三天就烂在地头一半，只能低价贱卖。' },
    ],
    colloquialPhrase: '零散现卖、没有分级包装和冷库',
    normativeTerm: '农产品标准化加工与冷链物流体系滞后',
    options: [
      '农产品标准化加工与冷链物流体系滞后',
      '城镇老旧管网超期服役老化',
      '高新技术企业研发投入强度偏低',
      '行政诉讼应诉率有待提升',
    ],
    answerIndex: 0,
    scoringSentence: '补齐农产品标准化分级加工与产地冷链物流体系滞后短板。',
    oneLineVerdict: '“无分级包装+缺冷库+零散现卖” → 【农产品标准化加工与冷链物流体系滞后】。',
    detailExplanation: '将具体实物“筐、零散、包装、冷库”抽象上位为产业链标准术语：标准化分级、精深加工、冷链仓储物流与产销对接体系。',
  },
  {
    id: 'slht_04',
    theme: '营商环境',
    prompt: '点选段落里的口语化痛点描述，再选择对应申论规范词：',
    segments: [
      { id: 's1', text: '去年园区出台了不少稳企补助政策，' },
      { id: 's2', text: '但文件挂在官网角落里像天书一样难懂，小微企业老板根本不知道自己够不够格去申请，', isTarget: true },
      { id: 's3', text: '导致不少好政策直到年底也没兑现多少。' },
    ],
    colloquialPhrase: '像天书一样难懂、不知道够不够格去申请',
    normativeTerm: '惠企政策宣传解读与精准推送不到位',
    options: [
      '惠企政策宣传解读与精准推送不到位',
      '传统产业碳排放强度居高不下',
      '城市防洪排涝工程标准偏低',
      '社会信用惩戒失衡越界',
    ],
    answerIndex: 0,
    scoringSentence: '强化惠企政策宣传解读与精准推送，打通政策落地“最后一公里”。',
    oneLineVerdict: '“像天书难懂+不知道够格申领” → 【惠企政策宣传解读与精准推送不到位】。',
    detailExplanation: '企业看不懂、不了解申领条件，规范概括为核心症结“政策宣传解读通俗度不够、精准触达/免申即享服务缺失”，切忌照抄“像天书”。',
  },
  {
    id: 'slht_05',
    theme: '生态保护',
    prompt: '点击段落中的现象句，匹配最精炼的申论规范表述：',
    segments: [
      { id: 's1', text: '几家小型电镀作坊为了省钱，' },
      { id: 's2', text: '总是挑着半夜下暴雨的时候偷偷把没处理的废水直接排进河沟，白天检查又把管口遮住，', isTarget: true },
      { id: 's3', text: '周边河段水质一度出现反复恶化。' },
    ],
    colloquialPhrase: '半夜偷偷排废水、白天把管口遮住',
    normativeTerm: '隐蔽式违法排污与常态化监管存在盲区',
    options: [
      '隐蔽式违法排污与常态化监管存在盲区',
      '农村耕地碎片化流转意愿不足',
      '老年助餐服务财政补贴可持续性弱',
      '科研成果转化中试平台供给短缺',
    ],
    answerIndex: 0,
    scoringSentence: '严打隐蔽式违法排污，运用在线监测填补常态化监管盲区。',
    oneLineVerdict: '“半夜偷排+白天遮管口” → 【隐蔽式违法排污与常态化监管存在盲区】。',
    detailExplanation: '把作坊昼伏夜出躲避检查的行为提炼为“隐蔽式/偷排漏排违法行为”以及“全天候技防与常态化监管盲区”。',
  },
  {
    id: 'slht_06',
    theme: '数字政府',
    prompt: '点选段落中体现核心问题的口语句并转译为规范词：',
    segments: [
      { id: 's1', text: '为了方便社区工作者统计数据，街道先后上线了四五个软件，' },
      { id: 's2', text: '结果每个系统之间互不认账，社工每天下班后还得把同一个居民表格手动抄录填进四个 App 里，', isTarget: true },
      { id: 's3', text: '反而占用了入户走访的时间。' },
    ],
    colloquialPhrase: '互不认账、同一表格手动填进四个 App',
    normativeTerm: '政务应用多头部署与基层“指尖形式主义”负担重',
    options: [
      '政务应用多头部署与基层“指尖形式主义”负担重',
      '跨境电商结汇汇率波动风险加大',
      '高校学科专业设置与市场需求脱节',
      '城乡居民基本医保筹资结构失衡',
    ],
    answerIndex: 0,
    scoringSentence: '整治政务应用多头部署与重复填报，切实破除“指尖形式主义”负担。',
    oneLineVerdict: '“系统互不认账+重复抄录多头填表” → 【政务应用多头部署与基层“指尖形式主义”负担重】。',
    detailExplanation: '基层减负是近年高频主题，把多个互不联通 App 造成的重复填表概括为“应用多头重复”“数据未回流共享”与“指尖上的形式主义”。',
  },
  {
    id: 'slht_07',
    theme: '乡村振兴',
    prompt: '找出段落中的问题句并完成规范表述转换：',
    segments: [
      { id: 's1', text: '村里的年轻人大多进城务工，留下来的主要是老人和孩子，' },
      { id: 's2', text: '合作社买了智能农机、想搞直播带货，却连一个会剪视频、懂电商运营的人都凑不齐，', isTarget: true },
      { id: 's3', text: '项目干了半年只好停滞。' },
    ],
    colloquialPhrase: '连一个会剪视频、懂电商运营的人都凑不齐',
    normativeTerm: '乡村实用型数字人才与新农人队伍严重匮乏',
    options: [
      '乡村实用型数字人才与新农人队伍严重匮乏',
      '区域交通基础设施互联互通不足',
      '国有企业混合所有制改革推进偏慢',
      '医疗器械核心零部件依赖进口',
    ],
    answerIndex: 0,
    scoringSentence: '外引内育乡村实用型数字人才，破解农村电商与新业态人才匮乏瓶颈。',
    oneLineVerdict: '“会剪视频懂运营的人凑不齐” → 【乡村实用型数字人才与新农人队伍严重匮乏】。',
    detailExplanation: '切忌停留在“没人会剪视频”，应立足乡村振兴视角概括为“农村青年劳动力外流、懂技术善经营的数字新农人/实用人才短缺”。',
  },
  {
    id: 'slht_08',
    theme: '营商环境',
    prompt: '点选段落中涉及政府执法问题的口语句并规范转译：',
    segments: [
      { id: 's1', text: '园区几家民企负责人吐槽，上个月光安全生产检查就来了七波人，' },
      { id: 's2', text: '消防、城管、市监轮流上门看台账，一件事上午刚改好、下午换个部门又说不符合他家口径，', isTarget: true },
      { id: 's3', text: '让企业每天疲于应付接待。' },
    ],
    colloquialPhrase: '轮流上门、换个部门口径又变',
    normativeTerm: '涉企检查频次过高与执法标准协同不一',
    options: [
      '涉企检查频次过高与执法标准协同不一',
      '消费新场景同质化模仿严重',
      '基层财政转移支付拨付链条过长',
      '非物质文化遗产活态传承后继乏人',
    ],
    answerIndex: 0,
    scoringSentence: '推行跨部门“综合查一次”，整治多头重复检查与执法标准协同不一乱象。',
    oneLineVerdict: '“七波人轮流上门+口径打架” → 【涉企检查频次过高与执法标准协同不一】。',
    detailExplanation: '材料说的是“轮流检查、口径不统一、疲于应付”，规范词准确落点在“多头执法/重复检查干扰正常经营”以及“部门执法标准不统一”（对应对策：综合查一次/无事不扰）。',
  },
  {
    id: 'slht_09',
    theme: '基层治理',
    prompt: '点选段落里描述服务供给问题的口语句，并完成转译：',
    segments: [
      { id: 's1', text: '社区新建了日间照料中心，场地窗明几净，' },
      { id: 's2', text: '可摆进去的全是电脑室和台球桌，独居老人真正想要的理发助浴、低糖配餐却一项都没有，', isTarget: true },
      { id: 's3', text: '导致屋子天天空着锁门。' },
    ],
    colloquialPhrase: '全是电脑桌球却没有理发助浴、屋子天天空着',
    normativeTerm: '基层公共服务供需错配与设施效能闲置',
    options: [
      '基层公共服务供需错配与设施效能闲置',
      '流域跨界生态补偿责任划分模糊',
      '外贸企业海外知识产权维权能力偏弱',
      '农村耕地“非粮化”隐忧突出',
    ],
    answerIndex: 0,
    scoringSentence: '摸清群众实际诉求以菜单式供给破解公共服务供需错配与闲置问题。',
    oneLineVerdict: '“放了老人用不上的桌球、缺助浴配餐、天天空着” → 【基层公共服务供需错配与设施效能闲置】。',
    detailExplanation: '“建得漂亮却没人去”几乎是申论标准母题，本质原因在于供给未对接真实群众需求（重硬件轻运营），标准术语就是“供需错位/错配，资源闲置低效”。',
  },
  {
    id: 'slht_10',
    theme: '数字政府',
    prompt: '请点击找出反映适老化改造不足的口语句并选规范词：',
    segments: [
      { id: 's1', text: '政务大厅全面推开预约取号本是好事，' },
      { id: 's2', text: '但窗口把人工帮办全撤了，七十多岁的王大爷对着必须扫脸授权的小程序急得直冒汗，', isTarget: true },
      { id: 's3', text: '最后只好让外地孙子在电话里一步步遥控。' },
    ],
    colloquialPhrase: '人工全撤了、老人对着扫脸小程序直冒汗',
    normativeTerm: '数字政务适老化与兜底人工服务衔接缺失',
    options: [
      '数字政务适老化与兜底人工服务衔接缺失',
      '制造业智能化改造金融授信门槛高',
      '湿地公园生态旅游过度商业开发',
      '农村土地征收补偿标准有失公允',
    ],
    answerIndex: 0,
    scoringSentence: '保留线下兜底人工窗口并做适老化改造，弥合老年群体“数字鸿沟”。',
    oneLineVerdict: '“全撤人工窗口+老人扫脸卡壳” → 【数字政务适老化与兜底人工服务衔接缺失】。',
    detailExplanation: '面对老年人不会用智能设备，“一刀切取消传统人工”在申论中提炼为“忽视老年群体数字鸿沟、传统线下兜底服务衔接不足”。',
  },
  {
    id: 'slht_11',
    theme: '生态保护',
    prompt: '点选反映“重治理轻管护”问题的口语句并转译：',
    segments: [
      { id: 's1', text: '前年村里花大力气建成了污水处理微站，' },
      { id: 's2', text: '通水剪彩后施工方拍拍屁股走了，村里既没钱请专人清淤又不懂换滤芯，设备扔在那儿锈成了铁壳子，', isTarget: true },
      { id: 's3', text: '村民生活污水只能重新顺沟流。' },
    ],
    colloquialPhrase: '剪彩后没人清淤不懂换滤芯、设备锈成铁壳子',
    normativeTerm: '农村环保设施“重建轻管”与运维长效机制缺失',
    options: [
      '农村环保设施“重建轻管”与运维长效机制缺失',
      '城市商圈夜间交通接驳运力不足',
      '新兴行业标准体系制定滞后市场',
      '青年群体婚育托育焦虑叠加',
    ],
    answerIndex: 0,
    scoringSentence: '扭转“重建轻管”倾向，压实经费保障与专业管护长效运维机制。',
    oneLineVerdict: '“剪彩后没人懂换滤芯设备生锈” → 【农村环保设施“重建轻管”与运维长效机制缺失】。',
    detailExplanation: '“建得起用不起、修不好没人管”是基层工程通病，固定高分踩点词为“重建设轻管护（重建轻管）”和“长效运维资金与人员保障缺位”。',
  },
  {
    id: 'slht_12',
    theme: '乡村振兴',
    prompt: '点选描写特色民宿乱象的口语句并转译为规范词：',
    segments: [
      { id: 's1', text: '靠着山景红火起来后，全村二十多户全跑去开民宿，' },
      { id: 's2', text: '家家都是刷白墙、挂灯笼、卖同样的土菜农家乐，你降价十块我送瓶矿泉水拼命抢客人，', isTarget: true },
      { id: 's3', text: '游客玩过一次就再也不愿二刷。' },
    ],
    colloquialPhrase: '刷白墙卖同样土菜、降价十块拼命抢客人',
    normativeTerm: '乡村文旅业态同质化低水平恶性竞争',
    options: [
      '乡村文旅业态同质化低水平恶性竞争',
      '科研院所基础研究经费占比下滑',
      '政务热线首问负责制流于形式',
      '工业园区特种设备检验覆盖率低',
    ],
    answerIndex: 0,
    scoringSentence: '坚持差异化文化赋能，遏制乡村文旅业态同质化低水平恶性竞争。',
    oneLineVerdict: '“千村一面刷白墙+降价十块抢客” → 【乡村文旅业态同质化低水平恶性竞争】。',
    detailExplanation: '跟风模仿、没有自身文化特色只能靠压价恶性竞争，上位概括必用“产品/业态同质化严重”和“低水平价格恶性竞争”。',
  },
  {
    id: 'slht_13',
    theme: '营商环境',
    prompt: '点选段落里反映政策稳定性问题的语句并规范转译：',
    segments: [
      { id: 's1', text: '几家拟落户企业负责人最担心的并不是地价贵，' },
      { id: 's2', text: '而是换了一任领导就把前面签好的税收返还协议推倒重来，承诺的配套道路三年也没动一铲子，', isTarget: true },
      { id: 's3', text: '让企业心里始终悬着一块石头。' },
    ],
    colloquialPhrase: '换领导就推倒重来、承诺道路三年没动一铲',
    normativeTerm: '政府履约践诺不足与政策连续性公信力受损',
    options: [
      '政府履约践诺不足与政策连续性公信力受损',
      '群众文体活动广场夜间照明昏暗',
      '农业面源污染农药化肥减量缓慢',
      '社区公益创投项目财务审计粗糙',
    ],
    answerIndex: 0,
    scoringSentence: '坚决杜绝“新官不理旧账”，健全政府履约践诺与政策连续性保障机制。',
    oneLineVerdict: '“换领导推倒重来+承诺道路未修” → 【政府履约践诺不足与政策连续性公信力受损】。',
    detailExplanation: '常见“新官不理旧账”“招商承诺不兑现”在政务营商材料中统一抽象为“政务诚信失范、政策延续性稳定性缺失”。',
  },
  {
    id: 'slht_14',
    theme: '基层治理',
    prompt: '点击指出导致外卖小哥不愿参与社区共治的口语句并转译：',
    segments: [
      { id: 's1', text: '社区本来想请经常串楼跑单的外卖骑手顺手排查安全隐患，' },
      { id: 's2', text: '但拍一张消防通道堵塞的照片既不给任何兑换积分或优先停靠照顾，还得在后台填半天长表，', isTarget: true },
      { id: 's3', text: '大家跑单争分夺秒根本顾不上响应。' },
    ],
    colloquialPhrase: '既不给任何激励照顾、还得填半天长表',
    normativeTerm: '新就业群体参与治理正向激励与便捷渠道缺位',
    options: [
      '新就业群体参与治理正向激励与便捷渠道缺位',
      '地方政府隐性债务化解进程偏缓',
      '水库除险加固施工汛前进度滞后',
      '专利质押融资评估标准尚未打通',
    ],
    answerIndex: 0,
    scoringSentence: '健全积分兑换等正向激励并简省反馈流程，吸纳新就业群体融入治理。',
    oneLineVerdict: '“零回报零照顾+还要填繁琐长表” → 【新就业群体参与治理正向激励与便捷渠道缺位】。',
    detailExplanation: '分析社会力量参与积极性不高的双因素模型：激励机制不足（无获得感）+ 参与门槛流程烦琐（损耗时间成本）。',
  },
  {
    id: 'slht_15',
    theme: '数字政府',
    prompt: '点选反映“数据烟囱”造成公共安全排查慢的口语句并转译：',
    segments: [
      { id: 's1', text: '去年汛期连续强降雨期间，' },
      { id: 's2', text: '气象预警、水库水位和城市积水视频各自攥在三个局的信息科手里，遇事靠发微信群截图转告，', isTarget: true },
      { id: 's3', text: '险些错失提前疏散低洼住户的窗口期。' },
    ],
    colloquialPhrase: '攥在三个局里、靠微信群截图转告',
    normativeTerm: '跨领域风险监测“信息孤岛”与应急联动扁平化不足',
    options: [
      '跨领域风险监测“信息孤岛”与应急联动扁平化不足',
      '农村宅基地历史遗留确权程序复杂',
      '连锁商超食品冷链溯源二维码缺失',
      '公共法律服务村居顾问坐班率偏低',
    ],
    answerIndex: 0,
    scoringSentence: '打通风险监测“信息孤岛”，构建全要素汇集的扁平化智慧应急联动中枢。',
    oneLineVerdict: '“数据各自攥着+微信截图手工传话” → 【跨领域风险监测“信息孤岛”与应急联动扁平化不足】。',
    detailExplanation: '跨部门应急联动低效切入两关键词：感知数据未汇聚（信息孤岛/数据壁垒）+ 调度传递仍靠人工中转（扁平化一键直达能力弱）。',
  },
  {
    id: 'slht_16',
    theme: '生态保护',
    prompt: '点选体现“单点治理无效、需区域联动”的口语句并转译：',
    segments: [
      { id: 's1', text: '甲县咬牙关停了沿江所有砂石小码头并种上护岸林，' },
      { id: 's2', text: '但一桥之隔的乙县趁机扩建洗砂场，上游漂下来的泥浆污水顺流而下照样把甲县水体搅浑，', isTarget: true },
      { id: 's3', text: '甲县干部群众感到既委屈又无力。' },
    ],
    colloquialPhrase: '甲县关停乙县扩建、泥浆顺流搅浑甲县水体',
    normativeTerm: '流域跨界环保协同共治与利益补偿联防联控缺失',
    options: [
      '流域跨界环保协同共治与利益补偿联防联控缺失',
      '工业互联网标识解析节点覆盖不足',
      '职业教育校企双元育人教材陈旧',
      '城区早高峰主干道潮汐车道设置不合理',
    ],
    answerIndex: 0,
    scoringSentence: '健全跨区域流域联防联控与横向生态补偿机制，扭转“各自为政”困境。',
    oneLineVerdict: '“甲关乙扩、上游污下游受” → 【流域跨界环保协同共治与利益补偿联防联控缺失】。',
    detailExplanation: '生态问题具有流动性与外部性，“上游排污下游背锅”“一地严格一地宽松”精准指向跨界协同监管、联合执法与横向补偿缺位。',
  },
  {
    id: 'slht_17',
    theme: '乡村振兴',
    prompt: '点选描写农业技术推广脱节的口语句并匹配规范词：',
    segments: [
      { id: 's1', text: '县农技站每隔一阵子就下村派发厚厚的种植手册，' },
      { id: 's2', text: '手册里满是学术黑话和实验室配比公式，果树遇到实际病虫害时技术员却忙于报材料很难下田手把手教，', isTarget: true },
      { id: 's3', text: '老乡最后还是凭几十年的老经验乱打农药。' },
    ],
    colloquialPhrase: '手册全是黑话、技术员忙报材料难下田手把手教',
    normativeTerm: '农技推广实用性与田间一线精准指导服务脱节',
    options: [
      '农技推广实用性与田间一线精准指导服务脱节',
      '新能源汽车充电桩小区电容增容难',
      '政府采购公开招标评审专家回避不严',
      '城市建筑垃圾消纳场规划布局滞后',
    ],
    answerIndex: 0,
    scoringSentence: '推动农技服务下沉田间一线，编发通俗图册破解农技推广与实操脱节难题。',
    oneLineVerdict: '“满是黑话难懂+技术员不下田” → 【农技推广实用性与田间一线精准指导服务脱节】。',
    detailExplanation: '公共服务下沉“走过场/形式化”在农技条线体现为：指导内容晦涩脱离实际（不接地气）+ 基层农技员深陷台账少下地（一线技术服务供给脱节）。',
  },
  {
    id: 'slht_18',
    theme: '营商环境',
    prompt: '点击段落中反映中小企业融资堵点的口语句并选规范表述：',
    segments: [
      { id: 's1', text: '一家手里握着十多项发明专利的科创小企业急需周转资金，' },
      { id: 's2', text: '跑遍银行却被告知既没有大厂房土地证做抵押又嫌营收报表年限太短，信贷员根本不敢放贷，', isTarget: true },
      { id: 's3', text: '新研发的检测仪差点停在上市前夕。' },
    ],
    colloquialPhrase: '没厂房做抵押、银行信贷员不敢放贷',
    normativeTerm: '轻资产科创企业抵押物不足与科技金融增信机制缺位',
    options: [
      '轻资产科创企业抵押物不足与科技金融增信机制缺位',
      '农贸市场摊位租金水涨船高推升菜价',
      '城乡供水一体化管网漏损率偏高',
      '文旅夜间演艺内容低俗缺乏审美',
    ],
    answerIndex: 0,
    scoringSentence: '拓展知识产权质押与风补基金等科技金融增信，化解轻资产科创企业抵押难题。',
    oneLineVerdict: '“重专利轻厂房+传统银行不敢放贷” → 【轻资产科创企业抵押物不足与科技金融增信机制缺位】。',
    detailExplanation: '准确抓出科创民企与传统信贷评估体系之间的结构性矛盾：核心资产是无形专利（轻资产） vs 银行只认砖头土地（重固定抵押），对策即知识产权质押与风险分担增信。',
  },
  {
    id: 'slht_19',
    theme: '基层治理',
    prompt: '点击指出“社区小马拉大车”典型表现并转译为规范词：',
    segments: [
      { id: 's1', text: '上面好几个职能部门动辄把协查任务压给社区，' },
      { id: 's2', text: '光盖公章的各类无意义证明每年就五花八门几十种，居委会手里却既没执法权也没有专门调配的人手，', isTarget: true },
      { id: 's3', text: '结果大事小情都往社区一口袋里装。' },
    ],
    colloquialPhrase: '往社区一口袋里装、既没执法权也没人手却要盖几十种章',
    normativeTerm: '基层权责失衡与“小马拉大车”事务转嫁负担重',
    options: [
      '基层权责失衡与“小马拉大车”事务转嫁负担重',
      '港口集装箱海铁联运中转衔接偏慢',
      '非全日制用工最低工资保障落实不到位',
      '历史文化街区风貌修缮过度仿古商业化',
    ],
    answerIndex: 0,
    scoringSentence: '明晰基层履职事项清单与准入制，扭转权责失衡与“小马拉大车”局面。',
    oneLineVerdict: '“上面压任务装一口袋+无权无人还盖乱七八糟章” → 【基层权责失衡与“小马拉大车”事务转嫁负担重】。',
    detailExplanation: '申论基层工作必考名句：权责不对等（有责无权、部门甩锅下沉）、社区负担泛化。对策标配为“梳理权责/履职清单”“严格准入机制”。',
  },
  {
    id: 'slht_20',
    theme: '数字政府',
    prompt: '点选反映政务公开“只挂数字不解决实际疑问”的语句并规范转译：',
    segments: [
      { id: 's1', text: '区政府网站每年都会如期晒出预算决算大表格，' },
      { id: 's2', text: '可是点开全是密密麻麻几百页扫描图片，老百姓既搜索不了关键字也看不懂这笔钱到底修哪条路、保多少民生，', isTarget: true },
      { id: 's3', text: '浏览量大多停留在几十次。' },
    ],
    colloquialPhrase: '几百页扫描图片搜不了也看不懂钱花哪儿',
    normativeTerm: '政务公开可读性与结构化便民解读实效不足',
    options: [
      '政务公开可读性与结构化便民解读实效不足',
      '生猪养殖规模化疫病防控保险覆盖窄',
      '高校科研仪器向中小企业开放共享度低',
      '跨境寄递渠道违禁品查验技防设备老化',
    ],
    answerIndex: 0,
    scoringSentence: '推行结构化可检索数据与图解政策解读，提升政务公开可读性与监督实效。',
    oneLineVerdict: '“扫描图片不可搜索+老百姓看不懂花哪儿” → 【政务公开可读性与结构化便民解读实效不足】。',
    detailExplanation: '“公开了但群众看不明白、搜不到”属于形式公开/低效公开，提炼核心词为“可检索可用性差”“通俗图解与透明可读性不足”。',
  },
  {
    id: 'slht_21',
    theme: '乡村振兴',
    prompt: '点击找出描写农村土地零散问题的口语句并转译为规范词：',
    segments: [
      { id: 's1', text: '山村想引进高标准农业机械作业，' },
      { id: 's2', text: '无奈张三一分地李四两条垄全像补丁似的东一块西一块插花分布，大拖拉机连掉个头的空地都找不着，', isTarget: true },
      { id: 's3', text: '种粮成本比平原整片区高出近四成。' },
    ],
    colloquialPhrase: '像补丁似的东一块西一块、大拖拉机掉不了头',
    normativeTerm: '耕地细碎化与“小田并大田”集约程度偏低',
    options: [
      '耕地细碎化与“小田并大田”集约程度偏低',
      '城市地下综合管廊投资回报周期过长',
      '基层卫生院全科医生职称晋升通道窄',
      '电商平台直播带货虚假刷单屡禁不止',
    ],
    answerIndex: 0,
    scoringSentence: '稳妥推进“小田并大田”改革，破解耕地细碎化瓶颈并提升机械化集约水平。',
    oneLineVerdict: '“像补丁东一块西一块、机器掉不了头” → 【耕地细碎化与“小田并大田”集约程度偏低】。',
    detailExplanation: '安徽考区尤其高频的耕地与现代农业考点！“插花田/补丁地/机器转不开身”在农林申论里规范表达即“耕地碎片化/细碎化”“适度规模化集约经营不足”。',
  },
  {
    id: 'slht_22',
    theme: '营商环境',
    prompt: '点击找出招标采购中隐性门槛问题的语句并选规范词：',
    segments: [
      { id: 's1', text: '一家外地优质环保企业想投标某县污水处理项目，' },
      { id: 's2', text: '翻开招标书发现虽没明写拒绝外地，却偏偏要求“本县过去三年承建过三座同类厂且纳税前十”，外地新秀直接被挡在门外，', isTarget: true },
      { id: 's3', text: '最后只有本地两家老熟人围标报价。' },
    ],
    colloquialPhrase: '暗藏“本县过去三年业绩和本地纳税”要求挡外地',
    normativeTerm: '招投标领域地方保护与隐性准入壁垒尚未破除',
    options: [
      '招投标领域地方保护与隐性准入壁垒尚未破除',
      '老年人意定监护法律科普知晓度偏低',
      '气象灾害预警乡村大喇叭覆盖存在死角',
      '博物馆文创产品版权授权流程繁琐',
    ],
    answerIndex: 0,
    scoringSentence: '全面清理本地业绩门槛等隐性壁垒，维护统一大市场公平竞争招标秩序。',
    oneLineVerdict: '“暗定本地业绩纳税条条挡外地” → 【招投标领域地方保护与隐性准入壁垒尚未破除】。',
    detailExplanation: '把“要求本地历史业绩/本地纳税排位”等“明放暗卡”做法上升为全国统一大市场语境下的“隐性门槛壁垒/地方保护主义”。',
  },
  {
    id: 'slht_23',
    theme: '基层治理',
    prompt: '点选反映“调解只求息事宁人”问题的口语句并转译：',
    segments: [
      { id: 's1', text: '老王因为物业乱收停车费找上门争论，' },
      { id: 's2', text: '调解员也不问收费合不合规定，一味劝老王“多一事不如少一事、各退一步算了”，真问题根本没解决，', isTarget: true },
      { id: 's3', text: '没过半月整栋楼业主集体拒交物业费。' },
    ],
    colloquialPhrase: '不问合不合规一味劝“各退一步、多一事不如少一事”',
    normativeTerm: '基层矛盾化解重“和稀泥”轻依法定分止争',
    options: [
      '基层矛盾化解重“和稀泥”轻依法定分止争',
      '冷链农产品包装可降解材料成本过高',
      '城市夜间经济消防疏散通道标识模糊',
      '县域普通高中音体美专任教师缺口大',
    ],
    answerIndex: 0,
    scoringSentence: '坚持法治思维源头定分止争，摒弃只求表面息事宁人的“和稀泥”式调解。',
    oneLineVerdict: '“不辨是非劝各退一步” → 【基层矛盾化解重“和稀泥”轻依法定分止争】。',
    detailExplanation: '基层治理与法治政府交叉高频点：“只求暂时息事宁人不辨是非根源”规范提炼为“忽视法治原则的‘和稀泥’工作法，未能实现源头实质性化解”。',
  },
  {
    id: 'slht_24',
    theme: '生态保护',
    prompt: '点选揭示生态修复“只栽活不成的景观树”的语句并选规范表述：',
    segments: [
      { id: 's1', text: '部分干旱荒山县为了早出绿化政绩，' },
      { id: 's2', text: '不顾本地降水量少土质贫瘠，花高价从南方运来娇贵的景观大树强行移栽，结果不到一冬天枯死七成，', isTarget: true },
      { id: 's3', text: '第二年不得不拨款重新补种。' },
    ],
    colloquialPhrase: '不顾旱地贫瘠强行移栽南方娇贵大树枯死七成',
    normativeTerm: '生态绿化脱离本地禀赋、盲目大树进山造成资源浪费',
    options: [
      '生态绿化脱离本地禀赋、盲目大树进山造成资源浪费',
      '跨省异地就医直接结算基层医院联网偏慢',
      '制造业熟练技工年龄断层薪酬吸引力弱',
      '农村留守儿童防溺水周末巡河人手吃紧',
    ],
    answerIndex: 0,
    scoringSentence: '坚持宜树则树宜草则草，杜绝违背自然禀赋的急功近利式景观绿化。',
    oneLineVerdict: '“不顾旱地强种南方娇贵大树” → 【生态绿化脱离本地禀赋、盲目大树进山造成资源浪费】。',
    detailExplanation: '把违背自然规律、只图视觉政绩的造林做法概括为“脱离水土资源禀赋、急功近利盲目绿化”，标准对策为“尊重自然规律，适地适树科学绿化”。',
  },
  {
    id: 'slht_25',
    theme: '数字政府',
    prompt: '点击找出智慧养老平台成“摆设大屏”的语句并规范转译：',
    segments: [
      { id: 's1', text: '某区花数百万元建了一块非常炫酷的养老指挥大屏，' },
      { id: 's2', text: '大屏上跳动着全市老人分布热力图专门用来给上级检查演示，真正老人一键呼救后后台却没人轮值响应、派不出护工，', isTarget: true },
      { id: 's3', text: '社区居民感叹“好看不管用”。' },
    ],
    colloquialPhrase: '专给领导看热力图、老人呼救后台无人值守派不出人',
    normativeTerm: '数字平台“重展示大屏轻实战响应”的形式主义倾向',
    options: [
      '数字平台“重展示大屏轻实战响应”的形式主义倾向',
      '种业企业核心种质资源保护资金不足',
      '高速公路服务区货车司机休息淋浴点位少',
      '地方戏曲剧团下乡惠民演出剧目老化',
    ],
    answerIndex: 0,
    scoringSentence: '纠治“重盆景大屏轻实战响应”偏差，完善后台派单闭环与运维值守。',
    oneLineVerdict: '“炫酷大屏专门演示+呼救派不出人” → 【数字平台“重展示大屏轻实战响应”的形式主义倾向】。',
    detailExplanation: '“华而不实只图汇报好看、实战派单全脱节”在数字治理题中是一眼必抓的采分点：“重面子展示轻闭环实战”。',
  },
  {
    id: 'slht_26',
    theme: '乡村振兴',
    prompt: '点击找出乡村人才“引得来却留不住”原因的语句并转译：',
    segments: [
      { id: 's1', text: '镇里通过补贴把几名农业大学硕士请进园区搞试验，' },
      { id: 's2', text: '但宿舍冬天漏风取暖难、对象就业无门、评职称还得跟城里大医院比论文数量，三年服务期一到大家纷纷辞职回城，', isTarget: true },
      { id: 's3', text: '项目只得年年重新招新人。' },
    ],
    colloquialPhrase: '生活难评职称又吃亏、三年一到纷纷回城',
    normativeTerm: '乡村人才“引而不稳”：生活保障与基层导向评价机制滞后',
    options: [
      '乡村人才“引而不稳”：生活保障与基层导向评价机制滞后',
      '城市老旧电梯应急救援语音对讲失灵',
      '海洋牧场深海抗风浪网箱保险费率高',
      '民办职业培训机构虚假承诺高薪退费难',
    ],
    answerIndex: 0,
    scoringSentence: '完善安居配套与基层实绩倾斜的职称评聘制度，变“引得来”为“留得住”。',
    oneLineVerdict: '“生活安居差+职称唯论文” → 【乡村人才“引而不稳”：生活保障与基层导向评价机制滞后】。',
    detailExplanation: '人才流失问题分两层概括最拿高分：1. 公共生活与家庭配套服务短板；2. 考核职称评价“唯论文”脱离基层实绩导向。',
  },
  {
    id: 'slht_27',
    theme: '营商环境',
    prompt: '点选段落中体现“过度处罚、以罚代管”问题的口语句并转译：',
    segments: [
      { id: 's1', text: '一位刚开业两个月的社区菜店老板因两斤菠菜农残超标 0.01 且系初次进货未查清，' },
      { id: 's2', text: '虽然主动退赔了全部货款并积极配合溯源供货商，执法人员还是机械顶格开了五万元罚单，直接把一家小店罚倒闭，', isTarget: true },
      { id: 's3', text: '周边商户看到后个个胆战心惊。' },
    ],
    colloquialPhrase: '初犯且主动配合却机械顶格罚五万把小店罚倒',
    normativeTerm: '“一刀切”机械执法与“小过重罚”有悖包容审慎理念',
    options: [
      '“一刀切”机械执法与“小过重罚”有悖包容审慎理念',
      '工业园危险化学品储罐应急演练不足',
      '农村光伏发电并网电网消纳容量紧张',
      '高校实验室危废试剂分类回收成本大',
    ],
    answerIndex: 0,
    scoringSentence: '坚持过罚相当与包容审慎执法，落细“首违不罚、轻微免罚”柔性清单。',
    oneLineVerdict: '“初犯配合却顶格罚五万罚倒小店” → 【“一刀切”机械执法与“小过重罚”有悖包容审慎理念】。',
    detailExplanation: '行政执法热点高频考点：“小过重罚/机械执法/过罚失当”，标准对策就是“过罚相当”“包容审慎监管”“首违不罚/轻违免罚清单”。',
  },
  {
    id: 'slht_28',
    theme: '生态保护',
    prompt: '点选反映流域湿地保护与群众生计冲突的语句并匹配规范词：',
    segments: [
      { id: 's1', text: '为了护住一湖清水，保护区划定红线彻底禁止传统围网养蟹，' },
      { id: 's2', text: '上千户世世代代靠水吃水的渔民一下子断了主要经济来源，转产开网约车又年龄偏大找不到门路，', isTarget: true },
      { id: 's3', text: '不少渔民私下抵触巡护工作。' },
    ],
    colloquialPhrase: '禁渔后断了来源、转产技能不对口找不着门路',
    normativeTerm: '生态保护与退捕转产群众生计衔接转化机制不健全',
    options: [
      '生态保护与退捕转产群众生计衔接转化机制不健全',
      '国有文物保护单位数字三维建档缓慢',
      '城市早市占道经营交通拥堵回潮',
      '企业出海跨境法律税务合规人才紧缺',
    ],
    answerIndex: 0,
    scoringSentence: '统筹生态保护与群众增收，健全精准技能培训与绿色转产就业安置机制。',
    oneLineVerdict: '“一禁断来源+缺新技能转产难” → 【生态保护与退捕转产群众生计衔接转化机制不健全】。',
    detailExplanation: '环保不能只喊“禁字令”而忽视民生兜底，遇到渔民/牧民/山民因护林禁渔失收，核心概括词即“生态保护与民生就业/生态价值转化衔接不足”。',
  },
  {
    id: 'slht_29',
    theme: '基层治理',
    prompt: '点选揭示物业维修基金“申请难如登天”的口语句并转译：',
    segments: [
      { id: 's1', text: '小区屋顶防水坏了半边都在漏雨，业主们早年交过足额维修资金，' },
      { id: 's2', text: '但想要动用资金却要挨家挨户凑齐三分之二业主签名画押，光联系常年空关的炒房客签字就跑断了腿，', isTarget: true },
      { id: 's3', text: '钱躺在银行睡大觉，顶楼却年年拿盆接水。' },
    ],
    colloquialPhrase: '找空关业主凑签名跑断腿、钱躺银行顶楼接水',
    normativeTerm: '住宅专项维修资金启用程序繁琐与紧急绿色通道不畅',
    options: [
      '住宅专项维修资金启用程序繁琐与紧急绿色通道不畅',
      '农资市场假冒伪劣种子溯源处罚力度小',
      '地铁站外非机动车潮汐停放挤压盲道',
      '中小微制造企业自动化产线改造成本高',
    ],
    answerIndex: 0,
    scoringSentence: '畅通紧急情况维修资金绿色通道并引入电子表决，破解基金“沉睡难用”困境。',
    oneLineVerdict: '“签字跑断腿+钱躺银行楼顶接水” → 【住宅专项维修资金启用程序繁琐与紧急绿色通道不畅】。',
    detailExplanation: '老旧小区民生热词：资金本身不缺却因签字门槛过高、缺乏线上便捷表决与应急拨付机制而长期“沉睡”。',
  },
  {
    id: 'slht_30',
    theme: '数字政府',
    prompt: '点击找出大数据精准帮扶误伤真正困难户的语句并转译：',
    segments: [
      { id: 's1', text: '民政部门推行低保动态大数据比对核查，本意是防止“人情保”“错保”，' },
      { id: 's2', text: '但系统机械设定“名下有旧面包车一概清退”，导致依靠一辆破三轮/二手面包拉货维生的重症家庭被后台一键误踢出保障线，', isTarget: true },
      { id: 's3', text: '基层工作人员也无权限当场人工复核纠正。' },
    ],
    colloquialPhrase: '机械设定名下有车一律踢出、基层无权当场核实纠正',
    normativeTerm: '算法刚性筛查脱离实际，兜底帮扶缺乏人工复核容错机制',
    options: [
      '算法刚性筛查脱离实际，兜底帮扶缺乏人工复核容错机制',
      '农业保险气象理赔定损遥感精度不高',
      '非遗工坊文创线上直播流量扶持不够',
      '高校科技成果收益分配内部审批偏慢',
    ],
    answerIndex: 0,
    scoringSentence: '坚持“算法核查+入户人工复核”双结合，防止刚性模型脱离实际造成误伤。',
    oneLineVerdict: '“模型机械一条线踢出+无人工复核容错” → 【算法刚性筛查脱离实际，兜底帮扶缺乏人工复核容错机制】。',
    detailExplanation: '数字治理中极具思辨深度的采分点：技术赋能不能演变为“唯算法/唯系统”冷冰冰一刀切，必须保留人工入户核查与例外豁免容错空间。',
  },
];
