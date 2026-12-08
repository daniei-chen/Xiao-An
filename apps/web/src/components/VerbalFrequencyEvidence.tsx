import React, { lazy, Suspense, useState } from 'react';
import { VERBAL_FREQUENCY_INDEX } from '../data/verbalFrequencyIndex';

const VerbalWordSources = lazy(() => import('./VerbalWordSources').then(module => ({ default: module.VerbalWordSources })));
const index = new Map(VERBAL_FREQUENCY_INDEX.map(row => [row.word, row]));

export const VerbalFrequencyEvidence: React.FC<{ words: string[] }> = ({ words }) => {
  const [selected, setSelected] = useState<string | null>(null);
  return <details style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
    <summary style={{ cursor: 'pointer', color: 'var(--accent)' }}>查看本题选词的十年样本频次</summary>
    <p>频次来自 2017—2026 国考与省考公开回忆资料样本。</p>
    {words.map(word => {
      const row = index.get(word);
      if (!row) return null;
      return <div key={word} style={{ display: 'grid', gap: 8, marginTop: 8 }}>
        <button type="button" className="btn btn-tonal" aria-expanded={selected === word} onClick={() => setSelected(selected === word ? null : word)} style={{ textAlign: 'left', fontSize: 12 }}>
          {word} · 选项 {row.questionCount} 题 · 参考答案 {row.answerCount} 题
        </button>
        {selected === word ? <Suspense fallback={<span role="status">正在读取本词题源…</span>}><VerbalWordSources key={word} word={word} /></Suspense> : null}
      </div>;
    })}
  </details>;
};
