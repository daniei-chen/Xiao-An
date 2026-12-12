import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  Eraser,
  Grid,
  Highlighter,
  PenTool,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import { registerBackHandler } from '../utils/nativeBridge';

interface Stroke {
  points: { x: number; y: number }[];
  width: number;
  ink: 'auto' | 'blue' | 'red';
  tool?: 'pen' | 'highlighter';
}

interface ScratchpadOverlayProps {
  open: boolean;
  stylusMode: boolean;
  onToggleStylus: () => void;
  onSplitChange?: (active: boolean) => void;
  onClose: () => void;
  theme: 'light' | 'dark';
}

const MAX_SCRATCH_PAGES = 8;

export const ScratchpadOverlay: React.FC<ScratchpadOverlayProps> = ({
  open,
  stylusMode,
  onToggleStylus,
  onSplitChange,
  onClose,
  theme,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pagesRef = useRef<Stroke[][]>([[]]);
  const [pageIdx, setPageIdx] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const pageIdxRef = useRef(0);
  pageIdxRef.current = pageIdx;

  const currentStrokeRef = useRef<Stroke | null>(null);
  const [lineWidth, setLineWidth] = useState<number>(2.5);
  const [toolMode, setToolMode] = useState<'pen' | 'highlighter'>('pen');
  const [inkChoice, setInkChoice] = useState<'auto' | 'blue' | 'red'>('auto');
  const [paperMode, setPaperMode] = useState<'glass' | 'dot'>('glass');
  const [layoutMode, setLayoutMode] = useState<'full' | 'split'>('full');
  const isWideViewport = typeof window !== 'undefined' && window.innerWidth >= 900;

  const resolveInkColor = (choice: 'auto' | 'blue' | 'red', tool: 'pen' | 'highlighter' = 'pen'): string => {
    if (tool === 'highlighter' && choice === 'auto') {
      return theme === 'dark' ? '#FDE047' : '#FACC15';
    }
    if (choice === 'blue') return theme === 'dark' ? '#38BDF8' : '#007AFF';
    if (choice === 'red') return theme === 'dark' ? '#FF453A' : '#FF3B30';
    return theme === 'dark' ? '#F5F5F7' : '#1D1D1F';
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

    const pageStrokes = pagesRef.current[pageIdxRef.current] ?? [];
    const all = currentStrokeRef.current ? [...pageStrokes, currentStrokeRef.current] : pageStrokes;
    for (const s of all) {
      if (s.points.length === 0) continue;
      const tool = s.tool ?? 'pen';
      ctx.save();
      ctx.globalAlpha = tool === 'highlighter' ? 0.28 : 1;
      ctx.strokeStyle = resolveInkColor(s.ink, tool);
      ctx.lineWidth = (tool === 'highlighter' ? 16 : s.width) * dpr;
      ctx.beginPath();
      ctx.moveTo(s.points[0].x * dpr, s.points[0].y * dpr);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x * dpr, s.points[i].y * dpr);
      }
      if (s.points.length === 1) {
        ctx.lineTo((s.points[0].x + 0.1) * dpr, (s.points[0].y + 0.1) * dpr);
      }
      ctx.stroke();
      ctx.restore();
    }
  };

  useEffect(() => {
    onSplitChange?.(open && layoutMode === 'split' && isWideViewport);
    return () => onSplitChange?.(false);
  }, [open, layoutMode, isWideViewport, onSplitChange]);

  useEffect(() => {
    if (!open) return;
    const resize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.parentElement?.getBoundingClientRect();
      canvas.width = Math.floor((rect?.width || window.innerWidth) * dpr);
      canvas.height = Math.floor((rect?.height || window.innerHeight) * dpr);
      redraw();
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [open, theme, layoutMode, pageIdx]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const unreg = registerBackHandler(() => {
      onClose();
      return true;
    });
    return () => {
      window.removeEventListener('keydown', onKey);
      unreg();
    };
  }, [open, onClose]);

  if (!open) return null;

  const isAllowedPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!stylusMode) return true;
    return e.pointerType === 'pen' || e.pointerType === 'mouse';
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isAllowedPointer(e)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    currentStrokeRef.current = {
      points: [{ x: e.clientX - rect.left, y: e.clientY - rect.top }],
      width: lineWidth,
      ink: inkChoice,
      tool: toolMode,
    };
    redraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!currentStrokeRef.current || !isAllowedPointer(e)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    currentStrokeRef.current.points.push({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    redraw();
  };

  const handlePointerUp = () => {
    if (!currentStrokeRef.current) return;
    const curPage = pagesRef.current[pageIdxRef.current] ?? [];
    curPage.push(currentStrokeRef.current);
    pagesRef.current[pageIdxRef.current] = curPage;
    currentStrokeRef.current = null;
    redraw();
  };

  const splitOn = layoutMode === 'split' && isWideViewport;

  return (
    <div
      className={paperMode === 'dot' ? 'scratch-dot-grid' : undefined}
      role="dialog"
      aria-modal="true"
      aria-label="手写草稿板"
      style={{
        position: 'fixed',
        top: 0,
        bottom: 0,
        right: 0,
        left: splitOn ? '55vw' : 0,
        width: splitOn ? '45vw' : undefined,
        zIndex: 55,
        borderLeft: splitOn ? '1px solid var(--border-strong)' : undefined,
        boxShadow: splitOn ? 'var(--shadow-float)' : undefined,
        backgroundColor:
          paperMode === 'dot' || splitOn
            ? theme === 'dark'
              ? 'rgba(12,12,14,0.96)'
              : 'rgba(255,255,255,0.97)'
            : theme === 'dark'
              ? 'rgba(0,0,0,0.42)'
              : 'rgba(255,255,255,0.42)',
        backdropFilter: paperMode === 'dot' || splitOn ? 'none' : 'blur(1.5px)',
      }}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ width: '100%', height: '100%', touchAction: 'none', display: 'block' }}
      />

      {/* Apple Pencil Floating Glass Tool Palette */}
      <div
        style={{
          position: splitOn ? 'absolute' : 'fixed',
          top: 'calc(14px + var(--safe-top))',
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          alignItems: 'center',
          gap: 5,
          background: 'var(--glass-bar)',
          backdropFilter: 'blur(34px) saturate(210%)',
          WebkitBackdropFilter: 'blur(34px) saturate(210%)',
          border: '0.5px solid var(--border-strong)',
          borderRadius: 9999,
          padding: '5px 8px',
          boxShadow: 'var(--shadow-float)',
          maxWidth: splitOn ? 'calc(45vw - 20px)' : 'calc(100vw - 16px)',
          overflowX: 'auto',
          scrollbarWidth: 'none',
        }}
      >
        {/* 3 Ink Color Dots */}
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
              width: 22,
              height: 22,
              borderRadius: '50%',
              background: c.swatch,
              border: inkChoice === c.id ? '2.5px solid var(--accent)' : '1.5px solid var(--border-strong)',
              transform: inkChoice === c.id ? 'scale(1.14)' : 'scale(1)',
              cursor: 'pointer',
              padding: 0,
              flexShrink: 0,
              transition: 'transform 0.14s ease',
            }}
          />
        ))}

        <div style={{ width: 1, height: 18, background: 'var(--border-strong)', margin: '0 2px' }} />

        <button
          type="button"
          className={`chip ${stylusMode ? 'active' : ''}`}
          style={{ padding: '5px 9px', fontSize: 11.5 }}
          onClick={onToggleStylus}
          title="触控笔防误触"
        >
          <PenTool size={12} style={{ verticalAlign: '-1px', marginRight: 3 }} />
          {stylusMode ? '笔模式' : '手写'}
        </button>

        <button
          type="button"
          className={`chip ${paperMode === 'dot' ? 'active' : ''}`}
          style={{ padding: '5px 9px', fontSize: 11.5 }}
          onClick={() => setPaperMode((p) => (p === 'glass' ? 'dot' : 'glass'))}
          title="切换透视看题 / 点阵白板"
        >
          <Grid size={12} style={{ verticalAlign: '-1px', marginRight: 3 }} />
          {paperMode === 'dot' ? '点阵纸' : '透视'}
        </button>

        <button
          type="button"
          className="chip"
          style={{ padding: '5px 9px', fontSize: 11.5 }}
          onClick={() => setLineWidth((w) => (w === 2.5 ? 4.5 : 2.5))}
        >
          {lineWidth === 2.5 ? '细' : '粗'}
        </button>

        <button
          type="button"
          className={`chip ${toolMode === 'highlighter' ? 'active' : ''}`}
          style={{ padding: '5px 9px', fontSize: 12 }}
          onClick={() => setToolMode((t) => (t === 'pen' ? 'highlighter' : 'pen'))}
          title="荧光笔高亮标注"
        >
          <Highlighter size={12} style={{ verticalAlign: '-1px', marginRight: 3 }} />
          荧光
        </button>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
          <button
            type="button"
            className="btn-icon btn"
            style={{ width: 26, height: 26 }}
            disabled={pageIdx <= 0}
            onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
            title="上一页草稿"
          >
            <ChevronLeft size={13} />
          </button>
          <span className="tabular" style={{ fontSize: 11, fontWeight: 700, padding: '0 3px', color: 'var(--text-secondary)' }}>
            {pageIdx + 1}/{pageCount}
          </span>
          <button
            type="button"
            className="btn-icon btn"
            style={{ width: 26, height: 26 }}
            onClick={() => {
              if (pageIdx + 1 < pagesRef.current.length) {
                setPageIdx(pageIdx + 1);
                return;
              }
              if (pagesRef.current.length < MAX_SCRATCH_PAGES) {
                pagesRef.current.push([]);
                setPageCount(pagesRef.current.length);
                setPageIdx(pagesRef.current.length - 1);
              }
            }}
            title={pageIdx + 1 < pageCount ? '下一页草稿' : '新建一页草稿'}
          >
            {pageIdx + 1 < pageCount ? <ChevronRight size={13} /> : <Plus size={13} />}
          </button>
        </div>

        {isWideViewport ? (
          <button
            type="button"
            className={`chip ${layoutMode === 'split' ? 'active' : ''}`}
            style={{ padding: '5px 9px', fontSize: 12 }}
            onClick={() => setLayoutMode((m) => (m === 'full' ? 'split' : 'full'))}
            title="平板右侧挤压分屏草稿"
          >
            <Columns2 size={12} style={{ verticalAlign: '-1px', marginRight: 3 }} />
            {layoutMode === 'split' ? '全屏' : '右侧分屏'}
          </button>
        ) : null}

        <button
          type="button"
          className="btn-icon btn"
          style={{ width: 30, height: 30 }}
          onClick={() => {
            pagesRef.current[pageIdxRef.current]?.pop();
            redraw();
          }}
          title="撤销一笔"
        >
          <RotateCcw size={13.5} />
        </button>
        <button
          type="button"
          className="btn-icon btn"
          style={{ width: 30, height: 30 }}
          onClick={() => {
            pagesRef.current[pageIdxRef.current] = [];
            currentStrokeRef.current = null;
            redraw();
          }}
          title="清空当前页草稿"
        >
          <Eraser size={13.5} />
        </button>
        <button
          type="button"
          className="btn-icon btn btn-primary"
          style={{ width: 30, height: 30 }}
          onClick={onClose}
          title="收起草稿板"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
};
