// Procedural audio — every sound synthesized live with the Web Audio API.
// No sample files, no licensing concerns.

let ctx = null;
let master = null;
let muted = false;

export function initAudio() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.55;
  master.connect(ctx.destination);
}

export function resumeAudio() {
  if (ctx && ctx.state === "suspended") ctx.resume();
}
export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.55;
}
export function isMuted() {
  return muted;
}
function t0() {
  return ctx ? ctx.currentTime : 0;
}

// Core one-shot oscillator with an exponential AD envelope.
function blip(freq, { type = "square", dur = 0.12, gain = 0.2, glide = null, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t = t0() + delay;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, gain, { hp = 0, lp = 20000 } = {}) {
  if (!ctx || muted) return;
  const t = t0();
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = gain;
  let node = src;
  if (hp) {
    const f = ctx.createBiquadFilter();
    f.type = "highpass";
    f.frequency.value = hp;
    node.connect(f);
    node = f;
  }
  if (lp < 20000) {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = lp;
    node.connect(f);
    node = f;
  }
  node.connect(g);
  g.connect(master);
  src.start(t);
}

// ---- game sounds ----
export function sfxShoot() {
  blip(720, { type: "square", dur: 0.09, gain: 0.09, glide: 240 });
}
export function sfxHit() {
  blip(320, { type: "triangle", dur: 0.05, gain: 0.08, glide: 180 });
}
export function sfxKill() {
  blip(180, { type: "sawtooth", dur: 0.18, gain: 0.14, glide: 60 });
  noise(0.14, 0.1, { hp: 500 });
}
export function sfxPickup() {
  blip(1180, { type: "sine", dur: 0.07, gain: 0.06, glide: 1760 });
}
export function sfxHurt() {
  blip(160, { type: "sawtooth", dur: 0.22, gain: 0.16, glide: 70 });
  noise(0.12, 0.14, { hp: 300, lp: 2200 });
}
export function sfxDash() {
  noise(0.22, 0.12, { hp: 700, lp: 6000 });
}
export function sfxLevelUp() {
  [523, 659, 784, 1047, 1319].forEach((f, i) =>
    blip(f, { type: "square", dur: 0.22, gain: 0.12, delay: i * 0.07 })
  );
}
export function sfxSelect() {
  blip(880, { type: "square", dur: 0.08, gain: 0.1, glide: 1320 });
}
export function sfxWave() {
  blip(392, { type: "sawtooth", dur: 0.16, gain: 0.12 });
  blip(587, { type: "sawtooth", dur: 0.2, gain: 0.12, delay: 0.12 });
}
export function sfxBoss() {
  blip(70, { type: "sawtooth", dur: 0.9, gain: 0.22, glide: 44 });
  blip(105, { type: "square", dur: 0.9, gain: 0.12, glide: 66 });
  noise(0.6, 0.1, { lp: 400 });
}
export function sfxNova() {
  blip(300, { type: "sine", dur: 0.3, gain: 0.12, glide: 1200 });
  noise(0.25, 0.08, { hp: 800 });
}
export function sfxGameOver() {
  [440, 349, 294, 196].forEach((f, i) =>
    blip(f, { type: "sawtooth", dur: 0.45, gain: 0.16, delay: i * 0.18 })
  );
}
