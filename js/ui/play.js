// Pantalla de juego (modos Aprender, Ritmo, Escuchar y Libre) y pantalla de resultados.

import { go, setInputHandler } from '../app.js';
import { Stage } from './stage.js';
import { drawStaff } from './staff.js';
import { Game, MODES } from '../core/game.js';
import { prepareSong, keyboardRange, noteColor, displayName } from '../core/music.js';
import { noteOn, noteOff, allNotesOff, click, fanfare } from '../core/audio.js';
import { setKeyBase, getKeyBase, keyLetters, onMidiState } from '../core/input.js';
import { settings, progress, saveProgress, recordResult } from '../core/storage.js';
import { tipFor } from '../core/scoring.js';
import { checkMedals } from '../core/medals.js';
import { builtInSongs } from '../core/library.js';
import { LESSONS } from './lessons.js';

const $ = (id) => document.getElementById(id);
let stage = null;
let game = null;
let raf = 0;
let last = 0;
let session = null; // { song, opts } para repetir
let free = null; // estado del Modo Libre
let lastStaffKey = '';

export function initPlay() {
  stage = new Stage($('stage'));
  new ResizeObserver(() => { stage.resize(); }).observe($('stage'));
  $('pause-btn').addEventListener('click', () => setPaused(true));
  $('resume-btn').addEventListener('click', () => setPaused(false));
  $('restart-btn').addEventListener('click', () => { setPaused(false); session && startGame(session.song, session.opts); });
  $('quit-btn').addEventListener('click', exitPlay);
  $('play-back').addEventListener('click', exitPlay);
  $('rotate-dismiss').addEventListener('click', () => $('rotate-hint').classList.add('dismissed'));
  $('res-again').addEventListener('click', () => session && startGame(session.song, session.opts));
  $('res-songs').addEventListener('click', () => go('songs'));
  $('oct-down').addEventListener('click', () => shiftFree(-1));
  $('oct-up').addEventListener('click', () => shiftFree(1));
  document.addEventListener('visibilitychange', () => { if (document.hidden && game && !game.done) setPaused(true); });

  // Aviso cuando se conecta un piano MIDI
  let known = 0;
  onMidiState((st) => {
    if (st.devices.length > known && st.devices.length) toast(`🎹 Piano conectado: ${st.devices[st.devices.length - 1]}`);
    known = st.devices.length;
  });
}

function toast(text) {
  const t = $('midi-toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, 3000);
}

function applyVisualSettings() {
  stage.nameStyle = settings.noteNames;
  stage.letters = settings.showKeyLetters ? keyLetters() : {};
}

/** Empieza una canción. opts = { mode, speed, loop } */
export function startGame(song, opts) {
  go('play');
  session = { song, opts };
  free = null;
  const prepared = prepareSong(song);
  const midis = prepared.notes.map((n) => n.midi);
  const wide = window.innerWidth >= 1100;
  const need = keyboardRange(midis, 1, 5);
  const minOct = wide ? 3 : 2;
  let { start, octaves } = need;
  if (octaves < minOct) {
    start -= 12 * Math.ceil((minOct - octaves) / 2);
    octaves = minOct;
  }
  stage.onlyPiano = false;
  stage.resize();
  stage.setRange(start, octaves);
  stage.pressed.clear();
  stage.effects = [];
  // La tecla A del ordenador se asigna al Do más cercano a la melodía
  setKeyBase(Math.max(start, Math.floor(Math.min(...midis) / 12) * 12));
  applyVisualSettings();

  game = new Game(prepared, { ...opts, metronome: settings.metronome }, {
    autoOn: (m) => { noteOn(m, 0.7); stage.pressed.set(m, noteColor(m)); },
    autoOff: (m) => { noteOff(m); stage.pressed.delete(m); },
    click: (accent) => click(accent),
    judged: onJudged,
    finish: onFinish,
  });

  $('play-song-title').textContent = song.title;
  const mode = MODES[opts.mode];
  $('play-mode-label').textContent = `${mode.icon} ${mode.title} · ${Math.round(opts.speed * 100)} %` + (opts.loop ? ` · compases ${opts.loop.from}-${opts.loop.to}` : '');
  $('hud').hidden = opts.mode === 'listen';
  $('free-tools').hidden = true;
  $('pause-btn').hidden = false;
  $('staff').hidden = !settings.showStaff;
  $('lap').hidden = true;
  lastStaffKey = '';

  setInputHandler({
    on: (e) => {
      stage.pressed.set(e.midi, noteColor(e.midi));
      game?.press(e.midi);
    },
    off: (e) => { if (!game || game.mode !== 'listen') stage.pressed.delete(e.midi); },
    octave: (dir) => shiftKeys(dir),
  });
  loop();
}

function shiftKeys(dir) {
  const base = getKeyBase() + dir * 12;
  if (base < stage.start || base > stage.end - 12) return;
  setKeyBase(base);
  applyVisualSettings();
}

function onJudged(note, grade) {
  const c = note.midi != null ? noteColor(note.midi) : '#94a3b8';
  if (grade === 'perfect') stage.flash(note.midi, c, game.mode === 'rhythm' ? '¡Perfecto!' : null);
  else if (grade === 'good') stage.flash(note.midi, c, '¡Bien!');
  else if (grade === 'miss') stage.flash(note.midi, '#94a3b8', 'Fallo');
  else if (grade === 'wrong') stage.flash(note.midi, '#94a3b8', '¡Casi!');
}

function loop() {
  cancelAnimationFrame(raf);
  last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (game) {
      game.update(dt);
      stage.hints = new Set(game.hints());
      stage.draw({ time: game.time, notes: game.notes, waiting: game.waiting });
      updateOverlay();
    } else if (free) {
      stage.draw({ time: 0, notes: [] });
      stage.drawRising(free.trails, now / 1000);
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
}

function updateOverlay() {
  const cd = $('countdown');
  if (game.countdown > 0) {
    cd.hidden = false;
    cd.textContent = String(Math.ceil(game.countdown));
  } else if (game.time < game.rangeStart - 2 + 0.6 * game.speed && game.lap === 1) {
    cd.hidden = false;
    cd.textContent = '¡Ya!';
  } else cd.hidden = true;
  $('hud-score').textContent = game.stats.score;
  $('hud-combo').textContent = game.stats.combo;
  if (game.loop) {
    $('lap').hidden = false;
    $('lap').textContent = `🔁 Vuelta ${game.lap}`;
  }
  if (settings.showStaff) {
    const cur = game.currentNotes();
    const key = cur.join(',');
    if (key !== lastStaffKey) {
      lastStaffKey = key;
      drawStaff($('staff'), cur, settings.noteNames);
    }
  }
}

/** Pausa la partida si hay una en curso (por ejemplo, al abrir el menú). */
export function pauseIfPlaying() {
  if (game && !game.done && !game.paused) setPaused(true);
}

function setPaused(p) {
  if (!game || game.done) return;
  game.paused = p;
  $('pause-overlay').hidden = !p;
  if (p) allNotesOff();
}

/** Sale de la partida: de una canción vuelve a la lista de canciones; del Modo Libre, al inicio. */
export function exitPlay() {
  const wasFree = !!free;
  leavePlay();
  go(wasFree ? 'home' : 'songs');
}

/** Se llama al salir de la pantalla de juego. */
export function leavePlay() {
  cancelAnimationFrame(raf);
  allNotesOff();
  game = null;
  free = null;
  $('pause-overlay').hidden = true;
  stage.pressed.clear();
}

function onFinish(result) {
  const song = session.song;
  cancelAnimationFrame(raf);
  stage.pressed.clear();
  let isRecord = false;
  let medals = [];
  if (result.mode !== 'listen') {
    if (result.maxCombo > progress.stats.bestCombo && result.mode === 'rhythm') {
      progress.stats.bestCombo = result.maxCombo;
      saveProgress();
    }
    isRecord = recordResult(song.id, result);
    medals = checkMedals(builtInSongs(), LESSONS.length, { finishedAtSpeed: result.speed });
  }
  fanfare();
  setTimeout(() => showResults(song, result, isRecord, medals), 500);
}

function showResults(song, r, isRecord, medals) {
  game = null;
  go('results');
  const listen = r.mode === 'listen';
  $('res-title').textContent = listen ? '¡Ya conoces la canción!' : r.stars === 3 ? '¡Fantástico!' : r.stars === 2 ? '¡Muy bien!' : '¡Canción terminada!';
  $('res-stars').innerHTML = listen ? '🎧' : [1, 2, 3].map((i) => `<span class="${i <= r.stars ? '' : 'off'}">⭐</span>`).join('');
  $('res-record').hidden = !isRecord || listen;
  const stats = [];
  if (r.mode === 'rhythm') {
    stats.push(['Precisión', Math.round(r.accuracy * 100) + ' %'], ['Perfecto', r.perfect], ['Bien', r.good], ['Fallos', r.miss], ['Mejor racha', r.maxCombo], ['Puntos', r.score]);
  } else if (r.mode === 'learn') {
    stats.push(['Precisión', Math.round(r.accuracy * 100) + ' %'], ['Notas acertadas', r.correct], ['Intentos fallidos', r.wrong], ['Mejor racha', r.maxCombo]);
  } else {
    stats.push(['Notas', r.total]);
  }
  $('res-stats').innerHTML = stats.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('');
  const worst = r.worst.filter((w) => w.count > 0);
  $('res-worst').innerHTML = worst.length
    ? '<small class="muted" style="width:100%">Notas que más te cuestan:</small>' +
      worst.map((w) => `<span class="note-chip" style="background:${noteColor(w.midi)}">${displayName(w.midi, settings.noteNames === 'letters' ? 'letters' : 'solfege')} ×${w.count}</span>`).join('')
    : '';
  const worstName = worst[0] ? displayName(worst[0].midi, settings.noteNames === 'letters' ? 'letters' : 'solfege') : null;
  $('res-tip').textContent = listen
    ? 'Ahora prueba el Modo Aprender: la canción esperará a que encuentres cada nota.'
    : tipFor({ mode: r.mode, accuracy: r.accuracy, worst: worstName });
  $('res-medals').innerHTML = medals.map((m) => `<div class="medal-new">${m.icon} ¡Nueva medalla! ${m.title}</div>`).join('');
}

// ---------- Modo Libre ----------
export function startFree() {
  session = null;
  game = null;
  const wide = window.innerWidth >= 1100;
  const octaves = wide ? 3 : 2;
  free = { trails: [], start: wide ? 48 : 60, octaves };
  stage.onlyPiano = false;
  stage.resize();
  stage.setRange(free.start, octaves);
  stage.pressed.clear();
  stage.hints.clear();
  setKeyBase(free.start + (wide ? 12 : 0));
  applyVisualSettings();
  $('play-song-title').textContent = 'Modo libre';
  $('play-mode-label').textContent = '🎨 Toca lo que quieras y descubre melodías';
  $('hud').hidden = true;
  $('free-tools').hidden = false;
  $('pause-btn').hidden = true;
  $('staff').hidden = !settings.showStaff;
  $('countdown').hidden = true;
  $('lap').hidden = true;
  updateOctLabel();
  if (settings.showStaff) drawStaff($('staff'), [], settings.noteNames);
  const held = new Map();
  setInputHandler({
    on: (e) => {
      stage.pressed.set(e.midi, noteColor(e.midi));
      const trail = { midi: e.midi, t0: performance.now() / 1000, t1: null };
      free.trails.push(trail);
      held.set(e.midi, trail);
      if (free.trails.length > 200) free.trails.shift();
      progress.stats.freeNotes += 1;
      if (progress.stats.freeNotes % 10 === 0) {
        saveProgress();
        const m = checkMedals(builtInSongs(), LESSONS.length);
        m.forEach((x) => toast(`${x.icon} ¡Nueva medalla! ${x.title}`));
      }
      if (settings.showStaff) drawStaff($('staff'), [e.midi], settings.noteNames);
    },
    off: (e) => {
      stage.pressed.delete(e.midi);
      const t = held.get(e.midi);
      if (t) t.t1 = performance.now() / 1000;
      held.delete(e.midi);
    },
    octave: (dir) => shiftFree(dir),
  });
  loop();
}

function shiftFree(dir) {
  if (!free) return;
  const next = free.start + dir * 12;
  if (next < 24 || next + free.octaves * 12 > 108) return;
  allNotesOff();
  stage.pressed.clear();
  free.start = next;
  free.trails = [];
  stage.setRange(next, free.octaves);
  setKeyBase(next + (free.octaves === 3 ? 12 : 0));
  applyVisualSettings();
  updateOctLabel();
}

function updateOctLabel() {
  const o = Math.floor(free.start / 12) - 1;
  $('oct-label').textContent = `Do${o} – Do${o + free.octaves}`;
}
