import test from 'node:test';
import assert from 'node:assert/strict';
import { DAY_AREAS, areaOn, betterDays, changeDays, clearOld, dayFor, editPlan, grow, isStale, makePlan, tradeDays, usualDays, FOCUS, TYPES } from '../js/custom.js';
import { fresh, tidy } from '../js/store.js';
import { MUSCLES } from '../js/muscles.js';
import * as T from '../js/training.js';
import { upgrade } from '../js/upgrade.js';

const person = (more = {}) => { const S = { ...fresh(), ...more }; S.place = S.where === 'At the gym' ? 'Gym' : 'Home'; S.custom = makePlan(S); return S; };
const OWN = { dumbbells: [[8, 2]], bands: ['Light'], other: ['Pull-up bar'] };
const minutes = (S, w) => T.totalMinutes(T.timed(S, w.minutes), w.moves.map((name, i) => ({ name, sets: w.sets[i] })));

const core = ['abs', 'obliques', 'lower-back'];
test('every mix of answers makes a split plan that fits them', () => {
  for (const where of ['At home', 'At the gym', 'Both']) for (const gear of [{}, OWN]) for (const [intensity, difficulty] of [[1, 1], [5, 1], [1, 5], [3, 2], [5, 5]]) for (const days of [2, 3, 4, 5, 6]) for (const light of [0, 1, 3]) for (const length of [10, 30, 60, 120]) for (const more of [{}, { types: ['Pilates'], focus: ['Glutes'] }, { types: ['Cardio', 'Strength'], focus: ['Biceps', 'Chest'], care: ['Knees'] }]) {
    const S = person({ where, ...gear, intensity, difficulty, days, light, length, ...more }), { program, workouts } = S.custom, label = JSON.stringify({ where, intensity, difficulty, days, light, length, ...more });
    const week = T.programWeek(program, 1).map((x) => ({ day: x.day, w: T.workoutNamed(S, x.workout) })), owned = T.ownGear(S, where === 'At home' ? 'Home' : 'Gym');
    assert.equal(week.length, days);
    assert.equal(week.filter((x) => x.w.light).length, Math.min(light, days - 1), label);
    /* Full body only when a single day is left, and no muscle but core two days in a row. */
    assert.equal(week.filter((x) => x.w.area === 'full').length, days - light <= 1 ? 1 : 0, label);
    const main = (x) => x.w.light ? [] : x.w.moves.map(T.moveNamed).filter((m) => m.type !== 'Cardio' || m.level === 'Hard').flatMap((m) => m.main).filter((m) => !core.includes(m));
    week.forEach((x) => { const next = week.find((y) => y.day === x.day + 1); if (next) assert.deepEqual(main(x).filter((m) => main(next).includes(m)), [], label); });
    workouts.forEach((w) => {
      assert.equal(w.moves.length, w.sets.length);
      assert.equal(new Set(w.moves).size, w.moves.length);
      assert.ok(minutes(S, w) <= length + 4, `${label} ${w.name} ${minutes(S, w)}`);
      w.sets.forEach((n) => assert.ok(n >= 1 && n <= (length >= 60 ? 7 : 6), `${label} ${w.name} ${w.sets}`));
      w.moves.map(T.moveNamed).forEach((m) => {
        assert.ok(m.gear.every((g) => owned.includes(g)), m.name);
        assert.ok(T.LEVELS.indexOf(m.level) <= (w.light ? 0 : T.topLevel(intensity)), `${label} ${m.name}`);
        assert.ok(m.skill <= difficulty + 1, `${label} ${m.name}`);
        assert.equal(T.soreSpots(S, m).length, 0);
      });
    });
  }
});
test('more intensity is harder work in the same time, and light days only come when asked for', () => {
  const sets = (more) => person({ days: 4, length: 45, ...more }).custom.workouts.reduce((n, w) => n + w.sets.reduce((a, b, i) => a + b * (1 + T.LEVELS.indexOf(T.moveNamed(w.moves[i]).level)), 0), 0);
  assert.ok(sets({ intensity: 5 }) > sets({ intensity: 3 }) && sets({ intensity: 3 }) > sets({ intensity: 1 }));
  assert.equal(person({ days: 6 }).custom.workouts.some((w) => w.light), false);
});
test('answers from before the sliders carry over', () => {
  const S = tidy({ intensity: 'Hard', level: 'Every week' });
  assert.deepEqual([S.intensity, S.difficulty, S.light, T.lengthOf(S)], [5, 4, 0, 45]);
  assert.deepEqual([tidy({}).intensity, tidy({}).difficulty, T.lengthOf(tidy({}))], [3, 2, 30]);
});
test('preferences show in the plan', () => {
  const count = (S, is) => S.custom.workouts.reduce((n, w) => n + w.moves.reduce((k, m, i) => k + (is(T.moveNamed(m)) ? w.sets[i] : 0), 0), 0);
  const base = { days: 4, length: 45, difficulty: 4, where: 'At the gym' };
  FOCUS.forEach((name) => { const works = (m) => m.main.some((x) => MUSCLES[x] === name); assert.ok(count(person({ ...base, focus: [name] }), works) > count(person(base), works), name); });
  TYPES.forEach((t) => { const type = t === 'Stretching' ? 'Stretch' : t, is = (m) => m.type === type || (t === 'Core' && m.main.includes('abs')); const [on, off] = [count(person({ ...base, types: [t] }), is), count(person(base), is)]; assert.ok(t === 'Strength' ? on >= off : on > off, t); });
});

const session = (S, name, reps, feel, at = '2026-12-28T12:00:00Z') => ({ id: at, date: at.slice(0, 10), at, kind: 'Workout', name, minutes: 30, feel, moves: S.custom.workouts.find((w) => w.name === name).moves.map((n) => ({ name: n, sets: [1, 2, 3].map(() => ({ reps: Math.round(T.dose(n).count * reps) })) })) });
test('a move that has become easy makes way for a harder one, two at most, and stays that way', () => {
  const S = person(), before = JSON.stringify(S.custom), first = grow(S, S.custom, session(S, 'Push', 1.6, 'Just right'));
  assert.equal(first.changes.length, 2);
  assert.equal(JSON.stringify(S.custom), before);
  /* A move someone moved up to can also be the new one for an easier move. */
  const now = first.custom.workouts[0].moves, taken = first.changes.map((c) => c.to);
  first.changes.forEach(({ from, to }) => assert.ok(now.includes(to) && (!now.includes(from) || taken.includes(from)), `${from} to ${to}`));
  assert.equal(new Set(now).size, now.length);
  assert.equal(grow(S, S.custom, session(S, 'Push', 1.6, 'Too hard')).changes.length, 0);
  assert.equal(grow(S, S.custom, session(S, 'Push', 1, 'Just right')).changes.length, 0);
  S.custom = first.custom; S.days = 4;
  assert.equal(isStale(S), true);
  const again = makePlan(S);
  first.changes.filter(({ from }) => !taken.includes(from)).forEach(({ from }) => assert.ok(!again.workouts.filter((w) => !w.light).some((w) => w.moves.includes(from)), from));
});
test('two easy ones in a row speed it up, two hard ones bring an easier move back', () => {
  const S = person({ difficulty: 3 });
  S.sessions = [session(S, 'Pull', 1, 'Too easy', '2026-12-25T12:00:00Z')];
  assert.equal(grow(S, S.custom, session(S, 'Push', 1, 'Too easy')).changes.length > 0, true);
  grow(S, S.custom, session(S, 'Push', 1, 'Too easy')).changes.forEach(({ to }) => assert.notEqual(T.moveNamed(to).level, 'Hard'));
  S.sessions[0].feel = 'Too hard';
  const { changes } = grow(S, S.custom, session(S, 'Push', 0.9, 'Too hard'));
  assert.ok(changes.length > 0 && changes.length <= 2);
  changes.forEach(({ from, to }) => assert.ok(T.LEVELS.indexOf(T.moveNamed(to).level) <= T.LEVELS.indexOf(T.moveNamed(from).level)));
});
test('a heavier weight comes before a harder move', () => {
  const S = person({ difficulty: 3, dumbbells: [[8, 2], [15, 2]] }), w = T.workoutNamed(S, 'Pull'), done = (weight) => ({ ...session(S, w.name, 1, 'Just right'), moves: [{ name: 'Dumbbell curl', sets: [{ reps: 16, weight }, { reps: 16, weight }, { reps: 16, weight }] }] });
  S.custom = editPlan(S, w.name, w.name, ['Doorway row', 'Dumbbell curl']);
  assert.equal(grow(S, S.custom, done(8)).changes.length, 0);
  assert.deepEqual(grow(S, S.custom, done(15)).changes, [{ from: 'Dumbbell curl', to: 'Hand-resisted curl' }]);
});
test('editing a workout by hand is kept when the plan is made again', () => {
  const S = person({ difficulty: 3 }), w = S.custom.workouts[0], gone = w.moves[1];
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
test('the plan is as long as the length someone picked', () => {
  for (const length of [10, 30, 45, 60, 75, 90]) for (const where of ['At home', 'At the gym']) for (const gear of [{}, OWN]) for (const [intensity, difficulty] of [[1, 1], [3, 2], [5, 5]]) for (const days of [2, 3, 4, 5, 6]) {
    const S = person({ length, where, ...gear, intensity, difficulty, days });
    S.custom.workouts.forEach((w) => { assert.equal(w.minutes, length, `${w.name} ${where} ${intensity} ${difficulty} ${days}`); assert.ok(Math.abs(minutes(S, w) - length) <= 7, `${w.name} ${minutes(S, w)}`); });
  }
});
test('a workout holds few moves, and long ones get longer rests and more sets instead', () => {
  for (const [length, most] of [[30, 5], [45, 7], [60, 8], [90, 9]]) for (const intensity of [2, 3, 5]) for (const days of [3, 4, 6]) {
    const S = person({ dumbbells: [[8, 2]], bands: ['Light', 'Medium', 'Heavy'], length, intensity, days });
    S.custom.workouts.forEach((w) => assert.ok(w.moves.length <= most, `${length} ${intensity} ${days} ${w.name}: ${w.moves.length}`));
  }
});
test('bands take over where the dumbbells are too light', () => {
  const S = person({ dumbbells: [[8, 2]], bands: ['Light', 'Medium', 'Heavy'], length: 60, days: 4 }), all = S.custom.workouts.flatMap((w) => w.moves);
  ['Goblet squat', 'Romanian deadlift', 'Bent-over row', 'Dumbbell floor press'].forEach((n) => assert.equal(all.includes(n), false, n));
  assert.ok(all.filter((n) => T.moveNamed(n).gear.includes('Band')).length >= 6);
});
test('less time keeps the main moves of the day', () => {
  const S = person({ length: 90, days: 4 }), w = S.custom.workouts[0], items = dayFor(S, w, 30);
  assert.ok(items.length <= T.mostMoves(30));
  assert.equal(items[0].name, w.moves[0]);
  assert.ok(Math.abs(T.totalMinutes(T.timed(S, 30), items) - 30) <= 7);
});
test('a plan made with the older rules is made again once, with its names, days and logged workouts', () => {
  const S = person({ length: 90, days: 4 }), w = S.custom.workouts[0], old = w.name;
  Object.assign(S, T.startProgram(S, S.custom.program.name, '2026-12-21'));
  w.moves = w.moves.concat(['Superman', 'Dead bug', 'Bird dog', 'Side leg lift', 'Leg circles'].filter((n) => !w.moves.includes(n))); w.sets = w.moves.map(() => 3); w.name = 'My push day';
  S.custom.program.workouts = S.custom.program.workouts.map((n) => n === old ? w.name : n);
  S.harder = { 'Chair dip': { reps: 12, was: { reps: 0, weight: null } } }; S.targets = { 'Chair dip': 12 };
  S.sessions = [session(S, 'Pull', 1, 'Just right')]; S.changed = { '2026-12-27': 'My push day' };
  delete S.rules; delete S.out;
  const before = tidy(JSON.parse(JSON.stringify(S)));
  assert.deepEqual([before.rules, before.out], [1, {}]);
  const now = upgrade(before), first = now.custom.workouts[0];
  assert.ok(first.name === 'My push day' && first.moves.length < w.moves.length && first.minutes === 90);
  assert.deepEqual([now.custom.program.workouts, now.changed, now.sessions, now.program], [S.custom.program.workouts, S.changed, S.sessions, S.program]);
  assert.equal(now.harder['Chair dip'].reps, undefined);
  assert.notEqual(now.targets['Chair dip'], 12);
  assert.deepEqual(upgrade(now), {});
  assert.equal(upgrade(tidy({ ready: true })).custom, null);
});
test('a new custom plan leaves no planned days from before, and keeps logged workouts', () => {
  const S = person({ days: 5 });
  Object.assign(S, T.startProgram(S, S.custom.program.name, '2026-12-21'));
  S.changed = { '2026-12-22': 'Pull', '2026-12-27': 'Push', '2026-12-29': '', '2026-12-30': 'Core stability' };
  S.minutes = { date: '2026-12-24', n: 80 };
  S.sessions = [session(S, 'Push', 1, 'Just right', '2026-12-21T12:00:00Z')];
  S.days = 2; S.custom = makePlan(S);
  Object.assign(S, T.startProgram(S, S.custom.program.name, '2026-12-24'));
  const planned = Array.from({ length: 11 }, (_, i) => T.plannedFor(S, `2026-12-${21 + i}`));
  assert.deepEqual(planned.map((x) => !!x), [false, false, false, true, false, false, false, true, false, false, true]);
  assert.ok(planned.filter(Boolean).every((name) => S.custom.program.workouts.includes(name)));
  assert.equal(S.minutes, null);
  assert.equal(S.sessions.length, 1);
});
test('days left over from an older plan are cleared once', () => {
  const S = person({ days: 4 });
  S.program = { name: S.custom.program.name, monday: '2026-12-14', from: '2026-12-14' }; S.changed = { '2026-12-27': 'Push' };
  assert.deepEqual(clearOld(S, '2026-12-24'), {});
  delete S.custom.clean;
  const now = { ...S, ...clearOld(S, '2026-12-24') };
  assert.deepEqual([now.changed, now.program.from, now.program.monday], [{}, '2026-12-24', '2026-12-14']);
  assert.deepEqual(clearOld(now, '2026-12-25'), {});
  const other = { ...S, program: { name: 'Low-Impact Strength', monday: '2026-12-14', from: '2026-12-14' } };
  assert.equal(clearOld(other, '2026-12-24').changed, undefined);
});

test('one weekday can get another length or workout, just as hard, and stays that way', () => {
  const S = person({ days: 4, length: 60, intensity: 4 }), { on } = S.custom.program, before = JSON.stringify(S.custom), at = (custom, day) => custom.workouts.find((w) => w.name === custom.program.workouts[custom.program.on.indexOf(day)]);
  const hard = (w) => w.moves.reduce((n, m) => n + T.LEVELS.indexOf(T.moveNamed(m).level), 0) / w.moves.length;
  /* The same workout in half the time: its main moves stay. */
  const long = at(S.custom, on[0]), short = at(changeDays(S, [on[0]], long.area, 30), on[0]);
  assert.equal(JSON.stringify(S.custom), before);
  assert.deepEqual([short.name, short.minutes, short.moves.slice(0, 2)], [long.name, 30, long.moves.slice(0, 2)]);
  assert.ok(hard(short) >= hard(long) - 0.3, `${hard(short)} ${hard(long)}`);
  /* A rest day becomes a workout, and a workout a rest day. */
  S.custom = changeDays(S, [6], 'full', 30);
  assert.deepEqual([S.custom.program.days, S.custom.program.on.includes(6), at(S.custom, 6).minutes, areaOn(S.custom, 6)], [5, true, 30, 'full']);
  S.custom = changeDays(S, [on[1]], 'rest', 30);
  assert.deepEqual([S.custom.program.days, areaOn(S.custom, on[1])], [4, 'rest']);
  assert.equal(S.custom.workouts.length, new Set(S.custom.program.workouts).size);
  /* Both stay when the plan is made again, and after saving. */
  S.focus = ['Biceps']; S.custom = makePlan(tidy(JSON.parse(JSON.stringify(S))));
  assert.deepEqual([areaOn(S.custom, 6), at(S.custom, 6).minutes, areaOn(S.custom, on[1])], ['full', 30, 'rest']);
  /* Going back to the usual number of days drops both. */
  S.custom = usualDays(S.custom);
  assert.deepEqual(makePlan(S).program.on, on);
});
test('changing one of two light days leaves the other alone, and changing both keeps them the same', () => {
  const S = person({ days: 6, light: 2, length: 60 }), days = S.custom.program.on.filter((d) => areaOn(S.custom, d) === 'light');
  const one = changeDays(S, [days[0]], 'light', 30), both = changeDays(S, days, 'light', 30), minutes = (c) => days.map((d) => c.workouts.find((w) => w.name === c.program.workouts[c.program.on.indexOf(d)]).minutes);
  assert.deepEqual([minutes(one), minutes(both)], [[30, 45], [30, 30]]);
  assert.deepEqual([one.workouts.length, both.workouts.length], [S.custom.workouts.length + 1, S.custom.workouts.length]);
  assert.equal(makePlan({ ...S, custom: both, focus: ['Abs'] }).workouts.filter((w) => w.light).length, 1);
});
test('a day can become any kind of workout at any length', () => {
  const S = person({ dumbbells: [[8, 2]], bands: ['Light', 'Medium', 'Heavy'], length: 60, days: 4 });
  DAY_AREAS.filter((a) => a !== 'rest').forEach((area) => [10, 30, 60, 120].forEach((n) => {
    const c = changeDays(S, [6], area, n), w = c.workouts.find((x) => x.name === c.program.workouts[c.program.on.indexOf(6)]);
    assert.ok(w.moves.length && w.minutes <= n, `${area} ${n}: ${w.minutes}`);
    if (n === 30 || n === 60) assert.equal(w.minutes, n, `${area} ${n}`);
  }));
});
test('two days of the plan can trade places, and stay that way', () => {
  const S = person({ days: 4 }), kinds = (c) => [0, 1, 2, 3, 4, 5, 6].map((d) => { const i = c.program.on.indexOf(d); return i < 0 ? 'Rest' : c.program.workouts[i]; }), was = kinds(S.custom);
  const put = (list, a, b) => list.map((x, d) => d === a ? list[b] : d === b ? list[a] : x);
  for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) assert.deepEqual(kinds(tradeDays(S.custom, a, b)), put(was, a, b));
  S.custom = tradeDays(S.custom, 0, 3); S.custom = tradeDays(S.custom, 3, 2);
  const now = put(put(was, 0, 3), 3, 2);
  assert.deepEqual(kinds(S.custom), now); assert.equal(S.custom.program.days, 4); assert.equal(isStale(S), false);
  /* Made again from other answers that keep the same kinds of days. */
  S.intensity = S.intensity === 3 ? 4 : 3; S.custom = makePlan(S);
  assert.deepEqual(kinds(S.custom), now);
  /* A day changed by hand moves along, and is still that way after. */
  S.custom = changeDays(S, [0], 'core', 30); S.custom = tradeDays(S.custom, 0, 6);
  assert.deepEqual([areaOn(S.custom, 6), areaOn(S.custom, 0)], ['core', 'rest']);
  S.length = 60; S.custom = makePlan(S);
  assert.deepEqual([areaOn(S.custom, 6), areaOn(S.custom, 0)], ['core', 'rest']);
  /* Another number of days is a new week. */
  S.days = 3; S.custom = makePlan(S);
  assert.equal(S.custom.from, undefined);
});
