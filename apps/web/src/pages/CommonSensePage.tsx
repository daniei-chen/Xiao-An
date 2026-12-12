import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Globe2,
  Layers,
  PenTool,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  ALL_COMMON_SENSE_MEMORY_CARD_COUNT,
  AuxiliaryDrillPrefs,
  COMMON_SENSE_COMPARE_CARDS,
  COMMON_SENSE_DRILLS,
  COMMON_SENSE_TIMELINE_CARDS,
  COMMON_SENSE_TOPICS,
  COMMON_SENSE_V020_CARDS,
  CommonSenseQuickDomain,
  CommonSenseTopic,
  CompareDomain,
  LEGAL_NUMBERS_MICRO_DRILLS,
  LEGAL_NUMBERS_SUBJECTS_CARDS,
  MistakeCauseTag,
  MistakeItem,
  ONE_WORD_DIFF_DRILLS,
  PracticeQuestion,
  PracticeRecord,
  TimelineEra,
  UserPreferences,
  buildCommonSenseBatch,
  evaluatePace,
  gradeAnswer,
  prioritizeAndShuffleDrills,
  prioritizeUnseenDrills,
  uid,
} from '@xingce/core';
import { MicroDrillItem, MicroDrillRunner } from '../components/MicroDrillRunner';
import { QuestionErrataModal, QuestionErrataTarget } from '../components/QuestionErrataModal';
import { ErrataInlineBanner, OptionAuditCollapse, QuickCauseTagPicker } from '../components/RunnerParityBars';
import { QuickFlashcardItem, QuickFlashcardStream } from '../components/QuickFlashcardStream';
import { playCorrectSound, playWrongSound } from '../utils/sound';
import { UnifiedFsrsRecorder, useUnifiedDrillFeedback } from '../hooks/useUnifiedDrillFeedback';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { scrollPageToTop } from '../utils/scroll';
import { useChoiceProgress } from '../utils/choiceProgress';
import { PracticeResumeCard } from '../components/PracticeResumeCard';
import { AnswerReview } from '../components/AnswerReview';
import { SettlementRing } from '../components/SettlementRing';
import { SegmentedControl } from '../components/SegmentedControl';
import { PaginationBar } from '../components/ui/PaginationBar';

interface CommonSensePageProps {
  preferences: UserPreferences;
  records: PracticeRecord[];
  initialTopic?: CommonSenseTopic | 'all';
  initialDetailId?: string;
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

export const CommonSensePage: React.FC<CommonSensePageProps> = ({
  preferences,
  records,
  initialTopic = 'all',
  initialDetailId,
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
  const [topic, setTopic] = useState<CommonSenseTopic | 'all'>(initialTopic);
  const [batchSize, setBatchSize] = useState<number>(15);
  const [browseQuery, setBrowseQuery] = useState('');
  const [view, setView] = useState<'hub' | 'practice' | 'browse' | 'cards'>(
    initialDetailId ? 'browse' : initialTopic === 'all' ? 'hub' : 'practice'
  );
  const [browsePage, setBrowsePage] = useState(0);
  const [detailId, setDetailId] = useState<string | null>(initialDetailId ?? null);
  const [cardKind, setCardKind] = useState<'timeline' | 'compare' | 'quick' | 'legal'>('timeline');
  const [cardEraFilter, setCardEraFilter] = useState<'全部' | TimelineEra>('全部');
  const [cardDomainFilter, setCardDomainFilter] = useState<'全部' | CompareDomain>('全部');
  const [cardQuickFilter, setCardQuickFilter] = useState<'全部' | CommonSenseQuickDomain>('全部');
  const [cardQuery, setCardQuery] = useState('');
  const [cardPage, setCardPage] = useState(0);
  const [microState, setMicroState] = useState<{
    kind: 'one_word' | 'legal';
    title: string;
    subType: string;
    items: MicroDrillItem[];
    totalPoolCount: number;
  } | null>(null);
  const [flashItems, setFlashItems] = useState<QuickFlashcardItem[] | null>(null);
  const [errataTarget, setErrataTarget] = useState<QuestionErrataTarget | null>(null);
  const [causeTags, setCauseTags] = useState<Record<string, MistakeCauseTag>>({});

  useEffect(() => {
    if (!initialDetailId) return;
    setTopic(initialTopic ?? 'all');
    setBrowseQuery('');
    setView('browse');
    setDetailId(initialDetailId);
  }, [initialDetailId, initialTopic]);

  const [questions, setQuestions] = useState<PracticeQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [eliminated, setEliminated] = useState<Set<string>>(() => new Set());
  const [fastFlow, setFastFlow] = useState<boolean>(() => {
    try {
      return localStorage.getItem('xiaoan_fast_flow_v1') === '1';
    } catch {
      return false;
    }
  });
  const fastTimerRef = useRef<number | null>(null);
  const [wrongBatch, setWrongBatch] = useState<PracticeQuestion[]>([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [finishedRecord, setFinishedRecord] = useState<PracticeRecord | null>(null);
  const sessionStartRef = useRef<number>(Date.now());
  const progress = useChoiceProgress('common-sense', 'common_sense', onCompleteSession, onMistake);

  const stats = useMemo(() => {
    const mine = records.filter((r) => r.category === 'common_sense');
    const total = mine.reduce((s, r) => s + r.totalCount, 0);
    const correct = mine.reduce((s, r) => s + r.correctCount, 0);
    return {
      rounds: mine.length,
      total,
      acc: total > 0 ? Math.round((correct / total) * 100) : null,
    };
  }, [records]);

  const browseCards = useMemo(() => {
    const q = browseQuery.trim().toLowerCase();
    return COMMON_SENSE_DRILLS.filter((d) => {
      if (topic !== 'all' && d.topic !== topic) return false;
      if (!q) return true;
      return `${d.topic} ${d.question} ${d.rule} ${d.analysis} ${d.options[d.answerIndex]}`
        .toLowerCase()
        .includes(q);
    });
  }, [topic, browseQuery]);

  const browsePageCount = Math.max(1, Math.ceil(browseCards.length / 8));
  const currentBrowsePage = Math.min(browsePage, browsePageCount - 1);
  const detailCard = browseCards.find((card) => card.id === detailId);

  useEffect(() => {
    scrollPageToTop(false);
  }, [view, detailId, currentBrowsePage, questions !== null, finishedRecord !== null]);

  useEffect(() => {
    return registerBackHandler(() => {
      if (finishedRecord || questions) {
        setQuestions(null);
        setFinishedRecord(null);
        return true;
      }
      if (detailId) {
        setDetailId(null);
        return true;
      }
      if (view !== 'hub') {
        setView('hub');
        return true;
      }
      onBack();
      return true;
    });
  }, [finishedRecord, questions, detailId, view, onBack]);

  const clearFastTimer = () => {
    if (fastTimerRef.current !== null) {
      window.clearTimeout(fastTimerRef.current);
      fastTimerRef.current = null;
    }
  };

  useEffect(() => () => clearFastTimer(), []);

  useEffect(() => {
    setEliminated(new Set());
  }, [index, questions]);

  const sessionKeyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  sessionKeyRef.current = () => {};
  useEffect(() => {
    const fn = (e: KeyboardEvent) => sessionKeyRef.current(e);
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, []);

  const toggleFastFlow = () => {
    const next = !fastFlow;
    setFastFlow(next);
    try {
      localStorage.setItem('xiaoan_fast_flow_v1', next ? '1' : '0');
    } catch {
      // ignore
    }
  };

  const startSession = (chosenTopic = topic, count = batchSize) => {
    clearFastTimer();
    triggerHaptic('light');
    setTopic(chosenTopic);
    setIndex(0);
    setSelectedId(null);
    setEliminated(new Set());
    setWrongBatch([]);
    setCorrectCount(0);
    setFinishedRecord(null);
    sessionStartRef.current = Date.now();
    const batch = buildCommonSenseBatch(chosenTopic, count);
    setQuestions(batch);
    progress.begin(batch, chosenTopic === 'all' ? '常识判断·综合' : `常识判断·${chosenTopic}`, chosenTopic);
  };

  const finishSession = (total: number, finalCorrect: number) => {
    const savedRecord = progress.record();
    if (!savedRecord) return;
    const durationMs = Math.max(1000, Date.now() - sessionStartRef.current);
    const paceGrade = evaluatePace(durationMs, total);
    const rec: PracticeRecord = {
      id: savedRecord.id,
      timestamp: Date.now(),
      category: 'common_sense',
      subType: topic,
      subTypeLabel: topic === 'all' ? '常识判断·综合' : `常识判断·${topic}`,
      totalCount: total,
      correctCount: finalCorrect,
      durationMs,
      paceGrade,
      evaluationKind: 'objective',
    };
    setFinishedRecord(rec);
    onCompleteSession(rec, []);
    progress.advance();
  };

  const startOneWordDiff = () => {
    triggerHaptic('light');
    const pool = ONE_WORD_DIFF_DRILLS.filter((d) => d.domain === '常识节点');
    const { batch, totalPool } = prioritizeAndShuffleDrills(pool, seenIds, 12);
    setMicroState({
      kind: 'one_word',
      title: '常识节点 · 一字之差',
      subType: 'cs_one_word_diff',
      totalPoolCount: totalPool,
      items: batch.map((d) => ({
        id: d.id,
        tagLabel: `${d.domain} · ${d.point}`,
        prompt: d.prompt,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
      })),
    });
  };

  const startLegalNumbersMicro = () => {
    triggerHaptic('light');
    const { batch, totalPool } = prioritizeAndShuffleDrills(LEGAL_NUMBERS_MICRO_DRILLS, seenIds, 10);
    setMicroState({
      kind: 'legal',
      title: '高频法条数字与主体快判',
      subType: 'cs_legal_numbers',
      totalPoolCount: totalPool,
      items: batch.map((d) => ({
        id: d.id,
        tagLabel: d.tagLabel,
        prompt: d.prompt,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.detailExplanation,
      })),
    });
  };

  if (microState) {
    return (
      <MicroDrillRunner
        title={microState.title}
        backLabel="常识"
        category="common_sense"
        subType={microState.subType}
        items={microState.items}
        totalPoolCount={microState.totalPoolCount}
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
        onRestart={microState.kind === 'legal' ? startLegalNumbersMicro : startOneWordDiff}
        onExit={() => setMicroState(null)}
      />
    );
  }

  if (flashItems) {
    return (
      <QuickFlashcardStream
        title="常识高频闪卡"
        backLabel="卡片"
        items={flashItems}
        onRateFsrs={(cardId, known) => onRecordFsrs?.(`card:${cardId}`, { correct: known, elapsedSec: known ? 3 : 8 })}
        onBack={() => setFlashItems(null)}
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
            <ChevronLeft size={20} /> 返回常识
          </button>
          <span style={{ fontSize: 16, fontWeight: 700 }}>本轮小结</span>
          <span style={{ width: 64 }} />
        </div>

        <div className="card card-blue" style={{ padding: 20, textAlign: 'center' }}>
          <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 700, marginBottom: 8 }}>
            {finishedRecord.subTypeLabel}
          </div>
          <SettlementRing acc={acc} />
          <div className="micro-stat-grid tabular" style={{ marginTop: 8 }}>
            <div className="micro-stat-cell">
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                {finishedRecord.correctCount} / {finishedRecord.totalCount}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>答对题数</div>
            </div>
            <div className="micro-stat-cell">
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--accent)' }}>{sec}s</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>总耗时</div>
            </div>
            <div className="micro-stat-cell">
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--bad)' }}>{wrongBatch.length}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>本轮错题</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 16 }}>
            {wrongBatch.length > 0 ? (
              <button
                type="button"
                className="btn btn-tonal btn-pill"
                style={{ padding: '11px 16px', fontSize: 14, color: 'var(--bad)' }}
                onClick={() => {
                  const retry = [...wrongBatch];
                  clearFastTimer();
                  setIndex(0);
                  setSelectedId(null);
                  setEliminated(new Set());
                  setWrongBatch([]);
                  setCorrectCount(0);
                  setFinishedRecord(null);
                  sessionStartRef.current = Date.now();
                  setQuestions(retry);
                  progress.begin(retry, `${finishedRecord.subTypeLabel}·错题重刷`, topic);
                }}
              >
                <RotateCcw size={15} /> 只重刷 {wrongBatch.length} 道错题
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ padding: '11px 18px', fontSize: 14 }}
              onClick={() => startSession()}
            >
              <RotateCcw size={15} /> 再刷一组
            </button>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ padding: '12px', fontSize: 14 }}
              onClick={() => {
                setQuestions(null);
                setFinishedRecord(null);
              }}
            >
              返回专题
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

    const handlePick = (optId: string) => {
      if (answered || feedback.shouldSuppressClickAfterSwipe() || !progress.answer(index, optId)) return;
      setSelectedId(optId);
      const res = gradeAnswer(q, optId);
      feedback.commitOutcome(`cs:${q.id}`, res.correct);
      if (res.correct) {
        triggerHaptic('success');
        playCorrectSound(preferences.soundEnabled);
        const nextCorrect = correctCount + 1;
        setCorrectCount(nextCorrect);
        if (fastFlow) {
          clearFastTimer();
          fastTimerRef.current = window.setTimeout(() => {
            if (index + 1 >= questions.length) {
              finishSession(questions.length, nextCorrect);
            } else {
              const next = progress.advance();
              if (typeof next === 'number') {
                setIndex(next);
                setSelectedId(null);
              }
            }
          }, 450);
        }
      } else {
        triggerHaptic('error');
        playWrongSound(preferences.soundEnabled);
        setWrongBatch((prev) => [...prev, q]);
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
        if (index + 1 >= questions.length) {
          finishSession(questions.length, correctCount);
        } else {
          const next = progress.advance();
          if (typeof next !== 'number') return;
          setIndex(next);
          setSelectedId(null);
        }
      } else if (answered && up === 'S' && onSaveMemoryCard && !savedCardIds.includes(q.id)) {
        e.preventDefault();
        triggerHaptic('success');
        onSaveMemoryCard({
          front: `[${q.formula || '常识考点'}] ${q.prompt}`.slice(0, 220),
          back: `正解：${String(q.expectedValue)} · ${q.explanation}`.slice(0, 560),
          tag: q.formula || '常识判断',
          deck: '常识法条',
          source: `常识:${q.id}`,
        });
        setSavedCardIds((prev) => [...prev, q.id]);
      }
    };

    return (
      <div className="app-shell app-shell--no-tab">
        <div className="ios-nav-bar">
          <button
            type="button"
            className="ios-back-btn"
            onClick={() => {
              clearFastTimer();
              setQuestions(null);
            }}
          >
            <ChevronLeft size={20} /> 退出
          </button>
          <span className="tabular" style={{ fontSize: 14, fontWeight: 700 }}>
            常识判断 · {index + 1}/{questions.length}
          </span>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <button
              type="button"
              className={`chip ${fastFlow ? 'chip--active' : ''}`}
              style={{ fontSize: 11, padding: '4px 10px' }}
              onClick={toggleFastFlow}
            >
              {fastFlow ? '极速流开' : '极速流'}
            </button>
            <button
              type="button"
              className="btn btn-icon"
              style={{ width: 32, height: 32 }}
              onClick={() => onUpdatePrefs({ soundEnabled: !preferences.soundEnabled })}
              aria-label="音效开关"
            >
              {preferences.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>
            <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onOpenCheatsheet} aria-label="速查表">
              <BookOpen size={14} />
            </button>
            <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onOpenScratchpad} aria-label="草稿纸">
              <PenTool size={14} />
            </button>
          </div>
        </div>

        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span className="chip chip--active" style={{ fontSize: 11, padding: '4px 10px' }}>
              {q.subTypeLabel}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="tabular" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                已对 {correctCount} 题
              </span>
              <button
                type="button"
                className="errata-trigger-btn"
                onClick={() =>
                  setErrataTarget({
                    questionId: q.id,
                    moduleTitle: `常识判断·${q.subTypeLabel}`,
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

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
            {(q.options ?? []).map((opt) => {
              const isPicked = selectedId === opt.id;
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
              const toggleElimOpt = () => {
                if (answered) return;
                feedback.toggleEliminate(opt.id);
              };
              return (
                <div key={opt.id} className="micro-option-row">
                  <button
                    type="button"
                    className={isElim ? 'opt-elim-strike' : undefined}
                    disabled={answered}
                    onClick={() => handlePick(opt.id)}
                    {...feedback.bindOptionSwipe(opt.id, answered)}
                    onContextMenu={(e) => {
                      if (!answered) {
                        e.preventDefault();
                        toggleElimOpt();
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
              <span>{isCorrect ? '回答正确' : `正确选项：${String(q.expectedValue)}`}</span>
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginTop: 6 }}>
              考点：{q.formula}
            </div>
            <AnswerReview key={q.id} category="common_sense" correct={isCorrect} explanation={q.explanation} onKeep={progress.keep} warning={progress.warning} />
            <ErrataInlineBanner questionId={q.id} moduleKey={q.subType || 'common_sense'} />
            {q.options && q.options.length > 0 ? (
              <OptionAuditCollapse
                options={q.options.map((o) => o.label)}
                answerIndex={Math.max(0, q.options.findIndex((o) => o.id === String(q.expectedValue) || o.label === String(q.expectedValue)))}
                analysis={q.explanation}
              />
            ) : null}
            {!isCorrect && onMistake ? (
              <QuickCauseTagPicker
                subject="common_sense"
                selected={causeTags[q.id] ?? ''}
                onSelect={(tag) => {
                  setCauseTags((prev) => ({ ...prev, [q.id]: tag }));
                  onMistake({
                    id: `cs_c_${q.id}`,
                    timestamp: Date.now(),
                    category: 'common_sense',
                    subType: topic,
                    subTypeLabel: topic === 'all' ? '常识判断·综合' : `常识判断·${topic}`,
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
                  onRecordFsrs?.(`cs:${q.id}`, { correct: false, elapsedSec: 12 });
                  onMistake?.({
                    id: uid('mis'),
                    timestamp: Date.now(),
                    category: 'common_sense',
                    subType: topic,
                    subTypeLabel: topic === 'all' ? '常识判断·综合' : `常识判断·${topic}`,
                    prompt: q.prompt,
                    userAnswer: String(selectedId ?? ''),
                    expectedAnswer: String(q.expectedValue),
                    formula: q.formula,
                    explanation: q.explanation,
                    mastered: false,
                    uncertain: true,
                    questionSnapshot: q,
                  });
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
                      front: `[${q.formula || '常识考点'}] ${q.prompt}`.slice(0, 220),
                      back: `正解：${String(q.expectedValue)} · ${q.explanation}`.slice(0, 560),
                      tag: q.formula || '常识判断',
                      deck: '常识法条',
                      source: `常识:${q.id}`,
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
                if (index + 1 >= questions.length) {
                  finishSession(questions.length, correctCount);
                } else {
                  const next = progress.advance();
                  if (typeof next !== 'number') return;
                  setIndex(next);
                  setSelectedId(null);
                }
              }}
            >
              {index + 1 >= questions.length ? '查看结算' : '下一题'}
            </button>
          </div>
        )}
        <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
      </div>
    );
  }

  const openPractice = (chosenTopic: CommonSenseTopic | 'all') => {
    triggerHaptic('light');
    setTopic(chosenTopic);
    setView('practice');
  };

  return (
    <div className="app-shell app-shell--no-tab subject-page">
      <div className="ios-nav-bar subject-nav">
        <button type="button" className="ios-back-btn" onClick={() => {
          if (detailId) setDetailId(null);
          else if (view !== 'hub') setView('hub');
          else onBack();
        }}>
          <ChevronLeft size={20} /> {detailId ? '考点' : view === 'hub' ? '学习' : '常识'}
        </button>
        <span className="subject-nav__title">{detailCard ? '考点详解' : view === 'practice' ? (topic === 'all' ? '常识综合练习' : `${topic}专项`) : view === 'cards' ? '时间轴与对比卡' : view === 'browse' ? '常识考点' : '常识判断'}</span>
        <button type="button" className="btn btn-icon" onClick={onOpenCheatsheet} aria-label="速查">
          <BookOpen size={16} />
        </button>
      </div>

      {progress.saved ? <PracticeResumeCard answered={progress.saved.answers.length} total={progress.saved.questions.length} label={progress.saved.label} warning={progress.warning} onDiscard={progress.clear} onResume={() => {
        const saved = progress.resume();
        if (!saved) return;
        sessionStartRef.current = saved.startedAt;
        setQuestions(saved.questions); setIndex(saved.cursor);
        setSelectedId(saved.answers[saved.cursor] ?? null);
        setCorrectCount(saved.answers.filter((answer, idx) => gradeAnswer(saved.questions[idx], answer).correct).length);
        setFinishedRecord(null); setView('practice');
        if (saved.subType === 'all' || COMMON_SENSE_TOPICS.includes(saved.subType as CommonSenseTopic)) setTopic(saved.subType as CommonSenseTopic | 'all');
      }} /> : null}

      {view === 'hub' ? (
        <>
          {stats.rounds > 0 ? <p className="subject-stats tabular">累计 {stats.total} 题 · 正确率 {stats.acc}%</p> : null}
          <div className="home-modules">
            {[{ label: '综合练习', value: 'all' as const }, ...COMMON_SENSE_TOPICS.map((value) => ({ label: value, value }))].map((item) => (
              <button key={item.value} type="button" className="home-module" onClick={() => openPractice(item.value)}>
                <span className="home-module__left">
                  <span className="home-module__icon" style={{ background: '#FF2D55' }} aria-hidden="true"><Globe2 size={16} /></span>
                  <span className="home-module__title">{item.label}</span>
                </span>
                <span className="home-module__right">
                  <span className="home-module__meta tabular">{item.value === 'all' ? COMMON_SENSE_DRILLS.length : COMMON_SENSE_DRILLS.filter((drill) => drill.topic === item.value).length} 题</span>
                  <ChevronRight size={16} aria-hidden="true" />
                </span>
              </button>
            ))}
            <button type="button" className="home-module" onClick={() => { setTopic('all'); setBrowsePage(0); setView('browse'); }}>
              <span className="home-module__left">
                <span className="home-module__icon" style={{ background: '#FF9500' }} aria-hidden="true"><BookOpen size={16} /></span>
                <span className="home-module__title">考点速查</span>
              </span>
              <span className="home-module__right"><span className="home-module__meta">{COMMON_SENSE_DRILLS.length} 条</span><ChevronRight size={16} aria-hidden="true" /></span>
            </button>
            <button type="button" className="home-module" onClick={() => { setCardPage(0); setCardQuery(''); setView('cards'); }}>
              <span className="home-module__left">
                <span className="home-module__icon" style={{ background: '#5856D6' }} aria-hidden="true"><Layers size={16} /></span>
                <span className="home-module__title">时间轴 / 对比 / 法条卡</span>
              </span>
              <span className="home-module__right">
                <span className="home-module__meta tabular">{ALL_COMMON_SENSE_MEMORY_CARD_COUNT + LEGAL_NUMBERS_SUBJECTS_CARDS.length} 张</span>
                <ChevronRight size={16} aria-hidden="true" />
              </span>
            </button>
            <button type="button" className="home-module" onClick={startLegalNumbersMicro}>
              <span className="home-module__left">
                <span className="home-module__icon" style={{ background: '#6366F1' }} aria-hidden="true"><Zap size={16} /></span>
                <span className="home-module__title">法条数字与主体快判</span>
              </span>
              <span className="home-module__right">
                <span className="home-module__meta tabular">{LEGAL_NUMBERS_MICRO_DRILLS.length} 题</span>
                <ChevronRight size={16} aria-hidden="true" />
              </span>
            </button>
            <button type="button" className="home-module" onClick={startOneWordDiff}>
              <span className="home-module__left">
                <span className="home-module__icon" style={{ background: '#0EA5E9' }} aria-hidden="true"><Zap size={16} /></span>
                <span className="home-module__title">一字之差快判</span>
              </span>
              <span className="home-module__right">
                <span className="home-module__meta tabular">20 题</span>
                <ChevronRight size={16} aria-hidden="true" />
              </span>
            </button>
          </div>
        </>
      ) : view === 'cards' ? (() => {
        const cq = cardQuery.trim().toLowerCase();
        const filteredTimeline = COMMON_SENSE_TIMELINE_CARDS.filter((c) => {
          if (cardEraFilter !== '全部' && c.era !== cardEraFilter) return false;
          if (!cq) return true;
          return `${c.era} ${c.year} ${c.event} ${c.significance} ${c.examPoint}`.toLowerCase().includes(cq);
        });
        const filteredCompare = COMMON_SENSE_COMPARE_CARDS.filter((c) => {
          if (cardDomainFilter !== '全部' && c.domain !== cardDomainFilter) return false;
          if (!cq) return true;
          return `${c.domain} ${c.title} ${c.leftLabel} ${c.leftDetail} ${c.rightLabel} ${c.rightDetail} ${c.distinctionTip}`.toLowerCase().includes(cq);
        });
        const filteredQuick = COMMON_SENSE_V020_CARDS.filter((c) => {
          if (cardQuickFilter !== '全部' && c.domain !== cardQuickFilter) return false;
          if (!cq) return true;
          return `${c.domain} ${c.title} ${c.coreRule} ${c.trapWarning}`.toLowerCase().includes(cq);
        });
        const filteredLegal = LEGAL_NUMBERS_SUBJECTS_CARDS.filter((c) => {
          if (!cq) return true;
          return `${c.domain} ${c.front} ${c.back} ${c.lawSource} ${c.trapNote ?? ''}`.toLowerCase().includes(cq);
        });
        const activeListLen =
          cardKind === 'timeline'
            ? filteredTimeline.length
            : cardKind === 'compare'
              ? filteredCompare.length
              : cardKind === 'legal'
                ? filteredLegal.length
                : filteredQuick.length;
        const cardsPageCount = Math.max(1, Math.ceil(activeListLen / 10));
        const safeCardPage = Math.min(cardPage, cardsPageCount - 1);

        return (
          <>
            <SegmentedControl
              value={cardKind}
              onChange={(v) => {
                setCardKind(v);
                setCardPage(0);
              }}
              options={[
                { id: 'timeline', label: `时间轴 (${COMMON_SENSE_TIMELINE_CARDS.length})` },
                { id: 'compare', label: `高频对比 (${COMMON_SENSE_COMPARE_CARDS.length})` },
                { id: 'quick', label: `速记卡 (${COMMON_SENSE_V020_CARDS.length})` },
                { id: 'legal', label: `法条数字 (${LEGAL_NUMBERS_SUBJECTS_CARDS.length})` },
              ]}
            />
            <input
              type="search"
              className="input-field"
              aria-label="检索时间轴、对比卡或高频速记卡"
              placeholder={
                cardKind === 'timeline'
                  ? '搜索年份、历史事件、科技突破、修宪要点…'
                  : cardKind === 'compare'
                    ? '搜索对比概念（如：行政拘留、抵押、GDP、诗经）…'
                    : cardKind === 'legal'
                      ? '搜索复议60日、民法典90日、公务员处分、宪法…'
                      : '搜索法条年龄、公务员处分、航天代号、物理光学…'
              }
              value={cardQuery}
              onChange={(e) => {
                setCardQuery(e.target.value);
                setCardPage(0);
              }}
            />
            {activeListLen > 0 ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  当前筛选 {activeListLen} 张记忆卡
                </span>
                <button
                  type="button"
                  className="btn btn-tonal btn-pill"
                  style={{ fontSize: 12, padding: '6px 12px' }}
                  onClick={() => {
                    triggerHaptic('light');
                    if (cardKind === 'timeline') {
                      setFlashItems(
                        filteredTimeline.map((c) => ({
                          id: c.id,
                          tag: `${c.era} · ${c.year}`,
                          front: c.event,
                          back: c.significance,
                          extra: `考点速记：${c.examPoint}`,
                        }))
                      );
                    } else if (cardKind === 'compare') {
                      setFlashItems(
                        filteredCompare.map((c) => ({
                          id: c.id,
                          tag: c.domain,
                          front: c.title,
                          hint: `${c.leftLabel} vs ${c.rightLabel}`,
                          back: `秒杀辨析：${c.distinctionTip}`,
                          extra: `${c.leftLabel}：${c.leftDetail}｜${c.rightLabel}：${c.rightDetail}`,
                        }))
                      );
                    } else if (cardKind === 'legal') {
                      setFlashItems(
                        filteredLegal.map((c) => ({
                          id: c.id,
                          tag: `${c.domain} · ${c.lawSource}`,
                          front: c.front,
                          back: c.back,
                          extra: c.trapNote ? `避坑提示：${c.trapNote}` : c.lawSource,
                        }))
                      );
                    } else {
                      setFlashItems(
                        filteredQuick.map((c) => ({
                          id: c.id,
                          tag: c.domain,
                          front: c.title,
                          back: c.coreRule,
                          extra: `坑点预警：${c.trapWarning}`,
                        }))
                      );
                    }
                  }}
                >
                  <Sparkles size={14} /> 单手闪卡速背
                </button>
              </div>
            ) : null}
            {cardKind === 'timeline' ? (
              <>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(['全部', '古代史', '近现代史', '科技史', '法治进程'] as const).map((era) => (
                    <button
                      key={era}
                      type="button"
                      className={`chip ${cardEraFilter === era ? 'active' : ''}`}
                      style={{ fontSize: 12, padding: '5px 10px' }}
                      onClick={() => {
                        setCardEraFilter(era);
                        setCardPage(0);
                      }}
                    >
                      {era}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {filteredTimeline.slice(safeCardPage * 10, safeCardPage * 10 + 10).map((c) => (
                    <article key={c.id} className="card" style={{ padding: 14, borderRadius: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '2px 8px', borderRadius: 999 }}>
                          {c.era}
                        </span>
                        <span className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
                          {c.year}
                        </span>
                      </div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', lineHeight: 1.4 }}>{c.event}</div>
                      <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{c.significance}</div>
                      <div style={{ fontSize: 12, color: 'var(--good)', background: 'rgba(52, 199, 89, 0.1)', padding: '6px 10px', borderRadius: 14, lineHeight: 1.5 }}>
                        <strong>考点速记：</strong>{c.examPoint}
                      </div>
                    </article>
                  ))}
                  {filteredTimeline.length === 0 ? <p className="subject-stats">没有匹配的时间轴词条，试试其他关键词。</p> : null}
                </div>
              </>
            ) : cardKind === 'compare' ? (
              <>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(['全部', '法律', '历史', '地理', '科技', '经济', '文史'] as const).map((dom) => (
                    <button
                      key={dom}
                      type="button"
                      className={`chip ${cardDomainFilter === dom ? 'active' : ''}`}
                      style={{ fontSize: 12, padding: '5px 10px' }}
                      onClick={() => {
                        setCardDomainFilter(dom);
                        setCardPage(0);
                      }}
                    >
                      {dom}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {filteredCompare.slice(safeCardPage * 10, safeCardPage * 10 + 10).map((c) => (
                    <article key={c.id} className="card" style={{ padding: 14, borderRadius: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '2px 8px', borderRadius: 999 }}>
                          {c.domain}
                        </span>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>易混对比</span>
                      </div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', lineHeight: 1.4 }}>{c.title}</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <div style={{ background: 'var(--surface-alt)', padding: 10, borderRadius: 14 }}>
                          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginBottom: 4 }}>{c.leftLabel}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{c.leftDetail}</div>
                        </div>
                        <div style={{ background: 'var(--surface-alt)', padding: 10, borderRadius: 14 }}>
                          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>{c.rightLabel}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{c.rightDetail}</div>
                        </div>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--good)', background: 'rgba(52, 199, 89, 0.1)', padding: '6px 10px', borderRadius: 14, lineHeight: 1.5 }}>
                        <strong>秒杀辨析：</strong>{c.distinctionTip}
                      </div>
                    </article>
                  ))}
                  {filteredCompare.length === 0 ? <p className="subject-stats">没有匹配的对比卡，试试其他关键词。</p> : null}
                </div>
              </>
            ) : cardKind === 'legal' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {filteredLegal.slice(safeCardPage * 10, safeCardPage * 10 + 10).map((c) => (
                  <article key={c.id} className="card" style={{ padding: 14, borderRadius: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '2px 8px', borderRadius: 999 }}>
                        {c.domain}
                      </span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.lawSource}</span>
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', lineHeight: 1.4 }}>{c.front}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{c.back}</div>
                    {c.trapNote ? (
                      <div style={{ fontSize: 12, color: 'var(--bad)', background: 'rgba(255, 59, 48, 0.08)', padding: '6px 10px', borderRadius: 14, lineHeight: 1.5 }}>
                        <strong>易错注意：</strong>{c.trapNote}
                      </div>
                    ) : null}
                  </article>
                ))}
                {filteredLegal.length === 0 ? <p className="subject-stats">没有匹配的法条数字卡。</p> : null}
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(['全部', '宪法行政', '民法刑法', '党史国情', '地理科技', '文史经济'] as const).map((dom) => (
                    <button
                      key={dom}
                      type="button"
                      className={`chip ${cardQuickFilter === dom ? 'active' : ''}`}
                      style={{ fontSize: 12, padding: '5px 10px' }}
                      onClick={() => {
                        setCardQuickFilter(dom);
                        setCardPage(0);
                      }}
                    >
                      {dom}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {filteredQuick.slice(safeCardPage * 10, safeCardPage * 10 + 10).map((c) => (
                    <article key={c.id} className="card" style={{ padding: 14, borderRadius: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '2px 8px', borderRadius: 999 }}>
                          {c.domain}
                        </span>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>160卡扩容新增</span>
                      </div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', lineHeight: 1.4 }}>{c.title}</div>
                      <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{c.coreRule}</div>
                      <div style={{ fontSize: 12, color: 'var(--bad)', background: 'rgba(255, 59, 48, 0.08)', padding: '6px 10px', borderRadius: 14, lineHeight: 1.5 }}>
                        <strong>坑点预警：</strong>{c.trapWarning}
                      </div>
                    </article>
                  ))}
                  {filteredQuick.length === 0 ? <p className="subject-stats">没有匹配的高频速记卡。</p> : null}
                </div>
              </>
            )}
            <PaginationBar
              page={safeCardPage}
              pageCount={cardsPageCount}
              totalItems={activeListLen}
              unitLabel="张"
              ariaLabel="常识时间轴与对比卡分页"
              onChangePage={setCardPage}
            />
          </>
        );
      })() : view === 'practice' ? (
        <section className="card subject-settings" aria-label="常识练习设置">
          <h2>{topic === 'all' ? '综合练习' : topic}</h2>
          <p className="subject-stats">{topic === 'all' ? COMMON_SENSE_DRILLS.length : COMMON_SENSE_DRILLS.filter((drill) => drill.topic === topic).length} 道题可练</p>
          <fieldset className="subject-fieldset">
            <legend>每组题量</legend>
            <div className="subject-options">
              {[10, 15, 20].map((n) => <button key={n} type="button" className={`chip ${batchSize === n ? 'active' : ''}`} aria-pressed={batchSize === n} onClick={() => setBatchSize(n)}>{n} 题</button>)}
            </div>
          </fieldset>
          <button type="button" className="btn btn-primary btn-pill" onClick={() => startSession()}>开始常识速刷</button>
        </section>
      ) : detailCard ? (
        <article className="card subject-settings">
          <p className="subject-stats">{detailCard.topic} · {detailCard.rule}</p>
          <h2>{detailCard.question}</h2>
          <p className="subject-answer">{detailCard.options[detailCard.answerIndex]}</p>
          <p className="subject-explanation">{detailCard.analysis}</p>
          <ErrataInlineBanner questionId={detailCard.id} moduleKey="common_sense" />
          <OptionAuditCollapse options={detailCard.options} answerIndex={detailCard.answerIndex} analysis={detailCard.analysis} />
          <button type="button" className="btn btn-tonal btn-pill" onClick={() => setDetailId(null)}>返回考点目录</button>
        </article>
      ) : (
        <>
          <input type="search" className="input-field" aria-label="搜索常识考点" placeholder="搜索法条、人物、地理名词…" value={browseQuery} onChange={(e) => { setBrowseQuery(e.target.value); setBrowsePage(0); }} />
          <label className="subject-filter">专题
            <select className="input-field" aria-label="常识考点专题" value={topic} onChange={(e) => { setTopic(e.target.value as CommonSenseTopic | 'all'); setBrowsePage(0); }}>
              <option value="all">全部专题</option>
              {COMMON_SENSE_TOPICS.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <div className="subject-directory">
            {browseCards.slice(currentBrowsePage * 8, (currentBrowsePage + 1) * 8).map((card) => (
              <button key={card.id} type="button" className="home-module" onClick={() => setDetailId(card.id)}>
                <span className="subject-directory__copy"><strong>{card.rule}</strong><small>{card.topic}</small></span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            ))}
          </div>
          {browseCards.length === 0 ? <p className="subject-stats">没有匹配的考点，试试其他关键词。</p> : null}
          <nav className="subject-pagination" aria-label="常识考点分页">
            <button type="button" className="btn btn-tonal btn-pill" disabled={currentBrowsePage === 0} onClick={() => setBrowsePage(currentBrowsePage - 1)}>上一页</button>
            <span className="tabular" aria-live="polite">{currentBrowsePage + 1} / {browsePageCount} · {browseCards.length} 条</span>
            <button type="button" className="btn btn-tonal btn-pill" disabled={currentBrowsePage + 1 >= browsePageCount} onClick={() => setBrowsePage(currentBrowsePage + 1)}>下一页</button>
          </nav>
        </>
      )}
    </div>
  );
};
