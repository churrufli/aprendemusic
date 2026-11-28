// Instrumentos sintetizados con Web Audio (sin samples: funcionan sin conexión).
// Cada instrumento es solo una "receta" de datos; el motor de audio.js la interpreta.
//
// Campos:
//   partials  osciladores que se mezclan: tipo de onda, múltiplo de la frecuencia, volumen y desafinación (cents)
//   attack    segundos hasta el volumen máximo
//   decay     segundos para bajar del máximo al nivel de sostenido
//   sustain   nivel de sostenido (0..1) respecto al máximo
//   fade      segundos que tarda en apagarse mientras se mantiene pulsada (Infinity = no se apaga, como un órgano)
//   release   segundos de apagado al soltar la tecla
//   filter    filtro paso bajo: { start, end, time, q } en múltiplos de la frecuencia de la nota
//   fm        modulación de frecuencia (pianos eléctricos, campanas): { ratio, index, time }
//   vibrato   { rate (Hz), depth (cents), delay (s) }
//   gain      volumen general del instrumento

export const INSTRUMENTS = [
  {
    id: 'piano', name: 'Piano', icon: '🎹', desc: 'Piano de cola clásico',
    partials: [
      { type: 'triangle', mult: 1, gain: 0.6 },
      { type: 'sine', mult: 2, gain: 0.25 },
      { type: 'sine', mult: 3, gain: 0.08 },
    ],
    attack: 0.006, decay: 0.25, sustain: 0.35, fade: 1.9, release: 0.25,
    filter: { start: 10, end: 1.5, time: 1.6, q: 0.5 }, gain: 1,
  },
  {
    id: 'bright-piano', name: 'Piano brillante', icon: '✨', desc: 'Piano con más brillo, como en un escenario',
    partials: [
      { type: 'sawtooth', mult: 1, gain: 0.32 },
      { type: 'triangle', mult: 1, gain: 0.4, detune: 3 },
      { type: 'sine', mult: 2, gain: 0.2 },
      { type: 'sine', mult: 4, gain: 0.06 },
    ],
    attack: 0.004, decay: 0.18, sustain: 0.3, fade: 1.6, release: 0.22,
    filter: { start: 16, end: 2.5, time: 1.2, q: 0.7 }, gain: 0.85,
  },
  {
    id: 'electric-piano', name: 'Piano eléctrico', icon: '🎛️', desc: 'Sonido suave y redondo de los años 70',
    partials: [{ type: 'sine', mult: 1, gain: 0.8 }, { type: 'sine', mult: 2, gain: 0.12, detune: 4 }],
    fm: { ratio: 1, index: 2.2, time: 0.9 },
    attack: 0.004, decay: 0.4, sustain: 0.45, fade: 2.4, release: 0.3,
    vibrato: { rate: 5, depth: 6, delay: 0.25 }, gain: 1,
  },
  {
    id: 'toy-piano', name: 'Piano de juguete', icon: '🧸', desc: 'Pequeño, metálico y divertido',
    partials: [{ type: 'sine', mult: 1, gain: 0.55 }, { type: 'sine', mult: 4.2, gain: 0.25 }, { type: 'sine', mult: 7.1, gain: 0.08 }],
    attack: 0.002, decay: 0.12, sustain: 0.2, fade: 0.9, release: 0.15, gain: 1,
  },
  {
    id: 'music-box', name: 'Caja de música', icon: '🎁', desc: 'Campanitas que suenan como un sueño',
    partials: [{ type: 'sine', mult: 1, gain: 0.6 }, { type: 'sine', mult: 3, gain: 0.15 }],
    fm: { ratio: 3.5, index: 1.5, time: 0.4 },
    attack: 0.002, decay: 0.3, sustain: 0.25, fade: 2.2, release: 0.6, transpose: 12, gain: 0.9,
  },
  {
    id: 'harpsichord', name: 'Clavecín', icon: '🏰', desc: 'El teclado de los castillos (Bach, Mozart…)',
    partials: [{ type: 'sawtooth', mult: 1, gain: 0.45 }, { type: 'square', mult: 2, gain: 0.12 }],
    attack: 0.002, decay: 0.1, sustain: 0.3, fade: 1.2, release: 0.12,
    filter: { start: 20, end: 6, time: 0.6, q: 2 }, gain: 0.8,
  },
  {
    id: 'organ', name: 'Órgano', icon: '⛪', desc: 'Suena mientras mantienes la tecla',
    partials: [
      { type: 'sine', mult: 0.5, gain: 0.3 },
      { type: 'sine', mult: 1, gain: 0.5 },
      { type: 'sine', mult: 2, gain: 0.3 },
      { type: 'sine', mult: 3, gain: 0.15 },
      { type: 'sine', mult: 4, gain: 0.1 },
    ],
    attack: 0.02, decay: 0.05, sustain: 0.9, fade: Infinity, release: 0.08,
    vibrato: { rate: 6, depth: 4, delay: 0 }, gain: 0.7,
  },
  {
    id: 'marimba', name: 'Marimba', icon: '🪵', desc: 'Láminas de madera golpeadas',
    partials: [{ type: 'sine', mult: 1, gain: 0.8 }, { type: 'sine', mult: 4, gain: 0.18 }, { type: 'sine', mult: 10, gain: 0.04 }],
    attack: 0.002, decay: 0.08, sustain: 0.3, fade: 0.7, release: 0.12, gain: 1.1,
  },
  {
    id: 'synth-lead', name: 'Sintetizador', icon: '🚀', desc: 'Sinte potente de dos osciladores',
    partials: [{ type: 'sawtooth', mult: 1, gain: 0.35, detune: -8 }, { type: 'sawtooth', mult: 1, gain: 0.35, detune: 8 }],
    attack: 0.01, decay: 0.2, sustain: 0.7, fade: Infinity, release: 0.2,
    filter: { start: 12, end: 4, time: 0.4, q: 4 }, vibrato: { rate: 5.5, depth: 10, delay: 0.3 }, gain: 0.6,
  },
  {
    id: 'chiptune', name: '8 bits', icon: '👾', desc: 'Como las consolas antiguas',
    partials: [{ type: 'square', mult: 1, gain: 0.35 }],
    attack: 0.001, decay: 0.05, sustain: 0.8, fade: Infinity, release: 0.04, gain: 0.55,
  },
  {
    id: 'pad', name: 'Nube (pad)', icon: '☁️', desc: 'Sonido suave que entra despacio',
    partials: [
      { type: 'sawtooth', mult: 1, gain: 0.25, detune: -12 },
      { type: 'sawtooth', mult: 1, gain: 0.25, detune: 12 },
      { type: 'triangle', mult: 0.5, gain: 0.3 },
    ],
    attack: 0.35, decay: 0.5, sustain: 0.8, fade: Infinity, release: 0.9,
    filter: { start: 3, end: 5, time: 1.2, q: 1 }, gain: 0.6,
  },
  {
    id: 'flute', name: 'Flauta', icon: '🪈', desc: 'Suave, con un poco de vibrato',
    partials: [{ type: 'sine', mult: 1, gain: 0.7 }, { type: 'triangle', mult: 2, gain: 0.08 }],
    attack: 0.06, decay: 0.1, sustain: 0.85, fade: Infinity, release: 0.15,
    vibrato: { rate: 5, depth: 12, delay: 0.2 }, gain: 1,
  },
];

export const findInstrument = (id) => INSTRUMENTS.find((i) => i.id === id) || INSTRUMENTS[0];
