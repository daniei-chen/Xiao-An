import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DEFAULT_EXAM_TIMELINE,
  ExamStageItem,
  FOCUS_PRESETS,
  FocusSession,
  uid,
} from '@xingce/core';
import { SegmentedControl } from '../components/SegmentedControl';
import { triggerHaptic } from '../utils/nativeBridge';
import { AmbientController, AmbientProfile, playStageChime } from '../utils/sound';

interface FocusPageProps {
  sessions: FocusSession[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSaveSession: (session: FocusSession) => void;
}

const AMBIENT_OPTIONS: { id: AmbientProfile; label: string }[] = [
  { id: 'off', label: '静音' },
  { id: 'rain', label: '细雨' },
  { id: 'library', label: '自习室' },
  { id: 'tick', label: '轻滴答' },
];

export const FocusPage: React.FC<FocusPageProps> = ({
  sessions,
  soundEnabled,
  onToggleSound,
  onSaveSession,
}) => {
  const [focusMode, setFocusMode] = useState<'single' | 'timeline'>('single');

  // Single-module timer state
  const [presetId, setPresetId] = useState<string>('data_20');
  const [customMinutes, setCustomMinutes] = useState<string>('20');
  const [totalSec, setTotalSec] = useState<number>(20 * 60);
  const [remainSec, setRemainSec] = useState<number>(20 * 60);
  const [running, setRunning] = useState<boolean>(false);
  const [note, setNote] = useState<string>('');

  // 120-min Exam Timeline state
  const [stages, setStages] = useState<ExamStageItem[]>(() =>
    DEFAULT_EXAM_TIMELINE.map((s) => ({ ...s }))
  );
  const [stageIdx, setStageIdx] = useState<number>(0);
  const [stageRemainSec, setStageRemainSec] = useState<number>(
    DEFAULT_EXAM_TIMELINE[0].minutes * 60
  );
  const [timelineRunning, setTimelineRunning] = useState<boolean>(false);
  const [timelineElapsed, setTimelineElapsed] = useState<number>(0);

  // Ambient Soundscape & HUD toast
  const [ambient, setAmbient] = useState<AmbientProfile>('off');
  const ambientCtrlRef = useRef<AmbientController | null>(null);
  const [hud, setHud] = useState<string | null>(null);
  const hudTimerRef = useRef<number | null>(null);

  // Wall-clock deadline refs (prevents mobile sleep/background timer drift & StrictMode double-saves)
  const singleEndAtRef = useRef<number | null>(null);
  const stageEndAtRef = useRef<number | null>(null);
  const timelineStartAtRef = useRef<number | null>(null);
  const timelineAccumSecRef = useRef<number>(0);

  const flashHud = (text: string) => {
    if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
    setHud(text);
    hudTimerRef.current = window.setTimeout(() => setHud(null), 1700);
  };

  useEffect(() => {
    return () => {
      if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!ambientCtrlRef.current) ambientCtrlRef.current = new AmbientController();
    ambientCtrlRef.current.start(ambient);
    return () => {
      ambientCtrlRef.current?.stop();
    };
  }, [ambient]);

  // Keep phone screen awake while timer is actively running
  useEffect(() => {
    const active = running || timelineRunning;
    if (!active || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    let sentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;
    (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } })
      .wakeLock?.request('screen')
      .then((s) => {
        if (cancelled) s.release().catch(() => {});
        else sentinel = s;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      sentinel?.release().catch(() => {});
    };
  }, [running, timelineRunning]);

  const selectedPreset = FOCUS_PRESETS.find((p) => p.id === presetId);
  const activeLabel = selectedPreset ? selectedPreset.label : `自定义 ${customMinutes || 20} 分钟`;

  // Single timer wall-clock tick (zero drift & zero side-effects inside state updater)
  useEffect(() => {
    if (!running || focusMode !== 'single') {
      singleEndAtRef.current = null;
      return;
    }
    singleEndAtRef.current = Date.now() + remainSec * 1000;
    const id = window.setInterval(() => {
      const endAt = singleEndAtRef.current;
      if (endAt === null) return;
      const next = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setRemainSec(next);
      if (next <= 0) {
        singleEndAtRef.current = null;
        window.clearInterval(id);
        setRunning(false);
        playStageChime(soundEnabled);
        triggerHaptic('success');
        onSaveSession({
          id: uid('foc'),
          timestamp: Date.now(),
          presetId,
          label: activeLabel,
          targetSeconds: totalSec,
          actualSeconds: totalSec,
          completed: true,
          note: note.trim() || undefined,
        });
        flashHud(`专注完成！已记录 ${Math.max(1, Math.round(totalSec / 60))} 分钟`);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [running, focusMode, soundEnabled, presetId, activeLabel, totalSec, note, onSaveSession]);

  // Multi-stage exam timeline wall-clock tick
  useEffect(() => {
    if (!timelineRunning || focusMode !== 'timeline') {
      if (timelineStartAtRef.current !== null) {
        timelineAccumSecRef.current += Math.floor((Date.now() - timelineStartAtRef.current) / 1000);
        timelineStartAtRef.current = null;
      }
      stageEndAtRef.current = null;
      return;
    }
    stageEndAtRef.current = Date.now() + stageRemainSec * 1000;
    timelineStartAtRef.current = Date.now();
    const id = window.setInterval(() => {
      if (timelineStartAtRef.current !== null) {
        const liveElapsed =
          timelineAccumSecRef.current + Math.floor((Date.now() - timelineStartAtRef.current) / 1000);
        setTimelineElapsed(liveElapsed);
      }
      const endAt = stageEndAtRef.current;
      if (endAt === null) return;
      const next = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setStageRemainSec(next);
      if (next <= 0) {
        stageEndAtRef.current = null;
        window.clearInterval(id);
        playStageChime(soundEnabled);
        triggerHaptic('medium');
        if (stageIdx + 1 >= stages.length) {
          setTimelineRunning(false);
          const totalAll = stages.reduce((s, x) => s + x.minutes * 60, 0);
          onSaveSession({
            id: uid('foc'),
            timestamp: Date.now(),
            presetId: 'exam_timeline',
            label: '全真考场分段流',
            targetSeconds: totalAll,
            actualSeconds: totalAll,
            completed: true,
            note: note.trim() || undefined,
          });
          flashHud('全真模考计时完成！已自动归档');
        } else {
          const nextIdx = stageIdx + 1;
          setStageIdx(nextIdx);
          setStageRemainSec(stages[nextIdx].minutes * 60);
          flashHud(`进入下一阶段：${stages[nextIdx].label}`);
        }
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [timelineRunning, focusMode, stageIdx, stages, soundEnabled, note, onSaveSession]);

  const selectPreset = (id: string, minutes: number) => {
    setRunning(false);
    setPresetId(id);
    setTotalSec(minutes * 60);
    setRemainSec(minutes * 60);
  };

  const applyCustomMinutes = (val: string) => {
    setCustomMinutes(val);
    const num = Math.max(1, Math.min(240, Number(val) || 1));
    setRunning(false);
    setPresetId('custom');
    setTotalSec(num * 60);
    setRemainSec(num * 60);
  };

  const stopAndSaveEarly = () => {
    const elapsed = totalSec - remainSec;
    setRunning(false);
    if (elapsed >= 10) {
      onSaveSession({
        id: uid('foc'),
        timestamp: Date.now(),
        presetId,
        label: activeLabel,
        targetSeconds: totalSec,
        actualSeconds: elapsed,
        completed: false,
        note: note.trim() || undefined,
      });
      flashHud(`已记录本次 ${Math.max(1, Math.round(elapsed / 60))} 分钟专注`);
    } else {
      flashHud('计时不足 10 秒，已重置');
    }
    setRemainSec(totalSec);
  };

  const updateStageMinutes = (idx: number, delta: number) => {
    if (timelineRunning) return;
    setStages((prev) => {
      const next = prev.map((s, i) =>
        i === idx ? { ...s, minutes: Math.max(1, Math.min(60, s.minutes + delta)) } : s
      );
      if (idx === stageIdx) {
        setStageRemainSec(next[idx].minutes * 60);
      }
      return next;
    });
  };

  const resetTimeline = () => {
    setTimelineRunning(false);
    setStageIdx(0);
    timelineAccumSecRef.current = 0;
    timelineStartAtRef.current = null;
    setTimelineElapsed(0);
    setStageRemainSec(stages[0].minutes * 60);
  };

  const skipToNextStage = () => {
    if (stageIdx + 1 < stages.length) {
      const nextIdx = stageIdx + 1;
      setStageIdx(nextIdx);
      setStageRemainSec(stages[nextIdx].minutes * 60);
    }
  };

  const totalExamMinutes = useMemo(() => stages.reduce((s, x) => s + x.minutes, 0), [stages]);
  const currentStage = stages[stageIdx] ?? stages[0];
  const currentStageTotalSec = currentStage.minutes * 60;

  const isTimeline = focusMode === 'timeline';
  const dialRemain = isTimeline ? stageRemainSec : remainSec;
  const dialTotal = isTimeline ? currentStageTotalSec : totalSec;
  const dialRunning = isTimeline ? timelineRunning : running;
  const progress = dialTotal > 0 ? dialRemain / dialTotal : 0;
  const radius = 84;
  const circ = 2 * Math.PI * radius;
  const mm = String(Math.floor(dialRemain / 60)).padStart(2, '0');
  const ss = String(dialRemain % 60).padStart(2, '0');
  const dialTicks = Array.from({ length: 60 }, (_, i) => i);

  return (
    <div className="app-shell">
      {hud ? (
        <div className="center-hud center-hud--good">
          <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--accent)' }}>{hud}</div>
        </div>
      ) : null}

      <div className="top-bar">
        <div>
          <div className="top-bar-eyebrow">EXAM TIMER</div>
          <h1 className="top-bar-title">考场专注</h1>
        </div>
        <button type="button" className="btn btn-icon" onClick={onToggleSound} title="提示音开关">
          {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
      </div>

      {/* Mode Switch: Single Module vs 120-min Exam Timeline */}
      <SegmentedControl
        value={focusMode}
        onChange={(m) => {
          setRunning(false);
          setTimelineRunning(false);
          setFocusMode(m);
        }}
        options={[
          { id: 'single', label: '单模块计时' },
          { id: 'timeline', label: `全真分段流 (${totalExamMinutes}m)` },
        ]}
      />

      {/* Tablet Split Studio: Watch Dial on Left, Stages/Presets & Recent Logs on Right */}
      <div className="tablet-split tablet-split--equal">
      {/* Apple Watch Precision Dial */}
      <div className="card card-blue" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '22px 18px' }}>
        <div
          style={{
            fontSize: 12.5,
            fontWeight: 600,
            color: 'var(--accent)',
            background: 'var(--surface-elevated)',
            padding: '4px 12px',
            borderRadius: 999,
            boxShadow: 'var(--shadow-elevated)',
            marginBottom: 14,
          }}
        >
          {isTimeline
            ? `第 ${stageIdx + 1}/${stages.length} 段 · ${currentStage.label}`
            : activeLabel}
        </div>

        <div style={{ position: 'relative', width: 214, height: 214 }}>
          <svg width="214" height="214" viewBox="0 0 224 224">
            {dialTicks.map((tick) => {
              const angle = (tick / 60) * Math.PI * 2 - Math.PI / 2;
              const isMajor = tick % 5 === 0;
              const rOuter = 104;
              const rInner = isMajor ? 97 : 100;
              const x1 = 112 + Math.cos(angle) * rInner;
              const y1 = 112 + Math.sin(angle) * rInner;
              const x2 = 112 + Math.cos(angle) * rOuter;
              const y2 = 112 + Math.sin(angle) * rOuter;
              return (
                <line
                  key={tick}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={isMajor ? 'var(--border-strong)' : 'var(--border)'}
                  strokeWidth={isMajor ? 1.6 : 1}
                  strokeLinecap="round"
                />
              );
            })}
            <g transform="rotate(-90 112 112)">
              <circle
                cx="112"
                cy="112"
                r={radius}
                fill="none"
                stroke="var(--surface-elevated)"
                strokeWidth="9"
              />
              <circle
                cx="112"
                cy="112"
                r={radius}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={circ * (1 - progress)}
                style={{ transition: 'stroke-dashoffset 0.5s linear' }}
              />
            </g>
          </svg>
          <div
            className="tabular"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span style={{ fontSize: 42, fontWeight: 600, letterSpacing: '-0.03em' }}>
              {mm}:{ss}
            </span>
            <span style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
              {dialRunning
                ? isTimeline
                  ? `累计已考 ${Math.floor(timelineElapsed / 60)}m`
                  : '专注计时中'
                : dialRemain === 0
                  ? '已完成'
                  : isTimeline
                    ? currentStage.tip
                    : '准备就绪'}
            </span>
          </div>
        </div>

        {/* 6-Stage Proportional Timeline Bar in Exam Timeline Mode */}
        {isTimeline ? (
          <div style={{ width: '100%', display: 'flex', gap: 4, marginTop: 14 }}>
            {stages.map((st, idx) => {
              const isPast = idx < stageIdx;
              const isCur = idx === stageIdx;
              return (
                <div
                  key={st.id}
                  title={`${st.label} (${st.minutes}m)`}
                  style={{
                    flex: st.minutes,
                    height: 6,
                    borderRadius: 999,
                    background: isPast
                      ? 'var(--accent)'
                      : isCur
                        ? 'var(--accent-soft-strong)'
                        : 'var(--surface-elevated)',
                    overflow: 'hidden',
                    position: 'relative',
                  }}
                >
                  {isCur ? (
                    <div
                      style={{
                        height: '100%',
                        width: `${Math.round((1 - progress) * 100)}%`,
                        background: 'var(--accent)',
                        borderRadius: 999,
                        transition: 'width 0.5s linear',
                      }}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}

        {/* Ambient Soundscape Strip */}
        <div style={{ display: 'flex', gap: 6, marginTop: 14, flexWrap: 'wrap', justifyContent: 'center' }}>
          {AMBIENT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`chip ${ambient === opt.id ? 'active' : ''}`}
              style={{ padding: '5px 11px', fontSize: 11.5 }}
              onClick={() => setAmbient(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Dial Controls */}
        <div style={{ display: 'flex', gap: 12, marginTop: 16, alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-icon"
            style={{ background: 'var(--surface-elevated)', boxShadow: 'var(--shadow-elevated)' }}
            onClick={() => {
              if (isTimeline) resetTimeline();
              else {
                setRunning(false);
                setRemainSec(totalSec);
              }
            }}
            title="重置"
          >
            <RotateCcw size={16} />
          </button>

          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ minWidth: 146, height: 46, fontSize: 15 }}
            onClick={() => {
              if (isTimeline) {
                if (stageRemainSec === 0) resetTimeline();
                setTimelineRunning((r) => !r);
              } else {
                if (remainSec === 0) setRemainSec(totalSec);
                setRunning((r) => !r);
              }
            }}
          >
            {dialRunning ? (
              <>
                <Pause size={16} /> 暂停
              </>
            ) : (
              <>
                <Play size={16} /> {isTimeline ? '开始模考流' : '开始专注'}
              </>
            )}
          </button>

          {isTimeline ? (
            <button
              type="button"
              className="btn btn-icon"
              style={{ background: 'var(--surface-elevated)', boxShadow: 'var(--shadow-elevated)' }}
              onClick={skipToNextStage}
              disabled={stageIdx + 1 >= stages.length}
              title="切到下一模块"
            >
              <SkipForward size={15} />
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-icon"
              style={{ background: 'var(--surface-elevated)', boxShadow: 'var(--shadow-elevated)' }}
              onClick={stopAndSaveEarly}
              title="结束并记录"
            >
              <Square size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Mode Specific Right/Bottom Panel (gently dims during active focus for Apple serenity) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, opacity: dialRunning ? 0.52 : 1, transition: 'opacity 0.35s ease', minWidth: 0 }}>
      {isTimeline ? (
        <div className="card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 13.5, fontWeight: 700 }}>考场时间分配（点击调分钟）</span>
            <span className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
              合计 {totalExamMinutes} 分钟
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} className="tabular">
            {stages.map((st, idx) => {
              const isCurrent = idx === stageIdx;
              const isPassed = idx < stageIdx;
              return (
                <div
                  key={st.id}
                  className="surface-pill"
                  onClick={() => {
                    if (!timelineRunning) {
                      setStageIdx(idx);
                      setStageRemainSec(st.minutes * 60);
                    }
                  }}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 15,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderColor: isCurrent ? 'var(--accent)' : 'var(--border)',
                    opacity: isPassed ? 0.55 : 1,
                    cursor: timelineRunning ? 'default' : 'pointer',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: isCurrent ? 'var(--accent)' : 'var(--text)' }}>
                      {idx + 1}. {st.label}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{st.tip}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <button
                      type="button"
                      className="btn btn-icon"
                      style={{ width: 26, height: 26 }}
                      disabled={timelineRunning}
                      onClick={(e) => {
                        e.stopPropagation();
                        updateStageMinutes(idx, -5);
                      }}
                    >
                      <Minus size={12} />
                    </button>
                    <span style={{ minWidth: 38, textAlign: 'center', fontSize: 13, fontWeight: 700 }}>
                      {st.minutes}m
                    </span>
                    <button
                      type="button"
                      className="btn btn-icon"
                      style={{ width: 26, height: 26 }}
                      disabled={timelineRunning}
                      onClick={(e) => {
                        e.stopPropagation();
                        updateStageMinutes(idx, 5);
                      }}
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="card">
          <input
            className="input-field"
            style={{ marginBottom: 14, textAlign: 'center' }}
            placeholder="可选备注（如：2026安徽省考资料套题）"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 10 }}>
            行测模块预设
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {FOCUS_PRESETS.map((p) => {
              const active = presetId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  className="btn"
                  style={{
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    padding: '11px 12px',
                    borderColor: active ? 'var(--accent)' : 'transparent',
                    background: 'var(--surface-elevated)',
                    color: active ? 'var(--accent)' : 'var(--text)',
                    boxShadow: active
                      ? '0 0 0 2px var(--accent-soft), var(--shadow-elevated)'
                      : 'var(--shadow-elevated)',
                  }}
                  onClick={() => selectPreset(p.id, p.minutes)}
                >
                  <span style={{ fontSize: 13, fontWeight: 700 }}>{p.label}</span>
                  <span
                    className="tabular"
                    style={{
                      fontSize: 11,
                      color: active ? 'var(--accent)' : 'var(--text-muted)',
                      fontWeight: 500,
                    }}
                  >
                    {p.minutes} 分钟 · {p.tag}
                  </span>
                </button>
              );
            })}
            <div
              className="surface-pill"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 10px',
                borderRadius: 16,
                borderColor: presetId === 'custom' ? 'var(--accent)' : 'var(--border)',
              }}
            >
              <input
                type="number"
                min={1}
                max={240}
                className="input-field tabular"
                style={{ width: 58, padding: '6px 6px', textAlign: 'center' }}
                value={customMinutes}
                onChange={(e) => applyCustomMinutes(e.target.value)}
              />
              <span style={{ fontSize: 12, fontWeight: 600 }}>分钟自定义</span>
            </div>
          </div>
        </div>
      )}

      {/* Recent Focus Logs */}
      {sessions.length > 0 ? (
        <div className="card">
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 10 }}>
            最近专注记录
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} className="tabular">
            {sessions.slice(0, 5).map((s) => (
              <div
                key={s.id}
                className="surface-pill"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '9px 12px',
                  borderRadius: 14,
                  fontSize: 12.5,
                }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>{s.label}</div>
                  {s.note ? (
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{s.note}</div>
                  ) : null}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700 }}>{Math.max(1, Math.round(s.actualSeconds / 60))} 分钟</div>
                  <div style={{ fontSize: 11, color: s.completed ? 'var(--good)' : 'var(--text-muted)' }}>
                    {s.completed ? '已达标' : '提前结束'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      </div>
      </div>
    </div>
  );
};
