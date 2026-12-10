import React from 'react';

interface EmptyStateCardProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * 统一空状态纯白提示卡片。
 */
export const EmptyStateCard: React.FC<EmptyStateCardProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div
    className="card"
    style={{
      textAlign: 'center',
      padding: '28px 16px',
      borderRadius: 18,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 8,
    }}
  >
    {icon ? <div style={{ color: 'var(--text-muted)' }}>{icon}</div> : null}
    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{title}</div>
    {description ? (
      <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>{description}</div>
    ) : null}
    {actionLabel && onAction ? (
      <button
        type="button"
        className="btn btn-tonal btn-pill"
        style={{ marginTop: 4, fontSize: 13 }}
        onClick={onAction}
      >
        {actionLabel}
      </button>
    ) : null}
  </div>
);
