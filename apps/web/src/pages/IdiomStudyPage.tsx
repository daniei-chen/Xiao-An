import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Flame,
  Layers,
  Lightbulb,
  RotateCcw,
  Search,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import {
  IDIOM_GROUPS,
  IDIOM_LIBRARY,
  IdiomEntry,
  IdiomMemoryState,
  IdiomQuizQuestion,
  IdiomReviewOutcome,
  PracticeRecord,
  StudyQueueScope,
  buildIdiomStudyQueue,
  computeIdiomSummary,
  generateIdiomQuizQuestion,
  getIdiomsByGroup,
  getSiblingIdioms,
  isIdiomDue,
  isIdiomWeak,
  uid,
} from '@xingce/core';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { scrollPageToTop } from '../utils/scroll';
import {
  playRecordBreakSound,
  playSlashSound,
  playStageChime,
  playTilePopSound,
  playWrongSound,
} from '../utils/sound';
import { ShatterBurst } from './cognitive/CognitiveFx';

interface IdiomStudyPageProps {
  progress: Record<string, IdiomMemoryState>;
  xp: number;
  bestStreak: number;
  soundEnabled: boolean;
  initialMode?: 'hub' | 'quiz' | 'cards';
  onToggleSound: () => void;
  onRecordOutcome: (
    idiomId: string,
    outcome: IdiomReviewOutcome,
    sessionStreak: number
  ) => { nextState: IdiomMemoryState; xpDelta: number; shouldRequeue: boolean };
  onReviveIdiom: (idiomId: string) => void;
  onSavePracticeRecord: (record: PracticeRecord) => void;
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
  progress,
  xp,
  bestStreak,
  soundEnabled,
  initialMode = 'hub',
  onToggleSound,
  onRecordOutcome,
  onReviveIdiom,
  onSavePracticeRecord,
  onBack,
}) => {
  const [view, setView] = useState<'hub' | 'quiz' | 'cards' | 'summary'>('hub');
  const [scope, setScope] = useState<StudyQueueScope>('smart');
  const [roundSize, setRoundSize] = useState<number>(15);
  const [activeGroupIdx, setActiveGroupIdx] = useState<number | undefined>(undefined);

  // Library browser state
  const [searchQuery, setSearchQuery] = useState('');
  const [libFilter, setLibFilter] = useState<'groups' | 'due' | 'weak' | 'unseen' | 'slashed'>('groups');
  const [expandedGroup, setExpandedGroup] = useState<number | null>(1);
  const [inspectIdiom, setInspectIdiom] = useState<IdiomEntry | null>(null);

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

  const autoLaunchedRef = useRef(false);

  const summary = useMemo(
    () => computeIdiomSummary(progress, xp, bestStreak),
    [progress, xp, bestStreak]
  );

  // Hardware back navigation
  useEffect(() => {
    return registerBackHandler(() => {
      if (inspectIdiom) {
        setInspectIdiom(null);
        return true;
      }
      if (view !== 'hub') {
        setView('hub');
        scrollPageToTop(false);
        return true;
      }
      onBack();
      return true;
    });
  }, [inspectIdiom, view, onBack]);

  const startSession = (
    targetMode: 'quiz' | 'cards',
    targetScope: StudyQueueScope = scope,
    groupIdx?: number
  ) => {
    triggerHaptic('light');
    const words = buildIdiomStudyQueue(progress, {
      scope: targetScope,
      count: groupIdx ? Math.min(30, getIdiomsByGroup(groupIdx).length) : roundSize,
      groupIndex: groupIdx,
    });
    if (words.length === 0) return;
    const items: SessionItem[] = words.map((idiom) => ({ idiom, isRequeued: false }));
    setSessionMode(targetMode);
    setActiveGroupIdx(groupIdx);
    setQueue(items);
    setCursor(0);
    setStreak(0);
    setSessionBestStreak(0);
    setSessionXp(0);
    setSessionStartMs(Date.now());
    setSummaryRows({});
    setSelectedOptionId(null);
    setUsedHint(false);
    setFlipped(false);
    setPeekSibling(null);
    setRequeueToast(null);
    setSlashing(false);
    setQuizQuestion(targetMode === 'quiz' ? generateIdiomQuizQuestion(items[0].idiom) : null);
    setView(targetMode);
    scrollPageToTop(false);
  };

  useEffect(() => {
    if (autoLaunchedRef.current) return;
    if (initialMode === 'quiz' || initialMode === 'cards') {
      autoLaunchedRef.current = true;
      startSession(initialMode, 'smart');
    }
  }, [initialMode]);

  const currentItem = queue[cursor] ?? null;

  const triggerXpPop = (text: string) => {
    setXpPopText(text);
    window.setTimeout(() => setXpPopText((cur) => (cur === text ? null : cur)), 900);
  };

  const applyOutcome = (idiom: IdiomEntry, outcome: IdiomReviewOutcome) => {
    const isPositive = outcome === 'correct' || outcome === 'slash' || outcome === 'hint_correct';
    const nextStreak = outcome === 'correct' || outcome === 'slash' ? streak + 1 : 0;
    const nextBest = Math.max(sessionBestStreak, nextStreak);
    setStreak(nextStreak);
    setSessionBestStreak(nextBest);

    const res = onRecordOutcome(idiom.id, outcome, nextStreak);
    setSessionXp((x) => x + res.xpDelta);
    if (res.xpDelta > 0) triggerXpPop(`+${res.xpDelta} XP`);

    setSummaryRows((prev) => {
      const existing = prev[idiom.id];
      return {
        ...prev,
        [idiom.id]: {
          idiom,
          firstTryCorrect: existing ? existing.firstTryCorrect : isPositive,
          requeuedCount: (existing?.requeuedCount ?? 0) + (res.shouldRequeue ? 1 : 0),
          finalOutcome: outcome,
          nextLabel: formatNextReviewLabel(res.nextState),
        },
      };
    });

    if (res.shouldRequeue) {
      // Baicizhan magic: re-insert missed/fuzzy idiom 2~3 cards ahead in the active round!
      setQueue((prev) => {
        const insertAt = Math.min(prev.length, cursor + 3);
        const copy = [...prev];
        copy.splice(insertAt, 0, { idiom, isRequeued: true });
        return copy;
      });
      setRequeueToast(`已加入本轮回炉队列 · 稍后再考你「${idiom.word}」`);
      window.setTimeout(() => setRequeueToast(null), 2100);
    }
    return { nextStreak, res };
  };

  const advanceCursor = (forcedQueueLen?: number) => {
    const len = forcedQueueLen ?? queue.length;
    const nextIdx = cursor + 1;
    if (nextIdx >= len) {
      // Finish round & record into PracticeRecord for Review stats
      const rows = Object.values(summaryRows);
      const totalUnique = Math.max(1, rows.length);
      const rightUnique = rows.filter((r) => r.firstTryCorrect).length;
      onSavePracticeRecord({
        id: uid('rec'),
        timestamp: Date.now(),
        category: 'idioms',
        subType: sessionMode === 'quiz' ? 'idiom_quiz' : 'idiom_cards',
        subTypeLabel:
          activeGroupIdx !== undefined
            ? `成语第${activeGroupIdx}组`
            : sessionMode === 'quiz'
              ? '逻辑填空辨析闯关'
              : '高频成语记忆卡片',
        totalCount: totalUnique,
        correctCount: rightUnique,
        durationMs: Math.max(1000, Date.now() - sessionStartMs),
      });
      if (rightUnique / totalUnique >= 0.85) playRecordBreakSound(soundEnabled);
      else playStageChime(soundEnabled);
      setView('summary');
      scrollPageToTop(false);
      return;
    }

    const nextItem = queue[nextIdx];
    setCursor(nextIdx);
    setSelectedOptionId(null);
    setUsedHint(false);
    setWrongShakeId(null);
    setFlipped(false);
    setPeekSibling(null);
    setSlashing(false);
    if (sessionMode === 'quiz' && nextItem) {
      setQuizQuestion(generateIdiomQuizQuestion(nextItem.idiom));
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
    if (!currentItem || slashing) return;
    setSlashing(true);
    playSlashSound(soundEnabled);
    triggerHaptic('success');
    setBurstKey(Date.now());
    applyOutcome(currentItem.idiom, 'slash');
    window.setTimeout(() => {
      advanceCursor();
    }, 420);
  };

  // Flashcard decision buttons
  const handleCardDecision = (outcome: 'wrong' | 'fuzzy' | 'correct') => {
    if (!currentItem) return;
    const { res } = applyOutcome(currentItem.idiom, outcome);
    if (outcome === 'correct') {
      setBurstKey(Date.now());
      playTilePopSound(soundEnabled, Math.min(7, streak + 1));
      triggerHaptic('success');
    } else if (outcome === 'wrong') {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
    } else {
      triggerHaptic('light');
    }
    const nextLen = queue.length + (res.shouldRequeue ? 1 : 0);
    window.setTimeout(() => advanceCursor(nextLen), outcome === 'correct' ? 240 : 180);
  };

  // Filtered list for Library Browser
  const filteredLibrary = useMemo(() => {
    const q = searchQuery.trim();
    if (q) {
      return IDIOM_LIBRARY.filter(
        (e) =>
          e.word.includes(q) ||
          e.explanation.includes(q) ||
          e.groupTitle.includes(q) ||
          e.subGroup.includes(q)
      ).slice(0, 60);
    }
    if (libFilter === 'due') {
      return IDIOM_LIBRARY.filter((e) => isIdiomDue(progress[e.id]));
    }
    if (libFilter === 'weak') {
      return IDIOM_LIBRARY.filter((e) => isIdiomWeak(progress[e.id]));
    }
    if (libFilter === 'unseen') {
      return IDIOM_LIBRARY.filter((e) => !progress[e.id] || progress[e.id].seenCount === 0).slice(0, 80);
    }
    if (libFilter === 'slashed') {
      return IDIOM_LIBRARY.filter((e) => progress[e.id]?.slashed);
    }
    return [];
  }, [searchQuery, libFilter, progress]);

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
          <button type="button" className="ios-back-btn" onClick={() => setView('hub')}>
            <ChevronLeft size={21} /> 词库主页
          </button>
          <span style={{ fontWeight: 700, fontSize: 16.5 }}>本轮斩词战报</span>
          <div style={{ width: 54 }} />
        </div>

        <div className="card card-blue anim-pop" style={{ textAlign: 'center', padding: '24px 18px', borderRadius: 26 }}>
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
              fontSize: 48,
              fontWeight: 800,
              letterSpacing: '-0.04em',
              color: acc >= 80 ? 'var(--good)' : 'var(--accent)',
              marginTop: 8,
              lineHeight: 1.05,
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
            <div style={{ background: 'var(--surface-elevated)', borderRadius: 15, padding: '10px 8px', boxShadow: 'var(--shadow-elevated)' }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--good)' }}>{firstTryRight}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>首遍秒杀</div>
            </div>
            <div style={{ background: 'var(--surface-elevated)', borderRadius: 15, padding: '10px 8px', boxShadow: 'var(--shadow-elevated)' }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#D97706' }}>{conqueredMistakes}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>回炉攻克</div>
            </div>
            <div style={{ background: 'var(--surface-elevated)', borderRadius: 15, padding: '10px 8px', boxShadow: 'var(--shadow-elevated)' }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent)' }}>🔥 {sessionBestStreak}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>最高连斩</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-pill" onClick={() => setView('hub')}>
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
                  lineHeight: 1.45,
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
          <button type="button" className="ios-back-btn" onClick={() => setView('hub')}>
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
                第{currentItem.idiom.groupIndex}组 · {currentItem.idiom.subGroup}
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
                lineHeight: 1.65,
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
                💡 首字线索：<strong>「{currentItem.idiom.word[0]} _ _ {currentItem.idiom.word[3]}」</strong>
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
                      borderRadius: 20,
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
                        fontSize: 19,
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
                          lineHeight: 1.38,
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
              <div className="card anim-pop" style={{ padding: '14px 16px', borderRadius: 22 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontSize: 15.5, fontWeight: 800, color: isCorrectPick ? 'var(--good)' : 'var(--bad)' }}>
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
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  <strong style={{ color: 'var(--text)' }}>{currentItem.idiom.word}：</strong>
                  {currentItem.idiom.explanation}
                </div>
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
    const siblings = getSiblingIdioms(idiom, 5);
    const remainingRequeued = queue.slice(cursor + 1).filter((q) => q.isRequeued).length;

    return (
      <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
        <div className="ios-nav-bar">
          <button type="button" className="ios-back-btn" onClick={() => setView('hub')}>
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
          <div className="anim-pop" style={{ padding: '7px 12px', borderRadius: 12, background: 'rgba(255,159,10,0.14)', color: '#B45309', fontSize: 12, fontWeight: 700, textAlign: 'center' }}>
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
                    第{idiom.groupIndex}组 · {idiom.subGroup}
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
                  <span style={{ fontSize: 22, fontWeight: 800, color: 'var(--accent)' }}>{idiom.word}</span>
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
                    lineHeight: 1.65,
                    color: 'var(--text)',
                    background: 'var(--surface-elevated)',
                    padding: '13px 14px',
                    borderRadius: 16,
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
                      borderRadius: 12,
                    }}
                  >
                    🎯 高频考点：{idiom.examTip}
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
                          borderRadius: 12,
                          lineHeight: 1.45,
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
              style={{ width: '100%', padding: '14px', fontSize: 15.5 }}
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
  const masterPct = Math.round((summary.masteredCount / Math.max(1, summary.totalCount)) * 100);

  return (
    <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={21} /> 返回
        </button>
        <span style={{ fontWeight: 700, fontSize: 16.5, letterSpacing: '-0.02em' }}>逻辑填空 · 高频成语</span>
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

      {/* Top Hero Dashboard + Mode Launcher (2-Col on Tablet) */}
      <div className="tablet-2col" style={{ gap: 14, alignItems: 'stretch' }}>
        {/* Left: Rank + Progress Hero */}
        <div className="card card-blue" style={{ padding: 18, borderRadius: 24, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 13 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <span
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 13,
                  background: 'var(--surface-elevated)',
                  boxShadow: 'var(--shadow-elevated)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 20,
                }}
              >
                {summary.rank.badge}
              </span>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>
                  {summary.rank.title}
                </div>
                <div className="tabular" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  经验 {summary.xp} XP · 最高连斩 🔥{summary.bestStreak}
                </div>
              </div>
            </div>
            <span
              className="tabular"
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: 'var(--accent)',
                background: 'var(--surface-elevated)',
                padding: '4px 10px',
                borderRadius: 999,
                boxShadow: 'var(--shadow-elevated)',
              }}
            >
              66 组 · {summary.totalCount} 词
            </span>
          </div>

          {/* Mastery Progress Bar */}
          <div>
            <div className="tabular" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 600, marginBottom: 5 }}>
              <span style={{ color: 'var(--text-secondary)' }}>已掌握 / 牢记成语</span>
              <span style={{ color: 'var(--accent)' }}>
                {summary.masteredCount} / {summary.totalCount} ({masterPct}%)
              </span>
            </div>
            <div style={{ height: 7, borderRadius: 99, background: 'rgba(0, 122, 255, 0.14)', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${Math.max(2, masterPct)}%`,
                  background: 'linear-gradient(90deg, #007AFF 0%, #34C759 100%)',
                  borderRadius: 99,
                  transition: 'width 0.35s ease',
                }}
              />
            </div>
          </div>

          <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 7 }}>
            {[
              { label: '今日已刷', value: summary.todayReviewedCount, color: 'var(--text)' },
              { label: '待复习', value: summary.dueCount, color: summary.dueCount > 0 ? '#D97706' : 'var(--good)' },
              { label: '易错词', value: summary.weakCount, color: summary.weakCount > 0 ? 'var(--bad)' : 'var(--text-muted)' },
              { label: '已斩', value: summary.slashedCount, color: 'var(--good)' },
            ].map((k) => (
              <div
                key={k.label}
                style={{
                  background: 'var(--surface-elevated)',
                  borderRadius: 14,
                  padding: '8px 6px',
                  textAlign: 'center',
                  boxShadow: 'var(--shadow-elevated)',
                }}
              >
                <div style={{ fontSize: 17, fontWeight: 800, color: k.color }}>{k.value}</div>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 1 }}>{k.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Smart Plan Launcher */}
        <div className="card" style={{ padding: 18, borderRadius: 24, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
              艾宾浩斯智能排课（对错记忆 · 到期自动重推）
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {(
                [
                  { id: 'smart', label: '智能每日计划' },
                  { id: 'due', label: `待复习 (${summary.dueCount})` },
                  { id: 'weak', label: `易错回炉 (${summary.weakCount})` },
                  { id: 'new', label: '专攻新词' },
                ] as { id: StudyQueueScope; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`chip ${scope === item.id ? 'active' : ''}`}
                  style={{ padding: '5px 11px', fontSize: 12 }}
                  onClick={() => setScope(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>每轮词量</span>
            <div className="tabular" style={{ display: 'flex', gap: 6 }}>
              {[10, 15, 20, 30].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`chip ${roundSize === n ? 'active' : ''}`}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => setRoundSize(n)}
                >
                  {n}词
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button
              type="button"
              className="btn btn-primary btn-pill tile-pressable"
              style={{ padding: '13.5px 10px', fontSize: 14.5 }}
              onClick={() => startSession('quiz', scope)}
            >
              <Sparkles size={16} /> 辨析闯关
            </button>
            <button
              type="button"
              className="btn btn-pill tile-pressable"
              style={{ padding: '13.5px 10px', fontSize: 14.5, color: 'var(--accent)' }}
              onClick={() => startSession('cards', scope)}
            >
              <Layers size={16} /> 记忆卡片
            </button>
          </div>
        </div>
      </div>

      {/* Search & 66-Group Library Browser */}
      <div className="card" style={{ padding: '14px 15px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 11 }}>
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
              placeholder="搜索 686 个高频成语、释义或考点（如：侧重、贬义、源远流长）"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="pill-scroll" style={{ padding: 0 }}>
            {(
              [
                { id: 'groups', label: '66 组主题' },
                { id: 'due', label: `待复习(${summary.dueCount})` },
                { id: 'weak', label: `易错(${summary.weakCount})` },
                { id: 'unseen', label: '未学' },
                { id: 'slashed', label: `已斩(${summary.slashedCount})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                className={`chip ${libFilter === f.id && !searchQuery ? 'active' : ''}`}
                style={{ padding: '5px 11px', fontSize: 12 }}
                onClick={() => {
                  setSearchQuery('');
                  setLibFilter(f.id);
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Search Results or Status Filtered List */}
        {searchQuery.trim() || libFilter !== 'groups' ? (
          filteredLibrary.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '26px 12px', fontSize: 13, color: 'var(--text-muted)' }}>
              当前筛选下暂无成语，先开启一轮「辨析闯关」或「记忆卡片」积累进度吧
            </div>
          ) : (
            <div className="tablet-2col" style={{ gap: 8 }}>
              {filteredLibrary.map((entry) => {
                const st = progress[entry.id];
                return (
                  <div
                    key={entry.id}
                    className="surface-pill"
                    style={{
                      padding: '11px 13px',
                      borderRadius: 16,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                    onClick={() => setInspectIdiom(entry)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <span style={{ fontSize: 15.5, fontWeight: 800, color: 'var(--text)' }}>{entry.word}</span>
                        <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>第{entry.groupIndex}组</span>
                      </div>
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
                        lineHeight: 1.45,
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
          /* 66 Themed Civil Service Exam Groups */
          <div className="tablet-2col" style={{ gap: 9 }}>
            {IDIOM_GROUPS.map((grp) => {
              const words = getIdiomsByGroup(grp.index);
              const masteredInGrp = words.filter((w) => {
                const st = progress[w.id];
                return st && (st.slashed || st.level >= 4);
              }).length;
              const isOpen = expandedGroup === grp.index;
              return (
                <div
                  key={grp.index}
                  className="surface-pill"
                  style={{ borderRadius: 18, padding: '11px 13px', display: 'flex', flexDirection: 'column', gap: 8 }}
                >
                  <div
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, cursor: 'pointer' }}
                    onClick={() => setExpandedGroup(isOpen ? null : grp.index)}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>
                        <span className="tabular" style={{ color: 'var(--accent)', marginRight: 5 }}>
                          {String(grp.index).padStart(2, '0')}
                        </span>
                        {grp.title}
                      </div>
                      <div className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>
                        共 {words.length} 词 · 已掌握 {masteredInGrp}/{words.length}
                      </div>
                    </div>
                    {isOpen ? <ChevronUp size={16} color="var(--text-muted)" /> : <ChevronDown size={16} color="var(--text-muted)" />}
                  </div>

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

      {/* Word Quick-Inspect Contrast Modal */}
      {inspectIdiom ? (
        <div className="modal-backdrop" onClick={() => setInspectIdiom(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 22, fontWeight: 800, color: 'var(--accent)' }}>{inspectIdiom.word}</span>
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
              第{inspectIdiom.groupIndex}组 · {inspectIdiom.groupTitle} / {inspectIdiom.subGroup}
            </div>
            <div style={{ fontSize: 14.5, lineHeight: 1.65, color: 'var(--text)', background: 'var(--surface)', padding: '13px 14px', borderRadius: 16 }}>
              {inspectIdiom.explanation}
            </div>
            {inspectIdiom.examTip ? (
              <div style={{ marginTop: 9, fontSize: 12.5, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '7px 11px', borderRadius: 12 }}>
                🎯 考点侧重：{inspectIdiom.examTip}
              </div>
            ) : null}

            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>同组近义易混词</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {getSiblingIdioms(inspectIdiom, 6).map((sib) => (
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
                    onRecordOutcome(inspectIdiom.id, 'slash', 1);
                    setInspectIdiom(null);
                  }}
                >
                  <Swords size={14} /> 标为已斩
                </button>
              )}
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
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
