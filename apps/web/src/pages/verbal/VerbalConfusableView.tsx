import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { CONFUSABLE_WORD_PAIRS, PracticeQuestion, buildConfusableQuizBatch } from '@xingce/core';
import verbalLinkIndex from '../../data/verbalLinkIndex.generated.json';
import { PaginationBar } from '../../components/ui/PaginationBar';
import { SubpageNav } from '../../components/ui/SubpageNav';
import { triggerHaptic } from '../../utils/nativeBridge';

interface VerbalConfusableViewProps {
  query: string;
  page: number;
  onChangeQuery: (query: string) => void;
  onChangePage: (page: number) => void;
  onStartQuiz: (questions: PracticeQuestion[], title: string, subType: string) => void;
  onPracticeContext: (words: string[]) => void;
  onBack: () => void;
}

/**
 * 言语理解 — 高频易混词辨析分页浏览与二选一快刷入口。
 * 通过预编译 verbalLinkIndex 判断是否存在语境关联题，避免静态依赖大题库数组。
 */
export const VerbalConfusableView: React.FC<VerbalConfusableViewProps> = ({
  query,
  page,
  onChangeQuery,
  onChangePage,
  onStartQuiz,
  onPracticeContext,
  onBack,
}) => {
  const [revealedConfusable, setRevealedConfusable] = useState<Set<string>>(() => new Set());
  const contextWordSet = useMemo(() => new Set<string>(verbalLinkIndex.contextWords), []);

  const q = query.trim();
  const filteredPairs = useMemo(
    () =>
      q
        ? CONFUSABLE_WORD_PAIRS.filter(
            (p) =>
              p.left.includes(q) ||
              p.right.includes(q) ||
              p.focus.includes(q) ||
              p.quickTip.includes(q)
          )
        : CONFUSABLE_WORD_PAIRS,
    [q]
  );

  const pageCount = Math.max(1, Math.ceil(filteredPairs.length / 6));
  const currentPage = Math.min(page, pageCount - 1);

  return (
    <div className="app-shell app-shell--no-tab subject-page" style={{ gap: 12 }}>
      <SubpageNav
        backLabel="返回言语"
        title="高频易混词辨析"
        onBack={onBack}
        rightSlot={
          <span className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
            {CONFUSABLE_WORD_PAIRS.length} 组
          </span>
        }
      />

      <div className="card" style={{ padding: 14, borderRadius: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span className="subject-stats">{filteredPairs.length} 组辨析</span>
          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ padding: '7px 12px', fontSize: 12, flexShrink: 0 }}
            onClick={() => {
              triggerHaptic('light');
              onStartQuiz(buildConfusableQuizBatch(10), '易混词二选一快刷', 'confusable_quiz');
            }}
          >
            二选一快刷
          </button>
        </div>
        <div style={{ position: 'relative', marginTop: 10 }}>
          <Search
            size={14}
            color="var(--text-muted)"
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
          />
          <input
            className="input-field"
            style={{ paddingLeft: 34, fontSize: 13 }}
            placeholder="搜成语或辨析点（如：首当其冲、一蹴而就）"
            aria-label="搜索易混词"
            value={query}
            onChange={(e) => {
              onChangeQuery(e.target.value);
              onChangePage(0);
              setRevealedConfusable(new Set());
            }}
          />
        </div>
      </div>

      <div className="tablet-2col" style={{ gap: 10 }}>
        {filteredPairs.slice(currentPage * 6, (currentPage + 1) * 6).map((pair) => {
          const expanded = revealedConfusable.has(pair.id);
          const hasContextLink = contextWordSet.has(pair.left) || contextWordSet.has(pair.right);
          return (
            <div
              key={pair.id}
              className="card"
              style={{ padding: 14, borderRadius: 18, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <button
                type="button"
                className="subject-group-toggle"
                aria-expanded={expanded}
                onClick={() => {
                  triggerHaptic('light');
                  setRevealedConfusable(expanded ? new Set() : new Set([pair.id]));
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--accent)' }}>{pair.left}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>vs</span>
                  <span style={{ fontSize: 16, fontWeight: 700, color: '#5856D6' }}>{pair.right}</span>
                </span>
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent)' }}>
                  {expanded ? '收起' : '点开辨析'}
                </span>
              </button>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                {pair.focus}
              </div>
              {expanded ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 6, borderTop: '0.5px solid var(--border)' }}>
                  <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--text)' }}>
                    <strong style={{ color: 'var(--accent)' }}>{pair.left}：</strong>
                    {pair.leftNote}
                  </div>
                  <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--text)' }}>
                    <strong style={{ color: '#5856D6' }}>{pair.right}：</strong>
                    {pair.rightNote}
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      lineHeight: 1.5,
                      color: 'var(--good)',
                      background: 'rgba(52,199,89,0.1)',
                      padding: '6px 9px',
                      borderRadius: 10,
                    }}
                  >
                    判别线索 {pair.quickTip}
                  </div>
                  <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--text-secondary)', whiteSpace: 'pre-line' }}>
                    例句：{pair.miniExample}
                  </div>
                  {pair.quizEnabled === false ? (
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5 }}>结合所附语境阅读辨析。</div>
                  ) : null}
                  {pair.sourceRefs?.length ? (
                    <details style={{ fontSize: 11, lineHeight: 1.7 }}>
                      <summary style={{ cursor: 'pointer' }}>查看来源</summary>
                      {pair.sourceRefs.map((source) => (
                        <p key={source.label}>
                          {source.label} · {source.location}
                        </p>
                      ))}
                    </details>
                  ) : null}
                  {hasContextLink ? (
                    <button
                      type="button"
                      className="btn btn-tonal btn-pill"
                      onClick={() => onPracticeContext([pair.left, pair.right])}
                    >
                      练这组词的相关语境
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      {filteredPairs.length === 0 ? <p className="subject-stats">没有匹配的词组，试试其他关键词。</p> : null}
      <PaginationBar
        page={currentPage}
        pageCount={pageCount}
        totalItems={filteredPairs.length}
        unitLabel="组"
        ariaLabel="易混词分页"
        onChangePage={(next) => {
          onChangePage(next);
          setRevealedConfusable(new Set());
        }}
      />
    </div>
  );
};
