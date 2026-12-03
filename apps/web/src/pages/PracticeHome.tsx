import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  ChevronRight,
  Clock3,
  Compass,
  FileText,
  Flame,
  History,
  Moon,
  PenTool,
  Sun,
  Target,
  X,
  Zap,
} from 'lucide-react';
import {
  ANHUI_CASE_MATERIALS,
  AnhuiPaperId,
  BasicCalcType,
  CognitiveGameId,
  DataAnalysisType,
  FocusSession,
  IdiomEntry,
  IdiomMemoryState,
  LastActivityHint,
  MistakeItem,
  OFFICIAL_DOC_FORMATS,
  POLITICAL_THEORY_CARDS,
  PracticeRecord,
  SHENLUN_COUNTERMEASURES,
  StudyQueueScope,
  ThemeMode,
  TheoryMemoryState,
  computeIdiomSummary,
  computeTheorySummary,
  pickTodayTheoryCard,
} from '@xingce/core';
import { CupertinoDatePicker } from '../components/CupertinoDatePicker';
import { computeDaysUntil, getUpcomingExamPresets } from '../utils/examPresets';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { ShenlunTab } from './ShenlunPage';

export type PracticeRoute =
  | { view: 'home' }
  | { view: 'basic_calc'; initialType?: BasicCalcType; initialCount?: number; autoStart?: boolean }
  | { view: 'data_analysis'; initialType?: DataAnalysisType; initialCount?: number; autoStart?: boolean }
  | { view: 'one_table' }
  | { view: 'cognitive'; initialGameId?: CognitiveGameId }
  | { view: 'number_series' }
  | { view: 'warmup' }
  | { view: 'idioms'; initialMode?: 'hub' | 'quiz' | 'cards' | 'context'; initialRoundSize?: number; initialScope?: StudyQueueScope }
  | { view: 'theory'; initialCardId?: string }
  | { view: 'shenlun'; initialTab?: ShenlunTab; initialPaper?: AnhuiPaperId };

interface PracticeHomeProps {
  theme: ThemeMode;
  targetExamName?: string;
  targetExamDate?: string;
  dailyMinutesBudget?: 3 | 5 | 10;
  lastActivity?: LastActivityHint;
  liveFocusBadge?: string | null;
  records: PracticeRecord[];
  mistakes: MistakeItem[];
  focusSessions: FocusSession[];
  idiomProgress?: Record<string, IdiomMemoryState>;
  customIdioms?: IdiomEntry[];
  idiomXp?: number;
  idiomBestStreak?: number;
  theoryProgress?: Record<string, TheoryMemoryState>;
  shenlunMasteredCount?: number;
  shenlunSavedCount?: number;
  onChangeMinutesBudget: (mins: 3 | 5 | 10) => void;
  onUpdateExamTarget: (name: string, date: string) => void;
  onToggleTheme: () => void;
  onOpenCheatsheet: () => void;
  onOpenScratchpad: () => void;
  onJumpFocus: () => void;
  onJumpMistakes: () => void;
  onNavigate: (route: PracticeRoute) => void;
}

const QUICK_FRACTIONS: { frac: string; pct: string }[] = [
  { frac: '1/6', pct: '16.7%' },
  { frac: '1/7', pct: '14.3%' },
  { frac: '1/8', pct: '12.5%' },
  { frac: '1/9', pct: '11.1%' },
  { frac: '1/11', pct: '9.1%' },
  { frac: '1/12', pct: '8.3%' },
  { frac: '1/13', pct: '7.7%' },
  { frac: '1/14', pct: '7.1%' },
];

const QUICK_DIRECT_DRILLS: { label: string; tag: string; route: PracticeRoute }[] = [
  { label: '三位数加减', tag: '速算', route: { view: 'basic_calc', initialType: 'three_add_sub', autoStart: true } },
  { label: '三位数除两位', tag: '直除', route: { view: 'basic_calc', initialType: 'three_div_two', autoStart: true } },
  { label: '两位数乘两位', tag: '速算', route: { view: 'basic_calc', initialType: 'two_mul_two', autoStart: true } },
  { label: '估算增长量', tag: '资料', route: { view: 'data_analysis', initialType: 'growth_amount', autoStart: true } },
  { label: '计算基期', tag: '资料', route: { view: 'data_analysis', initialType: 'base_period', autoStart: true } },
  { label: '混合增长率', tag: '资料', route: { view: 'data_analysis', initialType: 'mix_growth', autoStart: true } },
];

const QUICK_COGNITIVE: { id: CognitiveGameId; label: string }[] = [
  { id: 'schulte', label: '舒尔特方格' },
  { id: 'rolling_schulte', label: '滚动舒尔特' },
  { id: 'sudoku', label: '数独' },
  { id: 'calc_24', label: '24点' },
  { id: 'flash_math', label: '闪电心算' },
  { id: 'shape_rotate', label: '图形旋转' },
];

export const PracticeHome: React.FC<PracticeHomeProps> = ({
  theme,
  targetExamName,
  targetExamDate,
  dailyMinutesBudget = 5,
  lastActivity,
  liveFocusBadge,
  records,
  mistakes,
  focusSessions,
  idiomProgress,
  customIdioms = [],
  idiomXp = 0,
  idiomBestStreak = 0,
  theoryProgress,
  shenlunMasteredCount = 0,
  shenlunSavedCount = 0,
  onChangeMinutesBudget,
  onUpdateExamTarget,
  onToggleTheme,
  onOpenCheatsheet,
  onOpenScratchpad,
  onJumpFocus,
  onJumpMistakes,
  onNavigate,
}) => {
  const [countdownSheetOpen, setCountdownSheetOpen] = useState(false);
  const [draftName, setDraftName] = useState(targetExamName ?? '');
  const [draftDate, setDraftDate] = useState(targetExamDate ?? '');

  const examPresets = useMemo(() => getUpcomingExamPresets(), []);
  const idiomStats = useMemo(
    () => computeIdiomSummary(idiomProgress, idiomXp, idiomBestStreak, Date.now(), customIdioms),
    [idiomProgress, idiomXp, idiomBestStreak, customIdioms]
  );
  const theoryStats = useMemo(
    () => computeTheorySummary(theoryProgress, POLITICAL_THEORY_CARDS),
    [theoryProgress]
  );
  const todayTheory = useMemo(
    () => pickTodayTheoryCard(theoryProgress, POLITICAL_THEORY_CARDS),
    [theoryProgress]
  );

  const budgetTasks = useMemo(() => {
    const idiomReason =
      idiomStats.dueCount > 0
        ? `优先复习 ${idiomStats.dueCount} 个到期词`
        : customIdioms.length > 0
          ? `含你的 ${customIdioms.length} 条个人词条`
          : '先记少量高频易混词';
    const theoryTitle = todayTheory ? todayTheory.card.title : '新质生产力与核心标志';
    const theoryReason =
      todayTheory?.mode === 'review'
        ? '今日优先温故 1 篇，约 3 分钟'
        : '有出处原文 + 区别 + 1-2 道理解小测';

    if (dailyMinutesBudget === 3) {
      return [
        {
          title: '成语速记 · 5词',
          reason: idiomReason,
          badge: '3分钟',
          action: () => onNavigate({ view: 'idioms', initialMode: 'cards', initialRoundSize: 5 }),
        },
        {
          title: '政治理论 · 读1篇',
          reason: theoryTitle,
          badge: '精选',
          action: () => onNavigate({ view: 'theory', initialCardId: todayTheory?.card.id }),
        },
        {
          title: '速算开手 · 10题',
          reason: '正式刷题前找回三位数加减手感',
          badge: '热身',
          action: () => onNavigate({ view: 'basic_calc', initialType: 'three_add_sub', initialCount: 10, autoStart: true }),
        },
      ];
    }
    if (dailyMinutesBudget === 10) {
      return [
        {
          title: '一表通算 · 13项',
          reason: '基期、增长量、比重与混合增速一次打通',
          badge: '核心',
          action: () => onNavigate({ view: 'one_table' }),
        },
        {
          title: '成语辨析 · 15词',
          reason: `${idiomReason}，错词本轮回炉`,
          badge: '记忆',
          action: () => onNavigate({ view: 'idioms', initialMode: 'quiz', initialRoundSize: 15 }),
        },
        {
          title: '政治理论 + 专注',
          reason: theoryReason,
          badge: '积累',
          action: () => onNavigate({ view: 'theory', initialCardId: todayTheory?.card.id }),
        },
      ];
    }
    return [
      {
        title: '真题语境填空 · 10题',
        reason: '逻辑填空单/双空考场陷阱演练',
        badge: '5分钟',
        action: () => onNavigate({ view: 'idioms', initialMode: 'context', initialRoundSize: 10 }),
      },
      {
        title: '资料速算 · 10题',
        reason: '增长量与百化分估算热身',
        badge: '速算',
        action: () => onNavigate({ view: 'data_analysis', initialType: 'growth_amount', initialCount: 10, autoStart: true }),
      },
      {
        title: '政治理论 · 1篇精选',
        reason: theoryTitle,
        badge: '理论',
        action: () => onNavigate({ view: 'theory', initialCardId: todayTheory?.card.id }),
      },
    ];
  }, [dailyMinutesBudget, idiomStats.dueCount, customIdioms.length, todayTheory, onNavigate]);

  const resumeLastActivity = () => {
    if (!lastActivity) return;
    if (lastActivity.view === 'theory') {
      onNavigate({ view: 'theory', initialCardId: lastActivity.subType });
      return;
    }
    if (lastActivity.view === 'idioms') {
      onNavigate({ view: 'idioms', initialMode: 'hub' });
      return;
    }
    if (lastActivity.view === 'basic_calc') {
      onNavigate({
        view: 'basic_calc',
        initialType: lastActivity.subType as BasicCalcType | undefined,
      });
      return;
    }
    if (lastActivity.view === 'data_analysis') {
      onNavigate({
        view: 'data_analysis',
        initialType: lastActivity.subType as DataAnalysisType | undefined,
      });
      return;
    }
    if (lastActivity.view === 'one_table') {
      onNavigate({ view: 'one_table' });
      return;
    }
    if (lastActivity.view === 'shenlun') {
      onNavigate({ view: 'shenlun' });
      return;
    }
    if (lastActivity.view === 'number_series') {
      onNavigate({ view: 'number_series' });
      return;
    }
    if (lastActivity.view === 'cognitive') {
      onNavigate({ view: 'cognitive' });
      return;
    }
    onNavigate({ view: 'warmup' });
  };

  const todayStats = useMemo(() => {
    const now = new Date();
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    let totalQ = 0;
    let correctQ = 0;
    for (const r of records) {
      if (r.timestamp >= dayStart) {
        totalQ += r.totalCount;
        correctQ += r.correctCount;
      }
    }
    let focusSec = 0;
    for (const f of focusSessions) {
      if (f.timestamp >= dayStart) focusSec += f.actualSeconds;
    }
    const pendingMistakes = mistakes.filter((m) => !m.mastered).length;
    return {
      totalQ,
      acc: totalQ > 0 ? Math.round((correctQ / totalQ) * 100) : null,
      focusMins: Math.round(focusSec / 60),
      pendingMistakes,
    };
  }, [records, mistakes, focusSessions]);

  useEffect(() => {
    if (!countdownSheetOpen) return;
    return registerBackHandler(() => {
      setCountdownSheetOpen(false);
      return true;
    });
  }, [countdownSheetOpen]);

  const openCountdownSheet = () => {
    triggerHaptic('light');
    setDraftName(targetExamName ?? '');
    setDraftDate(targetExamDate ?? '');
    setCountdownSheetOpen(true);
  };

  const { dateEyebrow, countdownBadge } = useMemo(() => {
    const now = new Date();
    const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    const base = `${now.getMonth() + 1}月${now.getDate()}日 · ${weekdays[now.getDay()]}`;
    const days = computeDaysUntil(targetExamDate, now);
    if (days === null || days < 0) return { dateEyebrow: base, countdownBadge: null };
    const name = targetExamName?.trim() || '目标考试';
    const matchedPreset = examPresets.find(
      (p) => p.name === name && p.date === targetExamDate && p.isEstimated
    );
    const estSuffix = matchedPreset ? '(预计)' : '';
    return {
      dateEyebrow: base,
      countdownBadge: days === 0 ? `${name}${estSuffix} · 今日开考` : `距${name}${estSuffix} ${days} 天`,
    };
  }, [targetExamName, targetExamDate, examPresets]);

  return (
    <div className="app-shell">
      {/* Header: Phone shows Date + 小岸 title + utility pills; Tablet shows clean single-line Date + Countdown (no duplicate 小岸 title!) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '2px 2px 2px' }}>
        <div
          className="top-bar-eyebrow tablet-date-strip tabular"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 0,
            whiteSpace: 'nowrap',
          }}
        >
          <span>{dateEyebrow}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, justifyContent: 'flex-end' }}>
            {liveFocusBadge ? (
              <button
                type="button"
                onClick={onJumpFocus}
                className="tabular"
                style={{
                  border: 'none',
                  background: 'rgba(52, 199, 89, 0.15)',
                  color: 'var(--good)',
                  fontWeight: 700,
                  fontSize: 11.5,
                  padding: '3.5px 9px',
                  borderRadius: 999,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  flexShrink: 0,
                }}
                title="专注计时运行中，点击回到计时页"
              >
                <Clock3 size={11.5} /> {liveFocusBadge}
              </button>
            ) : null}
            <button
              type="button"
              onClick={openCountdownSheet}
              style={{
                border: 'none',
                color: countdownBadge ? 'var(--accent)' : 'var(--text-secondary)',
                background: countdownBadge ? 'var(--accent-soft)' : 'var(--surface)',
                fontWeight: 700,
                fontSize: 11.5,
                padding: '3.5px 10px',
                borderRadius: 999,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: '100%',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4.5,
              }}
              title="点击设置目标考试倒计时"
            >
              <Calendar size={11.5} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {countdownBadge ?? '设考期倒计时'}
              </span>
            </button>
          </div>
        </div>
        <div
          className="top-bar phone-only-header"
          style={{ padding: 0, minHeight: 40, alignItems: 'center' }}
        >
          <h1 className="top-bar-title">小岸</h1>
          <div className="phone-only-tools">
          <div className="header-pill-group">
            <button
              type="button"
              className="header-pill-btn"
              onClick={onOpenScratchpad}
              title="手写草稿板"
              aria-label="手写草稿板"
            >
              <PenTool size={16} strokeWidth={2} />
            </button>
            <button
              type="button"
              className="header-pill-btn"
              onClick={onOpenCheatsheet}
              title="公式、闪卡与避坑速查"
              aria-label="公式、闪卡与避坑速查"
            >
              <BookOpen size={16} strokeWidth={2} />
            </button>
          </div>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onToggleTheme}
            title="切换亮白/纯黑主题"
            aria-label="切换亮白/纯黑主题"
          >
            {theme === 'dark' ? <Sun size={16.5} strokeWidth={2} /> : <Moon size={16.5} strokeWidth={2} />}
          </button>
          </div>
        </div>
      </div>

      {/* Calm Daily Time-Budget Card (3 / 5 / 10 min) + 1-Tap Resume (Zero Task Debt) */}
      <div className="card" style={{ padding: '14px 16px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 14.5, fontWeight: 700, letterSpacing: '-0.02em' }}>
              今天有几分钟？
            </span>
            <div className="tabular" style={{ display: 'inline-flex', gap: 5 }}>
              {([3, 5, 10] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`chip ${dailyMinutesBudget === m ? 'active' : ''}`}
                  style={{ padding: '3.5px 10px', fontSize: 11.5 }}
                  onClick={() => {
                    triggerHaptic('light');
                    onChangeMinutesBudget(m);
                  }}
                >
                  {m}分钟
                </button>
              ))}
            </div>
          </div>
          {lastActivity ? (
            <button
              type="button"
              className="chip"
              style={{
                padding: '4px 10px',
                fontSize: 11.5,
                color: 'var(--accent)',
                background: 'var(--accent-soft)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
              onClick={resumeLastActivity}
            >
              <History size={12} /> 接着练：{lastActivity.label}
            </button>
          ) : null}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 8,
          }}
        >
          {budgetTasks.map((task) => (
            <button
              key={task.title}
              type="button"
              className="tile-btn"
              onClick={task.action}
              style={{
                flexDirection: 'column',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                padding: '10px 12px',
                minHeight: 62,
                gap: 4,
                textAlign: 'left',
              }}
            >
              <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text)' }}>{task.title}</span>
                <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--accent)', flexShrink: 0 }}>
                  {task.badge}
                </span>
              </div>
              <span
                style={{
                  fontSize: 11.5,
                  color: 'var(--text-muted)',
                  lineHeight: 1.38,
                  display: '-webkit-box',
                  WebkitLineClamp: 1,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {task.reason}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Bento Grid: 1-col on Phone, Balanced 2-col iPad Today Bento on Tablet (>=900px) */}
      <div className="tablet-home-grid">
        <div className="tablet-home-col">
      {/* Hero Bento Card: 资料分析专项 */}
      <div className="card card-blue" style={{ padding: 20, position: 'relative', overflow: 'hidden' }}>
        <svg
          width="94"
          height="82"
          viewBox="0 0 94 82"
          fill="none"
          style={{
            position: 'absolute',
            top: 14,
            right: 14,
            opacity: theme === 'dark' ? 0.2 : 0.13,
            pointerEvents: 'none',
          }}
        >
          <rect x="8" y="42" width="18" height="34" rx="6" fill="#007AFF" />
          <rect x="36" y="24" width="18" height="52" rx="6" fill="#007AFF" />
          <rect x="64" y="8" width="18" height="68" rx="6" fill="#007AFF" />
        </svg>

        <div style={{ position: 'relative', zIndex: 1 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 11.5,
              fontWeight: 600,
              color: 'var(--accent)',
              background: 'var(--surface-elevated)',
              padding: '4px 10px',
              borderRadius: 999,
              boxShadow: 'var(--shadow-elevated)',
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: 'var(--accent)',
              }}
            />
            核心提分模块
          </div>

          <div
            style={{
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: '-0.028em',
              marginTop: 12,
              color: 'var(--text)',
            }}
          >
            资料分析专项
          </div>
          <div
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
              marginTop: 4,
              lineHeight: 1.45,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            一表通算 13 项指标 · 填空与四选一双模
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 10,
              marginTop: 18,
            }}
          >
            <button
              type="button"
              className="btn"
              style={{
                flexDirection: 'column',
                alignItems: 'flex-start',
                padding: '13px 14px',
                borderRadius: 20,
                gap: 4,
              }}
              onClick={() => onNavigate({ view: 'one_table' })}
            >
              <div
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent)' }}>一表通算</span>
                <ArrowUpRight size={15} color="var(--accent)" />
              </div>
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 500 }}>
                随机 / 自定义验算
              </span>
            </button>

            <button
              type="button"
              className="btn"
              style={{
                flexDirection: 'column',
                alignItems: 'flex-start',
                padding: '13px 14px',
                borderRadius: 20,
                gap: 4,
              }}
              onClick={() => onNavigate({ view: 'data_analysis' })}
            >
              <div
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontSize: 15, fontWeight: 700 }}>专项训练</span>
                <ArrowUpRight size={15} color="var(--text-muted)" />
              </div>
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 500 }}>
                13 专项 · 支持四选一
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* 2-Column Cupertino Bento Tiles */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div
          className="card card-interactive"
          onClick={() => onNavigate({ view: 'basic_calc' })}
          style={{
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: 154,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 14,
                background: 'linear-gradient(160deg, #1E90FF 0%, #007AFF 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 6px 14px -4px rgba(0, 122, 255, 0.36), inset 0 1px 0 rgba(255,255,255,0.28)',
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
                <path d="M5 8h6M8 5v6M14 8h5M5.5 18.5l5-5M10.5 18.5l-5-5M14 16h5" />
                <circle cx="16.5" cy="13.2" r="0.95" fill="currentColor" stroke="none" />
                <circle cx="16.5" cy="18.8" r="0.95" fill="currentColor" stroke="none" />
              </svg>
            </div>
            <ChevronRight size={17} color="var(--text-muted)" />
          </div>
          <div>
            <div style={{ fontSize: 16.5, fontWeight: 700, letterSpacing: '-0.02em' }}>
              基础计算
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              18 项速算与自定义幂运算
            </div>
          </div>
        </div>

        <div
          className="card card-interactive"
          onClick={() => onNavigate({ view: 'number_series' })}
          style={{
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: 154,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 14,
                background:
                  theme === 'dark'
                    ? 'linear-gradient(160deg, #ffffff 0%, #e5e5ea 100%)'
                    : 'linear-gradient(160deg, #2c2c2e 0%, #111318 100%)',
                color: theme === 'dark' ? '#000000' : '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow:
                  theme === 'dark'
                    ? '0 4px 12px rgba(255,255,255,0.12)'
                    : '0 6px 14px -4px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.18)',
              }}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="5.5" cy="17.5" r="2.2" fill="currentColor" />
                <circle cx="12" cy="12" r="2.2" fill="currentColor" />
                <circle cx="18.5" cy="6.5" r="2.2" fill="currentColor" />
                <path d="M7.2 16l3.1-2.6M13.7 10.6l3.1-2.6" />
              </svg>
            </div>
            <ChevronRight size={17} color="var(--text-muted)" />
          </div>
          <div>
            <div style={{ fontSize: 16.5, fontWeight: 700, letterSpacing: '-0.02em' }}>
              数字推理
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              多级、幂次与图形 10 类
            </div>
          </div>
        </div>
      </div>

      {/* Logic Fill-in-the-Blank & High-Frequency Idiom Baicizhan Card (Phone & Tablet) */}
      <div
        className="card card-interactive"
        onClick={() => onNavigate({ view: 'idioms', initialMode: 'hub' })}
        style={{ padding: '16px 18px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 11 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 13,
                background: 'var(--accent-soft)',
                color: 'var(--accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 20,
                flexShrink: 0,
              }}
            >
              {idiomStats.rank.badge}
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap' }}>
                <span
                  style={{
                    fontSize: 15.5,
                    fontWeight: 700,
                    letterSpacing: '-0.02em',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  逻辑填空 · 成语
                </span>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    color: 'var(--accent)',
                    background: 'var(--accent-soft)',
                    padding: '1.5px 7px',
                    borderRadius: 999,
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  {idiomStats.rank.title}
                </span>
              </div>
              <div className="tabular" style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                66组 {idiomStats.totalCount} 词 · 已掌握 {idiomStats.masteredCount} · 待复习 {idiomStats.dueCount}
              </div>
            </div>
          </div>
          <ChevronRight size={17} color="var(--text-muted)" />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr 1fr', gap: 7 }} onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ padding: '9.5px 8px', fontSize: 12.5 }}
            onClick={() => onNavigate({ view: 'idioms', initialMode: 'context' })}
          >
            真题语境填空
          </button>
          <button
            type="button"
            className="btn btn-tonal btn-pill"
            style={{ padding: '9.5px 8px', fontSize: 12.5 }}
            onClick={() => onNavigate({ view: 'idioms', initialMode: 'quiz' })}
          >
            词义闯关
          </button>
          <button
            type="button"
            className="btn btn-tonal btn-pill"
            style={{ padding: '9.5px 8px', fontSize: 12.5 }}
            onClick={() => onNavigate({ view: 'idioms', initialMode: 'cards' })}
          >
            记忆卡片
          </button>
        </div>
      </div>

      {/* Tablet-only Left Column Fill: 1-Tap High-Frequency Drill Launcher */}
      <div className="card tablet-only-card" style={{ padding: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Zap size={16} color="var(--accent)" />
            <span style={{ fontSize: 15.5, fontWeight: 700, letterSpacing: '-0.02em' }}>高频专项直达</span>
          </div>
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>一键开刷 10 题</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {QUICK_DIRECT_DRILLS.map((drill) => (
            <button
              key={drill.label}
              type="button"
              className="tile-btn"
              style={{
                padding: '10px 10px',
                minHeight: 52,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                justifyContent: 'center',
                gap: 2,
                textAlign: 'left',
              }}
              onClick={() => onNavigate(drill.route)}
            >
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{drill.label}</span>
              <span style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--accent)' }}>{drill.tag} · 10题</span>
            </button>
          ))}
        </div>
      </div>
        </div>

        <div className="tablet-home-col">
      {/* Tablet-only Right Column Top: Today's Study Cockpit */}
      <div className="card tablet-only-card" style={{ padding: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Target size={16} color="var(--accent)" />
            <span style={{ fontSize: 15.5, fontWeight: 700, letterSpacing: '-0.02em' }}>今日备考脉搏</span>
          </div>
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>本机实时统计</span>
        </div>
        <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          <div style={{ background: 'var(--surface-elevated)', borderRadius: 16, padding: '11px 10px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
            <div style={{ fontSize: 21, fontWeight: 800, color: 'var(--text)' }}>{todayStats.totalQ}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>今日刷题</div>
          </div>
          <div style={{ background: 'var(--surface-elevated)', borderRadius: 16, padding: '11px 10px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
            <div style={{ fontSize: 21, fontWeight: 800, color: todayStats.acc !== null && todayStats.acc >= 80 ? 'var(--good)' : 'var(--accent)' }}>
              {todayStats.acc !== null ? `${todayStats.acc}%` : '--'}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>今日正确率</div>
          </div>
          <div style={{ background: 'var(--surface-elevated)', borderRadius: 16, padding: '11px 10px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
            <div style={{ fontSize: 21, fontWeight: 800, color: 'var(--text)' }}>{todayStats.focusMins}m</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>专注时长</div>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 10 }}>
          <button
            type="button"
            className="btn"
            style={{ padding: '9px 12px', borderRadius: 14, fontSize: 12.5, justifyContent: 'space-between' }}
            onClick={onJumpMistakes}
          >
            <span>错题待攻克</span>
            <span className="tabular" style={{ color: todayStats.pendingMistakes > 0 ? 'var(--bad)' : 'var(--good)', fontWeight: 700 }}>
              {todayStats.pendingMistakes} 题
            </span>
          </button>
          <button
            type="button"
            className="btn"
            style={{ padding: '9px 12px', borderRadius: 14, fontSize: 12.5, justifyContent: 'space-between' }}
            onClick={onJumpFocus}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Clock3 size={13.5} color="var(--accent)" /> 番茄专注
            </span>
            <ChevronRight size={14} color="var(--text-muted)" />
          </button>
        </div>
      </div>

      {/* Political Theory Daily Curated 1-Week Sample Card (Phone & Tablet) */}
      <div
        className="card card-interactive"
        onClick={() => onNavigate({ view: 'theory' })}
        style={{ padding: '16px 18px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 13,
                background: 'linear-gradient(155deg, #0EA5E9 0%, #0284C7 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                boxShadow: '0 6px 14px -4px rgba(14, 165, 233, 0.34)',
              }}
            >
              <Compass size={20} strokeWidth={2.2} />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap' }}>
                <span style={{ fontSize: 15.5, fontWeight: 700, letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>
                  政治理论精选
                </span>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    color: '#0284C7',
                    background: 'rgba(14, 165, 233, 0.14)',
                    padding: '1.5px 7px',
                    borderRadius: 999,
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  两周 14 篇 · 有出处
                </span>
              </div>
              <div
                className="tabular"
                style={{
                  fontSize: 11.5,
                  color: 'var(--text-secondary)',
                  marginTop: 2,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                已读 {theoryStats.readCount}/{theoryStats.totalCount} 篇 · 收藏 {theoryStats.savedCount} · 附区别与回忆小测
              </div>
            </div>
          </div>
          <ChevronRight size={17} color="var(--text-muted)" />
        </div>

        {todayTheory ? (
          <div
            style={{
              fontSize: 12.5,
              color: 'var(--text-secondary)',
              background: 'var(--surface)',
              padding: '8px 11px',
              borderRadius: 13,
              lineHeight: 1.45,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
            onClick={(e) => {
              e.stopPropagation();
              onNavigate({ view: 'theory', initialCardId: todayTheory.card.id });
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              今日推荐：{todayTheory.card.title}
            </span>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)', flexShrink: 0 }}>
              3分钟读完 →
            </span>
          </div>
        ) : null}
      </div>

      {/* Shenlun Study Vault Card (Phone & Tablet): Countermeasures + Formats + Anhui A/B/C */}
      <div
        className="card card-interactive"
        onClick={() => onNavigate({ view: 'shenlun', initialTab: 'countermeasures' })}
        style={{ padding: '16px 18px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 11 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 13,
                background: 'linear-gradient(155deg, #1E90FF 0%, #007AFF 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                boxShadow: '0 6px 14px -4px rgba(0, 122, 255, 0.34)',
              }}
            >
              <FileText size={20} strokeWidth={2.2} />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap' }}>
                <span style={{ fontSize: 15.5, fontWeight: 700, letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>
                  申论提分宝库
                </span>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    color: 'var(--accent)',
                    background: 'var(--accent-soft)',
                    padding: '1.5px 7px',
                    borderRadius: 999,
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  安徽A/B/C
                </span>
              </div>
              <div className="tabular" style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                已背 {shenlunMasteredCount}/{SHENLUN_COUNTERMEASURES.length + OFFICIAL_DOC_FORMATS.length + ANHUI_CASE_MATERIALS.length} · 收藏 {shenlunSavedCount} · 含格式快测
              </div>
            </div>
          </div>
          <ChevronRight size={17} color="var(--text-muted)" />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 7 }} onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="tile-btn"
            style={{ minHeight: 38, padding: '8px 6px', fontSize: 12.5, color: 'var(--accent)' }}
            onClick={() => onNavigate({ view: 'shenlun', initialTab: 'countermeasures' })}
          >
            对策积累
          </button>
          <button
            type="button"
            className="tile-btn"
            style={{ minHeight: 38, padding: '8px 6px', fontSize: 12.5 }}
            onClick={() => onNavigate({ view: 'shenlun', initialTab: 'formats' })}
          >
            公文格式
          </button>
          <button
            type="button"
            className="tile-btn"
            style={{ minHeight: 38, padding: '8px 6px', fontSize: 12.5 }}
            onClick={() => onNavigate({ view: 'shenlun', initialTab: 'anhui', initialPaper: 'A' })}
          >
            安徽三套卷
          </button>
        </div>
      </div>

      {/* Disciplined Pure-White Cognitive Bento (Zero Rainbow Clutter) */}
      <div className="card" style={{ padding: 18 }}>
        <div
          onClick={() => onNavigate({ view: 'cognitive' })}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            cursor: 'pointer',
            marginBottom: 13,
          }}
        >
          <div>
            <div style={{ fontSize: 16.5, fontWeight: 700, letterSpacing: '-0.02em' }}>
              思维能力训练
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
              找数、推理、工作记忆与注意力专项
            </div>
          </div>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1,
              fontSize: 13,
              fontWeight: 600,
              color: 'var(--accent)',
            }}
          >
            全部 10 项 <ChevronRight size={15} />
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {QUICK_COGNITIVE.map((item) => (
            <button
              key={item.id}
              type="button"
              className="tile-btn"
              style={{ minHeight: 40, padding: '9px 6px', fontSize: 12.5 }}
              onClick={() => onNavigate({ view: 'cognitive', initialGameId: item.id })}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sleek 5-Min Daily Mixed Warmup Anchor */}
      <div
        className="card card-interactive"
        onClick={() => onNavigate({ view: 'warmup' })}
        style={{
          padding: '13px 16px',
          borderRadius: 22,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Flame size={19} strokeWidth={2.2} />
          </div>
          <div>
            <div style={{ fontSize: 14.5, fontWeight: 700, letterSpacing: '-0.015em' }}>
              每日 5 分钟综合热身
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 1 }}>
              速算 · 资料公式 · 数推混合 10 题
            </div>
          </div>
        </div>
        <span
          style={{
            background: 'var(--accent)',
            color: '#ffffff',
            fontSize: 12.5,
            fontWeight: 600,
            padding: '6px 14px',
            borderRadius: 999,
            flexShrink: 0,
          }}
        >
          开刷
        </span>
      </div>

      {/* Tablet-only Right Column Bottom: Pocket Fraction Reference Card */}
      <div className="card tablet-only-card" style={{ padding: '16px 18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <span style={{ fontSize: 14.5, fontWeight: 700, letterSpacing: '-0.02em' }}>百化分高频速查</span>
          <button
            type="button"
            onClick={onOpenCheatsheet}
            style={{
              border: 'none',
              background: 'none',
              color: 'var(--accent)',
              fontSize: 12.5,
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            完整公式库 <ChevronRight size={14} />
          </button>
        </div>
        <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 7 }}>
          {QUICK_FRACTIONS.map((item) => (
            <div
              key={item.frac}
              style={{
                background: 'var(--surface-elevated)',
                borderRadius: 12,
                padding: '7px 6px',
                textAlign: 'center',
                boxShadow: 'var(--shadow-elevated)',
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>{item.frac}</div>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)', marginTop: 1 }}>{item.pct}</div>
            </div>
          ))}
        </div>
      </div>
        </div>
      </div>

      {/* Apple Bottom Sheet: Quick Exam Countdown Editor */}
      {countdownSheetOpen ? (
        <div className="modal-backdrop" onClick={() => setCountdownSheetOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div>
                <div style={{ fontSize: 17, fontWeight: 700, letterSpacing: '-0.02em' }}>
                  目标考试倒计时
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 1 }}>
                  常用公考一键预设，可在下方日历微调日期
                </div>
              </div>
              <button
                type="button"
                className="btn btn-icon"
                style={{ width: 32, height: 32 }}
                onClick={() => setCountdownSheetOpen(false)}
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7, marginBottom: 10 }}>
              {examPresets.map((p) => {
                const isSelected = draftName === p.name && draftDate === p.date;
                const d = computeDaysUntil(p.date);
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`tile-btn ${isSelected ? 'active' : ''}`}
                    style={{
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      padding: '7px 10px',
                      minHeight: 44,
                      gap: 2,
                    }}
                    onClick={() => {
                      setDraftName(p.name);
                      setDraftDate(p.date);
                    }}
                  >
                    <span style={{ fontSize: 12.5, fontWeight: 700, whiteSpace: 'nowrap' }}>{p.name}</span>
                    <span
                      className="tabular"
                      style={{
                        fontSize: 10.5,
                        whiteSpace: 'nowrap',
                        opacity: isSelected ? 0.9 : 0.78,
                        color: isSelected ? '#ffffff' : 'var(--text-muted)',
                      }}
                    >
                      {p.isEstimated ? '预计 ' : ''}
                      {p.date} · {d !== null ? `剩 ${d} 天` : p.tag}
                    </span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <input
                className="input-field"
                style={{ flex: 1, padding: '8px 11px', fontSize: 13 }}
                placeholder="目标考试名（如 2027安徽省考）"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
              />
              <span
                className="tabular"
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: draftDate ? 'var(--accent)' : 'var(--text-muted)',
                  background: 'var(--accent-soft)',
                  padding: '8px 10px',
                  borderRadius: 12,
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                {draftDate || '点下方选日'}
              </span>
            </div>

            <div style={{ marginBottom: 11 }}>
              <CupertinoDatePicker value={draftDate} onChange={setDraftDate} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 10 }}>
              <button
                type="button"
                className="btn btn-tonal btn-pill"
                onClick={() => {
                  onUpdateExamTarget('', '');
                  setCountdownSheetOpen(false);
                }}
              >
                暂不显示
              </button>
              <button
                type="button"
                className="btn btn-primary btn-pill"
                disabled={!draftDate}
                onClick={() => {
                  onUpdateExamTarget(draftName.trim() || '目标考试', draftDate);
                  setCountdownSheetOpen(false);
                }}
              >
                保存倒计时
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
