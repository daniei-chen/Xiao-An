import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Check, ChevronLeft, Eye, Headphones, Pencil, RotateCcw, Sparkles, Star, Undo2, Volume2 } from 'lucide-react';
import { FsrsCardState, FsrsRating, parseClozeSegments, previewFsrsFourRatings } from '@xingce/core';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { speakChinese, stopSpeech } from '../utils/speechEngine';
import { AudioStudyPlayer } from './AudioStudyPlayer';

export interface QuickFlashcardItem {
  id: string;
  tag: string;
  front: string;
  hint?: string;
  back: string;
  extra?: string;
  starred?: boolean;
  deck?: string;
  mnemonic?: string;
}

interface QuickFlashcardStreamProps {
  title: string;
  backLabel: string;
  items: QuickFlashcardItem[];
  onRateFsrs?: (cardId: string, known: boolean) => void;
  onRateFsrsExact?: (cardId: string, rating: FsrsRating) => void;
  fsrsStates?: Record<string, FsrsCardState>;
  desiredRetention?: number;
  onToggleStar?: (cardId: string, nextStarred: boolean) => void;
  onEditCard?: (cardId: string, patch: { front: string; back: string; tag: string; deck?: string; mnemonic?: string }) => void;
  initialReverse?: boolean;
  onBack: () => void;
}

const EDGE_SAFE_PX = 24;

export const QuickFlashcardStream: React.FC<QuickFlashcardStreamProps> = ({
  title,
  backLabel,
  items,
  onRateFsrs,
  onRateFsrsExact,
  fsrsStates,
  desiredRetention = 0.9,
  onToggleStar,
  onEditCard,
  initialReverse = false,
  onBack,
}) => {
  const [deck, setDeck] = useState<QuickFlashcardItem[]>(items);
  const [cursor, setCursor] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knownCount, setKnownCount] = useState(0);
  const [vagueIds, setVagueIds] = useState<string[]>([]);
  const [undoStack, setUndoStack] = useState<{ cursor: number; knownCount: number; vagueIds: string[] }[]>([]);
  const [dragX, setDragX] = useState(0);
  const [audioMode, setAudioMode] = useState(false);
  const [reverseMode, setReverseMode] = useState(initialReverse);
  const [clozeMode, setClozeMode] = useState(true);
  const [fourRateMode, setFourRateMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('xiaoan_flashcard_4rate_v1') === '1';
    } catch {
      return false;
    }
  });
  const [revealedClozes, setRevealedClozes] = useState<number[]>([]);
  const [editing, setEditing] = useState(false);
  const [editFront, setEditFront] = useState('');
  const [editBack, setEditBack] = useState('');
  const [editTag, setEditTag] = useState('');
  const [editDeck, setEditDeck] = useState('');
  const [editMnemonic, setEditMnemonic] = useState('');
  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const axisRef = useRef<'x' | 'y' | null>(null);

  useEffect(() => {
    setDeck(items);
    setCursor(0);
    setFlipped(false);
    setKnownCount(0);
    setVagueIds([]);
    setUndoStack([]);
    setDragX(0);
    setRevealedClozes([]);
    setEditing(false);
    stopSpeech();
  }, [items]);

  useEffect(() => {
    setRevealedClozes([]);
    setEditing(false);
  }, [cursor]);

  useEffect(() => () => stopSpeech(), []);

  useEffect(() => {
    if (audioMode) return;
    return registerBackHandler(() => {
      onBack();
      return true;
    });
  }, [audioMode, onBack]);

  const finished = deck.length === 0 || cursor >= deck.length;
  const current = !finished ? deck[cursor] : null;
  const faceFrontText = current ? (reverseMode ? current.back : current.front) : '';
  const faceBackText = current ? (reverseMode ? current.front : current.back) : '';
  const clozeSegs = useMemo(() => (faceFrontText ? parseClozeSegments(faceFrontText) : []), [faceFrontText]);
  const hasCloze = useMemo(() => clozeSegs.some((s) => s.isCloze), [clozeSegs]);

  const rateExact = (rating: FsrsRating) => {
    if (!current) return;
    stopSpeech();
    const isKnown = rating >= 3;
    triggerHaptic(isKnown ? 'success' : 'light');
    if (onRateFsrsExact) {
      onRateFsrsExact(current.id, rating);
    } else {
      onRateFsrs?.(current.id, isKnown);
    }
    setUndoStack((prev) => [...prev.slice(-19), { cursor, knownCount, vagueIds }]);
    if (isKnown) {
      setKnownCount((c) => c + 1);
    } else {
      setVagueIds((prev) => (prev.includes(current.id) ? prev : [...prev, current.id]));
    }
    setFlipped(false);
    setDragX(0);
    setCursor((i) => i + 1);
  };

  const markKnown = () => rateExact(3);

  const markVague = () => rateExact(2);

  const fourRatingPreviews = useMemo(
    () => (current ? previewFsrsFourRatings(fsrsStates?.[current.id], desiredRetention) : []),
    [current, fsrsStates, desiredRetention]
  );

  const undoLast = () => {
    const prev = undoStack[undoStack.length - 1];
    if (!prev) return;
    stopSpeech();
    triggerHaptic('light');
    setUndoStack((s) => s.slice(0, -1));
    setCursor(prev.cursor);
    setKnownCount(prev.knownCount);
    setVagueIds(prev.vagueIds);
    setFlipped(false);
    setDragX(0);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (audioMode) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undoLast();
        return;
      }
      if (e.key === 'Backspace' && undoStack.length > 0) {
        e.preventDefault();
        undoLast();
        return;
      }
      if (finished) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((v) => !v);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        markKnown();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        markVague();
      } else if (fourRateMode && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        rateExact(Number(e.key) as FsrsRating);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (audioMode) {
    return (
      <AudioStudyPlayer
        title={title}
        backLabel="闪卡"
        items={items}
        onRateFsrs={onRateFsrs}
        onBack={() => setAudioMode(false)}
      />
    );
  }

  if (finished) {
    const vagueItems = deck.filter((d) => vagueIds.includes(d.id));
    const total = Math.max(1, deck.length);
    const acc = Math.round((knownCount / total) * 100);
    return (
      <div className="app-shell app-shell--no-tab subject-page">
        <div className="ios-nav-bar subject-nav">
          <button type="button" className="ios-back-btn" onClick={onBack}>
            <ChevronLeft size={20} /> {backLabel}
          </button>
          <span className="subject-nav__title">{title} · 结算</span>
          <span style={{ width: 48 }} />
        </div>

        <div className="card card-blue" style={{ padding: 20, borderRadius: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>单手闪卡完成</div>
          <div className="tabular" style={{ fontSize: 42, fontWeight: 800, color: 'var(--text)' }}>
            {acc}%
          </div>
          <div className="tabular" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            秒懂 {knownCount} 张 · 待巩固 {vagueItems.length} 张 · 共 {deck.length} 张
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
            {vagueItems.length > 0 ? (
              <button
                type="button"
                className="btn btn-primary btn-pill"
                style={{ width: '100%', padding: '12px', fontSize: 14 }}
                onClick={() => {
                  setDeck(vagueItems);
                  setCursor(0);
                  setFlipped(false);
                  setKnownCount(0);
                  setVagueIds([]);
                  setUndoStack([]);
                }}
              >
                <RotateCcw size={15} /> 只刷 {vagueItems.length} 张模糊卡
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ width: '100%', padding: '12px', fontSize: 14 }}
              onClick={() => {
                setDeck(items);
                setCursor(0);
                setFlipped(false);
                setKnownCount(0);
                setVagueIds([]);
                setUndoStack([]);
              }}
            >
              重新刷全部 {items.length} 张
            </button>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ width: '100%', padding: '12px', fontSize: 14 }}
              onClick={onBack}
            >
              返回列表
            </button>
          </div>
        </div>
      </div>
    );
  }

  const pct = Math.round(((cursor + 1) / deck.length) * 100);

  return (
    <div className="app-shell app-shell--no-tab subject-page">
      <div className="ios-nav-bar subject-nav">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={20} /> {backLabel}
        </button>
        <span className="subject-nav__title tabular">{title} · {cursor + 1}/{deck.length}</span>
        <button
          type="button"
          className="chip chip--active"
          style={{ fontSize: 12, padding: '4px 10px' }}
          onClick={() => {
            triggerHaptic('light');
            setAudioMode(true);
          }}
        >
          <Headphones size={12} /> 磨耳朵
        </button>
      </div>

      <div style={{ height: 6, borderRadius: 999, background: 'var(--border)', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: 'var(--accent)', transition: 'width 180ms ease' }} />
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
        <button
          type="button"
          className={`chip${reverseMode ? ' chip--active' : ''}`}
          style={{ fontSize: 11, padding: '4px 10px' }}
          onClick={() => {
            triggerHaptic('light');
            setReverseMode((v) => !v);
            setFlipped(false);
          }}
        >
          <ArrowLeftRight size={11} /> {reverseMode ? '反向抽测中（看背推正）' : '反向抽测'}
        </button>
        <button
          type="button"
          className={`chip${clozeMode ? ' chip--active' : ''}`}
          style={{ fontSize: 11, padding: '4px 10px' }}
          onClick={() => {
            triggerHaptic('light');
            setClozeMode((v) => !v);
          }}
        >
          <Eye size={11} /> {clozeMode ? '蓝字隐藏已开' : '显示完整原文'}
        </button>
        <button
          type="button"
          className={`chip${fourRateMode ? ' chip--active' : ''}`}
          style={{ fontSize: 11, padding: '4px 10px' }}
          onClick={() => {
            triggerHaptic('light');
            const next = !fourRateMode;
            setFourRateMode(next);
            try {
              localStorage.setItem('xiaoan_flashcard_4rate_v1', next ? '1' : '0');
            } catch {
              // ignore storage error
            }
          }}
        >
          {fourRateMode ? 'FSRS 4档评分开' : '4档 FSRS'}
        </button>
        {hasCloze && clozeMode ? (
          <button
            type="button"
            className="chip"
            style={{ fontSize: 11, padding: '4px 10px' }}
            onClick={() => {
              triggerHaptic('light');
              setRevealedClozes(clozeSegs.filter((s) => s.isCloze).map((s) => s.clozeIndex));
            }}
          >
            全部揭晓
          </button>
        ) : null}
        {current && onToggleStar ? (
          <button
            type="button"
            className={`chip${current.starred ? ' chip--active' : ''}`}
            style={{ fontSize: 11, padding: '4px 10px' }}
            onClick={() => {
              triggerHaptic('light');
              const nextStar = !current.starred;
              onToggleStar(current.id, nextStar);
              setDeck((prev) => prev.map((item) => (item.id === current.id ? { ...item, starred: nextStar } : item)));
            }}
          >
            <Star size={11} /> {current.starred ? '已标星' : '标星'}
          </button>
        ) : null}
        {current && onEditCard ? (
          <button
            type="button"
            className="chip"
            style={{ fontSize: 11, padding: '4px 10px' }}
            onClick={() => {
              setEditFront(current.front);
              setEditBack(current.back);
              setEditTag(current.tag);
              setEditDeck(current.deck ?? '');
              setEditMnemonic(current.mnemonic ?? '');
              setEditing((v) => !v);
            }}
          >
            <Pencil size={11} /> 编辑/口诀
          </button>
        ) : null}
      </div>

      {editing && current && onEditCard ? (
        <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 700 }}>编辑记忆卡 & 考场防坑口诀</div>
          <input className="input" value={editFront} onChange={(e) => setEditFront(e.target.value)} placeholder="正面（可用 {{关键词}} 或 **重点**）" />
          <textarea className="input" rows={2} value={editBack} onChange={(e) => setEditBack(e.target.value)} placeholder="背面答案 / 辨析" />
          <div style={{ display: 'flex', gap: 6 }}>
            <input className="input" value={editTag} onChange={(e) => setEditTag(e.target.value)} placeholder="标签" />
            <input className="input" value={editDeck} onChange={(e) => setEditDeck(e.target.value)} placeholder="卡组（可选）" />
          </div>
          <input className="input" value={editMnemonic} onChange={(e) => setEditMnemonic(e.target.value)} placeholder="防坑口诀（可选）" />
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-soft btn-pill" onClick={() => setEditing(false)}>取消</button>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              onClick={() => {
                onEditCard(current.id, {
                  front: editFront,
                  back: editBack,
                  tag: editTag,
                  deck: editDeck || undefined,
                  mnemonic: editMnemonic || undefined,
                });
                setDeck((prev) =>
                  prev.map((it) =>
                    it.id === current.id
                      ? {
                          ...it,
                          front: editFront.trim() || it.front,
                          back: editBack.trim() || it.back,
                          tag: editTag.trim() || it.tag,
                          deck: editDeck.trim() || undefined,
                          mnemonic: editMnemonic.trim() || undefined,
                        }
                      : it
                  )
                );
                setEditing(false);
              }}
            >
              保存修改
            </button>
          </div>
        </div>
      ) : null}

      <div className="flash-stage flashcard-3d-stage">
        {dragX >= 28 ? (
          <span className="flashcard-3d-badge flashcard-3d-badge--known">秒懂过关 →</span>
        ) : null}
        {dragX <= -28 ? (
          <span className="flashcard-3d-badge flashcard-3d-badge--vague">← 模糊再背</span>
        ) : null}
        <div
          role="button"
          tabIndex={0}
          className={`card flash-card flashcard-3d-inner${flipped ? ' flashcard-3d-inner--flipped' : ''}`}
          style={{
            padding: 20,
            borderRadius: 24,
            transform: `translateX(${dragX}px) rotate(${(dragX * 0.04).toFixed(2)}deg) scale(${flipped ? 1.01 : 1})`,
            transition: dragX === 0 ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease' : 'none',
            borderColor:
              dragX >= 28
                ? 'var(--good)'
                : dragX <= -28
                  ? 'var(--warn)'
                  : undefined,
            cursor: 'pointer',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 14,
          }}
          onClick={() => {
            if (Math.abs(dragX) < 8) {
              triggerHaptic('light');
              setFlipped((v) => !v);
            }
          }}
          onTouchStart={(e) => {
            if (e.touches.length !== 1) return;
            const cx = e.touches[0].clientX;
            const vw = typeof window !== 'undefined' ? window.innerWidth : 9999;
            if (cx < EDGE_SAFE_PX || cx > vw - EDGE_SAFE_PX) {
              startXRef.current = null;
              startYRef.current = null;
              axisRef.current = null;
              return;
            }
            startXRef.current = cx;
            startYRef.current = e.touches[0].clientY;
            axisRef.current = null;
          }}
          onTouchMove={(e) => {
            if (startXRef.current === null || startYRef.current === null || e.touches.length !== 1) return;
            const dx = e.touches[0].clientX - startXRef.current;
            const dy = e.touches[0].clientY - startYRef.current;
            if (!axisRef.current && Math.hypot(dx, dy) >= 10) {
              axisRef.current = Math.abs(dy) >= Math.abs(dx) * 0.85 ? 'y' : 'x';
            }
            if (axisRef.current === 'x') {
              setDragX(Math.max(-120, Math.min(120, dx)));
            }
          }}
          onTouchEnd={() => {
            if (axisRef.current === 'x') {
              if (dragX >= 60) {
                markKnown();
              } else if (dragX <= -60) {
                markVague();
              } else {
                setDragX(0);
              }
            } else {
              setDragX(0);
            }
            startXRef.current = null;
            startYRef.current = null;
            axisRef.current = null;
          }}
          onTouchCancel={() => {
            setDragX(0);
            startXRef.current = null;
            startYRef.current = null;
            axisRef.current = null;
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span className="chip" style={{ fontSize: 11, padding: '3px 10px' }}>
              {current?.tag}{current?.deck ? ` · ${current.deck}` : ''}
            </span>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                className="chip"
                style={{ fontSize: 11, padding: '3px 8px' }}
                aria-label="朗读当前卡片"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHaptic('light');
                  if (!current) return;
                  stopSpeech();
                  const speechText = flipped
                    ? [faceBackText, current.mnemonic, current.extra].filter(Boolean).join('。')
                    : [faceFrontText, current.hint].filter(Boolean).join('。');
                  speakChinese(speechText);
                }}
              >
                <Volume2 size={12} /> 朗读
              </button>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {flipped ? '已翻面 · 左滑模糊 / 右滑秒懂' : '点击翻看答案 · 左右滑动判别'}
              </span>
            </div>
          </div>

          <div style={{ fontSize: reverseMode ? 16 : 20, fontWeight: 700, color: 'var(--text)', lineHeight: 1.5 }}>
            {hasCloze && clozeMode && !flipped ? (
              clozeSegs.map((seg, idx) =>
                seg.isCloze ? (
                  <button
                    key={`${seg.clozeIndex}_${idx}`}
                    type="button"
                    className={`chip${revealedClozes.includes(seg.clozeIndex) ? ' chip--active' : ''}`}
                    style={{ fontSize: '0.9em', padding: '2px 8px', margin: '0 3px', verticalAlign: 'baseline' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic('light');
                      setRevealedClozes((prev) =>
                        prev.includes(seg.clozeIndex) ? prev : [...prev, seg.clozeIndex]
                      );
                    }}
                  >
                    {revealedClozes.includes(seg.clozeIndex) ? seg.text : '点击揭晓'}
                  </button>
                ) : (
                  <span key={idx}>{seg.text}</span>
                )
              )
            ) : (
              faceFrontText
            )}
          </div>

          {current?.hint ? (
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {current.hint}
            </div>
          ) : null}

          {flipped ? (
            <div
              style={{
                padding: 14,
                borderRadius: 18,
                background: 'var(--accent-soft)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)', lineHeight: 1.5 }}>
                {faceBackText}
              </div>
              {current?.mnemonic ? (
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', lineHeight: 1.5 }}>
                  防坑口诀：{current.mnemonic}
                </div>
              ) : null}
              {current?.extra ? (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {current.extra}
                </div>
              ) : null}
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ padding: '10px 14px', fontSize: 13 }}
              onClick={(e) => {
                e.stopPropagation();
                triggerHaptic('light');
                setFlipped(true);
              }}
            >
              <Eye size={15} /> {reverseMode ? '点击翻看原题面/词条（空格）' : '点击翻看背面解析（空格）'}
            </button>
          )}
        </div>
      </div>

      <div className="flash-actions" style={{ flexWrap: 'wrap' }}>
        {undoStack.length > 0 ? (
          <button
            type="button"
            className="btn btn-soft btn-pill"
            style={{ padding: '12px 14px', fontSize: 13 }}
            aria-label="撤回上一张"
            onClick={undoLast}
          >
            <Undo2 size={15} /> 撤回
          </button>
        ) : null}
        {fourRateMode && fourRatingPreviews.length === 4 ? (
          fourRatingPreviews.map((item) => (
            <button
              key={item.rating}
              type="button"
              className={`btn btn-pill ${item.rating >= 3 ? 'btn-primary' : 'btn-tonal'}`}
              style={{ flex: 1, minWidth: 72, padding: '10px 6px', fontSize: 12, display: 'flex', flexDirection: 'column', gap: 2 }}
              onClick={() => rateExact(item.rating)}
            >
              <strong>
                {item.rating}·{item.label}
              </strong>
              <span style={{ fontSize: 10, opacity: 0.85 }}>{item.intervalLabel}</span>
            </button>
          ))
        ) : (
          <>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ flex: 1, padding: '12px', fontSize: 14 }}
              onClick={markVague}
            >
              <Sparkles size={15} /> 模糊再背 (←)
            </button>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ flex: 1, padding: '12px', fontSize: 14 }}
              onClick={markKnown}
            >
              <Check size={15} /> 秒懂过关 (→)
            </button>
          </>
        )}
      </div>
    </div>
  );
};
