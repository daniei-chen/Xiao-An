"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MARK_LECTURE_TOPIC_BLANKS = exports.MARK_LECTURE_META = void 0;
/**
 * Lightweight metadata for the Mark 2026-2027 lecture dataset.
 *
 * Kept in a dedicated module (deliberately WITHOUT "markLecture" in the filename) so the web
 * bundler keeps it in the first-screen chunk: the home page only needs these three counters,
 * while the 300KB+ lecture body stays in its own lazily-loaded chunk.
 *
 * core.test.mjs asserts these numbers against the real MARK_LECTURE_PARTS data.
 */
exports.MARK_LECTURE_META = {
    version: '2026.12.mark-v1',
    partCount: 14,
    topicCount: 55,
    totalBlanks: 1817,
};
/**
 * 每个专题当前真实有几处挖空（topicId → blankCount）。
 *
 * 存在的理由：老存档里的 `lectureProgress[topicId].totalBlanks` 记录的是写入当时的值
 * （`mk_27` 从 35 调整为 33 后，老存档仍是 35），合并层对 totalBlanks 取 Math.max 永不下降，
 * 展示时必须按「当前专题挖空数」夹紧，否则会显示 1824/1822。
 *
 * **刻意放在 lectureMeta 而不是 storage 里构建**：storage 被首屏 import，一旦它 import
 * markLecture，32 万字讲义正文会被拖回首屏（实测首屏 gzip 从 246KB 涨到 366KB，
 * 被 scripts/check-bundle-size.mjs 拦下）。core.test.mjs 断言这张表与真实数据逐项一致。
 */
exports.MARK_LECTURE_TOPIC_BLANKS = {
    "mk_01": 91,
    "mk_02": 112,
    "mk_03": 67,
    "mk_04": 111,
    "mk_05": 87,
    "mk_06": 38,
    "mk_07": 9,
    "mk_08": 23,
    "mk_09": 16,
    "mk_10": 19,
    "mk_11": 28,
    "mk_12": 25,
    "mk_13": 31,
    "mk_14": 6,
    "mk_15": 10,
    "mk_16": 28,
    "mk_17": 12,
    "mk_18": 25,
    "mk_19": 97,
    "mk_20": 38,
    "mk_21": 47,
    "mk_22": 4,
    "mk_23": 19,
    "mk_24": 32,
    "mk_25": 18,
    "mk_26": 15,
    "mk_27": 33,
    "mk_28": 7,
    "mk_29": 10,
    "mk_30": 9,
    "mk_31": 74,
    "mk_32": 14,
    "mk_33": 33,
    "mk_34": 27,
    "mk_35": 95,
    "mk_36": 26,
    "mk_37": 10,
    "mk_38": 28,
    "mk_39": 41,
    "mk_40": 9,
    "mk_41": 43,
    "mk_42": 30,
    "mk_43": 29,
    "mk_44": 23,
    "mk_45": 30,
    "mk_46": 72,
    "mk_48": 11,
    "mk_49": 6,
    "mk_50": 14,
    "mk_51": 14,
    "mk_52": 6,
    "mk_53": 9,
    "mk_54": 24,
    "mk_55": 24,
    "pe_01": 58,
};
