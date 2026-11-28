// Entrada: teclado del ordenador y pianos MIDI (Web MIDI API).
// La entrada táctil/ratón la gestiona el piano dibujado en canvas (ver ui/piano.js).

/**
 * Mapa de teclas físicas (event.code, independiente del idioma del teclado)
 * a semitonos por encima del primer Do asignado.
 * Fila central = teclas blancas, fila superior = teclas negras.
 */
export const KEY_MAP = {
  KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7,
  KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14,
  KeyP: 15, Semicolon: 16, Quote: 17, BracketRight: 18, Backslash: 19,
};

/** Letra que se muestra sobre cada tecla (teclado español: ; es Ñ). */
export const KEY_LABELS = {
  KeyA: 'A', KeyW: 'W', KeyS: 'S', KeyE: 'E', KeyD: 'D', KeyF: 'F', KeyT: 'T', KeyG: 'G',
  KeyY: 'Y', KeyH: 'H', KeyU: 'U', KeyJ: 'J', KeyK: 'K', KeyO: 'O', KeyL: 'L',
  KeyP: 'P', Semicolon: 'Ñ', Quote: '´', BracketRight: '+', Backslash: 'Ç',
};

const listeners = new Set();
let keyBase = 60; // Do al que se asigna la tecla A
const heldKeys = new Map(); // code -> midi

/** Suscribe una función a los eventos de entrada: fn({ type: 'on'|'off', midi, velocity, source }). */
export function onInput(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emit(evt) {
  listeners.forEach((fn) => fn(evt));
}

export function setKeyBase(midi) { keyBase = midi; }
export function getKeyBase() { return keyBase; }

/** Devuelve { midi: letra } para pintar las letras en las teclas. */
export function keyLetters() {
  const out = {};
  for (const [code, off] of Object.entries(KEY_MAP)) out[keyBase + off] = KEY_LABELS[code];
  return out;
}

let keyboardEnabled = false;
export function enableKeyboard() {
  if (keyboardEnabled) return;
  keyboardEnabled = true;
  window.addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, select, textarea')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Z / X bajan o suben la octava asignada al teclado
    if (e.code === 'KeyZ' || e.code === 'KeyX') {
      emit({ type: 'octave', dir: e.code === 'KeyZ' ? -1 : 1 });
      return;
    }
    if (!(e.code in KEY_MAP) || e.repeat) return;
    e.preventDefault();
    const midi = keyBase + KEY_MAP[e.code];
    heldKeys.set(e.code, midi);
    emit({ type: 'on', midi, velocity: 0.8, source: 'keyboard' });
  });
  window.addEventListener('keyup', (e) => {
    const midi = heldKeys.get(e.code);
    if (midi === undefined) return;
    heldKeys.delete(e.code);
    emit({ type: 'off', midi, source: 'keyboard' });
  });
  window.addEventListener('blur', () => {
    heldKeys.forEach((midi) => emit({ type: 'off', midi, source: 'keyboard' }));
    heldKeys.clear();
  });
}

// ---------- MIDI ----------
export const midiState = { supported: 'requestMIDIAccess' in navigator, devices: [], error: null };
const midiStateListeners = new Set();
export const onMidiState = (fn) => { midiStateListeners.add(fn); fn(midiState); };

/** Pide acceso a MIDI y escucha todos los dispositivos conectados (también los que se conecten después). */
export async function enableMidi() {
  if (!midiState.supported || midiState.access) return midiState;
  try {
    const access = await navigator.requestMIDIAccess();
    midiState.access = access;
    const bind = () => {
      midiState.devices = [];
      access.inputs.forEach((input) => {
        midiState.devices.push(input.name || 'Piano MIDI');
        input.onmidimessage = handleMidiMessage;
      });
      midiStateListeners.forEach((fn) => fn(midiState));
    };
    access.onstatechange = bind;
    bind();
  } catch (err) {
    midiState.error = 'No se pudo acceder al MIDI. Revisa los permisos del navegador.';
    midiStateListeners.forEach((fn) => fn(midiState));
  }
  return midiState;
}

function handleMidiMessage(msg) {
  const [status, note, vel] = msg.data;
  const cmd = status & 0xf0;
  if (cmd === 0x90 && vel > 0) emit({ type: 'on', midi: note, velocity: vel / 127, source: 'midi' });
  else if (cmd === 0x80 || (cmd === 0x90 && vel === 0)) emit({ type: 'off', midi: note, source: 'midi' });
}
