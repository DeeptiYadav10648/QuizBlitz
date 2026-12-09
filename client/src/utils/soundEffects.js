class SoundEngine {
  constructor() {
    this.muted = localStorage.getItem('qb_muted') === 'true';
    this.ctx = null;
  }

  isMuted() {
    return this.muted;
  }

  setMuted(next) {
    this.muted = Boolean(next);
    localStorage.setItem('qb_muted', String(this.muted));
    return this.muted;
  }

  ensureContext() {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, duration = 0.12, type = 'sine', gainValue = 0.08, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  tick() {
    this.tone(720, 0.05, 'triangle', 0.04);
  }

  lockIn() {
    this.tone(520, 0.08, 'sine', 0.08);
    this.tone(780, 0.1, 'sine', 0.08, 0.06);
  }

  reveal() {
    this.tone(440, 0.1, 'triangle', 0.07);
    this.tone(554.37, 0.1, 'triangle', 0.07, 0.08);
    this.tone(659.25, 0.16, 'triangle', 0.08, 0.16);
  }

  podium() {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      this.tone(freq, 0.22, 'triangle', 0.09, idx * 0.11);
    });
  }
}

export const soundEffects = new SoundEngine();
