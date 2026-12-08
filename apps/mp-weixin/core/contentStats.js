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
    /** Total logic-fill context drills (Anhui real exam + hand-crafted + expansion). */
    logicFillDrills: 324,
    /** Subset of logicFillDrills tagged as Anhui real exam questions. */
    anhuiDrills: 30,
    /**
     * 15 道 2026 安徽回忆卷片段阅读（Q56–Q70）及 4 道原创样板。
     *
     * 刻意与 `anhuiDrills` 分开：那一个保持「逻辑填空」语义，首页副标题的
     * 「逻辑填空 N 题」不能被片段阅读稀释成错误承诺。
     */
    readingFragments: 19,
    /** Thematic groups in the idiom library. */
    idiomGroups: 84,
    /** Unique built-in idioms. */
    idioms: 1040,
    /** Shenlun countermeasure templates. */
    shenlunCountermeasures: 20,
    /** Official document formats. */
    officialDocFormats: 16,
    /** Anhui A/B/C case materials. */
    anhuiCaseMaterials: 15,
    /** Formal-term (colloquial -> official wording) pairs. */
    formalTermPairs: 70,
    /** Curated political-theory cards. */
    theoryCards: 24,
    /** Built-in common-sense questions across all topics. */
    commonSenseDrills: 86,
};
