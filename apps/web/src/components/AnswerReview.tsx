import React, { useState } from 'react';
import { MistakeCauseTag, ModuleCategory, getMistakeCauseTags } from '@xingce/core';

export function AnswerReview({ category, correct, explanation, onKeep, warning }: {
  category: ModuleCategory; correct: boolean; explanation: string;
  onKeep: (uncertain: boolean, causeTag?: MistakeCauseTag) => void; warning?: string;
}) {
  const [kept, setKept] = useState(false);
  const [cause, setCause] = useState<MistakeCauseTag>();
  return <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
    {warning ? <p role="alert" style={{ fontSize: 12, color: 'var(--bad)' }}>{warning}</p> : null}
    {correct ? <button type="button" className="btn btn-tonal btn-pill" disabled={kept} onClick={() => { onKeep(true); setKept(true); }}>{kept ? '已加入待巩固' : '答对但不确定 · 留待巩固'}</button> : <details style={{ fontSize: 12 }}>
      <summary style={{ cursor: 'pointer' }}>标记本题错因{cause ? ` · ${cause}` : ''}</summary>
      <div className="subject-options" style={{ marginTop: 8 }}>
        {getMistakeCauseTags(category).map(tag => <button key={tag} type="button" className={`chip ${cause === tag ? 'active' : ''}`} aria-pressed={cause === tag} onClick={() => { setCause(tag); onKeep(false, tag); }}>{tag}</button>)}
      </div>
    </details>}
    <details style={{ fontSize: 13, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
      <summary style={{ color: 'var(--accent)', cursor: 'pointer' }}>查看解析与来源</summary>
      <div style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere', marginTop: 8 }}>{explanation}</div>
    </details>
  </div>;
}
