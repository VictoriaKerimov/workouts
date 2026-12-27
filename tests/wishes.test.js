import test from 'node:test';
import assert from 'node:assert/strict';
import { areaOn, betterDays, changeDays, daysOn, editPlan, isStale, makePlan } from '../js/custom.js';
import { fresh, tidy } from '../js/store.js';
import * as T from '../js/training.js';
import { dayNames, readWishes, wishLines } from '../js/wishes.js';

const said = (text) => wishLines(text).map((x) => x.t).join(' | ');
const person = (ask, more = {}) => { const S = { ...fresh(), days: 4, length: 45, difficulty: 3, ...more, ask }; S.place = S.where === 'At the gym' ? 'Gym' : 'Home'; S.custom = makePlan(S); return S; };
const movesOf = (S) => S.custom.workouts.flatMap((w) => w.moves), notes = (S) => S.custom.notes.map((x) => x.t).join(' | ');

test('everyday sentences are read the way they are meant', () => {
  Object.entries({
    'no lunges, more glutes, rest on Sundays': 'No lunges | More glutes | No workouts on Sundays',
    'I hate lunges and planks but love pilates': 'No lunges | No planks | More Pilates',
    'My knees hurt when I do squats': 'No squats | Go easy on: knees',
    'my back, knees and hips hurt': 'Go easy on: back, knees and hips',
    'I have a bad back and want bigger shoulders': 'More shoulders | Go easy on: back',
    'more chest and shoulders, my knees hurt': 'More chest | More shoulders | Go easy on: knees',
    'don’t skip leg day': 'More legs',
    'No more cardio please': 'No cardio',
    'less cardio, more biceps': 'Less cardio | More biceps',
    'swap lunges for squats': 'No lunges | Add squats',
    'Push ups are too hard': 'No push-ups',
    'I don’t have dumbbells': 'No dumbbell moves',
    'only pilates': 'Only Pilates',
    'Monday to Friday only': 'No workouts on Saturdays and Sundays',
    'I can only train on Mon, Wed and Fri': 'No workouts on Tuesdays, Thursdays, Saturdays and Sundays',
    '': '', 'hi, thanks!': '',
  }).forEach(([text, want]) => assert.equal(said(text), want, text));
});
test('what it can’t use is said, not guessed at', () => {
  assert.equal(said('teach me a handstand'), 'Can’t use “teach me a handstand”');
  assert.equal(said('legs on Fridays'), 'Can’t use “legs on Fridays”');
  assert.equal(said('30 minutes'), 'Set “30 minutes” in Workout length');
  assert.equal(said('my knees are fine'), 'Can’t use “knees are fine”');
  assert.deepEqual(readWishes('swimming').want, []);
  /* The word still being typed is not called out yet. */
  assert.equal(wishLines('no burp', true).length, 0);
});
test('the plan follows it', () => {
  for (const where of ['At home', 'At the gym']) for (const days of [2, 4, 6]) for (const light of [0, 1]) for (const [text, out] of [['no push-ups or squats', /push-up|squat(?! thrust)/i], ['no jumping', /^(High knees|Squat jump|Squat thrust)$/], ['no planks, no core', /plank/i]]) {
    assert.deepEqual(movesOf(person(text, { where, days, light })).filter((n) => out.test(n)), [], text);
  }
  assert.ok(movesOf(person('add mountain climbers', { intensity: 1, difficulty: 1 })).includes('Mountain climber'));
  assert.equal(notes(person('more pull-ups')), 'Couldn’t add pull-ups: needs pull-up bar');
  assert.ok(movesOf(person('more pull-ups', { other: ['Pull-up bar'], difficulty: 1 })).includes('Pull-up'));
  assert.equal(notes(person('more pull-ups. My shoulders hurt', { other: ['Pull-up bar'] })), 'Couldn’t add pull-ups: hard on: shoulders | Easy on: shoulders');
  const sore = person('my knees hurt');
  assert.ok(movesOf(sore).every((n) => !T.moveNamed(n).care.includes('Knees')));
  assert.ok(T.buildWorkout(sore, '', 60).every((x) => !T.moveNamed(x.name).care.includes('Knees')));
  const sets = (S, type) => S.custom.workouts.reduce((n, w) => n + w.moves.reduce((k, m, i) => k + (T.moveNamed(m).type === type ? w.sets[i] : 0), 0), 0), base = { goal: 'More energy' };
  assert.ok(sets(person('less cardio', base), 'Cardio') < sets(person('', base), 'Cardio'));
  assert.ok(sets(person('more pilates'), 'Pilates') > sets(person(''), 'Pilates'));
});
test('muscles left out leave no empty days', () => {
  const S = person('no legs', { days: 6 });
  assert.equal(S.custom.program.workouts.length, 6);
  S.custom.workouts.forEach((w) => { assert.ok(w.moves.length >= 2 && w.color, w.name); w.moves.map(T.moveNamed).forEach((m) => assert.ok(!m.main.some((x) => ['quadriceps', 'gluteal', 'hamstring'].includes(x)), m.name)); });
  assert.equal(new Set(S.custom.workouts.map((w) => w.name)).size, S.custom.workouts.length);
});
test('only one kind of training is only that', () => {
  const S = person('only pilates');
  assert.ok(movesOf(S).every((n) => ['Pilates', 'Stretch'].includes(T.moveNamed(n).type)));
  assert.equal(S.custom.program.workouts.join(), 'Pilates,Pilates,Pilates,Pilates');
  assert.match(notes(person('only stretching')), /Only stretching \| Too few moves/);
  assert.ok(movesOf(person('only bodyweight', { dumbbells: [[8, 2]] })).every((n) => T.moveNamed(n).gear[0] === 'No gear'));
});
test('free days stay free', () => {
  assert.deepEqual(daysOn(3, []), [0, 2, 4]);
  assert.deepEqual(daysOn(3, [0]), [1, 3, 5]);
  for (let days = 1; days <= 6; days++) for (let off = 0; off < 7; off++) assert.ok(daysOn(days, [off]).length === days && !daysOn(days, [off]).includes(off));
  const S = person('only weekends', { days: 5, light: 3 });
  assert.deepEqual(S.custom.program.on, [5, 6]);
  assert.match(notes(S), /That leaves room for 2 days a week, not 5/);
  S.program = { name: S.custom.program.name, monday: '2026-11-30', from: '2026-11-30' };
  S.sessions = [7, 8, 9, 14, 15, 16].map((d) => ({ date: `2026-12-${String(d).padStart(2, '0')}` }));
  assert.equal(betterDays(S, '2026-12-22'), 0);
});
test('typing something makes the plan out of date, and older saves load without it', () => {
  const S = person('');
  assert.equal(isStale(S), false);
  assert.equal(isStale({ ...S, ask: ' ' }), false);
  assert.equal(isStale({ ...S, ask: 'no lunges' }), true);
  const { ask, ...old } = S;
  assert.equal(tidy(old).ask, '');
  assert.equal(isStale(tidy(old)), false);
});
test('asking for a move brings it back once, until it is taken out again', () => {
  const S = person('add inchworms'), w = S.custom.workouts.find((x) => x.moves.includes('Inchworm'));
  S.custom = editPlan(S, w.name, w.name, w.moves.filter((n) => n !== 'Inchworm'));
  S.days = 5; S.custom = makePlan(S);
  assert.ok(!movesOf(S).includes('Inchworm'));
  assert.match(notes(S), /took it out/);
  S.ask = 'please add inchworms'; S.custom = makePlan(S);
  assert.ok(movesOf(S).includes('Inchworm'));
});
test('light days go on the weekdays someone names', () => {
  const at = (S) => S.custom.program.on.filter((d, i) => S.custom.workouts.find((w) => w.name === S.custom.program.workouts[i]).light);
  Object.entries({
    'light days on Wednesday and Sunday': 'Light on Wednesdays and Sundays',
    'I want 2 light days, Wed and Sun': 'Light on Wednesdays and Sundays',
    'Light days should be on Mondays, Thursdays and Saturdays please': 'Light on Mondays, Thursdays and Saturdays',
    'make Fridays easy': 'Light on Fridays',
    'Can you make Sunday a light day': 'Light on Sundays',
    'my light day should be Tuesday': 'Light on Tuesdays',
    'easy on weekends': 'Light on Saturdays and Sundays',
    'light on Wednesday, Sunday off': 'No workouts on Sundays | Light on Wednesdays',
    'rest on Sundays and light on Wednesdays': 'No workouts on Sundays | Light on Wednesdays',
    'rest on Sunday, Wednesday light': 'No workouts on Sundays | Light on Wednesdays',
    'no lunges, light days on Friday, more glutes': 'No lunges | More glutes | Light on Fridays',
    'no light days on Monday': 'Not light on Mondays',
    'Monday should not be light': 'Not light on Mondays',
    'go easy on my knees': 'Go easy on: knees',
    'light days': 'Say which days are light, like “light days on Friday”',
    'light days wed sun': 'Light on Wednesdays and Sundays',
    'light day after leg day': 'Light after leg days',
    '2 light days': '2 light days',
    'light days every other day': 'Light every other workout',
    'I want light days to be in between the hard days': 'Light every other workout',
    'light days in the middle of the week': 'Light on Wednesdays',
    'light days on wensday': 'Light on Wednesdays',
    'have 2 light days a week on tuesday and friday': 'Light on Tuesdays and Fridays',
    'light days on Wednesday and Sunday, 30 min': 'Light on Wednesdays and Sundays | Light days of 30 min',
    'make my rest day on Sunday 30 min': 'Light on Sundays | Light days of 30 min',
    'light day before push day, no lunges': 'No lunges | Light before push days',
    'light days on Friday, 45 minute workouts': 'Light on Fridays | Set “45 minute” in Workout length',
    'harder, 4 days a week': 'Set “harder” in Intensity | Set “4 days a week” in Days a week',
    'light cardio, more abs': 'More abs | More cardio | Can’t use “light”',
  }).forEach(([text, want]) => assert.equal(said(text), want, text));
  /* The days are trained on, and the rest of the week still adds up. */
  for (const days of [2, 3, 4, 5, 6]) for (const light of [0, 1, 2]) for (const [ask, named] of [['light days on Wednesday and Sunday', [2, 6]], ['light on Friday', [4]]]) {
    const S = person(ask, { days, light }), label = `${ask} ${days} ${light}`;
    assert.equal(S.custom.program.on.length, days, label);
    assert.ok(named.every((d) => at(S).includes(d)), label);
    assert.equal(at(S).length, Math.max(named.length, Math.min(light, days - 1)), label);
  }
  assert.match(notes(person('light days on Wednesday and Sunday')), /^Light on Wednesdays and Sundays$/);
  /* Naming a day that shouldn't be light moves the light day. */
  const usual = at(person('', { light: 1 }))[0], name = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][usual];
  assert.ok(!at(person(`no light day on ${name}`, { light: 1 })).includes(usual));
  assert.match(notes(person('light on weekdays', { days: 3 })), /Couldn’t make Thursdays and Fridays light: only 3 days a week/);
});

test('light days can be placed by what comes before them, spread out, given a length, and win over a day changed by hand', () => {
  const kinds = (S) => S.custom.program.on.map((d) => areaOn(S.custom, d)), light = (S) => S.custom.workouts.find((w) => w.light);
  for (const days of [3, 4, 5, 6]) {
    const list = kinds(person('light day after leg day', { days }));
    assert.ok(list.every((k, i) => k !== 'light' || ['quads', 'glutes', 'lower'].includes(list[i - 1])) && list.includes('light'), `${days} ${list}`);
  }
  assert.equal(kinds(person('light days every other day', { days: 6 })).map((k) => k === 'light').join(), 'false,true,false,true,false,true');
  assert.equal(kinds(person('3 light days', { days: 6 })).filter((k) => k === 'light').length, 3);
  assert.equal(kinds(person('no light days', { days: 6, light: 2 })).includes('light'), false);
  assert.equal(light(person('light days on Sunday, 30 min', { length: 60 })).minutes, 30);
  const S = person('', { days: 6, light: 1, length: 60 }), day = S.custom.program.on[kinds(S).indexOf('light')];
  S.custom = changeDays(S, [day], 'full', 30);
  S.ask = `light on ${dayNames([day])}`; S.custom = makePlan(S);
  assert.equal(areaOn(S.custom, day), 'light');
});
