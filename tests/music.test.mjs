import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noteToMidi, midiToNote, isBlack, displayName, keyboardRange, prepareSong, barCount, noteColor } from '../js/core/music.js';

test('noteToMidi y midiToNote son inversas', () => {
  assert.equal(noteToMidi('C4'), 60);
  assert.equal(noteToMidi('A4'), 69);
  assert.equal(noteToMidi('F#5'), 78);
  assert.equal(noteToMidi('Bb3'), 58);
  assert.ok(Number.isNaN(noteToMidi('H2')));
  for (let m = 21; m <= 108; m++) assert.equal(noteToMidi(midiToNote(m)), m);
});

test('teclas negras y nombres', () => {
  assert.equal(isBlack(61), true);
  assert.equal(isBlack(60), false);
  assert.equal(displayName(60), 'Do');
  assert.equal(displayName(67, 'letters'), 'G');
  assert.equal(displayName(66), 'Fa#');
});

test('colores fijos por nota', () => {
  assert.equal(noteColor(60), '#ef4444'); // Do rojo
  assert.equal(noteColor(72), '#ef4444');
  assert.equal(noteColor(71), '#9333ea'); // Si violeta
  assert.match(noteColor(61), /^#[0-9a-f]{6}$/);
});

test('keyboardRange empieza en Do y cubre todas las notas', () => {
  const r = keyboardRange([62, 79]);
  assert.equal(r.start, 60);
  assert.ok(r.start + r.octaves * 12 >= 79);
  assert.deepEqual(keyboardRange([55, 64]), { start: 48, octaves: 2 });
});

test('prepareSong convierte pulsos a segundos', () => {
  const s = prepareSong({ tempo: 120, notes: [{ p: 'E4', t: 1, d: 1 }, { p: 'C4', t: 0, d: 1 }] });
  assert.equal(s.notes[0].midi, 60);
  assert.equal(s.notes[1].start, 0.5);
  assert.equal(barCount({ beatsPerBar: 4, notes: [{ t: 0, d: 9 }] }), 3);
});
