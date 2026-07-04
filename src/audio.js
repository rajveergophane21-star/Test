// Procedural audio — everything synthesized with the Web Audio API.
// No sample files, no licensing concerns. The star of the show: THE HONK.

let ctx = null;
let master = null;
let muted = false;

export function initAudio() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(ctx.destination);
}

export function resumeAudio() {
  if (ctx && ctx.state === "suspended") ctx.resume();
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.9;
}

export function isMuted() {
  return muted;
}

function now() {
  return ctx ? ctx.currentTime : 0;
}

// The signature goose HONK. Two nasal detuned oscillators with a pitch drop,
// shaped by a bandpass filter, plus a breathy noise transient at the front.
export function honk(power = 1) {
  if (!ctx || muted) return;
  const t = now();
  const dur = 0.32 + 0.12 * power;

  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 900;
  bp.Q.value = 6;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
  g.gain.setValueAtTime(0.5, t + dur * 0.55);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  bp.connect(g);
  g.connect(master);

  // Two saws an octave-ish apart give the honk its "nyaaa" bite.
  const base = 150 + 40 * power;
  [base, base * 1.51].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(f * 1.25, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.07);
    o.frequency.setValueAtTime(f, t + dur * 0.6);
    o.frequency.exponentialRampToValueAtTime(f * 0.7, t + dur); // the falling honk tail
    const og = ctx.createGain();
    og.gain.value = i === 0 ? 0.7 : 0.35;
    o.connect(og);
    og.connect(bp);
    o.start(t);
    o.stop(t + dur + 0.05);
  });

  // Breathy transient.
  const noise = noiseBurst(0.06, 0.25);
  if (noise) {
    const nf = ctx.createBiquadFilter();
    nf.type = "highpass";
    nf.frequency.value = 1200;
    noise.connect(nf);
    nf.connect(master);
  }
}

// Short knock/thump when props get smacked.
export function thump(power = 1) {
  if (!ctx || muted) return;
  const t = now();
  const o = ctx.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(180, t);
  o.frequency.exponentialRampToValueAtTime(50, t + 0.15);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.min(0.6, 0.25 + power * 0.2), t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + 0.2);
}

// A glassy tinkle for coffee cups / breakable desk items.
export function clink() {
  if (!ctx || muted) return;
  const t = now();
  [1400, 2100, 3050].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.005 + i * 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + 0.3);
  });
}

// A panicked little intern yelp.
export function yelp() {
  if (!ctx || muted) return;
  const t = now();
  const o = ctx.createOscillator();
  o.type = "square";
  o.frequency.setValueAtTime(300, t);
  o.frequency.exponentialRampToValueAtTime(760, t + 0.08);
  o.frequency.exponentialRampToValueAtTime(240, t + 0.22);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + 0.26);
}

// Rising cash-register-ish blip for combos.
export function cha(power = 1) {
  if (!ctx || muted) return;
  const t = now();
  const o = ctx.createOscillator();
  o.type = "square";
  const f = 520 + power * 90;
  o.frequency.setValueAtTime(f, t);
  o.frequency.setValueAtTime(f * 1.5, t + 0.06);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.13, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + 0.16);
}

// Fanfare on game over.
export function fanfare(win = true) {
  if (!ctx || muted) return;
  const t = now();
  const notes = win ? [523, 659, 784, 1047] : [392, 330, 294, 196];
  notes.forEach((f, i) => {
    const tt = t + i * 0.16;
    const o = ctx.createOscillator();
    o.type = "square";
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, tt);
    g.gain.exponentialRampToValueAtTime(0.18, tt + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.4);
    o.connect(g);
    g.connect(master);
    o.start(tt);
    o.stop(tt + 0.42);
  });
}

function noiseBurst(dur, gain) {
  if (!ctx) return null;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g);
  src.start();
  return g;
}
