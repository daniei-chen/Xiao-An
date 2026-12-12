"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CURRENT_PAYLOAD_VERSION = exports.LEGACY_IDIOM_ID_ALIASES = exports.SYNC_LIMITS = exports.DEFAULT_PREFERENCES = exports.DEFAULT_PROFILE = void 0;
exports.createEmptyPayload = createEmptyPayload;
exports.normalizeIdiomProgress = normalizeIdiomProgress;
exports.sumRevealedLectureBlanks = sumRevealedLectureBlanks;
exports.customMemoryCardFsrsKey = customMemoryCardFsrsKey;
exports.canonicalFsrsCardKey = canonicalFsrsCardKey;
exports.sanitizeImportedPayload = sanitizeImportedPayload;
exports.migratePayload = migratePayload;
exports.mergeSyncPayloadsWithStats = mergeSyncPayloadsWithStats;
exports.mergeSyncPayloads = mergeSyncPayloads;
exports.mergeAuxiliaryState = mergeAuxiliaryState;
exports.computeReviewSummary = computeReviewSummary;
exports.computeDailyTrends = computeDailyTrends;
exports.computeWeaknessRanking = computeWeaknessRanking;
exports.computeHeatmap28Days = computeHeatmap28Days;
exports.computeAbilityRadar = computeAbilityRadar;
exports.findComparablePreviousRecord = findComparablePreviousRecord;
exports.computeWeeklyGrowthSnapshot = computeWeeklyGrowthSnapshot;
exports.formatMistakesForExport = formatMistakesForExport;
// 讲义挖空数索引刻意来自 lectureMeta（轻量元数据），不要改成从 markLecture 引入：
// storage 被首屏 import，引入 markLecture 会把 32 万字讲义正文拖回首屏。
const lectureMeta_js_1 = require("./lectureMeta.js");
exports.DEFAULT_PROFILE = {
    nickname: '上岸同学',
    avatarPreset: 'xiaoan',
    authProvider: 'local',
    updatedAt: 0,
};
exports.DEFAULT_PREFERENCES = {
    theme: 'system',
    keypadOrder: 'asc',
    stylusMode: false,
    quickFeedback: false,
    soundEnabled: true,
    serverUrl: '',
    syncKey: '',
    keypadScale: 1,
    keypadOffsetX: 0,
    targetExamName: '',
    targetExamDate: '',
    toleranceScale: 'standard',
    dailyMinutesBudget: 5,
};
function createEmptyPayload() {
    return {
        version: 3,
        updatedAt: 0,
        resetAt: 0,
        profile: { ...exports.DEFAULT_PROFILE },
        preferences: { ...exports.DEFAULT_PREFERENCES },
        records: [],
        mistakes: [],
        focusSessions: [],
        cognitiveScores: [],
        mockExams: [],
        idiomProgress: {},
        idiomXp: 0,
        idiomBestStreak: 0,
        customIdioms: [],
        shenlunSavedIds: [],
        shenlunMasteredIds: [],
        theoryProgress: {},
        lectureProgress: {},
        planTodos: [],
        // 从未打卡：显式给 undefined（键存在但无值），与 mergeDailyCheckIn「两侧都缺就返回 undefined」
        // 的口径一致——不凭空造一条 {streakDays:0} 记录。
        dailyCheckIn: undefined,
    };
}
/**
 * 各集合的合并上限（v0.0.7 S1）。
 *
 * 旧值 records 600 / mistakes 400 是静默截断：超出后最旧的条目直接消失，用户看不到任何提示。
 * 按陈陈的真实用法（每天 6 组练习、约 20 道错题、5 次专注、1 次模考、3 次思维训练）推算，
 * 旧值分别在第 100 天 / 第 20 天 / 第 60 天 / 第 120 天 / 第 130 天撞线——100 天备考期内必然发生。
 * 现在把上限提高到「100 天用量 + 约 25% 余量」，并且超出时把丢弃数量回传给调用方（绝不静默丢数据）。
 *
 * 体积估算（单条按实测均值）：记录 ≈ 300B、错题 ≈ 500B、专注 ≈ 200B、思维 ≈ 150B、模考 ≈ 400B，
 * 五项上限合计约 2.2MB，仍小于同步接口 4MB 的请求上限（core.test.mjs 有断言守住这个不等式）。
 */
exports.SYNC_LIMITS = {
    records: 1000,
    mistakes: 2500,
    focusSessions: 800,
    cognitiveScores: 500,
    mockExams: 200,
};
function mergeByIdWithDropped(a, b, maxItems, preferIncoming) {
    const map = new Map();
    for (const item of a)
        map.set(item.id, item);
    for (const item of b) {
        const existing = map.get(item.id);
        if (!existing) {
            map.set(item.id, item);
        }
        else {
            const existingTs = existing.timestamp ?? 0;
            const incomingTs = item.timestamp ?? 0;
            if (preferIncoming ? preferIncoming(item, existing) : incomingTs >= existingTs) {
                map.set(item.id, { ...existing, ...item });
            }
        }
    }
    const all = Array.from(map.values()).sort((x, y) => (y.timestamp ?? 0) - (x.timestamp ?? 0));
    return { items: all.slice(0, maxItems), dropped: Math.max(0, all.length - maxItems) };
}
function mergeById(a, b, maxItems = 500) {
    return mergeByIdWithDropped(a, b, maxItems).items;
}
/**
 * 成语 id 改名迁移表（旧 id → 当前 id）。
 *
 * `idiomProgress` 以 id 为键，词形修正顺带改名后，老存档里的旧 id 会变成孤儿：
 * 复习次数、正确率、艾宾浩斯下次复习时间全部「白学」。所以每一项改名都必须登记在这里，
 * 读取 / 合并进度时统一归一到当前 id。只允许追加，不要删旧键（删了就等于丢老用户数据）。
 *
 * - 敝履 → 敝屣：敝屣 = 破鞋，语本《孟子》。
 * - 百家齐放 → 百花齐放：释义本就是「各色的鲜花一齐开放」。
 */
exports.LEGACY_IDIOM_ID_ALIASES = {
    'id_48_视如敝履': 'id_48_视如敝屣',
    'id_66_百家齐放': 'id_66_百花齐放',
};
function canonicalIdiomId(id) {
    return exports.LEGACY_IDIOM_ID_ALIASES[id] ?? id;
}
/**
 * 同一成语的新旧两条进度撞在一起时怎么合：
 * - 掌握度类字段（level / seenCount / correctCount / wrongCount）一律取两者最大值：
 *   掌握等级是用户真实积累，不能因为另一侧「只复习过一次」就退回 level 1。
 * - lastSeenAt 取更近（更大）的一次，nextReviewAt 用最近一次复习产生的排程，
 *   避免刚复习完的任务又被更早的旧排程拉回「待复习」。
 * - 其余字段（streak / slashed / 提示计数）跟随最近一次复习的那一侧。
 */
function mergeAliasedIdiomState(a, b) {
    const aLast = a.lastSeenAt ?? 0;
    const bLast = b.lastSeenAt ?? 0;
    const newest = bLast >= aLast ? b : a;
    return {
        ...newest,
        level: Math.max(a.level ?? 0, b.level ?? 0),
        seenCount: Math.max(a.seenCount ?? 0, b.seenCount ?? 0),
        correctCount: Math.max(a.correctCount ?? 0, b.correctCount ?? 0),
        wrongCount: Math.max(a.wrongCount ?? 0, b.wrongCount ?? 0),
        lastSeenAt: Math.max(aLast, bLast),
        // 最近一次复习的排程更可信；两侧时间完全相同时取较晚的排程（不提前催复习）。
        nextReviewAt: aLast === bLast
            ? Math.max(a.nextReviewAt ?? 0, b.nextReviewAt ?? 0)
            : (newest.nextReviewAt ?? 0),
    };
}
/**
 * 把 `idiomProgress` 里的旧 id 归一到当前 id（无损迁移）。
 * 新旧 id 同时存在时按 {@link mergeAliasedIdiomState} 合并，输出只剩新 id，旧键不再残留。
 */
function normalizeIdiomProgress(progress) {
    const out = {};
    for (const [rawId, state] of Object.entries(progress ?? {})) {
        const id = canonicalIdiomId(rawId);
        const normalized = id === rawId ? state : { ...state, idiomId: id };
        const prev = out[id];
        out[id] = prev ? mergeAliasedIdiomState(prev, normalized) : normalized;
    }
    return out;
}
function mergeIdiomProgress(a, b) {
    // 先各自归一：本地可能是旧 id、云端可能已是新 id，不归一就会并存成两份孤儿进度。
    const out = normalizeIdiomProgress(a);
    for (const [id, incoming] of Object.entries(normalizeIdiomProgress(b))) {
        const prev = out[id];
        if (!prev) {
            out[id] = incoming;
        }
        else {
            // 与 mergeAliasedIdiomState 同一套语义：掌握度取 max，排程跟最近一次复习。
            const aLast = prev.lastSeenAt ?? 0;
            const bLast = incoming.lastSeenAt ?? 0;
            const newest = bLast >= aLast ? incoming : prev;
            out[id] = {
                ...newest,
                level: Math.max(prev.level ?? 0, incoming.level ?? 0),
                seenCount: Math.max(prev.seenCount ?? 0, incoming.seenCount ?? 0),
                correctCount: Math.max(prev.correctCount ?? 0, incoming.correctCount ?? 0),
                wrongCount: Math.max(prev.wrongCount ?? 0, incoming.wrongCount ?? 0),
                lastSeenAt: Math.max(aLast, bLast),
                nextReviewAt: aLast === bLast
                    ? Math.max(prev.nextReviewAt ?? 0, incoming.nextReviewAt ?? 0)
                    : (newest.nextReviewAt ?? 0),
            };
        }
    }
    return out;
}
function mergeTheoryProgress(a, b) {
    const out = { ...a };
    for (const [id, incoming] of Object.entries(b)) {
        const prev = out[id];
        if (!prev) {
            out[id] = incoming;
        }
        else {
            out[id] = {
                cardId: id,
                readCount: Math.max(prev.readCount ?? 0, incoming.readCount ?? 0),
                lastReadAt: Math.max(prev.lastReadAt ?? 0, incoming.lastReadAt ?? 0),
                saved: Boolean(prev.saved || incoming.saved),
                quizPassed: Boolean(prev.quizPassed || incoming.quizPassed),
                nextReviewAt: Math.max(prev.nextReviewAt ?? 0, incoming.nextReviewAt ?? 0) || undefined,
            };
        }
    }
    return out;
}
function mergeLectureProgress(a, b) {
    const out = { ...a };
    for (const [id, incoming] of Object.entries(b)) {
        const prev = out[id];
        if (!prev) {
            out[id] = incoming;
        }
        else {
            out[id] = {
                topicId: id,
                revealedCount: Math.max(prev.revealedCount ?? 0, incoming.revealedCount ?? 0),
                totalBlanks: Math.max(prev.totalBlanks ?? 0, incoming.totalBlanks ?? 0),
                lastStudiedAt: Math.max(prev.lastStudiedAt ?? 0, incoming.lastStudiedAt ?? 0),
                mastered: Boolean(prev.mastered || incoming.mastered),
            };
        }
    }
    return out;
}
/** 当前讲义专题的挖空数索引：topicId → 该专题现在真实有几处挖空。 */
const CURRENT_LECTURE_BLANK_COUNTS = new Map(Object.entries(lectureMeta_js_1.MARK_LECTURE_TOPIC_BLANKS));
/**
 * 汇总「已翻考点」数（读取/展示侧夹紧版）。
 *
 * 存档里的 `totalBlanks` 记录的是写入当时专题的挖空数：`mk_27` 从 35 调整为 33 后，
 * 改版前翻过该专题的老存档仍然存着 35。合并层 `mergeLectureProgress` 对 totalBlanks 取
 * `Math.max`（语义是「两台设备取较大值」，必须保留），它永远降不下来；而聚合处若直接
 * 按 `min(revealedCount, 存档 totalBlanks)` 求和，全专题完成时就会显示 `1824/1822`（超过总数）。
 *
 * 因此不改合并语义、也不做破坏性迁移（老存档一旦被改写会破坏 v3 存档的「无损」断言），
 * 只在读取/展示时按「当前专题 blankCount」夹紧：每专题贡献 `min(已翻, min(存档总数, 当前总数))`。
 * 当前题库里没有的专题（例如已下线的专题）按存档值兜底，行为与旧代码一致。
 */
function sumRevealedLectureBlanks(progress) {
    if (!progress)
        return 0;
    let sum = 0;
    for (const [topicId, state] of Object.entries(progress)) {
        if (!state)
            continue;
        const storedTotal = state.totalBlanks ?? 0;
        const currentTotal = CURRENT_LECTURE_BLANK_COUNTS.get(topicId);
        const cap = currentTotal === undefined ? storedTotal : Math.min(storedTotal, currentTotal);
        sum += Math.min(state.revealedCount ?? 0, cap);
    }
    return sum;
}
function mergeProfile(local, remote) {
    const a = { ...exports.DEFAULT_PROFILE, ...(local ?? {}) };
    const b = { ...exports.DEFAULT_PROFILE, ...(remote ?? {}) };
    return (b.updatedAt ?? 0) > (a.updatedAt ?? 0) ? { ...a, ...b } : { ...b, ...a };
}
/**
 * 打卡状态合并（v0.0.8）。
 *
 * 与 `idiomXp` / `idiomBestStreak` 同口径：**没有时间戳，水位管不到，合并永远取最大**。
 * 天数取最大是「不归零」留存设计的核心——用户点一次「清空学习记录」不该抹掉 60 天坚持。
 *
 * 脏数据一律归零而不是透传：负数天数、非数字 todayDone、非字符串日期都按 0 / '' 处理。
 * 两侧都缺字段时返回 undefined（保持「从未打卡」语义，不凭空造一条 0 值记录）。
 */
function mergeDailyCheckIn(local, remote) {
    if (!local && !remote)
        return undefined;
    const pick = (v) => ({
        streakDays: typeof v?.streakDays === 'number' && Number.isFinite(v.streakDays) && v.streakDays > 0
            ? Math.floor(v.streakDays)
            : 0,
        lastCheckInDate: typeof v?.lastCheckInDate === 'string' ? v.lastCheckInDate : '',
        todayDone: typeof v?.todayDone === 'number' && Number.isFinite(v.todayDone) && v.todayDone > 0
            ? Math.floor(v.todayDone)
            : 0,
    });
    const a = pick(local);
    const b = pick(remote);
    return {
        streakDays: Math.max(a.streakDays, b.streakDays),
        // 日期串 YYYY-MM-DD 字典序即时间序，直接比较即可
        lastCheckInDate: a.lastCheckInDate >= b.lastCheckInDate ? a.lastCheckInDate : b.lastCheckInDate,
        todayDone: Math.max(a.todayDone, b.todayDone),
    };
}
function mergeCustomIdioms(a, b) {
    const map = new Map();
    const byWord = new Map();
    for (const item of a) {
        if (!item || typeof item.id !== 'string' || !item.word)
            continue;
        const key = item.word.trim();
        map.set(item.id, item);
        byWord.set(key, item.id);
    }
    for (const item of b) {
        if (!item || typeof item.id !== 'string' || !item.word)
            continue;
        const key = item.word.trim();
        const existingId = byWord.get(key);
        if (existingId && existingId !== item.id) {
            const prev = map.get(existingId);
            if (prev && (item.createdAt ?? 0) > (prev.createdAt ?? 0)) {
                map.delete(existingId);
                map.set(item.id, item);
                byWord.set(key, item.id);
            }
            continue;
        }
        map.set(item.id, item);
        byWord.set(key, item.id);
    }
    return Array.from(map.values())
        .sort((x, y) => (y.createdAt ?? 0) - (x.createdAt ?? 0))
        .slice(0, 300);
}
/**
 * 规范化的私人记忆卡 FSRS 键值，统一跨模块与云同步存储前缀。
 */
function customMemoryCardFsrsKey(cardId) {
    return `custom_card:${cardId}`;
}
/**
 * 统一将历史私人卡前缀 cmem: / custom_memory_card: 归一为规范键 custom_card:<id>。
 */
function canonicalFsrsCardKey(rawCardId) {
    if (rawCardId.startsWith('cmem:')) {
        return customMemoryCardFsrsKey(rawCardId.slice('cmem:'.length));
    }
    if (rawCardId.startsWith('custom_memory_card:')) {
        return customMemoryCardFsrsKey(rawCardId.slice('custom_memory_card:'.length));
    }
    return rawCardId;
}
function canonicalFsrsCardId(rawCardId) {
    return canonicalFsrsCardKey(rawCardId);
}
function sanitizeFsrsStatesMap(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        return undefined;
    const out = {};
    for (const [rawKey, val] of Object.entries(raw)) {
        if (!rawKey || FORBIDDEN_KEYS.has(rawKey) || rawKey.length > 160)
            continue;
        if (!val || typeof val !== 'object' || Array.isArray(val))
            continue;
        const obj = val;
        const stability = Number(obj.stability);
        const difficulty = Number(obj.difficulty);
        const reps = Number(obj.reps ?? 0);
        const lapses = Number(obj.lapses ?? 0);
        const lastReviewAt = Number(obj.lastReviewAt ?? 0);
        const dueAt = Number(obj.dueAt ?? 0);
        if (!Number.isFinite(stability) || !Number.isFinite(difficulty) || !Number.isFinite(lastReviewAt) || !Number.isFinite(dueAt)) {
            continue;
        }
        const cardId = canonicalFsrsCardId(rawKey);
        if (FORBIDDEN_KEYS.has(cardId))
            continue;
        const nextState = {
            cardId,
            stability,
            difficulty,
            reps: Number.isFinite(reps) ? Math.max(0, Math.round(reps)) : 0,
            lapses: Number.isFinite(lapses) ? Math.max(0, Math.round(lapses)) : 0,
            lastReviewAt,
            dueAt,
        };
        const prev = out[cardId];
        if (!prev || nextState.lastReviewAt >= prev.lastReviewAt) {
            out[cardId] = nextState;
        }
    }
    return Object.keys(out).length > 0 ? out : undefined;
}
function sanitizeCustomClozeNotesList(raw) {
    if (!Array.isArray(raw))
        return undefined;
    const map = new Map();
    for (const item of raw) {
        if (!item || typeof item !== 'object' || Array.isArray(item))
            continue;
        const n = item;
        if (typeof n.id !== 'string' || !n.id.trim() || typeof n.rawText !== 'string')
            continue;
        const note = {
            id: n.id.trim().slice(0, 80),
            title: typeof n.title === 'string' && n.title.trim() ? n.title.trim().slice(0, 120) : '挖空笔记',
            rawText: n.rawText.slice(0, 4000),
            createdAt: typeof n.createdAt === 'number' && Number.isFinite(n.createdAt) ? n.createdAt : 0,
            updatedAt: typeof n.updatedAt === 'number' && Number.isFinite(n.updatedAt) ? n.updatedAt : 0,
        };
        const prev = map.get(note.id);
        if (!prev || note.updatedAt >= prev.updatedAt)
            map.set(note.id, note);
    }
    if (map.size === 0)
        return undefined;
    return Array.from(map.values())
        .sort((x, y) => (y.updatedAt ?? 0) - (x.updatedAt ?? 0))
        .slice(0, 200);
}
function sanitizeImportedPayload(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        return null;
    const obj = raw;
    const hasKnownKey = 'records' in obj ||
        'mistakes' in obj ||
        'preferences' in obj ||
        'idiomProgress' in obj ||
        'focusSessions' in obj ||
        'theoryProgress' in obj ||
        'customIdioms' in obj ||
        'planTodos' in obj ||
        'auxiliaryState' in obj ||
        'fsrsStates' in obj ||
        'customClozeNotes' in obj;
    if (!hasKnownKey)
        return null;
    const base = createEmptyPayload();
    const safeArray = (val, check) => Array.isArray(val) ? val.filter(check) : [];
    const isObjWithId = (x) => Boolean(x && typeof x === 'object' && typeof x.id === 'string');
    const isValidPlanTodo = (x) => isObjWithId(x) &&
        typeof x.title === 'string' &&
        typeof x.date === 'string';
    const now = Date.now();
    const fsrsStatesClean = sanitizeFsrsStatesMap(obj.fsrsStates);
    const customClozeClean = sanitizeCustomClozeNotesList(obj.customClozeNotes);
    return {
        ...base,
        version: typeof obj.version === 'number' && Number.isFinite(obj.version) ? obj.version : base.version,
        updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : now,
        // 删除水位：只接受「过去」的时间。resetAt = T 表示「T 之前的数据已删除」，未来值在语义上
        // 不成立（时钟超前 / 手工改过 / 从时间不准的设备导出）。若像以前那样 clamp 到 now，等于按
        // 「此刻」过滤，导入前的全部历史会被一票清空——保护不成立。故未来值一律判为非法 → 0
        // （不过滤），与 merge 层 toResetWatermark「非法值 → 0，宁可少删也不误删」的口径一致。
        // 不加 5 分钟容差：窗口内的合法水位（刚清空即导出）会被误判为 0，导致清空语义丢失、旧数据反而复活。
        resetAt: typeof obj.resetAt === 'number' && Number.isFinite(obj.resetAt) && obj.resetAt > 0 && obj.resetAt <= now
            ? obj.resetAt
            : 0,
        preferences: obj.preferences && typeof obj.preferences === 'object' && !Array.isArray(obj.preferences)
            ? { ...exports.DEFAULT_PREFERENCES, ...obj.preferences }
            : { ...exports.DEFAULT_PREFERENCES },
        records: safeArray(obj.records, isObjWithId),
        mistakes: safeArray(obj.mistakes, isObjWithId),
        focusSessions: safeArray(obj.focusSessions, isObjWithId),
        cognitiveScores: safeArray(obj.cognitiveScores, isObjWithId),
        mockExams: safeArray(obj.mockExams, isObjWithId),
        idiomProgress: normalizeIdiomProgress(obj.idiomProgress && typeof obj.idiomProgress === 'object' && !Array.isArray(obj.idiomProgress)
            ? obj.idiomProgress
            : {}),
        idiomXp: typeof obj.idiomXp === 'number' && Number.isFinite(obj.idiomXp) ? obj.idiomXp : 0,
        idiomBestStreak: typeof obj.idiomBestStreak === 'number' && Number.isFinite(obj.idiomBestStreak)
            ? obj.idiomBestStreak
            : 0,
        customIdioms: safeArray(obj.customIdioms, (x) => isObjWithId(x) && typeof x.word === 'string'),
        shenlunSavedIds: Array.isArray(obj.shenlunSavedIds)
            ? obj.shenlunSavedIds.filter((s) => typeof s === 'string')
            : [],
        shenlunMasteredIds: Array.isArray(obj.shenlunMasteredIds)
            ? obj.shenlunMasteredIds.filter((s) => typeof s === 'string')
            : [],
        theoryProgress: obj.theoryProgress && typeof obj.theoryProgress === 'object' && !Array.isArray(obj.theoryProgress)
            ? obj.theoryProgress
            : {},
        lectureProgress: obj.lectureProgress && typeof obj.lectureProgress === 'object' && !Array.isArray(obj.lectureProgress)
            ? obj.lectureProgress
            : {},
        planTodos: safeArray(obj.planTodos, isValidPlanTodo).map((item) => {
            const cleanTag = typeof item.customTag === 'string' && item.customTag.trim()
                ? item.customTag.trim().slice(0, 20)
                : undefined;
            const cleanEnd = typeof item.endTime === 'string' && item.endTime.trim()
                ? item.endTime.trim()
                : undefined;
            return {
                ...item,
                mins: typeof item.mins === 'number' && Number.isFinite(item.mins) && item.mins >= 0
                    ? Math.round(item.mins)
                    : 25,
                done: Boolean(item.done),
                updatedAt: typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : 0,
                ...(cleanEnd ? { endTime: cleanEnd } : {}),
                ...(cleanTag ? { customTag: cleanTag } : {}),
                ...(item.deleted ? { deleted: true } : {}),
            };
        }),
        profile: obj.profile && typeof obj.profile === 'object' && !Array.isArray(obj.profile)
            ? { ...exports.DEFAULT_PROFILE, ...obj.profile }
            : { ...exports.DEFAULT_PROFILE },
        ...(fsrsStatesClean ? { fsrsStates: fsrsStatesClean } : {}),
        ...(customClozeClean ? { customClozeNotes: customClozeClean } : {}),
        ...(sanitizeAuxiliaryState(obj.auxiliaryState) ? { auxiliaryState: sanitizeAuxiliaryState(obj.auxiliaryState) } : {}),
        ...(sanitizeDeletedTombstones(obj.deletedTombstones, now)
            ? { deletedTombstones: sanitizeDeletedTombstones(obj.deletedTombstones, now) }
            : {}),
        ...(typeof obj.lastBackupExportAt === 'number' &&
            Number.isFinite(obj.lastBackupExportAt) &&
            obj.lastBackupExportAt > 0 &&
            obj.lastBackupExportAt <= now + 86400000
            ? { lastBackupExportAt: obj.lastBackupExportAt }
            : {}),
    };
}
const TOMBSTONE_MAX_ENTRIES = 1000;
const TOMBSTONE_TTL_MS = 180 * 86400000;
function sanitizeDeletedTombstones(raw, nowMs = Date.now()) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        return undefined;
    const cutoff = Math.max(0, nowMs - TOMBSTONE_TTL_MS);
    const entries = [];
    for (const [k, v] of Object.entries(raw)) {
        if (!k || FORBIDDEN_KEYS.has(k) || k.length > 120)
            continue;
        if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0)
            continue;
        const ts = Math.min(v, nowMs);
        if (ts < cutoff)
            continue;
        entries.push([k, ts]);
    }
    if (entries.length === 0)
        return undefined;
    entries.sort((a, b) => b[1] - a[1]);
    const out = {};
    for (const [k, v] of entries.slice(0, TOMBSTONE_MAX_ENTRIES)) {
        out[k] = v;
    }
    return out;
}
function mergeDeletedTombstones(a, b, nowMs = Date.now()) {
    const sa = sanitizeDeletedTombstones(a, nowMs);
    const sb = sanitizeDeletedTombstones(b, nowMs);
    if (!sa && !sb)
        return undefined;
    const combined = { ...(sa ?? {}) };
    for (const [k, v] of Object.entries(sb ?? {})) {
        const prev = combined[k] ?? 0;
        if (v > prev)
            combined[k] = v;
    }
    return sanitizeDeletedTombstones(combined, nowMs);
}
function sanitizeIdList(raw, maxLen = 300) {
    if (!Array.isArray(raw))
        return undefined;
    const out = [];
    const seen = new Set();
    for (const item of raw) {
        if (typeof item !== 'string')
            continue;
        const trimmed = item.trim();
        if (!trimmed || seen.has(trimmed))
            continue;
        seen.add(trimmed);
        out.push(trimmed);
        if (out.length >= maxLen)
            break;
    }
    return out.length > 0 ? out : undefined;
}
function sanitizeWorkshopDrafts(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        return undefined;
    const out = {};
    let count = 0;
    for (const [k, v] of Object.entries(raw)) {
        if (!k || k === '__proto__' || k === 'constructor' || k === 'prototype')
            continue;
        if (typeof v !== 'string')
            continue;
        const text = v.slice(0, 6000);
        if (!text.trim())
            continue;
        out[k] = text;
        count++;
        if (count >= 80)
            break;
    }
    return count > 0 ? out : undefined;
}
function sanitizeDrillPrefs(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        return undefined;
    const obj = raw;
    const out = {};
    if (typeof obj.fastFlow === 'boolean')
        out.fastFlow = obj.fastFlow;
    if (typeof obj.paceSec === 'number' && Number.isFinite(obj.paceSec) && obj.paceSec >= 0) {
        out.paceSec = obj.paceSec;
    }
    if (typeof obj.timedSec === 'number' && Number.isFinite(obj.timedSec) && obj.timedSec >= 0) {
        out.timedSec = obj.timedSec;
    }
    if (obj.readingDensity === 'compact' || obj.readingDensity === 'comfort' || obj.readingDensity === 'large') {
        out.readingDensity = obj.readingDensity;
    }
    if (typeof obj.oledBlack === 'boolean')
        out.oledBlack = obj.oledBlack;
    if (typeof obj.dailyGoalQuestions === 'number' &&
        Number.isFinite(obj.dailyGoalQuestions) &&
        Number.isInteger(obj.dailyGoalQuestions)) {
        out.dailyGoalQuestions = Math.max(5, Math.min(100, obj.dailyGoalQuestions));
    }
    if (typeof obj.sprintMode === 'boolean')
        out.sprintMode = obj.sprintMode;
    if (obj.dailyComboMinutes === 5 || obj.dailyComboMinutes === 10 || obj.dailyComboMinutes === 15) {
        out.dailyComboMinutes = obj.dailyComboMinutes;
    }
    if (typeof obj.oneHandMode === 'boolean')
        out.oneHandMode = obj.oneHandMode;
    if (typeof obj.warmPaper === 'boolean')
        out.warmPaper = obj.warmPaper;
    if (typeof obj.bedtimeAudioMode === 'boolean')
        out.bedtimeAudioMode = obj.bedtimeAudioMode;
    return Object.keys(out).length > 0 ? out : undefined;
}
function sanitizeCustomMemoryCards(raw) {
    if (!Array.isArray(raw))
        return undefined;
    const map = new Map();
    for (const item of raw) {
        if (!item || typeof item !== 'object')
            continue;
        const obj = item;
        if (typeof obj.id !== 'string' || !obj.id.trim())
            continue;
        if (typeof obj.front !== 'string' || !obj.front.trim())
            continue;
        if (typeof obj.back !== 'string' || !obj.back.trim())
            continue;
        const createdAt = typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : 0;
        const updatedAt = typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : createdAt;
        const card = {
            id: obj.id.trim().slice(0, 80),
            front: obj.front.trim().slice(0, 240),
            back: obj.back.trim().slice(0, 600),
            tag: typeof obj.tag === 'string' && obj.tag.trim() ? obj.tag.trim().slice(0, 32) : '自建笔记',
            ...(typeof obj.deck === 'string' && obj.deck.trim() ? { deck: obj.deck.trim().slice(0, 32) } : {}),
            ...(typeof obj.mnemonic === 'string' && obj.mnemonic.trim() ? { mnemonic: obj.mnemonic.trim().slice(0, 160) } : {}),
            ...(obj.starred === true ? { starred: true } : {}),
            ...(typeof obj.source === 'string' && obj.source.trim() ? { source: obj.source.trim().slice(0, 80) } : {}),
            createdAt,
            updatedAt,
        };
        const prev = map.get(card.id);
        if (!prev || card.updatedAt >= prev.updatedAt) {
            map.set(card.id, card);
        }
    }
    if (map.size === 0)
        return undefined;
    return Array.from(map.values())
        .sort((x, y) => (y.updatedAt ?? 0) - (x.updatedAt ?? 0))
        .slice(0, 500);
}
function sanitizeDailyReminder(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        return undefined;
    const obj = raw;
    if (typeof obj.enabled !== 'boolean')
        return undefined;
    const hour = typeof obj.hour === 'number' && Number.isInteger(obj.hour) ? Math.max(0, Math.min(23, obj.hour)) : 20;
    const minute = typeof obj.minute === 'number' && Number.isInteger(obj.minute) ? Math.max(0, Math.min(59, obj.minute)) : 30;
    return { enabled: obj.enabled, hour, minute };
}
function sanitizeReflexSprintBest(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        return undefined;
    const obj = raw;
    const bestScore = typeof obj.bestScore === 'number' && Number.isFinite(obj.bestScore) && obj.bestScore >= 0
        ? Math.round(obj.bestScore)
        : -1;
    const bestStreak = typeof obj.bestStreak === 'number' && Number.isFinite(obj.bestStreak) && obj.bestStreak >= 0
        ? Math.round(obj.bestStreak)
        : 0;
    const bestAccuracy = typeof obj.bestAccuracy === 'number' && Number.isFinite(obj.bestAccuracy)
        ? Math.max(0, Math.min(100, Math.round(obj.bestAccuracy)))
        : 0;
    const avgMs = typeof obj.avgMs === 'number' && Number.isFinite(obj.avgMs) && obj.avgMs > 0
        ? Math.round(obj.avgMs)
        : 0;
    const totalRuns = typeof obj.totalRuns === 'number' && Number.isFinite(obj.totalRuns) && obj.totalRuns >= 0
        ? Math.round(obj.totalRuns)
        : 0;
    const updatedAt = typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) && obj.updatedAt > 0
        ? obj.updatedAt
        : 0;
    if (bestScore < 0 && totalRuns <= 0)
        return undefined;
    return {
        bestScore: Math.max(0, bestScore),
        bestStreak,
        bestAccuracy,
        avgMs,
        totalRuns,
        updatedAt,
    };
}
function sanitizeAuxiliaryState(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        return undefined;
    const obj = raw;
    const shenlunFormatPassedIds = sanitizeIdList(obj.shenlunFormatPassedIds);
    const shenlunWorkshopDrafts = sanitizeWorkshopDrafts(obj.shenlunWorkshopDrafts);
    const lectureBookmarks = sanitizeIdList(obj.lectureBookmarks);
    const lectureWeakIds = sanitizeIdList(obj.lectureWeakIds);
    const cheatsheetPins = sanitizeIdList(obj.cheatsheetPins);
    const microSeenIds = sanitizeIdList(obj.microSeenIds, 1200);
    const onboardingDone = typeof obj.onboardingDone === 'boolean' ? obj.onboardingDone : undefined;
    const drillPrefs = sanitizeDrillPrefs(obj.drillPrefs);
    const customMemoryCards = sanitizeCustomMemoryCards(obj.customMemoryCards);
    const dailyReminder = sanitizeDailyReminder(obj.dailyReminder);
    const reflexSprintBest = sanitizeReflexSprintBest(obj.reflexSprintBest);
    const updatedAt = typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) && obj.updatedAt > 0
        ? obj.updatedAt
        : undefined;
    if (!shenlunFormatPassedIds &&
        !shenlunWorkshopDrafts &&
        !lectureBookmarks &&
        !lectureWeakIds &&
        !cheatsheetPins &&
        !microSeenIds &&
        onboardingDone === undefined &&
        !drillPrefs &&
        !customMemoryCards &&
        !dailyReminder &&
        !reflexSprintBest &&
        updatedAt === undefined) {
        return undefined;
    }
    return {
        ...(shenlunFormatPassedIds ? { shenlunFormatPassedIds } : {}),
        ...(shenlunWorkshopDrafts ? { shenlunWorkshopDrafts } : {}),
        ...(lectureBookmarks ? { lectureBookmarks } : {}),
        ...(lectureWeakIds ? { lectureWeakIds } : {}),
        ...(cheatsheetPins ? { cheatsheetPins } : {}),
        ...(microSeenIds ? { microSeenIds } : {}),
        ...(onboardingDone !== undefined ? { onboardingDone } : {}),
        ...(drillPrefs ? { drillPrefs } : {}),
        ...(customMemoryCards ? { customMemoryCards } : {}),
        ...(dailyReminder ? { dailyReminder } : {}),
        ...(reflexSprintBest ? { reflexSprintBest } : {}),
        ...(updatedAt !== undefined ? { updatedAt } : {}),
    };
}
/** 当前 SyncPayload 结构版本（迁移终点）。新增存档字段时递增。 */
exports.CURRENT_PAYLOAD_VERSION = 3;
/** SyncPayload 自身已定义的顶层字段名；其余字段视为「结构外数据」，迁移时原样保留。 */
const SYNC_PAYLOAD_KEYS = new Set([
    ...Object.keys(createEmptyPayload()),
    'auxiliaryState',
    'fsrsStates',
    'customClozeNotes',
    'deletedTombstones',
    'lastBackupExportAt',
]);
/** 迁移来自磁盘 / 用户导入的 JSON 时禁止写入的原型链键，避免原型污染。 */
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
function isPlainRecord(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
/**
 * 把任意历史版本的存档 JSON 迁移到当前结构（「升级无损」的唯一定义处）。
 *
 * 语义 = `sanitizeImportedPayload`（结构校验 + 缺省字段补齐）+ 结构外字段保留：
 * - 新结构有、旧存档没有的字段 → 取 `createEmptyPayload()` 的默认值；
 * - 旧存档有、新结构没有的字段 → 原位置保留（不塞进 preferences，避免与新字段互相污染）；
 * - `version` 统一写成 `CURRENT_PAYLOAD_VERSION`，标识已完成迁移。
 *
 * 注意：`sanitizeImportedPayload` 会丢弃「结构性非法」的条目（见其实现），
 * 这些条目本就不是合法的 PracticeRecord / MistakeItem 等，无法被任何 UI 使用；
 * 此处刻意不重复/放宽它的校验，避免把脏数据带进后续 merge。
 */
function migratePayload(raw) {
    const source = isPlainRecord(raw) ? raw : {};
    const migrated = sanitizeImportedPayload(raw) ?? createEmptyPayload();
    migrated.version = exports.CURRENT_PAYLOAD_VERSION;
    // 旧客户端 useAppStore.ts hydratePayload 里的硬编码迁移，收口到这里：
    // 2027 安徽省考笔试日期从 2027-03-13 更正为 2027-03-14。
    const prefs = migrated.preferences;
    if (prefs.targetExamName === '2027安徽省考' && prefs.targetExamDate === '2027-03-13') {
        prefs.targetExamDate = '2027-03-14';
    }
    // 结构外字段原样保留：升级不能因为「新版本不认识这个 key」就吞掉用户数据。
    const out = migrated;
    for (const [key, value] of Object.entries(source)) {
        if (SYNC_PAYLOAD_KEYS.has(key) || FORBIDDEN_KEYS.has(key) || value === undefined)
            continue;
        out[key] = value;
    }
    return migrated;
}
function toResetWatermark(value, policy = 'strict') {
    // 非法值一律按 0（不过滤）处理：宁可少删，也不能因为脏数据误删，或让过滤静默失效。
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)
        return 0;
    if (value <= Date.now())
        return value;
    // 未来水位的两种口径：
    // - strict（远端 / 导入 / 服务端 existing）：判 0。设备时钟超前时写下的 now + N 若被放行，
    //   会把服务端与所有设备的旧记录一次性清空，且未来 N 内新记录被持续过滤。
    // - clamp（本机存档）：截到 now，仍按「此刻之前视为已删除」过滤。用户确实清空过，只是
    //   之后 NTP / 手动校正把时钟拨回来了；若这里判 0，清空会被静默撤销，旧记录复活且合并
    //   结果写回本地，原副本不复存在。本机存档是用户自己的写入，不存在「一票清空别人数据」的风险。
    return policy === 'clamp' ? Date.now() : 0;
}
function mergeSyncPayloadsWithStats(local, remote, options = {}) {
    const nowMs = Date.now();
    const useRemotePrefs = (remote.updatedAt ?? 0) > (local.updatedAt ?? 0);
    const mergedTombstones = mergeDeletedTombstones(local.deletedTombstones, remote.deletedTombstones, nowMs);
    let tombstonesApplied = 0;
    // 删除水位：单调不减。任一侧清空过，另一侧的旧数据都不能复活。
    // 服务端 /api/account/sync 与 /api/sync 都不对入参做 sanitizeImportedPayload，脏值直达这里，
    // 所以必须自己挡住：字符串 / null / NaN / Infinity 会让 Math.max 得到 NaN → 过滤静默失效，
    // JSON 落库还会变成 null。
    // 注意：服务端的 local 是「库里已存的存档」，只能按 strict 处理；只有客户端合并自己的
    // 本地存档时才允许传 localResetAt: 'clamp'（见 toResetWatermark）。
    const resetAt = Math.max(toResetWatermark(local.resetAt, options.localResetAt ?? 'strict'), toResetWatermark(remote.resetAt));
    // 必须在 mergeById 之前过滤：它内部有 slice 截断，先合并再过滤会把「清空后新产生的记录」挤掉。
    const keep = (items) => resetAt > 0 ? items.filter((x) => (x.timestamp ?? 0) >= resetAt) : items;
    const keepMap = (map, readTs) => {
        if (resetAt <= 0)
            return map;
        const out = {};
        for (const [key, value] of Object.entries(map)) {
            if (readTs(value) >= resetAt)
                out[key] = value;
        }
        return out;
    };
    const records = mergeByIdWithDropped(keep(local.records ?? []), keep(remote.records ?? []), exports.SYNC_LIMITS.records, (incoming, existing) => /^(round_|context_)/.test(incoming.id) && incoming.totalCount !== existing.totalCount
        ? incoming.totalCount > existing.totalCount
        : incoming.timestamp >= existing.timestamp);
    const keepByTombstone = (kind, items, readTs) => {
        if (!mergedTombstones)
            return items;
        return items.filter((item) => {
            const deadAt = mergedTombstones[`${kind}:${item.id}`];
            if (!deadAt)
                return true;
            if (readTs(item) <= deadAt) {
                tombstonesApplied += 1;
                return false;
            }
            return true;
        });
    };
    const mistakes = mergeMistakesWithDropped(keepByTombstone('mistake', keep(local.mistakes ?? []), (m) => m.reviewUpdatedAt ?? m.lastRetryAt ?? m.timestamp ?? 0), keepByTombstone('mistake', keep(remote.mistakes ?? []), (m) => m.reviewUpdatedAt ?? m.lastRetryAt ?? m.timestamp ?? 0), exports.SYNC_LIMITS.mistakes);
    const focusSessions = mergeByIdWithDropped(keep(local.focusSessions ?? []), keep(remote.focusSessions ?? []), exports.SYNC_LIMITS.focusSessions);
    const cognitiveScores = mergeByIdWithDropped(keep(local.cognitiveScores ?? []), keep(remote.cognitiveScores ?? []), exports.SYNC_LIMITS.cognitiveScores);
    const mockExams = mergeByIdWithDropped(keepByTombstone('mockExam', keep(local.mockExams ?? []), (e) => e.timestamp ?? 0), keepByTombstone('mockExam', keep(remote.mockExams ?? []), (e) => e.timestamp ?? 0), exports.SYNC_LIMITS.mockExams);
    // 前向兼容：保留两侧的**未知顶层键**。
    // 为什么：合并输出是字面量对象，只带本版本认识的字段。新版客户端的字段遇到旧版服务端时，
    // 会被静默丢弃——服务端存不下、返回的 payload 也没有，客户端再把合并结果写回本地，
    // 这个字段就彻底丢了（跨版本同步的数据丢失）。
    // 做法：先展开未知键，再让下面的已知键字面量覆盖（已知键永远以合并逻辑为准）。
    // 风险边界：同步接口有 4MB 请求体上限（server 的 readJsonBody 默认值），不会无界增长。
    // 注意：不在 sanitizeImportedPayload 里删字段——那会破坏升级无损契约（见 13 号复核）。
    const KNOWN_TOP_KEYS = new Set([
        'version',
        'updatedAt',
        'resetAt',
        'profile',
        'preferences',
        'records',
        'mistakes',
        'focusSessions',
        'cognitiveScores',
        'mockExams',
        'idiomProgress',
        'idiomXp',
        'idiomBestStreak',
        'customIdioms',
        'shenlunSavedIds',
        'shenlunMasteredIds',
        'theoryProgress',
        'lectureProgress',
        'dailyCheckIn',
        'planTodos',
        'fsrsStates',
        'customClozeNotes',
        'auxiliaryState',
        'deletedTombstones',
        'lastBackupExportAt',
    ]);
    const unknownTop = {};
    const unknownSizes = new Map();
    let unknownTotalChars = 0;
    for (const src of [local, remote]) {
        if (!src || typeof src !== 'object')
            continue;
        for (const [key, value] of Object.entries(src)) {
            if (KNOWN_TOP_KEYS.has(key) || FORBIDDEN_KEYS.has(key) || value === undefined)
                continue;
            if (!(key in unknownTop) && unknownSizes.size >= 32)
                continue;
            let serializedLen = 0;
            try {
                serializedLen = JSON.stringify(value)?.length ?? 0;
            }
            catch {
                continue;
            }
            const prevLen = unknownSizes.get(key) ?? 0;
            if (unknownTotalChars - prevLen + serializedLen > 256 * 1024)
                continue;
            unknownTotalChars = unknownTotalChars - prevLen + serializedLen;
            unknownSizes.set(key, serializedLen);
            unknownTop[key] = value;
        }
    }
    return {
        payload: {
            ...unknownTop,
            version: Math.max(local.version ?? 3, remote.version ?? 3),
            updatedAt: Math.max(local.updatedAt ?? 0, remote.updatedAt ?? 0, Date.now()),
            resetAt,
            profile: mergeProfile(local.profile, remote.profile),
            preferences: useRemotePrefs
                ? { ...exports.DEFAULT_PREFERENCES, ...local.preferences, ...remote.preferences }
                : { ...exports.DEFAULT_PREFERENCES, ...remote.preferences, ...local.preferences },
            records: records.items,
            mistakes: mistakes.items,
            focusSessions: focusSessions.items,
            cognitiveScores: cognitiveScores.items,
            mockExams: mockExams.items,
            idiomProgress: keepMap(mergeIdiomProgress(local.idiomProgress ?? {}, remote.idiomProgress ?? {}), (v) => v.lastSeenAt ?? 0),
            idiomXp: Math.max(local.idiomXp ?? 0, remote.idiomXp ?? 0),
            idiomBestStreak: Math.max(local.idiomBestStreak ?? 0, remote.idiomBestStreak ?? 0),
            // customIdioms / shenlunSavedIds / shenlunMasteredIds 刻意不参与水位过滤：
            // 「清空学习记录」明确保留个人词条与申论收藏，删掉它们是数据损失而不是清理。
            customIdioms: mergeCustomIdioms(keepByTombstone('customIdiom', local.customIdioms ?? [], (c) => c.createdAt ?? 0), keepByTombstone('customIdiom', remote.customIdioms ?? [], (c) => c.createdAt ?? 0)),
            shenlunSavedIds: Array.from(new Set([...(local.shenlunSavedIds ?? []), ...(remote.shenlunSavedIds ?? [])])),
            shenlunMasteredIds: Array.from(new Set([...(local.shenlunMasteredIds ?? []), ...(remote.shenlunMasteredIds ?? [])])),
            theoryProgress: keepMap(mergeTheoryProgress(local.theoryProgress ?? {}, remote.theoryProgress ?? {}), (v) => v.lastReadAt ?? 0),
            lectureProgress: keepMap(mergeLectureProgress(local.lectureProgress ?? {}, remote.lectureProgress ?? {}), (v) => v.lastStudiedAt ?? 0),
            // 打卡状态与 idiomXp / idiomBestStreak 同类：**没有时间戳、水位管不到**，
            // 所以刻意不参与水位过滤，合并永远取最大——否则「清空学习记录」会把 60 天坚持归零，
            // 且清空后会被云端原样带回来（见本文件 mergeSyncPayloads 的客户端义务）。
            // 天数取最大（不归零是留存设计）、todayDone 取较大者、日期串取字典序较大者。
            dailyCheckIn: mergeDailyCheckIn(local.dailyCheckIn, remote.dailyCheckIn),
            // 计划列表不参与 resetAt 水位过滤（清空刷题记录不清未来排课），按 id + updatedAt 合并含软删除墓碑
            planTodos: keepByTombstone('todo', mergePlanTodos(local.planTodos ?? [], remote.planTodos ?? []), (t) => t.updatedAt ?? 0),
            ...(local.fsrsStates || remote.fsrsStates
                ? {
                    fsrsStates: keepMap(mergeFsrsStates(local.fsrsStates ?? {}, remote.fsrsStates ?? {}), (v) => v.lastReviewAt ?? 0),
                }
                : {}),
            ...(local.customClozeNotes || remote.customClozeNotes
                ? {
                    customClozeNotes: keepByTombstone('cloze', mergeCustomClozeNotes(local.customClozeNotes ?? [], remote.customClozeNotes ?? []), (n) => n.updatedAt ?? n.createdAt ?? 0),
                }
                : {}),
            ...(() => {
                const keepAux = (aux) => {
                    if (!aux)
                        return undefined;
                    if (resetAt > 0 && (aux.updatedAt ?? 0) < resetAt)
                        return undefined;
                    return aux;
                };
                const mergedAux = mergeAuxiliaryState(keepAux(local.auxiliaryState), keepAux(remote.auxiliaryState));
                if (!mergedAux)
                    return {};
                if (mergedAux.customMemoryCards && mergedTombstones) {
                    mergedAux.customMemoryCards = keepByTombstone('card', mergedAux.customMemoryCards, (c) => c.updatedAt ?? c.createdAt ?? 0);
                }
                return { auxiliaryState: mergedAux };
            })(),
            ...(mergedTombstones ? { deletedTombstones: mergedTombstones } : {}),
            ...(() => {
                const maxBackupAt = Math.max(local.lastBackupExportAt ?? 0, remote.lastBackupExportAt ?? 0);
                return maxBackupAt > 0 ? { lastBackupExportAt: maxBackupAt } : {};
            })(),
        },
        dropped: {
            records: records.dropped,
            mistakes: mistakes.dropped,
            focusSessions: focusSessions.dropped,
            cognitiveScores: cognitiveScores.dropped,
            mockExams: mockExams.dropped,
        },
        tombstonesApplied,
        ...(tombstonesApplied > 0 ? { mergedNotice: `已同步并过滤 ${tombstonesApplied} 条跨端删除记录` } : {}),
    };
}
/** 兼容旧调用点：只要合并结果，不要丢弃统计。 */
function mergeSyncPayloads(local, remote, options = {}) {
    return mergeSyncPayloadsWithStats(local, remote, options).payload;
}
function mergeMistakesWithDropped(a, b, maxItems) {
    const map = new Map();
    for (const m of a)
        map.set(m.id, m);
    for (const m of b) {
        const prev = map.get(m.id);
        if (!prev) {
            map.set(m.id, m);
        }
        else {
            const prevReviewAt = prev.reviewUpdatedAt ?? prev.lastRetryAt ?? 0;
            const currentReviewAt = m.reviewUpdatedAt ?? m.lastRetryAt ?? 0;
            const latestReview = prevReviewAt || currentReviewAt
                ? (currentReviewAt > prevReviewAt || (currentReviewAt === prevReviewAt && (m.lastRetryId ?? '') >= (prev.lastRetryId ?? '')) ? m : prev)
                : null;
            const mergedReview = Math.max(prev.reviewCount ?? 0, m.reviewCount ?? 0);
            const mergedNext = Math.max(prev.nextReviewAt ?? 0, m.nextReviewAt ?? 0);
            const mergedWrongCount = Math.max(prev.wrongCount ?? 0, m.wrongCount ?? 0, latestReview?.wrongCount ?? 0);
            const mergedStreak = latestReview
                ? latestReview.desensitizedStreak
                : Math.max(prev.desensitizedStreak ?? 0, m.desensitizedStreak ?? 0);
            const mergedDismissed = Boolean(prev.autoCardDismissed || m.autoCardDismissed);
            const causeTag = m.causeTag ?? prev.causeTag;
            const mergedMnemonic = latestReview?.userMnemonic ?? m.userMnemonic ?? prev.userMnemonic;
            const transferAttempts = new Map();
            for (const item of [prev, m]) {
                for (const attempt of Array.isArray(item.transferAttempts) ? item.transferAttempts : []) {
                    if (!attempt || typeof attempt.questionId !== 'string' || !Number.isFinite(attempt.answeredAt) || typeof attempt.correct !== 'boolean')
                        continue;
                    const prior = transferAttempts.get(attempt.questionId);
                    if (!prior || attempt.answeredAt < prior.answeredAt || (attempt.answeredAt === prior.answeredAt && !attempt.correct)) {
                        transferAttempts.set(attempt.questionId, attempt);
                    }
                }
            }
            const mergedItem = {
                ...prev,
                ...m,
                ...(transferAttempts.size > 0 ? { transferAttempts: [...transferAttempts.values()] } : {}),
                mastered: Boolean(prev.mastered || m.mastered),
                ...(prev.uncertain || m.uncertain ? { uncertain: true } : {}),
                ...(causeTag ? { causeTag } : {}),
                ...(mergedMnemonic ? { userMnemonic: mergedMnemonic } : {}),
                ...(mergedReview > 0 ? { reviewCount: mergedReview } : {}),
                ...(mergedNext > 0 ? { nextReviewAt: mergedNext } : {}),
                ...(mergedWrongCount > 0 ? { wrongCount: mergedWrongCount } : {}),
                ...(typeof mergedStreak === 'number' && mergedStreak > 0 ? { desensitizedStreak: mergedStreak } : {}),
                ...(mergedDismissed ? { autoCardDismissed: true } : {}),
                ...(latestReview ? {
                    mastered: latestReview.mastered,
                    reviewCount: latestReview.reviewCount,
                    nextReviewAt: latestReview.nextReviewAt,
                    lastRetryId: latestReview.lastRetryId,
                    lastRetryAt: latestReview.lastRetryAt,
                    reviewUpdatedAt: latestReview.reviewUpdatedAt,
                    ...(typeof latestReview.desensitizedStreak === 'number'
                        ? { desensitizedStreak: latestReview.desensitizedStreak }
                        : {}),
                } : {}),
            };
            if (mergedItem.mastered && (prev.snapshotCompacted || m.snapshotCompacted)) {
                delete mergedItem.questionSnapshot;
                mergedItem.snapshotCompacted = true;
            }
            else if (!mergedItem.mastered) {
                delete mergedItem.snapshotCompacted;
            }
            map.set(m.id, mergedItem);
        }
    }
    const all = Array.from(map.values()).sort((x, y) => y.timestamp - x.timestamp);
    return { items: all.slice(0, maxItems), dropped: Math.max(0, all.length - maxItems) };
}
function mergePlanTodos(a, b) {
    const map = new Map();
    for (const item of a) {
        if (item && typeof item.id === 'string')
            map.set(item.id, item);
    }
    for (const item of b) {
        if (!item || typeof item.id !== 'string')
            continue;
        const prev = map.get(item.id);
        if (!prev) {
            map.set(item.id, item);
            continue;
        }
        const prevTs = typeof prev.updatedAt === 'number' ? prev.updatedAt : 0;
        const nextTs = typeof item.updatedAt === 'number' ? item.updatedAt : 0;
        if (nextTs > prevTs) {
            map.set(item.id, item);
        }
        else if (nextTs === prevTs) {
            map.set(item.id, {
                ...prev,
                ...item,
                done: Boolean(prev.done || item.done),
                deleted: Boolean(prev.deleted || item.deleted) || undefined,
            });
        }
    }
    return Array.from(map.values())
        .sort((x, y) => (y.updatedAt ?? 0) - (x.updatedAt ?? 0) || y.date.localeCompare(x.date))
        .slice(0, 500);
}
function mergeFsrsStates(a, b) {
    const out = {};
    for (const side of [a, b]) {
        for (const [rawId, item] of Object.entries(side)) {
            if (!rawId || FORBIDDEN_KEYS.has(rawId) || !item || typeof item !== 'object')
                continue;
            const cardId = canonicalFsrsCardId(rawId);
            if (FORBIDDEN_KEYS.has(cardId))
                continue;
            const normalized = item.cardId === cardId ? item : { ...item, cardId };
            const prev = out[cardId];
            if (!prev || (normalized.lastReviewAt ?? 0) >= (prev.lastReviewAt ?? 0)) {
                out[cardId] = normalized;
            }
        }
    }
    return out;
}
function mergeCustomClozeNotes(a, b) {
    const map = new Map();
    for (const n of a) {
        if (n && typeof n.id === 'string')
            map.set(n.id, n);
    }
    for (const n of b) {
        if (!n || typeof n.id !== 'string')
            continue;
        const prev = map.get(n.id);
        if (!prev || (n.updatedAt ?? 0) >= (prev.updatedAt ?? 0)) {
            map.set(n.id, n);
        }
    }
    return Array.from(map.values())
        .sort((x, y) => (y.updatedAt ?? 0) - (x.updatedAt ?? 0))
        .slice(0, 200);
}
function mergeAuxiliaryState(a, b) {
    const sa = sanitizeAuxiliaryState(a);
    const sb = sanitizeAuxiliaryState(b);
    if (!sa && !sb)
        return undefined;
    if (!sa)
        return sb;
    if (!sb)
        return sa;
    const aTs = sa.updatedAt ?? 0;
    const bTs = sb.updatedAt ?? 0;
    const primary = bTs >= aTs ? sb : sa;
    const secondary = bTs >= aTs ? sa : sb;
    const mergeIds = (xs, ys, maxLen = 300) => {
        const merged = Array.from(new Set([...(xs ?? []), ...(ys ?? [])])).slice(0, maxLen);
        return merged.length > 0 ? merged : undefined;
    };
    const drafts = {};
    for (const [k, v] of Object.entries(secondary.shenlunWorkshopDrafts ?? {})) {
        if (v.trim())
            drafts[k] = v.slice(0, 6000);
    }
    for (const [k, v] of Object.entries(primary.shenlunWorkshopDrafts ?? {})) {
        if (v.trim())
            drafts[k] = v.slice(0, 6000);
    }
    const limitedDrafts = {};
    for (const [k, v] of Object.entries(drafts).slice(0, 80)) {
        limitedDrafts[k] = v;
    }
    const drillPrefs = {
        ...(secondary.drillPrefs ?? {}),
        ...(primary.drillPrefs ?? {}),
    };
    const mergedCards = sanitizeCustomMemoryCards([
        ...(secondary.customMemoryCards ?? []),
        ...(primary.customMemoryCards ?? []),
    ]);
    const mergedReminder = primary.dailyReminder ?? secondary.dailyReminder;
    const mergedSprintBest = (() => {
        const x = primary.reflexSprintBest;
        const y = secondary.reflexSprintBest;
        if (!x && !y)
            return undefined;
        if (!x)
            return y;
        if (!y)
            return x;
        const bestAvg = x.avgMs > 0 && y.avgMs > 0 ? Math.min(x.avgMs, y.avgMs) : Math.max(x.avgMs, y.avgMs);
        return {
            bestScore: Math.max(x.bestScore, y.bestScore),
            bestStreak: Math.max(x.bestStreak, y.bestStreak),
            bestAccuracy: Math.max(x.bestAccuracy, y.bestAccuracy),
            avgMs: bestAvg,
            totalRuns: Math.max(x.totalRuns, y.totalRuns),
            updatedAt: Math.max(x.updatedAt, y.updatedAt),
        };
    })();
    const shenlunFormatPassedIds = mergeIds(sa.shenlunFormatPassedIds, sb.shenlunFormatPassedIds);
    const lectureBookmarks = mergeIds(sa.lectureBookmarks, sb.lectureBookmarks);
    const lectureWeakIds = mergeIds(sa.lectureWeakIds, sb.lectureWeakIds);
    const cheatsheetPins = mergeIds(sa.cheatsheetPins, sb.cheatsheetPins);
    const microSeenIds = mergeIds(sa.microSeenIds, sb.microSeenIds, 1200);
    const onboardingDone = sa.onboardingDone || sb.onboardingDone ? true : undefined;
    const hasDrafts = Object.keys(limitedDrafts).length > 0;
    const hasPrefs = Object.keys(drillPrefs).length > 0;
    const maxUpdatedAt = Math.max(aTs, bTs);
    return {
        ...(shenlunFormatPassedIds ? { shenlunFormatPassedIds } : {}),
        ...(hasDrafts ? { shenlunWorkshopDrafts: limitedDrafts } : {}),
        ...(lectureBookmarks ? { lectureBookmarks } : {}),
        ...(lectureWeakIds ? { lectureWeakIds } : {}),
        ...(cheatsheetPins ? { cheatsheetPins } : {}),
        ...(microSeenIds ? { microSeenIds } : {}),
        ...(onboardingDone !== undefined ? { onboardingDone } : {}),
        ...(hasPrefs ? { drillPrefs } : {}),
        ...(mergedCards ? { customMemoryCards: mergedCards } : {}),
        ...(mergedReminder ? { dailyReminder: mergedReminder } : {}),
        ...(mergedSprintBest ? { reflexSprintBest: mergedSprintBest } : {}),
        ...(maxUpdatedAt > 0 ? { updatedAt: maxUpdatedAt } : {}),
    };
}
function mergeMistakes(a, b) {
    return mergeMistakesWithDropped(a, b, exports.SYNC_LIMITS.mistakes).items;
}
function computeReviewSummary(payload, nowMs = Date.now()) {
    const startOfDay = new Date(nowMs);
    startOfDay.setHours(0, 0, 0, 0);
    const todayStart = startOfDay.getTime();
    let totalQuestions = 0;
    let totalCorrect = 0;
    let totalDurationMs = 0;
    let todayQuestions = 0;
    for (const r of payload.records) {
        totalQuestions += r.totalCount;
        totalCorrect += r.correctCount;
        totalDurationMs += r.durationMs;
        if (r.timestamp >= todayStart) {
            todayQuestions += r.totalCount;
        }
    }
    let totalFocusSec = 0;
    let todayFocusSec = 0;
    for (const f of payload.focusSessions) {
        totalFocusSec += f.actualSeconds;
        if (f.timestamp >= todayStart) {
            todayFocusSec += f.actualSeconds;
        }
    }
    return {
        totalQuestions,
        totalCorrect,
        overallAccuracy: totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0,
        avgSecPerQuestion: totalQuestions > 0 ? Math.round((totalDurationMs / 1000 / totalQuestions) * 10) / 10 : 0,
        todayQuestions,
        todayFocusMinutes: Math.round(todayFocusSec / 60),
        totalFocusMinutes: Math.round(totalFocusSec / 60),
        activeMistakesCount: payload.mistakes.filter((m) => !m.mastered).length,
    };
}
function computeDailyTrends(records, days = 7, nowMs = Date.now()) {
    const result = [];
    const baseDate = new Date(nowMs);
    baseDate.setHours(0, 0, 0, 0);
    for (let offset = days - 1; offset >= 0; offset--) {
        const dayStart = baseDate.getTime() - offset * 86400000;
        const dayEnd = dayStart + 86400000;
        const d = new Date(dayStart);
        const label = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const dayRecords = records.filter((r) => r.timestamp >= dayStart && r.timestamp < dayEnd);
        const q = dayRecords.reduce((s, r) => s + r.totalCount, 0);
        const c = dayRecords.reduce((s, r) => s + r.correctCount, 0);
        const ms = dayRecords.reduce((s, r) => s + r.durationMs, 0);
        result.push({
            dateLabel: label,
            accuracy: q > 0 ? Math.round((c / q) * 100) : 0,
            avgSec: q > 0 ? Math.round((ms / 1000 / q) * 10) / 10 : 0,
            questions: q,
        });
    }
    return result;
}
function computeWeaknessRanking(records) {
    const map = new Map();
    for (const r of records) {
        const prev = map.get(r.subType) ?? {
            label: r.subTypeLabel,
            total: 0,
            correct: 0,
            ms: 0,
        };
        prev.total += r.totalCount;
        prev.correct += r.correctCount;
        prev.ms += r.durationMs;
        map.set(r.subType, prev);
    }
    return Array.from(map.entries())
        .map(([subType, s]) => ({
        subType,
        label: s.label,
        attempts: s.total,
        accuracy: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
        avgSec: s.total > 0 ? Math.round((s.ms / 1000 / s.total) * 10) / 10 : 0,
    }))
        .sort((a, b) => a.accuracy - b.accuracy || b.avgSec - a.avgSec);
}
function computeHeatmap28Days(records, nowMs = Date.now()) {
    const baseDate = new Date(nowMs);
    baseDate.setHours(0, 0, 0, 0);
    const cells = [];
    for (let offset = 27; offset >= 0; offset--) {
        const start = baseDate.getTime() - offset * 86400000;
        const end = start + 86400000;
        const d = new Date(start);
        const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const label = `${d.getMonth() + 1}/${d.getDate()}`;
        const count = records
            .filter((r) => r.timestamp >= start && r.timestamp < end)
            .reduce((s, r) => s + r.totalCount, 0);
        const level = count === 0 ? 0 : count < 10 ? 1 : count < 25 ? 2 : count < 50 ? 3 : 4;
        cells.push({ dateKey, label, count, level });
    }
    return cells;
}
function computeAbilityRadar(payload) {
    const calcAcc = (cat) => {
        const list = payload.records.filter((r) => r.category === cat);
        const tot = list.reduce((s, r) => s + r.totalCount, 0);
        if (tot === 0)
            return 0;
        const cor = list.reduce((s, r) => s + r.correctCount, 0);
        return Math.round((cor / tot) * 100);
    };
    const cogList = payload.cognitiveScores ?? [];
    const cogScore = cogList.length === 0
        ? 0
        : Math.min(100, Math.round(cogList.slice(0, 12).reduce((s, c) => s + Math.min(100, c.score), 0) / Math.min(12, cogList.length)));
    return [
        { id: 'basic_calc', label: '基础速算', score: calcAcc('basic_calc') },
        { id: 'data_analysis', label: '资料专项', score: calcAcc('data_analysis') },
        { id: 'one_table', label: '一表通算', score: calcAcc('one_table') },
        { id: 'number_series', label: '数字推理', score: calcAcc('number_series') },
        { id: 'cognitive', label: '思维敏捷', score: cogScore },
    ];
}
/**
 * Find the most recent comparable previous record for fair apples-to-apples speed/accuracy comparison:
 * Matches same category, subType, totalCount, and (when set) same toleranceScale/difficulty/answerMode.
 */
function findComparablePreviousRecord(records, current) {
    for (const r of records) {
        if (r.id === current.id)
            continue;
        if (r.category !== current.category)
            continue;
        if (r.subType !== current.subType)
            continue;
        if (r.totalCount !== current.totalCount)
            continue;
        if (current.toleranceScale && r.toleranceScale && r.toleranceScale !== current.toleranceScale) {
            continue;
        }
        if (current.difficulty && r.difficulty && r.difficulty !== current.difficulty)
            continue;
        if (current.answerMode && r.answerMode && r.answerMode !== current.answerMode)
            continue;
        return r;
    }
    return null;
}
/**
 * Honest, verifiable 7-day lightweight growth summary:
 * - Never fabricates opaque scores or predicts exam points.
 * - Keeps objective quizzes strictly separate from self-rated flashcards.
 * - Compares speed only across strictly comparable same-spec drills.
 */
function computeWeeklyGrowthSnapshot(payload, nowMs = Date.now()) {
    const weekAgo = nowMs - 7 * 86400000;
    const recentRecs = payload.records.filter((r) => r.timestamp >= weekAgo);
    const recentFocus = payload.focusSessions.filter((f) => f.timestamp >= weekAgo);
    const dayKeys = new Set();
    const addDay = (ts) => {
        const d = new Date(ts);
        dayKeys.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
    };
    recentRecs.forEach((r) => addDay(r.timestamp));
    recentFocus.forEach((f) => addDay(f.timestamp));
    // Separate objective speed/calc drills from idiom quizzes and self-rated flashcards
    let speedQuestions = 0;
    let speedCorrect = 0;
    let idiomQuizReviewed = 0;
    let idiomCardSelfRated = 0;
    for (const r of recentRecs) {
        if (r.category === 'idioms') {
            if (r.subType === 'idiom_cards' || r.evaluationKind === 'self_rated') {
                idiomCardSelfRated += r.totalCount;
            }
            else {
                idiomQuizReviewed += r.totalCount;
            }
        }
        else if (r.category !== 'theory') {
            speedQuestions += r.totalCount;
            speedCorrect += r.correctCount;
        }
    }
    // Political theory reads this week
    const theoryMap = payload.theoryProgress ?? {};
    let theoryReadThisWeek = 0;
    let theorySavedTotal = 0;
    for (const st of Object.values(theoryMap)) {
        if (st.saved)
            theorySavedTotal++;
        if (st.lastReadAt >= weekAgo) {
            theoryReadThisWeek++;
            addDay(st.lastReadAt);
        }
    }
    const focusMinutesThisWeek = Math.round(recentFocus.reduce((s, f) => s + f.actualSeconds, 0) / 60);
    // Strictly comparable speed deltas (same subType + count + tolerance + difficulty)
    const calcRecs = payload.records.filter((r) => r.category === 'basic_calc' ||
        r.category === 'data_analysis' ||
        r.category === 'one_table' ||
        r.category === 'number_series');
    const seenSpecs = new Set();
    const comparableDeltas = [];
    for (const latest of calcRecs) {
        if (latest.timestamp < weekAgo)
            continue;
        const specKey = `${latest.category}|${latest.subType}|${latest.totalCount}|${latest.toleranceScale ?? 'std'}|${latest.difficulty ?? 'med'}|${latest.answerMode ?? 'fill'}`;
        if (seenSpecs.has(specKey))
            continue;
        seenSpecs.add(specKey);
        const prev = findComparablePreviousRecord(calcRecs, latest);
        if (!prev)
            continue;
        const latestSec = Math.round(latest.durationMs / 100) / 10;
        const prevSec = Math.round(prev.durationMs / 100) / 10;
        const savedSec = Math.round((prevSec - latestSec) * 10) / 10;
        const latestAcc = latest.totalCount > 0 ? Math.round((latest.correctCount / latest.totalCount) * 100) : 0;
        const prevAcc = prev.totalCount > 0 ? Math.round((prev.correctCount / prev.totalCount) * 100) : 0;
        comparableDeltas.push({
            label: latest.subTypeLabel,
            specText: `${latest.totalCount}题`,
            prevSec,
            latestSec,
            savedSec,
            latestAcc,
            prevAcc,
        });
        if (comparableDeltas.length >= 3)
            break;
    }
    const highlights = [];
    for (const d of comparableDeltas) {
        if (d.savedSec >= 1 && d.latestAcc >= d.prevAcc) {
            highlights.push(`同规格「${d.label}·${d.specText}」在正确率保持 ${d.latestAcc}% 时，用时缩短了 ${d.savedSec}s`);
        }
        else if (d.latestAcc > d.prevAcc) {
            highlights.push(`同规格「${d.label}·${d.specText}」正确率由 ${d.prevAcc}% 提升至 ${d.latestAcc}%`);
        }
    }
    if (idiomQuizReviewed > 0 || idiomCardSelfRated > 0) {
        const parts = [];
        if (idiomQuizReviewed > 0)
            parts.push(`辨析作答 ${idiomQuizReviewed} 词`);
        if (idiomCardSelfRated > 0)
            parts.push(`卡片回顾 ${idiomCardSelfRated} 词`);
        highlights.push(`近 7 天成语积累：${parts.join('，')}`);
    }
    if (theoryReadThisWeek > 0) {
        highlights.push(`近 7 天学习了 ${theoryReadThisWeek} 篇原文对照卡`);
    }
    if (focusMinutesThisWeek > 0) {
        highlights.push(`近 7 天累计专注 ${focusMinutesThisWeek} 分钟`);
    }
    return {
        activeDays: dayKeys.size,
        speedQuestions,
        speedObjectiveAcc: speedQuestions > 0 ? Math.round((speedCorrect / speedQuestions) * 100) : null,
        idiomQuizReviewed,
        idiomCardSelfRated,
        theoryReadThisWeek,
        theorySavedTotal,
        focusMinutesThisWeek,
        comparableDeltas,
        highlights,
    };
}
function formatMistakesForExport(mistakes) {
    const active = mistakes.filter((m) => !m.mastered);
    const target = active.length > 0 ? active : mistakes;
    const lines = [
        `# 小岸 · 错题复盘清单（共 ${target.length} 题）`,
        `> 导出时间：${new Date().toLocaleString()}`,
        '',
    ];
    target.forEach((m, idx) => {
        lines.push(`## ${idx + 1}. [${m.subTypeLabel}] ${m.prompt}`);
        if (m.materialText) {
            lines.push(`- **题干材料**：${m.materialText.replace(/\n/g, ' ')}`);
        }
        lines.push(`- **错填**：${m.userAnswer} ｜ **正解**：${m.expectedAnswer}`);
        lines.push(`- **核心公式**：${m.formula}`);
        lines.push(`- **解析**：${m.explanation}`);
        lines.push('');
    });
    return lines.join('\n');
}
