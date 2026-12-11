import { speakNativeText, stopNativeSpeech } from './nativeBridge';

/**
 * 零依赖中文语音朗读（随身磨耳朵引擎）：
 * 优先调用 Android 原生 TextToSpeech 桥接（无中文包即刻降级） -> Web Speech API (zh-CN) -> 静默时长计时器兜底。
 */
export interface SpeakOptions {
  rate?: number;
  onDone?: () => void;
}

let activeTimer: number | null = null;
let activeToken = 0;

function clearCallbacks(): void {
  if (typeof window === 'undefined') return;
  if (window.__xiaoanTtsDone) delete window.__xiaoanTtsDone;
  if (window.__xiaoanTtsFallback) delete window.__xiaoanTtsFallback;
}

export function stopSpeech(): void {
  activeToken += 1;
  if (activeTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(activeTimer);
    activeTimer = null;
  }
  clearCallbacks();
  stopNativeSpeech();
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore speechSynthesis errors in restricted webviews
  }
}

function speakWithWebOrTimer(clean: string, rate: number, token: number, fallbackMs: number, finish: () => void): void {
  if (token !== activeToken || typeof window === 'undefined') return;
  try {
    if ('speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') {
      const synth = window.speechSynthesis;
      const voices = typeof synth.getVoices === 'function' ? synth.getVoices() : [];
      const utt = new SpeechSynthesisUtterance(clean);
      utt.lang = 'zh-CN';
      utt.rate = Math.max(0.7, Math.min(2.0, rate));
      const zhVoice =
        voices.find((v) => /zh[-_]?CN/i.test(v.lang)) ??
        voices.find((v) => /zh|cmn/i.test(v.lang));
      if (zhVoice) utt.voice = zhVoice;

      let settled = false;
      const doneOnce = () => {
        if (settled || token !== activeToken) return;
        settled = true;
        if (activeTimer !== null) {
          window.clearTimeout(activeTimer);
          activeTimer = null;
        }
        finish();
      };
      utt.onend = doneOnce;
      utt.onerror = doneOnce;
      activeTimer = window.setTimeout(doneOnce, fallbackMs + 2500);
      synth.speak(utt);
      return;
    }
  } catch {
    // fall through to silent timer
  }
  activeTimer = window.setTimeout(finish, fallbackMs);
}

export function speakChinese(text: string, opts: SpeakOptions = {}): () => void {
  stopSpeech();
  const token = activeToken;
  const rate = typeof opts.rate === 'number' && Number.isFinite(opts.rate) ? opts.rate : 1.0;
  const clean = String(text || '').trim();
  const finish = () => {
    if (token !== activeToken) return;
    opts.onDone?.();
  };

  if (!clean || typeof window === 'undefined') {
    activeTimer = typeof window !== 'undefined' ? window.setTimeout(finish, 300) : null;
    return () => {
      if (token === activeToken) stopSpeech();
    };
  }

  const fallbackMs = Math.max(1200, Math.min(7000, Math.round((clean.length * 165) / Math.max(0.75, rate))));

  // 1. Prefer Android Capacitor Native TextToSpeech bridge; instant fallback if ROM lacks Chinese TTS
  try {
    let nativeSettled = false;
    const clearNativeTimer = () => {
      if (activeTimer !== null) {
        window.clearTimeout(activeTimer);
        activeTimer = null;
      }
      clearCallbacks();
    };
    const nativeDone = () => {
      if (nativeSettled || token !== activeToken) return;
      nativeSettled = true;
      clearNativeTimer();
      finish();
    };
    const nativeFallback = () => {
      if (nativeSettled || token !== activeToken) return;
      nativeSettled = true;
      clearNativeTimer();
      speakWithWebOrTimer(clean, rate, token, fallbackMs, finish);
    };
    window.__xiaoanTtsDone = nativeDone;
    window.__xiaoanTtsFallback = nativeFallback;
    if (speakNativeText(clean, Math.max(0.7, Math.min(2.0, rate)))) {
      activeTimer = window.setTimeout(nativeDone, fallbackMs + 4500);
      return () => {
        if (token === activeToken) stopSpeech();
      };
    }
    clearCallbacks();
  } catch {
    clearCallbacks();
  }

  // 2. Web SpeechSynthesis API or silent timer fallback
  speakWithWebOrTimer(clean, rate, token, fallbackMs, finish);
  return () => {
    if (token === activeToken) stopSpeech();
  };
}
