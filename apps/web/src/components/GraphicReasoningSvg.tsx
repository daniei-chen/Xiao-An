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
        rx="14"
        fill="var(--surface)"
        stroke="var(--border-strong)"
        strokeWidth="1.75"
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

      {descriptor.kind === 'mirror_shape' && (
        <g
          transform={`translate(${descriptor.flipX ? 100 : 0}, ${descriptor.flipY ? 100 : 0}) scale(${descriptor.flipX ? -1 : 1}, ${descriptor.flipY ? -1 : 1})`}
        >
          {descriptor.variant === 'flag' ? (
            <>
              <line x1="30" y1="18" x2="30" y2="82" stroke="var(--text)" strokeWidth="3.5" strokeLinecap="round" />
              <polygon points="30,20 76,34 30,48" fill="var(--accent)" stroke="var(--text)" strokeWidth="2.5" strokeLinejoin="round" />
              <circle cx="30" cy="18" r="4.5" fill="var(--text)" />
            </>
          ) : (
            <path
              d="M24 20 H72 V42 H46 V80 H24 Z"
              fill="var(--accent-soft)"
              stroke="var(--text)"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          )}
        </g>
      )}

      {descriptor.kind === 'element_set' && (
        <g>
          {descriptor.tokens.slice(0, 2).map((tok, i) => {
            const cx = i === 0 ? 33 : 67;
            const cy = 50;
            if (tok === 'circle') return <circle key={i} cx={cx} cy={cy} r="13" fill="var(--accent-soft)" stroke="var(--text)" strokeWidth="2.6" />;
            if (tok === 'triangle') return <polygon key={i} points={regularPolygonPoints(cx, cy + 2, 14, 3)} fill="none" stroke="var(--text)" strokeWidth="2.6" />;
            if (tok === 'square') return <rect key={i} x={cx - 12} y={cy - 12} width="24" height="24" fill="none" stroke="var(--text)" strokeWidth="2.6" />;
            return <polygon key={i} points={regularPolygonPoints(cx, cy, 14, 4, 0)} fill="var(--text)" />;
          })}
        </g>
      )}

      {descriptor.kind === 'line_rays' && (
        <g>
          <line x1="16" y1="78" x2="84" y2="78" stroke="var(--border-strong)" strokeWidth="2" />
          {Array.from({ length: descriptor.count }).map((_, idx) => {
            const total = Math.max(1, descriptor.count);
            const xTop = 18 + (idx * 64) / Math.max(1, total - 1 || 1);
            return <line key={idx} x1="50" y1="78" x2={total === 1 ? 50 : xTop} y2="20" stroke="var(--text)" strokeWidth="2.8" strokeLinecap="round" />;
          })}
        </g>
      )}

      {descriptor.kind === 'cross_grid' && (
        <g>
          {Array.from({ length: descriptor.hLines }).map((_, i) => {
            const y = 50 + (i - (descriptor.hLines - 1) / 2) * 22;
            return <line key={`h${i}`} x1="16" y1={y} x2="84" y2={y} stroke="var(--text)" strokeWidth="2.8" strokeLinecap="round" />;
          })}
          {Array.from({ length: descriptor.vLines }).map((_, i) => {
            const x = 50 + (i - (descriptor.vLines - 1) / 2) * 14;
            return <line key={`v${i}`} x1={x} y1="16" x2={x} y2="84" stroke="var(--text)" strokeWidth="2.8" strokeLinecap="round" />;
          })}
        </g>
      )}

      {descriptor.kind === 'marker_relation' && (
        <g>
          <rect x="26" y="28" width="48" height="44" rx="4" fill="none" stroke="var(--text)" strokeWidth="3" />
          <circle
            cx={descriptor.pos === 'right' ? 83 : descriptor.pos === 'outside' ? 81 : 50}
            cy={descriptor.pos === 'top' ? 16 : descriptor.pos === 'outside' ? 82 : 50}
            r="6.5"
            fill="var(--accent)"
          />
        </g>
      )}

      {descriptor.kind === 'connected_parts' && (
        <g>
          {Array.from({ length: descriptor.parts }).map((_, idx) => {
            const row = Math.floor(idx / 3);
            const col = idx % 3;
            const cx = 24 + col * 26;
            const cy = descriptor.parts <= 3 ? 50 : 34 + row * 32;
            return <circle key={idx} cx={cx} cy={cy} r="9" fill="var(--text)" />;
          })}
        </g>
      )}

      {descriptor.kind === 'token_exchange' && (
        <g>
          {Array.from({ length: descriptor.stars }).map((_, i) => (
            <polygon
              key={`s${i}`}
              points={regularPolygonPoints(24 + i * 24, 34, 9, 4, 0)}
              fill="var(--accent)"
              stroke="var(--text)"
              strokeWidth="1.8"
            />
          ))}
          {Array.from({ length: descriptor.dots }).map((_, i) => (
            <circle key={`d${i}`} cx={24 + i * 24} cy="68" r="7" fill="var(--text)" />
          ))}
        </g>
      )}

      {descriptor.kind === 'right_angle_motif' && (
        <g>
          {descriptor.angles === 1 && <path d="M26 24 V74 H76" fill="none" stroke="var(--text)" strokeWidth="3.5" />}
          {descriptor.angles === 2 && <path d="M24 26 H76 V74 H24" fill="none" stroke="var(--text)" strokeWidth="3.5" />}
          {descriptor.angles === 3 && <path d="M22 72 V24 H76 V72 H52" fill="none" stroke="var(--text)" strokeWidth="3.5" />}
          {descriptor.angles === 4 && <rect x="26" y="26" width="48" height="48" fill="none" stroke="var(--text)" strokeWidth="3.5" />}
          {descriptor.angles === 5 && (
            <>
              <rect x="24" y="26" width="52" height="48" fill="none" stroke="var(--text)" strokeWidth="3.2" />
              <path d="M50 26 V52" fill="none" stroke="var(--text)" strokeWidth="3.2" />
            </>
          )}
        </g>
      )}

      {descriptor.kind === 'parallel_bars' && (
        <g>
          {Array.from({ length: descriptor.groups }).map((_, i) => {
            const y = 20 + i * 18;
            return (
              <g key={i}>
                <line x1="20" y1={y} x2="80" y2={y} stroke="var(--text)" strokeWidth="2.6" strokeLinecap="round" />
                <line x1="20" y1={y + 6} x2="80" y2={y + 6} stroke="var(--text)" strokeWidth="2.6" strokeLinecap="round" />
              </g>
            );
          })}
        </g>
      )}

      {descriptor.kind === 'segment_overlay' && (
        <g>
          <rect x="24" y="24" width="52" height="52" fill="none" stroke="var(--border-strong)" strokeWidth="1" strokeDasharray="3 3" />
          {descriptor.edges[0] === 1 && <line x1="24" y1="24" x2="76" y2="24" stroke="var(--text)" strokeWidth="3.8" strokeLinecap="round" />}
          {descriptor.edges[1] === 1 && <line x1="76" y1="24" x2="76" y2="76" stroke="var(--text)" strokeWidth="3.8" strokeLinecap="round" />}
          {descriptor.edges[2] === 1 && <line x1="24" y1="76" x2="76" y2="76" stroke="var(--text)" strokeWidth="3.8" strokeLinecap="round" />}
          {descriptor.edges[3] === 1 && <line x1="24" y1="24" x2="24" y2="76" stroke="var(--text)" strokeWidth="3.8" strokeLinecap="round" />}
        </g>
      )}

      {descriptor.kind === 'stroke_motif' && (
        <g>
          {descriptor.oddVertices === 0 && (
            <>
              <circle cx="50" cy="50" r="28" fill="none" stroke="var(--text)" strokeWidth="3" />
              <line x1="50" y1="22" x2="78" y2="50" stroke="var(--text)" strokeWidth="2.4" />
              <line x1="78" y1="50" x2="50" y2="78" stroke="var(--text)" strokeWidth="2.4" />
              <line x1="50" y1="78" x2="22" y2="50" stroke="var(--text)" strokeWidth="2.4" />
              <line x1="22" y1="50" x2="50" y2="22" stroke="var(--text)" strokeWidth="2.4" />
            </>
          )}
          {descriptor.oddVertices === 2 && (
            <>
              <circle cx="50" cy="50" r="26" fill="none" stroke="var(--text)" strokeWidth="3" />
              <line x1="24" y1="50" x2="76" y2="50" stroke="var(--text)" strokeWidth="3" />
            </>
          )}
          {descriptor.oddVertices === 4 && (
            <>
              <circle cx="50" cy="50" r="26" fill="none" stroke="var(--text)" strokeWidth="3" />
              <line x1="24" y1="50" x2="76" y2="50" stroke="var(--text)" strokeWidth="2.8" />
              <line x1="50" y1="24" x2="50" y2="76" stroke="var(--text)" strokeWidth="2.8" />
            </>
          )}
          {descriptor.oddVertices === 6 && (
            <>
              <circle cx="50" cy="50" r="26" fill="none" stroke="var(--text)" strokeWidth="3" />
              <line x1="24" y1="50" x2="76" y2="50" stroke="var(--text)" strokeWidth="2.6" />
              <line x1="50" y1="24" x2="50" y2="76" stroke="var(--text)" strokeWidth="2.6" />
              <line x1="16" y1="22" x2="84" y2="78" stroke="var(--text)" strokeWidth="2.4" />
            </>
          )}
        </g>
      )}

      {descriptor.kind === 'curve_straight_cross' && (
        <g>
          <circle cx="50" cy="50" r="26" fill="none" stroke="var(--accent)" strokeWidth="3" />
          {descriptor.crossCount >= 1 && <line x1="50" y1="18" x2="50" y2="50" stroke="var(--text)" strokeWidth="2.8" />}
          {descriptor.crossCount >= 2 && <line x1="50" y1="50" x2="82" y2="50" stroke="var(--text)" strokeWidth="2.8" />}
          {descriptor.crossCount >= 3 && <line x1="50" y1="50" x2="50" y2="82" stroke="var(--text)" strokeWidth="2.8" />}
          {descriptor.crossCount >= 4 && <line x1="18" y1="50" x2="50" y2="50" stroke="var(--text)" strokeWidth="2.8" />}
          {descriptor.crossCount >= 5 && <line x1="22" y1="22" x2="50" y2="50" stroke="var(--text)" strokeWidth="2.6" />}
        </g>
      )}

      {descriptor.kind === 'face_highlight' && (
        <g>
          <rect x="18" y="20" width="64" height="60" fill="none" stroke="var(--border-strong)" strokeWidth="2" />
          {descriptor.maxShape === 'triangle' && (
            <polygon points="22,76 78,76 50,24" fill="var(--accent-soft-strong)" stroke="var(--text)" strokeWidth="2.8" />
          )}
          {descriptor.maxShape === 'square' && (
            <rect x="24" y="26" width="52" height="48" fill="var(--accent-soft-strong)" stroke="var(--text)" strokeWidth="2.8" />
          )}
          {descriptor.maxShape === 'circle' && (
            <circle cx="50" cy="50" r="24" fill="var(--accent-soft-strong)" stroke="var(--text)" strokeWidth="2.8" />
          )}
          {descriptor.maxShape === 'hex' && (
            <polygon points={regularPolygonPoints(50, 50, 26, 6, 0)} fill="var(--accent-soft-strong)" stroke="var(--text)" strokeWidth="2.8" />
          )}
        </g>
      )}

      {descriptor.kind === 'axis_spin' && (
        <g transform={`rotate(${descriptor.angle} 50 50)`}>
          <path d="M50 18 L68 48 L56 48 L56 80 L44 80 L44 48 L32 48 Z" fill="var(--surface-alt)" stroke="var(--text)" strokeWidth="2.8" />
          <line x1="50" y1="8" x2="50" y2="92" stroke="var(--accent)" strokeWidth="2" strokeDasharray="4 3" />
        </g>
      )}

      {descriptor.kind === 'bw_cluster' && (
        <g>
          {descriptor.mode === 'edge' ? (
            <>
              <rect x="26" y="34" width="22" height="22" fill="var(--text)" stroke="var(--surface)" strokeWidth="1.5" />
              <rect x="48" y="34" width="22" height="22" fill="var(--text)" stroke="var(--surface)" strokeWidth="1.5" />
              {descriptor.clusters > 1 && <rect x="18" y="62" width="18" height="18" fill="var(--text)" />}
              {descriptor.clusters > 2 && <rect x="64" y="62" width="18" height="18" fill="var(--text)" />}
            </>
          ) : (
            <>
              <rect x="22" y="26" width="22" height="22" fill="var(--text)" />
              <rect x="44" y="48" width="22" height="22" fill="var(--text)" />
              {descriptor.clusters >= 3 && <rect x="66" y="26" width="16" height="16" fill="var(--text)" />}
            </>
          )}
        </g>
      )}

      {descriptor.kind === 'frame_inner_diff' && (
        <g>
          <polygon points={regularPolygonPoints(50, 50, 34, descriptor.outerSides)} fill="none" stroke="var(--text)" strokeWidth="3" />
          {Array.from({ length: descriptor.innerLines }).map((_, i) => {
            const y = 38 + i * 8;
            return <line key={i} x1="36" y1={y} x2="64" y2={y} stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" />;
          })}
        </g>
      )}

      {descriptor.kind === 'nested_sides' && (
        <g>
          <polygon points={regularPolygonPoints(50, 50, 36, descriptor.outerSides)} fill="none" stroke="var(--text)" strokeWidth="3" />
          <polygon points={regularPolygonPoints(50, 50, 18, descriptor.innerSides)} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2.5" />
        </g>
      )}

      {descriptor.kind === 'angle_marker' && (
        <g>
          <polygon points="22,74 22,26 52,26 78,74" fill="none" stroke="var(--text)" strokeWidth="3" strokeLinejoin="round" />
          <circle
            cx={
              descriptor.cornerType === 'right'
                ? 29
                : descriptor.cornerType === 'acute'
                  ? 65
                  : descriptor.cornerType === 'edge'
                    ? 38
                    : 44
            }
            cy={
              descriptor.cornerType === 'right'
                ? 33
                : descriptor.cornerType === 'acute'
                  ? 67
                  : descriptor.cornerType === 'edge'
                    ? 20
                    : 54
            }
            r="5.5"
            fill="var(--accent)"
          />
        </g>
      )}
    </svg>
  );
};
