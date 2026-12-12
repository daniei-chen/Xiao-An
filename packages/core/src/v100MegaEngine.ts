import { computeFsrsRetrievability } from './fsrs.js';
import { scheduleFsrsCardPro } from './fsrsPro.js';
import type {
  CustomMemoryCard,
  FsrsCardState,
  FsrsRating,
  MistakeItem,
  ModuleCategory,
} from './types.js';

const DAY_MS = 86_400_000;

export interface FsrsRatingPreviewItem {
  rating: FsrsRating;
  label: string;
  intervalDays: number;
  intervalLabel: string;
  dueAt: number;
}

export interface DeckHealthStat {
  deckName: string;
  totalCount: number;
  dueCount: number;
  learningCount: number;
  solidCount: number;
  starredCount: number;
  healthPct: number;
  dueCardIds: string[];
}

export interface DuplicateMemoryCardGroup {
  normalizedFront: string;
  primary: CustomMemoryCard;
  duplicates: CustomMemoryCard[];
}

export interface CardSelfQuizItem {
  id: string;
  cardId: string;
  deck: string;
  tag: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface CauseTagSniperStat {
  tag: string;
  count: number;
  pct: number;
  topCategory: ModuleCategory;
  mistakeIds: string[];
}

export interface SevenDayFsrsLoadDay {
  dayOffset: number;
  dateLabel: string;
  dueCount: number;
  isToday: boolean;
  isTomorrow: boolean;
}

export interface SevenDayFsrsLoadReport {
  days: SevenDayFsrsLoadDay[];
  peakDayOffset: number;
  peakCount: number;
  tomorrowDueCardIds: string[];
}

function deterministicHash(seedStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function cleanCardClozeText(raw: string): string {
  return String(raw ?? '')
    .replace(/\{\{([^{}\n]+)\}\}/g, '【___】')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/==([^=\n]+)==/g, '$1')
    .trim();
}

function summarizeCardBack(raw: string): string {
  const cleaned = String(raw ?? '')
    .replace(/\{\{([^{}\n]+)\}\}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > 72 ? `${cleaned.slice(0, 71)}…` : cleaned;
}

function normalizeCardFrontKey(front: string): string {
  return String(front ?? '')
    .replace(/\{\{|\}\}|\*\*|==/g, '')
    .replace(/[\s，。、；：！？“”"'‘’（）()【】\[\]《》·\-—_,.!?;:]/g, '')
    .toLowerCase()
    .trim();
}

const RATING_LABELS: Record<FsrsRating, string> = {
  1: '重来',
  2: '困难',
  3: '良好',
  4: '简单',
};

/**
 * 预览 FSRS 4 档评分（重来 / 困难 / 良好 / 简单）的下一次复习间隔与人类可读标签。
 */
export function previewFsrsFourRatings(
  currentState: FsrsCardState | null | undefined,
  desiredRetention = 0.9,
  nowMs = Date.now()
): FsrsRatingPreviewItem[] {
  const ratings: FsrsRating[] = [1, 2, 3, 4];
  return ratings.map((rating) => {
    const next = scheduleFsrsCardPro(currentState, rating, nowMs, currentState?.cardId ?? 'card', desiredRetention);
    const diffMs = Math.max(600_000, next.dueAt - nowMs);
    const intervalDays = Math.round((diffMs / DAY_MS) * 10) / 10;
    const intervalLabel =
      diffMs < DAY_MS
        ? `${Math.max(10, Math.round(diffMs / 60_000))}分`
        : intervalDays <= 1
          ? '1天'
          : `${Math.round(intervalDays)}天`;
    return {
      rating,
      label: RATING_LABELS[rating],
      intervalDays,
      intervalLabel,
      dueAt: next.dueAt,
    };
  });
}

/**
 * 统计私人记忆卡库各卡组的健康度（待抢救 / 巩固中 / 已牢固）。
 */
export function computeDeckHealthSummary(
  cards: CustomMemoryCard[],
  fsrsStates: Record<string, FsrsCardState> = {},
  nowMs = Date.now()
): DeckHealthStat[] {
  if (!Array.isArray(cards) || cards.length === 0) return [];
  const groups = new Map<string, CustomMemoryCard[]>();
  for (const card of cards) {
    const deckName = (card.deck || '').trim() || '默认卡组';
    const arr = groups.get(deckName) ?? [];
    arr.push(card);
    groups.set(deckName, arr);
  }

  const stats: DeckHealthStat[] = [];
  for (const [deckName, list] of groups.entries()) {
    let dueCount = 0;
    let learningCount = 0;
    let solidCount = 0;
    let starredCount = 0;
    const dueCardIds: string[] = [];

    for (const card of list) {
      if (card.starred) starredCount += 1;
      const fs =
        fsrsStates[`custom_card:${card.id}`] ??
        fsrsStates[`cmem:${card.id}`] ??
        fsrsStates[`custom_memory_card:${card.id}`];
      if (!fs) {
        dueCount += 1;
        dueCardIds.push(card.id);
        continue;
      }
      const r = computeFsrsRetrievability((nowMs - fs.lastReviewAt) / DAY_MS, fs.stability);
      if (fs.dueAt <= nowMs || r < 0.85) {
        dueCount += 1;
        dueCardIds.push(card.id);
      } else if (fs.stability >= 7) {
        solidCount += 1;
      } else {
        learningCount += 1;
      }
    }

    const totalCount = list.length;
    const scoreSum = solidCount * 100 + learningCount * 65;
    const healthPct = totalCount > 0 ? Math.min(100, Math.round(scoreSum / totalCount)) : 0;

    stats.push({
      deckName,
      totalCount,
      dueCount,
      learningCount,
      solidCount,
      starredCount,
      healthPct,
      dueCardIds,
    });
  }

  return stats.sort((a, b) => b.dueCount - a.dueCount || b.totalCount - a.totalCount || a.deckName.localeCompare(b.deckName));
}

/**
 * 检索私人卡库中正面文本归一化后重复的卡片分组。
 */
export function findDuplicateMemoryCardGroups(cards: CustomMemoryCard[]): DuplicateMemoryCardGroup[] {
  if (!Array.isArray(cards) || cards.length < 2) return [];
  const buckets = new Map<string, { rawFront: string; items: CustomMemoryCard[] }>();

  for (const card of cards) {
    const norm = normalizeCardFrontKey(card.front);
    if (!norm) continue;
    const existing = buckets.get(norm);
    if (existing) {
      existing.items.push(card);
    } else {
      buckets.set(norm, { rawFront: card.front, items: [card] });
    }
  }

  const out: DuplicateMemoryCardGroup[] = [];
  for (const [norm, bucket] of buckets.entries()) {
    if (bucket.items.length < 2) continue;
    const sorted = [...bucket.items].sort(
      (a, b) =>
        (b.back.length - a.back.length) ||
        (b.updatedAt ?? b.createdAt ?? 0) - (a.updatedAt ?? a.createdAt ?? 0)
    );
    out.push({
      normalizedFront: sorted[0]?.front || bucket.rawFront || norm,
      primary: sorted[0],
      duplicates: sorted.slice(1),
    });
  }
  return out;
}

/**
 * 合并重复私人卡片：保留较完整内容、合并星标与助记口诀，并更新 timestamp。
 */
export function mergeDuplicateMemoryCards(cards: CustomMemoryCard[]): {
  cards: CustomMemoryCard[];
  mergedCount: number;
} {
  if (!Array.isArray(cards) || cards.length === 0) {
    return { cards: [], mergedCount: 0 };
  }
  const buckets = new Map<string, CustomMemoryCard[]>();
  const orderKeys: string[] = [];

  for (const card of cards) {
    const norm = normalizeCardFrontKey(card.front) || `id:${card.id}`;
    const existing = buckets.get(norm);
    if (existing) {
      existing.push(card);
    } else {
      buckets.set(norm, [card]);
      orderKeys.push(norm);
    }
  }

  const result: CustomMemoryCard[] = [];
  let mergedCount = 0;

  for (const key of orderKeys) {
    const group = buckets.get(key)!;
    if (group.length === 1) {
      result.push(group[0]);
      continue;
    }
    const sorted = [...group].sort(
      (a, b) =>
        (b.back.length - a.back.length) ||
        (b.updatedAt ?? b.createdAt ?? 0) - (a.updatedAt ?? a.createdAt ?? 0)
    );
    const base = sorted[0];
    const anyStarred = group.some((c) => Boolean(c.starred));
    const bestMnemonic =
      group
        .map((c) => (c.mnemonic || '').trim())
        .filter(Boolean)
        .sort((a, b) => b.length - a.length)[0] || undefined;
    const bestDeck =
      group
        .map((c) => (c.deck || '').trim())
        .filter(Boolean)[0] || undefined;
    const maxUpdatedAt = Math.max(...group.map((c) => c.updatedAt ?? c.createdAt ?? 0));
    mergedCount += group.length - 1;
    result.push({
      ...base,
      ...(anyStarred ? { starred: true } : {}),
      ...(bestMnemonic ? { mnemonic: bestMnemonic } : {}),
      ...(bestDeck ? { deck: bestDeck } : {}),
      updatedAt: Math.max(base.updatedAt ?? 0, maxUpdatedAt),
    });
  }

  return { cards: result, mergedCount };
}

/**
 * 将用户的私人记忆卡组转为 4 选 1 主动检索自测题。
 * 若不同背面的卡片不足 4 张，返回空数组（绝不编造虚假选项）。
 */
export function buildCardSelfQuizBatch(
  cards: CustomMemoryCard[],
  opts: { deck?: string; limit?: number; seed?: number } = {}
): CardSelfQuizItem[] {
  const limit = opts.limit ?? 10;
  if (!Number.isInteger(limit) || limit < 0) {
    throw new Error(`buildCardSelfQuizBatch: limit 必须是 >= 0 的整数，收到 ${String(limit)}`);
  }
  if (limit === 0 || !Array.isArray(cards) || cards.length < 4) return [];

  const targetPool = opts.deck
    ? cards.filter((c) => ((c.deck || '').trim() || '默认卡组') === opts.deck)
    : cards;

  // Deduplicate distinct answer summaries globally so distractors never equal answer
  const allSummaries = Array.from(
    new Map(
      cards
        .map((c) => [summarizeCardBack(c.back), c] as const)
        .filter(([sum]) => sum.length > 0)
    ).entries()
  );
  if (allSummaries.length < 4) return [];

  const seed = opts.seed ?? 1;
  const rankedPool = [...targetPool]
    .filter((c) => summarizeCardBack(c.back).length > 0 && cleanCardClozeText(c.front).length > 0)
    .sort((a, b) => deterministicHash(`${seed}:${a.id}`) - deterministicHash(`${seed}:${b.id}`));

  const items: CardSelfQuizItem[] = [];
  for (const card of rankedPool) {
    if (items.length >= limit) break;
    const answerText = summarizeCardBack(card.back);
    const distractors = allSummaries
      .filter(([sum]) => sum !== answerText)
      .sort(([sa, ca], [sb, cb]) => {
        const sameDeckA = (ca.deck || '') === (card.deck || '') ? 0 : 1;
        const sameDeckB = (cb.deck || '') === (card.deck || '') ? 0 : 1;
        if (sameDeckA !== sameDeckB) return sameDeckA - sameDeckB;
        return deterministicHash(`${seed}:${card.id}:${sa}`) - deterministicHash(`${seed}:${card.id}:${sb}`);
      })
      .slice(0, 3)
      .map(([sum]) => sum);

    if (distractors.length < 3) continue;

    const rawOptions = [answerText, ...distractors];
    const order = rawOptions
      .map((opt, idx) => ({
        opt,
        isCorrect: idx === 0,
        key: deterministicHash(`${seed}:opt:${card.id}:${idx}:${opt}`),
      }))
      .sort((a, b) => a.key - b.key);

    const answerIndex = order.findIndex((o) => o.isCorrect);
    items.push({
      id: `csq_${card.id}_${seed}`,
      cardId: card.id,
      deck: (card.deck || '').trim() || '默认卡组',
      tag: card.tag || '自建笔记',
      prompt: cleanCardClozeText(card.front),
      options: order.map((o) => o.opt),
      answerIndex,
      explanation: `${card.back}${card.mnemonic ? `\n口诀：${card.mnemonic}` : ''}`,
    });
  }

  return items;
}

/**
 * 统计未掌握错题的错因 Top 6 分布，供错因靶向歼灭雷达使用。
 */
export function computeCauseTagSniperStats(mistakes: MistakeItem[]): CauseTagSniperStat[] {
  const active = (mistakes ?? []).filter((m) => !m.mastered && typeof m.causeTag === 'string' && m.causeTag.trim());
  if (active.length === 0) return [];

  const buckets = new Map<string, MistakeItem[]>();
  for (const m of active) {
    const tag = String(m.causeTag).trim();
    const arr = buckets.get(tag) ?? [];
    arr.push(m);
    buckets.set(tag, arr);
  }

  const totalTagged = active.length;
  const stats: CauseTagSniperStat[] = [];
  for (const [tag, list] of buckets.entries()) {
    const catCount = new Map<ModuleCategory, number>();
    for (const item of list) {
      catCount.set(item.category, (catCount.get(item.category) ?? 0) + 1);
    }
    const topCategory =
      Array.from(catCount.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? list[0].category;

    stats.push({
      tag,
      count: list.length,
      pct: Math.round((list.length / totalTagged) * 100),
      topCategory,
      mistakeIds: list.map((m) => m.id),
    });
  }

  return stats.sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag)).slice(0, 6);
}

/**
 * 计算未来 7 天（今天 + 后 6 天）的 FSRS 到期负荷柱状分布，并提取明日可提前抢跑卡列表。
 */
export function computeSevenDayFsrsLoad(
  fsrsStates: Record<string, FsrsCardState> = {},
  nowMs = Date.now()
): SevenDayFsrsLoadReport {
  const d = new Date(nowMs);
  const startOfToday = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const counts = [0, 0, 0, 0, 0, 0, 0];
  const tomorrowDueCardIds: string[] = [];

  for (const [cardId, state] of Object.entries(fsrsStates)) {
    if (!state || typeof state.dueAt !== 'number' || !Number.isFinite(state.dueAt)) continue;
    const offset = Math.floor((state.dueAt - startOfToday) / DAY_MS);
    if (offset <= 0) {
      counts[0] += 1;
    } else if (offset < 7) {
      counts[offset] += 1;
      if (offset === 1) {
        tomorrowDueCardIds.push(cardId);
      }
    }
  }

  const days: SevenDayFsrsLoadDay[] = counts.map((dueCount, dayOffset) => {
    const dt = new Date(startOfToday + dayOffset * DAY_MS);
    const dateLabel =
      dayOffset === 0
        ? '今天'
        : dayOffset === 1
          ? '明天'
          : `${dt.getMonth() + 1}/${dt.getDate()}`;
    return {
      dayOffset,
      dateLabel,
      dueCount,
      isToday: dayOffset === 0,
      isTomorrow: dayOffset === 1,
    };
  });

  let peakDayOffset = 0;
  let peakCount = counts[0];
  for (let i = 1; i < counts.length; i++) {
    if (counts[i] > peakCount) {
      peakCount = counts[i];
      peakDayOffset = i;
    }
  }

  return {
    days,
    peakDayOffset,
    peakCount,
    tomorrowDueCardIds,
  };
}
