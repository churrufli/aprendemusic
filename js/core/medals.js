// Medallas: pequeños logros que celebran el esfuerzo. Nunca se pierden.

import { progress, saveProgress } from './storage.js';

export const MEDALS = [
  { id: 'first-song', icon: '🎵', title: 'Primera canción', desc: 'Termina tu primera canción.' },
  { id: 'three-stars', icon: '⭐', title: 'Tres estrellas', desc: 'Consigue 3 estrellas en una canción.' },
  { id: 'five-songs', icon: '🎶', title: 'Repertorio', desc: 'Termina 5 canciones distintas.' },
  { id: 'combo-20', icon: '🔥', title: 'Racha de 20', desc: 'Acierta 20 notas seguidas en Modo Ritmo.' },
  { id: 'all-easy', icon: '🌱', title: 'Primeros pasos', desc: 'Termina todas las canciones fáciles.' },
  { id: 'hard-song', icon: '🏔️', title: 'Gran reto', desc: 'Termina una canción difícil.' },
  { id: 'lessons', icon: '🎓', title: 'Buen estudiante', desc: 'Completa todas las lecciones.' },
  { id: 'explorer', icon: '🧭', title: 'Explorador', desc: 'Toca 100 notas en el Modo Libre.' },
  { id: 'importer', icon: '📂', title: 'Coleccionista', desc: 'Importa tu propia canción MIDI.' },
  { id: 'slow-and-steady', icon: '🐢', title: 'Sin prisa', desc: 'Termina una canción al 50 % de velocidad.' },
];

/**
 * Comprueba qué medallas se han ganado con el estado actual.
 * `ctx` permite pasar información de la partida recién terminada.
 * Devuelve la lista de medallas nuevas.
 */
export function checkMedals(songs, lessonCount, ctx = {}) {
  const has = (id) => !!progress.medals[id];
  const done = Object.entries(progress.songs).filter(([, p]) => p.completed).map(([id]) => id);
  const conditions = {
    'first-song': done.length >= 1,
    'three-stars': Object.values(progress.songs).some((p) => p.stars >= 3),
    'five-songs': done.length >= 5,
    'combo-20': progress.stats.bestCombo >= 20,
    'all-easy': songs.filter((s) => s.difficulty === 'facil').every((s) => done.includes(s.id)),
    'hard-song': songs.some((s) => s.difficulty === 'dificil' && done.includes(s.id)),
    lessons: Object.keys(progress.lessons).length >= lessonCount,
    explorer: progress.stats.freeNotes >= 100,
    importer: progress.stats.imported >= 1,
    'slow-and-steady': ctx.finishedAtSpeed === 0.5,
  };
  const fresh = MEDALS.filter((m) => !has(m.id) && conditions[m.id]);
  fresh.forEach((m) => { progress.medals[m.id] = new Date().toISOString(); });
  if (fresh.length) saveProgress();
  return fresh;
}
