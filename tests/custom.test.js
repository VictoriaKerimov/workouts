import test from 'node:test';
import assert from 'node:assert/strict';
import { betterDays, editPlan, grow, isStale, makePlan, FOCUS, TYPES } from '../js/custom.js';
import { fresh, tidy } from '../js/store.js';
import { MUSCLES } from '../js/muscles.js';
import * as T from '../js/training.js';

const person = (more = {}) => { const S = { ...fresh(), ...more }; S.place = S.where === 'At the gym' ? 'Gym' : 'Home'; S.custom = makePlan(S); return S; };
const OWN = { dumbbells: [[8, 2]], bands: ['Light'], other: ['Pull-up bar'] };
const minutes = (S, w) => w.moves.reduce((n, m, i) => n + T.setMinutes(S, m) * w.sets[i], 0);

test('every mix of answers makes a plan that fits them', () => {
  for (const where of ['At home', 'At the gym', 'Both']) for (const gear of [{}, OWN]) for (const level of T.HOW_OFTEN) for (const intensity of T.LEVELS) for (const days of [2, 3, 4, 5, 6]) for (const length of [10, 30, 60, 120]) for (const more of [{}, { types: ['Pilates'], focus: ['Glutes'] }, { types: ['Cardio', 'Strength'], focus: ['Biceps', 'Chest'], care: ['Knees'] }]) {
    const S = person({ where, ...gear, level, intensity, days, length, ...more }), { program, workouts } = S.custom, label = JSON.stringify({ where, level, intensity, days, length, ...more });
    assert.equal(T.programWeek(program, 1).length, days);
    const owned = T.ownGear(S, where === 'At home' ? 'Home' : 'Gym'), top = Math.min(T.LEVELS.indexOf(intensity), level === 'Just starting' ? (intensity === 'Hard' ? 1 : 0) : level === 'Now and then' ? 1 : 2);
    const full = T.programWeek(program, 1).filter((x) => !T.workoutNamed(S, x.workout).light).map((x) => x.day);
    assert.ok(full.length <= 3 && !full.some((d) => full.includes(d + 1)), label);
    workouts.forEach((w) => {
      assert.equal(w.moves.length, w.sets.length);
      assert.equal(new Set(w.moves).size, w.moves.length);
      assert.ok(minutes(S, w) <= (w.light ? Math.min(60, length) : length) + 4, `${label} ${w.name} ${minutes(S, w)}`);
      if (length >= 30) assert.ok(T.isFullBody(w), `${label} ${w.moves}`);
      w.sets.forEach((n) => assert.ok(n >= 1 && n <= 5));
      w.moves.map(T.moveNamed).forEach((m) => {
        assert.ok(m.gear.every((g) => owned.includes(g)), m.name);
        assert.ok(T.LEVELS.indexOf(m.level) <= (w.light ? 0 : top), `${label} ${m.name}`);
        assert.equal(T.soreSpots(S, m).length, 0);
      });
    });
  }
});
test('preferences show in the plan', () => {
  const count = (S, is) => S.custom.workouts.reduce((n, w) => n + w.moves.reduce((k, m, i) => k + (is(T.moveNamed(m)) ? w.sets[i] : 0), 0), 0);
  const base = { days: 4, length: 45, level: 'Every week', where: 'At the gym' };
  FOCUS.forEach((name) => { const works = (m) => m.main.some((x) => MUSCLES[x] === name); assert.ok(count(person({ ...base, focus: [name] }), works) > count(person(base), works), name); });
  TYPES.forEach((t) => { const type = t === 'Stretching' ? 'Stretch' : t, is = (m) => m.type === type || (t === 'Core' && m.main.includes('abs')); const [on, off] = [count(person({ ...base, types: [t] }), is), count(person(base), is)]; assert.ok(t === 'Strength' ? on >= off : on > off, t); });
});

const session = (S, name, reps, feel, at = '2026-12-28T12:00:00Z') => ({ id: at, date: at.slice(0, 10), at, kind: 'Workout', name, minutes: 30, feel, moves: S.custom.workouts.find((w) => w.name === name).moves.map((n) => ({ name: n, sets: [1, 2, 3].map(() => ({ reps: Math.round(T.dose(n).count * reps) })) })) });
test('a move that has become easy makes way for a harder one, two at most, and stays that way', () => {
  const S = person(), before = JSON.stringify(S.custom), first = grow(S, S.custom, session(S, 'Full body A', 1.6, 'Just right'));
  assert.equal(first.changes.length, 2);
  assert.equal(JSON.stringify(S.custom), before);
  first.changes.forEach(({ from, to }) => { assert.ok(first.custom.workouts[0].moves.includes(to) && !first.custom.workouts[0].moves.includes(from)); });
  assert.equal(grow(S, S.custom, session(S, 'Full body A', 1.6, 'Too hard')).changes.length, 0);
  assert.equal(grow(S, S.custom, session(S, 'Full body A', 1, 'Just right')).changes.length, 0);
  S.custom = first.custom; S.days = 4;
  assert.equal(isStale(S), true);
  const again = makePlan(S);
  first.changes.forEach(({ from }) => assert.ok(!again.workouts.filter((w) => !w.light).some((w) => w.moves.includes(from)), from));
});
test('two easy ones in a row speed it up, two hard ones bring an easier move back', () => {
  const S = person({ level: 'Now and then' });
  S.sessions = [session(S, 'Full body B', 1, 'Too easy', '2026-12-25T12:00:00Z')];
  assert.equal(grow(S, S.custom, session(S, 'Full body A', 1, 'Too easy')).changes.length > 0, true);
  grow(S, S.custom, session(S, 'Full body A', 1, 'Too easy')).changes.forEach(({ to }) => assert.notEqual(T.moveNamed(to).level, 'Hard'));
  S.sessions[0].feel = 'Too hard';
  const { changes } = grow(S, S.custom, session(S, 'Full body A', 0.9, 'Too hard'));
  assert.ok(changes.length > 0 && changes.length <= 2);
  changes.forEach(({ from, to }) => assert.ok(T.LEVELS.indexOf(T.moveNamed(to).level) <= T.LEVELS.indexOf(T.moveNamed(from).level)));
});
test('a heavier weight comes before a harder move', () => {
  const S = person({ level: 'Now and then', dumbbells: [[8, 2], [15, 2]] }), w = S.custom.workouts[0], done = (weight) => ({ ...session(S, w.name, 1, 'Just right'), moves: [{ name: 'Dumbbell curl', sets: [{ reps: 16, weight }, { reps: 16, weight }, { reps: 16, weight }] }] });
  S.custom = editPlan(S, w.name, w.name, ['Push-up', 'Dumbbell curl']);
  assert.equal(grow(S, S.custom, done(8)).changes.length, 0);
  assert.deepEqual(grow(S, S.custom, done(15)).changes, [{ from: 'Dumbbell curl', to: 'Hand-resisted curl' }]);
});
test('editing a workout by hand is kept when the plan is made again', () => {
  const S = person({ level: 'Now and then' }), w = S.custom.workouts[0], gone = w.moves[1];
  S.custom = editPlan(S, w.name, 'Monday', w.moves.filter((m) => m !== gone));
  assert.equal(T.workoutNamed(S, 'Monday').moves.includes(gone), false);
  assert.equal(T.programWeek(S.custom.program, 1)[0].workout, 'Monday');
  assert.equal(makePlan(S).workouts.filter((x) => !x.light).some((x) => x.moves.includes(gone)), false);
});
test('the plan never ends, and survives saving and a damaged copy', () => {
  const S = person();
  Object.assign(S, T.startProgram(S, S.custom.program.name, '2026-12-28'));
  assert.notEqual(T.plannedFor(S, '2027-11-01'), '');
  assert.deepEqual(tidy(JSON.parse(JSON.stringify(S))).custom, S.custom);
  assert.equal(tidy({ custom: { made: '' } }).custom, null);
});
test('it offers the number of days someone really trains', () => {
  const S = person({ days: 5 }), day = (date) => ({ id: date, date, at: `${date}T12:00:00Z`, kind: 'Walk', name: 'Walk', minutes: 20 });
  Object.assign(S, T.startProgram(S, S.custom.program.name, '2026-12-28'));
  S.sessions = ['2026-12-28', '2026-12-30', '2027-01-01', '2027-01-04', '2027-01-06'].map(day);
  assert.equal(betterDays(S, '2027-01-08'), 0);
  assert.equal(betterDays(S, '2027-01-11'), 3);
  S.custom.asked = '2027-01-11';
  assert.equal(betterDays(S, '2027-01-12'), 0);
});
