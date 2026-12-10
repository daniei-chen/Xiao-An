import React from 'react';
import '../styles/mascot-fx.css';

export type XiaoAnMood = 'happy' | 'streak' | 'oops' | 'celebrate' | 'encourage';

interface XiaoAnMascotFxProps {
  mood: XiaoAnMood;
  size?: 'sm' | 'md' | 'lg';
  badge?: string;
}

const SIZE_PX: Record<'sm' | 'md' | 'lg', number> = {
  sm: 36,
  md: 48,
  lg: 72,
};

export function pickXiaoAnReactionLine(correct: boolean, streak: number): string {
  if (correct) {
    if (streak >= 5) return `太丝滑啦！连对 ×${streak}，小岸为你鼓掌`;
    if (streak >= 3) return `手感火热！连对 ×${streak}，继续保持`;
    if (streak === 2) return '连对 ×2，稳稳拿捏节奏 ✦';
    return '答对啦！小岸给你点亮小星星 ✦';
  }
  return '没关系，小岸已替你记进错题本，看一眼正解继续';
}

export function pickXiaoAnSettlementLine(acc: number): string {
  if (acc >= 90) return '这轮太稳了！小岸为你点满星星，状态直接拉满 ✦';
  if (acc >= 75) return '节奏很棒！错题过一遍，下次同规格会更快～';
  return '热身已经开手啦！点下方把错题重刷一遍，手感马上回来';
}

/**
 * Animated anthropomorphic 「小岸」 companion reaction avatar:
 * - happy / streak / celebrate: joyful spring bounce + popping star sparkles
 * - oops / encourage: cute head-tilt wiggle + gentle sweat/bulb cue
 */
export const XiaoAnMascotFx: React.FC<XiaoAnMascotFxProps> = ({
  mood,
  size = 'md',
  badge,
}) => {
  const px = SIZE_PX[size];
  const isPositive = mood === 'happy' || mood === 'streak' || mood === 'celebrate';
  const animClass =
    mood === 'streak' || mood === 'celebrate'
      ? 'xiaoan-fx-avatar xiaoan-fx--celebrate'
      : mood === 'happy'
        ? 'xiaoan-fx-avatar xiaoan-fx--happy'
        : mood === 'oops'
          ? 'xiaoan-fx-avatar xiaoan-fx--oops'
          : 'xiaoan-fx-avatar xiaoan-fx--encourage';

  const ringColor =
    mood === 'streak' || mood === 'celebrate'
      ? 'var(--accent)'
      : mood === 'happy'
        ? 'var(--good)'
        : mood === 'oops'
          ? 'var(--bad)'
          : '#F59E0B';

  const defaultBadge =
    badge ??
    (mood === 'streak'
      ? '🔥'
      : mood === 'celebrate'
        ? '✦'
        : mood === 'happy'
          ? '✓'
          : mood === 'oops'
            ? '💦'
            : '💪');

  return (
    <div
      className="xiaoan-fx-wrap"
      style={{ width: px, height: px }}
      aria-hidden="true"
    >
      {/* Floating reaction sparkles */}
      {isPositive ? (
        <>
          <span className="xiaoan-spark xiaoan-spark--1">✦</span>
          <span className="xiaoan-spark xiaoan-spark--2">✨</span>
          <span className="xiaoan-spark xiaoan-spark--3">★</span>
        </>
      ) : (
        <span className="xiaoan-puff">💭</span>
      )}

      <div
        className={animClass}
        style={{
          width: px,
          height: px,
          borderColor: ringColor,
        }}
      >
        <img
          src="./apple-touch-icon.png"
          alt="小岸"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      </div>

      <span
        className="xiaoan-fx-badge tabular"
        style={{
          background: isPositive
            ? mood === 'happy'
              ? 'var(--good)'
              : 'var(--accent)'
            : mood === 'oops'
              ? 'var(--bad)'
              : '#F59E0B',
        }}
      >
        {defaultBadge}
      </span>
    </div>
  );
};
