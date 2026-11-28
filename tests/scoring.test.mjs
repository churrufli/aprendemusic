import { test } from 'node:test';
import assert from 'node:assert/strict';
import { judge, pointsFor, starsFor, rhythmAccuracy, learnAccuracy } from '../js/core/scoring.js';

test('judge clasifica según la diferencia de tiempo', () => {
  assert.equal(judge(0.02), 'perfect');
  assert.equal(judge(-0.1), 'good');
  assert.equal(judge(0.4), null);
});

test('la racha multiplica los puntos hasta x4', () => {
  assert.equal(pointsFor('perfect', 0), 100);
  assert.equal(pointsFor('good', 10), 100);
  assert.equal(pointsFor('perfect', 100), 400);
});

test('estrellas: siempre al menos una', () => {
  assert.equal(starsFor(0), 1);
  assert.equal(starsFor(0.75), 2);
  assert.equal(starsFor(0.95), 3);
});

test('precisión', () => {
  assert.equal(rhythmAccuracy({ perfect: 5, good: 0, total: 10 }), 0.5);
  assert.equal(learnAccuracy({ correct: 9, wrong: 1 }), 0.9);
  assert.equal(learnAccuracy({ correct: 0, wrong: 0 }), 0);
});
