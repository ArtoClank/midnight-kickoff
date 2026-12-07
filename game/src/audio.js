// Midnight Kickoff — audio.js
// All sound is synthesised with WebAudio: no audio files, no network.
// The context is created lazily on the first user gesture (browsers block
// audio before that); until then every call is a silent no-op, which is
// also what screenshots want.

let ctx = null;
let master = null;

function ensureContext() {
  if (ctx) return ctx;
  if (typeof window === 'undefined') return null; // headless test runs have no audio
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0.35;
  master.connect(ctx.destination);
  return ctx;
}

/** Call from any user gesture (key, click) so later sounds may play. */
export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume();
}

function tone({ freq, freqEnd, seconds, type = 'sine', volume = 0.5, when = 0 }) {
  const c = ensureContext();
  if (!c) return;
  const t0 = c.currentTime + when;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + seconds);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.05);
}

function noiseBurst({ seconds, volume = 0.5, when = 0, lowpass = 1200 }) {
  const c = ensureContext();
  if (!c) return;
  const t0 = c.currentTime + when;
  const length = Math.max(1, Math.floor(c.sampleRate * seconds));
  const buffer = c.createBuffer(1, length, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = c.createBufferSource();
  source.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = c.createGain();
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(t0);
}

/** A short thump when the ball is kicked or trapped. */
export function playKick(power = 0.5) {
  tone({ freq: 160, freqEnd: 55, seconds: 0.12, type: 'triangle', volume: 0.35 + 0.45 * power });
}

/** A soft tick when the ball hits a post. */
export function playPost() {
  tone({ freq: 980, freqEnd: 620, seconds: 0.09, type: 'square', volume: 0.16 });
}

/** Two blasts: kickoff and full time. One long blast: a goal is coming. */
export function playWhistle(blasts = 2) {
  for (let i = 0; i < blasts; i += 1) {
    tone({ freq: 2350, seconds: 0.28, type: 'square', volume: 0.12, when: i * 0.38 });
  }
}

/** The crowd erupts: noise swell plus a rising cheer tone. */
export function playCheer() {
  noiseBurst({ seconds: 1.6, volume: 0.5, lowpass: 900 });
  tone({ freq: 520, freqEnd: 880, seconds: 0.7, type: 'sine', volume: 0.14 });
  tone({ freq: 660, freqEnd: 990, seconds: 0.7, type: 'sine', volume: 0.1, when: 0.08 });
}

/** A quiet UI click for menu keys. */
export function playClick() {
  tone({ freq: 700, seconds: 0.05, type: 'sine', volume: 0.18 });
}
