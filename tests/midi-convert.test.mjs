import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeTracks, guessMelodyTrack, guessMelodyTracks, autoTranspose, simplifyToTopNote, convertTrack, foldIntoRange } from '../js/core/midi-convert.js';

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
  assert.equal(autoTranspose([84, 86]), -12);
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

const seq = (start, n, pitches) => Array.from({ length: n }, (_, i) => ({ midi: pitches[i % pitches.length], ticks: start + i * 480, durationTicks: 480 }));

test('la melodía no es una pista de campanillas ni una con pocas notas', () => {
  const midi = {
    header: { ppq: 480, tempos: [{ bpm: 120 }] },
    tracks: [
      { name: '', instrument: { name: 'glockenspiel', number: 9 }, notes: seq(0, 8, [88, 86]) },
      { name: 'Lead Support', instrument: { name: 'tinkle bell', number: 112 }, notes: seq(0, 64, [90, 91, 93, 95]) },
      { name: 'Lead', instrument: { name: 'recorder', number: 74 }, notes: seq(0, 64, [74, 76, 77, 79, 81, 83]) },
      { name: 'Bass', instrument: { name: 'acoustic bass', number: 32 }, notes: seq(0, 64, [40, 43, 45, 47]) },
    ],
  };
  assert.equal(guessMelodyTrack(describeTracks(midi)), 2);
});

test('une las pistas que se reparten la melodía y descarta duplicados', () => {
  const tune = [72, 74, 76, 77, 79, 81, 83, 84];
  const midi = {
    header: { ppq: 480, tempos: [{ bpm: 120 }] },
    tracks: [
      { name: 'Tema 1', instrument: { name: 'flute', number: 73 }, notes: seq(0, 32, tune) },
      { name: 'Copia', instrument: { name: 'piccolo', number: 72 }, notes: seq(0, 32, tune) },
      { name: 'Tema 2', instrument: { name: 'oboe', number: 68 }, notes: seq(32 * 480, 32, [...tune].reverse()) },
    ],
  };
  const chosen = guessMelodyTracks(midi, describeTracks(midi));
  assert.equal(chosen.length, 2);
  assert.ok(chosen.includes(2));
  const song = convertTrack(midi, [0, 1, 2], { simplify: true });
  assert.equal(song.notes.length, 64, 'las notas duplicadas se eliminan');
});

test('foldIntoRange encaja todo en 3 octavas', () => {
  const out = foldIntoRange([60, 62, 64, 100, 30], 3);
  assert.ok(Math.max(...out) - Math.min(...out) <= 36);
  assert.deepEqual(out.slice(0, 3), [60, 62, 64]);
});
