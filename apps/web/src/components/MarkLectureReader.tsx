import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Award,
  BookOpen,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Filter,
  Flag,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  LectureTopicProgress,
  MARK_LECTURE_META,
  MARK_LECTURE_PARTS,
  MarkLectureTopic,
  POL_ECON_QUIZZES,
  PracticeRecord,
  sumRevealedLectureBlanks,
  uid,
} from '@xingce/core';
import { SegmentedControl } from './SegmentedControl';
import { XiaoAnMascotFx, pickXiaoAnSettlementLine } from './XiaoAnMascotFx';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { scrollPageToTop } from '../utils/scroll';
import { playCorrectSound, playKeyTapSound, playStageChime, playWrongSound } from '../utils/sound';
import { speakChinese, stopSpeech } from '../utils/speechEngine';

interface MarkLectureReaderProps {
  lectureProgress: Record<string, LectureTopicProgress>;
  soundEnabled: boolean;
  initialTopicId?: string;
  storedBookmarkIds?: string[];
  storedWeakIds?: string[];
  onToggleBookmarkId?: (topicId: string) => void;
  onToggleWeakId?: (topicId: string) => void;
  onUpdateLectureProgress: (
    topicId: string,
    revealedCount: number,
    totalBlanks: number,
    mastered?: boolean
  ) => void;
  onSavePracticeRecord: (record: PracticeRecord) => void;
  onSaveMemoryCard?: (card: { front: string; back: string; tag: string; deck?: string; source?: string }) => void;
}

interface ParsedSegment {
  type: 'text' | 'blank';
  text: string;
  blankKey?: string;
}

function parseClozeSegments(block: string, blockIdx: number): {
  segments: ParsedSegment[];
  blankKeys: string[];
} {
  const segments: ParsedSegment[] = [];
  const blankKeys: string[] = [];
  const re = /\{\{([^}]+)\}\}/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let bIdx = 0;
  while ((match = re.exec(block)) !== null) {
    if (match.index > lastIdx) {
      segments.push({ type: 'text', text: block.slice(lastIdx, match.index) });
    }
    const key = `${blockIdx}_${bIdx++}`;
    blankKeys.push(key);
    segments.push({ type: 'blank', text: match[1], blankKey: key });
    lastIdx = re.lastIndex;
  }
  if (lastIdx < block.length) {
    segments.push({ type: 'text', text: block.slice(lastIdx) });
  }
  return { segments, blankKeys };
}

const LECTURE_BOOKMARK_KEY = 'xiaoan_lecture_bookmarks_v1';
const LECTURE_WEAK_KEY = 'xiaoan_lecture_weak_v1';
const LECTURE_SCALE_KEY = 'xiaoan_lecture_scale_v1';
type ReaderScale = 'small' | 'medium' | 'large';
const READER_SCALE_FACTOR: Record<ReaderScale, number> = { small: 0.9, medium: 1, large: 1.16 };

function loadReaderScale(): ReaderScale {
  try {
    const v = localStorage.getItem(LECTURE_SCALE_KEY);
    return v === 'small' || v === 'large' ? v : 'medium';
  } catch {
    return 'medium';
  }
}

function loadStoredIdList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveStoredIdList(key: string, ids: string[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // ignore storage quota errors
  }
}

export const MarkLectureReader: React.FC<MarkLectureReaderProps> = ({
  lectureProgress,
  soundEnabled,
  initialTopicId,
  storedBookmarkIds,
  storedWeakIds,
  onToggleBookmarkId,
  onToggleWeakId,
  onUpdateLectureProgress,
  onSavePracticeRecord,
  onSaveMemoryCard,
}) => {
  const [savedCardTopicIds, setSavedCardTopicIds] = useState<string[]>([]);
  const [selectedPartId, setSelectedPartId] = useState<string>(MARK_LECTURE_PARTS[0]?.id ?? 'part_01');
  const [searchQuery, setSearchQuery] = useState('');
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'bookmarked' | 'weak'>('all');
  const [bookmarkIds, setBookmarkIds] = useState<string[]>(() =>
    Array.from(new Set([...(storedBookmarkIds ?? []), ...loadStoredIdList(LECTURE_BOOKMARK_KEY)]))
  );
  const [weakIds, setWeakIds] = useState<string[]>(() =>
    Array.from(new Set([...(storedWeakIds ?? []), ...loadStoredIdList(LECTURE_WEAK_KEY)]))
  );
  const [blockSearchQuery, setBlockSearchQuery] = useState('');
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);
  const [readMode, setReadMode] = useState<'cloze' | 'highlight'>('cloze');
  const [onlyKeyBlocks, setOnlyKeyBlocks] = useState(false);
  const [readerScale, setReaderScale] = useState<ReaderScale>(() => loadReaderScale());
  const [readingAloud, setReadingAloud] = useState(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [revealedKeys, setRevealedKeys] = useState<Set<string>>(() => new Set());
  const [sectionQuiz, setSectionQuiz] = useState<{
    prompt: string;
    options: string[];
    answerIndex: number;
  }[] | null>(null);
  const [secQuizIdx, setSecQuizIdx] = useState(0);
  const [secQuizPicked, setSecQuizPicked] = useState<number | null>(null);
  const [secQuizHits, setSecQuizHits] = useState(0);

  const bookmarkSet = useMemo(() => new Set(bookmarkIds), [bookmarkIds]);
  const weakSet = useMemo(() => new Set(weakIds), [weakIds]);

  useEffect(() => {
    if (!storedBookmarkIds || storedBookmarkIds.length === 0) return;
    setBookmarkIds((prev) => {
      const merged = Array.from(new Set([...storedBookmarkIds, ...prev]));
      return merged.length === prev.length ? prev : merged;
    });
  }, [storedBookmarkIds]);

  useEffect(() => {
    if (!storedWeakIds || storedWeakIds.length === 0) return;
    setWeakIds((prev) => {
      const merged = Array.from(new Set([...storedWeakIds, ...prev]));
      return merged.length === prev.length ? prev : merged;
    });
  }, [storedWeakIds]);

  useEffect(() => {
    stopSpeech();
    setReadingAloud(false);
    return () => stopSpeech();
  }, [activeTopicId]);

  const toggleBookmark = (topicId: string) => {
    triggerHaptic('light');
    onToggleBookmarkId?.(topicId);
    setBookmarkIds((prev) => {
      const next = prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [topicId, ...prev];
      saveStoredIdList(LECTURE_BOOKMARK_KEY, next);
      return next;
    });
  };

  const toggleWeak = (topicId: string, revealedCount: number, totalBlanks: number) => {
    triggerHaptic('light');
    const willBeWeak = !weakSet.has(topicId);
    onToggleWeakId?.(topicId);
    setWeakIds((prev) => {
      const next = willBeWeak ? (prev.includes(topicId) ? prev : [topicId, ...prev]) : prev.filter((id) => id !== topicId);
      saveStoredIdList(LECTURE_WEAK_KEY, next);
      return next;
    });
    if (willBeWeak) {
      onUpdateLectureProgress(topicId, revealedCount, totalBlanks, false);
    }
  };

  // Political Economy 15-question quiz sub-view
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState<number | null>(null);
  const [quizHits, setQuizHits] = useState(0);
  const [quizStreak, setQuizStreak] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const [quizStartedAt, setQuizStartedAt] = useState<number>(Date.now());

  const allTopics = useMemo(
    () =>
      MARK_LECTURE_PARTS.flatMap((part) =>
        part.topics.map((topic) => ({ part, topic }))
      ),
    []
  );

  const activeEntry = useMemo(
    () => (activeTopicId ? allTopics.find((item) => item.topic.id === activeTopicId) ?? null : null),
    [activeTopicId, allTopics]
  );

  const activeIdx = useMemo(
    () => (activeTopicId ? allTopics.findIndex((item) => item.topic.id === activeTopicId) : -1),
    [activeTopicId, allTopics]
  );

  useEffect(() => {
    if (!initialTopicId) return;
    const match = allTopics.find((item) => item.topic.id === initialTopicId);
    if (!match) return;
    setSelectedPartId(match.part.id);
    setActiveTopicId(match.topic.id);
    setQuizOpen(false);
    setRevealedKeys(new Set());
    setOnlyKeyBlocks(false);
    scrollPageToTop(false);
  }, [initialTopicId, allTopics]);

  useEffect(() => {
    if (!activeTopicId && !quizOpen) return;
    return registerBackHandler(() => {
      if (quizOpen) {
        setQuizOpen(false);
        scrollPageToTop(false);
        return true;
      }
      if (activeTopicId) {
        setActiveTopicId(null);
        scrollPageToTop(false);
        return true;
      }
      return false;
    });
  }, [activeTopicId, quizOpen]);

  const masteredTopicCount = useMemo(
    () => Object.values(lectureProgress).filter((p) => p.mastered).length,
    [lectureProgress]
  );

  const totalRevealedBlanks = useMemo(
    // 老存档的 totalBlanks 可能大于当前专题 blankCount（mk_27 曾为 35，现为 33），
    // 聚合时必须按当前值夹紧，否则会显示 1824/1822。
    () => sumRevealedLectureBlanks(lectureProgress),
    [lectureProgress]
  );

  const parsedActiveBlocks = useMemo(() => {
    if (!activeEntry) return { items: [] as { raw: string; kind: 'h2' | 'h3' | 'p'; segments: ParsedSegment[]; hasBlanks: boolean }[], allBlankKeys: [] as string[] };
    const allBlankKeys: string[] = [];
    const items = activeEntry.topic.blocks.map((raw, idx) => {
      let kind: 'h2' | 'h3' | 'p' = 'p';
      let content = raw;
      if (raw.startsWith('## ')) {
        kind = 'h2';
        content = raw.slice(3);
      } else if (raw.startsWith('### ')) {
        kind = 'h3';
        content = raw.slice(4);
      }
      const { segments, blankKeys } = parseClozeSegments(content, idx);
      allBlankKeys.push(...blankKeys);
      return { raw, kind, segments, hasBlanks: blankKeys.length > 0 };
    });
    return { items, allBlankKeys };
  }, [activeEntry]);

  const openTopic = (topic: MarkLectureTopic) => {
    triggerHaptic('light');
    setActiveTopicId(topic.id);
    setRevealedKeys(new Set());
    setOnlyKeyBlocks(false);
    setBlockSearchQuery('');
    scrollPageToTop(false);
  };

  const toggleBlank = (blankKey: string) => {
    if (!activeEntry) return;
    playKeyTapSound(soundEnabled, 'digit');
    triggerHaptic('key');
    setRevealedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(blankKey)) {
        next.delete(blankKey);
      } else {
        next.add(blankKey);
      }
      onUpdateLectureProgress(
        activeEntry.topic.id,
        next.size,
        Math.max(activeEntry.topic.blankCount, parsedActiveBlocks.allBlankKeys.length)
      );
      return next;
    });
  };

  const revealAll = () => {
    if (!activeEntry) return;
    triggerHaptic('light');
    const all = new Set(parsedActiveBlocks.allBlankKeys);
    setRevealedKeys(all);
    onUpdateLectureProgress(
      activeEntry.topic.id,
      all.size,
      Math.max(activeEntry.topic.blankCount, all.size)
    );
  };

  const hideAll = () => {
    triggerHaptic('light');
    setRevealedKeys(new Set());
  };

  const startPolEconQuiz = () => {
    triggerHaptic('light');
    setQuizOpen(true);
    setQuizIdx(0);
    setQuizPicked(null);
    setQuizHits(0);
    setQuizStreak(0);
    setQuizDone(false);
    setQuizStartedAt(Date.now());
    scrollPageToTop(false);
  };

  const pickPolEconOption = (optIdx: number) => {
    if (quizPicked !== null) return;
    const q = POL_ECON_QUIZZES[quizIdx];
    const ok = optIdx === q.answerIndex;
    setQuizPicked(optIdx);
    const nextStreak = ok ? quizStreak + 1 : 0;
    setQuizStreak(nextStreak);
    if (ok) {
      setQuizHits((h) => h + 1);
      playCorrectSound(soundEnabled, nextStreak);
      triggerHaptic('success');
    } else {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
    }
  };

  const nextPolEconQuestion = () => {
    if (quizIdx + 1 >= POL_ECON_QUIZZES.length) {
      setQuizDone(true);
      playStageChime(soundEnabled);
      onSavePracticeRecord({
        id: uid('rec'),
        timestamp: Date.now(),
        category: 'theory',
        subType: 'pol_econ_quiz',
        subTypeLabel: `政治经济学 · ${POL_ECON_QUIZZES.length}题随堂测`,
        totalCount: POL_ECON_QUIZZES.length,
        correctCount: quizHits,
        durationMs: Math.max(3000, Date.now() - quizStartedAt),
        evaluationKind: 'objective',
      });
      scrollPageToTop(false);
      return;
    }
    setQuizIdx((i) => i + 1);
    setQuizPicked(null);
  };

  // =========================================================================
  // SUB-VIEW A: POLITICAL ECONOMY 15-QUESTION QUIZ
  // =========================================================================
  if (quizOpen) {
    const curQ = POL_ECON_QUIZZES[quizIdx];
    const acc = Math.round((quizHits / Math.max(1, POL_ECON_QUIZZES.length)) * 100);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="card" style={{ padding: '12px 14px', borderRadius: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-tonal btn-pill"
            style={{ padding: '6px 12px', fontSize: 12.5 }}
            onClick={() => setQuizOpen(false)}
          >
            <ChevronLeft size={14} /> 返回讲义目录
          </button>
          <span className="tabular" style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>
            政治经济学随堂测 · {quizIdx + 1}/{POL_ECON_QUIZZES.length}
          </span>
        </div>

        {quizDone ? (
          <div className="card card-blue anim-pop" style={{ textAlign: 'center', padding: '24px 18px', borderRadius: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
              <XiaoAnMascotFx mood={acc >= 80 ? 'celebrate' : 'encourage'} size="lg" />
            </div>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent)', marginBottom: 4 }}>
              {pickXiaoAnSettlementLine(acc)}
            </div>
            <div className="tabular" style={{ fontSize: 42, fontWeight: 800, color: acc >= 80 ? 'var(--good)' : 'var(--accent)' }}>
              {acc}%
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              答对 {quizHits} / {POL_ECON_QUIZZES.length} 题 · 《政治经济学（选学）》{POL_ECON_QUIZZES.length} 题随堂演练
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 16 }}>
              <button type="button" className="btn btn-pill" onClick={() => setQuizOpen(false)}>
                返回讲义
              </button>
              <button type="button" className="btn btn-primary btn-pill" onClick={startPolEconQuiz}>
                <RotateCcw size={14} /> 再刷一遍
              </button>
            </div>
          </div>
        ) : (
          <div className="card" style={{ padding: '18px 16px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 16.5, fontWeight: 700, lineHeight: 1.7, color: 'var(--text)' }}>
              {quizIdx + 1}. {curQ.question}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {curQ.options.map((opt, idx) => {
                const answered = quizPicked !== null;
                const isRight = idx === curQ.answerIndex;
                const isWrong = answered && quizPicked === idx && !isRight;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={answered}
                    onClick={() => pickPolEconOption(idx)}
                    className={`btn tile-pressable ${isWrong ? 'anim-shake' : ''}`}
                    style={{
                      justifyContent: 'space-between',
                      textAlign: 'left',
                      padding: '12px 14px',
                      borderRadius: 18,
                      fontSize: 13.5,
                      lineHeight: 1.5,
                      border: answered && isRight
                        ? '1.5px solid var(--good)'
                        : isWrong
                          ? '1.5px solid var(--bad)'
                          : '0.5px solid var(--border)',
                      background: answered && isRight
                        ? 'rgba(52, 199, 89, 0.13)'
                        : isWrong
                          ? 'rgba(255, 59, 48, 0.11)'
                          : 'var(--surface-elevated)',
                      color: answered && isRight ? 'var(--good)' : isWrong ? 'var(--bad)' : 'var(--text)',
                    }}
                  >
                    <span>
                      <strong>{String.fromCharCode(65 + idx)}.</strong> {opt}
                    </span>
                    {answered && isRight ? <CheckCircle2 size={16} /> : null}
                    {isWrong ? <XCircle size={16} /> : null}
                  </button>
                );
              })}
            </div>
            {quizPicked !== null ? (
              <div className="anim-pop" style={{ background: 'var(--surface)', padding: '12px 14px', borderRadius: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  <XiaoAnMascotFx
                    mood={quizPicked === curQ.answerIndex ? 'happy' : 'oops'}
                    size="sm"
                    badge={quizPicked === curQ.answerIndex ? '✓' : '×'}
                  />
                  <div style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                    <strong style={{ color: quizPicked === curQ.answerIndex ? 'var(--good)' : 'var(--bad)' }}>
                      {quizPicked === curQ.answerIndex ? '✓ 精准拿捏：' : `× 正解 ${String.fromCharCode(65 + curQ.answerIndex)}：`}
                    </strong>
                    {curQ.explanation}
                  </div>
                </div>
                <button type="button" className="btn btn-primary btn-pill" style={{ width: '100%', padding: 11 }} onClick={nextPolEconQuestion}>
                  {quizIdx + 1 >= POL_ECON_QUIZZES.length ? '查看结算战报' : '下一题'}
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // SUB-VIEW B: INTERACTIVE BLUE-CLOZE TOPIC READER (TAP TO REVEAL / TAP AGAIN TO HIDE)
  // =========================================================================
  if (activeEntry) {
    const { part, topic } = activeEntry;
    const savedState = lectureProgress[topic.id];
    const isMastered = Boolean(savedState?.mastered);
    const totalBlanks = Math.max(topic.blankCount, parsedActiveBlocks.allBlankKeys.length);
    const revealedNow = revealedKeys.size;
    const prevEntry = activeIdx > 0 ? allTopics[activeIdx - 1] : null;
    const nextEntry = activeIdx >= 0 && activeIdx + 1 < allTopics.length ? allTopics[activeIdx + 1] : null;
    const isBookmarked = bookmarkSet.has(topic.id);
    const isWeak = weakSet.has(topic.id);
    const trimmedBlockQ = blockSearchQuery.trim();
    const visibleBlocks = parsedActiveBlocks.items.filter((b) => {
      if (onlyKeyBlocks && b.kind === 'p' && !b.hasBlanks) return false;
      if (trimmedBlockQ && !b.raw.replace(/\{\{([^}]+)\}\}/g, '$1').includes(trimmedBlockQ)) return false;
      return true;
    });

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        {/* Topic Header & Cloze Controls */}
        <div className="card card-blue" style={{ padding: '14px 16px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ padding: '6px 12px', fontSize: 12.5 }}
              onClick={() => {
                setActiveTopicId(null);
                scrollPageToTop(false);
              }}
            >
              <ChevronLeft size={14} /> 讲义目录
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className="tabular" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)', background: 'var(--surface-elevated)', padding: '4px 10px', borderRadius: 999 }}>
                P.{topic.page} · {totalBlanks} 处考点
              </span>
              <button
                type="button"
                className={`chip ${isBookmarked ? 'active' : ''}`}
                style={{ padding: '4px 10px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                onClick={() => toggleBookmark(topic.id)}
              >
                <Bookmark size={12} fill={isBookmarked ? 'currentColor' : 'none'} />
                {isBookmarked ? '已书签' : '加书签'}
              </button>
              <button
                type="button"
                className={`chip ${isWeak ? 'active' : ''}`}
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                  background: isWeak ? 'var(--bad)' : undefined,
                  color: isWeak ? '#fff' : undefined,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
                onClick={() => toggleWeak(topic.id, Math.max(revealedNow, savedState?.revealedCount ?? 0), totalBlanks)}
              >
                <Flag size={12} /> {isWeak ? '薄弱待复背' : '标为薄弱'}
              </button>
              <button
                type="button"
                className={`chip ${isMastered ? 'active' : ''}`}
                style={{
                  padding: '4.5px 10px',
                  fontSize: 11.5,
                  background: isMastered ? 'var(--good)' : undefined,
                  color: isMastered ? '#fff' : undefined,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
                onClick={() => {
                  triggerHaptic('success');
                  if (!isMastered && weakSet.has(topic.id)) {
                    toggleWeak(topic.id, Math.max(revealedNow, savedState?.revealedCount ?? 0), totalBlanks);
                  }
                  onUpdateLectureProgress(topic.id, Math.max(revealedNow, savedState?.revealedCount ?? 0), totalBlanks, !isMastered);
                }}
              >
                <CheckCircle2 size={12.5} /> {isMastered ? '已掌握' : '标记已掌握'}
              </button>
            </div>
          </div>

          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)' }}>
              {part.partLabel} · {part.partTitle} · {topic.topicLabel}
            </div>
            <h2 style={{ margin: '3px 0 0', fontSize: 16, fontWeight: 800, lineHeight: 1.4, color: 'var(--text)' }}>
              {topic.title}
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <SegmentedControl
              value={readMode}
              onChange={(v) => setReadMode(v as 'cloze' | 'highlight')}
              style={{ width: 210 }}
              options={[
                { id: 'cloze', label: '填空背诵' },
                { id: 'highlight', label: '原文精读' },
              ]}
            />
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {readMode === 'cloze' ? (
                <>
                  <button type="button" className="chip" style={{ padding: '5px 10px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={revealAll}>
                    <Eye size={12.5} /> 全部翻开
                  </button>
                  <button type="button" className="chip" style={{ padding: '5px 10px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }} onClick={hideAll}>
                    <EyeOff size={12.5} /> 全部隐藏
                  </button>
                  <button
                    type="button"
                    className={`chip ${onlyKeyBlocks ? 'active' : ''}`}
                    style={{ padding: '5px 10px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    onClick={() => setOnlyKeyBlocks((v) => !v)}
                  >
                    <Filter size={12} /> 仅看考点段
                  </button>
                  <button
                    type="button"
                    className="chip"
                    style={{ padding: '5px 10px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    onClick={() => {
                      const nextBlank = bodyRef.current?.querySelector('.mark-cloze-btn--hidden') as HTMLElement | null;
                      if (nextBlank) {
                        nextBlank.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        nextBlank.focus({ preventScroll: true });
                      }
                    }}
                  >
                    <ArrowDown size={12} /> 下个未翻
                  </button>
                </>
              ) : null}
              <button
                type="button"
                className={`chip ${readingAloud ? 'chip--active' : ''}`}
                style={{ padding: '5px 10px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                onClick={() => {
                  triggerHaptic('light');
                  if (readingAloud) {
                    stopSpeech();
                    setReadingAloud(false);
                    return;
                  }
                  const keyLines = activeEntry.topic.blocks
                    .filter((b) => b.includes('{{'))
                    .slice(0, 6)
                    .map((b) => b.replace(/\{\{([^}]+)\}\}/g, '$1').replace(/^#{1,4}\s*/, '').trim())
                    .filter(Boolean);
                  if (keyLines.length === 0) return;
                  setReadingAloud(true);
                  speakChinese(keyLines.join('。'), {
                    onDone: () => setReadingAloud(false),
                  });
                }}
              >
                {readingAloud ? <VolumeX size={12} /> : <Volume2 size={12} />}
                {readingAloud ? '停止朗读' : '朗读重点'}
              </button>
              {onSaveMemoryCard ? (
                <button
                  type="button"
                  className={`chip ${savedCardTopicIds.includes(topic.id) ? 'chip--active' : ''}`}
                  style={{ padding: '5px 10px', fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  onClick={() => {
                    if (savedCardTopicIds.includes(topic.id)) return;
                    triggerHaptic('success');
                    const keyBlocks = topic.blocks.filter((b) => b.includes('{{')).slice(0, 4);
                    const rawBack = (keyBlocks.length > 0 ? keyBlocks : topic.blocks.slice(0, 3))
                      .map((b) => b.replace(/\{\{([^}]+)\}\}/g, '**$1**').replace(/^#{1,4}\s*/, '').trim())
                      .join('；');
                    onSaveMemoryCard({
                      front: `${topic.title}（${part.partTitle}）`,
                      back: rawBack.slice(0, 560) || topic.title,
                      tag: '马克讲义',
                      deck: '理论讲义',
                      source: `讲义:${topic.id}`,
                    });
                    setSavedCardTopicIds((prev) => [...prev, topic.id]);
                  }}
                >
                  <Sparkles size={12} />
                  {savedCardTopicIds.includes(topic.id) ? '已收进记忆卡' : '收进记忆卡'}
                </button>
              ) : null}
              <div style={{ display: 'inline-flex', gap: 3 }}>
                {(['small', 'medium', 'large'] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    className={`chip ${readerScale === sc ? 'chip--active' : ''}`}
                    style={{ padding: '4px 7px', fontSize: 11 }}
                    aria-label={`讲义字号 ${sc}`}
                    onClick={() => {
                      setReaderScale(sc);
                      try {
                        localStorage.setItem(LECTURE_SCALE_KEY, sc);
                      } catch {
                        // ignore
                      }
                    }}
                  >
                    {sc === 'small' ? 'A-' : sc === 'medium' ? 'A' : 'A+'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ position: 'relative' }}>
            <Search
              size={14}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
            />
            <input
              type="search"
              className="input-field"
              style={{ paddingLeft: 32, paddingTop: 6, paddingBottom: 6, fontSize: 12 }}
              placeholder="在本专题段落内检索关键词…"
              value={blockSearchQuery}
              onChange={(e) => setBlockSearchQuery(e.target.value)}
            />
          </div>

          {readMode === 'cloze' && totalBlanks > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div className="tabular" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-secondary)' }}>
                <span>点一下蓝色空格翻出答案，再点一下立刻隐藏复背</span>
                <strong style={{ color: 'var(--accent)' }}>
                  本轮已翻 {revealedNow} / {totalBlanks}
                </strong>
              </div>
              <div style={{ height: 4, borderRadius: 99, background: 'rgba(0, 122, 255, 0.14)', overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${Math.min(100, Math.round((revealedNow / Math.max(1, totalBlanks)) * 100))}%`,
                    background: 'var(--accent)',
                    borderRadius: 99,
                    transition: 'width 0.2s ease',
                  }}
                />
              </div>
            </div>
          ) : null}
        </div>

        {/* Lecture Body Blocks */}
        <div
          ref={bodyRef}
          className="card mark-lecture-body"
          style={{
            padding: '18px 17px',
            borderRadius: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 11,
            ['--reader-font-scale' as string]: READER_SCALE_FACTOR[readerScale],
          }}
        >
          {visibleBlocks.map((b, idx) => {
            const renderInline = () =>
              b.segments.map((seg, sIdx) => {
                if (seg.type === 'text') {
                  return <React.Fragment key={sIdx}>{seg.text}</React.Fragment>;
                }
                if (readMode === 'highlight') {
                  return (
                    <span key={sIdx} className="mark-blue-highlight">
                      {seg.text}
                    </span>
                  );
                }
                const key = seg.blankKey ?? `${idx}_${sIdx}`;
                const isOpen = revealedKeys.has(key);
                return (
                  <button
                    key={key}
                    type="button"
                    className={`mark-cloze-btn ${isOpen ? 'mark-cloze-btn--revealed' : 'mark-cloze-btn--hidden'}`}
                    onClick={() => toggleBlank(key)}
                    aria-pressed={isOpen}
                    title={isOpen ? '再点一下隐藏答案' : '点击翻出考点'}
                  >
                    {seg.text}
                  </button>
                );
              });

            if (b.kind === 'h2') {
              return (
                <h3
                  key={idx}
                  style={{
                    margin: idx === 0 ? '0 0 2px' : '10px 0 2px',
                    fontSize: 'calc(16px * var(--reader-font-scale, 1))',
                    fontWeight: 800,
                    color: 'var(--accent)',
                    lineHeight: 1.5,
                    borderBottom: '0.5px solid var(--border)',
                    paddingBottom: 6,
                  }}
                >
                  {renderInline()}
                </h3>
              );
            }
            if (b.kind === 'h3') {
              return (
                <div
                  key={idx}
                  style={{
                    marginTop: 4,
                    fontSize: 'calc(14.5px * var(--reader-font-scale, 1))',
                    fontWeight: 700,
                    color: 'var(--text)',
                    lineHeight: 1.7,
                  }}
                >
                  {renderInline()}
                </div>
              );
            }
            return (
              <p
                key={idx}
                style={{
                  margin: 0,
                  fontSize: 'calc(14.5px * var(--reader-font-scale, 1))',
                  lineHeight: 1.8,
                  color: 'var(--text)',
                  wordBreak: 'break-word',
                }}
              >
                {renderInline()}
              </p>
            );
          })}
        </div>

        {/* Inline 3-Question Section Quick Check */}
        <div className="card card-blue" style={{ padding: 12, borderRadius: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
              刚看完本节？立刻检验原文记忆
            </span>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ fontSize: 12, padding: '6px 12px' }}
              onClick={() => {
                triggerHaptic('light');
                const pool: string[] = [];
                const qs: { prompt: string; options: string[]; answerIndex: number }[] = [];
                for (const b of activeEntry.topic.blocks) {
                  for (const m of b.matchAll(/\{\{([^}]+)\}\}/g)) {
                    pool.push(m[1]);
                  }
                }
                const allTopicPool = Array.from(
                  new Set([
                    ...pool,
                    '客观规律性',
                    '主观能动性',
                    '实践与认识',
                    '矛盾普遍性',
                    '矛盾特殊性',
                    '人民群众',
                  ])
                );
                for (const b of activeEntry.topic.blocks) {
                  if (qs.length >= 3) break;
                  const match = b.match(/\{\{([^}]+)\}\}/);
                  if (!match) continue;
                  const ans = match[1];
                  const cleanBlock = b.replace(match[0], '（____）').replace(/\{\{([^}]+)\}\}/g, '$1').replace(/^#{1,4}\s*/, '');
                  const distractors = allTopicPool.filter((w) => w !== ans && w.length >= 2).slice(0, 3);
                  if (distractors.length < 3) continue;
                  const rawOpts = [ans, ...distractors];
                  const ansIdx = qs.length % 4;
                  if (ansIdx !== 0) {
                    const tmp = rawOpts[ansIdx];
                    rawOpts[ansIdx] = rawOpts[0];
                    rawOpts[0] = tmp;
                  }
                  qs.push({
                    prompt: cleanBlock.slice(0, 120),
                    options: rawOpts,
                    answerIndex: ansIdx,
                  });
                }
                if (qs.length > 0) {
                  setSectionQuiz(qs);
                  setSecQuizIdx(0);
                  setSecQuizPicked(null);
                  setSecQuizHits(0);
                }
              }}
            >
              3 题秒测本节
            </button>
          </div>
          {sectionQuiz && sectionQuiz.length > 0 ? (() => {
            if (secQuizIdx >= sectionQuiz.length) {
              return (
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--good)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>本节秒测完成：命中 {secQuizHits} / {sectionQuiz.length}</span>
                  <button type="button" className="chip" style={{ fontSize: 11 }} onClick={() => setSectionQuiz(null)}>收起</button>
                </div>
              );
            }
            const sq = sectionQuiz[secQuizIdx];
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--text)' }}>
                  [{secQuizIdx + 1}/{sectionQuiz.length}] {sq.prompt}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  {sq.options.map((opt, oi) => {
                    const answeredSq = secQuizPicked !== null;
                    const isAns = oi === sq.answerIndex;
                    const isSel = secQuizPicked === oi;
                    return (
                      <button
                        key={`${oi}_${opt}`}
                        type="button"
                        disabled={answeredSq}
                        className="chip"
                        style={{
                          justifyContent: 'flex-start',
                          padding: '7px 10px',
                          fontSize: 12,
                          borderColor: answeredSq ? (isAns ? 'var(--good)' : isSel ? 'var(--bad)' : undefined) : undefined,
                          color: answeredSq ? (isAns ? 'var(--good)' : isSel ? 'var(--bad)' : undefined) : undefined,
                        }}
                        onClick={() => {
                          setSecQuizPicked(oi);
                          if (oi === sq.answerIndex) {
                            setSecQuizHits((h) => h + 1);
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
                {secQuizPicked !== null ? (
                  <button
                    type="button"
                    className="btn btn-tonal btn-pill"
                    style={{ fontSize: 12, padding: '6px 12px', alignSelf: 'flex-end' }}
                    onClick={() => {
                      setSecQuizIdx((i) => i + 1);
                      setSecQuizPicked(null);
                    }}
                  >
                    {secQuizIdx + 1 >= sectionQuiz.length ? '查看秒测结果' : '下一道'}
                  </button>
                ) : null}
              </div>
            );
          })() : null}
        </div>

        {/* Bottom Prev / Next Topic Navigation */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
          <button
            type="button"
            className="btn btn-tonal btn-pill"
            disabled={!prevEntry}
            style={{ justifyContent: 'flex-start', padding: '10px 14px', fontSize: 12.5 }}
            onClick={() => prevEntry && openTopic(prevEntry.topic)}
          >
            <ChevronLeft size={15} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {prevEntry ? `${prevEntry.topic.topicLabel} ${prevEntry.topic.title}` : '已是第一篇'}
            </span>
          </button>
          <button
            type="button"
            className="btn btn-primary btn-pill"
            disabled={!nextEntry}
            style={{ justifyContent: 'flex-end', padding: '10px 14px', fontSize: 12.5 }}
            onClick={() => nextEntry && openTopic(nextEntry.topic)}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {nextEntry ? `${nextEntry.topic.topicLabel} ${nextEntry.topic.title}` : '已是最后一篇'}
            </span>
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // SUB-VIEW C: LECTURE CATALOG (14 PARTS / 55 TOPICS / 1,824 BLUE BLANKS)
  // =========================================================================
  const q = searchQuery.trim();
  const activePart = MARK_LECTURE_PARTS.find((p) => p.id === selectedPartId) ?? MARK_LECTURE_PARTS[0];
  const baseEntries = q
    ? allTopics.filter(
        ({ part, topic }) =>
          topic.title.includes(q) ||
          topic.topicLabel.includes(q) ||
          part.partTitle.includes(q) ||
          topic.blocks.some((b) => b.replace(/\{\{([^}]+)\}\}/g, '$1').includes(q))
      )
    : catalogFilter !== 'all'
      ? allTopics
      : activePart.topics.map((topic) => ({ part: activePart, topic }));

  const visibleEntries = baseEntries.filter(({ topic }) => {
    if (catalogFilter === 'bookmarked') return bookmarkSet.has(topic.id);
    if (catalogFilter === 'weak') return weakSet.has(topic.id);
    return true;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
      {/* Overview Header Card */}
      <div className="card card-blue" style={{ padding: '16px 18px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>
              <Sparkles size={16} color="var(--accent)" />
              马克 2026–2027 政治理论讲义 · 蓝字填空版
            </div>
            <div className="tabular" style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
              完整收录 {MARK_LECTURE_META.partCount} 大部分（含《政治经济学》选学）· {MARK_LECTURE_META.topicCount} 专题 · {MARK_LECTURE_META.totalBlanks} 处考点
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ padding: '8px 14px', fontSize: 12.5 }}
            onClick={startPolEconQuiz}
          >
            <Award size={14} /> 政经 {POL_ECON_QUIZZES.length} 题随堂测
          </button>
        </div>

        <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '8px 6px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
            <div style={{ fontSize: 16.5, fontWeight: 800, color: 'var(--accent)' }}>
              {masteredTopicCount}/{MARK_LECTURE_META.topicCount}
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>已掌握专题</div>
          </div>
          <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '8px 6px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
            <div style={{ fontSize: 16.5, fontWeight: 800, color: '#0055EE' }}>
              {totalRevealedBlanks}/{MARK_LECTURE_META.totalBlanks}
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>考点已翻</div>
          </div>
          <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '8px 6px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
            <div style={{ fontSize: 16.5, fontWeight: 800, color: 'var(--good)' }}>
              {POL_ECON_QUIZZES.length} 题
            </div>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>政经随堂练习</div>
          </div>
        </div>
      </div>

      {/* Search Box + Bookmark / Weak Filter */}
      <div style={{ position: 'relative' }}>
        <Search
          size={15}
          color="var(--text-muted)"
          style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
        />
        <input
          className="input-field"
          style={{ paddingLeft: 36, paddingTop: 9, paddingBottom: 9, fontSize: 13.5 }}
          placeholder="搜索专题或正文段落（如：新质生产力、十五五、剩余价值、中央经济工作会议）"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`chip ${catalogFilter === 'all' ? 'active' : ''}`}
          style={{ padding: '5px 11px', fontSize: 12 }}
          onClick={() => setCatalogFilter('all')}
        >
          全部专题
        </button>
        <button
          type="button"
          className={`chip ${catalogFilter === 'bookmarked' ? 'active' : ''}`}
          style={{ padding: '5px 11px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
          onClick={() => setCatalogFilter('bookmarked')}
        >
          <Bookmark size={12} /> 我的书签 ({bookmarkIds.length})
        </button>
        <button
          type="button"
          className={`chip ${catalogFilter === 'weak' ? 'active' : ''}`}
          style={{ padding: '5px 11px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
          onClick={() => setCatalogFilter('weak')}
        >
          <Flag size={12} /> 薄弱待复背 ({weakIds.length})
        </button>
      </div>

      {/* 14-Part Horizontal Selector */}
      {!q && catalogFilter === 'all' ? (
        <div className="pill-scroll">
          {MARK_LECTURE_PARTS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`chip ${selectedPartId === p.id ? 'active' : ''}`}
              style={{ padding: '6px 12px', fontSize: 12 }}
              onClick={() => setSelectedPartId(p.id)}
            >
              {p.partLabel}·{p.partTitle}
            </button>
          ))}
        </div>
      ) : (
        <div style={{ fontSize: 12, color: 'var(--text-muted)', paddingLeft: 4 }}>
          全讲义检索「{q}」，共命中 {visibleEntries.length} 个专题
        </div>
      )}

      {/* Topic Grid */}
      {visibleEntries.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '26px 16px', fontSize: 13, color: 'var(--text-muted)' }}>
          未找到包含「{q}」的讲义内容，换个关键词试试。
        </div>
      ) : (
        <div className="tablet-2col" style={{ gap: 10 }}>
          {visibleEntries.map(({ part, topic }) => {
            const st = lectureProgress[topic.id];
            const revealed = st ? Math.min(st.revealedCount, topic.blankCount) : 0;
            const pct = topic.blankCount > 0 ? Math.round((revealed / topic.blankCount) * 100) : 0;
            const isBookmarked = bookmarkSet.has(topic.id);
            const isWeak = weakSet.has(topic.id);
            const matchedBlockRaw = q
              ? topic.blocks.find((b) => b.replace(/\{\{([^}]+)\}\}/g, '$1').includes(q))
              : undefined;
            const matchedSnippet = matchedBlockRaw
              ? matchedBlockRaw.replace(/\{\{([^}]+)\}\}/g, '$1').replace(/^#{1,4}\s*/, '').slice(0, 72)
              : null;
            return (
              <div
                key={topic.id}
                className="card tile-pressable"
                style={{
                  padding: '14px 16px',
                  borderRadius: 24,
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  borderColor: st?.mastered ? 'rgba(52, 199, 89, 0.35)' : isWeak ? 'rgba(255, 59, 48, 0.35)' : undefined,
                }}
                onClick={() => openTopic(topic)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: 'var(--accent)',
                      background: 'var(--accent-soft)',
                      padding: '2.5px 8.5px',
                      borderRadius: 999,
                    }}
                  >
                    {q || catalogFilter !== 'all' ? `${part.partLabel} · ` : ''}{topic.topicLabel}
                  </span>
                  <div className="tabular" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5 }}>
                    <span style={{ color: '#0055EE', fontWeight: 700 }}>{topic.blankCount} 处考点</span>
                    {isWeak ? <span style={{ color: 'var(--bad)', fontWeight: 700 }}>薄弱</span> : null}
                    {st?.mastered ? (
                      <span style={{ color: 'var(--good)', fontWeight: 700 }}>✓ 已掌握</span>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn-icon"
                      aria-label={isBookmarked ? '取消书签' : '添加书签'}
                      style={{ width: 24, height: 24, color: isBookmarked ? 'var(--accent)' : 'var(--text-muted)' }}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleBookmark(topic.id);
                      }}
                    >
                      <Bookmark size={13} fill={isBookmarked ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: 16.5, fontWeight: 800, lineHeight: 1.4, color: 'var(--text)' }}>
                  {topic.title}
                </div>
                {matchedSnippet ? (
                  <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--text-secondary)', background: 'var(--surface-alt)', padding: '6px 8px', borderRadius: 10 }}>
                    命中正文：{matchedSnippet}…
                  </div>
                ) : null}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ flex: 1, height: 4, borderRadius: 99, background: 'var(--surface-alt)', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: st?.mastered ? 'var(--good)' : 'var(--accent)', borderRadius: 99 }} />
                  </div>
                  <span className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>
                    <BookOpen size={11} style={{ verticalAlign: -1, marginRight: 3 }} />
                    P.{topic.page} · {revealed}/{topic.blankCount}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
