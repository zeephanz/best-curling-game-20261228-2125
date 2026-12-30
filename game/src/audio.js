// All sound is synthesized with WebAudio: stone rumble, clacks, brush swish, crowd.
export class SoundBank {
  constructor() { this.ctx = null; this.muted = false; this.rumbleGain = null; }
  ensure() {
    if (this.ctx || this.muted) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; data[i] = last * 3.2; }
      this.noiseBuf = buf;
      const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const filt = this.ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
      this.rumbleGain = this.ctx.createGain(); this.rumbleGain.gain.value = 0;
      src.connect(filt).connect(this.rumbleGain).connect(this.ctx.destination);
      src.start();
    } catch { this.ctx = null; }
  }
  setRumble(level) {
    if (this.rumbleGain && this.ctx) this.rumbleGain.gain.setTargetAtTime(this.muted ? 0 : level * 0.16, this.ctx.currentTime, 0.08);
  }
  tone(freq, dur = 0.16, type = 'sine', gain = 0.12, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  noiseBurst(dur = 0.1, freq = 1800, gain = 0.2, type = 'bandpass') {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime, src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.9 + Math.random() * 0.3;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.ctx.destination); src.start(t); src.stop(t + dur + 0.02);
  }
  clack(power) { this.noiseBurst(0.09, 2400, Math.min(0.4, 0.06 + power / 700)); this.tone(190, 0.07, 'triangle', 0.08); }
  sweepTick() { this.noiseBurst(0.07, 3200, 0.05, 'highpass'); }
  deliver() { this.tone(320, 0.18, 'sine', 0.08, 520); }
  score(points) { [523, 659, 784, 1046].slice(0, 2 + points).forEach((f, i) => setTimeout(() => this.tone(f, 0.32, 'triangle', 0.12), i * 110)); this.cheer(); }
  cheer() { this.noiseBurst(1.1, 900, 0.1); }
  click() { this.tone(700, 0.05, 'square', 0.04); }
  toggleMute() { this.muted = !this.muted; this.setRumble(0); return this.muted; }
}
