import React, { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';
import { registerBackHandler } from '../utils/nativeBridge';

interface ShortcutHelpModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_ITEMS: { keys: string; desc: string }[] = [
  { keys: 'Ctrl / Cmd + K', desc: '打开全站离线极速检索（题库 / 讲义 / 申论）' },
  { keys: '?', desc: '打开 / 收起当前快捷键说明面板' },
  { keys: 'Alt + 1 ~ 5', desc: '快速切换「学习 / 专注 / 计划 / 复盘 / 我的」' },
  { keys: 'Alt + S', desc: '平板分屏或浮窗开关手写草稿板' },
  { keys: 'U', desc: '刷题时标记 / 取消当前题「? 犹豫/蒙对」' },
  { keys: 'S', desc: '揭晓答案或讲义学习时一键「收进个人记忆卡」' },
  { keys: '1–4 / A–D', desc: '选择题练习时快速选中选项' },
  { keys: 'Enter / Space', desc: '提交答案后快速进入下一题' },
  { keys: 'Esc', desc: '关闭当前弹窗或浮层' },
];

export const ShortcutHelpModal: React.FC<ShortcutHelpModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    return registerBackHandler(() => {
      onClose();
      return true;
    });
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="快捷键面板">
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
        <div className="modal-grabber" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Keyboard size={18} color="var(--accent)" />
            <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>键盘与平板效率快捷键</span>
          </div>
          <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onClose} aria-label="关闭快捷键面板">
            <X size={16} />
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {SHORTCUT_ITEMS.map((item) => (
            <div
              key={item.keys}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '10px 12px',
                borderRadius: 14,
                background: 'var(--surface-alt)',
              }}
            >
              <span style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{item.desc}</span>
              <kbd
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  padding: '4px 8px',
                  borderRadius: 6,
                  background: 'var(--surface)',
                  border: '1px solid var(--border-strong)',
                  color: 'var(--accent)',
                  flexShrink: 0,
                  fontFamily: 'monospace',
                }}
              >
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
