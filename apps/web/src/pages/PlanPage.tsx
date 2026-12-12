import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Plus, Sparkles, X } from 'lucide-react';
import { PlanTimePeriod, PlanTodoItem, computeExamPhaseStrategy, findOverdueTodos } from '@xingce/core';
import { registerBackHandler } from '../utils/nativeBridge';
import { playCorrectSound } from '../utils/sound';

interface PlanPageProps {
  todos: PlanTodoItem[];
  soundEnabled: boolean;
  targetExamDate?: string;
  dailyMinutesBudget?: number;
  onUpsertTodo: (todo: Omit<PlanTodoItem, 'updatedAt'>) => void;
  onToggleTodo: (id: string) => void;
  onDeleteTodo: (id: string) => void;
  onJumpLinkedRoute?: (routeId: string) => void;
  onStartFocusForPlan: (todo: PlanTodoItem) => void;
}

type PlanTimeMode = 'unlimited' | 'range';

interface PlanDraft {
  id: string;
  title: string;
  date: string;
  timeMode: PlanTimeMode;
  startTime: string;
  endTime: string;
  mins: number;
  customTag: string;
  done: boolean;
}

const WEEK_SHORT = ['日', '一', '二', '三', '四', '五', '六'];

const RANGE_PRESETS: { start: string; end: string; label: string }[] = [
  { start: '09:00', end: '11:00', label: '09:00–11:00' },
  { start: '14:30', end: '16:30', label: '14:30–16:30' },
  { start: '19:30', end: '21:00', label: '19:30–21:00' },
];

/** 早上 05:00–12:00 | 下午 12:00–17:30 | 晚上 17:30–24:00 | 凌晨 00:00–05:00 */
function classifyTime(hhmm: string): PlanTimePeriod {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return 'none';
  const [h, m] = hhmm.split(':').map(Number);
  const mins = h * 60 + m;
  if (mins < 5 * 60) return 'dawn';
  if (mins < 12 * 60) return 'morning';
  if (mins < 17 * 60 + 30) return 'afternoon';
  return 'evening';
}

function calcRangeMins(start: string, end: string): number {
  if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  const diff = eh * 60 + em - (sh * 60 + sm);
  return diff > 0 ? diff : 0;
}

function toIso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function addDays(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + delta);
  return toIso(dt);
}

function dateLabel(iso: string, todayIso: string): string {
  if (iso === todayIso) return '今天';
  if (iso === addDays(todayIso, 1)) return '明天';
  if (iso === addDays(todayIso, 2)) return '后天';
  if (iso === addDays(todayIso, -1)) return '昨天';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return `${m}月${d}日 · 周${WEEK_SHORT[dt.getDay()]}`;
}

export const PlanPage: React.FC<PlanPageProps> = ({
  todos: rawTodos,
  soundEnabled,
  targetExamDate,
  dailyMinutesBudget,
  onUpsertTodo,
  onToggleTodo,
  onDeleteTodo,
  onJumpLinkedRoute,
  onStartFocusForPlan,
}) => {
  const todayIso = useMemo(() => toIso(new Date()), []);
  const tomorrowIso = useMemo(() => addDays(todayIso, 1), [todayIso]);
  const todos = useMemo(() => rawTodos.filter((t) => !t.deleted), [rawTodos]);
  const stageHint = useMemo(() => computeExamPhaseStrategy(targetExamDate), [targetExamDate]);

  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [weekOffset, setWeekOffset] = useState(0);
  const [showDone, setShowDone] = useState(false);
  const [cheerMsg, setCheerMsg] = useState<string | null>(null);
  const [editing, setEditing] = useState<PlanDraft | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!editing) return;
    return registerBackHandler(() => {
      setEditing(null);
      return true;
    });
  }, [editing]);

  /* User's own previously created tags for quick 1-tap reuse */
  const recentCustomTags = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const t of todos) {
      const tag = t.customTag?.trim();
      if (tag && !seen.has(tag)) {
        seen.add(tag);
        out.push(tag);
        if (out.length >= 6) break;
      }
    }
    return out;
  }, [todos]);

  const fireConfetti = (big: boolean) => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    cvs.width = cvs.offsetWidth;
    cvs.height = cvs.offsetHeight;
    const colors = ['#0070e0', '#34c759', '#ff9500', '#5856d6', '#ff3b30'];
    const parts = Array.from({ length: big ? 44 : 26 }, (_, i) => ({
      x: i % 2 === 0 ? cvs.width * 0.12 : cvs.width * 0.88,
      y: cvs.height * 0.28,
      vx: (i % 2 === 0 ? 1 : -1) * (2 + Math.random() * 4.5),
      vy: -(4 + Math.random() * 5),
      color: colors[i % colors.length],
      size: 5 + Math.random() * 4,
      life: 0,
    }));
    let raf = 0;
    const step = () => {
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      let alive = 0;
      for (const p of parts) {
        p.life += 1;
        if (p.life > 55) continue;
        alive += 1;
        p.vy += 0.24;
        p.x += p.vx;
        p.y += p.vy;
        ctx.globalAlpha = Math.max(0, 1 - p.life / 55);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size * 0.7);
      }
      if (alive > 0) raf = requestAnimationFrame(step);
      else ctx.clearRect(0, 0, cvs.width, cvs.height);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  };

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, idx) => {
      const iso = addDays(todayIso, weekOffset * 7 + idx - 1);
      const dayTodos = todos.filter((t) => t.date === iso);
      const pending = dayTodos.filter((t) => !t.done).length;
      const done = dayTodos.filter((t) => t.done).length;
      const dNum = Number(iso.split('-')[2]);
      const wk = WEEK_SHORT[new Date(iso + 'T12:00:00').getDay()];
      return { iso, dNum, wk, pending, done };
    });
  }, [todayIso, weekOffset, todos]);

  const calendarMonthLabel = useMemo(() => {
    const [y, m] = selectedDate.split('-').map(Number);
    return `${y}年${m}月`;
  }, [selectedDate]);

  const dayTodos = useMemo(() => todos.filter((t) => t.date === selectedDate), [todos, selectedDate]);
  const openTodos = dayTodos.filter((t) => !t.done);
  const doneTodos = dayTodos.filter((t) => t.done);
  const totalMins = dayTodos.reduce((s, t) => s + (t.mins > 0 ? t.mins : 0), 0);
  const doneMins = doneTodos.reduce((s, t) => s + (t.mins > 0 ? t.mins : 0), 0);
  const countPct = dayTodos.length > 0 ? Math.round((doneTodos.length / dayTodos.length) * 100) : 0;

  const scheduledTodos = useMemo(
    () =>
      openTodos
        .filter((t) => Boolean(t.startTime?.trim()))
        .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || '')),
    [openTodos]
  );
  const flexibleTodos = useMemo(
    () => openTodos.filter((t) => !t.startTime?.trim()),
    [openTodos]
  );
  const showGroupHeadings = scheduledTodos.length > 0 && flexibleTodos.length > 0;
  const overdueTodos = useMemo(() => findOverdueTodos(todos, todayIso, 7), [todos, todayIso]);

  const carryOverOverdueToToday = () => {
    if (overdueTodos.length === 0) return;
    for (const item of overdueTodos) {
      onUpsertTodo({ ...item, date: todayIso });
    }
    playCorrectSound(soundEnabled, 1);
    setCheerMsg(`已将 ${overdueTodos.length} 项顺延到今天`);
    window.setTimeout(() => setCheerMsg(null), 2200);
  };

  const toggleTodo = (id: string) => {
    const target = todos.find((t) => t.id === id);
    onToggleTodo(id);
    if (target && !target.done) {
      const remaining = openTodos.filter((t) => t.id !== id).length;
      const allDone = remaining === 0;
      playCorrectSound(soundEnabled, allDone ? 3 : 1);
      fireConfetti(allDone);
      setCheerMsg(allDone ? '今日计划全部完成！' : '已完成一项');
      window.setTimeout(() => setCheerMsg(null), 2200);
    }
  };

  const openEditor = (existing?: PlanTodoItem) => {
    if (existing) {
      const hasRange = Boolean(existing.startTime?.trim());
      setEditing({
        id: existing.id,
        title: existing.title,
        date: existing.date,
        timeMode: hasRange ? 'range' : 'unlimited',
        startTime: existing.startTime || '09:00',
        endTime: existing.endTime || '10:00',
        mins: existing.mins,
        customTag: existing.customTag ?? '',
        done: existing.done,
      });
    } else {
      setEditing({
        id: '',
        title: '',
        date: selectedDate,
        timeMode: 'unlimited',
        startTime: '09:00',
        endTime: '10:00',
        mins: 0,
        customTag: '',
        done: false,
      });
    }
  };

  const saveEditor = () => {
    if (!editing || !editing.title.trim()) return;
    const isRange = editing.timeMode === 'range';
    const cleanStart = isRange ? editing.startTime.trim() || '09:00' : '';
    const cleanEnd = isRange ? editing.endTime.trim() || '' : '';
    const computedRangeMins = isRange ? calcRangeMins(cleanStart, cleanEnd) : 0;
    const finalMins = isRange
      ? computedRangeMins > 0
        ? computedRangeMins
        : editing.mins > 0
          ? editing.mins
          : 30
      : Math.max(0, editing.mins);
    const cleanTag = editing.customTag.trim().slice(0, 12);

    const normalized: Omit<PlanTodoItem, 'updatedAt'> = {
      id: editing.id || 'p_' + Date.now(),
      title: editing.title.trim(),
      subject: 'custom',
      mins: finalMins,
      period: isRange ? classifyTime(cleanStart) : 'none',
      startTime: cleanStart,
      ...(cleanEnd ? { endTime: cleanEnd } : {}),
      ...(cleanTag ? { customTag: cleanTag } : {}),
      date: editing.date,
      done: editing.done,
    };
    onUpsertTodo(normalized);
    setSelectedDate(normalized.date);
    setEditing(null);
  };

  const renderTodoItem = (t: PlanTodoItem) => {
    const timeText = t.startTime
      ? t.endTime
        ? `${t.startTime}–${t.endTime}`
        : t.startTime
      : '';
    const minsText = t.mins > 0 ? `${t.mins} 分钟` : '';
    const tagText = t.customTag?.trim() ?? '';
    const hasMeta = Boolean(timeText || minsText || tagText);

    return (
      <div key={t.id} className="plan-item">
        <button
          type="button"
          onClick={() => toggleTodo(t.id)}
          aria-label={`完成 ${t.title}`}
          style={{
            width: 22,
            height: 22,
            borderRadius: 999,
            border: '2px solid var(--accent)',
            background: 'transparent',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            cursor: 'pointer',
          }}
        />
        <div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => openEditor(t)}>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', lineHeight: 1.4 }}>{t.title}</div>
          {hasMeta ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4, fontSize: 11, color: 'var(--text-muted)' }}>
              {timeText ? (
                <span className="tabular" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                  {timeText}
                </span>
              ) : null}
              {minsText ? <span className="tabular">{minsText}</span> : null}
              {tagText ? (
                <span
                  style={{
                    padding: '1px 7px',
                    borderRadius: 999,
                    background: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    fontSize: 10,
                    fontWeight: 700,
                  }}
                >
                  {tagText}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
        {t.linkedRoute && onJumpLinkedRoute ? (
          <button
            type="button"
            className="chip active"
            style={{ fontSize: 11, padding: '4px 8px', flexShrink: 0 }}
            onClick={() => onJumpLinkedRoute(t.linkedRoute!)}
          >
            直达练习
          </button>
        ) : null}
        <button
          type="button"
          className="btn btn-icon"
          style={{ width: 30, height: 30, flexShrink: 0 }}
          onClick={() => onStartFocusForPlan(t)}
          title="载入到专注计时"
          aria-label={`专注 ${t.title}`}
        >
          <Clock3 size={14} />
        </button>
      </div>
    );
  };

  const rangeMinsPreview = editing && editing.timeMode === 'range'
    ? calcRangeMins(editing.startTime, editing.endTime)
    : 0;

  return (
    <div className="app-shell" style={{ position: 'relative' }}>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 60 }}
      />

      {cheerMsg ? (
        <div
          className="plan-card anim-pop"
          style={{
            position: 'fixed',
            top: 18,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 70,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '9px 16px',
            borderRadius: 999,
            boxShadow: 'var(--shadow-float)',
          }}
        >
          <Sparkles size={14} color="var(--accent)" />
          <span style={{ fontSize: 13, fontWeight: 700 }}>{cheerMsg}</span>
        </div>
      ) : null}

      {/* Header */}
      <div className="top-bar" style={{ alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>
            {dateLabel(selectedDate, todayIso)}
          </div>
          <h1 className="top-bar-title">计划</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {selectedDate !== todayIso ? (
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ padding: '7px 12px', fontSize: 12 }}
              onClick={() => {
                setSelectedDate(todayIso);
                setWeekOffset(0);
              }}
            >
              回今天
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ padding: '8px 14px', fontSize: 12 }}
            onClick={() => openEditor()}
          >
            <Plus size={14} /> 新建计划
          </button>
        </div>
      </div>

      {/* 7-Day Pure-White Tactile Calendar Strip */}
      <div className="plan-card" style={{ padding: '12px 14px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <span style={{ fontSize: 13, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--text)' }}>
            <Calendar size={14} color="var(--accent)" />
            <span className="tabular">{calendarMonthLabel}</span>
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              type="button"
              className="btn btn-icon"
              style={{ width: 28, height: 28 }}
              onClick={() => setWeekOffset((w) => w - 1)}
              aria-label="上一周"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              className="btn btn-icon"
              style={{ width: 28, height: 28 }}
              onClick={() => setWeekOffset((w) => w + 1)}
              aria-label="下一周"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
          {weekDays.map((d) => {
            const isSel = d.iso === selectedDate;
            const isToday = d.iso === todayIso;
            return (
              <button
                key={d.iso}
                type="button"
                onClick={() => setSelectedDate(d.iso)}
                style={{
                  border: 0,
                  borderRadius: 14,
                  padding: '8px 4px',
                  background: isSel ? 'var(--accent)' : isToday ? 'var(--accent-soft)' : 'transparent',
                  color: isSel ? '#ffffff' : isToday ? 'var(--accent)' : 'var(--text)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: 10, fontWeight: 600, opacity: isSel ? 0.9 : 0.65 }}>{d.wk}</span>
                <span className="tabular" style={{ fontSize: 14, fontWeight: 700 }}>{d.dNum}</span>
                <span
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 999,
                    background: isSel
                      ? '#ffffff'
                      : d.pending > 0
                        ? 'var(--accent)'
                        : d.done > 0
                          ? 'var(--good)'
                          : 'transparent',
                  }}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Lightweight stage reference tip (no fixed subjects or auto-scheduling) */}
      <div className="plan-card" style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
          当前节奏：<strong style={{ color: 'var(--accent)' }}>{stageHint.label}</strong> · {stageHint.focusBadge}
        </span>
        <span className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>
          {dailyMinutesBudget ? `建议每日 ${dailyMinutesBudget} 分钟+` : '按个人节奏推进'}
        </span>
      </div>

      {/* Compact Day Progress (only shown when day has tasks) */}
      {dayTodos.length > 0 ? (
        <div className="plan-card" style={{ padding: '12px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, fontWeight: 600 }}>
            <span style={{ color: 'var(--text)' }}>
              {openTodos.length === 0 ? '当日计划已全部完成' : `已完成 ${doneTodos.length} / ${dayTodos.length} 项`}
            </span>
            {totalMins > 0 ? (
              <span className="tabular" style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 700 }}>
                {doneMins}/{totalMins} 分钟
              </span>
            ) : (
              <span className="tabular" style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 700 }}>
                {countPct}%
              </span>
            )}
          </div>
          <div style={{ height: 4, borderRadius: 999, background: 'var(--surface)', marginTop: 8, overflow: 'hidden' }}>
            <div
              style={{
                width: `${countPct}%`,
                height: '100%',
                borderRadius: 999,
                background: countPct === 100 ? 'var(--good)' : 'var(--accent)',
                transition: 'width 0.3s ease',
              }}
            />
          </div>
        </div>
      ) : (
        <div
          className="plan-card"
          style={{
            padding: '28px 18px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: 10,
          }}
        >
          <span
            style={{
              width: 40,
              height: 40,
              borderRadius: 14,
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Calendar size={18} />
          </span>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>当日暂无安排</div>
          <button
            type="button"
            className="btn btn-tonal btn-pill"
            style={{ padding: '7px 14px', fontSize: 12 }}
            onClick={() => openEditor()}
          >
            <Plus size={13} /> 新建一条计划
          </button>
        </div>
      )}

      {/* Overdue Carry-over Bar (Past 7 Days, Minimal Inline Pure-White Card) */}
      {selectedDate === todayIso && overdueTodos.length > 0 ? (
        <div
          className="plan-card"
          style={{
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 600 }}>
            过去 7 天还有 <strong className="tabular" style={{ color: 'var(--warn)' }}>{overdueTodos.length}</strong> 项未完成
          </span>
          <button
            type="button"
            className="btn btn-tonal btn-pill"
            style={{ fontSize: 12, padding: '5px 12px' }}
            onClick={carryOverOverdueToToday}
          >
            顺延到今天
          </button>
        </div>
      ) : null}

      {/* Scheduled Range Tasks */}
      {scheduledTodos.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {showGroupHeadings ? (
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', padding: '2px 4px' }}>
              计划时间段
            </div>
          ) : null}
          {scheduledTodos.map(renderTodoItem)}
        </div>
      ) : null}

      {/* Unlimited / Flexible Tasks */}
      {flexibleTodos.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {showGroupHeadings ? (
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', padding: '2px 4px' }}>
              不限时间段
            </div>
          ) : null}
          {flexibleTodos.map(renderTodoItem)}
        </div>
      ) : null}

      {/* Collapsible Done Drawer */}
      {doneTodos.length > 0 ? (
        <div className="plan-card" style={{ padding: '12px 16px' }}>
          <button
            type="button"
            onClick={() => setShowDone((v) => !v)}
            style={{
              width: '100%',
              border: 0,
              background: 'transparent',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <span>已完成 · {doneTodos.length}</span>
            <ChevronDown
              size={16}
              style={{ transform: showDone ? 'rotate(180deg)' : 'none', transition: 'transform 0.18s ease' }}
            />
          </button>
          {showDone ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
              {doneTodos.map((t) => (
                <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10, opacity: 0.68 }}>
                  <button
                    type="button"
                    onClick={() => toggleTodo(t.id)}
                    aria-label={`恢复 ${t.title}`}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 999,
                      border: 0,
                      background: 'var(--good)',
                      color: '#fff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      cursor: 'pointer',
                    }}
                  >
                    <Check size={13} />
                  </button>
                  <span style={{ fontSize: 13, textDecoration: 'line-through', flex: 1, minWidth: 0 }}>{t.title}</span>
                  {t.customTag ? (
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t.customTag}</span>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Modal Editor: 新建计划 / 编辑计划 */}
      {editing ? (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <strong style={{ fontSize: 16 }}>{editing.id ? '编辑计划' : '新建计划'}</strong>
              <button
                type="button"
                className="btn btn-icon"
                style={{ width: 30, height: 30 }}
                onClick={() => setEditing(null)}
                aria-label="关闭"
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Task Title */}
              <input
                className="input-field"
                placeholder="写下今天要做的事（如：资料分析 15 题）"
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              />

              {/* Date */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {[
                  { iso: todayIso, label: '今天' },
                  { iso: tomorrowIso, label: '明天' },
                  { iso: addDays(todayIso, 2), label: '后天' },
                ].map((opt) => (
                  <button
                    key={opt.iso}
                    type="button"
                    className="btn btn-pill"
                    style={{
                      padding: '6px 12px',
                      fontSize: 12,
                      background: editing.date === opt.iso ? 'var(--accent)' : 'var(--surface)',
                      color: editing.date === opt.iso ? '#ffffff' : 'var(--text-secondary)',
                    }}
                    onClick={() => setEditing({ ...editing, date: opt.iso })}
                  >
                    {opt.label}
                  </button>
                ))}
                <input
                  type="date"
                  className="input-field tabular"
                  aria-label="选择日期"
                  style={{ flex: 1, minWidth: 128, fontSize: 12, padding: '6px 10px' }}
                  value={editing.date}
                  onChange={(e) => e.target.value && setEditing({ ...editing, date: e.target.value })}
                />
              </div>

              {/* 2-Mode Time Choice: 不限时间段 vs 计划时间段 */}
              <div className="plan-segment" role="tablist" aria-label="时间安排方式">
                <button
                  type="button"
                  role="tab"
                  aria-selected={editing.timeMode === 'unlimited'}
                  className={`plan-segment__btn ${editing.timeMode === 'unlimited' ? 'plan-segment__btn--active' : ''}`}
                  onClick={() => setEditing({ ...editing, timeMode: 'unlimited' })}
                >
                  不限时间段
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={editing.timeMode === 'range'}
                  className={`plan-segment__btn ${editing.timeMode === 'range' ? 'plan-segment__btn--active' : ''}`}
                  onClick={() =>
                    setEditing({
                      ...editing,
                      timeMode: 'range',
                      startTime: editing.startTime || '09:00',
                      endTime: editing.endTime || '10:00',
                    })
                  }
                >
                  计划时间段
                </button>
              </div>

              {editing.timeMode === 'range' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="time"
                      aria-label="开始时间"
                      className="input-field tabular"
                      style={{ flex: 1, fontSize: 13 }}
                      value={editing.startTime}
                      onChange={(e) => setEditing({ ...editing, startTime: e.target.value })}
                    />
                    <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>至</span>
                    <input
                      type="time"
                      aria-label="结束时间"
                      className="input-field tabular"
                      style={{ flex: 1, fontSize: 13 }}
                      value={editing.endTime}
                      onChange={(e) => setEditing({ ...editing, endTime: e.target.value })}
                    />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {RANGE_PRESETS.map((p) => {
                        const active = editing.startTime === p.start && editing.endTime === p.end;
                        return (
                          <button
                            key={p.label}
                            type="button"
                            className="btn btn-pill tabular"
                            style={{
                              padding: '5px 9px',
                              fontSize: 11,
                              background: active ? 'var(--accent)' : 'var(--surface)',
                              color: active ? '#ffffff' : 'var(--text-secondary)',
                            }}
                            onClick={() => setEditing({ ...editing, startTime: p.start, endTime: p.end })}
                          >
                            {p.label}
                          </button>
                        );
                      })}
                    </div>
                    <span className="tabular" style={{ fontSize: 11, fontWeight: 600, color: rangeMinsPreview > 0 ? 'var(--accent)' : 'var(--text-muted)' }}>
                      {rangeMinsPreview > 0 ? `共 ${rangeMinsPreview} 分钟` : '结束需晚于开始'}
                    </span>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600, marginRight: 2 }}>
                    预估时长
                  </span>
                  {[
                    { mins: 0, label: '不限时' },
                    { mins: 25, label: '25分钟' },
                    { mins: 45, label: '45分钟' },
                    { mins: 60, label: '60分钟' },
                  ].map((opt) => (
                    <button
                      key={opt.mins}
                      type="button"
                      className="btn btn-pill"
                      style={{
                        padding: '5px 10px',
                        fontSize: 12,
                        background: editing.mins === opt.mins ? 'var(--accent)' : 'var(--surface)',
                        color: editing.mins === opt.mins ? '#ffffff' : 'var(--text-secondary)',
                      }}
                      onClick={() => setEditing({ ...editing, mins: opt.mins })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Optional User Custom Tag */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input
                    className="input-field"
                    maxLength={12}
                    placeholder="自定义标签（选填，不填则无标签）"
                    style={{ flex: 1, fontSize: 13 }}
                    value={editing.customTag}
                    onChange={(e) => setEditing({ ...editing, customTag: e.target.value })}
                  />
                  {editing.customTag ? (
                    <button
                      type="button"
                      className="btn btn-icon"
                      style={{ width: 32, height: 32 }}
                      onClick={() => setEditing({ ...editing, customTag: '' })}
                      aria-label="清空标签"
                    >
                      <X size={14} />
                    </button>
                  ) : null}
                </div>
                {recentCustomTags.length > 0 ? (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {recentCustomTags.map((tag) => {
                      const active = editing.customTag.trim() === tag;
                      return (
                        <button
                          key={tag}
                          type="button"
                          className="btn btn-pill"
                          style={{
                            padding: '4px 10px',
                            fontSize: 11,
                            background: active ? 'var(--accent)' : 'var(--surface)',
                            color: active ? '#ffffff' : 'var(--text-secondary)',
                          }}
                          onClick={() => setEditing({ ...editing, customTag: active ? '' : tag })}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              <button
                type="button"
                className="btn btn-primary btn-pill"
                style={{ width: '100%', padding: '11px', fontSize: 14 }}
                onClick={saveEditor}
              >
                保存计划
              </button>

              {editing.id ? (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-tonal btn-pill"
                    style={{ flex: 1, fontSize: 12 }}
                    onClick={() => {
                      const target = todos.find((t) => t.id === editing.id);
                      if (target) {
                        onUpsertTodo({ ...target, date: tomorrowIso, done: false });
                      }
                      setEditing(null);
                    }}
                  >
                    顺延到明天
                  </button>
                  <button
                    type="button"
                    className="btn btn-pill"
                    style={{ flex: 1, fontSize: 12, background: 'rgba(255,59,48,0.12)', color: 'var(--bad)' }}
                    onClick={() => {
                      onDeleteTodo(editing.id);
                      setEditing(null);
                    }}
                  >
                    删除
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
