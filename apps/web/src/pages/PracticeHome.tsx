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
  Layers,
  Moon,
  PenTool,
  Plus,
  Sparkles,
  Sun,
  Target,
  X,
  Zap,
} from 'lucide-react';
import {
  AnhuiPaperId,
  BasicCalcType,
  CognitiveGameId,
  CONTENT_STATS,
  DataAnalysisType,
  FocusSession,
  IdiomEntry,
  IdiomMemoryState,
  LastActivityHint,
  LectureTopicProgress,
  MARK_LECTURE_META,
  MistakeItem,
  POLITICAL_THEORY_CARDS,
  PracticeRecord,
  StudyQueueScope,
  ThemeMode,
  TheoryMemoryState,
  computeIdiomSummary,
  computeTheorySummary,
  pickTodayTheoryCard,
  sumRevealedLectureBlanks,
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
  | { view: 'theory'; initialCardId?: string; initialSection?: 'lecture' | 'cards' }
  | { view: 'shenlun'; initialTab?: ShenlunTab; initialPaper?: AnhuiPaperId };

type HomeCategory = 'recommended' | 'quant' | 'verbal' | 'theory' | 'shenlun';

/**
 * 板块正式名（与官网 server/portal/index.html 必须一致，脚本 apps/web/scripts/check-section-names.mjs 会校验）。
 *
 * 用行测真卷的官方板块名。本 App 目前只覆盖逻辑填空 + 成语，不含片段阅读与语句表达，
 * 所以卡片副标题必须写明覆盖范围，避免名字说出去了、内容没跟上。
 */
export const VERBAL_SECTION_NAME = '言语理解与表达';

/**
 * 导航胶囊用的短名。五个分类挤在一行（375px 屏），7 字全名会把整条胶囊撑成横向滚动，
 * 与「一屏直达」的设计目标冲突，所以这里只用于切换器；卡片标题仍用正式名。
 */
export const VERBAL_TAB_LABEL = '言语理解';

const HOME_CATEGORIES: { id: HomeCategory; label: string }[] = [
  { id: 'recommended', label: '推荐' },
  { id: 'quant', label: '行测速算' },
  { id: 'verbal', label: VERBAL_TAB_LABEL },
  { id: 'theory', label: '政治理论' },
  { id: 'shenlun', label: '申论思维' },
];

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
  lectureProgress?: Record<string, LectureTopicProgress>;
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

const ANHUI_CONTEXT_COUNT = CONTENT_STATS.anhuiDrills;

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
  lectureProgress = {},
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
  const [homeCat, setHomeCat] = useState<HomeCategory>('recommended');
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

  const lectureStats = useMemo(() => {
    const vals = Object.values(lectureProgress);
    const mastered = vals.filter((v) => v.mastered).length;
    const revealed = sumRevealedLectureBlanks(lectureProgress);
    return { mastered, revealed };
  }, [lectureProgress]);

  const budgetTasks = useMemo(() => {
    const idiomReason =
      idiomStats.dueCount > 0
        ? `优先复习 ${idiomStats.dueCount} 个到期词`
        : customIdioms.length > 0
          ? `含你的 ${customIdioms.length} 条个人词条`
          : `全库 ${CONTENT_STATS.idiomGroups} 组 ${idiomStats.totalCount} 词`;
    const theoryTitle = todayTheory ? todayTheory.card.title : '新质生产力与核心标志';

    if (dailyMinutesBudget === 3) {
      return [
        {
          title: '马克蓝字填空 · 1 专题',
          reason: `${MARK_LECTURE_META.topicCount} 专题 · 点开即背再点隐藏`,
          badge: '3分钟',
          action: () => onNavigate({ view: 'theory', initialSection: 'lecture' }),
        },
        {
          title: '成语速记 · 5词',
          reason: idiomReason,
          badge: '记忆',
          action: () => onNavigate({ view: 'idioms', initialMode: 'cards', initialRoundSize: 5 }),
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
          title: '逻辑填空 · 15 题',
          reason: `${ANHUI_CONTEXT_COUNT} 道安徽真题 + 选完即看近似词`,
          badge: '真题',
          action: () => onNavigate({ view: 'idioms', initialMode: 'context', initialRoundSize: 15 }),
        },
        {
          title: '马克讲义 + 原文对照卡',
          reason: theoryTitle,
          badge: '理论',
          action: () => onNavigate({ view: 'theory', initialSection: 'lecture' }),
        },
      ];
    }
    return [
      {
        title: '逻辑填空 · 真题语境 10 题',
        reason: `共 ${CONTENT_STATS.logicFillDrills} 题 · 选完展示近似词辨析`,
        badge: '5分钟',
        action: () => onNavigate({ view: 'idioms', initialMode: 'context', initialRoundSize: 10 }),
      },
      {
        title: '马克蓝字填空 · 背考点',
        reason: `已翻 ${lectureStats.revealed}/${MARK_LECTURE_META.totalBlanks} 处考点`,
        badge: '讲义',
        action: () => onNavigate({ view: 'theory', initialSection: 'lecture' }),
      },
      {
        title: '资料速算 · 10题',
        reason: '增长量与百化分估算热身',
        badge: '速算',
        action: () => onNavigate({ view: 'data_analysis', initialType: 'growth_amount', initialCount: 10, autoStart: true }),
      },
    ];
  }, [dailyMinutesBudget, idiomStats.dueCount, idiomStats.totalCount, customIdioms.length, todayTheory, lectureStats.revealed, onNavigate]);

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
      onNavigate({ view: 'basic_calc', initialType: lastActivity.subType as BasicCalcType | undefined });
      return;
    }
    if (lastActivity.view === 'data_analysis') {
      onNavigate({ view: 'data_analysis', initialType: lastActivity.subType as DataAnalysisType | undefined });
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

  const totalShenlunItems =
    CONTENT_STATS.shenlunCountermeasures +
    CONTENT_STATS.officialDocFormats +
    CONTENT_STATS.anhuiCaseMaterials;

  const homeModules = [
    {
      id: 'quant',
      title: '行测速算',
      description: '资料分析 · 速算 · 数字推理',
      meta: '一表通算 · 18项速算',
      icon: <Target size={20} />,
      action: () => setHomeCat('quant'),
    },
    {
      id: 'verbal',
      title: VERBAL_SECTION_NAME,
      description: `逻辑填空 ${CONTENT_STATS.logicFillDrills} 题\n成语 ${CONTENT_STATS.idioms} 词`,
      meta: `${CONTENT_STATS.idiomGroups} 组 · 真题语境`,
      icon: <BookOpen size={20} />,
      action: () => onNavigate({ view: 'idioms', initialMode: 'hub' }),
    },
    {
      id: 'theory',
      title: '政治理论',
      description: `马克讲义 ${MARK_LECTURE_META.totalBlanks} 处考点 · ${CONTENT_STATS.theoryCards} 篇对照卡`,
      meta: `蓝字填空 · ${MARK_LECTURE_META.topicCount} 专题`,
      icon: <Layers size={20} />,
      action: () => onNavigate({ view: 'theory', initialSection: 'lecture' }),
    },
    {
      id: 'shenlun',
      title: '申论宝库',
      description: `16 套公文 · 4 张底牌\n${CONTENT_STATS.formalTermPairs} 组规范词`,
      meta: '安徽 A/B/C 卷',
      icon: <FileText size={20} />,
      action: () => onNavigate({ view: 'shenlun', initialTab: 'countermeasures' }),
    },
  ];

  return (
    <div className="app-shell">
      {/* Compact Header Strip */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '2px 2px 0' }}>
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
            >
              <Calendar size={11.5} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {countdownBadge ?? '设考期倒计时'}
              </span>
            </button>
          </div>
        </div>

        <div className="top-bar phone-only-header" style={{ padding: 0, minHeight: 38, alignItems: 'center' }}>
          <h1 className="top-bar-title">小岸</h1>
          <div className="phone-only-tools">
            <div className="header-pill-group">
              <button type="button" className="header-pill-btn" onClick={onOpenScratchpad} title="手写草稿板" aria-label="手写草稿板">
                <PenTool size={16} strokeWidth={2} />
              </button>
              <button type="button" className="header-pill-btn" onClick={onOpenCheatsheet} title="公式、闪卡与避坑速查" aria-label="公式、闪卡与避坑速查">
                <BookOpen size={16} strokeWidth={2} />
              </button>
            </div>
            <button type="button" className="btn btn-icon" onClick={onToggleTheme} title="切换亮白/纯黑主题" aria-label="切换亮白/纯黑主题">
              {theme === 'dark' ? <Sun size={16.5} strokeWidth={2} /> : <Moon size={16.5} strokeWidth={2} />}
            </button>
          </div>
        </div>
      </div>

      {/* 5-Category Liquid Glass Switcher: Zero Endless Scrolling! */}
      <div className="home-cat-bar" role="tablist" aria-label="学习模块分类">
        {HOME_CATEGORIES.map((cat) => {
          const active = homeCat === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`home-cat-pill ${active ? 'active' : ''}`}
              onClick={() => {
                triggerHaptic('light');
                setHomeCat(cat.id);
              }}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* ===================================================================
          TAB 1: 推荐 — 1-Screen Calm Dashboard (Time Budget + 4-Module Quick Hub)
         =================================================================== */}
      {homeCat === 'recommended' && (
        <div className="home-dashboard">
          <section className="home-plan" aria-labelledby="today-plan-title">
            <div className="home-plan__head">
              <div>
                <h2 id="today-plan-title">今日计划</h2>
                <span className="home-plan__eyebrow">按顺序完成，随时可以继续</span>
              </div>
              <span className="home-plan__duration tabular">{dailyMinutesBudget}<small>分钟 · {budgetTasks.length} 项</small></span>
            </div>

            <div className="home-plan__budget" aria-label="选择今日学习时长">
              <span>今天有几分钟？</span>
              <div className="tabular">
                {([3, 5, 10] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={dailyMinutesBudget === m ? 'active' : ''}
                    aria-pressed={dailyMinutesBudget === m}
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

            <div className="home-plan__tasks">
              <button type="button" className="home-plan__lead" onClick={budgetTasks[0].action}>
                <span className="home-plan__step tabular">01</span>
                <span className="home-plan__lead-copy">
                  <span className="home-plan__lead-label">建议先练 · {budgetTasks[0].badge}</span>
                  <strong>{budgetTasks[0].title}</strong>
                  <span className="home-plan__lead-reason">{budgetTasks[0].reason}</span>
                </span>
                <span className="home-plan__lead-action">开始 <ArrowUpRight size={14} /></span>
              </button>

              <div className="home-plan__queue">
                {budgetTasks.slice(1).map((task, index) => (
                  <button key={task.title} type="button" onClick={task.action}>
                    <span className="home-plan__step tabular">0{index + 2}</span>
                    <span className="home-plan__queue-title">{task.title}</span>
                    <small>{task.badge}</small>
                    <ChevronRight size={14} />
                  </button>
                ))}
              </div>
            </div>

            {lastActivity ? (
              <button type="button" className="home-plan__resume" onClick={resumeLastActivity}>
                <History size={12} /> 接着上次：{lastActivity.label}
              </button>
            ) : null}
          </section>

          <div className="home-section-heading">
            <h2>学习模块</h2>
            <span>四项积累，自由安排</span>
          </div>
          <div className="home-modules">
            {homeModules.map((module) => (
              <button
                key={module.id}
                type="button"
                className={`home-module home-module--${module.id} card`}
                onClick={module.action}
              >
                <span className="home-module__top">
                  <span className="home-module__icon">{module.icon}</span>
                  <ArrowUpRight size={16} />
                </span>
                <strong>{module.title}</strong>
                <span className="home-module__description">{module.description}</span>
                <span className="home-module__meta">{module.meta}</span>
              </button>
            ))}
          </div>

          <button type="button" className="home-warmup card" onClick={() => onNavigate({ view: 'warmup' })}>
            <span className="home-warmup__icon"><Flame size={20} /></span>
            <span className="home-warmup__copy">
              <strong>每日 5 分钟综合热身</strong>
              <small>速算 · 资料公式 · 数推混合 10 题</small>
            </span>
            <span className="home-warmup__action">开刷 <ArrowUpRight size={14} /></span>
          </button>
        </div>
      )}

      {/* ===================================================================
          TAB 2: 行测速算 — Data Analysis, Basic Calc, Number Series, Quick Drills
         =================================================================== */}
      {homeCat === 'quant' && (
        <div className="tablet-home-grid home-category-panel">
          <div className="tablet-home-col">
            <div className="card card-blue" style={{ padding: 18, position: 'relative', overflow: 'hidden' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600, color: 'var(--accent)', background: 'var(--surface-elevated)', padding: '3.5px 10px', borderRadius: 999 }}>
                <Target size={12.5} /> 核心提分模块
              </div>
              <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.025em', marginTop: 10, color: 'var(--text)' }}>
                资料分析专项
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                一表通算 13 项指标 · 填空与四选一双模
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 15 }}>
                <button type="button" className="btn" style={{ flexDirection: 'column', alignItems: 'flex-start', padding: '12px 13px', borderRadius: 18, gap: 3 }} onClick={() => onNavigate({ view: 'one_table' })}>
                  <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--accent)' }}>一表通算</span>
                    <ArrowUpRight size={15} color="var(--accent)" />
                  </div>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>随机 / 自定义验算</span>
                </button>
                <button type="button" className="btn" style={{ flexDirection: 'column', alignItems: 'flex-start', padding: '12px 13px', borderRadius: 18, gap: 3 }} onClick={() => onNavigate({ view: 'data_analysis' })}>
                  <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 16, fontWeight: 700 }}>专项训练</span>
                    <ArrowUpRight size={15} color="var(--text-muted)" />
                  </div>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>13 专项 · 支持四选一</span>
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 11 }}>
              <div className="card card-interactive" onClick={() => onNavigate({ view: 'basic_calc' })} style={{ padding: 16, minHeight: 132, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ width: 40, height: 40, borderRadius: 14, background: 'linear-gradient(160deg, #1E90FF 0%, #007AFF 100%)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 16 }}>±×</span>
                  <ChevronRight size={16} color="var(--text-muted)" />
                </div>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 700 }}>基础计算</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>18 项速算与自定义幂运算</div>
                </div>
              </div>

              <div className="card card-interactive" onClick={() => onNavigate({ view: 'number_series' })} style={{ padding: 16, minHeight: 132, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ width: 40, height: 40, borderRadius: 14, background: theme === 'dark' ? '#fff' : '#111318', color: theme === 'dark' ? '#000' : '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 16 }}>2ⁿ</span>
                  <ChevronRight size={16} color="var(--text-muted)" />
                </div>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 700 }}>数字推理</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 3 }}>多级、幂次与图形 10 类</div>
                </div>
              </div>
            </div>
          </div>

          <div className="tablet-home-col">
            <div className="card" style={{ padding: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 16, fontWeight: 700 }}>
                  <Zap size={15} color="var(--accent)" /> 高频专项直达（一键 10 题）
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {QUICK_DIRECT_DRILLS.map((drill) => (
                  <button
                    key={drill.label}
                    type="button"
                    className="tile-btn"
                    style={{ padding: '9px 9px', minHeight: 50, flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 2, textAlign: 'left' }}
                    onClick={() => onNavigate(drill.route)}
                  >
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text)' }}>{drill.label}</span>
                    <span style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--accent)' }}>{drill.tag} · 10题</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="card" style={{ padding: '14px 16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <span style={{ fontSize: 14.5, fontWeight: 700 }}>百化分高频速查</span>
                <button type="button" onClick={onOpenCheatsheet} style={{ border: 'none', background: 'none', color: 'var(--accent)', fontSize: 12, fontWeight: 600, cursor: 'pointer', padding: 0 }}>
                  完整公式库 →
                </button>
              </div>
              <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 7 }}>
                {QUICK_FRACTIONS.map((item) => (
                  <div key={item.frac} style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '7px 5px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>{item.frac}</div>
                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginTop: 1 }}>{item.pct}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          TAB 3: 言语理解 — 146 Real Context Drills + 70 Groups 730 Idioms + Custom Dedup
         =================================================================== */}
      {homeCat === 'verbal' && (
        <div className="tablet-2col home-category-panel" style={{ gap: 12 }}>
          <div className="card card-blue" style={{ padding: 18, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 44, height: 44, borderRadius: 14, background: 'var(--surface-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, boxShadow: 'var(--shadow-elevated)' }}>
                  {idiomStats.rank.badge}
                </div>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800 }}>逻辑填空 · 高频成语库</div>
                  <div className="tabular" style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {CONTENT_STATS.idiomGroups} 组 {idiomStats.totalCount} 词 · 已掌握 {idiomStats.masteredCount} · 待复习 {idiomStats.dueCount}
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ width: '100%', padding: '12px 14px', fontSize: 14 }}
              onClick={() => onNavigate({ view: 'idioms', initialMode: 'context' })}
            >
              <Sparkles size={15} /> 逻辑填空 · 真题语境（{CONTENT_STATS.logicFillDrills} 题 · 含 {ANHUI_CONTEXT_COUNT} 道安徽真题）
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
              <button type="button" className="btn btn-tonal btn-pill" style={{ padding: '10px', fontSize: 13 }} onClick={() => onNavigate({ view: 'idioms', initialMode: 'quiz' })}>
                释义辨析闯关
              </button>
              <button type="button" className="btn btn-tonal btn-pill" style={{ padding: '10px', fontSize: 13 }} onClick={() => onNavigate({ view: 'idioms', initialMode: 'cards' })}>
                翻转记忆卡片
              </button>
            </div>
          </div>

          <div className="card" style={{ padding: 18, borderRadius: 24, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 11 }}>
            <div>
              <div style={{ fontSize: 16.5, fontWeight: 800 }}>自定义补录 · 实时防重复查重</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5, marginTop: 5 }}>
                做真题遇到软件里还没收录的新成语？随手补充进个人记忆清单，自动全库查重防重复，并同步进入艾宾浩斯每日复习！每道逻辑填空选完还会展示「近似易混词辨析」。
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button type="button" className="tile-btn" style={{ minHeight: 44, fontSize: 13 }} onClick={() => onNavigate({ view: 'idioms', initialMode: 'hub' })}>
                <Plus size={14} color="var(--accent)" /> 词库管理 / 补录新词
              </button>
              <button type="button" className="tile-btn" style={{ minHeight: 44, fontSize: 13 }} onClick={() => onNavigate({ view: 'idioms', initialMode: 'quiz', initialScope: 'due' })}>
                复习到期词 ({idiomStats.dueCount})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          TAB 4: 政治理论 — Mark Lecture Blue-Word Cloze (55 Topics) + Curated Articles
         =================================================================== */}
      {homeCat === 'theory' && (
        <div className="tablet-2col home-category-panel" style={{ gap: 12 }}>
          <div className="card card-blue" style={{ padding: 18, borderRadius: 24, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 700, color: '#0055EE', background: 'var(--surface-elevated)', padding: '3px 10px', borderRadius: 999 }}>
                <Layers size={12} /> 蓝字填空 · 点开翻答案 · 再点隐藏
              </div>
              <div style={{ fontSize: 16, fontWeight: 800, marginTop: 10 }}>
                马克 2026–2027 政治理论讲义
              </div>
              <div className="tabular" style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.5 }}>
                {MARK_LECTURE_META.partCount} 大部分（含《政治经济学》选学 + 15 道随堂练习）· {MARK_LECTURE_META.topicCount} 专题 · {MARK_LECTURE_META.totalBlanks} 处考点。已翻看 {lectureStats.revealed} 处 · 已掌握 {lectureStats.mastered} 专题。
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ width: '100%', padding: '12px', fontSize: 14 }}
              onClick={() => onNavigate({ view: 'theory', initialSection: 'lecture' })}
            >
              <Sparkles size={15} /> 进入蓝字填空背诵
            </button>
          </div>

          <div className="card" style={{ padding: 18, borderRadius: 24, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 11 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 38, height: 38, borderRadius: 14, background: 'linear-gradient(155deg, #0EA5E9 0%, #0284C7 100%)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Compass size={19} />
                  </span>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 800 }}>原文对照卡 · {CONTENT_STATS.theoryCards} 篇</div>
                    <div className="tabular" style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      已读 {theoryStats.readCount}/{theoryStats.totalCount} · 收藏 {theoryStats.savedCount} · 含「十五五」与一号文件
                    </div>
                  </div>
                </div>
              </div>
              {todayTheory ? (
                <div style={{ marginTop: 10, fontSize: 12.5, color: 'var(--text-secondary)', background: 'var(--surface)', padding: '9px 12px', borderRadius: 14 }}>
                  今日推荐：<strong style={{ color: 'var(--text)' }}>{todayTheory.card.title}</strong>
                </div>
              ) : null}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button type="button" className="btn btn-tonal btn-pill" style={{ fontSize: 13 }} onClick={() => onNavigate({ view: 'theory', initialSection: 'cards' })}>
                浏览全部 {CONTENT_STATS.theoryCards} 篇
              </button>
              {todayTheory ? (
                <button type="button" className="btn btn-primary btn-pill" style={{ fontSize: 13 }} onClick={() => onNavigate({ view: 'theory', initialCardId: todayTheory.card.id })}>
                  读今日推荐 →
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
          TAB 5: 申论思维 — Shenlun Vault (Countermeasures/Formats/Anhui A-B-C) + Cognitive Games
         =================================================================== */}
      {homeCat === 'shenlun' && (
        <div className="tablet-2col home-category-panel" style={{ gap: 12 }}>
          <div className="card card-blue" style={{ padding: 18, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ width: 42, height: 42, borderRadius: 14, background: 'linear-gradient(155deg, #1E90FF 0%, #007AFF 100%)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FileText size={20} />
                </span>
                <div>
                  <div style={{ fontSize: 16.5, fontWeight: 800 }}>申论提分宝库 · 安徽 A/B/C</div>
                  <div className="tabular" style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                    已背 {shenlunMasteredCount}/{totalShenlunItems} · 收藏 {shenlunSavedCount} · 含 4 张公文判定底牌与 {CONTENT_STATS.formalTermPairs} 组规范词
                  </div>
                </div>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              <button type="button" className="tile-btn" style={{ minHeight: 42, fontSize: 12.5, color: 'var(--accent)' }} onClick={() => onNavigate({ view: 'shenlun', initialTab: 'countermeasures' })}>
                对策积累
              </button>
              <button type="button" className="tile-btn" style={{ minHeight: 42, fontSize: 12.5 }} onClick={() => onNavigate({ view: 'shenlun', initialTab: 'formats' })}>
                公文格式
              </button>
              <button type="button" className="tile-btn" style={{ minHeight: 42, fontSize: 12.5 }} onClick={() => onNavigate({ view: 'shenlun', initialTab: 'anhui', initialPaper: 'A' })}>
                安徽三套卷
              </button>
            </div>
          </div>

          <div className="card" style={{ padding: 18, borderRadius: 24 }}>
            <div onClick={() => onNavigate({ view: 'cognitive' })} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', marginBottom: 12 }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>思维能力训练</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>找数、推理、工作记忆与注意力专项</div>
              </div>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--accent)' }}>全部 10 项 →</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {QUICK_COGNITIVE.map((item) => (
                <button key={item.id} type="button" className="tile-btn" style={{ minHeight: 40, padding: '8px 6px', fontSize: 12.5 }} onClick={() => onNavigate({ view: 'cognitive', initialGameId: item.id })}>
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Apple Bottom Sheet: Quick Exam Countdown Editor */}
      {countdownSheetOpen ? (
        <div className="modal-backdrop" onClick={() => setCountdownSheetOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.02em' }}>目标考试倒计时</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 1 }}>常用公考一键预设，可在下方日历微调日期</div>
              </div>
              <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={() => setCountdownSheetOpen(false)}>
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
                    style={{ flexDirection: 'column', alignItems: 'flex-start', padding: '7px 10px', minHeight: 44, gap: 2 }}
                    onClick={() => {
                      setDraftName(p.name);
                      setDraftDate(p.date);
                    }}
                  >
                    <span style={{ fontSize: 12.5, fontWeight: 700, whiteSpace: 'nowrap' }}>{p.name}</span>
                    <span className="tabular" style={{ fontSize: 10.5, whiteSpace: 'nowrap', opacity: isSelected ? 0.9 : 0.78, color: isSelected ? '#ffffff' : 'var(--text-muted)' }}>
                      {p.isEstimated ? '预计 ' : ''}{p.date} · {d !== null ? `剩 ${d} 天` : p.tag}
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
              <span className="tabular" style={{ fontSize: 11.5, fontWeight: 700, color: draftDate ? 'var(--accent)' : 'var(--text-muted)', background: 'var(--accent-soft)', padding: '8px 10px', borderRadius: 14, whiteSpace: 'nowrap', flexShrink: 0 }}>
                {draftDate || '点下方选日'}
              </span>
            </div>

            <div style={{ marginBottom: 11 }}>
              <CupertinoDatePicker value={draftDate} onChange={setDraftDate} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr', gap: 10 }}>
              <button type="button" className="btn btn-tonal btn-pill" onClick={() => { onUpdateExamTarget('', ''); setCountdownSheetOpen(false); }}>
                暂不显示
              </button>
              <button type="button" className="btn btn-primary btn-pill" disabled={!draftDate} onClick={() => { onUpdateExamTarget(draftName.trim() || '目标考试', draftDate); setCountdownSheetOpen(false); }}>
                保存倒计时
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
