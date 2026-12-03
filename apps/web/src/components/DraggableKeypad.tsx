import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Delete, Keyboard, RotateCcw, Shuffle } from 'lucide-react';
import { KeypadOrder } from '@xingce/core';
import { triggerHaptic } from '../utils/nativeBridge';
import { playKeyTapSound } from '../utils/sound';

interface DraggableKeypadProps {
  order: KeypadOrder;
  shuffleSeed?: number;
  allowSlash?: boolean;
  soundEnabled?: boolean;
  scale?: number;
  offsetX?: number;
  onScaleChange?: (scale: number) => void;
  onOffsetXChange?: (offsetX: number) => void;
  onInput: (char: string) => void;
  onToggleSign: () => void;
  onBackspace: () => void;
  onClear: () => void;
  onSubmit: () => void;
  onToggleNativeKeyboard?: () => void;
  onCycleOrder?: () => void;
  submitLabel?: string;
  /** Floating top-bar draggable + side-edge resizable mode for Tablet screens */
  floating?: boolean;
}

interface FloatingLayout {
  x: number;
  y: number;
  width: number;
  custom: boolean;
}

const STORAGE_KEY = 'xingce_tablet_floating_keypad_v1';
const MIN_WIDTH = 256;
const MAX_WIDTH = 540;
const EDGE_MARGIN = 10;

function seededShuffle(items: string[], seed: number): string[] {
  const arr = [...items];
  let s = (seed + 1) * 9301 + 49297;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function estimateKeypadHeight(width: number): number {
  const ratio = width / 380;
  const keyH = Math.round(Math.max(38, Math.min(64, 48 * ratio)));
  const gap = Math.round(Math.max(5, Math.min(11, 7 * ratio)));
  return keyH * 5 + gap * 4 + 78;
}

function computeDefaultLayout(): FloatingLayout {
  if (typeof window === 'undefined') {
    return { x: 840, y: 430, width: 396, custom: false };
  }
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (vw >= 900) {
    const width = Math.round(Math.max(336, Math.min(416, (vw - 68) * 0.4)));
    const estH = estimateKeypadHeight(width);
    const x = Math.max(EDGE_MARGIN, vw - width - 34);
    const y = Math.max(96, vh - estH - 18);
    return { x, y, width, custom: false };
  }
  const width = Math.min(400, vw - 40);
  const estH = estimateKeypadHeight(width);
  return {
    x: Math.round((vw - width) / 2),
    y: Math.max(96, vh - estH - 22),
    width,
    custom: false,
  };
}

function clampLayout(layout: FloatingLayout, measuredHeight?: number): FloatingLayout {
  if (typeof window === 'undefined') return layout;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const maxW = Math.min(MAX_WIDTH, vw - EDGE_MARGIN * 2);
  const width = Math.round(Math.max(MIN_WIDTH, Math.min(maxW, layout.width)));
  const h = measuredHeight ?? estimateKeypadHeight(width);
  const x = Math.round(Math.max(EDGE_MARGIN, Math.min(vw - width - EDGE_MARGIN, layout.x)));
  const y = Math.round(Math.max(EDGE_MARGIN, Math.min(vh - h - EDGE_MARGIN, layout.y)));
  return { ...layout, x, y, width };
}

function loadInitialLayout(): FloatingLayout {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FloatingLayout>;
      if (
        typeof parsed.x === 'number' &&
        typeof parsed.y === 'number' &&
        typeof parsed.width === 'number'
      ) {
        return clampLayout({
          x: parsed.x,
          y: parsed.y,
          width: parsed.width,
          custom: true,
        });
      }
    }
  } catch {
    // ignore storage errors
  }
  return computeDefaultLayout();
}

/**
 * Dual-adaptive Apple iOS / iPadOS Numeric Keypad:
 * - Phone: Fixed full-width screen-adaptive raised glass dock.
 * - Tablet (floating): Top-bar draggable anywhere on screen + Left/Right side-edge resizable.
 */
export const DraggableKeypad: React.FC<DraggableKeypadProps> = ({
  order,
  shuffleSeed = 0,
  allowSlash = false,
  soundEnabled = true,
  onInput,
  onToggleSign,
  onBackspace,
  onClear,
  onSubmit,
  onToggleNativeKeyboard,
  onCycleOrder,
  submitLabel = '确定',
  floating = false,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<FloatingLayout>(loadInitialLayout);
  const [interaction, setInteraction] = useState<'idle' | 'drag' | 'resize-left' | 'resize-right'>('idle');
  const gestureRef = useRef<{
    mode: 'drag' | 'resize-left' | 'resize-right';
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    startWidth: number;
  } | null>(null);

  useEffect(() => {
    if (!floating) return;
    const onResize = () => {
      setLayout((prev) =>
        prev.custom
          ? clampLayout(prev, cardRef.current?.offsetHeight)
          : computeDefaultLayout()
      );
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [floating]);

  const persistLayout = useCallback((next: FloatingLayout) => {
    try {
      if (next.custom) {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ x: next.x, y: next.y, width: next.width })
        );
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const resetLayout = useCallback(() => {
    triggerHaptic('light');
    const def = computeDefaultLayout();
    setLayout(def);
    persistLayout(def);
  }, [persistLayout]);

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!floating) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
    gestureRef.current = {
      mode: 'drag',
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: layout.x,
      startY: layout.y,
      startWidth: layout.width,
    };
    setInteraction('drag');
  };

  const startResize = (side: 'left' | 'right') => (e: React.PointerEvent<HTMLDivElement>) => {
    if (!floating) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
    gestureRef.current = {
      mode: side === 'left' ? 'resize-left' : 'resize-right',
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: layout.x,
      startY: layout.y,
      startWidth: layout.width,
    };
    setInteraction(side === 'left' ? 'resize-left' : 'resize-right');
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g) return;
    const dx = e.clientX - g.startClientX;
    const dy = e.clientY - g.startClientY;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const measuredH = cardRef.current?.offsetHeight;

    if (g.mode === 'drag') {
      const next = clampLayout(
        { x: g.startX + dx, y: g.startY + dy, width: g.startWidth, custom: true },
        measuredH
      );
      setLayout(next);
      return;
    }

    if (g.mode === 'resize-right') {
      const maxAllow = Math.min(MAX_WIDTH, vw - g.startX - EDGE_MARGIN);
      const nextW = Math.round(Math.max(MIN_WIDTH, Math.min(maxAllow, g.startWidth + dx)));
      const nextH = estimateKeypadHeight(nextW);
      const nextY = Math.round(Math.max(EDGE_MARGIN, Math.min(vh - nextH - EDGE_MARGIN, g.startY)));
      setLayout({ x: g.startX, y: nextY, width: nextW, custom: true });
      return;
    }

    if (g.mode === 'resize-left') {
      const rightEdge = g.startX + g.startWidth;
      const maxAllow = Math.min(MAX_WIDTH, rightEdge - EDGE_MARGIN);
      const nextW = Math.round(Math.max(MIN_WIDTH, Math.min(maxAllow, g.startWidth - dx)));
      const nextX = Math.round(rightEdge - nextW);
      const nextH = estimateKeypadHeight(nextW);
      const nextY = Math.round(Math.max(EDGE_MARGIN, Math.min(vh - nextH - EDGE_MARGIN, g.startY)));
      setLayout({ x: nextX, y: nextY, width: nextW, custom: true });
    }
  };

  const finishGesture = () => {
    if (!gestureRef.current) return;
    gestureRef.current = null;
    setInteraction('idle');
    setLayout((cur) => {
      const clamped = clampLayout(cur, cardRef.current?.offsetHeight);
      persistLayout(clamped);
      return clamped;
    });
  };

  const { nineDigits, zeroDigit } = useMemo(() => {
    if (order === 'shuffle') {
      const mixed = seededShuffle(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], shuffleSeed);
      return { nineDigits: mixed.slice(0, 9), zeroDigit: mixed[9] };
    }
    if (order === 'desc') {
      return {
        nineDigits: ['7', '8', '9', '4', '5', '6', '1', '2', '3'],
        zeroDigit: '0',
      };
    }
    return {
      nineDigits: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
      zeroDigit: '0',
    };
  }, [order, shuffleSeed]);

  const orderLabel = order === 'asc' ? '123 正序' : order === 'desc' ? '789 倒序' : '乱序键盘';

  const floatingStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (!floating) return undefined;
    const ratio = layout.width / 380;
    const keyH = Math.round(Math.max(38, Math.min(64, 48 * ratio)));
    const fontSz = Math.round(Math.max(17, Math.min(28, 21.5 * ratio)));
    const fnFontSz = Math.round(Math.max(11.5, Math.min(16, 13.5 * ratio)));
    const gap = Math.round(Math.max(5, Math.min(11, 7 * ratio)));
    return {
      left: layout.x,
      top: layout.y,
      width: layout.width,
      ['--kp-key-h' as string]: `${keyH}px`,
      ['--kp-font' as string]: `${fontSz}px`,
      ['--kp-fn-font' as string]: `${fnFontSz}px`,
      ['--kp-gap' as string]: `${gap}px`,
    };
  }, [floating, layout]);

  const card = (
    <div
      ref={cardRef}
      className={`keypad-card ${floating ? 'keypad-card--floating' : ''} ${
        interaction !== 'idle' ? 'keypad-card--active' : ''
      }`}
      style={floatingStyle}
    >
      {/* Left & Right Edge Resize Handles (Tablet Floating Mode) */}
      {floating ? (
        <>
          <div
            className={`keypad-resize-handle keypad-resize-handle--left ${
              interaction === 'resize-left' ? 'active' : ''
            }`}
            onPointerDown={startResize('left')}
            onPointerMove={handlePointerMove}
            onPointerUp={finishGesture}
            onPointerCancel={finishGesture}
            title="拖动左侧边缘缩放键盘"
            aria-label="拖动左侧边缘缩放键盘"
          >
            <span className="keypad-resize-pill" />
          </div>
          <div
            className={`keypad-resize-handle keypad-resize-handle--right ${
              interaction === 'resize-right' ? 'active' : ''
            }`}
            onPointerDown={startResize('right')}
            onPointerMove={handlePointerMove}
            onPointerUp={finishGesture}
            onPointerCancel={finishGesture}
            title="拖动右侧边缘缩放键盘"
            aria-label="拖动右侧边缘缩放键盘"
          >
            <span className="keypad-resize-pill" />
          </div>

          {/* Top Drag Bar (Press & Drag to Move Anywhere; Double-Click to Reset) */}
          <div
            className={`keypad-drag-bar ${interaction === 'drag' ? 'dragging' : ''}`}
            onPointerDown={startDrag}
            onPointerMove={handlePointerMove}
            onPointerUp={finishGesture}
            onPointerCancel={finishGesture}
            onDoubleClick={resetLayout}
            title="按住拖动键盘位置 · 双击复位 · 拖动两侧边缘可缩放大小"
            aria-label="拖动键盘位置"
          >
            <span className="keypad-drag-pill" />
            <span className="keypad-drag-hint">按住拖动位置 · 两侧缩放</span>
          </div>
        </>
      ) : null}

      <div className="keypad-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <button
            type="button"
            className="keypad-tool-btn"
            onClick={() => {
              triggerHaptic('light');
              onCycleOrder?.();
            }}
            disabled={!onCycleOrder}
            title="点击切换正序 / 倒序 / 乱序"
          >
            <Shuffle size={12.5} />
            <span>{orderLabel}</span>
          </button>
          {floating && layout.custom ? (
            <button
              type="button"
              className="keypad-tool-btn"
              onClick={resetLayout}
              title="恢复键盘默认位置和大小"
            >
              <RotateCcw size={12} />
              <span>复位</span>
            </button>
          ) : null}
        </div>

        {onToggleNativeKeyboard ? (
          <button
            type="button"
            className="keypad-tool-btn"
            onClick={() => {
              triggerHaptic('light');
              onToggleNativeKeyboard();
            }}
          >
            <Keyboard size={13.5} />
            <span>系统键盘</span>
          </button>
        ) : (
          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>速算键盘</span>
        )}
      </div>

      <div className="keypad-grid tabular">
        <button
          type="button"
          className="keypad-key keypad-key--fn"
          onPointerDown={() => {
            playKeyTapSound(soundEnabled, 'digit');
            triggerHaptic('key');
          }}
          onClick={onToggleSign}
        >
          ±
        </button>
        <button
          type="button"
          className="keypad-key keypad-key--fn"
          onPointerDown={() => {
            playKeyTapSound(soundEnabled, 'delete');
            triggerHaptic('key');
          }}
          onClick={onClear}
        >
          清空
        </button>
        <button
          type="button"
          className="keypad-key keypad-key--fn"
          onPointerDown={() => {
            playKeyTapSound(soundEnabled, 'delete');
            triggerHaptic('key');
          }}
          onClick={onBackspace}
          aria-label="退格"
        >
          <Delete size={18} />
        </button>

        {nineDigits.map((digit) => (
          <button
            key={digit}
            type="button"
            className="keypad-key"
            onPointerDown={() => {
              playKeyTapSound(soundEnabled, 'digit');
              triggerHaptic('key');
            }}
            onClick={() => onInput(digit)}
          >
            {digit}
          </button>
        ))}

        <button
          type="button"
          className="keypad-key"
          onPointerDown={() => {
            playKeyTapSound(soundEnabled, 'digit');
            triggerHaptic('key');
          }}
          onClick={() => onInput(allowSlash ? '/' : '.')}
        >
          {allowSlash ? '/' : '·'}
        </button>
        <button
          type="button"
          className="keypad-key"
          onPointerDown={() => {
            playKeyTapSound(soundEnabled, 'digit');
            triggerHaptic('key');
          }}
          onClick={() => onInput(zeroDigit)}
        >
          {zeroDigit}
        </button>
        <button
          type="button"
          className="keypad-key keypad-key--submit"
          onPointerDown={() => {
            playKeyTapSound(soundEnabled, 'confirm');
            triggerHaptic('medium');
          }}
          onClick={onSubmit}
        >
          {submitLabel}
        </button>
      </div>
    </div>
  );

  if (floating) return card;
  return <div className="keypad-dock">{card}</div>;
};
