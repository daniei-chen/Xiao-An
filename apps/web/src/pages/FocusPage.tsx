import React, { useMemo } from 'react';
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
import { FOCUS_PRESETS, FocusSession } from '@xingce/core';
import { SegmentedControl } from '../components/SegmentedControl';
import {
  FocusTimerController,
  paperPartCount,
  plannedSeconds,
} from '../hooks/useFocusTimer';
import { focusPresetLabel } from '../utils/labels';
import { AmbientProfile } from '../utils/sound';

interface FocusPageProps {
  sessions: FocusSession[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  timer: FocusTimerController;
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
  timer,
}) => {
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
    hud,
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
  } = timer;

  // 合计只算可做段（available !== false）：政治理论现在没有可计时题，算进去会让合计虚高。
  // 这里不写「真卷 120 分钟」——120 是我们自己旧时间线的合计，拿它当基准是循环论证。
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

  return (
    <div className="app-shell">
      {hud ? (
        <div className="center-hud center-hud--good">
          <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--accent)' }}>{hud}</div>
        </div>
      ) : null}

      <div className="top-bar">
        <div>
          <div className="top-bar-eyebrow">STUDY TIMER · 切页不中断</div>
          <h1 className="top-bar-title">专注计时</h1>
        </div>
        <button type="button" className="btn btn-icon" onClick={onToggleSound} title="提示音开关">
          {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
      </div>

      {/* Mode Switch: 单段专注 vs 分段计时（按真卷板块顺序分段限时） */}
      <SegmentedControl
        value={focusMode}
        onChange={(m) => setFocusMode(m)}
        options={[
          { id: 'single', label: '单段专注' },
          { id: 'timeline', label: `分段计时 (${totalExamMinutes}m)` },
        ]}
      />

      {/* Tablet Split Studio: Watch Dial on Left, Stages/Presets & Recent Logs on Right */}
      <div className="tablet-split tablet-split--equal">
        {/* Precision Dial */}
        <div
          className="card card-blue"
          style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '22px 18px' }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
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
            {dialRunning ? (
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 999,
                  background: 'var(--good)',
                  display: 'inline-block',
                }}
              />
            ) : null}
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

          {/* 分段计时比例条：不可做段（available === false）只留一个细标记，不占时间份额 */}
          {isTimeline ? (
            <div style={{ width: '100%', display: 'flex', gap: 4, marginTop: 14 }}>
              {stages.map((st, idx) => {
                const isPast = idx < stageIdx;
                const isCur = idx === stageIdx;
                const isLocked = st.available === false;
                return (
                  <div
                    key={st.id}
                    title={
                      isLocked
                        ? `${st.label}（暂不可计时，不计入合计）`
                        : `${st.label} (${st.minutes}m)`
                    }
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
              style={{ minWidth: 146, height: 46, fontSize: 16 }}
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

        {/* Mode Specific Right/Bottom Panel */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            opacity: dialRunning ? 0.68 : 1,
            transition: 'opacity 0.3s ease',
            minWidth: 0,
          }}
        >
          {isTimeline ? (
            <div className="card" style={{ padding: '14px 16px' }}>
              <input
                className="input-field"
                style={{ marginBottom: 12, textAlign: 'center', fontSize: 13 }}
                placeholder="可选留一句记录（可留空，不强制复盘）"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: 13.5, fontWeight: 700 }}>考场时间分配（暂停时可调整）</span>
                <span className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
                  分段合计 {totalExamMinutes} 分钟 · 真卷 {examPartCount} 部分
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} className="tabular">
                {stages.map((st, idx) => {
                  const isCurrent = idx === stageIdx;
                  const isPassed = idx < stageIdx;
                  // available === false：本段现在没有可计时的题，不计入合计、不会被自动推进；
                  // 不自动跳，只给一个手动「跳过本段」，让用户自己决定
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
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: isCurrent ? 'var(--accent)' : 'var(--text)' }}>
                          {idx + 1}. {st.label}
                          {isLocked ? (
                            <span style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--text-muted)', marginLeft: 6 }}>
                              暂不可计时
                            </span>
                          ) : null}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{st.tip}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        {isLocked ? (
                          <>
                            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>不计入</span>
                            <button
                              type="button"
                              className="chip"
                              style={{ padding: '4px 9px', fontSize: 11.5 }}
                              onClick={(e) => {
                                e.stopPropagation();
                                skipUnavailableStage(idx);
                              }}
                            >
                              跳过本段
                            </button>
                          </>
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
                          </>
                        )}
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
                placeholder="可选留一句记录（如：粉笔套题 / 纸笔练申论，可不填）"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 10 }}>
                常用专注预设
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
                      <span style={{ fontSize: 13, fontWeight: 700 }}>
                        {focusPresetLabel(p.id, p.label)}
                      </span>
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
                    borderRadius: 18,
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
