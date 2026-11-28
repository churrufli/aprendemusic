import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../js/core/game.js';
import { prepareSong } from '../js/core/music.js';

const song = prepareSong({
  tempo: 60, beatsPerBar: 4,
  notes: [{ p: 'C4', t: 0, d: 1 }, { p: 'E4', t: 1, d: 1 }, { p: 'G4', t: 2, d: 1 }, { p: 'C5', t: 2, d: 1 }],
});

const run = (g, seconds) => { for (let i = 0; i < seconds * 100; i++) g.update(0.01); };

test('Modo Aprender espera a la nota correcta y acepta acordes', () => {
  let result = null;
  const g = new Game(song, { mode: 'learn', speed: 1 }, { finish: (r) => { result = r; } });
  run(g, 10);
  assert.equal(g.waiting, true);
  assert.equal(g.time, 0);
  g.press(62); // equivocada
  g.press(60);
  run(g, 3);
  assert.equal(g.time, 1);
  g.press(64);
  run(g, 3);
  g.press(72);
  assert.equal(g.waiting, true, 'el acorde necesita las dos notas');
  g.press(67);
  run(g, 5);
  assert.ok(result);
  assert.equal(result.correct, 4);
  assert.equal(result.wrong, 1);
  assert.equal(result.worst[0].midi, 60);
});

test('Modo Ritmo puntúa a tiempo y marca fallos', () => {
  let result = null;
  const g = new Game(song, { mode: 'rhythm', speed: 1 }, { finish: (r) => { result = r; } });
  run(g, 3 + 2); // cuenta atrás + 2 s de entrada → tiempo 0
  g.press(60);
  run(g, 1);
  g.press(64);
  run(g, 4); // no tocamos el acorde
  assert.ok(result);
  assert.equal(result.perfect + result.good, 2);
  assert.equal(result.miss, 2);
  assert.equal(result.stars, 1);
});

test('Modo Escuchar toca todas las notas solo', () => {
  const played = [];
  const g = new Game(song, { mode: 'listen', speed: 1 }, { autoOn: (m) => played.push(m) });
  run(g, 10);
  assert.deepEqual(played.sort(), [60, 64, 67, 72]);
});

test('bucle de fragmento solo usa las notas de esos compases', () => {
  const long = prepareSong({ tempo: 60, beatsPerBar: 1, notes: [0, 1, 2, 3].map((t) => ({ p: 'C4', t, d: 1 })) });
  const g = new Game(long, { mode: 'listen', speed: 1, loop: { from: 2, to: 3 } });
  assert.equal(g.notes.length, 2);
  run(g, 3 + 2 + 3);
  assert.equal(g.lap, 2);
});
