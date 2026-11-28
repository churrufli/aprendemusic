// Valida todas las canciones incluidas: formato, notas válidas y metadatos obligatorios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { noteToMidi } from '../js/core/music.js';

const dir = new URL('../songs/', import.meta.url);
const index = JSON.parse(readFileSync(new URL('index.json', dir)));
const REQUIRED = ['id', 'title', 'author', 'category', 'difficulty', 'tempo', 'license', 'source', 'notes'];

test('index.json lista todas las canciones de la carpeta', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'index.json').sort();
  assert.deepEqual([...index.songs].sort(), files);
});

for (const file of index.songs) {
  test(`canción ${file}`, () => {
    const song = JSON.parse(readFileSync(new URL(file, dir)));
    for (const k of REQUIRED) assert.ok(song[k] !== undefined && song[k] !== '', `falta ${k}`);
    assert.equal(song.id + '.json', file, 'el id debe coincidir con el nombre del archivo');
    assert.ok(['facil', 'media', 'dificil'].includes(song.difficulty));
    assert.ok(song.tempo > 20 && song.tempo < 300);
    assert.ok(song.notes.length > 4);
    for (const n of song.notes) {
      assert.ok(!Number.isNaN(noteToMidi(n.p)), `nota no válida: ${n.p}`);
      assert.ok(n.t >= 0 && n.d > 0, `tiempo o duración no válidos en ${JSON.stringify(n)}`);
    }
  });
}

test('el service worker guarda en caché todas las canciones y módulos', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of index.songs) assert.ok(sw.includes(`'songs/${f}'`), `sw.js no incluye songs/${f}`);
  for (const sub of ['core', 'ui']) {
    for (const f of readdirSync(new URL(`../js/${sub}/`, import.meta.url))) {
      assert.ok(sw.includes(`'js/${sub}/${f}'`), `sw.js no incluye js/${sub}/${f}`);
    }
  }
});
