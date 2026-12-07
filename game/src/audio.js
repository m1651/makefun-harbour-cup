// Harbour Cup — all sound is synthesized with WebAudio: no audio files ship.
// Whistle, boot thump, crowd cheer, click and the goal horn are built here.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.cheerNoise = null;
  }

  // The context is created on the first user gesture; headless runs never get one.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      // One shared noise buffer for the crowd cheer.
      const len = this.ctx.sampleRate * 1.2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.cheerNoise = buf;
      return true;
    } catch {
      return false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  // A short oscillator blip with an exponential decay envelope.
  blip(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch { /* audio is decoration; never break the game */ }
  }

  // Menu click and UI tick.
  click() {
    this.blip(880, 0.06, 'square', 0.12, 660);
  }

  // Boot meeting ball: low thump, louder with shot power.
  thump(power) {
    const v = 0.25 + Math.min(0.5, (power || 300) / 1200);
    this.blip(150, 0.12, 'sine', v, 55);
  }

  // Ball bouncing off the turf or the woodwork.
  bounce() {
    this.blip(220, 0.05, 'triangle', 0.1, 140);
  }

  // Referee whistle: one long blast, or two short blasts for full time.
  whistle(blasts) {
    if (!this.ctx || this.muted) return;
    const count = blasts || 1;
    for (let i = 0; i < count; i++) {
      setTimeout(() => this.blip(2350, 0.55, 'square', 0.16), i * 650);
    }
  }

  // Crowd roar: filtered noise swelling up and fading over ~1.8 seconds.
  cheer() {
    if (!this.ctx || this.muted || !this.cheerNoise) return;
    try {
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.cheerNoise;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.5, t + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
      src.connect(filter).connect(gain).connect(this.master);
      src.start(t);
      src.stop(t + 1.9);
    } catch { /* decoration only */ }
  }

  // Goal horn: three rising notes over the cheer.
  goalHorn() {
    this.blip(392, 0.22, 'sawtooth', 0.14);
    setTimeout(() => this.blip(523, 0.22, 'sawtooth', 0.14), 180);
    setTimeout(() => this.blip(659, 0.4, 'sawtooth', 0.16), 360);
  }
}
