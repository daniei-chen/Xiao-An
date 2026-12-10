import React from 'react';
import '../../styles/cognitive-fx.css';
import { Award, LogOut, RotateCcw, SlidersHorizontal, Sparkles, Trophy } from 'lucide-react';
import { CognitiveScore } from '@xingce/core';

const SHARDS: { dx: number; dy: number; rot: number; color: string; size: number }[] = [
  { dx: -28, dy: -26, rot: -45, color: '#007AFF', size: 7 },
  { dx: 0, dy: -34, rot: 18, color: '#34C759', size: 6 },
  { dx: 28, dy: -24, rot: 52, color: '#38BDF8', size: 7 },
  { dx: 34, dy: 4, rot: 85, color: '#FF9F0A', size: 6 },
  { dx: 24, dy: 28, rot: 130, color: '#007AFF', size: 7 },
  { dx: -2, dy: 34, rot: 170, color: '#5AC8FA', size: 6 },
  { dx: -26, dy: 26, rot: -130, color: '#34C759', size: 7 },
  { dx: -34, dy: -2, rot: -88, color: '#FF9F0A', size: 5.5 },
];

/**
 * Localized GPU-accelerated shatter shard + luminous ring FX spawned right inside a correctly tapped tile.
 */
export const ShatterBurst: React.FC<{ burstKey: number }> = ({ burstKey }) => (
  <span key={burstKey} className="shatter-burst-layer" aria-hidden="true">
    <span className="shatter-ring" />
    {SHARDS.map((s, idx) => (
      <span
        key={idx}
        className="shatter-shard"
        style={
          {
            width: s.size,
            height: s.size,
            background: s.color,
            ['--dx' as string]: `${s.dx}px`,
            ['--dy' as string]: `${s.dy}px`,
            ['--rot' as string]: `${s.rot}deg`,
          } as React.CSSProperties
        }
      />
    ))}
  </span>
);

export function findBestDurationMs(
  scores: CognitiveScore[],
  variant?: string
): number | null {
  const matched = variant
    ? scores.filter((s) => s.variant === variant || s.metricText.includes(variant))
    : scores;
  if (matched.length === 0) return null;
  let min = Infinity;
  for (const s of matched) {
    if (s.durationMs > 0 && s.durationMs < min) min = s.durationMs;
  }
  return Number.isFinite(min) ? min : null;
}

export function findBestScore(scores: CognitiveScore[], variant?: string): number | null {
  const matched = variant
    ? scores.filter((s) => s.variant === variant || s.metricText.includes(variant))
    : scores;
  if (matched.length === 0) return null;
  let max = -Infinity;
  for (const s of matched) {
    if (s.score > max) max = s.score;
  }
  return Number.isFinite(max) ? max : null;
}

interface CognitiveResultCardProps {
  title: string;
  subtitle?: string;
  durationMs: number;
  /** Optional item count (e.g. 25 tiles) to calculate speed (items/sec) & avg per item */
  itemCount?: number;
  itemUnit?: string;
  mistakes?: number;
  /** Previous best duration in ms (lower is better), or null if first time */
  prevBestDurationMs?: number | null;
  /** Optional score-based display (e.g. 11/12) instead of pure speed */
  primaryDisplay?: string;
  primaryLabel?: string;
  /** True when user beat previous record (or first record) */
  isNewRecord?: boolean;
  isFirstRecord?: boolean;
  broadcastLine: string;
  onReplay: () => void;
  onChangeMode?: () => void;
  onExit: () => void;
}

export const CognitiveResultCard: React.FC<CognitiveResultCardProps> = ({
  title,
  subtitle,
  durationMs,
  itemCount,
  itemUnit = '格',
  mistakes,
  prevBestDurationMs,
  primaryDisplay,
  primaryLabel = '本次用时',
  isNewRecord = false,
  isFirstRecord = false,
  broadcastLine,
  onReplay,
  onChangeMode,
  onExit,
}) => {
  const sec = Math.max(0.01, durationMs / 1000);
  const speedPerSec = itemCount ? (itemCount / sec).toFixed(2) : null;
  const avgPerItem = itemCount ? (sec / itemCount).toFixed(2) : null;
  const bestDisplay =
    prevBestDurationMs !== undefined && prevBestDurationMs !== null
      ? `${(Math.min(prevBestDurationMs, durationMs) / 1000).toFixed(2)}s`
      : `${sec.toFixed(2)}s`;

  return (
    <div className="card card-blue anim-pop" style={{ padding: '22px 18px', borderRadius: 24, textAlign: 'center' }}>
      {/* Celebratory Badge */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '5px 13px',
          borderRadius: 999,
          fontSize: 12,
          fontWeight: 700,
          background: isNewRecord
            ? 'rgba(255, 159, 10, 0.16)'
            : isFirstRecord
              ? 'rgba(52, 199, 89, 0.14)'
              : 'var(--accent-soft)',
          color: isNewRecord ? '#D97706' : isFirstRecord ? 'var(--good)' : 'var(--accent)',
          marginBottom: 10,
        }}
      >
        {isNewRecord ? (
          <Trophy size={14} />
        ) : isFirstRecord ? (
          <Sparkles size={14} />
        ) : (
          <Award size={14} />
        )}
        <span>{title}</span>
      </div>

      {subtitle ? (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>{subtitle}</div>
      ) : null}

      {/* Main Hero Metric */}
      <div
        className="tabular"
        style={{
          fontSize: 42,
          fontWeight: 800,
          letterSpacing: '-0.04em',
          color: isNewRecord ? 'var(--good)' : 'var(--accent)',
          lineHeight: 1.1,
        }}
      >
        {primaryDisplay ?? `${sec.toFixed(2)}s`}
      </div>
      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600, marginTop: 3 }}>
        {primaryLabel}
      </div>

      {/* Record Comparison Broadcast Banner */}
      <div
        className="tabular"
        style={{
          marginTop: 14,
          padding: '10px 14px',
          borderRadius: 18,
          background: 'var(--surface-elevated)',
          boxShadow: 'var(--shadow-elevated)',
          fontSize: 13,
          fontWeight: 700,
          color: isNewRecord ? 'var(--good)' : 'var(--text)',
          lineHeight: 1.5,
        }}
      >
        {broadcastLine}
      </div>

      {/* 3-Column Metrics Strip */}
      <div
        className="tabular"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 8,
          marginTop: 12,
        }}
      >
        <div
          style={{
            background: 'var(--surface-elevated)',
            borderRadius: 18,
            padding: '10px 8px',
            boxShadow: 'var(--shadow-elevated)',
          }}
        >
          <div style={{ fontSize: 16.5, fontWeight: 800, color: 'var(--text)' }}>
            {speedPerSec ? `${speedPerSec}${itemUnit}/s` : `${sec.toFixed(1)}s`}
          </div>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 2 }}>
            {speedPerSec ? '平均速度' : '总用时'}
          </div>
        </div>
        <div
          style={{
            background: 'var(--surface-elevated)',
            borderRadius: 18,
            padding: '10px 8px',
            boxShadow: 'var(--shadow-elevated)',
          }}
        >
          <div style={{ fontSize: 16.5, fontWeight: 800, color: 'var(--text)' }}>
            {avgPerItem ? `${avgPerItem}s` : mistakes !== undefined ? `${mistakes}次` : '--'}
          </div>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 2 }}>
            {avgPerItem ? `均${itemUnit}耗时` : '误点次数'}
          </div>
        </div>
        <div
          style={{
            background: 'var(--surface-elevated)',
            borderRadius: 18,
            padding: '10px 8px',
            boxShadow: 'var(--shadow-elevated)',
          }}
        >
          <div style={{ fontSize: 16.5, fontWeight: 800, color: 'var(--accent)' }}>{bestDisplay}</div>
          <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 2 }}>历史最佳</div>
        </div>
      </div>

      {mistakes !== undefined ? (
        <div style={{ marginTop: 10 }}>
          <span
            className="tabular"
            style={{
              display: 'inline-block',
              fontSize: 11.5,
              fontWeight: 700,
              padding: '3px 10px',
              borderRadius: 999,
              background: mistakes === 0 ? 'rgba(52, 199, 89, 0.14)' : 'rgba(255, 59, 48, 0.1)',
              color: mistakes === 0 ? 'var(--good)' : 'var(--bad)',
            }}
          >
            {mistakes === 0 ? '0 失误完美通关' : `本局误点 ${mistakes} 次`}
          </span>
        </div>
      ) : null}

      {/* Actions: Replay / Change Grid / Exit */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: onChangeMode ? '1fr 1fr' : '1fr 1fr',
          gap: 9,
          marginTop: 16,
        }}
      >
        <button type="button" className="btn btn-primary btn-pill" onClick={onReplay}>
          <RotateCcw size={15} /> 再来一局
        </button>
        <button type="button" className="btn btn-pill" onClick={onExit}>
          <LogOut size={15} /> 退出训练
        </button>
      </div>
      {onChangeMode ? (
        <button
          type="button"
          className="btn btn-tonal btn-pill"
          style={{ width: '100%', marginTop: 8, padding: '10px 14px', fontSize: 13 }}
          onClick={onChangeMode}
        >
          <SlidersHorizontal size={14} /> 切换网格规格
        </button>
      ) : null}
    </div>
  );
};
