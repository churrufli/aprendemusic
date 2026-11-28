// Pantalla de Ajustes: volumen, nombres de notas, velocidad, letras, pentagrama, metrónomo y MIDI.

import { settings, saveSettings, resetProgress } from '../core/storage.js';
import { setVolume, setMuted } from '../core/audio.js';
import { onMidiState, midiState, enableMidi } from '../core/input.js';

const $ = (id) => document.getElementById(id);

export function initSettings() {
  const form = $('settings-form');
  form.addEventListener('input', (e) => {
    const el = e.target;
    if (!el.name) return;
    settings[el.name] = el.type === 'checkbox' ? el.checked : Number(el.value);
    if (el.name === 'volume') setVolume(settings.volume);
    if (el.name === 'muted') setMuted(settings.muted);
    saveSettings();
  });
  form.querySelectorAll('.segmented').forEach((seg) => {
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-value]');
      if (!b) return;
      const key = seg.dataset.name;
      settings[key] = key === 'speed' ? Number(b.dataset.value) : b.dataset.value;
      saveSettings();
      renderSettings();
    });
  });
  $('reset-progress').addEventListener('click', () => { $('reset-confirm').hidden = false; });
  $('reset-no').addEventListener('click', () => { $('reset-confirm').hidden = true; });
  $('reset-yes').addEventListener('click', () => {
    resetProgress();
    $('reset-confirm').hidden = true;
    $('reset-progress').textContent = 'Progreso borrado ✓';
  });
  onMidiState(renderMidi);
}

export function renderSettings() {
  const form = $('settings-form');
  form.volume.value = settings.volume;
  form.muted.checked = settings.muted;
  form.showKeyLetters.checked = settings.showKeyLetters;
  form.showStaff.checked = settings.showStaff;
  form.metronome.checked = settings.metronome;
  form.querySelectorAll('.segmented').forEach((seg) => {
    const val = String(settings[seg.dataset.name]);
    seg.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.value === val));
  });
  $('reset-progress').textContent = 'Borrar progreso';
  renderMidi(midiState);
}

function renderMidi(st) {
  const el = $('midi-status');
  if (!st.supported) {
    el.textContent = 'Este navegador no puede usar pianos MIDI (por ejemplo, Safari en iPad). ¡No pasa nada! Puedes tocar con la pantalla o con el teclado. Para usar un piano MIDI, prueba con Chrome o Edge en un ordenador o en Android.';
  } else if (st.error) {
    el.innerHTML = '';
    el.append(st.error + ' ');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'link';
    b.textContent = 'Volver a intentarlo';
    b.onclick = () => { st.error = null; st.access = null; enableMidi(); };
    el.append(b);
  } else if (st.devices.length) {
    el.textContent = `✅ Conectado: ${st.devices.join(', ')}`;
  } else {
    el.textContent = 'Conecta un piano o teclado MIDI por USB y se detectará solo.';
  }
}
