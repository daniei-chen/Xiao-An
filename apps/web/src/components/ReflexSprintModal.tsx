import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, CheckCircle2, Flame, RotateCcw, Trophy, X, XCircle, Zap } from 'lucide-react';
import {
  buildReflexSprintPool,
  MistakeItem,
  PracticeRecord,
  ReflexSprintBestStats,
  uid,
  UnifiedMicroDrill,
} from '@xingce/core';
import { SettlementRing } from './SettlementRing';
import { UnifiedFsrsRecorder } from '../hooks/useUnifiedDrillFeedback';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { playCorrectSound, playStageChime, playWrongSound } from '../utils/sound';

interface ReflexSprintModalProps {
  open: boolean;
  soundEnabled: boolean;
  bestStats?: ReflexSprintBestStats;
  onUpdateBestStats?: (next: ReflexSprintBestStats) => void;
  onMistake?: (mistake: MistakeItem) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onCompleteSession?: (record: PracticeRecord) => void;
  onClose: () => void;
}

const SPRINT_DURATION_SEC = 60;
const LETTERS = ['A', 'B', 'C', 'D'];

export const ReflexSprintModal: React.FC<ReflexSprintModalProps> = ({
  open,
  soundEnabled,
  bestStats,
  onUpdateBestStats,
  onMistake,
  onRecordFsrs,
  onCompleteSession,
  onClose,
}) => {
  const [pool, setPool] = useState<UnifiedMicroDrill[]>([]);
  const [cursor, setCursor] = useState(0);
  const [timeLeft, setTimeLeft] = useState(SPRINT_DURATION_SEC);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [fastHits, setFastHits] = useState(0);
  const [elapsedList, setElapsedList] = useState<number[]>([]);
  const [flashResult, setFlashResult] = useState<{ picked: number; correctIdx: number; speedBonus: number } | null>(
    null
  );
  const [isNewPb, setIsNewPb] = useState(false);

  const qStartRef = useRef<number>(Date.now());
  const finishCommittedRef = useRef(false);
  const nextTimerRef = useRef<number | null>(null);

  const clearNextTimer = useCallback(() => {
    if (nextTimerRef.current !== null) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
  }, []);

  const startRound = useCallback(() => {
    clearNextTimer();
    const nextPool = buildReflexSprintPool(60);
    setPool(nextPool);
    setCursor(0);
    setTimeLeft(SPRINT_DURATION_SEC);
    setRunning(true);
    setFinished(false);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setAnsweredCount(0);
    setCorrectCount(0);
    setFastHits(0);
    setElapsedList([]);
    setFlashResult(null);
    setIsNewPb(false);
    finishCommittedRef.current = false;
    qStartRef.current = Date.now();
  }, []);

  useEffect(() => {
    if (!open) return;
    startRound();
    return () => clearNextTimer();
  }, [open, startRound, clearNextTimer]);

  useEffect(() => {
    if (!open) return;
    return registerBackHandler(() => {
      onClose();
      return true;
    });
  }, [open, onClose]);

  const commitFinish = useCallback(
    (finalScore: number, finalMaxCombo: number, finalTotal: number, finalCorrect: number, finalTimes: number[]) => {
      if (finishCommittedRef.current) return;
      finishCommittedRef.current = true;
      setRunning(false);
      setFinished(true);
      playStageChime(soundEnabled);

      const accuracy = finalTotal > 0 ? Math.round((finalCorrect / finalTotal) * 100) : 0;
      const avgMs =
        finalTimes.length > 0 ? Math.round(finalTimes.reduce((s, n) => s + n, 0) / finalTimes.length) : 0;
      const prevBestScore = bestStats?.bestScore ?? 0;
      const brokePb = finalScore > prevBestScore && finalTotal > 0;
      setIsNewPb(brokePb);

      if (finalTotal > 0) {
        onUpdateBestStats?.({
          bestScore: Math.max(prevBestScore, finalScore),
          bestStreak: Math.max(bestStats?.bestStreak ?? 0, finalMaxCombo),
          bestAccuracy: Math.max(bestStats?.bestAccuracy ?? 0, accuracy),
          avgMs:
            avgMs > 0 && bestStats?.avgMs
              ? Math.min(bestStats.avgMs, avgMs)
              : avgMs || bestStats?.avgMs || 0,
          totalRuns: (bestStats?.totalRuns ?? 0) + 1,
          updatedAt: Date.now(),
        });
        onCompleteSession?.({
          id: uid('sprint'),
          timestamp: Date.now(),
          category: 'cognitive',
          subType: 'reflex_sprint_60s',
          subTypeLabel: '60 秒条件反射极限冲刺',
          totalCount: finalTotal,
          correctCount: finalCorrect,
          durationMs: SPRINT_DURATION_SEC * 1000,
          evaluationKind: 'objective',
        });
      }
    },
    [bestStats, onCompleteSession, onUpdateBestStats, soundEnabled]
  );

  useEffect(() => {
    if (!open || !running || finished) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, running, finished]);

  useEffect(() => {
    if (open && running && !finished && timeLeft <= 0) {
      commitFinish(score, maxCombo, answeredCount, correctCount, elapsedList);
    }
  }, [open, running, finished, timeLeft, score, maxCombo, answeredCount, correctCount, elapsedList, commitFinish]);

  const current = pool[cursor % Math.max(1, pool.length)] ?? null;

  const handlePick = useCallback(
    (optIdx: number) => {
      if (!running || finished || !current || flashResult) return;
      const spentMs = Math.max(250, Date.now() - qStartRef.current);
      const ok = optIdx === current.answerIndex;
      const nextTotal = answeredCount + 1;
      const nextTimes = [...elapsedList, spentMs];
      setAnsweredCount(nextTotal);
      setElapsedList(nextTimes);

      onRecordFsrs?.(`micro:${current.id}`, {
        correct: ok,
        elapsedSec: Math.max(1, Math.round(spentMs / 1000)),
      });

      let nextScore = score;
      let nextMaxCombo = maxCombo;
      let nextCorrect = correctCount;

      if (ok) {
        triggerHaptic('light');
        playCorrectSound(soundEnabled);
        const nextCombo = combo + 1;
        nextMaxCombo = Math.max(maxCombo, nextCombo);
        const multiplier = nextCombo >= 6 ? 3 : nextCombo >= 3 ? 2 : 1;
        const speedBonus = spentMs <= 3000 ? 5 : 0;
        nextScore = score + 10 * multiplier + speedBonus;
        nextCorrect = correctCount + 1;
        setCombo(nextCombo);
        setMaxCombo(nextMaxCombo);
        setScore(nextScore);
        setCorrectCount(nextCorrect);
        if (speedBonus > 0) setFastHits((f) => f + 1);
        setFlashResult({ picked: optIdx, correctIdx: current.answerIndex, speedBonus });
      } else {
        triggerHaptic('error');
        playWrongSound(soundEnabled);
        setCombo(0);
        setFlashResult({ picked: optIdx, correctIdx: current.answerIndex, speedBonus: 0 });
        onMistake?.({
          id: uid('mis'),
          timestamp: Date.now(),
          category: current.category,
          subType: `sprint_${current.sourceModule}`,
          subTypeLabel: `60秒冲刺 · ${current.sourceModule}`,
          prompt: current.prompt,
          userAnswer: current.options[optIdx] ?? '',
          expectedAnswer: current.options[current.answerIndex] ?? '',
          formula: current.oneLineVerdict,
          explanation: current.detailExplanation,
          mastered: false,
        });
      }

      clearNextTimer();
      nextTimerRef.current = window.setTimeout(() => {
        nextTimerRef.current = null;
        setFlashResult(null);
        setCursor((c) => c + 1);
        qStartRef.current = Date.now();
      }, ok ? 240 : 620);
    },
    [
      running,
      finished,
      current,
      flashResult,
      answeredCount,
      elapsedList,
      score,
      maxCombo,
      correctCount,
      combo,
      soundEnabled,
      onRecordFsrs,
      onMistake,
    ]
  );

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    if (!open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (!running || finished || !current) return;
    const map: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, A: 0, B: 1, C: 2, D: 3 };
    const idx = map[e.key.toUpperCase()];
    if (idx !== undefined && idx < current.options.length) {
      e.preventDefault();
      handlePick(idx);
    }
  };

  useEffect(() => {
    const fn = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, []);

  const avgMs = useMemo(
    () => (elapsedList.length > 0 ? Math.round(elapsedList.reduce((s, n) => s + n, 0) / elapsedList.length) : 0),
    [elapsedList]
  );

  if (!open) return null;

  const multiplier = combo >= 6 ? 3 : combo >= 3 ? 2 : 1;
  const pct = Math.max(0, Math.min(100, Math.round((timeLeft / SPRINT_DURATION_SEC) * 100)));

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="60 秒条件反射极限冲刺">
      <div
        className="card"
        style={{
          width: 'min(94vw, 560px)',
          maxHeight: '90vh',
          overflowY: 'auto',
          borderRadius: 24,
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Zap size={18} color="var(--accent)" />
            <strong style={{ fontSize: 16 }}>60 秒条件反射极限冲刺</strong>
          </div>
          <button
            type="button"
            className="btn btn-tonal btn-sm"
            onClick={onClose}
            aria-label="关闭冲刺"
            style={{ borderRadius: 999 }}
          >
            <X size={14} /> 退出
          </button>
        </div>

        {!finished && current ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span className="pill pill-accent tabular" style={{ fontSize: 13, fontWeight: 700 }}>
                  {timeLeft}s
                </span>
                <span className="pill tabular" style={{ fontSize: 12 }}>
                  得分 {score}
                </span>
                <span
                  className={`pill tabular ${combo >= 3 ? 'pill-good' : ''}`}
                  style={{ fontSize: 12 }}
                >
                  <Flame size={12} /> {combo} 连击 · x{multiplier}
                </span>
              </div>
              {bestStats ? (
                <span className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  PB {bestStats.bestScore} 分
                </span>
              ) : null}
            </div>

            <div
              style={{
                width: '100%',
                height: 8,
                borderRadius: 999,
                background: 'var(--surface-alt)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: '100%',
                  background: timeLeft <= 10 ? 'var(--bad)' : 'var(--accent)',
                  transition: 'width 0.3s linear',
                }}
              />
            </div>

            <div
              style={{
                background: 'var(--surface-alt)',
                borderRadius: 18,
                padding: '14px 16px',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className="pill" style={{ fontSize: 11 }}>
                  {current.sourceModule} · {current.tagLabel}
                </span>
                <span className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  第 {answeredCount + 1} 题
                </span>
              </div>
              <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.5, color: 'var(--text)' }}>
                {current.prompt}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {current.options.map((opt, idx) => {
                const isPicked = flashResult?.picked === idx;
                const isRight = flashResult?.correctIdx === idx;
                const revealed = flashResult !== null;
                return (
                  <button
                    key={`${current.id}_${idx}`}
                    type="button"
                    className="btn"
                    onClick={() => handlePick(idx)}
                    style={{
                      justifyContent: 'space-between',
                      textAlign: 'left',
                      padding: '11px 14px',
                      borderRadius: 14,
                      lineHeight: 1.4,
                      fontSize: 14,
                      background: revealed
                        ? isRight
                          ? 'var(--good-soft)'
                          : isPicked
                            ? 'var(--bad-soft)'
                            : 'var(--surface)'
                        : 'var(--surface)',
                      border: `1.5px solid ${
                        revealed
                          ? isRight
                            ? 'var(--good)'
                            : isPicked
                              ? 'var(--bad)'
                              : 'var(--border)'
                          : 'var(--border)'
                      }`,
                    }}
                  >
                    <span>
                      <strong style={{ marginRight: 6 }}>{LETTERS[idx] ?? idx + 1}.</strong>
                      {opt}
                    </span>
                    {revealed && isRight ? <CheckCircle2 size={16} color="var(--good)" /> : null}
                    {revealed && isPicked && !isRight ? <XCircle size={16} color="var(--bad)" /> : null}
                  </button>
                );
              })}
            </div>

            {flashResult && flashResult.speedBonus > 0 ? (
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--good)', textAlign: 'center' }}>
                ⚡ 极速命中 +5 分
              </div>
            ) : null}
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center', textAlign: 'center' }}>
            <SettlementRing
              acc={answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0}
            />
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }} className="tabular">
              命中 {correctCount}/{answeredCount} 题
            </span>
            {isNewPb ? (
              <span className="pill pill-good" style={{ fontSize: 12 }}>
                <Trophy size={13} /> 刷新个人最佳 PB！
              </span>
            ) : null}
            <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--accent)' }} className="tabular">
              {score} 分
            </div>
            <div
              className="tabular"
              style={{
                width: '100%',
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 8,
              }}
            >
              <div style={{ background: 'var(--surface-alt)', borderRadius: 14, padding: 10 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>最高连击</div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>{maxCombo}</div>
              </div>
              <div style={{ background: 'var(--surface-alt)', borderRadius: 14, padding: 10 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>平均反应</div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>{avgMs > 0 ? `${(avgMs / 1000).toFixed(1)}s` : '-'}</div>
              </div>
              <div style={{ background: 'var(--surface-alt)', borderRadius: 14, padding: 10 }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>3秒极速</div>
                <div style={{ fontSize: 16, fontWeight: 700 }}>{fastHits} 题</div>
              </div>
            </div>
            {bestStats ? (
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Award size={14} color="var(--accent)" />
                <span>
                  历史 PB：{Math.max(bestStats.bestScore, score)} 分 · 累计冲刺 {bestStats.totalRuns} 次
                </span>
              </div>
            ) : null}
            <div style={{ display: 'flex', gap: 10, width: '100%' }}>
              <button type="button" className="btn btn-primary" style={{ flex: 1, borderRadius: 999 }} onClick={startRound}>
                <RotateCcw size={14} /> 再来一局
              </button>
              <button type="button" className="btn btn-tonal" style={{ flex: 1, borderRadius: 999 }} onClick={onClose}>
                返回
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
