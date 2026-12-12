import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  APP_VERSION,
  ApkDownloadProgressEvent,
  RemoteReleaseInfo,
  cancelNativeApkDownload,
  installNativeDownloadedApk,
  isTrustedDownloadUrl,
  isValidSha256Hex,
  registerBackHandler,
  startNativeApkDownload,
  subscribeApkDownloadEvent,
  supportsNativeInAppUpdate,
  triggerHaptic,
} from '../utils/nativeBridge';

interface UpdateModalProps {
  release: RemoteReleaseInfo;
  portalOrigin: string;
  onDismiss: () => void;
  onIgnoreVersion: (version: string) => void;
}

function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatSpeed(bps: number): string {
  if (!Number.isFinite(bps) || bps <= 0) return '';
  if (bps >= 1024 * 1024) return `${(bps / (1024 * 1024)).toFixed(2)} MB/s`;
  return `${Math.round(bps / 1024)} KB/s`;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  release,
  portalOrigin,
  onDismiss,
  onIgnoreVersion,
}) => {
  const rawDownloadHref = release.downloadUrl.startsWith('http')
    ? release.downloadUrl
    : `${portalOrigin}${release.downloadUrl || '/download/apk'}`;
  const downloadHref = isTrustedDownloadUrl(rawDownloadHref) ? rawDownloadHref : `${portalOrigin}/download/apk`;
  const portalHref = `${portalOrigin}${release.portalUrl || '/'}`;
  const hasValidSha = isValidSha256Hex(release.sha256);
  const canInAppDownload = supportsNativeInAppUpdate();
  const [shaCopied, setShaCopied] = useState(false);

  const [dlState, setDlState] = useState<ApkDownloadProgressEvent | null>(null);

  useEffect(() => {
    if (!canInAppDownload) return;
    return subscribeApkDownloadEvent((ev) => {
      setDlState(ev);
      if (ev.status === 'ready') triggerHaptic('success');
      else if (ev.status === 'error') triggerHaptic('error');
    });
  }, [canInAppDownload]);

  const isBusy =
    dlState?.status === 'connecting' ||
    dlState?.status === 'downloading' ||
    dlState?.status === 'verifying';

  const handleStartInApp = () => {
    triggerHaptic('light');
    if (!hasValidSha) {
      setDlState({
        status: 'error',
        progress: 0,
        downloadedBytes: 0,
        totalBytes: 0,
        speedBps: 0,
        message: '该版本缺少完整的 SHA-256 校验值，已拒绝应用内自动安装，请前往官网核验后再下载。',
      });
      return;
    }
    setDlState({
      status: 'connecting',
      progress: 0,
      downloadedBytes: 0,
      totalBytes: release.sizeBytes ?? 0,
      speedBps: 0,
      message: '正在通过 IPv4 极速直连服务器…',
    });
    const ok = startNativeApkDownload(
      downloadHref,
      release.mirrorDownloadUrl || '',
      release.version,
      release.sha256 || ''
    );
    if (!ok) {
      setDlState({
        status: 'error',
        progress: 0,
        downloadedBytes: 0,
        totalBytes: 0,
        speedBps: 0,
        message: '当前版本不支持应用内直下或下载地址未通过安全白名单校验，请前往官网核验下载。',
      });
    }
  };

  const handleCancel = () => {
    triggerHaptic('light');
    cancelNativeApkDownload();
    setDlState(null);
  };

  const handleClose = () => {
    if (release.forceUpdate || isBusy) return;
    onDismiss();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !release.forceUpdate && !isBusy) {
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKey);
    const unreg = registerBackHandler(() => {
      if (!release.forceUpdate && !isBusy) {
        onDismiss();
      }
      return true;
    });
    return () => {
      window.removeEventListener('keydown', onKey);
      unreg();
    };
  }, [release.forceUpdate, isBusy, onDismiss]);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="版本更新" onClick={handleClose}>
      <div
        className="modal-sheet"
        style={{ maxWidth: 440, borderRadius: 24, padding: '18px 20px 22px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-grabber" />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img
              src="./favicon.png"
              alt="小岸"
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                boxShadow: '0 6px 16px rgba(37, 99, 235, 0.24)',
              }}
            />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 16, fontWeight: 800 }}>
                <span>小岸有新版本啦</span>
                <Sparkles size={15} color="var(--accent)" />
              </div>
              <div className="tabular" style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                v{APP_VERSION} → <strong style={{ color: 'var(--accent)' }}>v{release.version}</strong>
                {release.sizeText ? ` · ${release.sizeText}` : ''}
                {release.releaseDate ? ` · ${release.releaseDate}` : ''}
              </div>
            </div>
          </div>

          {!release.forceUpdate && !isBusy ? (
            <button
              type="button"
              className="btn btn-icon"
              style={{ width: 32, height: 32 }}
              onClick={onDismiss}
              aria-label="关闭更新提示"
            >
              <X size={15} />
            </button>
          ) : null}
        </div>

        <div
          style={{
            marginTop: 14,
            background: 'var(--surface-alt)',
            borderRadius: 18,
            padding: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            maxHeight: 200,
            overflowY: 'auto',
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
            本次更新内容（覆盖安装保留全部本地学习数据）：
          </div>
          {(release.highlights.length > 0
            ? release.highlights
            : ['体验与稳定性优化，推荐尽快更新至最新版本。']
          ).map((line, i) => (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 7,
                fontSize: 13,
                lineHeight: 1.5,
                color: 'var(--text)',
              }}
            >
              <CheckCircle2 size={14} color="var(--good)" style={{ flexShrink: 0, marginTop: 3 }} />
              <span>{line}</span>
            </div>
          ))}
        </div>

        {/* Explicit SHA-256 Integrity Fingerprint */}
        {hasValidSha && release.sha256 ? (
          <div
            style={{
              marginTop: 10,
              padding: '8px 12px',
              borderRadius: 14,
              background: 'var(--surface-alt)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              fontSize: 11,
              color: 'var(--text-muted)',
            }}
          >
            <div style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              <ShieldCheck size={12} color="var(--good)" style={{ verticalAlign: -2, marginRight: 4 }} />
              SHA-256：<code className="tabular">{release.sha256.slice(0, 16)}…{release.sha256.slice(-12)}</code>
            </div>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ padding: '3px 9px', fontSize: 11, flexShrink: 0 }}
              onClick={() => {
                navigator.clipboard?.writeText(release.sha256 || '').catch(() => {});
                setShaCopied(true);
                window.setTimeout(() => setShaCopied(false), 1800);
              }}
            >
              {shaCopied ? '已复制' : '复制校验码'}
            </button>
          </div>
        ) : null}

        {/* Live Native In-App Download Progress Panel */}
        {dlState && dlState.status !== 'cancelled' ? (
          <div
            className="tabular"
            style={{
              marginTop: 14,
              padding: '13px 14px',
              borderRadius: 18,
              background:
                dlState.status === 'error'
                  ? 'rgba(255, 59, 48, 0.1)'
                  : dlState.status === 'ready'
                    ? 'rgba(52, 199, 89, 0.12)'
                    : 'var(--accent-soft)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color:
                    dlState.status === 'error'
                      ? 'var(--bad)'
                      : dlState.status === 'ready'
                        ? 'var(--good)'
                        : 'var(--accent)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                {dlState.status === 'error' ? (
                  <AlertCircle size={15} />
                ) : dlState.status === 'ready' ? (
                  <ShieldCheck size={15} />
                ) : (
                  <Download size={15} />
                )}
                {dlState.status === 'connecting' && (dlState.message || '正在直连服务器…')}
                {dlState.status === 'downloading' && `应用内下载中 ${dlState.progress}%`}
                {dlState.status === 'verifying' && '正在校验安装包完整性…'}
                {dlState.status === 'permission_required' && '需开启应用安装权限'}
                {dlState.status === 'ready' && '下载完成 · 已唤起系统安装'}
                {dlState.status === 'error' && '下载未完成'}
              </span>
              {dlState.status === 'downloading' && dlState.speedBps > 0 ? (
                <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)' }}>
                  {formatSpeed(dlState.speedBps)}
                </span>
              ) : null}
            </div>

            {isBusy ? (
              <>
                <div style={{ height: 7, borderRadius: 999, background: 'rgba(0, 122, 255, 0.16)', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${dlState.status === 'connecting' ? 12 : Math.max(4, dlState.progress)}%`,
                      background: 'linear-gradient(90deg, #007AFF 0%, #34C759 100%)',
                      borderRadius: 999,
                      transition: 'width 0.18s ease',
                    }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  <span>
                    {dlState.downloadedBytes > 0
                      ? `${formatSize(dlState.downloadedBytes)} / ${formatSize(dlState.totalBytes || release.sizeBytes || 0)}`
                      : 'IPv4 极速直连通道 · 无需跳转浏览器'}
                  </span>
                  <span>{dlState.progress}%</span>
                </div>
              </>
            ) : dlState.message ? (
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {dlState.message}
              </div>
            ) : null}
          </div>
        ) : null}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 9, marginTop: 15 }}>
          {canInAppDownload ? (
            isBusy ? (
              <button
                type="button"
                className="btn btn-tonal btn-pill"
                style={{ width: '100%', padding: '11px 16px', fontSize: 14, color: 'var(--bad)' }}
                onClick={handleCancel}
              >
                取消下载
              </button>
            ) : dlState?.status === 'ready' || dlState?.status === 'permission_required' ? (
              <button
                type="button"
                className="btn btn-primary btn-pill"
                style={{ width: '100%', padding: '12px 16px', fontSize: 14.5 }}
                onClick={() => installNativeDownloadedApk()}
              >
                <ShieldCheck size={16} />
                {dlState.status === 'permission_required' ? '我已允许权限，立即安装' : '立即弹出系统安装'}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-pill"
                style={{ width: '100%', padding: '12px 16px', fontSize: 14.5 }}
                onClick={handleStartInApp}
              >
                {dlState?.status === 'error' ? <RefreshCw size={15} /> : <Download size={16} />}
                {dlState?.status === 'error'
                  ? `重试应用内下载 v${release.version}`
                  : `应用内直接下载 v${release.version}`}
              </button>
            )
          ) : (
            <a
              href={downloadHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary btn-pill"
              style={{ width: '100%', padding: '12px 16px', fontSize: 14.5, textDecoration: 'none' }}
            >
              <Download size={16} /> 立即下载 v{release.version} 安装包
            </a>
          )}

          {!isBusy ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: release.forceUpdate ? '1fr' : '1fr 1fr',
                gap: 9,
              }}
            >
              {canInAppDownload ? (
                <a
                  href={downloadHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-tonal btn-pill"
                  style={{ fontSize: 12.5, textDecoration: 'none' }}
                >
                  <ExternalLink size={13.5} /> 浏览器备用下载
                </a>
              ) : (
                <a
                  href={portalHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-tonal btn-pill"
                  style={{ fontSize: 13, textDecoration: 'none' }}
                >
                  <ExternalLink size={14} /> 前往官网查看
                </a>
              )}
              {!release.forceUpdate ? (
                <button
                  type="button"
                  className="btn btn-tonal btn-pill"
                  style={{ fontSize: 13 }}
                  onClick={onDismiss}
                >
                  稍后再说
                </button>
              ) : null}
            </div>
          ) : null}

          {!release.forceUpdate && !isBusy ? (
            <button
              type="button"
              style={{
                border: 'none',
                background: 'none',
                color: 'var(--text-muted)',
                fontSize: 12,
                padding: '4px 0 0',
                cursor: 'pointer',
              }}
              onClick={() => onIgnoreVersion(release.version)}
            >
              跳过 v{release.version}（后续更版再提醒）
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};
