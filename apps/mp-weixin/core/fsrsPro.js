"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeDesiredRetention = normalizeDesiredRetention;
exports.computeIntervalForRetention = computeIntervalForRetention;
exports.scheduleFsrsCardPro = scheduleFsrsCardPro;
exports.computeUniversalRescueQueue = computeUniversalRescueQueue;
exports.computeForgettingForecast = computeForgettingForecast;
exports.classifyMistakeQuadrant = classifyMistakeQuadrant;
exports.computeMistakeQuadrants = computeMistakeQuadrants;
exports.buildQuadrantRescueBatch = buildQuadrantRescueBatch;
const fsrs_js_1 = require("./fsrs.js");
const idioms_js_1 = require("./idioms.js");
const theory_js_1 = require("./theory.js");
const storage_js_1 = require("./storage.js");
/* ============================================================================
 * v0.2.0 Wave 1：FSRS-5 Pro 自适应记忆引擎
 *   1. 目标留存率（85% / 90% / 95%）精确反解复习间隔
 *   2. 全域 7 类学习资产统一抢救队列
 *   3. 未来 14 天遗忘负荷预测
 *   4. 错题四象限诊断聚类与专项组卷
 * ========================================================================== */
const DAY_MS = 86400000;
const CARELESS_TAGS = new Set(['看错时间/单位', '粗心笔误', '漏看限定条件', '漏看关联线索']);
function normalizeDesiredRetention(desiredRetention = 0.9) {
    if (desiredRetention <= 0.87)
        return 0.85;
    if (desiredRetention >= 0.93)
        return 0.95;
    return 0.9;
}
/**
 * 根据 FSRS 遗忘曲线 R(t, S) = (1 + f * t / S)^d 反解 R = target 时的复习间隔（天）：
 * I = S * ((target^(1/d) - 1) / f)
 * d = -0.5, f = 19/81:
 *   R = 0.90 -> 系数 = 1.000
 *   R = 0.95 -> 系数 ≈ 0.461（间隔更短、更频繁巩固）
 *   R = 0.85 -> 系数 ≈ 1.637（间隔更长、减轻刷卡负荷）
 */
function computeIntervalForRetention(stability, desiredRetention = 0.9) {
    const safeS = Math.max(0.1, Number.isFinite(stability) ? stability : 1);
    const clampedR = Math.max(0.7, Math.min(0.98, Number.isFinite(desiredRetention) ? desiredRetention : 0.9));
    const { decay, factor } = fsrs_js_1.FSRS_DEFAULT_WEIGHTS;
    const multiplier = (Math.pow(clampedR, 1 / decay) - 1) / factor;
    const rawDays = safeS * Math.max(0.15, multiplier);
    return Math.max(0.2, Math.round(rawDays * 100) / 100);
}
function scheduleFsrsCardPro(prev, rating, nowMs = Date.now(), cardId = prev?.cardId ?? 'card', desiredRetention = 0.9) {
    const base = (0, fsrs_js_1.scheduleFsrsCard)(prev, rating, nowMs, cardId);
    if (rating === 1) {
        return base;
    }
    const intervalDays = Math.max(1, Math.round(computeIntervalForRetention(base.stability, desiredRetention)));
    return {
        ...base,
        dueAt: nowMs + intervalDays * DAY_MS,
    };
}
function formatDueLabel(dueAt, nowMs) {
    if (dueAt <= nowMs)
        return '已到临界线';
    const days = Math.max(1, Math.ceil((dueAt - nowMs) / DAY_MS));
    return `${days}天后到期`;
}
function computeUniversalRescueQueue(payload = {}, nowMs = Date.now(), options = {}) {
    const filterKind = options.filterKind ?? 'all';
    const count = options.limit ?? 12;
    if (!Number.isInteger(count) || count < 0) {
        throw new Error(`computeUniversalRescueQueue: count 必须是不小于 0 的整数，当前为 ${String(count)}`);
    }
    const fsrsStates = payload.fsrsStates ?? {};
    const candidates = [];
    // 1. 错题本
    if (filterKind === 'all' || filterKind === 'mistake') {
        for (const m of payload.mistakes ?? []) {
            if (m.mastered)
                continue;
            const cardId = `mistake:${m.id}`;
            const fs = fsrsStates[cardId];
            const lastAt = fs?.lastReviewAt ?? m.timestamp;
            const stab = fs?.stability ?? Math.max(0.8, 1 + (m.reviewCount ?? 0) * 1.6);
            const r = (0, fsrs_js_1.computeFsrsRetrievability)((nowMs - lastAt) / DAY_MS, stab);
            const dueAt = fs?.dueAt ?? m.nextReviewAt ?? m.timestamp;
            candidates.push({
                id: cardId,
                kind: 'mistake',
                kindLabel: '错题巩固',
                title: m.prompt,
                subtitle: `${m.subTypeLabel} · 原误答「${m.userAnswer}」`,
                answer: `${m.expectedAnswer}${m.explanation ? `｜${m.explanation}` : ''}`,
                retrievability: r,
                dueAt,
                dueLabel: formatDueLabel(dueAt, nowMs),
            });
        }
    }
    // 2. 自定义个人词条
    const customIdioms = payload.customIdioms ?? [];
    const customIdSet = new Set(customIdioms.map((c) => c.id));
    if (filterKind === 'all' || filterKind === 'custom_idiom') {
        const idiomProgress = payload.idiomProgress ?? {};
        for (const entry of customIdioms) {
            const cardId = `custom:${entry.id}`;
            const st = idiomProgress[entry.id];
            const fs = fsrsStates[cardId];
            const lastAt = fs?.lastReviewAt ?? st?.lastSeenAt ?? entry.createdAt ?? nowMs - 2 * DAY_MS;
            const stab = fs?.stability ?? Math.max(0.5, ((st?.level ?? 0) + 1) * 1.1);
            const r = (0, fsrs_js_1.computeFsrsRetrievability)((nowMs - lastAt) / DAY_MS, stab);
            const dueAt = fs?.dueAt ?? st?.nextReviewAt ?? nowMs;
            candidates.push({
                id: cardId,
                kind: 'custom_idiom',
                kindLabel: '个人词条',
                title: entry.word,
                subtitle: `${entry.groupTitle || '我的词条'}${entry.collocation ? ` · ${entry.collocation}` : ''}`,
                answer: `${entry.explanation}${entry.distinction ? `｜辨析：${entry.distinction}` : ''}`,
                retrievability: r,
                dueAt,
                dueLabel: formatDueLabel(dueAt, nowMs),
            });
        }
    }
    // 3. 高频成语/实词词库
    if (filterKind === 'all' || filterKind === 'idiom') {
        const idiomById = new Map((0, idioms_js_1.getAllIdioms)().map((e) => [e.id, e]));
        for (const [id, st] of Object.entries(payload.idiomProgress ?? {})) {
            if (customIdSet.has(id))
                continue;
            const entry = idiomById.get(id);
            if (!entry)
                continue;
            const cardId = `idiom:${id}`;
            const fs = fsrsStates[cardId];
            const lastAt = fs?.lastReviewAt ?? st.lastSeenAt;
            const stab = fs?.stability ?? Math.max(0.6, (st.level + 1) * 1.25);
            const r = (0, fsrs_js_1.computeFsrsRetrievability)((nowMs - lastAt) / DAY_MS, stab);
            const dueAt = fs?.dueAt ?? st.nextReviewAt;
            candidates.push({
                id: cardId,
                kind: 'idiom',
                kindLabel: '高频词库',
                title: entry.word,
                subtitle: `${entry.groupTitle} · Lv.${st.level}`,
                answer: `${entry.explanation}${entry.collocation ? `｜搭配：${entry.collocation}` : ''}`,
                retrievability: r,
                dueAt,
                dueLabel: formatDueLabel(dueAt, nowMs),
            });
        }
    }
    // 4. 政治理论卡
    if (filterKind === 'all' || filterKind === 'theory') {
        const theoryById = new Map(theory_js_1.POLITICAL_THEORY_CARDS.map((t) => [t.id, t]));
        for (const [id, st] of Object.entries(payload.theoryProgress ?? {})) {
            const card = theoryById.get(id);
            if (!card)
                continue;
            const cardId = `theory:${id}`;
            const fs = fsrsStates[cardId];
            const lastAt = fs?.lastReviewAt ?? st.lastReadAt;
            const stab = fs?.stability ?? (st.quizPassed ? 3.5 : 1.0);
            const r = (0, fsrs_js_1.computeFsrsRetrievability)((nowMs - lastAt) / DAY_MS, stab);
            const dueAt = fs?.dueAt ?? st.nextReviewAt ?? lastAt + DAY_MS;
            candidates.push({
                id: cardId,
                kind: 'theory',
                kindLabel: '政治理论',
                title: card.title,
                subtitle: `${card.dayTag} · ${card.scope}`,
                answer: `${card.plainExplain}｜关键辨析：${card.keyDistinction.leftLabel} vs ${card.keyDistinction.rightLabel}`,
                retrievability: r,
                dueAt,
                dueLabel: formatDueLabel(dueAt, nowMs),
            });
        }
    }
    // 5. 常识时间轴/对比卡（外部轻注入，仅纳管收藏或已入 FSRS 的卡或前沿抽样）
    if (filterKind === 'all' || filterKind === 'common_sense_card') {
        for (const card of options.commonSenseCards ?? []) {
            const cardId = `cs_card:${card.id}`;
            const fs = fsrsStates[cardId];
            if (!fs && filterKind !== 'common_sense_card')
                continue;
            const lastAt = fs?.lastReviewAt ?? nowMs - DAY_MS;
            const stab = fs?.stability ?? 1.2;
            const r = (0, fsrs_js_1.computeFsrsRetrievability)((nowMs - lastAt) / DAY_MS, stab);
            const dueAt = fs?.dueAt ?? nowMs;
            candidates.push({
                id: cardId,
                kind: 'common_sense_card',
                kindLabel: '常识精卡',
                title: card.title,
                subtitle: `${card.category} · ${card.subtitle}`,
                answer: card.keyPoint,
                retrievability: r,
                dueAt,
                dueLabel: formatDueLabel(dueAt, nowMs),
            });
        }
    }
    // 6. 申论规范词（来自收藏/待巩固，或筛选模式下的核心样本）
    if (filterKind === 'all' || filterKind === 'shenlun_term') {
        const savedSet = new Set(payload.shenlunSavedIds ?? []);
        const masteredSet = new Set(payload.shenlunMasteredIds ?? []);
        for (const term of options.shenlunTerms ?? []) {
            const cardId = `shenlun_term:${term.id}`;
            const fs = fsrsStates[cardId];
            const tracked = savedSet.has(term.id) && !masteredSet.has(term.id);
            if (!tracked && !fs && filterKind !== 'shenlun_term')
                continue;
            if (masteredSet.has(term.id) && !fs)
                continue;
            const lastAt = fs?.lastReviewAt ?? nowMs - DAY_MS;
            const stab = fs?.stability ?? 1.0;
            const r = (0, fsrs_js_1.computeFsrsRetrievability)((nowMs - lastAt) / DAY_MS, stab);
            const dueAt = fs?.dueAt ?? nowMs;
            candidates.push({
                id: cardId,
                kind: 'shenlun_term',
                kindLabel: '申论规范词',
                title: `口语「${term.spoken}」→ ？`,
                subtitle: term.domain ? `申论表达 · ${term.domain}` : '申论规范表达转化',
                answer: `规范表达：${term.formal}`,
                retrievability: r,
                dueAt,
                dueLabel: formatDueLabel(dueAt, nowMs),
            });
        }
    }
    // 7. 马克讲义薄弱专题
    if (filterKind === 'all' || filterKind === 'lecture_weak') {
        for (const topic of options.lectureWeakTopics ?? []) {
            const cardId = `lecture_weak:${topic.id}`;
            const fs = fsrsStates[cardId];
            const lastAt = fs?.lastReviewAt ?? nowMs - 2 * DAY_MS;
            const stab = fs?.stability ?? 0.9;
            const r = (0, fsrs_js_1.computeFsrsRetrievability)((nowMs - lastAt) / DAY_MS, stab);
            const dueAt = fs?.dueAt ?? nowMs;
            candidates.push({
                id: cardId,
                kind: 'lecture_weak',
                kindLabel: '讲义薄弱点',
                title: topic.title,
                subtitle: topic.partTitle ? `马克讲义 · ${topic.partTitle}` : '马克讲义待复背专题',
                answer: topic.summary || '请回到「理论学习 → 马克讲义」复背本专题核心关键词与填空',
                retrievability: r,
                dueAt,
                dueLabel: formatDueLabel(dueAt, nowMs),
            });
        }
    }
    // 8. 私人记忆卡（customMemoryCards）
    if (filterKind === 'all' || filterKind === 'custom_memory_card') {
        for (const card of payload.auxiliaryState?.customMemoryCards ?? []) {
            const cardId = (0, storage_js_1.customMemoryCardFsrsKey)(card.id);
            const fs = fsrsStates[cardId];
            const lastAt = fs?.lastReviewAt ?? card.updatedAt ?? card.createdAt ?? nowMs - DAY_MS;
            const stab = fs?.stability ?? 1.0;
            const r = (0, fsrs_js_1.computeFsrsRetrievability)((nowMs - lastAt) / DAY_MS, stab);
            const dueAt = fs?.dueAt ?? nowMs;
            candidates.push({
                id: cardId,
                kind: 'custom_memory_card',
                kindLabel: '私人记忆卡',
                title: card.front,
                subtitle: `${card.tag || '自建笔记'}${card.source ? ` · ${card.source}` : ''}`,
                answer: card.back,
                retrievability: r,
                dueAt,
                dueLabel: formatDueLabel(dueAt, nowMs),
            });
        }
    }
    // 9. 私人挖空笔记（customClozeNotes）
    if (filterKind === 'all' || filterKind === 'custom_cloze') {
        for (const note of payload.customClozeNotes ?? []) {
            const cardId = `custom_cloze:${note.id}`;
            const fs = fsrsStates[cardId];
            const lastAt = fs?.lastReviewAt ?? note.updatedAt ?? note.createdAt ?? nowMs - DAY_MS;
            const stab = fs?.stability ?? 1.0;
            const r = (0, fsrs_js_1.computeFsrsRetrievability)((nowMs - lastAt) / DAY_MS, stab);
            const dueAt = fs?.dueAt ?? nowMs;
            const answers = [];
            const masked = String(note.rawText || '').replace(/\*\*([^*\n]{1,36})\*\*|==([^=\n]{1,36})==|【([^】\n]{1,36})】|\[\[([^\]\n]{1,36})\]\]/g, (_, a, b, c, d) => {
                const word = String(a ?? b ?? c ?? d ?? '').trim();
                if (word)
                    answers.push(word);
                return '【____】';
            });
            candidates.push({
                id: cardId,
                kind: 'custom_cloze',
                kindLabel: '私人挖空',
                title: `${note.title}：${masked.slice(0, 120)}`,
                subtitle: '手写挖空笔记 · 点击翻面核对原文',
                answer: answers.length > 0 ? `挖空原词：${answers.join(' / ')}` : note.rawText,
                retrievability: r,
                dueAt,
                dueLabel: formatDueLabel(dueAt, nowMs),
            });
        }
    }
    candidates.sort((a, b) => {
        const aDue = a.dueAt <= nowMs ? 0 : 1;
        const bDue = b.dueAt <= nowMs ? 0 : 1;
        if (aDue !== bDue)
            return aDue - bDue;
        return a.retrievability - b.retrievability || a.dueAt - b.dueAt;
    });
    return candidates.slice(0, Math.min(count, candidates.length));
}
function formatDayOffsetLabel(dayOffset, nowMs) {
    if (dayOffset === 0)
        return '今天';
    if (dayOffset === 1)
        return '明天';
    const d = new Date(nowMs + dayOffset * DAY_MS);
    return `${d.getMonth() + 1}/${d.getDate()}`;
}
function computeForgettingForecast(payload = {}, nowMs = Date.now(), days = 14, options = {}) {
    const safeDays = Math.max(1, Math.min(30, Math.round(days)));
    const items = computeUniversalRescueQueue(payload, nowMs, {
        ...options,
        filterKind: 'all',
        limit: 5000,
    });
    const dailyForecast = Array.from({ length: safeDays }, (_, d) => ({
        dayOffset: d,
        dateLabel: formatDayOffsetLabel(d, nowMs),
        dueCount: 0,
        highRiskCount: 0,
    }));
    let urgentCount = 0;
    let rSum = 0;
    const byKind = new Map();
    for (const card of items) {
        rSum += card.retrievability;
        if (card.retrievability < 0.72 || card.dueAt <= nowMs)
            urgentCount += 1;
        const bucket = Math.max(0, Math.min(safeDays - 1, Math.floor((card.dueAt - nowMs) / DAY_MS)));
        dailyForecast[bucket].dueCount += 1;
        if (card.retrievability < 0.72)
            dailyForecast[bucket].highRiskCount += 1;
        const stat = byKind.get(card.kind) ?? { label: card.kindLabel, count: 0, rSum: 0 };
        stat.count += 1;
        stat.rSum += card.retrievability;
        byKind.set(card.kind, stat);
    }
    const subjectStats = Array.from(byKind.entries()).map(([kind, s]) => ({
        kind,
        label: s.label,
        trackedCount: s.count,
        avgRetrievability: Math.round((s.rSum / s.count) * 100),
    }));
    const weekLoad = dailyForecast.slice(0, Math.min(7, safeDays)).reduce((s, p) => s + p.dueCount, 0);
    const suggestedDailyQuota = items.length === 0 ? 0 : Math.max(5, Math.ceil(weekLoad / Math.min(7, safeDays)));
    return {
        days: safeDays,
        totalTracked: items.length,
        urgentCount,
        averageRetrievability: items.length > 0 ? Math.round((rSum / items.length) * 100) : 100,
        suggestedDailyQuota,
        dailyForecast,
        subjectStats,
    };
}
function classifyMistakeQuadrant(mistake, fsrsState, nowMs = Date.now()) {
    const lastAt = fsrsState?.lastReviewAt ?? mistake.timestamp;
    const stab = fsrsState?.stability ?? Math.max(0.8, 1 + (mistake.reviewCount ?? 0) * 1.6);
    const r = (0, fsrs_js_1.computeFsrsRetrievability)((nowMs - lastAt) / DAY_MS, stab);
    const lapses = fsrsState?.lapses ?? 0;
    if (r < 0.7 || (fsrsState?.dueAt ?? mistake.nextReviewAt ?? mistake.timestamp) <= nowMs) {
        if ((mistake.reviewCount ?? 0) >= 2 || lapses >= 2)
            return 'stubborn';
        return 'urgent_rescue';
    }
    if ((mistake.reviewCount ?? 0) >= 2 || lapses >= 2)
        return 'stubborn';
    if (mistake.uncertain || (mistake.causeTag && CARELESS_TAGS.has(mistake.causeTag)))
        return 'careless';
    return 'consolidate';
}
function computeMistakeQuadrants(mistakes = [], fsrsStates = {}, nowMs = Date.now()) {
    const buckets = {
        urgent_rescue: [],
        stubborn: [],
        careless: [],
        consolidate: [],
    };
    for (const m of mistakes) {
        if (m.mastered)
            continue;
        const q = classifyMistakeQuadrant(m, fsrsStates[`mistake:${m.id}`], nowMs);
        buckets[q].push(m.id);
    }
    return [
        {
            id: 'urgent_rescue',
            label: '急救红区',
            desc: '已过遗忘临界线或提取率偏低，建议立即抢救',
            count: buckets.urgent_rescue.length,
            mistakeIds: buckets.urgent_rescue,
        },
        {
            id: 'stubborn',
            label: '顽固反复',
            desc: '重练 ≥2 次或 FSRS 多次遗忘，需抓同考点变式',
            count: buckets.stubborn.length,
            mistakeIds: buckets.stubborn,
        },
        {
            id: 'careless',
            label: '审题 / 蒙对',
            desc: '看错时间单位、粗心或答对但勾选不确定',
            count: buckets.careless.length,
            mistakeIds: buckets.careless,
        },
        {
            id: 'consolidate',
            label: '低频稳固',
            desc: '当前记忆较稳，按 FSRS 周期自然复测即可',
            count: buckets.consolidate.length,
            mistakeIds: buckets.consolidate,
        },
    ];
}
function buildQuadrantRescueBatch(mistakes, fsrsStates = {}, quadrant, count = 10, nowMs = Date.now()) {
    if (!Number.isInteger(count) || count < 0) {
        throw new Error(`buildQuadrantRescueBatch: count 必须是不小于 0 的整数，当前为 ${String(count)}`);
    }
    if (count === 0)
        return { mistakeIds: [], questions: [] };
    const active = mistakes.filter((m) => !m.mastered && classifyMistakeQuadrant(m, fsrsStates[`mistake:${m.id}`], nowMs) === quadrant);
    const sliced = active.slice(0, Math.min(count, active.length));
    const mistakeIds = [];
    const questions = [];
    for (const m of sliced) {
        if (!m.questionSnapshot)
            continue;
        mistakeIds.push(m.id);
        questions.push({
            ...m.questionSnapshot,
            options: m.questionSnapshot.options ? m.questionSnapshot.options.map((o) => ({ ...o })) : undefined,
            hints: m.questionSnapshot.hints ? [...m.questionSnapshot.hints] : undefined,
        });
    }
    return { mistakeIds, questions };
}
