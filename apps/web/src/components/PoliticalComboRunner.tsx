import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  MistakeCauseTag,
  MistakeItem,
  POLITICAL_COMBO_DRILLS,
  PoliticalComboQuestion,
  PracticeRecord,
  buildPoliticalComboBatch,
  politicalComboToPracticeQuestion,
  uid,
} from '@xingce/core';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { UnifiedFsrsRecorder, useUnifiedDrillFeedback } from '../hooks/useUnifiedDrillFeedback';
import { stableOptionOrder } from '../utils/optionOrder';
import { playCorrectSound, playStageChime, playWrongSound } from '../utils/sound';
import { useChoiceProgress } from '../utils/choiceProgress';
import { PracticeResumeCard } from './PracticeResumeCard';
import { AnswerReview } from './AnswerReview';
import { QuestionErrataModal, QuestionErrataTarget } from './QuestionErrataModal';
import { ErrataInlineBanner, OptionAuditCollapse, QuickCauseTagPicker } from './RunnerParityBars';

interface PoliticalComboRunnerProps {
  soundEnabled: boolean;
  onOpenCard: (cardId: string) => void;
  onSavePracticeRecord: (record: PracticeRecord) => void;
  onMistake?: (item: MistakeItem) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onSaveMemoryCard?: (card: { front: string; back: string; tag: string; deck?: string; source?: string }) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const PoliticalComboRunner: React.FC<PoliticalComboRunnerProps> = ({
  soundEnabled,
  onOpenCard,
  onSavePracticeRecord,
  onMistake,
  onRecordFsrs,
  onSaveMemoryCard,
}) => {
  const feedback = useUnifiedDrillFeedback(onRecordFsrs);
  const [batchSize, setBatchSize] = useState<6 | 12>(12);
  const [savedCardIds, setSavedCardIds] = useState<string[]>([]);
  const [uncertainIds, setUncertainIds] = useState<string[]>([]);
  const [idx, setIdx] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [streak, setStreak] = useState<number>(0);
  const [finished, setFinished] = useState<boolean>(false);
  const [questions, setQuestions] = useState<PoliticalComboQuestion[]>([]);
  const [errataTarget, setErrataTarget] = useState<QuestionErrataTarget | null>(null);
  const [causeTags, setCauseTags] = useState<Record<string, MistakeCauseTag>>({});
  const progress = useChoiceProgress('political', 'theory', (record, mistakes) => {
    onSavePracticeRecord(record);
    mistakes.forEach(mistake => onMistake?.(mistake));
  }, onMistake);

  const current = questions[idx] ?? questions[0];

  useEffect(() => {
    feedback.resetForQuestion();
  }, [idx, current?.id]);

  useEffect(() => {
    if (!current && !finished) return;
    return registerBackHandler(() => {
      setQuestions([]);
      setFinished(false);
      return true;
    });
  }, [current, finished]);

  const displayOptions = useMemo(() => {
    if (!current) return [];
    return current.options.map((label, origIdx) => ({
      dispIdx: origIdx,
      origIdx,
      letter: OPTION_LETTERS[origIdx] ?? 'A',
      label,
    }));
  }, [current]);

  const restartBatch = (size: 6 | 12) => {
    triggerHaptic('light');
    setBatchSize(size);
    setIdx(0);
    setAnswers({});
    setStreak(0);
    setFinished(false);
    const seed = uid('political');
    const batch = buildPoliticalComboBatch(size).map(question => {
      const order = stableOptionOrder(4, `${question.id}_${seed}`);
      return { ...question, options: order.map(index => question.options[index]) as PoliticalComboQuestion['options'], answerIndex: order.indexOf(question.answerIndex) as PoliticalComboQuestion['answerIndex'] };
    });
    setQuestions(batch);
    progress.begin(batch.map(politicalComboToPracticeQuestion), '政治理论 · 组合判断', 'theory_combo', { politics: batch });
  };

  const selectedOrigIdx = current ? answers[current.id] : undefined;
  const isAnswered = selectedOrigIdx !== undefined;
  const isCorrect = current && isAnswered ? selectedOrigIdx === current.answerIndex : false;

  const correctTotal = useMemo(
    () => questions.filter((q) => answers[q.id] === q.answerIndex).length,
    [questions, answers]
  );

  const handleSelectOption = (origIdx: number) => {
    if (!current || answers[current.id] !== undefined || feedback.shouldSuppressClickAfterSwipe()) return;
    if (!progress.answer(idx, `${current.id}_${origIdx}`)) return;
    const right = origIdx === current.answerIndex;
    feedback.commitOutcome(`theory:${current.id}`, right);
    const nextAnswers = { ...answers, [current.id]: origIdx };
    setAnswers(nextAnswers);
    const nextStreak = right ? streak + 1 : 0;
    setStreak(nextStreak);

    if (right) {
      playCorrectSound(soundEnabled, nextStreak);
      triggerHaptic('success');
    } else {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
    }
  };

  const handleNextOrFinish = () => {
    if (!isAnswered) return;
    triggerHaptic('light');
    const next = progress.advance();
    if (next === undefined) return;
    if (idx + 1 < questions.length) {
      setIdx(next!);
      return;
    }
    if (!finished) {
      setFinished(true);
      const totalRight = questions.filter((q) => answers[q.id] === q.answerIndex).length;
      if (totalRight >= Math.ceil(questions.length * 0.7)) {
        playStageChime(soundEnabled);
      }
    }
  };

  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandlerRef.current = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (questions.length === 0 || finished || !current) return;
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
    if (document.querySelector('.modal-backdrop')) return;
    const choiceMap: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, A: 0, B: 1, C: 2, D: 3 };
    const mapped = choiceMap[e.key.toUpperCase()];
    if (mapped !== undefined && !isAnswered && mapped < current.options.length) {
      e.preventDefault();
      handleSelectOption(mapped);
    } else if ((e.key === 'Enter' || e.key === ' ') && isAnswered) {
      e.preventDefault();
      handleNextOrFinish();
    }
  };

  useEffect(() => {
    const listener = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  if (finished) {
    const rate = Math.round((correctTotal / Math.max(1, questions.length)) * 100);
    return (
      <div className="card card-blue" style={{ padding: 20, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>政治理论 · 组合判断练习完成</div>
            <h2 style={{ margin: '4px 0 0', fontSize: 24, fontWeight: 800 }}>
              答对 {correctTotal} / {questions.length} 题（{rate}%）
            </h2>
          </div>
          <Sparkles size={24} color="var(--accent)" />
        </div>
        <div style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
          错题和标记不确定的题目已保存到「复盘 → 错题本」，可展开解析、查看出处并重新练习。
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: 1 }}
            onClick={() => restartBatch(batchSize)}
          >
            <RotateCcw size={14} /> 再刷一轮 ({batchSize} 题)
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => restartBatch(batchSize === 12 ? 6 : 12)}
          >
            切到 {batchSize === 12 ? 6 : 12} 题模式
          </button>
        </div>
      </div>
    );
  }

  if (!current) return <div style={{ display: 'grid', gap: 12 }}>
    {progress.saved?.politics ? <PracticeResumeCard answered={progress.saved.answers.length} total={progress.saved.questions.length} label="政治理论 · 组合判断" onDiscard={progress.clear} warning={progress.warning} onResume={() => {
      const saved = progress.resume();
      if (!saved?.politics) return;
      setQuestions(saved.politics); setIdx(saved.cursor); setBatchSize(saved.politics.length <= 6 ? 6 : 12);
      setAnswers(Object.fromEntries(saved.answers.map((answer, index) => [saved.questions[index].id, saved.questions[index].options!.findIndex(option => option.id === answer)])));
      setFinished(false); setStreak(0);
    }} /> : null}
    <section className="card subject-settings">
      <p className="subject-stats">共 {POLITICAL_COMBO_DRILLS.length} 题 · 逐项判断与来源按需查看</p>
      <div className="subject-options">
        <button type="button" className="btn btn-primary btn-pill" onClick={() => restartBatch(6)}>练 6 题</button>
        <button type="button" className="btn btn-tonal btn-pill" onClick={() => restartBatch(12)}>练 12 题</button>
      </div>
    </section>
  </div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Top Batch & Progress Strip */}
      <div className="card" style={{ padding: '12px 14px', borderRadius: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className={`chip ${batchSize === 12 ? 'chip--active' : ''}`}
            style={{ padding: '5px 10px', fontSize: 12 }}
            onClick={() => batchSize !== 12 && restartBatch(12)}
          >
            练 12 题
          </button>
          <button
            type="button"
            className={`chip ${batchSize === 6 ? 'chip--active' : ''}`}
            style={{ padding: '5px 10px', fontSize: 12 }}
            onClick={() => batchSize !== 6 && restartBatch(6)}
          >
            精选 6 题
          </button>
        </div>
        <div className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
          第 {idx + 1} / {questions.length} 题 · 已对 {correctTotal}
        </div>
      </div>

      {/* Question Card */}
      <div className="card" style={{ padding: '16px 16px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: 'var(--accent)',
              background: 'var(--accent-soft)',
              padding: '3px 10px',
              borderRadius: 999,
            }}
          >
            {current.topicTag}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: current.mode === 'incorrect' ? 'var(--bad)' : 'var(--good)',
                background: current.mode === 'incorrect' ? 'rgba(255,59,48,0.1)' : 'rgba(52,199,89,0.12)',
                padding: '3px 10px',
                borderRadius: 999,
              }}
            >
              {current.judgmentKind === 'match' ? (current.mode === 'incorrect' ? '选择不符合题意的组合' : '选择符合题意的组合') : (current.mode === 'incorrect' ? '选择错误表述的组合' : '选择正确表述的组合')}
            </span>
            <button
              type="button"
              className="errata-trigger-btn"
              onClick={() =>
                setErrataTarget({
                  questionId: current.id,
                  moduleTitle: `政治理论 · ${current.topicTag}`,
                  prompt: `${current.title} ${current.stem}`,
                })
              }
            >
              纠错
            </button>
          </div>
        </div>

        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
            {current.title}
          </div>
          <div style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.4, color: 'var(--text)' }}>
            {current.stem}
          </div>
        </div>

        {/* 4 Numbered Statements */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {current.statements.map((st) => {
            const borderCol = !isAnswered
              ? 'var(--border)'
              : st.isCorrect
              ? 'var(--good)'
              : 'var(--bad)';
            const bgCol = !isAnswered
              ? 'var(--surface)'
              : st.isCorrect
              ? 'rgba(52,199,89,0.08)'
              : 'rgba(255,59,48,0.08)';
            return (
              <div
                key={st.num}
                style={{
                  border: '1px solid',
                  borderColor: borderCol,
                  background: bgCol,
                  borderRadius: 14,
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 14, lineHeight: 1.5, color: 'var(--text)' }}>
                  <span style={{ fontWeight: 800, color: 'var(--accent)', flexShrink: 0 }}>{st.num}</span>
                  <span style={{ flex: 1 }}>{st.text}</span>
                </div>
                {isAnswered ? (
                  <details style={{ fontSize: 12, paddingTop: 4, borderTop: '0.5px solid var(--border)' }}>
                    <summary style={{ cursor: 'pointer', color: st.isCorrect ? 'var(--good)' : 'var(--bad)' }}>{current.judgmentKind === 'match' ? (st.isCorrect ? '符合题意 · 查看依据' : '不符题意 · 查看判据') : (st.isCorrect ? '表述正确 · 查看依据' : '表述有误 · 查看判据')}</summary>
                    <span
                      style={{
                        fontSize: 12,
                        lineHeight: 1.4,
                        color: st.isCorrect ? 'var(--good)' : 'var(--bad)',
                        fontWeight: 600,
                      }}
                    >
                      {st.isCorrect ? '✓ ' : '✗ '}
                      {st.reason}
                    </span>
                    {st.cardId ? <button
                      type="button"
                      className="chip"
                      style={{ padding: '2px 8px', fontSize: 11 }}
                      onClick={() => onOpenCard(st.cardId!)}
                    >
                      <BookOpen size={11} /> 查看原文卡
                    </button> : null}
                  </details>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Options Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {displayOptions.map((opt) => {
            const picked = selectedOrigIdx === opt.origIdx;
            const actualRight = opt.origIdx === current.answerIndex;
            const isElim = !isAnswered && feedback.eliminatedIds.has(opt.letter);
            let border = 'var(--border)';
            let bg = 'var(--surface-elevated)';
            let fg = 'var(--text)';
            if (isAnswered) {
              if (actualRight) {
                border = 'var(--good)';
                bg = 'rgba(52,199,89,0.14)';
                fg = 'var(--good)';
              } else if (picked) {
                border = 'var(--bad)';
                bg = 'rgba(255,59,48,0.12)';
                fg = 'var(--bad)';
              }
            }
            return (
              <div key={opt.letter} className="micro-option-row">
                <button
                  type="button"
                  className={isElim ? 'opt-elim-strike' : undefined}
                  disabled={isAnswered}
                  onClick={() => handleSelectOption(opt.origIdx)}
                  {...feedback.bindOptionSwipe(opt.letter, isAnswered)}
                  onContextMenu={(e) => {
                    if (!isAnswered) {
                      e.preventDefault();
                      feedback.toggleEliminate(opt.letter);
                    }
                  }}
                  style={{
                    flex: 1,
                    border: '1.5px solid',
                    borderColor: border,
                    background: bg,
                    color: fg,
                    borderRadius: 14,
                    padding: '11px 12px',
                    fontSize: 14,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: isAnswered ? 'default' : 'pointer',
                    opacity: isElim ? 0.44 : 1,
                    textDecoration: isElim ? 'line-through' : undefined,
                  }}
                >
                  <span>{opt.letter}. {opt.label}</span>
                  {isAnswered && actualRight ? <CheckCircle2 size={16} /> : null}
                  {isAnswered && picked && !actualRight ? <XCircle size={16} /> : null}
                </button>
                {!isAnswered ? (
                  <button
                    type="button"
                    className={`opt-elim-btn${isElim ? ' opt-elim-btn--active' : ''}`}
                    aria-label={isElim ? `取消排除 ${opt.letter}` : `排除选项 ${opt.letter}`}
                    aria-pressed={isElim}
                    title={isElim ? '恢复此项' : '左滑或点击排除'}
                    onClick={() => feedback.toggleEliminate(opt.letter)}
                  >
                    ×
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Resolution & Next CTA */}
        {isAnswered ? (
          <div
            style={{
              background: isCorrect ? 'rgba(52,199,89,0.09)' : 'rgba(255,59,48,0.08)',
              border: '1px solid',
              borderColor: isCorrect ? 'var(--good)' : 'var(--bad)',
              borderRadius: 14,
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 700, color: isCorrect ? 'var(--good)' : 'var(--bad)' }}>
              {isCorrect ? '判断准确！' : `正确答案：${current.options[current.answerIndex]}（已自动存入错题本）`}
            </div>
            <AnswerReview key={current.id} category="theory" correct={isCorrect} explanation={politicalComboToPracticeQuestion(current).explanation} onKeep={progress.keep} warning={progress.warning} />
            <ErrataInlineBanner questionId={current.id} moduleKey="theory_combo" />
            <OptionAuditCollapse options={current.options} answerIndex={current.answerIndex} analysis={current.analysis} />
            {!isCorrect && onMistake ? (
              <QuickCauseTagPicker
                subject="theory"
                selected={causeTags[current.id] ?? ''}
                onSelect={(tag) => {
                  setCauseTags((prev) => ({ ...prev, [current.id]: tag }));
                  const pq = politicalComboToPracticeQuestion(current);
                  onMistake({
                    id: `pol_cause_${current.id}`,
                    timestamp: Date.now(),
                    category: 'theory',
                    subType: 'theory_combo',
                    subTypeLabel: '政治组合判断',
                    prompt: pq.prompt,
                    userAnswer: current.options[selectedOrigIdx ?? 0] ?? '',
                    expectedAnswer: String(pq.expectedValue),
                    formula: pq.formula,
                    explanation: pq.explanation,
                    mastered: false,
                    causeTag: tag,
                    questionSnapshot: pq,
                  });
                }}
              />
            ) : null}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`chip ${uncertainIds.includes(current.id) ? 'chip--active' : ''}`}
                style={{ fontSize: 11, padding: '4px 9px' }}
                onClick={() => {
                  if (uncertainIds.includes(current.id)) return;
                  triggerHaptic('light');
                  setUncertainIds((prev) => [...prev, current.id]);
                  onRecordFsrs?.(`theory:${current.id}`, { correct: false, elapsedSec: 12 });
                  const pq = politicalComboToPracticeQuestion(current);
                  onMistake?.({
                    id: uid('mis'),
                    timestamp: Date.now(),
                    category: 'theory',
                    subType: 'theory_combo',
                    subTypeLabel: '政治组合判断',
                    prompt: pq.prompt,
                    userAnswer: current.options[selectedOrigIdx ?? 0] ?? '',
                    expectedAnswer: String(pq.expectedValue),
                    formula: pq.formula,
                    explanation: pq.explanation,
                    mastered: false,
                    uncertain: true,
                    questionSnapshot: pq,
                  });
                }}
              >
                {uncertainIds.includes(current.id) ? '已标犹豫 (待复查)' : '? 犹豫/蒙对'}
              </button>
              {onSaveMemoryCard ? (
                <button
                  type="button"
                  className={`chip ${savedCardIds.includes(current.id) ? 'chip--active' : ''}`}
                  style={{ fontSize: 11, padding: '4px 9px' }}
                  onClick={() => {
                    if (savedCardIds.includes(current.id)) return;
                    triggerHaptic('success');
                    onSaveMemoryCard({
                      front: `${current.title}：${current.stem}`.slice(0, 220),
                      back: `${current.options[current.answerIndex]} · ${current.analysis}`.slice(0, 560),
                      tag: '政治组合',
                      deck: '政治理论',
                      source: `政治:${current.id}`,
                    });
                    setSavedCardIds((prev) => [...prev, current.id]);
                  }}
                >
                  {savedCardIds.includes(current.id) ? '已收进记忆卡' : '+ 收进记忆卡'}
                </button>
              ) : null}
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleNextOrFinish}
              style={{ width: '100%' }}
            >
              <span>{idx + 1 < questions.length ? '下一题' : '完成并记录成绩'}</span>
              <ChevronRight size={15} />
            </button>
          </div>
        ) : null}
      </div>
      <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
    </div>
  );
};
