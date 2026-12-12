import React, { lazy, Suspense, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Search } from 'lucide-react';
import {
  computeVerbalCorpusAnalytics,
  lookupWordClarity,
} from '@xingce/core';
import { VERBAL_CORPUS_META, VERBAL_FREQUENCY_INDEX } from '../data/verbalFrequencyIndex';
import { registerBackHandler } from '../utils/nativeBridge';
import { scrollPageToTop } from '../utils/scroll';

interface VerbalCorpusPageProps {
  onBack: () => void;
  onPractice: () => void;
}

const VerbalWordSources = lazy(() => import('../components/VerbalWordSources').then(module => ({ default: module.VerbalWordSources })));
const PAGE_SIZE = 6;

export const VerbalCorpusPage: React.FC<VerbalCorpusPageProps> = ({ onBack, onPractice }) => {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query.trim());
  const [scope, setScope] = useState<'all' | 'national'>('all');
  const [sort, setSort] = useState<'questionCount' | 'answerCount'>('questionCount');
  const [page, setPage] = useState(0);
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [analyticsDim, setAnalyticsDim] = useState<'rising' | 'cooling' | 'traps' | 'core' | 'national'>('rising');
  const analytics = useMemo(() => computeVerbalCorpusAnalytics(10), []);

  useEffect(() => {
    return registerBackHandler(() => {
      if (selectedWord) {
        setSelectedWord(null);
        return true;
      }
      onBack();
      return true;
    });
  }, [selectedWord, onBack]);

  const rows = useMemo(() => VERBAL_FREQUENCY_INDEX.filter((row) =>
    (deferredQuery ? row.word.includes(deferredQuery) : scope === 'national' || row.questionCount >= 3) &&
    (scope === 'all' || row.nationalCount > 0)
  ).sort((left, right) => {
    if (scope === 'national') {
      const field = sort === 'questionCount' ? 'nationalCount' : 'nationalAnswerCount';
      return right[field] - left[field] || right.nationalCount - left.nationalCount || left.word.localeCompare(right.word, 'zh-CN');
    }
    return right[sort] - left[sort] || right.questionCount - left.questionCount;
  }), [deferredQuery, scope, sort]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);

  return (
    <div className="app-shell app-shell--no-tab subject-page" style={{ gap: 12 }}>
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={21} /> 返回言语
        </button>
        <span style={{ fontSize: 16, fontWeight: 700 }}>十年真题词频</span>
        <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>2017—2026</span>
      </div>

      <div className="card" style={{ padding: 16, display: 'grid', gap: 12 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>
            {VERBAL_CORPUS_META.paperCount} 套卷 · {VERBAL_CORPUS_META.uniqueQuestions.toLocaleString()} 道去重题
          </div>
          <button type="button" className="btn btn-primary btn-pill" onClick={onPractice} style={{ fontSize: 12, padding: '8px 12px' }}>
            练高频专项 40 题
          </button>
        </div>
        <p className="subject-stats">国考、省考公开回忆资料样本 · 搜索可查 {VERBAL_CORPUS_META.wordCount.toLocaleString()} 个词形</p>
        <details style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          <summary style={{ cursor: 'pointer', color: 'var(--accent)' }}>查看统计口径与年度覆盖</summary>
          <p>国考及 31 个省级地区的公开回忆资料样本。同词同题计一次，同题跨卷去重。默认展示至少出现 3 题的 {VERBAL_CORPUS_META.recurrentWordCount.toLocaleString()} 个词形，搜索可查全部 {VERBAL_CORPUS_META.wordCount.toLocaleString()} 个词形。</p>
          <p>{VERBAL_CORPUS_META.note}</p>
          <p>国考 {VERBAL_CORPUS_META.nationalPaperCount} 套、{VERBAL_CORPUS_META.nationalQuestions} 道去重题。省考包括分级与专项职位卷，排除市考。筛除 {VERBAL_CORPUS_META.excludedQuestions} 条选项不完整或格式不符的出现记录。</p>
          <p>“选项出现”含正确项与干扰项。筛选国考后，出现次数、参考答案和题源详情均按国考卷计算。所选范围内的同题有答案缺失或冲突时，该题只计选项出现。</p>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', textAlign: 'left', fontSize: 12 }}>
              <caption style={{ textAlign: 'left', fontWeight: 700 }}>每年词语选项样本</caption>
              <thead><tr><th>年度</th><th>卷数</th><th>去重题数</th></tr></thead>
              <tbody>{Object.entries(VERBAL_CORPUS_META.papersByYear).map(([year, papers]) => <tr key={year}><td>{year}</td><td>{papers}</td><td>{VERBAL_CORPUS_META.byYear[year as keyof typeof VERBAL_CORPUS_META.byYear]}</td></tr>)}</tbody>
            </table>
          </div>
          <p>一题跨不同年份出现，会计入各对应年份，因此年度题数之和可能超过全局去重题数。</p>
          <a href={VERBAL_CORPUS_META.sourceUrl} target="_blank" rel="noreferrer">公开语料来源</a>
        </details>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Search size={16} aria-hidden="true" />
          <input className="input-field" aria-label="搜索十年词频" placeholder="搜索词语，例如 相辅相成、整合" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); setSelectedWord(null); }} style={{ minWidth: 0, fontSize: 14 }} />
        </label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className={`chip ${scope === 'all' ? 'active' : ''}`} aria-pressed={scope === 'all'} onClick={() => { setScope('all'); setPage(0); setSelectedWord(null); }}>国考与省考</button>
          <button type="button" className={`chip ${scope === 'national' ? 'active' : ''}`} aria-pressed={scope === 'national'} onClick={() => { setScope('national'); setPage(0); setSelectedWord(null); }}>有国考来源</button>
          <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12 }}>
            排序
            <select className="input-field" value={sort} onChange={(event) => { setSort(event.target.value as typeof sort); setPage(0); setSelectedWord(null); }} style={{ fontSize: 12, width: 'auto' }}>
              <option value="questionCount">{scope === 'national' ? '国考出现' : '选项出现'}</option>
              <option value="answerCount">{scope === 'national' ? '国考参考答案' : '全样本参考答案'}</option>
            </select>
          </label>
        </div>
        <div role="status" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>找到 {rows.length.toLocaleString()} 个词形</div>
      </div>

      <div className="card" style={{ padding: 14, borderRadius: 24, display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>
              十年真题多维透视（近 5 年对比前 5 年题次比 {analytics.recentVsEarlyRatioPct}%）
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              实算升温词 / 降温词 / 高频陪跑干扰词 / 高命中核心词 / 国考偏重词
            </div>
          </div>
          <button
            type="button"
            className="chip chip--active"
            style={{ fontSize: 12, padding: '6px 12px' }}
            onClick={() => setShowAnalytics((v) => !v)}
          >
            {showAnalytics ? '收起透视' : '展开多维透视'}
          </button>
        </div>
        {showAnalytics && (
          <>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {([
                { id: 'rising', label: '近年升温词' },
                { id: 'cooling', label: '十年降温词' },
                { id: 'traps', label: '高频陪跑干扰词' },
                { id: 'core', label: '高命中答案词' },
                { id: 'national', label: '国考高频词' },
              ] as const).map((dim) => (
                <button
                  key={dim.id}
                  type="button"
                  className={`chip ${analyticsDim === dim.id ? 'chip--active' : ''}`}
                  style={{ fontSize: 12, padding: '5px 10px' }}
                  onClick={() => setAnalyticsDim(dim.id)}
                >
                  {dim.label}
                </button>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
              {(analyticsDim === 'rising' ? analytics.risingWords : analyticsDim === 'cooling' ? analytics.coolingWords : []).map((w) => (
                <button
                  key={w.word}
                  type="button"
                  className="card"
                  style={{ padding: 10, borderRadius: 14, textAlign: 'left', display: 'grid', gap: 4 }}
                  onClick={() => { setQuery(w.word); setPage(0); setSelectedWord(w.word); }}
                >
                  <strong style={{ fontSize: 14, color: 'var(--text)' }}>{w.word}</strong>
                  <span className="tabular" style={{ fontSize: 11, color: w.delta >= 0 ? 'var(--good)' : 'var(--bad)', fontWeight: 700 }}>
                    17–21年 {w.earlyCount}次 → 22–26年 {w.recentCount}次 ({w.delta >= 0 ? `+${w.delta}` : w.delta})
                  </span>
                </button>
              ))}
              {(analyticsDim === 'traps'
                ? analytics.highDistractorTraps
                : analyticsDim === 'core'
                  ? analytics.highHitCoreWords
                  : analyticsDim === 'national'
                    ? analytics.nationalPreferredWords
                    : []
              ).map((w) => (
                <button
                  key={w.word}
                  type="button"
                  className="card"
                  style={{ padding: 10, borderRadius: 14, textAlign: 'left', display: 'grid', gap: 4 }}
                  onClick={() => { setQuery(w.word); setPage(0); setSelectedWord(w.word); }}
                >
                  <strong style={{ fontSize: 14, color: 'var(--text)' }}>{w.word}</strong>
                  <span className="tabular" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                    出现{w.questionCount} · 答案{w.answerCount} ({w.answerRatePct}%) · 国考{w.nationalCount}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {rows.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE).map((row) => {
        const expanded = selectedWord === row.word;
        const clarity = expanded ? lookupWordClarity(row.word) : null;
        return (
          <div key={row.word} className="card" style={{ padding: 12, borderRadius: 18, display: 'grid', gap: 10 }}>
            <button type="button" aria-expanded={expanded} onClick={() => setSelectedWord(expanded ? null : row.word)} style={{ background: 'transparent', border: 0, padding: 0, color: 'var(--text)', textAlign: 'left', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
              <strong style={{ fontSize: 16 }}>{row.word}</strong>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.7 }}>选项 {scope === 'national' ? row.nationalCount : row.questionCount} 题 · 参考答案 {scope === 'national' ? row.nationalAnswerCount : row.answerCount} 题</span>
              <span style={{ fontSize: 12, color: 'var(--accent)' }}>{expanded ? '收起' : '看辨析与题源'}</span>
            </button>
            {expanded ? (
              <div style={{ display: 'grid', gap: 9, fontSize: 13, lineHeight: 1.7 }}>
                {clarity ? <>
                  <div>{clarity.explanation}</div>
                  {clarity.collocation ? <div style={{ color: 'var(--text-secondary)' }}>{clarity.collocation}</div> : null}
                  {clarity.distinction ? <div style={{ color: 'var(--accent)' }}>{clarity.distinction}</div> : null}
                </> : <div style={{ color: 'var(--text-secondary)' }}>此词已纳入频次统计，释义与辨析尚待编审。</div>}
                <div style={{ fontSize: 12, fontWeight: 700 }}>来源示例，使用言语模块内题序</div>
                <Suspense fallback={<span role="status">正在读取本词题源…</span>}><VerbalWordSources key={row.word} word={row.word} scope={scope} /></Suspense>
              </div>
            ) : null}
          </div>
        );
      })}
      {rows.length === 0 ? <div className="card" style={{ padding: 18, fontSize: 13 }}>当前样本和筛选条件下没有匹配词形，可缩短关键词或切换国考与省考。</div> : null}
      <nav className="subject-pagination" aria-label="词频分页">
        <button type="button" className="btn btn-tonal btn-pill" disabled={currentPage === 0} onClick={() => { setPage(currentPage - 1); setSelectedWord(null); scrollPageToTop(false); }}>上一页</button>
        <span className="tabular" aria-live="polite">{currentPage + 1} / {pageCount}</span>
        <button type="button" className="btn btn-tonal btn-pill" disabled={currentPage + 1 >= pageCount} onClick={() => { setPage(currentPage + 1); setSelectedWord(null); scrollPageToTop(false); }}>下一页</button>
      </nav>
    </div>
  );
};
