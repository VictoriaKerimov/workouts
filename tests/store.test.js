import test from 'node:test';
import assert from 'node:assert/strict';
import { backupText, fresh, readBackup, tidy } from '../js/store.js';
import { editPlan, makePlan } from '../js/custom.js';
import * as T from '../js/training.js';

test('a move that became another one is renamed everywhere in the saved data', () => {
  const set = [{ reps: 9, weight: null }], old = { ...fresh(), targets: { 'Bench dip': 11 }, rests: { 'Bench dip': 30, 'Chair dip': 45 }, harder: { 'Bench dip': { to: 'Chair dip' } },
    out: { 'Bench dip': { why: '', to: 'Chair dip' }, 'Push-up': { why: '', to: 'Bench dip' } },
    myWorkouts: [{ name: 'Mine', moves: ['Plank', 'Chair dip', 'Bench dip', 'Push-up'], sets: [1, 2, 3, 4], gear: ['Bench'], level: 'Medium', mine: true }],
    sessions: [{ id: '1', date: '2026-12-30', at: '2026-12-30T12:00', kind: 'Workout', name: 'Mine', minutes: 20, moves: [{ name: 'Bench dip', sets: set }] }], run: { name: 'Mine', items: [{ name: 'Bench dip', sets: 3 }], at: 0, log: {} } };
  for (const S of [tidy(old), readBackup(backupText(old, '2027-01-01'))]) {
    assert.ok(!JSON.stringify(S).includes('Bench dip'));
    assert.deepEqual([S.targets, S.rests, S.harder, S.out], [{ 'Chair dip': 11 }, { 'Chair dip': 45 }, {}, { 'Push-up': { why: '', to: 'Chair dip' } }]);
    assert.deepEqual([S.myWorkouts[0].moves, S.myWorkouts[0].sets], [['Plank', 'Chair dip', 'Push-up'], [1, 2, 4]]);
    assert.deepEqual(S.sessions[0].moves, [{ name: 'Chair dip', sets: set }]);
  }
});

test('sets and reps picked in the editor hold, and change how long the workout is', () => {
  const S = { ...fresh(), length: 30, days: 3 }; S.custom = makePlan(S);
  const w = S.custom.workouts[0], sets = w.moves.map(() => 5), [first] = w.moves;
  const more = editPlan(S, w.name, w.name, w.moves, sets).workouts[0];
  assert.deepEqual(more.sets, sets); assert.ok(more.minutes > w.minutes);
  assert.deepEqual(T.workoutItems(S, more).map((x) => x.sets), sets);
  assert.equal(editPlan(S, w.name, w.name, w.moves, w.sets).workouts[0].minutes, w.minutes);
  S.reps = { [first]: 20 };
  assert.equal(T.repsNow(S, first), 20);
  assert.equal(T.nextTime(S, first, [{ reps: 20, weight: null }], 'Just right').reps, 20 + T.dose(first).step);
});

test('a move someone made works in a workout, and the app never picks it by itself', () => {
  const own = T.ownMove({ name: 'Wall slide', muscles: ['deltoids'], gear: 'No gear', timed: true }), S = tidy({ ...fresh(), length: 30, days: 3, myMoves: [own, { name: 'Broken' }], myWorkouts: [{ name: 'Mine', moves: ['Wall slide', 'Plank'], sets: [2, 3], gear: ['No gear'], level: 'Medium', mine: true }] });
  T.knowMoves(S);
  assert.deepEqual(S.myMoves, [own]);
  assert.deepEqual(T.workoutItems(S, S.myWorkouts[0]), [{ name: 'Wall slide', sets: 2 }, { name: 'Plank', sets: 3 }]);
  assert.ok(T.isTimed('Wall slide') && T.matches(S, own, T.NO_FILTERS, 'shoulders') && T.allMoves(S).includes(own));
  assert.ok(makePlan(S).workouts.every((w) => !w.moves.includes('Wall slide')) && !T.alternatives(S, 'Shoulder press').includes('Wall slide'));
  S.myMoves = [{ ...own, gone: true }];
  assert.ok(!T.allMoves(S).some((m) => m.name === 'Wall slide') && T.moveNamed('Wall slide'));
});

test('single sets can have their own reps and rest', () => {
  const S = { ...fresh(), length: 30, days: 3 }; S.custom = makePlan(S);
  const w = S.custom.workouts[0], [n] = w.moves, aims = { [n]: [{ reps: 12 }, { reps: 8, rest: 240 }] }, sets = w.moves.map((_, i) => i ? w.sets[i] : 2), next = editPlan(S, w.name, w.name, w.moves, sets, aims).workouts[0];
  assert.deepEqual(T.workoutItems(S, next)[0], { name: n, sets: 2, aims: aims[n] });
  assert.ok(T.totalMinutes(S, [{ name: n, sets: 2, aims: aims[n] }]) > T.totalMinutes(S, [{ name: n, sets: 2 }]));
  const own = { ...S, dumbbells: [[8, 2], [10, 2]] }, did = [{ reps: 12, weight: 8 }, { reps: 8, weight: 8 }];
  assert.equal(T.nextWeight(own, 'Dumbbell curl', did, 'Too easy', aims[n]), 10);
  assert.equal(T.nextWeight(own, 'Dumbbell curl', did, 'Just right', aims[n]), 8);
});
