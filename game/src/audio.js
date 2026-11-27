// Synthesised sound, no audio files: every effect is built from WebAudio
// oscillators, so the game ships zero bytes of sound and loads nothing.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type, vol, slideTo, delay = 0) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, vol, lowpass, delay = 0) {
  if (muted) return;
  const ac = ensureAudio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filt = ac.createBiquadFilter();
  filt.type = 'lowpass'; filt.frequency.value = lowpass;
  const gain = ac.createGain();
  gain.gain.value = vol;
  src.connect(filt).connect(gain).connect(ac.destination);
  src.start(t0);
}

// The turkey's gobble: three quick descending clucks.
export function sfxGobble() {
  tone(340, 0.09, 'square', 0.12, 180);
  tone(300, 0.09, 'square', 0.12, 160, 0.1);
  tone(260, 0.14, 'square', 0.14, 130, 0.2);
}

export function sfxPickup() { tone(880, 0.08, 'sine', 0.14, 1320); }
export function sfxBerry() { tone(660, 0.1, 'triangle', 0.14, 990); tone(990, 0.12, 'triangle', 0.1, 1320, 0.08); }
export function sfxHeart() { tone(520, 0.12, 'sine', 0.16, 780); tone(780, 0.18, 'sine', 0.14, 1040, 0.1); }
export function sfxStep() { noiseBurst(0.05, 0.05, 700); }
export function sfxThrow() { noiseBurst(0.12, 0.08, 2400); tone(500, 0.1, 'sine', 0.06, 300); }
export function sfxSpotted() { tone(220, 0.25, 'sawtooth', 0.16, 440); tone(440, 0.2, 'sawtooth', 0.12, 660, 0.12); }
export function sfxAlarm() { tone(620, 0.3, 'square', 0.09, 620); tone(620, 0.3, 'square', 0.09, 620, 0.35); }
export function sfxCaught() {
  tone(400, 0.4, 'sawtooth', 0.2, 90);
  noiseBurst(0.3, 0.16, 900, 0.05);
}
export function sfxLevelClear() {
  [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, f, i * 0.11));
}
export function sfxBuy() { tone(740, 0.1, 'triangle', 0.14, 988); tone(988, 0.14, 'triangle', 0.12, 1174, 0.09); }
export function sfxDenied() { tone(180, 0.18, 'square', 0.1, 140); }
export function sfxWin() {
  [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.3, 'triangle', 0.15, f, i * 0.14));
}
export function sfxBurn() { noiseBurst(0.25, 0.14, 1800); tone(300, 0.2, 'sawtooth', 0.1, 120); }
