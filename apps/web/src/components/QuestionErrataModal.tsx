import React, { useEffect, useMemo, useState } from 'react';
import { Flag, Send, X } from 'lucide-react';
import { getErrataPatchForQuestion } from '../utils/errataPatches';
import { APP_VERSION, registerBackHandler, submitFeedbackToPortal, triggerHaptic } from '../utils/nativeBridge';

export interface QuestionErrataTarget {
  questionId: string;
  moduleTitle: string;
  prompt: string;
}

interface QuestionErrataModalProps {
  target: QuestionErrataTarget | null;
  onClose: () => void;
}

const ERRATA_REASONS = ['答案有争议', '解析不清', '题干错别字', '出处待核'] as const;

export const QuestionErrataModal: React.FC<QuestionErrataModalProps> = ({ target, onClose }) => {
  const [reason, setReason] = useState<string>(ERRATA_REASONS[0]);
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<{ kind: 'idle' | 'sending' | 'ok' | 'err'; msg?: string }>({ kind: 'idle' });

  useEffect(() => {
    if (!target) return;
    setReason(ERRATA_REASONS[0]);
    setNote('');
    setStatus({ kind: 'idle' });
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
  }, [target, onClose]);

  const existingPatch = useMemo(
    () => (target ? getErrataPatchForQuestion(target.questionId) : null),
    [target]
  );

  if (!target) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus({ kind: 'sending' });
    try {
      const { buildQuestionErrataPayload } = await import('@xingce/core/v050MaturityEngine');
      const payload = buildQuestionErrataPayload({
        questionId: target.questionId,
        moduleTitle: target.moduleTitle,
        prompt: target.prompt,
        reasonTag: reason,
        userNote: note,
        appVersion: APP_VERSION,
      });
      const res = await submitFeedbackToPortal(payload);
      if (res.ok) {
        triggerHaptic('success');
        setStatus({ kind: 'ok', msg: res.message || '感谢反馈，已登记到勘误队列' });
      } else {
        setStatus({ kind: 'err', msg: res.message || '暂未连接服务器，可先复制文本留存' });
      }
    } catch {
      setStatus({ kind: 'err', msg: '提交异常，请稍后重试' });
    }
  };

  const handleCopyLocal = async () => {
    try {
      const { buildQuestionErrataPayload } = await import('@xingce/core/v050MaturityEngine');
      const payload = buildQuestionErrataPayload({
        questionId: target.questionId,
        moduleTitle: target.moduleTitle,
        prompt: target.prompt,
        reasonTag: reason,
        userNote: note,
        appVersion: APP_VERSION,
      });
      await navigator.clipboard?.writeText(payload.message);
      setStatus({ kind: 'ok', msg: '已复制规范勘误信息，联网后可在「我的 → 勘误与建议」提交' });
    } catch {
      setStatus({ kind: 'err', msg: '复制失败，请手动截屏' });
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="题目纠错与勘误反馈" onClick={onClose}>
      <div
        className="modal-sheet"
        style={{ maxWidth: 480, display: 'flex', flexDirection: 'column', gap: 12 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-grabber" />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <strong style={{ fontSize: 16, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Flag size={15} color="var(--accent)" /> 单题快速纠错
          </strong>
          <button type="button" className="btn btn-icon" style={{ width: 30, height: 30 }} onClick={onClose} aria-label="关闭纠错">
            <X size={15} />
          </button>
        </div>

        <div
          style={{
            fontSize: 12,
            color: 'var(--text-secondary)',
            background: 'var(--surface-alt)',
            padding: '8px 10px',
            borderRadius: 14,
            lineHeight: 1.4,
          }}
        >
          <div style={{ fontWeight: 700, color: 'var(--text)' }}>
            {target.moduleTitle} · {target.questionId}
          </div>
          <div style={{ marginTop: 2 }}>{target.prompt.slice(0, 84)}{target.prompt.length > 84 ? '…' : ''}</div>
        </div>

        {existingPatch ? (
          <div className="v090-patch-box">
            <div className="v090-patch-tag">官方已核勘误补充</div>
            <div>{existingPatch.correctionNote}</div>
            {existingPatch.verifiedSource ? (
              <div style={{ marginTop: 4, fontSize: 11, color: 'var(--text-muted)' }}>
                依据：{existingPatch.verifiedSource}
              </div>
            ) : null}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {ERRATA_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                className={`chip ${reason === r ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => setReason(r)}
              >
                {r}
              </button>
            ))}
          </div>

          <input
            className="input-field"
            maxLength={180}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="补充一句定位线索（可选）"
            style={{ fontSize: 13 }}
          />

          {status.msg ? (
            <div
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: status.kind === 'ok' ? 'var(--good)' : 'var(--warn)',
                lineHeight: 1.4,
              }}
            >
              {status.msg}
            </div>
          ) : null}

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="submit"
              className="btn btn-primary btn-pill"
              style={{ flex: 1, padding: '10px 12px', fontSize: 13 }}
              disabled={status.kind === 'sending'}
            >
              <Send size={14} /> {status.kind === 'sending' ? '提交中…' : '一键提交勘误'}
            </button>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ padding: '10px 12px', fontSize: 12 }}
              onClick={() => void handleCopyLocal()}
            >
              离线复制
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
