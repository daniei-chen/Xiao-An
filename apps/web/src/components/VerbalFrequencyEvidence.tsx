import React from 'react';
import { getVerbalWordFrequency } from '@xingce/core';

export const VerbalFrequencyEvidence: React.FC<{ words: string[] }> = ({ words }) => (
  <details style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
    <summary style={{ cursor: 'pointer', color: 'var(--accent)' }}>查看本题选词的十年样本频次</summary>
    <div>练习为原创，频次来自 2017—2026 国考与省考公开回忆资料样本。</div>
    {words.map((word) => {
      const row = getVerbalWordFrequency(word);
      if (!row) return null;
      const source = row.examples[0];
      return <div key={word} style={{ marginTop: 8 }}>
        <strong>{word}</strong> · 选项 {row.questionCount} 题 · 参考答案 {row.answerCount} 题
        {source ? <div><a href={source.url} target="_blank" rel="noreferrer">{source.title} · 模块第 {source.order} 题</a></div> : null}
      </div>;
    })}
  </details>
);
