// Biblioteca de canciones: carga los JSON de /songs y las canciones importadas del navegador.
// El motor no sabe nada del catálogo: añadir una canción = añadir un JSON y listarlo en songs/index.json.

import { loadImported, saveImported } from './storage.js';

export const DIFFICULTIES = {
  facil: { label: 'Fácil', color: '#22c55e' },
  media: { label: 'Media', color: '#f59e0b' },
  dificil: { label: 'Difícil', color: '#ef4444' },
};

export const CATEGORIES = {
  primeras: 'Primeras melodías',
  infantiles: 'Canciones infantiles',
  tradicional: 'Música tradicional',
  clasica: 'Música clásica',
  educativas: 'Canciones educativas',
  villancicos: 'Villancicos',
  videojuegos: 'Música de videojuegos',
  personalizadas: 'Mis canciones',
};

let builtIn = [];

export async function loadLibrary() {
  const base = new URL('../../songs/', import.meta.url);
  const index = await fetch(new URL('index.json', base)).then((r) => r.json());
  builtIn = await Promise.all(index.songs.map((f) => fetch(new URL(f, base)).then((r) => r.json())));
  return allSongs();
}

export function allSongs() {
  return [...builtIn, ...loadImported()];
}

export const builtInSongs = () => builtIn;

export function findSong(id) {
  return allSongs().find((s) => s.id === id);
}

export function addImported(song) {
  const list = loadImported();
  list.push(song);
  return saveImported(list);
}

/** Borra una o varias canciones importadas (id o lista de ids). */
export function removeImported(ids) {
  const set = new Set([].concat(ids));
  saveImported(loadImported().filter((s) => !set.has(s.id)));
}

/** Cambia datos de una canción importada (título, categoría, dificultad…). */
export function updateImported(id, patch) {
  return saveImported(loadImported().map((s) => (s.id === id ? { ...s, ...patch } : s)));
}

/** Quita tildes y mayúsculas para buscar ("cancion" encuentra "Canción"). */
export const normalize = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** ¿La canción coincide con la búsqueda? Busca en título, autor, categoría, dificultad y procedencia. */
export function matchesSearch(song, query) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = normalize([song.title, song.author, CATEGORIES[song.category], song.category,
    DIFFICULTIES[song.difficulty]?.label, song.source, song.imported ? 'importada mis canciones' : ''].join(' '));
  return words.every((w) => text.includes(w));
}

/** Duración aproximada en segundos. */
export function songDuration(song) {
  const beats = song.notes.reduce((m, n) => Math.max(m, n.t + n.d), 0);
  return Math.round((beats * 60) / song.tempo);
}
