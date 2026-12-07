import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronRight,
  Clock3,
  Moon,
  PenTool,
  Search,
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
  | { view: 'micro_mock' }
  | { view: 'genesis_lab' }
  | { view: 'cognitive_radar' };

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

/* Crisp Apple HIG White Icons inside Settings-Style Tinted Squircles */
const IconHomeCalc: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4.5" y="2.8" width="15" height="18.4" rx="3.4" />
    <path d="M8 6.8h8" />
    <circle cx="8.8" cy="11.5" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="12" cy="11.5" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="15.2" cy="11.5" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="8.8" cy="15.2" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="12" cy="15.2" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="15.2" cy="15.2" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);

const IconHomeVerbal: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v17H6.2A2.2 2.2 0 0 0 4 21.5V5.5ZM20 5.5A2.5 2.5 0 0 0 17.5 3H13v17h4.8a2.2 2.2 0 0 1 2.2 1.5V5.5Z" />
  </svg>
);

const IconHomeJudgment: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3.5" y="3.5" width="7.2" height="7.2" rx="2.1" />
    <circle cx="16.9" cy="7.1" r="3.6" />
    <polygon points="7.1,13.4 10.8,20.5 3.4,20.5" />
    <rect x="13.3" y="13.3" width="7.2" height="7.2" rx="2.1" />
  </svg>
);

const IconHomeCommonSense: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="8.6" />
    <ellipse cx="12" cy="12" rx="3.7" ry="8.6" />
    <path d="M4.2 9.4h15.6M4.2 14.6h15.6" />
  </svg>
);

const IconHomeTheory: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3l2.2 4.9 5.3.6-4 3.6 1.1 5.3L12 14.7l-4.6 2.7 1.1-5.3-4-3.6 5.3-.6L12 3Z" />
    <path d="M7 20.6h10" />
  </svg>
);

const IconHomeShenlun: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M15.8 3.6a2.3 2.3 0 0 1 3.3 3.3L8.6 17.4 4 18.8l1.4-4.6L15.8 3.6Z" />
    <path d="M13.6 5.8l3.3 3.3M11.5 20h8.5" />
  </svg>
);

const IconHomeLab: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3.2 4.2 7.6v8.8L12 20.8l7.8-4.4V7.6L12 3.2Z" />
    <path d="M12 12v8.8M12 12 4.2 7.6M12 12l7.8-4.4" />
  </svg>
);

const IconHomeRadar: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="8.6" />
    <path d="M7.5 12h2.2l1.6-3.2 2.1 6.2 1.6-3h1.5" />
  </svg>
);

export const PracticeHome: React.FC<PracticeHomeProps> = ({
  theme,
  targetExamName,
  targetExamDate,
  liveFocusBadge,
  announcement,
  onDismissAnnouncement,
  onUpdateExamTarget,
  onToggleTheme,
  onOpenCheatsheet,
  onOpenScratchpad,
  onOpenSearch,
  onJumpFocus,
  onNavigate,
}) => {
  const [quantOpen, setQuantOpen] = useState(false);
  const [countdownSheetOpen, setCountdownSheetOpen] = useState(false);
  const [draftName, setDraftName] = useState(targetExamName ?? '');
  const [draftDate, setDraftDate] = useState(targetExamDate ?? '');

  const examPresets = useMemo(() => getUpcomingExamPresets(), []);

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
      meta: '18 项',
      tint: '#007AFF',
      icon: <IconHomeCalc />,
      action: () => {
        triggerHaptic('light');
        setQuantOpen(true);
      },
    },
    {
      id: 'verbal',
      title: VERBAL_SECTION_NAME,
      meta: `${CONTENT_STATS.idioms} 词`,
      tint: '#5856D6',
      icon: <IconHomeVerbal />,
      action: () => {
        triggerHaptic('light');
        onNavigate({ view: 'idioms', initialMode: 'hub' });
      },
    },
    {
      id: 'judgment',
      title: '判断推理',
      meta: '6 类',
      tint: '#0EA5E9',
      icon: <IconHomeJudgment />,
      action: () => {
        triggerHaptic('light');
        onNavigate({ view: 'judgment', initialMode: 'hub' });
      },
    },
    {
      id: 'common_sense',
      title: '常识判断',
      meta: '60 题',
      tint: '#FF2D55',
      icon: <IconHomeCommonSense />,
      action: () => {
        triggerHaptic('light');
        onNavigate({ view: 'common_sense', initialTopic: 'all' });
      },
    },
    {
      id: 'theory',
      title: '政治理论',
      meta: `${MARK_LECTURE_META.topicCount} 专题`,
      tint: '#FF9500',
      icon: <IconHomeTheory />,
      action: () => {
        triggerHaptic('light');
        onNavigate({ view: 'theory', initialSection: 'lecture' });
      },
    },
    {
      id: 'shenlun',
      title: '申论宝库',
      meta: '16 类',
      tint: '#34C759',
      icon: <IconHomeShenlun />,
      action: () => {
        triggerHaptic('light');
        onNavigate({ view: 'shenlun', initialTab: 'countermeasures' });
      },
    },
    {
      id: 'genesis_lab',
      title: '硬核小题实验室',
      meta: '专项',
      tint: '#AF52DE',
      icon: <IconHomeLab />,
      action: () => {
        triggerHaptic('light');
        onNavigate({ view: 'genesis_lab' });
      },
    },
    {
      id: 'cognitive_radar',
      title: 'FSRS 抢救 & 雷达',
      meta: '记忆',
      tint: '#2563EB',
      icon: <IconHomeRadar />,
      action: () => {
        triggerHaptic('light');
        onNavigate({ view: 'cognitive_radar' });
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
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '2px 2px 0' }}>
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
                  border: '1px solid var(--border)',
                  background: 'var(--surface-elevated)',
                  color: 'var(--text-secondary)',
                  boxShadow: 'var(--shadow-elevated)',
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
                border: countdownBadge ? 'none' : '1px solid var(--border)',
                color: countdownBadge ? 'var(--accent)' : 'var(--text-secondary)',
                background: countdownBadge ? 'var(--accent-soft)' : 'var(--surface-elevated)',
                boxShadow: countdownBadge ? 'none' : 'var(--shadow-elevated)',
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

        <div className="home-desktop-header">
          <h1 className="top-bar-title">学习</h1>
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

      {/* Tactile Pure-White Elevated 8-Module Entry Grid */}
      <div className="home-modules">
        {homeModules.map((module) => (
          <button
            key={module.id}
            type="button"
            className="home-module"
            onClick={module.action}
          >
            <span className="home-module__left">
              <span className="home-module__icon" aria-hidden="true" style={{ background: module.tint }}>
                {module.icon}
              </span>
              <span className="home-module__title">{module.title}</span>
            </span>
            <span className="home-module__right">
              <span className="home-module__meta tabular">{module.meta}</span>
              <ChevronRight size={14} color="var(--text-muted)" />
            </span>
          </button>
        ))}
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
