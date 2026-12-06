import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronRight,
  Clock3,
  Flame,
  History,
  Moon,
  PenTool,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  BookOpen,
  X,
  Zap,
  ChevronLeft,
} from 'lucide-react';
import {
  AnhuiPaperId,
  BasicCalcType,
  CognitiveGameId,
  CommonSenseTopic,
  CONTENT_STATS,
  DataAnalysisType,
  FocusSession,
  IdiomEntry,
  IdiomMemoryState,
  LastActivityHint,
  LectureTopicProgress,
  MARK_LECTURE_META,
  MistakeItem,
  PracticeRecord,
  QuantTemplateTopic,
  StudyQueueScope,
  ThemeMode,
  TheoryMemoryState,
} from '@xingce/core';
import { CupertinoDatePicker } from '../components/CupertinoDatePicker';
import { computeDaysUntil, getUpcomingExamPresets } from '../utils/examPresets';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { ShenlunTab } from './ShenlunPage';

export type PracticeRoute =
  | { view: 'home' }
  | { view: 'basic_calc'; initialType?: BasicCalcType; initialCount?: number; autoStart?: boolean }
  | { view: 'data_analysis'; initialType?: DataAnalysisType; initialCount?: number; initialMode?: 'hub' | 'full_set'; autoStart?: boolean }
  | { view: 'quant_templates'; initialTopic?: QuantTemplateTopic | 'all' }
  | { view: 'one_table' }
  | { view: 'cognitive'; initialGameId?: CognitiveGameId }
  | { view: 'number_series' }
  | { view: 'warmup' }
  | { view: 'idioms'; initialMode?: 'hub' | 'quiz' | 'cards' | 'context' | 'reading' | 'confusable'; initialRoundSize?: number; initialScope?: StudyQueueScope }
  | { view: 'theory'; initialCardId?: string; initialSection?: 'lecture' | 'combo' | 'cards' }
  | { view: 'shenlun'; initialTab?: ShenlunTab; initialPaper?: AnhuiPaperId }
  | { view: 'judgment'; initialMode?: 'hub' | 'graphic' | 'logic' | 'analogy' | 'definition' }
  | { view: 'common_sense'; initialTopic?: CommonSenseTopic | 'all' }
  | { view: 'micro_mock' };

/**
 * 板块正式名（与官网 server/portal/index.html 必须一致，脚本 apps/web/scripts/check-section-names.mjs 会校验）。
 */
export const VERBAL_SECTION_NAME = '言语理解与表达';

export interface SiteAnnouncement {
  title: string;
  body: string;
  enabled: boolean;
  updatedAt?: number | null;
}

interface PracticeHomeProps {
  theme: ThemeMode;
  targetExamName?: string;
  targetExamDate?: string;
  dailyMinutesBudget?: 3 | 5 | 10;
  lastActivity?: LastActivityHint;
  liveFocusBadge?: string | null;
  announcement?: SiteAnnouncement | null;
  onDismissAnnouncement?: () => void;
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
  onOpenSearch?: () => void;
  onOpenFirstAid?: () => void;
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

const XIAOAN_QUOTES: string[] = [
  '今天不用求快，先把最容易提分的一小块稳稳拿住。',
  '行测比的是节奏感，会做的果断拿下，纠结的学会绕开。',
  '每天专注推进一点点，比考前熬夜硬刷更管用。',
  '做完一组题记得顺手复盘错因，下次才不会掉同一个坑。',
  '资料分析先看时间与单位，常考陷阱往往就藏在题干末句。',
  '成语和实词辨析别硬背，放回语境读一遍搭配感最准。',
  '政治理论讲求准确识记，常看常新比死记硬背更扎实。',
  '申论要点来自材料本身，多用规范表达替换口语话术。',
  '数量关系挑工程、行程、容斥母题拿分，性价比最高。',
  '错题连续两次独立做对就能斩题，每天清空到期队列最稳。',
  '累了就打开专注白噪音休息一下，保持状态才能走得远。',
  '按自己的节奏稳步向前，每一次积累都在靠近上岸目标。',
];

function getTimeGreeting(hour: number): string {
  if (hour >= 5 && hour < 12) return '早上好，我是小岸';
  if (hour >= 12 && hour < 14) return '中午好，我是小岸';
  if (hour >= 14 && hour < 18) return '下午好，我是小岸';
  if (hour >= 18 && hour < 23) return '晚上好，我是小岸';
  return '夜深了，我是小岸';
}

function formatTodayStudyDuration(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0 分钟';
  if (totalSeconds < 60) return '1 分钟';
  const mins = Math.floor(totalSeconds / 60);
  if (mins < 60) return `${mins} 分钟`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs} 小时 ${remMins} 分钟` : `${hrs} 小时`;
}

/* Apple SF-Style Bespoke Jewel Squircle Glyphs */
const IconCalcJewel: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
    <rect x="4" y="2.5" width="16" height="19" rx="4" stroke="#fff" strokeWidth="2" />
    <rect x="7.2" y="5.8" width="9.6" height="3.2" rx="1.2" fill="#fff" />
    <circle cx="8.5" cy="12.6" r="1.35" fill="#fff" />
    <circle cx="12" cy="12.6" r="1.35" fill="#fff" />
    <circle cx="15.5" cy="12.6" r="1.35" fill="#fff" />
    <circle cx="8.5" cy="16.8" r="1.35" fill="#fff" />
    <circle cx="12" cy="16.8" r="1.35" fill="#fff" />
    <circle cx="15.5" cy="16.8" r="1.35" fill="#fff" />
  </svg>
);

const IconVerbalJewel: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
    <path
      d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v16H6.2A2.2 2.2 0 0 0 4 21V5.5ZM20 5.5A2.5 2.5 0 0 0 17.5 3H13v16h4.8A2.2 2.2 0 0 1 20 21V5.5Z"
      fill="#fff"
      fillOpacity="0.22"
      stroke="#fff"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    <path d="M15.5 7.5h2M15.5 11h2" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
  </svg>
);

const IconTheoryJewel: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
    <path
      d="M12 2.6l2.3 5.2 5.7.6-4.2 3.8 1.2 5.6L12 14.9l-5 2.9 1.2-5.6L4 8.4l5.7-.6L12 2.6Z"
      fill="#fff"
      fillOpacity="0.28"
      stroke="#fff"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    <path d="M7 20.5h10" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const IconShenlunJewel: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
    <path
      d="M15.8 3.6a2.4 2.4 0 0 1 3.4 3.4L8.6 17.6 4 19l1.4-4.6L15.8 3.6Z"
      fill="#fff"
      fillOpacity="0.24"
      stroke="#fff"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    <path d="M13.6 5.8l3.4 3.4M12 20h8" stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
  </svg>
);

const IconJudgmentJewel: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
    <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2" fill="#fff" fillOpacity="0.28" stroke="#fff" strokeWidth="1.8" />
    <rect x="13" y="3.5" width="7.5" height="7.5" rx="2" stroke="#fff" strokeWidth="1.8" />
    <polygon points="7.25,13 11,20.5 3.5,20.5" fill="#fff" fillOpacity="0.28" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
    <circle cx="16.75" cy="16.75" r="3.75" stroke="#fff" strokeWidth="1.8" />
  </svg>
);

const IconCommonSenseJewel: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="8.5" fill="#fff" fillOpacity="0.22" stroke="#fff" strokeWidth="1.9" />
    <ellipse cx="12" cy="12" rx="3.8" ry="8.5" stroke="#fff" strokeWidth="1.7" />
    <path d="M4.2 9.5h15.6M4.2 14.5h15.6" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);

export const PracticeHome: React.FC<PracticeHomeProps> = ({
  theme,
  targetExamName,
  targetExamDate,
  lastActivity,
  liveFocusBadge,
  announcement,
  onDismissAnnouncement,
  records,
  mistakes,
  focusSessions,
  onUpdateExamTarget,
  onToggleTheme,
  onOpenCheatsheet,
  onOpenScratchpad,
  onOpenSearch,
  onOpenFirstAid,
  onJumpFocus,
  onJumpMistakes,
  onNavigate,
}) => {
  const [quantOpen, setQuantOpen] = useState(false);
  const [countdownSheetOpen, setCountdownSheetOpen] = useState(false);
  const [draftName, setDraftName] = useState(targetExamName ?? '');
  const [draftDate, setDraftDate] = useState(targetExamDate ?? '');
  const [quoteOffset, setQuoteOffset] = useState(0);

  const examPresets = useMemo(() => getUpcomingExamPresets(), []);

  const now = new Date();
  const nowMs = now.getTime();
  const greeting = getTimeGreeting(now.getHours());
  const dueMistakesCount = useMemo(
    () =>
      mistakes.filter((m) => !m.mastered && (!m.nextReviewAt || m.nextReviewAt <= nowMs)).length,
    [mistakes, nowMs]
  );
  const daysUntilExam = useMemo(
    () => computeDaysUntil(targetExamDate, now),
    [targetExamDate, now]
  );
  const dailyQuote =
    XIAOAN_QUOTES[(now.getMonth() * 31 + now.getDate() + quoteOffset) % XIAOAN_QUOTES.length];

  const todayStudySeconds = useMemo(() => {
    const d = new Date();
    const startOfToday = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    let total = 0;
    for (const r of records) {
      if (r.timestamp >= startOfToday && Number.isFinite(r.durationMs) && r.durationMs > 0) {
        total += r.durationMs / 1000;
      }
    }
    for (const s of focusSessions) {
      if (s.timestamp >= startOfToday && Number.isFinite(s.actualSeconds) && s.actualSeconds > 0) {
        total += s.actualSeconds;
      }
    }
    return Math.round(total);
  }, [records, focusSessions]);

  const heroStateQuote = useMemo(() => {
    if (quoteOffset > 0) return dailyQuote;
    if (liveFocusBadge) {
      return `专注计时正在运行（${liveFocusBadge}），沉住气把眼前这组题稳稳拿下。`;
    }
    if (daysUntilExam !== null && daysUntilExam >= 0 && daysUntilExam <= 30) {
      return daysUntilExam === 0
        ? '今天上场，稳住心态把会做的分全部装进口袋。'
        : `考前冲刺剩 ${daysUntilExam} 天，保持手感比盲目刷生题更关键。`;
    }
    if (dueMistakesCount > 0) {
      return `今天有 ${dueMistakesCount} 道到期错题待消灭，花几分钟把坑填平最提分。`;
    }
    if (todayStudySeconds >= 3600) {
      return '今天已经稳稳积累满 1 小时了，记得护眼放松，顺手复盘几道错题就很好。';
    }
    return dailyQuote;
  }, [quoteOffset, dailyQuote, liveFocusBadge, daysUntilExam, dueMistakesCount, todayStudySeconds]);

  useEffect(() => {
    if (!quantOpen) return;
    return registerBackHandler(() => {
      setQuantOpen(false);
      return true;
    });
  }, [quantOpen]);

  useEffect(() => {
    if (!countdownSheetOpen) return;
    return registerBackHandler(() => {
      setCountdownSheetOpen(false);
      return true;
    });
  }, [countdownSheetOpen]);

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
    if (lastActivity.view === 'judgment') {
      onNavigate({ view: 'judgment' });
      return;
    }
    if (lastActivity.view === 'common_sense') {
      onNavigate({ view: 'common_sense' });
      return;
    }
    if (lastActivity.view === 'quant_templates') {
      onNavigate({ view: 'quant_templates' });
      return;
    }
    if (lastActivity.view === 'micro_mock') {
      onNavigate({ view: 'micro_mock' });
      return;
    }
    if ((lastActivity.view as string) === 'cognitive') {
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

  const homeModules = [
    {
      id: 'quant',
      title: '行测速算',
      description: '资料分析 · 一表通算 · 基础计算 · 数推',
      meta: '18 项速算',
      grad: 'linear-gradient(180deg, #329BFF 0%, #007AFF 100%)',
      icon: <IconCalcJewel />,
      action: () => {
        triggerHaptic('light');
        setQuantOpen(true);
      },
    },
    {
      id: 'verbal',
      title: VERBAL_SECTION_NAME,
      description: `逻辑填空 ${CONTENT_STATS.logicFillDrills} · 片段阅读 ${CONTENT_STATS.readingFragments} · 易混词`,
      meta: `${CONTENT_STATS.idioms} 词`,
      grad: 'linear-gradient(180deg, #7472EC 0%, #5856D6 100%)',
      icon: <IconVerbalJewel />,
      action: () => {
        triggerHaptic('light');
        onNavigate({ view: 'idioms', initialMode: 'hub' });
      },
    },
    {
      id: 'judgment',
      title: '判断推理',
      description: 'SVG 图推 · 逻辑演绎 · 类比 · 定义判断',
      meta: '6 大图推',
      grad: 'linear-gradient(180deg, #38BDF8 0%, #0284C7 100%)',
      icon: <IconJudgmentJewel />,
      action: () => {
        triggerHaptic('light');
        onNavigate({ view: 'judgment', initialMode: 'hub' });
      },
    },
    {
      id: 'common_sense',
      title: '常识判断',
      description: '法律 · 历史人文 · 科技地理高频考点',
      meta: '60 道高频',
      grad: 'linear-gradient(180deg, #F472B6 0%, #DB2777 100%)',
      icon: <IconCommonSenseJewel />,
      action: () => {
        triggerHaptic('light');
        onNavigate({ view: 'common_sense', initialTopic: 'all' });
      },
    },
    {
      id: 'theory',
      title: '政治理论',
      description: `马克讲义 ${MARK_LECTURE_META.totalBlanks} 考点 · 原文对照 ${CONTENT_STATS.theoryCards} 篇`,
      meta: `${MARK_LECTURE_META.topicCount} 专题`,
      grad: 'linear-gradient(180deg, #FFB340 0%, #FF9500 100%)',
      icon: <IconTheoryJewel />,
      action: () => {
        triggerHaptic('light');
        onNavigate({ view: 'theory', initialSection: 'lecture' });
      },
    },
    {
      id: 'shenlun',
      title: '申论宝库',
      description: `25×N 考场工坊 · ${CONTENT_STATS.formalTermPairs} 组规范词`,
      meta: '16 类公文',
      grad: 'linear-gradient(180deg, #4CD964 0%, #28B446 100%)',
      icon: <IconShenlunJewel />,
      action: () => {
        triggerHaptic('light');
        onNavigate({ view: 'shenlun', initialTab: 'countermeasures' });
      },
    },
  ];

  /* Focused Sub-View: 行测速算 工作台 */
  if (quantOpen) {
    return (
      <div className="app-shell">
        <div className="ios-nav-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button
            type="button"
            className="btn"
            style={{ background: 'transparent', color: 'var(--accent)', padding: '4px 6px', fontSize: 14, boxShadow: 'none' }}
            onClick={() => setQuantOpen(false)}
          >
            <ChevronLeft size={18} /> 返回
          </button>
          <span style={{ fontSize: 16, fontWeight: 700 }}>行测速算</span>
          <button
            type="button"
            className="btn"
            style={{ background: 'transparent', color: 'var(--accent)', padding: '4px 6px', fontSize: 13, boxShadow: 'none' }}
            onClick={onOpenCheatsheet}
          >
            速查表
          </button>
        </div>

        <div className="card card-blue" style={{ padding: 18 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>资料分析核心</div>
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>资料分析专项 · 13 项一表通算</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>填空与四选一双模切换 · 自动统计耗时与偏差</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 14 }}>
            <button type="button" className="btn btn-primary btn-pill" style={{ padding: '11px', fontSize: 14 }} onClick={() => onNavigate({ view: 'one_table' })}>
              一表通算
            </button>
            <button type="button" className="btn btn-tonal btn-pill" style={{ padding: '11px', fontSize: 14 }} onClick={() => onNavigate({ view: 'data_analysis' })}>
              13 专项训练
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
            <button
              type="button"
              className="btn btn-soft btn-pill"
              style={{ padding: '10px', fontSize: 13 }}
              onClick={() => onNavigate({ view: 'data_analysis', initialMode: 'full_set' })}
            >
              资料整篇 5 题套组
            </button>
            <button
              type="button"
              className="btn btn-soft btn-pill"
              style={{ padding: '10px', fontSize: 13 }}
              onClick={() => onNavigate({ view: 'quant_templates', initialTopic: 'all' })}
            >
              数量 8 大母题实战
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button
            type="button"
            className="card card-interactive"
            onClick={() => onNavigate({ view: 'basic_calc' })}
            style={{ padding: 16, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            <span style={{ width: 38, height: 38, borderRadius: 14, background: 'linear-gradient(180deg, #329BFF 0%, #007AFF 100%)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 16 }}>
              ±×
            </span>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>基础计算</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>18 项速算 · 触控笔草稿</div>
            </div>
          </button>

          <button
            type="button"
            className="card card-interactive"
            onClick={() => onNavigate({ view: 'number_series' })}
            style={{ padding: 16, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            <span style={{ width: 38, height: 38, borderRadius: 14, background: theme === 'dark' ? '#fff' : '#1d1d1f', color: theme === 'dark' ? '#000' : '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 16 }}>
              2ⁿ
            </span>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>数字推理</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>多级、幂次与图形 10 类</div>
            </div>
          </button>
        </div>

        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700, marginBottom: 10 }}>
            <Zap size={15} color="var(--accent)" /> 高频专项直达（一键 10 题）
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {QUICK_DIRECT_DRILLS.map((drill) => (
              <button
                key={drill.label}
                type="button"
                className="tile-btn"
                style={{ padding: '9px 8px', flexDirection: 'column', alignItems: 'flex-start', gap: 2, textAlign: 'left' }}
                onClick={() => onNavigate(drill.route)}
              >
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)' }}>{drill.label}</span>
                <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--accent)' }}>{drill.tag} · 10题</span>
              </button>
            ))}
          </div>
        </div>

        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <span style={{ fontSize: 14, fontWeight: 700 }}>百化分高频速查</span>
            <button type="button" onClick={onOpenCheatsheet} style={{ border: 'none', background: 'none', color: 'var(--accent)', fontSize: 12, fontWeight: 600, cursor: 'pointer', padding: 0 }}>
              完整公式与避坑 ›
            </button>
          </div>
          <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
            {QUICK_FRACTIONS.map((item) => (
              <div key={item.frac} style={{ background: 'var(--surface)', borderRadius: 14, padding: '7px 5px', textAlign: 'center' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>{item.frac}</div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>{item.pct}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="card" style={{ padding: 16 }}>
          <div onClick={() => onNavigate({ view: 'cognitive' })} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', marginBottom: 10 }}>
            <span style={{ fontSize: 14, fontWeight: 700 }}>思维能力热身</span>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)' }}>全部 10 项 ›</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {QUICK_COGNITIVE.map((item) => (
              <button key={item.id} type="button" className="tile-btn" style={{ padding: '8px 6px', fontSize: 12 }} onClick={() => onNavigate({ view: 'cognitive', initialGameId: item.id })}>
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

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
            {onOpenSearch ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenSearch();
                }}
                aria-label="全站跨科搜索"
                title="全站跨科搜索 (Ctrl+K)"
                style={{
                  border: 'none',
                  background: 'var(--surface)',
                  color: 'var(--text-secondary)',
                  fontWeight: 700,
                  fontSize: 11,
                  padding: '4px 8px',
                  borderRadius: 999,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  flexShrink: 0,
                }}
              >
                <Search size={12} /> 搜索
              </button>
            ) : null}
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
                  fontSize: 11,
                  padding: '4px 9px',
                  borderRadius: 999,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  flexShrink: 0,
                }}
              >
                <Clock3 size={12} /> {liveFocusBadge}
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
                fontSize: 11,
                padding: '4px 10px',
                borderRadius: 999,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: '100%',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Calendar size={12} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {countdownBadge ?? '设考期倒计时'}
              </span>
            </button>
          </div>
        </div>

        <div className="top-bar phone-only-header" style={{ padding: 0, alignItems: 'center' }}>
          <h1 className="top-bar-title">学习</h1>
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
              {theme === 'dark' ? <Sun size={16} strokeWidth={2} /> : <Moon size={16} strokeWidth={2} />}
            </button>
          </div>
        </div>
      </div>

      {/* Blue Xiao-An Companion Hero Card */}
      <section className="home-xiaoan-hero" aria-label="小岸今日陪伴">
        <div className="home-xiaoan-hero__main">
          <img
            src="./favicon.png"
            alt="小岸"
            className="home-xiaoan-hero__avatar"
            width={48}
            height={48}
          />
          <div className="home-xiaoan-hero__speech">
            <div className="home-xiaoan-hero__eyebrow">
              <span className="home-xiaoan-hero__greeting">{greeting}</span>
              <button
                type="button"
                className="home-xiaoan-hero__refresh"
                onClick={() => {
                  triggerHaptic('light');
                  setQuoteOffset((v) => v + 1);
                }}
              >
                <RefreshCw size={11} /> 换一句
              </button>
            </div>
            <p className="home-xiaoan-hero__quote">{heroStateQuote}</p>
          </div>
        </div>

        <div className="home-xiaoan-hero__stats">
          <div className="home-xiaoan-hero__stat-copy">
            <span className="home-xiaoan-hero__stat-label">今日已学</span>
            <strong className="home-xiaoan-hero__stat-value tabular">
              {formatTodayStudyDuration(todayStudySeconds)}
            </strong>
            <span className="home-xiaoan-hero__stat-hint">
              {todayStudySeconds === 0
                ? '挑个模块开始今天的积累吧'
                : dueMistakesCount > 0
                ? `还有 ${dueMistakesCount} 道到期错题待复习`
                : '继续保持你的节奏'}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {dueMistakesCount > 0 ? (
              <button
                type="button"
                className="home-xiaoan-hero__cta"
                onClick={() => {
                  triggerHaptic('light');
                  onJumpMistakes();
                }}
                style={{
                  background: 'rgba(255, 255, 255, 0.16)',
                  color: '#fff',
                  border: '1px solid rgba(255, 255, 255, 0.28)',
                }}
              >
                <span>待复习 {dueMistakesCount}</span>
              </button>
            ) : null}
            <button
              type="button"
              className="home-xiaoan-hero__cta"
              onClick={onJumpFocus}
            >
              <Clock3 size={14} />
              <span>{liveFocusBadge ? `专注中 ${liveFocusBadge}` : '去专注'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Optional Gentle Server Announcement Banner */}
      {announcement && announcement.enabled && (announcement.title || announcement.body) ? (
        <div
          className="card"
          role="region"
          aria-label="小岸全端温柔公告"
          style={{
            padding: '10px 14px',
            borderRadius: 14,
            background: 'var(--accent-soft)',
            borderColor: 'var(--border)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  padding: '2px 7px',
                  borderRadius: 999,
                  background: 'var(--accent)',
                  color: '#fff',
                  flexShrink: 0,
                }}
              >
                小岸公告
              </span>
              {announcement.title ? (
                <strong style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>
                  {announcement.title}
                </strong>
              ) : null}
            </div>
            {announcement.body ? (
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.5 }}>
                {announcement.body}
              </div>
            ) : null}
          </div>
          {onDismissAnnouncement ? (
            <button
              type="button"
              className="btn btn-icon"
              style={{ width: 26, height: 26, flexShrink: 0 }}
              onClick={onDismissAnnouncement}
              aria-label="收起公告"
              title="收起公告"
            >
              <X size={13} />
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Slim Last-Activity Resume Pill (shown only if user practiced before) */}
      {lastActivity ? (
        <button
          type="button"
          className="card card-interactive"
          onClick={resumeLastActivity}
          style={{
            padding: '10px 14px',
            borderRadius: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            color: 'var(--accent)',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <History size={14} /> 接着上次：{lastActivity.label}
          </span>
          <ChevronRight size={15} />
        </button>
      ) : null}

      {/* Compact Horizontal List / 2x3 Rows for 6 Subject Modules */}
      <div className="home-modules">
        {homeModules.map((module) => (
          <button
            key={module.id}
            type="button"
            className="home-module card"
            onClick={module.action}
          >
            <span
              className="home-module__icon"
              style={{
                background: module.grad,
                color: '#ffffff',
                boxShadow: '0 4px 10px rgba(0, 0, 0, 0.08)',
              }}
            >
              {module.icon}
            </span>
            <span className="home-module__body">
              <strong>{module.title}</strong>
              <span className="home-module__description">{module.description}</span>
            </span>
            <span className="home-module__right">
              <span className="home-module__meta">{module.meta}</span>
              <ChevronRight size={14} color="var(--text-muted)" />
            </span>
          </button>
        ))}
      </div>

      {/* Unified Compact Horizontal Strips: 5-Min Warmup · 25Q Micro-Mock · Pre-Exam First Aid */}
      <div className="home-quick-grid">
        <button type="button" className="home-warmup card" onClick={() => onNavigate({ view: 'warmup' })}>
          <span className="home-warmup__icon"><Flame size={16} /></span>
          <span className="home-warmup__copy">
            <strong>每日 5 分钟热身</strong>
            <small>速算 · 资料 · 数推 10 题</small>
          </span>
          <span className="home-warmup__action">开刷</span>
        </button>

        <button type="button" className="home-warmup card" onClick={() => onNavigate({ view: 'micro_mock' })}>
          <span
            className="home-warmup__icon"
            style={{ background: 'rgba(14, 165, 233, 0.14)', color: '#0284C7' }}
          >
            <Zap size={16} />
          </span>
          <span className="home-warmup__copy">
            <strong>小岸 25 题微模考</strong>
            <small>25 分钟五科 · 能力雷达</small>
          </span>
          <span className="home-warmup__action">开考</span>
        </button>

        <button type="button" className="home-warmup card" onClick={() => onOpenFirstAid?.()}>
          <span
            className="home-warmup__icon"
            style={{ background: 'rgba(234, 88, 12, 0.14)', color: '#EA580C' }}
          >
            <Sparkles size={16} />
          </span>
          <span className="home-warmup__copy">
            <strong>考前 5 分钟急救包</strong>
            <small>高频底牌 · 红线速览</small>
          </span>
          <span className="home-warmup__action" style={{ color: '#EA580C' }}>速查</span>
        </button>
      </div>

      {/* Apple Bottom Sheet: Quick Exam Countdown Editor */}
      {countdownSheetOpen ? (
        <div className="modal-backdrop" onClick={() => setCountdownSheetOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>目标考试倒计时</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>常用公考一键预设，可在下方日历微调日期</div>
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
                    <span style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>{p.name}</span>
                    <span className="tabular" style={{ fontSize: 10, whiteSpace: 'nowrap', opacity: isSelected ? 0.9 : 0.78, color: isSelected ? '#ffffff' : 'var(--text-muted)' }}>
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
              <span className="tabular" style={{ fontSize: 11, fontWeight: 700, color: draftDate ? 'var(--accent)' : 'var(--text-muted)', background: 'var(--accent-soft)', padding: '8px 10px', borderRadius: 14, whiteSpace: 'nowrap', flexShrink: 0 }}>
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
