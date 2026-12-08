import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import {
  CONFUSABLE_WORD_PAIRS,
  IDIOM_CONTEXT_DRILLS,
  IDIOM_LIBRARY,
  PENDING_IDIOM_CONTEXT_DRILLS,
  summarizeContentReviews,
} from '@xingce/core';
import { scrollPageToTop } from '../utils/scroll';

interface ContentAuditPageProps {
  onBack: () => void;
  onPractice: () => void;
}

const words = IDIOM_LIBRARY.filter((entry) => entry.id.startsWith('sample_word_'));
const drills = IDIOM_CONTEXT_DRILLS.filter((drill) => drill.tag === '首批精编');
const pairs = CONFUSABLE_WORD_PAIRS.filter((pair) => pair.id.startsWith('sample_pair_'));
const reviewTotals = summarizeContentReviews([...IDIOM_LIBRARY, ...IDIOM_CONTEXT_DRILLS, ...PENDING_IDIOM_CONTEXT_DRILLS]);
const PAGE_SIZE = 8;

export function ContentAuditPage({ onBack, onPractice }: ContentAuditPageProps) {
  const [scope, setScope] = useState<'words' | 'practice' | 'pending'>('words');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const rows = useMemo(() => {
    const source = scope === 'words'
      ? words.map((word) => ({ id: word.id, title: word.word, word, drill: null }))
      : (scope === 'practice' ? drills : PENDING_IDIOM_CONTEXT_DRILLS).map((drill) => ({ id: drill.id, title: drill.sentence, word: null, drill }));
    return source.filter((row) => row.title.includes(query.trim()));
  }, [scope, query]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);

  return <div className="app-shell app-shell--no-tab subject-page" style={{ gap: 12 }}>
    <div className="ios-nav-bar">
      <button type="button" className="ios-back-btn" onClick={onBack}><ChevronLeft size={20} /> 言语</button>
      <span style={{ fontSize: 16, fontWeight: 700 }}>内容核验</span>
      <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>首批精编</span>
    </div>
    <div className="card" style={{ padding: 14, display: 'grid', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <strong style={{ fontSize: 14 }}>{words.length} 个新词 · {drills.length} 道精编题</strong>
        <button type="button" className="btn btn-primary btn-pill" style={{ fontSize: 12, padding: '8px 12px' }} onClick={onPractice}>练首批精编</button>
      </div>
      <details style={{ fontSize: 12, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
        <summary style={{ cursor: 'pointer', color: 'var(--accent)' }}>查看来源与审核范围</summary>
        <p>新词依据 2017—2026 年公开回忆资料语料选取，每词至少出现在三道去重题中，释义逐词对照教育部《重編國語辭典修訂本》。搭配、例句与辨析为小岸整理。</p>
        <p>本批 {drills.length} 道逻辑填空为原创，逐题核对语境线索、四项组合与辨析对象。另新增 {pairs.length} 组辨析阅读卡和 22 道各科样板题。</p>
        <p>当前词库与逻辑填空中，{reviewTotals.reviewed} 条附有本轮复核记录，{reviewTotals.pending} 道参考答案待核，{reviewTotals.unreviewed} 条存量内容尚未附本轮复核记录。待核题保留来源，完成核验后再进入练习。</p>
        <p>复核日期为 2026 年 12 月 8 日，首批修订号为 sample-20261208-r1。</p>
      </details>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {([
          ['words', `新词 ${words.length}`], ['practice', `精编 ${drills.length}`], ['pending', `待核 ${PENDING_IDIOM_CONTEXT_DRILLS.length}`],
        ] as const).map(([id, label]) => <button key={id} type="button" className={`chip ${scope === id ? 'active' : ''}`} aria-pressed={scope === id} onClick={() => { setScope(id); setPage(0); setExpandedId(null); setQuery(''); }}>{label}</button>)}
      </div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Search size={16} aria-hidden="true" />
        <input className="input-field" aria-label="搜索本批内容" placeholder={scope === 'words' ? '搜索新词' : '搜索题干'} value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); setExpandedId(null); }} style={{ fontSize: 14, minWidth: 0 }} />
      </label>
      <span role="status" className="subject-stats">共 {rows.length} 条 · 点开查看内容</span>
    </div>
    {rows.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE).map((row) => {
      const expanded = expandedId === row.id;
      return <div key={row.id} className="card" style={{ padding: 14 }}>
        <button type="button" aria-expanded={expanded} onClick={() => setExpandedId(expanded ? null : row.id)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, width: '100%', border: 0, background: 'transparent', color: 'var(--text)', fontSize: 14, lineHeight: 1.5, textAlign: 'left', padding: 0, cursor: 'pointer' }}>
          <span>{row.title}</span><ChevronRight size={16} style={{ flexShrink: 0, transform: expanded ? 'rotate(90deg)' : undefined }} aria-hidden="true" />
        </button>
        {expanded ? <div style={{ display: 'grid', gap: 8, marginTop: 12, fontSize: 13, lineHeight: 1.7 }}>
          {row.word ? <>
            <div>{row.word.explanation}</div>
            <div>{row.word.collocation}</div>
            <div style={{ color: 'var(--accent)' }}>{row.word.relatedWords?.join(' / ')} · {row.word.distinction}</div>
            <div>{row.word.exampleSentence}</div>
            {row.word.sourceRefs?.map((source) => <div key={source.label} style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{source.label} · {source.location}</div>)}
          </> : row.drill ? <>
            {scope === 'pending' ? <div style={{ color: 'var(--text-secondary)' }}>{row.drill.review?.note}</div> : <>
              <strong>参考答案 {row.drill.options[row.drill.answerIndex]}</strong>
              {row.drill.options.map((option, index) => <div key={option}>{option} · {row.drill!.optionAudit?.[index]}</div>)}
              <div style={{ color: 'var(--accent)' }}>{row.drill.similarWords?.[0]?.diff}</div>
            </>}
            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{row.drill.sourceRef?.label ?? row.drill.sourceTag}</div>
          </> : null}
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{row.word?.review?.revision ?? row.drill?.review?.revision}</div>
        </div> : null}
      </div>;
    })}
    {rows.length === 0 ? <div className="card" style={{ padding: 16, fontSize: 13 }}>没有匹配内容，试试其他词语。</div> : null}
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
      <button type="button" className="btn btn-tonal btn-pill" disabled={currentPage === 0} onClick={() => { setPage(currentPage - 1); setExpandedId(null); scrollPageToTop(false); }}>上一页</button>
      <span style={{ fontSize: 12 }}>{currentPage + 1} / {pageCount}</span>
      <button type="button" className="btn btn-tonal btn-pill" disabled={currentPage + 1 >= pageCount} onClick={() => { setPage(currentPage + 1); setExpandedId(null); scrollPageToTop(false); }}>下一页</button>
    </div>
  </div>;
}
