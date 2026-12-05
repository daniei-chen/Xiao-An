import React from 'react';
import { GraphicDiagram } from '@xingce/core';

export const GraphicSeriesSvg: React.FC<{ diagram: GraphicDiagram }> = ({ diagram }) => {
  if (diagram.shape === 'grid3x3') {
    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 64px)',
          gap: 6,
          justifyContent: 'center',
          margin: '12px 0',
        }}
        className="tabular"
      >
        {diagram.items.flat().map((cell, idx) => (
          <div
            key={idx}
            style={{
              height: 54,
              borderRadius: 14,
              border: cell.isBlank ? '2px dashed var(--accent)' : '1px solid var(--border-strong)',
              background: cell.isBlank ? 'var(--surface-alt)' : 'var(--surface)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 16,
              fontWeight: 700,
            }}
          >
            {cell.value}
          </div>
        ))}
      </div>
    );
  }

  if (diagram.shape === 'circle4') {
    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${diagram.items.length}, 1fr)`,
          gap: 10,
          margin: '12px 0',
        }}
        className="tabular"
      >
        {diagram.items.map((group, gi) => (
          <div
            key={gi}
            style={{
              aspectRatio: '1',
              borderRadius: '50%',
              border: '1.5px solid var(--border-strong)',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gridTemplateRows: '1fr 1fr',
              overflow: 'hidden',
              background: 'var(--surface)',
              maxWidth: 112,
              margin: '0 auto',
              width: '100%',
            }}
          >
            {group.map((cell, ci) => (
              <div
                key={ci}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 16,
                  fontWeight: 700,
                  borderRight: ci % 2 === 0 ? '1px solid var(--border)' : 'none',
                  borderBottom: ci < 2 ? '1px solid var(--border)' : 'none',
                  background: cell.isBlank ? 'var(--surface-alt)' : 'transparent',
                }}
              >
                {cell.value}
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  }

  // triangle
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${diagram.items.length}, 1fr)`,
        gap: 8,
        margin: '12px 0',
      }}
      className="tabular"
    >
      {diagram.items.map((tri, ti) => (
        <svg key={ti} viewBox="0 0 110 100" style={{ width: '100%', maxWidth: 112, margin: '0 auto' }}>
          <polygon
            points="55,8 10,90 100,90"
            fill="var(--surface)"
            stroke="var(--text)"
            strokeWidth="1.6"
          />
          <text x="55" y="34" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text)">
            {tri[0].value}
          </text>
          <text x="27" y="82" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text)">
            {tri[1].value}
          </text>
          <text x="83" y="82" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text)">
            {tri[2].value}
          </text>
          <circle
            cx="55"
            cy="64"
            r="14"
            fill="var(--surface-alt)"
            stroke={tri[3].isBlank ? 'var(--text)' : 'var(--border-strong)'}
            strokeDasharray={tri[3].isBlank ? '3 2' : undefined}
          />
          <text x="55" y="69" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text)">
            {tri[3].value}
          </text>
        </svg>
      ))}
    </div>
  );
};
