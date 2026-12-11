"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeVerbalCorpusAnalytics = computeVerbalCorpusAnalytics;
/* ============================================================================
 * v0.2.0 Wave 5 · 言语十年真题语料多维透视分析引擎
 * 全部指标基于 VERBAL_WORD_FREQUENCIES（2017–2026 年 392 套卷实算）
 * ========================================================================== */
const verbalCorpusData_js_1 = require("./verbalCorpusData.js");
function sumWindow(byYear, years) {
    let total = 0;
    for (const y of years) {
        total += byYear[String(y)] ?? 0;
    }
    return total;
}
const EARLY_YEARS = [2017, 2018, 2019, 2020, 2021];
const RECENT_YEARS = [2022, 2023, 2024, 2025, 2026];
function toTrendWord(row) {
    const earlyCount = sumWindow(row.byYear, EARLY_YEARS);
    const recentCount = sumWindow(row.byYear, RECENT_YEARS);
    return {
        word: row.word,
        earlyCount,
        recentCount,
        delta: recentCount - earlyCount,
        questionCount: row.questionCount,
        answerCount: row.answerCount,
        answerRatePct: row.questionCount > 0 ? Math.round((row.answerCount / row.questionCount) * 100) : 0,
    };
}
function toTrapWord(row) {
    const distractorCount = Math.max(0, row.questionCount - row.answerCount);
    return {
        word: row.word,
        questionCount: row.questionCount,
        answerCount: row.answerCount,
        distractorCount,
        answerRatePct: row.questionCount > 0 ? Math.round((row.answerCount / row.questionCount) * 100) : 0,
        nationalCount: row.nationalCount,
    };
}
function computeVerbalCorpusAnalytics(count = 12) {
    if (!Number.isInteger(count) || count < 0) {
        throw new RangeError('count 必须是非负整数');
    }
    const trends = verbalCorpusData_js_1.VERBAL_WORD_FREQUENCIES.filter((r) => r.questionCount >= 4).map(toTrendWord);
    const risingWords = [...trends]
        .filter((t) => t.delta > 0)
        .sort((a, b) => b.delta - a.delta || b.recentCount - a.recentCount)
        .slice(0, Math.min(count, trends.length));
    const coolingWords = [...trends]
        .filter((t) => t.delta < 0)
        .sort((a, b) => a.delta - b.delta || b.earlyCount - a.earlyCount)
        .slice(0, Math.min(count, trends.length));
    const trapPool = verbalCorpusData_js_1.VERBAL_WORD_FREQUENCIES.filter((r) => r.questionCount >= 8).map(toTrapWord);
    const highDistractorTraps = [...trapPool]
        .filter((w) => w.answerRatePct <= 25)
        .sort((a, b) => b.distractorCount - a.distractorCount || a.answerRatePct - b.answerRatePct)
        .slice(0, Math.min(count, trapPool.length));
    const highHitCoreWords = [...trapPool]
        .filter((w) => w.answerRatePct >= 40)
        .sort((a, b) => b.answerCount - a.answerCount || b.answerRatePct - a.answerRatePct)
        .slice(0, Math.min(count, trapPool.length));
    const nationalPreferredWords = verbalCorpusData_js_1.VERBAL_WORD_FREQUENCIES
        .filter((r) => r.nationalCount >= 3)
        .map(toTrapWord)
        .sort((a, b) => b.nationalCount - a.nationalCount || b.answerCount - a.answerCount)
        .slice(0, Math.min(count, verbalCorpusData_js_1.VERBAL_WORD_FREQUENCIES.length));
    const totalEarly = Object.entries(verbalCorpusData_js_1.VERBAL_CORPUS_META.byYear)
        .filter(([y]) => Number(y) <= 2021)
        .reduce((s, [, v]) => s + v, 0);
    const totalRecent = Object.entries(verbalCorpusData_js_1.VERBAL_CORPUS_META.byYear)
        .filter(([y]) => Number(y) >= 2022)
        .reduce((s, [, v]) => s + v, 0);
    const recentVsEarlyRatioPct = totalEarly > 0 ? Math.round((totalRecent / totalEarly) * 100) : 100;
    return {
        meta: verbalCorpusData_js_1.VERBAL_CORPUS_META,
        risingWords,
        coolingWords,
        highDistractorTraps,
        highHitCoreWords,
        nationalPreferredWords,
        recentVsEarlyRatioPct,
    };
}
