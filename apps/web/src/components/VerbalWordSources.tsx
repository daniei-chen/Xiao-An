import React, { useEffect, useState } from 'react';
import { getVerbalEvidence } from '../utils/verbalEvidence';

export function VerbalWordSources({ word, scope = 'all' }: { word: string; scope?: 'all' | 'national' }) {
  const [row, setRow] = useState<Awaited<ReturnType<typeof getVerbalEvidence>>>(null);
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setRow(null); setError(false); setLoaded(false);
    getVerbalEvidence(word, scope).then(value => { if (!cancelled) { setRow(value); setLoaded(true); } })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [word, scope, attempt]);
  if (error) return <button type="button" className="btn btn-tonal btn-pill" onClick={() => setAttempt(value => value + 1)}>题源加载失败 · 重试</button>;
  if (!row) return <span role="status" style={{ fontSize: 12 }}>{loaded ? '本词暂无可展示的题源详情。' : '正在读取本词题源…'}</span>;
  return <div style={{ display: 'grid', gap: 8, fontSize: 12, lineHeight: 1.7 }}>
    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>{Array.from({ length: 10 }, (_, index) => 2017 + index).map(year => <span key={year}>{year} 年 {row.byYear[year] ?? 0} 题</span>)}</div>
    {row.examples.map(source => <a key={`${source.qid}-${source.title}`} href={source.url} target="_blank" rel="noreferrer" style={{ overflowWrap: 'anywhere' }}>{source.title} · 模块第 {source.order} 题</a>)}
  </div>;
}
