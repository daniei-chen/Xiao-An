import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import {
  ANALOGY_DRILLS,
  COMMON_SENSE_DRILLS,
  CONFUSABLE_WORD_PAIRS,
  IDIOM_CONTEXT_DRILLS,
  IDIOM_LIBRARY,
  PENDING_ANALOGY_DRILLS,
  PENDING_IDIOM_CONTEXT_DRILLS,
  PENDING_POOL_AUDIT_SUMMARY,
  POLITICAL_COMBO_DRILLS,
  summarizeContentReviews,
  type ContentReview,
  type ContentSource,
} from '@xingce/core';
import { registerBackHandler } from '../utils/nativeBridge';
import { scrollPageToTop } from '../utils/scroll';

interface ContentAuditPageProps {
  onBack: () => void;
  onPractice: () => void;
}

interface AuditRow {
  id: string;
  title: string;
  detail?: string;
  identity: string;
  notes?: string[];
  answer?: string;
  options?: string[];
  analysis?: string;
  comparison?: string;
  excerpts?: string[];
  review?: ContentReview;
  sources?: ContentSource[];
}

const words: AuditRow[] = IDIOM_LIBRARY.filter((entry) => /^(sample|major|v023|v024)_word_/.test(entry.id)).map((word) => ({
  id: word.id, title: word.word,
  identity: word.id.startsWith('sample_') ? '用法精编样板' : '词典扩展词',
  notes: [word.explanation, word.collocation, word.distinction, word.exampleSentence].filter((text): text is string => Boolean(text)),
  excerpts: word.dictionaryExcerpts, review: word.review, sources: word.sourceRefs,
}));
const contextRows: AuditRow[] = [...IDIOM_CONTEXT_DRILLS, ...PENDING_IDIOM_CONTEXT_DRILLS].map((drill) => ({
  id: drill.id, title: drill.sentence, identity: drill.sourceRef?.label ?? drill.sourceTag ?? drill.tag,
  detail: drill.sentence,
  answer: drill.options[drill.answerIndex],
  options: drill.options.map((option, index) => [option, drill.optionAudit?.[index]].filter(Boolean).join(' · ')),
  analysis: drill.optionAudit ? undefined : drill.analysis,
  comparison: drill.similarWords?.[0]?.diff, review: drill.review,
  sources: drill.sourceRef ? [{ label: drill.sourceRef.label, url: drill.sourceRef.url, location: [drill.sourceRef.pages, drill.sourceRef.location, drill.sourceRef.note].filter(Boolean).join('\n') }] : [],
}));
const pairRows: AuditRow[] = CONFUSABLE_WORD_PAIRS.map((pair) => ({
  id: pair.id, title: `${pair.left} / ${pair.right}`, identity: pair.quizEnabled === false ? '辨析阅读卡' : '辨析与快刷',
  notes: [pair.leftNote, pair.rightNote, pair.miniExample], comparison: pair.quickTip,
  review: pair.review, sources: pair.sourceRefs,
}));
const analogyRows: AuditRow[] = ANALOGY_DRILLS.filter((item) => item.id.startsWith('provided_')).map((item) => ({
  id: item.id, title: item.stem, identity: '用户题本 · 本批复核',
  answer: item.options[item.answerIndex], options: item.options, analysis: item.analysis,
  review: item.review, sources: item.sourceRefs,
}));
const commonRows: AuditRow[] = COMMON_SENSE_DRILLS.filter((item) => item.id.startsWith('quality_common_')).map((item) => ({
  id: item.id, title: item.question, identity: '法律原创专项 · 讲义与法条对照',
  answer: item.options[item.answerIndex], options: item.options, analysis: item.analysis,
  review: item.review, sources: item.sourceRefs,
}));
const politicalRows: AuditRow[] = POLITICAL_COMBO_DRILLS.filter((item) => item.id.startsWith('quality_political_')).map((item) => ({
  id: item.id, title: item.title, identity: '政治原创组合 · 讲义与报告对照',
  notes: [item.stem, ...item.statements.map((statement) => `${statement.num} ${statement.text} · ${statement.isCorrect ? '正确' : '错误'} · ${statement.reason}`)],
  answer: item.options[item.answerIndex], options: item.options, analysis: item.analysis,
  review: item.review, sources: item.sourceRefs,
}));
const newContextRows = contextRows.filter(item => /^(v024_context|v023_context|major_v023_ctx)_/.test(item.id));
const newPairs = pairRows.filter(item => /^v023_(?:linked_)?pair_/.test(item.id));
const previousRows = [...contextRows.filter(item => item.id.startsWith('quality_ctx_')), ...pairRows.filter(item => item.id.startsWith('quality_pair_')), ...commonRows, ...politicalRows];
const freshRows = [...newContextRows, ...newPairs];
const pendingRows = [...contextRows, ...analogyRows].filter((item) => item.review?.status === 'pending');
const groups = {
  fresh: { label: '本轮精编', rows: freshRows },
  previous: { label: '上轮精编', rows: previousRows },
  words: { label: '扩展词', rows: words },
  practice: { label: '逻辑填空', rows: contextRows.filter((item) => item.review?.status !== 'pending') },
  pairs: { label: '辨析', rows: pairRows },
  analogy: { label: '类比复核', rows: analogyRows },
  pending: { label: '待核', rows: pendingRows },
};
type AuditScope = keyof typeof groups;
const reviewTotals = summarizeContentReviews([...IDIOM_LIBRARY, ...IDIOM_CONTEXT_DRILLS, ...PENDING_IDIOM_CONTEXT_DRILLS]);
const analogyReviewed = analogyRows.filter((item) => item.review?.status === 'reviewed').length;
const PAGE_SIZE = 8;

export function ContentAuditPage({ onBack, onPractice }: ContentAuditPageProps) {
  const [scope, setScope] = useState<AuditScope>('fresh');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const rows = useMemo(() => groups[scope].rows.filter((row) => row.title.includes(query.trim())), [scope, query]);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);

  useEffect(() => {
    return registerBackHandler(() => {
      onBack();
      return true;
    });
  }, [onBack]);

  return <div className="app-shell app-shell--no-tab subject-page" style={{ gap: 12 }}>
    <div className="ios-nav-bar">
      <button type="button" className="ios-back-btn" onClick={onBack}><ChevronLeft size={20} /> 言语</button>
      <span style={{ fontSize: 16, fontWeight: 700 }}>内容核验</span>
      <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>内容来源</span>
    </div>
    <div className="card" style={{ padding: 14, display: 'grid', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <strong style={{ fontSize: 14 }}>{IDIOM_LIBRARY.length} 词 · {IDIOM_CONTEXT_DRILLS.length} 道逻辑填空</strong>
        <button type="button" className="btn btn-primary btn-pill" style={{ fontSize: 12, padding: '8px 12px' }} onClick={onPractice}>练语境精练</button>
      </div>
      <details style={{ fontSize: 12, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
        <summary style={{ cursor: 'pointer', color: 'var(--accent)' }}>查看来源与审核范围</summary>
        <p>本轮增加 {newContextRows.filter(item => item.id.startsWith('v023_context_')).length} 道原创语境题、{newContextRows.filter(item => item.id.startsWith('major_v023_ctx_')).length} 道公开回忆资料题和 {newPairs.length} 组辨析。公开资料题保留参考答案，逐项判据可以回查原解析。</p>
        <p>两份类比题本的 {analogyRows.length} 道去重新题已逐题复核，{analogyReviewed} 道完成本批复核，{PENDING_ANALOGY_DRILLS.length} 道因分类口径、词义或答案竞争留待核实。待核类比及 {PENDING_IDIOM_CONTEXT_DRILLS.length} 道待核逻辑填空均已隔离，常规练习使用可练题库。</p>
        <p>{PENDING_POOL_AUDIT_SUMMARY.logicFillEvidence}</p>
        <p>{PENDING_POOL_AUDIT_SUMMARY.analogyEvidence}</p>
        <p>本轮增加 {words.filter(item => item.id.startsWith('v023_word_')).length} 个词典词条，部分词条附公开题卷语境。辨析共 {pairRows.length} 组，逐条可查看对照例句与来源。</p>
        <p>词库及逻辑填空中，{reviewTotals.reviewed} 条附独立复核记录，{reviewTotals.pending} 道参考答案待核，{reviewTotals.unreviewed} 条尚未附独立复核记录。该统计仅覆盖词库与逻辑填空。其他科目的本批记录可在下方查看。</p>
      </details>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {(Object.keys(groups) as AuditScope[]).map((id) => <button key={id} type="button" className={`chip ${scope === id ? 'active' : ''}`} aria-pressed={scope === id} onClick={() => { setScope(id); setPage(0); setExpandedId(null); setQuery(''); }}>{groups[id].label} {groups[id].rows.length}</button>)}
      </div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Search size={16} aria-hidden="true" />
        <input className="input-field" aria-label="搜索核验内容" placeholder="搜索词语或题干" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); setExpandedId(null); }} style={{ fontSize: 14, minWidth: 0 }} />
      </label>
      <span role="status" className="subject-stats">共 {rows.length} 条 · 点开查看内容</span>
    </div>
    {rows.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE).map((row) => {
      const expanded = expandedId === row.id;
      const pending = row.review?.status === 'pending';
      return <div key={row.id} className="card" style={{ padding: 14 }}>
        <button type="button" aria-expanded={expanded} onClick={() => setExpandedId(expanded ? null : row.id)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, width: '100%', border: 0, background: 'transparent', color: 'var(--text)', fontSize: 14, lineHeight: 1.5, textAlign: 'left', padding: 0, cursor: 'pointer' }}>
          <span style={{ minWidth: 0, overflowWrap: 'anywhere', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 3, overflow: 'hidden' }}>{row.title}</span><ChevronRight size={16} style={{ flexShrink: 0, transform: expanded ? 'rotate(90deg)' : undefined }} aria-hidden="true" />
        </button>
        {expanded ? <div style={{ display: 'grid', gap: 8, marginTop: 12, fontSize: 13, lineHeight: 1.7, overflowWrap: 'anywhere' }}>
          {row.detail ? <strong style={{ fontSize: 13, lineHeight: 1.7 }}>{row.detail}</strong> : null}
          <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{row.identity} · {pending ? '待核实' : row.review?.status === 'reviewed' ? '附本批复核' : '尚未附独立复核记录'}</span>
          {pending ? <p>{row.review?.note}</p> : <>
            {row.notes?.map((note, index) => <div key={index}>{note}</div>)}
            {row.answer ? <strong>参考答案 {row.answer}</strong> : null}
            {row.options?.map((option, index) => <div key={index}>{option}</div>)}
            {row.analysis ? <p style={{ whiteSpace: 'pre-wrap' }}>{row.analysis}</p> : null}
            {row.comparison ? <div style={{ color: 'var(--accent)' }}>{row.comparison}</div> : null}
            {row.excerpts?.length ? <details><summary>查看词典原始义项</summary>{row.excerpts.map((text, index) => <p key={index}>{text}</p>)}</details> : null}
          </>}
          <details>
            <summary>来源与复核记录</summary>
            {row.sources?.map((source, index) => <div key={index} style={{ marginTop: 8, fontSize: 11, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>
              <div>{source.label}</div><div>{source.location}</div>
              {source.url ? <a href={source.url} target="_blank" rel="noreferrer">查看原始来源</a> : null}
            </div>)}
            {row.review ? <p style={{ fontSize: 11 }}>{row.review.checkedAt} · {row.review.revision}<br />{row.review.note}</p> : <p style={{ fontSize: 11 }}>该条目尚未附本批独立复核记录。</p>}
          </details>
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
