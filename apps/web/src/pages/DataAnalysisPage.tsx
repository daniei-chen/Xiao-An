import React, { Suspense, lazy, useEffect, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  AnswerInputMode,
  AuxiliaryDrillPrefs,
  DATA_3STEP_CHAIN_DRILLS,
  DATA_ANALYSIS_ITEMS,
  DATA_FORMULA_REFLEX_DRILLS,
  DATA_MENTAL_JUDGE_DRILLS,
  DATA_QUALITATIVE_DRILLS,
  DATA_QUICK_PITFALL_DRILLS,
  DataAnalysisType,
  Difficulty,
  FIXED_DATA_ANALYSIS_MATERIALS,
  MistakeItem,
  PracticeQuestion,
  PracticeRecord,
  PresentationMode,
  TruncationTier,
  UserPreferences,
  buildFixedDataAnalysisSet,
  generateDataAnalysisBatch,
  generateDataTrapBatch,
  generateInterYearGrowthBatch,
  generateMixGrowthBatch,
  generateTruncationStrategyBatch,
  generateTwoPeriodRatioBatch,
  prioritizeAndShuffleDrills,
  prioritizeUnseenDrills,
} from '@xingce/core';
import { PracticeRunner } from '../components/PracticeRunner';
import { MicroDrillItem, MicroDrillRunner } from '../components/MicroDrillRunner';
import { DataAnalysisSetRunner } from '../components/DataAnalysisSetRunner';
import { SegmentedControl } from '../components/SegmentedControl';
import { PaginationBar } from '../components/ui/PaginationBar';
import { UnifiedFsrsRecorder } from '../hooks/useUnifiedDrillFeedback';
import { registerBackHandler } from '../utils/nativeBridge';

const DataThreeStepRunner = lazy(() =>
  import('../components/DataThreeStepRunner').then((m) => ({ default: m.DataThreeStepRunner }))
);

interface DataAnalysisPageProps {
  preferences: UserPreferences;
  records?: PracticeRecord[];
  drillPrefs?: AuxiliaryDrillPrefs;
  seenIds?: string[];
  initialType?: DataAnalysisType;
  initialCount?: number;
  initialMode?: 'hub' | 'full_set' | 'data_3step';
  autoStart?: boolean;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onMarkSeen?: (ids: string[]) => void;
  onUpdateDrillPrefs?: (patch: AuxiliaryDrillPrefs) => void;
  onOpenScratchpad: () => void;
  onOpenCheatsheet: () => void;
  onOpenOneTable: () => void;
  onCompleteSession: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  onMistake?: (mistake: MistakeItem) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onSaveMemoryCard?: (card: { front: string; back: string; tag: string; source?: string }) => void;
  onBack: () => void;
}

const COMPACT_LABELS: Partial<Record<DataAnalysisType, string>> = {
  frac_lt_one: '分子＜分母',
  frac_gt_one: '分子＞分母',
  avg_growth: '平均数增速',
};

export const DataAnalysisPage: React.FC<DataAnalysisPageProps> = ({
  preferences,
  records = [],
  drillPrefs,
  seenIds,
  initialType,
  initialCount,
  initialMode = 'hub',
  autoStart = false,
  onUpdatePrefs,
  onMarkSeen,
  onUpdateDrillPrefs,
  onOpenScratchpad,
  onOpenCheatsheet,
  onOpenOneTable,
  onCompleteSession,
  onMistake,
  onRecordFsrs,
  onSaveMemoryCard,
  onBack,
}) => {
  const [fullSetMode, setFullSetMode] = useState(initialMode === 'full_set');
  const [threeStepMode, setThreeStepMode] = useState(initialMode === 'data_3step');
  const [materialPicker, setMaterialPicker] = useState(false);
  const [materialPage, setMaterialPage] = useState(0);
  const [fixedMaterialId, setFixedMaterialId] = useState<string | null>(null);
  const [trapActive, setTrapActive] = useState(false);
  const [microRunner, setMicroRunner] = useState<{
    title: string;
    subType: string;
    mode:
      | 'pitfall'
      | 'mental_judge'
      | 'formula_reflex'
      | 'qualitative_fixed'
      | 'qualitative_mix'
      | 'qualitative_tp'
      | 'qualitative_iy'
      | 'trunc_all'
      | 'trunc_wide'
      | 'trunc_narrow';
    items: MicroDrillItem[];
    totalPoolCount?: number;
  } | null>(null);
  const [configuringType, setConfiguringType] = useState<DataAnalysisType | null>(null);
  const [activeType, setActiveType] = useState<DataAnalysisType>(initialType ?? 'random');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [count, setCount] = useState<number>(initialCount ?? 10);
  const [customCount, setCustomCount] = useState<string>('');
  const [presentation, setPresentation] = useState<PresentationMode>('formula');
  const [answerMode, setAnswerMode] = useState<AnswerInputMode>('choice');
  const [questions, setQuestions] = useState<PracticeQuestion[] | null>(() =>
    autoStart && initialType
      ? generateDataAnalysisBatch(initialType, 'medium', initialCount ?? 10, 'formula', 'choice')
      : null
  );

  useEffect(() => {
    if (configuringType === null && (!materialPicker || fixedMaterialId)) return;
    return registerBackHandler(() => {
      if (configuringType) setConfiguringType(null);
      else setMaterialPicker(false);
      return true;
    });
  }, [configuringType, materialPicker, fixedMaterialId]);

  const launchDrill = (typeOverride?: DataAnalysisType) => {
    const targetType = typeOverride ?? configuringType ?? activeType ?? 'random';
    setActiveType(targetType);
    setConfiguringType(null);
    setTrapActive(false);
    const finalCount = customCount ? Math.max(1, Math.min(50, Number(customCount) || 10)) : count;
    setQuestions(
      generateDataAnalysisBatch(targetType, difficulty, finalCount, presentation, answerMode)
    );
  };

  const launchTrapDrill = () => {
    setConfiguringType(null);
    setTrapActive(true);
    setQuestions(generateDataTrapBatch('all', 10));
  };

  const launchQuickPitfall = () => {
    const { batch, totalPool } = prioritizeAndShuffleDrills(DATA_QUICK_PITFALL_DRILLS, seenIds, 10);
    setMicroRunner({
      title: '5 秒微表找坑',
      subType: 'data_quick_pitfall',
      mode: 'pitfall',
      totalPoolCount: totalPool,
      items: batch.map((d) => ({
        id: d.id,
        tagLabel: d.kind,
        prompt: d.prompt,
        miniTable: d.miniTable,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
      })),
    });
  };

  const launchMentalJudge = () => {
    const { batch, totalPool } = prioritizeAndShuffleDrills(DATA_MENTAL_JUDGE_DRILLS, seenIds, 10);
    setMicroRunner({
      title: '不动笔 10 秒速判',
      subType: 'data_mental_judge',
      mode: 'mental_judge',
      totalPoolCount: totalPool,
      items: batch.map((d) => ({
        id: d.id,
        tagLabel: d.judgeKind,
        prompt: d.prompt,
        miniTable: d.miniTable,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
      })),
    });
  };

  const launchFormulaReflex = () => {
    const { batch, totalPool } = prioritizeAndShuffleDrills(DATA_FORMULA_REFLEX_DRILLS, seenIds, 10);
    setMicroRunner({
      title: '5 秒公式瞬识',
      subType: 'data_formula_reflex',
      mode: 'formula_reflex',
      totalPoolCount: totalPool,
      items: batch.map((d) => ({
        id: d.id,
        tagLabel: d.tagLabel,
        prompt: d.prompt,
        highlightSegments: d.highlightSegments,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.detailExplanation,
      })),
    });
  };

  const launchQualitative = (kind: 'fixed' | 'mix' | 'tp' | 'iy') => {
    if (kind === 'fixed') {
      const { batch, totalPool } = prioritizeAndShuffleDrills(DATA_QUALITATIVE_DRILLS, seenIds, 10);
      setMicroRunner({
        title: '3 秒定性快判 · 精选',
        subType: 'data_qualitative',
        mode: 'qualitative_fixed',
        totalPoolCount: totalPool,
        items: batch.map((d) => ({
          id: d.id,
          tagLabel: d.tagLabel,
          prompt: d.prompt,
          options: d.options,
          answerIndex: d.answerIndex,
          oneLineVerdict: d.oneLineVerdict,
          detailExplanation: d.detailExplanation,
        })),
      });
      return;
    }
    const seed = Date.now();
    const list =
      kind === 'mix'
        ? generateMixGrowthBatch(10, seed)
        : kind === 'tp'
          ? generateTwoPeriodRatioBatch(10, seed)
          : generateInterYearGrowthBatch(10, seed);
    const title =
      kind === 'mix'
        ? '混合增长率·十字交叉无限练'
        : kind === 'tp'
          ? '两期比重·3秒定性无限练'
          : '隔年增长率·极速估算无限练';
    setMicroRunner({
      title,
      subType: `data_qualitative_${kind}`,
      mode: `qualitative_${kind}`,
      items: list.map((d) => ({
        id: d.id,
        tagLabel: d.tagLabel,
        prompt: d.prompt,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.detailExplanation,
      })),
    });
  };

  const launchTruncationDrill = (tier: TruncationTier | 'all') => {
    const batch = generateTruncationStrategyBatch(tier, 10);
    const label =
      tier === 'wide' ? '宽差 >10%' : tier === 'narrow' ? '窄差 <3%' : '宽差 & 窄差混刷';
    setMicroRunner({
      title: `截位策略 · ${label}`,
      subType: `data_truncation_${tier}`,
      mode: tier === 'wide' ? 'trunc_wide' : tier === 'narrow' ? 'trunc_narrow' : 'trunc_all',
      items: batch.map((d) => ({
        id: d.id,
        tagLabel: d.tier === 'wide' ? '宽差 >10%' : '窄差 <3%',
        prompt: d.prompt,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
      })),
    });
  };

  if (threeStepMode) {
    return (
      <Suspense fallback={<div className="app-shell" role="status">正在载入三步连环训练…</div>}>
        <DataThreeStepRunner
          backLabel="资料分析"
          soundEnabled={preferences.soundEnabled}
          onRecord={(r) => onCompleteSession(r, [])}
          onMistake={(m) => onMistake?.(m)}
          onSaveCard={(card) => onSaveMemoryCard?.(card)}
          onBack={() => setThreeStepMode(false)}
        />
      </Suspense>
    );
  }

  if (microRunner) {
    return (
      <MicroDrillRunner
        title={microRunner.title}
        backLabel="资料分析"
        category="data_analysis"
        subType={microRunner.subType}
        items={microRunner.items}
        totalPoolCount={microRunner.totalPoolCount}
        soundEnabled={preferences.soundEnabled}
        defaultFastFlow
        drillPrefs={drillPrefs}
        seenIds={seenIds}
        onMarkSeen={onMarkSeen}
        onUpdateDrillPrefs={onUpdateDrillPrefs}
        onRecordFsrs={onRecordFsrs}
        onToggleSound={() => onUpdatePrefs({ soundEnabled: !preferences.soundEnabled })}
        onCompleteSession={onCompleteSession}
        onMistake={onMistake}
        onSaveMemoryCard={onSaveMemoryCard}
        onRestart={() => {
          if (microRunner.mode === 'pitfall') launchQuickPitfall();
          else if (microRunner.mode === 'mental_judge') launchMentalJudge();
          else if (microRunner.mode === 'formula_reflex') launchFormulaReflex();
          else if (microRunner.mode === 'qualitative_fixed') launchQualitative('fixed');
          else if (microRunner.mode === 'qualitative_mix') launchQualitative('mix');
          else if (microRunner.mode === 'qualitative_tp') launchQualitative('tp');
          else if (microRunner.mode === 'qualitative_iy') launchQualitative('iy');
          else if (microRunner.mode === 'trunc_wide') launchTruncationDrill('wide');
          else if (microRunner.mode === 'trunc_narrow') launchTruncationDrill('narrow');
          else launchTruncationDrill('all');
        }}
        onExit={() => setMicroRunner(null)}
      />
    );
  }

  const fixedSet = fixedMaterialId ? buildFixedDataAnalysisSet(fixedMaterialId) : null;
  if (fullSetMode || fixedSet) {
    return (
      <DataAnalysisSetRunner
        initialSet={fixedSet ?? undefined}
        preferences={preferences}
        onUpdatePrefs={onUpdatePrefs}
        onOpenScratchpad={onOpenScratchpad}
        onOpenCheatsheet={onOpenCheatsheet}
        onCompleteSession={onCompleteSession}
        onMistake={onMistake}
        onRecordFsrs={onRecordFsrs}
        onSaveMemoryCard={onSaveMemoryCard}
        onBack={() => {
          if (fixedMaterialId) {
            setFixedMaterialId(null);
          } else if (initialMode === 'full_set') {
            onBack();
          } else {
            setFullSetMode(false);
          }
        }}
      />
    );
  }

  if (materialPicker) {
    const pageSize = 10;
    const pageCount = Math.max(1, Math.ceil(FIXED_DATA_ANALYSIS_MATERIALS.length / pageSize));
    const safePage = Math.min(materialPage, pageCount - 1);
    const pagedMaterials = FIXED_DATA_ANALYSIS_MATERIALS.slice(safePage * pageSize, (safePage + 1) * pageSize);
    return <div className="app-shell app-shell--no-tab subject-page">
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={() => setMaterialPicker(false)}><ChevronLeft size={20} /> 返回</button>
        <strong>固定材料练习 ({FIXED_DATA_ANALYSIS_MATERIALS.length}组)</strong>
        <span>每组 5 题</span>
      </div>
      {pagedMaterials.map(material => (
        <button type="button" key={material.id} className="home-module" onClick={() => setFixedMaterialId(material.id)}>
          <strong>{material.title}</strong><ArrowUpRight size={16} aria-hidden="true" />
        </button>
      ))}
      <PaginationBar
        page={safePage}
        pageCount={pageCount}
        totalItems={FIXED_DATA_ANALYSIS_MATERIALS.length}
        unitLabel="组"
        ariaLabel="固定材料分页"
        onChangePage={setMaterialPage}
      />
    </div>;
  }

  if (questions) {
    const itemMeta = DATA_ANALYSIS_ITEMS.find((i) => i.id === activeType);
    return (
      <PracticeRunner
        title={trapActive ? '10秒找数与陷阱特训' : itemMeta ? itemMeta.label : '资料分析随机专项'}
        questions={questions}
        preferences={preferences}
        previousRecords={records}
        difficulty={difficulty}
        answerMode={trapActive ? 'choice' : answerMode}
        onUpdatePrefs={onUpdatePrefs}
        onOpenScratchpad={onOpenScratchpad}
        onOpenCheatsheet={onOpenCheatsheet}
        onRestart={() => (trapActive ? launchTrapDrill() : launchDrill(activeType))}
        onComplete={onCompleteSession}
        onMistake={onMistake}
        onRecordFsrs={onRecordFsrs}
        onExit={() => {
          setTrapActive(false);
          setQuestions(null);
          setConfiguringType(null);
        }}
      />
    );
  }

  const growthItems = DATA_ANALYSIS_ITEMS.filter((i) => i.group === '增长相关');
  const ratioItems = DATA_ANALYSIS_ITEMS.filter((i) => i.group === '比重与平均倍数');
  const activeMeta = configuringType
    ? DATA_ANALYSIS_ITEMS.find((i) => i.id === configuringType)
    : null;

  return (
    <div className="app-shell app-shell--no-tab" style={{ gap: 11 }}>
      {/* iOS Subpage Header */}
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={21} /> 返回
        </button>
        <span style={{ fontSize: 16.5, fontWeight: 700, letterSpacing: '-0.02em' }}>资料分析专项</span>
        <button
          type="button"
          style={{
            border: 'none',
            background: 'none',
            color: 'var(--accent)',
            fontSize: 14,
            fontWeight: 600,
            cursor: 'pointer',
            padding: '4px 2px',
          }}
          onClick={() => setConfiguringType('random')}
        >
          随机抽练
        </button>
      </div>

      {/* Preferences + One-Table (stacks on Phone, 2-col bar on Tablet) */}
      <div className="tablet-2col" style={{ gap: 11, alignItems: 'stretch' }}>
      {/* Compact Single-Strip Preferences */}
      <div className="card" style={{ padding: '9px 12px', borderRadius: 18, display: 'flex', flexDirection: 'column', gap: 9 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>键盘布局</span>
          <SegmentedControl
            value={preferences.keypadOrder}
            onChange={(keypadOrder) => onUpdatePrefs({ keypadOrder })}
            style={{ width: 196 }}
            options={[
              { id: 'asc', label: '正序' },
              { id: 'desc', label: '倒序' },
              { id: 'shuffle', label: '乱序' },
            ]}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>触控笔</span>
            <button
              type="button"
              className={`toggle-switch ${preferences.stylusMode ? 'on' : ''}`}
              style={{ transform: 'scale(0.84)', transformOrigin: 'left center' }}
              onClick={() => onUpdatePrefs({ stylusMode: !preferences.stylusMode })}
              aria-label="触控笔模式"
            >
              <span className="toggle-thumb" />
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>快速反馈</span>
            <button
              type="button"
              className={`toggle-switch ${preferences.quickFeedback ? 'on' : ''}`}
              style={{ transform: 'scale(0.84)', transformOrigin: 'right center' }}
              onClick={() => onUpdatePrefs({ quickFeedback: !preferences.quickFeedback })}
              aria-label="快速反馈"
            >
              <span className="toggle-thumb" />
            </button>
          </div>
        </div>
      </div>

      {/* 整篇 5 题真卷套组 */}
      <button
        type="button"
        className="card card-interactive"
        onClick={() => setFullSetMode(true)}
        style={{
          padding: '13px 15px',
          borderRadius: 18,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          textAlign: 'left',
          border: '1px solid var(--accent)',
          background: 'var(--accent-soft)',
        }}
      >
        <div>
          <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--accent)' }}>
            随机五题套组
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
            复合表格材料连出 5 题（含第 5 题综合判断）· 还原考场连刷节奏
          </div>
        </div>
        <ArrowUpRight size={18} color="var(--accent)" />
      </button>

      <button type="button" className="home-module" onClick={() => setMaterialPicker(true)}>
        <strong>固定材料练习</strong><span className="subject-stats">{FIXED_DATA_ANALYSIS_MATERIALS.length} 组 · {FIXED_DATA_ANALYSIS_MATERIALS.length * 5} 题</span>
      </button>

      <button type="button" className="home-module" onClick={launchTrapDrill}>
        <strong>10 秒找数与陷阱特训</strong><span className="subject-stats">5 类排雷 · 10 题</span>
      </button>

      <button type="button" className="home-module" onClick={launchQuickPitfall}>
        <strong>5 秒微表找坑</strong>
        <span className="home-module__right">
          <span className="home-module__meta">时间/单位/主体 · 30 题</span>
          <ChevronRight size={16} aria-hidden="true" />
        </span>
      </button>

      <button type="button" className="home-module" onClick={launchMentalJudge}>
        <strong>不动笔 10 秒速判</strong>
        <span className="home-module__right">
          <span className="home-module__meta">两期比重/间隔/混合/列式 · 32 题</span>
          <ChevronRight size={16} aria-hidden="true" />
        </span>
      </button>

      <button type="button" className="home-module" onClick={() => setThreeStepMode(true)}>
        <strong>10 秒三步连环（不动笔）</strong>
        <span className="home-module__right">
          <span className="home-module__meta">判题型 → 选列式 → 挑估算 · {DATA_3STEP_CHAIN_DRILLS.length} 题</span>
          <ChevronRight size={16} aria-hidden="true" />
        </span>
      </button>

      <button type="button" className="home-module" onClick={launchFormulaReflex}>
        <strong>5 秒公式瞬识与避坑</strong>
        <span className="home-module__right">
          <span className="home-module__meta">看问法秒锁公式与时间单位坑 · {DATA_FORMULA_REFLEX_DRILLS.length} 题</span>
          <ChevronRight size={16} aria-hidden="true" />
        </span>
      </button>

      <div className="card" style={{ padding: '12px 14px', borderRadius: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: 14 }}>3 秒定性快判引擎</strong>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>固定 {DATA_QUALITATIVE_DRILLS.length} 题 + 程序化无限出题</span>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="chip chip--active" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => launchQualitative('fixed')}>
            精选母题 ({DATA_QUALITATIVE_DRILLS.length}题)
          </button>
          <button type="button" className="chip" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => launchQualitative('mix')}>
            混合增长率无限练
          </button>
          <button type="button" className="chip" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => launchQualitative('tp')}>
            两期比重定性无限练
          </button>
          <button type="button" className="chip" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => launchQualitative('iy')}>
            隔年增长率无限练
          </button>
        </div>
      </div>

      <div className="card" style={{ padding: '12px 14px', borderRadius: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: 14 }}>截位策略分级练</strong>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>直除截 2 位 vs 精算截 3 位</span>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="chip chip--active" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => launchTruncationDrill('all')}>
            混合分级 (10题)
          </button>
          <button type="button" className="chip" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => launchTruncationDrill('wide')}>
            宽差 &gt;10% (截2位)
          </button>
          <button type="button" className="chip" style={{ fontSize: 12, padding: '5px 10px' }} onClick={() => launchTruncationDrill('narrow')}>
            窄差 &lt;3% (截3位)
          </button>
        </div>
      </div>

      {/* 综合 · 一表通算 (Compact Accent Card) */}
      <button
        type="button"
        className="card card-blue card-interactive"
        onClick={onOpenOneTable}
        style={{
          padding: '13px 16px',
          borderRadius: 24,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          color: 'var(--text)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: 'var(--accent)',
              background: 'var(--surface-elevated)',
              padding: '3px 8px',
              borderRadius: 999,
              boxShadow: 'var(--shadow-elevated)',
            }}
          >
            综合
          </span>
          <span style={{ fontSize: 16.5, fontWeight: 700 }}>一表通算</span>
        </div>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12.5, fontWeight: 600, color: 'var(--accent)' }}>
          13项同屏 <ArrowUpRight size={15} />
        </span>
      </button>
      </div>

      {/* 增长相关 & 比重平均 (2-col side-by-side on Tablet!) */}
      <div className="tablet-2col" style={{ gap: 12, alignItems: 'stretch' }}>
      {/* 增长相关 — Compact 3x2 One-Screen Grid */}
      <div className="card" style={{ padding: '12px 12px 13px', borderRadius: 24 }}>
        <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 9, paddingLeft: 2 }}>
          增长相关
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {growthItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className="tile-btn"
              onClick={() => setConfiguringType(item.id as DataAnalysisType)}
            >
              {COMPACT_LABELS[item.id as DataAnalysisType] ?? item.label}
            </button>
          ))}
        </div>
      </div>

      {/* 比重与平均倍数 — Compact 3-Column One-Screen Grid */}
      <div className="card" style={{ padding: '12px 12px 13px', borderRadius: 24 }}>
        <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 9, paddingLeft: 2 }}>
          比重 · 平均 · 混合
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {ratioItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className="tile-btn"
              onClick={() => setConfiguringType(item.id as DataAnalysisType)}
            >
              {COMPACT_LABELS[item.id as DataAnalysisType] ?? item.label}
            </button>
          ))}
          <button
            type="button"
            className="tile-btn"
            style={{ color: 'var(--accent)', background: 'var(--accent-soft)', boxShadow: 'none' }}
            onClick={() => setConfiguringType('random')}
          >
            随机混合
          </button>
        </div>
      </div>
      </div>

      {/* iOS Bottom Sheet Config Modal (Zero page hopping!) */}
      {configuringType ? (
        <div className="modal-backdrop" onClick={() => setConfiguringType(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <div style={{ fontSize: 16.5, fontWeight: 700 }}>
                  {activeMeta ? activeMeta.label : '随机混合专项'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {activeMeta ? activeMeta.desc : '覆盖全部 13 类资料分析高频题型'}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-icon"
                style={{ width: 32, height: 32 }}
                onClick={() => setConfiguringType(null)}
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 7 }}>
                  选择难度
                </div>
                <SegmentedControl
                  value={difficulty}
                  onChange={setDifficulty}
                  options={[
                    { id: 'easy', label: '简单' },
                    { id: 'medium', label: '一般' },
                    { id: 'hard', label: '困难' },
                  ]}
                />
              </div>

              <div>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 7 }}>
                  选择题量
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }} className="tabular">
                  {[5, 10, 15, 20, 25].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`tile-btn ${!customCount && count === n ? 'active' : ''}`}
                      onClick={() => {
                        setCustomCount('');
                        setCount(n);
                      }}
                    >
                      {n}题
                    </button>
                  ))}
                  <input
                    className="input-field tabular"
                    type="number"
                    min={1}
                    max={50}
                    placeholder="自定义"
                    value={customCount}
                    onChange={(e) => setCustomCount(e.target.value)}
                    style={{ textAlign: 'center', padding: '8px 6px' }}
                  />
                </div>
              </div>

              <div>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 7 }}>
                  作答方式（考场实战推荐四选一）
                </div>
                <SegmentedControl
                  value={answerMode}
                  onChange={setAnswerMode}
                  options={[
                    { id: 'choice', label: '模拟四选一 (ABCD)' },
                    { id: 'fill', label: '手填估算数值' },
                  ]}
                />
              </div>

              <div>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 7 }}>
                  题目呈现方式
                </div>
                <SegmentedControl
                  value={presentation}
                  onChange={setPresentation}
                  options={[
                    { id: 'material', label: '生成文字图表' },
                    { id: 'formula', label: '直接显示公式' },
                  ]}
                />
              </div>

              <button
                type="button"
                className="btn btn-primary btn-pill"
                style={{ padding: 14, marginTop: 4, fontSize: 16.5 }}
                onClick={() => launchDrill()}
              >
                开始答题
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
