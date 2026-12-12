import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Headphones,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FOCUS_PRESETS, FocusSession } from '@xingce/core';
import { SegmentedControl } from '../components/SegmentedControl';
import {
  FocusTimerController,
  paperPartCount,
  plannedSeconds,
  useFocusTimerController,
} from '../hooks/useFocusTimer';
import { focusPresetLabel } from '../utils/labels';
import { registerBackHandler } from '../utils/nativeBridge';
import { AmbientProfile } from '../utils/sound';

interface FocusPageProps {
  sessions: FocusSession[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  timer?: FocusTimerController;
  authToken?: string | null;
  currentUserId?: string;
  serverBaseUrl?: string;
  localTodayFocusMinutes?: number;
  localTodayQuestions?: number;
  onJumpProfile?: () => void;
}

const AMBIENT_OPTIONS: { id: AmbientProfile; label: string; desc: string }[] = [
  { id: 'off', label: '静音', desc: '纯粹安静，无背景音干扰' },
  { id: 'rain', label: '窗外细雨', desc: '柔和粉红雨声，适合长时间阅读' },
  { id: 'library', label: '自习室氛围', desc: '低频平稳环境底噪，沉浸自习' },
  { id: 'tick', label: '考场轻滴答', desc: '每秒温和节拍，强化做题节奏感' },
  { id: 'forest', label: '林间微风', desc: '舒缓林风声景，缓解考前焦虑' },
  { id: 'ocean', label: '海浪轻拍', desc: '慢节奏潮汐白噪，深层专注心流' },
  { id: 'cafe', label: '暖调书屋', desc: '温暖低通白噪，隔绝外界杂音' },
  { id: 'stream', label: '林溪流水', desc: '清澈溪流声场，提神保持清醒' },
];

export const FocusPage: React.FC<FocusPageProps> = ({
  sessions,
  soundEnabled,
  onToggleSound,
  timer,
}) => {
  const internalTimer = useFocusTimerController();
  const activeTimer = timer ?? internalTimer;
  const {
    focusMode,
    setFocusMode,
    presetId,
    customMinutes,
    totalSec,
    remainSec,
    running,
    note,
    setNote,
    activeLabel,
    stages,
    stageIdx,
    stageRemainSec,
    timelineRunning,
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
    linkedPlanTitle,
    clearLinkedPlan,
    pendingCompletePlan,
    confirmCompleteLinkedPlan,
    dismissPendingCompletePlan,
    selectPreset,
    applyCustomMinutes,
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
  } = activeTimer;

  const [presetSheetOpen, setPresetSheetOpen] = useState(false);
  const [ambientSheetOpen, setAmbientSheetOpen] = useState(false);
  const [ambientLayerTab, setAmbientLayerTab] = useState<'primary' | 'secondary'>('primary');

  useEffect(() => {
    if (!presetSheetOpen && !ambientSheetOpen) return;
    return registerBackHandler(() => {
      setPresetSheetOpen(false);
      setAmbientSheetOpen(false);
      return true;
    });
  }, [presetSheetOpen, ambientSheetOpen]);

  const totalExamMinutes = useMemo(() => Math.round(plannedSeconds(stages) / 60), [stages]);
  const examPartCount = useMemo(() => paperPartCount(stages), [stages]);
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
  const dialTicks = useMemo(() => Array.from({ length: 60 }, (_, i) => i), []);
  const currentAmbient = AMBIENT_OPTIONS.find((o) => o.id === ambient) ?? AMBIENT_OPTIONS[0];
  const currentSecondaryAmbient =
    AMBIENT_OPTIONS.find((o) => o.id === ambientSecondary) ?? AMBIENT_OPTIONS[0];
  const ambientSummaryLabel =
    ambient !== 'off' && ambientSecondary !== 'off' && ambientSecondary !== ambient
      ? `${currentAmbient.label} + ${currentSecondaryAmbient.label}`
      : ambient !== 'off'
      ? currentAmbient.label
      : currentSecondaryAmbient.label;
  const totalFocusMins = Math.max(1, Math.round(totalSec / 60));
  const last14FocusDays = useMemo(() => {
    const out: { label: string; mins: number }[] = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86_400_000);
      d.setHours(0, 0, 0, 0);
      const start = d.getTime();
      const end = start + 86_400_000;
      const secs = sessions
        .filter((s) => s.timestamp >= start && s.timestamp < end)
        .reduce((sum, s) => sum + (s.actualSeconds || 0), 0);
      out.push({ label: `${d.getMonth() + 1}/${d.getDate()}`, mins: Math.round(secs / 60) });
    }
    return out;
  }, [sessions]);
  const max14FocusMins = Math.max(25, ...last14FocusDays.map((x) => x.mins));

  return (
    <div className="app-shell">
      {hud ? (
        <div className="center-hud center-hud--good">
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>{hud}</div>
        </div>
      ) : null}

      <div className="top-bar">
        <div>
          <div className="top-bar-eyebrow">STUDY TIMER · 切页不中断</div>
          <h1 className="top-bar-title">专注</h1>
        </div>
        <button type="button" className="btn btn-icon" onClick={onToggleSound} title="提示音开关">
          {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
      </div>

      {/* Mode Switch */}
      <SegmentedControl
        value={focusMode}
        onChange={(m) => setFocusMode(m)}
        options={[
          { id: 'single', label: '单段专注' },
          { id: 'timeline', label: `分段计时 (${totalExamMinutes}m)` },
        ]}
      />

      {/* Precision Chronograph Card */}
      <div
        className="card card-blue"
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '20px 18px' }}
      >
        {/* Top Clickable Mode/Preset Pill */}
        {isTimeline ? (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--accent)',
              background: 'var(--surface-elevated)',
              padding: '5px 12px',
              borderRadius: 999,
              boxShadow: 'var(--shadow-elevated)',
              marginBottom: 14,
            }}
          >
            {dialRunning ? (
              <span style={{ width: 6, height: 6, borderRadius: 999, background: 'var(--good)', display: 'inline-block' }} />
            ) : null}
            第 {stageIdx + 1}/{stages.length} 段 · {currentStage.label}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setPresetSheetOpen(true)}
            style={{
              border: 0,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              fontWeight: 700,
              color: 'var(--accent)',
              background: 'var(--surface-elevated)',
              padding: '6px 13px',
              borderRadius: 999,
              boxShadow: 'var(--shadow-elevated)',
              marginBottom: linkedPlanTitle ? 8 : 14,
              cursor: 'pointer',
            }}
          >
            {dialRunning ? (
              <span style={{ width: 6, height: 6, borderRadius: 999, background: 'var(--good)', display: 'inline-block' }} />
            ) : null}
            <span>{activeLabel} · {totalFocusMins}m</span>
            <ChevronDown size={14} />
          </button>
        )}

        {!isTimeline && linkedPlanTitle ? (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 11,
              fontWeight: 600,
              color: 'var(--accent)',
              background: 'var(--accent-soft)',
              padding: '4px 10px',
              borderRadius: 999,
              marginBottom: 12,
              maxWidth: '100%',
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              关联计划：{linkedPlanTitle}（达标自动完成）
            </span>
            <button
              type="button"
              onClick={clearLinkedPlan}
              aria-label="取消关联计划"
              style={{
                border: 0,
                background: 'transparent',
                color: 'var(--accent)',
                padding: 0,
                display: 'inline-flex',
                alignItems: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <X size={12} />
            </button>
          </div>
        ) : null}

        {pendingCompletePlan ? (
          <div
            className="card"
            style={{
              padding: '9px 12px',
              borderRadius: 14,
              marginBottom: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              width: '100%',
              background: 'var(--surface-elevated)',
            }}
          >
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              已完成一段专注，顺手勾选「<strong style={{ color: 'var(--text)' }}>{pendingCompletePlan.title}</strong>」？
            </span>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button type="button" className="btn btn-primary btn-pill" style={{ fontSize: 11.5, padding: '4px 10px' }} onClick={confirmCompleteLinkedPlan}>
                <Check size={12} /> 勾选完成
              </button>
              <button type="button" className="chip" style={{ fontSize: 11.5, padding: '4px 8px' }} onClick={dismissPendingCompletePlan}>
                稍后
              </button>
            </div>
          </div>
        ) : null}

        {/* Circular Dial */}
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
              <circle cx="112" cy="112" r={radius} fill="none" stroke="var(--surface-elevated)" strokeWidth="9" />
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
            <span
              style={{
                fontSize: 11,
                color: 'var(--text-muted)',
                marginTop: 2,
                maxWidth: 124,
                textAlign: 'center',
                lineHeight: 1.4,
              }}
            >
              {dialRunning
                ? isTimeline
                  ? `累计 ${Math.floor(timelineElapsed / 60)}m · 切页不中断`
                  : '计时中 · 切页不中断'
                : dialRemain === 0
                  ? '本段已完成'
                  : isTimeline
                    ? currentStage.tip
                    : '可用于刷题、纸笔申论或阅读'}
            </span>
          </div>
        </div>

        {/* Timeline proportion bar */}
        {isTimeline ? (
          <div style={{ width: '100%', display: 'flex', gap: 4, marginTop: 14 }}>
            {stages.map((st, idx) => {
              const isPast = idx < stageIdx;
              const isCur = idx === stageIdx;
              const isLocked = st.available === false;
              return (
                <div
                  key={st.id}
                  title={isLocked ? `${st.label}（暂不可计时）` : `${st.label} (${st.minutes}m)`}
                  style={{
                    flex: isLocked ? 0.35 : st.minutes,
                    height: 6,
                    borderRadius: 999,
                    background: isLocked
                      ? 'var(--border)'
                      : isPast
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

        {/* Clickable Soundscape Selector Pill */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginTop: 14 }}>
          <button
            type="button"
            onClick={() => setAmbientSheetOpen(true)}
            className="chip"
            style={{
              padding: '6px 13px',
              fontSize: 12,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Headphones size={13} color="var(--accent)" />
            <span>音色：{ambientSummaryLabel}</span>
            <ChevronDown size={13} />
          </button>
          {!isTimeline && (
            <button
              type="button"
              className={`chip ${pomodoroLoop ? 'chip--active' : ''}`}
              style={{ padding: '6px 12px', fontSize: 12 }}
              onClick={() => setPomodoroLoop((v: boolean) => !v)}
            >
              {pomodoroLoop ? `25/5 循环中 · ${pomodoroPhase === 'focus' ? '专注期' : '休息期'}` : '25/5 番茄循环'}
            </button>
          )}
        </div>

        {/* Controls */}
        <div style={{ display: 'flex', gap: 11, marginTop: 16, alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-icon"
            style={{ background: 'var(--surface-elevated)', boxShadow: 'var(--shadow-elevated)' }}
            onClick={() => (isTimeline ? resetTimeline() : resetSingle())}
            title="重置"
          >
            <RotateCcw size={16} />
          </button>

          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ minWidth: 146, height: 46, fontSize: 16, whiteSpace: 'nowrap', padding: '0 18px' }}
            onClick={() => (isTimeline ? toggleTimelineRun() : toggleSingleRun())}
          >
            {dialRunning ? (
              <>
                <Pause size={16} /> 暂停
              </>
            ) : (
              <>
                <Play size={16} /> {isTimeline ? '开始分段计时' : '开始专注'}
              </>
            )}
          </button>

          {isTimeline ? (
            <>
              <button
                type="button"
                className="btn btn-icon"
                style={{ background: 'var(--surface-elevated)', boxShadow: 'var(--shadow-elevated)' }}
                onClick={skipTimelineStage}
                title="切到下一模块"
              >
                <SkipForward size={15} />
              </button>
              <button
                type="button"
                className="btn btn-icon"
                style={{ background: 'var(--surface-elevated)', boxShadow: 'var(--shadow-elevated)' }}
                onClick={stopTimelineEarly}
                title="结束并保存本次记录"
              >
                <Square size={15} />
              </button>
            </>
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

      {/* Compact Optional Note Input */}
      <input
        className="input-field"
        style={{ textAlign: 'center', fontSize: 13 }}
        placeholder="可选留一句专注记录（如：资料 2 篇 / 申论大作文）"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />

      {/* Timeline Stages Card (only when in Timeline mode) */}
      {isTimeline ? (
        <div className="card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>考场时间分配（暂停时可调）</span>
            <span className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
              合计 {totalExamMinutes} 分钟 · 真卷 {examPartCount} 部分
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} className="tabular">
            {stages.map((st, idx) => {
              const isCurrent = idx === stageIdx;
              const isPassed = idx < stageIdx;
              const isLocked = st.available === false;
              return (
                <div
                  key={st.id}
                  className="surface-pill"
                  onClick={() => selectTimelineStage(idx)}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 18,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderColor: isCurrent ? 'var(--accent)' : 'var(--border)',
                    borderStyle: isLocked ? 'dashed' : 'solid',
                    opacity: isPassed ? 0.55 : isLocked ? 0.8 : 1,
                    cursor: timelineRunning ? 'default' : 'pointer',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: isCurrent ? 'var(--accent)' : 'var(--text)' }}>
                      {idx + 1}. {st.label}
                      {isLocked ? (
                        <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', marginLeft: 6 }}>暂不可计时</span>
                      ) : null}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{st.tip}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {isLocked ? (
                      <button
                        type="button"
                        className="chip"
                        style={{ padding: '4px 9px', fontSize: 11 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          skipUnavailableStage(idx);
                        }}
                      >
                        跳过本段
                      </button>
                    ) : (
                      <>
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
                        <span style={{ minWidth: 36, textAlign: 'center', fontSize: 13, fontWeight: 700 }}>{st.minutes}m</span>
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
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* 14-day Focus Bar Chart */}
      <div className="card" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>近 14 天专注分布</span>
          <span className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            14天累计 {last14FocusDays.reduce((s, d) => s + d.mins, 0)}m
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(14, 1fr)', gap: 4, alignItems: 'end', height: 64 }}>
          {last14FocusDays.map((day, idx) => {
            const hPct = day.mins > 0 ? Math.max(10, Math.round((day.mins / max14FocusMins) * 100)) : 6;
            return (
              <div key={idx} title={`${day.label}：${day.mins}m`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', gap: 3 }}>
                <div
                  style={{
                    width: '100%',
                    height: `${hPct}%`,
                    borderRadius: 6,
                    background: day.mins > 0 ? 'var(--accent)' : 'var(--surface-alt)',
                  }}
                />
              </div>
            );
          })}
        </div>
        <div className="tabular" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-muted)' }}>
          <span>{last14FocusDays[0]?.label}</span>
          <span>今天 {last14FocusDays[last14FocusDays.length - 1]?.mins ?? 0}m</span>
        </div>
      </div>

      {/* Recent Focus Logs (shown only when sessions exist) */}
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
                  fontSize: 12,
                }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>{s.label}</div>
                  {s.note ? <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{s.note}</div> : null}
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

      {/* Preset Selection Modal Sheet (Triggered by Top Pill) */}
      {presetSheetOpen ? (
        <div className="modal-backdrop" onClick={() => setPresetSheetOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <strong style={{ fontSize: 16 }}>选择专注预设与时长</strong>
              <button type="button" className="btn btn-icon" style={{ width: 30, height: 30 }} onClick={() => setPresetSheetOpen(false)}>
                <X size={15} />
              </button>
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
                      background: 'var(--surface)',
                      color: active ? 'var(--accent)' : 'var(--text)',
                      boxShadow: active ? '0 0 0 2px var(--accent-soft)' : 'none',
                    }}
                    onClick={() => {
                      selectPreset(p.id, p.minutes);
                      setPresetSheetOpen(false);
                    }}
                  >
                    <span style={{ fontSize: 13, fontWeight: 700 }}>{focusPresetLabel(p.id, p.label)}</span>
                    <span className="tabular" style={{ fontSize: 11, color: active ? 'var(--accent)' : 'var(--text-muted)' }}>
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
                  borderRadius: 18,
                  borderColor: presetId === 'custom' ? 'var(--accent)' : 'var(--border)',
                }}
              >
                <input
                  type="number"
                  min={1}
                  max={240}
                  className="input-field tabular"
                  style={{ width: 58, padding: '6px', textAlign: 'center' }}
                  value={customMinutes}
                  onChange={(e) => applyCustomMinutes(e.target.value)}
                />
                <span style={{ fontSize: 12, fontWeight: 600 }}>分钟自定义</span>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Rich Soundscape Picker Sheet */}
      {ambientSheetOpen ? (
        <div className="modal-backdrop" onClick={() => setAmbientSheetOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <strong style={{ fontSize: 16 }}>专注白噪音与双音色混音</strong>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>全离线本地声场合成 · 支持主音色叠加第二个环境音</div>
              </div>
              <button type="button" className="btn btn-icon" style={{ width: 30, height: 30 }} onClick={() => setAmbientSheetOpen(false)}>
                <X size={15} />
              </button>
            </div>

            {/* Volume slider */}
            <div
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 14,
                padding: '10px 12px',
                marginBottom: 10,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <Volume2 size={15} color="var(--accent)" />
              <span style={{ fontSize: 12, fontWeight: 600 }}>音量</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(ambientVolume * 100)}
                onChange={(e) => setAmbientVolume(Number(e.target.value) / 100)}
                aria-label="白噪音音量"
                style={{ flex: 1, accentColor: 'var(--accent)', cursor: 'pointer' }}
              />
              <span className="tabular" style={{ fontSize: 12, color: 'var(--text-secondary)', minWidth: 36, textAlign: 'right' }}>
                {Math.round(ambientVolume * 100)}%
              </span>
            </div>

            {ambient !== 'off' && ambientSecondary !== 'off' && ambient !== ambientSecondary ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  background: 'var(--surface)',
                  borderRadius: 14,
                  padding: '10px 12px',
                  marginBottom: 12,
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 600 }}>混音比例</span>
                <input
                  type="range"
                  min={15}
                  max={85}
                  value={Math.round(ambientMixRatio * 100)}
                  onChange={(e) => setAmbientMixRatio(Number(e.target.value) / 100)}
                  aria-label="主辅声场混音比例"
                  style={{ flex: 1, accentColor: 'var(--accent)', cursor: 'pointer' }}
                />
                <span className="tabular" style={{ fontSize: 11, color: 'var(--text-secondary)', minWidth: 64, textAlign: 'right' }}>
                  {Math.round((1 - ambientMixRatio) * 100)}/{Math.round(ambientMixRatio * 100)}
                </span>
              </div>
            ) : null}

            {/* Primary vs Secondary Layer Tabs */}
            <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
              <button
                type="button"
                className={`chip ${ambientLayerTab === 'primary' ? 'chip--active' : ''}`}
                onClick={() => setAmbientLayerTab('primary')}
                style={{ flex: 1, justifyContent: 'center', padding: '7px 10px', fontSize: 12 }}
              >
                主音色：{currentAmbient.label}
              </button>
              <button
                type="button"
                className={`chip ${ambientLayerTab === 'secondary' ? 'chip--active' : ''}`}
                onClick={() => setAmbientLayerTab('secondary')}
                style={{ flex: 1, justifyContent: 'center', padding: '7px 10px', fontSize: 12 }}
              >
                叠音混音：{currentSecondaryAmbient.label}
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {AMBIENT_OPTIONS.map((opt) => {
                const selectedId = ambientLayerTab === 'primary' ? ambient : ambientSecondary;
                const active = selectedId === opt.id;
                const usedInOtherLayer =
                  opt.id !== 'off' &&
                  (ambientLayerTab === 'primary' ? ambientSecondary === opt.id : ambient === opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      if (ambientLayerTab === 'primary') {
                        setAmbient(opt.id);
                      } else {
                        setAmbientSecondary(opt.id);
                      }
                    }}
                    style={{
                      border: '1px solid',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                      borderRadius: 14,
                      padding: '10px 12px',
                      textAlign: 'left',
                      background: active ? 'var(--accent-soft)' : 'var(--surface)',
                      color: 'var(--text)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 3,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: active ? 'var(--accent)' : 'var(--text)' }}>
                      <span>{opt.label}{usedInOtherLayer ? ' · 已选另一层' : ''}</span>
                      {active ? <Check size={14} /> : null}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{opt.desc}</div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: 12 }}
              onClick={() => setAmbientSheetOpen(false)}
            >
              完成声场设置
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};
