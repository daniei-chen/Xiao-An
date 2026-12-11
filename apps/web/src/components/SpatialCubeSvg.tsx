import React from 'react';
import type { SpatialFaceSymbol, SpatialOrthoData } from '@xingce/core';

export const SpatialNetSvg: React.FC<{
  cells: { row: number; col: number; symbol: SpatialFaceSymbol }[];
  size?: number;
}> = ({ cells, size = 210 }) => {
  const maxRow = Math.max(...cells.map((c) => c.row), 2);
  const maxCol = Math.max(...cells.map((c) => c.col), 3);
  const cols = maxCol + 1;
  const rows = maxRow + 1;
  const cellSize = 42;
  const pad = 10;
  const w = cols * cellSize + pad * 2;
  const h = rows * cellSize + pad * 2;

  return (
    <svg
      width={size}
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label="六面体表面展开图"
      style={{ display: 'block', margin: '0 auto', maxWidth: '100%' }}
    >
      {cells.map((cell, idx) => {
        const x = pad + cell.col * cellSize;
        const y = pad + cell.row * cellSize;
        return (
          <g key={idx}>
            <rect
              x={x + 1.5}
              y={y + 1.5}
              width={cellSize - 3}
              height={cellSize - 3}
              rx="10"
              fill="var(--surface)"
              stroke="var(--border-strong)"
              strokeWidth="1.75"
            />
            <text
              x={x + cellSize / 2}
              y={y + cellSize / 2 + 1}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="18"
              fontWeight="700"
              fill="var(--text)"
            >
              {cell.symbol.glyph}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

export const SpatialCubeCornerSvg: React.FC<{
  faces: [SpatialFaceSymbol, SpatialFaceSymbol, SpatialFaceSymbol]; // [Top, Front, Right]
  size?: number;
}> = ({ faces, size = 76 }) => {
  const [top, front, right] = faces;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label="六面体立体视图"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {/* Top face */}
      <polygon
        points="50,12 86,31 50,50 14,31"
        fill="var(--surface)"
        stroke="var(--text)"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Front-left face */}
      <polygon
        points="14,31 50,50 50,88 14,69"
        fill="var(--accent-soft)"
        stroke="var(--text)"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Front-right face */}
      <polygon
        points="50,50 86,31 86,69 50,88"
        fill="var(--surface-alt)"
        stroke="var(--text)"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <text x="50" y="32" textAnchor="middle" dominantBaseline="central" fontSize="15" fontWeight="700" fill="var(--text)">
        {top.glyph}
      </text>
      <text x="32" y="61" textAnchor="middle" dominantBaseline="central" fontSize="15" fontWeight="700" fill="var(--text)">
        {front.glyph}
      </text>
      <text x="68" y="61" textAnchor="middle" dominantBaseline="central" fontSize="15" fontWeight="700" fill="var(--text)">
        {right.glyph}
      </text>
    </svg>
  );
};

export const SpatialOrthoGridSvg: React.FC<{
  orthoData: SpatialOrthoData;
  size?: number;
}> = ({ orthoData, size = 180 }) => {
  const { gridHeights } = orthoData;
  return (
    <svg
      width={size}
      viewBox="0 0 156 156"
      role="img"
      aria-label="3×3 积木塔俯视层高矩阵"
      style={{ display: 'block', margin: '0 auto' }}
    >
      {gridHeights.map((row, rIdx) =>
        row.map((h, cIdx) => {
          const x = 12 + cIdx * 44;
          const y = 12 + rIdx * 44;
          return (
            <g key={`${rIdx}_${cIdx}`}>
              <rect
                x={x + 2}
                y={y + 2}
                width="40"
                height="40"
                rx="8"
                fill={h === 0 ? 'var(--surface-alt)' : 'var(--accent-soft)'}
                stroke="var(--border-strong)"
                strokeWidth="2"
              />
              <text
                x={x + 22}
                y={y + 22}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="16"
                fontWeight="800"
                fill={h === 0 ? 'var(--text-muted)' : 'var(--accent)'}
              >
                {h}
              </text>
            </g>
          );
        })
      )}
      <text x="78" y="150" textAnchor="middle" fontSize="10" fill="var(--text-muted)">
        前方视角（正视图方向 ↑）
      </text>
    </svg>
  );
};

export const SpatialOrthoBarsSvg: React.FC<{
  bars: number[];
  size?: number;
}> = ({ bars, size = 72 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 90 90"
      role="img"
      aria-label="三视图高度剖面"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <rect x="4" y="4" width="82" height="82" rx="10" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
      <line x1="12" y1="74" x2="78" y2="74" stroke="var(--text)" strokeWidth="2" />
      {bars.map((count, col) => (
        <g key={col}>
          {Array.from({ length: count }).map((_, level) => (
            <rect
              key={level}
              x={16 + col * 20}
              y={56 - level * 18}
              width="16"
              height="16"
              fill="var(--accent-soft-strong)"
              stroke="var(--text)"
              strokeWidth="1.8"
            />
          ))}
        </g>
      ))}
    </svg>
  );
};
