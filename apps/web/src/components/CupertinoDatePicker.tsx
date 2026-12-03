import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface CupertinoDatePickerProps {
  value: string; // YYYY-MM-DD
  onChange: (ymd: string) => void;
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

function parseYmd(ymd: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function toYmd(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export const CupertinoDatePicker: React.FC<CupertinoDatePickerProps> = ({ value, onChange }) => {
  const today = useMemo(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
  }, []);

  const parsed = parseYmd(value);
  const [viewYear, setViewYear] = useState<number>(parsed?.year ?? today.year);
  const [viewMonth, setViewMonth] = useState<number>(parsed?.month ?? today.month);

  // Sync displayed calendar month when user taps an exam preset pill
  useEffect(() => {
    const p = parseYmd(value);
    if (p) {
      setViewYear(p.year);
      setViewMonth(p.month);
    }
  }, [value]);

  const cells = useMemo(() => {
    const first = new Date(viewYear, viewMonth - 1, 1);
    // Monday-first offset: Sun(0) -> 6, Mon(1) -> 0 .. Sat(6) -> 5
    const leadingBlanks = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const list: (number | null)[] = [];
    for (let i = 0; i < leadingBlanks; i++) list.push(null);
    for (let d = 1; d <= daysInMonth; d++) list.push(d);
    return list;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    let m = viewMonth + delta;
    let y = viewYear;
    while (m < 1) {
      m += 12;
      y -= 1;
    }
    while (m > 12) {
      m -= 12;
      y += 1;
    }
    setViewYear(y);
    setViewMonth(m);
  };

  return (
    <div
      className="card tabular"
      style={{
        padding: '10px 10px 8px',
        borderRadius: 18,
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}
    >
      {/* Month Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 2px' }}>
        <button
          type="button"
          className="btn btn-icon"
          style={{ width: 30, height: 30, background: 'var(--surface-elevated)' }}
          onClick={() => shiftMonth(-1)}
          aria-label="上一月"
        >
          <ChevronLeft size={16} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            style={{
              border: 'none',
              background: 'transparent',
              color: 'var(--text)',
              fontSize: 15,
              fontWeight: 700,
              letterSpacing: '-0.02em',
              cursor: 'pointer',
              padding: '2px 4px',
            }}
            onClick={() => setViewYear((y) => y)}
          >
            {viewYear}年{viewMonth}月
          </button>
          <button
            type="button"
            style={{
              border: 'none',
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              fontSize: 11,
              fontWeight: 700,
              borderRadius: 999,
              padding: '2px 7px',
              cursor: 'pointer',
            }}
            onClick={() => {
              setViewYear(today.year);
              setViewMonth(today.month);
            }}
          >
            今月
          </button>
        </div>

        <button
          type="button"
          className="btn btn-icon"
          style={{ width: 30, height: 30, background: 'var(--surface-elevated)' }}
          onClick={() => shiftMonth(1)}
          aria-label="下一月"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Weekday Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', textAlign: 'center' }}>
        {WEEKDAYS.map((w, idx) => (
          <div
            key={w}
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: idx >= 5 ? 'var(--accent)' : 'var(--text-muted)',
              paddingBottom: 2,
            }}
          >
            {w}
          </div>
        ))}
      </div>

      {/* Day Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2 }}>
        {cells.map((day, idx) => {
          if (day === null) return <div key={`empty-${idx}`} style={{ height: 29 }} />;
          const cellYmd = toYmd(viewYear, viewMonth, day);
          const isSelected = value === cellYmd;
          const isToday =
            viewYear === today.year && viewMonth === today.month && day === today.day;
          return (
            <button
              key={cellYmd}
              type="button"
              onClick={() => onChange(cellYmd)}
              style={{
                height: 29,
                borderRadius: 999,
                border: isToday && !isSelected ? '1px solid var(--accent)' : 'none',
                background: isSelected ? 'var(--accent)' : 'transparent',
                color: isSelected
                  ? '#ffffff'
                  : isToday
                    ? 'var(--accent)'
                    : 'var(--text)',
                fontSize: 13,
                fontWeight: isSelected || isToday ? 700 : 500,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
                boxShadow: isSelected ? '0 3px 10px -2px rgba(0, 122, 255, 0.4)' : 'none',
                transition: 'background 0.14s ease, color 0.14s ease, transform 0.12s ease',
              }}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
};
