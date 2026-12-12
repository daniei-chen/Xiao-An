import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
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

function loadAmbientPrefNumber(key: string, fallback: number, min: number, max: number): number {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
  } catch {
    return fallback;
  }
}

function persistTimerStateNow(next: PersistedFocusState) {
  try {
    localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors for ephemeral timer state
  }
}

interface FocusStoreSnapshot {
  state: PersistedFocusState;
  ambient: AmbientProfile;
  ambientSecondary: AmbientProfile;
  ambientVolume: number;
  ambientMixRatio: number;
  pomodoroLoop: boolean;
  pomodoroPhase: 'focus' | 'break';
  pendingCompletePlan: { id: string; title: string } | null;
  hud: string | null;
  timelineElapsed: number;
}

const initialPersistedState = loadPersistedState();
const initialTimelineElapsed =
  initialPersistedState.timelineRunning && initialPersistedState.timelineStartedAt
    ? initialPersistedState.timelineElapsedBase +
      Math.max(0, Math.floor((Date.now() - initialPersistedState.timelineStartedAt) / 1000))
    : initialPersistedState.timelineElapsedBase;

let storeSnap: FocusStoreSnapshot = {
  state: initialPersistedState,
  ambient: 'off',
  ambientSecondary: 'off',
  ambientVolume: loadAmbientPrefNumber('xiaoan_ambient_volume_v1', 0.7, 0, 1),
  ambientMixRatio: loadAmbientPrefNumber('xiaoan_ambient_mix_v1', 0.5, 0.15, 0.85),
  pomodoroLoop: false,
  pomodoroPhase: 'focus',
  pendingCompletePlan: null,
  hud: null,
  timelineElapsed: initialTimelineElapsed,
};

const storeListeners = new Set<() => void>();
const storeCallbacks: {
  soundEnabled: boolean;
  onSaveSession: (session: FocusSession) => void;
  onCompleteLinkedPlan?: (planId: string) => void;
} = {
  soundEnabled: true,
  onSaveSession: () => {},
  onCompleteLinkedPlan: undefined,
};
const storeSavedRunIds = new Set<string>();
let storeHudTimer: number | null = null;
let storeAmbientCtrl: AmbientController | null = null;

function emitStoreChange() {
  for (const listener of storeListeners) listener();
}

function subscribeTimerStore(listener: () => void): () => void {
  storeListeners.add(listener);
  return () => {
    storeListeners.delete(listener);
  };
}

function getTimerSnapshot(): FocusStoreSnapshot {
  return storeSnap;
}

function updateStore(patch: Partial<FocusStoreSnapshot>, persistState = false) {
  storeSnap = { ...storeSnap, ...patch };
  if (persistState) {
    persistTimerStateNow(storeSnap.state);
  }
  emitStoreChange();
}

function updatePersistedState(
  updater: (prev: PersistedFocusState) => PersistedFocusState,
  persistState = true
) {
  const next = updater(storeSnap.state);
  if (next === storeSnap.state) return;
  updateStore({ state: next }, persistState);
}

function flashStoreHud(text: string) {
  if (storeHudTimer !== null) window.clearTimeout(storeHudTimer);
  updateStore({ hud: text });
  storeHudTimer = window.setTimeout(() => {
    updateStore({ hud: null });
  }, 1900);
}

function saveStoreSessionOnce(runId: string | null, session: FocusSession): boolean {
  const key = runId || session.id;
  if (storeSavedRunIds.has(key)) return false;
  storeSavedRunIds.add(key);
  storeCallbacks.onSaveSession(session);
  return true;
}

function computeActiveLabel(st: PersistedFocusState): string {
  const preset = FOCUS_PRESETS.find((p) => p.id === st.presetId);
  return preset ? preset.label : `自定义 ${st.customMinutes || 20} 分钟`;
}

function computeLiveBadgeText(st: PersistedFocusState): string | null {
  if (st.running) return formatFocusMmSs(st.remainSec);
  if (st.timelineRunning) {
    return `${st.stages[st.stageIdx]?.label ?? '分段'} ${formatFocusMmSs(st.stageRemainSec)}`;
  }
  return null;
}

export function startFocusForPlanItem(plan: { id: string; title: string; mins: number }) {
  const mins = Math.max(1, Math.min(240, Math.round(plan.mins || 25)));
  updatePersistedState(
    (prev) => ({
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
    }),
    true
  );
  flashStoreHud(`已载入计划「${plan.title}」· ${mins} 分钟`);
}

const timerActions = {
  setFocusMode(mode: 'single' | 'timeline') {
    updatePersistedState((prev) => {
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
    }, true);
  },
  setNote(note: string) {
    updatePersistedState((prev) => ({ ...prev, note }), true);
  },
  setAmbient(ambient: AmbientProfile) {
    updateStore({ ambient });
  },
  setAmbientSecondary(ambientSecondary: AmbientProfile) {
    updateStore({ ambientSecondary });
  },
  setAmbientVolume(ambientVolume: number) {
    updateStore({ ambientVolume });
  },
  setAmbientMixRatio(ambientMixRatio: number) {
    updateStore({ ambientMixRatio });
  },
  setPomodoroLoop(next: boolean | ((prev: boolean) => boolean)) {
    const val = typeof next === 'function' ? next(storeSnap.pomodoroLoop) : next;
    updateStore({ pomodoroLoop: val });
  },
  selectPreset(id: string, minutes: number) {
    updatePersistedState((prev) => ({
      ...prev,
      running: false,
      singleEndAt: null,
      singleRunId: null,
      presetId: id,
      totalSec: minutes * 60,
      remainSec: minutes * 60,
      linkedPlanId: null,
      linkedPlanTitle: null,
    }), true);
  },
  applyCustomMinutes(val: string) {
    const num = Math.max(1, Math.min(240, Number(val) || 1));
    updatePersistedState((prev) => ({
      ...prev,
      customMinutes: val,
      running: false,
      singleEndAt: null,
      singleRunId: null,
      presetId: 'custom',
      totalSec: num * 60,
      remainSec: num * 60,
    }), true);
  },
  startFocusForPlan: startFocusForPlanItem,
  clearLinkedPlan() {
    updateStore({ pendingCompletePlan: null });
    updatePersistedState((prev) => ({
      ...prev,
      linkedPlanId: null,
      linkedPlanTitle: null,
    }), true);
  },
  confirmCompleteLinkedPlan() {
    const pending = storeSnap.pendingCompletePlan;
    if (!pending) return;
    storeCallbacks.onCompleteLinkedPlan?.(pending.id);
    updateStore({ pendingCompletePlan: null });
    updatePersistedState((prev) => ({
      ...prev,
      linkedPlanId: prev.linkedPlanId === pending.id ? null : prev.linkedPlanId,
      linkedPlanTitle: prev.linkedPlanId === pending.id ? null : prev.linkedPlanTitle,
    }), true);
    flashStoreHud(`已顺手勾选完成计划「${pending.title}」`);
  },
  dismissPendingCompletePlan() {
    updateStore({ pendingCompletePlan: null });
  },
  toggleSingleRun() {
    triggerHaptic('light');
    updatePersistedState((prev) => {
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
    }, true);
  },
  resetSingle() {
    triggerHaptic('light');
    updatePersistedState((prev) => ({
      ...prev,
      running: false,
      singleEndAt: null,
      singleRunId: null,
      remainSec: prev.totalSec,
    }), true);
  },
  stopAndSaveEarly() {
    const cur = storeSnap.state;
    const left =
      cur.running && cur.singleEndAt
        ? Math.max(0, Math.ceil((cur.singleEndAt - Date.now()) / 1000))
        : cur.remainSec;
    const elapsed = Math.max(0, cur.totalSec - left);
    updatePersistedState((prev) => ({
      ...prev,
      running: false,
      singleEndAt: null,
      singleRunId: null,
      remainSec: prev.totalSec,
    }), true);
    if (elapsed >= 10) {
      const saved = saveStoreSessionOnce(cur.singleRunId, {
        id: uid('foc'),
        timestamp: Date.now(),
        presetId: cur.presetId,
        label: computeActiveLabel(cur),
        targetSeconds: cur.totalSec,
        actualSeconds: elapsed,
        completed: false,
        note: cur.note.trim() || undefined,
      });
      if (saved) {
        flashStoreHud(`已记录本次 ${Math.max(1, Math.round(elapsed / 60))} 分钟专注`);
        if (cur.linkedPlanId && cur.linkedPlanTitle) {
          updateStore({ pendingCompletePlan: { id: cur.linkedPlanId, title: cur.linkedPlanTitle } });
        }
      }
    } else {
      flashStoreHud('计时不足 10 秒，已重置');
    }
  },
  updateStageMinutes(idx: number, delta: number) {
    updatePersistedState((prev) => {
      if (prev.timelineRunning) return prev;
      const nextStages = prev.stages.map((s, i) =>
        i === idx ? { ...s, minutes: Math.max(1, Math.min(60, s.minutes + delta)) } : s
      );
      return {
        ...prev,
        stages: nextStages,
        stageRemainSec: idx === prev.stageIdx ? nextStages[idx].minutes * 60 : prev.stageRemainSec,
      };
    }, true);
  },
  selectTimelineStage(idx: number) {
    updatePersistedState((prev) => {
      if (prev.timelineRunning) return prev;
      const st = prev.stages[idx];
      if (!st) return prev;
      return {
        ...prev,
        stageIdx: idx,
        stageRemainSec: st.minutes * 60,
      };
    }, true);
  },
  skipUnavailableStage(idx: number) {
    triggerHaptic('light');
    updatePersistedState((prev) => {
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
    }, true);
  },
  toggleTimelineRun() {
    triggerHaptic('light');
    const cur = storeSnap.state;
    if (!cur.timelineRunning && cur.stages[cur.stageIdx]?.available === false) {
      flashStoreHud('本段暂无计时题目，点「跳过本段」继续');
      return;
    }
    updatePersistedState((prev) => {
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
    }, true);
  },
  skipTimelineStage() {
    triggerHaptic('light');
    updatePersistedState((prev) => {
      const nextIdx = nextAvailableStageIndex(prev.stages, prev.stageIdx + 1);
      if (nextIdx < 0) {
        const totalAll = plannedSeconds(prev.stages);
        const actual =
          prev.timelineElapsedBase +
          (prev.timelineStartedAt
            ? Math.max(0, Math.floor((Date.now() - prev.timelineStartedAt) / 1000))
            : 0);
        if (actual >= 10) {
          saveStoreSessionOnce(prev.timelineRunId, {
            id: uid('foc'),
            timestamp: Date.now(),
            presetId: 'exam_timeline',
            label: '分段计时',
            targetSeconds: totalAll,
            actualSeconds: actual,
            completed: true,
            note: prev.note.trim() || undefined,
          });
          flashStoreHud('已记录本次分段计时');
        }
        updateStore({ timelineElapsed: 0 });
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
    }, true);
  },
  resetTimeline() {
    triggerHaptic('light');
    updateStore({ timelineElapsed: 0 });
    updatePersistedState((prev) => {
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
    }, true);
  },
  stopTimelineEarly() {
    const cur = storeSnap.state;
    const totalAll = plannedSeconds(cur.stages);
    const actual =
      cur.timelineElapsedBase +
      (cur.timelineStartedAt
        ? Math.max(0, Math.floor((Date.now() - cur.timelineStartedAt) / 1000))
        : 0);
    updateStore({ timelineElapsed: 0 });
    updatePersistedState((prev) => {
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
    }, true);
    if (actual >= 10) {
      const saved = saveStoreSessionOnce(cur.timelineRunId, {
        id: uid('foc'),
        timestamp: Date.now(),
        presetId: 'exam_timeline',
        label: '分段计时',
        targetSeconds: totalAll,
        actualSeconds: actual,
        completed: false,
        note: cur.note.trim() || undefined,
      });
      if (saved) flashStoreHud(`已保存本次 ${Math.max(1, Math.round(actual / 60))} 分钟分段计时`);
    } else {
      flashStoreHud('计时不足 10 秒，已重置');
    }
  },
};

export function useFocusTimerLiveBadge(): string | null {
  return useSyncExternalStore(
    subscribeTimerStore,
    () => computeLiveBadgeText(storeSnap.state),
    () => null
  );
}

/**
 * 宿主副作用钩子：运行 250ms 墙钟推进、WakeLock、白噪控制与原生通知同步。
 * 刻意仅订阅低频运行标志与 15s 档位，绝不在每秒 tick 时重渲染挂载组件。
 */
export function useFocusTimerHost(
  soundEnabled: boolean,
  onSaveSession: (session: FocusSession) => void,
  onCompleteLinkedPlan?: (planId: string) => void
): { startFocusForPlan: (plan: { id: string; title: string; mins: number }) => void } {
  storeCallbacks.soundEnabled = soundEnabled;
  storeCallbacks.onSaveSession = onSaveSession;
  storeCallbacks.onCompleteLinkedPlan = onCompleteLinkedPlan;

  const running = useSyncExternalStore(subscribeTimerStore, () => storeSnap.state.running);
  const singleEndAt = useSyncExternalStore(subscribeTimerStore, () => storeSnap.state.singleEndAt);
  const timelineRunning = useSyncExternalStore(subscribeTimerStore, () => storeSnap.state.timelineRunning);
  const stageEndAt = useSyncExternalStore(subscribeTimerStore, () => storeSnap.state.stageEndAt);
  const stageIdx = useSyncExternalStore(subscribeTimerStore, () => storeSnap.state.stageIdx);
  const remainQuarter = useSyncExternalStore(subscribeTimerStore, () => Math.floor(storeSnap.state.remainSec / 15));
  const stageRemainQuarter = useSyncExternalStore(
    subscribeTimerStore,
    () => Math.floor(storeSnap.state.stageRemainSec / 15)
  );
  const ambient = useSyncExternalStore(subscribeTimerStore, () => storeSnap.ambient);
  const ambientSecondary = useSyncExternalStore(subscribeTimerStore, () => storeSnap.ambientSecondary);
  const ambientVolume = useSyncExternalStore(subscribeTimerStore, () => storeSnap.ambientVolume);
  const ambientMixRatio = useSyncExternalStore(subscribeTimerStore, () => storeSnap.ambientMixRatio);

  // Flush focus timer snapshot only when page hides/unloads (not every 1s tick)
  useEffect(() => {
    const flushOnHide = () => persistTimerStateNow(storeSnap.state);
    const onVis = () => {
      if (document.visibilityState === 'hidden') flushOnHide();
    };
    window.addEventListener('pagehide', flushOnHide);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', flushOnHide);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  useEffect(() => {
    if (!storeAmbientCtrl) storeAmbientCtrl = new AmbientController();
    storeAmbientCtrl.start(ambient, ambientSecondary, ambientVolume, ambientMixRatio);
    setNativeAmbientAudioFocus(ambient !== 'off' || ambientSecondary !== 'off');
    return () => {
      storeAmbientCtrl?.stop();
      setNativeAmbientAudioFocus(false);
    };
  }, [ambient, ambientSecondary]);

  useEffect(() => {
    storeAmbientCtrl?.setMixRatio(ambientMixRatio);
    try {
      localStorage.setItem('xiaoan_ambient_mix_v1', String(ambientMixRatio));
    } catch {
      // ignore storage quota errors
    }
  }, [ambientMixRatio]);

  useEffect(() => {
    storeAmbientCtrl?.setVolume(ambientVolume);
    try {
      localStorage.setItem('xiaoan_ambient_volume_v1', String(ambientVolume));
    } catch {
      // ignore storage quota errors
    }
  }, [ambientVolume]);

  useEffect(() => {
    return () => {
      if (storeHudTimer !== null) window.clearTimeout(storeHudTimer);
    };
  }, []);

  const wakeLockWarnedRef = useRef(false);
  useEffect(() => {
    const active = running || timelineRunning;
    setNativeKeepScreenOn(active);
    if (!active) return;
    const wakeLock =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { wakeLock?: WakeLockApi }).wakeLock
        : undefined;
    if (!wakeLock || typeof wakeLock.request !== 'function') {
      if (!wakeLockWarnedRef.current && typeof window !== 'undefined' && !window.XingceNative?.setKeepScreenOn) {
        wakeLockWarnedRef.current = true;
        flashStoreHud('本设备不支持屏幕常亮：计时中请手动保持屏幕点亮');
      }
      return () => {
        setNativeKeepScreenOn(false);
      };
    }

    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;
    const acquire = () => {
      if (cancelled || (typeof document !== 'undefined' && document.visibilityState !== 'visible')) return;
      wakeLock
        .request('screen')
        .then((s) => {
          if (cancelled) {
            void s.release().catch(() => {});
            return;
          }
          sentinel = s;
          const onRelease = () => {
            if (sentinel === s) sentinel = null;
          };
          if (typeof s.addEventListener === 'function') s.addEventListener('release', onRelease);
          else s.onrelease = onRelease;
        })
        .catch(() => {});
    };

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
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
  }, [running, timelineRunning]);

  // Single timer wall-clock ticker (zero localStorage writes per tick!)
  useEffect(() => {
    if (!running || !singleEndAt) return;
    const endAt = singleEndAt;
    const tick = () => {
      const next = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      updatePersistedState((prev) => {
        if (!prev.running || prev.singleEndAt !== endAt) return prev;
        if (prev.remainSec === next && next > 0) return prev;
        if (next <= 0) {
          return { ...prev, remainSec: 0, running: false, singleEndAt: null };
        }
        return { ...prev, remainSec: next };
      }, next <= 0);
      if (next <= 0) {
        const cur = storeSnap.state;
        const saved = saveStoreSessionOnce(cur.singleRunId, {
          id: uid('foc'),
          timestamp: Date.now(),
          presetId: cur.presetId,
          label: computeActiveLabel(cur),
          targetSeconds: cur.totalSec,
          actualSeconds: cur.totalSec,
          completed: true,
          note: cur.note.trim() || undefined,
        });
        if (saved) {
          playStageChime(storeCallbacks.soundEnabled);
          triggerHaptic('success');
          if (cur.linkedPlanId) {
            storeCallbacks.onCompleteLinkedPlan?.(cur.linkedPlanId);
            updatePersistedState((prev) => ({ ...prev, linkedPlanId: null, linkedPlanTitle: null }), true);
            flashStoreHud(`专注完成！已自动勾选「${cur.linkedPlanTitle || '关联计划'}」`);
          } else if (storeSnap.pomodoroLoop) {
            const nextIsBreak = storeSnap.pomodoroPhase === 'focus';
            const nextPhase = nextIsBreak ? 'break' : 'focus';
            const nextSec = nextIsBreak ? 5 * 60 : 25 * 60;
            updateStore({ pomodoroPhase: nextPhase });
            updatePersistedState(
              (prev) => ({
                ...prev,
                totalSec: nextSec,
                remainSec: nextSec,
                running: true,
                singleEndAt: Date.now() + nextSec * 1000,
                singleRunId: uid('foc'),
              }),
              true
            );
            flashStoreHud(nextIsBreak ? '25分钟专注达标，自动切入 5 分钟休息' : '休息结束，自动开启下一轮 25 分钟番茄专注');
          } else {
            flashStoreHud(`专注完成！已记录 ${Math.max(1, Math.round(cur.totalSec / 60))} 分钟`);
          }
        }
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [running, singleEndAt]);

  // Multi-stage exam timeline wall-clock ticker (zero localStorage writes per tick!)
  useEffect(() => {
    if (!timelineRunning || !stageEndAt) return;
    const endAt = stageEndAt;
    const tick = () => {
      const cur = storeSnap.state;
      const next = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      if (next > 0) {
        const nextElapsed =
          cur.timelineStartedAt !== null
            ? cur.timelineElapsedBase + Math.max(0, Math.floor((Date.now() - cur.timelineStartedAt) / 1000))
            : cur.timelineElapsedBase;
        const nextState =
          cur.timelineRunning && cur.stageEndAt === endAt && cur.stageRemainSec !== next
            ? { ...cur, stageRemainSec: next }
            : cur;
        if (nextState !== cur || storeSnap.timelineElapsed !== nextElapsed) {
          updateStore({ state: nextState, timelineElapsed: nextElapsed }, false);
        }
        return;
      }

      playStageChime(storeCallbacks.soundEnabled);
      vibrateStageAlert();
      const nextIdx = nextAvailableStageIndex(cur.stages, cur.stageIdx + 1);
      if (nextIdx < 0) {
        const totalAll = plannedSeconds(cur.stages);
        updateStore({ timelineElapsed: totalAll });
        updatePersistedState(
          (prev) => ({
            ...prev,
            timelineRunning: false,
            stageEndAt: null,
            stageRemainSec: 0,
            timelineStartedAt: null,
            timelineElapsedBase: totalAll,
          }),
          true
        );
        const saved = saveStoreSessionOnce(cur.timelineRunId, {
          id: uid('foc'),
          timestamp: Date.now(),
          presetId: 'exam_timeline',
          label: '分段计时',
          targetSeconds: totalAll,
          actualSeconds: totalAll,
          completed: true,
          note: cur.note.trim() || undefined,
        });
        if (saved) flashStoreHud('分段计时完成！已自动归档');
      } else {
        const nextSec = cur.stages[nextIdx].minutes * 60;
        const nextEndAt = Date.now() + nextSec * 1000;
        updatePersistedState(
          (prev) => ({
            ...prev,
            stageIdx: nextIdx,
            stageRemainSec: nextSec,
            stageEndAt: nextEndAt,
          }),
          true
        );
        flashStoreHud(`进入下一阶段：${cur.stages[nextIdx].label}`);
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [timelineRunning, stageEndAt]);

  useEffect(() => {
    const cur = storeSnap.state;
    if (cur.running) {
      syncNativeFocusNotification(computeActiveLabel(cur), '单项专注计时 · 切屏不中断', cur.remainSec, true);
      return;
    }
    if (cur.timelineRunning) {
      const stage = cur.stages[cur.stageIdx];
      syncNativeFocusNotification(
        stage ? `分段 · ${stage.label}` : '模考分段计时',
        stage?.tip || '按真卷顺序推进',
        cur.stageRemainSec,
        true
      );
      return;
    }
    stopNativeFocusNotification();
  }, [running, timelineRunning, stageIdx, remainQuarter, stageRemainQuarter]);

  return { startFocusForPlan: startFocusForPlanItem };
}

export function useFocusTimerController(): FocusTimerController {
  const snap = useSyncExternalStore(subscribeTimerStore, getTimerSnapshot);
  return useMemo<FocusTimerController>(() => {
    const { state } = snap;
    return {
      focusMode: state.focusMode,
      setFocusMode: timerActions.setFocusMode,
      presetId: state.presetId,
      customMinutes: state.customMinutes,
      totalSec: state.totalSec,
      remainSec: state.remainSec,
      running: state.running,
      note: state.note,
      setNote: timerActions.setNote,
      activeLabel: computeActiveLabel(state),
      stages: state.stages,
      stageIdx: state.stageIdx,
      stageRemainSec: state.stageRemainSec,
      timelineRunning: state.timelineRunning,
      timelineElapsed: snap.timelineElapsed,
      ambient: snap.ambient,
      setAmbient: timerActions.setAmbient,
      ambientSecondary: snap.ambientSecondary,
      setAmbientSecondary: timerActions.setAmbientSecondary,
      ambientVolume: snap.ambientVolume,
      setAmbientVolume: timerActions.setAmbientVolume,
      ambientMixRatio: snap.ambientMixRatio,
      setAmbientMixRatio: timerActions.setAmbientMixRatio,
      pomodoroLoop: snap.pomodoroLoop,
      setPomodoroLoop: timerActions.setPomodoroLoop,
      pomodoroPhase: snap.pomodoroPhase,
      hud: snap.hud,
      isAnyRunning: state.running || state.timelineRunning,
      liveBadgeText: computeLiveBadgeText(state),
      linkedPlanId: state.linkedPlanId,
      linkedPlanTitle: state.linkedPlanTitle,
      pendingCompletePlan: snap.pendingCompletePlan,
      confirmCompleteLinkedPlan: timerActions.confirmCompleteLinkedPlan,
      dismissPendingCompletePlan: timerActions.dismissPendingCompletePlan,
      selectPreset: timerActions.selectPreset,
      applyCustomMinutes: timerActions.applyCustomMinutes,
      startFocusForPlan: timerActions.startFocusForPlan,
      clearLinkedPlan: timerActions.clearLinkedPlan,
      toggleSingleRun: timerActions.toggleSingleRun,
      resetSingle: timerActions.resetSingle,
      stopAndSaveEarly: timerActions.stopAndSaveEarly,
      updateStageMinutes: timerActions.updateStageMinutes,
      selectTimelineStage: timerActions.selectTimelineStage,
      toggleTimelineRun: timerActions.toggleTimelineRun,
      skipTimelineStage: timerActions.skipTimelineStage,
      skipUnavailableStage: timerActions.skipUnavailableStage,
      resetTimeline: timerActions.resetTimeline,
      stopTimelineEarly: timerActions.stopTimelineEarly,
    };
  }, [snap]);
}

export function useFocusTimer(
  soundEnabled: boolean,
  onSaveSession: (session: FocusSession) => void,
  onCompleteLinkedPlan?: (planId: string) => void
): FocusTimerController {
  useFocusTimerHost(soundEnabled, onSaveSession, onCompleteLinkedPlan);
  return useFocusTimerController();
}
