// Synthesised sound only — no audio files, no network. Every effect is a
// few oscillators / filtered noise bursts shaped by envelopes, created
// lazily on the first user gesture (browser autoplay rules).
let ctx = null;
let master = null;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return true;
}

function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise(dur, gain = 0.15, freq = 900, delay = 0) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.8;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start(t0);
}

export const sfx = {
  click() { tone(660, 0.07, 'triangle', 0.12); },
  pickup() { tone(523, 0.12, 'triangle', 0.18); tone(784, 0.16, 'triangle', 0.18, null, 0.07); },
  unlock() { noise(0.08, 0.2, 2400); tone(392, 0.18, 'square', 0.07); tone(587, 0.24, 'triangle', 0.16, null, 0.09); },
  error() { tone(160, 0.28, 'sawtooth', 0.14, 110); },
  key() { tone(880 + Math.random() * 120, 0.06, 'square', 0.06); },
  chime() {
    for (let i = 0; i < 3; i++) {
      tone(659, 0.9, 'sine', 0.22, null, i * 0.42);
      tone(1318, 0.7, 'sine', 0.08, null, i * 0.42);
    }
    tone(880, 1.4, 'sine', 0.2, null, 1.3);
  },
  snap() { noise(0.16, 0.35, 1600); tone(220, 0.2, 'triangle', 0.15, 90); },
  bolt() { noise(0.4, 0.25, 500); tone(140, 0.45, 'triangle', 0.18, 70); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.2, null, i * 0.16)); },
  hint() { tone(988, 0.2, 'sine', 0.14); tone(1318, 0.3, 'sine', 0.12, null, 0.1); },
};
