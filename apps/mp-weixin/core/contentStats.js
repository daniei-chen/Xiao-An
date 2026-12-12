"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CONTENT_STATS = void 0;
/**
 * Static counts of the built-in content libraries.
 *
 * The home page shows question and vocabulary counts but must NOT import the
 * heavy data modules just to read `.length`: doing so drags 600KB+ of question banks into the
 * first-screen bundle. Importing this tiny module instead keeps the home page light.
 *
 * core.test.mjs compares every field against the real arrays, so a content expansion that forgets
 * to update this file fails the test instead of silently showing stale numbers in the UI.
 */
exports.CONTENT_STATS = {
    /** Formal logic-fill drills, including sourced public recollections and curated practice. */
    logicFillDrills: 1877,
    /** Subset of logicFillDrills tagged as Anhui real exam questions. */
    anhuiDrills: 30,
    /**
     * 安徽回忆卷、原创样板及公开题卷精选片段阅读。
     *
     * 刻意与 `anhuiDrills` 分开：那一个保持「逻辑填空」语义，首页副标题的
     * 「逻辑填空 N 题」不能被片段阅读稀释成错误承诺。
     */
    readingFragments: 453,
    /** Thematic groups in the idiom library. */
    idiomGroups: 221,
    /** Unique learning entries, including idioms and two-character vocabulary. */
    idioms: 4410,
    /** Curated confusable word-pair groups. */
    confusablePairs: 633,
    /** Verbal sentence drills (grammar error & ordering). */
    verbalSentenceDrills: 40,
    /** Shenlun countermeasure templates. */
    shenlunCountermeasures: 40,
    /** Official document formats. */
    officialDocFormats: 16,
    /** Anhui A/B/C case materials. */
    anhuiCaseMaterials: 15,
    /** Formal-term (colloquial -> official wording) pairs. */
    formalTermPairs: 200,
    /** Curated political-theory cards. */
    theoryCards: 24,
    /** Built-in common-sense questions across all topics. */
    commonSenseDrills: 1193,
};
