import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  ChevronLeft,
  Flag,
  Flame,
  PenTool,
  RotateCcw,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  MistakeCauseTag,
  MistakeItem,
  PracticeRecord,
  READING_FRAGMENT_DRILLS,
  READING_MICRO_SKILL_GUIDES,
  READING_V020_MICRO_DRILLS,
  ReadingFragmentDrill,
  ReadingMicroDrill,
  ReadingMicroSkill,
  buildReadingFragmentBatch,
  buildReadingV020Batch,
  readingFragmentToPracticeQuestion,
} from '@xingce/core';
import { XiaoAnMascotFx, pickXiaoAnReactionLine, pickXiaoAnSettlementLine } from './XiaoAnMascotFx';
import { QuestionErrataModal, QuestionErrataTarget } from './QuestionErrataModal';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { UnifiedFsrsRecorder, useUnifiedDrillFeedback } from '../hooks/useUnifiedDrillFeedback';
import { scrollPageToTop } from '../utils/scroll';
import { playCorrectSound, playRecordBreakSound, playStageChime, playWrongSound } from '../utils/sound';
import { useChoiceProgress } from '../utils/choiceProgress';
import { PracticeResumeCard } from './PracticeResumeCard';
import { AnswerReview } from './AnswerReview';
import { ErrataInlineBanner, OptionAuditCollapse, QuickCauseTagPicker } from './RunnerParityBars';

interface ReadingFragmentRunnerProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSavePracticeRecord: (record: PracticeRecord) => void;
  onAddMistakes?: (mistakes: MistakeItem[]) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onSaveMemoryCard?: (card: { front: string; back: string; tag: string; source?: string }) => void;
  onBack: () => void;
}

interface FragmentLog {
  drill: ReadingFragmentDrill;
  pickedIndex: number;
  correct: boolean;
}

export const ReadingFragmentRunner: React.FC<ReadingFragmentRunnerProps> = ({
  soundEnabled,
  onToggleSound,
  onSavePracticeRecord,
  onAddMistakes,
  onRecordFsrs,
  onSaveMemoryCard,
  onBack,
}) => {
  const feedback = useUnifiedDrillFeedback(onRecordFsrs);
  const [drills, setDrills] = useState<ReadingFragmentDrill[] | null>(null);
  const [roundCount, setRoundCount] = useState<number>(10);
  const [idx, setIdx] = useState(0);
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const [logs, setLogs] = useState<FragmentLog[]>([]);
  const [streak, setStreak] = useState(0);
  const [done, setDone] = useState(false);
  const [microSkill, setMicroSkill] = useState<'全部' | ReadingMicroSkill>('全部');
  const [microDrills, setMicroDrills] = useState<ReadingMicroDrill[] | null>(null);
  const [microIdx, setMicroIdx] = useState(0);
  const [microPicked, setMicroPicked] = useState<number | null>(null);
  const [microHits, setMicroHits] = useState(0);
  const [microDone, setMicroDone] = useState(false);
  const [errataTarget, setErrataTarget] = useState<QuestionErrataTarget | null>(null);
  const [savedCardIds, setSavedCardIds] = useState<Set<string>>(() => new Set());
  const [uncertainIds, setUncertainIds] = useState<Set<string>>(() => new Set());
  const [causeTags, setCauseTags] = useState<Record<string, MistakeCauseTag>>({});
  const [fastFlow, setFastFlow] = useState<boolean>(() => {
    try {
      return localStorage.getItem('xiaoan_fast_flow_v1') === '1';
    } catch {
      return false;
    }
  });
  const fastTimerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(Date.now());
  const sessionLoggedRef = useRef(false);
  const progress = useChoiceProgress('reading', 'idioms', (record, mistakes) => {
    onSavePracticeRecord(record);
    if (mistakes.length) onAddMistakes?.(mistakes);
  }, mistake => onAddMistakes?.([mistake]));

  useEffect(() => {
    return () => {
      if (fastTimerRef.current !== null) window.clearTimeout(fastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    return registerBackHandler(() => {
      if (fastTimerRef.current !== null) window.clearTimeout(fastTimerRef.current);
      if (drills) {
        setDrills(null);
        return true;
      }
      onBack();
      return true;
    });
  }, [drills, onBack]);

  const startBatch = (count: number) => {
    triggerHaptic('light');
    const batch = buildReadingFragmentBatch(count);
    setRoundCount(count);
    setDrills(batch);
    progress.begin(batch.map(readingFragmentToPracticeQuestion), '片段阅读', 'reading_fragment');
    setIdx(0);
    setPickedIndex(null);
    feedback.resetForQuestion();
    feedback.resetCombo();
    setLogs([]);
    setStreak(0);
    setDone(false);
    startedAtRef.current = Date.now();
    sessionLoggedRef.current = false;
    scrollPageToTop(false);
  };

  const finalizeRound = (finalLogs: FragmentLog[]) => {
    if (sessionLoggedRef.current) return;
    sessionLoggedRef.current = true;
    const total = finalLogs.length;
    const right = finalLogs.filter((l) => l.correct).length;
    const acc = total > 0 ? Math.round((right / total) * 100) : 0;
    const durationMs = Math.max(1000, Date.now() - startedAtRef.current);

    onSavePracticeRecord({
      id: progress.record()!.id,
      timestamp: Date.now(),
      category: 'idioms',
      subType: 'reading_fragment',
      subTypeLabel: '片段阅读',
      totalCount: total,
      correctCount: right,
      durationMs,
      evaluationKind: 'objective',
    });

    if (acc >= 85) playRecordBreakSound(soundEnabled);
    else playStageChime(soundEnabled);
    progress.advance();
  };

  const handlePick = (optIdx: number) => {
    if (!drills || pickedIndex !== null) return;
    if (feedback.shouldSuppressClickAfterSwipe()) return;
    if (!progress.answer(idx, `${drills[idx].id}_${optIdx}`)) return;
    const cur = drills[idx];
    const correct = optIdx === cur.answerIndex;
    setPickedIndex(optIdx);
    feedback.commitOutcome(`reading:${cur.id}`, correct);

    const nextLogs = [...logs, { drill: cur, pickedIndex: optIdx, correct }];
    setLogs(nextLogs);

    if (correct) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      playCorrectSound(soundEnabled, Math.min(8, nextStreak));
      triggerHaptic('success');
      if (fastFlow) {
        if (fastTimerRef.current !== null) window.clearTimeout(fastTimerRef.current);
        fastTimerRef.current = window.setTimeout(() => {
          if (!drills) return;
          if (idx + 1 >= drills.length) {
            finalizeRound(nextLogs);
            setDone(true);
            scrollPageToTop(false);
          } else {
            const next = progress.advance();
            if (typeof next !== 'number') return;
            setIdx(next);
            setPickedIndex(null);
            scrollPageToTop(false);
          }
        }, 450);
      }
    } else {
      setStreak(0);
      playWrongSound(soundEnabled);
      triggerHaptic('error');
    }
  };

  const handleNext = () => {
    if (fastTimerRef.current !== null) {
      window.clearTimeout(fastTimerRef.current);
      fastTimerRef.current = null;
    }
    if (!drills || pickedIndex === null) return;
    if (idx + 1 >= drills.length) {
      finalizeRound(logs);
      setDone(true);
      scrollPageToTop(false);
    } else {
      const next = progress.advance();
      if (typeof next !== 'number') return;
      setIdx(next);
      setPickedIndex(null);
      feedback.resetForQuestion();
      scrollPageToTop(false);
    }
  };

  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandlerRef.current = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!drills || drills.length === 0 || done) return;
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
    if (document.querySelector('.modal-backdrop')) return;
    const cur = drills[idx];
    if (!cur) return;
    const choiceMap: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, A: 0, B: 1, C: 2, D: 3 };
    const upper = e.key.toUpperCase();
    const mapped = choiceMap[upper];
    if (mapped !== undefined && pickedIndex === null && mapped < cur.options.length) {
      e.preventDefault();
      handlePick(mapped);
    } else if (upper === 'U' && pickedIndex !== null) {
      e.preventDefault();
      if (!uncertainIds.has(cur.id)) {
        triggerHaptic('light');
        setUncertainIds((prev) => new Set(prev).add(cur.id));
        onRecordFsrs?.(`reading:${cur.id}`, { correct: false, elapsedSec: 15 });
        onAddMistakes?.([
          {
            id: `unc_${cur.id}`,
            timestamp: Date.now(),
            category: 'idioms',
            subType: 'reading_fragment',
            subTypeLabel: '片段阅读',
            prompt: cur.passage,
            userAnswer: cur.options[pickedIndex] ?? '',
            expectedAnswer: cur.options[cur.answerIndex] ?? '',
            formula: cur.questionType,
            explanation: cur.analysis,
            mastered: false,
            uncertain: true,
            questionSnapshot: readingFragmentToPracticeQuestion(cur),
          },
        ]);
      }
    } else if (upper === 'S' && pickedIndex !== null && onSaveMemoryCard) {
      e.preventDefault();
      if (!savedCardIds.has(cur.id)) {
        triggerHaptic('success');
        setSavedCardIds((prev) => new Set(prev).add(cur.id));
        onSaveMemoryCard({
          front: `${cur.questionType}：${cur.passage.slice(0, 110)}`,
          back: `正解：${cur.options[cur.answerIndex]}｜${cur.analysis.slice(0, 140)}`,
          tag: '片段阅读',
          source: cur.sourceTag,
        });
      }
    } else if ((e.key === 'Enter' || e.key === ' ') && pickedIndex !== null) {
      e.preventDefault();
      handleNext();
    }
  };

  useEffect(() => {
    const listener = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  // Setup Screen
  if (!drills && microDrills) {
    const mCur = microDrills[microIdx];
    return (
      <div className="app-shell app-shell--no-tab subject-page">
        <div className="ios-nav-bar subject-nav">
          <button type="button" className="ios-back-btn" onClick={() => setMicroDrills(null)}>
            <ChevronLeft size={20} /> 返回阅读
          </button>
          <span className="subject-nav__title">五大微技定位（{microDrills.length}题）</span>
          <span className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
            {microDone ? '完成' : `${microIdx + 1}/${microDrills.length}`}
          </span>
        </div>
        {microDone ? (
          <div className="card" style={{ padding: 20, borderRadius: 24, textAlign: 'center', display: 'grid', gap: 12 }}>
            <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--accent)' }}>
              定位命中 {microHits} / {microDrills.length}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              结合信号词定位核心句，排除背景干扰与以偏概全！
            </div>
            <button type="button" className="btn btn-primary btn-pill" onClick={() => setMicroDrills(null)}>
              返回题量选择
            </button>
          </div>
        ) : mCur ? (
          <div className="card" style={{ padding: 16, borderRadius: 24, display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="chip chip--active" style={{ fontSize: 11, padding: '4px 10px' }}>
                {mCur.skill} · 信号词「{mCur.signalWord}」
              </span>
            </div>
            <div style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--text)' }}>{mCur.passage}</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>{mCur.prompt}</div>
            <div style={{ display: 'grid', gap: 8 }}>
              {mCur.options.map((opt, oi) => {
                const answered = microPicked !== null;
                const isAns = oi === mCur.answerIndex;
                const isSel = microPicked === oi;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={answered}
                    className="card"
                    style={{
                      padding: '10px 12px',
                      borderRadius: 14,
                      textAlign: 'left',
                      fontSize: 13,
                      lineHeight: 1.5,
                      border: answered
                        ? `1.5px solid ${isAns ? 'var(--good)' : isSel ? 'var(--bad)' : 'var(--border)'}`
                        : '1px solid var(--border)',
                    }}
                    onClick={() => {
                      setMicroPicked(oi);
                      if (oi === mCur.answerIndex) {
                        setMicroHits((h) => h + 1);
                        playCorrectSound(soundEnabled, 1);
                        triggerHaptic('success');
                      } else {
                        playWrongSound(soundEnabled);
                        triggerHaptic('error');
                      }
                    }}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {microPicked !== null && (
              <div className="card card-blue" style={{ padding: 12, borderRadius: 14, display: 'grid', gap: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
                  核心主旨句：{mCur.coreSentence}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {mCur.analysis}
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-pill"
                  style={{ padding: '8px 14px', fontSize: 13 }}
                  onClick={() => {
                    if (microIdx + 1 >= microDrills.length) setMicroDone(true);
                    else {
                      setMicroIdx((i) => i + 1);
                      setMicroPicked(null);
                    }
                  }}
                >
                  {microIdx + 1 >= microDrills.length ? '查看结算' : '下一题'}
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    );
  }

  if (!drills) {
    return (
      <div className="app-shell app-shell--no-tab subject-page">
        <div className="ios-nav-bar subject-nav">
          <button type="button" className="ios-back-btn" onClick={onBack}><ChevronLeft size={20} /> 言语</button>
          <span className="subject-nav__title">片段阅读</span>
          <button type="button" className="btn btn-icon" onClick={onToggleSound} aria-label={soundEnabled ? '关闭音效' : '开启音效'}>
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
        </div>
        {progress.saved ? <PracticeResumeCard answered={progress.saved.answers.length} total={progress.saved.questions.length} label="片段阅读" onDiscard={progress.clear} warning={progress.warning} onResume={() => {
          const saved = progress.resume();
          if (!saved) return;
          const restored: ReadingFragmentDrill[] = saved.questions.map(question => ({
            id: question.id, questionType: question.prompt, passage: question.materialText ?? '',
            options: question.options!.map(option => option.label) as ReadingFragmentDrill['options'],
            answerIndex: question.options!.findIndex(option => option.label === question.expectedValue || option.id === question.expectedValue),
            analysis: question.explanation, sourceTag: question.formula,
          }));
          const restoredLogs = saved.answers.map((answer, index) => {
            const selected = saved.questions[index].options!.findIndex(option => option.id === answer);
            return { drill: restored[index], pickedIndex: selected, correct: selected === restored[index].answerIndex };
          });
          setDrills(restored); setRoundCount(restored.length); setIdx(saved.cursor); setLogs(restoredLogs);
          setPickedIndex(restoredLogs[saved.cursor]?.pickedIndex ?? null);
          setStreak(0); setDone(false); sessionLoggedRef.current = false; startedAtRef.current = saved.startedAt;
        }} /> : null}
        <section className="card subject-settings" aria-label="片段阅读练习设置">
          <p className="subject-stats">共 {READING_FRAGMENT_DRILLS.length} 题 · 来源随题查看</p>
          <fieldset className="subject-fieldset">
            <legend>选择题量开始练习</legend>
            <div className="subject-options">
              {[5, 10, 20].map((n) => (
                <button key={n} type="button" className="btn btn-tonal btn-pill" onClick={() => startBatch(n)}>
                  刷 {n} 题
                </button>
              ))}
            </div>
          </fieldset>
        </section>

        <section className="card" style={{ padding: 14, borderRadius: 24, display: 'grid', gap: 10 }} aria-label="五大阅读微技 60 题定位专练">
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>
              五大阅读微技 · {READING_V020_MICRO_DRILLS.length} 道核心句定位专练
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
              专治抓不住主旨句与被背景带偏：先识信号词，再三秒定位核心句
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(['全部', ...READING_MICRO_SKILL_GUIDES.map((g) => g.skill)] as const).map((sk) => (
              <button
                key={sk}
                type="button"
                className={`chip ${microSkill === sk ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => setMicroSkill(sk)}
              >
                {sk}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {[5, 10, 12].map((cnt) => (
              <button
                key={cnt}
                type="button"
                className="btn btn-primary btn-pill"
                style={{ fontSize: 12, padding: '7px 14px' }}
                onClick={() => {
                  triggerHaptic('light');
                  setMicroDrills(buildReadingV020Batch(cnt, microSkill));
                  setMicroIdx(0);
                  setMicroPicked(null);
                  setMicroHits(0);
                  setMicroDone(false);
                }}
              >
                练 {cnt} 题微技定位
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // Settlement Screen
  if (done) {
    const right = logs.filter((l) => l.correct).length;
    const acc = Math.round((right / Math.max(1, logs.length)) * 100);
    const wrongLogs = logs.filter((l) => !l.correct);
    return (
      <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
        <div className="ios-nav-bar">
          <button type="button" className="ios-back-btn" onClick={() => setDrills(null)}>
            <ChevronLeft size={21} /> 返回选题
          </button>
          <span style={{ fontWeight: 700, fontSize: 16 }}>片段阅读结算</span>
          <div style={{ width: 54 }} />
        </div>

        <div className="card card-blue anim-pop" style={{ textAlign: 'center', padding: '22px 18px', borderRadius: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
            <XiaoAnMascotFx mood={acc >= 80 ? 'celebrate' : 'encourage'} size="lg" />
          </div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
            {pickXiaoAnSettlementLine(acc)}
          </div>
          <div className="tabular" style={{ fontSize: 42, fontWeight: 700, color: acc >= 80 ? 'var(--good)' : 'var(--accent)', margin: '8px 0 4px', lineHeight: 1.1 }}>
            {acc}%
          </div>
          <div className="tabular" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            答对 {right} / {logs.length} 题
            {wrongLogs.length > 0 ? ` · ${wrongLogs.length} 道错题已带材料记入错题本` : ' · 全对零失误！'}
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18 }}>
            <button type="button" className="btn btn-pill" onClick={onBack}>
              返回言语
            </button>
            <button type="button" className="btn btn-primary btn-pill" onClick={() => startBatch(roundCount)}>
              <RotateCcw size={14} /> 再刷 {roundCount} 题
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Question Screen
  const cur = drills[idx];
  const answered = pickedIndex !== null;
  const isRight = answered && pickedIndex === cur.answerIndex;
  const letters = ['A', 'B', 'C', 'D'];

  return (
    <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={() => setDrills(null)}>
          <ChevronLeft size={21} /> 退出本轮
        </button>
        <span className="tabular" style={{ fontWeight: 700, fontSize: 14 }}>
          {idx + 1} / {drills.length}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {streak >= 2 ? (
            <span className="tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12, fontWeight: 700, color: '#D97706' }}>
              <Flame size={14} /> {streak}
            </span>
          ) : null}
          {feedback.flashCombo >= 2 ? (
            <span className="combo-pill">秒杀×{feedback.flashCombo}</span>
          ) : null}
          <button
            type="button"
            className="chip"
            style={{ fontSize: 11, padding: '4px 9px' }}
            onClick={() => {
              triggerHaptic('light');
              window.dispatchEvent(new CustomEvent('xiaoan:open-scratchpad'));
            }}
            title="开启透明屏幕圈画草稿"
          >
            <PenTool size={11} /> 草稿
          </button>
          <button
            type="button"
            className="errata-trigger-btn"
            onClick={() =>
              setErrataTarget({
                questionId: cur.id,
                moduleTitle: '片段阅读',
                prompt: cur.passage,
              })
            }
            title="报告本题解析或题干问题"
          >
            <Flag size={11} /> 纠错
          </button>
          <button
            type="button"
            className={`chip ${fastFlow ? 'chip--active' : ''}`}
            style={{ fontSize: 11, padding: '4px 10px' }}
            onClick={() => {
              const next = !fastFlow;
              setFastFlow(next);
              try {
                localStorage.setItem('xiaoan_fast_flow_v1', next ? '1' : '0');
              } catch {
                // ignore
              }
            }}
          >
            {fastFlow ? '极速流开' : '极速流'}
          </button>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 34, height: 34, color: soundEnabled ? 'var(--accent)' : 'var(--text-muted)' }}
            onClick={onToggleSound}
          >
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
        </div>
      </div>

      <div className="tablet-game-stage" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="card" style={{ padding: '18px 16px', borderRadius: 24, maxWidth: 720, width: '100%', margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '3px 10px', borderRadius: 999 }}>
              {cur.questionType}
            </span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{cur.sourceTag}</span>
          </div>

          <div style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--text)', whiteSpace: 'pre-line' }}>
            {cur.passage}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
            {cur.options.map((opt, oIdx) => {
              const isSelected = pickedIndex === oIdx;
              const isAnswer = oIdx === cur.answerIndex;
              const isElim = !answered && feedback.eliminatedIds.has(String(oIdx));
              let bg = 'var(--surface)';
              let border = '1px solid var(--border)';
              let fg = 'var(--text)';
              if (answered) {
                if (isAnswer) {
                  bg = 'rgba(52, 199, 89, 0.14)';
                  border = '1px solid rgba(52, 199, 89, 0.5)';
                  fg = 'var(--good)';
                } else if (isSelected) {
                  bg = 'rgba(255, 59, 48, 0.12)';
                  border = '1px solid rgba(255, 59, 48, 0.45)';
                  fg = 'var(--bad)';
                }
              }
              return (
                <div key={oIdx} className="micro-option-row">
                  <button
                    type="button"
                    className={isElim ? 'opt-elim-strike' : undefined}
                    disabled={answered}
                    onClick={() => handlePick(oIdx)}
                    {...feedback.bindOptionSwipe(String(oIdx), answered)}
                    onContextMenu={(e) => {
                      if (!answered) {
                        e.preventDefault();
                        feedback.toggleEliminate(String(oIdx));
                      }
                    }}
                    style={{
                      flex: 1,
                      border,
                      background: bg,
                      color: fg,
                      borderRadius: 14,
                      padding: '11px 13px',
                      textAlign: 'left',
                      fontSize: 13,
                      fontWeight: answered && isAnswer ? 700 : 500,
                      lineHeight: 1.5,
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 8,
                      cursor: answered ? 'default' : 'pointer',
                      opacity: isElim ? 0.44 : 1,
                      textDecoration: isElim ? 'line-through' : undefined,
                    }}
                  >
                    <span style={{ fontWeight: 700, flexShrink: 0 }}>{letters[oIdx]}.</span>
                    <span style={{ flex: 1 }}>{opt}</span>
                    {answered && isAnswer ? <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} /> : null}
                    {answered && isSelected && !isAnswer ? <XCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} /> : null}
                  </button>
                  {!answered ? (
                    <button
                      type="button"
                      className={`opt-elim-btn${isElim ? ' opt-elim-btn--active' : ''}`}
                      aria-label={isElim ? `取消排除 ${letters[oIdx]}` : `排除选项 ${letters[oIdx]}`}
                      aria-pressed={isElim}
                      title={isElim ? '恢复此项' : '左滑或点击排除'}
                      onClick={() => feedback.toggleEliminate(String(oIdx))}
                    >
                      ×
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>

          {answered ? (
            <div className="anim-pop" style={{ marginTop: 14, padding: '12px 14px', borderRadius: 18, background: 'var(--surface-blue)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: isRight ? 'var(--good)' : 'var(--bad)' }}>
                {pickXiaoAnReactionLine(isRight, streak)}
                {!isRight ? ' · 已自动带材料记入错题本' : ''}
              </div>
              <AnswerReview key={cur.id} category="idioms" correct={isRight} explanation={readingFragmentToPracticeQuestion(cur).explanation} onKeep={progress.keep} warning={progress.warning} />
              <ErrataInlineBanner questionId={cur.id} moduleKey="reading_fragment" />
              <OptionAuditCollapse options={cur.options} answerIndex={cur.answerIndex} analysis={cur.analysis} />
              {!isRight && onAddMistakes ? (
                <QuickCauseTagPicker
                  subject="idioms"
                  selected={causeTags[cur.id] ?? ''}
                  onSelect={(tag) => {
                    setCauseTags((prev) => ({ ...prev, [cur.id]: tag }));
                    onAddMistakes([
                      {
                        id: `rf_cause_${cur.id}`,
                        timestamp: Date.now(),
                        category: 'idioms',
                        subType: 'reading_fragment',
                        subTypeLabel: '片段阅读',
                        prompt: cur.passage,
                        userAnswer: cur.options[pickedIndex!] ?? '',
                        expectedAnswer: cur.options[cur.answerIndex] ?? '',
                        formula: cur.questionType,
                        explanation: cur.analysis,
                        mastered: false,
                        causeTag: tag,
                        questionSnapshot: readingFragmentToPracticeQuestion(cur),
                      },
                    ]);
                  }}
                />
              ) : null}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    className={`chip ${uncertainIds.has(cur.id) ? 'chip--active' : ''}`}
                    style={{ fontSize: 11.5, padding: '6px 10px' }}
                    disabled={uncertainIds.has(cur.id)}
                    onClick={() => {
                      triggerHaptic('light');
                      setUncertainIds((prev) => new Set(prev).add(cur.id));
                      onRecordFsrs?.(`reading:${cur.id}`, { correct: false, elapsedSec: 15 });
                      onAddMistakes?.([
                        {
                          id: `unc_${cur.id}`,
                          timestamp: Date.now(),
                          category: 'idioms',
                          subType: 'reading_fragment',
                          subTypeLabel: '片段阅读',
                          prompt: cur.passage,
                          userAnswer: cur.options[pickedIndex!] ?? '',
                          expectedAnswer: cur.options[cur.answerIndex] ?? '',
                          formula: cur.questionType,
                          explanation: cur.analysis,
                          mastered: false,
                          uncertain: true,
                          questionSnapshot: readingFragmentToPracticeQuestion(cur),
                        },
                      ]);
                    }}
                  >
                    {uncertainIds.has(cur.id) ? '已标犹豫' : '? 犹豫(U)'}
                  </button>
                  {onSaveMemoryCard ? (
                    <button
                      type="button"
                      className={`chip ${savedCardIds.has(cur.id) ? 'chip--active' : ''}`}
                      style={{ fontSize: 12, padding: '7px 11px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      disabled={savedCardIds.has(cur.id)}
                      onClick={() => {
                        triggerHaptic('success');
                        setSavedCardIds((prev) => new Set(prev).add(cur.id));
                        onSaveMemoryCard({
                          front: `${cur.questionType}：${cur.passage.slice(0, 110)}`,
                          back: `正解：${cur.options[cur.answerIndex]}｜${cur.analysis.slice(0, 140)}`,
                          tag: '片段阅读',
                          source: cur.sourceTag,
                        });
                      }}
                    >
                      <BookmarkPlus size={14} /> {savedCardIds.has(cur.id) ? '已收进记忆卡' : '收进记忆卡(S)'}
                    </button>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-pill"
                  style={{ padding: '8px 16px', fontSize: 13 }}
                  onClick={handleNext}
                >
                  {idx + 1 >= drills.length ? '查看结算' : '下一题'} <ArrowRight size={14} />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
      <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
    </div>
  );
};
