import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeTracks, guessMelodyTrack, autoTranspose, simplifyToTopNote, convertTrack } from '../js/core/midi-convert.js';

const fake = {
  header: { ppq: 480, tempos: [{ bpm: 90 }], timeSignatures: [{ timeSignature: [4, 4] }], name: 'Prueba' },
  tracks: [
    { name: 'Bajo', instrument: { name: 'bass' }, channel: 0, notes: Array.from({ length: 10 }, (_, i) => ({ midi: 40, ticks: 1920 + i * 480, durationTicks: 480 })) },
    { name: 'Batería', instrument: { name: 'drums', percussion: true }, channel: 9, notes: [{ midi: 36, ticks: 0, durationTicks: 100 }] },
    { name: 'Melodía', instrument: { name: 'piano' }, channel: 1, notes: [
      ...Array.from({ length: 10 }, (_, i) => ({ midi: 84 + (i % 3), ticks: 1920 + i * 480, durationTicks: 480 })),
      { midi: 76, ticks: 1920, durationTicks: 480 },
    ] },
    { name: 'Vacía', notes: [] },
  ],
};

test('describeTracks ignora pistas vacías y de percusión', () => {
  const t = describeTracks(fake);
  assert.deepEqual(t.map((x) => x.name), ['Bajo', 'Melodía']);
  assert.equal(guessMelodyTrack(t), 2);
});

test('autoTranspose centra la melodía', () => {
  assert.equal(autoTranspose([84, 86]), -24);
  assert.equal(autoTranspose([60, 72]), 0);
});

test('simplificar deja la nota más aguda del acorde', () => {
  const s = simplifyToTopNote([{ midi: 60, ticks: 0, durationTicks: 960 }, { midi: 64, ticks: 0, durationTicks: 960 }, { midi: 62, ticks: 480, durationTicks: 100 }], 30);
  assert.deepEqual(s.map((n) => n.midi), [64, 62]);
  assert.equal(s[0].durationTicks, 480);
});

test('convertTrack produce una canción válida que empieza en el primer compás con notas', () => {
  const song = convertTrack(fake, 2, { transpose: -24, simplify: true, title: 'Mi canción' });
  assert.equal(song.title, 'Mi canción');
  assert.equal(song.tempo, 90);
  assert.equal(song.notes.length, 10);
  assert.equal(song.notes[0].t, 0);
  assert.equal(song.notes[0].p, 'C4');
  assert.equal(song.imported, true);
});
