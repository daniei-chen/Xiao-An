import React from 'react';
import type { GraphicPanelDescriptor } from '@xingce/core';

interface GraphicReasoningSvgProps {
  descriptor: GraphicPanelDescriptor;
  size?: number;
}

function regularPolygonPoints(cx: number, cy: number, r: number, sides: number, offsetDeg = -90): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const rad = ((offsetDeg + (360 / sides) * i) * Math.PI) / 180;
    pts.push(`${(cx + r * Math.cos(rad)).toFixed(2)},${(cy + r * Math.sin(rad)).toFixed(2)}`);
  }
  return pts.join(' ');
}

export const GraphicReasoningSvg: React.FC<GraphicReasoningSvgProps> = ({ descriptor, size = 76 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label="图形推理图示"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <rect
        x="2"
        y="2"
        width="96"
        height="96"
        rx="12"
        fill="var(--surface)"
        stroke="var(--border-strong)"
        strokeWidth="2"
      />

      {descriptor.kind === 'arrow_rotate' && (
        <g transform={`rotate(${descriptor.angle} 50 50)`}>
          {descriptor.shape === 'arrow' && (
            <path
              d="M50 14 L67 38 H56 V82 H44 V38 H33 Z"
              fill={descriptor.filled ? 'var(--text)' : 'var(--accent-soft)'}
              stroke="var(--text)"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          )}
          {descriptor.shape === 'triangle' && (
            <polygon
              points="50,15 76,77 50,64 24,77"
              fill={descriptor.filled ? 'var(--text)' : 'var(--accent-soft)'}
              stroke="var(--text)"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          )}
          {descriptor.shape === 'sector' && (
            <>
              <circle cx="50" cy="50" r="32" fill="none" stroke="var(--text)" strokeWidth="2.5" />
              <path
                d="M50 50 L50 18 A32 32 0 0 1 82 50 Z"
                fill={descriptor.filled ? 'var(--text)' : 'var(--accent)'}
                stroke="var(--text)"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
            </>
          )}
          {descriptor.shape === 'L_shape' && (
            <>
              <path
                d="M32 18 H46 V68 H74 V82 H32 Z"
                fill={descriptor.filled ? 'var(--text)' : 'var(--accent-soft)'}
                stroke="var(--text)"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <circle cx="39" cy="25" r="4.5" fill="var(--accent)" />
            </>
          )}
        </g>
      )}

      {descriptor.kind === 'polygon_count' && (
        <>
          <polygon
            points={regularPolygonPoints(50, 50, 34, descriptor.sides)}
            fill="var(--surface-alt)"
            stroke="var(--text)"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {(descriptor.dots ?? 0) > 0 &&
            Array.from({ length: descriptor.dots ?? 0 }).map((_, idx) => {
              const total = descriptor.dots ?? 1;
              if (total === 1) {
                return <circle key={idx} cx="50" cy="50" r="5" fill="var(--text)" />;
              }
              const rad = ((-90 + (360 / total) * idx) * Math.PI) / 180;
              const rDist = total >= 5 ? 16 : 13;
              return (
                <circle
                  key={idx}
                  cx={50 + rDist * Math.cos(rad)}
                  cy={50 + rDist * Math.sin(rad)}
                  r="4.2"
                  fill="var(--text)"
                />
              );
            })}
        </>
      )}

      {descriptor.kind === 'bw_grid' && (
        <g>
          {descriptor.cells.map((cell, idx) => {
            const n = descriptor.size;
            const totalW = 72;
            const cellW = totalW / n;
            const row = Math.floor(idx / n);
            const col = idx % n;
            const x = 14 + col * cellW;
            const y = 14 + row * cellW;
            return (
              <rect
                key={idx}
                x={x}
                y={y}
                width={cellW}
                height={cellW}
                fill={cell === 1 ? 'var(--text)' : 'var(--surface)'}
                stroke="var(--border-strong)"
                strokeWidth="2"
              />
            );
          })}
        </g>
      )}

      {descriptor.kind === 'symmetry_motif' && (
        <g transform={`rotate(${descriptor.angle} 50 50)`}>
          {descriptor.axes === 1 && (
            <>
              <path
                d="M50 14 L72 42 L60 42 L60 80 L40 80 L40 42 L28 42 Z"
                fill="none"
                stroke="var(--text)"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <line x1="50" y1="8" x2="50" y2="92" stroke="var(--accent)" strokeWidth="1.8" strokeDasharray="4 3" />
            </>
          )}
          {descriptor.axes === 2 && (
            <>
              <rect x="26" y="34" width="48" height="32" rx="4" fill="none" stroke="var(--text)" strokeWidth="3" />
              <line x1="50" y1="16" x2="50" y2="84" stroke="var(--accent)" strokeWidth="1.6" strokeDasharray="4 3" />
              <line x1="16" y1="50" x2="84" y2="50" stroke="var(--accent)" strokeWidth="1.6" strokeDasharray="4 3" />
            </>
          )}
          {descriptor.axes === 3 && (
            <polygon
              points={regularPolygonPoints(50, 52, 32, 3)}
              fill="none"
              stroke="var(--text)"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          )}
          {descriptor.axes === 4 && (
            <>
              <rect x="24" y="24" width="52" height="52" fill="none" stroke="var(--text)" strokeWidth="3" />
              <line x1="50" y1="14" x2="50" y2="86" stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="3 3" />
              <line x1="14" y1="50" x2="86" y2="50" stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="3 3" />
            </>
          )}
        </g>
      )}

      {descriptor.kind === 'grid_move' && (
        <g>
          {Array.from({ length: descriptor.size * descriptor.size }).map((_, idx) => {
            const n = descriptor.size;
            const totalW = 72;
            const cellW = totalW / n;
            const row = Math.floor(idx / n);
            const col = idx % n;
            const x = 14 + col * cellW;
            const y = 14 + row * cellW;
            const active = descriptor.positions.includes(idx);
            return (
              <g key={idx}>
                <rect
                  x={x}
                  y={y}
                  width={cellW}
                  height={cellW}
                  fill="var(--surface)"
                  stroke="var(--border-strong)"
                  strokeWidth="1.6"
                />
                {active && descriptor.marker === 'square' && (
                  <rect
                    x={x + 2}
                    y={y + 2}
                    width={cellW - 4}
                    height={cellW - 4}
                    rx="2"
                    fill="var(--text)"
                  />
                )}
                {active && descriptor.marker === 'dot' && (
                  <circle
                    cx={x + cellW / 2}
                    cy={y + cellW / 2}
                    r={Math.max(4, cellW * 0.3)}
                    fill="var(--text)"
                  />
                )}
              </g>
            );
          })}
        </g>
      )}

      {descriptor.kind === 'chamber_curve' && descriptor.mode === 'regions' && (
        <g>
          <rect x="16" y="18" width="68" height="64" rx="4" fill="var(--surface)" stroke="var(--text)" strokeWidth="3" />
          {descriptor.count >= 2 && (
            <line x1="50" y1="18" x2="50" y2="82" stroke="var(--text)" strokeWidth="2.5" />
          )}
          {descriptor.count >= 3 && (
            <line x1="16" y1="50" x2="50" y2="50" stroke="var(--text)" strokeWidth="2.5" />
          )}
          {descriptor.count >= 4 && (
            <line x1="50" y1="50" x2="84" y2="50" stroke="var(--text)" strokeWidth="2.5" />
          )}
          {descriptor.count >= 5 && (
            <line x1="16" y1="18" x2="50" y2="50" stroke="var(--text)" strokeWidth="2.5" />
          )}
          {descriptor.count >= 6 && (
            <line x1="84" y1="18" x2="50" y2="50" stroke="var(--text)" strokeWidth="2.5" />
          )}
        </g>
      )}

      {descriptor.kind === 'chamber_curve' && descriptor.mode === 'straight_curve' && (
        <g>
          {descriptor.curved ? (
            <>
              <circle cx="50" cy="50" r="30" fill="none" stroke="var(--text)" strokeWidth="3" />
              <ellipse
                cx="50"
                cy="50"
                rx={12 + ((descriptor.count * 5) % 18)}
                ry="28"
                fill="none"
                stroke="var(--text)"
                strokeWidth="2.4"
              />
            </>
          ) : (
            <>
              <polygon
                points={regularPolygonPoints(50, 50, 32, 3 + (descriptor.count % 3))}
                fill="none"
                stroke="var(--text)"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <line x1="28" y1="54" x2="72" y2="54" stroke="var(--text)" strokeWidth="2.5" />
            </>
          )}
        </g>
      )}
    </svg>
  );
};
