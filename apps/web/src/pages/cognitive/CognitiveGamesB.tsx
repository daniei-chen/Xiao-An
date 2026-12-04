import React, { useEffect, useState } from 'react';
import { Delete, Lightbulb, LogOut, RotateCcw } from 'lucide-react';
import {
  PolyGrid,
  ShapeRotateTrial,
  StroopTrial,
  create24Puzzle,
  createFlashMathRound,
  createFlashMemoryTargets,
  createShapeRotateTrial,
  createStroopTrial,
  evaluate24Expression,
} from '@xingce/core';
import { triggerHaptic } from '../../utils/nativeBridge';
import {
  playCorrectSound,
  playRecordBreakSound,
  playStageChime,
  playTilePopSound,
  playWrongSound,
} from '../../utils/sound';
import { CognitiveResultCard, ShatterBurst, findBestDurationMs } from './CognitiveFx';
import { SharedGameProps } from './CognitiveGamesA';

// 6. 24-Point Game
export const Calc24Game: React.FC<SharedGameProps> = ({
  soundEnabled,
  recentScores,
  onFinish,
  onExit,
}) => {
  const [puzzle, setPuzzle] = useState(() => create24Puzzle());
  const [tokens, setTokens] = useState<{ label: string; cardIdx?: number }[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [solvedInfo, setSolvedInfo] = useState<{
    durationMs: number;
    expr: string;
    prevBestMs: number | null;
    isNewRecord: boolean;
    isFirstRecord: boolean;
    broadcastLine: string;
  } | null>(null);

  const usedIndices = tokens.map((t) => t.cardIdx).filter((i): i is number => i !== undefined);
  const expr = tokens.map((t) => t.label).join(' ');

  const nextDeal = () => {
    triggerHaptic('light');
    setPuzzle(create24Puzzle());
    setTokens([]);
    setShowHint(false);
    setStatus(null);
    setSolvedInfo(null);
    setStartedAt(Date.now());
  };

  const appendNumber = (num: number, idx: number) => {
    if (usedIndices.includes(idx)) return;
    playTilePopSound(soundEnabled, tokens.length);
    triggerHaptic('light');
    setTokens((prev) => [...prev, { label: String(num), cardIdx: idx }]);
  };

  const appendOp = (op: string) => {
    triggerHaptic('light');
    setTokens((prev) => [...prev, { label: op }]);
  };

  const handleBackspace = () => {
    triggerHaptic('light');
    setTokens((prev) => prev.slice(0, -1));
    setStatus(null);
  };

  const checkExpr = () => {
    const res = evaluate24Expression(expr, puzzle.numbers);
    if (res.valid) {
      const dur = Math.max(300, Date.now() - startedAt);
      const prevBestMs = findBestDurationMs(recentScores);
      const isFirstRecord = prevBestMs === null;
      const isNewRecord = prevBestMs !== null && dur < prevBestMs;
      const secStr = (dur / 1000).toFixed(2);
      const broadcastLine = isFirstRecord
        ? `🎉 首次破解 24 点！用时 ${secStr}s`
        : isNewRecord && prevBestMs !== null
          ? `🏆 破纪录！快于原最佳 ${(prevBestMs / 1000).toFixed(2)}s`
          : `算式 ${expr} = 24！历史最快 ${((prevBestMs ?? dur) / 1000).toFixed(2)}s`;

      if (isFirstRecord || isNewRecord) playRecordBreakSound(soundEnabled);
      else playCorrectSound(soundEnabled, 1);
      triggerHaptic('success');

      setSolvedInfo({
        durationMs: dur,
        expr,
        prevBestMs,
        isNewRecord,
        isFirstRecord,
        broadcastLine,
      });
      onFinish({
        score: 100,
        metricText: `24点破解 (${(dur / 1000).toFixed(1)}s)`,
        durationMs: dur,
      });
    } else {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
      setStatus({ ok: false, text: res.reason ?? '尚未等于 24' });
    }
  };

  if (solvedInfo) {
    return (
      <CognitiveResultCard
        title={solvedInfo.isNewRecord ? '24 点刷新最快纪录' : '24 点成功破解'}
        subtitle={`${solvedInfo.expr} = 24`}
        durationMs={solvedInfo.durationMs}
        prevBestDurationMs={solvedInfo.prevBestMs}
        isNewRecord={solvedInfo.isNewRecord}
        isFirstRecord={solvedInfo.isFirstRecord}
        broadcastLine={solvedInfo.broadcastLine}
        onReplay={nextDeal}
        onExit={onExit}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="card tabular" style={{ textAlign: 'center', borderRadius: 24 }}>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12, fontWeight: 600 }}>
          点击 4 张牌并用加减乘除与括号凑出 24
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 9 }}>
          {puzzle.numbers.map((n, idx) => {
            const used = usedIndices.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                disabled={used}
                className="tile-btn tile-pressable"
                style={{
                  height: 66,
                  borderRadius: 16,
                  fontSize: 24,
                  fontWeight: 800,
                  opacity: used ? 0.35 : 1,
                  background: used ? 'var(--surface-alt)' : 'var(--surface-elevated)',
                  boxShadow: used ? 'none' : 'var(--shadow-elevated)',
                }}
                onClick={() => appendNumber(n, idx)}
              >
                {n}
              </button>
            );
          })}
        </div>

        <div
          className="surface-pill"
          style={{
            marginTop: 14,
            minHeight: 50,
            borderRadius: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: expr ? 19 : 13.5,
            fontWeight: expr ? 700 : 500,
            color: expr ? 'var(--text)' : 'var(--text-muted)',
            padding: '0 14px',
          }}
        >
          {expr || '依次点击上方数字与下方运算符'}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 7, marginTop: 12 }}>
          {['+', '-', '×', '÷', '(', ')'].map((op) => (
            <button
              key={op}
              type="button"
              className="tile-btn tile-pressable"
              style={{ fontSize: 17, fontWeight: 700, minHeight: 42 }}
              onClick={() => appendOp(op)}
            >
              {op}
            </button>
          ))}
          <button
            type="button"
            className="tile-btn"
            style={{ color: 'var(--text-secondary)', minHeight: 42 }}
            onClick={handleBackspace}
            aria-label="退格"
          >
            <Delete size={16} />
          </button>
          <button
            type="button"
            className="tile-btn"
            style={{ color: 'var(--text-secondary)', fontSize: 13, minHeight: 42 }}
            onClick={() => {
              setTokens([]);
              setStatus(null);
            }}
          >
            清空
          </button>
        </div>

        {status ? (
          <div
            className={!status.ok ? 'anim-shake' : undefined}
            style={{
              marginTop: 12,
              fontSize: 13.5,
              fontWeight: 700,
              color: status.ok ? 'var(--good)' : 'var(--bad)',
            }}
          >
            {status.text}
          </div>
        ) : null}

        {showHint ? (
          <div
            style={{
              marginTop: 9,
              fontSize: 13,
              fontWeight: 600,
              color: 'var(--accent)',
              background: 'var(--accent-soft)',
              padding: '6px 12px',
              borderRadius: 12,
              display: 'inline-block',
            }}
          >
            参考解法：{puzzle.hint}
          </div>
        ) : null}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: 8 }}>
        <button type="button" className="btn btn-pill" onClick={() => setShowHint((v) => !v)}>
          <Lightbulb size={15} /> 提示
        </button>
        <button type="button" className="btn btn-pill" onClick={nextDeal}>
          <RotateCcw size={15} /> 换一题
        </button>
        <button type="button" className="btn btn-primary btn-pill" onClick={checkExpr}>
          验证算式
        </button>
      </div>
    </div>
  );
};

// 7. Flash Memory
export const FlashMemoryGame: React.FC<SharedGameProps> = ({
  soundEnabled,
  onFinish,
  onExit,
}) => {
  const [level, setLevel] = useState(1);
  const gridSize = level >= 4 ? 5 : 4;
  const targetCount = Math.min(9, 3 + level);
  const [targets, setTargets] = useState<number[]>(() => createFlashMemoryTargets(4, 4));
  const [phase, setPhase] = useState<'memorize' | 'recall' | 'result'>('memorize');
  const [picked, setPicked] = useState<number[]>([]);
  const [burstIdx, setBurstIdx] = useState<{ idx: number; key: number } | null>(null);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [lastHits, setLastHits] = useState(0);

  const startLevel = (lv: number) => {
    const g = lv >= 4 ? 5 : 4;
    const c = Math.min(9, 3 + lv);
    setLevel(lv);
    setTargets(createFlashMemoryTargets(g, c));
    setPicked([]);
    setBurstIdx(null);
    setPhase('memorize');
    setStartedAt(Date.now());
  };

  useEffect(() => {
    if (phase !== 'memorize') return;
    const id = window.setTimeout(() => setPhase('recall'), 1600);
    return () => window.clearTimeout(id);
  }, [phase, targets]);

  const handleCell = (idx: number) => {
    if (phase !== 'recall' || picked.includes(idx)) return;
    const hit = targets.includes(idx);
    if (hit) {
      playTilePopSound(soundEnabled, picked.length);
      triggerHaptic('success');
      setBurstIdx({ idx, key: Date.now() });
    } else {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
    }
    const next = [...picked, idx];
    setPicked(next);
    if (next.length >= targets.length) {
      setPhase('result');
      const hits = next.filter((i) => targets.includes(i)).length;
      setLastHits(hits);
      const allRight = hits === targets.length;
      const dur = Date.now() - startedAt;
      onFinish({
        score: hits * 20,
        metricText: `Lv.${level} 命中 ${hits}/${targets.length}`,
        durationMs: dur,
      });
      if (allRight) {
        playStageChime(soundEnabled);
        window.setTimeout(() => startLevel(level + 1), 950);
      }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        className="card"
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
          第 {level} 关 · 记住 {targetCount} 个蓝格位置
        </span>
        <span
          style={{
            fontSize: 12,
            fontWeight: 600,
            color:
              phase === 'memorize'
                ? 'var(--accent)'
                : phase === 'result'
                  ? lastHits === targets.length
                    ? 'var(--good)'
                    : 'var(--bad)'
                  : 'var(--text-muted)',
          }}
        >
          {phase === 'memorize'
            ? '正在闪现...'
            : phase === 'recall'
              ? `请点选 (${picked.length}/${targets.length})`
              : lastHits === targets.length
                ? '全部命中！晋级下一关'
                : `命中 ${lastHits}/${targets.length}`}
        </span>
      </div>

      <div
        className="card"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
          gap: 8,
          padding: 14,
          borderRadius: 24,
          overflow: 'visible',
        }}
      >
        {Array.from({ length: gridSize * gridSize }, (_, idx) => {
          const isTarget = targets.includes(idx);
          const isPicked = picked.includes(idx);
          let bg = 'var(--surface-elevated)';
          let elevated = true;
          if (phase === 'memorize' && isTarget) {
            bg = 'var(--accent)';
            elevated = false;
          }
          if (phase === 'recall' && isPicked) {
            bg = isTarget ? 'var(--good)' : 'var(--bad)';
            elevated = false;
          }
          if (phase === 'result') {
            if (isTarget && isPicked) {
              bg = 'var(--good)';
              elevated = false;
            } else if (!isTarget && isPicked) {
              bg = 'var(--bad)';
              elevated = false;
            } else if (isTarget) {
              bg = 'var(--accent-soft-strong)';
              elevated = false;
            }
          }
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleCell(idx)}
              className="tile-pressable"
              style={{
                position: 'relative',
                overflow: 'visible',
                aspectRatio: '1',
                borderRadius: 14,
                border: elevated ? '0.5px solid var(--border)' : 'none',
                background: bg,
                boxShadow: elevated ? 'var(--shadow-elevated)' : 'none',
                cursor: phase === 'recall' ? 'pointer' : 'default',
                transition: 'background 0.16s ease, transform 0.12s ease',
              }}
            >
              {burstIdx?.idx === idx ? <ShatterBurst burstKey={burstIdx.key} /> : null}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button type="button" className="btn btn-pill" onClick={() => startLevel(level)}>
          <RotateCcw size={15} /> 重玩本关
        </button>
        <button type="button" className="btn btn-pill" onClick={onExit}>
          <LogOut size={15} /> 退出训练
        </button>
      </div>
    </div>
  );
};

// 8. Flash Math
export const FlashMathGame: React.FC<SharedGameProps> = ({
  soundEnabled,
  onFinish,
  onExit,
}) => {
  const [round, setRound] = useState(() => createFlashMathRound(5, 35));
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [phase, setPhase] = useState<'flashing' | 'answer' | 'done'>('flashing');
  const [input, setInput] = useState('');
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [hitStreak, setHitStreak] = useState(0);
  const [resultInfo, setResultInfo] = useState<{ ok: boolean; text: string; dur: number } | null>(null);

  const startNew = () => {
    setRound(createFlashMathRound(5, 35));
    setStepIdx(0);
    setPhase('flashing');
    setInput('');
    setStartedAt(Date.now());
    setResultInfo(null);
  };

  useEffect(() => {
    if (phase !== 'flashing') return;
    const id = window.setTimeout(() => {
      if (stepIdx + 1 >= round.numbers.length) {
        setPhase('answer');
      } else {
        setStepIdx((i) => i + 1);
      }
    }, 850);
    return () => window.clearTimeout(id);
  }, [phase, stepIdx, round]);

  const check = () => {
    const val = Number(input.trim());
    const ok = val === round.answer;
    setPhase('done');
    const dur = Date.now() - startedAt;
    if (ok) {
      const nextStreak = hitStreak + 1;
      setHitStreak(nextStreak);
      playCorrectSound(soundEnabled, nextStreak);
      triggerHaptic('success');
    } else {
      setHitStreak(0);
      playWrongSound(soundEnabled);
      triggerHaptic('error');
    }
    setResultInfo({
      ok,
      dur,
      text: ok
        ? `完全正确！结果 = ${round.answer}`
        : `正确答案 ${round.answer}（序列：${round.numbers.join(' , ')}）`,
    });
    onFinish({
      score: ok ? 100 : 20,
      metricText: ok ? '闪电心算命中' : `误差 ${Math.abs((val || 0) - round.answer)}`,
      durationMs: dur,
    });
  };

  if (phase === 'done' && resultInfo) {
    return (
      <CognitiveResultCard
        title={resultInfo.ok ? '闪电心算精准命中' : '差一点点，再来一轮'}
        durationMs={resultInfo.dur}
        primaryDisplay={resultInfo.ok ? '100%' : `${round.answer}`}
        primaryLabel={resultInfo.ok ? '工作记忆累加全对' : '本题正确答案'}
        isNewRecord={resultInfo.ok}
        broadcastLine={resultInfo.text}
        onReplay={startNew}
        onExit={onExit}
      />
    );
  }

  const progress = phase === 'flashing' ? ((stepIdx + 1) / round.numbers.length) * 100 : 100;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="card tabular" style={{ textAlign: 'center', padding: '26px 18px', borderRadius: 24 }}>
        <div
          style={{
            height: 4,
            borderRadius: 99,
            background: 'var(--surface-alt)',
            overflow: 'hidden',
            marginBottom: 18,
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${progress}%`,
              background: 'var(--accent)',
              borderRadius: 99,
              transition: 'width 0.25s ease',
            }}
          />
        </div>

        {phase === 'flashing' ? (
          <>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 10 }}>
              第 {stepIdx + 1} / {round.numbers.length} 个数 · 脑内连续累加
            </div>
            <div
              key={stepIdx}
              className="anim-pop"
              style={{
                fontSize: 54,
                fontWeight: 800,
                letterSpacing: '-0.03em',
                color: round.numbers[stepIdx] >= 0 ? 'var(--text)' : 'var(--accent)',
              }}
            >
              {round.numbers[stepIdx] >= 0 ? `+${round.numbers[stepIdx]}` : round.numbers[stepIdx]}
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 14 }}>请输入累计总和</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input-field tabular"
                autoFocus
                inputMode="numeric"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && check()}
                placeholder="输入最终和"
              />
              <button type="button" className="btn btn-primary" style={{ flexShrink: 0 }} onClick={check}>
                提交
              </button>
            </div>
          </>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button type="button" className="btn btn-pill" onClick={startNew}>
          <RotateCcw size={15} /> 重新开始
        </button>
        <button type="button" className="btn btn-pill" onClick={onExit}>
          <LogOut size={15} /> 退出训练
        </button>
      </div>
    </div>
  );
};

// 9. Stroop
export const StroopGame: React.FC<SharedGameProps> = ({
  soundEnabled,
  recentScores,
  onFinish,
  onExit,
}) => {
  const TOTAL = 12;
  const [trial, setTrial] = useState<StroopTrial>(() => createStroopTrial());
  const [step, setStep] = useState(1);
  const [hits, setHits] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [doneInfo, setDoneInfo] = useState<{
    durationMs: number;
    hits: number;
    prevBestMs: number | null;
    isNewRecord: boolean;
    isFirstRecord: boolean;
    broadcastLine: string;
  } | null>(null);

  const restart = () => {
    setTrial(createStroopTrial());
    setStep(1);
    setHits(0);
    setStartedAt(Date.now());
    setDoneInfo(null);
  };

  const pick = (colorId: string) => {
    if (doneInfo) return;
    const ok = colorId === trial.inkColor.id;
    const nextHits = hits + (ok ? 1 : 0);
    if (ok) {
      playTilePopSound(soundEnabled, step);
      triggerHaptic('success');
    } else {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
    }
    if (step >= TOTAL) {
      const dur = Math.max(500, Date.now() - startedAt);
      const prevBestMs = findBestDurationMs(recentScores);
      const isFirstRecord = prevBestMs === null;
      const isNewRecord = nextHits === TOTAL && prevBestMs !== null && dur < prevBestMs;
      const secStr = (dur / 1000).toFixed(2);
      const broadcastLine =
        isNewRecord && prevBestMs !== null
          ? `🏆 满分破纪录！用时 ${secStr}s（原最佳 ${(prevBestMs / 1000).toFixed(2)}s）`
          : `命中 ${nextHits}/${TOTAL} 题 · 总用时 ${secStr}s · 速度 ${(TOTAL / (dur / 1000)).toFixed(2)} 题/秒`;
      if (isNewRecord) playRecordBreakSound(soundEnabled);
      else playStageChime(soundEnabled);

      setHits(nextHits);
      setDoneInfo({
        durationMs: dur,
        hits: nextHits,
        prevBestMs,
        isNewRecord,
        isFirstRecord,
        broadcastLine,
      });
      onFinish({
        score: Math.round((nextHits / TOTAL) * 100),
        metricText: `斯特鲁普 ${nextHits}/${TOTAL} (${(dur / 1000).toFixed(1)}s)`,
        durationMs: dur,
      });
    } else {
      setHits(nextHits);
      setStep((s) => s + 1);
      setTrial(createStroopTrial());
    }
  };

  if (doneInfo) {
    return (
      <CognitiveResultCard
        title={doneInfo.isNewRecord ? '抗干扰满分破纪录' : '斯特鲁普测试完成'}
        durationMs={doneInfo.durationMs}
        itemCount={TOTAL}
        itemUnit="题"
        mistakes={TOTAL - doneInfo.hits}
        prevBestDurationMs={doneInfo.prevBestMs}
        primaryDisplay={`${doneInfo.hits}/${TOTAL}`}
        primaryLabel={`总用时 ${(doneInfo.durationMs / 1000).toFixed(2)}s`}
        isNewRecord={doneInfo.isNewRecord}
        isFirstRecord={doneInfo.isFirstRecord}
        broadcastLine={doneInfo.broadcastLine}
        onReplay={restart}
        onExit={onExit}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="card" style={{ textAlign: 'center', padding: '20px 16px 22px', borderRadius: 24 }}>
        <div
          style={{
            height: 4,
            borderRadius: 99,
            background: 'var(--surface-alt)',
            overflow: 'hidden',
            marginBottom: 16,
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${((step - 1) / TOTAL) * 100}%`,
              background: 'var(--accent)',
              borderRadius: 99,
              transition: 'width 0.2s ease',
            }}
          />
        </div>

        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
          第 <strong className="tabular">{step}/{TOTAL}</strong> 题 · 忽略字义，选文字的
          <strong style={{ color: 'var(--text)' }}>实际墨色</strong>
        </div>
        <div
          key={step}
          className="surface-pill anim-pop"
          style={{
            margin: '18px auto',
            width: 126,
            height: 112,
            borderRadius: 24,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 56,
            fontWeight: 900,
            color: trial.inkColor.hex,
            userSelect: 'none',
          }}
        >
          {trial.word}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {trial.options.map((c) => (
            <button
              key={c.id}
              type="button"
              className="tile-btn tile-pressable"
              style={{ minHeight: 48, fontSize: 15, fontWeight: 700 }}
              onClick={() => pick(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button type="button" className="btn btn-pill" onClick={restart}>
          <RotateCcw size={15} /> 重新测试
        </button>
        <button type="button" className="btn btn-pill" onClick={onExit}>
          <LogOut size={15} /> 退出训练
        </button>
      </div>
    </div>
  );
};

// 10. Shape Rotate
const MiniPolySvg: React.FC<{ grid: PolyGrid; size?: number; accentFill?: boolean }> = ({
  grid,
  size = 76,
  accentFill = false,
}) => (
  <svg width={size} height={size} viewBox="0 0 40 40">
    {grid.map((row, r) =>
      row.map((cell, c) => (
        <rect
          key={`${r}-${c}`}
          x={c * 9 + 2.5}
          y={r * 9 + 2.5}
          width={7.5}
          height={7.5}
          rx={2}
          fill={cell ? (accentFill ? 'var(--accent)' : 'var(--text)') : 'var(--surface-alt)'}
        />
      ))
    )}
  </svg>
);

export const ShapeRotateGame: React.FC<SharedGameProps> = ({
  soundEnabled,
  recentScores,
  onFinish,
  onExit,
}) => {
  const TOTAL = 8;
  const [trial, setTrial] = useState<ShapeRotateTrial>(() => createShapeRotateTrial());
  const [step, setStep] = useState(1);
  const [hits, setHits] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [doneInfo, setDoneInfo] = useState<{
    durationMs: number;
    hits: number;
    prevBestMs: number | null;
    isNewRecord: boolean;
    isFirstRecord: boolean;
    broadcastLine: string;
  } | null>(null);

  const restart = () => {
    setTrial(createShapeRotateTrial());
    setStep(1);
    setHits(0);
    setStartedAt(Date.now());
    setDoneInfo(null);
  };

  const handlePick = (isMatch: boolean) => {
    if (doneInfo) return;
    const nextHits = hits + (isMatch ? 1 : 0);
    if (isMatch) {
      playTilePopSound(soundEnabled, step);
      triggerHaptic('success');
    } else {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
    }
    if (step >= TOTAL) {
      const dur = Math.max(500, Date.now() - startedAt);
      const prevBestMs = findBestDurationMs(recentScores);
      const isFirstRecord = prevBestMs === null;
      const isNewRecord = nextHits === TOTAL && prevBestMs !== null && dur < prevBestMs;
      const secStr = (dur / 1000).toFixed(2);
      const broadcastLine =
        isNewRecord && prevBestMs !== null
          ? `🏆 空间旋转全对破纪录！用时 ${secStr}s`
          : `命中 ${nextHits}/${TOTAL} 题 · 总用时 ${secStr}s`;
      if (isNewRecord) playRecordBreakSound(soundEnabled);
      else playStageChime(soundEnabled);

      setHits(nextHits);
      setDoneInfo({
        durationMs: dur,
        hits: nextHits,
        prevBestMs,
        isNewRecord,
        isFirstRecord,
        broadcastLine,
      });
      onFinish({
        score: Math.round((nextHits / TOTAL) * 100),
        metricText: `图形旋转 ${nextHits}/${TOTAL} (${(dur / 1000).toFixed(1)}s)`,
        durationMs: dur,
      });
    } else {
      setHits(nextHits);
      setStep((s) => s + 1);
      setTrial(createShapeRotateTrial());
    }
  };

  if (doneInfo) {
    return (
      <CognitiveResultCard
        title={doneInfo.isNewRecord ? '空间旋转破纪录' : '图形旋转识别完成'}
        durationMs={doneInfo.durationMs}
        itemCount={TOTAL}
        itemUnit="题"
        mistakes={TOTAL - doneInfo.hits}
        prevBestDurationMs={doneInfo.prevBestMs}
        primaryDisplay={`${doneInfo.hits}/${TOTAL}`}
        primaryLabel={`总用时 ${(doneInfo.durationMs / 1000).toFixed(2)}s`}
        isNewRecord={doneInfo.isNewRecord}
        isFirstRecord={doneInfo.isFirstRecord}
        broadcastLine={doneInfo.broadcastLine}
        onReplay={restart}
        onExit={onExit}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="card" style={{ textAlign: 'center', borderRadius: 24, padding: '18px 15px 16px' }}>
        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 12 }}>
          第 <strong className="tabular">{step}/{TOTAL}</strong> 题 · 选出由基准图
          <strong style={{ color: 'var(--accent)' }}>纯平面旋转</strong>得到的图形（非镜像）
        </div>
        <div className="surface-pill" style={{ display: 'inline-flex', padding: 13, borderRadius: 20 }}>
          <MiniPolySvg grid={trial.reference} size={88} accentFill />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginTop: 15 }}>
          {trial.options.map((opt, idx) => {
            const letter = String.fromCharCode(65 + idx);
            return (
              <button
                key={idx}
                type="button"
                className="btn tile-pressable"
                style={{
                  flexDirection: 'column',
                  padding: '13px 10px 10px',
                  borderRadius: 18,
                  gap: 7,
                }}
                onClick={() => handlePick(opt.isMatch)}
              >
                <MiniPolySvg grid={opt.grid} size={74} />
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: 'var(--accent)',
                    background: 'var(--accent-soft)',
                    padding: '2px 9px',
                    borderRadius: 999,
                  }}
                >
                  选项 {letter}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button type="button" className="btn btn-pill" onClick={restart}>
          <RotateCcw size={15} /> 重新开始
        </button>
        <button type="button" className="btn btn-pill" onClick={onExit}>
          <LogOut size={15} /> 退出训练
        </button>
      </div>
    </div>
  );
};
