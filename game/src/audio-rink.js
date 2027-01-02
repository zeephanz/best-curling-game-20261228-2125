// Synthesized rink sound: stone rumble, granite clack, brush swish,
// crowd murmur and score chime. No audio files, all WebAudio.

export class RinkAudio {
  constructor() {
    this.context = null;
    this.muted = false;
    this.rumbleGain = null;
    this.rumbleFilter = null;
  }

  ensureStarted() {
    if (this.context || typeof window === "undefined") return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    const ctx = this.context;
    // Looping filtered noise is the stone-on-pebbled-ice rumble.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    this.rumbleFilter = ctx.createBiquadFilter();
    this.rumbleFilter.type = "lowpass";
    this.rumbleFilter.frequency.value = 420;
    this.rumbleGain = ctx.createGain();
    this.rumbleGain.gain.value = 0;
    source.connect(this.rumbleFilter).connect(this.rumbleGain).connect(ctx.destination);
    source.start();
  }

  setRumble(speed, sweeping) {
    if (!this.context || !this.rumbleGain) return;
    const level = this.muted ? 0 : Math.min(0.16, speed / 2400) * (sweeping ? 1.35 : 1);
    this.rumbleGain.gain.setTargetAtTime(level, this.context.currentTime, 0.08);
    this.rumbleFilter.frequency.setTargetAtTime(320 + speed * 1.6, this.context.currentTime, 0.1);
  }

  clack(power) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1900 + Math.min(900, power * 4), ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(620, ctx.currentTime + 0.07);
    gain.gain.setValueAtTime(Math.min(0.32, 0.06 + power / 700), ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.13);
  }

  swish() {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.18, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 2600;
    const gain = ctx.createGain();
    gain.gain.value = 0.05;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }

  chime(good) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const notes = good ? [523.25, 659.25, 783.99] : [392, 329.63];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.13;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) this.setRumble(0, false);
    return this.muted;
  }
}
