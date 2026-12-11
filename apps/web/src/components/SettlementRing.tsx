import React from 'react';

interface SettlementRingProps {
  acc: number;
}

export const SettlementRing: React.FC<SettlementRingProps> = ({ acc }) => {
  const safeAcc = Math.max(0, Math.min(100, Math.round(acc)));
  const r = 37;
  const circum = 2 * Math.PI * r;
  const offset = circum * (1 - safeAcc / 100);
  const color = safeAcc >= 80 ? 'var(--good)' : safeAcc >= 60 ? 'var(--accent)' : 'var(--warn)';

  return (
    <div className="micro-ring-wrap" aria-label={`本轮正确率 ${safeAcc}%`}>
      <svg width="88" height="88" viewBox="0 0 88 88" aria-hidden="true">
        <circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          stroke="var(--surface-alt)"
          strokeWidth="7"
        />
        <circle
          cx="44"
          cy="44"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circum}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="micro-ring-label tabular">{safeAcc}%</span>
    </div>
  );
};
