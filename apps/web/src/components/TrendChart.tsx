import React from 'react';
import { DailyTrendPoint } from '@xingce/core';

interface TrendChartProps {
  points: DailyTrendPoint[];
}

function buildSmoothPath(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export const TrendChart: React.FC<TrendChartProps> = ({ points }) => {
  const width = 320;
  const height = 136;
  const padX = 24;
  const padY = 18;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const hasData = points.some((p) => p.questions > 0);
  if (!hasData) {
    return (
      <div
        style={{
          height: 112,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 13,
          color: 'var(--text-muted)',
        }}
      >
        完成任意一组练习后将自动绘制 7 日平滑正确率曲线
      </div>
    );
  }

  const coords = points.map((p, idx) => {
    const x = padX + (points.length <= 1 ? innerW / 2 : (idx / (points.length - 1)) * innerW);
    const y = padY + innerH - (Math.max(0, Math.min(100, p.accuracy)) / 100) * innerH;
    return { x, y, p };
  });

  const linePath = buildSmoothPath(coords);
  const baselineY = padY + innerH;
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baselineY} L ${coords[0].x.toFixed(1)} ${baselineY} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', overflow: 'visible' }}>
      <defs>
        <linearGradient id="appleBlueArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.24" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 50, 100].map((pct) => {
        const y = padY + innerH - (pct / 100) * innerH;
        return (
          <g key={pct}>
            <line
              x1={padX}
              y1={y}
              x2={width - padX}
              y2={y}
              stroke="var(--border)"
              strokeDasharray="2 3"
            />
            <text x={2} y={y + 3} fontSize="9" fill="var(--text-muted)">
              {pct}%
            </text>
          </g>
        );
      })}
      <path d={areaPath} fill="url(#appleBlueArea)" />
      <path
        d={linePath}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {coords.map(({ x, y, p }) => (
        <g key={p.dateLabel}>
          <circle
            cx={x}
            cy={y}
            r={p.questions > 0 ? 4 : 2.2}
            fill="var(--surface-elevated)"
            stroke="var(--accent)"
            strokeWidth={p.questions > 0 ? '2.2' : '1.4'}
          />
          <text x={x} y={height - 2} textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">
            {p.dateLabel}
          </text>
        </g>
      ))}
    </svg>
  );
};
