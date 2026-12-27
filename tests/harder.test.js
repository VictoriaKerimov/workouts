import test from 'node:test';
import assert from 'node:assert/strict';
import { makePlan } from '../js/custom.js';
import { MOVES, WORKOUTS } from '../js/data.js';
import { bringBack, easierOne, keepHarder, leaveOut, makeHarder, stepUp, takeBack } from '../js/harder.js';
import { fresh, tidy } from '../js/store.js';
import * as T from '../js/training.js';

const person = (more = {}) => ({ ...fresh(), difficulty: 3, ...more });
const tap = (S, name, ...more) => Object.assign(S, makeHarder(S, name, ...more));

test('heavier first, then a harder move, then slower', () => {
  const S = person({ dumbbells: [[8, 2], [12, 2]] });
  S.weights = { 'Shoulder press': 8 };
  assert.deepEqual(stepUp(S, 'Shoulder press'), { weight: 12 });
  assert.deepEqual(stepUp(S, 'Kneeling push-up'), { to: 'Push-up' });
  assert.deepEqual(stepUp(S, 'Bird dog'), { to: 'Plank' });
  /* A pull-up is far too big a step from hanging or rowing. */
  assert.ok(stepUp(person({ other: ['Pull-up bar'] }), 'Dead hang').reps);
  assert.deepEqual(stepUp(person({ care: ['Wrists'] }), 'Wall push-up'), { slow: true });
  assert.deepEqual(stepUp(person({ harder: { Teaser: { slow: true } } }), 'Teaser'), {});
  assert.equal(stepUp(person(), 'High knees').reps, T.dose('High knees').count + 2 * T.dose('High knees').step);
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
test('a longer hold stays the least to aim for', () => {
  const S = person({ other: ['Pull-up bar'] }), name = 'Dead hang';
  tap(S, name);
  const { reps } = S.harder[name], { count } = T.dose(name);
  assert.ok(reps > count && T.repsNow(S, name) === reps);
  assert.equal(keepHarder(S, name, { reps: count }).reps, reps);
  assert.equal(keepHarder(S, name, { reps: reps + 1 }).reps, reps + 1);
  tap(S, name); assert.ok(S.harder[name].reps > reps);
  Object.assign(S, takeBack(S, name));
  assert.deepEqual([S.targets, S.harder], [{}, {}]);
});
test('bands go up one at a time, then two together, with the same reps', () => {
  const S = person({ bands: ['Light', 'Medium', 'Heavy'], targets: { 'Band row': 14 } }), seen = [];
  const reps = T.dose('Band row').count;
  while (stepUp(S, 'Band row').weight) { tap(S, 'Band row'); seen.push(T.weightNow(S, 'Band row')); assert.equal(T.repsNow(S, 'Band row'), reps); }
  assert.deepEqual(seen, ['Light + medium', 'Heavy', 'Light + heavy', 'Medium + heavy'].filter((x) => seen.includes(x)));
  assert.equal(seen.at(-1), 'Medium + heavy');
});
test('lifts and bodyweight moves never get harder through reps alone', () => {
  for (const S of [person(), person({ dumbbells: [[8, 2]], bands: ['Light'] })]) MOVES.filter((m) => !['Cardio', 'Stretch'].includes(m.type) && !m.dose.includes('seconds')).forEach((m) => assert.equal(stepUp(S, m.name).reps, undefined, m.name));
});
test('a move someone leaves out stays out everywhere until it is brought back', () => {
  const S = person({ days: 4, length: 45, bands: ['Medium'], myWorkouts: [{ name: 'Mine', moves: ['Push-up'], gear: ['No gear'], level: 'Medium', mine: true }] });
  S.custom = makePlan(S);
  const inPlan = (n) => S.custom.workouts.some((w) => w.moves.includes(n)), to = T.alternatives(S, 'Push-up')[0];
  assert.ok(inPlan('Push-up') && to !== 'Push-up');
  Object.assign(S, leaveOut(S, 'Push-up', to, 'dislike'));
  assert.equal(inPlan('Push-up'), false);
  assert.deepEqual([S.out, S.myWorkouts[0].moves], [{ 'Push-up': { why: 'dislike', to } }, [to]]);
  WORKOUTS.forEach((w) => assert.equal(T.workoutItems(S, w).some((x) => x.name === 'Push-up'), false, w.name));
  S.days = 3; S.custom = makePlan(S);
  assert.equal(inPlan('Push-up'), false);
  assert.deepEqual(tidy(JSON.parse(JSON.stringify(S))).out, S.out);
  Object.assign(S, bringBack(S, 'Push-up'));
  assert.deepEqual(S.out, {});
  S.custom = makePlan(S);
  assert.ok(inPlan('Push-up'));
});
test('simpler swaps for a move that is hard to get right', () => {
  const S = person(), move = T.moveNamed('Pike push-up'), list = T.alternatives(S, move.name, ['Push-up'], true).map(T.moveNamed);
  assert.ok(list.length > 0);
  list.forEach((m) => assert.ok(m.skill < move.skill && m.name !== 'Push-up' && m.gear.every((g) => g === 'No gear'), m.name));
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
