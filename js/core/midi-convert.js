// Conversión de un archivo MIDI ya leído (objeto de @tonejs/midi) al formato de canción de Musiqueo.
// Es una función pura: los tests la usan con objetos falsos, sin navegador.

import { midiToNote } from './music.js';

const MELODY_NAME = /lead|melod|right|derech|voice|vocal|voz|canto|solo|main|principal|soprano/i;
const ACCOMP_NAME = /left|izq|acomp|accomp|support|backup|back|chord|acorde|pad|harmon|armon|rhythm|ritmo|fx|sfx|sound|efecto/i;
const BASS_NAME = /bass|bajo|tuba|contrabajo/i;
const DRUM_NAME = /drum|perc|bater|kit|tambor/i;

/** Pistas utilizables (con notas y que no sean de percusión), con datos para elegir la melodía. */
export function describeTracks(midi) {
  return midi.tracks
    .map((t, index) => {
      const notes = t.notes || [];
      const pitches = notes.map((n) => n.midi);
      const lo = notes.length ? Math.min(...pitches) : 0;
      const hi = notes.length ? Math.max(...pitches) : 0;
      const avg = notes.length ? pitches.reduce((s, n) => s + n, 0) / notes.length : 0;
      const starts = new Set(notes.map((n) => n.ticks)).size;
      const program = t.instrument?.number ?? 0;
      return {
        index,
        name: (t.name || '').trim() || (t.instrument?.name ? t.instrument.name[0].toUpperCase() + t.instrument.name.slice(1) : '') || `Pista ${index + 1}`,
        rawName: (t.name || '').trim(),
        instrument: t.instrument?.name || '',
        program,
        percussion: !!t.instrument?.percussion || t.channel === 9 || DRUM_NAME.test(t.name || ''),
        count: notes.length,
        distinct: new Set(pitches).size,
        monophony: notes.length ? starts / notes.length : 0, // 1 = una nota cada vez
        lo, hi, avg,
      };
    })
    .filter((t) => t.count > 0 && !t.percussion);
}

/**
 * Puntuación de "parece la melodía" de una pista. Se valora:
 * - el nombre (Lead, Melody, Right Hand, Voz…) y se penalizan bajo, acompañamiento o efectos;
 * - que tenga bastantes notas y variadas (un acompañamiento repite 2 o 3 notas);
 * - que sea casi monofónica (una nota cada vez) y que no sea demasiado grave;
 * - se descartan instrumentos de bajo y efectos de sonido (programas GM 32-39 y 112-127).
 */
export function melodyScore(t, maxCount) {
  let score = 0;
  if (MELODY_NAME.test(t.rawName)) score += 60;
  if (ACCOMP_NAME.test(t.rawName)) score -= 40;
  if (BASS_NAME.test(t.rawName) || BASS_NAME.test(t.instrument) || (t.program >= 32 && t.program <= 39)) score -= 80;
  if (t.program >= 112) score -= 50; // campanillas, efectos…
  if (t.program === 55) score -= 50; // golpe de orquesta
  score += Math.min(t.distinct, 20) * 2;
  score += t.monophony * 20;
  score += Math.min(1, t.count / Math.max(1, maxCount)) * 25;
  if (t.count < 16) score -= 60;
  score += Math.max(-20, Math.min(20, (t.avg - 62) / 1.5));
  return score;
}

/** Sugiere la pista de melodía (índice en midi.tracks). */
export function guessMelodyTrack(tracks) {
  if (!tracks.length) return -1;
  const maxCount = Math.max(...tracks.map((t) => t.count));
  return tracks.reduce((best, t) => (melodyScore(t, maxCount) > melodyScore(best, maxCount) ? t : best)).index;
}

/**
 * Muchas versiones MIDI reparten la melodía entre varias pistas (un instrumento la empieza y otro la sigue).
 * Partiendo de la mejor pista, añade otras con buena puntuación que suenen sobre todo en compases
 * donde la melodía elegida está en silencio. Devuelve la lista de índices.
 */
export function guessMelodyTracks(midi, tracks) {
  if (!tracks.length) return [];
  const ppq = midi.header?.ppq || 480;
  const bar = ppq * 4;
  const maxCount = Math.max(...tracks.map((t) => t.count));
  const scored = tracks.map((t) => ({ t, s: melodyScore(t, maxCount) })).sort((a, b) => b.s - a.s);
  const bestScore = scored[0].s;
  const barsOf = (i) => new Set(midi.tracks[i].notes.map((n) => Math.floor(n.ticks / bar)));
  const chosen = [scored[0].t.index];
  const covered = barsOf(scored[0].t.index);
  for (const { t, s } of scored.slice(1)) {
    if (s < bestScore - 25 || s < 20) continue;
    const bars = barsOf(t.index);
    const fresh = [...bars].filter((b) => !covered.has(b)).length;
    if (fresh / bars.size < 0.7) continue; // se solapa con lo que ya tenemos: es acompañamiento o un duplicado
    chosen.push(t.index);
    bars.forEach((b) => covered.add(b));
  }
  return chosen;
}

/** Desplazamiento en octavas para centrar la melodía alrededor del La4. */
export function autoTranspose(midis) {
  if (!midis.length) return 0;
  // Usamos la mediana: unas pocas notas muy agudas o graves no deben mover toda la melodía
  const sorted = [...midis].sort((x, y) => x - y);
  const median = sorted[Math.floor(sorted.length / 2)];
  return Math.round((69 - median) / 12) * 12 || 0;
}

/** Deja solo la nota más aguda de cada acorde (notas que empiezan casi a la vez). */
export function simplifyToTopNote(notes, tolerance) {
  const sorted = [...notes].sort((a, b) => a.ticks - b.ticks || b.midi - a.midi);
  const out = [];
  for (const n of sorted) {
    const prev = out[out.length - 1];
    if (prev && Math.abs(prev.ticks - n.ticks) <= tolerance) continue; // ya tenemos la más aguda
    out.push(n);
  }
  // Recorta las notas que se solapan con la siguiente para que la melodía sea monofónica
  for (let i = 0; i < out.length - 1; i++) {
    const room = out[i + 1].ticks - out[i].ticks;
    if (out[i].durationTicks > room) out[i] = { ...out[i], durationTicks: room };
  }
  return out;
}

/**
 * Encaja las notas en `octaves` octavas: elige la ventana (empezando en Do) que contiene más notas
 * y sube o baja de octava las que se salen. Así cualquier melodía cabe en el teclado de un niño.
 */
export function foldIntoRange(midis, octaves = 3) {
  if (!midis.length) return midis;
  const span = octaves * 12;
  let bestStart = 48, bestCount = -1;
  for (let start = 24; start <= 84; start += 12) {
    const c = midis.filter((m) => m >= start && m <= start + span).length;
    if (c > bestCount) { bestCount = c; bestStart = start; }
  }
  return midis.map((m) => {
    let x = m;
    while (x < bestStart) x += 12;
    while (x > bestStart + span) x -= 12;
    return x;
  });
}

/**
 * Convierte una o varias pistas en una canción.
 * @param trackIndex índice o lista de índices de pistas (se mezclan)
 * @param opts { title, transpose (semitonos), simplify (bool), fit (bool: encajar en 3 octavas) }
 */
export function convertTrack(midi, trackIndex, opts = {}) {
  const ppq = midi.header?.ppq || 480;
  const tempo = Math.round(midi.header?.tempos?.[0]?.bpm || 120);
  const ts = midi.header?.timeSignatures?.[0]?.timeSignature || [4, 4];
  const indices = Array.isArray(trackIndex) ? trackIndex : [trackIndex];
  let notes = indices.flatMap((i) => midi.tracks[i].notes.map((n) => ({ midi: n.midi, ticks: n.ticks, durationTicks: n.durationTicks })));
  // Quitar notas repetidas exactas (pistas duplicadas o notas dobladas)
  const seen = new Set();
  notes = notes.filter((n) => {
    const k = n.midi + ':' + n.ticks;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  if (opts.simplify) notes = simplifyToTopNote(notes, ppq / 16);
  const shift = opts.transpose || 0;
  let pitches = notes.map((n) => Math.max(21, Math.min(108, n.midi + shift)));
  if (opts.fit) pitches = foldIntoRange(pitches, 3);
  const first = notes.reduce((m, n) => Math.min(m, n.ticks), Infinity);
  // Empezamos en el compás donde suena la primera nota para no esperar silencios largos
  const barTicks = ppq * ts[0] * (4 / ts[1]);
  const offset = Number.isFinite(first) ? Math.floor(first / barTicks) * barTicks : 0;
  const round = (x) => Math.round(x * 1000) / 1000;
  const out = notes
    .map((n, i) => ({
      p: midiToNote(pitches[i]),
      t: round((n.ticks - offset) / ppq),
      d: round(Math.max(0.1, n.durationTicks / ppq)),
    }))
    .sort((a, b) => a.t - b.t)
    .slice(0, 4000);
  const title = (opts.title || midi.header?.name || 'Canción importada').slice(0, 60);
  return {
    id: 'import-' + Date.now().toString(36),
    title,
    author: 'Importada por ti',
    category: 'personalizadas',
    difficulty: out.length > 150 ? 'dificil' : out.length > 60 ? 'media' : 'facil',
    tempo,
    beatsPerBar: round(ts[0] * (4 / ts[1])),
    icon: '📂',
    license: 'Archivo personal (solo en este navegador)',
    source: 'Importada desde un archivo MIDI',
    info: 'Esta canción vive solo en este navegador. No se sube a ningún sitio.',
    imported: true,
    notes: out,
  };
}
