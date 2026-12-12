import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronLeft, XCircle } from 'lucide-react';
import { MistakeItem, PracticeQuestion, PracticeRecord, evaluatePace, gradeAnswer, uid } from '@xingce/core';
import { QuestionErrataModal, QuestionErrataTarget } from '../../components/QuestionErrataModal';
import { UnifiedFsrsRecorder, useUnifiedDrillFeedback } from '../../hooks/useUnifiedDrillFeedback';
import { triggerHaptic } from '../../utils/nativeBridge';
import { playCorrectSound, playWrongSound } from '../../utils/sound';

interface VerbalChoiceRunnerProps {
  questions: PracticeQuestion[];
  title: string;
  subType: string;
  soundEnabled: boolean;
  onComplete: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onSaveMemoryCard?: (card: { front: string; back: string; tag: string; deck?: string; source?: string }) => void;
  onExit: () => void;
}

/**
 * 易混词辨析与语句表达共享的 10 题快刷选择题练习器。
 */
export const VerbalChoiceRunner: React.FC<VerbalChoiceRunnerProps> = ({
  questions,
  title,
  subType,
  soundEnabled,
  onComplete,
  onRecordFsrs,
  onSaveMemoryCard,
  onExit,
}) => {
  const feedback = useUnifiedDrillFeedback(onRecordFsrs);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [rightCount, setRightCount] = useState(0);
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [doneRecord, setDoneRecord] = useState<PracticeRecord | null>(null);
  const [errataTarget, setErrataTarget] = useState<QuestionErrataTarget | null>(null);
  const [savedCardIds, setSavedCardIds] = useState<string[]>([]);
  const [uncertainMark, setUncertainMark] = useState(false);
  const startRef = useRef<number>(Date.now());

  useEffect(() => {
    feedback.resetForQuestion();
    setUncertainMark(false);
  }, [idx, questions]);

  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandlerRef.current = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || doneRecord || errataTarget) return;
    const qCur = questions[idx];
    if (!qCur) return;
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
    if (document.querySelector('.modal-backdrop')) return;
    const isAnsNow = picked !== null;
    const opts = qCur.options ?? [];
    const choiceMap: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, A: 0, B: 1, C: 2, D: 3 };
    const mapped = choiceMap[e.key.toUpperCase()];
    if (mapped !== undefined && !isAnsNow && mapped < opts.length) {
      e.preventDefault();
      const chosen = opts[mapped];
      if (!chosen || feedback.shouldSuppressClickAfterSwipe()) return;
      setPicked(chosen.id);
      const res = gradeAnswer(qCur, chosen.id);
      feedback.commitOutcome(`verbal:${qCur.id}`, res.correct);
      if (res.correct) {
        triggerHaptic('success');
        playCorrectSound(soundEnabled);
        setRightCount((v) => v + 1);
      } else {
        triggerHaptic('error');
        playWrongSound(soundEnabled);
        setMistakes((prev) => [
          ...prev,
          {
            id: uid('mis'),
            timestamp: Date.now(),
            category: 'idioms',
            subType: qCur.subType,
            subTypeLabel: qCur.subTypeLabel,
            prompt: qCur.prompt,
            userAnswer: res.userAnswer,
            expectedAnswer: res.expectedDisplay,
            formula: qCur.formula,
            explanation: qCur.explanation,
            mastered: false,
            questionSnapshot: qCur,
          },
        ]);
      }
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && isAnsNow) {
      e.preventDefault();
      if (idx + 1 >= questions.length) {
        const durationMs = Math.max(1000, Date.now() - startRef.current);
        const rec: PracticeRecord = {
          id: uid('rec'),
          timestamp: Date.now(),
          category: 'idioms',
          subType,
          subTypeLabel: title,
          totalCount: questions.length,
          correctCount: rightCount,
          durationMs,
          paceGrade: evaluatePace(durationMs, questions.length),
          evaluationKind: 'objective',
        };
        setDoneRecord(rec);
        onComplete(rec, mistakes);
      } else {
        setIdx((i) => i + 1);
        setPicked(null);
      }
    }
  };

  useEffect(() => {
    const listener = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  if (doneRecord) {
    const acc = Math.round((doneRecord.correctCount / Math.max(1, doneRecord.totalCount)) * 100);
    return (
      <div className="app-shell app-shell--no-tab">
        <div className="ios-nav-bar">
          <button type="button" className="ios-back-btn" onClick={onExit}>
            <ChevronLeft size={20} /> 返回
          </button>
          <span style={{ fontWeight: 700, fontSize: 16 }}>专项小结</span>
          <span style={{ width: 54 }} />
        </div>
        <div className="card card-blue" style={{ padding: 20, textAlign: 'center', borderRadius: 18 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>{title}</div>
          <div className="tabular" style={{ fontSize: 42, fontWeight: 800, marginTop: 6 }}>
            {acc}%
          </div>
          <div className="tabular" style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
            答对 {doneRecord.correctCount} / {doneRecord.totalCount} 题
          </div>
          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ width: '100%', padding: '12px', fontSize: 14, marginTop: 16 }}
            onClick={onExit}
          >
            返回言语专项
          </button>
        </div>
      </div>
    );
  }

  const q = questions[idx];
  if (!q) return null;
  const answered = picked !== null;
  const isCorrect = answered && gradeAnswer(q, picked).correct;

  return (
    <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onExit}>
          <ChevronLeft size={20} /> 退出
        </button>
        <span className="tabular" style={{ fontWeight: 700, fontSize: 14 }}>
          {title} · {idx + 1}/{questions.length}
        </span>
        <span style={{ width: 48 }} />
      </div>
      <div className="card" style={{ padding: 16, borderRadius: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>
            {q.subTypeLabel}
          </span>
          <button
            type="button"
            className="errata-trigger-btn"
            onClick={() =>
              setErrataTarget({
                questionId: q.id,
                moduleTitle: q.subTypeLabel || title,
                prompt: q.prompt,
              })
            }
          >
            纠错
          </button>
        </div>
        <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.5, whiteSpace: 'pre-line' }}>{q.prompt}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
          {(q.options ?? []).map((opt) => {
            const isPicked = picked === opt.id;
            const isAns = opt.id === String(q.expectedValue);
            const isElim = !answered && feedback.eliminatedIds.has(opt.id);
            let border = '1px solid var(--border-strong)';
            let bg = 'var(--surface)';
            if (answered) {
              if (isAns) {
                border = '2px solid var(--good)';
                bg = 'rgba(52, 199, 89, 0.12)';
              } else if (isPicked) {
                border = '2px solid var(--bad)';
                bg = 'rgba(255, 59, 48, 0.10)';
              }
            }
            return (
              <div key={opt.id} className="micro-option-row">
                <button
                  type="button"
                  className={isElim ? 'opt-elim-strike' : undefined}
                  disabled={answered}
                  {...feedback.bindOptionSwipe(opt.id, answered)}
                  onContextMenu={(e) => {
                    if (!answered) {
                      e.preventDefault();
                      feedback.toggleEliminate(opt.id);
                    }
                  }}
                  onClick={() => {
                    if (answered || feedback.shouldSuppressClickAfterSwipe()) return;
                    setPicked(opt.id);
                    const res = gradeAnswer(q, opt.id);
                    feedback.commitOutcome(`verbal:${q.id}`, res.correct);
                    if (res.correct) {
                      triggerHaptic('success');
                      playCorrectSound(soundEnabled);
                      setRightCount((v) => v + 1);
                    } else {
                      triggerHaptic('error');
                      playWrongSound(soundEnabled);
                      const mis: MistakeItem = {
                        id: uid('mis'),
                        timestamp: Date.now(),
                        category: 'idioms',
                        subType: q.subType,
                        subTypeLabel: q.subTypeLabel,
                        prompt: q.prompt,
                        userAnswer: res.userAnswer,
                        expectedAnswer: res.expectedDisplay,
                        formula: q.formula,
                        explanation: q.explanation,
                        mastered: false,
                        questionSnapshot: q,
                      };
                      setMistakes((prev) => [...prev, mis]);
                    }
                  }}
                  style={{
                    flex: 1,
                    border,
                    background: bg,
                    borderRadius: 14,
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    textAlign: 'left',
                    cursor: answered ? 'default' : 'pointer',
                    opacity: isElim ? 0.44 : 1,
                    textDecoration: isElim ? 'line-through' : undefined,
                  }}
                >
                  <span
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 999,
                      background: answered && isAns ? 'var(--good)' : 'var(--accent-soft)',
                      color: answered && isAns ? '#ffffff' : 'var(--accent)',
                      fontSize: 12,
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {opt.id}
                  </span>
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', lineHeight: 1.5 }}>
                    {opt.label}
                  </span>
                </button>
                {!answered ? (
                  <button
                    type="button"
                    className={`opt-elim-btn${isElim ? ' opt-elim-btn--active' : ''}`}
                    aria-label={isElim ? `取消排除 ${opt.id}` : `排除选项 ${opt.id}`}
                    aria-pressed={isElim}
                    title={isElim ? '恢复此项' : '左滑或点击排除'}
                    onClick={() => feedback.toggleEliminate(opt.id)}
                  >
                    ×
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
      {answered && (
        <div
          className="card"
          style={{
            padding: 14,
            borderRadius: 18,
            borderLeft: `4px solid ${isCorrect ? 'var(--good)' : 'var(--bad)'}`,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontWeight: 700,
              fontSize: 14,
              color: isCorrect ? 'var(--good)' : 'var(--bad)',
            }}
          >
            {isCorrect ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
            <span>{isCorrect ? '选择准确' : `参考选项：${String(q.expectedValue)}`}</span>
          </div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginTop: 6 }}>{q.formula}</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7, marginTop: 4 }}>
            {q.explanation}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            <button
              type="button"
              className={`chip ${uncertainMark ? 'chip--active' : ''}`}
              style={{ fontSize: 11, padding: '3px 9px' }}
              onClick={() => {
                triggerHaptic('light');
                if (!uncertainMark) {
                  setUncertainMark(true);
                  onRecordFsrs?.(`verbal:${q.id}`, { correct: false, elapsedSec: 12 });
                  setMistakes((prev) =>
                    prev.some((m) => m.id === `unc_${q.id}`)
                      ? prev
                      : [
                          ...prev,
                          {
                            id: `unc_${q.id}`,
                            timestamp: Date.now(),
                            category: 'idioms',
                            subType,
                            subTypeLabel: title,
                            prompt: q.prompt,
                            userAnswer: String(picked ?? ''),
                            expectedAnswer: String(q.expectedValue),
                            formula: q.formula,
                            explanation: q.explanation,
                            mastered: false,
                            uncertain: true,
                            questionSnapshot: q,
                          },
                        ]
                  );
                }
              }}
            >
              {uncertainMark ? '已标犹豫 (FSRS强化)' : '? 犹豫/蒙对'}
            </button>
            {onSaveMemoryCard ? (
              <button
                type="button"
                className={`chip ${savedCardIds.includes(q.id) ? 'chip--active' : ''}`}
                style={{ fontSize: 11, padding: '3px 9px' }}
                onClick={() => {
                  if (savedCardIds.includes(q.id)) return;
                  triggerHaptic('success');
                  onSaveMemoryCard({
                    front: q.prompt.slice(0, 220),
                    back: `答案：${String(q.expectedValue)} · ${q.formula || q.explanation}`.slice(0, 560),
                    tag: title,
                    deck: '言语辨析',
                    source: `言语:${q.id}`,
                  });
                  setSavedCardIds((prev) => [...prev, q.id]);
                }}
              >
                {savedCardIds.includes(q.id) ? '已收进记忆卡' : '+ 收进记忆卡'}
              </button>
            ) : null}
          </div>
          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ width: '100%', padding: '11px', fontSize: 14, marginTop: 12 }}
            onClick={() => {
              if (idx + 1 >= questions.length) {
                const durationMs = Math.max(1000, Date.now() - startRef.current);
                const rec: PracticeRecord = {
                  id: uid('rec'),
                  timestamp: Date.now(),
                  category: 'idioms',
                  subType,
                  subTypeLabel: title,
                  totalCount: questions.length,
                  correctCount: rightCount,
                  durationMs,
                  paceGrade: evaluatePace(durationMs, questions.length),
                  evaluationKind: 'objective',
                };
                setDoneRecord(rec);
                onComplete(rec, mistakes);
              } else {
                setIdx((i) => i + 1);
                setPicked(null);
              }
            }}
          >
            {idx + 1 >= questions.length ? '查看结算' : '下一题'}
          </button>
        </div>
      )}
      <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
    </div>
  );
};
