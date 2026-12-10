import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import {
  PracticeQuestion,
  VERBAL_SENTENCE_DRILLS,
  VerbalSentenceKind,
  buildVerbalSentenceBatch,
} from '@xingce/core';
import { PaginationBar } from '../../components/ui/PaginationBar';
import { SubpageNav } from '../../components/ui/SubpageNav';
import { triggerHaptic } from '../../utils/nativeBridge';
import { scrollPageToTop } from '../../utils/scroll';

interface VerbalSentenceViewProps {
  browse?: boolean;
  onChangeBrowse?: (browse: boolean) => void;
  onStartQuiz: (questions: PracticeQuestion[], title: string, subType: string) => void;
  onBack: () => void;
}

/**
 * 言语理解 — 语句表达（病句辨析与语句排序）练习设置与考点目录。
 */
export const VerbalSentenceView: React.FC<VerbalSentenceViewProps> = ({
  browse: controlledBrowse,
  onChangeBrowse,
  onStartQuiz,
  onBack,
}) => {
  const [innerBrowse, setInnerBrowse] = useState(false);
  const browse = controlledBrowse ?? innerBrowse;
  const setBrowse = (next: boolean) => {
    setInnerBrowse(next);
    onChangeBrowse?.(next);
  };
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState<VerbalSentenceKind | 'all'>('all');

  const filteredList =
    filter === 'all' ? VERBAL_SENTENCE_DRILLS : VERBAL_SENTENCE_DRILLS.filter((d) => d.kind === filter);
  const pageCount = Math.max(1, Math.ceil(filteredList.length / 6));
  const currentPage = Math.min(page, pageCount - 1);

  return (
    <div className="app-shell app-shell--no-tab subject-page">
      <SubpageNav
        backLabel={browse ? '语句' : '言语'}
        title={browse ? '语句考点目录' : '语句表达'}
        onBack={() => {
          if (browse) {
            setBrowse(false);
            scrollPageToTop(false);
          } else {
            onBack();
          }
        }}
      />
      {browse ? (
        <>
          <select
            className="input-field"
            aria-label="语句考点题型"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value as typeof filter);
              setPage(0);
            }}
          >
            <option value="all">全部 {VERBAL_SENTENCE_DRILLS.length} 题</option>
            <option value="病句辨析">病句辨析</option>
            <option value="语句排序">语句排序</option>
          </select>
          {filteredList.slice(currentPage * 6, (currentPage + 1) * 6).map((drill) => (
            <details key={drill.id} name="sentence-guide" className="card subject-guide">
              <summary>
                {drill.rule}
                <small>{drill.kind}</small>
              </summary>
              <p className="subject-explanation" style={{ whiteSpace: 'pre-line' }}>
                {drill.prompt}
              </p>
              <p className="subject-answer">{drill.options[drill.answerIndex]}</p>
              <p className="subject-explanation">{drill.analysis}</p>
            </details>
          ))}
          <PaginationBar
            page={currentPage}
            pageCount={pageCount}
            totalItems={filteredList.length}
            unitLabel="题"
            ariaLabel="语句考点分页"
            onChangePage={setPage}
          />
        </>
      ) : (
        <>
          <section className="card subject-settings" aria-label="语句练习设置">
            <fieldset className="subject-fieldset">
              <legend>选择题型</legend>
              <div className="subject-options">
                {(['all', '病句辨析', '语句排序'] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    className={`chip ${filter === kind ? 'active' : ''}`}
                    aria-pressed={filter === kind}
                    onClick={() => {
                      setFilter(kind);
                      setPage(0);
                    }}
                  >
                    {kind === 'all' ? `全部 ${VERBAL_SENTENCE_DRILLS.length} 题` : kind}
                  </button>
                ))}
              </div>
            </fieldset>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              onClick={() => {
                triggerHaptic('light');
                const qs = buildVerbalSentenceBatch(filter, 10);
                onStartQuiz(
                  qs,
                  filter === 'all' ? '病句与语句排序综合' : `言语专项·${filter}`,
                  'verbal_sentence'
                );
              }}
            >
              开始练习 10 题
            </button>
          </section>
          <button
            type="button"
            className="home-module"
            onClick={() => {
              setBrowse(true);
              scrollPageToTop(false);
            }}
          >
            <span className="home-module__title">考点目录</span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
};
