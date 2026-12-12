import React, { useMemo } from 'react';
import { Crosshair, Play, Zap } from 'lucide-react';
import { computeCauseTagSniperStats, MistakeItem, ModuleCategory } from '@xingce/core';

interface ReviewCauseSniperCardProps {
  mistakes: MistakeItem[];
  onRetryCauseTag: (tag: string, mistakeIds: string[]) => void;
  onTrainCauseCategory: (category: ModuleCategory, tag: string) => void;
}

export const ReviewCauseSniperCard: React.FC<ReviewCauseSniperCardProps> = ({
  mistakes,
  onRetryCauseTag,
  onTrainCauseCategory,
}) => {
  const stats = useMemo(() => computeCauseTagSniperStats(mistakes), [mistakes]);

  if (stats.length === 0) return null;

  const topCount = Math.max(1, stats[0]?.count ?? 1);

  return (
    <div className="card" style={{ borderRadius: 24, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Crosshair size={15} color="var(--bad)" />
          <strong style={{ fontSize: 14 }}>错因靶向歼灭 Top 6</strong>
        </div>
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>按已标错因自动聚合</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {stats.map((row) => {
          const widthPct = Math.max(10, Math.round((row.count / topCount) * 100));
          return (
            <div
              key={row.tag}
              style={{
                background: 'var(--surface-alt)',
                borderRadius: 14,
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{row.tag}</span>
                <span className="tabular" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                  {row.count} 题 ({row.pct}%)
                </span>
              </div>
              <div style={{ height: 6, borderRadius: 999, background: 'var(--surface)', overflow: 'hidden' }}>
                <div style={{ width: `${widthPct}%`, height: '100%', background: 'var(--bad)' }} />
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ borderRadius: 999 }}
                  onClick={() => onRetryCauseTag(row.tag, row.mistakeIds)}
                >
                  <Play size={12} /> 重刷同类错题 ({row.mistakeIds.length})
                </button>
                <button
                  type="button"
                  className="btn btn-tonal btn-sm"
                  style={{ borderRadius: 999 }}
                  onClick={() => onTrainCauseCategory(row.topCategory, row.tag)}
                >
                  <Zap size={12} /> 对症微专练
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
