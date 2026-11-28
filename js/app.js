// Punto de entrada: navegación entre pantallas y conexión de la entrada con el sonido.

import { initAudio, noteOn, noteOff, setVolume, setMuted } from './core/audio.js';
import { onInput, enableKeyboard, enableMidi, onMidiState } from './core/input.js';
import { settings, progress } from './core/storage.js';
import { loadLibrary } from './core/library.js';
import { initSongs, renderSongs } from './ui/songs.js';
import { initPlay, startFree, leavePlay, exitPlay } from './ui/play.js';
import { initLessons, renderLessonList, LESSONS } from './ui/lessons.js';
import { initSettings, renderSettings } from './ui/settings.js';
import { renderMedals } from './ui/medals.js';
import { initInstrumentPickers } from './ui/instrument-picker.js';
import { initMenu } from './ui/menu.js';

const screens = new Map([...document.querySelectorAll('.screen')].map((s) => [s.dataset.screen, s]));
let current = 'home';

/** Cada pantalla puede registrar qué hacer cuando se pulsa una tecla. */
let handler = null;
export function setInputHandler(h) { handler = h; }

export function go(name) {
  const free = name === 'free';
  if (free) name = 'play';
  if (current === 'play') leavePlay();
  // Al cambiar de pantalla, ningún diálogo debe quedar abierto (por ejemplo, la ficha de la canción)
  document.querySelectorAll('#song-dialog, #import-dialog').forEach((o) => { o.hidden = true; });
  screens.get(current)?.classList.remove('active');
  current = name;
  screens.get(name).classList.add('active');
  document.body.classList.toggle('playing', name === 'play');
  handler = null;
  if (name === 'songs') renderSongs();
  if (name === 'lessons') renderLessonList();
  if (name === 'medals') renderMedals();
  if (name === 'settings') renderSettings();
  if (free) startFree();
  if (name === 'home') updateHome();
  window.scrollTo(0, 0);
}

export const currentScreen = () => current;

function updateHome() {
  const noLessons = Object.keys(progress.lessons).length === 0;
  const noSongs = Object.keys(progress.songs).length === 0;
  document.getElementById('first-time').hidden = !(noLessons && noSongs);
}

// Navegación con atributos data-go
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-go]');
  if (btn) {
    initAudio();
    go(btn.dataset.go);
  }
});

// El audio solo puede arrancar tras un gesto del usuario (iOS/Safari)
const unlock = () => initAudio();
window.addEventListener('pointerdown', unlock, { once: false, passive: true });
window.addEventListener('keydown', unlock, { once: false });

// Toda la entrada (táctil, teclado, MIDI) pasa por aquí: primero el sonido, luego la pantalla activa
onInput((evt) => {
  if (evt.type === 'on') {
    noteOn(evt.midi, evt.velocity);
    handler?.on?.(evt);
  } else if (evt.type === 'off') {
    noteOff(evt.midi);
    handler?.off?.(evt);
  } else if (evt.type === 'octave') {
    handler?.octave?.(evt.dir);
  }
});

// ---------- Botón «atrás» del móvil y del navegador ----------
// Mantenemos siempre una entrada extra en el historial: así el botón atrás nos avisa a nosotros
// y lo usamos para cerrar diálogos o volver a la pantalla anterior, en vez de salir de la app.
function initBackButton() {
  history.replaceState({ musiqueo: 'base' }, '');
  history.pushState({ musiqueo: 'app' }, '');
  window.addEventListener('popstate', () => {
    if (handleBack()) history.pushState({ musiqueo: 'app' }, '');
    else history.back(); // en el inicio: salir de la app como siempre
  });
}

/** Lo mismo que haría el botón ← de la pantalla. Devuelve false si estamos en el inicio. */
function handleBack() {
  const open = ['menu', 'song-dialog', 'import-dialog'].map((id) => document.getElementById(id)).find((el) => el && !el.hidden);
  if (open) {
    open.hidden = true;
    document.getElementById('menu-backdrop').hidden = true;
    return true;
  }
  if (current === 'play') { exitPlay(); return true; }
  if (current === 'results') { go('songs'); return true; }
  if (current === 'lessons' && !document.getElementById('lesson').hidden) { renderLessonList(); return true; }
  if (current !== 'home') { go('home'); return true; }
  return false;
}

async function main() {
  initBackButton();
  setVolume(settings.volume);
  setMuted(settings.muted);
  enableKeyboard();
  initSettings();
  initInstrumentPickers();
  initMenu();
  initPlay();
  initLessons();
  try {
    await loadLibrary();
  } catch (err) {
    console.error(err);
    document.getElementById('song-grid').innerHTML =
      '<p class="empty">No se pudieron cargar las canciones. Si abriste el archivo directamente, usa un servidor local (mira el README).</p>';
  }
  initSongs();
  updateHome();
  // Pedimos MIDI al arrancar: si hay un piano conectado, se detecta solo
  enableMidi();
  onMidiState(() => {});

  if ('serviceWorker' in navigator && location.protocol !== 'file:' && location.hostname !== 'localhost') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

export { LESSONS };
main();
