import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Box,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  PenTool,
  RotateCcw,
  Shapes,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  ANALOGY_TOPICS,
  AnalogyTopic,
  AuxiliaryDrillPrefs,
  DEFINITION_DRILLS,
  GRAPHIC_RULE_LABELS,
  GraphicReasoningQuestion,
  GraphicRuleKind,
  LOGIC_PRO_TOPICS,
  LOGIC_SUBTOPICS,
  LogicProTopic,
  LogicSubTopic,
  MistakeCauseTag,
  MistakeItem,
  PracticeQuestion,
  PracticeRecord,
  PRACTICE_ANALOGY_DRILLS,
  SPATIAL_NET_TYPES,
  SpatialNetType,
  UserPreferences,
  buildAnalogyBatch,
  buildDefinitionBatch,
  evaluatePace,
  generateGraphicReasoningBatch,
  generateLogicProBatch,
  generateLogicReasoningBatch,
  generateSpatialBatch,
  gradeAnswer,
  spatialQuestionToPracticeQuestion,
  uid,
} from '@xingce/core';
import { GraphicReasoningSvg } from '../components/GraphicReasoningSvg';
import { QuestionErrataModal, QuestionErrataTarget } from '../components/QuestionErrataModal';
import {
  SpatialCubeCornerSvg,
  SpatialNetSvg,
  SpatialOrthoBarsSvg,
  SpatialOrthoGridSvg,
} from '../components/SpatialCubeSvg';
import { playCorrectSound, playWrongSound } from '../utils/sound';
import { UnifiedFsrsRecorder, useUnifiedDrillFeedback } from '../hooks/useUnifiedDrillFeedback';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { scrollPageToTop } from '../utils/scroll';
import { useChoiceProgress } from '../utils/choiceProgress';
import { PracticeResumeCard } from '../components/PracticeResumeCard';
import { AnswerReview } from '../components/AnswerReview';
import { ErrataInlineBanner, OptionAuditCollapse, QuickCauseTagPicker } from '../components/RunnerParityBars';
import { SettlementRing } from '../components/SettlementRing';

const JudgmentMicroView = lazy(() =>
  import('./judgment/JudgmentMicroView').then((m) => ({ default: m.JudgmentMicroView }))
);
const GraphicTwinBranchView = lazy(() =>
  import('../components/GraphicTwinBranchView').then((m) => ({ default: m.GraphicTwinBranchView }))
);

type JudgmentMode =
  | 'hub'
  | 'graphic'
  | 'spatial'
  | 'logic'
  | 'analogy'
  | 'definition'
  | 'feature_trigger'
  | 'analogy_secondary'
  | 'def_component'
  | 'logic_translation'
  | 'argument_pk'
  | 'logic_breakthrough'
  | 'argument_killshot'
  | 'logic_fallacy'
  | 'graphic_twin';

interface JudgmentPageProps {
  preferences: UserPreferences;
  records: PracticeRecord[];
  initialMode?: JudgmentMode;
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
  onSaveMemoryCard?: (card: { front: string; back: string; tag: string; source?: string }) => void;
  onBack: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const JudgmentPage: React.FC<JudgmentPageProps> = ({
  preferences,
  records,
  initialMode = 'hub',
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
  const [mode, setMode] = useState<JudgmentMode>(initialMode);
  const [graphicRule, setGraphicRule] = useState<GraphicRuleKind | 'all'>('all');
  const [spatialMode, setSpatialMode] = useState<SpatialNetType | 'ortho_view' | 'all'>('all');
  const [logicTopic, setLogicTopic] = useState<LogicSubTopic | LogicProTopic | 'all'>('all');
  const [analogyTopic, setAnalogyTopic] = useState<AnalogyTopic | 'all'>('all');
  const [batchSize, setBatchSize] = useState<number>(10);

  // Active graphic runner state
  const [graphicQuestions, setGraphicQuestions] = useState<GraphicReasoningQuestion[] | null>(null);
  const [choiceQuestions, setChoiceQuestions] = useState<PracticeQuestion[] | null>(null);
  const [activeSubTitle, setActiveSubTitle] = useState('判断推理');
  const [activeSubTypeKey, setActiveSubTypeKey] = useState('graphic_reasoning');

  const [index, setIndex] = useState(0);
  const [selectedGraphicIdx, setSelectedGraphicIdx] = useState<number | null>(null);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [errataTarget, setErrataTarget] = useState<QuestionErrataTarget | null>(null);
  const [savedCardIds, setSavedCardIds] = useState<string[]>([]);
  const [uncertainIds, setUncertainIds] = useState<string[]>([]);
  const [causeTags, setCauseTags] = useState<Record<string, MistakeCauseTag>>({});
  const [eliminated, setEliminated] = useState<Set<string>>(() => new Set());
  const [fastFlow, setFastFlow] = useState<boolean>(() => {
    try {
      return localStorage.getItem('xiaoan_fast_flow_v1') === '1';
    } catch {
      return false;
    }
  });
  const fastTimerRef = useRef<number | null>(null);
  const [wrongGraphicBatch, setWrongGraphicBatch] = useState<GraphicReasoningQuestion[]>([]);
  const [wrongChoiceBatch, setWrongChoiceBatch] = useState<PracticeQuestion[]>([]);
  const [correctCount, setCorrectCount] = useState(0);
  const [finishedRecord, setFinishedRecord] = useState<PracticeRecord | null>(null);
  const sessionStartRef = useRef<number>(Date.now());
  const progress = useChoiceProgress('judgment', 'judgment', onCompleteSession, onMistake);

  const judgmentStats = useMemo(() => {
    const mine = records.filter((r) => r.category === 'judgment');
    const total = mine.reduce((s, r) => s + r.totalCount, 0);
    const correct = mine.reduce((s, r) => s + r.correctCount, 0);
    return {
      rounds: mine.length,
      total,
      acc: total > 0 ? Math.round((correct / total) * 100) : null,
    };
  }, [records]);

  const inSession = graphicQuestions !== null || choiceQuestions !== null;

  useEffect(() => {
    scrollPageToTop(false);
  }, [mode, inSession, finishedRecord !== null]);

  useEffect(() => {
    return registerBackHandler(() => {
      if (finishedRecord || inSession) {
        setGraphicQuestions(null);
        setChoiceQuestions(null);
        setFinishedRecord(null);
        return true;
      }
      if (mode !== 'hub') {
        setMode('hub');
        return true;
      }
      onBack();
      return true;
    });
  }, [finishedRecord, inSession, mode, onBack]);

  const clearFastTimer = () => {
    if (fastTimerRef.current !== null) {
      window.clearTimeout(fastTimerRef.current);
      fastTimerRef.current = null;
    }
  };

  useEffect(() => () => clearFastTimer(), []);

  useEffect(() => {
    setEliminated(new Set());
    feedback.resetForQuestion();
  }, [index, graphicQuestions, choiceQuestions]);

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

  const resetRunnerState = () => {
    clearFastTimer();
    setIndex(0);
    setSelectedGraphicIdx(null);
    setSelectedChoiceId(null);
    setEliminated(new Set());
    setWrongGraphicBatch([]);
    setWrongChoiceBatch([]);
    setCorrectCount(0);
    setFinishedRecord(null);
    sessionStartRef.current = Date.now();
  };

  const startGraphicSession = (rule = graphicRule, count = batchSize) => {
    triggerHaptic('light');
    resetRunnerState();
    setChoiceQuestions(null);
    const batch = generateGraphicReasoningBatch(count, rule);
    const title = rule === 'all' ? '图形推理·综合' : `图形推理·${GRAPHIC_RULE_LABELS[rule]}`;
    setGraphicQuestions(batch);
    setActiveSubTitle(title);
    setActiveSubTypeKey('graphic_reasoning');
    progress.begin(batch.map(question => ({
      id: question.id, category: 'judgment', subType: `graphic_${question.ruleKind}`,
      subTypeLabel: `图形推理·${question.ruleLabel}`, prompt: question.prompt,
      answerType: 'choice', expectedValue: OPTION_LETTERS[question.answerIndex],
      options: OPTION_LETTERS.map(letter => ({ id: letter, label: letter })),
      formula: question.formula, explanation: question.explanation,
    })), title, 'graphic_reasoning', { graphics: batch });
  };

  const startChoiceSession = (kind: 'logic' | 'spatial' | 'analogy' | 'definition', count = batchSize) => {
    triggerHaptic('light');
    resetRunnerState();
    setGraphicQuestions(null);
    if (kind === 'logic') {
      const isPro = LOGIC_PRO_TOPICS.some((t) => t.id === logicTopic);
      const qs = isPro
        ? generateLogicProBatch(logicTopic as LogicProTopic, count)
        : logicTopic === 'all'
          ? [...generateLogicReasoningBatch(Math.ceil(count / 2), 'all'), ...generateLogicProBatch('all', Math.floor(count / 2))]
          : generateLogicReasoningBatch(count, logicTopic as LogicSubTopic);
      const proLabel = LOGIC_PRO_TOPICS.find((t) => t.id === logicTopic)?.label;
      const classicLabel = LOGIC_SUBTOPICS.find((t) => t.id === logicTopic)?.label;
      const topicLabel = logicTopic === 'all' ? '综合' : proLabel ?? classicLabel ?? '专项';
      setChoiceQuestions(qs);
      setActiveSubTitle(`逻辑判断·${topicLabel}`);
      setActiveSubTypeKey(`logic_${logicTopic}`);
      progress.begin(qs, `逻辑判断·${topicLabel}`, `logic_${logicTopic}`);
    } else if (kind === 'spatial') {
      const qs = generateSpatialBatch(spatialMode, count).map(spatialQuestionToPracticeQuestion);
      const label =
        spatialMode === 'all'
          ? '综合'
          : spatialMode === 'ortho_view'
            ? '积木三视图'
            : SPATIAL_NET_TYPES.find((t) => t.id === spatialMode)?.label ?? '折叠';
      setChoiceQuestions(qs);
      setActiveSubTitle(`空间重构·${label}`);
      setActiveSubTypeKey(`spatial_${spatialMode}`);
      progress.begin(qs, `空间重构·${label}`, `spatial_${spatialMode}`);
    } else if (kind === 'analogy') {
      const qs = buildAnalogyBatch(count, analogyTopic);
      setChoiceQuestions(qs);
      setActiveSubTitle(analogyTopic === 'all' ? '类比推理·综合' : `类比推理·${analogyTopic}`);
      setActiveSubTypeKey(`analogy_${analogyTopic}`);
      progress.begin(qs, analogyTopic === 'all' ? '类比推理·综合' : `类比推理·${analogyTopic}`, `analogy_${analogyTopic}`);
    } else {
      const qs = buildDefinitionBatch(count);
      setChoiceQuestions(qs);
      setActiveSubTitle('定义判断·要素拆解');
      setActiveSubTypeKey('definition_judgment');
      progress.begin(qs, '定义判断·要素拆解', 'definition_judgment');
    }
  };

  const finishSession = (totalCount: number, finalCorrect: number) => {
    const savedRecord = progress.record();
    if (!savedRecord) return;
    const durationMs = Math.max(1000, Date.now() - sessionStartRef.current);
    const paceGrade = evaluatePace(durationMs, totalCount);
    const rec: PracticeRecord = {
      id: savedRecord.id,
      timestamp: Date.now(),
      category: 'judgment',
      subType: activeSubTypeKey,
      subTypeLabel: activeSubTitle,
      totalCount,
      correctCount: finalCorrect,
      durationMs,
      paceGrade,
      evaluationKind: 'objective',
    };
    setFinishedRecord(rec);
    onCompleteSession(rec, []);
    progress.advance();
  };

  // ==================== Settlement Screen ====================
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
              setGraphicQuestions(null);
              setChoiceQuestions(null);
              setFinishedRecord(null);
            }}
          >
            <ChevronLeft size={20} /> 返回判断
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
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--bad)' }}>
                {wrongGraphicBatch.length + wrongChoiceBatch.length}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>本轮错题</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 16 }}>
            {wrongGraphicBatch.length > 0 ? (
              <button
                type="button"
                className="btn btn-tonal btn-pill"
                style={{ padding: '11px 16px', fontSize: 14, color: 'var(--bad)' }}
                onClick={() => {
                  const retry = [...wrongGraphicBatch];
                  resetRunnerState();
                  setChoiceQuestions(null);
                  setGraphicQuestions(retry);
                  progress.begin(
                    retry.map((question) => ({
                      id: question.id,
                      category: 'judgment',
                      subType: `graphic_${question.ruleKind}`,
                      subTypeLabel: `图形推理·${question.ruleLabel}`,
                      prompt: question.prompt,
                      answerType: 'choice',
                      expectedValue: OPTION_LETTERS[question.answerIndex],
                      options: OPTION_LETTERS.map((letter) => ({ id: letter, label: letter })),
                      formula: question.formula,
                      explanation: question.explanation,
                    })),
                    `${finishedRecord.subTypeLabel}·错题重刷`,
                    'graphic_reasoning',
                    { graphics: retry }
                  );
                }}
              >
                <RotateCcw size={15} /> 只重刷 {wrongGraphicBatch.length} 道错题
              </button>
            ) : wrongChoiceBatch.length > 0 ? (
              <button
                type="button"
                className="btn btn-tonal btn-pill"
                style={{ padding: '11px 16px', fontSize: 14, color: 'var(--bad)' }}
                onClick={() => {
                  const retry = [...wrongChoiceBatch];
                  resetRunnerState();
                  setGraphicQuestions(null);
                  setChoiceQuestions(retry);
                  progress.begin(retry, `${finishedRecord.subTypeLabel}·错题重刷`, activeSubTypeKey);
                }}
              >
                <RotateCcw size={15} /> 只重刷 {wrongChoiceBatch.length} 道错题
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ padding: '11px 18px', fontSize: 14 }}
              onClick={() => {
                if (graphicQuestions) {
                  startGraphicSession();
                } else if (activeSubTypeKey.startsWith('logic_')) {
                  startChoiceSession('logic');
                } else if (activeSubTypeKey.startsWith('spatial_')) {
                  startChoiceSession('spatial');
                } else if (activeSubTypeKey.startsWith('analogy_')) {
                  startChoiceSession('analogy');
                } else {
                  startChoiceSession('definition');
                }
              }}
            >
              <RotateCcw size={15} /> 再刷一组
            </button>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ padding: '12px', fontSize: 14 }}
              onClick={() => {
                setGraphicQuestions(null);
                setChoiceQuestions(null);
                setFinishedRecord(null);
                setMode('hub');
              }}
            >
              切换专项
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== Graphic Reasoning Runner ====================
  if (graphicQuestions && graphicQuestions.length > 0) {
    const q = graphicQuestions[index];
    const answered = selectedGraphicIdx !== null;
    const isCorrect = answered && selectedGraphicIdx === q.answerIndex;

    const handleSelectGraphic = (optIdx: number) => {
      if (answered || feedback.shouldSuppressClickAfterSwipe() || !progress.answer(index, OPTION_LETTERS[optIdx])) return;
      setSelectedGraphicIdx(optIdx);
      const ok = optIdx === q.answerIndex;
      feedback.commitOutcome(`graphic:${q.id}`, ok);
      if (ok) {
        triggerHaptic('success');
        playCorrectSound(preferences.soundEnabled);
        const nextCorrect = correctCount + 1;
        setCorrectCount(nextCorrect);
        if (fastFlow) {
          clearFastTimer();
          fastTimerRef.current = window.setTimeout(() => {
            if (index + 1 >= graphicQuestions.length) {
              finishSession(graphicQuestions.length, nextCorrect);
            } else {
              const next = progress.advance();
              if (typeof next === 'number') {
                setIndex(next);
                setSelectedGraphicIdx(null);
              }
            }
          }, 450);
        }
      } else {
        triggerHaptic('error');
        playWrongSound(preferences.soundEnabled);
        setWrongGraphicBatch((prev) => [...prev, q]);
      }
    };

    const advanceGraphic = () => {
      if (index + 1 >= graphicQuestions.length) {
        finishSession(graphicQuestions.length, correctCount);
      } else {
        const next = progress.advance();
        if (typeof next !== 'number') return;
        setIndex(next);
        setSelectedGraphicIdx(null);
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
      if (mapped !== undefined && !answered && mapped < 4) {
        e.preventDefault();
        handleSelectGraphic(mapped);
      } else if (answered && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        advanceGraphic();
      } else if (answered && up === 'S' && onSaveMemoryCard && !savedCardIds.includes(q.id)) {
        e.preventDefault();
        triggerHaptic('success');
        onSaveMemoryCard({
          front: `[图推·${q.ruleLabel}] ${q.prompt || q.formula}`.slice(0, 220),
          back: `答案：${OPTION_LETTERS[q.answerIndex]} · ${q.explanation}`.slice(0, 560),
          tag: '图形推理',
          source: `判断:${q.id}`,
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
              setGraphicQuestions(null);
            }}
          >
            <ChevronLeft size={20} /> 退出
          </button>
          <span className="tabular" style={{ fontSize: 14, fontWeight: 700 }}>
            {activeSubTitle} · {index + 1}/{graphicQuestions.length}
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
            <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onOpenScratchpad} aria-label="草稿纸">
              <PenTool size={14} />
            </button>
          </div>
        </div>

        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span className="chip chip--active" style={{ fontSize: 11, padding: '4px 10px' }}>
              {q.ruleLabel}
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
                    moduleTitle: `图形推理·${q.ruleLabel}`,
                    prompt: q.prompt,
                  })
                }
              >
                纠错
              </button>
            </div>
          </div>

          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', lineHeight: 1.5, marginBottom: 12 }}>
            {q.prompt}
          </div>

          {q.layout === 'two_groups' && q.groupA && q.groupB ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>第一组（找规律）</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {q.groupA.map((desc, idx) => (
                  <GraphicReasoningSvg key={idx} descriptor={desc} size={74} />
                ))}
              </div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>第二组（推问号）</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {q.groupB.map((desc, idx) => (
                  <GraphicReasoningSvg key={idx} descriptor={desc} size={74} />
                ))}
                <div
                  style={{
                    width: 74,
                    height: 74,
                    borderRadius: 14,
                    border: '2px dashed var(--accent)',
                    background: 'var(--accent-soft)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 24,
                    fontWeight: 800,
                    color: 'var(--accent)',
                  }}
                >
                  ?
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' }}>
              {q.panels.map((desc, idx) => (
                <GraphicReasoningSvg key={idx} descriptor={desc} size={64} />
              ))}
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 14,
                  border: '2px dashed var(--accent)',
                  background: 'var(--accent-soft)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 24,
                  fontWeight: 800,
                  color: 'var(--accent)',
                }}
              >
                ?
              </div>
            </div>
          )}

          {/* 2x2 Option Panels */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 16 }}>
            {q.options.map((optDesc, optIdx) => {
              const isPicked = selectedGraphicIdx === optIdx;
              const isAns = optIdx === q.answerIndex;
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
                <button
                  key={optIdx}
                  type="button"
                  disabled={answered}
                  onClick={() => handleSelectGraphic(optIdx)}
                  style={{
                    border,
                    background: bg,
                    borderRadius: 14,
                    padding: 10,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    cursor: answered ? 'default' : 'pointer',
                  }}
                >
                  <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)' }}>
                    {OPTION_LETTERS[optIdx]}
                  </span>
                  <GraphicReasoningSvg descriptor={optDesc} size={74} />
                </button>
              );
            })}
          </div>
        </div>

        {answered && (
          <div className="card" style={{ padding: 14, borderLeft: `4px solid ${isCorrect ? 'var(--good)' : 'var(--bad)'}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 14, color: isCorrect ? 'var(--good)' : 'var(--bad)' }}>
              {isCorrect ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
              <span>{isCorrect ? '判断准确' : `正确答案：${OPTION_LETTERS[q.answerIndex]}`}</span>
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginTop: 6 }}>
              {q.formula}
            </div>
            <AnswerReview key={q.id} category="judgment" correct={isCorrect} explanation={q.explanation} onKeep={progress.keep} warning={progress.warning} />
            <ErrataInlineBanner questionId={q.id} moduleKey={activeSubTypeKey} />
            {!isCorrect && onMistake ? (
              <QuickCauseTagPicker
                subject="judgment"
                selected={causeTags[q.id] ?? ''}
                onSelect={(tag) => {
                  setCauseTags((prev) => ({ ...prev, [q.id]: tag }));
                  onMistake({
                    id: `jdg_g_${q.id}`,
                    timestamp: Date.now(),
                    category: 'judgment',
                    subType: activeSubTypeKey,
                    subTypeLabel: activeSubTitle,
                    prompt: q.prompt || `图推规律：${q.ruleLabel}`,
                    userAnswer: OPTION_LETTERS[selectedGraphicIdx ?? 0] ?? '',
                    expectedAnswer: OPTION_LETTERS[q.answerIndex] ?? '',
                    formula: q.formula,
                    explanation: q.explanation,
                    mastered: false,
                    causeTag: tag,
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
                  onRecordFsrs?.(`judgment:${q.id}`, { correct: false, elapsedSec: 12 });
                  onMistake?.({
                    id: uid('mis'),
                    timestamp: Date.now(),
                    category: 'judgment',
                    subType: activeSubTypeKey,
                    subTypeLabel: activeSubTitle,
                    prompt: q.prompt || `图推规律：${q.ruleLabel}`,
                    userAnswer: OPTION_LETTERS[selectedGraphicIdx ?? 0] ?? '',
                    expectedAnswer: OPTION_LETTERS[q.answerIndex] ?? '',
                    formula: q.formula,
                    explanation: q.explanation,
                    mastered: false,
                    uncertain: true,
                    questionSnapshot: {
                      id: q.id,
                      category: 'judgment',
                      subType: activeSubTypeKey,
                      subTypeLabel: activeSubTitle,
                      prompt: q.prompt || `图推规律：${q.ruleLabel}`,
                      answerType: 'choice',
                      expectedValue: OPTION_LETTERS[q.answerIndex],
                      formula: q.formula,
                      explanation: q.explanation,
                      graphicReasoning: q,
                    },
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
                      front: `[图推·${q.ruleLabel}] ${q.prompt || q.formula}`.slice(0, 220),
                      back: `答案：${OPTION_LETTERS[q.answerIndex]} · ${q.explanation}`.slice(0, 560),
                      tag: '图形推理',
                      source: `判断:${q.id}`,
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
                if (index + 1 >= graphicQuestions.length) {
                  finishSession(graphicQuestions.length, correctCount);
                } else {
                  const next = progress.advance();
                  if (typeof next !== 'number') return;
                  setIndex(next);
                  setSelectedGraphicIdx(null);
                }
              }}
            >
              {index + 1 >= graphicQuestions.length ? '查看结算' : '下一题'}
            </button>
          </div>
        )}
        <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
      </div>
    );
  }

  // ==================== Choice Runner (Logic / Analogy / Definition) ====================
  if (choiceQuestions && choiceQuestions.length > 0) {
    const q = choiceQuestions[index];
    const answered = selectedChoiceId !== null;
    const isCorrect = answered && gradeAnswer(q, selectedChoiceId).correct;

    const handlePickChoice = (optId: string) => {
      if (answered || feedback.shouldSuppressClickAfterSwipe() || !progress.answer(index, optId)) return;
      setSelectedChoiceId(optId);
      const res = gradeAnswer(q, optId);
      feedback.commitOutcome(`judgment:${q.id}`, res.correct);
      if (res.correct) {
        triggerHaptic('success');
        playCorrectSound(preferences.soundEnabled);
        const nextCorrect = correctCount + 1;
        setCorrectCount(nextCorrect);
        if (fastFlow) {
          clearFastTimer();
          fastTimerRef.current = window.setTimeout(() => {
            if (index + 1 >= choiceQuestions.length) {
              finishSession(choiceQuestions.length, nextCorrect);
            } else {
              const next = progress.advance();
              if (typeof next === 'number') {
                setIndex(next);
                setSelectedChoiceId(null);
              }
            }
          }, 450);
        }
      } else {
        triggerHaptic('error');
        playWrongSound(preferences.soundEnabled);
        setWrongChoiceBatch((prev) => [...prev, q]);
      }
    };

    const advanceChoice = () => {
      if (index + 1 >= choiceQuestions.length) {
        finishSession(choiceQuestions.length, correctCount);
      } else {
        const next = progress.advance();
        if (typeof next !== 'number') return;
        setIndex(next);
        setSelectedChoiceId(null);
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
        handlePickChoice(opts[mapped].id);
      } else if (answered && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        advanceChoice();
      } else if (answered && up === 'S' && onSaveMemoryCard && !savedCardIds.includes(q.id)) {
        e.preventDefault();
        triggerHaptic('success');
        onSaveMemoryCard({
          front: `[${q.subTypeLabel || activeSubTitle}] ${q.prompt}`.slice(0, 220),
          back: `正解：${String(q.expectedValue)} · ${q.formula || q.explanation}`.slice(0, 560),
          tag: q.subTypeLabel || activeSubTitle,
          source: `判断:${q.id}`,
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
              setChoiceQuestions(null);
            }}
          >
            <ChevronLeft size={20} /> 退出
          </button>
          <span className="tabular" style={{ fontSize: 14, fontWeight: 700 }}>
            {activeSubTitle} · {index + 1}/{choiceQuestions.length}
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
                    moduleTitle: q.subTypeLabel || activeSubTitle,
                    prompt: q.prompt,
                  })
                }
              >
                纠错
              </button>
            </div>
          </div>

          {q.materialText && (
            <div
              style={{
                background: 'var(--surface-alt)',
                borderRadius: 14,
                padding: '12px 14px',
                fontSize: 13,
                color: 'var(--text-secondary)',
                lineHeight: 1.7,
                marginBottom: 12,
                whiteSpace: 'pre-line',
              }}
            >
              {q.materialText}
            </div>
          )}

          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', lineHeight: 1.5, whiteSpace: 'pre-line' }}>
            {q.prompt}
          </div>

          {q.spatialQuestion ? (
            <div style={{ marginTop: 12 }}>
              {q.spatialQuestion.mode === 'cube_net' && q.spatialQuestion.netCells ? (
                <SpatialNetSvg cells={q.spatialQuestion.netCells} size={204} />
              ) : q.spatialQuestion.orthoData ? (
                <SpatialOrthoGridSvg orthoData={q.spatialQuestion.orthoData} size={172} />
              ) : null}
            </div>
          ) : null}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
            {(q.options ?? []).map((opt, optIdx) => {
              const cubeOpt = q.spatialQuestion?.cubeOptions?.[optIdx];
              const orthoOpt = q.spatialQuestion?.orthoData?.optionViews?.[optIdx];
              const isPicked = selectedChoiceId === opt.id;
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
                    onClick={() => handlePickChoice(opt.id)}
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
                      alignItems: cubeOpt || orthoOpt ? 'center' : 'flex-start',
                      justifyContent: cubeOpt || orthoOpt ? 'space-between' : 'flex-start',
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
                    {cubeOpt ? (
                      <SpatialCubeCornerSvg faces={cubeOpt.faces} size={60} />
                    ) : orthoOpt ? (
                      <SpatialOrthoBarsSvg bars={orthoOpt} size={60} />
                    ) : (
                      <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', lineHeight: 1.5 }}>
                        {opt.label}
                      </span>
                    )}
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
              {q.formula}
            </div>
            <AnswerReview key={q.id} category="judgment" correct={isCorrect} explanation={q.explanation} onKeep={progress.keep} warning={progress.warning} />
            <ErrataInlineBanner questionId={q.id} moduleKey={q.subType || activeSubTypeKey} />
            {q.options && !q.spatialQuestion?.cubeOptions && !q.spatialQuestion?.orthoData ? (
              <OptionAuditCollapse
                options={q.options.map((o) => o.label)}
                answerIndex={Math.max(0, q.options.findIndex((o) => o.id === String(q.expectedValue) || o.label === String(q.expectedValue)))}
                analysis={q.explanation}
              />
            ) : null}
            {!isCorrect && onMistake ? (
              <QuickCauseTagPicker
                subject="judgment"
                selected={causeTags[q.id] ?? ''}
                onSelect={(tag) => {
                  setCauseTags((prev) => ({ ...prev, [q.id]: tag }));
                  onMistake({
                    id: `jdg_c_${q.id}`,
                    timestamp: Date.now(),
                    category: 'judgment',
                    subType: q.subType || activeSubTypeKey,
                    subTypeLabel: q.subTypeLabel || activeSubTitle,
                    prompt: q.prompt,
                    userAnswer: String(selectedChoiceId ?? ''),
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
                  onRecordFsrs?.(`judgment:${q.id}`, { correct: false, elapsedSec: 12 });
                  onMistake?.({
                    id: uid('mis'),
                    timestamp: Date.now(),
                    category: 'judgment',
                    subType: q.subType || activeSubTypeKey,
                    subTypeLabel: q.subTypeLabel || activeSubTitle,
                    prompt: q.prompt,
                    userAnswer: String(selectedChoiceId ?? ''),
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
                      front: `[${q.subTypeLabel || activeSubTitle}] ${q.prompt}`.slice(0, 220),
                      back: `正解：${String(q.expectedValue)} · ${q.formula || q.explanation}`.slice(0, 560),
                      tag: q.subTypeLabel || '判断推理',
                      source: `判断:${q.id}`,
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
                if (index + 1 >= choiceQuestions.length) {
                  finishSession(choiceQuestions.length, correctCount);
                } else {
                  const next = progress.advance();
                  if (typeof next !== 'number') return;
                  setIndex(next);
                  setSelectedChoiceId(null);
                }
              }}
            >
              {index + 1 >= choiceQuestions.length ? '查看结算' : '下一题'}
            </button>
          </div>
        )}
        <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
      </div>
    );
  }

  const modes = [
    { id: 'graphic' as const, title: '图形推理', meta: `${Object.keys(GRAPHIC_RULE_LABELS).length} 类规律`, tint: '#007AFF', Icon: Shapes },
    { id: 'graphic_twin' as const, title: '易混特征图·双图分流树', meta: '40 组对照', tint: '#2563EB', Icon: Shapes },
    { id: 'feature_trigger' as const, title: '特征图 3 秒反应', meta: '40 题', tint: '#0EA5E9', Icon: Zap },
    { id: 'spatial' as const, title: '空间重构', meta: `${SPATIAL_NET_TYPES.length + 1} 类展开/三视图`, tint: '#AF52DE', Icon: Box },
    { id: 'logic' as const, title: '逻辑判断', meta: `${LOGIC_SUBTOPICS.length + LOGIC_PRO_TOPICS.length} 类题型`, tint: '#5856D6', Icon: Compass },
    { id: 'logic_translation' as const, title: '翻译推理 3 秒换算', meta: '40 题', tint: '#0284C7', Icon: Zap },
    { id: 'argument_pk' as const, title: '削弱加强力度 PK', meta: '36 题', tint: '#7C3AED', Icon: Sparkles },
    { id: 'argument_killshot' as const, title: '论证杀招秒判', meta: '45 题', tint: '#6366F1', Icon: Zap },
    { id: 'logic_breakthrough' as const, title: '朴素逻辑·突破口秒锁', meta: '28 题', tint: '#4F46E5', Icon: Compass },
    { id: 'logic_fallacy' as const, title: '集合推理与逻辑谬误', meta: '35 题', tint: '#0EA5E9', Icon: BookOpen },
    { id: 'analogy' as const, title: '类比推理', meta: `${PRACTICE_ANALOGY_DRILLS.length} 题`, tint: '#FF9500', Icon: Sparkles },
    { id: 'analogy_secondary' as const, title: '类比二级辨析', meta: '36 题', tint: '#F59E0B', Icon: Zap },
    { id: 'definition' as const, title: '定义判断', meta: `${DEFINITION_DRILLS.length} 题`, tint: '#34C759', Icon: BookOpen },
    { id: 'def_component' as const, title: '定义成分高亮', meta: '40 题', tint: '#10B981', Icon: Sparkles },
  ];
  const activeMode = modes.find((item) => item.id === mode);

  if (!inSession && !finishedRecord && mode === 'graphic_twin') {
    return (
      <Suspense fallback={<div className="app-shell" role="status">正在载入双图分流对照…</div>}>
        <GraphicTwinBranchView
          backLabel="判断推理"
          soundEnabled={preferences.soundEnabled}
          onRecord={(r) => onCompleteSession(r, [])}
          onMistake={(m) => onMistake?.(m)}
          onSaveCard={(card) => onSaveMemoryCard?.(card)}
          onBack={() => {
            setMode('hub');
            scrollPageToTop(false);
          }}
        />
      </Suspense>
    );
  }

  if (
    !inSession &&
    !finishedRecord &&
    (mode === 'feature_trigger' ||
      mode === 'analogy_secondary' ||
      mode === 'def_component' ||
      mode === 'logic_translation' ||
      mode === 'argument_pk' ||
      mode === 'logic_breakthrough' ||
      mode === 'argument_killshot' ||
      mode === 'logic_fallacy')
  ) {
    return (
      <Suspense fallback={<div className="app-shell" role="status">正在载入极速微专练…</div>}>
        <JudgmentMicroView
          mode={mode}
          soundEnabled={preferences.soundEnabled}
          drillPrefs={drillPrefs}
          seenIds={seenIds}
          onMarkSeen={onMarkSeen}
          onUpdateDrillPrefs={onUpdateDrillPrefs}
          onRecordFsrs={onRecordFsrs}
          onSaveMemoryCard={onSaveMemoryCard}
          onToggleSound={() => onUpdatePrefs({ soundEnabled: !preferences.soundEnabled })}
          onCompleteSession={onCompleteSession}
          onMistake={onMistake}
          onBack={() => {
            setMode('hub');
            scrollPageToTop(false);
          }}
        />
      </Suspense>
    );
  }

  return (
    <div className="app-shell app-shell--no-tab subject-page">
      <div className="ios-nav-bar subject-nav">
        <button type="button" className="ios-back-btn" onClick={() => mode === 'hub' ? onBack() : setMode('hub')}>
          <ChevronLeft size={20} /> {mode === 'hub' ? '学习' : '判断'}
        </button>
        <span className="subject-nav__title">{activeMode?.title ?? '判断推理'}</span>
        <button type="button" className="btn btn-icon" onClick={onOpenCheatsheet} aria-label="速查"><BookOpen size={16} /></button>
      </div>

      {progress.saved ? <PracticeResumeCard answered={progress.saved.answers.length} total={progress.saved.questions.length} label={progress.saved.label} warning={progress.warning} onDiscard={progress.clear} onResume={() => {
        const saved = progress.resume();
        if (!saved) return;
        sessionStartRef.current = saved.startedAt;
        setGraphicQuestions(saved.graphics ?? null);
        setChoiceQuestions(saved.graphics ? null : saved.questions);
        setIndex(saved.cursor);
        setSelectedChoiceId(saved.answers[saved.cursor] ?? null);
        const graphicAnswer = OPTION_LETTERS.indexOf(saved.answers[saved.cursor] as typeof OPTION_LETTERS[number]);
        setSelectedGraphicIdx(graphicAnswer >= 0 ? graphicAnswer : null);
        setCorrectCount(saved.answers.filter((answer, idx) => gradeAnswer(saved.questions[idx], answer).correct).length);
        setActiveSubTitle(saved.label); setActiveSubTypeKey(saved.subType); setFinishedRecord(null);
      }} /> : null}

      {mode === 'hub' ? (
        <>
          {judgmentStats.rounds > 0 ? <p className="subject-stats tabular">累计 {judgmentStats.total} 题 · 正确率 {judgmentStats.acc}%</p> : null}
          <div className="home-modules">
            {modes.map(({ id, title, meta, tint, Icon }) => (
              <button key={id} type="button" className="home-module" onClick={() => { triggerHaptic('light'); setMode(id); }}>
                <span className="home-module__left">
                  <span className="home-module__icon" style={{ background: tint }} aria-hidden="true"><Icon size={16} /></span>
                  <span className="home-module__title">{title}</span>
                </span>
                <span className="home-module__right"><span className="home-module__meta tabular">{meta}</span><ChevronRight size={16} aria-hidden="true" /></span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <section className="card subject-settings" aria-label={`${activeMode?.title}练习设置`}>
          {mode === 'graphic' ? (
            <fieldset className="subject-fieldset">
              <legend>选择规律</legend>
              <div className="subject-options">
                <button type="button" className={`chip ${graphicRule === 'all' ? 'active' : ''}`} aria-pressed={graphicRule === 'all'} onClick={() => setGraphicRule('all')}>综合混合</button>
                {(Object.keys(GRAPHIC_RULE_LABELS) as GraphicRuleKind[]).map((rule) => <button key={rule} type="button" className={`chip ${graphicRule === rule ? 'active' : ''}`} aria-pressed={graphicRule === rule} onClick={() => setGraphicRule(rule)}>{GRAPHIC_RULE_LABELS[rule]}</button>)}
              </div>
            </fieldset>
          ) : mode === 'spatial' ? (
            <fieldset className="subject-fieldset">
              <legend>选择展开图 / 视图类型</legend>
              <div className="subject-options">
                <button type="button" className={`chip ${spatialMode === 'all' ? 'active' : ''}`} aria-pressed={spatialMode === 'all'} onClick={() => setSpatialMode('all')}>综合混合</button>
                {SPATIAL_NET_TYPES.map((item) => <button key={item.id} type="button" className={`chip ${spatialMode === item.id ? 'active' : ''}`} aria-pressed={spatialMode === item.id} onClick={() => setSpatialMode(item.id)}>{item.label}</button>)}
                <button type="button" className={`chip ${spatialMode === 'ortho_view' ? 'active' : ''}`} aria-pressed={spatialMode === 'ortho_view'} onClick={() => setSpatialMode('ortho_view')}>积木三视图</button>
              </div>
            </fieldset>
          ) : mode === 'logic' ? (
            <fieldset className="subject-fieldset">
              <legend>选择题型</legend>
              <div className="subject-options">
                <button type="button" className={`chip ${logicTopic === 'all' ? 'active' : ''}`} aria-pressed={logicTopic === 'all'} onClick={() => setLogicTopic('all')}>全题型综合</button>
                {LOGIC_SUBTOPICS.map((item) => <button key={item.id} type="button" className={`chip ${logicTopic === item.id ? 'active' : ''}`} aria-pressed={logicTopic === item.id} onClick={() => setLogicTopic(item.id)}>{item.label}</button>)}
                {LOGIC_PRO_TOPICS.map((item) => <button key={item.id} type="button" className={`chip ${logicTopic === item.id ? 'active' : ''}`} aria-pressed={logicTopic === item.id} onClick={() => setLogicTopic(item.id)}>{item.label}</button>)}
              </div>
            </fieldset>
          ) : mode === 'analogy' ? (
            <fieldset className="subject-fieldset">
              <legend>选择关系</legend>
              <div className="subject-options">
                <button type="button" className={`chip ${analogyTopic === 'all' ? 'active' : ''}`} aria-pressed={analogyTopic === 'all'} onClick={() => setAnalogyTopic('all')}>全部 {PRACTICE_ANALOGY_DRILLS.length} 题</button>
                {ANALOGY_TOPICS.map((topic) => <button key={topic} type="button" className={`chip ${analogyTopic === topic ? 'active' : ''}`} aria-pressed={analogyTopic === topic} onClick={() => setAnalogyTopic(topic)}>{topic}</button>)}
              </div>
            </fieldset>
          ) : <p className="subject-stats">{DEFINITION_DRILLS.length} 道定义拆解练习</p>}
          <fieldset className="subject-fieldset">
            <legend>每组题量</legend>
            <div className="subject-options">
              {[5, 10, 15].map((n) => <button key={n} type="button" className={`chip ${batchSize === n ? 'active' : ''}`} aria-pressed={batchSize === n} onClick={() => setBatchSize(n)}>{n} 题</button>)}
            </div>
          </fieldset>
          <button type="button" className="btn btn-primary btn-pill" onClick={() => {
            if (mode === 'graphic') startGraphicSession();
            else if (mode === 'logic' || mode === 'spatial' || mode === 'analogy' || mode === 'definition') {
              startChoiceSession(mode);
            }
          }}>开始{activeMode?.title}</button>
        </section>
      )}
    </div>
  );
};
