import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_EXAM_TIMELINE,
  ExamStageItem,
  FOCUS_PRESETS,
  FocusSession,
  uid,
} from '@xingce/core';
import {
  setNativeAmbientAudioFocus,
  setNativeKeepScreenOn,
  stopNativeFocusNotification,
  syncNativeFocusNotification,
  triggerHaptic,
  vibrateStageAlert,
} from '../utils/nativeBridge';
import { AmbientController, AmbientProfile, playStageChime } from '../utils/sound';

const TIMER_STORAGE_KEY = 'xiaoan_focus_timer_state_v1';

/**
 * 分段计时的阶段类型。
 *
 * `ExamStageItem` 定义在 packages/core/src/cheatsheet.ts，核心包里没有「这一段现在能不能做」的概念，
 * 而且那个文件由另一条工作线维护（考试参数表 / 预设同源），所以 `available` 只在 web 侧扩展，
 * 不回写核心类型。
 *
 * 为什么不能把 minutes 置空：本文件 + FocusPage 有十几处 `minutes * 60`，
 * 任何一处拿到 null / undefined 都会变成 NaN —— 倒计时显示 NaN:NaN，阶段推进条件永假。
 * 「这一段不能做」只能由 `available: false` 表达，`minutes` 永远是 number。
 */
export interface ExamStagePlanItem extends ExamStageItem {
  /** false = 当前没有可计时的题；政治理论已接入组合判断训练，默认为 true */
  available?: boolean;
}

/** 2026 安徽行测真卷板块顺序：政治理论 → 常识 → 数量 → 言语 → 判断 → 资料 → 涂卡检查。 */
const REAL_PAPER_STAGE_ORDER: string[] = [
  'politics',
  'common',
  'quant',
  'verbal',
  'judgment',
  'data',
  'sheet',
];

/** 真卷的 6 个学科部分（不含涂卡检查），用于界面上的「真卷 6 部分」提示。 */
const PAPER_SUBJECT_STAGE_IDS: string[] = [
  'politics',
  'common',
  'quant',
  'verbal',
  'judgment',
  'data',
];

/** 政治理论段：真卷第一板块，站内已上线 12 道组合判断训练，支持完整计时。 */
const POLITICS_STAGE: ExamStagePlanItem = {
  id: 'politics',
  label: '政治理论',
  minutes: 10,
  tip: '12 道组合判断题，抓原文限定词、排除绝对化干扰',
  available: true,
};

/**
 * v0.0.6 → v0.0.7 存档兼容：老的段 id 别名表。
 *
 * v0.0.6 线上版把「判断推理」段的 id 写成 `logic`；v0.0.7 起 core 的段 id 按契约改名
 * 为 `judgment`（packages/core/src/examProfile.ts / cheatsheet.ts）。老存档里的 `logic`
 * 若不改名，会被 buildExamTimeline 当成未知 id 追加到末尾 —— 判断推理段跑到最后、
 * stageIdx 也跟着错位到追加位（模考顺序变成 …数量→言语→资料→涂卡→判断推理）。
 * 这里在读档和重排前统一按别名换成新 id，于是段顺序仍按真卷顺序重排，
 * stageIdx 也能按 id 找回用户原来那一段，用户调过的分钟数随段一起迁移。
 */
const LEGACY_STAGE_ID_ALIASES: Record<string, string> = {
  logic: 'judgment',
};

/** 把单个段 id 换成本轮契约里的新 id；不是别名表里的老 id 就原样返回。 */
function canonicalStageId(id: string | undefined): string | undefined {
  if (!id) return undefined;
  return LEGACY_STAGE_ID_ALIASES[id] ?? id;
}

/** 批量迁移老存档的段 id：只替换别名表命中的项，未知 id 原样保留（仍走末尾追加）。 */
function migrateLegacyStageIds(stages: ExamStageItem[]): ExamStageItem[] {
  return stages.map((s) => {
    const nextId = LEGACY_STAGE_ID_ALIASES[s.id];
    return nextId && nextId !== s.id ? { ...s, id: nextId } : s;
  });
}

/**
 * 把核心包的时间线派生成本地分段流：补上政治理论段，并按 2026 安徽真卷顺序重排。
 *
 * 核心包默认顺序是旧的（常识→言语→判断→资料→数量→涂卡）且缺政治理论段，
 * 而 DEFAULT_EXAM_TIMELINE 所在的 packages/core/src/cheatsheet.ts 由另一条工作线在改，
 * 所以这里在 web 侧派生一次，不改核心包。核心包将来加了新板块，未知 id 会追加到末尾，
 * 不会静默丢失。传入老存档（v0.0.6 的 `logic`）时先按别名表迁移，避免它被当成未知 id。
 */
export function buildExamTimeline(
  base: ExamStageItem[] = DEFAULT_EXAM_TIMELINE
): ExamStagePlanItem[] {
  const raw = base.length > 0 ? base : DEFAULT_EXAM_TIMELINE;
  const source = migrateLegacyStageIds(raw);
  const byId = new Map<string, ExamStageItem>();
  for (const s of source) if (!byId.has(s.id)) byId.set(s.id, s);
  const savedPolitics = byId.get(POLITICS_STAGE.id);
  const ordered: ExamStagePlanItem[] = [
    {
      ...POLITICS_STAGE,
      // 保留旧存档里用户调过的政治理论分钟数，并随政治理论组合判断题库上线解锁计时
      minutes: savedPolitics
        ? Math.max(1, Math.min(60, savedPolitics.minutes))
        : POLITICS_STAGE.minutes,
      available: true,
    },
  ];
  for (const id of REAL_PAPER_STAGE_ORDER) {
    if (id === POLITICS_STAGE.id) continue;
    const item = byId.get(id);
    if (item) ordered.push({ ...item });
  }
  for (const item of source) {
    if (!ordered.some((s) => s.id === item.id)) ordered.push({ ...item });
  }
  return ordered;
}

/**
 * 分段合计秒数：`available === false` 的段不计入合计。
 * 三处调用点（原来各写一遍 `reduce((s, x) => s + x.minutes * 60, 0)`）：
 *   1. 阶段走完自动归档（timeline tick）
 *   2. 手动跳过最后一段后归档（skipTimelineStage）
 *   3. 提前结束保存（stopTimelineEarly）
 */
export function plannedSeconds(stages: ExamStagePlanItem[]): number {
  return stages.reduce((sum, s) => sum + (s.available === false ? 0 : s.minutes * 60), 0);
}

/** 真卷学科部分数（政治/常识/数量/言语/判断/资料），涂卡检查不算一部分。 */
export function paperPartCount(stages: ExamStagePlanItem[]): number {
  return stages.filter((s) => PAPER_SUBJECT_STAGE_IDS.includes(s.id)).length;
}

/**
 * 起始段索引：跳过 available === false 的段，取第一个可做的。
 * 找不到时显式抛错 —— 返回 -1 会一路把 `stages[-1].minutes * 60` 变成 NaN。
 */
export function firstAvailableStageIndex(stages: ExamStagePlanItem[]): number {
  const idx = stages.findIndex((s) => s.available !== false);
  if (idx < 0) {
    throw new Error(
      '[focus-timer] 分段流没有任何可计时板块（available !== false），拒绝以 -1 起始'
    );
  }
  return idx;
}

/** 从 from 起找下一个可做的段（自动推进与手动跳过共用）；没有可做段时返回 -1。 */
function nextAvailableStageIndex(stages: ExamStagePlanItem[], from: number): number {
  for (let i = Math.max(0, from); i < stages.length; i += 1) {
    if (stages[i].available !== false) return i;
  }
  return -1;
}

/** Screen WakeLock 的最小结构化类型（不同 TS lib 版本对 WakeLock 的支持不一致） */
interface WakeLockSentinelLike {
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
  onrelease?: (() => void) | null;
}

interface WakeLockApi {
  request: (type: 'screen') => Promise<WakeLockSentinelLike>;
}

interface PersistedFocusState {
  focusMode: 'single' | 'timeline';
  presetId: string;
  customMinutes: string;
  totalSec: number;
  remainSec: number;
  running: boolean;
  singleEndAt: number | null;
  singleRunId: string | null;
  note: string;
  linkedPlanId: string | null;
  linkedPlanTitle: string | null;
  stages: ExamStagePlanItem[];
  stageIdx: number;
  stageRemainSec: number;
  timelineRunning: boolean;
  stageEndAt: number | null;
  timelineElapsedBase: number;
  timelineStartedAt: number | null;
  timelineRunId: string | null;
}

function defaultState(): PersistedFocusState {
  const stages = buildExamTimeline();
  const stageIdx = firstAvailableStageIndex(stages);
  const initialPreset = FOCUS_PRESETS.find((p) => p.id === 'pomodoro_25') ?? FOCUS_PRESETS[0];
  const initialMinutes = initialPreset?.minutes ?? 25;
  return {
    focusMode: 'single',
    presetId: initialPreset?.id ?? 'pomodoro_25',
    customMinutes: String(initialMinutes),
    totalSec: initialMinutes * 60,
    remainSec: initialMinutes * 60,
    running: false,
    singleEndAt: null,
    singleRunId: null,
    note: '',
    linkedPlanId: null,
    linkedPlanTitle: null,
    stages,
    stageIdx,
    stageRemainSec: stages[stageIdx].minutes * 60,
    timelineRunning: false,
    stageEndAt: null,
    timelineElapsedBase: 0,
    timelineStartedAt: null,
    timelineRunId: null,
  };
}

function loadPersistedState(): PersistedFocusState {
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<PersistedFocusState>;
    const base = defaultState();
    const savedStages =
      Array.isArray(parsed.stages) && parsed.stages.length > 0 ? parsed.stages : base.stages;
    const merged: PersistedFocusState = {
      ...base,
      ...parsed,
      // 旧存档缺政治理论段、顺序也是旧的：一律按真卷顺序重排，保留用户调过的分钟数
      stages: buildExamTimeline(savedStages),
    };
    // 顺序变了索引就会错位：按 id 找回上次选中的段，找不到再退回第一个可做段。
    // v0.0.6 存档的 `logic` 先经别名表映射成 `judgment`，否则会在新数组里找不到、
    // 直接掉到「首个可做段」——正好把用户原来停的那一段丢掉。
    const prevStageId = Array.isArray(parsed.stages)
      ? canonicalStageId(parsed.stages[parsed.stageIdx ?? 0]?.id)
      : undefined;
    const remappedIdx = prevStageId
      ? merged.stages.findIndex((s) => s.id === prevStageId)
      : -1;
    if (remappedIdx >= 0) {
      merged.stageIdx = remappedIdx;
      // 段数/段时长变化（如判断推理 35 → 32 分钟）时，已调过的剩余秒数尽量保留，
      // 但不能超过该段新上限，否则会显示 32 分钟段还剩 35 分钟
      if (!merged.timelineRunning) {
        const cap = merged.stages[remappedIdx].minutes * 60;
        const kept = Number.isFinite(merged.stageRemainSec) ? merged.stageRemainSec : cap;
        merged.stageRemainSec = Math.max(0, Math.min(cap, kept));
      }
    } else {
      merged.stageIdx = firstAvailableStageIndex(merged.stages);
      if (!merged.timelineRunning) {
        merged.stageRemainSec = merged.stages[merged.stageIdx].minutes * 60;
      }
    }
    const now = Date.now();
    // Reconcile wall-clock remaining seconds on restore
    if (merged.running && merged.singleEndAt) {
      merged.remainSec = Math.max(0, Math.ceil((merged.singleEndAt - now) / 1000));
    }
    if (merged.timelineRunning && merged.stageEndAt) {
      merged.stageRemainSec = Math.max(0, Math.ceil((merged.stageEndAt - now) / 1000));
    }
    return merged;
  } catch {
    return defaultState();
  }
}

export function formatFocusMmSs(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export interface FocusTimerController {
  focusMode: 'single' | 'timeline';
  setFocusMode: (mode: 'single' | 'timeline') => void;
  presetId: string;
  customMinutes: string;
  totalSec: number;
  remainSec: number;
  running: boolean;
  note: string;
  setNote: (note: string) => void;
  activeLabel: string;
  stages: ExamStagePlanItem[];
  stageIdx: number;
  stageRemainSec: number;
  timelineRunning: boolean;
  timelineElapsed: number;
  ambient: AmbientProfile;
  setAmbient: (profile: AmbientProfile) => void;
  ambientSecondary: AmbientProfile;
  setAmbientSecondary: (profile: AmbientProfile) => void;
  ambientVolume: number;
  setAmbientVolume: (volume: number) => void;
  ambientMixRatio: number;
  setAmbientMixRatio: (ratio: number) => void;
  pomodoroLoop: boolean;
  setPomodoroLoop: (next: boolean | ((prev: boolean) => boolean)) => void;
  pomodoroPhase: 'focus' | 'break';
  hud: string | null;
  isAnyRunning: boolean;
  liveBadgeText: string | null;
  linkedPlanId: string | null;
  linkedPlanTitle: string | null;
  pendingCompletePlan: { id: string; title: string } | null;
  confirmCompleteLinkedPlan: () => void;
  dismissPendingCompletePlan: () => void;
  selectPreset: (id: string, minutes: number) => void;
  applyCustomMinutes: (val: string) => void;
  startFocusForPlan: (plan: { id: string; title: string; mins: number }) => void;
  clearLinkedPlan: () => void;
  toggleSingleRun: () => void;
  resetSingle: () => void;
  stopAndSaveEarly: () => void;
  updateStageMinutes: (idx: number, delta: number) => void;
  selectTimelineStage: (idx: number) => void;
  toggleTimelineRun: () => void;
  skipTimelineStage: () => void;
  /** 跳过不可做段（available === false）：手动触发，不自动跳 */
  skipUnavailableStage: (idx: number) => void;
  resetTimeline: () => void;
  stopTimelineEarly: () => void;
}

/**
 * App-root persistent focus timer:
 * - Never resets when switching tabs (学习 / 专注 / 复盘 / 我的) or refreshing.
 * - Uses wall-clock endAt deadlines (zero drift when mobile screen locks or tab sleeps).
 * - Guarantees strictly-once session saving via idempotent runId guard.
 * - Changing soundEnabled or editing note never restarts active intervals.
 */
export function useFocusTimer(
  soundEnabled: boolean,
  onSaveSession: (session: FocusSession) => void,
  onCompleteLinkedPlan?: (planId: string) => void
): FocusTimerController {
  const [state, setState] = useState<PersistedFocusState>(loadPersistedState);
  const [ambient, setAmbient] = useState<AmbientProfile>('off');
  const [ambientSecondary, setAmbientSecondary] = useState<AmbientProfile>('off');
  const [ambientVolume, setAmbientVolume] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('xiaoan_ambient_volume_v1');
      if (!raw) return 0.7;
      const n = Number(raw);
      return Number.isFinite(n) && n >= 0 && n <= 1 ? n : 0.7;
    } catch {
      return 0.7;
    }
  });
  const [ambientMixRatio, setAmbientMixRatio] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('xiaoan_ambient_mix_v1'));
      return Number.isFinite(saved) && saved >= 0.15 && saved <= 0.85 ? saved : 0.5;
    } catch {
      return 0.5;
    }
  });
  const [pomodoroLoop, setPomodoroLoop] = useState(false);
  const [pomodoroPhase, setPomodoroPhase] = useState<'focus' | 'break'>('focus');
  const [pendingCompletePlan, setPendingCompletePlan] = useState<{ id: string; title: string } | null>(null);
  const [hud, setHud] = useState<string | null>(null);
  const [timelineElapsed, setTimelineElapsed] = useState<number>(() => {
    const init = loadPersistedState();
    if (init.timelineRunning && init.timelineStartedAt) {
      return init.timelineElapsedBase + Math.max(0, Math.floor((Date.now() - init.timelineStartedAt) / 1000));
    }
    return init.timelineElapsedBase;
  });

  const ambientCtrlRef = useRef<AmbientController | null>(null);
  const hudTimerRef = useRef<number | null>(null);
  const savedRunIdsRef = useRef<Set<string>>(new Set());

  // Stable refs so toggling sound or typing a note NEVER interrupts active intervals
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const onSaveRef = useRef(onSaveSession);
  onSaveRef.current = onSaveSession;
  const onCompletePlanRef = useRef(onCompleteLinkedPlan);
  onCompletePlanRef.current = onCompleteLinkedPlan;
  const stateRef = useRef(state);
  stateRef.current = state;
  const ambientVolumeRef = useRef(ambientVolume);
  ambientVolumeRef.current = ambientVolume;
  const ambientMixRatioRef = useRef(ambientMixRatio);
  ambientMixRatioRef.current = ambientMixRatio;
  const pomodoroLoopRef = useRef(pomodoroLoop);
  pomodoroLoopRef.current = pomodoroLoop;
  const pomodoroPhaseRef = useRef(pomodoroPhase);
  pomodoroPhaseRef.current = pomodoroPhase;

  const flashHud = useCallback((text: string) => {
    if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
    setHud(text);
    hudTimerRef.current = window.setTimeout(() => setHud(null), 1900);
  }, []);

  const saveSessionOnce = useCallback((runId: string | null, session: FocusSession) => {
    const key = runId || session.id;
    if (savedRunIdsRef.current.has(key)) return false;
    savedRunIdsRef.current.add(key);
    onSaveRef.current(session);
    return true;
  }, []);

  // Persist timer state cleanly
  useEffect(() => {
    try {
      localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors for ephemeral timer state
    }
  }, [state]);

  // Ambient soundscape controller stays alive across tab switches
  useEffect(() => {
    if (!ambientCtrlRef.current) ambientCtrlRef.current = new AmbientController();
    ambientCtrlRef.current.start(ambient, ambientSecondary, ambientVolumeRef.current, ambientMixRatioRef.current);
    setNativeAmbientAudioFocus(ambient !== 'off' || ambientSecondary !== 'off');
    return () => {
      ambientCtrlRef.current?.stop();
      setNativeAmbientAudioFocus(false);
    };
  }, [ambient, ambientSecondary]);

  useEffect(() => {
    ambientCtrlRef.current?.setMixRatio(ambientMixRatio);
    try {
      localStorage.setItem('xiaoan_ambient_mix_v1', String(ambientMixRatio));
    } catch {
      // ignore storage quota errors
    }
  }, [ambientMixRatio]);

  useEffect(() => {
    ambientCtrlRef.current?.setVolume(ambientVolume);
    try {
      localStorage.setItem('xiaoan_ambient_volume_v1', String(ambientVolume));
    } catch {
      // ignore storage quota errors
    }
  }, [ambientVolume]);

  useEffect(() => {
    return () => {
      if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
    };
  }, []);

  /**
   * Screen WakeLock while running.
   *
   * 旧实现只依赖 [running, timelineRunning] 请求一次：页面切后台时浏览器会**自动释放**常亮，
   * 回到前台 effect 不重跑，于是屏幕会熄而计时仍在走（全仓 visibilitychange 零命中）。
   * 现在补两类恢复：
   *   - `visibilitychange` 回到 visible 时重新 request；
   *   - `sentinel.onrelease` / `release` 事件把引用清空，下次可见时才能重取。
   *
   * 验收口径：
   *   ① 计时中切后台 10 秒再回来，屏幕仍不熄灭；
   *   ② 回来后剩余时间与切走前连续（剩余秒数一律用 Date.now() 墙钟差重算，不累计 tick）；
   *   ③ 阶段切换在后台发生，回来后 tick 立即按 stageEndAt 结算并补上（250ms 内）；
   *   ④ 老设备没有 wakeLock 时给一次明确提示，不静默息屏。
   */
  const wakeLockWarnedRef = useRef(false);
  useEffect(() => {
    const active = state.running || state.timelineRunning;
    setNativeKeepScreenOn(active);
    if (!active) return;
    const wakeLock =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { wakeLock?: WakeLockApi }).wakeLock
        : undefined;
    if (!wakeLock || typeof wakeLock.request !== 'function') {
      if (!wakeLockWarnedRef.current && typeof window !== 'undefined' && !window.XingceNative?.setKeepScreenOn) {
        wakeLockWarnedRef.current = true;
        flashHud('本设备不支持屏幕常亮：计时中请手动保持屏幕点亮');
      }
      return () => {
        setNativeKeepScreenOn(false);
      };
    }

    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;

    const acquire = () => {
      // 不可见时 request 会直接 reject，等 visibilitychange 再来
      if (cancelled || (typeof document !== 'undefined' && document.visibilityState !== 'visible')) {
        return;
      }
      wakeLock
        .request('screen')
        .then((s) => {
          if (cancelled) {
            void s.release().catch(() => {});
            return;
          }
          sentinel = s;
          const onRelease = () => {
            // 浏览器在切后台/省电时自动释放：清掉引用，回到前台才能重新 request
            if (sentinel === s) sentinel = null;
          };
          if (typeof s.addEventListener === 'function') s.addEventListener('release', onRelease);
          else s.onrelease = onRelease;
        })
        .catch(() => {});
    };

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      // 切后台时浏览器撤销常亮可能不触发 release 事件，本地引用会变成僵尸：
      // 先释放旧的再重取，宁多一次 request，也不要回到前台后屏幕继续熄灭
      const stale = sentinel;
      sentinel = null;
      if (stale) void stale.release().catch(() => {});
      acquire();
    };

    acquire();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      cancelled = true;
      setNativeKeepScreenOn(false);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      const current = sentinel;
      sentinel = null;
      current?.release().catch(() => {});
    };
  }, [state.running, state.timelineRunning, flashHud]);

  const selectedPreset = FOCUS_PRESETS.find((p) => p.id === state.presetId);
  const activeLabel = selectedPreset
    ? selectedPreset.label
    : `自定义 ${state.customMinutes || 20} 分钟`;
  const activeLabelRef = useRef(activeLabel);
  activeLabelRef.current = activeLabel;

  // Single timer wall-clock ticker (only depends on state.running & state.singleEndAt!)
  useEffect(() => {
    if (!state.running || !state.singleEndAt) return;
    const endAt = state.singleEndAt;
    const tick = () => {
      const next = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setState((prev) => {
        if (!prev.running || prev.singleEndAt !== endAt) return prev;
        if (prev.remainSec === next && next > 0) return prev;
        if (next <= 0) {
          return { ...prev, remainSec: 0, running: false, singleEndAt: null };
        }
        return { ...prev, remainSec: next };
      });
      if (next <= 0) {
        const cur = stateRef.current;
        const saved = saveSessionOnce(cur.singleRunId, {
          id: uid('foc'),
          timestamp: Date.now(),
          presetId: cur.presetId,
          label: activeLabelRef.current,
          targetSeconds: cur.totalSec,
          actualSeconds: cur.totalSec,
          completed: true,
          note: cur.note.trim() || undefined,
        });
        if (saved) {
          playStageChime(soundRef.current);
          triggerHaptic('success');
          if (cur.linkedPlanId) {
            onCompletePlanRef.current?.(cur.linkedPlanId);
            setState((prev) => ({ ...prev, linkedPlanId: null, linkedPlanTitle: null }));
            flashHud(`专注完成！已自动勾选「${cur.linkedPlanTitle || '关联计划'}」`);
          } else if (pomodoroLoopRef.current) {
            const nextIsBreak = pomodoroPhaseRef.current === 'focus';
            const nextPhase = nextIsBreak ? 'break' : 'focus';
            const nextSec = nextIsBreak ? 5 * 60 : 25 * 60;
            setPomodoroPhase(nextPhase);
            setState((prev) => ({
              ...prev,
              totalSec: nextSec,
              remainSec: nextSec,
              running: true,
              singleEndAt: Date.now() + nextSec * 1000,
              singleRunId: uid('foc'),
            }));
            flashHud(nextIsBreak ? '25分钟专注达标，自动切入 5 分钟休息' : '休息结束，自动开启下一轮 25 分钟番茄专注');
          } else {
            flashHud(`专注完成！已记录 ${Math.max(1, Math.round(cur.totalSec / 60))} 分钟`);
          }
        }
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [state.running, state.singleEndAt, saveSessionOnce, flashHud]);

  // Multi-stage exam timeline wall-clock ticker
  useEffect(() => {
    if (!state.timelineRunning || !state.stageEndAt) return;
    const endAt = state.stageEndAt;
    const tick = () => {
      const cur = stateRef.current;
      if (cur.timelineStartedAt !== null) {
        setTimelineElapsed(
          cur.timelineElapsedBase + Math.max(0, Math.floor((Date.now() - cur.timelineStartedAt) / 1000))
        );
      }
      const next = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      if (next > 0) {
        setState((prev) => {
          if (!prev.timelineRunning || prev.stageEndAt !== endAt || prev.stageRemainSec === next) {
            return prev;
          }
          return { ...prev, stageRemainSec: next };
        });
        return;
      }

      // Stage completed!
      playStageChime(soundRef.current);
      // 零依赖提示：原生壳走 haptic，浏览器退回 navigator.vibrate（切后台回来也能感知）
      vibrateStageAlert();
      const nextIdx = nextAvailableStageIndex(cur.stages, cur.stageIdx + 1);
      if (nextIdx < 0) {
        const totalAll = plannedSeconds(cur.stages);
        setState((prev) => ({
          ...prev,
          timelineRunning: false,
          stageEndAt: null,
          stageRemainSec: 0,
          timelineStartedAt: null,
          timelineElapsedBase: totalAll,
        }));
        setTimelineElapsed(totalAll);
        const saved = saveSessionOnce(cur.timelineRunId, {
          id: uid('foc'),
          timestamp: Date.now(),
          presetId: 'exam_timeline',
          label: '分段计时',
          targetSeconds: totalAll,
          actualSeconds: totalAll,
          completed: true,
          note: cur.note.trim() || undefined,
        });
        if (saved) flashHud('分段计时完成！已自动归档');
      } else {
        const nextSec = cur.stages[nextIdx].minutes * 60;
        const nextEndAt = Date.now() + nextSec * 1000;
        setState((prev) => ({
          ...prev,
          stageIdx: nextIdx,
          stageRemainSec: nextSec,
          stageEndAt: nextEndAt,
        }));
        flashHud(`进入下一阶段：${cur.stages[nextIdx].label}`);
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [state.timelineRunning, state.stageEndAt, saveSessionOnce, flashHud]);

  const setFocusMode = useCallback((mode: 'single' | 'timeline') => {
    setState((prev) => {
      if (prev.focusMode === mode) return prev;
      const now = Date.now();
      const singleLeft =
        prev.running && prev.singleEndAt
          ? Math.max(0, Math.ceil((prev.singleEndAt - now) / 1000))
          : prev.remainSec;
      const stageLeft =
        prev.timelineRunning && prev.stageEndAt
          ? Math.max(0, Math.ceil((prev.stageEndAt - now) / 1000))
          : prev.stageRemainSec;
      const added =
        prev.timelineRunning && prev.timelineStartedAt
          ? Math.max(0, Math.floor((now - prev.timelineStartedAt) / 1000))
          : 0;
      return {
        ...prev,
        focusMode: mode,
        running: false,
        singleEndAt: null,
        remainSec: singleLeft,
        timelineRunning: false,
        stageEndAt: null,
        stageRemainSec: stageLeft,
        timelineElapsedBase: prev.timelineElapsedBase + added,
        timelineStartedAt: null,
      };
    });
  }, []);

  const setNote = useCallback((note: string) => {
    setState((prev) => ({ ...prev, note }));
  }, []);

  const selectPreset = useCallback((id: string, minutes: number) => {
    setState((prev) => ({
      ...prev,
      running: false,
      singleEndAt: null,
      singleRunId: null,
      presetId: id,
      totalSec: minutes * 60,
      remainSec: minutes * 60,
      linkedPlanId: null,
      linkedPlanTitle: null,
    }));
  }, []);

  const applyCustomMinutes = useCallback((val: string) => {
    const num = Math.max(1, Math.min(240, Number(val) || 1));
    setState((prev) => ({
      ...prev,
      customMinutes: val,
      running: false,
      singleEndAt: null,
      singleRunId: null,
      presetId: 'custom',
      totalSec: num * 60,
      remainSec: num * 60,
    }));
  }, []);

  const startFocusForPlan = useCallback(
    (plan: { id: string; title: string; mins: number }) => {
      const mins = Math.max(1, Math.min(240, Math.round(plan.mins || 25)));
      setState((prev) => ({
        ...prev,
        focusMode: 'single',
        presetId: 'custom',
        customMinutes: String(mins),
        totalSec: mins * 60,
        remainSec: mins * 60,
        running: false,
        singleEndAt: null,
        singleRunId: null,
        note: plan.title,
        linkedPlanId: plan.id,
        linkedPlanTitle: plan.title,
      }));
      flashHud(`已载入计划「${plan.title}」· ${mins} 分钟`);
    },
    [flashHud]
  );

  const clearLinkedPlan = useCallback(() => {
    setPendingCompletePlan(null);
    setState((prev) => ({
      ...prev,
      linkedPlanId: null,
      linkedPlanTitle: null,
    }));
  }, []);

  const confirmCompleteLinkedPlan = useCallback(() => {
    setPendingCompletePlan((pending) => {
      if (!pending) return null;
      onCompletePlanRef.current?.(pending.id);
      setState((prev) => ({
        ...prev,
        linkedPlanId: prev.linkedPlanId === pending.id ? null : prev.linkedPlanId,
        linkedPlanTitle: prev.linkedPlanId === pending.id ? null : prev.linkedPlanTitle,
      }));
      flashHud(`已顺手勾选完成计划「${pending.title}」`);
      return null;
    });
  }, [flashHud]);

  const dismissPendingCompletePlan = useCallback(() => {
    setPendingCompletePlan(null);
  }, []);

  const toggleSingleRun = useCallback(() => {
    triggerHaptic('light');
    setState((prev) => {
      if (prev.running) {
        const left = prev.singleEndAt
          ? Math.max(0, Math.ceil((prev.singleEndAt - Date.now()) / 1000))
          : prev.remainSec;
        return { ...prev, running: false, singleEndAt: null, remainSec: left };
      }
      const startSec = prev.remainSec <= 0 ? prev.totalSec : prev.remainSec;
      const runId = prev.remainSec <= 0 || !prev.singleRunId ? uid('run') : prev.singleRunId;
      return {
        ...prev,
        remainSec: startSec,
        running: true,
        singleEndAt: Date.now() + startSec * 1000,
        singleRunId: runId,
      };
    });
  }, []);

  const resetSingle = useCallback(() => {
    triggerHaptic('light');
    setState((prev) => ({
      ...prev,
      running: false,
      singleEndAt: null,
      singleRunId: null,
      remainSec: prev.totalSec,
    }));
  }, []);

  const stopAndSaveEarly = useCallback(() => {
    const cur = stateRef.current;
    const left =
      cur.running && cur.singleEndAt
        ? Math.max(0, Math.ceil((cur.singleEndAt - Date.now()) / 1000))
        : cur.remainSec;
    const elapsed = Math.max(0, cur.totalSec - left);
    setState((prev) => ({
      ...prev,
      running: false,
      singleEndAt: null,
      singleRunId: null,
      remainSec: prev.totalSec,
    }));
    if (elapsed >= 10) {
      const saved = saveSessionOnce(cur.singleRunId, {
        id: uid('foc'),
        timestamp: Date.now(),
        presetId: cur.presetId,
        label: activeLabelRef.current,
        targetSeconds: cur.totalSec,
        actualSeconds: elapsed,
        completed: false,
        note: cur.note.trim() || undefined,
      });
      if (saved) {
        flashHud(`已记录本次 ${Math.max(1, Math.round(elapsed / 60))} 分钟专注`);
        if (cur.linkedPlanId && cur.linkedPlanTitle) {
          setPendingCompletePlan({ id: cur.linkedPlanId, title: cur.linkedPlanTitle });
        }
      }
    } else {
      flashHud('计时不足 10 秒，已重置');
    }
  }, [saveSessionOnce, flashHud]);

  const updateStageMinutes = useCallback((idx: number, delta: number) => {
    setState((prev) => {
      if (prev.timelineRunning) return prev;
      // 下限 1 分钟（避免 0 分钟导致该段一进来就完成）；不校验合计，合计只是提示
      const nextStages = prev.stages.map((s, i) =>
        i === idx ? { ...s, minutes: Math.max(1, Math.min(60, s.minutes + delta)) } : s
      );
      return {
        ...prev,
        stages: nextStages,
        stageRemainSec: idx === prev.stageIdx ? nextStages[idx].minutes * 60 : prev.stageRemainSec,
      };
    });
  }, []);

  const selectTimelineStage = useCallback((idx: number) => {
    setState((prev) => {
      if (prev.timelineRunning) return prev;
      const st = prev.stages[idx];
      if (!st) return prev;
      return {
        ...prev,
        stageIdx: idx,
        stageRemainSec: st.minutes * 60,
      };
    });
  }, []);

  /** 不可做段的手动跳过：跳到它之后第一个可做段，不自动跳、也不开始计时 */
  const skipUnavailableStage = useCallback((idx: number) => {
    triggerHaptic('light');
    setState((prev) => {
      if (prev.stages[idx]?.available !== false) return prev;
      const nextIdx = nextAvailableStageIndex(prev.stages, idx + 1);
      if (nextIdx < 0) return prev;
      const nextSec = prev.stages[nextIdx].minutes * 60;
      return {
        ...prev,
        stageIdx: nextIdx,
        stageRemainSec: nextSec,
        stageEndAt: prev.timelineRunning ? Date.now() + nextSec * 1000 : null,
      };
    });
  }, []);

  const toggleTimelineRun = useCallback(() => {
    triggerHaptic('light');
    const cur = stateRef.current;
    if (!cur.timelineRunning && cur.stages[cur.stageIdx]?.available === false) {
      // 不可做段不自动跳，只提示用户手动跳过
      flashHud('本段暂无计时题目，点「跳过本段」继续');
      return;
    }
    setState((prev) => {
      if (prev.timelineRunning) {
        const left = prev.stageEndAt
          ? Math.max(0, Math.ceil((prev.stageEndAt - Date.now()) / 1000))
          : prev.stageRemainSec;
        const added = prev.timelineStartedAt
          ? Math.max(0, Math.floor((Date.now() - prev.timelineStartedAt) / 1000))
          : 0;
        return {
          ...prev,
          timelineRunning: false,
          stageEndAt: null,
          stageRemainSec: left,
          timelineElapsedBase: prev.timelineElapsedBase + added,
          timelineStartedAt: null,
        };
      }
      const startSec =
        prev.stageRemainSec <= 0
          ? prev.stages[prev.stageIdx].minutes * 60
          : prev.stageRemainSec;
      const runId = prev.timelineRunId || uid('tln');
      return {
        ...prev,
        timelineRunning: true,
        stageRemainSec: startSec,
        stageEndAt: Date.now() + startSec * 1000,
        timelineStartedAt: Date.now(),
        timelineRunId: runId,
      };
    });
  }, [flashHud]);

  const skipTimelineStage = useCallback(() => {
    triggerHaptic('light');
    setState((prev) => {
      const nextIdx = nextAvailableStageIndex(prev.stages, prev.stageIdx + 1);
      if (nextIdx < 0) {
        const totalAll = plannedSeconds(prev.stages);
        const actual =
          prev.timelineElapsedBase +
          (prev.timelineStartedAt
            ? Math.max(0, Math.floor((Date.now() - prev.timelineStartedAt) / 1000))
            : 0);
        if (actual >= 10) {
          saveSessionOnce(prev.timelineRunId, {
            id: uid('foc'),
            timestamp: Date.now(),
            presetId: 'exam_timeline',
            label: '分段计时',
            targetSeconds: totalAll,
            actualSeconds: actual,
            completed: true,
            note: prev.note.trim() || undefined,
          });
          flashHud('已记录本次分段计时');
        }
        setTimelineElapsed(0);
        const firstIdx = firstAvailableStageIndex(prev.stages);
        return {
          ...prev,
          timelineRunning: false,
          stageEndAt: null,
          stageIdx: firstIdx,
          stageRemainSec: prev.stages[firstIdx].minutes * 60,
          timelineElapsedBase: 0,
          timelineStartedAt: null,
          timelineRunId: null,
        };
      }
      const nextSec = prev.stages[nextIdx].minutes * 60;
      return {
        ...prev,
        stageIdx: nextIdx,
        stageRemainSec: nextSec,
        stageEndAt: prev.timelineRunning ? Date.now() + nextSec * 1000 : null,
      };
    });
  }, [saveSessionOnce, flashHud]);

  const resetTimeline = useCallback(() => {
    triggerHaptic('light');
    setTimelineElapsed(0);
    setState((prev) => {
      const firstIdx = firstAvailableStageIndex(prev.stages);
      return {
        ...prev,
        timelineRunning: false,
        stageEndAt: null,
        stageIdx: firstIdx,
        stageRemainSec: prev.stages[firstIdx].minutes * 60,
        timelineElapsedBase: 0,
        timelineStartedAt: null,
        timelineRunId: null,
      };
    });
  }, []);

  const stopTimelineEarly = useCallback(() => {
    const cur = stateRef.current;
    // 合计只算可做段：政治理论现在做不了，不能把它算进本次目标时长
    const totalAll = plannedSeconds(cur.stages);
    const actual =
      cur.timelineElapsedBase +
      (cur.timelineStartedAt
        ? Math.max(0, Math.floor((Date.now() - cur.timelineStartedAt) / 1000))
        : 0);
    setTimelineElapsed(0);
    setState((prev) => {
      const firstIdx = firstAvailableStageIndex(prev.stages);
      return {
        ...prev,
        timelineRunning: false,
        stageEndAt: null,
        stageIdx: firstIdx,
        stageRemainSec: prev.stages[firstIdx].minutes * 60,
        timelineElapsedBase: 0,
        timelineStartedAt: null,
        timelineRunId: null,
      };
    });
    if (actual >= 10) {
      const saved = saveSessionOnce(cur.timelineRunId, {
        id: uid('foc'),
        timestamp: Date.now(),
        presetId: 'exam_timeline',
        label: '分段计时',
        targetSeconds: totalAll,
        actualSeconds: actual,
        completed: false,
        note: cur.note.trim() || undefined,
      });
      if (saved) flashHud(`已保存本次 ${Math.max(1, Math.round(actual / 60))} 分钟分段计时`);
    } else {
      flashHud('计时不足 10 秒，已重置');
    }
  }, [saveSessionOnce, flashHud]);

  const remainQuarter = Math.floor(state.remainSec / 15);
  const stageRemainQuarter = Math.floor(state.stageRemainSec / 15);

  useEffect(() => {
    if (state.running) {
      syncNativeFocusNotification(activeLabelRef.current, '单项专注计时 · 切屏不中断', state.remainSec, true);
      return;
    }
    if (state.timelineRunning) {
      const stage = state.stages[state.stageIdx];
      syncNativeFocusNotification(
        stage ? `分段 · ${stage.label}` : '模考分段计时',
        stage?.tip || '按真卷顺序推进',
        state.stageRemainSec,
        true
      );
      return;
    }
    stopNativeFocusNotification();
  }, [state.running, state.timelineRunning, state.focusMode, state.stageIdx, remainQuarter, stageRemainQuarter]);

  const isAnyRunning = state.running || state.timelineRunning;
  const liveBadgeText = state.running
    ? `${formatFocusMmSs(state.remainSec)}`
    : state.timelineRunning
      ? `${state.stages[state.stageIdx]?.label ?? '分段'} ${formatFocusMmSs(state.stageRemainSec)}`
      : null;

  return {
    focusMode: state.focusMode,
    setFocusMode,
    presetId: state.presetId,
    customMinutes: state.customMinutes,
    totalSec: state.totalSec,
    remainSec: state.remainSec,
    running: state.running,
    note: state.note,
    setNote,
    activeLabel,
    stages: state.stages,
    stageIdx: state.stageIdx,
    stageRemainSec: state.stageRemainSec,
    timelineRunning: state.timelineRunning,
    timelineElapsed,
    ambient,
    setAmbient,
    ambientSecondary,
    setAmbientSecondary,
    ambientVolume,
    setAmbientVolume,
    ambientMixRatio,
    setAmbientMixRatio,
    pomodoroLoop,
    setPomodoroLoop,
    pomodoroPhase,
    hud,
    isAnyRunning,
    liveBadgeText,
    linkedPlanId: state.linkedPlanId,
    linkedPlanTitle: state.linkedPlanTitle,
    pendingCompletePlan,
    confirmCompleteLinkedPlan,
    dismissPendingCompletePlan,
    selectPreset,
    applyCustomMinutes,
    startFocusForPlan,
    clearLinkedPlan,
    toggleSingleRun,
    resetSingle,
    stopAndSaveEarly,
    updateStageMinutes,
    selectTimelineStage,
    toggleTimelineRun,
    skipTimelineStage,
    skipUnavailableStage,
    resetTimeline,
    stopTimelineEarly,
  };
}
