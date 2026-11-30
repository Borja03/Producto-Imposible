// 2000s Teletienda Web Audio Engine: Infomercial SFX + Upbeat Background Synth Loop

const NOTE = {
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  B5: 987.77,
  C6: 1046.5,
  E6: 1318.51,
  G6: 1567.98,
} as const;

// 32-step (2-bar x 2) 16th-note / 8th-note upbeat 2000s TV shopping groove (124 BPM, 8th-note steps = 64 steps = 8 bars)
const STEP_MS = 121; // ~124 BPM eighth-note pulse (242ms quarter)

const BASS_SEQ: Array<number | null> = [
  // Bar 1-2: C major bounce
  NOTE.C3, null, NOTE.C4, NOTE.G3, NOTE.C3, null, NOTE.E3, NOTE.G3,
  NOTE.C3, null, NOTE.C4, NOTE.G3, NOTE.E3, null, NOTE.G3, null,
  // Bar 3-4: F major bounce
  NOTE.F3, null, NOTE.F4, NOTE.C4, NOTE.F3, null, NOTE.A3, NOTE.C4,
  NOTE.F3, null, NOTE.F4, NOTE.C4, NOTE.A3, null, NOTE.C4, null,
  // Bar 5-6: Am7 -> Dm7 groove
  NOTE.A3, null, NOTE.E4, NOTE.G3, NOTE.A3, null, NOTE.C4, NOTE.E4,
  NOTE.D3, null, NOTE.A3, NOTE.F3, NOTE.D3, null, NOTE.F3, NOTE.A3,
  // Bar 7-8: G7 -> C turnaround
  NOTE.G3, null, NOTE.D4, NOTE.B3, NOTE.G3, null, NOTE.B3, NOTE.D4,
  NOTE.G3, NOTE.A3, NOTE.B3, null, NOTE.G3, null, NOTE.G3, null,
];

const LEAD_SEQ: Array<number | null> = [
  // Catchy daytime-TV infomercial synth-brass hook
  NOTE.E5, null, NOTE.G5, null, NOTE.A5, null, NOTE.G5, null,
  NOTE.E5, NOTE.D5, NOTE.C5, null, NOTE.D5, null, NOTE.E5, null,

  NOTE.F5, null, NOTE.A5, null, NOTE.C6, null, NOTE.A5, null,
  NOTE.G5, null, NOTE.F5, null, NOTE.E5, null, null, null,

  NOTE.C5, null, NOTE.E5, null, NOTE.A5, null, NOTE.G5, null,
  NOTE.F5, null, NOTE.E5, null, NOTE.D5, null, NOTE.F5, null,

  NOTE.D5, null, NOTE.G5, null, NOTE.B5, null, NOTE.A5, null,
  NOTE.G5, null, NOTE.F5, null, NOTE.E5, null, NOTE.D5, null,
];

const CHORD_VOICINGS: Array<{ step: number; notes: number[]; dur: number }> = [
  { step: 0, notes: [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.B4], dur: 0.22 },
  { step: 3, notes: [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.B4], dur: 0.14 },
  { step: 8, notes: [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.B4], dur: 0.2 },
  { step: 11, notes: [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.B4], dur: 0.14 },

  { step: 16, notes: [NOTE.F4, NOTE.A4, NOTE.C5, NOTE.E5], dur: 0.22 },
  { step: 19, notes: [NOTE.F4, NOTE.A4, NOTE.C5, NOTE.E5], dur: 0.14 },
  { step: 24, notes: [NOTE.F4, NOTE.A4, NOTE.C5, NOTE.E5], dur: 0.2 },
  { step: 27, notes: [NOTE.F4, NOTE.A4, NOTE.C5, NOTE.E5], dur: 0.14 },

  { step: 32, notes: [NOTE.A3, NOTE.C4, NOTE.E4, NOTE.G4], dur: 0.22 },
  { step: 35, notes: [NOTE.A3, NOTE.C4, NOTE.E4, NOTE.G4], dur: 0.14 },
  { step: 40, notes: [NOTE.D4, NOTE.F4, NOTE.A4, NOTE.C5], dur: 0.22 },
  { step: 43, notes: [NOTE.D4, NOTE.F4, NOTE.A4, NOTE.C5], dur: 0.14 },

  { step: 48, notes: [NOTE.G3, NOTE.B3, NOTE.D4, NOTE.F4], dur: 0.22 },
  { step: 51, notes: [NOTE.G3, NOTE.B3, NOTE.D4, NOTE.F4], dur: 0.14 },
  { step: 56, notes: [NOTE.G3, NOTE.B3, NOTE.D4, NOTE.F4], dur: 0.18 },
  { step: 60, notes: [NOTE.G4, NOTE.B4, NOTE.D5], dur: 0.14 },
];

class SoundEffects {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private musicMuted = false;
  private musicTimer: number | null = null;
  private stepIndex = 0;
  private unlocked = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('pi_muted') === '1';
      this.musicMuted = localStorage.getItem('pi_music_muted') === '1';
    } catch {
      this.muted = false;
      this.musicMuted = false;
    }

    if (typeof window !== 'undefined') {
      const unlock = () => {
        this.unlocked = true;
        const ctx = this.ensureContext();
        if (ctx && !this.muted && !this.musicMuted) {
          this.startMusicLoop();
        }
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.stopMusicLoop();
        } else if (this.unlocked && !this.muted && !this.musicMuted) {
          this.startMusicLoop();
        }
      });
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    try {
      localStorage.setItem('pi_muted', next ? '1' : '0');
    } catch {
      // Ignore
    }

    if (next) {
      this.stopMusicLoop();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
      }
    } else {
      const ctx = this.ensureContext();
      if (ctx && this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0.85, ctx.currentTime, 0.03);
      }
      if (!this.musicMuted) {
        this.unlocked = true;
        this.startMusicLoop();
      }
    }
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public setMusicMuted(next: boolean): void {
    this.musicMuted = next;
    try {
      localStorage.setItem('pi_music_muted', next ? '1' : '0');
    } catch {
      // Ignore
    }

    if (next) {
      this.stopMusicLoop();
    } else if (!this.muted) {
      this.unlocked = true;
      this.ensureContext();
      this.startMusicLoop();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.005;
      comp.release.value = 0.15;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.14;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.9;

      this.musicGain.connect(comp);
      this.sfxGain.connect(comp);
      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Shared white-noise buffer for percussive hi-hats & TV whooshes
      const bufferSize = this.ctx.sampleRate * 0.5;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private getSfxDest(): { ctx: AudioContext; dest: AudioNode } | null {
    if (this.muted) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return null;
    if (!this.unlocked) {
      this.unlocked = true;
      if (!this.musicMuted) {
        this.startMusicLoop();
      }
    }
    return { ctx, dest: this.sfxGain };
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.09,
    delay = 0,
    slideToFreq?: number
  ): void {
    const s = this.getSfxDest();
    if (!s) return;
    const { ctx, dest } = s;
    const now = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private noiseWhoosh(duration = 0.25, delay = 0): void {
    const s = this.getSfxDest();
    if (!s || !this.noiseBuffer) return;
    const { ctx, dest } = s;
    const now = ctx.currentTime + delay;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(2800, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + duration * 0.45);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  // Snappy 2000s TV remote / cash-button pop
  public playClick(): void {
    this.tone(680, 0.055, 'triangle', 0.08, 0, 960);
    this.tone(1120, 0.04, 'sine', 0.04, 0.02);
  }

  // Classic Teletienda swoosh + bright infomercial brass stab + sparkle
  public playPhaseChange(): void {
    this.noiseWhoosh(0.22, 0);
    this.tone(NOTE.C5, 0.14, 'sawtooth', 0.055, 0.04);
    this.tone(NOTE.E5, 0.14, 'triangle', 0.08, 0.06);
    this.tone(NOTE.G5, 0.16, 'triangle', 0.085, 0.1);
    this.tone(NOTE.C6, 0.28, 'sine', 0.1, 0.15);
    this.tone(NOTE.E6, 0.22, 'sine', 0.05, 0.2);
  }

  // Classic "LLAME YA!" Cha-Ching cash register bell
  public playCash(): void {
    this.tone(987.77, 0.08, 'square', 0.05, 0);
    this.tone(1318.51, 0.12, 'triangle', 0.08, 0.045);
    this.tone(1567.98, 0.34, 'sine', 0.11, 0.09);
    this.tone(3135.96, 0.28, 'sine', 0.045, 0.1);
  }

  // Urgent countdown offer beep
  public playTick(): void {
    this.tone(880, 0.06, 'square', 0.045, 0, 740);
  }

  // Grand Finale / Round Winner 2000s TV Game Show Brass Fanfare
  public playFanfare(): void {
    const notes = [
      { f: NOTE.C5, d: 0.13, t: 0 },
      { f: NOTE.E5, d: 0.13, t: 0.1 },
      { f: NOTE.G5, d: 0.13, t: 0.2 },
      { f: NOTE.C6, d: 0.42, t: 0.3 },
    ];
    for (const n of notes) {
      this.tone(n.f, n.d, 'sawtooth', 0.05, n.t);
      this.tone(n.f, n.d, 'triangle', 0.09, n.t);
    }
    this.tone(NOTE.E5, 0.4, 'triangle', 0.06, 0.3);
    this.tone(NOTE.G5, 0.4, 'triangle', 0.06, 0.3);
    this.tone(NOTE.E6, 0.35, 'sine', 0.06, 0.44);
    this.tone(NOTE.G6, 0.4, 'sine', 0.05, 0.52);
  }

  // =========================================================
  // Background 2000s Teletienda Synth-Funk / Lounge Loop
  // =========================================================

  private startMusicLoop(): void {
    if (this.musicTimer !== null || this.muted || this.musicMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.musicTimer = window.setInterval(() => {
      this.tickMusicStep();
    }, STEP_MS);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private tickMusicStep(): void {
    if (this.muted || this.musicMuted || !this.ctx || !this.musicGain) return;
    if (this.ctx.state !== 'running') return;

    const step = this.stepIndex % 64;
    this.stepIndex = (this.stepIndex + 1) % 64;
    const now = this.ctx.currentTime + 0.02;

    // 1. Slap / Synth Bass
    const bassFreq = BASS_SEQ[step];
    if (bassFreq) {
      this.playMusicNote(bassFreq, 0.18, 'triangle', 0.42, now, 850);
    }

    // 2. Electric-piano / DX7 chord stabs
    for (const c of CHORD_VOICINGS) {
      if (c.step === step) {
        for (const n of c.notes) {
          this.playMusicNote(n, c.dur, 'sine', 0.13, now);
        }
      }
    }

    // 3. Cheesy 2000s TV shopping brass/synth melody
    const leadFreq = LEAD_SEQ[step];
    if (leadFreq) {
      this.playMusicNote(leadFreq, 0.16, 'sawtooth', 0.11, now, 2200);
      this.playMusicNote(leadFreq, 0.16, 'triangle', 0.14, now);
    }

    // 4. Light TV-show percussion
    if (step % 4 === 0) {
      // Soft kick
      this.playKick(now);
    }
    if (step % 4 === 2) {
      // Crisp light snare/clap
      this.playHat(now, 0.06, 0.16, 1800);
    } else if (step % 2 === 1) {
      // Off-beat hi-hat
      this.playHat(now, 0.035, 0.07, 6200);
    }
  }

  private playMusicNote(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    when: number,
    lowpassHz?: number
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);

    gain.gain.setValueAtTime(0.0005, when);
    gain.gain.exponentialRampToValueAtTime(vol, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0005, when + dur);

    if (lowpassHz) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(lowpassHz, when);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    gain.connect(this.musicGain);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  private playKick(when: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, when);
    osc.frequency.exponentialRampToValueAtTime(44, when + 0.09);

    gain.gain.setValueAtTime(0.45, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.11);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(when);
    osc.stop(when + 0.12);
  }

  private playHat(when: number, dur: number, vol: number, highpassHz: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(highpassHz, when);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start(when);
    src.stop(when + dur + 0.01);
  }
}

export const sfx = new SoundEffects();
