import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, CheckCircle2, ChevronLeft, HelpCircle, PenTool, RefreshCw, XCircle } from 'lucide-react';
import {
  MistakeItem,
  ONE_TABLE_FIELDS,
  OneTableGradeEntry,
  OneTableInput,
  OneTableKey,
  PracticeRecord,
  UserPreferences,
  generateOneTableInput,
  gradeOneTable,
  uid,
} from '@xingce/core';
import { DraggableKeypad } from '../components/DraggableKeypad';
import { InlineScratchpad } from '../components/InlineScratchpad';
import { SegmentedControl } from '../components/SegmentedControl';
import { XiaoAnMascotFx } from '../components/XiaoAnMascotFx';
import { useViewport } from '../hooks/useViewport';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { playCorrectSound, playWrongSound } from '../utils/sound';

interface OneTableCalcPageProps {
  preferences: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onOpenScratchpad: () => void;
  onOpenCheatsheet: () => void;
  onCompleteSession: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  onBack: () => void;
}

export const OneTableCalcPage: React.FC<OneTableCalcPageProps> = ({
  preferences,
  onUpdatePrefs,
  onOpenScratchpad,
  onOpenCheatsheet,
  onCompleteSession,
  onBack,
}) => {
  const [mode, setMode] = useState<'random' | 'custom'>('random');
  const [inputData, setInputData] = useState<OneTableInput>(() => generateOneTableInput());
  const [customDraft, setCustomDraft] = useState<{ A: string; B: string; r1: string; r2: string }>(() => ({
    A: String(inputData.A),
    B: String(inputData.B),
    r1: String(inputData.r1),
    r2: String(inputData.r2),
  }));
  const [answers, setAnswers] = useState<Partial<Record<OneTableKey, string>>>({});
  const [activeKey, setActiveKey] = useState<OneTableKey | null>(null);
  const [activeFormulaKey, setActiveFormulaKey] = useState<OneTableKey | null>(null);
  const [graded, setGraded] = useState<OneTableGradeEntry[] | null>(null);
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  const [hud, setHud] = useState<{ ok: boolean; title: string; sub: string } | null>(null);
  const hudTimerRef = useRef<number | null>(null);
  const { isTablet, isWideTablet } = useViewport();

  useEffect(() => {
    return registerBackHandler(() => {
      onBack();
      return true;
    });
  }, [onBack]);

  const activeTolerance =
    preferences.toleranceScale === 'strict'
      ? 2.5
      : preferences.toleranceScale === 'relaxed'
        ? 8
        : 5;

  useEffect(() => {
    return () => {
      if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
    };
  }, []);

  const flashHud = (ok: boolean, title: string, sub: string) => {
    if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
    setHud({ ok, title, sub });
    hudTimerRef.current = window.setTimeout(() => setHud(null), 1750);
  };

  const refreshData = () => {
    triggerHaptic('light');
    const next = generateOneTableInput();
    setInputData(next);
    setCustomDraft({
      A: String(next.A),
      B: String(next.B),
      r1: String(next.r1),
      r2: String(next.r2),
    });
    setAnswers({});
    setGraded(null);
    setActiveKey(null);
    setStartedAt(Date.now());
    flashHud(true, '数据已刷新', '开始新一轮一表通算');
  };

  const handleCustomFieldChange = (field: 'A' | 'B' | 'r1' | 'r2', raw: string) => {
    setCustomDraft((prev) => ({ ...prev, [field]: raw }));
    setGraded(null);
    const cleaned = raw.trim().replace(/[－−—]/g, '-');
    if (cleaned === '' || cleaned === '-' || cleaned === '.' || cleaned === '-.') return;
    const num = Number(cleaned);
    if (Number.isFinite(num)) {
      setInputData((p) => ({ ...p, [field]: num }));
    }
  };

  const handleSubmit = () => {
    if (graded !== null) return;
    const entries = gradeOneTable(inputData, answers, activeTolerance);
    setGraded(entries);
    setActiveKey(null);
    const filledEntries = entries.filter((e) => e.filled);
    const targetList = filledEntries.length > 0 ? filledEntries : entries;
    const correctCount = targetList.filter((e) => e.correct).length;
    const acc = Math.round((correctCount / Math.max(1, targetList.length)) * 100);
    if (acc >= 70) {
      playCorrectSound(preferences.soundEnabled, 1);
      triggerHaptic('success');
    } else {
      playWrongSound(preferences.soundEnabled);
      triggerHaptic('error');
    }
    flashHud(
      acc >= 70,
      `答对 ${correctCount}/${targetList.length} 项 (${acc}%)`,
      '错项已自动归入复盘·一表通算错题本'
    );
    onCompleteSession(
      {
        id: uid('rec'),
        timestamp: Date.now(),
        category: 'one_table',
        subType: 'one_table',
        subTypeLabel: '一表通算',
        totalCount: targetList.length,
        correctCount,
        durationMs: Date.now() - startedAt,
        toleranceScale: preferences.toleranceScale,
        answerMode: 'fill',
        evaluationKind: 'objective',
      },
      targetList
        .filter((e) => !e.correct)
        .map((e) => {
          const meta = ONE_TABLE_FIELDS.find((f) => f.key === e.key)!;
          return {
            id: uid('mis'),
            timestamp: Date.now(),
            category: 'one_table',
            subType: e.key,
            subTypeLabel: `一表通算·${e.label}`,
            prompt: `A=${inputData.A}, r₁=${inputData.r1}%, B=${inputData.B}, r₂=${inputData.r2}% → 求 ${e.label}`,
            userAnswer: e.userValue || '未填',
            expectedAnswer: `${e.expected}${e.unit}`,
            formula: meta.formula,
            explanation: `允许误差 ±${activeTolerance}%，公式：${meta.formula}，参考值 ${e.expected}${e.unit}`,
            mastered: false,
          };
        })
    );
  };

  const handleKeypadChar = (ch: string) => {
    if (!activeKey || graded) return;
    setAnswers((prev) => {
      const cur = prev[activeKey] ?? '';
      if (ch === '.' && cur.includes('.')) return prev;
      return { ...prev, [activeKey]: cur + ch };
    });
  };

  const handleToggleSign = () => {
    if (!activeKey || graded) return;
    setAnswers((prev) => {
      const cur = prev[activeKey] ?? '';
      return { ...prev, [activeKey]: cur.startsWith('-') ? cur.slice(1) : `-${cur}` };
    });
  };

  const moveNextField = () => {
    if (!activeKey) return;
    const idx = ONE_TABLE_FIELDS.findIndex((f) => f.key === activeKey);
    if (idx >= 0 && idx + 1 < ONE_TABLE_FIELDS.length) {
      setActiveKey(ONE_TABLE_FIELDS[idx + 1].key);
    } else {
      setActiveKey(null);
    }
  };

  const activeFormulaMeta = activeFormulaKey
    ? ONE_TABLE_FIELDS.find((f) => f.key === activeFormulaKey)
    : null;

  return (
    <div
      className="app-shell app-shell--no-tab"
      style={{
        gap: 10,
        paddingBottom: activeKey && !graded && !isTablet ? '372px' : '24px',
      }}
    >
      {hud ? (
        <div
          className={`center-hud ${hud.ok ? 'center-hud--good' : 'center-hud--bad'}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 11, textAlign: 'left', padding: '11px 16px' }}
        >
          <XiaoAnMascotFx mood={hud.ok ? 'happy' : 'oops'} size="sm" badge={hud.ok ? '✓' : '×'} />
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: hud.ok ? 'var(--good)' : 'var(--bad)' }}>
              {hud.title}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{hud.sub}</div>
          </div>
        </div>
      ) : null}

      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={21} /> 返回
        </button>
        <span style={{ fontWeight: 700, fontSize: 16.5, letterSpacing: '-0.02em' }}>一表通算</span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="btn btn-icon" style={{ width: 34, height: 34 }} onClick={onOpenCheatsheet} title="公式速查">
            <BookOpen size={15} />
          </button>
          <button type="button" className="btn btn-icon" style={{ width: 34, height: 34 }} onClick={onOpenScratchpad} title="手写草稿">
            <PenTool size={15} />
          </button>
        </div>
      </div>

      {/* Mode Switch: 随机 / 自定义 (Animated Segmented Control) */}
      <SegmentedControl
        value={mode}
        onChange={(next) => {
          setMode(next);
          if (next === 'custom') {
            setCustomDraft({
              A: String(inputData.A),
              B: String(inputData.B),
              r1: String(inputData.r1),
              r2: String(inputData.r2),
            });
            setGraded(null);
          }
        }}
        options={[
          { id: 'random', label: '随机出题' },
          { id: 'custom', label: '自定义真题数据' },
        ]}
      />
      <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', marginTop: -6 }}>
        点击左侧标签可展开公式 · 当前允许误差 ±{activeTolerance}%
      </div>

      {/* Given Data Grid: 2x2 on Phone, 4x1 sleek strip on Tablet */}
      <div className="card tabular" style={{ padding: 12 }}>
        <div className="tablet-onetable-given">
          <div className="surface-pill" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 14, padding: '10px 12px' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>现期 A</span>
            {mode === 'custom' ? (
              <input
                type="text"
                inputMode="decimal"
                className="input-field tabular"
                style={{ width: 84, padding: '4px 8px', textAlign: 'right' }}
                value={customDraft.A}
                onChange={(e) => handleCustomFieldChange('A', e.target.value)}
              />
            ) : (
              <span style={{ fontSize: 16.5, fontWeight: 800 }}>{inputData.A}</span>
            )}
          </div>
          <div className="surface-pill" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 14, padding: '10px 12px' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>现期 B</span>
            {mode === 'custom' ? (
              <input
                type="text"
                inputMode="decimal"
                className="input-field tabular"
                style={{ width: 84, padding: '4px 8px', textAlign: 'right' }}
                value={customDraft.B}
                onChange={(e) => handleCustomFieldChange('B', e.target.value)}
              />
            ) : (
              <span style={{ fontSize: 16.5, fontWeight: 800 }}>{inputData.B}</span>
            )}
          </div>
          <div className="surface-pill" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 14, padding: '10px 12px' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>增长率 r₁</span>
            {mode === 'custom' ? (
              <input
                type="text"
                inputMode="decimal"
                className="input-field tabular"
                style={{ width: 84, padding: '4px 8px', textAlign: 'right' }}
                value={customDraft.r1}
                onChange={(e) => handleCustomFieldChange('r1', e.target.value)}
              />
            ) : (
              <span style={{ fontSize: 16.5, fontWeight: 800, color: 'var(--accent)' }}>{inputData.r1}%</span>
            )}
          </div>
          <div className="surface-pill" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 14, padding: '10px 12px' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>增长率 r₂</span>
            {mode === 'custom' ? (
              <input
                type="text"
                inputMode="decimal"
                className="input-field tabular"
                style={{ width: 84, padding: '4px 8px', textAlign: 'right' }}
                value={customDraft.r2}
                onChange={(e) => handleCustomFieldChange('r2', e.target.value)}
              />
            ) : (
              <span style={{ fontSize: 16.5, fontWeight: 800, color: 'var(--accent)' }}>{inputData.r2}%</span>
            )}
          </div>
        </div>
      </div>

      {/* Formula Hint Pill */}
      {activeFormulaMeta ? (
        <div
          className="card"
          style={{
            padding: '13px 16px',
            background: 'var(--accent)',
            color: '#ffffff',
            border: 'none',
            boxShadow: 'var(--shadow-primary)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: 11, opacity: 0.82 }}>{activeFormulaMeta.label} 公式</div>
            <div style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>{activeFormulaMeta.formula}</div>
          </div>
          <button
            type="button"
            onClick={() => setActiveFormulaKey(null)}
            style={{
              background: 'rgba(255,255,255,0.18)',
              border: 'none',
              borderRadius: 999,
              padding: '5px 12px',
              color: '#ffffff',
              cursor: 'pointer',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            收起
          </button>
        </div>
      ) : null}

      {/* Split-Screen Workspace on Tablet: 13 Fields on Left, Inline Stylus Draft + Keypad on Right */}
      <div className={isWideTablet ? 'tablet-split' : undefined} style={!isWideTablet ? { display: 'flex', flexDirection: 'column', gap: 10 } : undefined}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
      {/* 13 Blank Fields: organized in 3 clear semantic sections */}
      <div className="card tabular" style={{ padding: 12, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.02em', paddingLeft: 2 }}>
          一 · 基期与增长量
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
          {ONE_TABLE_FIELDS.filter((f) => f.group === 'ab').map((field) => {
            const val = answers[field.key] ?? '';
            const isFocused = activeKey === field.key;
            const gradeItem = graded?.find((g) => g.key === field.key);
            return (
              <div key={field.key} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <button
                  type="button"
                  onClick={() =>
                    setActiveFormulaKey((prev) => (prev === field.key ? null : field.key))
                  }
                  style={{
                    width: 66,
                    flexShrink: 0,
                    border: 'none',
                    background: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    borderRadius: 10,
                    padding: '8px 5px',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    textAlign: 'center',
                  }}
                >
                  {field.label}
                </button>
                <div
                  onClick={() => !graded && setActiveKey(field.key)}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    minHeight: 34,
                    borderRadius: 10,
                    border: isFocused
                      ? '1.5px solid var(--accent)'
                      : gradeItem
                        ? `1.5px solid ${gradeItem.correct ? 'var(--good)' : 'var(--bad)'}`
                        : '0.5px solid var(--border)',
                    boxShadow: isFocused ? '0 0 0 2.5px var(--accent-soft)' : 'none',
                    background: 'var(--surface-elevated)',
                    padding: '0 8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: val ? 700 : 400, color: val ? 'var(--text)' : 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {val || '填写'}
                  </span>
                  {gradeItem ? (
                    <span style={{ fontSize: 10.5, fontWeight: 700, color: gradeItem.correct ? 'var(--good)' : 'var(--bad)', marginLeft: 4 }}>
                      {gradeItem.expected}
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        {(
          [
            { group: 'ratio' as const, heading: '二 · 比重与比值增速' },
            { group: 'extra' as const, heading: '三 · 和差与隔年综合' },
          ]
        ).map((sec) => (
          <React.Fragment key={sec.group}>
            <div style={{ height: 0.5, background: 'var(--border-strong)', opacity: 0.45, margin: '4px 0 1px' }} />
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.02em', paddingLeft: 2 }}>
              {sec.heading}
            </div>
            {ONE_TABLE_FIELDS.filter((f) => f.group === sec.group).map((field) => {
              const val = answers[field.key] ?? '';
              const isFocused = activeKey === field.key;
              const gradeItem = graded?.find((g) => g.key === field.key);
              const tagBg =
                field.group === 'ratio' ? 'rgba(50, 173, 230, 0.14)' : 'var(--surface-alt)';
              const tagColor = field.group === 'ratio' ? '#007AFF' : 'var(--text-secondary)';

              return (
                <div
                  key={field.key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setActiveFormulaKey((prev) => (prev === field.key ? null : field.key))
                    }
                    style={{
                      width: 112,
                      flexShrink: 0,
                      border: 'none',
                      background: tagBg,
                      color: tagColor,
                      borderRadius: 10,
                      padding: '8px 9px',
                      fontSize: 12,
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                    }}
                    title="点击查看公式"
                  >
                    <span>{field.label}</span>
                    <HelpCircle size={11.5} style={{ opacity: 0.6 }} />
                  </button>

                  <div
                    onClick={() => {
                      if (!graded) setActiveKey(field.key);
                    }}
                    style={{
                      flex: 1,
                      minHeight: 34,
                      borderRadius: 10,
                      border: isFocused
                        ? '1.5px solid var(--accent)'
                        : gradeItem
                          ? `1.5px solid ${gradeItem.correct ? 'var(--good)' : 'var(--bad)'}`
                          : '0.5px solid var(--border)',
                      boxShadow: isFocused ? '0 0 0 2.5px var(--accent-soft)' : 'none',
                      background: 'var(--surface-elevated)',
                      padding: '0 10px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ fontSize: 13.5, fontWeight: val ? 700 : 400, color: val ? 'var(--text)' : 'var(--text-muted)' }}>
                      {val || '点击填写'}
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {gradeItem ? (
                        <span
                          style={{
                            color: gradeItem.correct ? 'var(--good)' : 'var(--bad)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 3,
                            fontWeight: 700,
                          }}
                        >
                          {gradeItem.correct ? <CheckCircle2 size={12.5} /> : <XCircle size={12.5} />}
                          {gradeItem.expected}
                          {field.unit}
                        </span>
                      ) : (
                        field.unit
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </React.Fragment>
        ))}
      </div>

      {/* Action Buttons with live completion counter */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <button type="button" className="btn btn-tonal btn-pill" onClick={refreshData}>
          <RefreshCw size={15} /> 刷新数据
        </button>
        <button
          type="button"
          className="btn btn-primary btn-pill tabular"
          onClick={handleSubmit}
          disabled={graded !== null}
        >
          {graded !== null
            ? '已批改 · 点刷新再来一轮'
            : `提交答案 (${Object.values(answers).filter((v) => v && v.trim()).length}/${ONE_TABLE_FIELDS.length})`}
        </button>
      </div>
        </div>

        {isWideTablet ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
            <InlineScratchpad
              theme={preferences.theme}
              stylusMode={preferences.stylusMode}
              onToggleStylus={() => onUpdatePrefs({ stylusMode: !preferences.stylusMode })}
              resetSignal={startedAt}
              minHeight={280}
            />
          </div>
        ) : null}
      </div>

      {!graded && (isTablet || activeKey) ? (
        <DraggableKeypad
          floating={isTablet}
          order={preferences.keypadOrder}
          soundEnabled={preferences.soundEnabled}
          onInput={(ch) => {
            if (!activeKey) setActiveKey('baseA');
            handleKeypadChar(ch);
          }}
          onToggleSign={handleToggleSign}
          onBackspace={() => {
            if (!activeKey) return;
            setAnswers((prev) => ({
              ...prev,
              [activeKey]: (prev[activeKey] ?? '').slice(0, -1),
            }));
          }}
          onClear={() => {
            if (!activeKey) return;
            setAnswers((prev) => ({ ...prev, [activeKey]: '' }));
          }}
          onSubmit={moveNextField}
          onCycleOrder={() => {
            const next =
              preferences.keypadOrder === 'asc'
                ? 'desc'
                : preferences.keypadOrder === 'desc'
                  ? 'shuffle'
                  : 'asc';
            onUpdatePrefs({ keypadOrder: next });
          }}
          submitLabel="下一空"
        />
      ) : null}
    </div>
  );
};
