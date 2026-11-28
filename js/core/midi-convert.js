// Conversión de un archivo MIDI ya leído (objeto de @tonejs/midi) al formato de canción de Musiqueo.
// Es una función pura: los tests la usan con objetos falsos, sin navegador.

import { midiToNote } from './music.js';

/** Pistas utilizables (con notas y que no sean de percusión). */
export function describeTracks(midi) {
  return midi.tracks
    .map((t, index) => {
      const notes = t.notes || [];
      const lo = notes.length ? Math.min(...notes.map((n) => n.midi)) : 0;
      const hi = notes.length ? Math.max(...notes.map((n) => n.midi)) : 0;
      const avg = notes.length ? notes.reduce((s, n) => s + n.midi, 0) / notes.length : 0;
      return {
        index,
        name: (t.name || '').trim() || `Pista ${index + 1}`,
        instrument: t.instrument?.name || '',
        percussion: !!t.instrument?.percussion || t.channel === 9,
        count: notes.length,
        lo, hi, avg,
      };
    })
    .filter((t) => t.count > 0 && !t.percussion);
}

/** Sugiere la pista de melodía: la de notas más agudas en promedio con un número razonable de notas. */
export function guessMelodyTrack(tracks) {
  if (!tracks.length) return -1;
  const candidates = tracks.filter((t) => t.count >= 8);
  const pool = candidates.length ? candidates : tracks;
  return pool.reduce((best, t) => (t.avg > best.avg ? t : best)).index;
}

/** Desplazamiento en octavas para centrar la melodía alrededor de Fa#4. */
export function autoTranspose(midis) {
  if (!midis.length) return 0;
  const lo = Math.min(...midis), hi = Math.max(...midis);
  return Math.round((66 - (lo + hi) / 2) / 12) * 12;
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
 * Convierte una pista en una canción.
 * @param opts { title, transpose (semitonos), simplify (bool) }
 */
export function convertTrack(midi, trackIndex, opts = {}) {
  const ppq = midi.header?.ppq || 480;
  const tempo = Math.round(midi.header?.tempos?.[0]?.bpm || 120);
  const ts = midi.header?.timeSignatures?.[0]?.timeSignature || [4, 4];
  let notes = midi.tracks[trackIndex].notes.map((n) => ({ midi: n.midi, ticks: n.ticks, durationTicks: n.durationTicks }));
  if (opts.simplify) notes = simplifyToTopNote(notes, ppq / 16);
  const shift = opts.transpose || 0;
  const first = notes.reduce((m, n) => Math.min(m, n.ticks), Infinity);
  // Empezamos en el compás donde suena la primera nota para no esperar silencios largos
  const barTicks = ppq * ts[0] * (4 / ts[1]);
  const offset = Number.isFinite(first) ? Math.floor(first / barTicks) * barTicks : 0;
  const round = (x) => Math.round(x * 1000) / 1000;
  const out = notes
    .map((n) => ({
      p: midiToNote(Math.max(21, Math.min(108, n.midi + shift))),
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
