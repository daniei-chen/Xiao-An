import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  PenTool,
  RotateCcw,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  AuxiliaryDrillPrefs,
  MistakeCauseTag,
  MistakeItem,
  PracticeQuestion,
  PracticeRecord,
  QUANT_EYE_DRILLS,
  QUANT_TEMPLATE_TOPICS,
  QuantEyeMethod,
  QuantTemplateTopic,
  UserPreferences,
  evaluatePace,
  generateQuantTemplateBatch,
  gradeAnswer,
  prioritizeAndShuffleDrills,
  uid,
} from '@xingce/core';
import { MicroDrillItem, MicroDrillRunner } from '../components/MicroDrillRunner';
import { QuestionErrataModal, QuestionErrataTarget } from '../components/QuestionErrataModal';
import { ErrataInlineBanner, OptionAuditCollapse, QuickCauseTagPicker } from '../components/RunnerParityBars';
import { SettlementRing } from '../components/SettlementRing';
import { UnifiedFsrsRecorder, useUnifiedDrillFeedback } from '../hooks/useUnifiedDrillFeedback';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { playCorrectSound, playWrongSound } from '../utils/sound';

interface QuantTemplatesPageProps {
  preferences: UserPreferences;
  records: PracticeRecord[];
  initialTopic?: QuantTemplateTopic | 'all';
  drillPrefs?: AuxiliaryDrillPrefs;
  seenIds?: string[];
  onMarkSeen?: (ids: string[]) => void;
  onUpdateDrillPrefs?: (patch: AuxiliaryDrillPrefs) => void;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onOpenScratchpad: () => void;
  onOpenCheatsheet: () => void;
  onCompleteSession: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  onMistake?: (mistake: MistakeItem) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onSaveMemoryCard?: (card: { front: string; back: string; tag: string; deck?: string; source?: string }) => void;
  onBack: () => void;
}

export const QuantTemplatesPage: React.FC<QuantTemplatesPageProps> = ({
  preferences,
  records,
  initialTopic = 'all',
  drillPrefs,
  seenIds,
  onMarkSeen,
  onUpdateDrillPrefs,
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
  const [savedCardIds, setSavedCardIds] = useState<string[]>([]);
  const [uncertainIds, setUncertainIds] = useState<string[]>([]);
  const [topic, setTopic] = useState<QuantTemplateTopic | 'all'>(initialTopic);
  const [topicQuery, setTopicQuery] = useState('');
  const [batchSize, setBatchSize] = useState(8);
  const [eyeMethod, setEyeMethod] = useState<QuantEyeMethod | 'all'>('all');
  const [eyeState, setEyeState] = useState<{ items: MicroDrillItem[]; totalPoolCount: number } | null>(null);
  const [questions, setQuestions] = useState<PracticeQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [revealedHints, setRevealedHints] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [finishedRecord, setFinishedRecord] = useState<PracticeRecord | null>(null);
  const [errataTarget, setErrataTarget] = useState<QuestionErrataTarget | null>(null);
  const [causeTags, setCauseTags] = useState<Record<string, MistakeCauseTag>>({});
  const [eliminated, setEliminated] = useState<Set<string>>(() => new Set());
  const [fastFlow, setFastFlow] = useState<boolean>(() => {
    try {
      return localStorage.getItem('xiaoan_fast_flow_v1') === '1';
    } catch {
      return false;
    }
  });
  const startMsRef = useRef(Date.now());
  const fastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setEliminated(new Set());
  }, [index, questions]);

  useEffect(() => {
    return () => {
      if (fastTimerRef.current !== null) {
        window.clearTimeout(fastTimerRef.current);
      }
    };
  }, []);

  const stats = useMemo(() => {
    const mine = records.filter((r) => r.subType.startsWith('quant_'));
    const total = mine.reduce((s, r) => s + r.totalCount, 0);
    const correct = mine.reduce((s, r) => s + r.correctCount, 0);
    return {
      rounds: mine.length,
      total,
      acc: total > 0 ? Math.round((correct / total) * 100) : null,
    };
  }, [records]);

  useEffect(() => {
    return registerBackHandler(() => {
      if (finishedRecord || questions) {
        setQuestions(null);
        setFinishedRecord(null);
        return true;
      }
      onBack();
      return true;
    });
  }, [finishedRecord, questions, onBack]);

  const sessionKeyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  sessionKeyRef.current = () => {};
  useEffect(() => {
    const fn = (e: KeyboardEvent) => sessionKeyRef.current(e);
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, []);

  const clearFastTimer = () => {
    if (fastTimerRef.current !== null) {
      window.clearTimeout(fastTimerRef.current);
      fastTimerRef.current = null;
    }
  };

  const toggleFastFlow = () => {
    clearFastTimer();
    setFastFlow((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('xiaoan_fast_flow_v1', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const startRound = (chosenTopic: QuantTemplateTopic | 'all' = topic, size = batchSize) => {
    clearFastTimer();
    triggerHaptic('light');
    setTopic(chosenTopic);
    setIndex(0);
    setSelectedId(null);
    setRevealedHints(0);
    setCorrectCount(0);
    setMistakes([]);
    setFinishedRecord(null);
    setEliminated(new Set());
    startMsRef.current = Date.now();
    setQuestions(generateQuantTemplateBatch(chosenTopic, size));
  };

  const startWrongRetry = () => {
    const wrongQuestions = mistakes
      .map((m) => m.questionSnapshot)
      .filter((item): item is PracticeQuestion => Boolean(item));
    if (wrongQuestions.length === 0) return;
    clearFastTimer();
    triggerHaptic('light');
    setIndex(0);
    setSelectedId(null);
    setRevealedHints(0);
    setCorrectCount(0);
    setMistakes([]);
    setFinishedRecord(null);
    setEliminated(new Set());
    startMsRef.current = Date.now();
    setQuestions(wrongQuestions);
  };

  const startEyeRound = (targetMethod: QuantEyeMethod | 'all' = eyeMethod) => {
    triggerHaptic('light');
    setEyeMethod(targetMethod);
    const pool =
      targetMethod === 'all' ? QUANT_EYE_DRILLS : QUANT_EYE_DRILLS.filter((d) => d.method === targetMethod);
    const { batch, totalPool } = prioritizeAndShuffleDrills(pool, seenIds, 10);
    setEyeState({
      totalPoolCount: totalPool,
      items: batch.map((d) => ({
        id: d.id,
        tagLabel: d.method,
        prompt: d.prompt,
        highlightSegments: d.eyeSegments,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
      })),
    });
  };

  if (eyeState) {
    return (
      <MicroDrillRunner
        title={eyeMethod === 'all' ? '秒杀题眼 5 法' : `题眼 · ${eyeMethod}`}
        backLabel="数量"
        category="basic_calc"
        subType={`quant_eye_${eyeMethod}`}
        items={eyeState.items}
        totalPoolCount={eyeState.totalPoolCount}
        soundEnabled={preferences.soundEnabled}
        defaultFastFlow
        drillPrefs={drillPrefs}
        seenIds={seenIds}
        onMarkSeen={onMarkSeen}
        onUpdateDrillPrefs={onUpdateDrillPrefs}
        onRecordFsrs={onRecordFsrs}
        onToggleSound={() => onUpdatePrefs({ soundEnabled: !preferences.soundEnabled })}
        onCompleteSession={onCompleteSession}
        onMistake={onMistake}
        onSaveMemoryCard={onSaveMemoryCard}
        onRestart={() => startEyeRound(eyeMethod)}
        onExit={() => setEyeState(null)}
      />
    );
  }

  if (finishedRecord) {
    const acc = Math.round((finishedRecord.correctCount / Math.max(1, finishedRecord.totalCount)) * 100);
    const sec = Math.round(finishedRecord.durationMs / 1000);
    return (
      <div className="app-shell app-shell--no-tab">
        <div className="ios-nav-bar">
          <button
            type="button"
            className="ios-back-btn"
            onClick={() => {
              setQuestions(null);
              setFinishedRecord(null);
            }}
          >
            <ChevronLeft size={20} /> 返回母题
          </button>
          <span style={{ fontSize: 16, fontWeight: 700 }}>数量实战结算</span>
          <span style={{ width: 64 }} />
        </div>

        <div className="card" style={{ padding: 20, borderRadius: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>{finishedRecord.subTypeLabel}</div>
          <SettlementRing acc={acc} />
          <div className="micro-stat-grid" style={{ width: '100%' }}>
            <div className="surface-pill" style={{ padding: '10px 8px', borderRadius: 14 }}>
              <div className="tabular" style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>
                {finishedRecord.correctCount}/{finishedRecord.totalCount}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>答对题数</div>
            </div>
            <div className="surface-pill" style={{ padding: '10px 8px', borderRadius: 14 }}>
              <div className="tabular" style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>
                {sec}s
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>总耗时</div>
            </div>
            <div className="surface-pill" style={{ padding: '10px 8px', borderRadius: 14 }}>
              <div className="tabular" style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent)' }}>
                {finishedRecord.paceGrade ?? '稳步'}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>做题节奏</div>
            </div>
          </div>
          {mistakes.length > 0 ? (
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ width: '100%', padding: '12px', fontSize: 14 }}
              onClick={startWrongRetry}
            >
              <RotateCcw size={15} /> 只重刷 {mistakes.length} 道错题
            </button>
          ) : null}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, width: '100%' }}>
            <button type="button" className={`btn ${mistakes.length > 0 ? 'btn-tonal' : 'btn-primary'} btn-pill`} style={{ padding: '12px', fontSize: 14 }} onClick={() => startRound()}>
              <RotateCcw size={15} /> 再刷一组
            </button>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ padding: '12px', fontSize: 14 }}
              onClick={() => {
                clearFastTimer();
                setQuestions(null);
                setFinishedRecord(null);
              }}
            >
              选其他母题
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (questions && questions.length > 0) {
    const q = questions[index];
    const answered = selectedId !== null;
    const isCorrect = answered && gradeAnswer(q, selectedId).correct;

    const advanceWith = (finalCorrect: number, finalMistakes: MistakeItem[]) => {
      clearFastTimer();
      if (index + 1 < questions.length) {
        setIndex((i) => i + 1);
        setSelectedId(null);
        setRevealedHints(0);
        setEliminated(new Set());
        feedback.resetForQuestion();
        return;
      }
      const durationMs = Math.max(1000, Date.now() - startMsRef.current);
      const topicMeta = QUANT_TEMPLATE_TOPICS.find((t) => t.id === topic);
      const rec: PracticeRecord = {
        id: uid('rec'),
        timestamp: Date.now(),
        category: 'basic_calc',
        subType: `quant_${topic}`,
        subTypeLabel: topicMeta ? `数量母题·${topicMeta.label}` : `数量 ${QUANT_TEMPLATE_TOPICS.length} 大母题混刷`,
        totalCount: questions.length,
        correctCount: finalCorrect,
        durationMs,
        paceGrade: evaluatePace(durationMs, questions.length),
        evaluationKind: 'objective',
      };
      setFinishedRecord(rec);
      onCompleteSession(rec, finalMistakes);
    };

    const handleNext = () => {
      advanceWith(correctCount, mistakes);
    };

    const handlePick = (optId: string) => {
      if (answered || feedback.shouldSuppressClickAfterSwipe()) return;
      clearFastTimer();
      setSelectedId(optId);
      const res = gradeAnswer(q, optId);
      feedback.commitOutcome(`quant:${q.id}`, res.correct);
      if (res.correct) {
        triggerHaptic('success');
        playCorrectSound(preferences.soundEnabled);
        const nextCorrect = correctCount + 1;
        setCorrectCount(nextCorrect);
        if (fastFlow) {
          fastTimerRef.current = window.setTimeout(() => {
            advanceWith(nextCorrect, mistakes);
          }, 450);
        }
      } else {
        triggerHaptic('error');
        playWrongSound(preferences.soundEnabled);
        const mis: MistakeItem = {
          id: uid('mis'),
          timestamp: Date.now(),
          category: 'basic_calc',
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
        const nextMistakes = [...mistakes, mis];
        setMistakes(nextMistakes);
        onMistake?.(mis);
      }
    };

    sessionKeyRef.current = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || errataTarget) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('.modal-backdrop')) return;
      const map: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, A: 0, B: 1, C: 2, D: 3 };
      const up = e.key.toUpperCase();
      const mapped = map[up];
      const opts = q.options ?? [];
      if (mapped !== undefined && !answered && mapped < opts.length) {
        e.preventDefault();
        handlePick(opts[mapped].id);
      } else if (answered && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleNext();
      } else if (answered && up === 'S' && onSaveMemoryCard && !savedCardIds.includes(q.id)) {
        e.preventDefault();
        triggerHaptic('success');
        onSaveMemoryCard({
          front: `[数量母题·${q.subTypeLabel}] ${q.prompt}`.slice(0, 220),
          back: `公式：${q.formula} · 答案：${String(q.expectedValue)} · ${q.explanation}`.slice(0, 560),
          tag: q.subTypeLabel || '数量母题',
          deck: '数量秒杀',
          source: `数量:${q.id}`,
        });
        setSavedCardIds((prev) => [...prev, q.id]);
      }
    };

    return (
      <div className="app-shell app-shell--no-tab">
        <div className="ios-nav-bar">
          <button type="button" className="ios-back-btn" onClick={() => setQuestions(null)}>
            <ChevronLeft size={20} /> 退出
          </button>
          <span className="tabular" style={{ fontSize: 14, fontWeight: 700 }}>
            数量母题 · {index + 1}/{questions.length}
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

        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
            <span className="chip chip--active" style={{ fontSize: 11, padding: '4px 10px' }}>
              {q.subTypeLabel}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className={`chip ${fastFlow ? 'chip--active' : ''}`}
                style={{ fontSize: 11, padding: '4px 10px' }}
                onClick={toggleFastFlow}
              >
                <Zap size={12} /> 极速流 {fastFlow ? '开' : '关'}
              </button>
              <span className="tabular" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                已对 {correctCount} 题
              </span>
              <button
                type="button"
                className="errata-trigger-btn"
                onClick={() =>
                  setErrataTarget({
                    questionId: q.id,
                    moduleTitle: `数量母题·${q.subTypeLabel}`,
                    prompt: q.prompt,
                  })
                }
              >
                纠错
              </button>
            </div>
          </div>

          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', lineHeight: 1.5 }}>
            {q.prompt}
          </div>

          {!answered && q.hints && q.hints.length > 0 ? (
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div>
                <button
                  type="button"
                  className="chip"
                  style={{ fontSize: 12, padding: '4px 10px' }}
                  disabled={revealedHints >= q.hints.length}
                  onClick={() => setRevealedHints((n) => Math.min(q.hints!.length, n + 1))}
                >
                  {revealedHints === 0
                    ? `卡住了？看思路拆解 (0/${q.hints.length})`
                    : revealedHints < q.hints.length
                      ? `继续展开下一步 (${revealedHints}/${q.hints.length})`
                      : `已展开全部 ${q.hints.length} 步引导`}
                </button>
              </div>
              {revealedHints > 0 ? (
                <div style={{ padding: '8px 12px', borderRadius: 14, background: 'var(--surface-alt)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {q.hints.slice(0, revealedHints).map((step, sIdx) => (
                    <div key={sIdx} style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      {step}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
            {(q.options ?? []).map((opt) => {
              const isPicked = selectedId === opt.id;
              const isAns = opt.id === String(q.expectedValue);
              const isElim = !answered && feedback.eliminatedIds.has(opt.id);
              const toggleElimOpt = () => {
                if (answered) return;
                feedback.toggleEliminate(opt.id);
              };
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
                    disabled={answered}
                    onClick={() => handlePick(opt.id)}
                    {...feedback.bindOptionSwipe(opt.id, answered)}
                    onContextMenu={(e) => {
                      if (answered) return;
                      e.preventDefault();
                      toggleElimOpt();
                    }}
                    className={isElim ? 'micro-option--eliminated opt-elim-strike' : undefined}
                    style={{
                      flex: 1,
                      border,
                      background: bg,
                      borderRadius: 14,
                      padding: '12px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      textAlign: 'left',
                      cursor: answered ? 'default' : 'pointer',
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
                    <span
                      className="tabular"
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
                        color: 'var(--text)',
                        textDecoration: isElim ? 'line-through' : 'none',
                      }}
                    >
                      {opt.label}
                    </span>
                  </button>
                  {!answered ? (
                    <button
                      type="button"
                      className={`opt-elim-btn${isElim ? ' opt-elim-btn--active' : ''}`}
                      aria-label={isElim ? `取消排除 ${opt.id}` : `排除选项 ${opt.id}`}
                      aria-pressed={isElim}
                      title={isElim ? '恢复此项' : '排除划掉'}
                      onClick={toggleElimOpt}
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
          <div className="card" style={{ padding: 14, borderLeft: `4px solid ${isCorrect ? 'var(--good)' : 'var(--bad)'}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 14, color: isCorrect ? 'var(--good)' : 'var(--bad)' }}>
              {isCorrect ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
              <span>{isCorrect ? '秒杀成功' : `参考选项：${String(q.expectedValue)}`}</span>
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginTop: 6 }}>
              母题公式：{q.formula}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7, marginTop: 4 }}>
              {q.explanation}
            </div>
            <ErrataInlineBanner questionId={q.id} moduleKey={q.subType || 'quant_template'} />
            {q.options && q.options.length > 0 ? (
              <OptionAuditCollapse
                options={q.options.map((o) => o.label)}
                answerIndex={Math.max(0, q.options.findIndex((o) => o.id === String(q.expectedValue) || o.label === String(q.expectedValue)))}
                analysis={q.explanation}
              />
            ) : null}
            {!isCorrect && onMistake ? (
              <QuickCauseTagPicker
                subject="basic_calc"
                selected={causeTags[q.id] ?? ''}
                onSelect={(tag) => {
                  setCauseTags((prev) => ({ ...prev, [q.id]: tag }));
                  onMistake({
                    id: `quant_c_${q.id}`,
                    timestamp: Date.now(),
                    category: 'basic_calc',
                    subType: q.subType || 'quant_template',
                    subTypeLabel: q.subTypeLabel || '数量母题',
                    prompt: q.prompt,
                    userAnswer: String(selectedId ?? ''),
                    expectedAnswer: String(q.expectedValue),
                    formula: q.formula,
                    explanation: q.explanation,
                    mastered: false,
                    causeTag: tag,
                    questionSnapshot: q,
                  });
                }}
              />
            ) : null}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              <button
                type="button"
                className={`chip ${uncertainIds.includes(q.id) ? 'chip--active' : ''}`}
                style={{ fontSize: 11, padding: '3px 9px' }}
                onClick={() => {
                  if (uncertainIds.includes(q.id)) return;
                  triggerHaptic('light');
                  setUncertainIds((prev) => [...prev, q.id]);
                  onRecordFsrs?.(`quant:${q.id}`, { correct: false, elapsedSec: 15 });
                  const mis: MistakeItem = {
                    id: uid('mis'),
                    timestamp: Date.now(),
                    category: 'basic_calc',
                    subType: q.subType || 'quant_template',
                    subTypeLabel: q.subTypeLabel || '数量母题',
                    prompt: q.prompt,
                    userAnswer: String(selectedId ?? ''),
                    expectedAnswer: String(q.expectedValue),
                    formula: q.formula,
                    explanation: q.explanation,
                    mastered: false,
                    uncertain: true,
                    questionSnapshot: q,
                  };
                  setMistakes((prev) => [...prev, mis]);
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
                      front: `[数量母题·${q.subTypeLabel}] ${q.prompt}`.slice(0, 220),
                      back: `公式：${q.formula} · 答案：${String(q.expectedValue)} · ${q.explanation}`.slice(0, 560),
                      tag: q.subTypeLabel || '数量母题',
                      deck: '数量秒杀',
                      source: `数量:${q.id}`,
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
              onClick={handleNext}
            >
              {index + 1 >= questions.length ? '查看战报' : '下一题'}
            </button>
          </div>
        )}
        <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={20} /> 返回
        </button>
        <span style={{ fontSize: 16, fontWeight: 700 }}>数量 {QUANT_TEMPLATE_TOPICS.length} 大高频母题</span>
        <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onOpenCheatsheet} aria-label="速查">
          <BookOpen size={15} />
        </button>
      </div>

      <div className="card card-blue" style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
          <Calculator size={14} /> 挑对母题拿稳高性价比分数
        </div>
        <div style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>随机参数生成 · 三步递进脚手架</div>
        <div className="tabular" style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
          {stats.rounds > 0
            ? `已累计练习 ${stats.total} 题 · 正确率 ${stats.acc}%`
            : `告别盲目死算：覆盖工程/行程/年龄/牛吃草/十字交叉等 ${QUANT_TEMPLATE_TOPICS.length} 大常考模型`}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>每组题量</span>
          <div style={{ display: 'flex', gap: 6 }}>
            {[5, 8, 12].map((n) => (
              <button
                key={n}
                type="button"
                className={`chip ${batchSize === n ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '4px 10px' }}
                onClick={() => setBatchSize(n)}
              >
                {n} 题
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-pill"
          style={{ width: '100%', padding: '12px', fontSize: 14, marginTop: 12 }}
          onClick={() => startRound('all', batchSize)}
        >
          {QUANT_TEMPLATE_TOPICS.length} 大母题混合实战（{batchSize} 题）
        </button>
      </div>

      <div className="card" style={{ padding: 14, borderRadius: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <strong style={{ fontSize: 16 }}>秒杀题眼 5 法 · 30 题</strong>
          <span style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 700 }}>先看题眼后算</span>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(['all', '代入排除', '奇偶特性', '倍数特性', '尾数法', '赋值法'] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={`chip ${eyeMethod === m ? 'chip--active' : ''}`}
              style={{ fontSize: 12, padding: '4px 10px' }}
              onClick={() => setEyeMethod(m)}
            >
              {m === 'all' ? '全部 5 法' : m}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-tonal btn-pill"
          style={{ width: '100%', fontSize: 14 }}
          onClick={() => startEyeRound(eyeMethod)}
        >
          <Zap size={16} /> 题眼极速快判（10 题）
        </button>
      </div>

      <div style={{ marginTop: 2 }}>
        <input
          type="text"
          className="input-field"
          placeholder={`筛选 ${QUANT_TEMPLATE_TOPICS.length} 大母题 / 口诀关键词…`}
          value={topicQuery}
          onChange={(e) => setTopicQuery(e.target.value)}
        />
      </div>

      <div className="tablet-2col" style={{ gap: 10 }}>
        {QUANT_TEMPLATE_TOPICS.filter((meta) => {
          const qText = topicQuery.trim().toLowerCase();
          if (!qText) return true;
          return (
            meta.label.toLowerCase().includes(qText) ||
            meta.formula.toLowerCase().includes(qText) ||
            meta.trick.toLowerCase().includes(qText)
          );
        }).map((meta) => (
          <div key={meta.id} className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 16 }}>{meta.label}</strong>
              <button
                type="button"
                className="btn btn-soft btn-pill"
                style={{ padding: '5px 12px', fontSize: 12 }}
                onClick={() => startRound(meta.id, 5)}
              >
                练 5 题
              </button>
            </div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)', lineHeight: 1.5 }}>
              {meta.formula}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {meta.trick}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
