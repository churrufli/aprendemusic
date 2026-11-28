// Service worker: guarda la app en caché para que funcione sin conexión.
// Cambia VERSION cuando publiques cambios para que los dispositivos descarguen la versión nueva.
const VERSION = 'musiqueo-v10';

const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'js/app.js',
  'js/core/audio.js',
  'js/core/game.js',
  'js/core/input.js',
  'js/core/instruments.js',
  'js/core/library.js',
  'js/core/medals.js',
  'js/core/midi-convert.js',
  'js/core/music.js',
  'js/core/scoring.js',
  'js/core/storage.js',
  'js/core/zip.js',
  'js/ui/instrument-picker.js',
  'js/ui/lessons.js',
  'js/ui/menu.js',
  'js/ui/medals.js',
  'js/ui/play.js',
  'js/ui/settings.js',
  'js/ui/songs.js',
  'js/ui/stage.js',
  'js/ui/staff.js',
  'songs/index.json',
  'songs/clementine.json',
  'songs/lavenders-blue.json',
  'songs/o-tannenbaum.json',
  'songs/auld-lang-syne.json',
  'songs/yankee-doodle.json',
  'songs/baa-baa.json',
  'songs/old-macdonald.json',
  'songs/amazing-grace.json',
  'songs/noche-paz.json',
  'songs/korobeiniki.json',
  'songs/oh-susanna.json',
  'songs/hot-cross-buns.json',
  'songs/row-row.json',
  'songs/london-bridge.json',
  'songs/beethoven-woo59-fur-elise.json',
  'songs/debussy-l75-clair-de-lune.json',
  'songs/debussy-l66-arabesque-1.json',
  'songs/chopin-op28-4-prelude.json',
  'songs/beethoven-op13-pathetique-2.json',
  'songs/escala-do.json',
  'songs/estrellita.json',
  'songs/corderito.json',
  'songs/luna.json',
  'songs/frere-jacques.json',
  'songs/cumpleanos.json',
  'songs/himno-alegria.json',
  'songs/jingle-bells.json',
  'songs/estrellita-acordes.json',
  'songs/para-elisa.json',
  'songs/bach-preludio-do.json',
  'vendor/tonejs-midi/Midi.js',
  'vendor/fonts/nunito-latin-400-normal.woff2',
  'vendor/fonts/nunito-latin-700-normal.woff2',
  'vendor/fonts/nunito-latin-800-normal.woff2',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Red primero (para recibir actualizaciones) y caché si no hay conexión.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
