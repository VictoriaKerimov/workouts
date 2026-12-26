import test from 'node:test';
import assert from 'node:assert/strict';
import { makePlan } from '../js/custom.js';
import { WORKOUTS } from '../js/data.js';
import { easierOne, keepHarder, makeHarder, stepUp, takeBack } from '../js/harder.js';
import { fresh, tidy } from '../js/store.js';
import * as T from '../js/training.js';

const person = (more = {}) => ({ ...fresh(), difficulty: 3, ...more });
const tap = (S, name, ...more) => Object.assign(S, makeHarder(S, name, ...more));

test('heavier first, then a harder move, then more reps', () => {
  const S = person({ dumbbells: [[8, 2], [12, 2]] });
  S.weights = { 'Shoulder press': 8 };
  assert.deepEqual(stepUp(S, 'Shoulder press'), { weight: 12 });
  assert.deepEqual(stepUp(S, 'Kneeling push-up'), { to: 'Push-up' });
  assert.deepEqual(stepUp(S, 'Bird dog'), { to: 'Plank' });
  /* A pull-up is far too big a step from hanging or rowing. */
  assert.ok(stepUp(person({ other: ['Pull-up bar'] }), 'Dead hang').reps);
  assert.ok(stepUp(person({ care: ['Wrists'] }), 'Wall push-up').reps);
  assert.equal(stepUp(person(), 'Teaser').reps, T.dose('Teaser').count + 2 * T.dose('Teaser').step);
});
test('it holds in every library workout, and can be taken back', () => {
  const S = person(), w = WORKOUTS.find((x) => x.moves.includes('Kneeling push-up') && !x.moves.includes('Push-up')), before = JSON.stringify(S);
  tap(S, 'Kneeling push-up');
  const names = T.workoutItems(S, w).map((x) => x.name);
  assert.ok(names.includes('Push-up') && !names.includes('Kneeling push-up'));
  assert.equal(names.length, w.moves.length);
  assert.equal(easierOne(S, 'Push-up'), 'Kneeling push-up');
  /* Never the same move twice in one workout. */
  WORKOUTS.forEach((x) => { const now = T.movesNow(S, x); assert.equal(new Set(now).size, x.moves.length, x.name); });
  Object.assign(S, takeBack(S, 'Kneeling push-up'));
  assert.equal(JSON.stringify(S), before);
});
test('it changes the custom plan and own workouts, and stays when the plan is made again', () => {
  const S = person({ days: 3, myWorkouts: [{ name: 'Mine', moves: ['Bird dog'], gear: ['No gear'], level: 'Easy', mine: true }] });
  S.custom = makePlan(S);
  const has = (n) => S.custom.workouts.some((w) => !w.light && w.moves.includes(n));
  tap(S, 'Bird dog');
  assert.deepEqual(S.myWorkouts[0].moves, ['Plank']);
  assert.equal(S.myWorkouts[0].level, T.moveNamed('Plank').level);
  tap(S, 'Kneeling push-up');
  S.days = 4; S.custom = makePlan(S);
  assert.ok(has('Push-up') && !has('Kneeling push-up'));
});
test('more reps stay the least to aim for', () => {
  const S = person();
  tap(S, 'Superman');
  const { reps } = S.harder.Superman, { count } = T.dose('Superman');
  assert.ok(reps > count && T.repsNow(S, 'Superman') === reps);
  assert.equal(keepHarder(S, 'Superman', { reps: count }).reps, reps);
  assert.equal(keepHarder(S, 'Superman', { reps: reps + 1 }).reps, reps + 1);
  tap(S, 'Superman'); assert.ok(S.harder.Superman.reps > reps);
  Object.assign(S, takeBack(S, 'Superman'));
  assert.deepEqual([S.targets, S.harder], [{}, {}]);
});
test('a heavier weight stays, with the usual reps', () => {
  const S = person({ dumbbells: [[8, 2], [12, 2]], weights: { 'Dumbbell curl': 8 }, targets: { 'Dumbbell curl': 14 } });
  tap(S, 'Dumbbell curl');
  assert.deepEqual([T.weightNow(S, 'Dumbbell curl'), T.repsNow(S, 'Dumbbell curl')], [12, T.dose('Dumbbell curl').count]);
  assert.equal(keepHarder(S, 'Dumbbell curl', { reps: 14, weight: 8 }).weight, 12);
  Object.assign(S, takeBack(S, 'Dumbbell curl'));
  assert.deepEqual([S.weights['Dumbbell curl'], S.targets['Dumbbell curl']], [8, 14]);
});
test('older saves load without it', () => { assert.deepEqual(tidy({ ready: true }).harder, {}); });
