import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Flame,
  Layers,
  Lightbulb,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import {
  CONFUSABLE_WORD_PAIRS,
  IDIOM_CONTEXT_DRILLS,
  IDIOM_GROUPS,
  IdiomEntry,
  IdiomContextTag,
  IdiomMemoryState,
  IdiomQuizQuestion,
  IdiomReviewOutcome,
  MistakeItem,
  PracticeQuestion,
  PracticeRecord,
  READING_FRAGMENT_DRILLS,
  StudyQueueScope,
  VERBAL_SENTENCE_DRILLS,
  VerbalSentenceKind,
  buildConfusableQuizBatch,
  buildIdiomStudyQueue,
  buildVerbalSentenceBatch,
  computeIdiomSummary,
  evaluatePace,
  findDuplicateIdiom,
  generateIdiomQuizQuestion,
  getAllIdioms,
  getIdiomsByGroup,
  getSiblingIdioms,
  gradeAnswer,
  isIdiomDue,
  isIdiomWeak,
  normalizeIdiomProgress,
  uid,
} from '@xingce/core';
import { IdiomContextRunner } from '../components/IdiomContextRunner';
import { ReadingFragmentRunner } from '../components/ReadingFragmentRunner';
import { XiaoAnMascotFx, pickXiaoAnSettlementLine } from '../components/XiaoAnMascotFx';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { scrollPageToTop } from '../utils/scroll';
import {
  playCorrectSound,
  playRecordBreakSound,
  playSlashSound,
  playStageChime,
  playTilePopSound,
  playWrongSound,
} from '../utils/sound';
import { ShatterBurst } from './cognitive/CognitiveFx';

const VerbalCorpusPage = lazy(() => import('./VerbalCorpusPage').then((module) => ({ default: module.VerbalCorpusPage })));
const ContentAuditPage = lazy(() => import('./ContentAuditPage').then((module) => ({ default: module.ContentAuditPage })));

interface IdiomStudyPageProps {
  progress: Record<string, IdiomMemoryState>;
  customIdioms: IdiomEntry[];
  xp: number;
  bestStreak: number;
  soundEnabled: boolean;
  initialMode?: 'hub' | 'quiz' | 'cards' | 'context' | 'reading' | 'confusable' | 'library';
  initialRoundSize?: number;
  initialScope?: StudyQueueScope;
  initialWordId?: string;
  initialConfusableQuery?: string;
  initialContextWords?: string[];
  onToggleSound: () => void;
  onRecordOutcome: (
    idiomId: string,
    outcome: IdiomReviewOutcome,
    sessionStreak: number,
    sourceMode?: 'quiz' | 'cards'
  ) => { nextState: IdiomMemoryState; xpDelta: number; shouldRequeue: boolean };
  onAddCustomIdiom: (input: {
    word: string;
    explanation: string;
    collocation?: string;
    distinction?: string;
    exampleSentence?: string;
    tone?: '褒义' | '贬义' | '中性';
  }) => IdiomEntry;
  onDeleteCustomIdiom: (id: string) => void;
  onReviveIdiom: (idiomId: string) => void;
  onSavePracticeRecord: (record: PracticeRecord) => void;
  onAddMistakes?: (mistakes: MistakeItem[]) => void;
  onBack: () => void;
}

interface SessionItem {
  idiom: IdiomEntry;
  isRequeued: boolean;
}

interface SessionSummaryRow {
  idiom: IdiomEntry;
  firstTryCorrect: boolean;
  requeuedCount: number;
  finalOutcome: IdiomReviewOutcome;
  nextLabel: string;
}

function formatNextReviewLabel(state: IdiomMemoryState, nowMs = Date.now()): string {
  if (state.slashed) return '已斩熟词';
  const diffH = Math.max(0, (state.nextReviewAt - nowMs) / 3600_000);
  if (diffH < 1) return '10分钟后巩固';
  if (diffH < 24) return `${Math.round(diffH)}小时后复习`;
  return `${Math.round(diffH / 24)}天后复习`;
}

function renderMasteryStars(level: number, slashed?: boolean): string {
  if (slashed) return '★★★★★';
  const lv = Math.max(0, Math.min(5, level));
  return '★'.repeat(lv) + '☆'.repeat(5 - lv);
}

function toneColors(tone?: '褒义' | '贬义' | '中性'): { bg: string; fg: string } {
  if (tone === '褒义') return { bg: 'rgba(52, 199, 89, 0.14)', fg: 'var(--good)' };
  if (tone === '贬义') return { bg: 'rgba(255, 59, 48, 0.13)', fg: 'var(--bad)' };
  return { bg: 'var(--accent-soft)', fg: 'var(--accent)' };
}

export const IdiomStudyPage: React.FC<IdiomStudyPageProps> = ({
  progress: rawProgress,
  customIdioms,
  xp,
  bestStreak,
  soundEnabled,
  initialMode = 'hub',
  initialRoundSize,
  initialScope,
  initialWordId,
  initialConfusableQuery,
  initialContextWords,
  onToggleSound,
  onRecordOutcome,
  onAddCustomIdiom,
  onDeleteCustomIdiom,
  onReviveIdiom,
  onSavePracticeRecord,
  onAddMistakes,
  onBack,
}) => {
  const [view, setView] = useState<'hub' | 'memory' | 'library' | 'quiz' | 'cards' | 'context' | 'reading' | 'confusable' | 'sentence' | 'summary' | 'corpus' | 'audit'>(
    initialMode === 'context' || initialMode === 'reading' || initialMode === 'confusable' || initialMode === 'library' ? initialMode : 'hub'
  );
  const [confusableQuery, setConfusableQuery] = useState(initialConfusableQuery ?? '');
  const [confusablePage, setConfusablePage] = useState(0);
  const [contextInitialTag, setContextInitialTag] = useState<'all' | IdiomContextTag>('all');
  const [contextInitialWords, setContextInitialWords] = useState<string[] | undefined>(initialContextWords);
  const contextOriginRef = useRef<'hub' | 'library' | 'confusable'>('hub');
  const [revealedConfusable, setRevealedConfusable] = useState<Set<string>>(() => new Set());
  const [verbalChoiceQs, setVerbalChoiceQs] = useState<PracticeQuestion[] | null>(null);
  const [verbalChoiceIdx, setVerbalChoiceIdx] = useState(0);
  const [verbalChoicePicked, setVerbalChoicePicked] = useState<string | null>(null);
  const [verbalChoiceRight, setVerbalChoiceRight] = useState(0);
  const [verbalChoiceMistakes, setVerbalChoiceMistakes] = useState<MistakeItem[]>([]);
  const [verbalChoiceTitle, setVerbalChoiceTitle] = useState('');
  const [verbalChoiceSubType, setVerbalChoiceSubType] = useState('');
  const [verbalChoiceDone, setVerbalChoiceDone] = useState<PracticeRecord | null>(null);
  const [sentenceBrowse, setSentenceBrowse] = useState(false);
  const [sentencePage, setSentencePage] = useState(0);
  const [sentenceFilter, setSentenceFilter] = useState<VerbalSentenceKind | 'all'>('all');
  const verbalChoiceStartRef = useRef<number>(Date.now());
  const [scope, setScope] = useState<StudyQueueScope>(initialScope ?? 'smart');
  const [roundSize, setRoundSize] = useState<number>(initialRoundSize ?? 15);
  const [activeGroupIdx, setActiveGroupIdx] = useState<number | undefined>(undefined);

  // Library browser state
  const [searchQuery, setSearchQuery] = useState('');
  const [libFilter, setLibFilter] = useState<'groups' | 'custom' | 'due' | 'weak' | 'unseen' | 'slashed'>('groups');
  const [expandedGroup, setExpandedGroup] = useState<number | null>(null);
  const [libraryPage, setLibraryPage] = useState(0);
  const [inspectIdiom, setInspectIdiom] = useState<IdiomEntry | null>(null);

  // Add-custom-word modal state
  const [addOpen, setAddOpen] = useState(false);
  const [newWord, setNewWord] = useState('');
  const [newExplain, setNewExplain] = useState('');
  const [newCollocation, setNewCollocation] = useState('');
  const [newDistinction, setNewDistinction] = useState('');
  const [newExample, setNewExample] = useState('');
  const [newTone, setNewTone] = useState<'褒义' | '贬义' | '中性' | ''>('');

  // Active study session state (shared between Quiz & Flashcards)
  const [queue, setQueue] = useState<SessionItem[]>([]);
  const [cursor, setCursor] = useState<number>(0);
  const [sessionMode, setSessionMode] = useState<'quiz' | 'cards'>('quiz');
  const [streak, setStreak] = useState<number>(0);
  const [sessionBestStreak, setSessionBestStreak] = useState<number>(0);
  const [sessionXp, setSessionXp] = useState<number>(0);
  const [sessionStartMs, setSessionStartMs] = useState<number>(Date.now());
  const [summaryRows, setSummaryRows] = useState<Record<string, SessionSummaryRow>>({});
  const [burstKey, setBurstKey] = useState<number>(0);
  const [slashing, setSlashing] = useState<boolean>(false);
  const [xpPopText, setXpPopText] = useState<string | null>(null);
  const [requeueToast, setRequeueToast] = useState<string | null>(null);

  // Quiz-specific state
  const [quizQuestion, setQuizQuestion] = useState<IdiomQuizQuestion | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [usedHint, setUsedHint] = useState<boolean>(false);
  const [wrongShakeId, setWrongShakeId] = useState<string | null>(null);

  // Flashcard-specific state
  const [flipped, setFlipped] = useState<boolean>(false);
  const [peekSibling, setPeekSibling] = useState<IdiomEntry | null>(null);

  // Synchronous refs prevent stale-closure last-word drops, double-submit races & unmount leaks
  const autoLaunchedRef = useRef(false);
  const queueRef = useRef<SessionItem[]>([]);
  const cursorRef = useRef<number>(0);
  const sessionModeRef = useRef<'quiz' | 'cards'>('quiz');
  const studyOriginRef = useRef<'memory' | 'library'>('memory');
  const activeGroupRef = useRef<number | undefined>(undefined);
  const sessionStartRef = useRef<number>(Date.now());
  const streakRef = useRef<number>(0);
  const sessionBestRef = useRef<number>(0);
  const summaryRowsRef = useRef<Record<string, SessionSummaryRow>>({});
  const savedRoundRef = useRef<boolean>(false);
  const cardBusyRef = useRef<boolean>(false);
  const timersRef = useRef<number[]>([]);

  const clearPendingTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  const scheduleTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  };

  useEffect(() => {
    return () => clearPendingTimers();
  }, []);

  const allIdioms = useMemo(() => getAllIdioms(customIdioms), [customIdioms]);

  useEffect(() => {
    if (initialMode === 'library' && initialWordId) {
      const target = allIdioms.find((e) => e.id === initialWordId);
      if (target) {
        setView('library');
        setSearchQuery(target.word);
        setLibraryPage(0);
        setInspectIdiom(target);
      }
    } else if (initialMode === 'confusable' && initialConfusableQuery) {
      setView('confusable');
      setConfusableQuery(initialConfusableQuery);
      setConfusablePage(0);
    } else if (initialMode === 'context' && initialContextWords?.length) {
      setView('context');
      setContextInitialWords(initialContextWords);
      setContextInitialTag('all');
    }
  }, [initialMode, initialWordId, initialConfusableQuery, initialContextWords, allIdioms]);

  /**
   * 统一在页面这一层归一：老存档里改名前的旧 id（视如敝履 / 百家齐放）必须与当前 id 视为同一条，
   * 否则统计走归一路径（computeIdiomSummary 内部归一，徽标显示「待复习 1」）而列表过滤走原始
   * map（`progress[e.id]` 读不到旧键），出现「有到期项但列表为空」；「未学」还会把已学 8 次的
   * 成语当成没学过，点进去复习再生成一个重复键。
   * store 读取时已归一，这里再兜一层，保证本组件无论被谁挂载都只看归一的 map。
   */
  const progress = useMemo(() => normalizeIdiomProgress(rawProgress), [rawProgress]);

  const summary = useMemo(
    () => computeIdiomSummary(progress, xp, bestStreak, Date.now(), customIdioms),
    [progress, xp, bestStreak, customIdioms]
  );

  useEffect(() => {
    scrollPageToTop(false);
  }, [view, verbalChoiceQs !== null, verbalChoiceDone !== null]);

  // Hardware back navigation
  useEffect(() => {
    return registerBackHandler(() => {
      if (addOpen) {
        setAddOpen(false);
        return true;
      }
      if (inspectIdiom) {
        setInspectIdiom(null);
        return true;
      }
      if (verbalChoiceQs) {
        setVerbalChoiceQs(null);
        setVerbalChoiceDone(null);
        return true;
      }
      if (view === 'sentence' && sentenceBrowse) {
        setSentenceBrowse(false);
        scrollPageToTop(false);
        return true;
      }
      // Logical fill-in owns its setup, practice and summary back navigation.
      if (view === 'context') return false;
      if (view !== 'hub') {
        clearPendingTimers();
        setView(view === 'quiz' || view === 'cards' || view === 'summary' ? studyOriginRef.current : 'hub');
        scrollPageToTop(false);
        return true;
      }
      onBack();
      return true;
    });
  }, [addOpen, inspectIdiom, view, sentenceBrowse, verbalChoiceQs, onBack]);

  const startSession = (
    targetMode: 'quiz' | 'cards',
    targetScope: StudyQueueScope = scope,
    groupIdx?: number,
    overrideCount?: number
  ) => {
    triggerHaptic('light');
    if (view === 'memory' || view === 'library') studyOriginRef.current = view;
    clearPendingTimers();
    const effectiveCount =
      overrideCount ??
      (groupIdx ? Math.min(30, getIdiomsByGroup(groupIdx).length) : roundSize);
    const words = buildIdiomStudyQueue(progress, {
      scope: targetScope,
      count: effectiveCount,
      groupIndex: groupIdx,
      customIdioms,
    });
    if (words.length === 0) return;
    const items: SessionItem[] = words.map((idiom) => ({ idiom, isRequeued: false }));
    const started = Date.now();
    queueRef.current = items;
    cursorRef.current = 0;
    sessionModeRef.current = targetMode;
    activeGroupRef.current = groupIdx;
    sessionStartRef.current = started;
    streakRef.current = 0;
    sessionBestRef.current = 0;
    summaryRowsRef.current = {};
    savedRoundRef.current = false;
    cardBusyRef.current = false;

    setSessionMode(targetMode);
    setActiveGroupIdx(groupIdx);
    setQueue(items);
    setCursor(0);
    setStreak(0);
    setSessionBestStreak(0);
    setSessionXp(0);
    setSessionStartMs(started);
    setSummaryRows({});
    setSelectedOptionId(null);
    setUsedHint(false);
    setFlipped(false);
    setPeekSibling(null);
    setRequeueToast(null);
    setSlashing(false);
    setQuizQuestion(
      targetMode === 'quiz' ? generateIdiomQuizQuestion(items[0].idiom, customIdioms) : null
    );
    setView(targetMode);
    scrollPageToTop(false);
  };

  useEffect(() => {
    if (autoLaunchedRef.current) return;
    if (initialMode === 'quiz' || initialMode === 'cards') {
      autoLaunchedRef.current = true;
      startSession(initialMode, initialScope ?? 'smart', undefined, initialRoundSize);
    }
  }, [initialMode, initialScope, initialRoundSize]);

  const currentItem = queue[cursor] ?? null;

  const triggerXpPop = (text: string) => {
    setXpPopText(text);
    scheduleTimer(() => setXpPopText((cur) => (cur === text ? null : cur)), 900);
  };

  const applyOutcome = (idiom: IdiomEntry, outcome: IdiomReviewOutcome) => {
    const isPositive = outcome === 'correct' || outcome === 'slash' || outcome === 'hint_correct';
    const nextStreak = outcome === 'correct' || outcome === 'slash' ? streakRef.current + 1 : 0;
    const nextBest = Math.max(sessionBestRef.current, nextStreak);
    streakRef.current = nextStreak;
    sessionBestRef.current = nextBest;
    setStreak(nextStreak);
    setSessionBestStreak(nextBest);

    const mode = sessionModeRef.current;
    const res = onRecordOutcome(idiom.id, outcome, nextStreak, mode);
    setSessionXp((x) => x + res.xpDelta);
    if (res.xpDelta > 0) triggerXpPop(`+${res.xpDelta} XP`);

    // Synchronously update summaryRowsRef so final-word timeout NEVER reads stale rows!
    const existing = summaryRowsRef.current[idiom.id];
    const nextRow: SessionSummaryRow = {
      idiom,
      firstTryCorrect: existing ? existing.firstTryCorrect : isPositive,
      requeuedCount: (existing?.requeuedCount ?? 0) + (res.shouldRequeue ? 1 : 0),
      finalOutcome: outcome,
      nextLabel: formatNextReviewLabel(res.nextState),
    };
    const nextRowsMap = { ...summaryRowsRef.current, [idiom.id]: nextRow };
    summaryRowsRef.current = nextRowsMap;
    setSummaryRows(nextRowsMap);

    if (res.shouldRequeue) {
      const insertAt = Math.min(queueRef.current.length, cursorRef.current + 3);
      const copy = [...queueRef.current];
      copy.splice(insertAt, 0, { idiom, isRequeued: true });
      queueRef.current = copy;
      setQueue(copy);
      setRequeueToast(`已加入本轮回炉队列 · 稍后再考你「${idiom.word}」`);
      scheduleTimer(() => setRequeueToast(null), 2100);
    }
    return { nextStreak, res };
  };

  const advanceCursor = () => {
    const liveQueue = queueRef.current;
    const nextIdx = cursorRef.current + 1;
    cardBusyRef.current = false;

    if (nextIdx >= liveQueue.length) {
      if (savedRoundRef.current) return;
      savedRoundRef.current = true;
      const rows = Object.values(summaryRowsRef.current);
      const totalUnique = Math.max(1, rows.length);
      const rightUnique = rows.filter((r) => r.firstTryCorrect).length;
      const mode = sessionModeRef.current;
      const gIdx = activeGroupRef.current;
      onSavePracticeRecord({
        id: uid('rec'),
        timestamp: Date.now(),
        category: 'idioms',
        subType: mode === 'quiz' ? 'idiom_quiz' : 'idiom_cards',
        subTypeLabel:
          gIdx !== undefined
            ? `成语第${gIdx}组`
            : mode === 'quiz'
              ? '逻辑填空辨析闯关'
              : '高频成语记忆卡片',
        totalCount: totalUnique,
        correctCount: rightUnique,
        durationMs: Math.max(1000, Date.now() - sessionStartRef.current),
        evaluationKind: mode === 'cards' ? 'self_rated' : 'objective',
      });
      if (rightUnique / totalUnique >= 0.85) playRecordBreakSound(soundEnabled);
      else playStageChime(soundEnabled);
      setView('summary');
      scrollPageToTop(false);
      return;
    }

    const nextItem = liveQueue[nextIdx];
    cursorRef.current = nextIdx;
    setCursor(nextIdx);
    setSelectedOptionId(null);
    setUsedHint(false);
    setWrongShakeId(null);
    setFlipped(false);
    setPeekSibling(null);
    setSlashing(false);
    if (sessionModeRef.current === 'quiz' && nextItem) {
      setQuizQuestion(generateIdiomQuizQuestion(nextItem.idiom, customIdioms));
    }
  };

  // Quiz answer click
  const handleSelectOption = (optId: string, isCorrect: boolean) => {
    if (!currentItem || selectedOptionId !== null) return;
    setSelectedOptionId(optId);
    if (isCorrect) {
      const outcome: IdiomReviewOutcome = usedHint ? 'hint_correct' : 'correct';
      const { nextStreak } = applyOutcome(currentItem.idiom, outcome);
      setBurstKey(Date.now());
      playTilePopSound(soundEnabled, Math.min(7, nextStreak));
      triggerHaptic('success');
    } else {
      setWrongShakeId(optId);
      applyOutcome(currentItem.idiom, 'wrong');
      playWrongSound(soundEnabled);
      triggerHaptic('error');
    }
  };

  // Baicizhan "斩!" instant mastery action
  const handleSlashCurrent = () => {
    if (!currentItem || slashing || cardBusyRef.current) return;
    cardBusyRef.current = true;
    setSlashing(true);
    playSlashSound(soundEnabled);
    triggerHaptic('success');
    setBurstKey(Date.now());
    applyOutcome(currentItem.idiom, 'slash');
    scheduleTimer(() => {
      advanceCursor();
    }, 420);
  };

  // Flashcard decision buttons
  const handleCardDecision = (outcome: 'wrong' | 'fuzzy' | 'correct') => {
    if (!currentItem || cardBusyRef.current) return;
    cardBusyRef.current = true;
    const { nextStreak } = applyOutcome(currentItem.idiom, outcome);
    if (outcome === 'correct') {
      setBurstKey(Date.now());
      playTilePopSound(soundEnabled, Math.min(7, nextStreak));
      triggerHaptic('success');
    } else if (outcome === 'wrong') {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
    } else {
      triggerHaptic('light');
    }
    scheduleTimer(() => advanceCursor(), outcome === 'correct' ? 240 : 180);
  };

  const dupCheck = useMemo(
    () => findDuplicateIdiom(newWord, customIdioms),
    [newWord, customIdioms]
  );

  const openAddCustomModal = (prefillWord = '', prefillExample = '') => {
    setNewWord(prefillWord);
    setNewExplain('');
    setNewCollocation('');
    setNewDistinction('');
    setNewExample(prefillExample);
    setNewTone('');
    setAddOpen(true);
  };

  const handleSaveCustomIdiom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWord.trim() || !newExplain.trim()) return;
    if (dupCheck.exists) {
      triggerHaptic('error');
      return;
    }
    onAddCustomIdiom({
      word: newWord,
      explanation: newExplain,
      collocation: newCollocation || undefined,
      distinction: newDistinction || undefined,
      exampleSentence: newExample || undefined,
      tone: newTone || undefined,
    });
    triggerHaptic('success');
    setNewWord('');
    setNewExplain('');
    setNewCollocation('');
    setNewDistinction('');
    setNewExample('');
    setNewTone('');
    setAddOpen(false);
    if (view === 'library') {
      setSearchQuery('');
      setLibFilter('custom');
      setLibraryPage(0);
    }
  };

  // Filtered list for Library Browser
  const filteredLibrary = useMemo(() => {
    const q = searchQuery.trim();
    if (q) {
      return allIdioms
        .filter(
          (e) =>
            e.word.includes(q) ||
            e.explanation.includes(q) ||
            e.groupTitle.includes(q) ||
            e.subGroup.includes(q) ||
            (e.collocation?.includes(q) ?? false) ||
            (e.distinction?.includes(q) ?? false)
        );
    }
    if (libFilter === 'custom') {
      return customIdioms;
    }
    if (libFilter === 'due') {
      return allIdioms.filter((e) => isIdiomDue(progress[e.id]));
    }
    if (libFilter === 'weak') {
      return allIdioms.filter((e) => isIdiomWeak(progress[e.id]));
    }
    if (libFilter === 'unseen') {
      return allIdioms.filter((e) => !progress[e.id] || progress[e.id].seenCount === 0);
    }
    if (libFilter === 'slashed') {
      return allIdioms.filter((e) => progress[e.id]?.slashed);
    }
    return [];
  }, [searchQuery, libFilter, progress, allIdioms, customIdioms]);

  const libraryIsWordList = Boolean(searchQuery.trim()) || libFilter !== 'groups';
  const libraryCount = libraryIsWordList ? filteredLibrary.length : IDIOM_GROUPS.length;
  const libraryPageCount = Math.max(1, Math.ceil(libraryCount / 8));
  const currentLibraryPage = Math.min(libraryPage, libraryPageCount - 1);

  const addCustomModalNode = addOpen ? (
    <div className="modal-backdrop" onClick={() => setAddOpen(false)}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-grabber" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>补充个人成语 / 记忆词条</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              自动实时核对全库 {summary.totalCount} 词与个人清单，杜绝重复收录
            </div>
          </div>
          <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={() => setAddOpen(false)}>
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSaveCustomIdiom} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 4 }}>
              词条 / 成语名称 *
            </div>
            <input
              className="input-field"
              placeholder="如：相得益彰 / 循序渐进 / 容错纠错机制"
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              required
            />
            {newWord.trim().length >= 2 ? (
              dupCheck.exists && dupCheck.entry ? (
                <div
                  style={{
                    marginTop: 7,
                    padding: '9px 11px',
                    borderRadius: 14,
                    background: 'rgba(255, 159, 10, 0.14)',
                    border: '1px solid rgba(217, 119, 6, 0.28)',
                    fontSize: 12,
                    lineHeight: 1.5,
                    color: 'var(--text)',
                  }}
                >
                  <div style={{ fontWeight: 800, color: '#B45309' }}>
                    ⚠ 词库已有「{dupCheck.entry.word}」（
                    {dupCheck.source === 'builtin'
                      ? `内置第${dupCheck.entry.groupIndex}组 · ${dupCheck.entry.groupTitle}`
                      : '你的个人记忆清单'}
                    ），无需重复添加
                  </div>
                  <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
                    已有释义：{dupCheck.entry.explanation}
                  </div>
                  <button
                    type="button"
                    className="chip"
                    style={{ marginTop: 6, padding: '3px 9px', fontSize: 11.5, color: 'var(--accent)' }}
                    onClick={() => {
                      const target = dupCheck.entry!;
                      setAddOpen(false);
                      setInspectIdiom(target);
                    }}
                  >
                    直接查看已有词条详情 →
                  </button>
                </div>
              ) : (
                <div style={{ marginTop: 5, fontSize: 11.5, fontWeight: 700, color: 'var(--good)' }}>
                  ✓ 全库查重通过，未与现有 {summary.totalCount} 词重复，可补充收录
                </div>
              )
            ) : null}
          </div>

          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 4 }}>
              核心释义 *
            </div>
            <textarea
              className="input-field"
              rows={2}
              style={{ resize: 'vertical' }}
              placeholder="用自己能秒懂的话写清意思..."
              value={newExplain}
              onChange={(e) => setNewExplain(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>
                常见搭配（选填）
              </div>
              <input
                className="input-field"
                style={{ fontSize: 13 }}
                placeholder="如：与…相得益彰"
                value={newCollocation}
                onChange={(e) => setNewCollocation(e.target.value)}
              />
            </div>
            <div>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>
                近似词区别（选填）
              </div>
              <input
                className="input-field"
                style={{ fontSize: 13 }}
                placeholder="如：区别于相辅相成"
                value={newDistinction}
                onChange={(e) => setNewDistinction(e.target.value)}
              />
            </div>
          </div>

          <div>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4 }}>
              短语境 / 真题例句（选填）
            </div>
            <input
              className="input-field"
              style={{ fontSize: 13 }}
              placeholder="可贴一句遇到它的原句，方便回忆语境"
              value={newExample}
              onChange={(e) => setNewExample(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>感情色彩</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {(['', '褒义', '中性', '贬义'] as const).map((t) => (
                <button
                  key={t || 'none'}
                  type="button"
                  className={`chip ${newTone === t ? 'active' : ''}`}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => setNewTone(t)}
                >
                  {t || '不标'}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-pill"
            style={{ width: '100%', padding: '12px', marginTop: 4 }}
            disabled={dupCheck.exists || !newWord.trim() || !newExplain.trim()}
          >
            <Plus size={15} /> {dupCheck.exists ? '词库已收录，不可重复添加' : '保存并加入复习队列'}
          </button>
        </form>
      </div>
    </div>
  ) : null;

  if (verbalChoiceQs && verbalChoiceQs.length > 0) {
    if (verbalChoiceDone) {
      const acc = Math.round((verbalChoiceDone.correctCount / Math.max(1, verbalChoiceDone.totalCount)) * 100);
      return (
        <div className="app-shell app-shell--no-tab">
          <div className="ios-nav-bar">
            <button
              type="button"
              className="ios-back-btn"
              onClick={() => {
                setVerbalChoiceQs(null);
                setVerbalChoiceDone(null);
              }}
            >
              <ChevronLeft size={21} /> 返回
            </button>
            <span style={{ fontWeight: 700, fontSize: 16 }}>专项小结</span>
            <span style={{ width: 54 }} />
          </div>
          <div className="card card-blue" style={{ padding: 20, textAlign: 'center', borderRadius: 18 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>{verbalChoiceTitle}</div>
            <div className="tabular" style={{ fontSize: 42, fontWeight: 800, marginTop: 6 }}>{acc}%</div>
            <div className="tabular" style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              答对 {verbalChoiceDone.correctCount} / {verbalChoiceDone.totalCount} 题
            </div>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ width: '100%', padding: '12px', fontSize: 14, marginTop: 16 }}
              onClick={() => {
                setVerbalChoiceQs(null);
                setVerbalChoiceDone(null);
              }}
            >
              返回言语专项
            </button>
          </div>
        </div>
      );
    }

    const q = verbalChoiceQs[verbalChoiceIdx];
    const answered = verbalChoicePicked !== null;
    const isCorrect = answered && gradeAnswer(q, verbalChoicePicked).correct;
    return (
      <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
        <div className="ios-nav-bar">
          <button
            type="button"
            className="ios-back-btn"
            onClick={() => {
              setVerbalChoiceQs(null);
              setVerbalChoiceDone(null);
            }}
          >
            <ChevronLeft size={21} /> 退出
          </button>
          <span className="tabular" style={{ fontWeight: 700, fontSize: 14 }}>
            {verbalChoiceTitle} · {verbalChoiceIdx + 1}/{verbalChoiceQs.length}
          </span>
          <span style={{ width: 48 }} />
        </div>
        <div className="card" style={{ padding: 16, borderRadius: 18 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', marginBottom: 6 }}>
            {q.subTypeLabel}
          </div>
          <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.5, whiteSpace: 'pre-line' }}>
            {q.prompt}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
            {(q.options ?? []).map((opt) => {
              const isPicked = verbalChoicePicked === opt.id;
              const isAns = opt.id === String(q.expectedValue);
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
                  key={opt.id}
                  type="button"
                  disabled={answered}
                  onClick={() => {
                    if (answered) return;
                    setVerbalChoicePicked(opt.id);
                    const res = gradeAnswer(q, opt.id);
                    if (res.correct) {
                      triggerHaptic('success');
                      playCorrectSound(soundEnabled);
                      setVerbalChoiceRight((v) => v + 1);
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
                      setVerbalChoiceMistakes((prev) => [...prev, mis]);
                    }
                  }}
                  style={{
                    border,
                    background: bg,
                    borderRadius: 14,
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'flex-start',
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
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', lineHeight: 1.5 }}>
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        {answered && (
          <div className="card" style={{ padding: 14, borderRadius: 18, borderLeft: `4px solid ${isCorrect ? 'var(--good)' : 'var(--bad)'}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 14, color: isCorrect ? 'var(--good)' : 'var(--bad)' }}>
              {isCorrect ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
              <span>{isCorrect ? '选择准确' : `参考选项：${String(q.expectedValue)}`}</span>
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginTop: 6 }}>{q.formula}</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7, marginTop: 4 }}>{q.explanation}</div>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ width: '100%', padding: '11px', fontSize: 14, marginTop: 12 }}
              onClick={() => {
                if (verbalChoiceIdx + 1 >= verbalChoiceQs.length) {
                  const durationMs = Math.max(1000, Date.now() - verbalChoiceStartRef.current);
                  const rec: PracticeRecord = {
                    id: uid('rec'),
                    timestamp: Date.now(),
                    category: 'idioms',
                    subType: verbalChoiceSubType,
                    subTypeLabel: verbalChoiceTitle,
                    totalCount: verbalChoiceQs.length,
                    correctCount: verbalChoiceRight,
                    durationMs,
                    paceGrade: evaluatePace(durationMs, verbalChoiceQs.length),
                    evaluationKind: 'objective',
                  };
                  setVerbalChoiceDone(rec);
                  onSavePracticeRecord(rec);
                  if (verbalChoiceMistakes.length > 0 && onAddMistakes) {
                    onAddMistakes(verbalChoiceMistakes);
                  }
                } else {
                  setVerbalChoiceIdx((i) => i + 1);
                  setVerbalChoicePicked(null);
                }
              }}
            >
              {verbalChoiceIdx + 1 >= verbalChoiceQs.length ? '查看结算' : '下一题'}
            </button>
          </div>
        )}
      </div>
    );
  }

  if (view === 'sentence') {
    const startSentenceDrill = (kind: VerbalSentenceKind | 'all') => {
      triggerHaptic('light');
      const qs = buildVerbalSentenceBatch(kind, 10);
      setVerbalChoiceTitle(kind === 'all' ? '病句与语句排序综合' : `言语专项·${kind}`);
      setVerbalChoiceSubType('verbal_sentence');
      setVerbalChoiceIdx(0);
      setVerbalChoicePicked(null);
      setVerbalChoiceRight(0);
      setVerbalChoiceMistakes([]);
      setVerbalChoiceDone(null);
      verbalChoiceStartRef.current = Date.now();
      setVerbalChoiceQs(qs);
    };
    const filteredList =
      sentenceFilter === 'all'
        ? VERBAL_SENTENCE_DRILLS
        : VERBAL_SENTENCE_DRILLS.filter((d) => d.kind === sentenceFilter);

    const sentencePageCount = Math.max(1, Math.ceil(filteredList.length / 6));
    const currentSentencePage = Math.min(sentencePage, sentencePageCount - 1);

    return (
      <div className="app-shell app-shell--no-tab subject-page">
        <div className="ios-nav-bar subject-nav">
          <button type="button" className="ios-back-btn" onClick={() => {
            if (sentenceBrowse) setSentenceBrowse(false);
            else setView('hub');
            scrollPageToTop(false);
          }}><ChevronLeft size={20} /> {sentenceBrowse ? '语句' : '言语'}</button>
          <span className="subject-nav__title">{sentenceBrowse ? '语句考点目录' : '语句表达'}</span>
          <span />
        </div>
        {sentenceBrowse ? (
          <>
            <select className="input-field" aria-label="语句考点题型" value={sentenceFilter} onChange={(e) => { setSentenceFilter(e.target.value as typeof sentenceFilter); setSentencePage(0); }}>
              <option value="all">全部 {VERBAL_SENTENCE_DRILLS.length} 题</option>
              <option value="病句辨析">病句辨析</option>
              <option value="语句排序">语句排序</option>
            </select>
            {filteredList.slice(currentSentencePage * 6, (currentSentencePage + 1) * 6).map((drill) => (
              <details key={drill.id} name="sentence-guide" className="card subject-guide">
                <summary>{drill.rule}<small>{drill.kind}</small></summary>
                <p className="subject-explanation" style={{ whiteSpace: 'pre-line' }}>{drill.prompt}</p>
                <p className="subject-answer">{drill.options[drill.answerIndex]}</p>
                <p className="subject-explanation">{drill.analysis}</p>
              </details>
            ))}
            <nav className="subject-pagination" aria-label="语句考点分页">
              <button type="button" className="btn btn-tonal btn-pill" disabled={currentSentencePage === 0} onClick={() => { setSentencePage(currentSentencePage - 1); scrollPageToTop(false); }}>上一页</button>
              <span className="tabular">{currentSentencePage + 1} / {sentencePageCount} · {filteredList.length} 题</span>
              <button type="button" className="btn btn-tonal btn-pill" disabled={currentSentencePage + 1 >= sentencePageCount} onClick={() => { setSentencePage(currentSentencePage + 1); scrollPageToTop(false); }}>下一页</button>
            </nav>
          </>
        ) : (
          <>
            <section className="card subject-settings" aria-label="语句练习设置">
              <fieldset className="subject-fieldset">
                <legend>选择题型</legend>
                <div className="subject-options">
                  {(['all', '病句辨析', '语句排序'] as const).map((kind) => (
                    <button key={kind} type="button" className={`chip ${sentenceFilter === kind ? 'active' : ''}`} aria-pressed={sentenceFilter === kind} onClick={() => { setSentenceFilter(kind); setSentencePage(0); }}>{kind === 'all' ? `全部 ${VERBAL_SENTENCE_DRILLS.length} 题` : kind}</button>
                  ))}
                </div>
              </fieldset>
              <button type="button" className="btn btn-primary btn-pill" onClick={() => startSentenceDrill(sentenceFilter)}>开始练习 10 题</button>
            </section>
            <button type="button" className="home-module" onClick={() => { setSentenceBrowse(true); scrollPageToTop(false); }}>
              <span className="home-module__title">考点目录</span><ChevronRight size={16} aria-hidden="true" />
            </button>
          </>
        )}
      </div>
    );
  }

  if (view === 'reading') {
    return (
      <ReadingFragmentRunner
        soundEnabled={soundEnabled}
        onToggleSound={onToggleSound}
        onSavePracticeRecord={onSavePracticeRecord}
        onAddMistakes={onAddMistakes}
        onBack={() => {
          setView('hub');
          scrollPageToTop(false);
        }}
      />
    );
  }

  if (view === 'corpus') {
    return <Suspense fallback={<div className="app-shell" role="status">正在打开十年词频…</div>}>
      <VerbalCorpusPage onBack={() => { setView('hub'); scrollPageToTop(false); }} onPractice={() => { setContextInitialTag('十年高频专项'); setView('context'); scrollPageToTop(false); }} />
    </Suspense>;
  }

  if (view === 'audit') {
    return <Suspense fallback={<div className="app-shell" role="status">正在打开内容核验…</div>}>
      <ContentAuditPage onBack={() => { setView('hub'); scrollPageToTop(false); }} onPractice={() => { setContextInitialTag('语境精练'); setView('context'); scrollPageToTop(false); }} />
    </Suspense>;
  }

  if (view === 'confusable') {
    const q = confusableQuery.trim();
    const filteredPairs = q
      ? CONFUSABLE_WORD_PAIRS.filter(
          (p) =>
            p.left.includes(q) ||
            p.right.includes(q) ||
            p.focus.includes(q) ||
            p.quickTip.includes(q)
        )
      : CONFUSABLE_WORD_PAIRS;
    const pageCount = Math.max(1, Math.ceil(filteredPairs.length / 6));
    const currentPage = Math.min(confusablePage, pageCount - 1);
    return (
      <div className="app-shell app-shell--no-tab subject-page" style={{ gap: 12 }}>
        <div className="ios-nav-bar">
          <button type="button" className="ios-back-btn" onClick={() => setView('hub')}>
            <ChevronLeft size={21} /> 返回言语
          </button>
          <span style={{ fontWeight: 700, fontSize: 16 }}>高频易混词辨析</span>
          <span className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
            {CONFUSABLE_WORD_PAIRS.length} 组
          </span>
        </div>

        <div className="card" style={{ padding: 14, borderRadius: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span className="subject-stats">{filteredPairs.length} 组辨析</span>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ padding: '7px 12px', fontSize: 12, flexShrink: 0 }}
              onClick={() => {
                triggerHaptic('light');
                setVerbalChoiceTitle('易混词二选一快刷');
                setVerbalChoiceSubType('confusable_quiz');
                setVerbalChoiceIdx(0);
                setVerbalChoicePicked(null);
                setVerbalChoiceRight(0);
                setVerbalChoiceMistakes([]);
                setVerbalChoiceDone(null);
                verbalChoiceStartRef.current = Date.now();
                setVerbalChoiceQs(buildConfusableQuizBatch(10));
              }}
            >
              二选一快刷
            </button>
          </div>
          <div style={{ position: 'relative', marginTop: 10 }}>
            <Search
              size={14}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
            />
            <input
              className="input-field"
              style={{ paddingLeft: 34, fontSize: 13 }}
              placeholder="搜成语或辨析点（如：首当其冲、一蹴而就）"
              aria-label="搜索易混词"
              value={confusableQuery}
              onChange={(e) => { setConfusableQuery(e.target.value); setConfusablePage(0); setRevealedConfusable(new Set()); }}
            />
          </div>
        </div>

        <div className="tablet-2col" style={{ gap: 10 }}>
          {filteredPairs.slice(currentPage * 6, (currentPage + 1) * 6).map((pair) => {
            const expanded = revealedConfusable.has(pair.id);
            return (
              <div
                key={pair.id}
                className="card"
                style={{ padding: 14, borderRadius: 18, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 8 }}
              >
                <button type="button" className="subject-group-toggle" aria-expanded={expanded} onClick={() => {
                  triggerHaptic('light');
                  setRevealedConfusable(expanded ? new Set() : new Set([pair.id]));
                }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--accent)' }}>{pair.left}</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>vs</span>
                    <span style={{ fontSize: 16, fontWeight: 700, color: '#5856D6' }}>{pair.right}</span>
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent)' }}>
                    {expanded ? '收起' : '点开辨析'}
                  </span>
                </button>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  {pair.focus}
                </div>
                {expanded ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 6, borderTop: '0.5px solid var(--border)' }}>
                    <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--text)' }}>
                      <strong style={{ color: 'var(--accent)' }}>{pair.left}：</strong>{pair.leftNote}
                    </div>
                    <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--text)' }}>
                      <strong style={{ color: '#5856D6' }}>{pair.right}：</strong>{pair.rightNote}
                    </div>
                    <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--good)', background: 'rgba(52,199,89,0.1)', padding: '6px 9px', borderRadius: 10 }}>
                      判别线索 {pair.quickTip}
                    </div>
                    <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--text-secondary)', whiteSpace: 'pre-line' }}>
                      例句：{pair.miniExample}
                    </div>
                    {pair.quizEnabled === false ? <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5 }}>结合所附语境阅读辨析。</div> : null}
                    {pair.sourceRefs?.length ? <details style={{ fontSize: 11, lineHeight: 1.7 }}><summary style={{ cursor: 'pointer' }}>查看来源</summary>{pair.sourceRefs.map(source => <p key={source.label}>{source.label} · {source.location}</p>)}</details> : null}
                    {IDIOM_CONTEXT_DRILLS.some(drill => drill.options.some(option => option.split(/\s+/).some(word => word === pair.left || word === pair.right))) ? <button type="button" className="btn btn-tonal btn-pill" onClick={() => {
                      contextOriginRef.current = 'confusable'; setContextInitialWords([pair.left, pair.right]); setContextInitialTag('all'); setView('context'); scrollPageToTop(false);
                    }}>练这组词的相关语境</button> : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        {filteredPairs.length === 0 ? <p className="subject-stats">没有匹配的词组，试试其他关键词。</p> : null}
        <nav className="subject-pagination" aria-label="易混词分页">
          <button type="button" className="btn btn-tonal btn-pill" disabled={currentPage === 0} onClick={() => { setConfusablePage(currentPage - 1); setRevealedConfusable(new Set()); scrollPageToTop(false); }}>上一页</button>
          <span className="tabular" aria-live="polite">{currentPage + 1} / {pageCount} · {filteredPairs.length} 组</span>
          <button type="button" className="btn btn-tonal btn-pill" disabled={currentPage + 1 >= pageCount} onClick={() => { setConfusablePage(currentPage + 1); setRevealedConfusable(new Set()); scrollPageToTop(false); }}>下一页</button>
        </nav>
      </div>
    );
  }

  // =========================================================================
  // VIEW 0: EXAM-STYLE SENTENCE CONTEXT LOGIC FILL-IN-THE-BLANK
  // =========================================================================
  if (view === 'context') {
    return (
      <>
        <IdiomContextRunner
          soundEnabled={soundEnabled}
          customIdioms={customIdioms}
          initialCount={contextInitialWords?.length ? 5 : initialRoundSize ?? 10}
          initialTag={contextInitialTag}
          initialWords={contextInitialWords}
          onToggleSound={onToggleSound}
          onQuickAddWord={(word, sentence) => openAddCustomModal(word, sentence ?? '')}
          onSavePracticeRecord={onSavePracticeRecord}
          onAddMistakes={onAddMistakes}
          onBack={() => {
            setView(contextOriginRef.current);
            setContextInitialWords(undefined);
            contextOriginRef.current = 'hub';
            scrollPageToTop(false);
          }}
        />
        {addCustomModalNode}
      </>
    );
  }

  // =========================================================================
  // VIEW 1: END-OF-ROUND CELEBRATION SUMMARY
  // =========================================================================
  if (view === 'summary') {
    const rows = Object.values(summaryRows);
    const totalUnique = Math.max(1, rows.length);
    const firstTryRight = rows.filter((r) => r.firstTryCorrect).length;
    const acc = Math.round((firstTryRight / totalUnique) * 100);
    const conqueredMistakes = rows.filter((r) => r.requeuedCount > 0).length;

    return (
      <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
        <div className="ios-nav-bar">
          <button type="button" className="ios-back-btn" onClick={() => setView(studyOriginRef.current)}>
            <ChevronLeft size={21} /> 返回
          </button>
          <span style={{ fontWeight: 700, fontSize: 16.5 }}>本轮斩词战报</span>
          <div style={{ width: 54 }} />
        </div>

        <div className="card card-blue anim-pop" style={{ textAlign: 'center', padding: '22px 18px', borderRadius: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
            <XiaoAnMascotFx mood={acc >= 80 ? 'celebrate' : 'encourage'} size="lg" />
          </div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginBottom: 6 }}>
            {pickXiaoAnSettlementLine(acc)}
          </div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 12px',
              borderRadius: 999,
              background: 'var(--surface-elevated)',
              color: 'var(--accent)',
              fontSize: 12,
              fontWeight: 700,
              boxShadow: 'var(--shadow-elevated)',
            }}
          >
            <Trophy size={14} /> {summary.rank.badge} {summary.rank.title} · 本轮 +{sessionXp} XP
          </div>

          <div
            className="tabular"
            style={{
              fontSize: 42,
              fontWeight: 800,
              letterSpacing: '-0.04em',
              color: acc >= 80 ? 'var(--good)' : 'var(--accent)',
              marginTop: 8,
              lineHeight: 1.1,
            }}
          >
            {acc}%
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
            首答正确率 · 共巩固 {rows.length} 个高频成语
          </div>

          <div
            className="tabular"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 8,
              marginTop: 16,
            }}
          >
            <div style={{ background: 'var(--surface-elevated)', borderRadius: 18, padding: '10px 8px', boxShadow: 'var(--shadow-elevated)' }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--good)' }}>{firstTryRight}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>首遍秒杀</div>
            </div>
            <div style={{ background: 'var(--surface-elevated)', borderRadius: 18, padding: '10px 8px', boxShadow: 'var(--shadow-elevated)' }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#D97706' }}>{conqueredMistakes}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>回炉攻克</div>
            </div>
            <div style={{ background: 'var(--surface-elevated)', borderRadius: 18, padding: '10px 8px', boxShadow: 'var(--shadow-elevated)' }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent)' }}>🔥 {sessionBestStreak}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>最高连斩</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-pill" onClick={() => setView('library')}>
              返回词库
            </button>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              onClick={() => startSession(sessionMode === 'quiz' ? 'cards' : 'quiz', scope, activeGroupIdx)}
            >
              换{sessionMode === 'quiz' ? '记忆卡片' : '辨析闯关'}模式
            </button>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              onClick={() => startSession(sessionMode, scope, activeGroupIdx)}
            >
              <RotateCcw size={15} /> 再来一轮
            </button>
          </div>
        </div>

        {/* Word-by-word SRS Schedule Breakdown */}
        <div className="section-label">本轮艾宾浩斯复习计划</div>
        <div className="tablet-2col" style={{ gap: 9 }}>
          {rows.map((row) => (
            <div
              key={row.idiom.id}
              className="card"
              style={{ padding: '12px 14px', borderRadius: 18, cursor: 'pointer' }}
              onClick={() => setInspectIdiom(row.idiom)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{row.idiom.word}</span>
                  {row.requeuedCount > 0 ? (
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        color: '#D97706',
                        background: 'rgba(255, 159, 10, 0.14)',
                        padding: '1.5px 7px',
                        borderRadius: 999,
                      }}
                    >
                      回炉×{row.requeuedCount}
                    </span>
                  ) : null}
                </div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: row.finalOutcome === 'slash' ? 'var(--good)' : 'var(--accent)',
                    background: row.finalOutcome === 'slash' ? 'rgba(52,199,89,0.12)' : 'var(--accent-soft)',
                    padding: '2px 8px',
                    borderRadius: 999,
                  }}
                >
                  {row.nextLabel}
                </span>
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginTop: 5,
                  lineHeight: 1.5,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {row.idiom.explanation}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: BAICIZHAN 4-CHOICE DISCRIMINATION QUIZ
  // =========================================================================
  if (view === 'quiz' && currentItem && quizQuestion) {
    const curState = progress[currentItem.idiom.id];
    const remainingRequeued = queue.slice(cursor + 1).filter((q) => q.isRequeued).length;
    const answered = selectedOptionId !== null;
    const pickedOpt = quizQuestion.options.find((o) => o.idiom.id === selectedOptionId);
    const isCorrectPick = pickedOpt?.isCorrect ?? false;

    return (
      <div className="app-shell app-shell--no-tab" style={{ gap: 11 }}>
        <div className="ios-nav-bar">
          <button
            type="button"
            className="ios-back-btn"
            onClick={() => {
              clearPendingTimers();
              setView(studyOriginRef.current);
            }}
          >
            <ChevronLeft size={21} /> 退出
          </button>
          <span style={{ fontWeight: 700, fontSize: 16 }}>逻辑填空 · 辨析闯关</span>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 34, height: 34, color: soundEnabled ? 'var(--accent)' : 'var(--text-muted)' }}
            onClick={onToggleSound}
            title={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
        </div>

        {/* Progress + Streak + Requeue HUD */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          <div className="tabular" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: 'var(--accent)',
                  background: 'var(--accent-soft)',
                  padding: '3px 10px',
                  borderRadius: 999,
                }}
              >
                {cursor + 1} / {queue.length}
              </span>
              {remainingRequeued > 0 ? (
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: '#D97706',
                    background: 'rgba(255, 159, 10, 0.14)',
                    padding: '3px 9px',
                    borderRadius: 999,
                  }}
                >
                  🔁 待回炉 {remainingRequeued}
                </span>
              ) : null}
              {streak >= 2 ? (
                <span
                  key={streak}
                  className="anim-pop"
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    color: '#EA580C',
                    background: 'rgba(251, 146, 60, 0.16)',
                    padding: '3px 10px',
                    borderRadius: 999,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Flame size={13} /> 连斩 ×{streak}
                </span>
              ) : null}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {xpPopText ? (
                <span key={burstKey} className="anim-pop" style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--good)' }}>
                  {xpPopText}
                </span>
              ) : null}
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
                {renderMasteryStars(curState?.level ?? 0, curState?.slashed)}
              </span>
            </div>
          </div>
          <div style={{ height: 4, borderRadius: 99, background: 'var(--surface-alt)', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${((cursor + 1) / Math.max(1, queue.length)) * 100}%`,
                background: 'var(--accent)',
                borderRadius: 99,
                transition: 'width 0.25s ease',
              }}
            />
          </div>
        </div>

        {requeueToast ? (
          <div
            className="anim-pop"
            style={{
              padding: '8px 14px',
              borderRadius: 14,
              background: 'rgba(255, 159, 10, 0.14)',
              color: '#B45309',
              fontSize: 12.5,
              fontWeight: 700,
              textAlign: 'center',
            }}
          >
            🔁 {requeueToast}
          </div>
        ) : null}

        {/* Clue Card + Options (2-Column Balanced Stage on Wide Tablet) */}
        <div className="tablet-split" style={{ alignItems: 'start' }}>
          {/* Left: Semantic Clue Card */}
          <div
            className={`card ${slashing ? 'idiom-card-slashing' : ''}`}
            style={{
              position: 'relative',
              overflow: 'hidden',
              padding: '20px 18px',
              borderRadius: 24,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            {slashing ? <div className="idiom-slash-beam" /> : null}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: 'var(--accent)',
                  background: 'var(--accent-soft)',
                  padding: '3.5px 10px',
                  borderRadius: 999,
                }}
              >
                {currentItem.idiom.isCustom
                  ? '个人记忆清单'
                  : `第${currentItem.idiom.groupIndex}组 · ${currentItem.idiom.subGroup}`}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {currentItem.isRequeued ? (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: '#D97706',
                      background: 'rgba(255, 159, 10, 0.14)',
                      padding: '2.5px 8px',
                      borderRadius: 999,
                    }}
                  >
                    🔁 回炉复考
                  </span>
                ) : null}
                {currentItem.idiom.tone ? (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '2.5px 8px',
                      borderRadius: 999,
                      background: toneColors(currentItem.idiom.tone).bg,
                      color: toneColors(currentItem.idiom.tone).fg,
                    }}
                  >
                    {currentItem.idiom.tone}
                  </span>
                ) : null}
              </div>
            </div>

            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
              根据公考核心释义与语境，选出最贴切的成语：
            </div>

            <div
              style={{
                fontSize: 16.5,
                fontWeight: 600,
                lineHeight: 1.7,
                color: 'var(--text)',
                background: 'var(--surface-elevated)',
                padding: '15px 15px',
                borderRadius: 18,
                boxShadow: 'var(--shadow-elevated)',
              }}
            >
              {quizQuestion.clueText}
            </div>

            {usedHint && !answered ? (
              <div
                className="anim-pop"
                style={{
                  padding: '10px 13px',
                  borderRadius: 14,
                  background: 'var(--accent-soft)',
                  fontSize: 13,
                  color: 'var(--accent)',
                  fontWeight: 600,
                  lineHeight: 1.5,
                }}
              >
                💡 首字线索：
                <strong>
                  「
                  {currentItem.idiom.word.length >= 4
                    ? `${currentItem.idiom.word[0]} _ _ ${currentItem.idiom.word[currentItem.idiom.word.length - 1]}`
                    : `${currentItem.idiom.word[0]} ${'_ '.repeat(Math.max(1, currentItem.idiom.word.length - 1)).trim()}`}
                  」
                </strong>
                {currentItem.idiom.examTip ? ` · 考点：${currentItem.idiom.examTip}` : ''}
              </div>
            ) : null}

            {/* Action buttons before answer */}
            {!answered ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9, marginTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-tonal btn-pill"
                  style={{ fontSize: 13, padding: '10px 12px' }}
                  disabled={usedHint}
                  onClick={() => {
                    triggerHaptic('light');
                    setUsedHint(true);
                  }}
                >
                  <Lightbulb size={14.5} /> {usedHint ? '已显示线索' : '提示一下'}
                </button>
                <button
                  type="button"
                  className="btn btn-pill"
                  style={{
                    fontSize: 13,
                    padding: '10px 12px',
                    color: 'var(--good)',
                    background: 'rgba(52, 199, 89, 0.12)',
                    border: 'none',
                    boxShadow: 'none',
                  }}
                  onClick={handleSlashCurrent}
                >
                  <Swords size={14.5} /> 太熟了，斩！
                </button>
              </div>
            ) : null}
          </div>

          {/* Right: 4 Confusable Choices + Instant Contrast Explanation */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 11, minWidth: 0 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {quizQuestion.options.map((opt, idx) => {
                const letter = String.fromCharCode(65 + idx);
                const isSelected = selectedOptionId === opt.idiom.id;
                const showGreen = answered && opt.isCorrect;
                const showRed = answered && isSelected && !opt.isCorrect;
                return (
                  <button
                    key={opt.idiom.id}
                    type="button"
                    disabled={answered}
                    onClick={() => handleSelectOption(opt.idiom.id, opt.isCorrect)}
                    className={`btn tile-pressable ${wrongShakeId === opt.idiom.id ? 'anim-shake' : ''}`}
                    style={{
                      position: 'relative',
                      overflow: 'visible',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      padding: '15px 14px',
                      borderRadius: 24,
                      gap: 5,
                      border: showGreen
                        ? '1.5px solid var(--good)'
                        : showRed
                          ? '1.5px solid var(--bad)'
                          : '0.5px solid var(--border)',
                      background: showGreen
                        ? 'rgba(52, 199, 89, 0.13)'
                        : showRed
                          ? 'rgba(255, 59, 48, 0.12)'
                          : 'var(--surface-elevated)',
                    }}
                  >
                    <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 999,
                          background: showGreen
                            ? 'var(--good)'
                            : showRed
                              ? 'var(--bad)'
                              : 'var(--accent-soft)',
                          color: showGreen || showRed ? '#fff' : 'var(--accent)',
                          fontSize: 12,
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {letter}
                      </span>
                      {showGreen ? <CheckCircle2 size={16} color="var(--good)" /> : null}
                      {showRed ? <XCircle size={16} color="var(--bad)" /> : null}
                    </div>
                    <div
                      style={{
                        fontSize: 20,
                        fontWeight: 800,
                        letterSpacing: '0.02em',
                        color: showGreen ? 'var(--good)' : showRed ? 'var(--bad)' : 'var(--text)',
                        marginTop: 2,
                      }}
                    >
                      {opt.idiom.word}
                    </div>
                    {answered ? (
                      <div
                        style={{
                          fontSize: 11,
                          color: 'var(--text-secondary)',
                          textAlign: 'left',
                          lineHeight: 1.4,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {opt.idiom.explanation}
                      </div>
                    ) : null}
                    {showGreen && isCorrectPick && burstKey > 0 ? <ShatterBurst burstKey={burstKey} /> : null}
                  </button>
                );
              })}
            </div>

            {/* Post-Answer Instant Discrimination Card */}
            {answered ? (
              <div className="card anim-pop" style={{ padding: '14px 16px', borderRadius: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 8 }}>
                  <XiaoAnMascotFx
                    mood={isCorrectPick ? (streak >= 3 ? 'streak' : 'happy') : 'oops'}
                    size="sm"
                    badge={isCorrectPick ? (streak >= 3 ? `×${streak}` : '✓') : '×'}
                  />
                  <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 16.5, fontWeight: 800, color: isCorrectPick ? 'var(--good)' : 'var(--bad)' }}>
                      {isCorrectPick ? '✓ 辨析精准！' : `× 正确答案：${currentItem.idiom.word}`}
                    </span>
                    {currentItem.idiom.examTip ? (
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: 'var(--accent)',
                          background: 'var(--accent-soft)',
                          padding: '2px 8px',
                          borderRadius: 999,
                        }}
                      >
                        {currentItem.idiom.examTip}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  <strong style={{ color: 'var(--text)' }}>{currentItem.idiom.word}：</strong>
                  {currentItem.idiom.explanation}
                </div>
                {currentItem.idiom.collocation ? (
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
                    <strong style={{ color: 'var(--text)' }}>常见搭配：</strong>
                    {currentItem.idiom.collocation}
                  </div>
                ) : null}
                {currentItem.idiom.distinction ? (
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                    <strong style={{ color: 'var(--text)' }}>相近区别：</strong>
                    {currentItem.idiom.distinction}
                  </div>
                ) : null}
                {currentItem.idiom.exampleSentence ? (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    <strong style={{ color: 'var(--text-secondary)' }}>语境例句：</strong>
                    {currentItem.idiom.exampleSentence}
                  </div>
                ) : null}
                <button
                  type="button"
                  className="btn btn-primary btn-pill"
                  style={{ width: '100%', marginTop: 13, padding: '12.5px' }}
                  onClick={() => advanceCursor()}
                >
                  {cursor + 1 >= queue.length ? '查看本轮斩词战报' : '下一词'} <ArrowRight size={15} />
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: 3D FLIP FLASHCARD MEMORY MODE (词语记忆卡片)
  // =========================================================================
  if (view === 'cards' && currentItem) {
    const idiom = currentItem.idiom;
    const curState = progress[idiom.id];
    const siblings = getSiblingIdioms(idiom, 5, customIdioms);
    const remainingRequeued = queue.slice(cursor + 1).filter((q) => q.isRequeued).length;

    return (
      <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
        <div className="ios-nav-bar">
          <button
            type="button"
            className="ios-back-btn"
            onClick={() => {
              clearPendingTimers();
              setView(studyOriginRef.current);
            }}
          >
            <ChevronLeft size={21} /> 退出
          </button>
          <span style={{ fontWeight: 700, fontSize: 16 }}>高频成语 · 记忆卡片</span>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 34, height: 34, color: soundEnabled ? 'var(--accent)' : 'var(--text-muted)' }}
            onClick={onToggleSound}
          >
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
        </div>

        {/* Progress Bar */}
        <div className="tabular" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '3px 10px', borderRadius: 999 }}>
              {cursor + 1} / {queue.length}
            </span>
            {remainingRequeued > 0 ? (
              <span style={{ fontSize: 11.5, fontWeight: 700, color: '#D97706', background: 'rgba(255,159,10,0.14)', padding: '3px 9px', borderRadius: 999 }}>
                🔁 回炉 {remainingRequeued}
              </span>
            ) : null}
            {streak >= 2 ? (
              <span className="anim-pop" style={{ fontSize: 12, fontWeight: 800, color: '#EA580C', background: 'rgba(251,146,60,0.16)', padding: '3px 9px', borderRadius: 999 }}>
                🔥 连记 ×{streak}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            className="chip"
            style={{ color: 'var(--good)', background: 'rgba(52,199,89,0.12)', fontSize: 12 }}
            onClick={handleSlashCurrent}
          >
            ⚔️ 直接斩
          </button>
        </div>

        {requeueToast ? (
          <div className="anim-pop" style={{ padding: '7px 12px', borderRadius: 14, background: 'rgba(255,159,10,0.14)', color: '#B45309', fontSize: 12, fontWeight: 700, textAlign: 'center' }}>
            🔁 {requeueToast}
          </div>
        ) : null}

        {/* Centered 3D Flip Card Stage */}
        <div className="tablet-game-stage" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            className="idiom-flip-scene"
            onClick={() => {
              triggerHaptic('light');
              setFlipped((f) => !f);
            }}
          >
            <div className={`idiom-flip-card ${flipped ? 'flipped' : ''} ${slashing ? 'idiom-card-slashing' : ''}`}>
              {/* Front Face */}
              <div className="idiom-flip-face idiom-flip-face--front">
                {slashing ? <div className="idiom-slash-beam" /> : null}
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 14 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '3px 10px', borderRadius: 999 }}>
                    {idiom.isCustom ? '个人记忆清单' : `第${idiom.groupIndex}组 · ${idiom.subGroup}`}
                  </span>
                  {currentItem.isRequeued ? (
                    <span style={{ fontSize: 11, fontWeight: 700, color: '#D97706', background: 'rgba(255,159,10,0.14)', padding: '2.5px 8px', borderRadius: 999 }}>
                      🔁 回炉巩固
                    </span>
                  ) : null}
                </div>

                <div style={{ fontSize: 42, fontWeight: 800, letterSpacing: '0.06em', color: 'var(--text)' }}>
                  {idiom.word}
                </div>

                <div className="tabular" style={{ marginTop: 12, fontSize: 13, color: 'var(--accent)', letterSpacing: '0.1em' }}>
                  {renderMasteryStars(curState?.level ?? 0, curState?.slashed)}
                </div>

                <div className="tabular" style={{ marginTop: 6, fontSize: 12, color: 'var(--text-muted)' }}>
                  {curState && curState.seenCount > 0
                    ? `历史对 ${curState.correctCount} 次 · 错 ${curState.wrongCount} 次`
                    : '新词首遇 · 先在脑中回想意思'}
                </div>

                <div
                  style={{
                    marginTop: 26,
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: 'var(--text-secondary)',
                    background: 'var(--surface-elevated)',
                    padding: '7px 16px',
                    borderRadius: 999,
                    boxShadow: 'var(--shadow-elevated)',
                  }}
                >
                  轻点卡片翻转查看释义与易混词
                </div>
              </div>

              {/* Back Face */}
              <div className="idiom-flip-face idiom-flip-face--back">
                <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent)' }}>{idiom.word}</span>
                  {idiom.tone ? (
                    <span
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        padding: '3px 9px',
                        borderRadius: 999,
                        background: toneColors(idiom.tone).bg,
                        color: toneColors(idiom.tone).fg,
                      }}
                    >
                      {idiom.tone}
                    </span>
                  ) : null}
                </div>

                <div
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    fontSize: 14.5,
                    lineHeight: 1.7,
                    color: 'var(--text)',
                    background: 'var(--surface-elevated)',
                    padding: '13px 14px',
                    borderRadius: 18,
                    boxShadow: 'var(--shadow-elevated)',
                  }}
                >
                  {idiom.explanation}
                </div>

                {idiom.examTip ? (
                  <div
                    style={{
                      width: '100%',
                      marginTop: 9,
                      textAlign: 'left',
                      fontSize: 12,
                      fontWeight: 700,
                      color: 'var(--accent)',
                      background: 'var(--accent-soft)',
                      padding: '7px 11px',
                      borderRadius: 14,
                    }}
                  >
                    🎯 高频考点：{idiom.examTip}
                  </div>
                ) : null}

                {idiom.collocation || idiom.distinction || idiom.exampleSentence ? (
                  <div
                    style={{
                      width: '100%',
                      marginTop: 8,
                      textAlign: 'left',
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                      background: 'var(--surface-elevated)',
                      padding: '9px 11px',
                      borderRadius: 14,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                      lineHeight: 1.5,
                    }}
                  >
                    {idiom.collocation ? (
                      <div>
                        <strong style={{ color: 'var(--text)' }}>常见搭配：</strong>
                        {idiom.collocation}
                      </div>
                    ) : null}
                    {idiom.distinction ? (
                      <div>
                        <strong style={{ color: 'var(--text)' }}>相近区别：</strong>
                        {idiom.distinction}
                      </div>
                    ) : null}
                    {idiom.exampleSentence ? (
                      <div style={{ color: 'var(--text-muted)' }}>
                        <strong style={{ color: 'var(--text-secondary)' }}>语境：</strong>
                        {idiom.exampleSentence}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {siblings.length > 0 ? (
                  <div style={{ width: '100%', marginTop: 11, textAlign: 'left' }} onClick={(e) => e.stopPropagation()}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
                      同组易混兄弟词（点击速比）：
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {siblings.map((sib) => {
                        const active = peekSibling?.id === sib.id;
                        return (
                          <button
                            key={sib.id}
                            type="button"
                            className={`chip ${active ? 'active' : ''}`}
                            style={{ padding: '4px 10px', fontSize: 12 }}
                            onClick={() => setPeekSibling(active ? null : sib)}
                          >
                            {sib.word}
                          </button>
                        );
                      })}
                    </div>
                    {peekSibling ? (
                      <div
                        className="anim-pop"
                        style={{
                          marginTop: 7,
                          fontSize: 12,
                          color: 'var(--text-secondary)',
                          background: 'var(--surface-elevated)',
                          padding: '8px 10px',
                          borderRadius: 14,
                          lineHeight: 1.5,
                        }}
                      >
                        <strong style={{ color: 'var(--text)' }}>{peekSibling.word}：</strong>
                        {peekSibling.explanation}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {/* 3-Button Baicizhan Self-Rating Row */}
          {!flipped ? (
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ width: '100%', padding: '14px', fontSize: 16.5 }}
              onClick={() => {
                triggerHaptic('light');
                setFlipped(true);
              }}
            >
              翻转看答案与考点
            </button>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: 9 }}>
              <button
                type="button"
                className="btn btn-pill tile-pressable"
                style={{
                  background: 'rgba(255, 59, 48, 0.12)',
                  color: 'var(--bad)',
                  border: 'none',
                  boxShadow: 'none',
                  padding: '13px 8px',
                  fontSize: 13.5,
                }}
                onClick={() => handleCardDecision('wrong')}
              >
                忘了 · 回炉
              </button>
              <button
                type="button"
                className="btn btn-pill tile-pressable"
                style={{
                  background: 'rgba(255, 159, 10, 0.14)',
                  color: '#B45309',
                  border: 'none',
                  boxShadow: 'none',
                  padding: '13px 8px',
                  fontSize: 13.5,
                }}
                onClick={() => handleCardDecision('fuzzy')}
              >
                有点模糊
              </button>
              <button
                type="button"
                className="btn btn-primary btn-pill tile-pressable"
                style={{
                  position: 'relative',
                  overflow: 'visible',
                  padding: '13px 10px',
                  fontSize: 14,
                }}
                onClick={() => handleCardDecision('correct')}
              >
                秒懂 · 记住了
                {burstKey > 0 ? <ShatterBurst burstKey={burstKey} /> : null}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 4: MAIN HUB (RANK + SMART LAUNCH + 66-GROUP SEARCHABLE LIBRARY)
  // =========================================================================
  if (view === 'hub') {
    const entries = [
      { title: '逻辑填空', meta: `${IDIOM_CONTEXT_DRILLS.length} 题`, target: 'context' as const, tint: '#007AFF', Icon: Sparkles },
      { title: '词语记忆', meta: `${summary.totalCount} 词`, target: 'memory' as const, tint: '#5856D6', Icon: Layers },
      { title: '易混词辨析', meta: `${CONFUSABLE_WORD_PAIRS.length} 组`, target: 'confusable' as const, tint: '#FF9500', Icon: Lightbulb },
      { title: '片段阅读', meta: `${READING_FRAGMENT_DRILLS.length} 题`, target: 'reading' as const, tint: '#34C759', Icon: BookOpen },
      { title: '语句表达', meta: `${VERBAL_SENTENCE_DRILLS.length} 题`, target: 'sentence' as const, tint: '#FF2D55', Icon: ArrowRight },
      { title: '十年真题词频', meta: '2017—2026', target: 'corpus' as const, tint: '#AF52DE', Icon: Search },
      { title: '成语与实词词库', meta: `${IDIOM_GROUPS.length} 组`, target: 'library' as const, tint: '#00A6A6', Icon: BookOpen },
    ];
    return (
      <div className="app-shell app-shell--no-tab subject-page">
        <div className="ios-nav-bar subject-nav">
          <button type="button" className="ios-back-btn" onClick={onBack}><ChevronLeft size={20} /> 学习</button>
          <span className="subject-nav__title">言语理解与表达</span>
          <button type="button" className="ios-back-btn" aria-label="查看内容核验" onClick={() => { setView('audit'); scrollPageToTop(false); }} style={{ fontSize: 12 }}>核验</button>
        </div>
        <div className="home-modules">
          {entries.map(({ title, meta, target, tint, Icon }) => (
            <button key={target} type="button" className="home-module" onClick={() => {
              triggerHaptic('light');
              if (target === 'context') setContextInitialTag('all');
              setView(target);
            }}>
              <span className="home-module__left">
                <span className="home-module__icon" style={{ background: tint }} aria-hidden="true"><Icon size={16} /></span>
                <span className="home-module__title">{title}</span>
              </span>
              <span className="home-module__right"><span className="home-module__meta tabular">{meta}</span><ChevronRight size={16} aria-hidden="true" /></span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (view === 'memory') {
    const hasStudyWords = buildIdiomStudyQueue(progress, { scope, count: 1, customIdioms }).length > 0;
    return (
      <div className="app-shell app-shell--no-tab subject-page">
        <div className="ios-nav-bar subject-nav">
          <button type="button" className="ios-back-btn" onClick={() => setView('hub')}><ChevronLeft size={20} /> 言语</button>
          <span className="subject-nav__title">词语记忆</span>
          <button type="button" className="btn btn-icon" onClick={onToggleSound} aria-label={soundEnabled ? '关闭音效' : '开启音效'}>{soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}</button>
        </div>
        <section className="card subject-settings" aria-label="记忆练习设置">
          <div className="subject-memory-progress">
            <span>已掌握 <strong className="tabular">{summary.masteredCount} / {summary.totalCount}</strong></span>
            <span className="tabular">今日 {summary.todayReviewedCount} 词</span>
          </div>
          <fieldset className="subject-fieldset">
            <legend>学习范围</legend>
            <div className="subject-options">
              {([
                { id: 'smart', label: '智能复习' },
                { id: 'due', label: `待复习 ${summary.dueCount}` },
                { id: 'weak', label: `易错 ${summary.weakCount}` },
                { id: 'new', label: '新词' },
                ...(customIdioms.length > 0 ? [{ id: 'custom', label: `个人清单 ${customIdioms.length}` }] : []),
              ] as { id: StudyQueueScope; label: string }[]).map((item) => (
                <button key={item.id} type="button" className={`chip ${scope === item.id ? 'active' : ''}`} aria-pressed={scope === item.id} onClick={() => setScope(item.id)}>{item.label}</button>
              ))}
            </div>
          </fieldset>
          <fieldset className="subject-fieldset">
            <legend>每轮词量</legend>
            <div className="subject-options">
              {[10, 15, 20, 30].map((n) => <button key={n} type="button" className={`chip ${roundSize === n ? 'active' : ''}`} aria-pressed={roundSize === n} onClick={() => setRoundSize(n)}>{n} 词</button>)}
            </div>
          </fieldset>
          {!hasStudyWords ? <p className="subject-stats" role="status">当前范围暂无待学词，可切换学习范围。</p> : null}
          <button type="button" className="btn btn-primary btn-pill" disabled={!hasStudyWords} onClick={() => startSession('quiz', scope)}><Swords size={16} /> 释义辨析闯关</button>
          <button type="button" className="btn btn-tonal btn-pill" disabled={!hasStudyWords} onClick={() => startSession('cards', scope)}><Layers size={16} /> 翻转记忆卡片</button>
        </section>
        <button type="button" className="home-module" onClick={() => setView('library')}>
          <span className="home-module__title">词库与个人清单</span><ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div className="app-shell app-shell--no-tab subject-page">
      <div className="ios-nav-bar subject-nav">
        <button type="button" className="ios-back-btn" onClick={() => setView('hub')}><ChevronLeft size={20} /> 言语</button>
        <span className="subject-nav__title">成语与实词词库</span>
        <button type="button" className="btn btn-icon" onClick={() => openAddCustomModal()} aria-label="记入个人词条"><Plus size={18} /></button>
      </div>

      {/* Paginated themed library and personal memory list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
            <Search
              size={15}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
            />
            <input
              className="input-field"
              style={{ paddingLeft: 35, paddingTop: 9, paddingBottom: 9, fontSize: 13.5 }}
              placeholder={`搜索 ${summary.totalCount} 个词条、个人摘录或释义`}
              value={searchQuery}
              aria-label="搜索成语词库"
              onChange={(e) => { setSearchQuery(e.target.value); setLibraryPage(0); setExpandedGroup(null); }}
            />
          </div>
          <select className="input-field" aria-label="词库筛选" value={libFilter} onChange={(e) => {
            setSearchQuery('');
            setLibFilter(e.target.value as typeof libFilter);
            setLibraryPage(0);
            setExpandedGroup(null);
          }}>
            <option value="groups">{IDIOM_GROUPS.length} 组主题</option>
            <option value="custom">个人清单 ({customIdioms.length})</option>
            <option value="due">待复习 ({summary.dueCount})</option>
            <option value="weak">易错 ({summary.weakCount})</option>
            <option value="unseen">未学</option>
            <option value="slashed">已斩 ({summary.slashedCount})</option>
          </select>
        </div>

        {/* Search Results or Status Filtered List */}
        {searchQuery.trim() || libFilter !== 'groups' ? (
          filteredLibrary.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '26px 12px', fontSize: 13, color: 'var(--text-muted)' }}>
              {libFilter === 'custom' && !searchQuery.trim() ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                  <span>在粉笔刷题或看课时遇到的陌生词、易混概念，可以随手记进这里，会自动进入你的每日复习队列。</span>
                  <button
                    type="button"
                    className="btn btn-primary btn-pill"
                    style={{ padding: '8px 16px', fontSize: 13 }}
                    onClick={() => openAddCustomModal()}
                  >
                    <Plus size={14} /> 添加第一个个人词条
                  </button>
                </div>
              ) : (
                '当前筛选下暂无成语，先开启一轮「辨析闯关」或「记忆卡片」积累进度吧'
              )}
            </div>
          ) : (
            <div className="tablet-2col" style={{ gap: 8 }}>
              {filteredLibrary.slice(currentLibraryPage * 8, (currentLibraryPage + 1) * 8).map((entry) => {
                const st = progress[entry.id];
                return (
                  <div
                    key={entry.id}
                    className="card"
                    style={{
                      padding: '11px 13px',
                      borderRadius: 18,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <button type="button" className="subject-group-toggle" style={{ flex: 1, justifyContent: 'flex-start', minWidth: 0 }} onClick={() => setInspectIdiom(entry)}>
                        <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{entry.word}</span>
                        <span
                          style={{
                            fontSize: 10.5,
                            color: entry.isCustom ? 'var(--accent)' : 'var(--text-muted)',
                            fontWeight: entry.isCustom ? 700 : 500,
                          }}
                        >
                          {entry.isCustom ? '个人清单' : `第${entry.groupIndex}组`}
                        </span>
                      </button>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="tabular" style={{ fontSize: 11, color: 'var(--accent)' }}>
                          {renderMasteryStars(st?.level ?? 0, st?.slashed)}
                        </span>
                        {st?.slashed ? (
                          <button
                            type="button"
                            className="chip"
                            style={{ padding: '2px 8px', fontSize: 10.5 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onReviveIdiom(entry.id);
                            }}
                          >
                            复活重学
                          </button>
                        ) : null}
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        lineHeight: 1.5,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {entry.explanation}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          /* Themed groups are expanded one at a time. */
          <div className="tablet-2col" style={{ gap: 9 }}>
            {IDIOM_GROUPS.slice(currentLibraryPage * 8, (currentLibraryPage + 1) * 8).map((grp) => {
              const words = getIdiomsByGroup(grp.index);
              const masteredInGrp = words.filter((w) => {
                const st = progress[w.id];
                return st && (st.slashed || st.level >= 4);
              }).length;
              const isOpen = expandedGroup === grp.index;
              return (
                <div
                  key={grp.index}
                  className="card"
                  style={{ borderRadius: 18, padding: '11px 13px', display: 'flex', flexDirection: 'column', gap: 8 }}
                >
                  <button
                    type="button"
                    className="subject-group-toggle"
                    aria-expanded={isOpen}
                    onClick={() => setExpandedGroup(isOpen ? null : grp.index)}
                  >
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: 'block', fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>
                        <span className="tabular" style={{ color: 'var(--accent)', marginRight: 5 }}>
                          {String(grp.index).padStart(2, '0')}
                        </span>
                        {grp.title}
                      </span>
                      <span className="tabular" style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>
                        共 {words.length} 词 · 已掌握 {masteredInGrp}/{words.length}
                      </span>
                    </span>
                    {isOpen ? <ChevronUp size={16} color="var(--text-muted)" /> : <ChevronDown size={16} color="var(--text-muted)" />}
                  </button>

                  {isOpen ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4, borderTop: '0.5px solid var(--border)' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {words.map((w) => {
                          const st = progress[w.id];
                          const isMastered = st && (st.slashed || st.level >= 4);
                          const isWeak = isIdiomWeak(st);
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() => setInspectIdiom(w)}
                              style={{
                                border: '0.5px solid var(--border)',
                                borderRadius: 10,
                                padding: '5px 9px',
                                fontSize: 12.5,
                                fontWeight: 600,
                                cursor: 'pointer',
                                background: isMastered
                                  ? 'rgba(52, 199, 89, 0.12)'
                                  : isWeak
                                    ? 'rgba(255, 59, 48, 0.1)'
                                    : 'var(--surface-elevated)',
                                color: isMastered
                                  ? 'var(--good)'
                                  : isWeak
                                    ? 'var(--bad)'
                                    : 'var(--text)',
                              }}
                            >
                              {w.word}
                            </button>
                          );
                        })}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-pill"
                          style={{ padding: '8px 10px', fontSize: 12.5 }}
                          onClick={() => startSession('quiz', 'group', grp.index)}
                        >
                          <Sparkles size={13.5} /> 闯关本组
                        </button>
                        <button
                          type="button"
                          className="btn btn-tonal btn-pill"
                          style={{ padding: '8px 10px', fontSize: 12.5 }}
                          onClick={() => startSession('cards', 'group', grp.index)}
                        >
                          <BookOpen size={13.5} /> 卡片刷本组
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <nav className="subject-pagination" aria-label="成语词库分页">
        <button type="button" className="btn btn-tonal btn-pill" disabled={currentLibraryPage === 0} onClick={() => { setLibraryPage(currentLibraryPage - 1); setExpandedGroup(null); scrollPageToTop(false); }}>上一页</button>
        <span className="tabular" aria-live="polite">{currentLibraryPage + 1} / {libraryPageCount} · {libraryCount} {libraryIsWordList ? '词' : '组'}</span>
        <button type="button" className="btn btn-tonal btn-pill" disabled={currentLibraryPage + 1 >= libraryPageCount} onClick={() => { setLibraryPage(currentLibraryPage + 1); setExpandedGroup(null); scrollPageToTop(false); }}>下一页</button>
      </nav>

      {/* Word Quick-Inspect Contrast Modal */}
      {inspectIdiom ? (
        <div className="modal-backdrop" onClick={() => setInspectIdiom(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent)' }}>{inspectIdiom.word}</span>
                {inspectIdiom.tone ? (
                  <span
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      padding: '2.5px 9px',
                      borderRadius: 999,
                      background: toneColors(inspectIdiom.tone).bg,
                      color: toneColors(inspectIdiom.tone).fg,
                    }}
                  >
                    {inspectIdiom.tone}
                  </span>
                ) : null}
              </div>
              <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={() => setInspectIdiom(null)}>
                <X size={15} />
              </button>
            </div>

            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8 }}>
              {inspectIdiom.isCustom
                ? '个人记忆清单 · 我的摘录'
                : `第${inspectIdiom.groupIndex}组 · ${inspectIdiom.groupTitle} / ${inspectIdiom.subGroup}`}
            </div>
            <div style={{ fontSize: 14.5, lineHeight: 1.7, color: 'var(--text)', background: 'var(--surface)', padding: '13px 14px', borderRadius: 18 }}>
              {inspectIdiom.explanation}
            </div>
            {inspectIdiom.examTip ? (
              <div style={{ marginTop: 9, fontSize: 12.5, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '7px 11px', borderRadius: 14 }}>
                🎯 考点侧重：{inspectIdiom.examTip}
              </div>
            ) : null}

            {inspectIdiom.collocation || inspectIdiom.distinction || inspectIdiom.exampleSentence ? (
              <div
                style={{
                  marginTop: 9,
                  fontSize: 12.5,
                  color: 'var(--text-secondary)',
                  background: 'var(--surface)',
                  padding: '10px 12px',
                  borderRadius: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 5,
                  lineHeight: 1.5,
                }}
              >
                {inspectIdiom.collocation ? (
                  <div>
                    <strong style={{ color: 'var(--text)' }}>常见搭配：</strong>
                    {inspectIdiom.collocation}
                  </div>
                ) : null}
                {inspectIdiom.distinction ? (
                  <div>
                    <strong style={{ color: 'var(--text)' }}>相近区别：</strong>
                    {inspectIdiom.distinction}
                  </div>
                ) : null}
                {inspectIdiom.exampleSentence ? (
                  <div style={{ color: 'var(--text-muted)' }}>
                    <strong style={{ color: 'var(--text-secondary)' }}>短语境：</strong>
                    {inspectIdiom.exampleSentence}
                  </div>
                ) : null}
              </div>
            ) : null}

            {inspectIdiom.sourceRefs?.length ? <details style={{ marginTop: 12, fontSize: 12, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
              <summary style={{ cursor: 'pointer', color: 'var(--accent)' }}>来源与复核</summary>
              {inspectIdiom.dictionaryExcerpts?.map((text, index) => <p key={index}>词典原文 {index + 1} · {text}</p>)}
              {inspectIdiom.sourceRefs.map((source) => <p key={source.label}>{source.label} · {source.location}</p>)}
              {inspectIdiom.review ? <p>复核日期 {inspectIdiom.review.checkedAt} · {inspectIdiom.review.revision}</p> : null}
            </details> : null}

            <div className="subject-options" style={{ marginTop: 12 }}>
              {IDIOM_CONTEXT_DRILLS.some(drill => drill.options.some(option => option.split(/\s+/).includes(inspectIdiom.word))) ? <button type="button" className="btn btn-primary btn-pill" onClick={() => {
                contextOriginRef.current = 'library'; setContextInitialWords([inspectIdiom.word]); setContextInitialTag('all'); setInspectIdiom(null); setView('context'); scrollPageToTop(false);
              }}>练本词语境</button> : null}
              {CONFUSABLE_WORD_PAIRS.some(pair => pair.left === inspectIdiom.word || pair.right === inspectIdiom.word) ? <button type="button" className="btn btn-tonal btn-pill" onClick={() => {
                setConfusableQuery(inspectIdiom.word); setConfusablePage(0); setInspectIdiom(null); setView('confusable'); scrollPageToTop(false);
              }}>查看相关辨析</button> : null}
            </div>

            {getSiblingIdioms(inspectIdiom, 6, customIdioms).length > 0 ? (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
                  {inspectIdiom.isCustom ? '我的其他词条' : inspectIdiom.relatedWords ? '相关词语' : '同组近义易混词'}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {getSiblingIdioms(inspectIdiom, 6, customIdioms).map((sib) => (
                    <button
                      key={sib.id}
                      type="button"
                      className="chip"
                      style={{ padding: '4px 10px', fontSize: 12 }}
                      onClick={() => setInspectIdiom(sib)}
                    >
                      {sib.word}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 14 }}>
              {progress[inspectIdiom.id]?.slashed ? (
                <button
                  type="button"
                  className="btn btn-tonal btn-pill"
                  onClick={() => {
                    onReviveIdiom(inspectIdiom.id);
                    setInspectIdiom(null);
                  }}
                >
                  复活加入复习
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-tonal btn-pill"
                  style={{ color: 'var(--good)' }}
                  onClick={() => {
                    playSlashSound(soundEnabled);
                    onRecordOutcome(inspectIdiom.id, 'slash', 1, 'cards');
                    setInspectIdiom(null);
                  }}
                >
                  <Swords size={14} /> 标为已斩
                </button>
              )}
              {inspectIdiom.isCustom ? (
                <button
                  type="button"
                  className="btn btn-pill"
                  style={{ color: 'var(--bad)', background: 'rgba(255,59,48,0.1)', border: 'none', boxShadow: 'none' }}
                  onClick={() => {
                    onDeleteCustomIdiom(inspectIdiom.id);
                    setInspectIdiom(null);
                  }}
                >
                  <Trash2 size={14} /> 删除此词条
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary btn-pill"
                  onClick={() => {
                    const gIdx = inspectIdiom.groupIndex;
                    setInspectIdiom(null);
                    startSession('quiz', 'group', gIdx);
                  }}
                >
                  刷第{inspectIdiom.groupIndex}组
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Add Personal Memory Word / Concept Sheet (Strict Real-Time Dedup) */}
      {addCustomModalNode}
    </div>
  );
};
