import React, { useEffect, useRef, useState } from 'react';
import { Check, Grid3x3, LogOut, Play, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  CognitiveScore,
  SudokuPuzzle,
  WordSpotPuzzle,
  createSchulteGrid,
  createSudokuPuzzle,
  createWordSpotPuzzle,
  evaluateBullsCows,
  generateSecretDigits,
  shuffleArray,
} from '@xingce/core';
import { SegmentedControl } from '../../components/SegmentedControl';
import { triggerHaptic } from '../../utils/nativeBridge';
import {
  playCorrectSound,
  playRecordBreakSound,
  playStageChime,
  playTilePopSound,
  playWrongSound,
} from '../../utils/sound';
import { CognitiveResultCard, ShatterBurst, findBestDurationMs } from './CognitiveFx';

export interface GameScorePayload {
  score: number;
  metricText: string;
  durationMs: number;
  variant?: string;
}

export interface SharedGameProps {
  soundEnabled: boolean;
  recentScores: CognitiveScore[];
  onFinish: (res: GameScorePayload) => void;
  onExit: () => void;
}

const SCHULTE_SIZES: { size: number; label: string; tag: string }[] = [
  { size: 3, label: '3×3', tag: '热身 · 9格' },
  { size: 4, label: '4×4', tag: '进阶 · 16格' },
  { size: 5, label: '5×5', tag: '标准 · 25格' },
  { size: 6, label: '6×6', tag: '强化 · 36格' },
  { size: 7, label: '7×7', tag: '极限 · 49格' },
];

// 1 & 2. Schulte / Rolling Schulte (with grid picker, shatter particle micro-FX, escalating sound/haptics, record broadcast)
export const SchulteGame: React.FC<SharedGameProps & { rolling?: boolean }> = ({
  rolling = false,
  soundEnabled,
  recentScores,
  onFinish,
  onExit,
}) => {
  const [size, setSize] = useState<number>(5);
  const [phase, setPhase] = useState<'setup' | 'playing' | 'done'>('setup');
  const [cells, setCells] = useState<number[]>(() => createSchulteGrid(5));
  const [nextNum, setNextNum] = useState<number>(1);
  const [mistakes, setMistakes] = useState<number>(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [wrongIdx, setWrongIdx] = useState<number | null>(null);
  const [bursts, setBursts] = useState<Record<number, number>>({});
  const [justClearedIdx, setJustClearedIdx] = useState<number | null>(null);
  const [resultSummary, setResultSummary] = useState<{
    durationMs: number;
    prevBestMs: number | null;
    isNewRecord: boolean;
    isFirstRecord: boolean;
    broadcastLine: string;
  } | null>(null);
  const burstSeqRef = useRef(0);

  const startMatch = (targetSize = size) => {
    triggerHaptic('light');
    setSize(targetSize);
    setCells(createSchulteGrid(targetSize));
    setNextNum(1);
    setMistakes(0);
    setStartedAt(null);
    setElapsedMs(0);
    setWrongIdx(null);
    setBursts({});
    setJustClearedIdx(null);
    setResultSummary(null);
    setPhase('playing');
  };

  useEffect(() => {
    if (phase !== 'playing' || !startedAt) return;
    const id = window.setInterval(() => setElapsedMs(Date.now() - startedAt), 50);
    return () => window.clearInterval(id);
  }, [phase, startedAt]);

  const spawnBurst = (idx: number) => {
    const seq = ++burstSeqRef.current;
    setBursts((prev) => ({ ...prev, [idx]: seq }));
    setJustClearedIdx(idx);
    window.setTimeout(() => {
      setBursts((prev) => {
        if (prev[idx] !== seq) return prev;
        const next = { ...prev };
        delete next[idx];
        return next;
      });
    }, 480);
  };

  const handleTap = (val: number, idx: number) => {
    if (phase !== 'playing') return;
    if (val < nextNum) return;
    const now = startedAt ?? Date.now();
    if (!startedAt) setStartedAt(now);

    if (val === nextNum) {
      const total = size * size;
      spawnBurst(idx);
      if (val >= total) {
        const dur = Math.max(120, Date.now() - now);
        setElapsedMs(dur);
        const variant = `${size}×${size}`;
        const prevBestMs = findBestDurationMs(recentScores, variant);
        const isFirstRecord = prevBestMs === null;
        const isNewRecord = prevBestMs !== null && dur < prevBestMs;
        const secStr = (dur / 1000).toFixed(2);
        const speedStr = (total / (dur / 1000)).toFixed(2);

        let broadcastLine = '';
        if (isFirstRecord) {
          broadcastLine = `🎉 首次建立 ${variant} 个人纪录！用时 ${secStr}s · 速度 ${speedStr} 格/秒`;
          playRecordBreakSound(soundEnabled);
        } else if (isNewRecord && prevBestMs !== null) {
          const faster = ((prevBestMs - dur) / 1000).toFixed(2);
          broadcastLine = `🏆 刷新纪录！超越原最佳 ${(prevBestMs / 1000).toFixed(2)}s（快了 ${faster}s）`;
          playRecordBreakSound(soundEnabled);
        } else if (prevBestMs !== null) {
          const gap = ((dur - prevBestMs) / 1000).toFixed(2);
          broadcastLine = `未超越原最佳 ${(prevBestMs / 1000).toFixed(2)}s（仅差 ${gap}s），继续冲刺！`;
          playStageChime(soundEnabled);
        }
        triggerHaptic('success');

        setResultSummary({
          durationMs: dur,
          prevBestMs,
          isNewRecord,
          isFirstRecord,
          broadcastLine,
        });
        setPhase('done');

        onFinish({
          score: Math.max(10, Math.round((total * 45) / Math.max(0.5, dur / 1000))),
          metricText: `${variant} 用时 ${(dur / 1000).toFixed(2)}s`,
          durationMs: dur,
          variant,
        });
      } else {
        playTilePopSound(soundEnabled, val - 1);
        triggerHaptic('success');
        setNextNum(val + 1);
        if (rolling) {
          setCells((prev) => {
            const remaining = shuffleArray(prev.filter((n) => n > val));
            let ptr = 0;
            return prev.map((n) => (n <= val ? n : remaining[ptr++]));
          });
        }
      }
    } else {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
      setMistakes((m) => m + 1);
      setWrongIdx(idx);
      window.setTimeout(() => setWrongIdx((cur) => (cur === idx ? null : cur)), 320);
    }
  };

  if (phase === 'setup') {
    const selectedBest = findBestDurationMs(recentScores, `${size}×${size}`);
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="card" style={{ padding: '18px 16px', borderRadius: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 12 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 11,
                background: 'var(--accent-soft)',
                color: 'var(--accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Grid3x3 size={18} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.02em' }}>
                选择{rolling ? '滚动舒尔特' : '舒尔特方格'}规格
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 1 }}>
                按 1 → N 顺序快速消除，点中自动粉碎消除并实时计速
              </div>
            </div>
          </div>

          <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {SCHULTE_SIZES.map((item) => {
              const active = size === item.size;
              const bestMs = findBestDurationMs(recentScores, item.label);
              return (
                <button
                  key={item.size}
                  type="button"
                  className={`tile-btn tile-pressable ${active ? 'active' : ''}`}
                  style={{
                    flexDirection: 'column',
                    gap: 3,
                    minHeight: 74,
                    padding: '10px 8px',
                    borderRadius: 16,
                  }}
                  onClick={() => {
                    triggerHaptic('light');
                    setSize(item.size);
                  }}
                >
                  <span style={{ fontSize: 18, fontWeight: 800 }}>{item.label}</span>
                  <span
                    style={{
                      fontSize: 10.5,
                      opacity: active ? 0.9 : 0.72,
                      color: active ? '#ffffff' : 'var(--text-secondary)',
                    }}
                  >
                    {item.tag}
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      color: active ? '#ffffff' : bestMs ? 'var(--accent)' : 'var(--text-muted)',
                    }}
                  >
                    {bestMs ? `最佳 ${(bestMs / 1000).toFixed(2)}s` : '暂未挑战'}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            className="surface-pill tabular"
            style={{
              marginTop: 14,
              padding: '10px 14px',
              borderRadius: 14,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 12.5,
              color: 'var(--text-secondary)',
            }}
          >
            <span>当前所选：{size}×{size}（共 {size * size} 格）</span>
            <strong style={{ color: 'var(--accent)' }}>
              {selectedBest ? `纪录 ${(selectedBest / 1000).toFixed(2)}s` : '首战即建纪录'}
            </strong>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ width: '100%', marginTop: 14, padding: '14px 18px', fontSize: 15.5 }}
            onClick={() => startMatch(size)}
          >
            <Play size={16} fill="currentColor" /> 开始 {size}×{size} 挑战
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'done' && resultSummary) {
    return (
      <CognitiveResultCard
        title={
          resultSummary.isNewRecord
            ? '刷新个人最佳纪录'
            : resultSummary.isFirstRecord
              ? '首次建立个人纪录'
              : `${rolling ? '滚动舒尔特' : '舒尔特方格'}完成`
        }
        subtitle={`${size}×${size} 规格 · 共消除 ${size * size} 格`}
        durationMs={resultSummary.durationMs}
        itemCount={size * size}
        itemUnit="格"
        mistakes={mistakes}
        prevBestDurationMs={resultSummary.prevBestMs}
        isNewRecord={resultSummary.isNewRecord}
        isFirstRecord={resultSummary.isFirstRecord}
        broadcastLine={resultSummary.broadcastLine}
        onReplay={() => startMatch(size)}
        onChangeMode={() => setPhase('setup')}
        onExit={onExit}
      />
    );
  }

  const total = size * size;
  const clearedCount = nextNum - 1;
  const liveSpeed = elapsedMs > 250 ? (clearedCount / (elapsedMs / 1000)).toFixed(1) : '0.0';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
      {/* Crisp Live HUD */}
      <div
        className="card tabular"
        style={{
          padding: '11px 14px',
          borderRadius: 20,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 700,
              color: 'var(--accent)',
              background: 'var(--accent-soft)',
              padding: '3px 9px',
              borderRadius: 999,
            }}
          >
            {size}×{size}
          </span>
          <div>
            <div style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 600 }}>下一个目标</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent)', lineHeight: 1.1 }}>
              {nextNum}
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginLeft: 3 }}>
                /{total}
              </span>
            </div>
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text)', lineHeight: 1.1 }}>
            {(elapsedMs / 1000).toFixed(2)}s
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
            {liveSpeed} 格/s {mistakes > 0 ? `· 误点 ${mistakes}` : ''}
          </div>
        </div>
      </div>

      {/* Progress Micro-Bar */}
      <div style={{ height: 4, borderRadius: 99, background: 'var(--surface-alt)', overflow: 'hidden' }}>
        <div
          style={{
            height: '100%',
            width: `${(clearedCount / total) * 100}%`,
            background: 'var(--accent)',
            borderRadius: 99,
            transition: 'width 0.14s ease',
          }}
        />
      </div>

      {/* Schulte Interactive Shatter Grid */}
      <div
        className="card tabular"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${size}, 1fr)`,
          gap: size >= 7 ? 4.5 : size === 6 ? 6 : 8,
          padding: size >= 7 ? 9 : 12,
          borderRadius: 24,
          overflow: 'visible',
        }}
      >
        {cells.map((num, idx) => {
          const found = num < nextNum;
          const isWrong = wrongIdx === idx;
          const burstKey = bursts[idx];
          const justCleared = justClearedIdx === idx && found;
          return (
            <button
              key={`${idx}-${num}`}
              type="button"
              onClick={() => handleTap(num, idx)}
              className={`tile-pressable ${isWrong ? 'anim-shake' : ''} ${justCleared ? 'tile-shattered-pop' : ''}`}
              style={{
                position: 'relative',
                overflow: 'visible',
                aspectRatio: '1',
                borderRadius: size >= 7 ? 9 : size === 6 ? 11 : 14,
                border: isWrong
                  ? '1.5px solid var(--bad)'
                  : found
                    ? '0.5px dashed rgba(0, 122, 255, 0.18)'
                    : '0.5px solid var(--border)',
                background: isWrong
                  ? 'rgba(255, 59, 48, 0.15)'
                  : found
                    ? 'rgba(0, 122, 255, 0.045)'
                    : 'var(--surface-elevated)',
                boxShadow: found || isWrong ? 'none' : 'var(--shadow-elevated)',
                color: isWrong ? 'var(--bad)' : found ? 'var(--accent)' : 'var(--text)',
                fontSize: size >= 7 ? 13.5 : size === 6 ? 15.5 : size === 5 ? 19 : 22,
                fontWeight: 700,
                cursor: found ? 'default' : 'pointer',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'transform 0.11s ease, background 0.16s ease, border-color 0.16s ease',
              }}
            >
              {found ? (
                <Check size={size >= 7 ? 13 : 16} strokeWidth={2.6} style={{ opacity: 0.34 }} />
              ) : (
                <span>{num}</span>
              )}
              {burstKey ? <ShatterBurst burstKey={burstKey} /> : null}
            </button>
          );
        })}
      </div>

      {/* Bottom Controls */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
        <button type="button" className="btn btn-pill" style={{ fontSize: 13 }} onClick={() => setPhase('setup')}>
          <SlidersHorizontal size={14} /> 换规格
        </button>
        <button type="button" className="btn btn-pill" style={{ fontSize: 13 }} onClick={() => startMatch(size)}>
          <RotateCcw size={14} /> 重开
        </button>
        <button type="button" className="btn btn-pill" style={{ fontSize: 13 }} onClick={onExit}>
          <LogOut size={14} /> 退出
        </button>
      </div>
    </div>
  );
};

// 3. Word Spot (5-round timed sprint with grid size picker, shatter FX & record broadcast)
export const WordSpotGame: React.FC<SharedGameProps> = ({
  soundEnabled,
  recentScores,
  onFinish,
  onExit,
}) => {
  const TOTAL_ROUNDS = 5;
  const [gridSize, setGridSize] = useState<5 | 6 | 7>(6);
  const [phase, setPhase] = useState<'setup' | 'playing' | 'done'>('setup');
  const [round, setRound] = useState(1);
  const [puzzle, setPuzzle] = useState<WordSpotPuzzle>(() => createWordSpotPuzzle(6));
  const [startedAt, setStartedAt] = useState<number>(Date.now());
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [mistakes, setMistakes] = useState<number>(0);
  const [wrongIdx, setWrongIdx] = useState<number | null>(null);
  const [hitBurst, setHitBurst] = useState<{ idx: number; key: number } | null>(null);
  const [resultSummary, setResultSummary] = useState<{
    durationMs: number;
    prevBestMs: number | null;
    isNewRecord: boolean;
    isFirstRecord: boolean;
    broadcastLine: string;
  } | null>(null);

  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => setElapsedMs(Date.now() - startedAt), 80);
    return () => window.clearInterval(id);
  }, [phase, startedAt]);

  const startGame = (s: 5 | 6 | 7 = gridSize) => {
    triggerHaptic('light');
    setGridSize(s);
    setRound(1);
    setPuzzle(createWordSpotPuzzle(s));
    setStartedAt(Date.now());
    setElapsedMs(0);
    setMistakes(0);
    setWrongIdx(null);
    setHitBurst(null);
    setResultSummary(null);
    setPhase('playing');
  };

  const handlePick = (idx: number) => {
    if (phase !== 'playing') return;
    if (idx === puzzle.targetIndex) {
      setHitBurst({ idx, key: Date.now() });
      playTilePopSound(soundEnabled, round);
      triggerHaptic('success');

      if (round >= TOTAL_ROUNDS) {
        const dur = Math.max(200, Date.now() - startedAt);
        setElapsedMs(dur);
        const variant = `${gridSize}×${gridSize}`;
        const prevBestMs = findBestDurationMs(recentScores, variant);
        const isFirstRecord = prevBestMs === null;
        const isNewRecord = prevBestMs !== null && dur < prevBestMs;
        const secStr = (dur / 1000).toFixed(2);

        let broadcastLine = '';
        if (isFirstRecord) {
          broadcastLine = `🎉 首次建立 ${variant} 找茬纪录！5 轮总用时 ${secStr}s`;
          playRecordBreakSound(soundEnabled);
        } else if (isNewRecord && prevBestMs !== null) {
          const faster = ((prevBestMs - dur) / 1000).toFixed(2);
          broadcastLine = `🏆 刷新纪录！超越原最佳 ${(prevBestMs / 1000).toFixed(2)}s（快了 ${faster}s）`;
          playRecordBreakSound(soundEnabled);
        } else if (prevBestMs !== null) {
          const gap = ((dur - prevBestMs) / 1000).toFixed(2);
          broadcastLine = `距 ${variant} 个人最佳 ${(prevBestMs / 1000).toFixed(2)}s 差 ${gap}s，再冲一把！`;
          playStageChime(soundEnabled);
        }

        window.setTimeout(() => {
          setResultSummary({
            durationMs: dur,
            prevBestMs,
            isNewRecord,
            isFirstRecord,
            broadcastLine,
          });
          setPhase('done');
        }, 260);

        onFinish({
          score: Math.max(20, Math.round(1200 / Math.max(1, dur / 1000))),
          metricText: `${variant} 5轮 ${secStr}s`,
          durationMs: dur,
          variant,
        });
      } else {
        window.setTimeout(() => {
          setHitBurst(null);
          setRound((r) => r + 1);
          setPuzzle(createWordSpotPuzzle(gridSize));
        }, 240);
      }
    } else {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
      setMistakes((m) => m + 1);
      setWrongIdx(idx);
      window.setTimeout(() => setWrongIdx((cur) => (cur === idx ? null : cur)), 300);
    }
  };

  if (phase === 'setup') {
    return (
      <div className="card" style={{ padding: '18px 16px', borderRadius: 24 }}>
        <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>选择文字找茬矩阵规格</div>
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 14 }}>
          每局连续完成 {TOTAL_ROUNDS} 轮极速扫视，自动记录最佳时间
        </div>
        <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 9 }}>
          {([5, 6, 7] as const).map((s) => {
            const label = `${s}×${s}`;
            const best = findBestDurationMs(recentScores, label);
            const active = gridSize === s;
            return (
              <button
                key={s}
                type="button"
                className={`tile-btn tile-pressable ${active ? 'active' : ''}`}
                style={{ flexDirection: 'column', gap: 3, minHeight: 74, borderRadius: 16 }}
                onClick={() => {
                  triggerHaptic('light');
                  setGridSize(s);
                }}
              >
                <span style={{ fontSize: 18, fontWeight: 800 }}>{label}</span>
                <span style={{ fontSize: 10.5, color: active ? '#fff' : best ? 'var(--accent)' : 'var(--text-muted)' }}>
                  {best ? `最佳 ${(best / 1000).toFixed(2)}s` : '暂未挑战'}
                </span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="btn btn-primary btn-pill"
          style={{ width: '100%', marginTop: 14, padding: '14px' }}
          onClick={() => startGame(gridSize)}
        >
          <Play size={16} fill="currentColor" /> 开始 {gridSize}×{gridSize} 极速找茬
        </button>
      </div>
    );
  }

  if (phase === 'done' && resultSummary) {
    return (
      <CognitiveResultCard
        title={
          resultSummary.isNewRecord
            ? '刷新找茬新纪录'
            : resultSummary.isFirstRecord
              ? '首次建立找茬纪录'
              : '文字找茬完成'
        }
        subtitle={`${gridSize}×${gridSize} · 共完成 ${TOTAL_ROUNDS} 轮`}
        durationMs={resultSummary.durationMs}
        itemCount={TOTAL_ROUNDS}
        itemUnit="轮"
        mistakes={mistakes}
        prevBestDurationMs={resultSummary.prevBestMs}
        isNewRecord={resultSummary.isNewRecord}
        isFirstRecord={resultSummary.isFirstRecord}
        broadcastLine={resultSummary.broadcastLine}
        onReplay={() => startGame(gridSize)}
        onChangeMode={() => setPhase('setup')}
        onExit={onExit}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
      <div
        className="card tabular"
        style={{
          padding: '12px 15px',
          borderRadius: 20,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <span style={{ fontWeight: 700, fontSize: 14.5 }}>
          第 {round}/{TOTAL_ROUNDS} 轮 · 找出唯一不同项
        </span>
        <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--accent)' }}>
          {(elapsedMs / 1000).toFixed(1)}s
        </span>
      </div>

      <div
        className="card"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${puzzle.size}, 1fr)`,
          gap: puzzle.size >= 7 ? 5 : 6,
          padding: 12,
          borderRadius: 24,
          overflow: 'visible',
        }}
      >
        {puzzle.cells.map((txt, idx) => {
          const isWrong = wrongIdx === idx;
          const isHit = hitBurst?.idx === idx;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handlePick(idx)}
              className={`tile-pressable ${isWrong ? 'anim-shake' : ''}`}
              style={{
                position: 'relative',
                overflow: 'visible',
                aspectRatio: '1',
                borderRadius: 11,
                border: isWrong
                  ? '1.5px solid var(--bad)'
                  : isHit
                    ? '1.5px solid var(--good)'
                    : '0.5px solid var(--border)',
                background: isWrong
                  ? 'rgba(255, 59, 48, 0.14)'
                  : isHit
                    ? 'rgba(52, 199, 89, 0.16)'
                    : 'var(--surface-elevated)',
                boxShadow: isWrong || isHit ? 'none' : 'var(--shadow-elevated)',
                color: isWrong ? 'var(--bad)' : isHit ? 'var(--good)' : 'var(--text)',
                fontSize: txt.length > 2 ? 12 : puzzle.size >= 7 ? 16 : 18,
                fontWeight: 600,
                cursor: 'pointer',
                padding: 0,
              }}
            >
              {txt}
              {isHit && hitBurst ? <ShatterBurst burstKey={hitBurst.key} /> : null}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button type="button" className="btn btn-pill" onClick={() => startGame(gridSize)}>
          <RotateCcw size={14} /> 重开
        </button>
        <button type="button" className="btn btn-pill" onClick={onExit}>
          <LogOut size={14} /> 退出
        </button>
      </div>
    </div>
  );
};

// 4. Sudoku
export const SudokuGame: React.FC<SharedGameProps> = ({
  soundEnabled,
  recentScores,
  onFinish,
  onExit,
}) => {
  const [size, setSize] = useState<4 | 6 | 9>(6);
  const [game, setGame] = useState<SudokuPuzzle>(() => createSudokuPuzzle(6));
  const [board, setBoard] = useState<number[]>(() => [...game.puzzle]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [solvedInfo, setSolvedInfo] = useState<{
    durationMs: number;
    prevBestMs: number | null;
    isNewRecord: boolean;
    isFirstRecord: boolean;
    broadcastLine: string;
  } | null>(null);

  const reset = (s: 4 | 6 | 9 = size) => {
    const next = createSudokuPuzzle(s);
    setSize(s);
    setGame(next);
    setBoard([...next.puzzle]);
    setSelectedIdx(null);
    setStartedAt(Date.now());
    setSolvedInfo(null);
  };

  const fillNumber = (n: number) => {
    if (selectedIdx === null || game.puzzle[selectedIdx] !== 0 || solvedInfo) return;
    const next = [...board];
    next[selectedIdx] = n;
    setBoard(next);

    if (n !== 0) {
      if (n === game.solution[selectedIdx]) {
        playTilePopSound(soundEnabled, n);
        triggerHaptic('success');
      } else {
        playWrongSound(soundEnabled);
        triggerHaptic('error');
      }
    }

    if (next.every((v, i) => v === game.solution[i])) {
      const dur = Math.max(500, Date.now() - startedAt);
      const variant = `${size}×${size}`;
      const prevBestMs = findBestDurationMs(recentScores, variant);
      const isFirstRecord = prevBestMs === null;
      const isNewRecord = prevBestMs !== null && dur < prevBestMs;
      const secStr = (dur / 1000).toFixed(1);
      const broadcastLine = isFirstRecord
        ? `🎉 首次通关 ${variant} 数独！用时 ${secStr}s`
        : isNewRecord && prevBestMs !== null
          ? `🏆 刷新纪录！超越原最佳 ${(prevBestMs / 1000).toFixed(1)}s`
          : `本次用时 ${secStr}s，历史最佳 ${((prevBestMs ?? dur) / 1000).toFixed(1)}s`;

      if (isFirstRecord || isNewRecord) playRecordBreakSound(soundEnabled);
      else playStageChime(soundEnabled);

      setSolvedInfo({ durationMs: dur, prevBestMs, isNewRecord, isFirstRecord, broadcastLine });
      onFinish({
        score: size * 100,
        metricText: `${variant} 数独通关 ${secStr}s`,
        durationMs: dur,
        variant,
      });
    }
  };

  if (solvedInfo) {
    return (
      <CognitiveResultCard
        title={solvedInfo.isNewRecord ? '数独刷新纪录' : '数独逻辑通关'}
        subtitle={`${size}×${size} 盘面全部推导正确`}
        durationMs={solvedInfo.durationMs}
        prevBestDurationMs={solvedInfo.prevBestMs}
        isNewRecord={solvedInfo.isNewRecord}
        isFirstRecord={solvedInfo.isFirstRecord}
        broadcastLine={solvedInfo.broadcastLine}
        onReplay={() => reset(size)}
        onExit={onExit}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        className="card"
        style={{
          padding: '11px 13px',
          borderRadius: 20,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <SegmentedControl
          value={String(size)}
          onChange={(v) => reset(Number(v) as 4 | 6 | 9)}
          style={{ width: 162 }}
          options={[
            { id: '4', label: '4×4' },
            { id: '6', label: '6×6' },
            { id: '9', label: '9×9' },
          ]}
        />
        <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-muted)' }}>
          点选空格后填数
        </span>
      </div>

      <div
        className="card tabular"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${size}, 1fr)`,
          gap: size === 9 ? 3 : 4,
          padding: 10,
          borderRadius: 22,
        }}
      >
        {board.map((val, idx) => {
          const isFixed = game.puzzle[idx] !== 0;
          const r = Math.floor(idx / size);
          const c = idx % size;
          const rightBoxBorder = (c + 1) % game.boxCols === 0 && c + 1 < size;
          const bottomBoxBorder = (r + 1) % game.boxRows === 0 && r + 1 < size;
          const isSelected = selectedIdx === idx;
          const isWrong = val !== 0 && val !== game.solution[idx];
          return (
            <button
              key={idx}
              type="button"
              onClick={() => {
                if (!isFixed) {
                  triggerHaptic('light');
                  setSelectedIdx(idx);
                }
              }}
              className={isWrong ? 'anim-shake' : undefined}
              style={{
                aspectRatio: '1',
                borderRadius: size === 9 ? 6 : 9,
                border: isSelected ? '2px solid var(--accent)' : '0.5px solid var(--border)',
                borderRightWidth: rightBoxBorder ? 2 : isSelected ? 2 : 0.5,
                borderBottomWidth: bottomBoxBorder ? 2 : isSelected ? 2 : 0.5,
                borderRightColor: rightBoxBorder && !isSelected ? 'var(--border-strong)' : undefined,
                borderBottomColor: bottomBoxBorder && !isSelected ? 'var(--border-strong)' : undefined,
                background: isWrong
                  ? 'rgba(255, 59, 48, 0.14)'
                  : isSelected
                    ? 'var(--accent-soft)'
                    : isFixed
                      ? 'var(--surface-alt)'
                      : 'var(--surface-elevated)',
                boxShadow: !isFixed && !isSelected ? 'var(--shadow-elevated)' : 'none',
                color: isWrong ? 'var(--bad)' : isFixed ? 'var(--text)' : 'var(--accent)',
                fontWeight: isFixed ? 800 : 700,
                fontSize: size === 9 ? 14 : 18,
                cursor: isFixed ? 'default' : 'pointer',
                padding: 0,
              }}
            >
              {val || ''}
            </button>
          );
        })}
      </div>

      <div
        className="card tabular"
        style={{
          padding: 10,
          borderRadius: 20,
          display: 'grid',
          gridTemplateColumns: `repeat(${size <= 6 ? size : 5}, 1fr)`,
          gap: 7,
        }}
      >
        {Array.from({ length: size }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            className="tile-btn tile-pressable"
            style={{ fontSize: 17, fontWeight: 700 }}
            onClick={() => fillNumber(n)}
          >
            {n}
          </button>
        ))}
        <button
          type="button"
          className="tile-btn"
          style={{ color: 'var(--text-secondary)', fontSize: 13 }}
          onClick={() => fillNumber(0)}
        >
          擦除
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button type="button" className="btn btn-pill" onClick={() => reset(size)}>
          <RotateCcw size={15} /> 开启新局
        </button>
        <button type="button" className="btn btn-pill" onClick={onExit}>
          <LogOut size={15} /> 退出训练
        </button>
      </div>
    </div>
  );
};

// 5. Guess Number (1A2B)
export const GuessNumberGame: React.FC<SharedGameProps> = ({
  soundEnabled,
  recentScores,
  onFinish,
  onExit,
}) => {
  const [secret, setSecret] = useState(() => generateSecretDigits(4));
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<{ guess: string; bulls: number; cows: number }[]>([]);
  const [wonInfo, setWonInfo] = useState<{
    durationMs: number;
    steps: number;
    prevBestMs: number | null;
    isNewRecord: boolean;
    isFirstRecord: boolean;
    broadcastLine: string;
  } | null>(null);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [msg, setMsg] = useState('');

  const reset = () => {
    setSecret(generateSecretDigits(4));
    setInput('');
    setHistory([]);
    setWonInfo(null);
    setStartedAt(Date.now());
    setMsg('');
  };

  const submitGuess = () => {
    if (wonInfo) return;
    if (!/^\d{4}$/.test(input) || new Set(input.split('')).size !== 4) {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
      setMsg('请输入 4 位不重复数字');
      return;
    }
    setMsg('');
    const { bulls, cows } = evaluateBullsCows(secret, input);
    const nextHist = [{ guess: input, bulls, cows }, ...history];
    setHistory(nextHist);
    setInput('');
    if (bulls === 4) {
      const dur = Math.max(300, Date.now() - startedAt);
      const prevBestMs = findBestDurationMs(recentScores);
      const isFirstRecord = prevBestMs === null;
      const isNewRecord = prevBestMs !== null && dur < prevBestMs;
      const broadcastLine = isFirstRecord
        ? `🎉 ${nextHist.length} 步破译密码 ${secret}！首次建立纪录`
        : isNewRecord && prevBestMs !== null
          ? `🏆 刷新破译速度！用时 ${(dur / 1000).toFixed(1)}s，快于原最佳 ${(prevBestMs / 1000).toFixed(1)}s`
          : `共 ${nextHist.length} 步猜中 ${secret}，历史最快 ${((prevBestMs ?? dur) / 1000).toFixed(1)}s`;
      if (isFirstRecord || isNewRecord) playRecordBreakSound(soundEnabled);
      else playCorrectSound(soundEnabled, 1);
      triggerHaptic('success');

      setWonInfo({
        durationMs: dur,
        steps: nextHist.length,
        prevBestMs,
        isNewRecord,
        isFirstRecord,
        broadcastLine,
      });
      onFinish({
        score: Math.max(30, 200 - nextHist.length * 15),
        metricText: `${nextHist.length} 次猜中 4 位密码`,
        durationMs: dur,
      });
    } else {
      playTilePopSound(soundEnabled, bulls + cows);
      triggerHaptic('light');
    }
  };

  if (wonInfo) {
    return (
      <CognitiveResultCard
        title={wonInfo.isNewRecord ? '破译速度新纪录' : '4 位密码破解成功'}
        subtitle={`答案 ${secret} · 共推理 ${wonInfo.steps} 步`}
        durationMs={wonInfo.durationMs}
        prevBestDurationMs={wonInfo.prevBestMs}
        primaryDisplay={`${wonInfo.steps} 步`}
        primaryLabel={`总用时 ${(wonInfo.durationMs / 1000).toFixed(1)}s`}
        isNewRecord={wonInfo.isNewRecord}
        isFirstRecord={wonInfo.isFirstRecord}
        broadcastLine={wonInfo.broadcastLine}
        onReplay={reset}
        onExit={onExit}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="card" style={{ borderRadius: 22 }}>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 11, lineHeight: 1.55 }}>
          系统随机生成 4 位不重复数字。<strong style={{ color: 'var(--accent)' }}>A</strong>{' '}
          表示数字且位置均对，<strong style={{ color: 'var(--text)' }}>B</strong>{' '}
          表示数字对但位置不对。
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="input-field tabular"
            maxLength={4}
            inputMode="numeric"
            placeholder="输入 4 位不重复数字（如 1234）"
            value={input}
            onChange={(e) => setInput(e.target.value.replace(/\D/g, ''))}
            onKeyDown={(e) => e.key === 'Enter' && submitGuess()}
          />
          <button type="button" className="btn btn-primary" style={{ flexShrink: 0 }} onClick={submitGuess}>
            验证
          </button>
        </div>
        {msg ? <div style={{ fontSize: 12, color: 'var(--bad)', marginTop: 7, fontWeight: 600 }}>{msg}</div> : null}
      </div>

      <div className="card tabular" style={{ display: 'flex', flexDirection: 'column', gap: 7, borderRadius: 22 }}>
        {history.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center', padding: 14 }}>
            暂无猜测记录，先输入第一组试探吧
          </div>
        ) : (
          history.map((h, idx) => (
            <div
              key={idx}
              className="surface-pill"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '9px 13px',
                borderRadius: 13,
              }}
            >
              <span style={{ fontSize: 14, fontWeight: 600 }}>
                <span style={{ color: 'var(--text-muted)', fontSize: 12, marginRight: 8 }}>
                  #{history.length - idx}
                </span>
                {h.guess}
              </span>
              <span style={{ fontWeight: 800, fontSize: 14 }}>
                <span style={{ color: 'var(--accent)' }}>{h.bulls}A</span>
                <span style={{ color: 'var(--text-secondary)', marginLeft: 4 }}>{h.cows}B</span>
              </span>
            </div>
          ))
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button type="button" className="btn btn-pill" onClick={reset}>
          <RotateCcw size={15} /> 重新开始
        </button>
        <button type="button" className="btn btn-pill" onClick={onExit}>
          <LogOut size={15} /> 退出训练
        </button>
      </div>
    </div>
  );
};
