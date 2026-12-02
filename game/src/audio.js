// Sound, synthesized live with WebAudio — no audio files, nothing to download.
// An engine hum that rises with speed, a filtered-noise drift screech, a chime
// for checkpoints and beeps for the countdown. Silent until the first key press
// (browsers demand a gesture before sound), and muteable with M.

export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let noiseGain = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(context.destination);
      engineOsc.start();
      // Drift noise: white noise through a bandpass, silent until a drift.
      const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = context.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900;
      band.Q.value = 0.8;
      noiseGain = context.createGain();
      noiseGain.gain.value = 0;
      noise.connect(band);
      band.connect(noiseGain);
      noiseGain.connect(context.destination);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, seconds, volume = 0.16) {
    if (!context || muted) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + seconds);
  }

  return {
    /** Call on the first key press; starts the engine hum. */
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume();
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (noiseGain) noiseGain.gain.value = 0;
      return muted;
    },
    /** Every frame: engine pitch follows speed, drift noise follows sliding. */
    update(speed, drifting, racing) {
      if (!context || muted) return;
      const target = racing ? 0.045 + Math.min(1, Math.abs(speed) / 540) * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, context.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(55 + Math.abs(speed) * 0.32, context.currentTime, 0.08);
      noiseGain.gain.setTargetAtTime(drifting ? 0.09 : 0, context.currentTime, 0.06);
    },
    countdown(final) {
      beep(final ? 880 : 440, final ? 0.5 : 0.18, final ? 0.22 : 0.16);
    },
    checkpoint() {
      beep(660, 0.12, 0.12);
      window.setTimeout(() => beep(990, 0.16, 0.12), 90);
    },
    finish() {
      [523, 659, 784, 1046].forEach((freq, i) => {
        window.setTimeout(() => beep(freq, 0.3, 0.16), i * 130);
      });
    },
  };
}
