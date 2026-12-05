import React, { useEffect, useState } from 'react';
import { ChevronLeft, Volume2, VolumeX } from 'lucide-react';
import { COGNITIVE_GAMES, CognitiveGameId, CognitiveScore, uid } from '@xingce/core';
import { registerBackHandler } from '../utils/nativeBridge';
import {
  GameScorePayload,
  GuessNumberGame,
  SchulteGame,
  SudokuGame,
  WordSpotGame,
} from './cognitive/CognitiveGamesA';
import {
  Calc24Game,
  FlashMathGame,
  FlashMemoryGame,
  ShapeRotateGame,
  StroopGame,
} from './cognitive/CognitiveGamesB';

interface CognitivePageProps {
  initialGameId?: CognitiveGameId;
  recentScores: CognitiveScore[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSaveScore: (score: CognitiveScore) => void;
  onBack: () => void;
}

export const CognitivePage: React.FC<CognitivePageProps> = ({
  initialGameId,
  recentScores,
  soundEnabled,
  onToggleSound,
  onSaveScore,
  onBack,
}) => {
  const [activeGameId, setActiveGameId] = useState<CognitiveGameId | null>(initialGameId ?? null);

  useEffect(() => {
    if (!activeGameId) return;
    return registerBackHandler(() => {
      setActiveGameId(null);
      return true;
    });
  }, [activeGameId]);

  const handleFinish = (gameId: CognitiveGameId) => (res: GameScorePayload) => {
    const meta = COGNITIVE_GAMES.find((g) => g.id === gameId);
    onSaveScore({
      id: uid('cog'),
      gameId,
      gameLabel: meta?.label ?? gameId,
      variant: res.variant,
      timestamp: Date.now(),
      score: res.score,
      metricText: res.metricText,
      durationMs: res.durationMs,
    });
  };

  if (activeGameId) {
    const meta = COGNITIVE_GAMES.find((g) => g.id === activeGameId);
    const gameScores = recentScores.filter((s) => s.gameId === activeGameId);
    const shared = {
      soundEnabled,
      recentScores: gameScores,
      onFinish: handleFinish(activeGameId),
      onExit: () => setActiveGameId(null),
    };
    return (
      <div className="app-shell app-shell--no-tab" style={{ gap: 11 }}>
        <div className="ios-nav-bar">
          <button type="button" className="ios-back-btn" onClick={() => setActiveGameId(null)}>
            <ChevronLeft size={21} /> 返回
          </button>
          <span style={{ fontWeight: 700, fontSize: 16.5, letterSpacing: '-0.02em' }}>
            {meta?.label ?? '思维训练'}
          </span>
          <button
            type="button"
            className="btn btn-icon"
            style={{
              width: 34,
              height: 34,
              color: soundEnabled ? 'var(--accent)' : 'var(--text-muted)',
            }}
            onClick={onToggleSound}
            title={soundEnabled ? '关闭音效震动' : '开启音效震动'}
          >
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
        </div>

        <div className="tablet-game-stage">
          {activeGameId === 'schulte' && <SchulteGame {...shared} />}
          {activeGameId === 'rolling_schulte' && <SchulteGame rolling {...shared} />}
          {activeGameId === 'word_spot' && <WordSpotGame {...shared} />}
          {activeGameId === 'sudoku' && <SudokuGame {...shared} />}
          {activeGameId === 'guess_number' && <GuessNumberGame {...shared} />}
          {activeGameId === 'calc_24' && <Calc24Game {...shared} />}
          {activeGameId === 'flash_memory' && <FlashMemoryGame {...shared} />}
          {activeGameId === 'flash_math' && <FlashMathGame {...shared} />}
          {activeGameId === 'stroop' && <StroopGame {...shared} />}
          {activeGameId === 'shape_rotate' && <ShapeRotateGame {...shared} />}
        </div>
      </div>
    );
  }

  const categories: ('找数能力' | '推理能力' | '工作记忆' | '注意力')[] = [
    '找数能力',
    '推理能力',
    '工作记忆',
    '注意力',
  ];

  return (
    <div className="app-shell app-shell--no-tab" style={{ gap: 10 }}>
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={21} /> 返回
        </button>
        <span style={{ fontWeight: 700, fontSize: 16.5, letterSpacing: '-0.02em' }}>思维能力训练</span>
        <div style={{ width: 54 }} />
      </div>

      <div className="tablet-2col">
        {categories.map((cat) => (
          <div key={cat} className="card" style={{ padding: '12px 13px 13px', borderRadius: 24 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                fontSize: 12.5,
                fontWeight: 700,
                color: 'var(--text-secondary)',
                marginBottom: 9,
              }}
            >
              <span
                style={{
                  width: 3,
                  height: 12,
                  borderRadius: 99,
                  background: 'var(--accent)',
                  display: 'inline-block',
                }}
              />
              {cat}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {COGNITIVE_GAMES.filter((g) => g.category === cat).map((g) => {
                const latest = recentScores.find((s) => s.gameId === g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    className="tile-btn tile-pressable"
                    style={{ flexDirection: 'column', gap: 2, minHeight: 54, padding: '8px 6px' }}
                    onClick={() => setActiveGameId(g.id)}
                  >
                    <span style={{ fontSize: 13.5, fontWeight: 600 }}>{g.label}</span>
                    {latest ? (
                      <span style={{ fontSize: 10, color: 'var(--accent)', fontWeight: 600 }}>
                        {latest.metricText.slice(0, 12)}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
