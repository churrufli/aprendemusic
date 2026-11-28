// Pantalla "Elige una canción": tarjetas, ficha de la canción e importación de MIDI.

import { allSongs, DIFFICULTIES, CATEGORIES, songDuration, addImported, removeImported } from '../core/library.js';
import { songProgress, settings, progress, saveProgress } from '../core/storage.js';
import { MODES } from '../core/game.js';
import { barCount, keyboardRange, noteToMidi } from '../core/music.js';
import { describeTracks, guessMelodyTracks, autoTranspose, convertTrack } from '../core/midi-convert.js';
import { noteOn, noteOff, initAudio } from '../core/audio.js';
import { startGame } from './play.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let filter = 'all';
let selected = null;
let choice = { mode: 'learn', speed: 1 };

export function initSongs() {
  document.querySelectorAll('[data-filter]').forEach((b) =>
    b.addEventListener('click', () => {
      filter = b.dataset.filter;
      document.querySelectorAll('[data-filter]').forEach((x) => x.classList.toggle('active', x === b));
      renderSongs();
    }));
  document.querySelectorAll('.overlay [data-close]').forEach((b) =>
    b.addEventListener('click', () => { b.closest('.overlay').hidden = true; }));
  document.querySelectorAll('#song-dialog, #import-dialog').forEach((o) =>
    o.addEventListener('click', (e) => { if (e.target === o) o.hidden = true; }));

  // Modos
  $('sd-modes').innerHTML = Object.values(MODES)
    .map((m) => `<button type="button" data-mode="${m.id}"><span class="m-ico">${m.icon}</span><span>${m.title}<small>${m.desc}</small></span></button>`)
    .join('');
  $('sd-modes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (!b) return;
    choice.mode = b.dataset.mode;
    syncChoice();
  });
  $('sd-speed').addEventListener('click', (e) => {
    const b = e.target.closest('[data-value]');
    if (!b) return;
    choice.speed = Number(b.dataset.value);
    syncChoice();
  });
  $('sd-loop').addEventListener('change', () => { $('sd-loop-range').hidden = !$('sd-loop').checked; });
  $('sd-play').addEventListener('click', play);
  $('sd-delete').addEventListener('click', () => {
    if (!selected?.imported) return;
    if ($('sd-delete').dataset.confirm !== '1') {
      $('sd-delete').dataset.confirm = '1';
      $('sd-delete').textContent = '¿Seguro? Pulsa otra vez';
      return;
    }
    removeImported(selected.id);
    $('song-dialog').hidden = true;
    renderSongs();
  });

  initImport();
}

function syncChoice() {
  $('sd-modes').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.mode === choice.mode));
  $('sd-speed').querySelectorAll('button').forEach((b) => b.classList.toggle('active', Number(b.dataset.value) === choice.speed));
}

function starsHtml(n) {
  return `<span class="mini-stars" aria-label="${n} estrellas">${[1, 2, 3].map((i) => `<span class="${i <= n ? '' : 'off'}">★</span>`).join('')}</span>`;
}

export function renderSongs() {
  const order = { facil: 0, media: 1, dificil: 2 };
  const list = allSongs()
    .filter((s) => filter === 'all' || (filter === 'mine' ? s.imported : s.difficulty === filter && !s.imported))
    .sort((a, b) => (a.imported ? 1 : 0) - (b.imported ? 1 : 0) || order[a.difficulty] - order[b.difficulty]);
  const grid = $('song-grid');
  if (!list.length) {
    grid.innerHTML = filter === 'mine'
      ? `<div class="empty">
          <p>Aún no has importado canciones.</p>
          <p>Puedes subir <b>archivos MIDI</b> (.mid) o un <b>.zip</b> con archivos MIDI dentro. Puedes elegir varios a la vez.</p>
          <button class="primary-btn" onclick="document.getElementById('midi-file').click()">📂 Importar canciones</button>
        </div>`
      : '<p class="empty">No hay canciones aquí.</p>';
    return;
  }
  grid.innerHTML = list.map((s) => {
    const d = DIFFICULTIES[s.difficulty] || DIFFICULTIES.media;
    const p = songProgress(s.id);
    return `<button class="song-card" data-id="${esc(s.id)}">
      <span class="s-icon">${esc(s.icon || '🎵')}</span>
      <span>
        <span class="s-title">${esc(s.title)}</span>
        <span class="s-meta"><span class="badge" style="background:${d.color}">${d.label}</span>${starsHtml(p.stars)}</span>
      </span>
    </button>`;
  }).join('');
  grid.querySelectorAll('.song-card').forEach((c) => c.addEventListener('click', () => openSong(c.dataset.id)));
}

function openSong(id) {
  selected = allSongs().find((s) => s.id === id);
  if (!selected) return;
  const s = selected;
  const p = songProgress(s.id);
  $('sd-icon').textContent = s.icon || '🎵';
  $('sd-title').textContent = s.title;
  $('sd-author').textContent = s.author || '';
  $('sd-info').textContent = s.info || '';
  $('sd-info').hidden = !s.info;
  const dur = songDuration(s);
  const meta = [
    ['Dificultad', (DIFFICULTIES[s.difficulty] || DIFFICULTIES.media).label],
    ['Categoría', CATEGORIES[s.category] || s.category],
    ['Duración', `${Math.floor(dur / 60)}:${String(dur % 60).padStart(2, '0')}`],
    ['Tempo', `${s.tempo} pulsos/min`],
    ['Notas', s.notes.length],
    ['Instrumento', s.instrument || 'Piano'],
    ['Licencia', s.license],
    ['Procedencia', s.source],
    ['Tu récord', p.bestScore ? `${p.bestScore} puntos` : '—'],
  ];
  $('sd-meta').innerHTML = meta.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');
  const bars = barCount(s);
  $('sd-from').max = bars;
  $('sd-to').max = bars;
  $('sd-from').value = 1;
  $('sd-to').value = Math.min(bars, 2);
  $('sd-loop').checked = false;
  $('sd-loop-range').hidden = true;
  $('sd-delete').hidden = !s.imported;
  $('sd-delete').dataset.confirm = '';
  $('sd-delete').textContent = 'Borrar';
  choice = { mode: p.completed ? 'rhythm' : 'learn', speed: settings.speed };
  syncChoice();
  $('song-dialog').hidden = false;
}

function play() {
  if (!selected) return;
  let loop = null;
  if ($('sd-loop').checked) {
    const bars = barCount(selected);
    let from = Math.max(1, Math.min(bars, Number($('sd-from').value) || 1));
    let to = Math.max(from, Math.min(bars, Number($('sd-to').value) || from));
    loop = { from, to };
  }
  $('song-dialog').hidden = true;
  startGame(selected, { mode: choice.mode, speed: choice.speed, loop });
}

// ---------- Importar canciones (MIDI sueltos o .zip con MIDI) ----------
let parsed = null;
let transpose = 0;

function initImport() {
  $('import-btn').addEventListener('click', () => $('midi-file').click());
  $('midi-file').addEventListener('change', async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    if (!files.length) return;
    // Un solo .mid: diálogo detallado. Varios archivos o un .zip: importación por lotes (pack).
    if (files.length > 1 || /\.zip$/i.test(files[0].name)) {
      importBatch(files);
      return;
    }
    const file = files[0];
    try {
      const Midi = await loadMidiLib();
      parsed = new Midi(await file.arrayBuffer());
    } catch (err) {
      console.error(err);
      showImportError('No se pudo leer el archivo. ¿Seguro que es un MIDI (.mid)?');
      return;
    }
    const tracks = describeTracks(parsed);
    if (!tracks.length) {
      showImportError('Este archivo no tiene notas que se puedan tocar.');
      return;
    }
    $('imp-error').hidden = true;
    $('imp-save').disabled = false;
    $('imp-name').value = (parsed.header.name || file.name.replace(/\.midi?$/i, '')).slice(0, 60);
    const suggested = guessMelodyTracks(parsed, tracks);
    $('imp-tracks').innerHTML = tracks
      .sort((x, y) => (suggested.includes(y.index) ? 1 : 0) - (suggested.includes(x.index) ? 1 : 0) || x.index - y.index)
      .map((t) => `<label class="track-row${suggested.includes(t.index) ? ' on' : ''}">
          <input type="checkbox" value="${t.index}" ${suggested.includes(t.index) ? 'checked' : ''}>
          <span class="t-name">${esc(t.name)}${suggested.includes(t.index) ? ' ⭐' : ''}<small>${esc(t.instrument || 'Instrumento')} · ${t.count} notas</small></span>
          <button type="button" class="icon-btn" data-preview="${t.index}" aria-label="Escuchar esta pista">▶</button>
        </label>`)
      .join('');
    autoFit();
    $('import-dialog').hidden = false;
  });
  $('imp-tracks').addEventListener('change', (e) => {
    e.target.closest('.track-row')?.classList.toggle('on', e.target.checked);
    autoFit();
  });
  $('imp-tracks').addEventListener('click', (e) => {
    const b = e.target.closest('[data-preview]');
    if (!b) return;
    e.preventDefault();
    preview(convertTrack(parsed, [Number(b.dataset.preview)], { transpose, simplify: true, fit: $('imp-fit').checked }));
  });
  $('imp-preview').addEventListener('click', () => preview(currentSong()));
  $('imp-simplify').addEventListener('change', updateSummary);
  $('imp-fit').addEventListener('change', updateSummary);
  document.querySelectorAll('#import-dialog [data-close]').forEach((b) => b.addEventListener('click', stopPreview));
  $('imp-auto').addEventListener('click', autoFit);
  $('imp-tdown').addEventListener('click', () => { transpose -= 1; updateSummary(); });
  $('imp-tup').addEventListener('click', () => { transpose += 1; updateSummary(); });
  $('imp-save').addEventListener('click', () => {
    if (!selectedTracks().length) return;
    stopPreview();
    const song = currentSong($('imp-name').value.trim() || 'Mi canción');
    if (!addImported(song)) {
      showImportError('No queda espacio en el navegador. Borra alguna canción importada y vuelve a probar.');
      return;
    }
    progress.stats.imported += 1;
    saveProgress();
    $('import-dialog').hidden = true;
    filter = 'mine';
    document.querySelectorAll('[data-filter]').forEach((x) => x.classList.toggle('active', x.dataset.filter === 'mine'));
    renderSongs();
  });
}

/**
 * Importa varios MIDI o packs .zip de una vez.
 * Un pack puede incluir «musiqueo-pack.json» con título, categoría, dificultad, pista y transposición de cada canción.
 */
async function importBatch(files) {
  showBatchStatus('Importando…');
  const entries = []; // { name, data, meta }
  let manifest = {};
  try {
    for (const f of files) {
      if (/\.zip$/i.test(f.name)) {
        const { readZip } = await import('../core/zip.js');
        const inner = await readZip(await f.arrayBuffer());
        const man = inner.find((x) => /(^|\/)musiqueo-pack\.json$/i.test(x.name));
        if (man) manifest = parseManifest(new TextDecoder().decode(man.data));
        inner.filter((x) => /\.midi?$/i.test(x.name)).forEach((x) => entries.push({ name: x.name.split('/').pop(), data: x.data }));
      } else if (/\.midi?$/i.test(f.name)) {
        entries.push({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) });
      }
    }
  } catch (err) {
    console.error(err);
    showBatchStatus('No se pudo abrir el archivo .zip. Prueba a seleccionar los .mid directamente.', true);
    return;
  }
  if (!entries.length) {
    showBatchStatus('No se ha encontrado ningún archivo MIDI (.mid).', true);
    return;
  }
  const Midi = await loadMidiLib();
  const ok = [], failed = [];
  for (const entry of entries) {
    const meta = manifest[entry.name.toLowerCase()] || {};
    try {
      const midi = new Midi(entry.data);
      const tracks = describeTracks(midi);
      if (!tracks.length) throw new Error('sin notas');
      // "track" del manifiesto puede ser un número o una lista; si no, la app elige las pistas de melodía
      const wanted = [].concat(meta.track ?? []).filter((i) => tracks.some((t) => t.index === i));
      const track = wanted.length ? wanted : guessMelodyTracks(midi, tracks);
      const transpose = Number.isFinite(meta.transpose) ? meta.transpose : autoTranspose(track.flatMap((i) => midi.tracks[i].notes.map((n) => n.midi)));
      const song = convertTrack(midi, track, {
        title: meta.title || entry.name.replace(/\.midi?$/i, '').replace(/[_-]+/g, ' '),
        transpose,
        simplify: meta.simplify !== false,
        fit: meta.fit !== false,
      });
      song.id += '-' + ok.length;
      if (meta.category) song.category = meta.category;
      if (['facil', 'media', 'dificil'].includes(meta.difficulty)) song.difficulty = meta.difficulty;
      if (meta.icon) song.icon = meta.icon;
      if (meta.author) song.author = meta.author;
      if (!addImported(song)) { failed.push(entry.name + ' (sin espacio)'); break; }
      ok.push(song.title);
    } catch (err) {
      failed.push(entry.name);
    }
  }
  if (ok.length) {
    progress.stats.imported += ok.length;
    saveProgress();
  }
  filter = 'mine';
  document.querySelectorAll('[data-filter]').forEach((x) => x.classList.toggle('active', x.dataset.filter === 'mine'));
  renderSongs();
  showBatchStatus(
    `✅ ${ok.length} ${ok.length === 1 ? 'canción importada' : 'canciones importadas'}.` +
    (failed.length ? ` No se pudieron leer: ${failed.join(', ')}.` : ''),
    !ok.length,
  );
}

/** Convierte musiqueo-pack.json en un mapa nombre-de-archivo → datos. */
function parseManifest(text) {
  try {
    const json = JSON.parse(text);
    const map = {};
    (json.songs || []).forEach((s) => { if (s.file) map[String(s.file).toLowerCase()] = s; });
    return map;
  } catch {
    return {};
  }
}

function showBatchStatus(msg, isError = false) {
  const grid = $('song-grid');
  let box = document.getElementById('batch-status');
  if (!box) {
    box = document.createElement('p');
    box.id = 'batch-status';
    box.className = 'banner';
    grid.parentNode.insertBefore(box, grid);
  }
  box.textContent = msg;
  box.style.color = isError ? '#b91c1c' : '';
  clearTimeout(showBatchStatus.t);
  showBatchStatus.t = setTimeout(() => box.remove(), 8000);
}

function showImportError(msg) {
  $('imp-error').textContent = msg;
  $('imp-error').hidden = false;
  $('imp-save').disabled = true;
  $('imp-tracks').innerHTML = '';
  $('imp-summary').textContent = '';
  $('import-dialog').hidden = false;
}

/** Carga @tonejs/midi (incluida en /vendor) solo cuando hace falta. */
function loadMidiLib() {
  // El archivo UMD publica la clase como window.Midi
  const get = () => (typeof window.Midi === 'function' ? window.Midi : window.Midi?.Midi);
  if (get()) return Promise.resolve(get());
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = new URL('../../vendor/tonejs-midi/Midi.js', import.meta.url).href;
    s.onload = () => (get() ? resolve(get()) : reject(new Error('Midi no disponible')));
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

function selectedTracks() {
  return [...$('imp-tracks').querySelectorAll('input:checked')].map((i) => Number(i.value));
}

function currentSong(title) {
  return convertTrack(parsed, selectedTracks(), {
    title, transpose, simplify: $('imp-simplify').checked, fit: $('imp-fit').checked,
  });
}

function autoFit() {
  if (!parsed) return;
  const sel = selectedTracks();
  transpose = autoTranspose(sel.flatMap((i) => parsed.tracks[i].notes.map((n) => n.midi)));
  updateSummary();
}

function updateSummary() {
  if (!parsed) return;
  $('imp-transpose').textContent = (transpose > 0 ? '+' : '') + transpose;
  const sel = selectedTracks();
  $('imp-save').disabled = !sel.length;
  if (!sel.length) {
    $('imp-summary').textContent = 'Marca al menos una pista.';
    return;
  }
  const song = currentSong();
  const midis = song.notes.map((n) => noteToMidi(n.p));
  const r = keyboardRange(midis, 1, 8);
  $('imp-summary').textContent = `${song.notes.length} notas · ${song.tempo} pulsos/min · necesita ${r.octaves} ${r.octaves === 1 ? 'octava' : 'octavas'} de teclado` +
    (r.octaves > 3 ? '. Es muy amplia: activa «Que quepa en el teclado».' : '.');
}

// ---------- Escuchar antes de guardar ----------
let previewTimers = [];

function stopPreview() {
  previewTimers.forEach(clearTimeout);
  previewTimers = [];
}

/** Toca los primeros 15 segundos de la canción convertida. */
function preview(song) {
  stopPreview();
  initAudio();
  const spb = 60 / song.tempo;
  song.notes.forEach((n) => {
    const at = n.t * spb;
    if (at > 15) return;
    const m = noteToMidi(n.p);
    previewTimers.push(setTimeout(() => noteOn(m, 0.7), at * 1000));
    previewTimers.push(setTimeout(() => noteOff(m), (at + Math.min(n.d * spb, 1.5)) * 1000));
  });
}
