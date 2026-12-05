"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CHECKIN_KEEP_KEYS = exports.DAILY_TASK_MAX_ITEMS = exports.SECONDS_PER_REVIEW_ITEM = exports.DAILY_REVIEW_CAP_MINUTES = exports.EXAM_TARGET_DATE = void 0;
exports.toLocalDateString = toLocalDateString;
exports.daysUntilExam = daysUntilExam;
exports.buildDailyTaskPlan = buildDailyTaskPlan;
exports.advanceCheckIn = advanceCheckIn;
exports.readCheckIn = readCheckIn;
const idioms_js_1 = require("./idioms.js");
/**
 * 今日任务卡（v0.0.8）。
 *
 * 为什么单独一个模块、且不改动现有函数签名：
 * `computeIdiomSummary` / `pickTodayTheoryCard` 等被首页与懒加载页共用，改签名要动全部调用点，
 * 风险高一个量级。这里只**新增**纯函数，旧函数照旧可用。
 *
 * 三层任务的语义（按优先级）：
 *   1. 到期复习 —— 艾宾浩斯排程到期的，必须先做，否则积压
 *   2. 薄弱项   —— 答错过的，趁热补
 *   3. 新学     —— 没学过的，补充增量
 *
 * 两条刻意的设计：
 *   - **到期复习封顶 10 分钟**：积压多时不把用户吓走。「今天做不完」比「今天没做」更伤留存，
 *     所以到点就截断，剩下的明天继续。
 *   - **不归零打卡**：用户点「清空学习记录」不该抹掉 60 天的坚持。打卡天数与今日完成状态
 *     与 `idiomXp` / `idiomBestStreak` 同类——没有时间戳、水位管不到，合并永远取最大，
 *     所以必须走「保留项」口径，否则清空后会被云端原样带回来（见 storage.ts 的客户端义务）。
 */
/** 2027 安徽省考预计日期。来源：官方公告未出，按往年 3 月中下旬推算，仅作倒计时参考。 */
exports.EXAM_TARGET_DATE = '2027-03-14';
/** 到期复习的时间上限（分钟）。到点截断，不劝退。 */
exports.DAILY_REVIEW_CAP_MINUTES = 10;
/** 单题估算耗时（秒）。用于把「封顶 10 分钟」换算成题量上限。 */
exports.SECONDS_PER_REVIEW_ITEM = 20;
/** 一天的最大任务量（三层合计），避免首日任务堆成山。 */
exports.DAILY_TASK_MAX_ITEMS = 30;
/** 把毫秒时间戳转成本地日期串 YYYY-MM-DD。 */
function toLocalDateString(ms) {
    const d = new Date(ms);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}
/**
 * 距离考试的天数（D-100 倒计时）。
 * 考试日期未出公告，按往年推算；负数表示已过。
 * @param nowMs 当前时间
 * @param targetDate 目标日期串 YYYY-MM-DD
 */
function daysUntilExam(nowMs, targetDate = exports.EXAM_TARGET_DATE) {
    const [y, m, d] = targetDate.split('-').map(Number);
    if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d))
        return 0;
    const target = new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
    const now = new Date(nowMs);
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
    return Math.round((target - todayStart) / 86400000);
}
/**
 * 计算今日任务三层。
 *
 * @param idiomProgress 成语进度
 * @param theoryProgress 理论卡进度
 * @param theoryCardIds 全部理论卡 id（用于算「未学」）
 * @param nowMs 当前时间（可注入，便于测试）
 */
function buildDailyTaskPlan(idiomProgress, theoryProgress, theoryCardIds, nowMs = Date.now()) {
    const idioms = Object.entries(idiomProgress ?? {});
    // ---- 第一层：到期复习 ----
    const dueIdioms = idioms.filter(([, st]) => (0, idioms_js_1.isIdiomDue)(st, nowMs));
    const dueTheory = (theoryProgress ?? {}) && Object.entries(theoryProgress ?? {})
        .filter(([, st]) => (st?.readCount ?? 0) > 0 && (st?.nextReviewAt ?? 0) > 0 && (st?.nextReviewAt ?? 0) <= nowMs);
    const rawReview = [
        ...dueIdioms.map(([id]) => ({ kind: 'review', id, estimatedSeconds: exports.SECONDS_PER_REVIEW_ITEM })),
        ...dueTheory.map(([id]) => ({ kind: 'review', id, estimatedSeconds: exports.SECONDS_PER_REVIEW_ITEM })),
    ];
    // 10 分钟封顶：到点截断，剩下的留给明天。
    const capSeconds = exports.DAILY_REVIEW_CAP_MINUTES * 60;
    const capCount = Math.max(1, Math.floor(capSeconds / exports.SECONDS_PER_REVIEW_ITEM));
    const reviewTruncated = rawReview.length > capCount;
    const review = rawReview.slice(0, capCount);
    const reviewBacklog = Math.max(0, rawReview.length - review.length);
    // ---- 第二层：薄弱项（排除已在复习层的）----
    const inReview = new Set(review.map((t) => t.id));
    const rawWeak = idioms
        .filter(([id, st]) => !inReview.has(id) && (0, idioms_js_1.isIdiomWeak)(st))
        .map(([id]) => ({ kind: 'weak', id, estimatedSeconds: exports.SECONDS_PER_REVIEW_ITEM }));
    // ---- 第三层：新学（没学过的理论卡）----
    const readTheory = new Set(Object.entries(theoryProgress ?? {})
        .filter(([, st]) => (st?.readCount ?? 0) > 0)
        .map(([id]) => id));
    const rawFresh = theoryCardIds
        .filter((id) => !readTheory.has(id))
        .map((id) => ({ kind: 'new', id, estimatedSeconds: exports.SECONDS_PER_REVIEW_ITEM }));
    // 总量封顶：三层合计不超过 DAILY_TASK_MAX_ITEMS。
    // 优先级：复习 > 薄弱 > 新学。超了先砍新学，新学砍完还超再砍薄弱——
    // 复习层永远不砍（到期复习是必须做的，砍掉等于让积压继续涨）。
    const remainingForWeak = Math.max(0, exports.DAILY_TASK_MAX_ITEMS - review.length);
    const weak = rawWeak.slice(0, remainingForWeak);
    const remainingForFresh = Math.max(0, exports.DAILY_TASK_MAX_ITEMS - review.length - weak.length);
    const fresh = rawFresh.slice(0, remainingForFresh);
    const total = review.length + weak.length + fresh.length;
    const totalSeconds = [...review, ...weak, ...fresh].reduce((s, t) => s + t.estimatedSeconds, 0);
    return {
        review,
        weak,
        fresh,
        totalItems: total,
        totalMinutes: Math.ceil(totalSeconds / 60),
        reviewTruncated,
        reviewBacklog,
    };
}
/**
 * 打卡推进：当天首次完成则 streak+1 并更新日期；同一天重复调用不重复加。
 *
 * 跨天规则：只判断「日期是否变化」，不要求连续——断一天不归零。
 * 归零是留存杀手；用户断签后看到 0 会直接放弃。
 */
function advanceCheckIn(prev, nowMs, doneDelta) {
    const today = toLocalDateString(nowMs);
    const base = prev ?? { streakDays: 0, lastCheckInDate: '', todayDone: 0 };
    if (base.lastCheckInDate === today) {
        return { ...base, todayDone: Math.max(0, base.todayDone + doneDelta) };
    }
    // 新的一天：天数 +1（不校验昨天是否打卡，连续性由「不归零」策略弱化）
    return {
        streakDays: base.streakDays + 1,
        lastCheckInDate: today,
        todayDone: Math.max(0, doneDelta),
    };
}
/**
 * 清空记录时该保留哪些字段。
 * 打卡天数与今日完成状态必须保留（同 idiomXp 口径）——否则用户点一次清空，
 * 60 天坚持归零，且清空后会被云端原样带回来。
 */
exports.CHECKIN_KEEP_KEYS = ['dailyCheckIn'];
/** 从存档里读打卡状态，缺字段时给安全默认值。 */
function readCheckIn(payload) {
    const raw = payload?.dailyCheckIn;
    return {
        streakDays: typeof raw?.streakDays === 'number' && Number.isFinite(raw.streakDays) && raw.streakDays > 0
            ? Math.floor(raw.streakDays)
            : 0,
        lastCheckInDate: typeof raw?.lastCheckInDate === 'string' ? raw.lastCheckInDate : '',
        todayDone: typeof raw?.todayDone === 'number' && Number.isFinite(raw.todayDone) && raw.todayDone > 0
            ? Math.floor(raw.todayDone)
            : 0,
    };
}
