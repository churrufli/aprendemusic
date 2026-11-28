import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INSTRUMENTS, findInstrument } from '../js/core/instruments.js';

test('los instrumentos tienen recetas válidas', () => {
  const ids = new Set();
  for (const i of INSTRUMENTS) {
    assert.ok(!ids.has(i.id), `id repetido: ${i.id}`);
    ids.add(i.id);
    assert.ok(i.name && i.icon && i.desc);
    assert.ok(i.partials.length > 0);
    for (const p of i.partials) assert.ok(['sine', 'triangle', 'square', 'sawtooth'].includes(p.type) && p.mult > 0 && p.gain > 0);
    assert.ok(i.attack > 0 && i.decay > 0 && i.release > 0 && i.sustain > 0 && i.sustain <= 1);
    assert.ok(i.fade > 0);
  }
  assert.ok(INSTRUMENTS.length >= 8);
});

test('findInstrument vuelve al piano si no existe', () => {
  assert.equal(findInstrument('no-existe').id, 'piano');
  assert.equal(findInstrument('organ').id, 'organ');
});
