/* ============================================================================
 * v0.4.0 考场反应力诊断 & 伪掌握（慢题 / 纠结题）捕获 & 个人高频错因闪卡本
 * ========================================================================== */
import type { MistakeItem } from './types.js';

export type ReactionSpeedTier = 'flash' | 'steady' | 'hesitant';

export interface ReactionLogInput {
  itemId?: string;
  correct: boolean;
  elapsedSec: number;
  elimClicks?: number;
  paceLimitSec?: number;
}

export interface ReactionClassification {
  tier: ReactionSpeedTier;
  pseudoMastered: boolean;
}

export interface ReactionDistributionSummary {
  total: number;
  flashCount: number;
  steadyCount: number;
  hesitantCount: number;
  pseudoMasteredCount: number;
  avgSec: number;
}

export interface PersonalConfusionCard {
  id: string;
  tag: string;
  front: string;
  hint?: string;
  back: string;
  extra?: string;
  repeatCount: number;
}

export function classifyReactionLog(input: ReactionLogInput): ReactionClassification {
  const sec = Number.isFinite(input.elapsedSec) ? Math.max(0, input.elapsedSec) : 0;
  const tier: ReactionSpeedTier = sec <= 10 ? 'flash' : sec <= 20 ? 'steady' : 'hesitant';
  const effectiveLimit =
    typeof input.paceLimitSec === 'number' && Number.isFinite(input.paceLimitSec) && input.paceLimitSec > 0
      ? input.paceLimitSec
      : 20;
  const elim = Number.isFinite(input.elimClicks) ? Number(input.elimClicks) : 0;
  const pseudoMastered = Boolean(input.correct && (sec > effectiveLimit || elim >= 2));
  return { tier, pseudoMastered };
}

export function summarizeReactionDistribution(logs: ReactionLogInput[]): ReactionDistributionSummary {
  if (!logs || logs.length === 0) {
    return {
      total: 0,
      flashCount: 0,
      steadyCount: 0,
      hesitantCount: 0,
      pseudoMasteredCount: 0,
      avgSec: 0,
    };
  }
  let flashCount = 0;
  let steadyCount = 0;
  let hesitantCount = 0;
  let pseudoMasteredCount = 0;
  let sumSec = 0;

  for (const log of logs) {
    const sec = Number.isFinite(log.elapsedSec) ? Math.max(0, log.elapsedSec) : 0;
    sumSec += sec;
    const cls = classifyReactionLog(log);
    if (cls.tier === 'flash') flashCount += 1;
    else if (cls.tier === 'steady') steadyCount += 1;
    else hesitantCount += 1;
    if (cls.pseudoMastered) pseudoMasteredCount += 1;
  }

  return {
    total: logs.length,
    flashCount,
    steadyCount,
    hesitantCount,
    pseudoMasteredCount,
    avgSec: Math.round((sumSec / logs.length) * 10) / 10,
  };
}

export function buildPersonalConfusionCards(mistakes: MistakeItem[], count = 24): PersonalConfusionCard[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`buildPersonalConfusionCards: count 必须是 ≥0 的整数，实际收到 ${count}`);
  }
  if (count === 0) return [];

  const active = mistakes.filter((m) => !m.mastered);
  if (active.length === 0) return [];

  const groups = new Map<
    string,
    {
      sample: MistakeItem;
      latestTs: number;
      repeatCount: number;
    }
  >();

  for (const m of active) {
    const sub = String(m.subTypeLabel || m.category || '').trim();
    const exp = String(m.expectedAnswer || '').trim();
    const promptHead = String(m.prompt || '').replace(/\s+/g, '').slice(0, 24);
    const key = exp ? `${sub}::${exp}` : `${sub}::${promptHead}`;
    const existing = groups.get(key);
    const ts = Number.isFinite(m.timestamp) ? m.timestamp : 0;
    if (existing) {
      existing.repeatCount += 1;
      if (ts > existing.latestTs) {
        existing.latestTs = ts;
        existing.sample = m;
      }
    } else {
      groups.set(key, { sample: m, latestTs: ts, repeatCount: 1 });
    }
  }

  const ranked = [...groups.values()].sort(
    (a, b) => b.repeatCount - a.repeatCount || b.latestTs - a.latestTs
  );

  return ranked.slice(0, Math.min(count, ranked.length)).map((entry, idx) => {
    const m = entry.sample;
    const repeatLabel = entry.repeatCount > 1 ? ` · 错${entry.repeatCount}次` : '';
    const causeHint = m.causeTag ? `错因：${m.causeTag}` : undefined;
    const trapHint = m.userAnswer ? `误选：${m.userAnswer}` : undefined;
    const hintParts = [causeHint, trapHint].filter(Boolean);
    return {
      id: `pcc_${m.id}_${idx}`,
      tag: `${m.subTypeLabel || m.category}${repeatLabel}`,
      front: m.prompt,
      hint: hintParts.length > 0 ? hintParts.join(' ｜ ') : undefined,
      back: `正解：${m.expectedAnswer}${m.formula ? `（${m.formula}）` : ''}`,
      extra: m.explanation || undefined,
      repeatCount: entry.repeatCount,
    };
  });
}
