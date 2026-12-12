import React, { useMemo } from 'react';
import { BarChart3, Rocket } from 'lucide-react';
import { computeSevenDayFsrsLoad, FsrsCardState } from '@xingce/core';

interface FsrsForecastBarChartProps {
  fsrsStates?: Record<string, FsrsCardState>;
  onPullTomorrow?: (cardIds: string[]) => void;
}

export const FsrsForecastBarChart: React.FC<FsrsForecastBarChartProps> = ({
  fsrsStates = {},
  onPullTomorrow,
}) => {
  const report = useMemo(() => computeSevenDayFsrsLoad(fsrsStates), [fsrsStates]);
  const maxVal = Math.max(1, ...report.days.map((d) => d.dueCount));
  const totalWeek = report.days.reduce((s, d) => s + d.dueCount, 0);

  if (totalWeek === 0) return null;

  return (
    <div className="card" style={{ borderRadius: 24, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <BarChart3 size={15} color="var(--accent)" />
          <strong style={{ fontSize: 14 }}>未来 7 天 FSRS 负荷预测</strong>
        </div>
        <span className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
          7 日共 {totalWeek} 张 · 波峰 {report.days[report.peakDayOffset]?.dateLabel}（{report.peakCount}）
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          gap: 6,
          alignItems: 'end',
          height: 84,
          paddingTop: 12,
        }}
      >
        {report.days.map((day) => {
          const barHeight = Math.max(6, Math.round((day.dueCount / maxVal) * 52));
          const isPeak = day.dayOffset === report.peakDayOffset && day.dueCount > 0;
          return (
            <div
              key={day.dayOffset}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}
            >
              <span className="tabular" style={{ fontSize: 10, color: 'var(--text-secondary)', fontWeight: 700 }}>
                {day.dueCount}
              </span>
              <div
                style={{
                  width: '100%',
                  maxWidth: 24,
                  height: barHeight,
                  borderRadius: 6,
                  background: day.isToday
                    ? 'var(--accent)'
                    : isPeak
                      ? 'var(--warn)'
                      : 'var(--accent-soft-strong)',
                }}
              />
              <span className="tabular" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                {day.dateLabel}
              </span>
            </div>
          );
        })}
      </div>

      {report.tomorrowDueCardIds.length > 0 && onPullTomorrow ? (
        <button
          type="button"
          className="btn btn-tonal btn-sm"
          style={{ borderRadius: 999, alignSelf: 'flex-start' }}
          onClick={() => onPullTomorrow(report.tomorrowDueCardIds)}
        >
          <Rocket size={13} /> 提前抢跑明日 {report.tomorrowDueCardIds.length} 张卡
        </button>
      ) : null}
    </div>
  );
};
