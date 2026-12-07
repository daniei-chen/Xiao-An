"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordIdiomReview = recordIdiomReview;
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
