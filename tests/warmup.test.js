import test from 'node:test';
import assert from 'node:assert/strict';
import { loadOf } from '../js/history.js';
import { fresh, tidy } from '../js/store.js';
import * as T from '../js/training.js';

const items = [{ name: 'Push-up', sets: 3 }], parts = (S) => T.withWarmUp({ ...fresh(), ...S }, items).map((x) => x.part || '');
test('warm-up and cool-down have their own switch', () => {
  assert.deepEqual(parts({}), ['Warm-up', 'Warm-up', '', 'Cool-down', 'Cool-down']);
  assert.deepEqual(parts({ warm: false }), ['', 'Cool-down', 'Cool-down']);
  assert.deepEqual(parts({ cool: false }), ['Warm-up', 'Warm-up', '']);
});
test('cardio takes the place of the warm-up moves and leaves the workout its whole time', () => {
  assert.deepEqual(parts({ warmKind: 'Any' }), ['', 'Cool-down', 'Cool-down']);
  const sets = (S) => T.buildWorkout({ ...fresh(), ...S }, '', 40).reduce((n, x) => n + x.sets, 0);
  assert.equal(sets({ warmKind: 'Run', cool: false }), sets({ warm: false, cool: false }));
  assert.equal(T.cardioFirst({ ...fresh(), warm: false, warmKind: 'Run' }), false);
});
test('the cardio counts for the muscles it works', () => {
  const session = { kind: 'Workout', minutes: 60, moves: [{ name: 'Push-up', sets: [{ reps: 8 }] }] };
  assert.equal(loadOf(session).calves, undefined);
  assert.equal(loadOf({ ...session, warm: { kind: 'Walk', minutes: 30 } }).calves, 2);
});
test('the old single switch carries over', () => {
  const old = (warm) => { const { warm: a, cool: b } = tidy({ warm }); return [a, b]; };
  assert.deepEqual(old(false), [false, false]);
  assert.deepEqual(old(true), [true, true]);
});

test('the time of a workout counts every minute once', () => {
  const min = 60000, start = Date.parse('2026-12-26T18:00:00Z'), run = (more) => ({ startedAt: new Date(start).toISOString(), minutes: 30, ...more });
  assert.equal(T.workedMinutes(run(), 0, start + 40 * min), 40);
  /* Opened first, then 30 minutes of cardio, then "I already did it": that cardio is on the clock already. */
  assert.equal(T.workedMinutes(run({ warm: { before: true, at: start + 30 * min } }), 30, start + 48 * min), 48);
  /* Cardio done before the app was opened. */
  assert.equal(T.workedMinutes(run({ warm: { before: true, at: start + min } }), 30, start + 19 * min), 48);
  /* Finish tapped half an hour after the last set. */
  assert.equal(T.workedMinutes(run({ lastAt: start + 48 * min }), 0, start + 77 * min), 48);
  assert.equal(T.workedMinutes(run({ lastAt: start + 45 * min }), 0, start + 48 * min), 48);
  assert.equal(T.workedMinutes(run(), 0, start + 600 * min), 30);
});
