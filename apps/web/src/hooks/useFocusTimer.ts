import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_EXAM_TIMELINE,
  ExamStageItem,
  FOCUS_PRESETS,
  FocusSession,
  uid,
} from '@xingce/core';
import { triggerHaptic } from '../utils/nativeBridge';
import { AmbientController, AmbientProfile, playStageChime } from '../utils/sound';

const TIMER_STORAGE_KEY = 'xiaoan_focus_timer_state_v1';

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
  stages: ExamStageItem[];
  stageIdx: number;
  stageRemainSec: number;
  timelineRunning: boolean;
  stageEndAt: number | null;
  timelineElapsedBase: number;
  timelineStartedAt: number | null;
  timelineRunId: string | null;
}

function defaultState(): PersistedFocusState {
  return {
    focusMode: 'single',
    presetId: 'data_20',
    customMinutes: '20',
    totalSec: 20 * 60,
    remainSec: 20 * 60,
    running: false,
    singleEndAt: null,
    singleRunId: null,
    note: '',
    stages: DEFAULT_EXAM_TIMELINE.map((s) => ({ ...s })),
    stageIdx: 0,
    stageRemainSec: DEFAULT_EXAM_TIMELINE[0].minutes * 60,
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
    const merged: PersistedFocusState = {
      ...base,
      ...parsed,
      stages:
        Array.isArray(parsed.stages) && parsed.stages.length > 0
          ? parsed.stages
          : base.stages,
    };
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
  stages: ExamStageItem[];
  stageIdx: number;
  stageRemainSec: number;
  timelineRunning: boolean;
  timelineElapsed: number;
  ambient: AmbientProfile;
  setAmbient: (profile: AmbientProfile) => void;
  hud: string | null;
  isAnyRunning: boolean;
  liveBadgeText: string | null;
  selectPreset: (id: string, minutes: number) => void;
  applyCustomMinutes: (val: string) => void;
  toggleSingleRun: () => void;
  resetSingle: () => void;
  stopAndSaveEarly: () => void;
  updateStageMinutes: (idx: number, delta: number) => void;
  selectTimelineStage: (idx: number) => void;
  toggleTimelineRun: () => void;
  skipTimelineStage: () => void;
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
  onSaveSession: (session: FocusSession) => void
): FocusTimerController {
  const [state, setState] = useState<PersistedFocusState>(loadPersistedState);
  const [ambient, setAmbient] = useState<AmbientProfile>('off');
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
  const stateRef = useRef(state);
  stateRef.current = state;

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
    ambientCtrlRef.current.start(ambient);
    return () => {
      ambientCtrlRef.current?.stop();
    };
  }, [ambient]);

  useEffect(() => {
    return () => {
      if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
    };
  }, []);

  // Screen WakeLock while running
  useEffect(() => {
    const active = state.running || state.timelineRunning;
    if (!active || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    let sentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;
    (
      navigator as Navigator & {
        wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> };
      }
    ).wakeLock
      ?.request('screen')
      .then((s) => {
        if (cancelled) s.release().catch(() => {});
        else sentinel = s;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      sentinel?.release().catch(() => {});
    };
  }, [state.running, state.timelineRunning]);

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
          flashHud(`专注完成！已记录 ${Math.max(1, Math.round(cur.totalSec / 60))} 分钟`);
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
      triggerHaptic('medium');
      if (cur.stageIdx + 1 >= cur.stages.length) {
        const totalAll = cur.stages.reduce((s, x) => s + x.minutes * 60, 0);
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
          label: '全真考场分段流',
          targetSeconds: totalAll,
          actualSeconds: totalAll,
          completed: true,
          note: cur.note.trim() || undefined,
        });
        if (saved) flashHud('全真模考计时完成！已自动归档');
      } else {
        const nextIdx = cur.stageIdx + 1;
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
      if (saved) flashHud(`已记录本次 ${Math.max(1, Math.round(elapsed / 60))} 分钟专注`);
    } else {
      flashHud('计时不足 10 秒，已重置');
    }
  }, [saveSessionOnce, flashHud]);

  const updateStageMinutes = useCallback((idx: number, delta: number) => {
    setState((prev) => {
      if (prev.timelineRunning) return prev;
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

  const toggleTimelineRun = useCallback(() => {
    triggerHaptic('light');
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
        prev.stageRemainSec <= 0 ? prev.stages[prev.stageIdx].minutes * 60 : prev.stageRemainSec;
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
  }, []);

  const skipTimelineStage = useCallback(() => {
    triggerHaptic('light');
    setState((prev) => {
      const nextIdx = prev.stageIdx + 1;
      if (nextIdx >= prev.stages.length) {
        const totalAll = prev.stages.reduce((s, x) => s + x.minutes * 60, 0);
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
            label: '全真考场分段流',
            targetSeconds: totalAll,
            actualSeconds: actual,
            completed: true,
            note: prev.note.trim() || undefined,
          });
          flashHud('已记录本次模考分段流');
        }
        setTimelineElapsed(0);
        return {
          ...prev,
          timelineRunning: false,
          stageEndAt: null,
          stageIdx: 0,
          stageRemainSec: prev.stages[0].minutes * 60,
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
    setState((prev) => ({
      ...prev,
      timelineRunning: false,
      stageEndAt: null,
      stageIdx: 0,
      stageRemainSec: prev.stages[0].minutes * 60,
      timelineElapsedBase: 0,
      timelineStartedAt: null,
      timelineRunId: null,
    }));
  }, []);

  const stopTimelineEarly = useCallback(() => {
    const cur = stateRef.current;
    const totalAll = cur.stages.reduce((s, x) => s + x.minutes * 60, 0);
    const actual =
      cur.timelineElapsedBase +
      (cur.timelineStartedAt
        ? Math.max(0, Math.floor((Date.now() - cur.timelineStartedAt) / 1000))
        : 0);
    setTimelineElapsed(0);
    setState((prev) => ({
      ...prev,
      timelineRunning: false,
      stageEndAt: null,
      stageIdx: 0,
      stageRemainSec: prev.stages[0].minutes * 60,
      timelineElapsedBase: 0,
      timelineStartedAt: null,
      timelineRunId: null,
    }));
    if (actual >= 10) {
      const saved = saveSessionOnce(cur.timelineRunId, {
        id: uid('foc'),
        timestamp: Date.now(),
        presetId: 'exam_timeline',
        label: '全真考场分段流',
        targetSeconds: totalAll,
        actualSeconds: actual,
        completed: false,
        note: cur.note.trim() || undefined,
      });
      if (saved) flashHud(`已保存本次 ${Math.max(1, Math.round(actual / 60))} 分钟模考专注`);
    } else {
      flashHud('计时不足 10 秒，已重置');
    }
  }, [saveSessionOnce, flashHud]);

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
    hud,
    isAnyRunning,
    liveBadgeText,
    selectPreset,
    applyCustomMinutes,
    toggleSingleRun,
    resetSingle,
    stopAndSaveEarly,
    updateStageMinutes,
    selectTimelineStage,
    toggleTimelineRun,
    skipTimelineStage,
    resetTimeline,
    stopTimelineEarly,
  };
}
