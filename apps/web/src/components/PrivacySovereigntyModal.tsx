import React, { useEffect } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import { PENDING_POOL_AUDIT_SUMMARY } from '@xingce/core';
import { registerBackHandler } from '../utils/nativeBridge';

interface PrivacySovereigntyModalProps {
  open: boolean;
  onClose: () => void;
}

export const PrivacySovereigntyModal: React.FC<PrivacySovereigntyModalProps> = ({ open, onClose }) => {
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

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="隐私与数据主权说明" onClick={onClose}>
      <div
        className="modal-sheet"
        style={{ maxWidth: 480, maxHeight: '84vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-grabber" />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <strong style={{ fontSize: 16, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={16} color="var(--accent)" /> 隐私与数据主权说明
          </strong>
          <button type="button" className="btn btn-icon" style={{ width: 30, height: 30 }} onClick={onClose} aria-label="关闭说明">
            <X size={15} />
          </button>
        </div>

        <div className="v090-patch-box">
          <div className="v090-patch-tag"><Lock size={12} /> 1. 本地优先 · 永久免费 · 无广告</div>
          <div>
            所有题库随安装包离线运行。不登录、不填邀请码即可使用全部核心记忆、错题本、电台与专项练习；应用内不包含第三方广告或商业追踪 SDK。
          </div>
        </div>

        <div className="v090-patch-box">
          <div className="v090-patch-tag">2. 云同步与你的个人资产</div>
          <div>
            仅当你主动注册登录并开启云同步时，练习记录、错题本、记忆卡与学习偏好才会加密传输到小岸服务器用于多设备恢复。你随时可以在「我的 → 本机档案与备份」导出完整 JSON、Markdown 或 Anki 卡包 (.tsv)，也可以在「账号与云同步」里一键永久注销账号并清空云端数据。
          </div>
        </div>

        <div className="v090-patch-box">
          <div className="v090-patch-tag">3. 主动触发的脱敏诊断原则</div>
          <div>
            除非你主动勾选「附带脱敏环境快照」或点击错误兜底页的上报按钮，否则小岸不会后台上传异常日志；上报内容会自动脱敏口令、令牌与个人信息，且不包含个人学习笔记。
          </div>
        </div>

        <div className="v090-patch-box">
          <div className="v090-patch-tag">4. 题库隔离与不编造边界（{PENDING_POOL_AUDIT_SUMMARY.logicFillPendingCount + PENDING_POOL_AUDIT_SUMMARY.analogyPendingCount} 题透明隔离说明）</div>
          <div>
            为避免错误解析误导备考，目前尚待独立权威核准的 {PENDING_POOL_AUDIT_SUMMARY.logicFillPendingCount} 道逻辑填空与 {PENDING_POOL_AUDIT_SUMMARY.analogyPendingCount} 道类比推理保持严格隔离，不混入正式练习池；已上线题目如发现疑点可随时一键「纠错」，经核对后通过轻量勘误补丁秒级同步修正。
          </div>
        </div>

        <button type="button" className="btn btn-primary btn-pill" style={{ padding: '11px' }} onClick={onClose}>
          我已了解
        </button>
      </div>
    </div>
  );
};
