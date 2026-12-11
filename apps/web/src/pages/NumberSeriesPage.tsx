import React, { useEffect, useState } from 'react';
import { Check, ChevronLeft } from 'lucide-react';
import {
  MistakeItem,
  NUMBER_SERIES_TYPES,
  NumberSeriesType,
  PracticeQuestion,
  PracticeRecord,
  UserPreferences,
  generateNumberSeriesBatch,
} from '@xingce/core';
import { PracticeRunner } from '../components/PracticeRunner';
import { SegmentedControl } from '../components/SegmentedControl';
import { UnifiedFsrsRecorder } from '../hooks/useUnifiedDrillFeedback';
import { registerBackHandler } from '../utils/nativeBridge';

interface NumberSeriesPageProps {
  preferences: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onOpenScratchpad: () => void;
  onOpenCheatsheet: () => void;
  onCompleteSession: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  onMistake?: (mistake: MistakeItem) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onBack: () => void;
}

export const NumberSeriesPage: React.FC<NumberSeriesPageProps> = ({
  preferences,
  onUpdatePrefs,
  onOpenScratchpad,
  onOpenCheatsheet,
  onCompleteSession,
  onMistake,
  onRecordFsrs,
  onBack,
}) => {
  const [selected, setSelected] = useState<NumberSeriesType[]>(() =>
    NUMBER_SERIES_TYPES.map((t) => t.id)
  );
  const [count, setCount] = useState<number>(10);
  const [questions, setQuestions] = useState<PracticeQuestion[] | null>(null);

  useEffect(() => {
    if (questions) return;
    return registerBackHandler(() => {
      onBack();
      return true;
    });
  }, [questions, onBack]);

  const toggleType = (id: NumberSeriesType) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  };

  const startPractice = () => {
    const pool = selected.length > 0 ? selected : NUMBER_SERIES_TYPES.map((t) => t.id);
    setQuestions(generateNumberSeriesBatch(pool, count));
  };

  if (questions) {
    return (
      <PracticeRunner
        title="数字推理训练"
        questions={questions}
        preferences={preferences}
        onUpdatePrefs={onUpdatePrefs}
        onOpenScratchpad={onOpenScratchpad}
        onOpenCheatsheet={onOpenCheatsheet}
        onRestart={startPractice}
        onComplete={onCompleteSession}
        onMistake={onMistake}
        onRecordFsrs={onRecordFsrs}
        onExit={() => setQuestions(null)}
      />
    );
  }

  return (
    <div className="app-shell app-shell--no-tab" style={{ gap: 10 }}>
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={21} /> 返回
        </button>
        <span style={{ fontWeight: 700, fontSize: 16.5, letterSpacing: '-0.02em' }}>数字推理训练</span>
        <div style={{ width: 54 }} />
      </div>

      <div className="tablet-2col" style={{ gap: 10, alignItems: 'stretch' }}>
        {/* Compact single-strip prefs */}
        <div
          className="card"
          style={{
            padding: '8px 11px',
            borderRadius: 18,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flex: 1 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', flexShrink: 0 }}>
              键盘
            </span>
            <SegmentedControl
              value={preferences.keypadOrder}
              onChange={(keypadOrder) => onUpdatePrefs({ keypadOrder })}
              style={{ flex: 1, maxWidth: 184 }}
              options={[
                { id: 'asc', label: '正序' },
                { id: 'desc', label: '倒序' },
                { id: 'shuffle', label: '乱序' },
              ]}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>触控笔</span>
            <button
              type="button"
              className={`toggle-switch ${preferences.stylusMode ? 'on' : ''}`}
              style={{ transform: 'scale(0.84)', transformOrigin: 'right center' }}
              onClick={() => onUpdatePrefs({ stylusMode: !preferences.stylusMode })}
              aria-label="触控笔模式"
            >
              <span className="toggle-thumb" />
            </button>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-pill"
          style={{ padding: '14px 18px', justifyContent: 'space-between' }}
          onClick={startPractice}
        >
          <span style={{ width: 42 }} />
          <span style={{ fontSize: 16.5 }}>开始练习</span>
          <span
            className="tabular"
            style={{
              background: 'rgba(255,255,255,0.2)',
              borderRadius: 9999,
              padding: '2px 10px',
              fontSize: 12,
            }}
          >
            {count}题
          </span>
        </button>
      </div>

      <div className="card" style={{ padding: '13px 13px 14px', borderRadius: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 11 }}>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)' }}>题量</span>
          <div style={{ display: 'flex', gap: 6 }} className="tabular">
            {[5, 10, 15, 20].map((n) => (
              <button
                key={n}
                type="button"
                className={`chip ${count === n ? 'active' : ''}`}
                style={{ padding: '4px 11px', fontSize: 12 }}
                onClick={() => setCount(n)}
              >
                {n}题
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 9 }}>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
            选择题型（{selected.length}/10）
          </span>
          <div style={{ display: 'flex', gap: 12, fontSize: 12.5 }}>
            <button
              type="button"
              style={{ background: 'none', border: 'none', color: 'var(--accent)', fontWeight: 600, cursor: 'pointer', padding: 0 }}
              onClick={() => setSelected(NUMBER_SERIES_TYPES.map((t) => t.id))}
            >
              全选
            </button>
            <button
              type="button"
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 0 }}
              onClick={() => setSelected([])}
            >
              取消
            </button>
          </div>
        </div>

        <div className="tablet-series-grid">
          {NUMBER_SERIES_TYPES.map((item) => {
            const checked = selected.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className="btn"
                style={{
                  justifyContent: 'space-between',
                  padding: '10px 11px',
                  borderRadius: 14,
                  borderColor: checked ? 'rgba(0, 122, 255, 0.35)' : 'var(--border)',
                  background: 'var(--surface-elevated)',
                  boxShadow: checked
                    ? '0 0 0 2px var(--accent-soft), var(--shadow-elevated)'
                    : 'var(--shadow-elevated)',
                }}
                onClick={() => toggleType(item.id)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span
                    className="tabular"
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      padding: '2.5px 6px',
                      borderRadius: 10,
                      background: checked ? 'var(--accent-soft)' : 'var(--surface)',
                      color: checked ? 'var(--accent)' : 'var(--text-muted)',
                    }}
                  >
                    {item.tag}
                  </span>
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>{item.label}</span>
                </div>
                <span
                  style={{
                    width: 19,
                    height: 19,
                    borderRadius: '50%',
                    background: checked ? 'var(--accent)' : 'transparent',
                    border: checked ? 'none' : '1.5px solid var(--border-strong)',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {checked ? <Check size={11.5} strokeWidth={2.8} /> : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
