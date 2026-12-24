import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, PROGRAMS, WORKOUTS } from '../js/data.js';
import { fresh } from '../js/store.js';
import { mondayOf } from '../js/dates.js';
import * as T from '../js/training.js';

const person = (more = {}) => ({ ...fresh(), ...more });
const LB = { dumbbells: [[10, 2], [15, 2], [20, 1]] };

test('every workout and program only names things that exist', () => {
  WORKOUTS.forEach((w) => w.moves.forEach((m) => assert.ok(T.moveNamed(m), m)));
  PROGRAMS.forEach((p) => p.workouts.forEach((w) => assert.ok(T.workoutNamed(person(), w), w)));
  assert.equal(new Set(MOVES.map((m) => m.name)).size, MOVES.length);
});

test('a workout only uses gear that is there and leaves sore spots alone', () => {
  for (const place of ['Home', 'Gym']) for (const care of [[], ['Knees'], ['Back', 'Shoulders'], ['Knees', 'Back', 'Wrists', 'Shoulders', 'Hips', 'Ankles', 'Neck']]) {
    for (const planned of ['', ...WORKOUTS.map((w) => w.name)]) for (const minutes of [5, 30, 120]) {
      const S = person({ place, care }), items = T.buildWorkout(S, planned, minutes), gear = T.ownGear(S);
      assert.ok(items.length >= 1);
      items.forEach(({ name, sets }) => {
        const m = T.moveNamed(name);
        assert.ok(m.gear.every((g) => gear.includes(g)), `${name} at ${place}`);
        assert.ok(sets >= 1 && sets <= 8);
        if (!['Dead bug', 'Glute bridge'].includes(name)) assert.equal(T.soreSpots(S, m).length, 0, `${name} with ${care}`);
      });
      assert.equal(new Set(items.map((x) => x.name)).size, items.length);
    }
  }
});

test('more time makes a longer workout that fits in it', () => {
  const S = person({ ...LB, warm: false, level: 'Every week' });
  const length = (minutes) => T.buildWorkout(S, '', minutes).reduce((sum, x) => sum + T.setMinutes(S, x.name) * x.sets, 0);
  assert.ok(length(15) < length(45) && length(45) <= length(90));
  [15, 30, 45, 60].forEach((n) => assert.ok(length(n) <= n + 2 && length(n) >= n * 0.5, `${n} gave ${length(n)}`));
});

test('weights come from what the person owns', () => {
  const S = person(LB);
  assert.deepEqual(T.weightsFor(S, 'Goblet squat'), [10, 15, 20]);
  assert.deepEqual(T.weightsFor(S, 'Shoulder press'), [10, 15]);
  assert.equal(T.weightNow(S, 'Goblet squat'), 15);
  assert.equal(T.weightNow({ ...S, weights: { 'Goblet squat': 20 } }, 'Goblet squat'), 20);
  assert.equal(T.weightNow({ ...S, dumbbells: [] }, 'Goblet squat'), null);
  assert.deepEqual(T.weightsFor(person({ bar: 45, plates: [5, 10] }), 'Barbell row'), [45, 55, 65, 75]);
  assert.equal(T.weightNow(person({ place: 'Gym', unit: 'kg' }), 'Barbell row') > 44, true);
  assert.equal(T.weightChoices(person({ place: 'Gym', weights: { 'Leg press': 300 } }), 'Leg press').at(-1).on, true);
});

test('next time: more reps, then a heavier weight', () => {
  const S = person(LB), sets = (reps, weight) => [{ reps, weight }, { reps, weight }];
  assert.deepEqual(T.nextTime(S, 'Shoulder press', sets(8, 10), 'Just right'), { reps: 9, weight: 10 });
  assert.deepEqual(T.nextTime(S, 'Shoulder press', sets(12, 10), 'Just right'), { reps: 8, weight: 15 });
  assert.deepEqual(T.nextTime(S, 'Shoulder press', sets(8, 10), 'Too hard'), { reps: 7, weight: 10 });
  assert.equal(T.nextTime(S, 'Plank', [{ reps: 20 }], 'Too easy').reps, 30);
  assert.equal(T.nextTime(S, 'Plank', [{ reps: 5 }], 'Too hard').reps, 5);
  assert.equal(T.nextTime(S, 'Push-up', [{ reps: 1 }], 'Too hard').reps, 1);
});

test('every set of setup answers gets a program that can be done', () => {
  for (const goal of T.GOALS) for (const level of T.HOW_OFTEN) for (const where of ['At home', 'At the gym', 'Both']) for (const days of [2, 3, 4, 5]) {
    const S = person({ goal, level, where, days, place: where === 'At the gym' ? 'Gym' : 'Home' }), p = T.programNamed(S, T.suggestProgram(S));
    if (where === 'At home') assert.deepEqual(p.gear, ['No gear']);
    if (level === 'Just starting') assert.notEqual(p.level, 'Hard');
  }
});

test('a program starts this week when a training day is left, otherwise on Monday', () => {
  const S = person(), from = (day) => T.startProgram(S, 'Low Impact', day).program;
  assert.deepEqual(from('2026-12-24'), { name: 'Low Impact', monday: '2026-12-21', from: '2026-12-24' });
  assert.deepEqual(from('2026-12-26'), { name: 'Low Impact', monday: '2026-12-28', from: '2026-12-28' });
});

test('the plan follows the program across weeks, the new year and its end', () => {
  const S = person();
  Object.assign(S, T.startProgram(S, 'Low Impact', '2026-12-24'));
  assert.equal(T.plannedFor(S, '2026-12-23'), '');
  assert.equal(T.plannedFor(S, '2026-12-24'), '');
  assert.equal(T.plannedFor(S, '2026-12-25'), 'First full body');
  assert.equal(T.plannedFor(S, '2027-01-04') !== '', true);
  assert.equal(T.weekNumber(S, '2027-01-04'), 3);
  assert.equal(T.plannedFor(S, '2027-01-15') !== '', true);
  assert.equal(T.plannedFor(S, '2027-01-18'), '');
  S.changed['2026-12-26'] = 'Calm core'; S.changed['2026-12-25'] = 'Quick cardio';
  assert.equal(T.plannedFor(S, '2026-12-26'), 'Calm core');
  assert.deepEqual(T.startProgram(S, 'Core in Four', '2026-12-24').changed, { '2026-12-26': 'Calm core' });
});

test('every program fills every week with the right number of days', () => {
  PROGRAMS.forEach((p) => { for (let w = 1; w <= p.weeks; w++) { const week = T.programWeek(p, w); assert.equal(week.length, p.days); week.forEach((x) => assert.ok(x.workout)); } });
  assert.equal(mondayOf('2026-12-27'), '2026-12-21');
});

test('library filters', () => {
  const S = person(), none = { muscles: [], level: [], gear: [], type: [], goal: [], weeks: [] }, count = (list, f, words = '') => list.filter((x) => T.matches(S, x, { ...none, ...f }, words)).length;
  assert.equal(count(PROGRAMS, {}), 27);
  ['Gym', 'Some equipment', 'No gear'].forEach((g) => T.LEVELS.forEach((level) => assert.equal(count(PROGRAMS, { gear: [g], level: [level] }), 3)));
  assert.equal(count(PROGRAMS, { weeks: ['Up to 4 weeks'] }), 9);
  assert.equal(count(MOVES, {}, 'squat'), 4);
  assert.equal(count(PROGRAMS, { type: ['Stretch'] }), 27);
});
