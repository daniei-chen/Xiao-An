import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Clock3,
  Headphones,
  Moon,
  Pause,
  Play,
  Radio,
  Repeat,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  Wind,
} from 'lucide-react';
import type { SmartRadioChannel } from '@xingce/core';
import {
  registerBackHandler,
  setNativeKeepScreenOn,
  stopNativeAudioNotification,
  syncNativeAudioNotification,
  triggerHaptic,
} from '../utils/nativeBridge';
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
  channels?: SmartRadioChannel[];
  initialChannelId?: SmartRadioChannel['id'];
  onRateFsrs?: (itemId: string, known: boolean) => void;
  onBack: () => void;
}

const RADIO_CURSOR_STORAGE_KEY = 'xiaoan_radio_cursor_v1';

function readRadioCursor(channelKey: string): number {
  try {
    const raw = localStorage.getItem(RADIO_CURSOR_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const val = parsed?.[channelKey];
    return typeof val === 'number' && Number.isInteger(val) && val >= 0 ? val : 0;
  } catch {
    return 0;
  }
}

function saveRadioCursor(channelKey: string, idx: number): void {
  try {
    const raw = localStorage.getItem(RADIO_CURSOR_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const next = { ...(parsed && typeof parsed === 'object' ? parsed : {}), [channelKey]: Math.max(0, idx) };
    localStorage.setItem(RADIO_CURSOR_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

type BeatPhase = 'idle' | 'front' | 'recall_pause' | 'back';

const RATES = [0.85, 1.0, 1.25, 1.5] as const;
const PAUSE_DURATIONS = [1.5, 2.5, 4.0] as const;
const SLEEP_MINUTES = [0, 10, 20, 30] as const;

export const AudioStudyPlayer: React.FC<AudioStudyPlayerProps> = ({
  title,
  backLabel,
  items,
  channels,
  initialChannelId,
  onRateFsrs,
  onBack,
}) => {
  const [channelId, setChannelId] = useState<SmartRadioChannel['id'] | null>(
    initialChannelId ?? channels?.[0]?.id ?? null
  );
  const activeChannel = useMemo(
    () => (channels && channels.length > 0 ? channels.find((c) => c.id === channelId) ?? channels[0] : null),
    [channels, channelId]
  );
  const sourceItems = useMemo(
    () => (activeChannel ? activeChannel.items : items),
    [activeChannel, items]
  );

  const [deck, setDeck] = useState<AudioStudyItem[]>(sourceItems);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState<BeatPhase>('idle');
  const [rateIdx, setRateIdx] = useState(1);
  const [pauseIdx, setPauseIdx] = useState(1); // default 2.5s
  const [sleepIdx, setSleepIdx] = useState(0); // default off (0m)
  const [sleepRemainSec, setSleepRemainSec] = useState(0);
  const [pinkNoiseOn, setPinkNoiseOn] = useState(false);
  const [shuffled, setShuffled] = useState(false);
  const [looped, setLooped] = useState(true);
  const [singleLoop, setSingleLoop] = useState(false);
  const [reverseBlind, setReverseBlind] = useState(false);
  const [masteredIds, setMasteredIds] = useState<Set<string>>(() => new Set());
  const [pauseCountdown, setPauseCountdown] = useState(0);
  const [replayTick, setReplayTick] = useState(0);
  const [bedtimeMinimal, setBedtimeMinimal] = useState(false);

  const pauseTimerRef = useRef<number | null>(null);
  const cancelSpeakRef = useRef<(() => void) | null>(null);
  const noiseCtxRef = useRef<{ ctx: AudioContext; gain: GainNode } | null>(null);

  const clearTimers = () => {
    cancelSpeakRef.current?.();
    cancelSpeakRef.current = null;
    stopSpeech();
    if (pauseTimerRef.current !== null) {
      window.clearInterval(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
  };

  const stopNoise = () => {
    if (noiseCtxRef.current) {
      try {
        noiseCtxRef.current.gain.disconnect();
        void noiseCtxRef.current.ctx.close();
      } catch {
        // ignore audio context errors
      }
      noiseCtxRef.current = null;
    }
  };

  useEffect(() => {
    setDeck(sourceItems);
    const channelKey = activeChannel?.id ?? `custom_${title}`;
    const restored = readRadioCursor(channelKey);
    const clamped = sourceItems.length > 0 ? Math.min(restored, sourceItems.length - 1) : 0;
    setCursor(clamped);
    setPhase('idle');
    setMasteredIds(new Set());
  }, [sourceItems, activeChannel?.id, title]);

  useEffect(() => {
    const channelKey = activeChannel?.id ?? `custom_${title}`;
    saveRadioCursor(channelKey, cursor);
  }, [cursor, activeChannel?.id, title]);

  useEffect(() => {
    return () => {
      clearTimers();
      stopNoise();
      setNativeKeepScreenOn(false);
      stopNativeAudioNotification();
    };
  }, []);

  // Keep screen awake while actively listening in radio / audio mode
  useEffect(() => {
    if (!playing) {
      setNativeKeepScreenOn(false);
      return;
    }
    setNativeKeepScreenOn(true);
    let cancelled = false;
    let sentinel: { release?: () => Promise<void> } | null = null;
    const wl =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release?: () => Promise<void> }> } }).wakeLock
        : undefined;
    wl?.request('screen')
      .then((s) => {
        if (cancelled) void s.release?.().catch(() => {});
        else sentinel = s;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      setNativeKeepScreenOn(false);
      void sentinel?.release?.().catch(() => {});
    };
  }, [playing]);

  useEffect(() => {
    return registerBackHandler(() => {
      clearTimers();
      stopNoise();
      onBack();
      return true;
    });
  }, [onBack]);

  // Lightweight offline pink-noise generator while playing
  useEffect(() => {
    if (!playing || !pinkNoiseOn) {
      stopNoise();
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.06) * 0.12;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 680;
      const gain = ctx.createGain();
      gain.gain.value = 0.05;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      noiseCtxRef.current = { ctx, gain };
    } catch {
      // ignore unsupported audio contexts
    }
    return () => stopNoise();
  }, [playing, pinkNoiseOn]);

  // Sleep timer countdown
  useEffect(() => {
    if (!playing || sleepRemainSec <= 0) return;
    const id = window.setInterval(() => {
      setSleepRemainSec((prev) => {
        if (prev <= 1) {
          setPlaying(false);
          setPhase('idle');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [playing, sleepRemainSec > 0]);

  const activeDeck = deck.filter((d) => !masteredIds.has(d.id));
  const safeIdx = activeDeck.length > 0 ? cursor % activeDeck.length : 0;
  const current = activeDeck[safeIdx] ?? null;
  const rate = RATES[rateIdx];
  const pauseSec = PAUSE_DURATIONS[pauseIdx];
  const sleepMin = SLEEP_MINUTES[sleepIdx];

  // MediaSession metadata & Bluetooth headphone controls
  useEffect(() => {
    try {
      if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
      const ms = navigator.mediaSession;
      if (current && typeof MediaMetadata !== 'undefined') {
        ms.metadata = new MediaMetadata({
          title: current.front,
          artist: activeChannel?.title ?? title,
          album: '小岸离线公考电台',
        });
      }
      ms.playbackState = playing ? 'playing' : 'paused';
      ms.setActionHandler('play', () => setPlaying(true));
      ms.setActionHandler('pause', () => setPlaying(false));
      ms.setActionHandler('previoustrack', () => {
        if (activeDeck.length > 0) setCursor((p) => (p - 1 + activeDeck.length) % activeDeck.length);
      });
      ms.setActionHandler('nexttrack', () => {
        if (activeDeck.length > 0) setCursor((p) => (p + 1) % activeDeck.length);
      });
    } catch {
      // ignore unsupported mediaSession
    }
  }, [current?.id, playing, activeChannel?.title, title, activeDeck.length]);

  useEffect(() => {
    clearTimers();
    if (!playing || !current) {
      setPhase('idle');
      return;
    }

    let cancelled = false;
    setPhase('front');
    const firstBeatText = reverseBlind
      ? `${current.tag} · 反向盲听。${[current.back, current.hint].filter(Boolean).join('。')}`
      : `${current.tag}。${current.front}`;
    const secondBeatText = reverseBlind
      ? `${current.front}${current.extra ? `。${current.extra}` : ''}`
      : [current.back, current.extra].filter(Boolean).join('。');

    cancelSpeakRef.current = speakChinese(firstBeatText, {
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
            cancelSpeakRef.current = speakChinese(secondBeatText, {
              rate,
              onDone: () => {
                if (cancelled) return;
                if (singleLoop) {
                  setReplayTick((t) => t + 1);
                  return;
                }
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
  }, [playing, current?.id, safeIdx, rate, pauseSec, looped, singleLoop, reverseBlind, activeDeck.length, replayTick]);

  // Sync Android lockscreen/notification media card + handle lockscreen action commands
  useEffect(() => {
    if (!current) {
      stopNativeAudioNotification();
      return;
    }
    syncNativeAudioNotification(
      Boolean(playing || phase !== 'idle'),
      playing,
      current.front.slice(0, 60),
      `${activeChannel?.title ?? title} · ${safeIdx + 1}/${activeDeck.length}`
    );
  }, [playing, phase, current?.id, current?.front, activeChannel?.title, title, safeIdx, activeDeck.length]);

  useEffect(() => {
    const onAudioCmd = (ev: Event) => {
      const cmd = (ev as CustomEvent<string>).detail;
      if (cmd === 'play') setPlaying(true);
      else if (cmd === 'pause') setPlaying(false);
      else if (cmd === 'toggle') setPlaying((v) => !v);
      else if (cmd === 'prev') {
        if (activeDeck.length > 0) setCursor((p) => (p - 1 + activeDeck.length) % activeDeck.length);
      } else if (cmd === 'next') {
        if (activeDeck.length > 0) setCursor((p) => (p + 1) % activeDeck.length);
      } else if (cmd === 'stop') {
        setPlaying(false);
        setPhase('idle');
        stopNativeAudioNotification();
      }
    };
    window.addEventListener('xiaoan:audio-cmd', onAudioCmd);
    return () => window.removeEventListener('xiaoan:audio-cmd', onAudioCmd);
  }, [activeDeck.length]);

  const replayCurrent = () => {
    if (!current) return;
    triggerHaptic('light');
    clearTimers();
    setPhase('front');
    setReplayTick((t) => t + 1);
    setPlaying(true);
  };

  const togglePlay = () => {
    triggerHaptic('light');
    if (activeDeck.length === 0) return;
    setPlaying((v) => !v);
  };

  const cycleSleepTimer = () => {
    triggerHaptic('light');
    const nextIdx = (sleepIdx + 1) % SLEEP_MINUTES.length;
    setSleepIdx(nextIdx);
    const nextMin = SLEEP_MINUTES[nextIdx];
    setSleepRemainSec(nextMin > 0 ? nextMin * 60 : 0);
  };

  const toggleShuffle = () => {
    triggerHaptic('light');
    const next = !shuffled;
    setShuffled(next);
    if (next) {
      const copy = [...sourceItems];
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      setDeck(copy);
    } else {
      setDeck(sourceItems);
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
    onRateFsrs?.(current.id, true);
    setMasteredIds((prev) => {
      const next = new Set(prev);
      next.add(current.id);
      return next;
    });
  };

  const reviewCurrentLater = () => {
    if (!current) return;
    triggerHaptic('light');
    onRateFsrs?.(current.id, false);
    stepCard(1);
  };

  const sleepLabel =
    sleepMin === 0
      ? '定时关'
      : sleepRemainSec > 0
        ? `定时 ${Math.ceil(sleepRemainSec / 60)}m`
        : `定时 ${sleepMin}m`;

  if (bedtimeMinimal && current) {
    return (
      <div className="bedtime-oled-overlay">
        <div className="bedtime-oled-top">
          <button
            type="button"
            className="bedtime-oled-pill"
            onClick={() => setBedtimeMinimal(false)}
          >
            退出极简
          </button>
          <span className="bedtime-oled-meta tabular">
            {activeChannel ? activeChannel.title : title} · {safeIdx + 1}/{activeDeck.length}
            {sleepRemainSec > 0 ? ` · ${Math.ceil(sleepRemainSec / 60)}m` : ''}
          </span>
        </div>

        <div className="bedtime-oled-stage">
          <div className="bedtime-oled-tag">{current.tag}</div>
          <div className="bedtime-oled-front">{current.front}</div>
          <div className="bedtime-oled-back">{current.back}</div>
        </div>

        <div className="bedtime-oled-controls">
          <button
            type="button"
            className={`bedtime-oled-btn ${singleLoop ? 'active' : ''}`}
            onClick={() => {
              triggerHaptic('light');
              setSingleLoop((v) => !v);
            }}
          >
            <Repeat size={20} />
            <span>{singleLoop ? '单条循环中' : '单条循环'}</span>
          </button>
          <button
            type="button"
            className="bedtime-oled-btn primary"
            onClick={togglePlay}
          >
            {playing ? <Pause size={24} /> : <Play size={24} />}
            <span>{playing ? '暂停' : '播放'}</span>
          </button>
          <button
            type="button"
            className="bedtime-oled-btn"
            onClick={skipCurrentAsMastered}
          >
            <Check size={20} />
            <span>已听懂</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell app-shell--no-tab subject-page">
      <div className="ios-nav-bar subject-nav">
        <button
          type="button"
          className="ios-back-btn"
          onClick={() => {
            clearTimers();
            stopNoise();
            onBack();
          }}
        >
          <ChevronLeft size={20} /> {backLabel}
        </button>
        <span className="subject-nav__title">
          {activeChannel ? activeChannel.title : `${title} · 磨耳朵`}
        </span>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="chip"
            style={{ fontSize: 12, padding: '4px 10px' }}
            onClick={() => {
              triggerHaptic('light');
              setBedtimeMinimal(true);
            }}
          >
            <Moon size={12} /> 睡前极简
          </button>
          <span className="chip tabular" style={{ fontSize: 12, padding: '4px 10px' }}>
            {activeDeck.length > 0 ? `${safeIdx + 1}/${activeDeck.length}` : '0/0'}
          </span>
        </div>
      </div>

      {channels && channels.length > 0 ? (
        <div className="audio-channel-strip" role="tablist" aria-label="离线磨耳朵电台频道">
          {channels.map((ch) => {
            const active = activeChannel?.id === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`chip ${active ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '5px 12px', flexShrink: 0 }}
                onClick={() => {
                  triggerHaptic('light');
                  setChannelId(ch.id);
                  setPlaying(false);
                }}
              >
                <Radio size={12} /> {ch.title}
              </button>
            );
          })}
        </div>
      ) : null}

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
                className={`chip ${sleepMin > 0 ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={cycleSleepTimer}
              >
                <Clock3 size={12} /> {sleepLabel}
              </button>
              <button
                type="button"
                className={`chip ${pinkNoiseOn ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => {
                  triggerHaptic('light');
                  setPinkNoiseOn((v) => !v);
                }}
              >
                <Wind size={12} /> {pinkNoiseOn ? '白噪伴读开' : '白噪伴读'}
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
                className={`chip ${looped && !singleLoop ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => {
                  setSingleLoop(false);
                  setLooped((v) => !v);
                }}
              >
                {looped && !singleLoop ? '列表循环' : '单轮停'}
              </button>
              <button
                type="button"
                className={`chip ${singleLoop ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => {
                  triggerHaptic('light');
                  setSingleLoop((v) => !v);
                }}
              >
                <Repeat size={12} /> {singleLoop ? '单条循环开' : '单条循环'}
              </button>
              <button
                type="button"
                className={`chip ${reverseBlind ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => {
                  triggerHaptic('light');
                  setReverseBlind((v) => !v);
                }}
              >
                {reverseBlind ? '反向盲听开' : '反向盲听'}
              </button>
              <button
                type="button"
                className="chip"
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={replayCurrent}
              >
                <RotateCcw size={12} /> 重听本条
              </button>
              <button
                type="button"
                className="chip"
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={reviewCurrentLater}
              >
                再巩固 ↻
              </button>
              <button
                type="button"
                className="chip"
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={skipCurrentAsMastered}
              >
                已熟跳过 ✓
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="card" style={{ padding: 20, borderRadius: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 16, fontWeight: 700 }}>
            {activeChannel ? `${activeChannel.title} 暂无条目或已全部跳过` : '本轮语音卡片已全部跳过'}
          </div>
          {masteredIds.size > 0 ? (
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
          ) : null}
        </div>
      )}
    </div>
  );
};
