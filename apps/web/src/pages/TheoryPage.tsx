import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Compass,
  Flag,
  HelpCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  AuxiliaryDrillPrefs,
  AuxiliaryStudyState,
  LectureTopicProgress,
  MistakeItem,
  ONE_WORD_DIFF_DRILLS,
  POLITICAL_COMBO_DRILLS,
  POLITICAL_THEORY_CARDS,
  PoliticalTheoryCard,
  PracticeRecord,
  THEORY_PACK_VERSION,
  THEORY_RED_BLUE_CARDS,
  THEORY_TO_LECTURE_LINK,
  TheoryMemoryState,
  computeTheorySummary,
  pickTodayTheoryCard,
  prioritizeAndShuffleDrills,
  uid,
} from '@xingce/core';
import { MicroDrillItem, MicroDrillRunner } from '../components/MicroDrillRunner';
import { QuickFlashcardItem, QuickFlashcardStream } from '../components/QuickFlashcardStream';
import { SegmentedControl } from '../components/SegmentedControl';
import {
  fetchRemoteTheoryPack,
  registerBackHandler,
  submitFeedbackToPortal,
  triggerHaptic,
} from '../utils/nativeBridge';
import { XiaoAnMascotFx } from '../components/XiaoAnMascotFx';
import { scrollPageToTop } from '../utils/scroll';
import { playCorrectSound, playStageChime, playWrongSound } from '../utils/sound';
import { stableOptionOrder } from '../utils/optionOrder';
import { UnifiedFsrsRecorder } from '../hooks/useUnifiedDrillFeedback';

const MarkLectureReader = lazy(() =>
  import('../components/MarkLectureReader').then((m) => ({ default: m.MarkLectureReader }))
);
const PoliticalComboRunner = lazy(() =>
  import('../components/PoliticalComboRunner').then((m) => ({ default: m.PoliticalComboRunner }))
);

interface TheoryPageProps {
  progress: Record<string, TheoryMemoryState>;
  lectureProgress?: Record<string, LectureTopicProgress>;
  auxiliaryState?: AuxiliaryStudyState;
  soundEnabled: boolean;
  initialCardId?: string;
  initialSection?: 'lecture' | 'combo' | 'cards' | 'redblue';
  initialLectureTopicId?: string;
  onMarkRead: (cardId: string, quizPassed?: boolean) => void;
  onToggleSaved: (cardId: string) => void;
  onUpdateAuxiliaryState?: (updater: (prev: AuxiliaryStudyState) => AuxiliaryStudyState) => void;
  onUpdateLectureProgress?: (
    topicId: string,
    revealedCount: number,
    totalBlanks: number,
    mastered?: boolean
  ) => void;
  onSavePracticeRecord: (record: PracticeRecord) => void;
  onMistake?: (item: MistakeItem) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onSaveMemoryCard?: (card: { front: string; back: string; tag: string; deck?: string; source?: string }) => void;
  onBack: () => void;
}

type ScopeFilter = 'all' | '基础概念' | '近期文件' | '安徽补充' | 'saved';

export const TheoryPage: React.FC<TheoryPageProps> = ({
  progress,
  lectureProgress = {},
  auxiliaryState,
  soundEnabled,
  initialCardId,
  initialSection,
  initialLectureTopicId,
  onMarkRead,
  onToggleSaved,
  onUpdateAuxiliaryState,
  onUpdateLectureProgress,
  onSavePracticeRecord,
  onMistake,
  onRecordFsrs,
  onSaveMemoryCard,
  onBack,
}) => {
  const [section, setSection] = useState<'lecture' | 'combo' | 'cards' | 'redblue'>(
    initialLectureTopicId ? 'lecture' : initialCardId ? 'cards' : initialSection ?? 'lecture'
  );
  const [rbTag, setRbTag] = useState<string>('全部');
  const [rbFlipIds, setRbFlipIds] = useState<Set<string>>(() => new Set());
  const [rbTargetLectureTopic, setRbTargetLectureTopic] = useState<string | undefined>(initialLectureTopicId);
  const [oneWordState, setOneWordState] = useState<{ items: MicroDrillItem[]; totalPoolCount: number } | null>(null);
  const [flashItems, setFlashItems] = useState<QuickFlashcardItem[] | null>(null);
  const [cards, setCards] = useState<PoliticalTheoryCard[]>(POLITICAL_THEORY_CARDS);
  const [packVersion, setPackVersion] = useState<string>(THEORY_PACK_VERSION);
  const [syncState, setSyncState] = useState<'local' | 'syncing' | 'synced'>('local');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [activeCardId, setActiveCardId] = useState<string | null>(initialCardId ?? null);

  // Per-card quiz answer map: quizIdx -> selected option index, plus genuine consecutive streak
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizStreak, setQuizStreak] = useState<number>(0);
  const [cardStartedAt, setCardStartedAt] = useState<number>(Date.now());
  const [cardLoggedId, setCardLoggedId] = useState<string | null>(null);

  // Errata feedback modal
  const [errataCard, setErrataCard] = useState<PoliticalTheoryCard | null>(null);
  const [errataText, setErrataText] = useState('');
  const [errataStatus, setErrataStatus] = useState<{ type: 'idle' | 'sending' | 'ok' | 'err'; msg?: string }>({
    type: 'idle',
  });

  // Quietly refresh from server when reachable (100% offline-first fallback)
  const handleSyncPack = async (silent = true) => {
    if (!silent) setSyncState('syncing');
    const res = await fetchRemoteTheoryPack<PoliticalTheoryCard>();
    // 不可达、包不完整、结构不对 —— 一律保留本地内置包，不做任何覆盖
    if (!res.ok || !res.cards || res.cards.length === 0) {
      if (!silent) setSyncState('local');
      return;
    }
    // 版本相同说明内容一致，跳过整包替换（省一次全量 diff 与重渲染）
    const nextVersion = res.version || packVersion;
    if (nextVersion === packVersion) {
      setSyncState('synced');
      return;
    }
    setCards(res.cards);
    setPackVersion(nextVersion);
    setSyncState('synced');
  };

  useEffect(() => {
    void handleSyncPack(true);
  }, []);

  useEffect(() => {
    return registerBackHandler(() => {
      if (errataCard) {
        setErrataCard(null);
        return true;
      }
      if (activeCardId) {
        setActiveCardId(null);
        scrollPageToTop(false);
        return true;
      }
      onBack();
      return true;
    });
  }, [errataCard, activeCardId, onBack]);

  const summary = useMemo(() => computeTheorySummary(progress, cards), [progress, cards]);
  const todayPick = useMemo(() => pickTodayTheoryCard(progress, cards), [progress, cards]);

  const filteredCards = useMemo(() => {
    if (scopeFilter === 'all') return cards;
    if (scopeFilter === 'saved') return cards.filter((c) => progress[c.id]?.saved);
    return cards.filter((c) => c.scope === scopeFilter);
  }, [cards, scopeFilter, progress]);

  const activeCard = useMemo(
    () => (activeCardId ? cards.find((c) => c.id === activeCardId) ?? null : null),
    [activeCardId, cards]
  );

  const openCard = (cardId: string) => {
    triggerHaptic('light');
    setSection('cards');
    setActiveCardId(cardId);
    setQuizAnswers({});
    setQuizStreak(0);
    setCardStartedAt(Date.now());
    setCardLoggedId(null);
    scrollPageToTop(false);
  };

  const handleSelectQuiz = (card: PoliticalTheoryCard, quizIdx: number, optIdx: number) => {
    if (quizAnswers[quizIdx] !== undefined) return;
    const quiz = card.quizzes[quizIdx];
    const isRight = optIdx === quiz.answerIndex;
    const nextAnswers = { ...quizAnswers, [quizIdx]: optIdx };
    setQuizAnswers(nextAnswers);
    const nextStreak = isRight ? quizStreak + 1 : 0;
    setQuizStreak(nextStreak);

    if (isRight) {
      playCorrectSound(soundEnabled, nextStreak);
      triggerHaptic('success');
    } else {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
    }

    // If every comprehension check on this card is answered, mark card read + record factual practice
    if (Object.keys(nextAnswers).length === card.quizzes.length) {
      const rightCount = card.quizzes.filter((q, idx) => nextAnswers[idx] === q.answerIndex).length;
      const allRight = rightCount === card.quizzes.length;
      onMarkRead(card.id, allRight);
      if (cardLoggedId !== card.id) {
        setCardLoggedId(card.id);
        onSavePracticeRecord({
          id: uid('rec'),
          timestamp: Date.now(),
          category: 'theory',
          subType: 'theory_card',
          subTypeLabel: `政治理论 · ${card.scope}`,
          totalCount: card.quizzes.length,
          correctCount: rightCount,
          durationMs: Math.max(3000, Date.now() - cardStartedAt),
          evaluationKind: 'objective',
        });
      }
      if (allRight) playStageChime(soundEnabled);
    }
  };

  const handleSubmitErrata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!errataCard || !errataText.trim()) return;
    setErrataStatus({ type: 'sending' });
    const res = await submitFeedbackToPortal({
      kind: 'errata',
      targetId: errataCard.id,
      targetTitle: errataCard.title,
      message: errataText.trim(),
    });
    if (res.ok) {
      triggerHaptic('success');
      setErrataStatus({ type: 'ok', msg: res.message });
      setErrataText('');
    } else {
      setErrataStatus({ type: 'err', msg: res.message });
    }
  };

  const startOneWordDiff = () => {
    triggerHaptic('light');
    const pool = ONE_WORD_DIFF_DRILLS.filter((d) => d.domain === '政治提法');
    const { batch, totalPool } = prioritizeAndShuffleDrills(pool, auxiliaryState?.microSeenIds, 12);
    setOneWordState({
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

  if (oneWordState) {
    return (
      <MicroDrillRunner
        title="政治提法 · 一字之差"
        backLabel="红蓝精辨"
        category="theory"
        subType="theory_one_word_diff"
        items={oneWordState.items}
        totalPoolCount={oneWordState.totalPoolCount}
        soundEnabled={soundEnabled}
        defaultFastFlow
        drillPrefs={auxiliaryState?.drillPrefs}
        seenIds={auxiliaryState?.microSeenIds}
        onMarkSeen={(ids) =>
          onUpdateAuxiliaryState?.((prev) => ({
            ...prev,
            microSeenIds: Array.from(new Set([...ids, ...(prev.microSeenIds ?? [])])).slice(0, 1200),
          }))
        }
        onUpdateDrillPrefs={(patch: AuxiliaryDrillPrefs) =>
          onUpdateAuxiliaryState?.((prev) => ({ ...prev, drillPrefs: { ...(prev.drillPrefs ?? {}), ...patch } }))
        }
        onRecordFsrs={onRecordFsrs}
        onCompleteSession={(rec, mistakes) => {
          onSavePracticeRecord(rec);
          mistakes.forEach((m) => onMistake?.(m));
        }}
        onMistake={onMistake}
        onRestart={startOneWordDiff}
        onExit={() => setOneWordState(null)}
      />
    );
  }

  // =========================================================================
  // VIEW 1: SINGLE CARD READER + ORIGINAL BASIS + DISTINCTION + QUIZ
  // =========================================================================
  if (flashItems) {
    return (
      <QuickFlashcardStream
        title="红蓝辨析闪卡"
        backLabel="红蓝"
        items={flashItems}
        onRateFsrs={(cardId, known) => onRecordFsrs?.(`redblue:${cardId}`, { correct: known, elapsedSec: known ? 3 : 8 })}
        onBack={() => setFlashItems(null)}
      />
    );
  }

  if (activeCard) {
    const st = progress[activeCard.id];
    const isSaved = Boolean(st?.saved);
    const answeredAll = Object.keys(quizAnswers).length === activeCard.quizzes.length;
    const cardIdx = cards.findIndex((c) => c.id === activeCard.id);
    const nextCard = cardIdx >= 0 && cardIdx + 1 < cards.length ? cards[cardIdx + 1] : null;

    return (
      <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
        <div className="ios-nav-bar">
          <button type="button" className="ios-back-btn" onClick={() => setActiveCardId(null)}>
            <ChevronLeft size={21} /> 全部精选
          </button>
          <span style={{ fontWeight: 700, fontSize: 16.5 }}>{activeCard.dayTag}</span>
          <button
            type="button"
            className="btn btn-icon"
            style={{
              width: 34,
              height: 34,
              color: isSaved ? 'var(--accent)' : 'var(--text-muted)',
              background: isSaved ? 'var(--accent-soft)' : undefined,
            }}
            onClick={() => {
              triggerHaptic('light');
              onToggleSaved(activeCard.id);
            }}
            title={isSaved ? '取消收藏' : '加入收藏回顾'}
          >
            <Bookmark size={15} fill={isSaved ? 'currentColor' : 'none'} />
          </button>
        </div>

        {/* Title & Provenance Meta */}
        <div className="card card-blue" style={{ padding: '18px 18px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: 'var(--accent)',
                  background: 'var(--surface-elevated)',
                  padding: '3px 10px',
                  borderRadius: 999,
                  boxShadow: 'var(--shadow-elevated)',
                }}
              >
                {activeCard.scope}
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 11,
                  fontWeight: 700,
                  color: 'var(--good)',
                  background: 'rgba(52, 199, 89, 0.13)',
                  padding: '3px 9px',
                  borderRadius: 999,
                }}
              >
                <ShieldCheck size={12} /> {activeCard.auditStatus} · {activeCard.updatedAt}
              </span>
            </div>
            {st && st.readCount > 0 ? (
              <span className="tabular" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--good)' }}>
                已学 {st.readCount} 遍
              </span>
            ) : null}
          </div>

          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, lineHeight: 1.4, color: 'var(--text)' }}>
            {activeCard.title}
          </h2>
        </div>

        {/* Tablet 2-Column Split: Original Basis + Plain Explain on Left, Distinction + Quiz on Right */}
        <div className="tablet-split tablet-split--equal" style={{ alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
            {/* Strict Separation 1: Original Basis */}
            <div className="card" style={{ padding: '16px 17px', borderRadius: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--accent)' }}>
                  📜 原文依据（出处与原文）
                </span>
                <span className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  发布日期 {activeCard.sourceDate}
                </span>
              </div>
              <blockquote
                style={{
                  margin: 0,
                  padding: '12px 14px',
                  borderLeft: '3px solid var(--accent)',
                  background: 'var(--surface)',
                  borderRadius: '0 14px 14px 0',
                  fontSize: 14,
                  lineHeight: 1.8,
                  color: 'var(--text)',
                }}
              >
                “{activeCard.originalQuote}”
              </blockquote>
              <div style={{ marginTop: 9, fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                <div>来源：{activeCard.sourceName}</div>
                <div>位置：{activeCard.sourceLocation}</div>
              </div>
            </div>

            {/* Strict Separation 2: Xiao-An Plain Explanation */}
            <div className="card" style={{ padding: '16px 17px', borderRadius: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--text)' }}>
                  💡 小岸简洁说明
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>保留原文限定 · 与原文区分</span>
              </div>
              <div style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
                {activeCard.plainExplain}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
            {/* Key Distinction Contrast Card */}
            <div className="card" style={{ padding: '16px 17px', borderRadius: 24 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--accent)', marginBottom: 10 }}>
                ⚖️ 一个值得记住的区别 · {activeCard.keyDistinction.title}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
                <div style={{ background: 'var(--surface)', borderRadius: 18, padding: '11px 12px' }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent)', marginBottom: 5 }}>
                    {activeCard.keyDistinction.leftLabel}
                  </div>
                  <div style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                    {activeCard.keyDistinction.leftText}
                  </div>
                </div>
                <div style={{ background: 'var(--surface)', borderRadius: 18, padding: '11px 12px' }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: '#059669', marginBottom: 5 }}>
                    {activeCard.keyDistinction.rightLabel}
                  </div>
                  <div style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                    {activeCard.keyDistinction.rightText}
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Comprehension Check (Never framed as exam-spotting) */}
            <div className="card" style={{ padding: '16px 17px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 13 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--text)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <HelpCircle size={15} color="var(--accent)" /> 回忆小测（{activeCard.quizzes.length} 题）
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>仅检验是否看懂 · 非押题</span>
              </div>

              {activeCard.quizzes.map((q, qIdx) => {
                const picked = quizAnswers[qIdx];
                const answered = picked !== undefined;
                return (
                  <div key={qIdx} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, lineHeight: 1.5, color: 'var(--text)' }}>
                      {qIdx + 1}. {q.question}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                      {stableOptionOrder(q.options.length, `${activeCard.id}#${qIdx}`).map((realIdx, dispIdx) => {
                        const opt = q.options[realIdx];
                        const isPicked = picked === realIdx;
                        const isRight = realIdx === q.answerIndex;
                        const showGreen = answered && isRight;
                        const showRed = answered && isPicked && !isRight;
                        return (
                          <button
                            key={realIdx}
                            type="button"
                            disabled={answered}
                            onClick={() => handleSelectQuiz(activeCard, qIdx, realIdx)}
                            className="btn"
                            style={{
                              justifyContent: 'space-between',
                              textAlign: 'left',
                              padding: '10px 12px',
                              borderRadius: 14,
                              fontSize: 13,
                              fontWeight: showGreen || showRed ? 700 : 500,
                              lineHeight: 1.5,
                              border: showGreen
                                ? '1.5px solid var(--good)'
                                : showRed
                                  ? '1.5px solid var(--bad)'
                                  : '0.5px solid var(--border)',
                              background: showGreen
                                ? 'rgba(52, 199, 89, 0.13)'
                                : showRed
                                  ? 'rgba(255, 59, 48, 0.11)'
                                  : 'var(--surface-elevated)',
                              color: showGreen ? 'var(--good)' : showRed ? 'var(--bad)' : 'var(--text)',
                            }}
                          >
                            <span>
                              {String.fromCharCode(65 + dispIdx)}. {opt}
                            </span>
                            {showGreen ? <CheckCircle2 size={15} /> : null}
                            {showRed ? <XCircle size={15} /> : null}
                          </button>
                        );
                      })}
                    </div>
                    {answered ? (
                      <div
                        className="anim-pop"
                        style={{
                          fontSize: 12.5,
                          lineHeight: 1.5,
                          color: 'var(--text-secondary)',
                          background: 'var(--surface)',
                          padding: '10px 12px',
                          borderRadius: 14,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                        }}
                      >
                        <XiaoAnMascotFx
                          mood={picked === q.answerIndex ? 'happy' : 'oops'}
                          size="sm"
                          badge={picked === q.answerIndex ? '✓' : '×'}
                        />
                        <div>
                          <strong style={{ color: picked === q.answerIndex ? 'var(--good)' : 'var(--bad)' }}>
                            {picked === q.answerIndex ? '✓ 理解准确：' : '× 再看原文限定：'}
                          </strong>
                          {q.explanation}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}

              {/* Footer actions: mark read / bookmark / next / errata */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
                {!answeredAll ? (
                  <button
                    type="button"
                    className="btn btn-tonal btn-pill"
                    style={{ flex: 1, fontSize: 13 }}
                    onClick={() => {
                      triggerHaptic('success');
                      onMarkRead(activeCard.id, false);
                    }}
                  >
                    <CheckCircle2 size={14} /> 标记已看懂
                  </button>
                ) : null}
                <button
                  type="button"
                  className="btn btn-pill"
                  style={{
                    flex: 1,
                    fontSize: 13,
                    color: isSaved ? 'var(--accent)' : 'var(--text-secondary)',
                    background: isSaved ? 'var(--accent-soft)' : undefined,
                  }}
                  onClick={() => {
                    triggerHaptic('light');
                    onToggleSaved(activeCard.id);
                  }}
                >
                  <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} />
                  {isSaved ? '已在回顾清单' : '收藏以后再看'}
                </button>
                {nextCard ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-pill"
                    style={{ flex: 1, fontSize: 13 }}
                    onClick={() => openCard(nextCard.id)}
                  >
                    看下一篇
                  </button>
                ) : null}
              </div>

              <button
                type="button"
                className="btn"
                style={{
                  background: 'transparent',
                  border: 'none',
                  boxShadow: 'none',
                  color: 'var(--text-muted)',
                  fontSize: 12,
                  padding: '4px 0',
                  alignSelf: 'flex-start',
                }}
                onClick={() => {
                  setErrataCard(activeCard);
                  setErrataStatus({ type: 'idle' });
                }}
              >
                <Flag size={12.5} /> 发现出处或表述有误？点此提交勘误
              </button>
            </div>
          </div>
        </div>

        {/* Errata Feedback Sheet */}
        {errataCard ? (
          <div className="modal-backdrop" onClick={() => setErrataCard(null)}>
            <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="modal-grabber" />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div style={{ fontSize: 16.5, fontWeight: 800 }}>内容勘误与补充</div>
                <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={() => setErrataCard(null)}>
                  <X size={15} />
                </button>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 10 }}>
                目标卡片：{errataCard.title}
              </div>
              <form onSubmit={handleSubmitErrata} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <textarea
                  className="input-field"
                  rows={3}
                  style={{ resize: 'vertical', fontSize: 13.5 }}
                  placeholder="请写下哪句原文、出处日期或解析需要更正，核实后会更新到精选包..."
                  value={errataText}
                  onChange={(e) => setErrataText(e.target.value)}
                  required
                />
                {errataStatus.msg ? (
                  <div
                    style={{
                      fontSize: 12.5,
                      fontWeight: 600,
                      color: errataStatus.type === 'ok' ? 'var(--good)' : 'var(--bad)',
                    }}
                  >
                    {errataStatus.msg}
                  </div>
                ) : null}
                <button
                  type="submit"
                  className="btn btn-primary btn-pill"
                  style={{ padding: '11px' }}
                  disabled={errataStatus.type === 'sending' || !errataText.trim()}
                >
                  <Send size={14} /> {errataStatus.type === 'sending' ? '提交中...' : '提交勘误到小岸服务器'}
                </button>
              </form>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: HUB (MARK BLUE-CLOZE LECTURE 55 TOPICS + CURATED 22 CARDS)
  // =========================================================================
  return (
    <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={21} /> 返回
        </button>
        <span style={{ fontWeight: 700, fontSize: 16.5 }}>政治理论 · 讲义与精选</span>
        <button
          type="button"
          className="btn btn-icon"
          style={{ width: 34, height: 34 }}
          onClick={() => void handleSyncPack(false)}
          title="检查精选包更新"
        >
          <RefreshCw size={15} className={syncState === 'syncing' ? 'anim-spin' : ''} />
        </button>
      </div>

      {/* Top Segmented Switch: Mark Lecture Blue Cloze / Combo Judgment / Curated Articles / 80 Red-Blue */}
      <SegmentedControl
        value={section}
        onChange={(v) => setSection(v as 'lecture' | 'combo' | 'cards' | 'redblue')}
        options={[
          { id: 'lecture', label: '讲义55' },
          { id: 'combo', label: `组合 (${POLITICAL_COMBO_DRILLS.length})` },
          { id: 'cards', label: `原文 (${cards.length})` },
          { id: 'redblue', label: `红蓝 (${THEORY_RED_BLUE_CARDS.length})` },
        ]}
      />

      {section === 'lecture' ? (
        <Suspense
          fallback={
            <div className="card" style={{ textAlign: 'center', padding: '32px 16px', fontSize: 13.5, color: 'var(--text-muted)' }}>
              正在载入马克专题讲义与 1,824 处考点…
            </div>
          }
        >
          <MarkLectureReader
            lectureProgress={lectureProgress}
            soundEnabled={soundEnabled}
            initialTopicId={rbTargetLectureTopic ?? initialLectureTopicId}
            storedBookmarkIds={auxiliaryState?.lectureBookmarks}
            storedWeakIds={auxiliaryState?.lectureWeakIds}
            onToggleBookmarkId={(topicId) =>
              onUpdateAuxiliaryState?.((prev) => {
                const cur = prev.lectureBookmarks ?? [];
                const next = cur.includes(topicId) ? cur.filter((x) => x !== topicId) : [topicId, ...cur];
                return { ...prev, lectureBookmarks: next };
              })
            }
            onToggleWeakId={(topicId) =>
              onUpdateAuxiliaryState?.((prev) => {
                const cur = prev.lectureWeakIds ?? [];
                const next = cur.includes(topicId) ? cur.filter((x) => x !== topicId) : [topicId, ...cur];
                return { ...prev, lectureWeakIds: next };
              })
            }
            onUpdateLectureProgress={(topicId, revealedCount, totalBlanks, mastered) =>
              onUpdateLectureProgress?.(topicId, revealedCount, totalBlanks, mastered)
            }
            onSavePracticeRecord={onSavePracticeRecord}
            onSaveMemoryCard={onSaveMemoryCard}
          />
        </Suspense>
      ) : section === 'combo' ? (
        <Suspense
          fallback={
            <div className="card" style={{ textAlign: 'center', padding: '32px 16px', fontSize: 13, color: 'var(--text-muted)' }}>
              正在载入政治理论组合判断练习…
            </div>
          }
        >
          <PoliticalComboRunner
            soundEnabled={soundEnabled}
            onOpenCard={openCard}
            onSavePracticeRecord={onSavePracticeRecord}
            onMistake={onMistake}
            onRecordFsrs={onRecordFsrs}
            onSaveMemoryCard={onSaveMemoryCard}
          />
        </Suspense>
      ) : section === 'redblue' ? (
        <>
          <div className="card card-blue" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                政治理论 {THEORY_RED_BLUE_CARDS.length} 组「红蓝一字之差」精辨
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-tonal btn-pill"
                  style={{ fontSize: 12, padding: '6px 12px' }}
                  onClick={() => {
                    triggerHaptic('light');
                    const pool = THEORY_RED_BLUE_CARDS.filter((item) => rbTag === '全部' || item.topicTag === rbTag);
                    setFlashItems(
                      pool.map((item) => ({
                        id: item.id,
                        tag: item.topicTag,
                        front: item.concept,
                        hint: `命题焦点：${item.highlightDiff}`,
                        back: `正解：${item.blueAccurate}`,
                        extra: `红字陷阱：${item.redTrap}`,
                      }))
                    );
                  }}
                >
                  <Sparkles size={14} /> 单手闪卡
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-pill"
                  style={{ fontSize: 12, padding: '6px 12px' }}
                  onClick={startOneWordDiff}
                >
                  <Zap size={14} /> 一字之差 5 秒快判 (28 题)
                </button>
              </div>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              点开卡片对比准确表述与命题偷换坑，每张均支持一键跳至马克讲义对应原文专题。
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {['全部', '新质生产力与经济', '中国式现代化与改革', '民主法治与民生', '生态安全与外交', '党建政绩与马哲政经'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className={`chip ${rbTag === tag ? 'chip--active' : ''}`}
                  style={{ fontSize: 12, padding: '5px 10px' }}
                  onClick={() => setRbTag(tag)}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
          <div className="tablet-2col" style={{ gap: 10 }}>
            {THEORY_RED_BLUE_CARDS.filter((item) => rbTag === '全部' || item.topicTag === rbTag).map((item) => {
              const revealed = rbFlipIds.has(item.id);
              return (
                <div key={item.id} className="card" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className="chip" style={{ fontSize: 11, padding: '3px 8px' }}>{item.topicTag}</span>
                    <button
                      type="button"
                      className="chip chip--active"
                      style={{ fontSize: 11, padding: '3px 8px' }}
                      onClick={() => {
                        triggerHaptic('light');
                        setRbTargetLectureTopic(item.lectureTopicId);
                        setSection('lecture');
                      }}
                    >
                      跳讲义 {item.lectureTopicId}
                    </button>
                  </div>
                  <strong style={{ fontSize: 14, color: 'var(--text)' }}>{item.concept}</strong>
                  <div style={{ fontSize: 12, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '8px 10px', borderRadius: 14, lineHeight: 1.5 }}>
                    <strong>蓝字正解：</strong>{item.blueAccurate}
                  </div>
                  <button
                    type="button"
                    className="card"
                    style={{ padding: '8px 10px', borderRadius: 14, textAlign: 'left', background: 'rgba(255,59,48,0.08)', border: 'none' }}
                    onClick={() => {
                      setRbFlipIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(item.id)) next.delete(item.id);
                        else next.add(item.id);
                        return next;
                      });
                    }}
                  >
                    <div style={{ fontSize: 12, color: 'var(--bad)', lineHeight: 1.5 }}>
                      {revealed ? `红字坑：${item.redTrap}（焦点：${item.highlightDiff}）` : '点击展开常见偷换红字坑与命题焦点'}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <>
          {/* Calm Overview + Today's 1-Card Recommendation */}
          <div className="tablet-2col" style={{ gap: 12, alignItems: 'stretch' }}>
            <div className="card card-blue" style={{ padding: 18, borderRadius: 24, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 11 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 14,
                      background: 'var(--surface-elevated)',
                      boxShadow: 'var(--shadow-elevated)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--accent)',
                    }}
                  >
                    <Compass size={19} />
                  </span>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 800 }}>原文对照卡 · 共 {cards.length} 篇</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      标注出处与原文限定 · {syncState === 'synced' ? `已联网校验 ${packVersion}` : `本地离线包 ${packVersion}`}
                    </div>
                  </div>
                </div>
              </div>

          <div style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
            每天看懂 1 张小卡片就够了；漏看一天不会堆成任务债，随时可挑最需要的一篇继续。
          </div>

          <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {[
              { label: '已读篇目', value: `${summary.readCount}/${summary.totalCount}`, color: 'var(--accent)' },
              { label: '回忆通过', value: summary.quizPassedCount, color: 'var(--good)' },
              { label: '收藏回顾', value: summary.savedCount, color: '#D97706' },
            ].map((k) => (
              <div
                key={k.label}
                style={{
                  background: 'var(--surface-elevated)',
                  borderRadius: 14,
                  padding: '9px 6px',
                  textAlign: 'center',
                  boxShadow: 'var(--shadow-elevated)',
                }}
              >
                <div style={{ fontSize: 16, fontWeight: 800, color: k.color }}>{k.value}</div>
                <div style={{ fontSize: 10.5, color: 'var(--text-muted)', marginTop: 1 }}>{k.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Today's Recommended Single Card */}
        {todayPick ? (
          <div className="card" style={{ padding: 18, borderRadius: 24, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: 'var(--accent)',
                    background: 'var(--accent-soft)',
                    padding: '3px 10px',
                    borderRadius: 999,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Sparkles size={12} />
                  {todayPick.mode === 'review'
                    ? '今日优先回顾'
                    : todayPick.mode === 'new'
                      ? '今日推荐新篇'
                      : '温故知新'}
                </span>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>约 3 分钟读完</span>
              </div>
              <div style={{ fontSize: 16.5, fontWeight: 800, lineHeight: 1.4, color: 'var(--text)' }}>
                {todayPick.card.title}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.5 }}>
                核心区别：{todayPick.card.keyDistinction.title}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-pill tile-pressable"
              style={{ width: '100%', padding: '12px', fontSize: 14 }}
              onClick={() => openCard(todayPick.card.id)}
            >
              <BookOpen size={15} /> 开始阅读这一篇
            </button>
          </div>
        ) : null}
      </div>

      {/* Category Filter */}
      <div className="pill-scroll">
        {(
          [
            { id: 'all', label: `全部 (${cards.length})` },
            { id: '基础概念', label: '基础概念' },
            { id: '近期文件', label: '近期文件' },
            { id: '安徽补充', label: '安徽补充' },
            { id: 'saved', label: `收藏回顾 (${summary.savedCount})` },
          ] as { id: ScopeFilter; label: string }[]
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            className={`chip ${scopeFilter === f.id ? 'active' : ''}`}
            style={{ padding: '6px 12px', fontSize: 12.5 }}
            onClick={() => setScopeFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Card List */}
      {filteredCards.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '28px 16px', fontSize: 13, color: 'var(--text-muted)' }}>
          暂无收藏卡片，阅读时点击右上角书签即可加入个人回顾清单。
        </div>
      ) : (
        <div className="tablet-2col" style={{ gap: 10 }}>
          {filteredCards.map((card) => {
            const st = progress[card.id];
            return (
              <div
                key={card.id}
                className="card tile-pressable"
                style={{
                  padding: '15px 16px',
                  borderRadius: 24,
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
                onClick={() => openCard(card.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: 'var(--accent)',
                        background: 'var(--accent-soft)',
                        padding: '2.5px 8px',
                        borderRadius: 999,
                      }}
                    >
                      {card.scope}
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{card.sourceDate}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {st?.quizPassed ? (
                      <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--good)' }}>✓ 已通</span>
                    ) : st && st.readCount > 0 ? (
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>已读</span>
                    ) : null}
                    {st?.saved ? <Bookmark size={13} color="var(--accent)" fill="currentColor" /> : null}
                  </div>
                </div>

                <div style={{ fontSize: 16.5, fontWeight: 800, lineHeight: 1.4, color: 'var(--text)' }}>
                  {card.title}
                </div>

                <div
                  style={{
                    fontSize: 12.5,
                    color: 'var(--text-secondary)',
                    lineHeight: 1.5,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  区别焦点：{card.keyDistinction.title}
                </div>

                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  出处：{card.sourceName}
                  {(THEORY_TO_LECTURE_LINK[card.id]?.length ?? 0) > 0 && ` · 关联讲义 ${THEORY_TO_LECTURE_LINK[card.id].join('/')}`}
                </div>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
};
