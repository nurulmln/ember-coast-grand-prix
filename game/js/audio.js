// audio.js — tiny procedural WebAudio: engine hum, countdown, pickups, hits.
// No audio files; every sound is an oscillator or filtered noise burst.

export function createAudio() {
  let context = null;
  let engineOscillator = null;
  let engineGain = null;
  let muted = false;

  function ensureContext() {
    // Stay silent until the player has actually interacted, so demo mode
    // and the menu never trip the browser's autoplay warnings.
    if (!context && navigator.userActivation && !navigator.userActivation.hasBeenActive) {
      return false;
    }
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    context = new AudioCtor();
    engineOscillator = context.createOscillator();
    engineOscillator.type = 'sawtooth';
    engineGain = context.createGain();
    engineGain.gain.value = 0;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 720;
    engineOscillator.connect(filter).connect(engineGain).connect(context.destination);
    engineOscillator.start();
    return true;
  }

  function tone(frequency, seconds, type = 'sine', volume = 0.16, slideTo = null) {
    if (muted || !ensureContext()) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + seconds + 0.02);
  }

  function noiseBurst(seconds, volume = 0.2, filterFrequency = 900) {
    if (muted || !ensureContext()) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFrequency;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(now);
  }

  return {
    unlock() {
      ensureContext();
    },
    toggleMute() {
      muted = !muted;
      if (engineGain && context) engineGain.gain.value = 0;
      return muted;
    },
    isMuted() {
      return muted;
    },
    engine(speedRatio, boosting) {
      if (!context || !engineOscillator) return;
      const now = context.currentTime;
      const pitch = 58 + speedRatio * 165 + (boosting ? 42 : 0);
      engineOscillator.frequency.setTargetAtTime(pitch, now, 0.06);
      engineGain.gain.setTargetAtTime(muted ? 0 : 0.028 + speedRatio * 0.035, now, 0.09);
    },
    countdown(finalBeep) {
      tone(finalBeep ? 880 : 440, finalBeep ? 0.42 : 0.18, 'square', 0.12);
    },
    pickup() {
      tone(660, 0.12, 'sine', 0.14, 990);
    },
    itemReady() {
      tone(880, 0.1, 'triangle', 0.14);
      setTimeout(() => tone(1320, 0.14, 'triangle', 0.14), 80);
    },
    turbo() {
      noiseBurst(0.5, 0.22, 1400);
      tone(320, 0.45, 'sawtooth', 0.07, 760);
    },
    launch() {
      tone(520, 0.28, 'sawtooth', 0.1, 180);
    },
    hit() {
      noiseBurst(0.3, 0.28, 520);
      tone(150, 0.3, 'square', 0.12, 70);
    },
    shield() {
      tone(740, 0.25, 'sine', 0.12, 1180);
    },
    lap() {
      tone(784, 0.14, 'triangle', 0.15);
      setTimeout(() => tone(1046, 0.2, 'triangle', 0.15), 120);
    },
    finish() {
      [523, 659, 784, 1046].forEach((note, i) => {
        setTimeout(() => tone(note, 0.34, 'triangle', 0.16), i * 150);
      });
    },
  };
}
