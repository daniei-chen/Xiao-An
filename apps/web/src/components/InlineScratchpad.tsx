import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, RotateCcw } from 'lucide-react';
import { ThemeMode } from '@xingce/core';

interface Stroke {
  points: { x: number; y: number }[];
  width: number;
  ink: 'auto' | 'blue' | 'red';
}

interface InlineScratchpadProps {
  theme: ThemeMode;
  stylusMode: boolean;
  onToggleStylus: () => void;
  resetSignal?: string | number;
  minHeight?: number;
}

/**
 * Side-by-side embedded dot-grid stylus draft board for Tablet landscape practice.
 */
export const InlineScratchpad: React.FC<InlineScratchpadProps> = ({
  theme,
  stylusMode,
  onToggleStylus,
  resetSignal,
  minHeight = 250,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const currentRef = useRef<Stroke | null>(null);
  const [inkChoice, setInkChoice] = useState<'auto' | 'blue' | 'red'>('auto');
  const [autoClear, setAutoClear] = useState<boolean>(true);
  const [hasInk, setHasInk] = useState<boolean>(false);

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      (document.documentElement.getAttribute('data-theme') === 'dark' ||
        (typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-color-scheme: dark)').matches)));

  const resolveInk = (c: 'auto' | 'blue' | 'red') => {
    if (c === 'blue') return isDark ? '#38BDF8' : '#007AFF';
    if (c === 'red') return isDark ? '#FF453A' : '#FF3B30';
    return isDark ? '#F5F5F7' : '#1D1D1F';
  };

  const redraw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const list = currentRef.current
      ? [...strokesRef.current, currentRef.current]
      : strokesRef.current;
    for (const s of list) {
      if (s.points.length === 0) continue;
      ctx.strokeStyle = resolveInk(s.ink);
      ctx.lineWidth = s.width * dpr;
      ctx.beginPath();
      ctx.moveTo(s.points[0].x * dpr, s.points[0].y * dpr);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x * dpr, s.points[i].y * dpr);
      }
      if (s.points.length === 1) {
        ctx.lineTo((s.points[0].x + 0.1) * dpr, (s.points[0].y + 0.1) * dpr);
      }
      ctx.stroke();
    }
  };

  useEffect(() => {
    let rafId: number | null = null;
    const syncSize = () => {
      const wrap = wrapRef.current;
      const canvas = canvasRef.current;
      if (!wrap || !canvas) return;
      const rect = wrap.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const nextW = Math.max(1, Math.floor(rect.width * dpr));
      const nextH = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      redraw();
    };
    const scheduleSync = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = null;
        syncSize();
      });
    };
    syncSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleSync) : null;
    if (ro && wrapRef.current) ro.observe(wrapRef.current);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [theme]);

  useEffect(() => {
    if (!autoClear) return;
    strokesRef.current = [];
    currentRef.current = null;
    setHasInk(false);
    redraw();
  }, [resetSignal, autoClear]);

  const isAllowed = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!stylusMode) return true;
    return e.pointerType === 'pen' || e.pointerType === 'mouse';
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isAllowed(e)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    currentRef.current = {
      points: [{ x: e.clientX - rect.left, y: e.clientY - rect.top }],
      width: 2.3,
      ink: inkChoice,
    };
    setHasInk(true);
    redraw();
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!currentRef.current || !isAllowed(e)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    currentRef.current.points.push({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    redraw();
  };

  const onUp = () => {
    if (!currentRef.current) return;
    strokesRef.current.push(currentRef.current);
    currentRef.current = null;
    redraw();
  };

  return (
    <div
      className="card"
      style={{
        padding: 10,
        borderRadius: 24,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        height: '100%',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)', marginRight: 2 }}>
            分屏草稿纸
          </span>
          {(
            [
              { id: 'auto', swatch: theme === 'dark' ? '#F5F5F7' : '#1D1D1F' },
              { id: 'blue', swatch: '#007AFF' },
              { id: 'red', swatch: '#FF3B30' },
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setInkChoice(c.id)}
              aria-label={`笔色-${c.id}`}
              style={{
                width: 18,
                height: 18,
                borderRadius: '50%',
                background: c.swatch,
                border: inkChoice === c.id ? '2px solid var(--accent)' : '1px solid var(--border-strong)',
                cursor: 'pointer',
                padding: 0,
              }}
            />
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <button
            type="button"
            className={`chip ${stylusMode ? 'active' : ''}`}
            style={{ padding: '4px 8px', fontSize: 11 }}
            onClick={onToggleStylus}
            title="开启后忽略手掌误触"
          >
            <PenTool size={11} style={{ verticalAlign: '-1px', marginRight: 3 }} />
            {stylusMode ? '笔模式' : '手写'}
          </button>
          <button
            type="button"
            className={`chip ${autoClear ? 'active' : ''}`}
            style={{ padding: '4px 8px', fontSize: 11 }}
            onClick={() => setAutoClear((v) => !v)}
            title="切下一题时自动清空草稿"
          >
            换题清屏
          </button>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 28, height: 28, background: 'var(--surface-elevated)' }}
            onClick={() => {
              strokesRef.current.pop();
              setHasInk(strokesRef.current.length > 0);
              redraw();
            }}
            title="撤销一笔"
          >
            <RotateCcw size={12.5} />
          </button>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 28, height: 28, background: 'var(--surface-elevated)' }}
            onClick={() => {
              strokesRef.current = [];
              currentRef.current = null;
              setHasInk(false);
              redraw();
            }}
            title="清空草稿"
          >
            <Eraser size={12.5} />
          </button>
        </div>
      </div>

      <div
        ref={wrapRef}
        className="surface-pill scratch-dot-grid"
        style={{
          position: 'relative',
          flex: 1,
          minHeight,
          borderRadius: 18,
          overflow: 'hidden',
        }}
      >
        {!hasInk ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
              fontSize: 12.5,
              color: 'var(--text-muted)',
              opacity: 0.72,
            }}
          >
            {stylusMode ? '请使用触控笔在此列式验算（已防手掌误触）' : '在此直接手写打草稿 · 截位直除更顺手'}
          </div>
        ) : null}
        <canvas
          ref={canvasRef}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          style={{ width: '100%', height: '100%', touchAction: 'none', display: 'block' }}
        />
      </div>
    </div>
  );
};
