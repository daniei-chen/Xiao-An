import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  Flame,
  Headphones,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  AuxiliaryDrillPrefs,
  AuxiliaryStudyState,
  DesiredRetention,
  FsrsRating,
  MistakeItem,
  PracticeRecord,
  SmartRadioChannel,
  SyncPayload,
  UniversalRescueKind,
  UserPreferences,
  buildDailyCoachPrescription,
  buildDailyGoldenCombo,
  buildFragmentMixBatch,
  buildSmartRadioChannels,
  buildUniversalTransferPlan,
  computeCircadianRhythm,
  computeDailyGoalProgress,
  computeForgettingForecast,
  computeMistakeQuadrants,
  computeScorePrediction,
  computeUniversalRescueQueue,
  computeWeaknessRanking,
  normalizeDesiredRetention,
  recommendTargetedMicroDrill,
  scheduleFsrsCardPro,
} from '@xingce/core';
import { AudioStudyPlayer } from '../components/AudioStudyPlayer';
import { FsrsForecastBarChart } from '../components/FsrsForecastBarChart';
import { MicroDrillItem, MicroDrillRunner } from '../components/MicroDrillRunner';
import { UnifiedFsrsRecorder } from '../hooks/useUnifiedDrillFeedback';
import type { PracticeRoute } from './PracticeHome';
import { triggerHaptic, registerBackHandler } from '../utils/nativeBridge';

const ReflexSprintModal = lazy(() =>
  import('../components/ReflexSprintModal').then((m) => ({ default: m.ReflexSprintModal }))
);

interface CognitiveRadarPageProps {
  payload: SyncPayload;
  autoOpenSprint?: boolean;
  autoOpenRadio?: boolean;
  onPullTomorrowFsrs?: (cardIds: string[]) => void;
  onSaveFsrsState: (state: ReturnType<typeof scheduleFsrsCardPro>) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onRateFsrsExact?: (cardId: string, rating: FsrsRating) => void;
  onSaveMemoryCard?: (card: { front: string; back: string; tag: string; source?: string }) => void;
  onUpdateAuxiliaryState?: (updater: (prev: AuxiliaryStudyState) => AuxiliaryStudyState) => void;
  onUpdatePrefs?: (patch: Partial<UserPreferences>) => void;
  onOpenMistakes?: (filterHint?: string) => void;
  onJumpPracticeRoute?: (route: PracticeRoute) => void;
  onOpenFirstAid?: () => void;
  onCompleteSession?: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  onMistake?: (mistake: MistakeItem) => void;
  onBack: () => void;
}

const QUANT_CATS = new Set(['basic_calc', 'data_analysis', 'one_table', 'number_series', 'quant_templates']);
const VERBAL_CATS = new Set(['idioms', 'common_sense', 'theory', 'shenlun']);
const CIRCADIAN_SLOTS = [
  { label: '清晨', hoursHint: '05–08时', test: (h: number) => h >= 5 && h < 8 },
  { label: '上午', hoursHint: '08–12时', test: (h: number) => h >= 8 && h < 12 },
  { label: '午间', hoursHint: '12–14时', test: (h: number) => h >= 12 && h < 14 },
  { label: '下午', hoursHint: '14–18时', test: (h: number) => h >= 14 && h < 18 },
  { label: '晚间', hoursHint: '18–22时', test: (h: number) => h >= 18 && h < 22 },
  { label: '深夜', hoursHint: '22–05时', test: (h: number) => h >= 22 || h < 5 },
];

const KIND_FILTERS: { id: UniversalRescueKind | 'all'; label: string }[] = [
  { id: 'all', label: '全科' },
  { id: 'mistake', label: '错题' },
  { id: 'idiom', label: '高频词' },
  { id: 'custom_idiom', label: '个人词' },
  { id: 'custom_memory_card', label: '私人卡' },
  { id: 'custom_cloze', label: '蓝字笔记' },
  { id: 'theory', label: '政治' },
  { id: 'common_sense_card', label: '常识' },
  { id: 'shenlun_term', label: '申论' },
  { id: 'lecture_weak', label: '讲义' },
];

const RETENTION_OPTIONS: { value: DesiredRetention; label: string }[] = [
  { value: 0.85, label: '85% 省力' },
  { value: 0.9, label: '90% 标准' },
  { value: 0.95, label: '95% 高强' },
];

function readWeakLectureIds(payload?: SyncPayload): string[] {
  const fromAux = payload?.auxiliaryState?.lectureWeakIds;
  if (Array.isArray(fromAux) && fromAux.length > 0) return fromAux;
  try {
    const raw = localStorage.getItem('xiaoan_lecture_weak_v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function findBestSlotLabel(records: PracticeRecord[], cats: Set<string>): string {
  const scored = CIRCADIAN_SLOTS.map((slot) => {
    const list = records.filter((r) => cats.has(r.category) && slot.test(new Date(r.timestamp).getHours()));
    const questions = list.reduce((s, r) => s + r.totalCount, 0);
    const correct = list.reduce((s, r) => s + r.correctCount, 0);
    return {
      label: slot.label,
      hoursHint: slot.hoursHint,
      questions,
      acc: questions > 0 ? Math.round((correct / questions) * 100) : 0,
    };
  })
    .filter((s) => s.questions >= 3)
    .sort((a, b) => b.acc - a.acc || b.questions - a.questions);
  if (scored.length === 0) return '样本积累中';
  const top = scored[0];
  return `${top.label} (${top.hoursHint}) · ${top.acc}%`;
}

export const CognitiveRadarPage: React.FC<CognitiveRadarPageProps> = ({
  payload,
  autoOpenSprint = false,
  autoOpenRadio = false,
  onPullTomorrowFsrs,
  onSaveFsrsState,
  onRecordFsrs,
  onSaveMemoryCard,
  onUpdateAuxiliaryState,
  onUpdatePrefs,
  onOpenMistakes,
  onJumpPracticeRoute,
  onOpenFirstAid,
  onCompleteSession,
  onMistake,
  onBack,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [revealed, setRevealed] = useState(false);
  const [sprintModalOpen, setSprintModalOpen] = useState(Boolean(autoOpenSprint));
  const [filterKind, setFilterKind] = useState<UniversalRescueKind | 'all'>('all');
  const [sprintActive, setSprintActive] = useState(false);
  const [sprintRemain, setSprintRemain] = useState(90);
  const [sprintDone, setSprintDone] = useState(0);
  const [cockpitTab, setCockpitTab] = useState<'coach' | 'golden'>('coach');
  const [fragmentMixItems, setFragmentMixItems] = useState<MicroDrillItem[] | null>(null);
  const [mixTitle, setMixTitle] = useState('3 分钟碎片混刷');
  const [radioChannels, setRadioChannels] = useState<SmartRadioChannel[] | null>(null);
  const [onboardExam, setOnboardExam] = useState<'国考' | '安徽省考' | '其他省考'>('安徽省考');
  const [onboardGoal, setOnboardGoal] = useState<number>(20);
  const dailyGoal = useMemo(
    () => computeDailyGoalProgress(payload.records, payload.auxiliaryState?.drillPrefs?.dailyGoalQuestions),
    [payload.records, payload.auxiliaryState?.drillPrefs?.dailyGoalQuestions]
  );
  const sprintMode = Boolean(payload.auxiliaryState?.drillPrefs?.sprintMode);
  const comboMinutes = payload.auxiliaryState?.drillPrefs?.dailyComboMinutes ?? 10;
  const [extraAssets, setExtraAssets] = useState<{
    commonSenseCards: { id: string; category: string; title: string; subtitle: string; keyPoint: string }[];
    shenlunTerms: { id: string; spoken: string; formal: string; domain?: string }[];
    lectureWeakTopics: { id: string; title: string; partTitle?: string; summary?: string }[];
  }>({ commonSenseCards: [], shenlunTerms: [], lectureWeakTopics: [] });

  const desiredRetention = normalizeDesiredRetention(payload.preferences?.fsrsDesiredRetention ?? 0.9);

  const startFragmentMix = (customCount = 10, label = '3 分钟碎片混刷') => {
    triggerHaptic('light');
    setMixTitle(label);
    setFragmentMixItems(buildFragmentMixBatch(customCount));
  };

  const startLunchDrill = () => {
    triggerHaptic('light');
    const rec = recommendTargetedMicroDrill(payload.mistakes, 12);
    setMixTitle(`午休 8 分钟 · ${rec.title}`);
    setFragmentMixItems(rec.items.length > 0 ? rec.items : buildFragmentMixBatch(12));
  };

  const startBedtimeRadio = () => {
    triggerHaptic('light');
    void Promise.all([
      import('@xingce/core/theoryV020Data'),
      import('@xingce/core/commonSenseCards'),
      import('@xingce/core/shenlun'),
      import('@xingce/core/readingFragments'),
      import('@xingce/core/v070ReflexHumanities'),
      import('@xingce/core/cheatsheet'),
    ]).then(([theoryMod, csMod, shenlunMod, readingMod, humMod, cheatMod]) => {
      const channels = buildSmartRadioChannels(payload, {
        redBlueCards: (theoryMod.THEORY_RED_BLUE_CARDS ?? []).map((rb) => ({
          id: rb.id,
          tag: rb.topicTag,
          statement: rb.concept,
          verdict: true,
          correction: `${rb.blueAccurate}（陷阱：${rb.redTrap}）`,
        })),
        commonCards: (csMod.COMMON_SENSE_COMPARE_CARDS ?? []).slice(0, 24).map((c) => ({
          id: c.id,
          title: c.title,
          subtitle: c.domain,
          keyPoint: `${c.leftLabel} vs ${c.rightLabel}：${c.distinctionTip}`,
        })),
        shenlunTerms: (shenlunMod.FORMAL_TERM_PAIRS ?? []).map((t) => ({
          id: t.id,
          spoken: t.casual,
          formal: t.formal,
          domain: t.scene,
        })),
        confusablePairs: (readingMod.CONFUSABLE_WORD_PAIRS ?? []).slice(0, 30).map((g) => ({
          id: g.id,
          words: [g.left, g.right],
          diff: g.focus,
          tip: g.quickTip,
        })),
        legalCards: (humMod.LEGAL_NUMBERS_SUBJECTS_CARDS ?? []).map((c) => ({
          id: c.id,
          title: c.front,
          category: c.domain,
          numbers: c.trapNote,
          rule: c.back,
          source: c.lawSource,
        })),
        formulas: (cheatMod.CORE_FORMULAS ?? []).map((f) => ({
          id: f.id,
          name: f.name,
          category: f.group,
          formula: f.formula,
          pitfall: f.trick,
        })),
        docBlocks: (humMod.SHENLUN_DOC_BLOCK_CARDS ?? []).map((d) => ({
          id: d.id,
          docType: d.stage,
          title: d.scene,
          formatRule: `${d.front} → ${d.back}`,
          pitfall: d.exampleSentence,
        })),
      });
      setRadioChannels(channels);
    });
  };

  useEffect(() => {
    if (autoOpenSprint) setSprintModalOpen(true);
  }, [autoOpenSprint]);

  useEffect(() => {
    if (autoOpenRadio) startBedtimeRadio();
  }, [autoOpenRadio]);

  useEffect(() => {
    return registerBackHandler(() => {
      onBack();
      return true;
    });
  }, [onBack]);

  useEffect(() => {
    const needExtra =
      filterKind === 'common_sense_card' ||
      filterKind === 'shenlun_term' ||
      filterKind === 'lecture_weak' ||
      (payload.shenlunSavedIds?.length ?? 0) > 0 ||
      readWeakLectureIds(payload).length > 0;
    if (!needExtra) return;
    if (extraAssets.commonSenseCards.length > 0 && extraAssets.shenlunTerms.length > 0) return;

    let cancelled = false;
    Promise.all([
      import('@xingce/core/commonSenseCards'),
      import('@xingce/core/shenlun'),
      import('@xingce/core/markLecture'),
    ]).then(([csMod, shenlunMod, lectureMod]) => {
      if (cancelled) return;
      const weakSet = new Set(readWeakLectureIds(payload));
      const csCards = [
        ...(csMod.COMMON_SENSE_TIMELINE_CARDS ?? []).slice(0, 20).map((c) => ({
          id: c.id,
          category: c.era,
          title: `${c.year} · ${c.event}`,
          subtitle: c.significance,
          keyPoint: `${c.significance}｜考点：${c.examPoint}`,
        })),
        ...(csMod.COMMON_SENSE_COMPARE_CARDS ?? []).slice(0, 20).map((c) => ({
          id: c.id,
          category: c.domain,
          title: c.title,
          subtitle: `${c.leftLabel} vs ${c.rightLabel}`,
          keyPoint: `${c.leftLabel}：${c.leftDetail}｜${c.rightLabel}：${c.rightDetail}｜辨析：${c.distinctionTip}`,
        })),
      ];
      const shenlunTerms = (shenlunMod.FORMAL_TERM_PAIRS ?? []).map((t) => ({
        id: t.id,
        spoken: t.casual,
        formal: t.formal,
        domain: t.scene,
      }));
      const weakTopics: { id: string; title: string; partTitle?: string; summary?: string }[] = [];
      for (const part of lectureMod.MARK_LECTURE_PARTS ?? []) {
        for (const topic of part.topics ?? []) {
          if (weakSet.has(topic.id)) {
            weakTopics.push({
              id: topic.id,
              title: topic.title,
              partTitle: part.partTitle,
              summary: `${part.partLabel}·${topic.topicLabel}（第${topic.page}页 · ${topic.blankCount}处关键点）`,
            });
          }
        }
      }
      setExtraAssets({
        commonSenseCards: csCards,
        shenlunTerms,
        lectureWeakTopics: weakTopics,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [filterKind, payload.shenlunSavedIds?.length, extraAssets.commonSenseCards.length, extraAssets.shenlunTerms.length]);

  const rescueQueue = useMemo(
    () =>
      computeUniversalRescueQueue(payload, nowMs, {
        filterKind,
        limit: 16,
        desiredRetention,
        commonSenseCards: extraAssets.commonSenseCards,
        shenlunTerms: extraAssets.shenlunTerms,
        lectureWeakTopics: extraAssets.lectureWeakTopics,
      }),
    [payload, nowMs, filterKind, desiredRetention, extraAssets]
  );

  const forecast = useMemo(
    () =>
      computeForgettingForecast(payload, nowMs, 14, {
        commonSenseCards: extraAssets.commonSenseCards,
        shenlunTerms: extraAssets.shenlunTerms,
        lectureWeakTopics: extraAssets.lectureWeakTopics,
      }),
    [payload, nowMs, extraAssets]
  );

  const quadrants = useMemo(
    () => computeMistakeQuadrants(payload.mistakes, payload.fsrsStates, nowMs),
    [payload.mistakes, payload.fsrsStates, nowMs]
  );

  const prediction = useMemo(
    () => computeScorePrediction(payload.records, payload.mistakes, payload.mockExams),
    [payload.records, payload.mistakes, payload.mockExams]
  );

  const circadian = useMemo(
    () => computeCircadianRhythm(payload.records, payload.focusSessions),
    [payload.records, payload.focusSessions]
  );

  const dueMistakesCount = useMemo(
    () => payload.mistakes.filter((m) => !m.mastered && (!m.nextReviewAt || m.nextReviewAt <= nowMs)).length,
    [payload.mistakes, nowMs]
  );

  const dueTransferCount = useMemo(
    () => buildUniversalTransferPlan(payload.mistakes, nowMs).queue.length,
    [payload.mistakes, nowMs]
  );

  const weaknessList = useMemo(() => computeWeaknessRanking(payload.records), [payload.records]);
  const coachPrescription = useMemo(() => buildDailyCoachPrescription(payload), [payload]);
  const goldenCombo = useMemo(
    () =>
      buildDailyGoldenCombo({
        minutes: comboMinutes,
        rescueCount: rescueQueue.length,
        weakLabel: weaknessList[0]?.label,
        sprintMode,
        todayAnswered: dailyGoal.todayDone,
        dailyGoal: dailyGoal.goal,
        pendingMistakeCount: payload.mistakes.filter((m) => !m.mastered || m.uncertain).length,
      }),
    [comboMinutes, rescueQueue.length, weaknessList, sprintMode, dailyGoal.todayDone, dailyGoal.goal, payload.mistakes]
  );

  const quantBestSlot = useMemo(() => findBestSlotLabel(payload.records, QUANT_CATS), [payload.records]);
  const verbalBestSlot = useMemo(() => findBestSlotLabel(payload.records, VERBAL_CATS), [payload.records]);

  const topCard = rescueQueue[0];

  const handleRateCard = useCallback(
    (rating: FsrsRating) => {
      if (!topCard) return;
      triggerHaptic('light');
      const prev = payload.fsrsStates?.[topCard.id];
      const next = scheduleFsrsCardPro(prev, rating, Date.now(), topCard.id, desiredRetention);
      onSaveFsrsState(next);
      setRevealed(false);
      setNowMs(Date.now());
      if (sprintActive) setSprintDone((c) => c + 1);
    },
    [topCard, payload.fsrsStates, desiredRetention, onSaveFsrsState, sprintActive]
  );

  useEffect(() => {
    if (!sprintActive) return;
    if (sprintRemain <= 0) {
      setSprintActive(false);
      return;
    }
    const timer = window.setInterval(() => {
      setSprintRemain((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sprintActive, sprintRemain]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (!topCard) return;
      if (e.code === 'Space' && !revealed) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4')) {
        e.preventDefault();
        handleRateCard(Number(e.key) as FsrsRating);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [topCard, revealed, handleRateCard]);

  // Build SVG 6-axis radar coordinates
  const radarPoints = useMemo(() => {
    const cx = 120;
    const cy = 110;
    const maxR = 78;
    return prediction.axes.map((ax, i) => {
      const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const ratio = Math.max(0.15, Math.min(1, ax.score / 100));
      const textAnchor: 'start' | 'middle' | 'end' = cos > 0.25 ? 'start' : cos < -0.25 ? 'end' : 'middle';
      return {
        ...ax,
        x: cx + cos * maxR * ratio,
        y: cy + sin * maxR * ratio,
        lx: cx + cos * (maxR + (Math.abs(cos) > 0.25 ? 10 : 0)),
        ly: cy + sin * (maxR + (Math.abs(cos) > 0.25 ? 8 : 16)),
        textAnchor,
      };
    });
  }, [prediction]);

  const polygonStr = radarPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const maxDailyDue = Math.max(1, ...forecast.dailyForecast.map((d) => d.dueCount));

  if (radioChannels) {
    return (
      <AudioStudyPlayer
        title="睡前 5 分钟磨耳朵"
        backLabel="雷达"
        items={radioChannels[0]?.items ?? []}
        channels={radioChannels}
        initialChannelId="today_mistakes"
        onRateFsrs={(itemId, known) => onRecordFsrs?.(`radio:${itemId}`, { correct: known, elapsedSec: known ? 3 : 8 })}
        onBack={() => setRadioChannels(null)}
      />
    );
  }

  if (fragmentMixItems) {
    return (
      <MicroDrillRunner
        title={mixTitle}
        backLabel="雷达"
        category="idioms"
        subType="fragment_mix_10"
        items={fragmentMixItems}
        soundEnabled={Boolean(payload.preferences?.soundEnabled)}
        defaultFastFlow
        drillPrefs={payload.auxiliaryState?.drillPrefs}
        seenIds={payload.auxiliaryState?.microSeenIds}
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
        onToggleSound={
          onUpdatePrefs
            ? () => onUpdatePrefs({ soundEnabled: !payload.preferences?.soundEnabled })
            : undefined
        }
        onCompleteSession={(rec, mis) => onCompleteSession?.(rec, mis)}
        onMistake={onMistake}
        onRestart={() => startFragmentMix(10, mixTitle)}
        onExit={() => setFragmentMixItems(null)}
      />
    );
  }

  return (
    <div className="app-shell app-shell--no-tab">
      <div className="ios-nav-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <button
          type="button"
          className="btn"
          style={{ background: 'transparent', color: 'var(--accent)', padding: '4px 6px', fontSize: 14, boxShadow: 'none' }}
          onClick={onBack}
        >
          <ChevronLeft size={18} /> 返回
        </button>
        <span style={{ fontSize: 16, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Activity size={16} color="var(--accent)" /> FSRS-5 Pro &amp; 分数预测
        </span>
        {onOpenFirstAid ? (
          <button
            type="button"
            className="btn"
            style={{ background: 'transparent', color: 'var(--accent)', padding: '4px 6px', fontSize: 13, boxShadow: 'none' }}
            onClick={() => {
              triggerHaptic('light');
              onOpenFirstAid();
            }}
          >
            急救包
          </button>
        ) : (
          <span style={{ width: 48 }} />
        )}
      </div>

      {/* -1. 15s First-Run Calibration Card (only for fresh local users) */}
      {payload.records.length === 0 && !payload.auxiliaryState?.onboardingDone ? (
        <div className="card" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong style={{ fontSize: 14 }}>15 秒定制你的每日备考目标</strong>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ fontSize: 11, padding: '2px 8px' }}
              onClick={() => onUpdateAuxiliaryState?.((prev) => ({ ...prev, onboardingDone: true }))}
            >
              暂不设置
            </button>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(['安徽省考', '国考', '其他省考'] as const).map((ex) => (
              <button
                key={ex}
                type="button"
                className={`chip ${onboardExam === ex ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '4px 10px' }}
                onClick={() => setOnboardExam(ex)}
              >
                2027 {ex}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 6 }}>
              {[10, 20, 30].map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`chip ${onboardGoal === g ? 'chip--active' : ''}`}
                  style={{ fontSize: 12, padding: '4px 10px' }}
                  onClick={() => setOnboardGoal(g)}
                >
                  每天 {g} 题
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ fontSize: 12, padding: '6px 14px' }}
              onClick={() => {
                triggerHaptic('success');
                const examName =
                  onboardExam === '国考'
                    ? '2027年国考(预计)'
                    : onboardExam === '安徽省考'
                      ? '2027安徽省考'
                      : '2027省考联考';
                const examDate = onboardExam === '国考' ? '2026-11-29' : '2027-03-14';
                onUpdatePrefs?.({ targetExamName: examName, targetExamDate: examDate });
                onUpdateAuxiliaryState?.((prev) => ({
                  ...prev,
                  onboardingDone: true,
                  drillPrefs: { ...(prev.drillPrefs ?? {}), dailyGoalQuestions: onboardGoal },
                }));
              }}
            >
              保存并开始
            </button>
          </div>
        </div>
      ) : null}

      {/* 1. FSRS-5 Pro Universal Rescue + 90s Sprint (First-Screen Visual Anchor) */}
      <div className="card card-blue" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Flame size={15} color="var(--warn)" /> 全域遗忘抢救队列
          </strong>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`chip ${sprintActive ? 'active' : ''}`}
              style={{ fontSize: 11, padding: '4px 10px' }}
              onClick={() => {
                triggerHaptic('light');
                if (sprintActive) {
                  setSprintActive(false);
                } else {
                  setSprintRemain(90);
                  setSprintDone(0);
                  setSprintActive(true);
                }
              }}
            >
              <Zap size={12} /> {sprintActive ? `${sprintRemain}s · 已刷 ${sprintDone}` : '90 秒冲刺'}
            </button>
            <span className="chip active tabular" style={{ fontSize: 11, padding: '4px 10px' }}>
              待抢救 {rescueQueue.length} 项
            </span>
          </div>
        </div>

        {/* 7-Kind Filter Chips */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {KIND_FILTERS.map((k) => (
            <button
              key={k.id}
              type="button"
              className={`chip ${filterKind === k.id ? 'active' : ''}`}
              style={{ fontSize: 11, padding: '4px 10px' }}
              onClick={() => {
                setFilterKind(k.id);
                setRevealed(false);
              }}
            >
              {k.label}
            </button>
          ))}
        </div>

        {/* Target Retention Selector */}
        {onUpdatePrefs ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>目标记忆留存率</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {RETENTION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`chip ${desiredRetention === opt.value ? 'active' : ''}`}
                  style={{ fontSize: 11, padding: '3px 8px' }}
                  onClick={() => onUpdatePrefs({ fsrsDesiredRetention: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {topCard ? (
          <>
            <div style={{ background: 'var(--surface-elevated)', padding: 14, borderRadius: 14, border: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)' }}>
                <span>{topCard.kindLabel} · {topCard.dueLabel}</span>
                <span className="tabular">提取率 {Math.round(topCard.retrievability * 100)}%</span>
              </div>
              <div style={{ fontSize: 20, fontWeight: 800, marginTop: 6 }}>{topCard.title}</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>{topCard.subtitle}</div>
              {revealed ? (
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)', fontSize: 13, lineHeight: 1.5, color: 'var(--accent)', fontWeight: 600 }}>
                  {topCard.answer}
                </div>
              ) : null}
            </div>

            {!revealed ? (
              <button type="button" className="btn btn-primary btn-pill" style={{ width: '100%', padding: 11, fontSize: 14 }} onClick={() => setRevealed(true)}>
                <Eye size={15} /> 回忆并翻开答案（Space）
              </button>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {(
                  [
                    { r: 1 as FsrsRating, label: '1 重来', color: 'var(--bad)' },
                    { r: 2 as FsrsRating, label: '2 困难', color: 'var(--warn)' },
                    { r: 3 as FsrsRating, label: '3 良好', color: 'var(--accent)' },
                    { r: 4 as FsrsRating, label: '4 秒记', color: 'var(--good)' },
                  ]
                ).map((btn) => (
                  <button
                    key={btn.r}
                    type="button"
                    className="btn btn-tonal btn-pill"
                    style={{ fontSize: 12, padding: '9px 6px', color: btn.color }}
                    onClick={() => handleRateCard(btn.r)}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="clear-zero-badge">
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--good)' }}>✓ 今日临界抢救已清零</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              当前筛选下没有跌破留存线的条目；新错题、慢题与讲义薄弱专题会自动进入下次 FSRS 调度。
            </div>
            {onOpenMistakes ? (
              <button
                type="button"
                className="btn btn-tonal btn-pill"
                style={{ padding: '8px 14px', fontSize: 13, marginTop: 4 }}
                onClick={() => onOpenMistakes?.()}
              >
                去复盘错题本 <ChevronRight size={14} />
              </button>
            ) : null}
          </div>
        )}

        {onOpenMistakes && (dueMistakesCount > 0 || dueTransferCount > 0) ? (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              padding: '8px 12px',
              borderRadius: 14,
              background: 'var(--surface-elevated)',
              border: '1px solid var(--border)',
            }}
          >
            <span className="tabular" style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>
              全科复盘联动：到期错题 {dueMistakesCount} · 隔天迁移 {dueTransferCount}
            </span>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ padding: '5px 11px', fontSize: 12, flexShrink: 0 }}
              onClick={() => onOpenMistakes?.()}
            >
              去处理
            </button>
          </div>
        ) : null}
      </div>

      {/* 2. Today 3-Second Flow Cockpit + Unified Prescription Switcher */}
      <div className="card" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Zap size={15} color="var(--accent)" /> 此刻开刷 · 3 秒进入心流
          </strong>
          <span className="tabular" style={{ fontSize: 11, fontWeight: 700, color: dailyGoal.achieved ? 'var(--good)' : 'var(--accent)' }}>
            {dailyGoal.achieved ? `今日达标 ${dailyGoal.todayDone}/${dailyGoal.goal} 题 ✓` : `今日已刷 ${dailyGoal.todayDone} / ${dailyGoal.goal} 题`}
          </span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div
            role="progressbar"
            aria-label="今日刷题目标进度"
            aria-valuenow={dailyGoal.pct}
            aria-valuemin={0}
            aria-valuemax={100}
            style={{ width: '100%', height: 6, borderRadius: 999, background: 'var(--surface-alt)', overflow: 'hidden' }}
          >
            <div
              style={{
                width: `${dailyGoal.pct}%`,
                height: '100%',
                borderRadius: 999,
                background: dailyGoal.achieved ? 'var(--good)' : 'var(--accent)',
                transition: 'width 0.25s ease',
              }}
            />
          </div>
          {onUpdateAuxiliaryState ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {dailyGoal.achieved ? '已达成今日定量目标' : `距今日目标还差 ${dailyGoal.remaining} 题`}
              </span>
              <div style={{ display: 'flex', gap: 4 }}>
                {([10, 20, 30, 50] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={`chip ${dailyGoal.goal === g ? 'chip--active' : ''}`}
                    style={{ fontSize: 10.5, padding: '2px 8px' }}
                    onClick={() => {
                      triggerHaptic('light');
                      onUpdateAuxiliaryState((prev) => ({
                        ...prev,
                        drillPrefs: { ...(prev.drillPrefs ?? {}), dailyGoalQuestions: g },
                      }));
                    }}
                  >
                    目标 {g}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          <button
            type="button"
            className="btn btn-tonal"
            style={{ padding: '10px 8px', borderRadius: 14, fontSize: 12, flexDirection: 'column', gap: 4 }}
            onClick={() => startFragmentMix(8, '通勤 3 分钟')}
          >
            <strong>通勤 3 分钟</strong>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 500 }}>8 题极速混刷</span>
          </button>
          <button
            type="button"
            className="btn btn-tonal"
            style={{ padding: '10px 8px', borderRadius: 14, fontSize: 12, flexDirection: 'column', gap: 4 }}
            onClick={startLunchDrill}
          >
            <strong>午休 8 分钟</strong>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 500 }}>薄弱专项 12 题</span>
          </button>
          <button
            type="button"
            className="btn btn-tonal"
            style={{ padding: '10px 8px', borderRadius: 14, fontSize: 12, flexDirection: 'column', gap: 4 }}
            onClick={startBedtimeRadio}
          >
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Headphones size={12} /> 睡前磨耳朵
            </strong>
            <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 500 }}>8 频道公考电台</span>
          </button>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-pill"
          style={{ width: '100%', padding: '10px 14px', fontSize: 13 }}
          onClick={() => {
            triggerHaptic('light');
            setSprintModalOpen(true);
          }}
        >
          <Zap size={14} /> 60 秒条件反射极限冲刺
          {payload.auxiliaryState?.reflexSprintBest
            ? `（PB ${payload.auxiliaryState.reflexSprintBest.bestScore} 分）`
            : ''}
        </button>

        {/* Unified Prescription / Golden Flow Tabbed Block */}
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 18,
            background: sprintMode && cockpitTab === 'golden' ? 'rgba(255, 159, 10, 0.08)' : 'var(--accent-soft)',
            border: sprintMode && cockpitTab === 'golden' ? '1px solid rgba(255, 159, 10, 0.35)' : '1px solid transparent',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`chip ${cockpitTab === 'coach' ? 'chip--active' : ''}`}
                style={{ fontSize: 11.5, padding: '3px 10px' }}
                onClick={() => setCockpitTab('coach')}
              >
                阶段处方
              </button>
              <button
                type="button"
                className={`chip ${cockpitTab === 'golden' ? 'chip--active' : ''}`}
                style={{ fontSize: 11.5, padding: '3px 10px' }}
                onClick={() => setCockpitTab('golden')}
              >
                黄金通关流 ({goldenCombo.progressText})
              </button>
            </div>
            {cockpitTab === 'coach' ? (
              <span className="pill-tag">{coachPrescription.strategy.focusBadge}</span>
            ) : (
              <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                {([5, 10, 15] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`chip ${comboMinutes === m ? 'chip--active' : ''}`}
                    style={{ fontSize: 10.5, padding: '2px 8px' }}
                    onClick={() => {
                      triggerHaptic('light');
                      onUpdateAuxiliaryState?.((prev) => ({
                        ...prev,
                        drillPrefs: { ...(prev.drillPrefs ?? {}), dailyComboMinutes: m },
                      }));
                    }}
                  >
                    {m}m
                  </button>
                ))}
                <button
                  type="button"
                  className={`chip ${sprintMode ? 'chip--active' : ''}`}
                  style={{ fontSize: 10.5, padding: '2px 8px' }}
                  onClick={() => {
                    triggerHaptic('light');
                    onUpdateAuxiliaryState?.((prev) => ({
                      ...prev,
                      drillPrefs: { ...(prev.drillPrefs ?? {}), sprintMode: !sprintMode },
                    }));
                  }}
                >
                  <Flame size={11} /> {sprintMode ? '考前冲刺中' : '考前冲刺'}
                </button>
              </div>
            )}
          </div>
          {cockpitTab === 'coach' ? (
            <>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--accent)' }}>{coachPrescription.strategy.label}</strong> · {coachPrescription.strategy.summary}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {coachPrescription.steps.map((step) => (
                  <button
                    key={step.id}
                    type="button"
                    className="surface-pill"
                    style={{
                      padding: '8px 10px',
                      borderRadius: 14,
                      border: 'none',
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                    onClick={() => {
                      triggerHaptic('light');
                      if (step.routeHint === 'red_cards' || step.routeHint === 'auto_drafts') {
                        onOpenMistakes?.(step.filterHint ?? 'red_card');
                      } else if (step.routeHint === 'rescue') {
                        setFilterKind('all');
                        setRevealed(true);
                      } else if (step.routeHint === 'verbal_chain' && onJumpPracticeRoute) {
                        onJumpPracticeRoute({ view: 'idioms', initialMode: 'word_chain' });
                      } else if (step.routeHint === 'data_3step' && onJumpPracticeRoute) {
                        onJumpPracticeRoute({ view: 'data_analysis', initialMode: 'data_3step' });
                      } else if (step.routeHint === 'graphic_twin' && onJumpPracticeRoute) {
                        onJumpPracticeRoute({ view: 'judgment', initialMode: 'graphic_twin' });
                      } else if (step.routeHint === 'shenlun_translate' && onJumpPracticeRoute) {
                        onJumpPracticeRoute({ view: 'shenlun', initialMode: 'translate' });
                      } else if (step.routeHint === 'legal_cards' && onJumpPracticeRoute) {
                        onJumpPracticeRoute({ view: 'common_sense' });
                      } else if (onJumpPracticeRoute) {
                        onJumpPracticeRoute({ view: 'basic_calc' });
                      } else {
                        startFragmentMix(8, step.title);
                      }
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>
                        第{step.stepOrder}步 · {step.title}
                        <span style={{ marginLeft: 6, fontSize: 11, color: 'var(--accent)' }}>[{step.badge}]</span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {step.estMinutes} 分钟 · {step.reason}
                      </div>
                    </div>
                    <ChevronRight size={14} color="var(--text-muted)" />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {goldenCombo.steps.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  className="surface-pill"
                  style={{
                    padding: '8px 10px',
                    borderRadius: 14,
                    border: 'none',
                    cursor: 'pointer',
                    textAlign: 'left',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                  onClick={() => {
                    if (step.route.kind === 'rescue') {
                      setFilterKind('all');
                      setRevealed(true);
                    } else if (step.route.kind === 'fragment_mix') {
                      startFragmentMix(step.targetCount, `黄金第2步 · ${step.targetCount}题`);
                    } else {
                      onOpenMistakes?.();
                    }
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <span
                      className="tabular"
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 999,
                        background: step.done ? 'var(--good)' : 'var(--accent)',
                        color: '#fff',
                        fontSize: 11,
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {step.done ? '✓' : step.stepNumber}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text)' }}>{step.title}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {step.subtitle}
                      </div>
                    </div>
                  </div>
                  <ChevronRight size={14} color="var(--text-muted)" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 1b. 7-Day FSRS Load + 14-Day Forgetting Forecast + 4-Quadrant Mistake Clustering */}
      <FsrsForecastBarChart
        fsrsStates={payload.fsrsStates}
        onPullTomorrow={(ids) => {
          triggerHaptic('success');
          onPullTomorrowFsrs?.(ids);
          setNowMs(Date.now());
        }}
      />
      <div className="tablet-2col" style={{ gap: 12 }}>
        <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            <strong style={{ fontSize: 14 }}>未来 14 天遗忘负荷预测</strong>
            <span className="tabular" style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 700 }}>
              均留存 {forecast.averageRetrievability}% · 日配额 {forecast.suggestedDailyQuota}
            </span>
          </div>
          <svg viewBox="0 0 280 86" style={{ width: '100%', height: 86 }}>
            {forecast.dailyForecast.map((pt, idx) => {
              const barW = 14;
              const gap = 5.5;
              const x = 6 + idx * (barW + gap);
              const totalH = Math.max(3, Math.round((pt.dueCount / maxDailyDue) * 52));
              const highH = Math.round((pt.highRiskCount / maxDailyDue) * 52);
              return (
                <g key={pt.dayOffset}>
                  <rect x={x} y={62 - totalH} width={barW} height={totalH} rx={3} fill="var(--accent-soft-strong)" />
                  {highH > 0 ? (
                    <rect x={x} y={62 - highH} width={barW} height={highH} rx={3} fill="var(--warn)" />
                  ) : null}
                  {idx % 3 === 0 ? (
                    <text x={x + barW / 2} y={78} textAnchor="middle" fontSize="10" fill="var(--text-muted)">
                      {pt.dateLabel}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </svg>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
            在管 {forecast.totalTracked} 项资产，其中 {forecast.urgentCount} 项提取率低于 72% 或已到期（橙色高危柱）。
          </div>
        </div>

        <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 14 }}>错题四象限诊断聚类</strong>
            {onOpenMistakes ? (
              <button
                type="button"
                className="btn btn-tonal btn-pill"
                style={{ fontSize: 11, padding: '4px 10px' }}
                onClick={() => onOpenMistakes?.()}
              >
                去专项处理
              </button>
            ) : null}
          </div>
          <div className="tabular" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {quadrants.map((q) => (
              <div key={q.id} className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>{q.label}</span>
                  <span style={{ fontSize: 14, fontWeight: 800, color: q.id === 'urgent_rescue' && q.count > 0 ? 'var(--bad)' : 'var(--accent)' }}>
                    {q.count}
                  </span>
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.4 }}>{q.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2. 6-Subject Radar + Score Predictor + ROI Prescription */}
      <div className="tablet-2col" style={{ gap: 12 }}>
        <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 14 }}>六科能力雷达图</strong>
            <span className="tabular" style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent)' }}>
              预估 {prediction.estimatedScore} 分
            </span>
          </div>

          <svg viewBox="-30 0 300 220" style={{ width: '100%', maxWidth: 300 }}>
            {[0.4, 0.7, 1].map((scale) => (
              <circle key={scale} cx="120" cy="110" r={78 * scale} fill="none" stroke="var(--border-strong)" strokeDasharray="3 3" />
            ))}
            <polygon points={polygonStr} fill="var(--accent-soft-strong)" stroke="var(--accent)" strokeWidth="2" />
            {radarPoints.map((p) => (
              <g key={p.id}>
                <circle cx={p.x} cy={p.y} r="3.5" fill="var(--accent)" />
                <text x={p.lx} y={p.ly} textAnchor={p.textAnchor} dominantBaseline="central" fontSize="10" fontWeight="700" fill="var(--text)">
                  {p.label} {p.score}%
                </text>
              </g>
            ))}
          </svg>
        </div>

        <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={15} color="var(--accent)" /> 每周提分处方（ROI Top 3）
          </strong>
          {prediction.topRoiTargets.map((t) => (
            <div key={t.axisId} className="surface-pill" style={{ padding: '10px 12px', borderRadius: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700 }}>
                <span>{t.label}（{t.currentAcc}%）</span>
                <span style={{ color: 'var(--good)' }}>+{t.potentialGain} 分潜力</span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>{t.reason}</div>
            </div>
          ))}
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            {prediction.weeklyPrescription[0]}
          </div>
        </div>
      </div>

      {/* 3. 24-Hour Circadian Learning Rhythm */}
      <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Clock3 size={15} color="var(--accent)" /> 24 小时个人生物钟节律
          </strong>
          <span className="chip active" style={{ fontSize: 11, padding: '4px 10px' }}>
            黄金时段：{circadian.goldenStudyLabel}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }} className="tabular">
          {circadian.slots.map((s) => (
            <div key={s.id} className="surface-pill" style={{ padding: '8px 10px', borderRadius: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 700 }}>{s.label} <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{s.hoursHint}</span></div>
              <div style={{ fontSize: 14, fontWeight: 800, color: s.accuracy >= 75 ? 'var(--good)' : 'var(--accent)', marginTop: 2 }}>
                {s.questions > 0 ? `${s.accuracy}% · ${s.questions}题` : '暂无样本'}
              </div>
            </div>
          ))}
        </div>

        <div className="tabular" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div className="surface-pill" style={{ padding: '8px 10px', borderRadius: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>理科速算最佳时段</div>
            <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>{quantBestSlot}</div>
          </div>
          <div className="surface-pill" style={{ padding: '8px 10px', borderRadius: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>文科记忆最佳时段</div>
            <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>{verbalBestSlot}</div>
          </div>
        </div>

        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, display: 'flex', alignItems: 'center', gap: 6 }}>
          <TrendingUp size={14} color="var(--accent)" />
          <span>{circadian.advice}</span>
        </div>
      </div>

      {sprintModalOpen ? (
        <Suspense fallback={null}>
          <ReflexSprintModal
            open={sprintModalOpen}
            soundEnabled={Boolean(payload.preferences?.soundEnabled)}
            bestStats={payload.auxiliaryState?.reflexSprintBest}
            onUpdateBestStats={(nextBest) =>
              onUpdateAuxiliaryState?.((prev) => ({
                ...prev,
                reflexSprintBest: nextBest,
              }))
            }
            onMistake={onMistake}
            onRecordFsrs={onRecordFsrs}
            onCompleteSession={(rec) => onCompleteSession?.(rec, [])}
            onClose={() => setSprintModalOpen(false)}
          />
        </Suspense>
      ) : null}
    </div>
  );
};
