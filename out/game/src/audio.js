// EMBER CIRCUIT — all sound is synthesized with WebAudio: an engine hum
// that follows speed, a filtered-noise skid, countdown beeps and a finish
// arpeggio. No audio files, no network. Starts on the first user gesture.

export function makeAudio() {
  const api = {
    ctx: null,
    muted: false,
    engineOsc: null,
    engineGain: null,
    skidGain: null,
    skidSrc: null,
    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      // Engine: two detuned saws through a lowpass, gain follows throttle.
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.value = 83;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      this.engineOsc.connect(filter);
      osc2.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
      osc2.start();
      this.engineOsc2 = osc2;
      // Skid: looped noise through a bandpass.
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      this.skidSrc = this.ctx.createBufferSource();
      this.skidSrc.buffer = buf;
      this.skidSrc.loop = true;
      const band = this.ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 950;
      band.Q.value = 0.8;
      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;
      this.skidSrc.connect(band);
      band.connect(this.skidGain);
      this.skidGain.connect(this.ctx.destination);
      this.skidSrc.start();
    },
    engine(speed01, throttle) {
      if (!this.ctx || this.muted) return;
      const f = 52 + speed01 * 165 + throttle * 22;
      this.engineOsc.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.06);
      this.engineOsc2.frequency.setTargetAtTime(f * 1.494, this.ctx.currentTime, 0.06);
      this.engineGain.gain.setTargetAtTime(0.05 + speed01 * 0.05 + throttle * 0.02, this.ctx.currentTime, 0.08);
    },
    skid(amount) {
      if (!this.ctx || this.muted) return;
      this.skidGain.gain.setTargetAtTime(amount * 0.11, this.ctx.currentTime, 0.05);
    },
    beep(freq, dur, when = 0) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime + when;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'square';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    },
    countdown(step) {
      this.beep(step === 0 ? 880 : 440, step === 0 ? 0.5 : 0.18);
    },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => this.beep(f, 0.32, i * 0.14));
    },
    toggleMute() {
      this.muted = !this.muted;
      if (this.engineGain) this.engineGain.gain.value = 0;
      if (this.skidGain) this.skidGain.gain.value = 0;
      return this.muted;
    },
  };
  return api;
}
