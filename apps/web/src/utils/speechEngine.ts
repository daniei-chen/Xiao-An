import { speakNativeText, stopNativeSpeech } from './nativeBridge';

/**
 * 零依赖中文语音朗读（随身磨耳朵引擎）：
 * 优先调用 Android 原生 TextToSpeech 桥接 -> Web Speech API (zh-CN) -> 静默时长计时器兜底。
 */
export interface SpeakOptions {
  rate?: number;
  onDone?: () => void;
}

let activeTimer: number | null = null;
let activeToken = 0;

export function stopSpeech(): void {
  activeToken += 1;
  if (activeTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(activeTimer);
    activeTimer = null;
  }
  if (typeof window !== 'undefined' && window.__xiaoanTtsDone) {
    delete window.__xiaoanTtsDone;
  }
  stopNativeSpeech();
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore speechSynthesis errors in restricted webviews
  }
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

  // Fallback estimated reading duration (ms) when browser/headless lacks TTS engine
  const fallbackMs = Math.max(1200, Math.min(7000, Math.round((clean.length * 165) / Math.max(0.75, rate))));

  // 1. Prefer Android Capacitor Native TextToSpeech bridge (survives screen-off / webview restrictions)
  try {
    let nativeSettled = false;
    const nativeDone = () => {
      if (nativeSettled || token !== activeToken) return;
      nativeSettled = true;
      if (activeTimer !== null) {
        window.clearTimeout(activeTimer);
        activeTimer = null;
      }
      if (window.__xiaoanTtsDone) delete window.__xiaoanTtsDone;
      finish();
    };
    window.__xiaoanTtsDone = nativeDone;
    if (speakNativeText(clean, Math.max(0.7, Math.min(2.0, rate)))) {
      activeTimer = window.setTimeout(nativeDone, fallbackMs + 4500);
      return () => {
        if (token === activeToken) stopSpeech();
      };
    }
    if (window.__xiaoanTtsDone) delete window.__xiaoanTtsDone;
  } catch {
    // ignore native TTS bridge failure
  }

  // 2. Web SpeechSynthesis API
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

      // Guard against engines that stay silent and never fire onend
      activeTimer = window.setTimeout(doneOnce, fallbackMs + 2500);
      synth.speak(utt);
      return () => {
        if (token === activeToken) stopSpeech();
      };
    }
  } catch {
    // fall through to silent timer fallback
  }

  activeTimer = window.setTimeout(finish, fallbackMs);
  return () => {
    if (token === activeToken) stopSpeech();
  };
}
