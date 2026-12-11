import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, Eye, Headphones, RotateCcw, Sparkles, Undo2, Volume2 } from 'lucide-react';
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
}

interface QuickFlashcardStreamProps {
  title: string;
  backLabel: string;
  items: QuickFlashcardItem[];
  onRateFsrs?: (cardId: string, known: boolean) => void;
  onBack: () => void;
}

const EDGE_SAFE_PX = 24;

export const QuickFlashcardStream: React.FC<QuickFlashcardStreamProps> = ({
  title,
  backLabel,
  items,
  onRateFsrs,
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
    stopSpeech();
  }, [items]);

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

  const markKnown = () => {
    if (!current) return;
    stopSpeech();
    triggerHaptic('success');
    onRateFsrs?.(current.id, true);
    setUndoStack((prev) => [...prev.slice(-19), { cursor, knownCount, vagueIds }]);
    setKnownCount((c) => c + 1);
    setFlipped(false);
    setDragX(0);
    setCursor((i) => i + 1);
  };

  const markVague = () => {
    if (!current) return;
    stopSpeech();
    triggerHaptic('light');
    onRateFsrs?.(current.id, false);
    setUndoStack((prev) => [...prev.slice(-19), { cursor, knownCount, vagueIds }]);
    setVagueIds((prev) => (prev.includes(current.id) ? prev : [...prev, current.id]));
    setFlipped(false);
    setDragX(0);
    setCursor((i) => i + 1);
  };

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
              {current?.tag}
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
                    ? [current.back, current.extra].filter(Boolean).join('。')
                    : [current.front, current.hint].filter(Boolean).join('。');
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

          <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--text)', lineHeight: 1.4 }}>
            {current?.front}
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
                {current?.back}
              </div>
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
              <Eye size={15} /> 点击翻看正面解析（空格）
            </button>
          )}
        </div>
      </div>

      <div className="flash-actions">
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
      </div>
    </div>
  );
};
