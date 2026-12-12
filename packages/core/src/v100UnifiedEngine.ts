import type {
  FsrsCardState,
  FsrsRating,
  IdiomEntry,
  MistakeItem,
  ModuleCategory,
  PracticeRecord,
  SyncPayload,
} from './types.js';

/* ============================================================================
 * 小岸 v1.0 统一引擎（Phase 1 Core）
 *   1. deriveAutoFsrsRating — 全站刷题反应时 + 排雷犹疑 -> FSRS 1~4 自动评级
 *   2. computeExamTimeSavingsLedger — 考场省时与提分账本
 *   3. parseSharedTextToCard — 系统分享离线自动结构化摘录
 *   4. buildKnowledgeLinksForMistake — 错题跨模块跳转建议胶囊
 *   5. buildSmartRadioChannels — 4 频道离线「公考电台」动态生成器
 * ========================================================================== */

const DAY_MS = 86_400_000;

const CATEGORY_LABELS: Record<ModuleCategory, string> = {
  basic_calc: '基础速算',
  data_analysis: '资料分析',
  one_table: '一表通算',
  number_series: '数字推理',
  cognitive: '思维训练',
  idioms: '言语理解与表达',
  shenlun: '申论工坊',
  theory: '政治理论',
  judgment: '判断推理',
  common_sense: '常识判断',
};

export interface AutoFsrsOutcomeInput {
  correct: boolean;
  elapsedSec: number;
  elimClicks?: number;
  fastThresholdSec?: number;
  slowThresholdSec?: number;
}

export interface AutoFsrsRatingResult {
  rating: FsrsRating;
  tier: 'flash' | 'steady' | 'hesitant';
  pseudoMastered: boolean;
}

/** 根据作答正误、反应时和排雷犹疑次数，自动给出 FSRS-5 记忆评级与“伪掌握”判定。 */
export function deriveAutoFsrsRating(input: AutoFsrsOutcomeInput): AutoFsrsRatingResult {
  const fastThreshold = input.fastThresholdSec ?? 6;
  const slowThreshold = input.slowThresholdSec ?? 14;
  const elapsedSec = Math.max(0, Number.isFinite(input.elapsedSec) ? input.elapsedSec : 0);
  const elimClicks = Math.max(0, Math.floor(input.elimClicks ?? 0));

  const isHesitant = elapsedSec > slowThreshold || elimClicks >= 2;
  const isFlash = elapsedSec <= fastThreshold && elimClicks === 0;
  const tier: 'flash' | 'steady' | 'hesitant' = isHesitant ? 'hesitant' : isFlash ? 'flash' : 'steady';

  if (!input.correct) {
    return { rating: 1, tier, pseudoMastered: false };
  }
  if (isHesitant) {
    return { rating: 2, tier: 'hesitant', pseudoMastered: true };
  }
  if (isFlash) {
    return { rating: 4, tier: 'flash', pseudoMastered: false };
  }
  return { rating: 3, tier: 'steady', pseudoMastered: false };
}

export interface WeaknessCategoryLedgerItem {
  category: ModuleCategory;
  label: string;
  count: number;
  avgAccuracy: number;
}

export interface ExamTimeSavingsLedger {
  recent7dCount: number;
  recentAvgSec: number;
  prevAvgSec: number;
  savedSecPerQuestion: number;
  projectedExamMinutesSaved: number;
  masteredCount: number;
  activeMistakeCount: number;
  pseudoMasteredCount: number;
  topWeaknesses: WeaknessCategoryLedgerItem[];
}

/** 汇总近 7 日对比历史的单题提速收益、130 题参考折算省时（仅作提速折算）及薄弱模块排行。 */
export function computeExamTimeSavingsLedger(
  records: PracticeRecord[],
  mistakes: MistakeItem[],
  fsrsStates: Record<string, FsrsCardState> = {},
  nowMs = Date.now()
): ExamTimeSavingsLedger {
  const weekStart = nowMs - 7 * DAY_MS;

  let recent7dCount = 0;
  let recentTimedQuestions = 0;
  let recentDurationMs = 0;
  let prevTimedQuestions = 0;
  let prevDurationMs = 0;

  const byCategory = new Map<
    ModuleCategory,
    { questions: number; correct: number; mistakes: number }
  >();

  for (const r of records) {
    if (!r || r.totalCount <= 0) continue;
    if (r.timestamp >= weekStart && r.timestamp <= nowMs) {
      recent7dCount += r.totalCount;
      if (r.durationMs > 0) {
        recentTimedQuestions += r.totalCount;
        recentDurationMs += r.durationMs;
      }
    } else if (r.timestamp < weekStart && r.durationMs > 0) {
      prevTimedQuestions += r.totalCount;
      prevDurationMs += r.durationMs;
    }

    const bucket = byCategory.get(r.category) ?? { questions: 0, correct: 0, mistakes: 0 };
    bucket.questions += r.totalCount;
    bucket.correct += r.correctCount;
    byCategory.set(r.category, bucket);
  }

  let masteredCount = 0;
  let activeMistakeCount = 0;
  let uncertainMistakeCount = 0;

  for (const m of mistakes) {
    if (m.mastered) {
      masteredCount++;
      continue;
    }
    activeMistakeCount++;
    if (m.uncertain) uncertainMistakeCount++;
    const bucket = byCategory.get(m.category) ?? { questions: 0, correct: 0, mistakes: 0 };
    bucket.mistakes += 1;
    byCategory.set(m.category, bucket);
  }

  const fsrsPseudoCount = Object.values(fsrsStates).filter(
    (fs) => fs && fs.lapses === 0 && fs.difficulty >= 5.2 && fs.stability <= 2.2
  ).length;
  const pseudoMasteredCount = uncertainMistakeCount + fsrsPseudoCount;

  const recentAvgSec =
    recentTimedQuestions > 0 ? Math.round((recentDurationMs / 1000 / recentTimedQuestions) * 10) / 10 : 0;
  const prevAvgSec =
    prevTimedQuestions > 0 ? Math.round((prevDurationMs / 1000 / prevTimedQuestions) * 10) / 10 : 0;

  const savedSecPerQuestion =
    recentAvgSec > 0 && prevAvgSec > 0
      ? Math.max(0, Math.round((prevAvgSec - recentAvgSec) * 10) / 10)
      : 0;
  const projectedExamMinutesSaved =
    savedSecPerQuestion > 0 ? Math.round(((savedSecPerQuestion * 130) / 60) * 10) / 10 : 0;

  const topWeaknesses: WeaknessCategoryLedgerItem[] = Array.from(byCategory.entries())
    .filter(([, s]) => s.mistakes > 0 || (s.questions >= 3 && s.correct < s.questions))
    .map(([category, s]) => ({
      category,
      label: CATEGORY_LABELS[category] ?? category,
      count: s.mistakes > 0 ? s.mistakes : Math.max(1, s.questions - s.correct),
      avgAccuracy: s.questions > 0 ? Math.round((s.correct / s.questions) * 100) : 0,
    }))
    .sort((a, b) => a.avgAccuracy - b.avgAccuracy || b.count - a.count)
    .slice(0, 4);

  return {
    recent7dCount,
    recentAvgSec,
    prevAvgSec,
    savedSecPerQuestion,
    projectedExamMinutesSaved,
    masteredCount,
    activeMistakeCount,
    pseudoMasteredCount,
    topWeaknesses,
  };
}

export interface ParsedSharedCard {
  word: string;
  explanation: string;
  distinction?: string;
  exampleSentence?: string;
  matchedIdiomId?: string;
  suggestedTarget: 'idiom' | 'cloze';
}

export type SharedIdiomLookup = Pick<
  IdiomEntry,
  'id' | 'word' | 'explanation' | 'distinction' | 'exampleSentence'
>;

/** 离线解析外部分享文本，优先匹配本地词库自动补全释义、辨析与例句。 */
export function parseSharedTextToCard(
  rawText: string,
  idiomList: readonly SharedIdiomLookup[] = []
): ParsedSharedCard {
  const cleaned = String(rawText || '').replace(/\r\n/g, '\n').trim();
  const lines = cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  let word = '';
  let explanation = '';
  let distinction: string | undefined;

  if (lines.length >= 2) {
    word = lines[0].replace(/^[【\[#\s]+|[】\]#\s]+$/g, '').slice(0, 28);
    explanation = lines.slice(1).join(' ').slice(0, 260);
  } else {
    const single = lines[0] ?? '';
    const pipeMatch = single.match(/^(.{1,28}?)\s*[｜|]\s*(.+)$/);
    const colonMatch = single.match(/^(.{1,24}?)\s*[：:]\s*(.+)$/);
    const vsMatch = single.match(/^(.{1,16}?)\s+(?:vs\.?|VS\.?|与)\s+(.{1,16}?)(?:[：:，,\s]+(.*))?$/);
    if (pipeMatch) {
      word = pipeMatch[1].trim();
      explanation = pipeMatch[2].trim().slice(0, 260);
    } else if (vsMatch) {
      word = `${vsMatch[1].trim()} vs ${vsMatch[2].trim()}`.slice(0, 28);
      explanation = (vsMatch[3] || `${vsMatch[1].trim()} 与 ${vsMatch[2].trim()} 辨析摘录`).trim().slice(0, 260);
      distinction = explanation;
    } else if (colonMatch) {
      word = colonMatch[1].trim();
      explanation = colonMatch[2].trim().slice(0, 260);
    } else {
      word = single.split(/[，,。；;\s]/)[0]?.slice(0, 16) || '摘录词条';
      explanation = single.length > 16 ? single.slice(0, 260) : `${single}（外部分享摘录）`;
    }
  }

  const matched =
    idiomList.find((e) => e.word === word) ??
    idiomList.find((e) => word.length >= 2 && (word.includes(e.word) || cleaned.includes(e.word)));

  const suggestedTarget: 'idiom' | 'cloze' =
    cleaned.length > 90 && !matched ? 'cloze' : 'idiom';

  if (matched) {
    const finalExplain = explanation && explanation !== `${word}（外部分享摘录）`
      ? `${explanation}｜词典：${matched.explanation}`
      : matched.explanation;
    return {
      word: matched.word,
      explanation: finalExplain.slice(0, 280),
      ...(matched.distinction || distinction ? { distinction: matched.distinction || distinction } : {}),
      ...(matched.exampleSentence ? { exampleSentence: matched.exampleSentence } : {}),
      matchedIdiomId: matched.id,
      suggestedTarget,
    };
  }

  return {
    word: word || '摘录词条',
    explanation: explanation || '外部分享摘录',
    ...(distinction ? { distinction } : {}),
    suggestedTarget,
  };
}

export interface MistakeKnowledgeLink {
  id: string;
  label: string;
  kind: 'micro_drill' | 'idiom_search' | 'radio';
  routeHint?: string;
  query?: string;
}

/** 为单条错题生成跨模块联动跳转建议胶囊（最多 3 个）。 */
export function buildKnowledgeLinksForMistake(mistake: MistakeItem): MistakeKnowledgeLink[] {
  const links: MistakeKnowledgeLink[] = [];
  const answerToken = String(mistake.expectedAnswer || '')
    .replace(/^[A-D]\.\s*/, '')
    .split(/[｜|，,。\s/]/)[0]
    ?.trim();

  if (mistake.category === 'idioms') {
    if (answerToken && answerToken.length >= 2 && answerToken.length <= 8) {
      links.push({
        id: `idiom_${mistake.id}`,
        label: `查辨析「${answerToken}」`,
        kind: 'idiom_search',
        routeHint: 'idioms:confusable',
        query: answerToken,
      });
    }
    links.push({
      id: `micro_verbal_${mistake.id}`,
      label: mistake.subType.includes('read') ? '练主旨三色高亮' : '练双词微差',
      kind: 'micro_drill',
      routeHint: mistake.subType.includes('read') ? 'idioms:reading_structure' : 'idioms:pair_nuance',
    });
  } else if (mistake.category === 'judgment') {
    const sub = mistake.subType || '';
    const routeHint = sub.includes('analogy')
      ? 'judgment:analogy_secondary'
      : sub.includes('def')
        ? 'judgment:def_component'
        : sub.includes('logic')
          ? 'judgment:logic_translation'
          : 'judgment:feature_trigger';
    const labelMap: Record<string, string> = {
      'judgment:analogy_secondary': '练类比二级辨析',
      'judgment:def_component': '练定义成分拆解',
      'judgment:logic_translation': '练翻译 3 秒换算',
      'judgment:feature_trigger': '练特征图 3 秒反应',
    };
    links.push({
      id: `micro_judg_${mistake.id}`,
      label: labelMap[routeHint] ?? '练判断微专练',
      kind: 'micro_drill',
      routeHint,
    });
  } else if (mistake.category === 'theory') {
    links.push({
      id: `micro_theory_${mistake.id}`,
      label: '练一字之差纠偏',
      kind: 'micro_drill',
      routeHint: 'theory:redblue',
    });
  } else if (mistake.category === 'data_analysis') {
    links.push({
      id: `micro_da_${mistake.id}`,
      label: '练 5 秒微表找坑',
      kind: 'micro_drill',
      routeHint: 'data_analysis:full_set',
    });
  } else if (mistake.category === 'shenlun') {
    links.push({
      id: `micro_sl_${mistake.id}`,
      label: '练提炼小标题',
      kind: 'micro_drill',
      routeHint: 'shenlun:anhui',
    });
  } else {
    links.push({
      id: `micro_mix_${mistake.id}`,
      label: '练 3 分钟碎片抢救',
      kind: 'micro_drill',
      routeHint: 'cognitive_radar:mix',
    });
  }

  links.push({
    id: `radio_${mistake.id}`,
    label: '加入磨耳朵台',
    kind: 'radio',
    routeHint: 'today_mistakes',
  });

  return links.slice(0, 3);
}

export interface SmartRadioItem {
  id: string;
  tag: string;
  front: string;
  hint?: string;
  back: string;
  extra?: string;
}

export interface SmartRadioChannel {
  id:
    | 'today_mistakes'
    | 'idiom_pairs'
    | 'politics_redblue'
    | 'shenlun_formal'
    | 'personal_notes'
    | 'legal_numbers_formulas'
    | 'red_card_sniper'
    | 'personal_decks';
  title: string;
  subtitle: string;
  items: SmartRadioItem[];
}

export interface SmartRadioAssets {
  redBlueCards?: { id: string; statement: string; verdict: boolean; correction: string; tag?: string }[];
  commonCards?: { id: string; title: string; subtitle?: string; keyPoint: string }[];
  shenlunTerms?: { id: string; spoken: string; formal: string; domain?: string }[];
  confusablePairs?: { id: string; words: string[]; diff: string; tip?: string }[];
  legalCards?: { id: string; title: string; category?: string; numbers?: string; rule: string; source: string }[];
  formulas?: { id: string; name: string; category?: string; formula: string; pitfall?: string }[];
  docBlocks?: { id: string; docType?: string; title: string; formatRule: string; pitfall: string }[];
}

/** 生成 4 个 100% 离线动态「公考磨耳朵电台」频道。 */
export function buildSmartRadioChannels(
  payload: Partial<SyncPayload> = {},
  assets: SmartRadioAssets = {}
): SmartRadioChannel[] {
  const activeMistakes = [...(payload.mistakes ?? [])]
    .filter((m) => !m.mastered)
    .sort(
      (a, b) =>
        (b.wrongCount ?? 1) - (a.wrongCount ?? 1) ||
        (b.causeTag ? 1 : 0) - (a.causeTag ? 1 : 0) ||
        (b.timestamp ?? 0) - (a.timestamp ?? 0)
    );
  const customIdioms = payload.customIdioms ?? [];

  const mistakeItems: SmartRadioItem[] = [
    ...activeMistakes.slice(0, 28).map((m) => ({
      id: `m_${m.id}`,
      tag: m.causeTag ? `错因:${m.causeTag} · ${m.subTypeLabel || '复盘'}` : m.subTypeLabel || '错题复盘',
      front: m.prompt.slice(0, 96),
      hint: `曾误选：${m.userAnswer}${m.userMnemonic ? ` · 口诀：${m.userMnemonic}` : ''}`,
      back: `正确答案：${m.expectedAnswer}`,
      extra: m.explanation ? m.explanation.slice(0, 120) : m.formula,
    })),
    ...customIdioms.slice(0, 12).map((c) => ({
      id: `c_${c.id}`,
      tag: '个人摘录',
      front: c.word,
      back: c.explanation,
      extra: c.distinction || c.exampleSentence,
    })),
  ];

  // If no mistakes yet, seed with high-value common-sense recall cards so channel 1 is never empty
  if (mistakeItems.length === 0 && (assets.commonCards?.length ?? 0) > 0) {
    for (const c of (assets.commonCards ?? []).slice(0, 16)) {
      mistakeItems.push({
        id: `cs_${c.id}`,
        tag: c.subtitle || '高频兜底',
        front: c.title,
        back: c.keyPoint,
      });
    }
  }

  const pairItems: SmartRadioItem[] = (assets.confusablePairs ?? []).slice(0, 30).map((p) => ({
    id: `pair_${p.id}`,
    tag: '双词辨析',
    front: p.words.join(' 与 '),
    back: p.diff,
    extra: p.tip,
  }));

  const redBlueItems: SmartRadioItem[] = (assets.redBlueCards ?? []).slice(0, 32).map((rb) => ({
    id: `rb_${rb.id}`,
    tag: rb.tag || '政治秒判',
    front: rb.statement,
    hint: '请先思考：这句话表述正确还是错误？',
    back: `${rb.verdict ? '表述正确' : '表述有误'}。${rb.correction}`,
  }));

  const shenlunItems: SmartRadioItem[] = (assets.shenlunTerms ?? []).slice(0, 32).map((t) => ({
    id: `sl_${t.id}`,
    tag: t.domain || '规范表达',
    front: `大白话：${t.spoken}`,
    hint: '请先尝试转译为政务规范表述',
    back: `规范词：${t.formal}`,
  }));

  const memoryCards = payload.auxiliaryState?.customMemoryCards ?? [];
  const clozeNotes = payload.customClozeNotes ?? [];
  const personalItems: SmartRadioItem[] = [
    ...memoryCards.slice(0, 40).map((c) => ({
      id: `pm_${c.id}`,
      tag: c.tag || '记忆卡',
      front: c.front,
      hint: c.source ? `来源：${c.source}` : '私人记忆卡 · 先回忆要点',
      back: c.back,
    })),
    ...clozeNotes.slice(0, 20).map((n) => {
      const answers: string[] = [];
      const masked = String(n.rawText || '').replace(
        /\*\*([^*\n]{1,36})\*\*|==([^=\n]{1,36})==|【([^】\n]{1,36})】|\[\[([^\]\n]{1,36})\]\]/g,
        (_, a, b, c, d) => {
          const word = String(a ?? b ?? c ?? d ?? '').trim();
          if (word) answers.push(word);
          return '【此处挖空】';
        }
      );
      return {
        id: `pc_${n.id}`,
        tag: '挖空笔记',
        front: `${n.title}。${masked.slice(0, 120)}`,
        hint: '回想原文括号内被挖掉的核心关键词',
        back: answers.length > 0 ? `挖空关键词：${answers.join('、')}` : n.rawText,
      };
    }),
    ...customIdioms.slice(0, 20).map((w) => ({
      id: `pi_${w.id}`,
      tag: '个人词条',
      front: w.word,
      back: w.explanation,
      extra: w.distinction || w.collocation,
    })),
  ];

  const finalPersonalItems: SmartRadioItem[] =
    personalItems.length > 0
      ? personalItems
      : [
          {
            id: 'personal_empty_guide',
            tag: '笔记台引导',
            front: '你还没有录入私人记忆卡或手写挖空笔记。',
            hint: '可在硬核实验室批量粘贴笔记，或刷题时一键收进记忆卡。',
            back: '录入后会自动同步到此频道，支持息屏磨耳朵听背与 FSRS 防遗忘。',
          },
        ];

  return [
    {
      id: 'today_mistakes',
      title: '今日错题复盘台',
      subtitle: activeMistakes.length > 0 ? `${activeMistakes.length} 条待抢救错题与个人摘录` : '高频核心常识兜底复盘',
      items: mistakeItems,
    },
    {
      id: 'idiom_pairs',
      title: '高频成语辨析台',
      subtitle: `${pairItems.length} 组考场高频近义实词/成语`,
      items: pairItems,
    },
    {
      id: 'politics_redblue',
      title: '政治红蓝秒判台',
      subtitle: `${redBlueItems.length} 条一字之差政经原话速判`,
      items: redBlueItems,
    },
    {
      id: 'shenlun_formal',
      title: '申论规范词台',
      subtitle: `${shenlunItems.length} 组口语转政务规范表达`,
      items: shenlunItems,
    },
    {
      id: 'personal_notes',
      title: '我的私人笔记台',
      subtitle:
        personalItems.length > 0
          ? `${memoryCards.length} 张记忆卡 · ${clozeNotes.length} 份挖空 · ${customIdioms.length} 词条`
          : '支持粘贴笔记批量生成专属音频台',
      items: finalPersonalItems,
    },
    {
      id: 'legal_numbers_formulas',
      title: '法条数字 & 资料公式台',
      subtitle: '法条数字主客体 · 公文格式 · 资料速算公式与高频易错坑',
      items: [
        ...(assets.legalCards ?? []).slice(0, 60).map((card, index) => ({
          id: `radio_legal_${card.id || index}`,
          tag: '法条数字',
          front: `${card.title}（${card.category || '法律数字'}）`,
          hint: card.numbers ? `关键数字：${card.numbers}` : card.source,
          back: `${card.rule}。依据：${card.source}`,
        })),
        ...(assets.formulas ?? []).slice(0, 40).map((f, index) => ({
          id: `radio_formula_${f.id || index}`,
          tag: '资料公式',
          front: `资料公式：${f.name}`,
          hint: f.category || '资料分析',
          back: `${f.formula}${f.pitfall ? `。防坑：${f.pitfall}` : ''}`,
        })),
        ...(assets.docBlocks ?? []).slice(0, 30).map((doc, index) => ({
          id: `radio_doc_${doc.id || index}`,
          tag: '公文格式',
          front: `${doc.docType || '公文'}：${doc.title}`,
          hint: '格式规则与易错点',
          back: `${doc.formatRule}。易错：${doc.pitfall}`,
        })),
      ],
    },
    {
      id: 'red_card_sniper',
      title: '红牌错因抢救台',
      subtitle: '聚焦连错 2 次以上、带错因标签及犹豫卡',
      items: (() => {
        const highRisk = activeMistakes
          .filter((m) => (m.wrongCount ?? 1) >= 2 || Boolean(m.causeTag) || Boolean(m.uncertain))
          .slice(0, 32)
          .map((m) => ({
            id: `rs_${m.id}`,
            tag: m.causeTag ? `红牌 · ${m.causeTag}` : `连错 ${m.wrongCount ?? 1} 次`,
            front: m.prompt.slice(0, 108),
            hint: `曾误选「${m.userAnswer}」${m.userMnemonic ? ` · 锚记：${m.userMnemonic}` : ''}`,
            back: `正解：${m.expectedAnswer}`,
            extra: m.explanation ? m.explanation.slice(0, 140) : m.formula,
          }));
        if (highRisk.length > 0) return highRisk;
        return (assets.commonCards ?? []).slice(0, 12).map((c) => ({
          id: `rs_fb_${c.id}`,
          tag: '高频红牌储备',
          front: c.title,
          hint: '暂无高危错题，为你精选高频易失分母题',
          back: c.keyPoint,
        }));
      })(),
    },
    {
      id: 'personal_decks',
      title: '私人卡组精选台',
      subtitle:
        memoryCards.length > 0
          ? `优先播报标星与含口诀记忆卡（共 ${memoryCards.length} 张）`
          : '标星或带助记口诀的私人卡将优先轮播',
      items: (() => {
        const sortedCards = [...memoryCards].sort(
          (a, b) =>
            Number(Boolean(b.starred)) - Number(Boolean(a.starred)) ||
            Number(Boolean(b.mnemonic)) - Number(Boolean(a.mnemonic)) ||
            (b.updatedAt ?? 0) - (a.updatedAt ?? 0)
        );
        if (sortedCards.length > 0) {
          return sortedCards.slice(0, 45).map((c) => ({
            id: `pd_${c.id}`,
            tag: `${c.deck || '默认卡组'}${c.starred ? ' ★' : ''}`,
            front: c.front,
            hint: c.mnemonic ? `防坑口诀：${c.mnemonic}` : c.tag || '私人记忆卡',
            back: c.back,
            extra: c.source ? `来源：${c.source}` : undefined,
          }));
        }
        return [
          {
            id: 'pd_empty_guide',
            tag: '私人卡组台',
            front: '在硬核实验室整理卡片并标星后，这里会自动按卡组优先级朗读记忆口诀。',
            hint: '支持 0.85x 慢速与反向盲听',
            back: '建议为易混词条添加“助记口诀”，配合息屏电台反复巩固效果更佳。',
          },
        ];
      })(),
    },
  ];
}
