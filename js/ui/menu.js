// Menú general (☰): instalar la app, pantalla completa, ajustes y volver al inicio.

import { go, currentScreen } from '../app.js';
import { pauseIfPlaying } from './play.js';

const $ = (id) => document.getElementById(id);
let installEvent = null; // evento beforeinstallprompt (Chrome, Edge, Android)

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;
const fsSupported = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);

export function initMenu() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // lo mostramos nosotros desde el menú
    installEvent = e;
  });
  window.addEventListener('appinstalled', () => { installEvent = null; });

  $('menu-btn').addEventListener('click', () => ($('menu').hidden ? openMenu() : closeMenu()));
  $('menu-backdrop').addEventListener('click', closeMenu);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('menu').hidden) closeMenu(); });

  $('menu-install').addEventListener('click', install);
  $('menu-fullscreen').addEventListener('click', () => { toggleFullscreen(); closeMenu(); });
  $('menu-settings').addEventListener('click', () => { closeMenu(); go('settings'); });
  $('menu-home').addEventListener('click', () => { closeMenu(); go('home'); });
  document.addEventListener('fullscreenchange', updateLabels);
  document.addEventListener('webkitfullscreenchange', updateLabels);
}

function openMenu() {
  pauseIfPlaying();
  updateLabels();
  $('menu-install-hint').hidden = true;
  $('menu').hidden = false;
  $('menu-backdrop').hidden = false;
  $('menu-btn').setAttribute('aria-expanded', 'true');
}

function closeMenu() {
  $('menu').hidden = true;
  $('menu-backdrop').hidden = true;
  $('menu-btn').setAttribute('aria-expanded', 'false');
}

function updateLabels() {
  // "Instalar" solo si aún no está instalada
  $('menu-install').hidden = isStandalone();
  $('menu-fullscreen').hidden = !fsSupported();
  $('menu-fullscreen-label').textContent = fsElement() ? 'Salir de pantalla completa' : 'Pantalla completa';
  $('menu-home').hidden = currentScreen() === 'home';
}

async function install() {
  const hint = $('menu-install-hint');
  if (installEvent) {
    installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    installEvent = null;
    if (outcome === 'accepted') closeMenu();
    return;
  }
  // Sin aviso automático del navegador: explicamos cómo hacerlo a mano
  hint.textContent = isIOS()
    ? 'En iPhone o iPad: pulsa el botón Compartir (el cuadrado con la flecha) y elige «Añadir a pantalla de inicio».'
    : 'Abre el menú del navegador (⋮) y elige «Instalar aplicación» o «Añadir a pantalla de inicio».';
  hint.hidden = false;
}

function toggleFullscreen() {
  const el = document.documentElement;
  if (fsElement()) {
    (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  } else {
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    const p = req.call(el, { navigationUI: 'hide' });
    // En móviles, al jugar conviene horizontal (si el navegador lo permite)
    if (p?.then) p.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
  }
}
