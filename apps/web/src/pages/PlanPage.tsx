import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Plus, Sparkles, Sun, Sunrise, Moon, X } from 'lucide-react';
import { playCorrectSound } from '../utils/sound';

type TimeSlot = '上午' | '下午' | '晚上' | '随时';
type SubjectKey = 'quant' | 'verbal' | 'theory' | 'shenlun' | 'review' | 'custom';

interface PlanTodo {
  id: string;
  title: string;
  subject: SubjectKey;
  mins: number;
  slot: TimeSlot;
  startTime: string;
  date: string;
  done: boolean;
}

interface PlanPageProps {
  soundEnabled: boolean;
  onJumpFocus?: () => void;
}

const STORAGE_KEY = 'xiaoan_plan_todos_v1';

const SUBJECTS: { key: SubjectKey; label: string; color: string }[] = [
  { key: 'quant', label: '行测速算', color: '#0070e0' },
  { key: 'verbal', label: '言语成语', color: '#7050c8' },
  { key: 'theory', label: '政治理论', color: '#ff9500' },
  { key: 'shenlun', label: '申论宝库', color: '#34c759' },
  { key: 'review', label: '复盘错题', color: '#ff3b30' },
  { key: 'custom', label: '日常', color: '#30b0c7' },
];

const TIME_BLOCKS: { key: TimeSlot; title: string; range: string }[] = [
  { key: '上午', title: '上午', range: '08:30–12:00' },
  { key: '下午', title: '下午', range: '14:00–17:30' },
  { key: '晚上', title: '晚上', range: '19:00–22:00' },
];

const WEEK_SHORT = ['日', '一', '二', '三', '四', '五', '六'];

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

function buildDefaultTodos(todayIso: string): PlanTodo[] {
  const tomorrowIso = addDays(todayIso, 1);
  return [
    { id: 'p1', title: '资料分析速算 · 两位数乘除 10 题', subject: 'quant', mins: 15, slot: '上午', startTime: '08:50', date: todayIso, done: false },
    { id: 'p2', title: '言语理解与表达 · 逻辑填空 15 题', subject: 'verbal', mins: 25, slot: '上午', startTime: '09:30', date: todayIso, done: false },
    { id: 'p3', title: '政治理论 · 马克讲义复习 2 专题', subject: 'theory', mins: 30, slot: '下午', startTime: '14:30', date: todayIso, done: false },
    { id: 'p4', title: '复盘今日错题与公文规范词', subject: 'review', mins: 20, slot: '晚上', startTime: '20:00', date: todayIso, done: false },
    { id: 'p5', title: '一表通算实战 + 安徽 A 卷大作文框架', subject: 'shenlun', mins: 45, slot: '上午', startTime: '09:00', date: tomorrowIso, done: false },
  ];
}

function loadTodos(todayIso: string): PlanTodo[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return buildDefaultTodos(todayIso);
}

export const PlanPage: React.FC<PlanPageProps> = ({ soundEnabled, onJumpFocus }) => {
  const todayIso = useMemo(() => toIso(new Date()), []);
  const tomorrowIso = useMemo(() => addDays(todayIso, 1), [todayIso]);
  const [todos, setTodos] = useState<PlanTodo[]>(() => loadTodos(todayIso));
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [weekOffset, setWeekOffset] = useState(0);
  const [showDone, setShowDone] = useState(false);
  const [inlineSlot, setInlineSlot] = useState<TimeSlot | null>(null);
  const [inlineTitle, setInlineTitle] = useState('');
  const [inlineMins, setInlineMins] = useState(30);
  const [cheerMsg, setCheerMsg] = useState<string | null>(null);
  const [editing, setEditing] = useState<PlanTodo | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
    } catch {
      // ignore storage errors
    }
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

  const dayTodos = useMemo(() => todos.filter((t) => t.date === selectedDate), [todos, selectedDate]);
  const openTodos = dayTodos.filter((t) => !t.done);
  const doneTodos = dayTodos.filter((t) => t.done);
  const totalMins = dayTodos.reduce((s, t) => s + t.mins, 0);
  const doneMins = doneTodos.reduce((s, t) => s + t.mins, 0);
  const progressPct = totalMins > 0 ? Math.round((doneMins / totalMins) * 100) : 0;

  const toggleTodo = (id: string) => {
    setTodos((prev) => {
      const next = prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
      const toggled = next.find((t) => t.id === id);
      if (toggled?.done) {
        const remaining = next.filter((t) => t.date === selectedDate && !t.done).length;
        const allDone = remaining === 0;
        playCorrectSound(soundEnabled, allDone ? 3 : 1);
        fireConfetti(allDone);
        setCheerMsg(allDone ? '今日计划全部清零！小岸为你鼓掌' : '又完成一项，稳步上岸中');
        window.setTimeout(() => setCheerMsg(null), 2400);
      }
      return next;
    });
  };

  const addInlineTodo = (slot: TimeSlot) => {
    const title = inlineTitle.trim();
    if (!title) return;
    const item: PlanTodo = {
      id: 'p_' + Date.now(),
      title,
      subject: 'custom',
      mins: inlineMins,
      slot,
      startTime: '',
      date: selectedDate,
      done: false,
    };
    setTodos((prev) => [...prev, item]);
    setInlineTitle('');
    setInlineSlot(null);
  };

  const openEditor = (existing?: PlanTodo, defaultSlot: TimeSlot = '上午') => {
    setEditing(
      existing
        ? { ...existing }
        : {
            id: '',
            title: '',
            subject: 'quant',
            mins: 30,
            slot: defaultSlot,
            startTime: '',
            date: selectedDate,
            done: false,
          }
    );
  };

  const saveEditor = () => {
    if (!editing || !editing.title.trim()) return;
    if (editing.id) {
      setTodos((prev) => prev.map((t) => (t.id === editing.id ? editing : t)));
    } else {
      setTodos((prev) => [...prev, { ...editing, id: 'p_' + Date.now() }]);
    }
    setSelectedDate(editing.date);
    setEditing(null);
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
          <img src="./favicon.png" alt="小岸" width="28" height="28" style={{ borderRadius: 10 }} />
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
            <button type="button" className="btn btn-tonal btn-pill" style={{ padding: '7px 12px', fontSize: 12 }} onClick={() => { setSelectedDate(todayIso); setWeekOffset(0); }}>
              回今天
            </button>
          ) : null}
          <button type="button" className="btn btn-primary btn-pill" style={{ padding: '8px 14px', fontSize: 12 }} onClick={() => openEditor()}>
            <Plus size={14} /> 新计划
          </button>
        </div>
      </div>

      {/* 7-Day Calendar Strip */}
      <div className="card" style={{ padding: '12px 12px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <span style={{ fontSize: 13, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Calendar size={14} color="var(--accent)" />
            多日排课 · 提前规划明天
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            <button type="button" className="btn btn-icon" style={{ width: 28, height: 28 }} onClick={() => setWeekOffset((w) => w - 1)} aria-label="上一周">
              <ChevronLeft size={14} />
            </button>
            <button type="button" className="btn btn-icon" style={{ width: 28, height: 28 }} onClick={() => setWeekOffset((w) => w + 1)} aria-label="下一周">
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
      </div>

      {/* Xiao-An Companion Summary Strip */}
      <div className="card" style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
        <img src="./favicon.png" alt="小岸" width="40" height="40" style={{ borderRadius: 14, flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700 }}>
            <span>{openTodos.length === 0 && dayTodos.length > 0 ? '当日任务已全部完成' : `待完成 ${openTodos.length} 项`}</span>
            <span className="tabular" style={{ color: 'var(--accent)' }}>{doneMins}/{totalMins} 分钟</span>
          </div>
          <div style={{ height: 6, borderRadius: 999, background: 'var(--surface)', marginTop: 8, overflow: 'hidden' }}>
            <div style={{ width: `${progressPct}%`, height: '100%', borderRadius: 999, background: progressPct === 100 && totalMins > 0 ? 'var(--good)' : 'var(--accent)', transition: 'width 0.3s ease' }} />
          </div>
        </div>
      </div>

      {/* Time Blocks */}
      {TIME_BLOCKS.map((blk) => {
        const items = openTodos.filter((t) => t.slot === blk.key);
        const slotMins = items.reduce((s, t) => s + t.mins, 0);
        const SlotIcon = blk.key === '上午' ? Sunrise : blk.key === '下午' ? Sun : Moon;
        return (
          <div key={blk.key} className="card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: items.length || inlineSlot === blk.key ? 10 : 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <SlotIcon size={15} color="var(--accent)" />
                <span style={{ fontSize: 14, fontWeight: 700 }}>{blk.title}</span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{blk.range}</span>
                {slotMins > 0 ? <span className="tabular" style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>· {slotMins}m</span> : null}
              </div>
              <button
                type="button"
                className="btn btn-tonal btn-pill"
                style={{ padding: '4px 10px', fontSize: 11 }}
                onClick={() => { setInlineSlot(inlineSlot === blk.key ? null : blk.key); setInlineTitle(''); }}
              >
                + 记一条
              </button>
            </div>

            {inlineSlot === blk.key ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10, padding: 10, borderRadius: 14, background: 'var(--surface)' }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="input-field"
                    style={{ flex: 1, fontSize: 13 }}
                    placeholder={`在${blk.title}安排什么？`}
                    value={inlineTitle}
                    onChange={(e) => setInlineTitle(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') addInlineTodo(blk.key); }}
                  />
                  <button type="button" className="btn btn-primary btn-pill" style={{ padding: '6px 14px', fontSize: 12 }} onClick={() => addInlineTodo(blk.key)}>
                    添加
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {[15, 30, 45, 60, 90].map((m) => (
                    <button
                      key={m}
                      type="button"
                      className="btn btn-pill"
                      style={{
                        padding: '4px 10px',
                        fontSize: 11,
                        background: inlineMins === m ? 'var(--accent)' : 'var(--surface-elevated)',
                        color: inlineMins === m ? '#ffffff' : 'var(--text-secondary)',
                      }}
                      onClick={() => setInlineMins(m)}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {items.map((t) => {
                const sub = SUBJECTS.find((s) => s.key === t.subject) ?? SUBJECTS[5];
                return (
                  <div
                    key={t.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 14,
                      background: 'var(--surface)',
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
                      <div style={{ fontSize: 14, fontWeight: 600 }}>{t.title}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2, fontSize: 11, color: 'var(--text-muted)' }}>
                        <span style={{ color: sub.color, fontWeight: 600 }}>{sub.label}</span>
                        {t.startTime ? <span className="tabular">{t.startTime}</span> : null}
                        <span className="tabular">{t.mins} 分钟</span>
                      </div>
                    </div>
                    {onJumpFocus ? (
                      <button type="button" className="btn btn-icon" style={{ width: 30, height: 30 }} onClick={onJumpFocus} title="去专注计时">
                        <Clock3 size={14} />
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Collapsible Done Drawer */}
      {doneTodos.length > 0 ? (
        <div className="card" style={{ padding: 14 }}>
          <button
            type="button"
            onClick={() => setShowDone((v) => !v)}
            style={{ width: '100%', border: 0, background: 'transparent', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, cursor: 'pointer', padding: 0 }}
          >
            <span>已完成 · {doneTodos.length}</span>
            <ChevronDown size={16} style={{ transform: showDone ? 'rotate(180deg)' : 'none', transition: 'transform 0.18s ease' }} />
          </button>
          {showDone ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
              {doneTodos.map((t) => (
                <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10, opacity: 0.65 }}>
                  <button
                    type="button"
                    onClick={() => toggleTodo(t.id)}
                    style={{ width: 22, height: 22, borderRadius: 999, border: 0, background: 'var(--good)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, cursor: 'pointer' }}
                  >
                    <Check size={13} />
                  </button>
                  <span style={{ fontSize: 13, textDecoration: 'line-through' }}>{t.title}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Modal Editor */}
      {editing ? (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <strong style={{ fontSize: 16 }}>{editing.id ? '编辑计划' : '新建学习计划'}</strong>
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
                {TIME_BLOCKS.map((b) => (
                  <button
                    key={b.key}
                    type="button"
                    className="btn btn-pill"
                    style={{
                      padding: '6px 12px',
                      fontSize: 12,
                      background: editing.slot === b.key ? 'var(--accent)' : 'var(--surface)',
                      color: editing.slot === b.key ? '#ffffff' : 'var(--text-secondary)',
                    }}
                    onClick={() => setEditing({ ...editing, slot: b.key })}
                  >
                    {b.title}
                  </button>
                ))}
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
                      setTodos((prev) => prev.map((t) => (t.id === editing.id ? { ...t, date: tomorrowIso, done: false } : t)));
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
                      setTodos((prev) => prev.filter((t) => t.id !== editing.id));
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
