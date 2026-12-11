import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  HelpCircle,
  History,
  X,
} from 'lucide-react';
import {
  BASIC_CALC_TYPES,
  BasicCalcType,
  CustomCalcConfig,
  CustomCalcOp,
  DEFAULT_CUSTOM_CALC,
  Difficulty,
  MistakeItem,
  NBackLevel,
  PracticeQuestion,
  PracticeRecord,
  UserPreferences,
  buildAdaptiveSpeedBatch,
  diagnoseSpeedCalc,
  formatQuestionsForExport,
  generateBasicBatch,
  generateFractionFlashBatch,
  generatePowerFlashBatch,
} from '@xingce/core';
import { PracticeRunner } from '../components/PracticeRunner';
import { SegmentedControl } from '../components/SegmentedControl';
import { UnifiedFsrsRecorder } from '../hooks/useUnifiedDrillFeedback';
import { registerBackHandler } from '../utils/nativeBridge';

interface BasicCalcPageProps {
  preferences: UserPreferences;
  records: PracticeRecord[];
  initialType?: BasicCalcType;
  initialCount?: number;
  autoStart?: boolean;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onOpenScratchpad: () => void;
  onOpenCheatsheet: () => void;
  onCompleteSession: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  onMistake?: (mistake: MistakeItem) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onBack: () => void;
}

const COUNT_PRESETS = [
  { count: 10, label: '快速(10题)' },
  { count: 15, label: '标准(15题)' },
  { count: 20, label: '进阶(20题)' },
  { count: 30, label: '强化(30题)' },
];

export const BasicCalcPage: React.FC<BasicCalcPageProps> = ({
  preferences,
  records,
  initialType,
  initialCount,
  autoStart = false,
  onUpdatePrefs,
  onOpenScratchpad,
  onOpenCheatsheet,
  onCompleteSession,
  onMistake,
  onRecordFsrs,
  onBack,
}) => {
  const [selectedType, setSelectedType] = useState<BasicCalcType>(initialType ?? 'two_add_sub');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [count, setCount] = useState<number>(initialCount ?? 10);
  const [customCountInput, setCustomCountInput] = useState<string>('');
  const [nBack, setNBack] = useState<NBackLevel>(0);
  const [customConfig, setCustomConfig] = useState<CustomCalcConfig>(DEFAULT_CUSTOM_CALC);
  const [draftConfig, setDraftConfig] = useState<CustomCalcConfig>(DEFAULT_CUSTOM_CALC);

  const [customSheetOpen, setCustomSheetOpen] = useState(false);
  const [countSheetOpen, setCountSheetOpen] = useState(false);
  const [historySheetOpen, setHistorySheetOpen] = useState(false);
  const [exportSheetText, setExportSheetText] = useState<string | null>(null);
  const [nBackHelpOpen, setNBackHelpOpen] = useState(false);
  const [copyToast, setCopyToast] = useState('');
  const [activeTitleOverride, setActiveTitleOverride] = useState<string | null>(null);
  const [questions, setQuestions] = useState<PracticeQuestion[] | null>(() =>
    autoStart && initialType
      ? generateBasicBatch(initialType, 'medium', initialCount ?? 10, DEFAULT_CUSTOM_CALC)
      : null
  );

  const speedReport = useMemo(
    () => diagnoseSpeedCalc(records, preferences.toleranceScale),
    [records, preferences.toleranceScale]
  );

  useEffect(() => {
    const anyModal =
      customSheetOpen || countSheetOpen || historySheetOpen || exportSheetText !== null || nBackHelpOpen;
    if (!anyModal) return;
    return registerBackHandler(() => {
      if (customSheetOpen) {
        setCustomSheetOpen(false);
        return true;
      }
      if (countSheetOpen) {
        setCountSheetOpen(false);
        return true;
      }
      if (historySheetOpen) {
        setHistorySheetOpen(false);
        return true;
      }
      if (exportSheetText !== null) {
        setExportSheetText(null);
        return true;
      }
      if (nBackHelpOpen) {
        setNBackHelpOpen(false);
        return true;
      }
      return false;
    });
  }, [customSheetOpen, countSheetOpen, historySheetOpen, exportSheetText, nBackHelpOpen]);

  const basicHistory = useMemo(
    () => records.filter((r) => r.category === 'basic_calc').slice(0, 20),
    [records]
  );

  const countLabel = useMemo(() => {
    const preset = COUNT_PRESETS.find((p) => p.count === count);
    return preset ? preset.label : `自定义(${count}题)`;
  }, [count]);

  const startPractice = () => {
    setActiveTitleOverride(null);
    setQuestions(generateBasicBatch(selectedType, difficulty, count, customConfig));
  };

  const startAdaptivePractice = () => {
    const plan = buildAdaptiveSpeedBatch(records, 10, preferences.toleranceScale);
    setDifficulty(plan.difficulty);
    setActiveTitleOverride('自适应配速练');
    setQuestions(plan.questions);
  };

  const startFractionFlash = () => {
    setActiveTitleOverride('百化分双向闪测');
    setQuestions(generateFractionFlashBatch('mixed', 10));
  };

  const startPowerFlash = () => {
    setActiveTitleOverride('平方与立方闪算');
    setQuestions(generatePowerFlashBatch(10));
  };

  const handleExport = () => {
    const meta = BASIC_CALC_TYPES.find((t) => t.id === selectedType);
    const batch = generateBasicBatch(selectedType, difficulty, count, customConfig);
    setExportSheetText(formatQuestionsForExport(meta?.label ?? '基础计算', batch));
  };

  const downloadExport = () => {
    if (!exportSheetText) return;
    const blob = new Blob([exportSheetText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xiaoan-calc-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyExport = async () => {
    if (!exportSheetText) return;
    try {
      await navigator.clipboard.writeText(exportSheetText);
      setCopyToast('已复制到剪贴板');
      window.setTimeout(() => setCopyToast(''), 1800);
    } catch {
      setCopyToast('请手动全选复制');
    }
  };

  const toggleCustomOp = (op: CustomCalcOp) => {
    setDraftConfig((prev) => {
      const exists = prev.ops.includes(op);
      const next = exists ? prev.ops.filter((o) => o !== op) : [...prev.ops, op];
      return { ...prev, ops: next.length > 0 ? next : [op] };
    });
  };

  const togglePowerType = (t: 'square' | 'cube') => {
    setDraftConfig((prev) => {
      const exists = prev.powerTypes.includes(t);
      const next = exists ? prev.powerTypes.filter((p) => p !== t) : [...prev.powerTypes, t];
      return { ...prev, powerTypes: next.length > 0 ? next : [t] };
    });
  };

  if (questions) {
    const meta = BASIC_CALC_TYPES.find((t) => t.id === selectedType);
    return (
      <PracticeRunner
        title={activeTitleOverride ?? meta?.label ?? '基础计算'}
        questions={questions}
        preferences={preferences}
        previousRecords={records}
        difficulty={difficulty}
        answerMode={questions[0]?.answerType === 'choice' ? 'choice' : 'fill'}
        showPaceBenchmark
        nBack={nBack}
        onUpdatePrefs={onUpdatePrefs}
        onOpenScratchpad={onOpenScratchpad}
        onOpenCheatsheet={onOpenCheatsheet}
        onRestart={
          activeTitleOverride === '百化分双向闪测'
            ? startFractionFlash
            : activeTitleOverride === '平方与立方闪算'
              ? startPowerFlash
              : activeTitleOverride
                ? startAdaptivePractice
                : startPractice
        }
        onComplete={onCompleteSession}
        onMistake={onMistake}
        onRecordFsrs={onRecordFsrs}
        onExit={() => {
          setActiveTitleOverride(null);
          setQuestions(null);
        }}
      />
    );
  }

  return (
    <div className="app-shell app-shell--no-tab" style={{ gap: 10 }}>
      {/* iOS Navigation Bar */}
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={21} /> 返回
        </button>
        <span style={{ fontSize: 16.5, fontWeight: 700, letterSpacing: '-0.02em' }}>基础计算练习</span>
        <div style={{ width: 54 }} />
      </div>

      {/* Compact Single-Line Top Settings Strip: 键盘 正序/倒序/乱序 + 触控笔 */}
      <div
        className="card"
        style={{
          padding: '8px 11px',
          borderRadius: 18,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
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

      {/* 3x6 on Phone -> 6x3 Wide Apple Bento Grid on Tablet */}
      <div
        className="card tablet-calc-grid"
        style={{
          padding: 10,
          borderRadius: 24,
        }}
      >
        {BASIC_CALC_TYPES.map((t) => {
          const active = selectedType === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className={`tile-btn ${active ? 'active' : ''}`}
              style={{
                fontSize: 'clamp(11px, 3.05vw, 13.5px)',
                padding: '9px 4px',
                minHeight: 42,
                whiteSpace: 'nowrap',
              }}
              onClick={() => {
                setSelectedType(t.id);
                if (t.id === 'custom') {
                  setDraftConfig(customConfig);
                  setCustomSheetOpen(true);
                }
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Count + Primary Start (stacks on Phone, 2-col balanced bar on Tablet) */}
      <div className="tablet-2col" style={{ gap: 10, alignItems: 'stretch' }}>
        <button
          type="button"
          className="card card-interactive"
          onClick={() => setCountSheetOpen(true)}
          style={{
            padding: '13px 16px',
            borderRadius: 18,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            border: '0.5px solid var(--border)',
            width: '100%',
            color: 'var(--text)',
          }}
        >
          <span style={{ fontSize: 14.5, fontWeight: 600 }}>题量</span>
          <span
            className="tabular"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: 13.5,
              fontWeight: 600,
              color: 'var(--accent)',
            }}
          >
            {countLabel} <ChevronRight size={16} />
          </span>
        </button>

        <button
          type="button"
          className="btn btn-primary btn-pill"
          style={{ padding: '14px', fontSize: 16.5, width: '100%' }}
          onClick={startPractice}
        >
          开始练习
        </button>
      </div>

      {/* Export + History Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <button type="button" className="btn btn-tonal" style={{ borderRadius: 18 }} onClick={handleExport}>
          <Download size={15} /> 导出题目
        </button>
        <button
          type="button"
          className="btn btn-tonal"
          style={{ borderRadius: 18 }}
          onClick={() => setHistorySheetOpen(true)}
        >
          <History size={15} /> 历史记录
        </button>
      </div>

      {/* 速算三维诊断与自适应配速 */}
      <div className="card" style={{ padding: 14, borderRadius: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>速算三维诊断</span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ padding: '6px 10px', fontSize: 11 }}
              onClick={startFractionFlash}
            >
              百化分闪测
            </button>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ padding: '6px 10px', fontSize: 11 }}
              onClick={startPowerFlash}
            >
              平方立方闪算
            </button>
            <button
              type="button"
              className="btn btn-soft btn-pill"
              style={{ padding: '6px 12px', fontSize: 12 }}
              onClick={startAdaptivePractice}
            >
              自适应配速练 (10题)
            </button>
          </div>
        </div>
        <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          <div className="surface-pill" style={{ padding: '8px 10px', borderRadius: 14, textAlign: 'center' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>准确率</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent)', marginTop: 2 }}>
              {speedReport.totalQuestions > 0 ? `${speedReport.accuracyScore}%` : '--'}
            </div>
          </div>
          <div className="surface-pill" style={{ padding: '8px 10px', borderRadius: 14, textAlign: 'center' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>单题均速</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)', marginTop: 2 }}>
              {speedReport.totalQuestions > 0 ? `${speedReport.avgSecPerQuestion}s` : '--'}
            </div>
          </div>
          <div className="surface-pill" style={{ padding: '8px 10px', borderRadius: 14, textAlign: 'center' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>精度评估</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--good)', marginTop: 2 }}>
              {speedReport.precisionScore}
            </div>
          </div>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          {speedReport.prescription}
        </div>
      </div>

      {/* Compact N-back & Exam Difficulty Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, padding: '2px 2px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className={`chip ${difficulty === 'medium' ? 'active' : ''}`}
            style={{ padding: '5px 10px', fontSize: 12 }}
            onClick={() => setDifficulty('medium')}
          >
            标准难度
          </button>
          <button
            type="button"
            className={`chip ${difficulty === 'hard' ? 'active' : ''}`}
            style={{ padding: '5px 10px', fontSize: 12 }}
            onClick={() => setDifficulty('hard')}
          >
            考场进阶
          </button>
          <button
            type="button"
            className={`chip ${nBack > 0 ? 'active' : ''}`}
            style={{ padding: '5px 10px', fontSize: 12 }}
            onClick={() => setNBack(((nBack + 1) % 3) as NBackLevel)}
          >
            {nBack === 0 ? 'N-back 关' : `${nBack}-back 开`}
          </button>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 28, height: 28 }}
            onClick={() => setNBackHelpOpen((v) => !v)}
            title="什么是 N-back 模式"
          >
            <HelpCircle size={14} />
          </button>
        </div>
        {selectedType === 'custom' ? (
          <button
            type="button"
            style={{
              border: 'none',
              background: 'none',
              color: 'var(--accent)',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
            onClick={() => {
              setDraftConfig(customConfig);
              setCustomSheetOpen(true);
            }}
          >
            编辑自定义规则 ›
          </button>
        ) : null}
      </div>

      {nBackHelpOpen ? (
        <div className="card" style={{ padding: '11px 14px', borderRadius: 18, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          <strong>N-back 记忆计算：</strong>开启 1-back 后，看第 1 题先心算记住答案；看到第 2 题时输入第 1 题的答案，同时记住第 2 题答案（2-back 延迟两题），高强度锻炼行测工作记忆与抗干扰心算。
        </div>
      ) : null}

      {/* Custom Calc iOS Bottom Sheet (Images 2 & 3 exact functionality) */}
      {customSheetOpen ? (
        <div className="modal-backdrop" onClick={() => setCustomSheetOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 16 }}>
              <SegmentedControl
                value={draftConfig.mode}
                onChange={(mode) => setDraftConfig((p) => ({ ...p, mode }))}
                style={{ width: 210 }}
                options={[
                  { id: 'standard', label: '标准运算' },
                  { id: 'power', label: '幂运算' },
                ]}
              />
              <button
                type="button"
                className="btn btn-icon"
                style={{ width: 32, height: 32 }}
                onClick={() => setCustomSheetOpen(false)}
              >
                <X size={15} />
              </button>
            </div>

            {draftConfig.mode === 'standard' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
                    第一个数
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                    {([1, 2, 3, 4] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={`tile-btn ${draftConfig.firstDigits === d ? 'active' : ''}`}
                        onClick={() => setDraftConfig((p) => ({ ...p, firstDigits: d }))}
                      >
                        {d}位数
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
                    运算符号（可多选）
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                    {(['+', '-', '×', '÷'] as const).map((op) => (
                      <button
                        key={op}
                        type="button"
                        className={`tile-btn ${draftConfig.ops.includes(op) ? 'active' : ''}`}
                        style={{ fontSize: 16 }}
                        onClick={() => toggleCustomOp(op)}
                      >
                        {op}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
                    第二个数
                  </div>
                  <SegmentedControl
                    value={draftConfig.secondMode}
                    onChange={(secondMode) => setDraftConfig((p) => ({ ...p, secondMode }))}
                    style={{ marginBottom: 10 }}
                    options={[
                      { id: 'digits', label: '随机位数' },
                      { id: 'fixed', label: '固定数字' },
                      { id: 'range', label: '随机范围' },
                    ]}
                  />
                  {draftConfig.secondMode === 'digits' ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                      {([1, 2, 3, 4] as const).map((d) => (
                        <button
                          key={d}
                          type="button"
                          className={`tile-btn ${draftConfig.secondDigits === d ? 'active' : ''}`}
                          onClick={() => setDraftConfig((p) => ({ ...p, secondDigits: d }))}
                        >
                          {d}位数
                        </button>
                      ))}
                    </div>
                  ) : draftConfig.secondMode === 'fixed' ? (
                    <input
                      type="number"
                      className="input-field tabular"
                      placeholder="输入固定乘/除/加减数（如 15、25、125）"
                      value={draftConfig.fixedSecond}
                      onChange={(e) =>
                        setDraftConfig((p) => ({ ...p, fixedSecond: Number(e.target.value) || 1 }))
                      }
                    />
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 8, alignItems: 'center' }}>
                      <input
                        type="number"
                        className="input-field tabular"
                        placeholder="最小值"
                        value={draftConfig.rangeMin}
                        onChange={(e) =>
                          setDraftConfig((p) => ({ ...p, rangeMin: Number(e.target.value) || 1 }))
                        }
                      />
                      <span style={{ color: 'var(--text-muted)' }}>~</span>
                      <input
                        type="number"
                        className="input-field tabular"
                        placeholder="最大值"
                        value={draftConfig.rangeMax}
                        onChange={(e) =>
                          setDraftConfig((p) => ({ ...p, rangeMax: Number(e.target.value) || 99 }))
                        }
                      />
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
                    底数设置方式
                  </div>
                  <SegmentedControl
                    value={draftConfig.baseMode}
                    onChange={(baseMode) => setDraftConfig((p) => ({ ...p, baseMode }))}
                    options={[
                      { id: 'range', label: '按范围' },
                      { id: 'digits', label: '按位数' },
                    ]}
                  />
                </div>

                {draftConfig.baseMode === 'range' ? (
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
                      数字范围限制
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 8, alignItems: 'center' }}>
                      <input
                        type="number"
                        className="input-field tabular"
                        placeholder="最小值"
                        value={draftConfig.baseMin}
                        onChange={(e) =>
                          setDraftConfig((p) => ({ ...p, baseMin: Number(e.target.value) || 2 }))
                        }
                      />
                      <span style={{ color: 'var(--text-muted)' }}>~</span>
                      <input
                        type="number"
                        className="input-field tabular"
                        placeholder="最大值"
                        value={draftConfig.baseMax}
                        onChange={(e) =>
                          setDraftConfig((p) => ({ ...p, baseMax: Number(e.target.value) || 29 }))
                        }
                      />
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {([1, 2] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={`tile-btn ${draftConfig.baseDigits === d ? 'active' : ''}`}
                        onClick={() => setDraftConfig((p) => ({ ...p, baseDigits: d }))}
                      >
                        {d}位数
                      </button>
                    ))}
                  </div>
                )}

                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
                    运算类型（可多选）
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <button
                      type="button"
                      className={`tile-btn ${draftConfig.powerTypes.includes('square') ? 'active' : ''}`}
                      onClick={() => togglePowerType('square')}
                    >
                      平方 (n²)
                    </button>
                    <button
                      type="button"
                      className={`tile-btn ${draftConfig.powerTypes.includes('cube') ? 'active' : ''}`}
                      onClick={() => togglePowerType('cube')}
                    >
                      立方 (n³)
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 22 }}>
              <button type="button" className="btn btn-tonal btn-pill" onClick={() => setCustomSheetOpen(false)}>
                取消
              </button>
              <button
                type="button"
                className="btn btn-primary btn-pill"
                onClick={() => {
                  setCustomConfig(draftConfig);
                  setSelectedType('custom');
                  setCustomSheetOpen(false);
                }}
              >
                确定
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Count Selector Sheet */}
      {countSheetOpen ? (
        <div className="modal-backdrop" onClick={() => setCountSheetOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ fontSize: 16.5, fontWeight: 700, marginBottom: 14 }}>选择练习题量</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
              {COUNT_PRESETS.map((p) => (
                <button
                  key={p.count}
                  type="button"
                  className={`tile-btn ${count === p.count ? 'active' : ''}`}
                  onClick={() => {
                    setCount(p.count);
                    setCustomCountInput('');
                    setCountSheetOpen(false);
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="number"
                min={1}
                max={100}
                className="input-field tabular"
                placeholder="输入自定义题量 (1~100)"
                value={customCountInput}
                onChange={(e) => setCustomCountInput(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const n = Math.max(1, Math.min(100, Number(customCountInput) || count));
                  setCount(n);
                  setCountSheetOpen(false);
                }}
              >
                应用
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Export Sheet */}
      {exportSheetText ? (
        <div className="modal-backdrop" onClick={() => setExportSheetText(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 16.5, fontWeight: 700 }}>导出练习卷（含答案解析）</span>
              <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={() => setExportSheetText(null)}>
                <X size={15} />
              </button>
            </div>
            <pre
              className="tabular"
              style={{
                background: 'var(--surface)',
                padding: 12,
                borderRadius: 18,
                fontSize: 12,
                lineHeight: 1.5,
                maxHeight: '42dvh',
                overflowY: 'auto',
                whiteSpace: 'pre-wrap',
                margin: 0,
              }}
            >
              {exportSheetText}
            </pre>
            {copyToast ? (
              <div style={{ fontSize: 12, color: 'var(--good)', fontWeight: 600, marginTop: 8, textAlign: 'center' }}>
                {copyToast}
              </div>
            ) : null}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 14 }}>
              <button type="button" className="btn btn-tonal btn-pill" onClick={copyExport}>
                <Copy size={14} /> 复制全文
              </button>
              <button type="button" className="btn btn-primary btn-pill" onClick={downloadExport}>
                <Download size={14} /> 下载 TXT
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* History Sheet */}
      {historySheetOpen ? (
        <div className="modal-backdrop" onClick={() => setHistorySheetOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <span style={{ fontSize: 16.5, fontWeight: 700 }}>基础计算历史记录</span>
              <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={() => setHistorySheetOpen(false)}>
                <X size={15} />
              </button>
            </div>
            {basicHistory.length === 0 ? (
              <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-muted)', padding: '26px 0' }}>
                暂无历史记录，完成一组基础计算后将自动保存
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} className="tabular">
                {basicHistory.map((r) => (
                  <div
                    key={r.id}
                    className="surface-pill"
                    style={{
                      padding: '11px 14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700 }}>{r.subTypeLabel}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                        {new Date(r.timestamp).toLocaleString()}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>
                        {r.correctCount}/{r.totalCount} · {Math.round(r.durationMs / 100) / 10}s
                      </div>
                      {r.paceGrade ? (
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{r.paceGrade}</div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
