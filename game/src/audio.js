// Synthesised sound: no audio files, just WebAudio oscillators shaped per
// event. A soft pad under the title, paper-and-ember noises at the table.

let ctx = null;
let muted = false;

function ensureContext() {
  if (!ctx) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    ctx = new AudioCtor();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) {
  muted = value;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, { type = 'sine', seconds = 0.18, gain = 0.12, slideTo = null, delay = 0 } = {}) {
  if (muted) return;
  const audio = ensureContext();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(gain, start + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(audio.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

function noiseBurst({ seconds = 0.12, gain = 0.1, delay = 0, lowpass = 1800 } = {}) {
  if (muted) return;
  const audio = ensureContext();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const length = Math.max(1, Math.floor(audio.sampleRate * seconds));
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = audio.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(audio.destination);
  source.start(start);
}

export const sfx = {
  deal() { noiseBurst({ seconds: 0.09, gain: 0.06, lowpass: 3200 }); },
  select() { tone(660, { type: 'triangle', seconds: 0.08, gain: 0.05 }); },
  play() { noiseBurst({ seconds: 0.14, gain: 0.1, lowpass: 2400 }); tone(392, { type: 'triangle', seconds: 0.16, gain: 0.07, slideTo: 523 }); },
  resonance() { tone(784, { seconds: 0.22, gain: 0.07 }); tone(1175, { seconds: 0.3, gain: 0.05, delay: 0.07 }); },
  spell() { tone(880, { type: 'sine', seconds: 0.3, gain: 0.07, slideTo: 440 }); },
  clash() { noiseBurst({ seconds: 0.18, gain: 0.14, lowpass: 900 }); tone(130, { type: 'square', seconds: 0.16, gain: 0.05, slideTo: 82 }); },
  hurt() { tone(220, { type: 'sawtooth', seconds: 0.22, gain: 0.06, slideTo: 147 }); },
  heal() { tone(523, { seconds: 0.25, gain: 0.05 }); tone(659, { seconds: 0.3, gain: 0.05, delay: 0.09 }); },
  freeze() { tone(1568, { seconds: 0.28, gain: 0.045, slideTo: 1046 }); },
  death() { noiseBurst({ seconds: 0.25, gain: 0.1, lowpass: 600 }); tone(196, { type: 'triangle', seconds: 0.3, gain: 0.06, slideTo: 98 }); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', seconds: 0.42, gain: 0.09, delay: i * 0.13 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, { type: 'triangle', seconds: 0.45, gain: 0.08, delay: i * 0.16 })); },
  turn() { tone(494, { type: 'triangle', seconds: 0.12, gain: 0.05 }); },
};
