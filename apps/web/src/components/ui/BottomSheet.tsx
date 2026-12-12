import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { registerBackHandler } from '../../utils/nativeBridge';

interface BottomSheetProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * 原生手感底部抽屉：支持顶部拖动手柄下滑关闭、遮罩点击关闭、Esc 与 Android 返回键拦截。
 */
export const BottomSheet: React.FC<BottomSheetProps> = ({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
}) => {
  const [dragOffset, setDragOffset] = useState(0);
  const startYRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      setDragOffset(0);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const unregBack = registerBackHandler(() => {
      onClose();
      return true;
    });
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      unregBack();
    };
  }, [open, onClose]);

  if (!open) return null;

  const handlePointerDown = (e: React.PointerEvent) => {
    startYRef.current = e.clientY;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (startYRef.current === null) return;
    const dy = e.clientY - startYRef.current;
    if (dy > 0) setDragOffset(Math.min(220, dy));
  };

  const handlePointerUp = () => {
    if (dragOffset >= 64) {
      setDragOffset(0);
      startYRef.current = null;
      onClose();
      return;
    }
    setDragOffset(0);
    startYRef.current = null;
  };

  return (
    <div
      className="modal-backdrop bottom-sheet-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="modal-sheet bottom-sheet-panel"
        style={{
          transform: dragOffset > 0 ? `translateY(${dragOffset}px)` : undefined,
          transition: dragOffset > 0 ? 'none' : undefined,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="bottom-sheet-handle-zone"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <div className="modal-grabber" />
        </div>
        <div className="bottom-sheet-header">
          <div>
            <strong style={{ fontSize: 16, display: 'block' }}>{title}</strong>
            {subtitle && (
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{subtitle}</span>
            )}
          </div>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 30, height: 30 }}
            onClick={onClose}
            aria-label={`关闭${title}`}
          >
            <X size={16} />
          </button>
        </div>
        <div className="bottom-sheet-body">{children}</div>
        {footer && <div className="bottom-sheet-footer">{footer}</div>}
      </div>
    </div>
  );
};
