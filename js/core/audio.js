// Motor de sonido con Web Audio API.
// Instrumentos sintetizados (sin samples) para que funcione sin conexión y con muy poca latencia.

import { midiToFreq } from './music.js';
import { INSTRUMENTS, findInstrument } from './instruments.js';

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

let instrument = INSTRUMENTS[0];

/** Cambia el instrumento (las notas que ya suenan siguen con el anterior). */
export function setInstrument(id) {
  instrument = findInstrument(id);
}

/**
 * Empieza a sonar una nota con el instrumento actual. velocity 0..1.
 * La receta del instrumento (osciladores, envolvente, filtro, FM, vibrato) está en instruments.js.
 */
export function noteOn(midi, velocity = 0.8) {
  if (!ctx) initAudio();
  if (!ctx) return;
  noteOff(midi, 0.03);
  const ins = instrument;
  const t = ctx.currentTime;
  const f = midiToFreq(midi + (ins.transpose || 0));
  const out = ctx.createGain();
  const nodes = [];

  // Destino de los osciladores: filtro paso bajo opcional
  let dest = out;
  if (ins.filter) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const fs = Math.min(16000, f * ins.filter.start * (0.6 + velocity * 0.6));
    filter.frequency.setValueAtTime(fs, t);
    filter.frequency.exponentialRampToValueAtTime(Math.min(16000, Math.max(f * ins.filter.end, 200)), t + ins.filter.time);
    filter.Q.value = ins.filter.q;
    filter.connect(out);
    dest = filter;
  }

  // Vibrato compartido por todos los osciladores
  let vib = null;
  if (ins.vibrato) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = ins.vibrato.rate;
    vib = ctx.createGain();
    vib.gain.setValueAtTime(0, t);
    vib.gain.linearRampToValueAtTime(ins.vibrato.depth, t + ins.vibrato.delay + 0.2);
    lfo.connect(vib);
    lfo.start(t);
    nodes.push(lfo);
  }

  // Modulador FM (campanas, piano eléctrico)
  let fmGain = null;
  if (ins.fm) {
    const mod = ctx.createOscillator();
    mod.frequency.value = f * ins.fm.ratio;
    fmGain = ctx.createGain();
    fmGain.gain.setValueAtTime(f * ins.fm.index * (0.5 + velocity * 0.5), t);
    fmGain.gain.exponentialRampToValueAtTime(Math.max(1, f * 0.05), t + ins.fm.time);
    mod.connect(fmGain);
    mod.start(t);
    nodes.push(mod);
  }

  ins.partials.forEach((p) => {
    const o = ctx.createOscillator();
    o.type = p.type;
    o.frequency.value = f * p.mult;
    o.detune.value = (p.detune || 0) + (Math.random() - 0.5) * 3;
    if (vib) vib.connect(o.detune);
    if (fmGain && p.mult === 1) fmGain.connect(o.frequency);
    const g = ctx.createGain();
    g.gain.value = p.gain;
    o.connect(g).connect(dest);
    o.start(t);
    nodes.push(o);
  });

  // Envolvente de volumen. Las notas graves de instrumentos percutidos duran algo más.
  const level = 0.32 * ins.gain * (0.4 + velocity * 0.6);
  const fade = Number.isFinite(ins.fade) ? ins.fade * (midi < 60 ? 1.35 : midi < 72 ? 1 : 0.7) : Infinity;
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(level, t + ins.attack);
  out.gain.exponentialRampToValueAtTime(Math.max(0.0001, level * ins.sustain), t + ins.attack + ins.decay);
  if (Number.isFinite(fade)) out.gain.exponentialRampToValueAtTime(0.0001, t + ins.attack + ins.decay + fade);
  out.connect(master);

  const voice = { nodes, out, release: ins.release };
  if (Number.isFinite(fade)) {
    const end = t + ins.attack + ins.decay + fade + 0.05;
    nodes.forEach((o) => o.stop(end));
  }
  voices.set(midi, voice);
}

/** Suelta una nota con un pequeño apagado (release). */
export function noteOff(midi, release) {
  const v = voices.get(midi);
  if (!v || !ctx) return;
  voices.delete(midi);
  if (release === undefined) release = v.release;
  const t = ctx.currentTime;
  v.out.gain.cancelScheduledValues(t);
  v.out.gain.setValueAtTime(Math.max(v.out.gain.value, 0.0001), t);
  v.out.gain.exponentialRampToValueAtTime(0.0001, t + release);
  v.nodes.forEach((o) => {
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
