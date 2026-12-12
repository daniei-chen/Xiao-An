import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  PenTool,
  RotateCcw,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  DataAnalysisSet,
  MistakeCauseTag,
  MistakeItem,
  PracticeRecord,
  UserPreferences,
  buildEstimationStrategies,
  evaluatePace,
  generateDataAnalysisSet,
  gradeAnswer,
  uid,
} from '@xingce/core';
import { useViewport } from '../hooks/useViewport';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { UnifiedFsrsRecorder, useUnifiedDrillFeedback } from '../hooks/useUnifiedDrillFeedback';
import { QuestionErrataModal, QuestionErrataTarget } from './QuestionErrataModal';
import { ErrataInlineBanner, OptionAuditCollapse, QuickCauseTagPicker } from './RunnerParityBars';
import { playCorrectSound, playWrongSound } from '../utils/sound';

interface DataAnalysisSetRunnerProps {
  initialSet?: DataAnalysisSet;
  preferences: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onOpenScratchpad: () => void;
  onOpenCheatsheet: () => void;
  onCompleteSession: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  onMistake?: (mistake: MistakeItem) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onSaveMemoryCard?: (card: { front: string; back: string; tag: string; deck?: string; source?: string }) => void;
  onBack: () => void;
}

export const DataAnalysisSetRunner: React.FC<DataAnalysisSetRunnerProps> = ({
  initialSet,
  preferences,
  onUpdatePrefs,
  onOpenScratchpad,
  onOpenCheatsheet,
  onCompleteSession,
  onMistake,
  onRecordFsrs,
  onSaveMemoryCard,
  onBack,
}) => {
  const feedback = useUnifiedDrillFeedback(onRecordFsrs);
  const { isTablet } = useViewport();
  const [daSet, setDaSet] = useState<DataAnalysisSet>(() => initialSet ?? generateDataAnalysisSet());
  const [errataTarget, setErrataTarget] = useState<QuestionErrataTarget | null>(null);
  const [savedCardIds, setSavedCardIds] = useState<string[]>([]);
  const [uncertainIds, setUncertainIds] = useState<string[]>([]);
  const [causeTags, setCauseTags] = useState<Record<string, MistakeCauseTag>>({});
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [materialCollapsed, setMaterialCollapsed] = useState(false);
  const [showCoach, setShowCoach] = useState(false);
  const [finishedRecord, setFinishedRecord] = useState<PracticeRecord | null>(null);
  const startMsRef = useRef<number>(Date.now());
  const recordedMistakesRef = useRef<MistakeItem[]>([]);

  useEffect(() => {
    return registerBackHandler(() => {
      onBack();
      return true;
    });
  }, [onBack]);

  useEffect(() => {
    feedback.resetForQuestion();
  }, [qIdx, daSet.id]);

  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandlerRef.current = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || finishedRecord || errataTarget) return;
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
    if (document.querySelector('.modal-backdrop')) return;
    const qList = daSet.questions;
    const qCur = qList[qIdx];
    if (!qCur) return;
    const chosenNow = answers[qIdx];
    const isAnsNow = chosenNow !== undefined;
    const opts = qCur.options ?? [];
    const choiceMap: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, A: 0, B: 1, C: 2, D: 3 };
    const mapped = choiceMap[e.key.toUpperCase()];
    if (mapped !== undefined && !isAnsNow && mapped < opts.length) {
      e.preventDefault();
      handleSelect(opts[mapped].id);
    } else if ((e.key === 'Enter' || e.key === ' ') && isAnsNow) {
      e.preventDefault();
      handleNextOrFinish();
    }
  };

  useEffect(() => {
    const listener = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const restartNewSet = () => {
    triggerHaptic('light');
    setDaSet(initialSet ?? generateDataAnalysisSet());
    setQIdx(0);
    setAnswers({});
    setFinishedRecord(null);
    feedback.resetForQuestion();
    feedback.resetCombo();
    recordedMistakesRef.current = [];
    startMsRef.current = Date.now();
  };

  if (finishedRecord) {
    const acc = Math.round((finishedRecord.correctCount / Math.max(1, finishedRecord.totalCount)) * 100);
    const sec = Math.round(finishedRecord.durationMs / 1000);
    return (
      <div className="app-shell app-shell--no-tab">
        <div className="ios-nav-bar">
          <button type="button" className="ios-back-btn" onClick={onBack}>
            <ChevronLeft size={20} /> 返回专项
          </button>
          <span style={{ fontSize: 16, fontWeight: 700 }}>五题套组结算</span>
          <span style={{ width: 64 }} />
        </div>

        <div className="card card-blue" style={{ padding: 20, textAlign: 'center' }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>{daSet.title}</div>
          <div className="tabular" style={{ fontSize: 42, fontWeight: 800, marginTop: 6, color: 'var(--text)' }}>
            {acc}%
          </div>
          <div className="tabular" style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
            答对 {finishedRecord.correctCount} / {finishedRecord.totalCount} 题 · 总用时 {sec}s
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 18 }}>
            <button type="button" className="btn btn-primary btn-pill" style={{ padding: '12px', fontSize: 14 }} onClick={restartNewSet}>
              <RotateCcw size={15} /> {initialSet ? '重做本组' : '换一篇新材料'}
            </button>
            <button type="button" className="btn btn-tonal btn-pill" style={{ padding: '12px', fontSize: 14 }} onClick={onBack}>
              返回资料库
            </button>
          </div>
        </div>
      </div>
    );
  }

  const questions = daSet.questions;
  const q = questions[qIdx];
  const chosenId = answers[qIdx];
  const answeredCurrent = chosenId !== undefined;
  const isCurrentCorrect = answeredCurrent && gradeAnswer(q, chosenId).correct;

  const handleSelect = (optId: string) => {
    if (answeredCurrent || feedback.shouldSuppressClickAfterSwipe()) return;
    const nextAnswers = { ...answers, [qIdx]: optId };
    setAnswers(nextAnswers);
    const res = gradeAnswer(q, optId);
    feedback.commitOutcome(`da:${q.id}`, res.correct);
    if (res.correct) {
      triggerHaptic('success');
      playCorrectSound(preferences.soundEnabled);
    } else {
      triggerHaptic('error');
      playWrongSound(preferences.soundEnabled);
      const mis: MistakeItem = {
        id: uid('mis'),
        timestamp: Date.now(),
        category: 'data_analysis',
        subType: q.subType,
        subTypeLabel: q.subTypeLabel,
        prompt: q.prompt,
        materialText: q.materialText,
        userAnswer: res.userAnswer,
        expectedAnswer: res.expectedDisplay,
        formula: q.formula,
        explanation: q.explanation,
        mastered: false,
        questionSnapshot: q,
      };
      recordedMistakesRef.current = [...recordedMistakesRef.current, mis];
      onMistake?.(mis);
    }
  };

  const handleNextOrFinish = () => {
    if (qIdx + 1 < questions.length) {
      setQIdx(qIdx + 1);
      return;
    }
    const finalCorrect = questions.filter((item, i) => {
      const a = answers[i];
      return a ? gradeAnswer(item, a).correct : false;
    }).length;
    const durationMs = Math.max(1000, Date.now() - startMsRef.current);
    const rec: PracticeRecord = {
      id: uid('rec'),
      timestamp: Date.now(),
      category: 'data_analysis',
      subType: 'full_set_5',
      subTypeLabel: `整篇套组·${daSet.title}`,
      totalCount: questions.length,
      correctCount: finalCorrect,
      durationMs,
      paceGrade: evaluatePace(durationMs, questions.length),
      evaluationKind: 'objective',
    };
    setFinishedRecord(rec);
    onCompleteSession(rec, recordedMistakesRef.current);
  };

  const materialCard = (
    <div className="card" style={{ padding: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>{daSet.sourceStyle}</span>
          <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)', marginTop: 2 }}>{daSet.title}</div>
        </div>
        {!isTablet && (
          <button
            type="button"
            className="btn btn-soft btn-pill"
            style={{ fontSize: 12, padding: '4px 10px' }}
            onClick={() => setMaterialCollapsed((v) => !v)}
          >
            {materialCollapsed ? (
              <>
                <ChevronDown size={14} /> 展开材料
              </>
            ) : (
              <>
                <ChevronUp size={14} /> 收起
              </>
            )}
          </button>
        )}
      </div>

      {(!materialCollapsed || isTablet) && (
        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
            {daSet.materialText}
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table
              className="tabular"
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: 12,
                border: '1px solid var(--border-strong)',
              }}
            >
              <thead>
                <tr style={{ background: 'var(--surface-alt)' }}>
                  {daSet.materialTable.headers.map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: '7px 8px',
                        textAlign: 'left',
                        borderBottom: '1px solid var(--border-strong)',
                        fontWeight: 700,
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {daSet.materialTable.rows.map((row, ri) => (
                  <tr
                    key={ri}
                    style={{
                      background: ri === 0 ? 'var(--accent-soft)' : 'var(--surface)',
                      fontWeight: ri === 0 ? 700 : 500,
                    }}
                  >
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        style={{
                          padding: '6px 8px',
                          borderBottom: '1px solid var(--border)',
                        }}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {daSet.chartBars && daSet.chartBars.length > 0 ? (
            <div style={{ padding: '10px 12px', borderRadius: 14, background: 'var(--surface-alt)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>分项体量与同比对比图</div>
              {daSet.chartBars.map((bar) => {
                const maxVal = Math.max(...daSet.chartBars!.map((b) => b.value), 1);
                const pctW = Math.max(8, Math.round((bar.value / maxVal) * 100));
                return (
                  <div key={bar.label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11 }}>
                    <span style={{ width: 84, flexShrink: 0, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {bar.label}
                    </span>
                    <div style={{ flex: 1, height: 8, borderRadius: 999, background: 'var(--surface)', overflow: 'hidden' }}>
                      <div style={{ width: `${pctW}%`, height: '100%', borderRadius: 999, background: bar.rate >= 0 ? 'var(--accent)' : 'var(--bad)' }} />
                    </div>
                    <span className="tabular" style={{ width: 72, textAlign: 'right', color: 'var(--text)' }}>
                      {bar.value} ({bar.rate >= 0 ? `+${bar.rate}%` : `${bar.rate}%`})
                    </span>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );

  const questionCard = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Q1 - Q5 pills */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {questions.map((_, i) => {
          const picked = answers[i];
          const done = picked !== undefined;
          const ok = done && gradeAnswer(questions[i], picked).correct;
          return (
            <button
              key={i}
              type="button"
              className={`chip ${qIdx === i ? 'chip--active' : ''}`}
              style={{
                fontSize: 12,
                padding: '5px 12px',
                borderColor: done ? (ok ? 'var(--good)' : 'var(--bad)') : undefined,
              }}
              onClick={() => setQIdx(i)}
            >
              第 {i + 1} 题 {done ? (ok ? '✓' : '×') : ''}
            </button>
          );
        })}
      </div>

      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
            {q.subTypeLabel}
          </span>
          <button
            type="button"
            className="errata-trigger-btn"
            onClick={() =>
              setErrataTarget({
                questionId: q.id,
                moduleTitle: q.subTypeLabel || '资料分析套组',
                prompt: q.prompt,
              })
            }
          >
            纠错
          </button>
        </div>
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', lineHeight: 1.5 }}>
          {q.prompt}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
          {(q.options ?? []).map((opt) => {
            const isPicked = chosenId === opt.id;
            const isAns = opt.id === String(q.expectedValue);
            const isElim = !answeredCurrent && feedback.eliminatedIds.has(opt.id);
            let border = '1px solid var(--border-strong)';
            let bg = 'var(--surface)';
            if (answeredCurrent) {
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
                  disabled={answeredCurrent}
                  onClick={() => handleSelect(opt.id)}
                  {...feedback.bindOptionSwipe(opt.id, answeredCurrent)}
                  onContextMenu={(e) => {
                    if (!answeredCurrent) {
                      e.preventDefault();
                      feedback.toggleEliminate(opt.id);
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
                    cursor: answeredCurrent ? 'default' : 'pointer',
                    opacity: isElim ? 0.44 : 1,
                    textDecoration: isElim ? 'line-through' : undefined,
                  }}
                >
                  <span
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 999,
                      background: answeredCurrent && isAns ? 'var(--good)' : 'var(--accent-soft)',
                      color: answeredCurrent && isAns ? '#ffffff' : 'var(--accent)',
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
                {!answeredCurrent ? (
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

      {answeredCurrent && (
        <div
          className="card"
          style={{
            padding: 14,
            borderLeft: `4px solid ${isCurrentCorrect ? 'var(--good)' : 'var(--bad)'}`,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontWeight: 700,
              fontSize: 14,
              color: isCurrentCorrect ? 'var(--good)' : 'var(--bad)',
            }}
          >
            {isCurrentCorrect ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
            <span>{isCurrentCorrect ? '解答正确' : `参考选项：${String(q.expectedValue)}`}</span>
          </div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginTop: 6 }}>
            {q.formula}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7, marginTop: 4 }}>
            {q.explanation}
          </div>
          <ErrataInlineBanner questionId={q.id} moduleKey={q.subType || 'da_set'} />
          {q.options && q.options.length > 0 ? (
            <OptionAuditCollapse
              options={q.options.map((o) => o.label)}
              answerIndex={Math.max(
                0,
                q.options.findIndex((o) => o.id === String(q.expectedValue) || o.label === String(q.expectedValue))
              )}
              analysis={q.explanation}
            />
          ) : null}
          {!isCurrentCorrect && onMistake ? (
            <QuickCauseTagPicker
              subject="data_analysis"
              selected={causeTags[q.id] ?? ''}
              onSelect={(tag) => {
                setCauseTags((prev) => ({ ...prev, [q.id]: tag }));
                const existingMis = [...recordedMistakesRef.current].reverse().find((m) => m.prompt === q.prompt);
                const nextMis: MistakeItem = existingMis
                  ? { ...existingMis, causeTag: tag }
                  : {
                      id: `da_cause_${q.id}`,
                      timestamp: Date.now(),
                      category: 'data_analysis',
                      subType: q.subType,
                      subTypeLabel: q.subTypeLabel,
                      prompt: q.prompt,
                      materialText: q.materialText,
                      userAnswer: String(chosenId ?? ''),
                      expectedAnswer: `${String(q.expectedValue)}${q.unit ?? ''}`,
                      formula: q.formula,
                      explanation: q.explanation,
                      mastered: false,
                      causeTag: tag,
                      questionSnapshot: q,
                    };
                recordedMistakesRef.current = recordedMistakesRef.current.map((m) =>
                  m.id === nextMis.id ? nextMis : m
                );
                onMistake(nextMis);
              }}
            />
          ) : null}
          <div style={{ marginTop: 8 }}>
            <button
              type="button"
              className="chip"
              style={{ fontSize: 11, padding: '4px 10px' }}
              onClick={() => setShowCoach((v) => !v)}
            >
              {showCoach ? '收起估算法教练' : '估算法教练 (4 招对比)'}
            </button>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              <button
                type="button"
                className={`chip ${uncertainIds.includes(q.id) ? 'chip--active' : ''}`}
                style={{ fontSize: 11, padding: '3px 9px' }}
                onClick={() => {
                  if (uncertainIds.includes(q.id)) return;
                  triggerHaptic('light');
                  setUncertainIds((prev) => [...prev, q.id]);
                  onRecordFsrs?.(`da:${q.id}`, { correct: false, elapsedSec: 15 });
                  const mis: MistakeItem = {
                    id: uid('mis'),
                    timestamp: Date.now(),
                    category: 'data_analysis',
                    subType: q.subType,
                    subTypeLabel: q.subTypeLabel,
                    prompt: q.prompt,
                    materialText: q.materialText,
                    userAnswer: String(chosenId ?? ''),
                    expectedAnswer: `${String(q.expectedValue)}${q.unit ?? ''}`,
                    formula: q.formula,
                    explanation: q.explanation,
                    mastered: false,
                    uncertain: true,
                    questionSnapshot: q,
                  };
                  recordedMistakesRef.current = [...recordedMistakesRef.current, mis];
                  onMistake?.(mis);
                }}
              >
                {uncertainIds.includes(q.id) ? '已标犹豫 (待复查)' : '? 犹豫/蒙对'}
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
                      front: `[${q.subTypeLabel}] ${q.prompt}`.slice(0, 220),
                      back: `公式：${q.formula} · 答案：${String(q.expectedValue)}${q.unit ?? ''} · ${q.explanation}`.slice(0, 560),
                      tag: q.subTypeLabel || '资料公式',
                      deck: '资料分析',
                      source: `资料:${q.id}`,
                    });
                    setSavedCardIds((prev) => [...prev, q.id]);
                  }}
                >
                  {savedCardIds.includes(q.id) ? '已收进记忆卡' : '+ 收进记忆卡'}
                </button>
              ) : null}
            </div>
            {showCoach && (() => {
              const coach = buildEstimationStrategies(q.subType, q.prompt, q.formula);
              return (
                <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {coach.strategies.map((st) => (
                    <div key={st.id} className="surface-pill" style={{ padding: '8px 10px', borderRadius: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700, color: st.recommended ? 'var(--accent)' : 'var(--text)' }}>
                        <span>{st.name}{st.recommended ? ' · 推荐' : ''}</span>
                        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{st.errorBound}</span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: 3 }}>
                        {st.stepsSummary}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ width: '100%', padding: '11px', fontSize: 14, marginTop: 12 }}
            onClick={handleNextOrFinish}
          >
            {qIdx + 1 >= questions.length ? '完成本篇（查看战报）' : '下一小题'}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="app-shell app-shell--no-tab">
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={20} /> 返回
        </button>
        <span className="tabular" style={{ fontSize: 14, fontWeight: 700 }}>
          整篇 5 题套组 · {qIdx + 1}/5
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 32, height: 32 }}
            onClick={() => onUpdatePrefs({ soundEnabled: !preferences.soundEnabled })}
            aria-label="音效开关"
          >
            {preferences.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
          <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onOpenCheatsheet} aria-label="速查">
            <BookOpen size={14} />
          </button>
          <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onOpenScratchpad} aria-label="草稿">
            <PenTool size={14} />
          </button>
        </div>
      </div>

      {isTablet ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, alignItems: 'start' }}>
          {materialCard}
          {questionCard}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {materialCard}
          {questionCard}
        </div>
      )}
      <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
    </div>
  );
};
