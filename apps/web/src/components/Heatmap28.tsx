import React from 'react';
import { HeatmapDayCell, ThemeMode } from '@xingce/core';

const LEVEL_COLORS_LIGHT = ['#ebebf0', 'rgba(0,122,255,0.22)', 'rgba(0,122,255,0.46)', 'rgba(0,122,255,0.74)', '#007aff'];
const LEVEL_COLORS_DARK = ['#2c2c2e', 'rgba(10,132,255,0.28)', 'rgba(10,132,255,0.52)', 'rgba(10,132,255,0.78)', '#0a84ff'];

export const Heatmap28: React.FC<{
  cells: HeatmapDayCell[];
  theme: ThemeMode;
  selectedDateKey?: string | null;
  onSelectCell?: (cell: HeatmapDayCell) => void;
}> = ({ cells, theme, selectedDateKey, onSelectCell }) => {
  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      (document.documentElement.getAttribute('data-theme') === 'dark' ||
        (typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-color-scheme: dark)').matches)));
  const palette = isDark ? LEVEL_COLORS_DARK : LEVEL_COLORS_LIGHT;
  const activeDays = cells.filter((c) => c.count > 0).length;

  return (
    <div>
      <div
        className="tabular"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          gap: 7,
        }}
      >
        {cells.map((c) => {
          const isSelected = selectedDateKey === c.dateKey;
          return (
            <button
              key={c.dateKey}
              type="button"
              onClick={() => onSelectCell?.(c)}
              aria-pressed={isSelected}
              title={`${c.label} · ${c.count} 题`}
              style={{
                aspectRatio: '1.18',
                borderRadius: 10,
                background: palette[c.level],
                border: isSelected ? '2px solid var(--accent)' : 'none',
                padding: 0,
                cursor: onSelectCell ? 'pointer' : 'default',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 10,
                fontWeight: 600,
                color: c.level >= 3 ? '#ffffff' : 'var(--text-muted)',
              }}
            >
              {c.count > 0 ? c.count : c.label.split('/')[1]}
            </button>
          );
        })}
      </div>
      <div
        className="tabular"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 10,
          fontSize: 11.5,
          color: 'var(--text-muted)',
        }}
      >
        <span>近 28 天活跃 {activeDays} 天</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span>少</span>
          {[0, 1, 2, 3, 4].map((lv) => (
            <span
              key={lv}
              style={{
                width: 10,
                height: 10,
                borderRadius: 6,
                background: palette[lv],
                display: 'inline-block',
              }}
            />
          ))}
          <span>多</span>
        </div>
      </div>
    </div>
  );
};
