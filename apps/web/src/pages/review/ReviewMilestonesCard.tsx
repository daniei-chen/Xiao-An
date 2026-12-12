import React, { useMemo } from 'react';
import { Award, ChevronRight } from 'lucide-react';
import { SyncPayload, computeLearningMilestones } from '@xingce/core';

interface ReviewMilestonesCardProps {
  payload: SyncPayload;
  onOpenPoster: () => void;
}

export const ReviewMilestonesCard: React.FC<ReviewMilestonesCardProps> = ({
  payload,
  onOpenPoster,
}) => {
  const report = useMemo(() => computeLearningMilestones(payload), [payload]);

  return (
    <section className="card" style={{ padding: 14, display: 'grid', gap: 10 }} aria-label="备考里程碑">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Award size={16} color="var(--accent)" /> 备考成长里程碑（{report.unlockedCount}/{report.totalCount}）
        </strong>
        <button
          type="button"
          className="btn btn-tonal btn-pill"
          style={{ padding: '4px 10px', fontSize: 11 }}
          onClick={onOpenPoster}
        >
          生成里程碑海报 <ChevronRight size={12} />
        </button>
      </div>

      {report.nextTarget ? (
        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
          下一目标：<strong>{report.nextTarget.title}</strong>（{report.nextTarget.current}/{report.nextTarget.target}）
        </div>
      ) : (
        <div style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 700 }}>
          12 项核心备考里程碑已全部解锁，保持手感稳步冲刺！
        </div>
      )}

      <div className="v100-milestone-grid">
        {report.items.slice(0, 6).map((item) => (
          <div key={item.id} className={`v100-milestone-chip${item.unlocked ? ' unlocked' : ''}`}>
            <span style={{ fontSize: 12, fontWeight: 700, color: item.unlocked ? 'var(--accent)' : 'var(--text)' }}>
              {item.unlocked ? '✓ ' : ''}
              {item.title}
            </span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {Math.min(item.current, item.target)}/{item.target}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
};
