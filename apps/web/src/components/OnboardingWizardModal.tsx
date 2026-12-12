import React, { useEffect, useMemo, useState } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import {
  CustomMemoryCard,
  STARTER_MEMORY_CARDS,
  buildOnboardingSetupPatch,
} from '@xingce/core';
import { computeDaysUntil, getUpcomingExamPresets } from '../utils/examPresets';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';

interface OnboardingWizardModalProps {
  open: boolean;
  existingCards: CustomMemoryCard[];
  onComplete: (result: ReturnType<typeof buildOnboardingSetupPatch>, goRadar: boolean) => void;
  onSkip: () => void;
}

export const OnboardingWizardModal: React.FC<OnboardingWizardModalProps> = ({
  open,
  existingCards,
  onComplete,
  onSkip,
}) => {
  const presets = useMemo(() => getUpcomingExamPresets(), []);
  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0);
  const [dailyMinutes, setDailyMinutes] = useState<5 | 10 | 15>(5);
  const [seedStarterCards, setSeedStarterCards] = useState(true);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKey);
    const unreg = registerBackHandler(() => {
      onSkip();
      return true;
    });
    return () => {
      window.removeEventListener('keydown', onKey);
      unreg();
    };
  }, [open, onSkip]);

  if (!open) return null;

  const chosenPreset = presets[selectedPresetIdx] ?? presets[0];
  const daysLeft = chosenPreset ? computeDaysUntil(chosenPreset.date) : null;

  const handleConfirm = () => {
    triggerHaptic('success');
    const setup = buildOnboardingSetupPatch({
      examName: chosenPreset?.name,
      examDate: chosenPreset?.date,
      dailyMinutes,
      seedStarterCards,
      existingCards,
    });
    onComplete(setup, true);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="30 秒极简建档" onClick={onSkip}>
      <div
        className="modal-sheet"
        style={{ maxWidth: 460, display: 'flex', flexDirection: 'column', gap: 12 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-grabber" />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <strong style={{ fontSize: 16, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={16} color="var(--accent)" /> 30 秒极简建档
          </strong>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 30, height: 30 }}
            onClick={onSkip}
            aria-label="关闭引导"
          >
            <X size={15} />
          </button>
        </div>

        <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          不用注册也能直接用。选好目标考期和每天碎片时长，小岸会自动配出今日 3 步小题处方。
        </p>

        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>
            1. 选择近期目标考期
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {presets.slice(0, 4).map((p, idx) => (
              <button
                key={p.name}
                type="button"
                className={`chip ${selectedPresetIdx === idx ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '6px 10px' }}
                onClick={() => setSelectedPresetIdx(idx)}
              >
                {p.name}
              </button>
            ))}
          </div>
          {chosenPreset ? (
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
              已选：{chosenPreset.name}（{chosenPreset.date}
              {daysLeft !== null ? ` · 距今 ${daysLeft} 天` : ''}）
            </div>
          ) : null}
        </div>

        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', marginBottom: 6 }}>
            2. 每天碎片记忆时长
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
            {([5, 10, 15] as const).map((m) => (
              <button
                key={m}
                type="button"
                className={`btn ${dailyMinutes === m ? 'btn-primary' : 'btn-soft'}`}
                style={{ fontSize: 13, padding: '9px 6px' }}
                onClick={() => setDailyMinutes(m)}
              >
                {m} 分钟/天
              </button>
            ))}
          </div>
        </div>

        <label
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8,
            padding: '10px 12px',
            borderRadius: 14,
            background: 'var(--surface-alt)',
            cursor: 'pointer',
            fontSize: 12,
            lineHeight: 1.5,
          }}
        >
          <input
            type="checkbox"
            checked={seedStarterCards}
            onChange={(e) => setSeedStarterCards(e.target.checked)}
            style={{ marginTop: 3 }}
          />
          <span>
            <strong style={{ color: 'var(--text)' }}>
              载入 {STARTER_MEMORY_CARDS.length} 张精选起步记忆卡
            </strong>
            <div style={{ color: 'var(--text-muted)', fontSize: 11 }}>
              含成语对比、两期比重/隔年增长公式、宪法/行政法高频数字与申论规范词，随时可删改
            </div>
          </span>
        </label>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 2 }}>
          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ padding: '12px', fontSize: 14 }}
            onClick={handleConfirm}
          >
            <Check size={16} /> 开启今日第 1 步
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-pill"
            style={{ padding: '8px', fontSize: 12 }}
            onClick={onSkip}
          >
            先随便逛逛（跳过）
          </button>
        </div>
      </div>
    </div>
  );
};
