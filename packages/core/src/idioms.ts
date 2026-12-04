import { shuffleArray } from './cognitive.js';
import { IDIOM_GROUPS, IDIOM_LIBRARY, IdiomGroupMeta } from './idiomData.js';
import { IdiomEntry, IdiomMemoryState } from './types.js';

export { IDIOM_GROUPS, IDIOM_LIBRARY };
export type { IdiomGroupMeta };

export type IdiomReviewOutcome = 'correct' | 'hint_correct' | 'fuzzy' | 'wrong' | 'slash';

export interface IdiomQuizOption {
  idiom: IdiomEntry;
  isCorrect: boolean;
}

export interface IdiomQuizQuestion {
  target: IdiomEntry;
  clueText: string;
  options: IdiomQuizOption[];
  siblings: IdiomEntry[];
}

export interface IdiomRankInfo {
  title: string;
  badge: string;
  minXp: number;
  nextXp: number | null;
  progressPct: number;
}

export interface IdiomSummaryStats {
  totalCount: number;
  learnedCount: number;
  dueCount: number;
  weakCount: number;
  masteredCount: number;
  slashedCount: number;
  todayReviewedCount: number;
  xp: number;
  bestStreak: number;
  rank: IdiomRankInfo;
}

const HOUR_MS = 3600_000;
const DAY_MS = 24 * HOUR_MS;

/** Ebbinghaus spaced repetition intervals by mastery level (1..5). */
const LEVEL_INTERVAL_MS: Record<number, number> = {
  0: 0,
  1: 12 * HOUR_MS,
  2: 1 * DAY_MS,
  3: 3 * DAY_MS,
  4: 7 * DAY_MS,
  5: 21 * DAY_MS,
};

const VERBAL_RANKS = [
  { title: '言语萌新', badge: '🌱', minXp: 0 },
  { title: '语感学徒', badge: '📖', minXp: 60 },
  { title: '词海拾贝', badge: '✨', minXp: 180 },
  { title: '辨析达人', badge: '🎯', minXp: 420 },
  { title: '逻辑鬼才', badge: '⚡', minXp: 850 },
  { title: '妙笔生花', badge: '🔥', minXp: 1500 },
  { title: '言语状元', badge: '👑', minXp: 2600 },
];

export function computeVerbalRank(xp: number): IdiomRankInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  let curIdx = 0;
  for (let i = 0; i < VERBAL_RANKS.length; i++) {
    if (safeXp >= VERBAL_RANKS[i].minXp) curIdx = i;
  }
  const cur = VERBAL_RANKS[curIdx];
  const next = VERBAL_RANKS[curIdx + 1] ?? null;
  const progressPct = next
    ? Math.min(100, Math.round(((safeXp - cur.minXp) / Math.max(1, next.minXp - cur.minXp)) * 100))
    : 100;
  return {
    title: cur.title,
    badge: cur.badge,
    minXp: cur.minXp,
    nextXp: next ? next.minXp : null,
    progressPct,
  };
}

export function getAllIdioms(customIdioms?: IdiomEntry[]): IdiomEntry[] {
  if (!customIdioms || customIdioms.length === 0) return IDIOM_LIBRARY;
  return [...customIdioms, ...IDIOM_LIBRARY];
}

export function getIdiomById(id: string, customIdioms?: IdiomEntry[]): IdiomEntry | undefined {
  return customIdioms?.find((e) => e.id === id) ?? IDIOM_LIBRARY.find((e) => e.id === id);
}

export function getIdiomsByGroup(groupIndex: number): IdiomEntry[] {
  return IDIOM_LIBRARY.filter(
    (e) => e.groupIndex === groupIndex || (e.extraGroups?.includes(groupIndex) ?? false)
  );
}

/** Get close sibling idioms from the same subGroup or group for side-by-side discrimination. */
export function getSiblingIdioms(
  target: IdiomEntry,
  maxCount = 5,
  customIdioms?: IdiomEntry[]
): IdiomEntry[] {
  if (target.isCustom) {
    const others = (customIdioms ?? []).filter((e) => e.id !== target.id);
    return others.slice(0, maxCount);
  }
  const sameSub = IDIOM_LIBRARY.filter(
    (e) => e.id !== target.id && e.groupIndex === target.groupIndex && e.subGroup === target.subGroup
  );
  const sameGroup = IDIOM_LIBRARY.filter(
    (e) =>
      e.id !== target.id &&
      e.groupIndex === target.groupIndex &&
      e.subGroup !== target.subGroup
  );
  return [...sameSub, ...sameGroup].slice(0, maxCount);
}

/**
 * Baicizhan-style SRS memory state transition:
 * - Remembered words advance along Ebbinghaus curve (12h -> 1d -> 3d -> 7d -> 21d), NEVER permanently ignored unless slashed.
 * - Missed words drop to Lv1 with 10-min due window and should also be requeued inside the active study round.
 * - Tracks factual recall breakdown (independent quiz correct vs hint-assisted vs flashcard self-rating).
 */
export function recordIdiomReview(
  prev: IdiomMemoryState | undefined,
  idiomId: string,
  outcome: IdiomReviewOutcome,
  nowMs = Date.now(),
  sourceMode: 'quiz' | 'cards' = 'quiz'
): { nextState: IdiomMemoryState; xpDelta: number; shouldRequeue: boolean } {
  const cur: IdiomMemoryState = prev ?? {
    idiomId,
    level: 0,
    nextReviewAt: 0,
    seenCount: 0,
    correctCount: 0,
    wrongCount: 0,
    streak: 0,
    lastSeenAt: 0,
    slashed: false,
    independentCorrectCount: 0,
    hintCorrectCount: 0,
    selfRatedCount: 0,
  };

  if (outcome === 'wrong') {
    return {
      nextState: {
        ...cur,
        level: 1,
        nextReviewAt: nowMs + 10 * 60_000,
        seenCount: cur.seenCount + 1,
        wrongCount: cur.wrongCount + 1,
        streak: 0,
        lastSeenAt: nowMs,
        slashed: false,
      },
      xpDelta: 2,
      shouldRequeue: true,
    };
  }

  if (outcome === 'fuzzy' || outcome === 'hint_correct') {
    const nextLv = Math.max(1, Math.min(cur.level || 1, 2));
    return {
      nextState: {
        ...cur,
        level: nextLv,
        nextReviewAt: nowMs + 12 * HOUR_MS,
        seenCount: cur.seenCount + 1,
        correctCount: cur.correctCount + (outcome === 'hint_correct' ? 1 : 0),
        wrongCount: cur.wrongCount + (outcome === 'fuzzy' ? 1 : 0),
        hintCorrectCount:
          (cur.hintCorrectCount ?? 0) + (outcome === 'hint_correct' ? 1 : 0),
        streak: 0,
        lastSeenAt: nowMs,
        slashed: false,
      },
      xpDelta: 5,
      shouldRequeue: outcome === 'fuzzy',
    };
  }

  if (outcome === 'slash') {
    return {
      nextState: {
        ...cur,
        level: 5,
        nextReviewAt: nowMs + 45 * DAY_MS,
        seenCount: cur.seenCount + 1,
        correctCount: cur.correctCount + 1,
        selfRatedCount: (cur.selfRatedCount ?? 0) + 1,
        streak: cur.streak + 1,
        lastSeenAt: nowMs,
        slashed: true,
      },
      xpDelta: 12,
      shouldRequeue: false,
    };
  }

  // 'correct'
  const nextLevel = Math.min(5, Math.max(1, cur.level + 1));
  const interval = LEVEL_INTERVAL_MS[nextLevel] ?? 21 * DAY_MS;
  return {
    nextState: {
      ...cur,
      level: nextLevel,
      nextReviewAt: nowMs + interval,
      seenCount: cur.seenCount + 1,
      correctCount: cur.correctCount + 1,
      independentCorrectCount:
        (cur.independentCorrectCount ?? 0) + (sourceMode === 'quiz' ? 1 : 0),
      selfRatedCount:
        (cur.selfRatedCount ?? 0) + (sourceMode === 'cards' ? 1 : 0),
      streak: cur.streak + 1,
      lastSeenAt: nowMs,
      slashed: cur.slashed && nextLevel >= 5,
    },
    xpDelta: 10,
    shouldRequeue: false,
  };
}

export function isIdiomDue(state: IdiomMemoryState | undefined, nowMs = Date.now()): boolean {
  if (!state || state.seenCount === 0) return false;
  if (state.slashed) return false;
  return state.nextReviewAt <= nowMs;
}

export function isIdiomWeak(state: IdiomMemoryState | undefined): boolean {
  if (!state || state.seenCount === 0) return false;
  if (state.slashed) return false;
  return state.wrongCount > 0 && (state.level <= 2 || state.wrongCount >= state.correctCount);
}

export function computeIdiomSummary(
  progress: Record<string, IdiomMemoryState> | undefined,
  xp = 0,
  bestStreak = 0,
  nowMs = Date.now(),
  customIdioms?: IdiomEntry[]
): IdiomSummaryStats {
  const map = progress ?? {};
  const all = getAllIdioms(customIdioms);
  const todayStart = new Date(nowMs);
  todayStart.setHours(0, 0, 0, 0);
  const todayTs = todayStart.getTime();

  let learnedCount = 0;
  let dueCount = 0;
  let weakCount = 0;
  let masteredCount = 0;
  let slashedCount = 0;
  let todayReviewedCount = 0;

  for (const item of all) {
    const st = map[item.id];
    if (!st || st.seenCount === 0) continue;
    learnedCount++;
    if (st.lastSeenAt >= todayTs) todayReviewedCount++;
    if (st.slashed) slashedCount++;
    if (st.slashed || st.level >= 4) masteredCount++;
    if (isIdiomDue(st, nowMs)) dueCount++;
    if (isIdiomWeak(st)) weakCount++;
  }

  return {
    totalCount: all.length,
    learnedCount,
    dueCount,
    weakCount,
    masteredCount,
    slashedCount,
    todayReviewedCount,
    xp,
    bestStreak,
    rank: computeVerbalRank(xp),
  };
}

export type StudyQueueScope = 'smart' | 'due' | 'weak' | 'new' | 'group' | 'custom';

/**
 * Build a balanced Baicizhan-style study queue:
 * - Never ignores mastered words forever: Ebbinghaus due words always return first.
 * - Prioritizes user custom words, high-error weak idioms & overdue reviews before introducing new idioms.
 * - Even after seeing every word, recycles weakest / oldest-reviewed idioms so learning never dead-ends.
 */
export function buildIdiomStudyQueue(
  progress: Record<string, IdiomMemoryState> | undefined,
  options: {
    scope: StudyQueueScope;
    count: number;
    groupIndex?: number;
    nowMs?: number;
    customIdioms?: IdiomEntry[];
  }
): IdiomEntry[] {
  const map = progress ?? {};
  const nowMs = options.nowMs ?? Date.now();
  const count = Math.max(1, Math.min(60, options.count));
  const customList = options.customIdioms ?? [];
  const allIdioms = getAllIdioms(customList);

  if (options.scope === 'custom') {
    const ranked = [...customList].sort((a, b) => {
      const sa = map[a.id];
      const sb = map[b.id];
      return (sa?.level ?? 0) - (sb?.level ?? 0) || (sa?.lastSeenAt ?? 0) - (sb?.lastSeenAt ?? 0);
    });
    return ranked.slice(0, Math.min(count, ranked.length));
  }

  if (options.scope === 'group' && options.groupIndex) {
    const groupWords = getIdiomsByGroup(options.groupIndex);
    const ranked = [...groupWords].sort((a, b) => {
      const sa = map[a.id];
      const sb = map[b.id];
      const scoreA = (sa?.slashed ? 100 : 0) + (sa?.level ?? 0) * 10 - (sa?.wrongCount ?? 0) * 5;
      const scoreB = (sb?.slashed ? 100 : 0) + (sb?.level ?? 0) * 10 - (sb?.wrongCount ?? 0) * 5;
      return scoreA - scoreB;
    });
    return ranked.slice(0, Math.min(count, ranked.length));
  }

  const duePool: IdiomEntry[] = [];
  const weakPool: IdiomEntry[] = [];
  const newPool: IdiomEntry[] = [];
  const refreshPool: IdiomEntry[] = [];

  for (const item of allIdioms) {
    const st = map[item.id];
    if (!st || st.seenCount === 0) {
      newPool.push(item);
      continue;
    }
    if (isIdiomWeak(st)) weakPool.push(item);
    if (isIdiomDue(st, nowMs)) duePool.push(item);
    if (!st.slashed) refreshPool.push(item);
  }

  // Sort due & weak by lowest level, most mistakes, and earliest due timestamp
  const urgencySort = (a: IdiomEntry, b: IdiomEntry) => {
    const sa = map[a.id]!;
    const sb = map[b.id]!;
    if (sa.level !== sb.level) return sa.level - sb.level;
    if (sa.wrongCount !== sb.wrongCount) return sb.wrongCount - sa.wrongCount;
    return sa.nextReviewAt - sb.nextReviewAt;
  };
  duePool.sort(urgencySort);
  weakPool.sort(urgencySort);
  refreshPool.sort((a, b) => {
    const sa = map[a.id]!;
    const sb = map[b.id]!;
    if (sa.level !== sb.level) return sa.level - sb.level;
    return sa.lastSeenAt - sb.lastSeenAt;
  });

  const picked: IdiomEntry[] = [];
  const seenIds = new Set<string>();
  const addFrom = (list: IdiomEntry[], limit = count) => {
    for (const item of list) {
      if (picked.length >= limit || picked.length >= count) break;
      if (seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      picked.push(item);
    }
  };

  if (options.scope === 'due') {
    addFrom(duePool);
    addFrom(weakPool);
    addFrom(refreshPool);
    addFrom(newPool);
  } else if (options.scope === 'weak') {
    addFrom(weakPool);
    addFrom(duePool);
    addFrom(refreshPool);
  } else if (options.scope === 'new') {
    addFrom(newPool);
    addFrom(duePool);
    addFrom(refreshPool);
  } else {
    // 'smart': mix ~65% due/weak reviews + ~35% new words (prioritizing user's custom words naturally!)
    const reviewCap = Math.min(duePool.length + weakPool.length, Math.ceil(count * 0.65));
    addFrom(duePool, reviewCap);
    addFrom(weakPool, reviewCap);
    addFrom(newPool);
    addFrom(refreshPool);
    addFrom(allIdioms);
  }

  return shuffleArray(picked);
}

/** Mask the target word itself if it appears inside its explanation so quiz clues never leak the answer. */
function buildMaskedClue(target: IdiomEntry): string {
  let clue = target.explanation.trim();
  const escaped = target.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  clue = clue.replace(new RegExp(escaped, 'g'), '（ ____ ）');
  // Also mask explicit "同“xxx”" / "也作“xxx”" alternate spellings containing 2+ shared chars
  clue = clue.replace(/[同也]作?[“"]([^”"]+)[”"]/g, '').trim();
  // Trim trailing empty punctuation
  clue = clue.replace(/[。；;，,]+$/, '') + '。';
  return clue;
}

/**
 * Generate a real Civil Service Exam Logic-Fill 4-choice discrimination question:
 * - Picks 2 close confusable distractors from the SAME group/subGroup + 1 distractor from another group.
 */
export function generateIdiomQuizQuestion(
  target: IdiomEntry,
  customIdioms?: IdiomEntry[]
): IdiomQuizQuestion {
  const siblings = getSiblingIdioms(target, 6, customIdioms);
  const closeDistractors = shuffleArray(siblings).slice(0, 2);
  const usedIds = new Set<string>([target.id, ...closeDistractors.map((d) => d.id)]);

  const allPool = getAllIdioms(customIdioms);
  const otherPool = allPool.filter((e) => !usedIds.has(e.id));
  const extraCount = 3 - closeDistractors.length;
  const farDistractors = shuffleArray(otherPool).slice(0, extraCount);

  const options: IdiomQuizOption[] = shuffleArray([
    { idiom: target, isCorrect: true },
    ...closeDistractors.map((idiom) => ({ idiom, isCorrect: false })),
    ...farDistractors.map((idiom) => ({ idiom, isCorrect: false })),
  ]);

  return {
    target,
    clueText: buildMaskedClue(target),
    options,
    siblings: siblings.slice(0, 4),
  };
}

/** Normalize a word string (strip spaces & punctuation) for strict deduplication. */
export function normalizeIdiomWord(word: string): string {
  return word.replace(/[\s·•、，。；：！？!?,.;:“”"'（）()【】[\]]+/g, '').trim();
}

export interface DuplicateIdiomCheckResult {
  exists: boolean;
  source?: 'builtin' | 'custom';
  entry?: IdiomEntry;
  siblings?: IdiomEntry[];
}

/**
 * Check whether an idiom already exists in the built-in 730-word library OR the user's personal list.
 * Prevents duplicate additions and lets the UI show existing explanation & confusable siblings directly.
 */
export function findDuplicateIdiom(
  rawWord: string,
  customIdioms?: IdiomEntry[]
): DuplicateIdiomCheckResult {
  const norm = normalizeIdiomWord(rawWord);
  if (!norm) return { exists: false };

  const builtinMatch = IDIOM_LIBRARY.find((item) => normalizeIdiomWord(item.word) === norm);
  if (builtinMatch) {
    return {
      exists: true,
      source: 'builtin',
      entry: builtinMatch,
      siblings: getSiblingIdioms(builtinMatch, 6, customIdioms),
    };
  }

  const customMatch = (customIdioms ?? []).find((item) => normalizeIdiomWord(item.word) === norm);
  if (customMatch) {
    return {
      exists: true,
      source: 'custom',
      entry: customMatch,
      siblings: getSiblingIdioms(customMatch, 6, customIdioms),
    };
  }

  return { exists: false };
}

/** Look up an idiom by exact word across built-in + personal libraries and return its confusable siblings. */
export function findSimilarIdiomsForWord(
  rawWord: string,
  customIdioms?: IdiomEntry[],
  limit = 4
): { entry?: IdiomEntry; siblings: IdiomEntry[] } {
  const check = findDuplicateIdiom(rawWord, customIdioms);
  if (!check.exists || !check.entry) {
    return { siblings: [] };
  }
  return {
    entry: check.entry,
    siblings: (check.siblings ?? []).slice(0, limit),
  };
}
