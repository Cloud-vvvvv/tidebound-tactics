// Tidebound Tactics — WebAudio sound effects, all synthesized, no assets.
let ctx = null;
let muted = false;
export function toggleMute() { muted = !muted; return muted; }
export const isMuted = () => muted;
function ac() {
  if (muted) return null;
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur = 0.12, type = 'sine', vol = 0.12, slide = 0) {
  const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), a.currentTime + dur);
  g.gain.setValueAtTime(vol, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
  o.connect(g).connect(a.destination);
  o.start(); o.stop(a.currentTime + dur);
}
function noise(dur = 0.25, vol = 0.1, freq = 800) {
  const a = ac(); if (!a) return;
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = a.createBufferSource(); src.buffer = buf;
  const filter = a.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = freq;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(filter).connect(g).connect(a.destination);
  src.start();
}
export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.08),
  move: () => tone(440, 0.1, 'triangle', 0.07, 160),
  attack: () => { noise(0.15, 0.14, 1600); tone(180, 0.14, 'square', 0.08, -80); },
  shoot: () => { noise(0.18, 0.09, 3000); tone(880, 0.16, 'sine', 0.06, -520); },
  crit: () => { tone(990, 0.18, 'square', 0.1, 500); noise(0.2, 0.12, 2400); },
  death: () => { tone(320, 0.34, 'triangle', 0.11, -220); noise(0.28, 0.08, 600); },
  splash: () => noise(0.4, 0.11, 900),
  heal: () => { tone(523, 0.14, 'sine', 0.09); setTimeout(() => tone(784, 0.18, 'sine', 0.09), 90); },
  flood: () => noise(0.7, 0.16, 500),
  power: () => { tone(392, 0.2, 'triangle', 0.11); setTimeout(() => tone(587, 0.2, 'triangle', 0.11), 110); setTimeout(() => tone(880, 0.3, 'triangle', 0.11), 220); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.12), i * 140)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.11), i * 170)),
  click: () => tone(520, 0.05, 'triangle', 0.06),
  error: () => tone(160, 0.14, 'square', 0.07),
};
