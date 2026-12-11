import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Headphones,
  Play,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  AuxiliaryDrillPrefs,
  AuxiliaryStudyState,
  MistakeCauseTag,
  GradeResult,
  MistakeItem,
  MockExamEntry,
  ModuleCategory,
  PersonalConfusionCard,
  PracticeQuestion,
  PracticeRecord,
  SmartRadioChannel,
  SyncPayload,
  TargetedMicroRecommendation,
  UserPreferences,
  COMMON_SENSE_TOPICS,
  COMMON_SENSE_DRILLS,
  PRACTICE_ANALOGY_DRILLS,
  buildCommonSenseBatch,
  buildAnalogyBatch,
  buildKnowledgeLinksForMistake,
  buildPersonalConfusionCards,
  buildRelatedIdiomBatch,
  buildSmartRadioChannels,
  buildUniversalTransferPlan,
  idiomDrillToPracticeQuestion,
  recommendTargetedMicroDrill,
  TRANSFER_SKILL_SUMMARY,
  computeDailyTrends,
  computeDualSubjectTrends,
  computeExamTimeSavingsLedger,
  computeHeatmap28Days,
  computeReviewSummary,
  computeSubjectSpeedAccuracyMatrix,
  computeWeaknessRanking,
  computeWeeklyGrowthSnapshot,
  computeWeeklyStudyReport,
  formatMistakesCsv,
  formatMistakesForExport,
  formatWeeklyReportMarkdown,
  getMistakeCauseTags,
  readCheckIn,
  uid,
} from '@xingce/core';
import { Heatmap28 } from '../components/Heatmap28';
import { AudioStudyPlayer } from '../components/AudioStudyPlayer';
import { MicroDrillRunner } from '../components/MicroDrillRunner';
import { PracticeRunner } from '../components/PracticeRunner';
import { QuickFlashcardStream } from '../components/QuickFlashcardStream';
import { SegmentedControl } from '../components/SegmentedControl';
import { StudyPosterModal } from '../components/StudyPosterModal';
import { TrendChart } from '../components/TrendChart';
import { UnifiedFsrsRecorder } from '../hooks/useUnifiedDrillFeedback';
import type { PracticeRoute } from './PracticeHome';
import { computeDaysUntil } from '../utils/examPresets';
import type { TransferSubject, UniversalTransferStatus } from '@xingce/core';
import { usePracticeDraft } from '../utils/practiceDraft';
import { scrollPageToTop } from '../utils/scroll';
import { ReviewHistorySection, UnifiedHistoryEntry } from './review/ReviewHistorySection';

const MockExamSheet = lazy(() =>
  import('./review/MockExamSheet').then((m) => ({ default: m.MockExamSheet }))
);

interface ReviewPageProps {
  payload: SyncPayload;
  preferences: UserPreferences;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onToggleMastered: (id: string) => void;
  onSetMistakeCauseTag?: (id: string, causeTag?: MistakeCauseTag) => void;
  onRecordMistakeRetryOutcome?: (id: string, correct: boolean, retryId: string, createdAt: number, transferQuestionId?: string) => void;
  onDeleteMistake: (id: string) => void;
  onClearMastered: () => void;
  onAddMockExam: (entry: MockExamEntry) => void;
  onDeleteMockExam: (id: string) => void;
  onOpenScratchpad: () => void;
  onOpenCheatsheet: () => void;
  onCompleteSession: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  onMistake?: (mistake: MistakeItem) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onSaveMemoryCard?: (card: { front: string; back: string; tag: string; source?: string }) => void;
  onJumpPracticeRoute?: (route: PracticeRoute) => void;
  auxiliaryState?: AuxiliaryStudyState;
  onUpdateAuxiliaryState?: (updater: (prev: AuxiliaryStudyState) => AuxiliaryStudyState) => void;
  onOpenCognitiveRadar?: () => void;
  storageWarning?: string | null;
  initialSection?: 'overview' | 'mistakes' | 'history';
  initialMistakeId?: string | null;
  initialMistakeQuery?: string;
  onClearInitialMistake?: () => void;
  onCompactMastered?: () => void;
}

type CategoryFilter = 'all' | ModuleCategory;
const MISTAKE_PAGE_SIZE = 8;

interface ReviewRound {
  id: string;
  createdAt: number;
  title: string;
  questions: PracticeQuestion[];
  mistakeIds: string[];
  results: (GradeResult & { answeredAt?: number })[];
  elapsedMs: number;
  transfer?: boolean;
}

function isReviewRound(value: unknown): value is ReviewRound {
  if (!value || typeof value !== 'object') return false;
  const round = value as ReviewRound;
  return typeof round.id === 'string' && round.id.startsWith('retry_')
    && Number.isFinite(round.createdAt) && typeof round.title === 'string'
    && Number.isFinite(round.elapsedMs) && round.elapsedMs >= 0
    && Array.isArray(round.questions) && round.questions.length > 0 && round.questions.length <= 15
    && round.questions.every(question => question && typeof question.id === 'string' && typeof question.prompt === 'string')
    && Array.isArray(round.mistakeIds) && (round.mistakeIds.length === 0 || round.mistakeIds.length === round.questions.length)
    && round.mistakeIds.every(id => typeof id === 'string')
    && (round.transfer === undefined || (round.transfer === true && round.mistakeIds.length === round.questions.length))
    && Array.isArray(round.results) && round.results.length <= round.questions.length
    && round.results.every(result => result && typeof result.correct === 'boolean'
      && typeof result.expectedDisplay === 'string' && typeof result.userAnswer === 'string'
      && (result.answeredAt === undefined || Number.isFinite(result.answeredAt)));
}

function formatMistakeSrsBadge(m: MistakeItem, nowMs: number): { label: string; color: string; bg: string } {
  if (m.mastered) {
    return { label: '已斩掌握', color: 'var(--good)', bg: 'rgba(52, 199, 89, 0.14)' };
  }
  const rc = m.reviewCount ?? 0;
  if (!m.nextReviewAt || m.nextReviewAt <= nowMs) {
    return { label: rc > 0 ? `到期巩固 (${rc}/2)` : '今日待重刷', color: '#D97706', bg: 'rgba(255, 159, 10, 0.14)' };
  }
  const days = Math.max(1, Math.ceil((m.nextReviewAt - nowMs) / 86400_000));
  return { label: `巩固 ${rc}/2 · ${days}天后`, color: 'var(--accent)', bg: 'var(--accent-soft)' };
}

function TransferStatusText({ status }: { status?: UniversalTransferStatus }) {
  if (!status) return null;
  const label = {
    passed: '同考点迁移复测已通过',
    exhausted: '本考点变式题已答完',
    due: '同考点隔天迁移复测已到期',
    waiting: '同考点隔天迁移复测待到期',
  }[status.state];
  const due = status.state === 'waiting' ? new Date(status.dueAt) : undefined;
  return (
    <p style={{ fontSize: 12, marginTop: 8, color: status.state === 'due' ? 'var(--accent)' : 'var(--text-secondary)' }}>
      [{status.skillLabel}] {label}
      {due
        ? ` · ${new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(due)}`
        : ''}
    </p>
  );
}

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
  { id: 'judgment', label: '判断推理', color: '#0284C7' },
  { id: 'common_sense', label: '常识判断', color: '#DB2777' },
  { id: 'shenlun', label: '申论工坊', color: '#28B446' },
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

export const ReviewPage: React.FC<ReviewPageProps> = ({
  payload,
  preferences,
  onUpdatePrefs,
  onToggleMastered,
  onSetMistakeCauseTag,
  onRecordMistakeRetryOutcome,
  onDeleteMistake,
  onClearMastered,
  onAddMockExam,
  onDeleteMockExam,
  onOpenScratchpad,
  onOpenCheatsheet,
  onCompleteSession,
  onMistake,
  onRecordFsrs,
  onSaveMemoryCard,
  onJumpPracticeRoute,
  auxiliaryState,
  onUpdateAuxiliaryState,
  onOpenCognitiveRadar,
  storageWarning,
  initialSection,
  initialMistakeId,
  initialMistakeQuery,
  onClearInitialMistake,
  onCompactMastered,
}) => {
  const [section, setSection] = useState<'overview' | 'mistakes' | 'history'>(initialSection ?? 'overview');
  const [chartTab, setChartTab] = useState<'weekly' | 'trend' | 'heatmap' | 'weakness' | 'mocks'>('weekly');
  const pendingExpandMistakeIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (initialSection) setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (!initialMistakeId) return;
    const target = payload.mistakes.find((m) => m.id === initialMistakeId);
    pendingExpandMistakeIdRef.current = initialMistakeId;
    setSection('mistakes');
    setMistakeStatus(target?.mastered ? 'all' : 'active');
    setMistakeCat('all');
    setMistakeSubType('all');
    setMistakeCause('all');
    setMistakeDue('all');
    setMistakeQuery(initialMistakeQuery ?? target?.prompt.slice(0, 16) ?? '');
    setMistakePage(0);
    setExpandedMistake(initialMistakeId);
    onClearInitialMistake?.();
  }, [initialMistakeId, initialMistakeQuery, payload.mistakes, onClearInitialMistake]);

  // Mistake filters (status -> category -> subType)
  const [mistakeStatus, setMistakeStatus] = useState<'active' | 'uncertain' | 'mastered' | 'all'>('active');
  const [mistakeCat, setMistakeCat] = useState<CategoryFilter>('all');
  const [mistakeSubType, setMistakeSubType] = useState<string>('all');
  const [mistakeQuery, setMistakeQuery] = useState('');
  const [mistakeCause, setMistakeCause] = useState('all');
  const [mistakeDue, setMistakeDue] = useState<'all' | 'due' | 'later'>('all');
  const [mistakeUntriedOnly, setMistakeUntriedOnly] = useState(false);
  const [selectedHeatKey, setSelectedHeatKey] = useState<string | null>(null);
  const [filteredAudioOpen, setFilteredAudioOpen] = useState(false);
  const [mistakePage, setMistakePage] = useState(0);
  const [expandedMistake, setExpandedMistake] = useState<string | null>(null);
  const [transferSubject, setTransferSubject] = useState<'all' | TransferSubject>('all');
  const [batchMode, setBatchMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const weeklyProReport = useMemo(() => computeWeeklyStudyReport(payload), [payload]);

  // History filter
  const [historyCat, setHistoryCat] = useState<CategoryFilter>('all');

  // Mock exam score logging sheet
  const [mockSheetOpen, setMockSheetOpen] = useState(false);

  const retryDraft = usePracticeDraft('mistake-review', isReviewRound);
  const [retryRound, setRetryRound] = useState<ReviewRound | null>(null);
  const [targetedMicro, setTargetedMicro] = useState<TargetedMicroRecommendation | null>(null);
  const [confusionView, setConfusionView] = useState<'flash' | 'audio' | null>(null);
  const [radioChannels, setRadioChannels] = useState<SmartRadioChannel[] | null>(null);
  const activeRetry = useRef<ReviewRound | null>(null);
  const [exportToast, setExportToast] = useState('');
  const [posterOpen, setPosterOpen] = useState(false);
  const [cheatbookPreview, setCheatbookPreview] = useState<{
    markdown: string;
    stats: { mistakeCount: number; customWordCount: number; weakIdiomCount: number; weakLectureCount: number; dueFsrsCount: number };
  } | null>(null);

  const buildRichCheatbook = () =>
    import('@xingce/core').then(({ buildPreExamCheatbookMarkdown, MARK_LECTURE_PARTS, IDIOM_LIBRARY }) => {
      const lectureTitleMap: Record<string, string> = {};
      for (const part of MARK_LECTURE_PARTS ?? []) {
        for (const topic of part.topics ?? []) {
          lectureTitleMap[topic.id] = `${part.partTitle} · ${topic.title}`;
        }
      }
      const idiomWordMap: Record<string, { word: string; explanation?: string }> = {};
      for (const item of IDIOM_LIBRARY ?? []) {
        idiomWordMap[item.id] = { word: item.word, explanation: item.explanation };
      }
      return buildPreExamCheatbookMarkdown(payload, { lectureTitleMap, idiomWordMap });
    });

  const examLedger = useMemo(
    () => computeExamTimeSavingsLedger(payload.records, payload.mistakes, payload.fsrsStates),
    [payload.records, payload.mistakes, payload.fsrsStates]
  );

  const targetedRec = useMemo(
    () => recommendTargetedMicroDrill(payload.mistakes, 10),
    [payload.mistakes]
  );
  const personalConfusionCards = useMemo<PersonalConfusionCard[]>(
    () => buildPersonalConfusionCards(payload.mistakes, 24),
    [payload.mistakes]
  );

  const summary = useMemo(() => computeReviewSummary(payload), [payload]);
  const trends = useMemo(() => computeDailyTrends(payload.records, 7), [payload.records]);
  const dualTrends = useMemo(() => computeDualSubjectTrends(payload.records, 14), [payload.records]);
  const weeklyGrowth = useMemo(() => computeWeeklyGrowthSnapshot(payload), [payload]);
  const heatmapCells = useMemo(() => computeHeatmap28Days(payload.records), [payload.records]);
  const speedAccMatrix = useMemo(() => computeSubjectSpeedAccuracyMatrix(payload.records), [payload.records]);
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
        if (mistakeStatus === 'uncertain') return Boolean(m.uncertain) && !m.mastered;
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

  const nowMs = Date.now();
  const [, setTransferClock] = useState(0);
  const causeOptions = useMemo(() => [...new Set(catScopedMistakes.flatMap(item => item.causeTag ? [item.causeTag] : []))], [catScopedMistakes]);
  const search = mistakeQuery.trim().toLowerCase();
  const filteredMistakes = catScopedMistakes.filter(item => {
    if (mistakeSubType !== 'all' && item.subType !== mistakeSubType) return false;
    if (mistakeCause !== 'all' && (item.causeTag ?? 'untagged') !== mistakeCause) return false;
    if (mistakeUntriedOnly && (item.reviewCount ?? 0) > 0) return false;
    if (mistakeDue !== 'all' && (item.mastered || (mistakeDue === 'due') !== (!item.nextReviewAt || item.nextReviewAt <= nowMs))) return false;
    return !search || `${item.prompt} ${item.expectedAnswer} ${item.materialText ?? ''}`.toLowerCase().includes(search);
  });
  const mistakePageCount = Math.max(1, Math.ceil(filteredMistakes.length / MISTAKE_PAGE_SIZE));
  const currentMistakePage = Math.min(mistakePage, mistakePageCount - 1);

  useEffect(() => {
    setMistakePage(0);
    if (pendingExpandMistakeIdRef.current) {
      setExpandedMistake(pendingExpandMistakeIdRef.current);
      pendingExpandMistakeIdRef.current = null;
    } else {
      setExpandedMistake(null);
    }
  }, [mistakeStatus, mistakeCat, mistakeSubType, mistakeCause, mistakeDue, mistakeUntriedOnly, search]);

  const seedMistake = filteredMistakes.find(item => item.id === expandedMistake);
  const related = useMemo(() => {
    if (!seedMistake?.questionSnapshot) return [];
    const snapshot = seedMistake.questionSnapshot;
    const ids = new Set(payload.mistakes.flatMap(item => item.questionSnapshot ? [item.questionSnapshot.id] : []));
    const prompts = new Set(payload.mistakes.map(item => item.prompt));
    if (snapshot.subType === 'idiom_context') {
      return buildRelatedIdiomBatch([snapshot.id], 5, [...ids]).map(idiomDrillToPracticeQuestion);
    }
    const analogy = snapshot.category === 'judgment' && PRACTICE_ANALOGY_DRILLS.find(item => item.id === snapshot.id);
    const commonTopic = snapshot.category === 'common_sense' && COMMON_SENSE_TOPICS.find(topic => topic === snapshot.subType);
    const pool = analogy ? buildAnalogyBatch(PRACTICE_ANALOGY_DRILLS.length, analogy.topic)
      : commonTopic ? buildCommonSenseBatch(commonTopic, COMMON_SENSE_DRILLS.length) : [];
    return pool.filter(item => !ids.has(item.id) && !prompts.has(item.prompt)).slice(0, 5);
  }, [expandedMistake, seedMistake, payload.mistakes]);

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

  const dueRetryableMistakes = useMemo(
    () =>
      payload.mistakes.filter(
        (m) => !m.mastered && Boolean(m.questionSnapshot) && (!m.nextReviewAt || m.nextReviewAt <= nowMs)
      ),
    [payload.mistakes, nowMs]
  );

  const retryableInFilter = useMemo(
    () =>
      filteredMistakes
        .filter((m) => !m.mastered && m.questionSnapshot)
        .slice(0, 15),
    [filteredMistakes]
  );
  const transferPlan = (section === 'mistakes' || section === 'overview')
    ? buildUniversalTransferPlan(payload.mistakes, nowMs, { subject: transferSubject })
    : undefined;
  const dueTransfer = retryDraft.saved ? [] : transferPlan?.queue.slice(0, 5) ?? [];
  const overviewDueMistakes = payload.mistakes.filter((m) => !m.mastered && (!m.nextReviewAt || m.nextReviewAt <= nowMs)).length;
  const overviewDueTransfer = transferPlan?.summary.totalDue ?? 0;
  const overviewDueTotal = overviewDueMistakes + overviewDueTransfer;
  const compactableMasteredCount = payload.mistakes.filter((m) => m.mastered && m.questionSnapshot).length;
  const nextTransferDueAt = transferPlan?.nextDueAt;
  useEffect(() => {
    if (nextTransferDueAt === undefined) return;
    const timer = window.setTimeout(() => setTransferClock(tick => tick + 1),
      Math.max(0, nextTransferDueAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [nextTransferDueAt]);

  const launchRetryForMistakes = (items: MistakeItem[], title: string) => {
    const valid = items.filter((m) => m.questionSnapshot).slice(0, 15);
    if (valid.length === 0) return;
    startRound(valid.map(item => item.questionSnapshot!), title, valid.map(item => item.id));
  };

  const startRound = (questions: PracticeQuestion[], title: string, mistakeIds: string[] = [], transfer?: true) => {
    const round = { id: uid('retry'), createdAt: Date.now(), title, questions, mistakeIds, results: [], elapsedMs: 0, transfer };
    retryDraft.save(round);
    activeRetry.current = round;
    setRetryRound(round);
    scrollPageToTop();
  };

  const applyResult = (round: ReviewRound, index: number) => {
    const result = round.results[index];
    const originalId = round.mistakeIds[index];
    if (originalId) {
      onRecordMistakeRetryOutcome?.(originalId, result.correct, round.id,
        round.transfer ? result.answeredAt ?? round.createdAt : round.createdAt,
        round.transfer ? round.questions[index].id : undefined);
      return;
    }
    if (result.correct) return;
    const question = round.questions[index];
    onMistake?.({
      id: `${round.id}:${index}`, timestamp: round.createdAt, category: question.category,
      subType: question.subType, subTypeLabel: question.subTypeLabel, prompt: question.prompt,
      materialText: question.materialText, userAnswer: result.userAnswer, expectedAnswer: result.expectedDisplay,
      formula: question.formula, explanation: question.explanation, mastered: false, questionSnapshot: question,
    });
  };

  const recordRetry = (round: ReviewRound) => {
    if (!round.results.length) return;
    const first = round.questions[0];
    onCompleteSession({
      id: round.id, timestamp: round.createdAt, category: first.category, subType: first.subType,
      subTypeLabel: `${round.title}${round.results.length < round.questions.length ? ' · 部分完成' : ''}`,
      totalCount: round.results.length, correctCount: round.results.filter(result => result.correct).length,
      durationMs: round.elapsedMs, evaluationKind: 'objective',
    }, []);
  };

  const resumeRetry = () => {
    const saved = retryDraft.saved;
    if (!saved) return;
    saved.results.forEach((_, index) => applyResult(saved, index));
    recordRetry(saved);
    if (saved.results.length === saved.questions.length) {
      retryDraft.clear();
      return;
    }
    activeRetry.current = saved;
    setRetryRound(saved);
    scrollPageToTop();
  };

  const startFilteredRetry = () => {
    if (retryableInFilter.length === 0) return;
    const subLabel =
      mistakeSubType !== 'all'
        ? subTypeOptions.find((s) => s.subType === mistakeSubType)?.label
        : mistakeCat !== 'all'
          ? getCategoryLabel(mistakeCat)
          : '全部';
    launchRetryForMistakes(retryableInFilter, `错题重练 · ${subLabel}`);
  };

  const startDueRetry = () => {
    if (retryDraft.saved) { setSection('mistakes'); return; }
    launchRetryForMistakes(dueRetryableMistakes, '今日到期错题重刷');
  };

  const handleExportMistakes = () => {
    const source = filteredMistakes;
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

  const handleExportAnkiTsv = () => {
    const source = filteredMistakes;
    if (source.length === 0) return;
    const rows = source.map((m) => {
      const front = `[${m.subTypeLabel}] ${m.prompt.replace(/[\r\n\t]+/g, ' ')}`;
      const back = `答案：${m.expectedAnswer}｜解析：${(m.explanation || '').replace(/[\r\n\t]+/g, ' ')}`;
      return `${front}\t${back}\t小岸::${m.category}`;
    });
    const blob = new Blob([rows.join('\n')], { type: 'text/tab-separated-values;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xiaoan-anki-${new Date().toISOString().slice(0, 10)}.tsv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportToast('已导出 Anki 制表符卡组 (.tsv)');
    window.setTimeout(() => setExportToast(''), 2200);
  };

  const handlePrintA4Sheet = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  if (confusionView === 'flash') {
    return (
      <QuickFlashcardStream
        title="高频错因闪卡本"
        backLabel="错题本"
        items={personalConfusionCards}
        onRateFsrs={(cardId, known) => onRecordFsrs?.(`confusion:${cardId}`, { correct: known, elapsedSec: known ? 3 : 8 })}
        onBack={() => setConfusionView(null)}
      />
    );
  }

  if (filteredAudioOpen) {
    return (
      <AudioStudyPlayer
        title={`错题筛选听背 (${Math.min(40, filteredMistakes.length)}题)`}
        backLabel="错题本"
        items={filteredMistakes.slice(0, 40).map((m) => ({
          id: m.id,
          tag: m.subTypeLabel || '错题复盘',
          front: m.prompt.slice(0, 100),
          hint: m.userAnswer ? `曾误选：${m.userAnswer}` : undefined,
          back: `正确答案：${m.expectedAnswer}`,
          extra: m.explanation ? m.explanation.slice(0, 120) : m.formula,
        }))}
        onBack={() => setFilteredAudioOpen(false)}
      />
    );
  }

  if (confusionView === 'audio') {
    const chList = radioChannels ?? buildSmartRadioChannels(payload, {});
    return (
      <AudioStudyPlayer
        title="高频错因随身听"
        backLabel="错题本"
        items={personalConfusionCards}
        channels={chList}
        initialChannelId="today_mistakes"
        onBack={() => {
          setConfusionView(null);
          setRadioChannels(null);
        }}
      />
    );
  }

  if (targetedMicro) {
    return (
      <MicroDrillRunner
        title={targetedMicro.title}
        backLabel="复盘"
        category={targetedMicro.category}
        subType={`targeted_${targetedMicro.targetKey}`}
        items={targetedMicro.items}
        soundEnabled={preferences.soundEnabled}
        defaultFastFlow
        drillPrefs={auxiliaryState?.drillPrefs}
        seenIds={auxiliaryState?.microSeenIds}
        onMarkSeen={(ids) =>
          onUpdateAuxiliaryState?.((prev) => ({
            ...prev,
            microSeenIds: Array.from(new Set([...ids, ...(prev.microSeenIds ?? [])])).slice(0, 1200),
          }))
        }
        onUpdateDrillPrefs={(patch: AuxiliaryDrillPrefs) =>
          onUpdateAuxiliaryState?.((prev) => ({ ...prev, drillPrefs: { ...(prev.drillPrefs ?? {}), ...patch } }))
        }
        onRecordFsrs={onRecordFsrs}
        onSaveMemoryCard={onSaveMemoryCard}
        onToggleSound={() => onUpdatePrefs({ soundEnabled: !preferences.soundEnabled })}
        onCompleteSession={onCompleteSession}
        onMistake={onMistake}
        onRestart={() => setTargetedMicro(recommendTargetedMicroDrill(payload.mistakes, 10))}
        onExit={() => setTargetedMicro(null)}
      />
    );
  }

  if (retryRound) {
    return (
      <>
      {retryDraft.warning ? <div role="status" className="card">{retryDraft.warning}</div> : null}
      <PracticeRunner
        key={retryRound.id}
        title={retryRound.title}
        questions={retryRound.questions}
        initialResults={retryRound.results}
        initialElapsedMs={retryRound.elapsedMs}
        preferences={preferences}
        onUpdatePrefs={onUpdatePrefs}
        onOpenScratchpad={onOpenScratchpad}
        onOpenCheatsheet={onOpenCheatsheet}
        onRecordFsrs={onRecordFsrs}
        onRestart={() => setRetryRound(null)}
        onAnswer={(index, result, elapsedMs) => {
          const active = activeRetry.current;
          if (!active || index !== active.results.length) return;
          const savedResult = active.transfer ? { ...result, answeredAt: Date.now() } : result;
          const next = { ...active, elapsedMs, results: [...active.results, savedResult] };
          activeRetry.current = next;
          retryDraft.save(next);
          applyResult(next, index);
          recordRetry(next);
        }}
        onComplete={() => retryDraft.clear()}
        onExit={() => setRetryRound(null)}
      />
      </>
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
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-tonal btn-pill"
            style={{ padding: '7px 12px', fontSize: 12 }}
            onClick={() => setPosterOpen(true)}
          >
            <Sparkles size={14} /> 战报海报
          </button>
          {payload.mistakes.length > 0 ? (
            <button
              type="button"
              className="btn btn-soft btn-pill"
              style={{ padding: '7px 12px', fontSize: 12 }}
              onClick={handleExportMistakes}
            >
              <Download size={14} /> 导出错题
            </button>
          ) : null}
        </div>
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

      {/* ===================== 1. 数据概览 (Compact Single-Screen Dashboard) ===================== */}
      {section === 'overview' && (
        <>
          <div
            className="card tabular"
            style={{
              padding: '12px 8px',
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              textAlign: 'center',
              gap: 4,
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>累计做题</div>
              <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>{summary.totalQuestions}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>正确率</div>
              <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2, color: 'var(--accent)' }}>{summary.overallAccuracy}%</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>单题均耗</div>
              <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>{summary.avgSecPerQuestion}s</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>累计专注</div>
              <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2 }}>{summary.totalFocusMinutes}m</div>
            </div>
          </div>

          {onOpenCognitiveRadar ? (
            <button
              type="button"
              className="card card-blue card-interactive"
              style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', textAlign: 'left' }}
              onClick={onOpenCognitiveRadar}
            >
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>FSRS-5 临界抢救 &amp; 六科分数预测</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {overviewDueTotal > 0
                    ? `到期错题 ${overviewDueMistakes} · 隔天复测 ${overviewDueTransfer} · 查看 24h 节律与抢救队列`
                    : '查看 24h 学习节律、Top-3 提分处方与 90 秒遗忘抢救'}
                </div>
              </div>
              <span className="chip active tabular" style={{ fontSize: 11, padding: '4px 10px', flexShrink: 0 }}>
                {overviewDueTotal > 0 ? `待复 ${overviewDueTotal}` : '打开雷达'}
              </span>
            </button>
          ) : null}

          <div className="card tabular" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 14 }}>考场提分 &amp; 省时账本</strong>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>近 7 日 {examLedger.recent7dCount} 题</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              <div className="surface-pill" style={{ padding: '8px 10px', borderRadius: 14 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>单题提速</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: examLedger.savedSecPerQuestion > 0 ? 'var(--good)' : 'var(--text)', marginTop: 2 }}>
                  {examLedger.savedSecPerQuestion > 0 ? `-${examLedger.savedSecPerQuestion}s` : '累积对比中'}
                </div>
              </div>
              <div className="surface-pill" style={{ padding: '8px 10px', borderRadius: 14 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>130 题折算省时</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent)', marginTop: 2 }}>
                  {examLedger.projectedExamMinutesSaved > 0 ? `${examLedger.projectedExamMinutesSaved} 分` : '0 分'}
                </div>
              </div>
              <div className="surface-pill" style={{ padding: '8px 10px', borderRadius: 14 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>伪掌握排查</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: examLedger.pseudoMasteredCount > 0 ? 'var(--warn)' : 'var(--good)', marginTop: 2 }}>
                  {examLedger.pseudoMasteredCount} 项
                </div>
              </div>
            </div>
            {examLedger.topWeaknesses[0] ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 4, borderTop: '1px solid var(--border)' }}>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  第一短板：<strong>{examLedger.topWeaknesses[0].label}</strong>（正确率 {examLedger.topWeaknesses[0].avgAccuracy}%）
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-pill"
                  style={{ fontSize: 11, padding: '5px 10px', flexShrink: 0 }}
                  onClick={() => setTargetedMicro(targetedRec)}
                >
                  一键补漏
                </button>
              </div>
            ) : null}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 4, borderTop: '1px solid var(--border)', flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                考前 7 天专属易错手册（整合错题/词条/讲义）
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-soft btn-pill"
                  style={{ fontSize: 11, padding: '5px 10px' }}
                  onClick={() => {
                    void buildRichCheatbook().then((res) => {
                      setCheatbookPreview(res);
                    });
                  }}
                >
                  预览手册
                </button>
                <button
                  type="button"
                  className="btn btn-tonal btn-pill"
                  style={{ fontSize: 11, padding: '5px 10px' }}
                  onClick={() => {
                    void buildRichCheatbook().then((res) => {
                      const blob = new Blob([res.markdown], { type: 'text/markdown;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `小岸考前专属易错手册-${new Date().toISOString().slice(0, 10)}.md`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                      setExportToast(`已生成考前手册（${res.stats.mistakeCount} 题 + ${res.stats.weakIdiomCount} 薄弱词）`);
                      window.setTimeout(() => setExportToast(''), 2600);
                    });
                  }}
                >
                  <Download size={12} /> 导出 .md
                </button>
              </div>
            </div>
          </div>

          {speedAccMatrix.length > 0 ? (
            <div className="card tabular" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontSize: 14 }}>全科「速度 × 正确率」四象限诊断</strong>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>近 30 天</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {speedAccMatrix.map((row) => {
                  const toneColor =
                    row.quadrant === 'slow_wrong'
                      ? 'var(--bad)'
                      : row.quadrant === 'fast_wrong' || row.quadrant === 'slow_right'
                        ? 'var(--warn)'
                        : 'var(--good)';
                  const routeObj: PracticeRoute =
                    row.routeHint === 'verbal_micro'
                      ? { view: 'idioms', initialMode: 'pair_nuance' }
                      : row.routeHint === 'judgment_micro'
                        ? { view: 'judgment', initialMode: 'logic_breakthrough' }
                        : row.routeHint === 'data_analysis'
                          ? { view: 'data_analysis' }
                          : row.routeHint === 'basic_calc'
                            ? { view: 'basic_calc' }
                            : row.routeHint === 'common_sense'
                              ? { view: 'common_sense' }
                              : row.routeHint === 'shenlun'
                                ? { view: 'shenlun' }
                                : { view: 'cognitive_radar' };
                  return (
                    <div key={row.subjectKey} className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <strong style={{ fontSize: 13 }}>{row.label}</strong>
                          <span style={{ fontSize: 10.5, fontWeight: 700, color: toneColor }}>{row.quadrantLabel}</span>
                        </div>
                        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          <strong style={{ color: toneColor }}>{row.accuracy}%</strong> · 均{row.avgSec}s/题 · {row.attempts}题
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{row.suggestion}</span>
                        {onJumpPracticeRoute ? (
                          <button
                            type="button"
                            className="chip chip--active"
                            style={{ fontSize: 11, padding: '3px 9px', flexShrink: 0 }}
                            onClick={() => onJumpPracticeRoute(routeObj)}
                          >
                            加练
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="card" style={{ padding: 14 }}>
            <SegmentedControl
              value={chartTab}
              onChange={setChartTab}
              style={{ marginBottom: 14 }}
              options={[
                { id: 'weekly', label: '本周' },
                { id: 'trend', label: '趋势' },
                { id: 'heatmap', label: '热力' },
                { id: 'weakness', label: '薄弱' },
                { id: 'mocks', label: '模考' },
              ]}
            />
            {chartTab === 'weekly' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 13, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <TrendingUp size={14} color="var(--accent)" /> 近 7 天真实记录
                  </span>
                  <span className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    学习 {weeklyGrowth.activeDays} 天
                  </span>
                </div>

                <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                  <div className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14 }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>速算/专项（客观题）</div>
                    <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>
                      {weeklyGrowth.speedQuestions > 0 ? `${weeklyGrowth.speedQuestions} 题` : '本周未练'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {weeklyGrowth.speedObjectiveAcc !== null ? `客观正确率 ${weeklyGrowth.speedObjectiveAcc}%` : '按需热身'}
                    </div>
                  </div>

                  <div className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14 }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>成语积累</div>
                    <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>
                      {weeklyGrowth.idiomQuizReviewed + weeklyGrowth.idiomCardSelfRated > 0
                        ? `${weeklyGrowth.idiomQuizReviewed} 测 · ${weeklyGrowth.idiomCardSelfRated} 卡`
                        : '本周未练'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>辨析与自评独立统计</div>
                  </div>

                  <div className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14 }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>政治理论精选</div>
                    <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>
                      {weeklyGrowth.theoryReadThisWeek > 0 ? `已读 ${weeklyGrowth.theoryReadThisWeek} 篇` : '本周未读'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>收藏 {weeklyGrowth.theorySavedTotal} 篇</div>
                  </div>

                  <div className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14 }}>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>专注计时</div>
                    <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>
                      {weeklyGrowth.focusMinutesThisWeek > 0 ? `${weeklyGrowth.focusMinutesThisWeek} 分钟` : '本周未记'}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>切页不中断</div>
                  </div>
                </div>

                {weeklyGrowth.comparableDeltas.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {weeklyGrowth.comparableDeltas.map((d, idx) => (
                      <div
                        key={`${d.label}-${idx}`}
                        className="surface-pill tabular"
                        style={{ padding: '8px 12px', borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}
                      >
                        <span style={{ fontWeight: 700 }}>{d.label}</span>
                        <span style={{ fontWeight: 700, color: d.savedSec > 0.2 ? 'var(--good)' : d.savedSec < -0.2 ? 'var(--bad)' : 'var(--text)' }}>
                          {d.prevAcc}% → {d.latestAcc}%
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                  <button
                    type="button"
                    className="chip chip--active"
                    style={{ fontSize: 11, padding: '5px 10px' }}
                    onClick={() => {
                      const md = formatWeeklyReportMarkdown(weeklyProReport);
                      navigator.clipboard?.writeText(md).then(() => {
                        setExportToast('已复制本周 Markdown 学习周报');
                        window.setTimeout(() => setExportToast(''), 2200);
                      }).catch(() => {
                        setExportToast('复制失败，请使用下方下载按钮');
                        window.setTimeout(() => setExportToast(''), 2200);
                      });
                    }}
                  >
                    复制 Markdown 周报
                  </button>
                  <button
                    type="button"
                    className="chip"
                    style={{ fontSize: 11, padding: '5px 10px' }}
                    onClick={() => {
                      const md = formatWeeklyReportMarkdown(weeklyProReport);
                      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `xiaoan-weekly-report-${new Date().toISOString().slice(0, 10)}.md`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    下载周报 .md
                  </button>
                  <button
                    type="button"
                    className="chip"
                    style={{ fontSize: 11, padding: '5px 10px' }}
                    onClick={() => {
                      const csv = formatMistakesCsv(payload.mistakes);
                      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `xiaoan-mistakes-${new Date().toISOString().slice(0, 10)}.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    导出全部错题 .csv
                  </button>
                </div>
              </div>
            )}
            {chartTab === 'trend' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <TrendChart points={trends} />
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>
                      行测 + 申论双科复盘对比（近 14 天）
                    </span>
                  </div>
                  <div className="tabular" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <div className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14 }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>行测累计刷题</div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent)', marginTop: 2 }}>
                        {dualTrends.xingceQuestions} 题
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                        综合正确率 {dualTrends.xingceAccuracy}%
                      </div>
                    </div>
                    <div className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14 }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>申论工坊自评</div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--good)', marginTop: 2 }}>
                        {dualTrends.shenlunSessions} 篇
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                        要点均覆盖 {dualTrends.shenlunAvgPct}%
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {chartTab === 'heatmap' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <Heatmap28
                  cells={heatmapCells}
                  theme={preferences.theme}
                  selectedDateKey={selectedHeatKey}
                  onSelectCell={(cell) =>
                    setSelectedHeatKey((prev) => (prev === cell.dateKey ? null : cell.dateKey))
                  }
                />
                {selectedHeatKey ? (() => {
                  const cell = heatmapCells.find((c) => c.dateKey === selectedHeatKey);
                  if (!cell) return null;
                  const matchKey = (ts: number) => {
                    const d = new Date(ts);
                    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                    return k === cell.dateKey;
                  };
                  const dayRecs = payload.records.filter((r) => matchKey(r.timestamp));
                  const q = dayRecs.reduce((s, r) => s + r.totalCount, 0);
                  const c = dayRecs.reduce((s, r) => s + r.correctCount, 0);
                  const ms = dayRecs.reduce((s, r) => s + r.durationMs, 0);
                  const fMins = Math.round(
                    payload.focusSessions
                      .filter((f) => matchKey(f.timestamp))
                      .reduce((s, f) => s + (f.actualSeconds || 0), 0) / 60
                  );
                  return (
                    <div className="surface-pill tabular" style={{ padding: '9px 12px', borderRadius: 14, fontSize: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      <strong>{cell.dateKey}</strong>
                      <span style={{ color: 'var(--text-secondary)' }}>
                        {q > 0
                          ? `刷题 ${q} 题 · 正确率 ${Math.round((c / q) * 100)}% · 均${Math.round((ms / 1000 / q) * 10) / 10}s`
                          : '当日暂无客观刷题记录'}
                        {fMins > 0 ? ` · 专注 ${fMins}m` : ''}
                      </span>
                    </div>
                  );
                })() : (
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>点按任意日期格子可查看当日明细</div>
                )}
              </div>
            )}
            {chartTab === 'weakness' && (
              weakness.length === 0 && dueRetryableMistakes.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center', padding: '18px 0' }}>
                  完成练习后自动按正确率与耗时排序薄弱专项
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} className="tabular">
                  {dueRetryableMistakes.length > 0 ? (
                    <button
                      type="button"
                      className="btn btn-primary btn-pill"
                      style={{ padding: '10px 14px', fontSize: 13 }}
                      onClick={startDueRetry}
                    >
                      <Play size={13} /> 今日到期错题一键重刷（{dueRetryableMistakes.length} 题 · 对 2 次自动斩）
                    </button>
                  ) : null}
                  {weakness.slice(0, 8).map((w) => {
                    const barColor = w.accuracy < 65 ? 'var(--bad)' : w.accuracy >= 85 ? 'var(--good)' : 'var(--accent)';
                    return (
                      <div key={w.subType} className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                          <span style={{ fontWeight: 600 }}>{w.label}</span>
                          <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                            <strong style={{ color: barColor }}>{w.accuracy}%</strong> · 均{w.avgSec}s · {w.attempts}题
                          </span>
                        </div>
                        <div style={{ height: 4, borderRadius: 999, background: 'var(--surface-alt)', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${Math.max(4, w.accuracy)}%`, borderRadius: 999, background: barColor }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}
            {chartTab === 'mocks' && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>追踪国省考真题 / 模考提分轨迹</span>
                  <button type="button" className="btn btn-soft btn-pill" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => setMockSheetOpen(true)}>
                    <Plus size={14} /> 记模考
                  </button>
                </div>
                {(payload.mockExams ?? []).length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', padding: '16px 0' }}>
                    点「记模考」，记录每次模考总分与三大模块正确率
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} className="tabular">
                    {(payload.mockExams ?? []).slice(0, 10).map((m) => (
                      <div key={m.id} className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 14, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.title}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                            {new Date(m.timestamp).toLocaleDateString()}
                            {m.dataAcc ? ` · 资料${m.dataAcc}%` : ''}
                            {m.logicAcc ? ` · 判断${m.logicAcc}%` : ''}
                            {m.verbalAcc ? ` · 言语${m.verbalAcc}%` : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                          <span style={{ fontSize: 16, fontWeight: 800, color: m.totalScore >= 75 ? 'var(--good)' : 'var(--accent)' }}>{m.totalScore}</span>
                          <button type="button" className="btn btn-icon" style={{ width: 26, height: 26, color: 'var(--text-muted)' }} onClick={() => onDeleteMockExam(m.id)} title="删除记录">
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* ===================== 2. 分类错题本 (Unified Filter Card) ===================== */}
      {section === 'mistakes' && (
        <>
          <div
            className="card"
            style={{
              padding: '13px 14px',
              borderRadius: 24,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 14, color: 'var(--text)' }}>对症补漏微专练</strong>
                <span className="chip chip--active" style={{ fontSize: 11, padding: '3px 8px' }}>
                  {targetedRec.badge}
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.5 }}>
                {targetedRec.reason}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ padding: '8px 14px', fontSize: 12, flexShrink: 0 }}
              onClick={() => setTargetedMicro(targetedRec)}
            >
              <Play size={13} /> 对症练 ({targetedRec.items.length})
            </button>
          </div>
          {personalConfusionCards.length > 0 ? (
            <div
              className="card"
              style={{
                padding: '13px 14px',
                borderRadius: 24,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 14, color: 'var(--text)' }}>我的高频错因闪卡本</strong>
                  <span className="chip" style={{ fontSize: 11, padding: '2px 8px' }}>
                    {personalConfusionCards.length} 张自动聚拢
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.5 }}>
                  按未掌握反复错因归拢成专属对照卡，支持单手翻卡与离线三拍磨耳朵。
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn btn-tonal btn-pill"
                  style={{ padding: '8px 12px', fontSize: 12 }}
                  onClick={() => setConfusionView('flash')}
                >
                  <Sparkles size={13} /> 单手闪卡
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-pill"
                  style={{ padding: '8px 12px', fontSize: 12 }}
                  onClick={() => setConfusionView('audio')}
                >
                  <Headphones size={13} /> 磨耳朵
                </button>
              </div>
            </div>
          ) : null}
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
                      setMistakeCause('all');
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
                  setMistakeCause('all');
                }}
                style={{ flex: 1 }}
                options={[
                  { id: 'active', label: '未掌握' },
                  { id: 'uncertain', label: '待巩固' },
                  { id: 'mastered', label: '已掌握' },
                  { id: 'all', label: '全部' },
                ]}
              />
              {compactableMasteredCount > 0 && onCompactMastered ? (
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '8px 10px', fontSize: 12, color: 'var(--accent)', borderRadius: 14, boxShadow: 'none' }}
                  onClick={() => {
                    onCompactMastered();
                    setExportToast(`已精简 ${compactableMasteredCount} 条已掌握错题快照，保留统计与防重记录`);
                    window.setTimeout(() => setExportToast(''), 2800);
                  }}
                >
                  精简快照 ({compactableMasteredCount})
                </button>
              ) : null}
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

            <input className="input-field" aria-label="搜索错题" placeholder="搜索题干、材料或答案" value={mistakeQuery} onChange={event => setMistakeQuery(event.target.value)} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <select className="input-field" aria-label="按错因筛选" value={mistakeCause} onChange={event => setMistakeCause(event.target.value)} style={{ flex: 1, minWidth: 0 }}>
                <option value="all">全部错因</option>
                <option value="untagged">未标错因</option>
                {causeOptions.map(cause => <option key={cause} value={cause}>{cause}</option>)}
              </select>
              <select className="input-field" aria-label="按到期状态筛选" value={mistakeDue} onChange={event => setMistakeDue(event.target.value as typeof mistakeDue)} style={{ flex: 1, minWidth: 0 }}>
                <option value="all">全部到期状态</option>
                <option value="due">今日到期</option>
                <option value="later">尚未到期</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className={`chip ${mistakeCause === 'untagged' ? 'chip--active' : ''}`}
                style={{ fontSize: 11, padding: '4px 10px' }}
                aria-pressed={mistakeCause === 'untagged'}
                onClick={() => setMistakeCause((prev) => (prev === 'untagged' ? 'all' : 'untagged'))}
              >
                仅未标错因
              </button>
              <button
                type="button"
                className={`chip ${mistakeUntriedOnly ? 'chip--active' : ''}`}
                style={{ fontSize: 11, padding: '4px 10px' }}
                aria-pressed={mistakeUntriedOnly}
                onClick={() => setMistakeUntriedOnly((v) => !v)}
              >
                仅未复测 (0次)
              </button>
              {filteredMistakes.length > 0 ? (
                <button
                  type="button"
                  className="chip"
                  style={{ fontSize: 11, padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  onClick={() => setFilteredAudioOpen(true)}
                >
                  <Headphones size={12} /> 听背筛选错题 ({Math.min(40, filteredMistakes.length)})
                </button>
              ) : null}
            </div>

            {storageWarning || retryDraft.warning ? <div role="status" style={{ fontSize: 12 }}>{storageWarning || retryDraft.warning}</div> : null}
            {retryDraft.saved ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary btn-pill" onClick={resumeRetry}>
                  {retryDraft.saved.transfer ? '继续复测' : '继续重练'}（{retryDraft.saved.results.length}/{retryDraft.saved.questions.length}）
                </button>
                <button type="button" className="chip" onClick={retryDraft.clear}>结束该轮</button>
              </div>
            ) : null}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {(
                [
                  { id: 'all', label: `全科待测 (${transferPlan?.summary.totalDue ?? 0})` },
                  { id: 'verbal', label: `言语 (${transferPlan?.summary.bySubject.verbal ?? 0})` },
                  { id: 'judgment', label: `判断 (${transferPlan?.summary.bySubject.judgment ?? 0})` },
                  { id: 'procedural', label: `数资图推 (${transferPlan?.summary.bySubject.procedural ?? 0})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`chip ${transferSubject === tab.id ? 'chip--active' : ''}`}
                  style={{ fontSize: 11, padding: '4px 10px' }}
                  onClick={() => setTransferSubject(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                覆盖 {TRANSFER_SKILL_SUMMARY.total} 考点防背答案
              </span>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {dueTransfer.length > 0 ? (
                <button
                  type="button"
                  className="btn btn-primary btn-pill"
                  onClick={() =>
                    startRound(
                      dueTransfer.map((item) => item.question),
                      '同考点新题复测',
                      dueTransfer.map((item) => item.mistakeId),
                      true
                    )
                  }
                >
                  <Play size={13} /> 新题复测（{dueTransfer.length} 题）
                </button>
              ) : null}
              {dueRetryableMistakes.length > 0 ? (
                <button
                  type="button"
                  className="btn btn-primary btn-pill"
                  style={{ flex: 1, minWidth: 160, padding: '11px 14px', fontSize: 13 }}
                  onClick={startDueRetry}
                  disabled={Boolean(retryDraft.saved)}
                >
                  <Play size={13} /> 今日到期重刷（{Math.min(15, dueRetryableMistakes.length)} 题）
                </button>
              ) : null}
              {retryableInFilter.length > 0 ? (
                <button
                  type="button"
                  className="btn btn-tonal btn-pill"
                  style={{ flex: 1, minWidth: 140, padding: '11px 14px', fontSize: 13 }}
                  onClick={startFilteredRetry}
                  disabled={Boolean(retryDraft.saved)}
                >
                  <Play size={13} /> 按当前筛选重练（{retryableInFilter.length} 题）
                </button>
              ) : null}
            </div>
            {filteredMistakes.length > 0 ? (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <button type="button" className="chip" style={{ fontSize: 11, padding: '5px 10px' }} onClick={handlePrintA4Sheet}>
                  打印 A4 错题卷 (PDF)
                </button>
                <button type="button" className="chip" style={{ fontSize: 11, padding: '5px 10px' }} onClick={handleExportAnkiTsv}>
                  导出 Anki 卡组 (.tsv)
                </button>
                <button
                  type="button"
                  className={`chip ${batchMode ? 'chip--active' : ''}`}
                  style={{ fontSize: 11, padding: '5px 10px' }}
                  onClick={() => {
                    setBatchMode((v) => !v);
                    setSelectedIds(new Set());
                  }}
                >
                  {batchMode ? `退出批量 (${selectedIds.size})` : '批量管理错题'}
                </button>
              </div>
            ) : null}
            {batchMode && filteredMistakes.length > 0 ? (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '8px 10px', borderRadius: 14, background: 'var(--surface-alt)' }}>
                <button
                  type="button"
                  className="chip"
                  style={{ fontSize: 11, padding: '4px 9px' }}
                  onClick={() => {
                    const pageSlice = filteredMistakes.slice(currentMistakePage * MISTAKE_PAGE_SIZE, (currentMistakePage + 1) * MISTAKE_PAGE_SIZE);
                    setSelectedIds(new Set(pageSlice.map((x) => x.id)));
                  }}
                >
                  全选本页
                </button>
                <button
                  type="button"
                  className="chip chip--active"
                  style={{ fontSize: 11, padding: '4px 9px' }}
                  disabled={selectedIds.size === 0}
                  onClick={() => {
                    selectedIds.forEach((id) => {
                      const item = payload.mistakes.find((m) => m.id === id);
                      if (item && !item.mastered) onToggleMastered(id);
                    });
                    setSelectedIds(new Set());
                  }}
                >
                  批量标为已掌握 ({selectedIds.size})
                </button>
                {onMistake ? (
                  <button
                    type="button"
                    className="chip"
                    style={{ fontSize: 11, padding: '4px 9px' }}
                    disabled={selectedIds.size === 0}
                    onClick={() => {
                      selectedIds.forEach((id) => {
                        const item = payload.mistakes.find((m) => m.id === id);
                        if (item) onMistake({ ...item, uncertain: true });
                      });
                      setSelectedIds(new Set());
                    }}
                  >
                    批量标「蒙对/不稳」(入FSRS)
                  </button>
                ) : null}
                <button
                  type="button"
                  className="chip"
                  style={{ fontSize: 11, padding: '4px 9px', color: 'var(--bad)' }}
                  disabled={selectedIds.size === 0}
                  onClick={() => {
                    selectedIds.forEach((id) => onDeleteMistake(id));
                    setSelectedIds(new Set());
                  }}
                >
                  批量删除
                </button>
              </div>
            ) : null}
          </div>

          {/* Categorized Mistake List */}
          {speedAccMatrix.length > 0 ? (
            <div className="card tabular" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontSize: 14 }}>全科「速度 × 正确率」四象限诊断</strong>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>近 30 天</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {speedAccMatrix.map((row) => {
                  const toneColor =
                    row.quadrant === 'slow_wrong'
                      ? 'var(--bad)'
                      : row.quadrant === 'fast_wrong' || row.quadrant === 'slow_right'
                        ? 'var(--warn)'
                        : 'var(--good)';
                  const routeObj: PracticeRoute =
                    row.routeHint === 'verbal_micro'
                      ? { view: 'idioms', initialMode: 'pair_nuance' }
                      : row.routeHint === 'judgment_micro'
                        ? { view: 'judgment', initialMode: 'logic_breakthrough' }
                        : row.routeHint === 'data_analysis'
                          ? { view: 'data_analysis' }
                          : row.routeHint === 'basic_calc'
                            ? { view: 'basic_calc' }
                            : row.routeHint === 'common_sense'
                              ? { view: 'common_sense' }
                              : row.routeHint === 'shenlun'
                                ? { view: 'shenlun' }
                                : { view: 'cognitive_radar' };
                  return (
                    <div key={row.subjectKey} className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <strong style={{ fontSize: 13 }}>{row.label}</strong>
                          <span style={{ fontSize: 10.5, fontWeight: 700, color: toneColor }}>{row.quadrantLabel}</span>
                        </div>
                        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          <strong style={{ color: toneColor }}>{row.accuracy}%</strong> · 均{row.avgSec}s/题 · {row.attempts}题
                        </span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{row.suggestion}</span>
                        {onJumpPracticeRoute ? (
                          <button
                            type="button"
                            className="chip chip--active"
                            style={{ fontSize: 11, padding: '3px 9px', flexShrink: 0 }}
                            onClick={() => onJumpPracticeRoute(routeObj)}
                          >
                            加练
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="card" style={{ padding: 14 }}>
            {filteredMistakes.length === 0 ? (
              <div style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-muted)', padding: '26px 0' }}>
                当前分类下暂无错题记录
              </div>
            ) : (
              <div className="tablet-2col" style={{ gap: 10 }}>
                {filteredMistakes.slice(currentMistakePage * MISTAKE_PAGE_SIZE, (currentMistakePage + 1) * MISTAKE_PAGE_SIZE).map((m) => {
                  const srs = formatMistakeSrsBadge(m, nowMs);
                  const expanded = expandedMistake === m.id;
                  return (
                  <div key={m.id} className="surface-pill" style={{ padding: 14, borderRadius: 18 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {batchMode ? (
                          <input
                            type="checkbox"
                            aria-label={`选择错题 ${m.subTypeLabel}`}
                            checked={selectedIds.has(m.id)}
                            onChange={(e) => {
                              setSelectedIds((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(m.id);
                                else next.delete(m.id);
                                return next;
                              });
                            }}
                          />
                        ) : null}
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
                        <span
                          className="tabular"
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            color: srs.color,
                            background: srs.bg,
                            padding: '2px 7px',
                            borderRadius: 999,
                          }}
                        >
                          {srs.label}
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
                    <button
                      type="button"
                      aria-expanded={expanded}
                      className="subject-list-toggle"
                      onClick={() => setExpandedMistake(expanded ? null : m.id)}
                      style={{ marginTop: 8, padding: 0, border: 0, background: 'transparent', color: 'var(--text)', textAlign: 'left', fontSize: 14, fontWeight: 700, width: '100%', overflowWrap: 'anywhere', cursor: 'pointer' }}
                    >
                      <span style={expanded ? undefined : { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{m.prompt}</span>
                      <span style={{ color: 'var(--accent)', fontSize: 12 }}>{expanded ? '收起' : '展开题目与解析'}</span>
                    </button>
                    {expanded ? <>
                    {m.materialText ? <p style={{ fontSize: 12, whiteSpace: 'pre-wrap' }}>{m.materialText}</p> : null}
                    {m.questionSnapshot?.options ? <ol style={{ fontSize: 12, paddingInlineStart: 20 }}>{m.questionSnapshot.options.map(option => <li key={option.id}>{option.label}</li>)}</ol> : null}
                    <div className="tabular" style={{ fontSize: 12.5, marginTop: 5 }}>
                      <span style={{ color: m.uncertain ? 'var(--accent)' : 'var(--bad)' }}>{m.uncertain ? '待巩固' : '错填'}　{m.userAnswer}</span>
                      {' ｜ '}
                      <span style={{ color: 'var(--good)', fontWeight: 700 }}>正解：{m.expectedAnswer}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                      {m.explanation}
                    </div>
                    {onSetMistakeCauseTag ? (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 8 }}>
                        {[...new Set([...getMistakeCauseTags(m.category), ...(m.causeTag ? [m.causeTag] : [])])].map((tag) => {
                          const active = m.causeTag === tag;
                          return (
                            <button
                              key={tag}
                              type="button"
                              className={`chip ${active ? 'active' : ''}`}
                              style={{ padding: '3px 8px', fontSize: 10 }}
                              onClick={() => onSetMistakeCauseTag(m.id, active ? undefined : tag)}
                            >
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}
                    {m.questionSnapshot ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                      <button type="button" className="chip" disabled={Boolean(retryDraft.saved)} onClick={() => launchRetryForMistakes([m], '原题重练')}>重练原题</button>
                      {related.length > 0 ? <button type="button" className="chip" disabled={Boolean(retryDraft.saved)} onClick={() => startRound(related, `同考点补练 · ${m.questionSnapshot?.formula || m.subTypeLabel}`)}>同考点补练（{related.length} 题）</button> : null}
                    </div> : null}
                    {(() => {
                      const links = buildKnowledgeLinksForMistake(m);
                      if (links.length === 0) return null;
                      return (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                          {links.map((lk) => (
                            <button
                              key={lk.id}
                              type="button"
                              className="chip"
                              style={{ fontSize: 11, padding: '4px 10px' }}
                              onClick={() => {
                                if (lk.kind === 'radio') {
                                  setConfusionView('audio');
                                  return;
                                }
                                if (lk.kind === 'idiom_search' && onJumpPracticeRoute) {
                                  onJumpPracticeRoute({
                                    view: 'idioms',
                                    initialMode: 'confusable',
                                    initialConfusableQuery: lk.query,
                                  });
                                  return;
                                }
                                if (lk.routeHint && onJumpPracticeRoute) {
                                  const [v, sub] = lk.routeHint.split(':');
                                  if (v === 'idioms') {
                                    onJumpPracticeRoute({
                                      view: 'idioms',
                                      initialMode: sub as 'pair_nuance' | 'reading_structure',
                                    });
                                    return;
                                  }
                                  if (v === 'judgment') {
                                    onJumpPracticeRoute({
                                      view: 'judgment',
                                      initialMode: sub as 'analogy_secondary' | 'def_component' | 'logic_translation' | 'feature_trigger',
                                    });
                                    return;
                                  }
                                  if (v === 'theory') {
                                    onJumpPracticeRoute({ view: 'theory', initialSection: 'redblue' });
                                    return;
                                  }
                                  if (v === 'data_analysis') {
                                    onJumpPracticeRoute({ view: 'data_analysis', initialMode: 'full_set' });
                                    return;
                                  }
                                  if (v === 'shenlun') {
                                    onJumpPracticeRoute({ view: 'shenlun', initialTab: 'anhui' });
                                    return;
                                  }
                                }
                                setTargetedMicro(recommendTargetedMicroDrill([m], 5));
                              }}
                            >
                              {lk.label}
                            </button>
                          ))}
                        </div>
                      );
                    })()}
                    <TransferStatusText status={transferPlan?.statusByMistake.get(m.id)} />
                    </> : null}
                  </div>
                  );
                })}
              </div>
            )}
            {mistakePageCount > 1 ? (
              <nav className="subject-pagination" aria-label="错题分页">
                <button type="button" className="btn btn-tonal btn-pill" disabled={currentMistakePage === 0} onClick={() => { setMistakePage(currentMistakePage - 1); setExpandedMistake(null); }}>上一页</button>
                <span className="tabular" aria-live="polite">{currentMistakePage + 1} / {mistakePageCount}</span>
                <button type="button" className="btn btn-tonal btn-pill" disabled={currentMistakePage + 1 >= mistakePageCount} onClick={() => { setMistakePage(currentMistakePage + 1); setExpandedMistake(null); }}>下一页</button>
              </nav>
            ) : null}
          </div>
        </>
      )}

      {/* ===================== 3. 练习历史时间轴 ===================== */}
      {section === 'history' && (
        <ReviewHistorySection
          categories={CATEGORY_META}
          selectedCategory={historyCat}
          groupedHistory={groupedHistory}
          onSelectCategory={setHistoryCat}
          getCategoryColor={getCategoryColor}
        />
      )}

      {/* Mock Exam Entry iOS Bottom Sheet */}
      {mockSheetOpen ? (
        <Suspense fallback={null}>
          <MockExamSheet
            open={mockSheetOpen}
            onClose={() => setMockSheetOpen(false)}
            onSave={onAddMockExam}
          />
        </Suspense>
      ) : null}
      <StudyPosterModal
        open={posterOpen}
        nickname={payload.profile?.nickname ?? '上岸伙伴'}
        targetExamName={preferences.targetExamName}
        daysLeft={computeDaysUntil(preferences.targetExamDate)}
        summary={summary}
        dualTrends={dualTrends}
        activeDays={weeklyGrowth.activeDays}
        streakDays={readCheckIn(payload).streakDays}
        onClose={() => setPosterOpen(false)}
      />
      {cheatbookPreview ? (
        <div className="modal-backdrop cheatbook-print-overlay" onClick={() => setCheatbookPreview(null)}>
          <div
            className="modal-sheet cheatbook-print-sheet"
            style={{ maxWidth: 640, maxHeight: '86vh', display: 'flex', flexDirection: 'column', gap: 10 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-grabber cheatbook-print-hide" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 16 }}>考前 7 天专属易错手册</strong>
              <div className="cheatbook-print-hide" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-soft btn-pill"
                  style={{ fontSize: 12, padding: '5px 10px' }}
                  onClick={() => {
                    void navigator.clipboard?.writeText(cheatbookPreview.markdown).then(() => {
                      setExportToast('已复制考前易错手册全文');
                      window.setTimeout(() => setExportToast(''), 2200);
                    });
                  }}
                >
                  复制全文
                </button>
                <button
                  type="button"
                  className="btn btn-tonal btn-pill"
                  style={{ fontSize: 12, padding: '5px 10px' }}
                  onClick={() => {
                    document.body.classList.add('printing-cheatbook');
                    const cleanup = () => {
                      document.body.classList.remove('printing-cheatbook');
                      window.removeEventListener('afterprint', cleanup);
                    };
                    window.addEventListener('afterprint', cleanup);
                    window.print();
                    window.setTimeout(cleanup, 1000);
                  }}
                >
                  打印 / 存 PDF
                </button>
                <button
                  type="button"
                  className="btn btn-soft btn-pill"
                  style={{ fontSize: 12, padding: '5px 10px' }}
                  onClick={() => setCheatbookPreview(null)}
                >
                  关闭
                </button>
              </div>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              未斩错题 {cheatbookPreview.stats.mistakeCount} 题 · 薄弱高频词 {cheatbookPreview.stats.weakIdiomCount} 个 · 自录词条 {cheatbookPreview.stats.customWordCount} 条 · 讲义薄弱 {cheatbookPreview.stats.weakLectureCount} 节
            </div>
            <pre
              className="cheatbook-print-pre"
              style={{
                margin: 0,
                flex: 1,
                overflowY: 'auto',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                fontSize: 12,
                lineHeight: 1.7,
                padding: 12,
                borderRadius: 14,
                background: 'var(--surface-alt)',
                color: 'var(--text)',
                fontFamily: 'inherit',
              }}
            >
              {cheatbookPreview.markdown}
            </pre>
          </div>
        </div>
      ) : null}
    </div>
  );
};
