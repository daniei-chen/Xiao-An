import type {
  CustomMemoryCard,
  FsrsCardState,
  MistakeItem,
  ModuleCategory,
  SyncPayload,
} from './types.js';
import { parseBulkMemoryCards } from './v060PersonalMemory.js';

export type ExamPhaseId = 'foundation' | 'speedup' | 'sprint';

export interface ExamPhaseStrategy {
  phase: ExamPhaseId;
  label: string;
  shortLabel: string;
  daysLeft: number | null;
  focusBadge: string;
  summary: string;
  weights: {
    reflex: number;
    rescue: number;
    vocabulary: number;
    shenlun: number;
  };
}

export type CoachRouteHint =
  | 'rescue'
  | 'red_cards'
  | 'auto_drafts'
  | 'verbal_chain'
  | 'data_3step'
  | 'graphic_twin'
  | 'shenlun_translate'
  | 'legal_cards'
  | 'basic_calc';

export interface PrescriptionStep {
  id: string;
  stepOrder: 1 | 2 | 3;
  title: string;
  reason: string;
  estMinutes: number;
  routeHint: CoachRouteHint;
  badge: string;
  filterHint?: 'red_card' | 'uncertain' | 'auto_draft';
}

export interface DailyCoachPrescription {
  strategy: ExamPhaseStrategy;
  redCardCount: number;
  uncertainCount: number;
  desensitizedCount: number;
  dueFsrsCount: number;
  autoDraftCount: number;
  weakestCategory: ModuleCategory | null;
  weakestCategoryLabel: string | null;
  steps: PrescriptionStep[];
}

export interface DraftMemoryCard {
  id: string;
  mistakeId: string;
  front: string;
  back: string;
  tag: string;
  deck: string;
  mnemonic?: string;
  source: string;
  reasonLabel: string;
}

export type MistakeMasteryState =
  | 'desensitized'
  | 'mastered'
  | 'red_card'
  | 'uncertain'
  | 'active';

export interface MistakeReviewOutcome {
  item: MistakeItem;
  state: MistakeMasteryState;
  newlyDesensitized: boolean;
  needsMnemonicLock: boolean;
  streak: number;
  wrongCount: number;
}

export type ExternalNoteFormat = 'auto' | 'fenbi' | 'weread' | 'anki';

export interface ExternalNoteParseResult {
  formatDetected: Exclude<ExternalNoteFormat, 'auto'> | 'bulk';
  cards: CustomMemoryCard[];
  skippedCount: number;
}

const CATEGORY_LABELS: Record<ModuleCategory, string> = {
  basic_calc: '基础速算',
  data_analysis: '资料分析',
  one_table: '一表通算',
  idioms: '言语理解',
  theory: '政治理论',
  shenlun: '申论写作',
  cognitive: '认知训练',
  number_series: '数字推理',
  judgment: '判断推理',
  common_sense: '常识判断',
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseYmdUtcDay(ymd?: string): number | null {
  if (typeof ymd !== 'string') return null;
  const m = ymd.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!Number.isInteger(y) || !Number.isInteger(mo) || !Number.isInteger(d) || mo < 1 || mo > 12 || d < 1 || d > 31) {
    return null;
  }
  const utc = Date.UTC(y, mo - 1, d);
  const dt = new Date(utc);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return utc;
}

/**
 * Compute exam-phase coaching strategy from targetExamDate (`YYYY-MM-DD`).
 */
export function computeExamPhaseStrategy(
  targetExamDate?: string,
  nowMs: number = Date.now()
): ExamPhaseStrategy {
  const targetUtc = parseYmdUtcDay(targetExamDate);
  if (targetUtc === null) {
    return {
      phase: 'speedup',
      label: '专项提速期（未设考期默认）',
      shortLabel: '提速期',
      daysLeft: null,
      focusBadge: '5s 反射 + 错因清零',
      summary: '未设置具体考期，默认按中段提速配比安排：优先 5 秒条件反射与顽固错题复测。',
      weights: { reflex: 0.4, rescue: 0.3, vocabulary: 0.15, shenlun: 0.15 },
    };
  }

  const nowDate = new Date(nowMs);
  const todayUtc = Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), nowDate.getUTCDate());
  const daysLeft = Math.max(0, Math.round((targetUtc - todayUtc) / MS_PER_DAY));

  if (daysLeft > 60) {
    return {
      phase: 'foundation',
      label: `夯实打底期 · 距考 ${daysLeft} 天`,
      shortLabel: `夯实 ${daysLeft}天`,
      daysLeft,
      focusBadge: '词库积淀 + 讲义母题',
      summary: '距考充裕，重点打通十年高频词真题语境、申论采分词转译与资料公式底子。',
      weights: { reflex: 0.2, rescue: 0.2, vocabulary: 0.35, shenlun: 0.25 },
    };
  }

  if (daysLeft > 14) {
    return {
      phase: 'speedup',
      label: `专项提速期 · 距考 ${daysLeft} 天`,
      shortLabel: `提速 ${daysLeft}天`,
      daysLeft,
      focusBadge: '3秒条件反射 + 配速压缩',
      summary: '进入提速窗口，重点训练资料 10 秒三步连环、图推双图分流与高错题脱敏斩杀。',
      weights: { reflex: 0.4, rescue: 0.3, vocabulary: 0.15, shenlun: 0.15 },
    };
  }

  return {
    phase: 'sprint',
    label: daysLeft === 0 ? '临考保命冲刺 · 今日上岸' : `考前保命冲刺 · 距考 ${daysLeft} 天`,
    shortLabel: daysLeft === 0 ? '今日冲刺' : `冲刺 ${daysLeft}天`,
    daysLeft,
    focusBadge: '红牌清零 + 法条数字 + 口袋折页',
    summary: '临考 14 天保命节奏：停止泛刷生题，死磕顽固红牌、FSRS 临界卡、法条数字与申论规范词。',
    weights: { reflex: 0.2, rescue: 0.45, vocabulary: 0.15, shenlun: 0.2 },
  };
}

/**
 * Classify mistake into v0.8.0 mastery lifecycle state.
 */
export function classifyMistakeMasteryState(m: MistakeItem): MistakeMasteryState {
  if (m.mastered) {
    if ((m.desensitizedStreak ?? 0) >= 3 || m.snapshotCompacted) {
      return 'desensitized';
    }
    return 'mastered';
  }
  if ((m.wrongCount ?? 1) >= 3) {
    return 'red_card';
  }
  if (m.uncertain) {
    return 'uncertain';
  }
  return 'active';
}

/**
 * Apply one mistake review result with red-card mnemonic lock (>= 6 chars after >= 3 failures)
 * and 3-pass confident desensitization archiving.
 */
export function applyMistakeReviewOutcome(
  m: MistakeItem,
  correct: boolean,
  uncertain: boolean,
  mnemonic?: string,
  nowMs: number = Date.now()
): MistakeReviewOutcome {
  const cleanedMnemonic = typeof mnemonic === 'string' && mnemonic.trim()
    ? mnemonic.trim().slice(0, 160)
    : m.userMnemonic?.trim();

  const priorWrong = Math.max(1, m.wrongCount ?? 1);
  const nextWrongCount = correct ? priorWrong : priorWrong + 1;
  const hasValidMnemonic = Boolean(cleanedMnemonic && cleanedMnemonic.length >= 6);
  const redCardLocked = nextWrongCount >= 3 && !hasValidMnemonic;

  let nextStreak = m.desensitizedStreak ?? 0;
  let nextMastered = Boolean(m.mastered);
  let newlyDesensitized = false;
  let nextUncertain = Boolean(m.uncertain);

  if (correct && !uncertain) {
    nextUncertain = false;
    nextStreak += 1;
    if (nextStreak >= 3) {
      if (redCardLocked) {
        // Hold mastery until user writes a >= 6 char pitfall mnemonic on red cards.
        nextMastered = false;
      } else {
        if (!nextMastered || (m.desensitizedStreak ?? 0) < 3) {
          newlyDesensitized = true;
        }
        nextMastered = true;
      }
    }
  } else if (correct && uncertain) {
    nextStreak = 0;
    nextMastered = false;
    nextUncertain = true;
  } else {
    nextStreak = 0;
    nextMastered = false;
    nextUncertain = uncertain || false;
  }

  const nextItem: MistakeItem = {
    ...m,
    mastered: nextMastered,
    reviewCount: (m.reviewCount ?? 0) + 1,
    wrongCount: nextWrongCount,
    desensitizedStreak: nextStreak,
    lastRetryAt: nowMs,
    reviewUpdatedAt: nowMs,
    ...(cleanedMnemonic ? { userMnemonic: cleanedMnemonic } : {}),
    ...(nextUncertain ? { uncertain: true } : { uncertain: undefined }),
  };
  if (!nextUncertain) {
    delete nextItem.uncertain;
  }

  return {
    item: nextItem,
    state: classifyMistakeMasteryState(nextItem),
    newlyDesensitized,
    needsMnemonicLock: redCardLocked,
    streak: nextStreak,
    wrongCount: nextWrongCount,
  };
}

function normalizeTextKey(text: string): string {
  return String(text ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function clipStr(text: string, maxLen: number): string {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

/**
 * Automatically extract candidate cloze flashcards from repeated/uncertain unmastered mistakes.
 */
export function generateAutoDraftCardsFromMistakes(
  mistakes: MistakeItem[],
  existingCards: CustomMemoryCard[] = []
): DraftMemoryCard[] {
  const existingSources = new Set(
    existingCards.map((c) => c.source).filter((s): s is string => Boolean(s))
  );
  const existingFronts = new Set(existingCards.map((c) => normalizeTextKey(c.front)));

  const drafts: DraftMemoryCard[] = [];
  for (const m of mistakes) {
    if (m.mastered || m.autoCardDismissed) continue;
    const wrongCount = m.wrongCount ?? 1;
    const reviewCount = m.reviewCount ?? 0;
    const isCandidate = wrongCount >= 2 || Boolean(m.uncertain) || reviewCount >= 2;
    if (!isCandidate) continue;

    const sourceKey = `auto_mistake:${m.id}`;
    if (existingSources.has(sourceKey)) continue;

    const front = clipStr(m.prompt, 150);
    if (!front || existingFronts.has(normalizeTextKey(front))) continue;

    const ansPart = m.expectedAnswer?.trim()
      ? `答案：{{${clipStr(m.expectedAnswer, 60)}}}`
      : '';
    const detailPart = clipStr(m.formula || m.explanation || '', 220);
    const back = [ansPart, detailPart].filter(Boolean).join('\n');
    if (!back) continue;

    const reasonLabel =
      wrongCount >= 3
        ? `错 ${wrongCount} 次顽固红牌`
        : m.uncertain
          ? '标定犹豫待巩固'
          : `复错 ${wrongCount} 次`;

    drafts.push({
      id: `draft_${m.id}`,
      mistakeId: m.id,
      front,
      back,
      tag: CATEGORY_LABELS[m.category] ?? m.subTypeLabel ?? '错题自动成卡',
      deck: '错题自动沉淀',
      ...(m.userMnemonic ? { mnemonic: m.userMnemonic } : {}),
      source: sourceKey,
      reasonLabel,
    });
    existingFronts.add(normalizeTextKey(front));
  }

  return drafts.slice(0, 40);
}

/**
 * Build a 3-step daily coach prescription adapted to exam phase and personal telemetry.
 */
export function buildDailyCoachPrescription(
  data: SyncPayload,
  nowMs: number = Date.now()
): DailyCoachPrescription {
  const strategy = computeExamPhaseStrategy(data.preferences?.targetExamDate, nowMs);
  const mistakes = Array.isArray(data.mistakes) ? data.mistakes : [];
  const fsrsMap: Record<string, FsrsCardState> = data.fsrsStates ?? {};
  const customCards = data.auxiliaryState?.customMemoryCards ?? [];
  const records = Array.isArray(data.records) ? data.records : [];

  let redCardCount = 0;
  let uncertainCount = 0;
  let desensitizedCount = 0;
  for (const m of mistakes) {
    const state = classifyMistakeMasteryState(m);
    if (state === 'desensitized') desensitizedCount++;
    else if (state === 'red_card') redCardCount++;
    else if (state === 'uncertain') uncertainCount++;
  }

  const dueFsrsCount = Object.values(fsrsMap).filter((st) => (st?.dueAt ?? 0) <= nowMs).length;
  const autoDraftCount = generateAutoDraftCardsFromMistakes(mistakes, customCards).length;

  const sevenDaysAgo = nowMs - 7 * MS_PER_DAY;
  const byCat = new Map<ModuleCategory, { correct: number; total: number }>();
  for (const r of records) {
    if ((r.timestamp ?? 0) < sevenDaysAgo) continue;
    const prev = byCat.get(r.category) ?? { correct: 0, total: 0 };
    prev.correct += r.correctCount ?? 0;
    prev.total += r.totalCount ?? 0;
    byCat.set(r.category, prev);
  }

  let weakestCategory: ModuleCategory | null = null;
  let lowestAcc = 1.01;
  for (const [cat, stat] of byCat.entries()) {
    if (stat.total < 3) continue;
    const acc = stat.correct / stat.total;
    if (acc < lowestAcc) {
      lowestAcc = acc;
      weakestCategory = cat;
    }
  }

  const weakLabel = weakestCategory ? CATEGORY_LABELS[weakestCategory] : null;
  const steps: PrescriptionStep[] = [];

  if (redCardCount > 0) {
    steps.push({
      id: 'step_red_cards',
      stepOrder: 1,
      title: `清剿 ${redCardCount} 张顽固红牌错题`,
      reason: '同一坑连错 ≥3 次，写下 6 字以上防坑口诀后做脱敏复测，防止考场再栽。',
      estMinutes: Math.min(8, Math.max(3, redCardCount * 2)),
      routeHint: 'red_cards',
      badge: '高危红牌',
      filterHint: 'red_card',
    });
  } else if (dueFsrsCount > 0 || uncertainCount > 0) {
    steps.push({
      id: 'step_rescue',
      stepOrder: 1,
      title:
        dueFsrsCount > 0
          ? `FSRS 临界抢救 ${dueFsrsCount} 项`
          : `复测 ${uncertainCount} 题犹豫蒙对项`,
      reason: '趁记忆曲线尚未跌破临界点，先用 3 分钟完成一次自信脱敏确认。',
      estMinutes: 4,
      routeHint: dueFsrsCount > 0 ? 'rescue' : 'red_cards',
      badge: dueFsrsCount > 0 ? '黄金抢救' : '伪掌握排雷',
      filterHint: dueFsrsCount > 0 ? undefined : 'uncertain',
    });
  } else if (autoDraftCount > 0) {
    steps.push({
      id: 'step_auto_draft',
      stepOrder: 1,
      title: `收编 ${autoDraftCount} 张错题草稿卡`,
      reason: '把多次写错/犹豫题一键收进个人记忆 OS，睡前直接听背与打印折页。',
      estMinutes: 3,
      routeHint: 'auto_drafts',
      badge: '资产沉淀',
      filterHint: 'auto_draft',
    });
  } else {
    steps.push({
      id: 'step_warm_reflex',
      stepOrder: 1,
      title: strategy.phase === 'sprint' ? '高频法条数字 & 口诀速扫' : '资料 10 秒三步连环热身',
      reason: strategy.phase === 'sprint' ? '临考先稳住确定性分值，3 分钟激活数字记忆。' : '先不动笔只判题型、列式与估算口诀，拉起做题手感。',
      estMinutes: 3,
      routeHint: strategy.phase === 'sprint' ? 'legal_cards' : 'data_3step',
      badge: strategy.phase === 'sprint' ? '稳分必拿' : '手感开机',
    });
  }

  if (strategy.phase === 'foundation') {
    steps.push(
      {
        id: 'step_foundation_verbal',
        stepOrder: 2,
        title: '十年真题·一词多题对比串刷',
        reason: '夯实期优先把高频易混词放在 3–5 套真实省考/国考语境里对比吃透。',
        estMinutes: 5,
        routeHint: 'verbal_chain',
        badge: '十年语料',
      },
      {
        id: 'step_foundation_shenlun',
        stepOrder: 3,
        title: '申论微段落划词→规范词转译',
        reason: '练基层现象词到公文规范表达的瞬时映射，积攒 1 组 30 字采分句式。',
        estMinutes: 5,
        routeHint: 'shenlun_translate',
        badge: '采分提升',
      }
    );
  } else if (strategy.phase === 'speedup') {
    const secondRoute: CoachRouteHint =
      weakestCategory === 'judgment'
        ? 'graphic_twin'
        : weakestCategory === 'idioms'
          ? 'verbal_chain'
          : weakestCategory === 'shenlun'
            ? 'shenlun_translate'
            : 'data_3step';
    const secondTitle =
      secondRoute === 'graphic_twin'
        ? '判断图推·易混特征图双图分流'
        : secondRoute === 'verbal_chain'
          ? '言语·一词多题真题语境串刷'
          : secondRoute === 'shenlun_translate'
            ? '申论·微段落划词规范转译'
            : '资料 10 秒三步连环（不动笔）';
    steps.push(
      {
        id: 'step_speedup_weak',
        stepOrder: 2,
        title: secondTitle,
        reason: weakLabel ? `近 7 天「${weakLabel}」正确率偏低，定向用高阶微练压缩反应时。` : '提速期重点用 10 秒拆解链条压缩单题耗时。',
        estMinutes: 5,
        routeHint: secondRoute,
        badge: weakLabel ? `补强 ${weakLabel}` : '3秒提速',
      },
      {
        id: 'step_speedup_graphic',
        stepOrder: 3,
        title: secondRoute === 'graphic_twin' ? '资料 10 秒三步连环（不动笔）' : '图推易混特征双图 3 秒分流',
        reason: '专门治“长得像却走错规律”与“列对式子算慢”的两大高频失分点。',
        estMinutes: 4,
        routeHint: secondRoute === 'graphic_twin' ? 'data_3step' : 'graphic_twin',
        badge: '分流杀招',
      }
    );
  } else {
    steps.push(
      {
        id: 'step_sprint_legal',
        stepOrder: 2,
        title: '高频法条数字 & 公文模板快判',
        reason: '冲刺期不抠偏难怪，稳稳锁定行政法/刑法时间线、比例与公文格式分。',
        estMinutes: 4,
        routeHint: 'legal_cards',
        badge: '保命稳分',
      },
      {
        id: 'step_sprint_shenlun',
        stepOrder: 3,
        title: '申论高频规范词瞬时转译 5 题',
        reason: '保持最后手感，把材料口语现象稳稳翻译成考场规范得分词。',
        estMinutes: 4,
        routeHint: 'shenlun_translate',
        badge: '临考保持',
      }
    );
  }

  return {
    strategy,
    redCardCount,
    uncertainCount,
    desensitizedCount,
    dueFsrsCount,
    autoDraftCount,
    weakestCategory,
    weakestCategoryLabel: weakLabel,
    steps,
  };
}

function stripSimpleHtml(input: string): string {
  return String(input ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/\r\n?/g, '\n')
    .trim();
}

function stableExternalId(prefix: string, front: string, back: string, idx: number, nowMs: number): string {
  let h = 2166136261;
  const seed = `${prefix}\u0000${front}\u0000${back}`;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${prefix}_${(h >>> 0).toString(36)}_${nowMs.toString(36)}_${idx}`;
}

function parseFenbiBlocks(text: string, nowMs: number): CustomMemoryCard[] {
  const normalized = stripSimpleHtml(text);
  const rawBlocks = normalized
    .split(/\n{2,}|(?=【(?:题目|题干)】)/)
    .map((b) => b.trim())
    .filter(Boolean);

  const cards: CustomMemoryCard[] = [];
  for (let i = 0; i < rawBlocks.length; i++) {
    const block = rawBlocks[i];
    const ansMatch = block.match(/(?:【(?:参考)?答案】|参考答案[:：]|正确答案[:：]|答案[:：])\s*([^\n]+)/);
    const expMatch = block.match(/(?:【解析】|解析[:：])\s*([\s\S]+)$/);
    if (!ansMatch && !expMatch) continue;

    let stem = block
      .replace(/^【(?:题目|题干)】\s*/, '')
      .replace(/(?:【(?:参考)?答案】|参考答案[:：]|正确答案[:：]|答案[:：])[\s\S]*$/, '')
      .replace(/(?:【解析】|解析[:：])[\s\S]*$/, '')
      .trim();
    if (!stem && expMatch) {
      stem = expMatch[1].split('\n')[0].trim();
    }
    if (!stem) continue;

    const ansText = ansMatch ? ansMatch[1].trim() : '';
    const expText = expMatch ? expMatch[1].trim() : '';
    const back = [ansText ? `答案：{{${ansText}}}` : '', expText].filter(Boolean).join('\n').slice(0, 600);
    if (!back) continue;

    cards.push({
      id: stableExternalId('fenbi', stem, back, i, nowMs),
      front: clipStr(stem, 200),
      back,
      tag: '粉笔错题本',
      deck: '粉笔错题沉淀',
      source: 'fenbi_paste',
      createdAt: nowMs,
      updatedAt: nowMs,
    });
  }
  return cards;
}

function parseWeReadNotes(text: string, nowMs: number): CustomMemoryCard[] {
  const normalized = stripSimpleHtml(text);
  const segments = normalized
    .split(/\n(?=[◆•📌>]{1,2}\s*)/)
    .map((s) => s.trim())
    .filter(Boolean);

  const cards: CustomMemoryCard[] = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i].replace(/^[◆•📌>]+\s*/, '').trim();
    if (!seg) continue;

    const lines = seg
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !/^来自微信读书/.test(l) && !/^--\s*微信读书/.test(l));
    if (lines.length === 0) continue;

    const ideaIdx = lines.findIndex((l) => /^(?:想法|点评|批注|注)[:：]/.test(l));
    let front = '';
    let back = '';
    if (ideaIdx > 0) {
      front = lines.slice(0, ideaIdx).join(' ').trim();
      back = lines
        .slice(ideaIdx)
        .join('\n')
        .replace(/^(?:想法|点评|批注|注)[:：]\s*/, '')
        .trim();
    } else if (lines.length >= 2) {
      front = lines[0];
      back = lines.slice(1).join('\n');
    } else if (lines[0].includes('——')) {
      const [l, r] = lines[0].split('——');
      front = l.trim();
      back = `{{${r.trim()}}}`;
    } else {
      front = clipStr(lines[0], 140);
      back = `重点记忆：{{${clipStr(lines[0], 200)}}}`;
    }
    if (!front || !back) continue;
    cards.push({
      id: stableExternalId('weread', front, back, i, nowMs),
      front: clipStr(front, 200),
      back: clipStr(back, 560),
      tag: '微信读书笔记',
      deck: '读书笔记库',
      source: 'weread_paste',
      createdAt: nowMs,
      updatedAt: nowMs,
    });
  }
  return cards;
}

function parseAnkiTsv(text: string, nowMs: number): { cards: CustomMemoryCard[]; skipped: number } {
  const lines = String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

  const cards: CustomMemoryCard[] = [];
  let skipped = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.includes('\t')) {
      skipped++;
      continue;
    }
    const cols = line.split('\t').map((c) => stripSimpleHtml(c));
    const front = cols[0]?.trim() ?? '';
    const back = cols[1]?.trim() ?? '';
    const tag = cols[2]?.trim() || 'Anki 导入';
    if (!front || !back) {
      skipped++;
      continue;
    }
    cards.push({
      id: stableExternalId('anki', front, back, i, nowMs),
      front: clipStr(front, 200),
      back: clipStr(back, 560),
      tag: clipStr(tag, 32),
      deck: 'Anki 迁移卡组',
      source: 'anki_tsv',
      createdAt: nowMs,
      updatedAt: nowMs,
    });
  }
  return { cards, skipped };
}

/**
 * Pure local parser for external study notes (Fenbi mistake exports, WeRead highlights,
 * Anki tab-separated notes, or auto fallback to Markdown/CSV bulk parser).
 */
export function parseExternalStudyNotes(
  rawText: string,
  formatHint: ExternalNoteFormat = 'auto',
  nowMs: number = Date.now()
): ExternalNoteParseResult {
  const source = String(rawText ?? '').trim();
  if (!source) {
    return { formatDetected: 'bulk', cards: [], skippedCount: 0 };
  }

  let format = formatHint;
  if (format === 'auto') {
    if (/(?:【(?:题目|题干|答案|参考答案|解析)】|(?:正确答案|答案)[:：])/.test(source)) {
      format = 'fenbi';
    } else if (/^[◆📌]|(?:^|\n)◆\s/m.test(source) || /(?:想法|批注|点评)[:：]/.test(source)) {
      format = 'weread';
    } else if (source.split('\n').some((l) => !l.trim().startsWith('#') && l.includes('\t'))) {
      format = 'anki';
    }
  }

  if (format === 'fenbi') {
    const cards = parseFenbiBlocks(source, nowMs);
    if (cards.length > 0) {
      return { formatDetected: 'fenbi', cards, skippedCount: 0 };
    }
  }
  if (format === 'weread') {
    const cards = parseWeReadNotes(source, nowMs);
    if (cards.length > 0) {
      return { formatDetected: 'weread', cards, skippedCount: 0 };
    }
  }
  if (format === 'anki') {
    const { cards, skipped } = parseAnkiTsv(source, nowMs);
    if (cards.length > 0) {
      return { formatDetected: 'anki', cards, skippedCount: skipped };
    }
  }

  const bulkCards = parseBulkMemoryCards(source, '自建笔记', nowMs);
  return {
    formatDetected: 'bulk',
    cards: bulkCards,
    skippedCount: 0,
  };
}
