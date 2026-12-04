"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IDIOM_SYNONYM_BLACKLIST = exports.IDIOM_DISCRIMINABLE_MIN_SIMILARITY = exports.IDIOM_SYNONYM_SIMILARITY_THRESHOLD = exports.IDIOM_LIBRARY = exports.IDIOM_GROUPS = void 0;
exports.computeVerbalRank = computeVerbalRank;
exports.getAllIdioms = getAllIdioms;
exports.getIdiomById = getIdiomById;
exports.getIdiomsByGroup = getIdiomsByGroup;
exports.getIdiomSynonymPartners = getIdiomSynonymPartners;
exports.isSynonymBlacklistedPair = isSynonymBlacklistedPair;
exports.normalizeIdiomExplanation = normalizeIdiomExplanation;
exports.idiomExplanationBigrams = idiomExplanationBigrams;
exports.idiomExplanationSimilarity = idiomExplanationSimilarity;
exports.getSiblingIdioms = getSiblingIdioms;
exports.recordIdiomReview = recordIdiomReview;
exports.isIdiomDue = isIdiomDue;
exports.isIdiomWeak = isIdiomWeak;
exports.computeIdiomSummary = computeIdiomSummary;
exports.buildIdiomStudyQueue = buildIdiomStudyQueue;
exports.buildMaskedClue = buildMaskedClue;
exports.generateIdiomQuizQuestion = generateIdiomQuizQuestion;
exports.normalizeIdiomWord = normalizeIdiomWord;
exports.findDuplicateIdiom = findDuplicateIdiom;
exports.findSimilarIdiomsForWord = findSimilarIdiomsForWord;
const cognitive_js_1 = require("./cognitive.js");
const idiomData_js_1 = require("./idiomData.js");
Object.defineProperty(exports, "IDIOM_GROUPS", { enumerable: true, get: function () { return idiomData_js_1.IDIOM_GROUPS; } });
Object.defineProperty(exports, "IDIOM_LIBRARY", { enumerable: true, get: function () { return idiomData_js_1.IDIOM_LIBRARY; } });
const storage_js_1 = require("./storage.js");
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
/* ------------------------------------------------------------------ *
 * 干扰项闸门：区分「真同义」与「可辨析的近义词」
 * ------------------------------------------------------------------ */
/**
 * 释义相似度阈值：> 该值判为真同义，禁止作为干扰项。
 * 题干就是目标词自己的释义，真同义干扰项的释义同样能套进题干 → 一道题出现多个正确项。
 */
exports.IDIOM_SYNONYM_SIMILARITY_THRESHOLD = 0.5;
/** 相似度落在 (该值, 0.5] 区间才算「可辨析近义」，优先出题；低于该值属同组但释义差异明显。 */
exports.IDIOM_DISCRIMINABLE_MIN_SIMILARITY = 0.2;
/**
 * 审计确认的同义对：两侧释义可互相套进同一题干，绝不能同时出现在同一道题里。
 * 目标或干扰项抽到任一侧时，另一侧必须被剔除/重抽。
 */
exports.IDIOM_SYNONYM_BLACKLIST = [
    ['互为表里', '相为表里'],
    ['玉圭金臬', '金科玉律'],
    ['良莠不齐', '鱼龙混杂'],
    ['门庭冷落', '门可罗雀'],
    ['蔚为大观', '洋洋大观'],
    ['持之以恒', '久久为功'],
];
/** 释义里的辨析/用法括注：「（侧重…）」「（多含…）」「（多用于…）」「（一般不…）」等。 */
const EXPLANATION_NOTE_REGEX = /[（(][^（）()]*[）)]/g;
/** 同义词索引：归一化词形 → 同义伙伴集合。 */
const IDIOM_SYNONYM_PARTNER_INDEX = (() => {
    const index = new Map();
    for (const [left, right] of exports.IDIOM_SYNONYM_BLACKLIST) {
        const a = normalizeIdiomWord(left);
        const b = normalizeIdiomWord(right);
        if (!index.has(a))
            index.set(a, new Set());
        if (!index.has(b))
            index.set(b, new Set());
        index.get(a).add(b);
        index.get(b).add(a);
    }
    return index;
})();
/** 与给定词互为同义、不能同题出现的词（返回归一化词形）。 */
function getIdiomSynonymPartners(word) {
    const partners = IDIOM_SYNONYM_PARTNER_INDEX.get(normalizeIdiomWord(word));
    return partners ? [...partners] : [];
}
/** 两个词是否属于审计确认的同义对。 */
function isSynonymBlacklistedPair(left, right) {
    return (IDIOM_SYNONYM_PARTNER_INDEX.get(normalizeIdiomWord(left))?.has(normalizeIdiomWord(right)) ?? false);
}
/** 归一化释义：剥掉辨析/用法括注与全部标点空格，只留纯释义汉字。 */
function normalizeIdiomExplanation(explanation) {
    if (!explanation)
        return '';
    return explanation.replace(EXPLANATION_NOTE_REGEX, '').replace(/[^\u4e00-\u9fa5]/g, '');
}
/** 释义的汉字二元组集合（单字释义退化为单字集合）。 */
function idiomExplanationBigrams(explanation) {
    const text = normalizeIdiomExplanation(explanation);
    const grams = new Set();
    if (!text)
        return grams;
    if (text.length === 1) {
        grams.add(text);
        return grams;
    }
    for (let i = 0; i + 1 < text.length; i += 1)
        grams.add(text.slice(i, i + 2));
    return grams;
}
/**
 * 释义相似度（0..1，纯函数、可单测）：
 *   Dice   = 2|A∩B| / (|A|+|B|)     —— 二元组整体重合
 *   覆盖率 = |A∩B| / min(|A|, |B|)   —— 短释义被整段包含（同义改写的常见形态）
 *   相似度 = max(Dice, 覆盖率)
 * 取较大值，避免「一方释义写得更长」把真同义的相似度稀释到阈值以下。
 */
function idiomExplanationSimilarity(left, right) {
    const a = idiomExplanationBigrams(left);
    const b = idiomExplanationBigrams(right);
    if (a.size === 0 || b.size === 0)
        return 0;
    let overlap = 0;
    for (const gram of a) {
        if (b.has(gram))
            overlap += 1;
    }
    if (overlap === 0)
        return 0;
    const dice = (2 * overlap) / (a.size + b.size);
    const cover = overlap / Math.min(a.size, b.size);
    return Math.min(1, Math.max(dice, cover));
}
/** 按归一化词形去重，保序。 */
function dedupeIdiomsByWord(entries) {
    const seen = new Set();
    const out = [];
    for (const entry of entries) {
        const key = normalizeIdiomWord(entry.word) || entry.id;
        if (seen.has(key))
            continue;
        seen.add(key);
        out.push(entry);
    }
    return out;
}
/**
 * Get close sibling idioms from the same subGroup or group for side-by-side discrimination.
 *
 * 相似度闸门（题干即目标词释义，故同义者会变成第二个正确项）：
 * - 相似度 > 0.5：真同义，一律剔除，且黑名单同义对整对互斥；
 * - 相似度 (0.2, 0.5]：可辨析近义，按相似度降序优先输出（越接近越有辨析价值）；
 * - 相似度 ≤ 0.2：同组但释义差异明显，仅在可辨析近义不足时补足，绝不回退到真同义。
 */
function getSiblingIdioms(target, maxCount = 5, customIdioms) {
    const limit = Math.max(0, maxCount);
    if (limit === 0)
        return [];
    const targetKey = normalizeIdiomWord(target.word);
    const synonymPartners = new Set(getIdiomSynonymPartners(target.word));
    const blocked = (entry) => entry.id === target.id ||
        normalizeIdiomWord(entry.word) === targetKey ||
        synonymPartners.has(normalizeIdiomWord(entry.word));
    if (target.isCustom) {
        const others = (customIdioms ?? []).filter((entry) => !blocked(entry));
        return dedupeIdiomsByWord(others).slice(0, limit);
    }
    const sameSub = idiomData_js_1.IDIOM_LIBRARY.filter((e) => e.id !== target.id && e.groupIndex === target.groupIndex && e.subGroup === target.subGroup);
    const sameGroup = idiomData_js_1.IDIOM_LIBRARY.filter((e) => e.id !== target.id &&
        e.groupIndex === target.groupIndex &&
        e.subGroup !== target.subGroup);
    const scored = dedupeIdiomsByWord([...sameSub, ...sameGroup])
        .filter((entry) => !blocked(entry))
        .map((entry) => ({
        entry,
        similarity: idiomExplanationSimilarity(target.explanation, entry.explanation),
    }));
    const discriminable = scored
        .filter((item) => item.similarity > exports.IDIOM_DISCRIMINABLE_MIN_SIMILARITY &&
        item.similarity <= exports.IDIOM_SYNONYM_SIMILARITY_THRESHOLD)
        .sort((x, y) => y.similarity - x.similarity);
    const backup = scored
        .filter((item) => item.similarity <= exports.IDIOM_DISCRIMINABLE_MIN_SIMILARITY)
        .sort((x, y) => y.similarity - x.similarity);
    return [...discriminable, ...backup].slice(0, limit).map((item) => item.entry);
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
    // 旧 id → 新 id 归一：id 改名的成语（如 视如敝履→视如敝屣）不能被算成「没学过」。
    const map = (0, storage_js_1.normalizeIdiomProgress)(progress);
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
    // 同 computeIdiomSummary：先归一再排队列，否则旧 id 的到期/薄弱项永远排不回来。
    const map = (0, storage_js_1.normalizeIdiomProgress)(progress);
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
/** 题干句首不允许出现的标点：剥掉括注/异形别名后常会留下这些「孤儿」标点。 */
const LEADING_PUNCTUATION_REGEX = /^[，。；：、！？,.!?;:…—·\s]+/;
const isHanChar = (ch) => /[\u4e00-\u9fa5]/.test(ch);
/**
 * 把目标词打码成「（ ____ ）」。
 * 打码位置若紧邻汉字，说明目标词可能只是更长词语的一部分（如「水中捞月」后接「亮」= 月亮），
 * 直接挖掉会留下「指在（ ____ ）亮。」这类病句。这类情况下把打码范围扩展到最近的标点/边界，
 * 让挖空处左右不同时紧邻汉字，保证不会把完整词语拆开。
 */
function maskTargetWord(text, word) {
    if (!word)
        return text;
    const placeholder = '（ ____ ）';
    let out = '';
    let cursor = 0;
    let idx = text.indexOf(word, cursor);
    while (idx !== -1) {
        let start = idx;
        let end = idx + word.length;
        if ((start > 0 && isHanChar(text[start - 1])) || (end < text.length && isHanChar(text[end]))) {
            while (start > 0 && isHanChar(text[start - 1]))
                start -= 1;
            while (end < text.length && isHanChar(text[end]))
                end += 1;
        }
        out += text.slice(cursor, start) + placeholder;
        cursor = end;
        idx = text.indexOf(word, cursor);
    }
    return out + text.slice(cursor);
}
/**
 * Mask the target word inside its explanation to build the stem.
 * - 先剥掉「（侧重…）」「（多含…）」「（多用于…）」「（一般不…）」这类辨析/用法括注，
 *   否则题干直接把辨析答案（用法、感情色彩、主语范围）写给答题者；
 * - 再把目标词本身替换成 ____，并去掉「同“xxx”/也作“xxx”」这类异形提示；
 * - 剥掉这些前缀后留下的前导标点（如「，原指…」）也要清掉，否则题干以逗号开头。
 */
function buildMaskedClue(target) {
    const raw = (target.explanation ?? '').trim();
    if (!raw)
        return '（ ____ ）。';
    // 1) 剥离括注；极少数释义几乎全靠括注承载时退回原文，保证题干仍有信息量
    const withoutNotes = raw.replace(EXPLANATION_NOTE_REGEX, '').replace(/\s+/g, '');
    let clue = withoutNotes.replace(/[^\u4e00-\u9fa5]/g, '').length >= 4 ? withoutNotes : raw;
    // 2) 先剥「同“xxx”“yyy”/也作“xxx”」异形提示，再打码；
    //    顺序反了会把目标词也包进引号里打码，留下「“（ ____ ）。」这类残句。
    clue = clue.replace(/[同也]作?(?:[“"][^”"]+[”"])+/g, '');
    if (clue.replace(/[^\u4e00-\u9fa5]/g, '').length === 0)
        clue = raw;
    // 3) 异形提示被剥掉后，句首常残留「，」「、」这类前导标点，先清掉再打码
    clue = clue.replace(LEADING_PUNCTUATION_REGEX, '');
    // 4) 目标词自身必须打码（避免把更长词语挖成病句，见 maskTargetWord）
    clue = maskTargetWord(clue, target.word);
    // 5) 压缩空标点，统一句号
    clue = clue.replace(/[。；;，,]{2,}/g, '。').replace(/[。；;，,\s]+$/, '');
    return `${clue}。`;
}
/** 自检最多重抽轮数：超过即放宽阈值返回，并在结果上标记 relaxed。 */
const MAX_QUIZ_SELF_CHECK_ATTEMPTS = 5;
/** 远干扰项组距下限：目标词有 tone 时要求同 tone 且组距 ≥ 2。 */
const FAR_DISTRACTOR_MIN_GROUP_DISTANCE_WITH_TONE = 2;
/** 远干扰项组距下限：目标词无 tone（绝大多数词）时退化为组距 ≥ 3。 */
const FAR_DISTRACTOR_MIN_GROUP_DISTANCE = 3;
/**
 * 远干扰项组距抖动：同层候选按「组距 + random × 抖动」排序取样。
 * 组距是硬下限（≥2 / ≥3），抖动让最近的两三档组距之间随机切换，
 * 避免每次都死死取 ±3 组，也避免纯随机抽到跨越几十组的无关主题。
 */
const FAR_DISTRACTOR_DISTANCE_JITTER = 2.5;
/**
 * 受控抽取远干扰项：不再是 730 词全库纯随机（会出现「源远流长」配「越俎代庖」这类一眼排除的组合）。
 * 分层降级（前一层取不满才走下一层）：
 * 1. 同 tone + 组距 ≥ 2 + subGroup 不同；
 * 2. 组距 ≥ 3 + subGroup 不同（无 tone 词的主路径，占 700/730）；
 * 3. 组距 ≥ 3；
 * 4. 任意未用词（题库极小/同 tone 词极少时兜底）。
 * 每层内按组距就近加权取样，把跨度收在同主题邻域；相似度闸门与黑名单始终生效。
 */
function pickFarDistractors(target, count, isTaken, customIdioms) {
    if (count <= 0)
        return [];
    const groupDistance = (entry) => Math.abs(entry.groupIndex - target.groupIndex);
    const distinctSubGroup = (entry) => entry.subGroup !== target.subGroup;
    const notSynonymous = (entry) => idiomExplanationSimilarity(target.explanation, entry.explanation) <=
        exports.IDIOM_SYNONYM_SIMILARITY_THRESHOLD && !isSynonymBlacklistedPair(target.word, entry.word);
    const tiers = [];
    if (target.tone) {
        tiers.push((entry) => entry.tone === target.tone &&
            groupDistance(entry) >= FAR_DISTRACTOR_MIN_GROUP_DISTANCE_WITH_TONE &&
            distinctSubGroup(entry));
    }
    tiers.push((entry) => groupDistance(entry) >= FAR_DISTRACTOR_MIN_GROUP_DISTANCE && distinctSubGroup(entry));
    tiers.push((entry) => groupDistance(entry) >= FAR_DISTRACTOR_MIN_GROUP_DISTANCE);
    tiers.push(() => true);
    const pool = getAllIdioms(customIdioms).filter((entry) => !isTaken(entry));
    const picked = [];
    for (const matches of tiers) {
        if (picked.length >= count)
            break;
        const pickedWords = new Set(picked.map((entry) => normalizeIdiomWord(entry.word)));
        // 同层内按「组距 + 抖动」排序：优先近邻主题，但同距候选随机化，避免每次都抽同一批词
        const candidates = pool
            .filter((entry) => !picked.includes(entry) &&
            !pickedWords.has(normalizeIdiomWord(entry.word)) &&
            matches(entry) &&
            notSynonymous(entry))
            .map((entry) => ({
            entry,
            weight: groupDistance(entry) + Math.random() * FAR_DISTRACTOR_DISTANCE_JITTER,
        }))
            .sort((x, y) => x.weight - y.weight);
        for (const { entry: candidate } of candidates) {
            if (picked.length >= count)
                break;
            picked.push(candidate);
        }
    }
    // 兜底：题库过小时放宽相似度，但仍守住黑名单同义对，避免重新造出多个正确项
    if (picked.length < count) {
        const pickedWords = new Set(picked.map((entry) => normalizeIdiomWord(entry.word)));
        const leftovers = (0, cognitive_js_1.shuffleArray)(pool.filter((entry) => !picked.includes(entry) &&
            !pickedWords.has(normalizeIdiomWord(entry.word)) &&
            !isSynonymBlacklistedPair(target.word, entry.word)));
        for (const candidate of leftovers) {
            if (picked.length >= count)
                break;
            picked.push(candidate);
        }
    }
    return picked;
}
/** 组一次选项：2 个近义干扰项（过闸门）+ 补足远干扰项，选项顺序打乱。 */
function assembleIdiomQuiz(target, customIdioms) {
    const siblings = getSiblingIdioms(target, 6, customIdioms);
    const usedIds = new Set();
    const usedWords = new Set([normalizeIdiomWord(target.word)]);
    const chosenWords = [];
    const usable = (entry) => entry.id !== target.id &&
        !usedIds.has(entry.id) &&
        !usedWords.has(normalizeIdiomWord(entry.word)) &&
        !isSynonymBlacklistedPair(target.word, entry.word) &&
        !chosenWords.some((word) => isSynonymBlacklistedPair(word, entry.word)) &&
        idiomExplanationSimilarity(target.explanation, entry.explanation) <=
            exports.IDIOM_SYNONYM_SIMILARITY_THRESHOLD;
    const closeDistractors = [];
    for (const sibling of (0, cognitive_js_1.shuffleArray)(siblings)) {
        if (closeDistractors.length >= 2)
            break;
        if (!usable(sibling))
            continue;
        closeDistractors.push(sibling);
        usedIds.add(sibling.id);
        usedWords.add(normalizeIdiomWord(sibling.word));
        chosenWords.push(sibling.word);
    }
    const farDistractors = pickFarDistractors(target, 3 - closeDistractors.length, (entry) => !usable(entry), customIdioms);
    const distractors = [...closeDistractors, ...farDistractors];
    const options = (0, cognitive_js_1.shuffleArray)([
        { idiom: target, isCorrect: true },
        ...distractors.map((idiom) => ({ idiom, isCorrect: false })),
    ]);
    return { options, siblings, distractors };
}
/** 干扰项释义与题干的最高重叠度（题干里的 ____ 与括注在归一化时已被清掉）。 */
function maxDistractorClueOverlap(distractors, clueText) {
    let max = 0;
    for (const distractor of distractors) {
        const overlap = idiomExplanationSimilarity(distractor.explanation, clueText);
        if (overlap > max)
            max = overlap;
    }
    return max;
}
const roundSimilarity = (value) => Math.round(value * 1000) / 1000;
/**
 * Generate a real Civil Service Exam Logic-Fill 4-choice discrimination question:
 * - 近义干扰项取自同组，但必须过相似度闸门（> 0.5 的真同义被剔除，黑名单同义对互斥）；
 * - 其余由受控远干扰项补足（同 tone + 组距 ≥ 2，或组距 ≥ 3），不再全库纯随机；
 * - 出题后自检每个干扰项释义与题干的重叠度，超阈值就重抽（最多 5 轮），超过则放宽并标记 relaxed。
 */
function generateIdiomQuizQuestion(target, customIdioms) {
    const clueText = buildMaskedClue(target);
    let best = null;
    let attempts = 0;
    for (let attempt = 1; attempt <= MAX_QUIZ_SELF_CHECK_ATTEMPTS; attempt += 1) {
        attempts = attempt;
        const assembled = assembleIdiomQuiz(target, customIdioms);
        const overlap = maxDistractorClueOverlap(assembled.distractors, clueText);
        if (!best || overlap < best.overlap) {
            best = { options: assembled.options, siblings: assembled.siblings, overlap };
        }
        if (overlap <= exports.IDIOM_SYNONYM_SIMILARITY_THRESHOLD) {
            return {
                target,
                clueText,
                options: assembled.options,
                siblings: assembled.siblings.slice(0, 4),
                relaxed: false,
                selfCheckAttempts: attempt,
                maxDistractorOverlap: roundSimilarity(overlap),
            };
        }
    }
    // 5 轮仍未达标：返回重叠度最低的一版并标记放宽，保证答题流程不中断
    const fallback = best;
    return {
        target,
        clueText,
        options: fallback.options,
        siblings: fallback.siblings.slice(0, 4),
        relaxed: true,
        selfCheckAttempts: attempts,
        maxDistractorOverlap: roundSimilarity(fallback.overlap),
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
