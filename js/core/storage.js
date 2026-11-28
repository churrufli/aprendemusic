// Ajustes, progreso, medallas y canciones importadas, guardados en localStorage.
// Nada sale del navegador: no hay servidor ni recogida de datos.

const PREFIX = 'musiqueo.';

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : { ...fallback };
  } catch {
    return { ...fallback };
  }
}

function write(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false; // modo privado o almacenamiento lleno
  }
}

// ---------- Ajustes ----------
export const DEFAULT_SETTINGS = {
  volume: 0.8,
  instrument: 'piano', // ver js/core/instruments.js
  muted: false,
  noteNames: 'solfege', // 'none' | 'solfege' | 'letters'
  speed: 1, // 0.5 | 0.75 | 1
  showKeyLetters: true,
  showStaff: true,
  metronome: false,
};

export const settings = read('settings', DEFAULT_SETTINGS);
export const saveSettings = () => write('settings', settings);

// ---------- Progreso ----------
const DEFAULT_PROGRESS = {
  songs: {}, // id -> { stars, bestScore, bestAccuracy, plays, completed }
  lessons: {}, // id -> true
  medals: {}, // id -> fecha ISO
  stats: { freeNotes: 0, bestCombo: 0, imported: 0 },
};

export const progress = read('progress', DEFAULT_PROGRESS);
progress.stats = { ...DEFAULT_PROGRESS.stats, ...progress.stats };
export const saveProgress = () => write('progress', progress);

export function songProgress(id) {
  return progress.songs[id] || { stars: 0, bestScore: 0, bestAccuracy: 0, plays: 0, completed: false };
}

/** Guarda el resultado de una partida y devuelve si es un récord. */
export function recordResult(id, { stars, score, accuracy }) {
  const p = songProgress(id);
  const isRecord = score > p.bestScore;
  progress.songs[id] = {
    stars: Math.max(p.stars, stars),
    bestScore: Math.max(p.bestScore, score),
    bestAccuracy: Math.max(p.bestAccuracy, accuracy),
    plays: p.plays + 1,
    completed: true,
  };
  saveProgress();
  return isRecord;
}

export function resetProgress() {
  progress.songs = {};
  progress.lessons = {};
  progress.medals = {};
  progress.stats = { ...DEFAULT_PROGRESS.stats };
  saveProgress();
}

// ---------- Canciones importadas ----------
export function loadImported() {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + 'imported') || '[]');
  } catch {
    return [];
  }
}

export function saveImported(list) {
  try {
    localStorage.setItem(PREFIX + 'imported', JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}
