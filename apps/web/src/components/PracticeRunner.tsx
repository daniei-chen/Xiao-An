import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Flag,
  PenTool,
  RotateCcw,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  AnswerInputMode,
  Difficulty,
  GradeResult,
  MistakeItem,
  NBackLevel,
  PracticeQuestion,
  PracticeRecord,
  UserPreferences,
  evaluatePace,
  findComparablePreviousRecord,
  getPaceThresholds,
  gradeAnswer,
  uid,
} from '@xingce/core';
import { DraggableKeypad } from './DraggableKeypad';
import { GraphicReasoningSvg } from './GraphicReasoningSvg';
import { GraphicSeriesSvg } from './GraphicSeriesSvg';
import { InlineScratchpad } from './InlineScratchpad';
import { QuestionErrataModal, QuestionErrataTarget } from './QuestionErrataModal';
import { ErrataInlineBanner } from './RunnerParityBars';
import {
  SpatialCubeCornerSvg,
  SpatialNetSvg,
  SpatialOrthoBarsSvg,
  SpatialOrthoGridSvg,
} from './SpatialCubeSvg';
import {
  XiaoAnMascotFx,
  pickXiaoAnReactionLine,
  pickXiaoAnSettlementLine,
} from './XiaoAnMascotFx';
import { useViewport } from '../hooks/useViewport';
import { UnifiedFsrsRecorder, useUnifiedDrillFeedback } from '../hooks/useUnifiedDrillFeedback';
import { playCorrectSound, playKeyTapSound, playStageChime, playWrongSound } from '../utils/sound';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';

interface PracticeRunnerProps {
  title: string;
  questions: PracticeQuestion[];
  preferences: UserPreferences;
  previousRecords?: PracticeRecord[];
  difficulty?: Difficulty;
  answerMode?: AnswerInputMode;
  showPaceBenchmark?: boolean;
  nBack?: NBackLevel;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onOpenScratchpad: () => void;
  onOpenCheatsheet: () => void;
  onRestart: () => void;
  onComplete: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  initialResults?: GradeResult[];
  initialElapsedMs?: number;
  onAnswer?: (index: number, result: GradeResult, elapsedMs: number) => void;
  /**
   * 答错时**立即**落库的单条回调（可选）。
   * 为什么需要：答错瞬间 toast 就说「小岸已记入错题本」，但此前错题要等整轮结束
   * （finalizeSession → onComplete）才写进存储——用户中途退出/关掉应用，这轮错题就丢了，
   * 与 toast 的承诺不符。传入此回调后，答错当场落库；整轮结束时不再重复添加这些题。
   * 不传则保持旧行为（整轮末一次性落库），向后兼容。
   */
  onMistake?: (mistake: MistakeItem) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onExit: () => void;
}

interface AnswerLogItem {
  question: PracticeQuestion;
  result: GradeResult;
}

function formatHms(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export const PracticeRunner: React.FC<PracticeRunnerProps> = ({
  title,
  questions,
  preferences,
  previousRecords = [],
  difficulty,
  answerMode,
  showPaceBenchmark = false,
  nBack = 0,
  onUpdatePrefs,
  onOpenScratchpad,
  onOpenCheatsheet,
  onRestart,
  onComplete,
  initialResults,
  initialElapsedMs = 0,
  onAnswer,
  onMistake,
  onRecordFsrs,
  onExit,
}) => {
  const feedback = useUnifiedDrillFeedback(onRecordFsrs);
  const [activeQuestions, setActiveQuestions] = useState<PracticeQuestion[]>(questions);
  const [step, setStep] = useState(0);
  const { isTablet, isWideTablet } = useViewport();
  const [showQuickFrac, setShowQuickFrac] = useState(true);
  const [inputValue, setInputValue] = useState('');
  const [useNativeKeyboard, setUseNativeKeyboard] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [finished, setFinished] = useState(false);
  const [completedRecord, setCompletedRecord] = useState<PracticeRecord | null>(null);
  const [logs, setLogs] = useState<AnswerLogItem[]>([]);
  const [errataTarget, setErrataTarget] = useState<QuestionErrataTarget | null>(null);
  const [streak, setStreak] = useState(0);
  const [toast, setToast] = useState<{
    id: number;
    correct: boolean;
    streak: number;
    prompt: string;
    expected: string;
    userAnswer: string;
    formula?: string;
  } | null>(null);

  const startTimeRef = useRef<number>(Date.now());
  const nativeInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setActiveQuestions(questions);
  }, [questions]);

  useEffect(() => {
    feedback.resetForQuestion();
  }, [step, activeQuestions]);

  useEffect(() => {
    startTimeRef.current = Date.now() - initialElapsedMs;
    setStep(initialResults?.length ?? 0);
    setInputValue('');
    setElapsedMs(initialElapsedMs);
    setFinished(false);
    setCompletedRecord(null);
    setLogs(initialResults?.map((result, index) => ({ question: activeQuestions[index], result })) ?? []);
    setStreak(0);
    setToast(null);
    lastSubmittedStepRef.current = -1;
    lastWholeSecRef.current = 0;
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [activeQuestions, initialElapsedMs, initialResults, nBack]);

  const lastSubmittedStepRef = useRef<number>(-1);
  const lastWholeSecRef = useRef<number>(0);

  useEffect(() => {
    if (finished) return;
    const id = window.setInterval(() => {
      const diff = Date.now() - startTimeRef.current;
      const wholeSec = Math.floor(diff / 1000);
      if (wholeSec !== lastWholeSecRef.current) {
        lastWholeSecRef.current = wholeSec;
        setElapsedMs(wholeSec * 1000);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [finished, activeQuestions]);

  const totalSteps = activeQuestions.length + nBack;
  const isMemorizeOnly = nBack > 0 && step < nBack;
  const displayQuestion = step < activeQuestions.length ? activeQuestions[step] : null;
  const targetAnswerIdx = step - nBack;
  const answerTarget =
    targetAnswerIdx >= 0 && targetAnswerIdx < activeQuestions.length
      ? activeQuestions[targetAnswerIdx]
      : null;
  const current = displayQuestion ?? answerTarget;
  const thresholds = useMemo(
    () => getPaceThresholds(activeQuestions.length),
    [activeQuestions.length]
  );

  // 已经在答错瞬间通过 onMistake 落库过的「那条作答记录」，整轮结束时不再重复添加。
  // 用 WeakSet 按 log 对象引用去重，而不是按 question.id——若同一轮里出现两道同 id 的题
  //（生成器理论上不该，但按 id 去重会连带把第二条错题也吞掉，造成静默丢数据）。
  const emittedLogsRef = useRef<WeakSet<AnswerLogItem>>(new WeakSet());

  const buildMistake = (l: AnswerLogItem): MistakeItem => ({
    id: uid('mis'),
    timestamp: Date.now(),
    category: l.question.category,
    subType: l.question.subType,
    subTypeLabel: l.question.subTypeLabel,
    prompt: l.question.prompt,
    materialText: l.question.materialText,
    userAnswer: l.result.userAnswer,
    expectedAnswer: l.result.expectedDisplay,
    formula: l.question.formula,
    explanation: l.question.explanation,
    mastered: false,
    questionSnapshot: l.question,
  });

  const finalizeSession = (finalLogs: AnswerLogItem[], totalDurationMs: number) => {
    setFinished(true);
    const correctCount = finalLogs.filter((l) => l.result.correct).length;
    const firstQ = activeQuestions[0];
    const resolvedAnswerMode: AnswerInputMode =
      answerMode ?? (firstQ.answerType === 'choice' ? 'choice' : 'fill');
    const record: PracticeRecord = {
      id: uid('rec'),
      timestamp: Date.now(),
      category: firstQ.category,
      subType: firstQ.subType,
      subTypeLabel: nBack > 0 ? `${title} (${nBack}-back)` : title,
      totalCount: activeQuestions.length,
      correctCount,
      durationMs: totalDurationMs,
      paceGrade: showPaceBenchmark
        ? evaluatePace(totalDurationMs, activeQuestions.length)
        : undefined,
      difficulty,
      toleranceScale: preferences.toleranceScale,
      answerMode: resolvedAnswerMode,
      evaluationKind: 'objective',
    };
    setCompletedRecord(record);
    // 已即时落库过的作答记录不再重复添加（避免同一题进两次错题本）。
    const mistakes: MistakeItem[] = finalLogs
      .filter((l) => !l.result.correct)
      .filter((l) => !emittedLogsRef.current.has(l))
      .map(buildMistake);
    onComplete(record, mistakes);
  };

  const showFloatingToast = (question: PracticeQuestion, result: GradeResult, nextStreak: number) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    const toastId = Date.now();
    setToast({
      id: toastId,
      correct: result.correct,
      streak: nextStreak,
      prompt: question.prompt,
      expected: result.expectedDisplay,
      userAnswer: result.userAnswer,
      formula: preferences.quickFeedback ? question.formula : undefined,
    });
    const duration = result.correct
      ? preferences.quickFeedback
        ? 1500
        : 1050
      : preferences.quickFeedback
        ? 2500
        : 1950;
    toastTimerRef.current = window.setTimeout(() => {
      setToast((cur) => (cur && cur.id === toastId ? null : cur));
    }, duration);
  };

  const advanceNext = (nextLogs: AnswerLogItem[]) => {
    setInputValue('');
    if (step + 1 >= totalSteps) {
      playStageChime(preferences.soundEnabled);
      finalizeSession(nextLogs, Date.now() - startTimeRef.current);
    } else {
      setStep((i) => i + 1);
    }
  };

  const handleSubmit = (overrideValue?: string) => {
    if (finished || lastSubmittedStepRef.current === step) return;
    if (overrideValue !== undefined && feedback.shouldSuppressClickAfterSwipe()) return;
    if (isMemorizeOnly) {
      lastSubmittedStepRef.current = step;
      advanceNext(logs);
      return;
    }
    if (!answerTarget) return;
    const raw = overrideValue ?? inputValue;
    if (!raw.trim()) return;
    lastSubmittedStepRef.current = step;
    const tolMul =
      preferences.toleranceScale === 'strict'
        ? 0.5
        : preferences.toleranceScale === 'relaxed'
          ? 1.6
          : 1;
    const res = gradeAnswer(answerTarget, raw, tolMul);
    feedback.commitOutcome(`practice:${answerTarget.category}:${answerTarget.id}`, res.correct);
    const logItem = { question: answerTarget, result: res };
    const nextLogs = [...logs, logItem];
    setLogs(nextLogs);
    onAnswer?.(targetAnswerIdx, res, Date.now() - startTimeRef.current);

    // 答错当场落库：toast 此时已经承诺「已记入错题本」，落库必须跟上，
    // 否则用户中途退出这一轮错题就丢了。整轮结束时按 emittedLogsRef 去重，不会重复添加。
    if (!res.correct && onMistake && !emittedLogsRef.current.has(logItem)) {
      emittedLogsRef.current.add(logItem);
      onMistake(buildMistake(logItem));
    }

    const nextStreak = res.correct ? streak + 1 : 0;
    setStreak(nextStreak);
    if (res.correct) {
      playCorrectSound(preferences.soundEnabled, nextStreak);
      triggerHaptic('success');
    } else {
      playWrongSound(preferences.soundEnabled);
      triggerHaptic('error');
    }

    // Never block next question or hide keypad: show non-blocking Xiao-An reaction HUD & immediately advance
    showFloatingToast(answerTarget, res, nextStreak);
    advanceNext(nextLogs);
  };

  // Physical keyboard support (PC / iPad Magic Keyboard) — stable ref avoids 4x/sec re-attaching
  const keyDownHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyDownHandlerRef.current = (e: KeyboardEvent) => {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

    if (isMemorizeOnly) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleSubmit();
      }
      return;
    }
    if (answerTarget?.answerType === 'choice') {
      const up = e.key.toUpperCase();
      const numMap: Record<string, string> = { '1': 'A', '2': 'B', '3': 'C', '4': 'D' };
      const chosen = numMap[e.key] ?? up;
      if (answerTarget.options?.some((o) => o.id.toUpperCase() === chosen)) {
        e.preventDefault();
        handleSubmit(chosen);
      }
      return;
    }
    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      playKeyTapSound(preferences.soundEnabled, 'digit');
      setInputValue((prev) => prev + e.key);
    } else if (e.key === '.' && !inputValue.includes('.')) {
      e.preventDefault();
      playKeyTapSound(preferences.soundEnabled, 'digit');
      setInputValue((prev) => prev + '.');
    } else if (e.key === '/' && answerTarget?.answerType === 'text' && !inputValue.includes('/')) {
      e.preventDefault();
      playKeyTapSound(preferences.soundEnabled, 'digit');
      setInputValue((prev) => prev + '/');
    } else if (e.key === '-') {
      e.preventDefault();
      playKeyTapSound(preferences.soundEnabled, 'digit');
      setInputValue((prev) => (prev.startsWith('-') ? prev.slice(1) : `-${prev}`));
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      playKeyTapSound(preferences.soundEnabled, 'delete');
      setInputValue((prev) => prev.slice(0, -1));
    } else if (e.key === 'Escape') {
      e.preventDefault();
      playKeyTapSound(preferences.soundEnabled, 'delete');
      setInputValue('');
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    }
  };

  useEffect(() => {
    if (finished || useNativeKeyboard) return;
    const listener = (e: KeyboardEvent) => keyDownHandlerRef.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [finished, useNativeKeyboard]);

  useEffect(() => {
    if (finished) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [finished]);

  useEffect(() => {
    return registerBackHandler(() => {
      onExit();
      return true;
    });
  }, [onExit]);

  const handleKeypadChar = (ch: string) => {
    if (ch === '.' && inputValue.includes('.')) return;
    if (ch === '/' && inputValue.includes('/')) return;
    setInputValue((prev) => prev + ch);
  };

  const handleToggleSign = () => {
    setInputValue((prev) => (prev.startsWith('-') ? prev.slice(1) : `-${prev}`));
  };

  if (!current) return null;

  if (finished) {
    const correctCount = logs.filter((l) => l.result.correct).length;
    const wrongQuestions = logs.filter((l) => !l.result.correct).map((l) => l.question);
    const acc = Math.round((correctCount / Math.max(1, activeQuestions.length)) * 100);
    const pace = showPaceBenchmark ? evaluatePace(elapsedMs, activeQuestions.length) : null;
    const comparablePrev = completedRecord
      ? findComparablePreviousRecord(previousRecords, completedRecord)
      : null;
    const comparableInsight = (() => {
      if (!comparablePrev || !completedRecord) return null;
      const curSec = completedRecord.durationMs / 1000;
      const prevSec = comparablePrev.durationMs / 1000;
      const diffSec = Math.round((prevSec - curSec) * 10) / 10;
      const curAcc = Math.round((completedRecord.correctCount / Math.max(1, completedRecord.totalCount)) * 100);
      const prevAcc = Math.round((comparablePrev.correctCount / Math.max(1, comparablePrev.totalCount)) * 100);
      const diffAcc = curAcc - prevAcc;
      const speedText =
        diffSec > 0.3
          ? `用时快了 ${diffSec}s`
          : diffSec < -0.3
            ? `用时多花 ${Math.abs(diffSec)}s`
            : '用时基本持平';
      const accText =
        diffAcc > 0
          ? `正确率 +${diffAcc}%`
          : diffAcc < 0
            ? `正确率 ${diffAcc}%`
            : '正确率持平';
      return `同规格对比（上次 ${prevSec.toFixed(1)}s · ${prevAcc}%）：本次${speedText}，${accText}`;
    })();
    const takeawayNote =
      wrongQuestions.length === 0
        ? '本轮全部准确，手感已热开，可以直接进入下一项正式刷题。'
        : `值得注意：本轮有 ${wrongQuestions.length} 道偏差题，点下方「立即重刷」过一遍即可。`;
    return (
      <div className="app-shell app-shell--no-tab">
        <div className="ios-nav-bar">
          <button type="button" className="ios-back-btn" onClick={onExit}>
            <ChevronLeft size={20} /> 返回
          </button>
          <span style={{ fontWeight: 700, fontSize: 16 }}>{title} · 结算</span>
          <button type="button" className="btn btn-icon" style={{ width: 34, height: 34 }} onClick={onRestart} title="再来一组">
            <RotateCcw size={15} />
          </button>
        </div>

        <div className="card card-blue" style={{ textAlign: 'center', padding: '22px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
            <XiaoAnMascotFx
              mood={acc >= 80 ? 'celebrate' : 'encourage'}
              size="lg"
              badge={acc >= 90 ? '✦' : acc >= 80 ? '✓' : '💪'}
            />
          </div>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent)', marginBottom: 4 }}>
            {pickXiaoAnSettlementLine(acc)}
          </div>
          <div className="tabular" style={{ fontSize: 42, fontWeight: 800, letterSpacing: '-0.04em', color: acc >= 80 ? 'var(--good)' : acc >= 60 ? 'var(--accent)' : 'var(--bad)' }}>
            {acc}%
          </div>
          <div
            className="tabular"
            style={{
              display: 'flex',
              justifyContent: 'center',
              gap: 16,
              marginTop: 10,
              fontSize: 13,
              color: 'var(--text-secondary)',
            }}
          >
            <span>
              答对 {correctCount}/{activeQuestions.length}
            </span>
            <span>总耗时 {Math.round(elapsedMs / 100) / 10}s</span>
            {pace ? <span>节奏：{pace}</span> : null}
          </div>
          <div
            style={{
              marginTop: 12,
              padding: '9px 12px',
              borderRadius: 14,
              background: 'var(--surface-elevated)',
              boxShadow: 'var(--shadow-elevated)',
              fontSize: 12,
              lineHeight: 1.5,
              color: 'var(--text-secondary)',
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
            }}
          >
            {comparableInsight ? (
              <div className="tabular" style={{ fontWeight: 700, color: 'var(--accent)' }}>
                {comparableInsight}
              </div>
            ) : null}
            <div>{takeawayNote}</div>
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-pill" onClick={onExit}>
              返回列表
            </button>
            {wrongQuestions.length > 0 ? (
              <button
                type="button"
                className="btn btn-pill"
                style={{ background: 'rgba(255,59,48,0.12)', color: 'var(--bad)', boxShadow: 'none', border: 'none' }}
                onClick={() => setActiveQuestions(wrongQuestions)}
              >
                立即重刷 {wrongQuestions.length} 道错题
              </button>
            ) : null}
            <button type="button" className="btn btn-primary btn-pill" onClick={onRestart}>
              再来一组
            </button>
          </div>
        </div>

        <div className="tablet-2col" style={{ gap: 9 }}>
          {logs.map((item, idx) => {
            const showSubType =
              item.question.subTypeLabel &&
              item.question.subTypeLabel !== title &&
              !title.includes(item.question.subTypeLabel);
            const showExplanation =
              item.question.category !== 'basic_calc' && Boolean(item.question.explanation);
            return (
              <div
                key={item.question.id}
                className="card"
                style={{ padding: '12px 14px', borderRadius: 24, minWidth: 0 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                    <span
                      className="tabular"
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: 'var(--text-muted)',
                        background: 'var(--surface-alt)',
                        padding: '2px 7px',
                        borderRadius: 999,
                        flexShrink: 0,
                      }}
                    >
                      #{idx + 1}
                    </span>
                    <span
                      className="tabular"
                      style={{
                        fontSize: 16.5,
                        fontWeight: 700,
                        color: 'var(--text)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.question.prompt}
                    </span>
                    {showSubType ? (
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>
                        {item.question.subTypeLabel}
                      </span>
                    ) : null}
                  </div>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: item.result.correct ? 'var(--good)' : 'var(--bad)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3.5,
                      flexShrink: 0,
                    }}
                  >
                    {item.result.correct ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                    {item.result.correct ? '正确' : '错误'}
                  </span>
                </div>

                <div
                  className="tabular"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '4px 10px',
                    fontSize: 13,
                    color: 'var(--text-secondary)',
                    marginTop: 7,
                  }}
                >
                  <span>
                    作答：
                    <strong style={{ color: item.result.correct ? 'var(--text)' : 'var(--bad)' }}>
                      {item.result.userAnswer}
                    </strong>
                  </span>
                  <span>
                    答案：<strong style={{ color: 'var(--accent)' }}>{item.result.expectedDisplay}</strong>
                  </span>
                  {item.result.deviationPercent !== null ? (
                    <span
                      style={{
                        fontSize: 11.5,
                        fontWeight: 600,
                        color: item.result.deviationPercent === 0 ? 'var(--good)' : 'var(--text-muted)',
                        background:
                          item.result.deviationPercent === 0
                            ? 'rgba(52, 199, 89, 0.12)'
                            : 'var(--surface-alt)',
                        padding: '1.5px 7px',
                        borderRadius: 999,
                      }}
                    >
                      偏差 {item.result.deviationPercent}%
                    </span>
                  ) : item.result.absError !== null ? (
                    <span
                      style={{
                        fontSize: 11.5,
                        fontWeight: 600,
                        color: item.result.absError === 0 ? 'var(--good)' : 'var(--text-muted)',
                        background:
                          item.result.absError === 0
                            ? 'rgba(52, 199, 89, 0.12)'
                            : 'var(--surface-alt)',
                        padding: '1.5px 7px',
                        borderRadius: 999,
                      }}
                    >
                      误差 ±{item.result.absError}
                    </span>
                  ) : null}
                </div>

                {showExplanation ? (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6, lineHeight: 1.5, whiteSpace: 'pre-line' }}>
                    {item.question.explanation}
                  </div>
                ) : null}
                <ErrataInlineBanner questionId={item.question.id} moduleKey={item.question.category} />
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 6 }}>
                  <button
                    type="button"
                    className="btn btn-soft btn-pill"
                    style={{ fontSize: 11, padding: '4px 10px' }}
                    onClick={() =>
                      setErrataTarget({
                        questionId: item.question.id,
                        moduleTitle: title,
                        prompt: item.question.prompt,
                      })
                    }
                  >
                    <Flag size={11} /> 纠错
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
      </div>
    );
  }

  const showCustomKeypad =
    !isMemorizeOnly &&
    answerTarget !== null &&
    answerTarget.answerType !== 'choice' &&
    !useNativeKeyboard;

  const navSub =
    nBack > 0
      ? `${nBack}-back 记忆运算`
      : current.subTypeLabel !== title
        ? current.subTypeLabel
        : null;

  return (
    <div
      className="app-shell app-shell--no-tab"
      style={{
        paddingBottom: showCustomKeypad && !isTablet ? '372px' : '28px',
      }}
    >
      {/* Non-blocking Centered Apple HUD Toast with Animated 「小岸」 Companion Reaction */}
      {toast ? (
        <div
          key={toast.id}
          className={`center-hud tabular ${toast.correct ? 'center-hud--good' : 'center-hud--bad'}`}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            textAlign: 'left',
            padding: '11px 16px 11px 13px',
            maxWidth: 'min(90vw, 356px)',
          }}
          role="status"
          aria-live="polite"
        >
          <XiaoAnMascotFx
            mood={toast.correct ? (toast.streak >= 3 ? 'streak' : 'happy') : 'oops'}
            size="md"
            badge={toast.correct ? (toast.streak >= 3 ? `×${toast.streak}` : '✓') : '×'}
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span
                style={{
                  fontSize: 16.5,
                  fontWeight: 800,
                  color: toast.correct ? 'var(--good)' : 'var(--bad)',
                }}
              >
                {toast.correct ? '回答正确' : `正解 ${toast.expected}`}
              </span>
              {toast.correct && toast.streak >= 2 ? (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    color: '#EA580C',
                    background: 'rgba(251, 146, 60, 0.16)',
                    padding: '1.5px 7px',
                    borderRadius: 999,
                  }}
                >
                  🔥 连对×{toast.streak}
                </span>
              ) : null}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600, lineHeight: 1.4 }}>
              {toast.correct
                ? pickXiaoAnReactionLine(true, toast.streak)
                : `你填了 ${toast.userAnswer} · 小岸已记入错题本`}
            </div>
            {toast.formula ? (
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>
                {toast.formula}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onExit}>
          <ChevronLeft size={20} /> 返回
        </button>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 16.5, fontWeight: 700, letterSpacing: '-0.015em' }}>{title}</div>
          {navSub ? <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{navSub}</div> : null}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="btn btn-icon"
            style={{
              width: 34,
              height: 34,
              color: preferences.soundEnabled ? 'var(--accent)' : 'var(--text-muted)',
            }}
            onClick={() => onUpdatePrefs({ soundEnabled: !preferences.soundEnabled })}
            title={preferences.soundEnabled ? '关闭答题音效' : '开启答题音效'}
          >
            {preferences.soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
          <button type="button" className="btn btn-icon" style={{ width: 34, height: 34 }} onClick={onOpenCheatsheet} title="公式速查">
            <BookOpen size={15} />
          </button>
          <button type="button" className="btn btn-icon" style={{ width: 34, height: 34 }} onClick={onOpenScratchpad} title="手写草稿">
            <PenTool size={15} />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 34, height: 34 }}
            onClick={() =>
              setErrataTarget({
                questionId: current.id,
                moduleTitle: title,
                prompt: current.prompt,
              })
            }
            title="反馈题目勘误"
          >
            <Flag size={14} />
          </button>
        </div>
      </div>

      {/* Progress & Timer bar */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '0 2px' }}>
        <div
          className="tabular"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 14,
            color: 'var(--text-secondary)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                fontWeight: 700,
                color: 'var(--accent)',
                background: 'var(--accent-soft)',
                padding: '3px 10px',
                borderRadius: 999,
                fontSize: 13,
              }}
            >
              {Math.min(step + 1, totalSteps)} / {totalSteps}
            </span>
            {streak >= 2 ? (
              <span
                key={streak}
                className="anim-pop"
                style={{
                  fontWeight: 700,
                  color: 'var(--good)',
                  background: 'rgba(52, 199, 89, 0.13)',
                  padding: '3px 9px',
                  borderRadius: 999,
                  fontSize: 12,
                }}
              >
                连对 ×{streak}
              </span>
            ) : null}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="chip"
              style={{ padding: '4px 11px', fontSize: 11.5 }}
              onClick={onRestart}
            >
              重开
            </button>
            <span style={{ fontWeight: 600, color: 'var(--text)' }}>{formatHms(elapsedMs)}</span>
          </div>
        </div>
        <div
          style={{
            height: 4,
            width: '100%',
            borderRadius: 999,
            background: 'var(--surface-alt)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${((step + 1) / Math.max(1, totalSteps)) * 100}%`,
              borderRadius: 999,
              background: 'var(--accent)',
              transition: 'width 0.25s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
        </div>
      </div>

      {/* Main Practice Body: Single column on Phone, Split-Screen Question + Stylus/Keypad Workspace on Tablet */}
      <div className={isWideTablet ? 'tablet-split' : undefined} style={!isWideTablet ? { display: 'flex', flexDirection: 'column', gap: 14 } : undefined}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
      {/* Material text / table when presentation === material */}
      {displayQuestion?.materialText ? (
        <div className="card" style={{ padding: 14 }}>
          <div style={{ fontSize: 13.5, lineHeight: 1.7, whiteSpace: 'pre-line' }}>
            {displayQuestion.materialText}
          </div>
          {displayQuestion.materialTable ? (
            <div style={{ overflowX: 'auto', marginTop: 10 }}>
              <table
                className="tabular"
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: 12,
                  background: 'var(--surface-elevated)',
                  borderRadius: 10,
                  overflow: 'hidden',
                }}
              >
                <thead>
                  <tr>
                    {displayQuestion.materialTable.headers.map((h) => (
                      <th
                        key={h}
                        style={{
                          textAlign: 'left',
                          padding: '7px 8px',
                          borderBottom: '1px solid var(--border)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {displayQuestion.materialTable.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          style={{
                            padding: '7px 8px',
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
          ) : null}
        </div>
      ) : null}

      {/* Question Card */}
      <div className="card" style={{ padding: isWideTablet ? '28px 22px' : '22px 16px', textAlign: 'center' }}>
        {nBack > 0 ? (
          <div
            style={{
              display: 'inline-block',
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--accent)',
              background: 'var(--surface-elevated)',
              padding: '4px 12px',
              borderRadius: 999,
              marginBottom: 12,
              boxShadow: 'var(--shadow-elevated)',
            }}
          >
            {isMemorizeOnly
              ? `第 ${step + 1} 题 · 心算并记住答案（暂不作答）`
              : displayQuestion
                ? `请填写【第 ${targetAnswerIdx + 1} 题】答案，并同时记住本题`
                : `回忆收尾 · 请填写【第 ${targetAnswerIdx + 1} 题】答案`}
          </div>
        ) : null}

        <div
          className="tabular"
          style={{
            fontSize: (displayQuestion?.prompt.length ?? 0) > 18 ? (isWideTablet ? 22 : 20) : isWideTablet ? 40 : 34,
            fontWeight: 700,
            letterSpacing: '-0.025em',
            lineHeight: 1.4,
            wordBreak: 'break-word',
          }}
        >
          {displayQuestion ? displayQuestion.prompt : `回忆第 ${targetAnswerIdx + 1} 题答案`}
        </div>

        {displayQuestion?.graphic ? <GraphicSeriesSvg diagram={displayQuestion.graphic} /> : null}
        {displayQuestion?.graphicReasoning ? (
          <div style={{ marginTop: 12 }}>
            {displayQuestion.graphicReasoning.layout === 'two_groups' &&
            displayQuestion.graphicReasoning.groupA &&
            displayQuestion.graphicReasoning.groupB ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>第一组（找规律）</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  {displayQuestion.graphicReasoning.groupA.map((desc, idx) => (
                    <GraphicReasoningSvg key={idx} descriptor={desc} size={68} />
                  ))}
                </div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>第二组（推问号）</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  {displayQuestion.graphicReasoning.groupB.map((desc, idx) => (
                    <GraphicReasoningSvg key={idx} descriptor={desc} size={68} />
                  ))}
                  <div
                    style={{
                      width: 68,
                      height: 68,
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
                {displayQuestion.graphicReasoning.panels.map((desc, idx) => (
                  <GraphicReasoningSvg key={idx} descriptor={desc} size={62} />
                ))}
                <div
                  style={{
                    width: 62,
                    height: 62,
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
          </div>
        ) : null}

        {displayQuestion?.spatialQuestion ? (
          <div style={{ marginTop: 12 }}>
            {displayQuestion.spatialQuestion.mode === 'cube_net' && displayQuestion.spatialQuestion.netCells ? (
              <SpatialNetSvg cells={displayQuestion.spatialQuestion.netCells} size={200} />
            ) : displayQuestion.spatialQuestion.orthoData ? (
              <SpatialOrthoGridSvg orthoData={displayQuestion.spatialQuestion.orthoData} size={172} />
            ) : null}
          </div>
        ) : null}

        {displayQuestion?.subPrompt ? (
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 10 }}>
            {displayQuestion.subPrompt}
            {displayQuestion.answerType === 'numeric' &&
            typeof displayQuestion.tolerancePercent === 'number' &&
            displayQuestion.tolerancePercent > 0 &&
            preferences.toleranceScale !== 'standard' ? (
              <span className="tabular" style={{ marginLeft: 6, color: 'var(--accent)', fontWeight: 600 }}>
                （当前生效容差 ±
                {Math.round(
                  displayQuestion.tolerancePercent *
                    (preferences.toleranceScale === 'strict' ? 0.5 : 1.6) *
                    10
                ) / 10}
                %）
              </span>
            ) : null}
          </div>
        ) : null}

        {showPaceBenchmark && nBack === 0 ? (
          <div className="tabular" style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 8 }}>
            合格 {thresholds.pass}s · 良好 {thresholds.good}s · 优秀 {thresholds.excellent}s
          </div>
        ) : null}

        {/* Answer Area */}
        {isMemorizeOnly ? (
          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ width: '100%', marginTop: 22, padding: 13 }}
            onClick={() => handleSubmit()}
          >
            已记住，显示下一题
          </button>
        ) : answerTarget?.answerType === 'choice' && answerTarget.options ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: answerTarget.options.length === 4 ? '1fr 1fr' : '1fr',
              gap: 10,
              marginTop: 18,
            }}
            className="tabular"
          >
            {answerTarget.options.map((opt, optIdx) => {
              const isFour = answerTarget.options!.length === 4;
              const prefix = `${opt.id}. `;
              const cleanVal = opt.label.startsWith(prefix) ? opt.label.slice(prefix.length) : opt.label;
              const graphicOpt = answerTarget.graphicReasoning?.options?.[optIdx];
              const cubeOpt = answerTarget.spatialQuestion?.cubeOptions?.[optIdx];
              const orthoOpt = answerTarget.spatialQuestion?.orthoData?.optionViews?.[optIdx];
              const isElim = feedback.eliminatedIds.has(opt.id);
              const btnEl = (
                <button
                  key={opt.id}
                  type="button"
                  className={`btn${isElim ? ' opt-elim-strike' : ''}`}
                  {...feedback.bindOptionSwipe(opt.id, false)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    feedback.toggleEliminate(opt.id);
                  }}
                  style={{
                    flex: 1,
                    justifyContent: graphicOpt || cubeOpt || orthoOpt ? 'space-between' : isFour ? 'flex-start' : 'space-between',
                    padding: isFour ? '13px 13px' : '14px 16px',
                    borderRadius: 18,
                    fontSize: 16,
                    gap: 10,
                    opacity: isElim ? 0.44 : 1,
                    textDecoration: isElim ? 'line-through' : undefined,
                  }}
                  onClick={() => handleSubmit(opt.id)}
                >
                  {isFour ? (
                    <>
                      <span
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 999,
                          background: 'var(--accent-soft)',
                          color: 'var(--accent)',
                          fontSize: 13,
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {opt.id}
                      </span>
                      {graphicOpt ? (
                        <GraphicReasoningSvg descriptor={graphicOpt} size={56} />
                      ) : cubeOpt ? (
                        <SpatialCubeCornerSvg faces={cubeOpt.faces} size={58} />
                      ) : orthoOpt ? (
                        <SpatialOrthoBarsSvg bars={orthoOpt} size={58} />
                      ) : (
                        <span style={{ fontWeight: 700, fontSize: 16, color: 'var(--text)' }}>
                          {cleanVal}
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <span style={{ fontWeight: 700 }}>{opt.label}</span>
                      {opt.sublabel ? (
                        <span className="tabular" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {opt.sublabel}
                        </span>
                      ) : null}
                    </>
                  )}
                </button>
              );
              if (isFour) return btnEl;
              return (
                <div key={opt.id} className="micro-option-row">
                  {btnEl}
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
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ marginTop: 18 }}>
            {useNativeKeyboard ? (
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  ref={nativeInputRef}
                  className="input-field tabular"
                  autoFocus
                  inputMode={answerTarget?.answerType === 'text' ? 'text' : 'decimal'}
                  placeholder="输入答案后回车提交"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSubmit();
                  }}
                />
                <button type="button" className="btn btn-primary" onClick={() => handleSubmit()}>
                  确定
                </button>
              </div>
            ) : (
              <div
                onClick={() => {
                  setUseNativeKeyboard(true);
                  setTimeout(() => nativeInputRef.current?.focus(), 40);
                }}
                className="tabular"
                style={{
                  minHeight: 56,
                  borderRadius: 18,
                  border: '1.5px solid rgba(0, 122, 255, 0.35)',
                  background: 'var(--surface-elevated)',
                  boxShadow: '0 0 0 3px var(--accent-soft)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 24,
                  fontWeight: 700,
                  color: 'var(--accent)',
                  cursor: 'pointer',
                  padding: '0 16px',
                }}
              >
                {inputValue ? (
                  <span>
                    {inputValue}
                    {answerTarget?.unit ? (
                      <span style={{ fontSize: 14, marginLeft: 4, color: 'var(--text-secondary)' }}>
                        {answerTarget.unit}
                      </span>
                    ) : null}
                  </span>
                ) : (
                  <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-muted)' }}>
                    {nBack > 0
                      ? `输入第 ${targetAnswerIdx + 1} 题答案`
                      : isTablet
                        ? '使用悬浮键盘作答（顶栏可拖动 · 两侧可缩放）'
                        : '使用下方键盘作答，或点此切换系统键盘'}
                  </span>
                )}
              </div>
            )}
            {useNativeKeyboard ? (
              <button
                type="button"
                className="chip"
                style={{ marginTop: 10 }}
                onClick={() => setUseNativeKeyboard(false)}
              >
                切回速算数字键盘
              </button>
            ) : null}
          </div>
        )}
      </div>

      {/* Tablet-only Left Pane Cockpit: Live Session Metrics + Pocket Fraction Strip */}
      {isWideTablet ? (
        <div className="card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>本组实时节奏</span>
            <button
              type="button"
              onClick={() => setShowQuickFrac((v) => !v)}
              style={{
                border: 'none',
                background: 'none',
                color: 'var(--accent)',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                padding: 0,
              }}
            >
              {showQuickFrac ? '收起百化分' : '展开百化分'}
            </button>
          </div>
          <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '10px 8px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>
                {logs.filter((l) => l.result.correct).length}/{logs.length}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>已答对</div>
            </div>
            <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '10px 8px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent)' }}>
                {logs.length > 0 ? `${Math.round((logs.filter((l) => l.result.correct).length / logs.length) * 100)}%` : '--'}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>实时正确率</div>
            </div>
            <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '10px 8px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>
                {logs.length > 0 ? `${(elapsedMs / 1000 / logs.length).toFixed(1)}s` : '--'}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>均题耗时</div>
            </div>
          </div>
          {showQuickFrac ? (
            <div
              className="tabular"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: 6,
                marginTop: 10,
                paddingTop: 10,
                borderTop: '0.5px solid var(--border)',
              }}
            >
              {[
                ['1/6', '16.7%'],
                ['1/7', '14.3%'],
                ['1/8', '12.5%'],
                ['1/9', '11.1%'],
                ['1/11', '9.1%'],
                ['1/12', '8.3%'],
                ['1/13', '7.7%'],
                ['1/14', '7.1%'],
              ].map(([f, p]) => (
                <div
                  key={f}
                  style={{
                    background: 'var(--surface-elevated)',
                    borderRadius: 10,
                    padding: '5px 4px',
                    textAlign: 'center',
                    fontSize: 11.5,
                  }}
                >
                  <strong style={{ color: 'var(--accent)' }}>{f}</strong>
                  <span style={{ color: 'var(--text-muted)', marginLeft: 4 }}>{p}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
        </div>

        {/* Tablet Landscape Right Pane: Spacious Embedded Dot-Grid Stylus Scratchpad */}
        {isWideTablet ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
            <InlineScratchpad
              theme={preferences.theme}
              stylusMode={preferences.stylusMode}
              onToggleStylus={() => onUpdatePrefs({ stylusMode: !preferences.stylusMode })}
              resetSignal={current.id}
              minHeight={showCustomKeypad ? 265 : 460}
            />
          </div>
        ) : null}
      </div>

      {showCustomKeypad ? (
        <DraggableKeypad
          floating={isTablet}
          order={preferences.keypadOrder}
          shuffleSeed={step * 17 + activeQuestions.length}
          allowSlash={answerTarget?.answerType === 'text'}
          soundEnabled={preferences.soundEnabled}
          onInput={handleKeypadChar}
          onToggleSign={handleToggleSign}
          onBackspace={() => setInputValue((prev) => prev.slice(0, -1))}
          onClear={() => setInputValue('')}
          onSubmit={() => handleSubmit()}
          onToggleNativeKeyboard={() => setUseNativeKeyboard(true)}
          onCycleOrder={() => {
            const next =
              preferences.keypadOrder === 'asc'
                ? 'desc'
                : preferences.keypadOrder === 'desc'
                  ? 'shuffle'
                  : 'asc';
            onUpdatePrefs({ keypadOrder: next });
          }}
        />
      ) : null}
      <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
    </div>
  );
};
