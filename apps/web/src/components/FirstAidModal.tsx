import React, { useEffect, useState } from 'react';
import { Flame, X } from 'lucide-react';
import { PRE_EXAM_FIRST_AID_SECTIONS } from '@xingce/core';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';

interface FirstAidModalProps {
  open: boolean;
  onClose: () => void;
}

export const FirstAidModal: React.FC<FirstAidModalProps> = ({ open, onClose }) => {
  const [activeSecId, setActiveSecId] = useState(PRE_EXAM_FIRST_AID_SECTIONS[0].id);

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

  const current =
    PRE_EXAM_FIRST_AID_SECTIONS.find((s) => s.id === activeSecId) ??
    PRE_EXAM_FIRST_AID_SECTIONS[0];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="考前 5 分钟急救包" onClick={onClose}>
      <div
        className="modal-sheet"
        style={{ maxWidth: 640, maxHeight: '88vh', display: 'flex', flexDirection: 'column', gap: 10 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-grabber" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Flame size={16} color="var(--accent)" />
            <strong style={{ fontSize: 16 }}>考前 5 分钟急救包</strong>
          </div>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 30, height: 30 }}
            onClick={onClose}
            aria-label="关闭急救包"
          >
            <X size={15} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', scrollbarWidth: 'none', paddingBottom: 2 }}>
          {PRE_EXAM_FIRST_AID_SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              className={`chip ${sec.id === current.id ? 'chip--active' : ''}`}
              style={{ fontSize: 12, padding: '6px 12px', flexShrink: 0 }}
              onClick={() => {
                triggerHaptic('light');
                setActiveSecId(sec.id);
              }}
            >
              {sec.label}
            </button>
          ))}
        </div>

        <div
          style={{
            background: 'var(--accent-soft)',
            color: 'var(--accent)',
            fontSize: 12,
            fontWeight: 700,
            padding: '8px 12px',
            borderRadius: 14,
          }}
        >
          {current.tagline}
        </div>

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {current.bullets.map((b) => (
            <div
              key={b.title}
              style={{
                border: '1px solid var(--border-strong)',
                borderRadius: 14,
                padding: '12px 14px',
                background: 'var(--surface)',
              }}
            >
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{b.title}</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7, marginTop: 4 }}>
                {b.body}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
