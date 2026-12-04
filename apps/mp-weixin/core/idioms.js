"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IDIOM_LIBRARY = exports.IDIOM_GROUPS = void 0;
exports.computeVerbalRank = computeVerbalRank;
exports.getAllIdioms = getAllIdioms;
exports.getIdiomById = getIdiomById;
exports.getIdiomsByGroup = getIdiomsByGroup;
exports.getSiblingIdioms = getSiblingIdioms;
exports.recordIdiomReview = recordIdiomReview;
exports.isIdiomDue = isIdiomDue;
exports.isIdiomWeak = isIdiomWeak;
exports.computeIdiomSummary = computeIdiomSummary;
exports.buildIdiomStudyQueue = buildIdiomStudyQueue;
exports.generateIdiomQuizQuestion = generateIdiomQuizQuestion;
exports.normalizeIdiomWord = normalizeIdiomWord;
exports.findDuplicateIdiom = findDuplicateIdiom;
exports.findSimilarIdiomsForWord = findSimilarIdiomsForWord;
const cognitive_js_1 = require("./cognitive.js");
const idiomData_js_1 = require("./idiomData.js");
Object.defineProperty(exports, "IDIOM_GROUPS", { enumerable: true, get: function () { return idiomData_js_1.IDIOM_GROUPS; } });
Object.defineProperty(exports, "IDIOM_LIBRARY", { enumerable: true, get: function () { return idiomData_js_1.IDIOM_LIBRARY; } });
const HOUR_MS = 3600000;
const DAY_MS = 24 * HOUR_MS;
/** Ebbinghaus spaced repetition intervals by mastery level (1..5). */
const LEVEL_INTERVAL_MS = {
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
function computeVerbalRank(xp) {
    const safeXp = Math.max(0, Math.floor(xp));
    let curIdx = 0;
    for (let i = 0; i < VERBAL_RANKS.length; i++) {
        if (safeXp >= VERBAL_RANKS[i].minXp)
            curIdx = i;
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
function getAllIdioms(customIdioms) {
    if (!customIdioms || customIdioms.length === 0)
        return idiomData_js_1.IDIOM_LIBRARY;
    return [...customIdioms, ...idiomData_js_1.IDIOM_LIBRARY];
}
function getIdiomById(id, customIdioms) {
    return customIdioms?.find((e) => e.id === id) ?? idiomData_js_1.IDIOM_LIBRARY.find((e) => e.id === id);
}
function getIdiomsByGroup(groupIndex) {
    return idiomData_js_1.IDIOM_LIBRARY.filter((e) => e.groupIndex === groupIndex || (e.extraGroups?.includes(groupIndex) ?? false));
}
/** Get close sibling idioms from the same subGroup or group for side-by-side discrimination. */
function getSiblingIdioms(target, maxCount = 5, customIdioms) {
    if (target.isCustom) {
        const others = (customIdioms ?? []).filter((e) => e.id !== target.id);
        return others.slice(0, maxCount);
    }
    const sameSub = idiomData_js_1.IDIOM_LIBRARY.filter((e) => e.id !== target.id && e.groupIndex === target.groupIndex && e.subGroup === target.subGroup);
    const sameGroup = idiomData_js_1.IDIOM_LIBRARY.filter((e) => e.id !== target.id &&
        e.groupIndex === target.groupIndex &&
        e.subGroup !== target.subGroup);
    return [...sameSub, ...sameGroup].slice(0, maxCount);
}
/**
 * Baicizhan-style SRS memory state transition:
 * - Remembered words advance along Ebbinghaus curve (12h -> 1d -> 3d -> 7d -> 21d), NEVER permanently ignored unless slashed.
 * - Missed words drop to Lv1 with 10-min due window and should also be requeued inside the active study round.
 * - Tracks factual recall breakdown (independent quiz correct vs hint-assisted vs flashcard self-rating).
 */
function recordIdiomReview(prev, idiomId, outcome, nowMs = Date.now(), sourceMode = 'quiz') {
    const cur = prev ?? {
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
                nextReviewAt: nowMs + 10 * 60000,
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
                hintCorrectCount: (cur.hintCorrectCount ?? 0) + (outcome === 'hint_correct' ? 1 : 0),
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
            independentCorrectCount: (cur.independentCorrectCount ?? 0) + (sourceMode === 'quiz' ? 1 : 0),
            selfRatedCount: (cur.selfRatedCount ?? 0) + (sourceMode === 'cards' ? 1 : 0),
            streak: cur.streak + 1,
            lastSeenAt: nowMs,
            slashed: cur.slashed && nextLevel >= 5,
        },
        xpDelta: 10,
        shouldRequeue: false,
    };
}
function isIdiomDue(state, nowMs = Date.now()) {
    if (!state || state.seenCount === 0)
        return false;
    if (state.slashed)
        return false;
    return state.nextReviewAt <= nowMs;
}
function isIdiomWeak(state) {
    if (!state || state.seenCount === 0)
        return false;
    if (state.slashed)
        return false;
    return state.wrongCount > 0 && (state.level <= 2 || state.wrongCount >= state.correctCount);
}
function computeIdiomSummary(progress, xp = 0, bestStreak = 0, nowMs = Date.now(), customIdioms) {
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
        if (!st || st.seenCount === 0)
            continue;
        learnedCount++;
        if (st.lastSeenAt >= todayTs)
            todayReviewedCount++;
        if (st.slashed)
            slashedCount++;
        if (st.slashed || st.level >= 4)
            masteredCount++;
        if (isIdiomDue(st, nowMs))
            dueCount++;
        if (isIdiomWeak(st))
            weakCount++;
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
/**
 * Build a balanced Baicizhan-style study queue:
 * - Never ignores mastered words forever: Ebbinghaus due words always return first.
 * - Prioritizes user custom words, high-error weak idioms & overdue reviews before introducing new idioms.
 * - Even after seeing every word, recycles weakest / oldest-reviewed idioms so learning never dead-ends.
 */
function buildIdiomStudyQueue(progress, options) {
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
    const duePool = [];
    const weakPool = [];
    const newPool = [];
    const refreshPool = [];
    for (const item of allIdioms) {
        const st = map[item.id];
        if (!st || st.seenCount === 0) {
            newPool.push(item);
            continue;
        }
        if (isIdiomWeak(st))
            weakPool.push(item);
        if (isIdiomDue(st, nowMs))
            duePool.push(item);
        if (!st.slashed)
            refreshPool.push(item);
    }
    // Sort due & weak by lowest level, most mistakes, and earliest due timestamp
    const urgencySort = (a, b) => {
        const sa = map[a.id];
        const sb = map[b.id];
        if (sa.level !== sb.level)
            return sa.level - sb.level;
        if (sa.wrongCount !== sb.wrongCount)
            return sb.wrongCount - sa.wrongCount;
        return sa.nextReviewAt - sb.nextReviewAt;
    };
    duePool.sort(urgencySort);
    weakPool.sort(urgencySort);
    refreshPool.sort((a, b) => {
        const sa = map[a.id];
        const sb = map[b.id];
        if (sa.level !== sb.level)
            return sa.level - sb.level;
        return sa.lastSeenAt - sb.lastSeenAt;
    });
    const picked = [];
    const seenIds = new Set();
    const addFrom = (list, limit = count) => {
        for (const item of list) {
            if (picked.length >= limit || picked.length >= count)
                break;
            if (seenIds.has(item.id))
                continue;
            seenIds.add(item.id);
            picked.push(item);
        }
    };
    if (options.scope === 'due') {
        addFrom(duePool);
        addFrom(weakPool);
        addFrom(refreshPool);
        addFrom(newPool);
    }
    else if (options.scope === 'weak') {
        addFrom(weakPool);
        addFrom(duePool);
        addFrom(refreshPool);
    }
    else if (options.scope === 'new') {
        addFrom(newPool);
        addFrom(duePool);
        addFrom(refreshPool);
    }
    else {
        // 'smart': mix ~65% due/weak reviews + ~35% new words (prioritizing user's custom words naturally!)
        const reviewCap = Math.min(duePool.length + weakPool.length, Math.ceil(count * 0.65));
        addFrom(duePool, reviewCap);
        addFrom(weakPool, reviewCap);
        addFrom(newPool);
        addFrom(refreshPool);
        addFrom(allIdioms);
    }
    return (0, cognitive_js_1.shuffleArray)(picked);
}
/** Mask the target word itself if it appears inside its explanation so quiz clues never leak the answer. */
function buildMaskedClue(target) {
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
function generateIdiomQuizQuestion(target, customIdioms) {
    const siblings = getSiblingIdioms(target, 6, customIdioms);
    const closeDistractors = (0, cognitive_js_1.shuffleArray)(siblings).slice(0, 2);
    const usedIds = new Set([target.id, ...closeDistractors.map((d) => d.id)]);
    const allPool = getAllIdioms(customIdioms);
    const otherPool = allPool.filter((e) => !usedIds.has(e.id));
    const extraCount = 3 - closeDistractors.length;
    const farDistractors = (0, cognitive_js_1.shuffleArray)(otherPool).slice(0, extraCount);
    const options = (0, cognitive_js_1.shuffleArray)([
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
function normalizeIdiomWord(word) {
    return word.replace(/[\s·•、，。；：！？!?,.;:“”"'（）()【】[\]]+/g, '').trim();
}
/**
 * Check whether an idiom already exists in the built-in 730-word library OR the user's personal list.
 * Prevents duplicate additions and lets the UI show existing explanation & confusable siblings directly.
 */
function findDuplicateIdiom(rawWord, customIdioms) {
    const norm = normalizeIdiomWord(rawWord);
    if (!norm)
        return { exists: false };
    const builtinMatch = idiomData_js_1.IDIOM_LIBRARY.find((item) => normalizeIdiomWord(item.word) === norm);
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
function findSimilarIdiomsForWord(rawWord, customIdioms, limit = 4) {
    const check = findDuplicateIdiom(rawWord, customIdioms);
    if (!check.exists || !check.entry) {
        return { siblings: [] };
    }
    return {
        entry: check.entry,
        siblings: (check.siblings ?? []).slice(0, limit),
    };
}
