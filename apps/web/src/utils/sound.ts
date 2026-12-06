type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

let sharedCtx: AudioContext | null = null;

function withAudioCtx(fn: (ctx: AudioContext) => void) {
  try {
    const AudioCtx = window.AudioContext || (window as WebkitWindow).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedCtx || sharedCtx.state === 'closed') {
      sharedCtx = new AudioCtx();
    }
    const ctx = sharedCtx;
    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => fn(ctx))
        .catch(() => {});
    } else {
      fn(ctx);
    }
  } catch {
    // ignore unsupported environments
  }
}

let keyNoiseBuffer: AudioBuffer | null = null;

function getKeyNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (keyNoiseBuffer && keyNoiseBuffer.sampleRate === ctx.sampleRate) {
    return keyNoiseBuffer;
  }
  const len = Math.max(1, Math.floor(ctx.sampleRate * 0.018));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const env = Math.exp(-i / (len * 0.24));
    data[i] = (Math.random() * 2 - 1) * env;
  }
  keyNoiseBuffer = buf;
  return buf;
}

/** Crisp tactile mechanical/iOS "哒" keypad click sound (zero-latency typing feel) */
export function playKeyTapSound(
  enabled: boolean,
  kind: 'digit' | 'delete' | 'confirm' = 'digit'
) {
  if (!enabled) return;
  withAudioCtx((ctx) => {
    const now = ctx.currentTime;
    // Tiny organic pitch variance (±3%) so rapid "哒哒哒" typing feels natural & alive
    const jitter = 0.97 + Math.random() * 0.06;

    // 1) Crisp filtered click transient
    const noise = ctx.createBufferSource();
    noise.buffer = getKeyNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      (kind === 'delete' ? 1200 : kind === 'confirm' ? 2100 : 1750) * jitter,
      now
    );
    filter.Q.setValueAtTime(2.2, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(kind === 'confirm' ? 0.2 : 0.15, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.018);

    // 2) Short warm mechanical "tok" body
    const body = ctx.createOscillator();
    const bGain = ctx.createGain();
    body.type = 'triangle';
    const startFreq = (kind === 'delete' ? 360 : kind === 'confirm' ? 620 : 490) * jitter;
    body.frequency.setValueAtTime(startFreq, now);
    body.frequency.exponentialRampToValueAtTime(startFreq * 0.48, now + 0.024);
    bGain.gain.setValueAtTime(0.001, now);
    bGain.gain.linearRampToValueAtTime(kind === 'confirm' ? 0.16 : 0.12, now + 0.002);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
    body.connect(bGain);
    bGain.connect(ctx.destination);
    body.start(now);
    body.stop(now + 0.028);
  });
}

/** Crisp, bright two-note ascending chime (rises gently with streak!) for correct answer */
export function playCorrectSound(enabled: boolean, streak = 1) {
  if (!enabled) return;
  withAudioCtx((ctx) => {
    const now = ctx.currentTime;
    const stepMul = Math.pow(1.045, Math.min(6, Math.max(0, streak - 1)));
    const notes = [
      { freq: 880 * stepMul, start: 0, dur: 0.11, vol: 0.19 },
      { freq: 1318.5 * stepMul, start: 0.065, dur: 0.22, vol: 0.23 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.linearRampToValueAtTime(n.vol, now + n.start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
  });
}

/** Unmistakable warm punchy double-thud "噔-噔" for wrong answer */
export function playWrongSound(enabled: boolean) {
  if (!enabled) return;
  withAudioCtx((ctx) => {
    const now = ctx.currentTime;
    const pulses = [
      { f0: 275, f1: 205, start: 0, dur: 0.115, vol: 0.26 },
      { f0: 215, f1: 145, start: 0.125, dur: 0.18, vol: 0.28 },
    ];
    for (const p of pulses) {
      // Main woody triangle tone
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(p.f0, now + p.start);
      osc.frequency.exponentialRampToValueAtTime(p.f1, now + p.start + p.dur);
      gain.gain.setValueAtTime(0.001, now + p.start);
      gain.gain.linearRampToValueAtTime(p.vol, now + p.start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + p.start + p.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + p.start);
      osc.stop(now + p.start + p.dur + 0.025);

      // Subtle low sine thump so phone speakers feel the "噔-噔" punch clearly
      const sub = ctx.createOscillator();
      const sGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(p.f0 * 0.52, now + p.start);
      sub.frequency.exponentialRampToValueAtTime(p.f1 * 0.52, now + p.start + p.dur);
      sGain.gain.setValueAtTime(0.001, now + p.start);
      sGain.gain.linearRampToValueAtTime(p.vol * 0.55, now + p.start + 0.01);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + p.start + p.dur);
      sub.connect(sGain);
      sGain.connect(ctx.destination);
      sub.start(now + p.start);
      sub.stop(now + p.start + p.dur + 0.025);
    }
  });
}

export function playStageChime(enabled: boolean) {
  if (!enabled) return;
  withAudioCtx((ctx) => {
    const notes = [587.33, 880, 1174.66];
    notes.forEach((freq, idx) => {
      const start = ctx.currentTime + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.16, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  });
}

/** Crisp, pitch-rising crystalline pop for Schulte / cognitive grid tile shatter */
export function playTilePopSound(enabled: boolean, comboStep = 0) {
  if (!enabled) return;
  withAudioCtx((ctx) => {
    const now = ctx.currentTime;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
    const baseFreq = pentatonic[comboStep % pentatonic.length];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * 0.92, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, now + 0.055);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  });
}

/** Triumphant 4-note celebratory fanfare when beating a personal best record */
export function playRecordBreakSound(enabled: boolean) {
  if (!enabled) return;
  withAudioCtx((ctx) => {
    const notes = [
      { freq: 523.25, start: 0, dur: 0.14, vol: 0.18 },
      { freq: 659.25, start: 0.09, dur: 0.14, vol: 0.19 },
      { freq: 783.99, start: 0.18, dur: 0.16, vol: 0.2 },
      { freq: 1046.5, start: 0.28, dur: 0.45, vol: 0.24 },
    ];
    for (const n of notes) {
      const start = ctx.currentTime + n.start;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(n.vol, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + n.dur + 0.03);
    }
  });
}

/** Swift slash + sparkle chime for Baicizhan-style '斩!' mastery action */
export function playSlashSound(enabled: boolean) {
  if (!enabled) return;
  withAudioCtx((ctx) => {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    const chime = ctx.createOscillator();
    const cGain = ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(1174.66, now + 0.05);
    cGain.gain.setValueAtTime(0.001, now + 0.05);
    cGain.gain.linearRampToValueAtTime(0.2, now + 0.065);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    chime.connect(cGain);
    cGain.connect(ctx.destination);
    chime.start(now + 0.05);
    chime.stop(now + 0.3);
  });
}

export type AmbientProfile =
  | 'off'
  | 'rain'
  | 'library'
  | 'tick'
  | 'forest'
  | 'ocean'
  | 'cafe'
  | 'stream';

export class AmbientController {
  private ctx: AudioContext | null = null;
  private src: AudioBufferSourceNode | null = null;
  private lfo: OscillatorNode | null = null;
  private tickTimer: number | null = null;

  stop() {
    if (this.tickTimer !== null) {
      window.clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.lfo) {
      try {
        this.lfo.stop();
      } catch {
        // ignore
      }
      this.lfo = null;
    }
    if (this.src) {
      try {
        this.src.stop();
      } catch {
        // ignore
      }
      this.src = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  start(profile: AmbientProfile) {
    this.stop();
    if (profile === 'off') return;
    try {
      const AudioCtx = window.AudioContext || (window as WebkitWindow).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      if (profile === 'tick') {
        this.tickTimer = window.setInterval(() => {
          if (!this.ctx) return;
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(920, now);
          gain.gain.setValueAtTime(0.04, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.03);
        }, 1000);
        return;
      }

      const bufferSize = ctx.sampleRate * 4;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = buffer.getChannelData(0);
      if (profile === 'rain' || profile === 'forest' || profile === 'stream') {
        let b0 = 0, b1 = 0, b2 = 0;
        const amp = profile === 'stream' ? 0.068 : profile === 'forest' ? 0.048 : 0.055;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.963 * b1 + white * 0.2965164;
          b2 = 0.57 * b2 + white * 1.0526913;
          output[i] = (b0 + b1 + b2 + white * 0.1848) * amp;
        }
      } else {
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          output[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = output[i];
          output[i] *= profile === 'ocean' ? 0.26 : profile === 'cafe' ? 0.24 : 0.22;
        }
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      if (profile === 'forest') {
        filter.type = 'bandpass';
        filter.frequency.value = 640;
        filter.Q.value = 0.9;
      } else if (profile === 'stream') {
        filter.type = 'bandpass';
        filter.frequency.value = 1280;
        filter.Q.value = 0.7;
      } else if (profile === 'cafe') {
        filter.type = 'lowpass';
        filter.frequency.value = 520;
      } else {
        filter.type = 'lowpass';
        filter.frequency.value = 3200;
      }

      const gain = ctx.createGain();
      gain.gain.value = 0.24;

      if (profile === 'ocean' || profile === 'forest') {
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = profile === 'ocean' ? 0.14 : 0.22;
        lfoGain.gain.value = profile === 'ocean' ? 0.11 : 0.07;
        lfo.connect(lfoGain);
        lfoGain.connect(gain.gain);
        lfo.start();
        this.lfo = lfo;
      }

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      this.src = src;
    } catch {
      this.stop();
    }
  }
}
