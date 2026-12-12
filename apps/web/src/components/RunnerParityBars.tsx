import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronRight, Tag } from 'lucide-react';
import {
  MistakeCauseTag,
  buildErrataQuestionKey,
  extractOptionAudits,
  getSubjectCauseTags,
} from '@xingce/core';
import { getErrataPatchForQuestion } from '../utils/errataPatches';

interface ErrataInlineBannerProps {
  questionId?: string;
  moduleKey?: string;
}

export const ErrataInlineBanner: React.FC<ErrataInlineBannerProps> = ({ questionId, moduleKey }) => {
  const patch = useMemo(() => {
    if (!questionId) return null;
    if (moduleKey) {
      const keyed = getErrataPatchForQuestion(buildErrataQuestionKey(moduleKey, questionId));
      if (keyed) return keyed;
    }
    return getErrataPatchForQuestion(questionId);
  }, [questionId, moduleKey]);

  if (!patch) return null;

  return (
    <div className="v090-patch-box" role="note" aria-label="官方勘误补丁">
      <div className="v090-patch-tag">
        <AlertTriangle size={12} /> 题库勘误热补丁{patch.verifiedSource ? ` · ${patch.verifiedSource}` : ''}
      </div>
      <div style={{ fontWeight: 700, color: 'var(--text)' }}>{patch.correctionNote}</div>
      {patch.updatedExplanation ? (
        <div style={{ marginTop: 4 }}>{patch.updatedExplanation}</div>
      ) : null}
    </div>
  );
};

interface QuickCauseTagPickerProps {
  subject?: string;
  selected?: MistakeCauseTag | '';
  onSelect: (tag: MistakeCauseTag) => void;
}

export const QuickCauseTagPicker: React.FC<QuickCauseTagPickerProps> = ({
  subject,
  selected,
  onSelect,
}) => {
  const tags = useMemo(() => getSubjectCauseTags(subject), [subject]);

  return (
    <div className="v100-cause-row" aria-label="错因速标">
      <span
        style={{
          fontSize: 11,
          color: 'var(--text-muted)',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
        }}
      >
        <Tag size={11} /> 错因速记:
      </span>
      {tags.map((tag) => {
        const active = selected === tag;
        return (
          <button
            key={tag}
            type="button"
            className={`v100-cause-pill${active ? ' active' : ''}`}
            onClick={() => onSelect(tag)}
          >
            {tag}
          </button>
        );
      })}
    </div>
  );
};

interface OptionAuditCollapseProps {
  options: readonly string[];
  answerIndex: number;
  analysis?: string;
  existingAudit?: unknown;
}

export const OptionAuditCollapse: React.FC<OptionAuditCollapseProps> = ({
  options,
  answerIndex,
  analysis,
  existingAudit,
}) => {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setExpanded(false);
  }, [options, answerIndex, analysis]);

  const audits = useMemo(
    () => extractOptionAudits(options, answerIndex, analysis, existingAudit),
    [options, answerIndex, analysis, existingAudit]
  );

  if (!audits) return null;

  return (
    <div>
      <button
        type="button"
        className="v100-audit-toggle"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
      >
        {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        <span>{expanded ? '收起逐项判据' : `展开逐项判据（${audits.length} 项）`}</span>
      </button>
      {expanded ? (
        <div className="v100-audit-list">
          {audits.map((item) => (
            <div key={item.index} className={`v100-audit-item${item.isAnswer ? ' is-answer' : ''}`}>
              <div style={{ fontWeight: 700, color: 'var(--text)' }}>
                {item.label}. {item.option} {item.isAnswer ? '✓ 正解' : '✕ 排除'}
              </div>
              <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>{item.reason}</div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
};
