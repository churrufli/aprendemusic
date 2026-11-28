import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchesSearch, normalize } from '../js/core/library.js';

const song = { title: 'Himno de la alegría', author: 'Ludwig van Beethoven', category: 'clasica', difficulty: 'media', source: 'Novena sinfonía' };

test('normalize quita tildes y mayúsculas', () => {
  assert.equal(normalize('Canción ÁÉ'), 'cancion ae');
});

test('el buscador encuentra por título, autor, categoría y dificultad sin tildes', () => {
  assert.ok(matchesSearch(song, 'alegria'));
  assert.ok(matchesSearch(song, 'beethoven'));
  assert.ok(matchesSearch(song, 'música clásica'));
  assert.ok(matchesSearch(song, 'media himno'));
  assert.ok(matchesSearch(song, ''));
  assert.ok(!matchesSearch(song, 'mario'));
});
