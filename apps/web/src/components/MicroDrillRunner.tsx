import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  Flame,
  RotateCcw,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import type {
  GraphicPanelDescriptor,
  MistakeItem,
  ModuleCategory,
  PracticeQuestion,
  PracticeRecord,
} from '@xingce/core';
import { uid } from '@xingce/core';
import { GraphicReasoningSvg } from './GraphicReasoningSvg';
import { SettlementRing } from './SettlementRing';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { scrollPageToTop } from '../utils/scroll';
import { playCorrectSound, playStageChime, playWrongSound } from '../utils/sound';

export type MicroHighlightRole =
  | 'plain'
  | 'setup'
  | 'core'
  | 'trap'
  | 'eye'
  | 'subject'
  | 'condition'
  | 'method'
  | 'result';

export interface MicroSegment {
  text: string;
  role: MicroHighlightRole;
}

export interface MicroTableData {
  caption?: string;
  headers: string[];
  rows: string[][];
  highlightRow?: number;
  highlightCol?: number;
}

export interface MicroDrillItem {
  id: string;
  tagLabel: string;
  prompt: string;
  highlightSegments?: MicroSegment[];
  miniTable?: MicroTableData;
  graphicPanels?: GraphicPanelDescriptor[];
  options: string[];
  answerIndex: number;
  oneLineVerdict: string;
  detailExplanation: string;
}

interface MicroDrillRunnerProps {
  title: string;
  backLabel?: string;
  category: ModuleCategory;
  subType: string;
  items: MicroDrillItem[];
  soundEnabled: boolean;
  defaultFastFlow?: boolean;
  onToggleSound?: () => void;
  onCompleteSession: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  onMistake?: (mistake: MistakeItem) => void;
  onRestart: () => void;
  onExit: () => void;
}

interface MicroLog {
  item: MicroDrillItem;
  pickedIndex: number;
  correct: boolean;
}

const FAST_FLOW_KEY = 'xiaoan_fast_flow_v1';
const PACE_SEC_KEY = 'xiaoan_pace_sec_v1';
const PACE_CYCLE = [30, 45, 15, 0] as const;
const LETTERS = ['A', 'B', 'C', 'D'] as const;

function loadPaceSec(): number {
  try {
    const raw = localStorage.getItem(PACE_SEC_KEY);
    if (raw === null) return 30;
    const n = Number(raw);
    return (PACE_CYCLE as readonly number[]).includes(n) ? n : 30;
  } catch {
    return 30;
  }
}

function loadFastFlow(fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(FAST_FLOW_KEY);
    if (raw === '1') return true;
    if (raw === '0') return false;
    return fallback;
  } catch {
    return fallback;
  }
}

function segmentClass(role: MicroHighlightRole): string | undefined {
  if (role === 'setup') return 'micro-hl-setup';
  if (role === 'core' || role === 'result' || role === 'subject') return 'micro-hl-core';
  if (role === 'trap' || role === 'condition') return 'micro-hl-trap';
  if (role === 'eye' || role === 'method') return 'micro-hl-eye';
  return undefined;
}

function renderPromptBody(item: MicroDrillItem, revealHighlights: boolean) {
  if (revealHighlights && item.highlightSegments && item.highlightSegments.length > 0) {
    return (
      <p className="micro-prompt">
        {item.highlightSegments.map((seg, i) => {
          const cls = segmentClass(seg.role);
          return cls ? (
            <span key={i} className={cls}>
              {seg.text}
            </span>
          ) : (
            <React.Fragment key={i}>{seg.text}</React.Fragment>
          );
        })}
      </p>
    );
  }
  const blankParts = item.prompt.split('______');
  if (blankParts.length > 1) {
    return (
      <p className="micro-prompt">
        {blankParts.map((part, i) => (
          <React.Fragment key={i}>
            {part}
            {i < blankParts.length - 1 ? <span className="micro-blank">____</span> : null}
          </React.Fragment>
        ))}
      </p>
    );
  }
  return <p className="micro-prompt">{item.prompt}</p>;
}

function roleLegendMeta(role: MicroHighlightRole): { label: string; color: string } | null {
  switch (role) {
    case 'setup':
      return { label: '铺垫/背景', color: '#8e8e93' };
    case 'core':
      return { label: '主旨核心', color: 'var(--accent)' };
    case 'subject':
      return { label: '定义主体', color: 'var(--accent)' };
    case 'result':
      return { label: '行为结果', color: 'var(--accent)' };
    case 'trap':
      return { label: '干扰陷阱', color: 'var(--warn)' };
    case 'condition':
      return { label: '限定条件', color: 'var(--warn)' };
    case 'eye':
      return { label: '秒杀题眼', color: 'var(--good)' };
    case 'method':
      return { label: '方式特征', color: 'var(--good)' };
    default:
      return null;
  }
}

function toSnapshotQuestion(
  item: MicroDrillItem,
  category: ModuleCategory,
  subType: string
): PracticeQuestion {
  const letter = LETTERS[item.answerIndex] ?? 'A';
  return {
    id: item.id,
    category,
    subType,
    subTypeLabel: item.tagLabel,
    prompt: item.prompt,
    answerType: 'choice',
    expectedValue: letter,
    formula: item.oneLineVerdict,
    explanation: `${item.oneLineVerdict}\n${item.detailExplanation}`,
    options: item.options.map((label, idx) => ({
      id: LETTERS[idx] ?? String(idx + 1),
      label,
    })),
  };
}

export const MicroDrillRunner: React.FC<MicroDrillRunnerProps> = ({
  title,
  backLabel = '返回',
  category,
  subType,
  items,
  soundEnabled,
  defaultFastFlow = true,
  onToggleSound,
  onCompleteSession,
  onMistake,
  onRestart,
  onExit,
}) => {
  const [activeItems, setActiveItems] = useState<MicroDrillItem[]>(items);
  const [cursor, setCursor] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [logs, setLogs] = useState<MicroLog[]>([]);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [done, setDone] = useState(false);
  const [durationMs, setDurationMs] = useState(0);
  const [fastFlow, setFastFlow] = useState<boolean>(() => loadFastFlow(defaultFastFlow));
  const [paceSec, setPaceSec] = useState<number>(() => loadPaceSec());
  const [elapsedSec, setElapsedSec] = useState(0);
  const [qElapsedSec, setQElapsedSec] = useState(0);
  const [eliminated, setEliminated] = useState<Set<number>>(() => new Set());

  const startedAtRef = useRef<number>(Date.now());
  const qStartedAtRef = useRef<number>(Date.now());
  const roundIdRef = useRef<string>(uid('micro'));
  const autoTimerRef = useRef<number | null>(null);
  const settledRef = useRef(false);

  const clearAutoTimer = () => {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
  };

  useEffect(() => {
    clearAutoTimer();
    setActiveItems(items);
    setCursor(0);
    setPicked(null);
    setEliminated(new Set());
    setLogs([]);
    setStreak(0);
    setBestStreak(0);
    setDone(false);
    setDurationMs(0);
    setElapsedSec(0);
    setQElapsedSec(0);
    startedAtRef.current = Date.now();
    qStartedAtRef.current = Date.now();
    roundIdRef.current = uid('micro');
    settledRef.current = false;
    return () => clearAutoTimer();
  }, [items]);

  useEffect(() => {
    setEliminated(new Set());
    qStartedAtRef.current = Date.now();
    setQElapsedSec(0);
  }, [cursor]);

  useEffect(() => {
    if (done) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setElapsedSec(Math.max(0, Math.floor((now - startedAtRef.current) / 1000)));
      setQElapsedSec(Math.max(0, Math.floor((now - qStartedAtRef.current) / 1000)));
    }, 500);
    return () => window.clearInterval(id);
  }, [done, activeItems]);

  const cyclePaceSec = () => {
    const idx = (PACE_CYCLE as readonly number[]).indexOf(paceSec);
    const next = PACE_CYCLE[(idx + 1) % PACE_CYCLE.length];
    setPaceSec(next);
    try {
      localStorage.setItem(PACE_SEC_KEY, String(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const toggleEliminate = (optIdx: number) => {
    if (picked !== null) return;
    triggerHaptic('light');
    setEliminated((prev) => {
      const next = new Set(prev);
      if (next.has(optIdx)) next.delete(optIdx);
      else next.add(optIdx);
      return next;
    });
  };

  useEffect(() => {
    return registerBackHandler(() => {
      clearAutoTimer();
      onExit();
      return true;
    });
  }, [onExit]);

  const toggleFastFlow = () => {
    const next = !fastFlow;
    setFastFlow(next);
    try {
      localStorage.setItem(FAST_FLOW_KEY, next ? '1' : '0');
    } catch {
      // ignore storage quota errors
    }
  };

  const buildMistake = (item: MicroDrillItem, pickedIdx: number): MistakeItem => {
    const snap = toSnapshotQuestion(item, category, subType);
    return {
      id: `${roundIdRef.current}:${item.id}`,
      timestamp: Date.now(),
      category,
      subType,
      subTypeLabel: `${title}·${item.tagLabel}`,
      prompt: item.prompt,
      userAnswer: item.options[pickedIdx] ?? '',
      expectedAnswer: item.options[item.answerIndex] ?? '',
      formula: item.oneLineVerdict,
      explanation: item.detailExplanation,
      mastered: false,
      questionSnapshot: snap,
    };
  };

  const finishRound = (finalLogs: MicroLog[]) => {
    if (settledRef.current) return;
    settledRef.current = true;
    clearAutoTimer();
    const totalMs = Math.max(1000, Date.now() - startedAtRef.current);
    setDurationMs(totalMs);
    setDone(true);
    playStageChime(soundEnabled);

    const correctCount = finalLogs.filter((l) => l.correct).length;
    const record: PracticeRecord = {
      id: roundIdRef.current,
      timestamp: Date.now(),
      category,
      subType,
      subTypeLabel: title,
      totalCount: finalLogs.length,
      correctCount,
      durationMs: totalMs,
      evaluationKind: 'objective',
    };
    const mistakes = onMistake
      ? []
      : finalLogs.filter((l) => !l.correct).map((l) => buildMistake(l.item, l.pickedIndex));
    onCompleteSession(record, mistakes);
    scrollPageToTop(false);
  };

  const advanceNext = (nextLogs: MicroLog[]) => {
    clearAutoTimer();
    if (cursor + 1 >= activeItems.length) {
      finishRound(nextLogs);
    } else {
      setCursor((c) => c + 1);
      setPicked(null);
      scrollPageToTop(false);
    }
  };

  const current = activeItems[cursor];

  const handlePick = (optIdx: number) => {
    if (!current || picked !== null || done) return;
    setPicked(optIdx);
    const correct = optIdx === current.answerIndex;
    const nextLogs = [...logs, { item: current, pickedIndex: optIdx, correct }];
    setLogs(nextLogs);

    if (correct) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setBestStreak((prev) => Math.max(prev, nextStreak));
      playCorrectSound(soundEnabled, Math.min(8, nextStreak));
      triggerHaptic('success');
      if (fastFlow) {
        autoTimerRef.current = window.setTimeout(() => {
          advanceNext(nextLogs);
        }, 450);
      }
    } else {
      setStreak(0);
      playWrongSound(soundEnabled);
      triggerHaptic('error');
      onMistake?.(buildMistake(current, optIdx));
    }
  };

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || done || !current) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (document.querySelector('.modal-backdrop')) return;
    const keyMap: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, A: 0, B: 1, C: 2, D: 3 };
    const idx = keyMap[e.key.toUpperCase()];
    if (idx !== undefined && picked === null && idx < current.options.length) {
      e.preventDefault();
      handlePick(idx);
    } else if ((e.key === 'Enter' || e.key === ' ') && picked !== null) {
      e.preventDefault();
      advanceNext(logs);
    }
  };

  useEffect(() => {
    const fn = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, []);

  const wrongLogs = useMemo(() => logs.filter((l) => !l.correct), [logs]);

  if (done) {
    const total = logs.length;
    const correctCount = logs.filter((l) => l.correct).length;
    const acc = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const avgSec = total > 0 ? (durationMs / 1000 / total).toFixed(1) : '0.0';
    return (
      <div className="app-shell app-shell--no-tab subject-page" style={{ gap: 14 }}>
        <div className="ios-nav-bar subject-nav">
          <button type="button" className="ios-back-btn" onClick={onExit}>
            <ChevronLeft size={20} /> {backLabel}
          </button>
          <span className="subject-nav__title">{title}·结算</span>
          <span style={{ width: 36 }} />
        </div>

        <div className="card context-summary micro-card--enter" style={{ textAlign: 'center' }}>
          <SettlementRing acc={acc} />

          <div className="micro-stat-grid tabular">
            <div className="micro-stat-cell">
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                {correctCount} / {total}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>答对题数</div>
            </div>
            <div className="micro-stat-cell">
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--accent)' }}>
                {avgSec}s
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>平均每题</div>
            </div>
            <div className="micro-stat-cell">
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--good)' }}>
                {bestStreak}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>最高连对</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', width: '100%', marginTop: 4 }}>
            {wrongLogs.length > 0 ? (
              <button
                type="button"
                className="btn btn-tonal btn-pill"
                style={{ color: 'var(--bad)' }}
                onClick={() => {
                  const wrongOnly = wrongLogs.map((w) => w.item);
                  clearAutoTimer();
                  setActiveItems(wrongOnly);
                  setCursor(0);
                  setPicked(null);
                  setLogs([]);
                  setStreak(0);
                  setBestStreak(0);
                  setDone(false);
                  startedAtRef.current = Date.now();
                  roundIdRef.current = uid('micro');
                  settledRef.current = false;
                }}
              >
                <RotateCcw size={14} /> 只重刷 {wrongLogs.length} 道错题
              </button>
            ) : null}
            <button type="button" className="btn btn-primary btn-pill" onClick={onRestart}>
              再来一组
            </button>
          </div>
        </div>

        {wrongLogs.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {wrongLogs.map((w, i) => (
              <div key={`${w.item.id}_${i}`} className="micro-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="chip" style={{ fontSize: 11, padding: '4px 10px' }}>{w.item.tagLabel}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--good)' }}>
                    正解：{w.item.options[w.item.answerIndex]}
                  </span>
                </div>
                {renderPromptBody(w.item, true)}
                <div className="micro-verdict__summary">{w.item.oneLineVerdict}</div>
                <details className="context-details">
                  <summary>查看完整解析</summary>
                  <div className="context-detail-body">
                    <p>{w.item.detailExplanation}</p>
                  </div>
                </details>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  if (!current) return null;

  const pct = Math.round(((cursor + (picked !== null ? 1 : 0)) / Math.max(1, activeItems.length)) * 100);
  const answered = picked !== null;

  return (
    <div className="app-shell app-shell--no-tab subject-page context-runner">
      <div className="ios-nav-bar subject-nav">
        <button
          type="button"
          className="ios-back-btn"
          onClick={() => {
            clearAutoTimer();
            onExit();
          }}
        >
          <ChevronLeft size={20} /> {backLabel}
        </button>
        <span className="subject-nav__title">{title}</span>
        {onToggleSound ? (
          <button
            type="button"
            className="btn btn-icon"
            onClick={onToggleSound}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
        ) : (
          <span style={{ width: 36 }} />
        )}
      </div>

      <div className="micro-bar tabular">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <strong style={{ color: 'var(--text)' }}>
            {cursor + 1} / {activeItems.length}
          </strong>
          <span style={{ color: 'var(--text-muted)' }}>{elapsedSec}s</span>
          <button
            type="button"
            className={`micro-pace-pill ${paceSec > 0 && picked === null && qElapsedSec > paceSec ? 'micro-pace-pill--over' : ''}`}
            onClick={cyclePaceSec}
            title="点击切换单题提醒阈值（30s / 45s / 15s / 关）"
          >
            {paceSec > 0 ? `本题 ${qElapsedSec}/${paceSec}s` : '配速关'}
          </button>
          {streak >= 2 ? (
            <span key={streak} className="context-streak micro-streak-pop" style={{ fontSize: 12, fontWeight: 700 }}>
              <Flame size={13} /> ×{streak}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          className={`chip ${fastFlow ? 'chip--active' : ''}`}
          style={{ padding: '4px 10px', fontSize: 11 }}
          onClick={toggleFastFlow}
          aria-pressed={fastFlow}
        >
          <Zap size={12} /> 极速流 {fastFlow ? '开' : '关'}
        </button>
      </div>

      <div className="micro-progress-track" aria-hidden="true">
        <div className="micro-progress-fill" style={{ width: `${pct}%` }} />
      </div>

      <div key={current.id} className="micro-card micro-card--enter">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span className="chip" style={{ fontSize: 11, padding: '4px 10px' }}>
            {current.tagLabel}
          </span>
        </div>

        {renderPromptBody(current, answered)}

        {current.miniTable ? (
          <div className="micro-table-wrap">
            <table className="micro-table tabular">
              <thead>
                <tr>
                  {current.miniTable.headers.map((h, hi) => (
                    <th key={hi}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {current.miniTable.rows.map((row, ri) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => {
                      const focus =
                        answered &&
                        (current.miniTable?.highlightRow === ri || current.miniTable?.highlightCol === ci);
                      return (
                        <td key={ci} className={focus ? 'micro-table__focus' : undefined}>
                          {cell}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {current.graphicPanels && current.graphicPanels.length > 0 ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            {current.graphicPanels.map((panel, pi) => (
              <GraphicReasoningSvg key={pi} descriptor={panel} size={76} />
            ))}
          </div>
        ) : null}

        <div className="micro-options">
          {current.options.map((opt, oi) => {
            const isCorrectOpt = oi === current.answerIndex;
            const isPicked = oi === picked;
            const isElim = !answered && eliminated.has(oi);
            const cls = answered
              ? isCorrectOpt
                ? 'micro-option micro-option--right'
                : isPicked
                  ? 'micro-option micro-option--wrong'
                  : 'micro-option'
              : `micro-option${isElim ? ' micro-option--eliminated' : ''}`;
            return (
              <div key={`${current.id}_${oi}`} className="micro-option-row">
                <button
                  type="button"
                  className={cls}
                  disabled={answered}
                  onClick={() => handlePick(oi)}
                  onContextMenu={(e) => {
                    if (!answered) {
                      e.preventDefault();
                      toggleEliminate(oi);
                    }
                  }}
                >
                  <span className="micro-option__badge">{LETTERS[oi] ?? oi + 1}</span>
                  <span className="micro-option__text">{opt}</span>
                  {answered && isCorrectOpt ? <CheckCircle2 size={18} color="var(--good)" /> : null}
                  {answered && isPicked && !isCorrectOpt ? <XCircle size={18} color="var(--bad)" /> : null}
                </button>
                {!answered ? (
                  <button
                    type="button"
                    className={`opt-elim-btn${isElim ? ' opt-elim-btn--active' : ''}`}
                    aria-label={isElim ? `取消排除 ${LETTERS[oi] ?? oi + 1}` : `排除选项 ${LETTERS[oi] ?? oi + 1}`}
                    aria-pressed={isElim}
                    title={isElim ? '恢复此项' : '考场排除划掉'}
                    onClick={() => toggleEliminate(oi)}
                  >
                    ×
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>

        {answered ? (
          <>
            <div className="micro-verdict">
              <div
                className="micro-verdict__head"
                style={{ color: picked === current.answerIndex ? 'var(--good)' : 'var(--bad)' }}
              >
                {picked === current.answerIndex
                  ? fastFlow
                    ? '✓ 正确，即将切换下一题…'
                    : '✓ 回答正确'
                  : `× 正解：${current.options[current.answerIndex]}`}
              </div>
              <div className="micro-verdict__summary">{current.oneLineVerdict}</div>
              {current.highlightSegments && current.highlightSegments.length > 0 ? (() => {
                const seen = new Set<MicroHighlightRole>();
                const legendItems: { role: MicroHighlightRole; label: string; color: string }[] = [];
                for (const seg of current.highlightSegments) {
                  if (seen.has(seg.role)) continue;
                  seen.add(seg.role);
                  const meta = roleLegendMeta(seg.role);
                  if (meta) legendItems.push({ role: seg.role, ...meta });
                }
                if (legendItems.length === 0) return null;
                return (
                  <div className="micro-legend" aria-label="句段标注图例">
                    {legendItems.map((lg) => (
                      <span key={lg.role} className="micro-legend__item">
                        <span className="micro-legend__dot" style={{ background: lg.color }} />
                        <span>{lg.label}</span>
                      </span>
                    ))}
                  </div>
                );
              })() : null}
              <details className="context-details">
                <summary>查看详细判据</summary>
                <div className="context-detail-body">
                  <p>{current.detailExplanation}</p>
                </div>
              </details>
            </div>
            <div className="micro-thumb-bar">
              <button
                type="button"
                className="btn btn-primary btn-pill context-next"
                onClick={() => advanceNext(logs)}
              >
                {cursor + 1 >= activeItems.length ? '查看结算' : '下一题'}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
};
