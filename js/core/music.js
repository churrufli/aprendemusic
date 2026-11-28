// Utilidades musicales puras (sin DOM): nombres de notas, MIDI, colores.
// Se usan tanto en la app como en los tests de Node.

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SOLFEGE = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
const LETTER_TO_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Colores fijos por nota natural (Do rojo ... Si violeta). */
export const NOTE_COLORS = {
  0: '#ef4444', // Do  - rojo
  2: '#f97316', // Re  - naranja
  4: '#eab308', // Mi  - amarillo
  5: '#22c55e', // Fa  - verde
  7: '#3b82f6', // Sol - azul
  9: '#4f46e5', // La  - añil
  11: '#9333ea', // Si - violeta
};

/** Convierte "C4", "F#5", "Bb3" en número MIDI (C4 = 60). Devuelve NaN si no es válido. */
export function noteToMidi(name) {
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(String(name).trim());
  if (!m) return NaN;
  let pc = LETTER_TO_PC[m[1].toUpperCase()];
  if (m[2] === '#') pc += 1;
  if (m[2] === 'b') pc -= 1;
  return (Number(m[3]) + 1) * 12 + pc;
}

/** Convierte un número MIDI en "C4", "F#5"... */
export function midiToNote(midi) {
  const pc = ((midi % 12) + 12) % 12;
  return SHARP_NAMES[pc] + (Math.floor(midi / 12) - 1);
}

export const isBlack = (midi) => [1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12);

/** Nombre a mostrar según el ajuste: 'solfege' (Do-Re-Mi) o 'letters' (C-D-E). */
export function displayName(midi, style = 'solfege') {
  const pc = ((midi % 12) + 12) % 12;
  return style === 'letters' ? SHARP_NAMES[pc] : SOLFEGE[pc];
}

/** Color de una nota. Las teclas negras usan el color de la blanca de abajo, más oscuro. */
export function noteColor(midi) {
  const pc = ((midi % 12) + 12) % 12;
  if (NOTE_COLORS[pc]) return NOTE_COLORS[pc];
  return shade(NOTE_COLORS[pc - 1], -0.35);
}

/** Aclara (amt>0) u oscurece (amt<0) un color hex. */
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt);
  r = f(r); g = f(g); b = f(b);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

export const midiToFreq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

/**
 * Calcula el rango de teclado que necesita una lista de notas MIDI.
 * Empieza siempre en un Do y abarca octavas completas (mínimo `minOctaves`).
 */
export function keyboardRange(midis, minOctaves = 2, maxOctaves = 5) {
  if (!midis.length) return { start: 60, octaves: minOctaves };
  const lo = Math.min(...midis), hi = Math.max(...midis);
  let start = Math.floor(lo / 12) * 12;
  let octaves = Math.max(minOctaves, Math.floor((hi - start) / 12) + 1);
  // Si sobra espacio, centramos un poco la melodía bajando una octava cuando quede muy arriba.
  octaves = Math.min(octaves, maxOctaves);
  return { start, octaves };
}

/**
 * Prepara una canción en formato JSON (pulsos) para el motor (segundos y MIDI).
 * Devuelve las notas ordenadas por inicio.
 */
export function prepareSong(song) {
  const spb = 60 / song.tempo; // segundos por pulso
  const notes = song.notes
    .map((n, i) => ({
      id: i,
      midi: noteToMidi(n.p),
      start: n.t * spb,
      dur: Math.max(0.08, n.d * spb * 0.95),
      beat: n.t,
      beats: n.d,
    }))
    .sort((a, b) => a.start - b.start || a.midi - b.midi);
  const end = notes.reduce((m, n) => Math.max(m, n.start + n.dur), 0);
  const beatsPerBar = song.beatsPerBar || 4;
  return { ...song, notes, end, spb, beatsPerBar, barSeconds: beatsPerBar * spb };
}

/** Número de compases de una canción. */
export function barCount(song) {
  const last = song.notes.reduce((m, n) => Math.max(m, n.t + n.d), 0);
  return Math.max(1, Math.ceil(last / (song.beatsPerBar || 4)));
}
