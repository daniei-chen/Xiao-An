import React from 'react';

export function PracticeResumeCard({ answered, total, label, onResume, onDiscard, warning }: {
  answered: number; total: number; label: string; onResume: () => void;
  onDiscard: () => void; warning?: string;
}) {
  return <section className="card" style={{ padding: 14, display: 'grid', gap: 10 }} aria-label="未完成练习">
    <span style={{ fontSize: 13 }}>{label} · 已答 {answered}/{total}</span>
    <div className="subject-options">
      <button type="button" className="btn btn-primary btn-pill" onClick={onResume}>继续上轮</button>
      <button type="button" className="btn btn-tonal btn-pill" onClick={onDiscard}>结束上轮</button>
    </div>
    {warning ? <p role="alert" style={{ fontSize: 12 }}>{warning}</p> : null}
  </section>;
}
