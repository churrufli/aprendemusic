// Motor de sonido con Web Audio API.
// Piano sintetizado (sin samples) para que funcione sin conexión y con muy poca latencia.

import { midiToFreq } from './music.js';

let ctx = null;
let master = null;
let volume = 0.8;
let muted = false;
const voices = new Map(); // midi -> voz activa

/** Crea el AudioContext (debe llamarse tras un gesto del usuario en iOS/Safari). */
export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC({ latencyHint: 'interactive' });
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  master = ctx.createGain();
  master.gain.value = muted ? 0 : volume;
  master.connect(comp).connect(ctx.destination);
  return ctx;
}

export function setVolume(v) {
  volume = v;
  if (master) master.gain.setTargetAtTime(muted ? 0 : v, ctx.currentTime, 0.02);
}

export function setMuted(m) {
  muted = m;
  setVolume(volume);
}

/**
 * Empieza a sonar una nota. velocity 0..1.
 * Cada voz mezcla tres osciladores con una envolvente que decae como una cuerda.
 */
export function noteOn(midi, velocity = 0.8) {
  if (!ctx) initAudio();
  if (!ctx) return;
  noteOff(midi, 0.03);
  const t = ctx.currentTime;
  const f = midiToFreq(midi);
  const out = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(12000, f * (4 + velocity * 8)), t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(f * 1.5, 300), t + 1.6);
  filter.Q.value = 0.5;

  const partials = [
    { type: 'triangle', mult: 1, gain: 0.6 },
    { type: 'sine', mult: 2, gain: 0.25 },
    { type: 'sine', mult: 3, gain: 0.08 },
  ];
  const oscs = partials.map((p) => {
    const o = ctx.createOscillator();
    o.type = p.type;
    o.frequency.value = f * p.mult;
    o.detune.value = (Math.random() - 0.5) * 4;
    const g = ctx.createGain();
    g.gain.value = p.gain;
    o.connect(g).connect(filter);
    o.start(t);
    return o;
  });

  // Las notas graves suenan algo más fuerte y duran más, como en un piano real.
  const level = 0.32 * (0.4 + velocity * 0.6) * (midi < 60 ? 1.15 : 1);
  const decay = midi < 60 ? 2.6 : midi < 72 ? 1.9 : 1.3;
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(level, t + 0.006);
  out.gain.exponentialRampToValueAtTime(level * 0.35, t + 0.25);
  out.gain.exponentialRampToValueAtTime(0.0001, t + decay + 0.25);
  filter.connect(out).connect(master);

  const voice = { oscs, out, end: t + decay + 0.3 };
  oscs.forEach((o) => o.stop(voice.end));
  voices.set(midi, voice);
}

/** Suelta una nota con un pequeño apagado (release). */
export function noteOff(midi, release = 0.25) {
  const v = voices.get(midi);
  if (!v || !ctx) return;
  voices.delete(midi);
  const t = ctx.currentTime;
  v.out.gain.cancelScheduledValues(t);
  v.out.gain.setValueAtTime(Math.max(v.out.gain.value, 0.0001), t);
  v.out.gain.exponentialRampToValueAtTime(0.0001, t + release);
  v.oscs.forEach((o) => {
    try { o.stop(t + release + 0.05); } catch { /* ya parado */ }
  });
}

export function allNotesOff() {
  [...voices.keys()].forEach((m) => noteOff(m, 0.1));
}

/** Clic del metrónomo (acento en el primer pulso del compás). */
export function click(accent = false) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'square';
  o.frequency.value = accent ? 1600 : 1100;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.12, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + 0.06);
}

/** Pequeño sonido de celebración (arpegio) para el final de una canción. */
export function fanfare() {
  if (!ctx) return;
  [72, 76, 79, 84].forEach((m, i) => {
    setTimeout(() => { noteOn(m, 0.6); setTimeout(() => noteOff(m), 180); }, i * 110);
  });
}
