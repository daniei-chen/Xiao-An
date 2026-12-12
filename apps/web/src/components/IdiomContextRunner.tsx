import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flag,
  Flame,
  PenTool,
  Plus,
  RotateCcw,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  IDIOM_CONTEXT_DRILLS,
  IdiomContextDrill,
  IdiomContextTag,
  IdiomEntry,
  MistakeItem,
  PracticeRecord,
  buildIdiomContextBatch,
  buildRelatedIdiomBatch,
  getMistakeCauseTags,
  MistakeCauseTag,
  getSimilarWordsForDrill,
  getWordCooccurrencePeers,
  idiomDrillToPracticeQuestion,
  lookupWordClarity,
  segmentVerbalXray,
  uid,
} from '@xingce/core';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { QuestionErrataModal, QuestionErrataTarget } from './QuestionErrataModal';
import { getErrataPatchForQuestion } from '../utils/errataPatches';
import { UnifiedFsrsRecorder, useUnifiedDrillFeedback } from '../hooks/useUnifiedDrillFeedback';
import { scrollPageToTop } from '../utils/scroll';
import { playCorrectSound, playRecordBreakSound, playStageChime, playWrongSound } from '../utils/sound';
import { usePracticeDraft } from '../utils/practiceDraft';

const VerbalFrequencyEvidence = lazy(() => import('./VerbalFrequencyEvidence').then((module) => ({ default: module.VerbalFrequencyEvidence })));

interface IdiomContextRunnerProps {
  soundEnabled: boolean;
  customIdioms?: IdiomEntry[];
  initialCount?: number;
  initialTag?: 'all' | IdiomContextTag;
  initialWords?: string[];
  onToggleSound: () => void;
  onQuickAddWord?: (word: string, exampleSentence?: string) => void;
  onSavePracticeRecord: (record: PracticeRecord) => void;
  onAddMistakes?: (mistakes: MistakeItem[]) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onSaveMemoryCard?: (card: { front: string; back: string; tag: string; source?: string }) => void;
  onBack: () => void;
}

interface ContextAnswerLog {
  drill: IdiomContextDrill;
  pickedIndex: number;
  correct: boolean;
}

interface ContextDraft {
  roundId: string;
  tag: 'all' | IdiomContextTag;
  startedAt: number;
  elapsedMs?: number;
  cursor: number;
  items: IdiomContextDrill[];
  answers: number[];
}

function isContextDraft(value: unknown): value is ContextDraft {
  if (!value || typeof value !== 'object') return false;
  const draft = value as ContextDraft;
  if (typeof draft.roundId !== 'string' || !draft.roundId.startsWith('context_')
    || !Number.isFinite(draft.startedAt) || !Number.isInteger(draft.cursor)
    || (draft.elapsedMs !== undefined && (!Number.isFinite(draft.elapsedMs) || draft.elapsedMs < 0))
    || !TAG_OPTIONS.some(option => option.id === draft.tag)
    || !Array.isArray(draft.items) || draft.items.length === 0 || draft.items.length > 20
    || !Array.isArray(draft.answers) || draft.answers.length > draft.items.length
    || !draft.answers.every(answer => Number.isInteger(answer) && answer >= 0 && answer < 4)
    || draft.cursor < 0 || draft.cursor >= draft.items.length
    || (draft.answers.length !== draft.cursor && draft.answers.length !== draft.cursor + 1)
    || new Set(draft.items.map(item => item.id)).size !== draft.items.length) return false;
  return draft.items.every(item => {
    return item && IDIOM_CONTEXT_DRILLS.some(drill => drill.id === item.id)
      && typeof item.sentence === 'string' && typeof item.analysis === 'string'
      && Number.isInteger(item.answerIndex) && item.answerIndex >= 0 && item.answerIndex < 4
      && Array.isArray(item.options) && item.options.length === 4
      && new Set(item.options).size === 4 && item.options.every(option => typeof option === 'string');
  });
}

const TAG_OPTIONS: { id: 'all' | IdiomContextTag; label: string }[] = [
  { id: 'all', label: '全部题目' },
  { id: '考点精练', label: '考点精练' },
  { id: '语境精练', label: '语境精练' },
  { id: '首批精编', label: '首批精编' },
  { id: '公开题卷精选', label: '公开题卷精选' },
  { id: '安徽真题', label: '安徽真题' },
  { id: '双空综合', label: '双空综合' },
  { id: '语境逻辑', label: '语境逻辑' },
  { id: '对象与搭配', label: '对象与搭配' },
  { id: '感情色彩', label: '感情色彩' },
  { id: '高频词辨析', label: '高频词辨析' },
  { id: '十年高频专项', label: '十年高频专项' },
];
const RESULT_PAGE_SIZE = 5;

function renderSentenceWithBlanks(
  sentence: string,
  filledText?: string,
  xrayEnabled = false,
  clues: string[] = []
) {
  const filledTokens = filledText?.trim().split(/\s+/) ?? [];
  if (xrayEnabled) {
    let blankIdx = 0;
    return segmentVerbalXray(sentence, clues).map((seg, idx) => {
      if (seg.type === 'blank') {
        const val = filledTokens[blankIdx++] ?? '　　';
        return <span key={idx} className="context-blank">{val}</span>;
      }
      if (seg.type === 'clue') {
        return (
          <mark
            key={idx}
            style={{
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              padding: '0 3px',
              borderRadius: 6,
              fontWeight: 700,
            }}
          >
            {seg.text}
          </mark>
        );
      }
      if (seg.type === 'signal') {
        return (
          <strong key={idx} style={{ color: '#D97706', textDecoration: 'underline' }}>
            {seg.text}
          </strong>
        );
      }
      return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
    });
  }
  const parts = sentence.split('______');
  return parts.map((part, index) => (
    <React.Fragment key={index}>
      {part}
      {index < parts.length - 1 ? (
        <span className="context-blank">{filledTokens[index] ?? '　　'}</span>
      ) : null}
    </React.Fragment>
  ));
}

export const IdiomContextRunner: React.FC<IdiomContextRunnerProps> = ({
  soundEnabled,
  customIdioms = [],
  initialCount = 10,
  initialTag = 'all',
  initialWords,
  onToggleSound,
  onQuickAddWord,
  onSavePracticeRecord,
  onAddMistakes,
  onRecordFsrs,
  onSaveMemoryCard,
  onBack,
}) => {
  const feedback = useUnifiedDrillFeedback(onRecordFsrs);
  const [phase, setPhase] = useState<'setup' | 'practice' | 'summary'>('setup');
  const [tag, setTag] = useState<'all' | IdiomContextTag>(initialTag);
  const [count, setCount] = useState(initialCount);
  const [drills, setDrills] = useState<IdiomContextDrill[]>([]);
  const [cursor, setCursor] = useState(0);
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [logs, setLogs] = useState<ContextAnswerLog[]>([]);
  const [sourceExpanded, setSourceExpanded] = useState(false);
  const [showAllResults, setShowAllResults] = useState(false);
  const [resultPage, setResultPage] = useState(0);
  const [expandedResult, setExpandedResult] = useState<string | null>(null);
  const [causeTag, setCauseTag] = useState<MistakeCauseTag | undefined>();
  const [keptUncertain, setKeptUncertain] = useState(false);
  const [xrayOn, setXrayOn] = useState(false);
  const [savedCardIds, setSavedCardIds] = useState<Set<string>>(() => new Set());
  const [errataTarget, setErrataTarget] = useState<QuestionErrataTarget | null>(null);
  const [fastFlow, setFastFlow] = useState<boolean>(() => {
    try {
      return localStorage.getItem('xiaoan_fast_flow_v1') === '1';
    } catch {
      return false;
    }
  });
  const fastTimerRef = useRef<number | null>(null);
  const draft = usePracticeDraft<ContextDraft>('logic-fill', isContextDraft);
  const roundIdRef = useRef(uid('context'));
  const startedAtRef = useRef(0);
  const logsRef = useRef<ContextAnswerLog[]>([]);
  const pickedIndexRef = useRef<number | null>(null);
  const advancingRef = useRef(false);

  const current = drills[cursor] ?? null;
  const availableCount = IDIOM_CONTEXT_DRILLS.filter(drill => (tag === 'all' || drill.tag === tag)
    && (!initialWords?.length || drill.options.some(option => option.split(/\s+/).some(word => initialWords.includes(word))))).length;
  const similarBundle = useMemo(
    () => current ? getSimilarWordsForDrill(current, customIdioms) : { comparisons: [], addableWords: [] },
    [current, customIdioms]
  );

  const saveRound = () => {
    const answeredLogs = logsRef.current;
    if (answeredLogs.length === 0) return;
    const label = tag === 'all' ? '综合语境' : tag;
    const partial = answeredLogs.length < drills.length;
    onSavePracticeRecord({
      id: roundIdRef.current,
      timestamp: Date.now(),
      category: 'idioms',
      subType: 'idiom_context',
      subTypeLabel: `逻辑填空 · ${label}${partial ? ' · 部分完成' : ''}`,
      totalCount: answeredLogs.length,
      correctCount: answeredLogs.filter((log) => log.correct).length,
      durationMs: Math.max(1000, Date.now() - startedAtRef.current),
      evaluationKind: 'objective',
    });
  };

  const persistRound = (nextLogs = logsRef.current, nextCursor = cursor) => {
    draft.save({ roundId: roundIdRef.current, startedAt: startedAtRef.current, tag,
      elapsedMs: Math.max(0, Date.now() - startedAtRef.current),
      cursor: nextCursor, items: drills,
      answers: nextLogs.map(log => log.pickedIndex) });
  };

  // Android WebView 在切后台时可能直接暂停页面，补一次同步存档，确保最后一道
  // 已答题和当前题序在锁屏、切应用或系统回收后仍能恢复。
  useEffect(() => {
    if (phase !== 'practice' || drills.length === 0) return;
    const persistLatest = () => {
      if (logsRef.current.length === 0) return;
      draft.save({
        roundId: roundIdRef.current,
        startedAt: startedAtRef.current,
        tag,
        elapsedMs: Math.max(0, Date.now() - startedAtRef.current),
        cursor,
        items: drills,
        answers: logsRef.current.map(log => log.pickedIndex),
      });
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') persistLatest();
    };
    window.addEventListener('pagehide', persistLatest);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', persistLatest);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [phase, drills, cursor, tag]);

  const saveQuestion = (drill: IdiomContextDrill, optionIndex: number, uncertain = false, selectedCause?: MistakeCauseTag) => {
    const snapshot = idiomDrillToPracticeQuestion(drill);
    onAddMistakes?.([{
      id: `${roundIdRef.current}:${drill.id}`,
      timestamp: Date.now(), category: 'idioms', subType: 'idiom_context',
      subTypeLabel: `逻辑填空·${drill.tag}`, prompt: drill.sentence,
      userAnswer: drill.options[optionIndex], expectedAnswer: drill.options[drill.answerIndex],
      formula: drill.keyPoint, explanation: snapshot.explanation, mastered: false,
      questionSnapshot: snapshot, uncertain, causeTag: selectedCause,
    }]);
  };

  const resumeRound = () => {
    const saved = draft.saved;
    if (!saved) return;
    const restored = saved.items;
    const restoredLogs = saved.answers.map((pickedIndex, index) => ({ drill: restored[index], pickedIndex, correct: pickedIndex === restored[index].answerIndex }));
    roundIdRef.current = saved.roundId;
    startedAtRef.current = Date.now() - (saved.elapsedMs ?? 0);
    logsRef.current = restoredLogs;
    setTag(saved.tag); setCount(restored.length); setDrills(restored);
    setCursor(saved.cursor); setLogs(restoredLogs);
    const selected = saved.answers[saved.cursor] ?? null;
    pickedIndexRef.current = selected;
    setPickedIndex(selected);
    setKeptUncertain(false); setCauseTag(undefined);
    let currentStreak = 0;
    let longestStreak = 0;
    restoredLogs.forEach(log => { currentStreak = log.correct ? currentStreak + 1 : 0; longestStreak = Math.max(longestStreak, currentStreak); });
    setStreak(currentStreak); setBestStreak(longestStreak);
    restoredLogs.filter(log => !log.correct).forEach(log => saveQuestion(log.drill, log.pickedIndex));
    if (restoredLogs.length) onSavePracticeRecord({
      id: saved.roundId, timestamp: Date.now(), category: 'idioms', subType: 'idiom_context',
      subTypeLabel: `逻辑填空 · ${saved.tag === 'all' ? '综合语境' : saved.tag}${restoredLogs.length < restored.length ? ' · 部分完成' : ''}`,
      totalCount: restoredLogs.length, correctCount: restoredLogs.filter(log => log.correct).length,
      durationMs: Math.max(1000, Date.now() - startedAtRef.current), evaluationKind: 'objective',
    });
    setPhase('practice');
    scrollPageToTop(false);
  };

  const clearFastTimer = () => {
    if (fastTimerRef.current !== null) {
      window.clearTimeout(fastTimerRef.current);
      fastTimerRef.current = null;
    }
  };

  useEffect(() => () => clearFastTimer(), []);

  const returnToSetup = () => {
    clearFastTimer();
    saveRound();
    setPhase('setup');
    scrollPageToTop(false);
  };

  useEffect(() => {
    return registerBackHandler(() => {
      if (phase === 'setup') onBack();
      else returnToSetup();
      return true;
    });
  });

  useEffect(() => {
    advancingRef.current = false;
    feedback.resetForQuestion();
  }, [cursor, phase]);

  const startBatch = (nextTag = tag, nextCount = count, customList?: IdiomContextDrill[]) => {
    triggerHaptic('light');
    const pool = initialWords?.length ? buildIdiomContextBatch(nextTag, IDIOM_CONTEXT_DRILLS.length)
      .filter(drill => drill.options.some(option => option.split(/\s+/).some(word => initialWords.includes(word)))) : null;
    const nextDrills = customList ?? (pool ? pool.slice(0, nextCount) : buildIdiomContextBatch(nextTag, nextCount));
    if (nextDrills.length === 0) return;
    roundIdRef.current = uid('context');
    setTag(nextTag);
    setCount(nextCount);
    setDrills(nextDrills);
    setCursor(0);
    setPickedIndex(null);
    setStreak(0);
    setBestStreak(0);
    setLogs([]);
    setSourceExpanded(false);
    setShowAllResults(false);
    setResultPage(0);
    setExpandedResult(null);
    setCauseTag(undefined); setKeptUncertain(false);
    startedAtRef.current = Date.now();
    logsRef.current = [];
    pickedIndexRef.current = null;
    advancingRef.current = false;
    draft.save({ roundId: roundIdRef.current, tag: nextTag, startedAt: startedAtRef.current,
      elapsedMs: 0,
      cursor: 0, items: nextDrills, answers: [] });
    setPhase('practice');
    scrollPageToTop(false);
  };

  const handlePick = (optionIndex: number) => {
    if (!current || phase !== 'practice' || pickedIndexRef.current !== null) return;
    if (feedback.shouldSuppressClickAfterSwipe()) return;
    pickedIndexRef.current = optionIndex;
    setPickedIndex(optionIndex);
    const correct = optionIndex === current.answerIndex;
    feedback.commitOutcome(`context:${current.id}`, correct);
    const nextStreak = correct ? streak + 1 : 0;
    setStreak(nextStreak);
    setBestStreak((previous) => Math.max(previous, nextStreak));
    const nextLogs = [...logsRef.current, { drill: current, pickedIndex: optionIndex, correct }];
    logsRef.current = nextLogs;
    setLogs(nextLogs);

    if (correct) {
      playCorrectSound(soundEnabled, nextStreak);
      triggerHaptic('success');
    } else {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
      saveQuestion(current, optionIndex);
    }
    persistRound(nextLogs);
    saveRound();
    if (correct && fastFlow) {
      clearFastTimer();
      fastTimerRef.current = window.setTimeout(() => {
        handleNext();
      }, 450);
    }
  };

  const handleNext = () => {
    clearFastTimer();
    if (pickedIndexRef.current === null || advancingRef.current) return;
    advancingRef.current = true;
    if (cursor + 1 >= drills.length) {
      saveRound();
      const rightCount = logsRef.current.filter((log) => log.correct).length;
      setShowAllResults(rightCount === logsRef.current.length);
      if (rightCount / logsRef.current.length >= 0.85) playRecordBreakSound(soundEnabled);
      else playStageChime(soundEnabled);
      setPhase('summary');
      draft.clear();
    } else {
      setCursor((previous) => previous + 1);
      setPickedIndex(null);
      pickedIndexRef.current = null;
      setCauseTag(undefined); setKeptUncertain(false);
      persistRound(logsRef.current, cursor + 1);
      setSourceExpanded(false);
    }
    scrollPageToTop(false);
  };

  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandlerRef.current = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (phase !== 'practice' || !current) return;
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
    if (document.querySelector('.modal-backdrop')) return;
    const choiceMap: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, A: 0, B: 1, C: 2, D: 3 };
    const upper = e.key.toUpperCase();
    const mapped = choiceMap[upper];
    if (mapped !== undefined && pickedIndexRef.current === null && mapped < current.options.length) {
      e.preventDefault();
      handlePick(mapped);
    } else if (upper === 'U' && pickedIndexRef.current !== null && !keptUncertain) {
      e.preventDefault();
      triggerHaptic('light');
      saveQuestion(current, pickedIndexRef.current, true);
      setKeptUncertain(true);
    } else if (upper === 'S' && pickedIndexRef.current !== null && onSaveMemoryCard && !savedCardIds.has(current.id)) {
      e.preventDefault();
      triggerHaptic('success');
      setSavedCardIds((prev) => new Set(prev).add(current.id));
      onSaveMemoryCard({
        front: current.sentence.slice(0, 140),
        back: `正解：${current.options[current.answerIndex]}｜${current.keyPoint}`,
        tag: '逻辑填空',
        source: current.tag,
      });
    } else if ((e.key === 'Enter' || e.key === ' ') && pickedIndexRef.current !== null) {
      e.preventDefault();
      handleNext();
    }
  };

  useEffect(() => {
    const listener = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  if (phase === 'setup') {
    return (
      <div className="app-shell app-shell--no-tab subject-page context-runner">
        <div className="ios-nav-bar subject-nav">
          <button type="button" className="ios-back-btn" onClick={onBack}><ChevronLeft size={20} /> 言语</button>
          <span className="subject-nav__title">逻辑填空</span>
          <button type="button" className="btn btn-icon" onClick={onToggleSound} aria-label={soundEnabled ? '关闭音效' : '开启音效'}>
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
        </div>
        <section className="card subject-settings" aria-label="逻辑填空练习设置">
          {draft.saved ? <div className="subject-options">
            <button type="button" className="btn btn-primary btn-pill" onClick={resumeRound}>继续上轮 · 已答 {draft.saved.answers.length}/{draft.saved.items.length}</button>
            <button type="button" className="btn btn-tonal btn-pill" onClick={draft.clear}>结束上轮</button>
          </div> : null}
          {initialWords?.length ? <p className="subject-stats">关联词语 {initialWords.join('、')}</p> : null}
          {draft.warning ? <p role="alert">{draft.warning}</p> : null}
          <label className="subject-filter">
            练习范围
            <select className="input-field" value={tag} onChange={(event) => setTag(event.target.value as 'all' | IdiomContextTag)}>
              {TAG_OPTIONS.map((option) => {
                const total = option.id === 'all' ? IDIOM_CONTEXT_DRILLS.length : IDIOM_CONTEXT_DRILLS.filter((drill) => drill.tag === option.id).length;
                return <option key={option.id} value={option.id}>{option.label} · {total} 题</option>;
              })}
            </select>
          </label>
          <fieldset className="subject-fieldset">
            <legend>每轮题量</legend>
            <div className="subject-options">
              {[5, 10, 15, 20].map((size) => (
                <button key={size} type="button" className={`chip ${count === size ? 'active' : ''}`} aria-pressed={count === size} onClick={() => setCount(size)}>{size} 题</button>
              ))}
            </div>
          </fieldset>
          <button type="button" className="btn btn-primary btn-pill" disabled={availableCount === 0} onClick={() => startBatch()}>开始 {Math.min(count, availableCount)} 题 <ArrowRight size={16} /></button>
          <p className="subject-stats">错题即时保存，返回选题时记录本轮已答题目。</p>
        </section>
      </div>
    );
  }

  if (phase === 'summary') {
    const rightCount = logs.filter((log) => log.correct).length;
    const wrongLogs = logs.filter((log) => !log.correct);
    const accuracy = Math.round(rightCount / Math.max(1, logs.length) * 100);
    const resultLogs = showAllResults ? logs : wrongLogs;
    const pageCount = Math.max(1, Math.ceil(resultLogs.length / RESULT_PAGE_SIZE));
    const currentPage = Math.min(resultPage, pageCount - 1);

    return (
      <div className="app-shell app-shell--no-tab subject-page context-runner">
        <div className="ios-nav-bar subject-nav">
          <button type="button" className="ios-back-btn" onClick={returnToSetup}><ChevronLeft size={20} /> 选题</button>
          <span className="subject-nav__title">本轮结果</span>
          <span />
        </div>
        <section className="card context-summary" aria-label="本轮成绩">
          <strong className="context-score tabular">{accuracy}%</strong>
          <p className="subject-stats">答对 {rightCount} / {logs.length} 题 · 最长连对 {bestStreak} 题</p>
          <div className="subject-options">
            {wrongLogs.length > 0 ? (
              <button type="button" className="btn btn-tonal btn-pill" onClick={() => {
                const ids = new Set(wrongLogs.map((log) => log.drill.id));
                const retry = buildIdiomContextBatch('all', IDIOM_CONTEXT_DRILLS.length).filter((drill) => ids.has(drill.id));
                startBatch(tag, retry.length, retry);
              }}>重练 {wrongLogs.length} 道错题</button>
            ) : null}
            {wrongLogs.length > 0 ? <button type="button" className="btn btn-tonal btn-pill" onClick={() => {
              const related = buildRelatedIdiomBatch(wrongLogs.map(log => log.drill.id), 5, drills.map(drill => drill.id));
              if (related.length) startBatch('all', related.length, related);
            }}>同考点补练 5 题</button> : null}
            <button type="button" className="btn btn-primary btn-pill" onClick={() => startBatch()}><RotateCcw size={14} /> 再练一组</button>
          </div>
        </section>
        <div className="subject-options" role="group" aria-label="本轮复盘范围">
          <button type="button" className={`chip ${!showAllResults ? 'active' : ''}`} aria-pressed={!showAllResults} onClick={() => { setShowAllResults(false); setResultPage(0); setExpandedResult(null); }}>错题 {wrongLogs.length}</button>
          <button type="button" className={`chip ${showAllResults ? 'active' : ''}`} aria-pressed={showAllResults} onClick={() => { setShowAllResults(true); setResultPage(0); setExpandedResult(null); }}>全部 {logs.length}</button>
        </div>
        {resultLogs.length === 0 ? <p className="subject-stats">本轮没有错题。</p> : null}
        {resultLogs.slice(currentPage * RESULT_PAGE_SIZE, (currentPage + 1) * RESULT_PAGE_SIZE).map((log) => {
          const expanded = expandedResult === log.drill.id;
          return (
            <article key={log.drill.id} className="card context-review-row">
              <button type="button" className="subject-group-toggle" aria-expanded={expanded} onClick={() => setExpandedResult(expanded ? null : log.drill.id)}>
                <span className="context-review-preview">{log.drill.sentence}</span>
                {log.correct ? <CheckCircle2 size={18} color="var(--good)" /> : <XCircle size={18} color="var(--bad)" />}
                <ChevronRight size={16} style={{ transform: expanded ? 'rotate(90deg)' : undefined }} />
              </button>
              {expanded ? (
                <div className="context-detail-body">
                  <p className="subject-answer">正确答案 {log.drill.options[log.drill.answerIndex]}</p>
                  {!log.correct ? <p>你的选择 {log.drill.options[log.pickedIndex]}</p> : null}
                  <p className="subject-explanation">{log.drill.analysis}</p>
                </div>
              ) : null}
            </article>
          );
        })}
        {pageCount > 1 ? (
          <nav className="subject-pagination" aria-label="本轮复盘分页">
            <button type="button" className="btn btn-tonal btn-pill" disabled={currentPage === 0} onClick={() => { setResultPage(currentPage - 1); setExpandedResult(null); scrollPageToTop(false); }}>上一页</button>
            <span>{currentPage + 1} / {pageCount} · {resultLogs.length} 题</span>
            <button type="button" className="btn btn-tonal btn-pill" disabled={currentPage + 1 >= pageCount} onClick={() => { setResultPage(currentPage + 1); setExpandedResult(null); scrollPageToTop(false); }}>下一页</button>
          </nav>
        ) : null}
      </div>
    );
  }

  if (!current) return null;
  const answered = pickedIndex !== null;
  const correct = pickedIndex === current.answerIndex;

  return (
    <div className="app-shell app-shell--no-tab subject-page context-runner">
      <div className="ios-nav-bar subject-nav">
        <button type="button" className="ios-back-btn" onClick={returnToSetup}><ChevronLeft size={20} /> 选题</button>
        <span className="subject-nav__title">逻辑填空</span>
        <button type="button" className="btn btn-icon" onClick={onToggleSound} aria-label={soundEnabled ? '关闭音效' : '开启音效'}>
          {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
      </div>
      <div className="context-progress subject-stats tabular" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <span>{cursor + 1} / {drills.length} · {current.tag}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {streak >= 2 ? <span className="context-streak"><Flame size={14} /> 连对 {streak}</span> : null}
          {feedback.flashCombo >= 2 ? <span className="combo-pill">秒杀×{feedback.flashCombo}</span> : null}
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
                questionId: current.id,
                moduleTitle: '逻辑填空',
                prompt: current.sentence,
              })
            }
            title="报告本题解析或答案问题"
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
            className={`chip ${xrayOn ? 'chip--active' : ''}`}
            style={{ fontSize: 11, padding: '4px 10px' }}
            onClick={() => setXrayOn((v) => !v)}
          >
            {xrayOn ? 'X-Ray 线索开' : 'X-Ray 线索'}
          </button>
        </div>
      </div>
      <section className="card context-question" aria-label="题干">
        <p className="subject-stats">填入横线处最恰当的一项</p>
        <p className="context-sentence">
          {renderSentenceWithBlanks(
            current.sentence,
            answered ? current.options[current.answerIndex] : undefined,
            xrayOn,
            current.contextClues ?? []
          )}
        </p>
        {current.sourceTag ? <p className="subject-stats">{current.sourceTag}</p> : null}
      </section>
      <div className="context-options" role="group" aria-label="选项">
        {current.options.map((option, index) => {
          const selected = pickedIndex === index;
          const right = answered && index === current.answerIndex;
          const wrong = answered && selected && !right;
          const isElim = !answered && feedback.eliminatedIds.has(String(index));
          return (
            <div key={`${current.id}-${index}`} className="micro-option-row">
              <button
                type="button"
                className={`btn context-option ${right ? 'context-option--right' : ''} ${wrong ? 'context-option--wrong' : ''} ${isElim ? 'context-option--eliminated opt-elim-strike' : ''}`}
                disabled={answered}
                onClick={() => handlePick(index)}
                {...feedback.bindOptionSwipe(String(index), answered)}
                onContextMenu={(e) => {
                  if (!answered) {
                    e.preventDefault();
                    feedback.toggleEliminate(String(index));
                  }
                }}
              >
                <span className="context-option__letter">{String.fromCharCode(65 + index)}</span>
                <span className="opt-label-text">{option}</span>
                {right ? <CheckCircle2 size={18} aria-label="正确答案" /> : null}
                {wrong ? <XCircle size={18} aria-label="你的选择" /> : null}
              </button>
              {!answered ? (
                <button
                  type="button"
                  className={`opt-elim-btn${isElim ? ' opt-elim-btn--active' : ''}`}
                  aria-label={isElim ? `取消排除 ${String.fromCharCode(65 + index)}` : `排除选项 ${String.fromCharCode(65 + index)}`}
                  aria-pressed={isElim}
                  title={isElim ? '恢复此项' : '左滑或点击排除'}
                  onClick={() => feedback.toggleEliminate(String(index))}
                >
                  ×
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
      {answered ? (
        <section key={current.id} className="card context-feedback" aria-label="作答反馈">
          <p className={`context-feedback__result ${correct ? 'context-feedback__result--right' : 'context-feedback__result--wrong'}`} role="status">
            {correct ? '回答正确' : `正确答案 ${String.fromCharCode(65 + current.answerIndex)} · ${current.options[current.answerIndex]}`}
          </p>
          <p className="context-key-point">{current.keyPoint}</p>
          {draft.warning ? <p role="alert">{draft.warning}</p> : null}
          {correct ? <button type="button" className={`chip ${keptUncertain ? 'active' : ''}`} disabled={keptUncertain} onClick={() => {
            saveQuestion(current, pickedIndex, true); setKeptUncertain(true);
          }}>{keptUncertain ? '已加入待巩固' : '答对但不确定，稍后再练'}</button> : <details className="context-details">
            <summary>标记错因</summary>
            <div className="subject-options">{getMistakeCauseTags('idioms').map(cause => <button type="button" key={cause} className={`chip ${causeTag === cause ? 'active' : ''}`} onClick={() => { setCauseTag(cause); saveQuestion(current, pickedIndex, false, cause); }}>{cause}</button>)}</div>
          </details>}
          {!correct && current.optionAudit?.[pickedIndex] ? <p className="subject-stats">所选项的问题 · {current.optionAudit[pickedIndex]}</p> : null}
          <details className="context-details">
            <summary>{current.optionAudit ? '逐项解析' : '题目解析'} <span>{current.optionAudit ? '4 项判据' : '完整解析'}</span></summary>
            <div className="context-detail-body">
              {current.contextClues?.length ? <div>
                <strong>语境线索</strong>
                {current.contextClues.map((clue) => <p key={clue}>{clue}</p>)}
              </div> : null}
              {current.optionAudit ? current.options.map((option, index) => (
                <div key={option}>
                  <strong>{String.fromCharCode(65 + index)} · {option}{index === current.answerIndex ? ' · 正确项' : ''}{index === pickedIndex ? ' · 你的选择' : ''}</strong>
                  <p>{current.optionAudit![index]}</p>
                </div>
              )) : <p>{current.analysis}</p>}
              <details className="context-details">
                <summary>词义与搭配</summary>
                <div className="context-detail-body">
                  {Array.from(new Set(current.options.flatMap((option) => option.split(/[\s、/／]+/))))
                    .map((word) => lookupWordClarity(word, customIdioms))
                    .filter((info): info is NonNullable<typeof info> => Boolean(info))
                    .map((info) => <div key={info.word}>
                      <p><strong>{info.word}</strong> · {info.explanation}</p>
                      {info.collocation ? <p>常见搭配 · {info.collocation}</p> : null}
                    </div>)}
                </div>
              </details>
            </div>
          </details>
          {similarBundle.comparisons.length > 0 ? (
            <details className="context-details">
              <summary>易混词辨析 <span>{similarBundle.comparisons.length} 词</span></summary>
              <div className="context-detail-body">
                {similarBundle.comparisons.map((word, index) => (
                  <div key={word.word}>
                    <strong>{word.word}</strong>
                    <p>{word.meaning}</p>
                    {word.diff && similarBundle.comparisons.findIndex((other) => other.diff === word.diff) === index ? <p className="context-key-point">{word.diff}</p> : null}
                  </div>
                ))}
                {onQuickAddWord && similarBundle.addableWords.length > 0 ? (
                  <div className="subject-options">
                    {similarBundle.addableWords.map((word) => <button key={word} type="button" className="btn btn-tonal btn-pill" onClick={() => onQuickAddWord(word, current.sentence)}><Plus size={14} /> 补录「{word}」</button>)}
                  </div>
                ) : null}
                {(() => {
                  const ansWord = current.options[current.answerIndex].split(/[\s、/／]+/)[0];
                  const peers = ansWord ? getWordCooccurrencePeers(ansWord, 4) : [];
                  return peers.length > 0 ? (
                    <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      十年考频共现强干扰词：{peers.map((p) => `${p.word}(${p.count}次)`).join(' · ')}
                    </p>
                  ) : null;
                })()}
              </div>
            </details>
          ) : null}
          <details className="context-details" onToggle={(event) => setSourceExpanded(event.currentTarget.open)}>
            <summary>来源与复核</summary>
            {sourceExpanded ? <div className="context-detail-body">
              <p>{current.sourceRef?.label ?? current.sourceTag ?? '小岸整理练习'}</p>
              {current.sourceRef?.pages ? <p>{current.sourceRef.pages}</p> : null}
              {current.sourceRef?.location ? <p>{current.sourceRef.location}</p> : null}
              {current.sourceRef?.url ? <a href={current.sourceRef.url} target="_blank" rel="noreferrer">查看原始来源</a> : null}
              {current.sourceRef?.note ? <p>{current.sourceRef.note}</p> : null}
              {current.review ? <p>复核日期 {current.review.checkedAt} · {current.review.revision}</p> : null}
              {!current.review ? <p>尚未附本轮复核记录。</p> : null}
              {current.review?.note ? <p>{current.review.note}</p> : null}
              {current.evidenceWords ? <Suspense fallback={<p>正在打开选词依据…</p>}><VerbalFrequencyEvidence words={current.evidenceWords} /></Suspense> : null}
            </div> : null}
          </details>
          {(() => {
            const patch = getErrataPatchForQuestion(current.id);
            if (!patch) return null;
            return (
              <div className="v090-patch-box">
                <div className="v090-patch-tag">勘误热修补充</div>
                <div>{patch.correctionNote}</div>
                {patch.verifiedSource ? (
                  <div style={{ marginTop: 3, fontSize: 11, color: 'var(--text-muted)' }}>依据：{patch.verifiedSource}</div>
                ) : null}
              </div>
            );
          })()}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {onSaveMemoryCard ? (
              <button
                type="button"
                className={`chip ${savedCardIds.has(current.id) ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '8px 12px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                disabled={savedCardIds.has(current.id)}
                onClick={() => {
                  triggerHaptic('success');
                  setSavedCardIds((prev) => new Set(prev).add(current.id));
                  onSaveMemoryCard({
                    front: current.sentence.slice(0, 140),
                    back: `正解：${current.options[current.answerIndex]}｜${current.keyPoint}`,
                    tag: '逻辑填空',
                    source: current.tag,
                  });
                }}
              >
                <BookmarkPlus size={14} /> {savedCardIds.has(current.id) ? '已收进记忆卡' : '收进记忆卡'}
              </button>
            ) : null}
            <button type="button" className="btn btn-primary btn-pill context-next" onClick={handleNext}>{cursor + 1 >= drills.length ? '查看本轮结果' : '下一题'} <ArrowRight size={16} /></button>
          </div>
        </section>
      ) : null}
      <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
    </div>
  );
};
