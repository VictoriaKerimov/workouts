import test from 'node:test';
import assert from 'node:assert/strict';
import { WORKOUTS } from '../js/data.js';
import { shortName } from '../js/screens.js';

test('every library workout has a word short enough for a calendar day', () => {
  WORKOUTS.forEach((w) => { const word = shortName(w); assert.ok(word && !word.includes(' ') && word.length <= 12, `${w.name}: ${word}`); });
  assert.equal(shortName({ short: 'Glutes', name: 'Hamstrings and glutes' }), 'Glutes');
  assert.equal(shortName({ mine: true, name: 'Legs mine' }), 'Legs mine');
});
