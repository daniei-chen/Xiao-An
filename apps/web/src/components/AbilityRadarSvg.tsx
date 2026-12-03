import React from 'react';
import { AbilityAxisPoint } from '@xingce/core';

export const AbilityRadarSvg: React.FC<{ axes: AbilityAxisPoint[] }> = ({ axes }) => {
  const cx = 120;
  const cy = 104;
  const maxR = 68;
  const levels = [0.25, 0.5, 0.75, 1];
  const n = axes.length;

  const pointAt = (idx: number, ratio: number) => {
    const angle = (idx / n) * Math.PI * 2 - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
    };
  };

  const hasAny = axes.some((a) => a.score > 0);
  const dataPoints = axes.map((a, idx) =>
    pointAt(idx, Math.max(0.12, Math.min(1, (hasAny ? a.score : 22) / 100)))
  );
  const polygonStr = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <svg viewBox="0 0 240 208" style={{ width: '100%', maxWidth: 250, height: 'auto' }}>
        {levels.map((lv) => {
          const ring = Array.from({ length: n }, (_, i) => {
            const p = pointAt(i, lv);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={lv}
              points={ring}
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth={lv === 1 ? '1' : '0.7'}
              strokeDasharray={lv < 1 ? '2 2' : undefined}
            />
          );
        })}

        {axes.map((_, i) => {
          const p = pointAt(i, 1);
          return (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={p.x}
              y2={p.y}
              stroke="var(--border)"
              strokeWidth="0.8"
            />
          );
        })}

        <polygon
          points={polygonStr}
          fill="var(--accent-soft-strong)"
          stroke="var(--accent)"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {dataPoints.map((p, i) => (
          <circle
            key={axes[i].id}
            cx={p.x}
            cy={p.y}
            r="3.5"
            fill="var(--surface-elevated)"
            stroke="var(--accent)"
            strokeWidth="2"
          />
        ))}

        {axes.map((a, i) => {
          const lp = pointAt(i, 1.24);
          return (
            <text
              key={a.id}
              x={lp.x}
              y={lp.y + 3}
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="600"
              fill="var(--text-secondary)"
            >
              {a.label} {a.score > 0 ? `${a.score}` : ''}
            </text>
          );
        })}
      </svg>
      {!hasAny ? (
        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: -4 }}>
          完成各模块练习后将实时绘出五维能力画像
        </div>
      ) : null}
    </div>
  );
};
