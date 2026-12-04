"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CONTENT_STATS = void 0;
/**
 * Static counts of the built-in content libraries.
 *
 * The home page shows these numbers ("146 题真题填空 · 70 组 730 词" ...) but must NOT import the
 * heavy data modules just to read `.length`: doing so drags 600KB+ of question banks into the
 * first-screen bundle. Importing this tiny module instead keeps the home page light.
 *
 * core.test.mjs compares every field against the real arrays, so a content expansion that forgets
 * to update this file fails the test instead of silently showing stale numbers in the UI.
 */
exports.CONTENT_STATS = {
    /** Total logic-fill context drills (Anhui real exam + hand-crafted + expansion). */
    logicFillDrills: 147,
    /** Subset of logicFillDrills tagged as Anhui real exam questions. */
    anhuiDrills: 50,
    /** Thematic groups in the idiom library. */
    idiomGroups: 70,
    /** Unique built-in idioms. */
    idioms: 730,
    /** Shenlun countermeasure templates. */
    shenlunCountermeasures: 20,
    /** Official document formats. */
    officialDocFormats: 16,
    /** Anhui A/B/C case materials. */
    anhuiCaseMaterials: 15,
    /** Formal-term (colloquial -> official wording) pairs. */
    formalTermPairs: 46,
    /** Curated political-theory cards. */
    theoryCards: 24,
};
