"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MARK_LECTURE_META = void 0;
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
    totalBlanks: 1824,
};
