// Selector de instrumento: rejilla en Ajustes y desplegable en la pantalla de juego.

import { INSTRUMENTS } from '../core/instruments.js';
import { setInstrument, noteOn, noteOff, initAudio } from '../core/audio.js';
import { settings, saveSettings } from '../core/storage.js';

const $ = (id) => document.getElementById(id);

export function chooseInstrument(id, preview = false) {
  settings.instrument = id;
  saveSettings();
  setInstrument(id);
  syncPickers();
  if (preview) {
    // Pequeña muestra: Do - Mi - Sol
    initAudio();
    [60, 64, 67].forEach((m, i) => setTimeout(() => {
      noteOn(m, 0.75);
      setTimeout(() => noteOff(m), 260);
    }, i * 170));
  }
}

export function initInstrumentPickers() {
  setInstrument(settings.instrument);
  $('instrument-grid').innerHTML = INSTRUMENTS.map((i) =>
    `<button type="button" data-instrument="${i.id}"><span class="i-ico">${i.icon}</span>${i.name}<small>${i.desc}</small></button>`).join('');
  $('instrument-grid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-instrument]');
    if (b) chooseInstrument(b.dataset.instrument, true);
  });
  $('instrument-select').innerHTML = INSTRUMENTS.map((i) => `<option value="${i.id}">${i.icon} ${i.name}</option>`).join('');
  $('instrument-select').addEventListener('change', (e) => {
    chooseInstrument(e.target.value, true);
    e.target.blur(); // para que las teclas vuelvan a tocar el piano
  });
  syncPickers();
}

function syncPickers() {
  document.querySelectorAll('[data-instrument]').forEach((b) => b.classList.toggle('active', b.dataset.instrument === settings.instrument));
  $('instrument-select').value = settings.instrument;
}
