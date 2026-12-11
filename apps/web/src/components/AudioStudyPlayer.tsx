import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Headphones,
  Pause,
  Play,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { speakChinese, stopSpeech } from '../utils/speechEngine';

export interface AudioStudyItem {
  id: string;
  tag: string;
  front: string;
  hint?: string;
  back: string;
  extra?: string;
}

interface AudioStudyPlayerProps {
  title: string;
  backLabel: string;
  items: AudioStudyItem[];
  onBack: () => void;
}

type BeatPhase = 'idle' | 'front' | 'recall_pause' | 'back';

const RATES = [1.0, 1.25, 1.5] as const;
const PAUSE_DURATIONS = [1.5, 2.5, 4.0] as const;

export const AudioStudyPlayer: React.FC<AudioStudyPlayerProps> = ({
  title,
  backLabel,
  items,
  onBack,
}) => {
  const [deck, setDeck] = useState<AudioStudyItem[]>(items);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState<BeatPhase>('idle');
  const [rateIdx, setRateIdx] = useState(0);
  const [pauseIdx, setPauseIdx] = useState(1); // default 2.5s
  const [shuffled, setShuffled] = useState(false);
  const [looped, setLooped] = useState(true);
  const [masteredIds, setMasteredIds] = useState<Set<string>>(() => new Set());
  const [pauseCountdown, setPauseCountdown] = useState(0);

  const pauseTimerRef = useRef<number | null>(null);
  const cancelSpeakRef = useRef<(() => void) | null>(null);

  const clearTimers = () => {
    cancelSpeakRef.current?.();
    cancelSpeakRef.current = null;
    stopSpeech();
    if (pauseTimerRef.current !== null) {
      window.clearInterval(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
  };

  useEffect(() => {
    setDeck(items);
    setCursor(0);
    setPlaying(false);
    setPhase('idle');
    setMasteredIds(new Set());
  }, [items]);

  useEffect(() => {
    return () => clearTimers();
  }, []);

  useEffect(() => {
    return registerBackHandler(() => {
      clearTimers();
      onBack();
      return true;
    });
  }, [onBack]);

  const activeDeck = deck.filter((d) => !masteredIds.has(d.id));
  const safeIdx = activeDeck.length > 0 ? cursor % activeDeck.length : 0;
  const current = activeDeck[safeIdx] ?? null;
  const rate = RATES[rateIdx];
  const pauseSec = PAUSE_DURATIONS[pauseIdx];

  useEffect(() => {
    clearTimers();
    if (!playing || !current) {
      setPhase('idle');
      return;
    }

    let cancelled = false;
    setPhase('front');
    const frontText = `${current.tag}。${current.front}`;

    cancelSpeakRef.current = speakChinese(frontText, {
      rate,
      onDone: () => {
        if (cancelled) return;
        setPhase('recall_pause');
        const endAt = Date.now() + pauseSec * 1000;
        setPauseCountdown(pauseSec);
        pauseTimerRef.current = window.setInterval(() => {
          if (cancelled) return;
          const remain = Math.max(0, (endAt - Date.now()) / 1000);
          setPauseCountdown(Math.ceil(remain * 10) / 10);
          if (remain <= 0) {
            if (pauseTimerRef.current !== null) {
              window.clearInterval(pauseTimerRef.current);
              pauseTimerRef.current = null;
            }
            setPhase('back');
            const backText = [current.back, current.extra].filter(Boolean).join('。');
            cancelSpeakRef.current = speakChinese(backText, {
              rate,
              onDone: () => {
                if (cancelled) return;
                if (safeIdx + 1 < activeDeck.length) {
                  setCursor((c) => c + 1);
                } else if (looped) {
                  setCursor(0);
                } else {
                  setPlaying(false);
                  setPhase('idle');
                }
              },
            });
          }
        }, 120);
      },
    });

    return () => {
      cancelled = true;
      clearTimers();
    };
  }, [playing, current?.id, safeIdx, rate, pauseSec, looped, activeDeck.length]);

  const togglePlay = () => {
    triggerHaptic('light');
    if (activeDeck.length === 0) return;
    setPlaying((v) => !v);
  };

  const toggleShuffle = () => {
    triggerHaptic('light');
    const next = !shuffled;
    setShuffled(next);
    if (next) {
      const copy = [...items];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      setDeck(copy);
    } else {
      setDeck(items);
    }
    setCursor(0);
  };

  const stepCard = (delta: number) => {
    if (activeDeck.length === 0) return;
    triggerHaptic('light');
    setCursor((prev) => (prev + delta + activeDeck.length) % activeDeck.length);
  };

  const skipCurrentAsMastered = () => {
    if (!current) return;
    triggerHaptic('success');
    setMasteredIds((prev) => {
      const next = new Set(prev);
      next.add(current.id);
      return next;
    });
  };

  return (
    <div className="app-shell app-shell--no-tab subject-page">
      <div className="ios-nav-bar subject-nav">
        <button
          type="button"
          className="ios-back-btn"
          onClick={() => {
            clearTimers();
            onBack();
          }}
        >
          <ChevronLeft size={20} /> {backLabel}
        </button>
        <span className="subject-nav__title">
          {title} · 磨耳朵
        </span>
        <span className="chip tabular" style={{ fontSize: 12, padding: '4px 10px' }}>
          {activeDeck.length > 0 ? `${safeIdx + 1}/${activeDeck.length}` : '0/0'}
        </span>
      </div>

      {current ? (
        <>
          <div className="card audio-player-card" style={{ padding: 20, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="chip chip--active" style={{ fontSize: 11, padding: '3px 10px' }}>
                {current.tag}
              </span>
              <span className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Headphones size={13} />
                {phase === 'front'
                  ? '第1拍 · 播报题干'
                  : phase === 'recall_pause'
                    ? `第2拍 · 盲思回忆 (${pauseCountdown.toFixed(1)}s)`
                    : phase === 'back'
                      ? '第3拍 · 核对答案'
                      : '点击下方开始三拍磨耳朵'}
              </span>
            </div>

            <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--text)', lineHeight: 1.4 }}>
              {current.front}
            </div>

            {current.hint ? (
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {current.hint}
              </div>
            ) : null}

            <div
              style={{
                padding: 14,
                borderRadius: 18,
                background: phase === 'recall_pause' ? 'var(--surface-alt)' : 'var(--accent-soft)',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: phase === 'recall_pause' ? 'var(--text-muted)' : 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Volume2 size={13} />
                {phase === 'recall_pause' ? '脑内先回忆正解…' : '音频核对正文'}
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', lineHeight: 1.5 }}>
                {current.back}
              </div>
              {current.extra ? (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {current.extra}
                </div>
              ) : null}
            </div>
          </div>

          <div className="card" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
              <button
                type="button"
                className="btn btn-tonal btn-pill"
                style={{ padding: '10px 14px' }}
                aria-label="上一条"
                onClick={() => stepCard(-1)}
              >
                <SkipBack size={16} />
              </button>
              <button
                type="button"
                className="btn btn-primary btn-pill"
                style={{ padding: '12px 26px', fontSize: 14 }}
                onClick={togglePlay}
              >
                {playing ? <Pause size={16} /> : <Play size={16} />}
                <span>{playing ? '暂停朗读' : '开始磨耳朵'}</span>
              </button>
              <button
                type="button"
                className="btn btn-tonal btn-pill"
                style={{ padding: '10px 14px' }}
                aria-label="下一条"
                onClick={() => stepCard(1)}
              >
                <SkipForward size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                type="button"
                className="chip chip--active"
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => setRateIdx((i) => (i + 1) % RATES.length)}
              >
                语速 {rate}x
              </button>
              <button
                type="button"
                className="chip"
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => setPauseIdx((i) => (i + 1) % PAUSE_DURATIONS.length)}
              >
                回忆停顿 {pauseSec}s
              </button>
              <button
                type="button"
                className={`chip ${shuffled ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={toggleShuffle}
              >
                <Shuffle size={12} /> {shuffled ? '随机播' : '顺序播'}
              </button>
              <button
                type="button"
                className={`chip ${looped ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => setLooped((v) => !v)}
              >
                {looped ? '循环开' : '单轮停'}
              </button>
              <button
                type="button"
                className="chip"
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={skipCurrentAsMastered}
              >
                已熟跳过
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="card" style={{ padding: 20, borderRadius: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 16, fontWeight: 700 }}>本轮语音卡片已全部跳过</div>
          <button
            type="button"
            className="btn btn-primary btn-pill"
            onClick={() => {
              setMasteredIds(new Set());
              setCursor(0);
            }}
          >
            恢复全部 {deck.length} 张重听
          </button>
        </div>
      )}
    </div>
  );
};
