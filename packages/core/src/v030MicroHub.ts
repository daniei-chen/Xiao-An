/* ============================================================================
 * v0.3.0 碎片混刷 & 错题对症闭环中枢（Unified Micro Hub）
 * ----------------------------------------------------------------------------
 * 将言语、判断、资料、数量、政治/常识共 9 类细颗粒度题库统一成同构微专练视图，
 * 服务于：
 *   1) FSRS 雷达页「3 分钟全科碎片混刷」
 *   2) 复盘错题本「错题对症一键补漏」
 * ========================================================================== */
import { shuffleArray } from './cognitive.js';
import type { GraphicPanelDescriptor } from './judgment.js';
import type { MistakeItem, ModuleCategory } from './types.js';
import {
  buildAnalogySecondaryBatch,
  buildDefinitionComponentBatch,
  buildGraphicFeatureTriggerBatch,
  buildReadingStructureBatch,
  buildVerbalPairNuanceBatch,
} from './v030VerbalJudgmentMicro.js';
import {
  buildDataQuickPitfallBatch,
  buildOneWordDiffBatch,
  buildQuantEyeBatch,
  generateTruncationStrategyBatch,
} from './v030ScienceHumanitiesMicro.js';
import {
  buildArgumentPkMicroBatch,
  buildDataMentalJudgeBatch,
  buildLogicTranslationMicroBatch,
  buildShenlunSubheadingBatch,
} from './v040ExamMicro.js';

export type UnifiedMicroHighlightRole =
  | 'plain'
  | 'setup'
  | 'core'
  | 'trap'
  | 'eye'
  | 'subject'
  | 'condition'
  | 'method'
  | 'result';

export interface UnifiedMicroDrill {
  id: string;
  sourceModule: string;
  category: ModuleCategory;
  tagLabel: string;
  prompt: string;
  highlightSegments?: { text: string; role: UnifiedMicroHighlightRole }[];
  miniTable?: {
    headers: string[];
    rows: string[][];
    highlightRow?: number;
    highlightCol?: number;
  };
  graphicPanels?: GraphicPanelDescriptor[];
  options: string[];
  answerIndex: number;
  oneLineVerdict: string;
  detailExplanation: string;
}

export interface TargetedMicroRecommendation {
  targetKey: string;
  title: string;
  badge: string;
  reason: string;
  mistakeCount: number;
  category: ModuleCategory;
  items: UnifiedMicroDrill[];
}

function fromVerbalPair(perCount: number): UnifiedMicroDrill[] {
  return buildVerbalPairNuanceBatch('all', perCount).map((d) => ({
    id: d.id,
    sourceModule: '双词微差快判',
    category: 'idioms',
    tagLabel: `${d.nuanceKind} · ${d.pairTitle}`,
    prompt: d.sentence,
    options: d.options,
    answerIndex: d.answerIndex,
    oneLineVerdict: d.oneLineVerdict,
    detailExplanation: d.explanation,
  }));
}

function fromReadingStruct(perCount: number): UnifiedMicroDrill[] {
  return buildReadingStructureBatch('all', perCount).map((d) => ({
    id: d.id,
    sourceModule: '主旨结构快刷',
    category: 'idioms',
    tagLabel: `${d.structure} · 标志「${d.signalWord}」`,
    prompt: d.prompt,
    highlightSegments: d.segments,
    options: d.options,
    answerIndex: d.answerIndex,
    oneLineVerdict: d.oneLineVerdict,
    detailExplanation: d.explanation,
  }));
}

function fromGraphicFeature(perCount: number): UnifiedMicroDrill[] {
  return buildGraphicFeatureTriggerBatch(perCount).map((d) => ({
    id: d.id,
    sourceModule: '特征图 3 秒反应',
    category: 'judgment',
    tagLabel: `特征图 · ${d.triggerHint}`,
    prompt: d.prompt,
    graphicPanels: d.panels,
    options: d.options,
    answerIndex: d.answerIndex,
    oneLineVerdict: d.oneLineVerdict,
    detailExplanation: d.explanation,
  }));
}

function fromAnalogySecondary(perCount: number): UnifiedMicroDrill[] {
  return buildAnalogySecondaryBatch('all', perCount).map((d) => ({
    id: d.id,
    sourceModule: '类比二级辨析',
    category: 'judgment',
    tagLabel: `${d.axis} · ${d.primaryRelation}`,
    prompt: `题干：${d.stem}`,
    options: d.options,
    answerIndex: d.answerIndex,
    oneLineVerdict: d.oneLineVerdict,
    detailExplanation: d.explanation,
  }));
}

function fromDefComponent(perCount: number): UnifiedMicroDrill[] {
  return buildDefinitionComponentBatch(perCount).map((d) => ({
    id: d.id,
    sourceModule: '定义成分高亮',
    category: 'judgment',
    tagLabel: `成分拆解 · ${d.term}`,
    prompt: d.prompt,
    highlightSegments: d.components,
    options: d.options,
    answerIndex: d.answerIndex,
    oneLineVerdict: d.oneLineVerdict,
    detailExplanation: d.explanation,
  }));
}

function fromDataPitfall(perCount: number): UnifiedMicroDrill[] {
  return buildDataQuickPitfallBatch('all', perCount).map((d) => ({
    id: d.id,
    sourceModule: '5 秒微表找坑',
    category: 'data_analysis',
    tagLabel: `资料 · ${d.kind}`,
    prompt: d.prompt,
    miniTable: d.miniTable,
    options: d.options,
    answerIndex: d.answerIndex,
    oneLineVerdict: d.oneLineVerdict,
    detailExplanation: d.explanation,
  }));
}

function fromTruncation(perCount: number): UnifiedMicroDrill[] {
  return generateTruncationStrategyBatch('all', perCount).map((d) => ({
    id: d.id,
    sourceModule: '截位策略',
    category: 'data_analysis',
    tagLabel: d.tier === 'wide' ? '宽差 >10%' : '窄差 <3%',
    prompt: d.prompt,
    options: d.options,
    answerIndex: d.answerIndex,
    oneLineVerdict: d.oneLineVerdict,
    detailExplanation: d.explanation,
  }));
}

function fromQuantEye(perCount: number): UnifiedMicroDrill[] {
  return buildQuantEyeBatch('all', perCount).map((d) => ({
    id: d.id,
    sourceModule: '秒杀题眼 5 法',
    category: 'basic_calc',
    tagLabel: `数量 · ${d.method}`,
    prompt: d.prompt,
    highlightSegments: d.eyeSegments,
    options: d.options,
    answerIndex: d.answerIndex,
    oneLineVerdict: d.oneLineVerdict,
    detailExplanation: d.explanation,
  }));
}

function fromOneWordDiff(
  domain: 'all' | '政治提法' | '常识节点',
  perCount: number
): UnifiedMicroDrill[] {
  return buildOneWordDiffBatch(domain, perCount).map((d) => ({
    id: d.id,
    sourceModule: d.domain === '政治提法' ? '政治一字之差' : '常识一字之差',
    category: d.domain === '政治提法' ? 'theory' : 'common_sense',
    tagLabel: `${d.domain} · ${d.point}`,
    prompt: d.prompt,
    options: d.options,
    answerIndex: d.answerIndex,
    oneLineVerdict: d.oneLineVerdict,
    detailExplanation: d.explanation,
  }));
}

function fromLogicTranslation(perCount: number): UnifiedMicroDrill[] {
  return buildLogicTranslationMicroBatch('all', perCount).map((d) => ({
    id: d.id,
    sourceModule: '翻译推理 3 秒换算',
    category: 'judgment',
    tagLabel: d.ruleKind,
    prompt: d.prompt,
    highlightSegments: d.segments,
    options: d.options,
    answerIndex: d.answerIndex,
    oneLineVerdict: d.oneLineVerdict,
    detailExplanation: d.explanation,
  }));
}

function fromArgumentPk(perCount: number): UnifiedMicroDrill[] {
  return buildArgumentPkMicroBatch('all', perCount).map((d) => ({
    id: d.id,
    sourceModule: '削弱加强力度 PK',
    category: 'judgment',
    tagLabel: d.pkKind,
    prompt: d.prompt,
    highlightSegments: d.segments,
    options: d.options,
    answerIndex: d.answerIndex,
    oneLineVerdict: d.oneLineVerdict,
    detailExplanation: d.explanation,
  }));
}

function fromDataMentalJudge(perCount: number): UnifiedMicroDrill[] {
  return buildDataMentalJudgeBatch('all', perCount).map((d) => ({
    id: d.id,
    sourceModule: '不动笔 10 秒速判',
    category: 'data_analysis',
    tagLabel: `资料 · ${d.judgeKind}`,
    prompt: d.prompt,
    miniTable: d.miniTable,
    options: d.options,
    answerIndex: d.answerIndex,
    oneLineVerdict: d.oneLineVerdict,
    detailExplanation: d.explanation,
  }));
}

function fromShenlunSubheading(perCount: number): UnifiedMicroDrill[] {
  return buildShenlunSubheadingBatch('all', perCount).map((d) => ({
    id: d.id,
    sourceModule: '材料提炼小标题',
    category: 'shenlun',
    tagLabel: `申论 · ${d.theme}`,
    prompt: d.prompt,
    highlightSegments: d.segments,
    options: d.options,
    answerIndex: d.answerIndex,
    oneLineVerdict: d.oneLineVerdict,
    detailExplanation: d.explanation,
  }));
}

export function buildFragmentMixBatch(count = 10): UnifiedMicroDrill[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`buildFragmentMixBatch: count 必须是 ≥0 的整数，实际收到 ${count}`);
  }
  if (count === 0) return [];

  const sliceEach = Math.max(2, Math.ceil(count / 4) + 1);
  const buckets = shuffleArray([
    fromVerbalPair(sliceEach),
    fromReadingStruct(sliceEach),
    fromGraphicFeature(sliceEach),
    fromAnalogySecondary(sliceEach),
    fromDefComponent(sliceEach),
    fromDataPitfall(sliceEach),
    fromTruncation(sliceEach),
    fromQuantEye(sliceEach),
    fromOneWordDiff('all', sliceEach),
    fromLogicTranslation(sliceEach),
    fromArgumentPk(sliceEach),
    fromDataMentalJudge(sliceEach),
    fromShenlunSubheading(sliceEach),
  ]);

  const interleaved: UnifiedMicroDrill[] = [];
  let round = 0;
  while (interleaved.length < count) {
    let addedInRound = false;
    for (const bucket of buckets) {
      if (round < bucket.length) {
        interleaved.push(bucket[round]);
        addedInRound = true;
        if (interleaved.length >= count) break;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }
  return interleaved.slice(0, Math.min(count, interleaved.length));
}

export function recommendTargetedMicroDrill(
  mistakes: MistakeItem[],
  count = 10
): TargetedMicroRecommendation {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`recommendTargetedMicroDrill: count 必须是 ≥0 的整数，实际收到 ${count}`);
  }

  const active = mistakes.filter((m) => !m.mastered);
  if (active.length === 0) {
    return {
      targetKey: 'fragment_mix',
      title: '3 分钟碎片混刷',
      badge: '全科保鲜',
      reason: '当前没有未掌握错题，已为你编排全科细颗粒微专练巩固手感。',
      mistakeCount: 0,
      category: 'idioms',
      items: buildFragmentMixBatch(count),
    };
  }

  const counts = new Map<string, number>();
  for (const m of active) {
    const cat = m.category;
    const sub = `${m.subType ?? ''} ${m.subTypeLabel ?? ''}`.toLowerCase();
    let bucket: string;
    if (cat === 'data_analysis' || cat === 'one_table') {
      bucket = 'data_pitfall';
    } else if (cat === 'idioms') {
      bucket = /reading|fragment|主旨|阅读|语句/.test(sub) ? 'reading_struct' : 'verbal_nuance';
    } else if (cat === 'judgment') {
      if (/graphic|spatial|图推|空间/.test(sub)) bucket = 'graphic_feature';
      else if (/def|定义/.test(sub)) bucket = 'def_component';
      else if (/translation|翻译|规则/.test(sub)) bucket = 'logic_translation';
      else if (/logic|削弱|加强|论证|因果/.test(sub)) bucket = 'argument_pk';
      else bucket = 'analogy_secondary';
    } else if (cat === 'basic_calc' || cat === 'number_series') {
      bucket = 'quant_eye';
    } else if (cat === 'theory') {
      bucket = 'theory_diff';
    } else if (cat === 'common_sense') {
      bucket = 'cs_diff';
    } else if (cat === 'shenlun') {
      bucket = 'shenlun_subheading';
    } else {
      bucket = 'fragment_mix';
    }
    counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
  }

  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const [topKey, topCount] = ranked[0] ?? ['fragment_mix', 0];

  switch (topKey) {
    case 'data_pitfall':
      return {
        targetKey: topKey,
        title: '5 秒微表找坑',
        badge: '资料排雷',
        reason: `未掌握错题中资料分析占 ${topCount} 道，专练「时间 / 单位 / 主体」微表格找坑。`,
        mistakeCount: topCount,
        category: 'data_analysis',
        items: fromDataPitfall(count),
      };
    case 'reading_struct':
      return {
        targetKey: topKey,
        title: '主旨结构快刷',
        badge: '阅读重心',
        reason: `未掌握错题中片段/语句类占 ${topCount} 道，强化「铺垫 / 主旨 / 陷阱」三色识别。`,
        mistakeCount: topCount,
        category: 'idioms',
        items: fromReadingStruct(count),
      };
    case 'verbal_nuance':
      return {
        targetKey: topKey,
        title: '双词微差快判',
        badge: '言语补强',
        reason: `未掌握错题中词语填空辨析占 ${topCount} 道，二选一专攻语义轻重与搭配微差。`,
        mistakeCount: topCount,
        category: 'idioms',
        items: fromVerbalPair(count),
      };
    case 'graphic_feature':
      return {
        targetKey: topKey,
        title: '特征图 3 秒反应',
        badge: '图推提速',
        reason: `未掌握错题中图推/空间占 ${topCount} 道，见到高频特征图 3 秒锁定考察规律。`,
        mistakeCount: topCount,
        category: 'judgment',
        items: fromGraphicFeature(count),
      };
    case 'def_component':
      return {
        targetKey: topKey,
        title: '定义成分高亮',
        badge: '要素拆解',
        reason: `未掌握错题中定义判断占 ${topCount} 道，练习四色要素核验防偷换概念。`,
        mistakeCount: topCount,
        category: 'judgment',
        items: fromDefComponent(count),
      };
    case 'logic_translation':
      return {
        targetKey: topKey,
        title: '翻译推理 3 秒换算',
        badge: '翻译快反',
        reason: `未掌握错题中形式逻辑规则占 ${topCount} 道，强化逆否、摩根与除非否则条件反射。`,
        mistakeCount: topCount,
        category: 'judgment',
        items: fromLogicTranslation(count),
      };
    case 'argument_pk':
      return {
        targetKey: topKey,
        title: '削弱加强力度 PK',
        badge: '论证二选一',
        reason: `未掌握错题中削弱/加强论证占 ${topCount} 道，拆桥/他因/因果倒置高对比速判。`,
        mistakeCount: topCount,
        category: 'judgment',
        items: fromArgumentPk(count),
      };
    case 'shenlun_subheading':
      return {
        targetKey: topKey,
        title: '材料提炼小标题',
        badge: '申论总括',
        reason: `未掌握错题中申论提炼占 ${topCount} 道，专治照抄口语与拔高空话失分。`,
        mistakeCount: topCount,
        category: 'shenlun',
        items: fromShenlunSubheading(count),
      };
    case 'analogy_secondary':
      return {
        targetKey: topKey,
        title: '类比二级辨析',
        badge: '判断攻坚',
        reason: `未掌握错题中类比/逻辑占 ${topCount} 道，直击二选一常见二级考点。`,
        mistakeCount: topCount,
        category: 'judgment',
        items: fromAnalogySecondary(count),
      };
    case 'quant_eye':
      return {
        targetKey: topKey,
        title: '秒杀题眼 5 法',
        badge: '数量破局',
        reason: `未掌握错题中数算类占 ${topCount} 道，训练代入/奇偶/倍数/尾数/赋值五法识别。`,
        mistakeCount: topCount,
        category: 'basic_calc',
        items: fromQuantEye(count),
      };
    case 'theory_diff':
      return {
        targetKey: topKey,
        title: '政治提法 · 一字之差',
        badge: '政治纠偏',
        reason: `未掌握错题中政治理论占 ${topCount} 道，集中排查高频“换一字即错”命题坑。`,
        mistakeCount: topCount,
        category: 'theory',
        items: fromOneWordDiff('政治提法', count),
      };
    case 'cs_diff':
      return {
        targetKey: topKey,
        title: '常识节点 · 一字之差',
        badge: '常识排坑',
        reason: `未掌握错题中常识判断占 ${topCount} 道，快判核心时间与制度一字错位。`,
        mistakeCount: topCount,
        category: 'common_sense',
        items: fromOneWordDiff('常识节点', count),
      };
    default:
      return {
        targetKey: 'fragment_mix',
        title: '3 分钟碎片混刷',
        badge: '全科加固',
        reason: `当前待巩固错题共 ${active.length} 道，为你编排跨科高密度微专练巩固手感。`,
        mistakeCount: active.length,
        category: 'idioms',
        items: buildFragmentMixBatch(count),
      };
  }
}
