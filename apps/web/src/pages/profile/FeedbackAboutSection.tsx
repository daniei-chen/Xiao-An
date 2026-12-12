import React, { useMemo, useState } from 'react';
import { Download, ExternalLink, Globe, MessageSquarePlus, RefreshCw, Send, ShieldCheck } from 'lucide-react';
import { SegmentedControl } from '../../components/SegmentedControl';
import { submitDiagnosticSnapshot } from '../../utils/clientDiagnostics';
import {
  APP_VERSION,
  UpdateCheckResult,
  getOfficialPortalOrigin,
  submitFeedbackToPortal,
} from '../../utils/nativeBridge';

interface FeedbackSectionProps {
  initialKind?: 'suggestion' | 'errata' | 'bug';
  syncStatus?: string;
  diagnosticStats?: {
    records?: number;
    mistakes?: number;
    cards?: number;
  };
}

/**
 * 「我的 → 勘误与建议」子页。
 */
export const FeedbackSection: React.FC<FeedbackSectionProps> = ({
  initialKind = 'suggestion',
  syncStatus = 'idle',
  diagnosticStats,
}) => {
  const [feedbackKind, setFeedbackKind] = useState<'suggestion' | 'errata' | 'bug'>(initialKind);
  const [feedbackMsg, setFeedbackMsg] = useState<string>('');
  const [attachDiag, setAttachDiag] = useState<boolean>(false);
  const [feedbackState, setFeedbackState] = useState<{ status: 'idle' | 'sending' | 'ok' | 'err'; text?: string }>({
    status: 'idle',
  });

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackMsg.trim()) return;
    setFeedbackState({ status: 'sending' });
    const res = await submitFeedbackToPortal({
      kind: feedbackKind,
      message: feedbackMsg.trim(),
    });
    if (res.ok && attachDiag) {
      await submitDiagnosticSnapshot({
        scope: `feedback:${feedbackKind}`,
        errorMessage: feedbackKind === 'bug' ? feedbackMsg.trim().slice(0, 120) : 'user_opted_in_snapshot',
        syncStatus,
        stats: diagnosticStats,
      });
    }
    if (res.ok) {
      setFeedbackState({
        status: 'ok',
        text: attachDiag ? `${res.message}（已附带脱敏环境快照）` : res.message,
      });
      setFeedbackMsg('');
    } else {
      setFeedbackState({ status: 'err', text: res.message });
    }
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span className="settings-icon" style={{ background: '#0EA5E9' }}>
          <MessageSquarePlus size={15.5} />
        </span>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>向小岸提交反馈</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            发现成语/理论出处勘误、判分异常或想要的小改进，随时告诉我
          </div>
        </div>
      </div>
      <form onSubmit={handleSubmitFeedback} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <SegmentedControl
          value={feedbackKind}
          onChange={setFeedbackKind}
          options={[
            { id: 'suggestion', label: '体验建议' },
            { id: 'errata', label: '内容勘误' },
            { id: 'bug', label: '问题反馈' },
          ]}
        />
        <textarea
          className="input-field"
          rows={5}
          style={{ resize: 'vertical', fontSize: 13 }}
          placeholder="写下你的真实使用感受、发现的题干/出处错误或希望顺手改进的细节..."
          value={feedbackMsg}
          onChange={(e) => setFeedbackMsg(e.target.value)}
          required
        />
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 12,
            color: 'var(--text-secondary)',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={attachDiag}
            onChange={(e) => setAttachDiag(e.target.checked)}
          />
          <span>附带脱敏运行环境快照（不含学习笔记，帮助定位问题）</span>
        </label>
        {feedbackState.text ? (
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: feedbackState.status === 'ok' ? 'var(--good)' : 'var(--bad)',
            }}
          >
            {feedbackState.text}
          </div>
        ) : null}
        <button
          type="submit"
          className="btn btn-primary btn-pill"
          style={{ padding: '11px' }}
          disabled={feedbackState.status === 'sending' || !feedbackMsg.trim()}
        >
          <Send size={14} /> {feedbackState.status === 'sending' ? '发送中...' : '发送到小岸服务器'}
        </button>
      </form>
    </div>
  );
};

interface AboutSectionProps {
  updateResult: UpdateCheckResult | null;
  checkingUpdate: boolean;
  onCheckUpdate: () => void;
  onOpenUpdateModal: () => void;
  onOpenPrivacyModal?: () => void;
}

/**
 * 「我的 → 关于小岸」子页。
 */
export const AboutSection: React.FC<AboutSectionProps> = ({
  updateResult,
  checkingUpdate,
  onCheckUpdate,
  onOpenUpdateModal,
  onOpenPrivacyModal,
}) => {
  const [otaInfo, setOtaInfo] = useState<string | null>(null);
  const portalOrigin = useMemo(() => getOfficialPortalOrigin(), []);

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="settings-icon" style={{ background: '#2563EB' }}>
            <Globe size={15.5} />
          </span>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>小岸官网与版本更新</div>
            <div className="tabular" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              当前 v{APP_VERSION} · 每次启动自动比对官网发布接口
            </div>
          </div>
        </div>
        {updateResult?.status === 'update' && updateResult.release ? (
          <span
            className="tabular"
            style={{
              fontSize: 11,
              fontWeight: 700,
              padding: '3px 9px',
              borderRadius: 999,
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              flexShrink: 0,
            }}
          >
            有新版 v{updateResult.release.version}
          </span>
        ) : null}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: portalOrigin ? '1fr 1fr' : '1fr', gap: 10 }}>
        <button
          type="button"
          className="btn btn-tonal"
          style={{ fontSize: 13 }}
          disabled={checkingUpdate}
          onClick={onCheckUpdate}
        >
          <RefreshCw size={14} /> {checkingUpdate ? '检测中…' : '立即检测更新'}
        </button>
        <button
          type="button"
          className="btn btn-soft"
          style={{ fontSize: 13 }}
          onClick={() => {
            fetch('/api/ota/manifest')
              .then((r) => r.json())
              .then((d: { ok?: boolean; version?: string; bundleHash?: string; assetCount?: number }) => {
                if (d.ok) {
                  setOtaInfo(`OTA 静默热更就绪 · 资源 ${d.assetCount ?? 0} 项 · 指纹 ${d.bundleHash || 'dev'}`);
                }
              })
              .catch(() => setOtaInfo('离线单机运行中'));
          }}
        >
          OTA 静态指纹校验
        </button>
        {portalOrigin ? (
          <a
            href={portalOrigin + '/'}
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
            style={{ fontSize: 13, textDecoration: 'none' }}
          >
            <ExternalLink size={14} /> 打开官网下载页
          </a>
        ) : null}
      </div>

      {otaInfo ? (
        <div style={{ fontSize: 12, color: 'var(--accent)', background: 'var(--accent-soft)', borderRadius: 14, padding: '8px 11px' }}>
          {otaInfo}
        </div>
      ) : null}

      {onOpenPrivacyModal ? (
        <button
          type="button"
          className="btn btn-soft btn-pill"
          style={{ width: '100%', fontSize: 13, padding: '9px 12px' }}
          onClick={onOpenPrivacyModal}
        >
          <ShieldCheck size={14} /> 隐私与数据主权说明（含 38 题透明隔离说明）
        </button>
      ) : null}

      {updateResult ? (
        <div
          style={{
            fontSize: 12,
            color:
              updateResult.status === 'update'
                ? 'var(--accent)'
                : updateResult.status === 'latest'
                  ? 'var(--good)'
                  : 'var(--text-secondary)',
            background: 'var(--surface-alt)',
            borderRadius: 14,
            padding: '8px 11px',
            lineHeight: 1.5,
          }}
        >
          {updateResult.status === 'latest' && (
            <div>✓ 已自动检测：当前已是最新版本 v{APP_VERSION}</div>
          )}
          {updateResult.status === 'update' && updateResult.release && (
            <>
              <div>
                发现新版本 v{updateResult.release.version}
                {updateResult.release.sizeText ? '（' + updateResult.release.sizeText + '）' : ''}，支持无损覆盖升级！
              </div>
              <button
                type="button"
                className="btn btn-primary btn-pill"
                style={{ width: '100%', marginTop: 8, padding: '8px 12px', fontSize: 12 }}
                onClick={onOpenUpdateModal}
              >
                <Download size={13.5} /> 查看更新详情并下载
              </button>
            </>
          )}
          {updateResult.status === 'offline' && (
            <div>暂未连上更新服务器，可联网后点击上方「立即检测更新」</div>
          )}
          {updateResult.status === 'unconfigured' && (
            <div>等待部署至官网服务器后自动启用在线检测更新</div>
          )}
        </div>
      ) : null}
    </div>
  );
};
