import React, { useMemo, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Plus, Sparkles, X } from 'lucide-react';
import { PlanSubjectKey, PlanTimePeriod, PlanTodoItem } from '@xingce/core';
import { playCorrectSound } from '../utils/sound';

interface PlanPageProps {
  todos: PlanTodoItem[];
  soundEnabled: boolean;
  onUpsertTodo: (todo: Omit<PlanTodoItem, 'updatedAt'>) => void;
  onToggleTodo: (id: string) => void;
  onDeleteTodo: (id: string) => void;
  onStartFocusForPlan: (todo: PlanTodoItem) => void;
}

const SUBJECTS: { key: PlanSubjectKey; label: string; color: string }[] = [
  { key: 'quant', label: '行测速算', color: '#0070e0' },
  { key: 'verbal', label: '言语成语', color: '#7050c8' },
  { key: 'theory', label: '政治理论', color: '#ff9500' },
  { key: 'shenlun', label: '申论宝库', color: '#34c759' },
  { key: 'review', label: '复盘错题', color: '#ff3b30' },
  { key: 'custom', label: '日常', color: '#30b0c7' },
];

const PERIOD_LIST: { key: PlanTimePeriod; label: string }[] = [
  { key: 'none', label: '不指定时段' },
  { key: 'morning', label: '早上' },
  { key: 'afternoon', label: '下午' },
  { key: 'evening', label: '晚上' },
  { key: 'dawn', label: '凌晨' },
];

const WEEK_SHORT = ['日', '一', '二', '三', '四', '五', '六'];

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
  onUpsertTodo,
  onToggleTodo,
  onDeleteTodo,
  onStartFocusForPlan,
}) => {
  const todayIso = useMemo(() => toIso(new Date()), []);
  const tomorrowIso = useMemo(() => addDays(todayIso, 1), [todayIso]);
  const todos = useMemo(() => rawTodos.filter((t) => !t.deleted), [rawTodos]);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [weekOffset, setWeekOffset] = useState(0);
  const [showDone, setShowDone] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [cheerMsg, setCheerMsg] = useState<string | null>(null);
  const [editing, setEditing] = useState<Omit<PlanTodoItem, 'updatedAt'> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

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

  const dayTodos = useMemo(() => todos.filter((t) => t.date === selectedDate), [todos, selectedDate]);
  const openTodos = dayTodos.filter((t) => !t.done);
  const doneTodos = dayTodos.filter((t) => t.done);
  const totalMins = dayTodos.reduce((s, t) => s + t.mins, 0);
  const doneMins = doneTodos.reduce((s, t) => s + t.mins, 0);
  const progressPct = totalMins > 0 ? Math.round((doneMins / totalMins) * 100) : 0;

  /* On-demand sections: unbucketed first (no heading!), then only periods that have items */
  const unbucketed = openTodos.filter((t) => t.period === 'none');
  const activePeriodSections = (['dawn', 'morning', 'afternoon', 'evening'] as PlanTimePeriod[])
    .map((key) => ({
      key,
      label: PERIOD_LIST.find((p) => p.key === key)?.label ?? '',
      items: openTodos
        .filter((t) => t.period === key)
        .sort((a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99')),
    }))
    .filter((sec) => sec.items.length > 0);

  const toggleTodo = (id: string) => {
    const target = todos.find((t) => t.id === id);
    onToggleTodo(id);
    if (target && !target.done) {
      const remaining = openTodos.filter((t) => t.id !== id).length;
      const allDone = remaining === 0;
      playCorrectSound(soundEnabled, allDone ? 3 : 1);
      fireConfetti(allDone);
      setCheerMsg(allDone ? '今日计划全部完成！小岸为你鼓掌' : '又完成一项，稳步上岸中');
      window.setTimeout(() => setCheerMsg(null), 2400);
    }
  };

  const addQuickTodo = () => {
    const title = quickTitle.trim();
    if (!title) return;
    onUpsertTodo({
      id: 'p_' + Date.now(),
      title,
      subject: 'custom',
      mins: 30,
      period: 'none',
      startTime: '',
      date: selectedDate,
      done: false,
    });
    setQuickTitle('');
  };

  const openEditor = (existing?: PlanTodoItem) => {
    setEditing(
      existing
        ? {
            id: existing.id,
            title: existing.title,
            subject: existing.subject,
            mins: existing.mins,
            period: existing.period,
            startTime: existing.startTime,
            date: existing.date,
            done: existing.done,
          }
        : {
            id: '',
            title: '',
            subject: 'quant',
            mins: 30,
            period: 'none',
            startTime: '',
            date: selectedDate,
            done: false,
          }
    );
  };

  const saveEditor = () => {
    if (!editing || !editing.title.trim()) return;
    const normalized: Omit<PlanTodoItem, 'updatedAt'> = {
      ...editing,
      id: editing.id || 'p_' + Date.now(),
      title: editing.title.trim(),
      period: editing.startTime ? classifyTime(editing.startTime) : editing.period,
    };
    onUpsertTodo(normalized);
    setSelectedDate(normalized.date);
    setEditing(null);
  };

  const addPresetTodo = (title: string, subject: PlanSubjectKey, mins: number) => {
    onUpsertTodo({
      id: 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      title,
      subject,
      mins,
      period: 'none',
      startTime: '',
      date: selectedDate,
      done: false,
    });
  };

  const renderTodoItem = (t: PlanTodoItem, isLast: boolean) => {
    const sub = SUBJECTS.find((s) => s.key === t.subject) ?? SUBJECTS[5];
    return (
      <div
        key={t.id}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '12px 14px',
          borderBottom: isLast ? 'none' : '1px solid var(--border)',
        }}
      >
        <button
          type="button"
          onClick={() => toggleTodo(t.id)}
          aria-label={`完成 ${t.title}`}
          style={{
            width: 22,
            height: 22,
            borderRadius: 999,
            border: `2px solid ${sub.color}`,
            background: 'transparent',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            cursor: 'pointer',
          }}
        />
        <div style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => openEditor(t)}>
          <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.4, color: 'var(--text)' }}>{t.title}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2, fontSize: 11, color: 'var(--text-muted)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: sub.color, fontWeight: 600 }}>
              <span style={{ width: 6, height: 6, borderRadius: 999, background: sub.color }} />
              {sub.label}
            </span>
            {t.startTime ? <span className="tabular">{t.startTime}</span> : null}
            <span className="tabular">{t.mins} 分钟</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onStartFocusForPlan(t)}
          title="载入到专注计时"
          aria-label={`专注 ${t.title}`}
          style={{
            border: 'none',
            borderRadius: 999,
            padding: '5px 10px',
            background: 'var(--accent-soft)',
            color: 'var(--accent)',
            fontSize: 11,
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <Clock3 size={12} />
          <span>专注</span>
        </button>
      </div>
    );
  };

  return (
    <div className="app-shell" style={{ position: 'relative' }}>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 60 }}
      />

      {cheerMsg ? (
        <div
          className="card anim-pop"
          style={{
            position: 'fixed',
            top: 18,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 70,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 16px',
            borderRadius: 999,
            boxShadow: 'var(--shadow-float)',
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 700 }}>{cheerMsg}</span>
          <Sparkles size={14} color="var(--warn)" />
        </div>
      ) : null}

      {/* Header */}
      <div className="top-bar" style={{ alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>{dateLabel(selectedDate, todayIso)}</div>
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

      {/* Unified Calendar & Progress Card */}
      <div className="card" style={{ padding: '14px 14px 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <Calendar size={14} color="var(--accent)" />
            <span style={{ fontSize: 13, fontWeight: 700 }}>本周日程</span>
            {dayTodos.length > 0 ? (
              <span
                className="tabular"
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: openTodos.length === 0 ? 'rgba(52, 199, 89, 0.14)' : 'var(--accent-soft)',
                  color: openTodos.length === 0 ? 'var(--good)' : 'var(--accent)',
                }}
              >
                {openTodos.length === 0 ? '全部完成' : `${doneTodos.length}/${dayTodos.length} · ${doneMins}/${totalMins}m`}
              </span>
            ) : null}
          </div>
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
                <span style={{ fontSize: 10, fontWeight: 600, opacity: isSel ? 0.9 : 0.7 }}>{d.wk}</span>
                <span className="tabular" style={{ fontSize: 14, fontWeight: 700 }}>{d.dNum}</span>
                <span
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 999,
                    background: isSel ? '#ffffff' : d.pending > 0 ? 'var(--accent)' : d.done > 0 ? 'var(--good)' : 'transparent',
                  }}
                />
              </button>
            );
          })}
        </div>

        {dayTodos.length > 0 ? (
          <div style={{ height: 4, borderRadius: 999, background: 'var(--surface)', marginTop: 10, overflow: 'hidden' }}>
            <div
              style={{
                width: `${progressPct}%`,
                height: '100%',
                borderRadius: 999,
                background: progressPct === 100 && totalMins > 0 ? 'var(--good)' : 'var(--accent)',
                transition: 'width 0.3s ease',
              }}
            />
          </div>
        ) : null}
      </div>

      {/* Slim Quick-Add Strip */}
      <div
        className="card"
        style={{
          padding: '6px 8px 6px 14px',
          borderRadius: 14,
          display: 'flex',
          gap: 8,
          alignItems: 'center',
        }}
      >
        <Plus size={15} color="var(--text-muted)" />
        <input
          style={{
            flex: 1,
            border: 'none',
            background: 'transparent',
            color: 'var(--text)',
            fontSize: 13,
            outline: 'none',
            padding: '6px 0',
          }}
          placeholder="记一条今日待办（回车直接添加）"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') addQuickTodo();
          }}
        />
        <button
          type="button"
          className={quickTitle.trim() ? 'btn btn-primary btn-pill' : 'btn btn-tonal btn-pill'}
          style={{ padding: '7px 14px', fontSize: 12 }}
          onClick={addQuickTodo}
        >
          添加
        </button>
      </div>

      {/* Empty State with One-Tap Starter Presets */}
      {dayTodos.length === 0 ? (
        <div className="card" style={{ padding: '18px 16px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>这一天还没有安排计划</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            在上方直接输入添加，或点下方常用项快速加入日程
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center', marginTop: 2 }}>
            <button
              type="button"
              className="chip"
              style={{ fontSize: 11, padding: '5px 10px' }}
              onClick={() => addPresetTodo('资料分析 2 组', 'quant', 25)}
            >
              + 资料分析 25m
            </button>
            <button
              type="button"
              className="chip"
              style={{ fontSize: 11, padding: '5px 10px' }}
              onClick={() => addPresetTodo('言语成语与填空 20 题', 'verbal', 20)}
            >
              + 言语刷题 20m
            </button>
            <button
              type="button"
              className="chip"
              style={{ fontSize: 11, padding: '5px 10px' }}
              onClick={() => addPresetTodo('申论格子纸工坊 1 题', 'shenlun', 30)}
            >
              + 申论工坊 30m
            </button>
          </div>
        </div>
      ) : null}

      {/* Flat Unbucketed Tasks (Apple Reminders inset-divider list) */}
      {unbucketed.length > 0 ? (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {unbucketed.map((t, i) => renderTodoItem(t, i === unbucketed.length - 1))}
        </div>
      ) : null}

      {/* On-Demand Period Sections */}
      {activePeriodSections.map((sec) => {
        const minsSum = sec.items.reduce((s, t) => s + t.mins, 0);
        return (
          <div key={sec.key} className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 14px',
                borderBottom: '1px solid var(--border)',
                background: 'var(--surface)',
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>{sec.label}</span>
              <span className="tabular" style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>{minsSum} 分钟</span>
            </div>
            {sec.items.map((t, i) => renderTodoItem(t, i === sec.items.length - 1))}
          </div>
        );
      })}

      {/* Collapsible Done Drawer */}
      {doneTodos.length > 0 ? (
        <div className="card" style={{ padding: '12px 14px' }}>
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
              fontWeight: 700,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <span>已完成 · {doneTodos.length}</span>
            <ChevronDown size={16} style={{ transform: showDone ? 'rotate(180deg)' : 'none', transition: 'transform 0.18s ease' }} />
          </button>
          {showDone ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
              {doneTodos.map((t) => (
                <div key={t.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, opacity: 0.7 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <button
                      type="button"
                      onClick={() => toggleTodo(t.id)}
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
                    <span style={{ fontSize: 13, textDecoration: 'line-through', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {t.title}
                    </span>
                  </div>
                  <span className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>{t.mins}m</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Full Modal Editor */}
      {editing ? (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <strong style={{ fontSize: 16 }}>{editing.id ? '编辑计划' : '新建计划'}</strong>
              <button type="button" className="btn btn-icon" style={{ width: 30, height: 30 }} onClick={() => setEditing(null)}>
                <X size={15} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input
                className="input-field"
                placeholder="输入具体任务（如：资料分析 15 题）"
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
              />
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {SUBJECTS.map((s) => {
                  const active = editing.subject === s.key;
                  return (
                    <button
                      key={s.key}
                      type="button"
                      className="btn btn-pill"
                      style={{
                        padding: '5px 10px',
                        fontSize: 12,
                        background: active ? s.color : 'var(--surface)',
                        color: active ? '#ffffff' : 'var(--text-secondary)',
                      }}
                      onClick={() => setEditing({ ...editing, subject: s.key })}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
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
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {PERIOD_LIST.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    className="btn btn-pill"
                    style={{
                      padding: '6px 12px',
                      fontSize: 12,
                      background: editing.period === p.key ? 'var(--accent)' : 'var(--surface)',
                      color: editing.period === p.key ? '#ffffff' : 'var(--text-secondary)',
                    }}
                    onClick={() => setEditing({ ...editing, period: p.key, startTime: '' })}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)' }}>具体时刻（可选）</span>
                <input
                  type="time"
                  className="input-field tabular"
                  style={{ flex: 1, fontSize: 13 }}
                  value={editing.startTime}
                  onChange={(e) => {
                    const t = e.target.value;
                    setEditing({ ...editing, startTime: t, period: t ? classifyTime(t) : editing.period });
                  }}
                />
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[15, 25, 30, 45, 60, 90, 120].map((m) => (
                  <button
                    key={m}
                    type="button"
                    className="btn btn-pill"
                    style={{
                      padding: '5px 10px',
                      fontSize: 12,
                      background: editing.mins === m ? 'var(--accent)' : 'var(--surface)',
                      color: editing.mins === m ? '#ffffff' : 'var(--text-secondary)',
                    }}
                    onClick={() => setEditing({ ...editing, mins: m })}
                  >
                    {m}m
                  </button>
                ))}
              </div>
              <button type="button" className="btn btn-primary btn-pill" style={{ width: '100%', padding: '11px', fontSize: 14 }} onClick={saveEditor}>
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
