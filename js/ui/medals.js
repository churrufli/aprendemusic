// Pantalla "Mis medallas".

import { MEDALS } from '../core/medals.js';
import { progress } from '../core/storage.js';
import { builtInSongs } from '../core/library.js';

export function renderMedals() {
  const won = MEDALS.filter((m) => progress.medals[m.id]).length;
  const songs = builtInSongs();
  const done = songs.filter((s) => progress.songs[s.id]?.completed).length;
  const stars = songs.reduce((sum, s) => sum + (progress.songs[s.id]?.stars || 0), 0);
  document.getElementById('medal-summary').textContent =
    `${won} de ${MEDALS.length} medallas · ${done} de ${songs.length} canciones · ${stars} de ${songs.length * 3} estrellas`;
  document.getElementById('medal-grid').innerHTML = MEDALS.map((m) => {
    const ok = !!progress.medals[m.id];
    return `<div class="medal ${ok ? '' : 'locked'}"><div class="m-ico">${m.icon}</div><b>${m.title}</b><p>${m.desc}</p></div>`;
  }).join('');
}
