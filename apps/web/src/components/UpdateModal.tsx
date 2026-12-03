import React from 'react';
import { CheckCircle2, Download, ExternalLink, Sparkles, X } from 'lucide-react';
import { APP_VERSION, RemoteReleaseInfo } from '../utils/nativeBridge';

interface UpdateModalProps {
  release: RemoteReleaseInfo;
  portalOrigin: string;
  onDismiss: () => void;
  onIgnoreVersion: (version: string) => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  release,
  portalOrigin,
  onDismiss,
  onIgnoreVersion,
}) => {
  const downloadHref = `${portalOrigin}${release.downloadUrl || '/download/apk'}`;
  const portalHref = `${portalOrigin}${release.portalUrl || '/'}`;

  return (
    <div
      className="modal-backdrop"
      onClick={() => {
        if (!release.forceUpdate) onDismiss();
      }}
    >
      <div
        className="modal-sheet"
        style={{ maxWidth: 440, borderRadius: 28, padding: '18px 20px 22px' }}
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 17, fontWeight: 800 }}>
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

          {!release.forceUpdate ? (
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
            maxHeight: 210,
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

        <div style={{ display: 'flex', flexDirection: 'column', gap: 9, marginTop: 16 }}>
          <a
            href={downloadHref}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-pill"
            style={{ width: '100%', padding: '12px 16px', fontSize: 14.5, textDecoration: 'none' }}
          >
            <Download size={16} /> 立即下载 v{release.version} 安装包
          </a>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: release.forceUpdate ? '1fr' : '1fr 1fr',
              gap: 9,
            }}
          >
            <a
              href={portalHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-tonal btn-pill"
              style={{ fontSize: 13, textDecoration: 'none' }}
            >
              <ExternalLink size={14} /> 前往官网查看
            </a>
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

          {!release.forceUpdate ? (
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
