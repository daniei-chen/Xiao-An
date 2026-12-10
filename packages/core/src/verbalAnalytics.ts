/* ============================================================================
 * v0.2.0 Wave 5 · 言语十年真题语料多维透视分析引擎
 * 全部指标基于 VERBAL_WORD_FREQUENCIES（2017–2026 年 392 套卷实算）
 * ========================================================================== */
import { VERBAL_CORPUS_META, VERBAL_WORD_FREQUENCIES, type VerbalWordFrequency } from './verbalCorpusData.js';

export interface VerbalTrendWord {
  word: string;
  earlyCount: number; // 2017-2021
  recentCount: number; // 2022-2026
  delta: number;
  questionCount: number;
  answerCount: number;
  answerRatePct: number;
}

export interface VerbalTrapWord {
  word: string;
  questionCount: number;
  answerCount: number;
  distractorCount: number;
  answerRatePct: number;
  nationalCount: number;
}

export interface VerbalCorpusAnalyticsSummary {
  meta: typeof VERBAL_CORPUS_META;
  risingWords: VerbalTrendWord[];
  coolingWords: VerbalTrendWord[];
  highDistractorTraps: VerbalTrapWord[];
  highHitCoreWords: VerbalTrapWord[];
  nationalPreferredWords: VerbalTrapWord[];
  recentVsEarlyRatioPct: number;
}

function sumWindow(byYear: Record<string, number>, years: readonly number[]): number {
  let total = 0;
  for (const y of years) {
    total += byYear[String(y)] ?? 0;
  }
  return total;
}

const EARLY_YEARS = [2017, 2018, 2019, 2020, 2021] as const;
const RECENT_YEARS = [2022, 2023, 2024, 2025, 2026] as const;

function toTrendWord(row: VerbalWordFrequency): VerbalTrendWord {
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

function toTrapWord(row: VerbalWordFrequency): VerbalTrapWord {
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

export function computeVerbalCorpusAnalytics(count = 12): VerbalCorpusAnalyticsSummary {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError('count 必须是非负整数');
  }
  const trends = VERBAL_WORD_FREQUENCIES.filter((r) => r.questionCount >= 4).map(toTrendWord);
  const risingWords = [...trends]
    .filter((t) => t.delta > 0)
    .sort((a, b) => b.delta - a.delta || b.recentCount - a.recentCount)
    .slice(0, Math.min(count, trends.length));

  const coolingWords = [...trends]
    .filter((t) => t.delta < 0)
    .sort((a, b) => a.delta - b.delta || b.earlyCount - a.earlyCount)
    .slice(0, Math.min(count, trends.length));

  const trapPool = VERBAL_WORD_FREQUENCIES.filter((r) => r.questionCount >= 8).map(toTrapWord);
  const highDistractorTraps = [...trapPool]
    .filter((w) => w.answerRatePct <= 25)
    .sort((a, b) => b.distractorCount - a.distractorCount || a.answerRatePct - b.answerRatePct)
    .slice(0, Math.min(count, trapPool.length));

  const highHitCoreWords = [...trapPool]
    .filter((w) => w.answerRatePct >= 40)
    .sort((a, b) => b.answerCount - a.answerCount || b.answerRatePct - a.answerRatePct)
    .slice(0, Math.min(count, trapPool.length));

  const nationalPreferredWords = VERBAL_WORD_FREQUENCIES
    .filter((r) => r.nationalCount >= 3)
    .map(toTrapWord)
    .sort((a, b) => b.nationalCount - a.nationalCount || b.answerCount - a.answerCount)
    .slice(0, Math.min(count, VERBAL_WORD_FREQUENCIES.length));

  const totalEarly = Object.entries(VERBAL_CORPUS_META.byYear)
    .filter(([y]) => Number(y) <= 2021)
    .reduce((s, [, v]) => s + v, 0);
  const totalRecent = Object.entries(VERBAL_CORPUS_META.byYear)
    .filter(([y]) => Number(y) >= 2022)
    .reduce((s, [, v]) => s + v, 0);
  const recentVsEarlyRatioPct = totalEarly > 0 ? Math.round((totalRecent / totalEarly) * 100) : 100;

  return {
    meta: VERBAL_CORPUS_META,
    risingWords,
    coolingWords,
    highDistractorTraps,
    highHitCoreWords,
    nationalPreferredWords,
    recentVsEarlyRatioPct,
  };
}
