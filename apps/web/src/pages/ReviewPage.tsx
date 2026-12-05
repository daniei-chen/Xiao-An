import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calculator,
  Check,
  Compass,
  Cpu,
  Download,
  Hash,
  Play,
  Plus,
  Table2,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  MistakeItem,
  MockExamEntry,
  ModuleCategory,
  PracticeQuestion,
  PracticeRecord,
  SyncPayload,
  UserPreferences,
  computeDailyTrends,
  computeHeatmap28Days,
  computeReviewSummary,
  computeWeaknessRanking,
  computeWeeklyGrowthSnapshot,
  formatMistakesForExport,
  uid,
} from '@xingce/core';
import { Heatmap28 } from '../components/Heatmap28';
import { PracticeRunner } from '../components/PracticeRunner';
import { SegmentedControl } from '../components/SegmentedControl';
import { TrendChart } from '../components/TrendChart';
import { registerBackHandler } from '../utils/nativeBridge';

interface ReviewPageProps {
  payload: SyncPayload;
  preferences: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onToggleMastered: (id: string) => void;
  onDeleteMistake: (id: string) => void;
  onClearMastered: () => void;
  onAddMockExam: (entry: MockExamEntry) => void;
  onDeleteMockExam: (id: string) => void;
  onOpenScratchpad: () => void;
  onOpenCheatsheet: () => void;
  onCompleteSession: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  onMistake?: (mistake: MistakeItem) => void;
  initialSection?: 'overview' | 'mistakes' | 'history';
}

type CategoryFilter = 'all' | ModuleCategory;

const CATEGORY_META: {
  id: CategoryFilter;
  label: string;
  color: string;
}[] = [
  { id: 'all', label: '全部', color: '#007AFF' },
  { id: 'basic_calc', label: '基础计算', color: '#007AFF' },
  { id: 'data_analysis', label: '资料分析', color: '#0066D6' },
  { id: 'one_table', label: '一表通算', color: '#32ADE6' },
  { id: 'idioms', label: '高频成语', color: '#007AFF' },
  { id: 'theory', label: '政治理论', color: '#0EA5E9' },
  { id: 'number_series', label: '数字推理', color: '#1D1D1F' },
  { id: 'cognitive', label: '思维训练', color: '#3A3A3C' },
];

function getCategoryLabel(cat: ModuleCategory): string {
  return CATEGORY_META.find((c) => c.id === cat)?.label ?? '综合';
}

function getCategoryColor(cat: ModuleCategory): string {
  return CATEGORY_META.find((c) => c.id === cat)?.color ?? '#007AFF';
}

function renderCategoryIcon(cat: ModuleCategory) {
  if (cat === 'basic_calc') return <Calculator size={15} />;
  if (cat === 'data_analysis' || cat === 'one_table') return <Table2 size={15} />;
  if (cat === 'idioms') return <BookOpen size={15} />;
  if (cat === 'theory') return <Compass size={15} />;
  if (cat === 'number_series') return <Hash size={15} />;
  return <Cpu size={15} />;
}

function formatDayGroup(ts: number): string {
  const now = new Date();
  const d = new Date(ts);
  const startNow = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startD = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startNow - startD) / 86400_000);
  if (diffDays === 0) return '今天';
  if (diffDays === 1) return '昨天';
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

function formatClock(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

interface UnifiedHistoryEntry {
  id: string;
  timestamp: number;
  category: ModuleCategory;
  title: string;
  subtitle: string;
  primaryMetric: string;
  primaryColor: string;
  badge?: string;
}

export const ReviewPage: React.FC<ReviewPageProps> = ({
  payload,
  preferences,
  onUpdatePrefs,
  onToggleMastered,
  onDeleteMistake,
  onClearMastered,
  onAddMockExam,
  onDeleteMockExam,
  onOpenScratchpad,
  onOpenCheatsheet,
  onCompleteSession,
  onMistake,
  initialSection,
}) => {
  const [section, setSection] = useState<'overview' | 'mistakes' | 'history'>(initialSection ?? 'overview');
  const [chartTab, setChartTab] = useState<'weekly' | 'trend' | 'heatmap'>('weekly');

  useEffect(() => {
    if (initialSection) setSection(initialSection);
  }, [initialSection]);

  // Mistake filters (status -> category -> subType)
  const [mistakeStatus, setMistakeStatus] = useState<'active' | 'mastered' | 'all'>('active');
  const [mistakeCat, setMistakeCat] = useState<CategoryFilter>('all');
  const [mistakeSubType, setMistakeSubType] = useState<string>('all');

  // History filter
  const [historyCat, setHistoryCat] = useState<CategoryFilter>('all');

  // Mock exam score logging sheet
  const [mockSheetOpen, setMockSheetOpen] = useState(false);
  const [mockTitle, setMockTitle] = useState('');
  const [mockScore, setMockScore] = useState('');
  const [mockDataAcc, setMockDataAcc] = useState('');
  const [mockLogicAcc, setMockLogicAcc] = useState('');
  const [mockVerbalAcc, setMockVerbalAcc] = useState('');
  const [mockNote, setMockNote] = useState('');

  const [retryQuestions, setRetryQuestions] = useState<PracticeQuestion[] | null>(null);
  const [retryTitle, setRetryTitle] = useState<string>('错题专项重练');
  const [exportToast, setExportToast] = useState('');

  useEffect(() => {
    if (!mockSheetOpen) return;
    return registerBackHandler(() => {
      setMockSheetOpen(false);
      return true;
    });
  }, [mockSheetOpen]);

  const saveMockExam = () => {
    const scoreNum = Number(mockScore);
    if (!mockTitle.trim() || Number.isNaN(scoreNum) || scoreNum <= 0) return;
    onAddMockExam({
      id: uid('mock'),
      timestamp: Date.now(),
      title: mockTitle.trim(),
      totalScore: Math.round(scoreNum * 10) / 10,
      dataAcc: mockDataAcc ? Number(mockDataAcc) : undefined,
      logicAcc: mockLogicAcc ? Number(mockLogicAcc) : undefined,
      verbalAcc: mockVerbalAcc ? Number(mockVerbalAcc) : undefined,
      note: mockNote.trim() || undefined,
    });
    setMockTitle('');
    setMockScore('');
    setMockDataAcc('');
    setMockLogicAcc('');
    setMockVerbalAcc('');
    setMockNote('');
    setMockSheetOpen(false);
  };

  const summary = useMemo(() => computeReviewSummary(payload), [payload]);
  const trends = useMemo(() => computeDailyTrends(payload.records, 7), [payload.records]);
  const weeklyGrowth = useMemo(() => computeWeeklyGrowthSnapshot(payload), [payload]);
  const heatmapCells = useMemo(() => computeHeatmap28Days(payload.records), [payload.records]);
  const weakness = useMemo(() => computeWeaknessRanking(payload.records), [payload.records]);

  // Mistakes categorized counts
  const activeCountByCat = useMemo(() => {
    const map: Record<string, number> = { all: 0 };
    for (const m of payload.mistakes) {
      if (!m.mastered) {
        map.all = (map.all || 0) + 1;
        map[m.category] = (map[m.category] || 0) + 1;
      }
    }
    return map;
  }, [payload.mistakes]);

  const statusScopedMistakes = useMemo(
    () =>
      payload.mistakes.filter((m) => {
        if (mistakeStatus === 'active') return !m.mastered;
        if (mistakeStatus === 'mastered') return m.mastered;
        return true;
      }),
    [payload.mistakes, mistakeStatus]
  );

  const catScopedMistakes = useMemo(
    () =>
      mistakeCat === 'all'
        ? statusScopedMistakes
        : statusScopedMistakes.filter((m) => m.category === mistakeCat),
    [statusScopedMistakes, mistakeCat]
  );

  // Dynamically discover sub-types inside current category
  const subTypeOptions = useMemo(() => {
    const map = new Map<string, { subType: string; label: string; count: number }>();
    for (const m of catScopedMistakes) {
      const prev = map.get(m.subType);
      if (prev) {
        prev.count++;
      } else {
        map.set(m.subType, { subType: m.subType, label: m.subTypeLabel, count: 1 });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [catScopedMistakes]);

  const filteredMistakes = useMemo(() => {
    if (mistakeSubType === 'all') return catScopedMistakes;
    return catScopedMistakes.filter((m) => m.subType === mistakeSubType);
  }, [catScopedMistakes, mistakeSubType]);

  // Unified Practice + Cognitive History grouped by day
  const groupedHistory = useMemo(() => {
    const items: UnifiedHistoryEntry[] = [];
    for (const r of payload.records) {
      const acc = r.totalCount > 0 ? Math.round((r.correctCount / r.totalCount) * 100) : 0;
      const totalSec = Math.round(r.durationMs / 100) / 10;
      const avgSec = r.totalCount > 0 ? Math.round((r.durationMs / 1000 / r.totalCount) * 10) / 10 : 0;
      const isSelfRated = r.evaluationKind === 'self_rated' || r.subType === 'idiom_cards';
      items.push({
        id: r.id,
        timestamp: r.timestamp,
        category: r.category,
        title: r.subTypeLabel,
        subtitle: `${formatClock(r.timestamp)} · ${r.correctCount}/${r.totalCount}${isSelfRated ? '词(自评熟悉)' : '题'} · ${totalSec}s (均${avgSec}s)`,
        primaryMetric: `${acc}%`,
        primaryColor: isSelfRated
          ? 'var(--accent)'
          : acc >= 85
            ? 'var(--good)'
            : acc >= 60
              ? 'var(--accent)'
              : 'var(--bad)',
        badge: isSelfRated ? '自评' : r.paceGrade,
      });
    }
    for (const c of payload.cognitiveScores) {
      items.push({
        id: c.id,
        timestamp: c.timestamp,
        category: 'cognitive',
        title: c.gameLabel,
        subtitle: `${formatClock(c.timestamp)} · ${c.metricText}`,
        primaryMetric: `${c.score}分`,
        primaryColor: 'var(--accent)',
      });
    }
    const filtered = items
      .filter((it) => historyCat === 'all' || it.category === historyCat)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 80);

    const groups: { dayLabel: string; entries: UnifiedHistoryEntry[] }[] = [];
    for (const entry of filtered) {
      const dayLabel = formatDayGroup(entry.timestamp);
      const last = groups[groups.length - 1];
      if (last && last.dayLabel === dayLabel) {
        last.entries.push(entry);
      } else {
        groups.push({ dayLabel, entries: [entry] });
      }
    }
    return groups;
  }, [payload.records, payload.cognitiveScores, historyCat]);

  const retryableInFilter = useMemo(
    () =>
      filteredMistakes
        .filter((m) => !m.mastered && m.questionSnapshot)
        .slice(0, 15)
        .map((m) => m.questionSnapshot!),
    [filteredMistakes]
  );

  const startFilteredRetry = () => {
    if (retryableInFilter.length === 0) return;
    const subLabel =
      mistakeSubType !== 'all'
        ? subTypeOptions.find((s) => s.subType === mistakeSubType)?.label
        : mistakeCat !== 'all'
          ? getCategoryLabel(mistakeCat)
          : '全部';
    setRetryTitle(`错题重练 · ${subLabel}`);
    setRetryQuestions(retryableInFilter);
  };

  const handleExportMistakes = () => {
    const source = filteredMistakes.length > 0 ? filteredMistakes : payload.mistakes;
    if (source.length === 0) return;
    const md = formatMistakesForExport(source);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `小岸错题复盘-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
    setExportToast('已导出 Markdown 错题清单');
    window.setTimeout(() => setExportToast(''), 2200);
  };

  if (retryQuestions) {
    return (
      <PracticeRunner
        title={retryTitle}
        questions={retryQuestions}
        preferences={preferences}
        onUpdatePrefs={onUpdatePrefs}
        onOpenScratchpad={onOpenScratchpad}
        onOpenCheatsheet={onOpenCheatsheet}
        onRestart={startFilteredRetry}
        onComplete={onCompleteSession}
        onMistake={onMistake}
        onExit={() => setRetryQuestions(null)}
      />
    );
  }

  const masteredCount = payload.mistakes.filter((m) => m.mastered).length;
  const totalHistoryCount = payload.records.length + payload.cognitiveScores.length;

  return (
    <div className="app-shell">
      <div className="top-bar">
        <div>
          <div className="top-bar-eyebrow">ANALYTICS</div>
          <h1 className="top-bar-title">复盘</h1>
        </div>
        {payload.mistakes.length > 0 ? (
          <button
            type="button"
            className="btn btn-soft btn-pill"
            style={{ padding: '7px 13px', fontSize: 12.5 }}
            onClick={handleExportMistakes}
          >
            <Download size={14} /> 导出错题
          </button>
        ) : null}
      </div>

      {/* Top 3-Way Section Switch: 数据概览 | 错题本 | 练习历史 */}
      <SegmentedControl
        value={section}
        onChange={setSection}
        options={[
          { id: 'overview', label: '数据概览' },
          { id: 'mistakes', label: `错题本 (${activeCountByCat.all || 0})` },
          { id: 'history', label: `练习历史 (${totalHistoryCount})` },
        ]}
      />

      {exportToast ? (
        <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--good)', textAlign: 'center' }}>
          {exportToast}
        </div>
      ) : null}

      {/* ===================== 1. 数据概览 ===================== */}
      {section === 'overview' && (
        <>
          <div className="tabular tablet-kpi-4">
            <div className="card" style={{ padding: '14px 16px' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>累计做题</div>
              <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.03em', marginTop: 4 }}>
                {summary.totalQuestions}
              </div>
            </div>
            <div className="card card-blue" style={{ padding: '14px 16px' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)' }}>总体正确率</div>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 700,
                  letterSpacing: '-0.03em',
                  marginTop: 4,
                  color: 'var(--accent)',
                }}
              >
                {summary.overallAccuracy}%
              </div>
            </div>
            <div className="card" style={{ padding: '14px 16px' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>单题均耗</div>
              <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.03em', marginTop: 4 }}>
                {summary.avgSecPerQuestion}s
              </div>
            </div>
            <div className="card" style={{ padding: '14px 16px' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>累计专注</div>
              <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.03em', marginTop: 4 }}>
                {summary.totalFocusMinutes}m
              </div>
            </div>
          </div>

          <div className="tablet-2col">
          <div className="card" style={{ padding: 16 }}>
            <SegmentedControl
              value={chartTab}
              onChange={setChartTab}
              style={{ marginBottom: 14 }}
              options={[
                { id: 'weekly', label: '本周变化' },
                { id: 'trend', label: '7日趋势' },
                { id: 'heatmap', label: '28日热力' },
              ]}
            />
            {chartTab === 'weekly' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 13.5, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <TrendingUp size={15} color="var(--accent)" /> 近 7 天真实记录（不估算分数）
                  </span>
                  <span className="tabular" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    学习 {weeklyGrowth.activeDays} 天
                  </span>
                </div>

                <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                  <div className="surface-pill" style={{ padding: '10px 12px', borderRadius: 18 }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>速算/专项（客观题）</div>
                    <div style={{ fontSize: 16, fontWeight: 800, marginTop: 3 }}>
                      {weeklyGrowth.speedQuestions > 0 ? `${weeklyGrowth.speedQuestions} 题` : '本周未练'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {weeklyGrowth.speedObjectiveAcc !== null
                        ? `客观正确率 ${weeklyGrowth.speedObjectiveAcc}%`
                        : '按需开启 3-5 分钟热身'}
                    </div>
                  </div>

                  <div className="surface-pill" style={{ padding: '10px 12px', borderRadius: 18 }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>成语积累（辨析与自评分开）</div>
                    <div style={{ fontSize: 16, fontWeight: 800, marginTop: 3 }}>
                      {weeklyGrowth.idiomQuizReviewed + weeklyGrowth.idiomCardSelfRated > 0
                        ? `${weeklyGrowth.idiomQuizReviewed} 测 · ${weeklyGrowth.idiomCardSelfRated} 卡`
                        : '本周未练'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                      辨析测验与翻转自评独立统计
                    </div>
                  </div>

                  <div className="surface-pill" style={{ padding: '10px 12px', borderRadius: 18 }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>政治理论精选</div>
                    <div style={{ fontSize: 16, fontWeight: 800, marginTop: 3 }}>
                      {weeklyGrowth.theoryReadThisWeek > 0 ? `已读 ${weeklyGrowth.theoryReadThisWeek} 篇` : '本周未读'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                      收藏回顾 {weeklyGrowth.theorySavedTotal} 篇
                    </div>
                  </div>

                  <div className="surface-pill" style={{ padding: '10px 12px', borderRadius: 18 }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>专注计时</div>
                    <div style={{ fontSize: 16, fontWeight: 800, marginTop: 3 }}>
                      {weeklyGrowth.focusMinutesThisWeek > 0 ? `${weeklyGrowth.focusMinutesThisWeek} 分钟` : '本周未记'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                      支持切页不中断与纸笔学习
                    </div>
                  </div>
                </div>

                {/* Strictly Comparable Same-Spec Speed Deltas */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    同规格耗时与正确率变化
                  </div>
                  {weeklyGrowth.comparableDeltas.length === 0 ? (
                    <div
                      style={{
                        fontSize: 12,
                        color: 'var(--text-muted)',
                        background: 'var(--surface)',
                        padding: '10px 12px',
                        borderRadius: 14,
                        lineHeight: 1.5,
                      }}
                    >
                      同一速算专项在相同题量、难度与容差条件下完成 2 轮以上后，这里会展示真实前后对比，不混比不同规格数据。
                    </div>
                  ) : (
                    weeklyGrowth.comparableDeltas.map((d, idx) => (
                      <div
                        key={`${d.label}-${idx}`}
                        className="surface-pill tabular"
                        style={{
                          padding: '9px 12px',
                          borderRadius: 14,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 12.5,
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700 }}>{d.label}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{d.specText}</div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div
                            style={{
                              fontWeight: 700,
                              color: d.savedSec > 0.2 ? 'var(--good)' : d.savedSec < -0.2 ? 'var(--bad)' : 'var(--text)',
                            }}
                          >
                            {d.savedSec > 0.2
                              ? `快了 ${d.savedSec}s`
                              : d.savedSec < -0.2
                                ? `慢了 ${Math.abs(d.savedSec)}s`
                                : '速度持平'}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            {d.prevAcc}% → {d.latestAcc}%
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {weeklyGrowth.highlights.length > 0 ? (
                  <div
                    style={{
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                      background: 'var(--accent-soft)',
                      padding: '9px 12px',
                      borderRadius: 14,
                      lineHeight: 1.5,
                    }}
                  >
                    {weeklyGrowth.highlights.map((h, i) => (
                      <div key={i}>· {h}</div>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
            {chartTab === 'trend' && <TrendChart points={trends} />}
            {chartTab === 'heatmap' && <Heatmap28 cells={heatmapCells} theme={preferences.theme} />}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          {/* 专项薄弱度排行 with visual accuracy bar */}
          <div className="card" style={{ padding: 16 }}>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 10 }}>专项薄弱度排行</div>
            {weakness.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center', padding: '14px 0' }}>
                完成练习后自动按正确率与耗时排序薄弱专项
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }} className="tabular">
                {weakness.slice(0, 8).map((w) => {
                  const barColor =
                    w.accuracy < 65 ? 'var(--bad)' : w.accuracy >= 85 ? 'var(--good)' : 'var(--accent)';
                  return (
                    <div
                      key={w.subType}
                      className="surface-pill"
                      style={{
                        padding: '10px 13px',
                        borderRadius: 18,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                        <span style={{ fontWeight: 600 }}>{w.label}</span>
                        <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                          <strong style={{ color: barColor }}>{w.accuracy}%</strong> · 均{w.avgSec}s · {w.attempts}题
                        </span>
                      </div>
                      <div style={{ height: 4, borderRadius: 999, background: 'var(--surface-alt)', overflow: 'hidden' }}>
                        <div
                          style={{
                            height: '100%',
                            width: `${Math.max(4, w.accuracy)}%`,
                            borderRadius: 999,
                            background: barColor,
                            transition: 'width 0.35s ease',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 模考成绩追踪 (Real 考公人 Mock Score Log) */}
          <div className="card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>套卷模考成绩</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 1 }}>
                  追踪国省考真题 / 机构模考提分轨迹
                </div>
              </div>
              <button
                type="button"
                className="btn btn-soft btn-pill"
                style={{ padding: '6px 12px', fontSize: 12.5 }}
                onClick={() => setMockSheetOpen(true)}
              >
                <Plus size={14} /> 记模考
              </button>
            </div>
            {(payload.mockExams ?? []).length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', textAlign: 'center', padding: '14px 0' }}>
                点击右上角「记模考」，记录每次模考总分与资料/判断/言语正确率
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} className="tabular">
                {(payload.mockExams ?? []).slice(0, 10).map((m) => (
                  <div
                    key={m.id}
                    className="surface-pill"
                    style={{
                      padding: '11px 13px',
                      borderRadius: 18,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {m.title}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                        {new Date(m.timestamp).toLocaleDateString()}
                        {m.dataAcc ? ` · 资料${m.dataAcc}%` : ''}
                        {m.logicAcc ? ` · 判断${m.logicAcc}%` : ''}
                        {m.verbalAcc ? ` · 言语${m.verbalAcc}%` : ''}
                      </div>
                      {m.note ? (
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                          {m.note}
                        </div>
                      ) : null}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                      <span
                        style={{
                          fontSize: 16,
                          fontWeight: 800,
                          color: m.totalScore >= 75 ? 'var(--good)' : 'var(--accent)',
                        }}
                      >
                        {m.totalScore}
                      </span>
                      <button
                        type="button"
                        className="btn btn-icon"
                        style={{ width: 26, height: 26, color: 'var(--text-muted)' }}
                        onClick={() => onDeleteMockExam(m.id)}
                        title="删除记录"
                      >
                        <Trash2 size={12.5} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          </div>
          </div>
        </>
      )}

      {/* ===================== 2. 分类错题本 (Unified Filter Card) ===================== */}
      {section === 'mistakes' && (
        <>
          <div className="card" style={{ padding: 13, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="pill-scroll tabular">
              {CATEGORY_META.filter((c) => c.id !== 'cognitive').map((c) => {
                const cnt = activeCountByCat[c.id] || 0;
                const active = mistakeCat === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`chip ${active ? 'active' : ''}`}
                    style={{ padding: '6px 12px', fontSize: 12.5 }}
                    onClick={() => {
                      setMistakeCat(c.id);
                      setMistakeSubType('all');
                    }}
                  >
                    {c.label}
                    {cnt > 0 ? ` (${cnt})` : ''}
                  </button>
                );
              })}
            </div>

            {subTypeOptions.length > 0 ? (
              <div className="pill-scroll tabular" style={{ marginTop: -2 }}>
                <button
                  type="button"
                  className={`chip ${mistakeSubType === 'all' ? 'active' : ''}`}
                  style={{ padding: '5px 10px', fontSize: 11.5 }}
                  onClick={() => setMistakeSubType('all')}
                >
                  全部题型 ({catScopedMistakes.length})
                </button>
                {subTypeOptions.map((st) => (
                  <button
                    key={st.subType}
                    type="button"
                    className={`chip ${mistakeSubType === st.subType ? 'active' : ''}`}
                    style={{ padding: '5px 10px', fontSize: 11.5 }}
                    onClick={() => setMistakeSubType(st.subType)}
                  >
                    {st.label} ({st.count})
                  </button>
                ))}
              </div>
            ) : null}

            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <SegmentedControl
                value={mistakeStatus}
                onChange={(s) => {
                  setMistakeStatus(s);
                  setMistakeSubType('all');
                }}
                style={{ flex: 1 }}
                options={[
                  { id: 'active', label: '未掌握' },
                  { id: 'mastered', label: '已掌握' },
                  { id: 'all', label: '全部' },
                ]}
              />
              {masteredCount > 0 ? (
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '8px 10px', fontSize: 12, color: 'var(--bad)', borderRadius: 14, boxShadow: 'none' }}
                  onClick={onClearMastered}
                >
                  清已掌握
                </button>
              ) : null}
            </div>

            {retryableInFilter.length > 0 ? (
              <button
                type="button"
                className="btn btn-primary btn-pill"
                style={{ padding: '11px 16px', fontSize: 13.5 }}
                onClick={startFilteredRetry}
              >
                <Play size={13.5} /> 重练当前分类错题（{retryableInFilter.length} 题）
              </button>
            ) : null}
          </div>

          {/* Categorized Mistake List */}
          <div className="card" style={{ padding: 14 }}>
            {filteredMistakes.length === 0 ? (
              <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-muted)', padding: '26px 0' }}>
                当前分类下暂无错题记录
              </div>
            ) : (
              <div className="tablet-2col" style={{ gap: 10 }}>
                {filteredMistakes.slice(0, 60).map((m) => (
                  <div key={m.id} className="surface-pill" style={{ padding: 14, borderRadius: 18 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span
                          style={{
                            fontSize: 10.5,
                            fontWeight: 700,
                            color: '#ffffff',
                            background: getCategoryColor(m.category),
                            padding: '2px 7px',
                            borderRadius: 6,
                          }}
                        >
                          {getCategoryLabel(m.category)}
                        </span>
                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                          {m.subTypeLabel}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <button
                          type="button"
                          className={`chip ${m.mastered ? 'active' : ''}`}
                          style={{ padding: '4px 10px', fontSize: 11 }}
                          onClick={() => onToggleMastered(m.id)}
                        >
                          <Check size={11} style={{ marginRight: 2, verticalAlign: '-1px' }} />
                          {m.mastered ? '已掌握' : '掌握'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-icon"
                          style={{ width: 26, height: 26, color: 'var(--text-muted)' }}
                          onClick={() => onDeleteMistake(m.id)}
                          title="删除此错题"
                        >
                          <Trash2 size={12.5} />
                        </button>
                      </div>
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 700, marginTop: 8 }}>{m.prompt}</div>
                    <div className="tabular" style={{ fontSize: 12.5, marginTop: 5 }}>
                      <span style={{ color: 'var(--bad)' }}>错填：{m.userAnswer}</span>
                      {' ｜ '}
                      <span style={{ color: 'var(--good)', fontWeight: 700 }}>正解：{m.expectedAnswer}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.5 }}>
                      {m.explanation}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* ===================== 3. 练习历史时间轴 ===================== */}
      {section === 'history' && (
        <>
          <div className="pill-scroll">
            {CATEGORY_META.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`chip ${historyCat === c.id ? 'active' : ''}`}
                style={{ padding: '7px 13px', fontSize: 12.5 }}
                onClick={() => setHistoryCat(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>

          {groupedHistory.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '32px 16px', fontSize: 13, color: 'var(--text-muted)' }}>
              暂无练习历史，完成任意一组练习或思维训练后将按日期归档记录
            </div>
          ) : (
            groupedHistory.map((group) => (
              <div key={group.dayLabel} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="section-label" style={{ marginBottom: 0 }}>
                  {group.dayLabel}（{group.entries.length} 次）
                </div>
                <div className="card tablet-2col" style={{ padding: 12, gap: 8 }}>
                  {group.entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="surface-pill tabular"
                      style={{
                        padding: '11px 13px',
                        borderRadius: 18,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                        <span
                          className="settings-icon"
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            background: getCategoryColor(entry.category),
                          }}
                        >
                          {renderCategoryIcon(entry.category)}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {entry.title}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                            {entry.subtitle}
                          </div>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontSize: 16, fontWeight: 800, color: entry.primaryColor }}>
                          {entry.primaryMetric}
                        </div>
                        {entry.badge ? (
                          <div
                            style={{
                              fontSize: 10.5,
                              fontWeight: 600,
                              color: 'var(--text-secondary)',
                              marginTop: 1,
                            }}
                          >
                            {entry.badge}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </>
      )}

      {/* Mock Exam Entry iOS Bottom Sheet */}
      {mockSheetOpen ? (
        <div className="modal-backdrop" onClick={() => setMockSheetOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <span style={{ fontSize: 16, fontWeight: 700 }}>记录一次套卷模考</span>
              <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={() => setMockSheetOpen(false)}>
                <X size={15} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input
                className="input-field"
                placeholder="套卷名称（如：2026安徽省考行测真题）"
                value={mockTitle}
                onChange={(e) => setMockTitle(e.target.value)}
              />
              <input
                type="number"
                step="0.5"
                className="input-field tabular"
                placeholder="总分（如：76.5）"
                value={mockScore}
                onChange={(e) => setMockScore(e.target.value)}
              />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                <input
                  type="number"
                  className="input-field tabular"
                  placeholder="资料 %"
                  value={mockDataAcc}
                  onChange={(e) => setMockDataAcc(e.target.value)}
                />
                <input
                  type="number"
                  className="input-field tabular"
                  placeholder="判断 %"
                  value={mockLogicAcc}
                  onChange={(e) => setMockLogicAcc(e.target.value)}
                />
                <input
                  type="number"
                  className="input-field tabular"
                  placeholder="言语 %"
                  value={mockVerbalAcc}
                  onChange={(e) => setMockVerbalAcc(e.target.value)}
                />
              </div>
              <input
                className="input-field"
                placeholder="复盘一句话（如：图推超时4分钟，资料95%）"
                value={mockNote}
                onChange={(e) => setMockNote(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-primary btn-pill"
                style={{ padding: 13, marginTop: 4 }}
                onClick={saveMockExam}
              >
                保存模考记录
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
