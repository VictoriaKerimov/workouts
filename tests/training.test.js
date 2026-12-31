import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, OLD_MOVES, OLD_PROGRAMS, PROGRAMS, WORKOUTS } from '../js/data.js';
import { fresh, tidy } from '../js/store.js';
import { mondayOf } from '../js/dates.js';
import { NEW_PROGRAM_NAMES, NEW_WORKOUT_NAMES } from '../js/names.js';
import * as T from '../js/training.js';

const person = (more = {}) => ({ ...fresh(), ...more });
const LB = { dumbbells: [[10, 2], [15, 2], [20, 1]] };

test('every workout and program only names things that exist', () => {
  WORKOUTS.forEach((w) => w.moves.forEach((m) => assert.ok(T.moveNamed(m), m)));
  PROGRAMS.concat(OLD_PROGRAMS).forEach((p) => p.workouts.forEach((w) => assert.ok(T.workoutNamed(person(), w), w)));
  [MOVES.concat(OLD_MOVES), WORKOUTS, PROGRAMS.concat(OLD_PROGRAMS)].forEach((list) => assert.equal(new Set(list.map((x) => x.name)).size, list.length));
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
  assert.equal(T.weightNow(S, 'Goblet squat'), 20);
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

test('a program starts this week when a training day is left, otherwise on Monday', () => {
  const S = person(), from = (day) => T.startProgram(S, 'Low-Impact Strength', day).program;
  assert.deepEqual(from('2026-12-24'), { name: 'Low-Impact Strength', monday: '2026-12-21', from: '2026-12-24' });
  assert.deepEqual(from('2026-12-26'), { name: 'Low-Impact Strength', monday: '2026-12-28', from: '2026-12-28' });
});

test('the plan follows the program across weeks, the new year and its end', () => {
  const S = person();
  Object.assign(S, T.startProgram(S, 'Low-Impact Strength', '2026-12-24'));
  assert.equal(T.plannedFor(S, '2026-12-23'), '');
  assert.equal(T.plannedFor(S, '2026-12-24'), '');
  assert.equal(T.plannedFor(S, '2026-12-25'), T.programNamed(S, 'Low-Impact Strength').workouts[2]);
  assert.equal(T.plannedFor(S, '2027-01-04') !== '', true);
  assert.equal(T.weekNumber(S, '2027-01-04'), 3);
  assert.equal(T.plannedFor(S, '2027-01-15') !== '', true);
  assert.equal(T.plannedFor(S, '2027-01-18'), '');
  S.changed['2026-12-26'] = 'Core stability'; S.changed['2026-12-25'] = 'Express cardio';
  assert.equal(T.plannedFor(S, '2026-12-26'), 'Core stability');
  assert.deepEqual(T.startProgram(S, 'Core in Four', '2026-12-24').changed, { '2026-12-26': 'Core stability' });
});

test('every program fills every week with the right number of days', () => {
  PROGRAMS.forEach((p) => { for (let w = 1; w <= p.weeks; w++) { const week = T.programWeek(p, w); assert.equal(week.length, p.days); week.forEach((x) => assert.ok(x.workout)); } });
  assert.equal(mondayOf('2026-12-27'), '2026-12-21');
});

const ANY = { muscles: [], level: [], gear: [], type: [], goal: [], style: [], weeks: [1, 10], days: [2, 6], length: [10, 120] };
const count = (list, f, words = '') => list.filter((x) => T.matches(person(), x, { ...ANY, ...f }, words)).length;

test('library filters', () => {
  assert.equal(count(PROGRAMS, {}), PROGRAMS.length);
  assert.equal(count(MOVES, { length: [10, 20] }), MOVES.length);
  assert.equal(count(MOVES, {}, 'goblet squat'), 1);
  assert.equal(count(PROGRAMS, { type: ['Stretch'] }), PROGRAMS.length);
  /* Every pair of program filters finds something, apart from a few that contradict each other. */
  const LENGTHS = [[10, 20], [25, 45], [50, 75], [80, 120]], groups = { level: T.LEVELS, style: T.STYLES, gear: ['Gym', 'Some equipment', 'No gear'], goal: T.GOALS, days: [2, 3, 4, 5, 6].map((n) => [n, n]), weeks: [1, 3, 5, 7, 9].map((n) => [n, n + 1]), length: LENGTHS };
  const names = Object.keys(groups), pick = (k, v) => ({ [k]: T.SLIDERS[k] ? v : [v] }), never = ([x, y]) => ['Muscle building', 'Build muscle', 'Fat burning'].includes(x) && [1, 3].includes(y[0]) && y[1] === y[0] + 1, skip = ['Fat burning and 2,2', 'Build muscle and 10,20', 'Easy and High intensity', 'Medium and Low intensity', 'Hard and Low intensity', 'Calisthenics and Gym'], missing = [];
  names.forEach((a, i) => groups[a].forEach((x) => {
    assert.ok(count(PROGRAMS, pick(a, x)) >= 3, `${a} ${x}`);
    names.slice(i + 1).filter((b) => !(a === 'style' && ['goal', 'length'].includes(b))).forEach((b) => groups[b].forEach((y) => { if (!skip.includes(`${x} and ${y}`) && !never([x, y]) && !count(PROGRAMS, { ...pick(a, x), ...pick(b, y) })) missing.push(`${x} and ${y}`); }));
  }));
  assert.deepEqual(missing, []);
  assert.ok(count(PROGRAMS, { level: ['Hard'], days: [6, 6] }) >= 10);
});

test('an open end of a slider lets longer and shorter ones through', () => {
  const mine = { name: 'Mine', weeks: 12, days: 1, gear: ['No gear'], level: 'Easy', workouts: ['Core stability'], about: '' };
  assert.equal(count([mine], {}), 1);
  assert.equal(count([mine], { weeks: [4, 10], days: [2, 3] }), 1);
  assert.equal(count([mine], { weeks: [1, 9] }), 0);
  assert.equal(count([mine], { days: [3, 6] }), 0);
});

test('programs are split, apart from the full body ones and a few with their own goal', () => {
  const whole = PROGRAMS.filter((p) => !p.split).map((p) => p.name);
  whole.forEach((name) => assert.ok(/(Full|Total) Body/.test(name) || ['Pull-Up Progression', 'Push-Up and Core Strength', '1-Week Introduction', 'Gym Introduction'].includes(name), name));
  assert.equal(count(PROGRAMS, { muscles: ['Full body'] }), PROGRAMS.filter((p) => T.fullBodyShare(person(), p) > 0.5).length);
  assert.ok(whole.length <= 13);
  assert.equal(count(WORKOUTS.filter((w) => ['Full body dumbbells', 'Full body machines'].includes(w.name)), { muscles: ['Full body'] }), 2);
  assert.equal(count(WORKOUTS.filter((w) => ['Push strength', 'Core stability', 'Stretch and recovery'].includes(w.name)), { muscles: ['Full body'] }), 0);
  assert.equal(T.isFullBody(T.moveNamed('Dumbbell curl')), false);
  assert.equal(T.isFullBody(T.moveNamed('Squat to press')), true);
});

test('someone in the middle of a program that left the library keeps it', () => {
  const S = person({ program: { name: 'Push Pull Legs', monday: '2026-12-21', from: '2026-12-21' } });
  assert.equal(T.plannedFor(S, '2026-12-25'), 'Leg strength');
  assert.equal(PROGRAMS.some((p) => p.name === 'Push Pull Legs'), false);
});

test('programs run from 1 to 10 weeks, 2 to 6 days and 10 minutes to 2 hours', () => {
  const S = person(), ends = (list) => [Math.min(...list), Math.max(...list)];
  assert.deepEqual(ends(PROGRAMS.map((p) => p.weeks)), [1, 10]);
  assert.deepEqual(ends(PROGRAMS.map((p) => p.days)), [2, 6]);
  assert.deepEqual(ends(PROGRAMS.flatMap((p) => T.programMinutes(S, p))), [10, 120]);
  /* No workout of 80 minutes or more on two days in a row. */
  PROGRAMS.forEach((p) => { for (let w = 1; w <= p.weeks; w++) { const long = T.programWeek(p, w).filter((x) => T.workoutNamed(S, x.workout).minutes >= 80).map((x) => x.day); long.forEach((d) => assert.ok(!long.includes(d + 1), p.name)); } });
});

test('a planned workout keeps its own length unless the time is changed', () => {
  const S = person({ place: 'Gym' }), total = (items, minutes) => T.totalMinutes(T.timed(S, minutes), items);
  WORKOUTS.filter((w) => w.minutes >= 40).forEach((w) => {
    const items = T.buildWorkout(S, w.name, w.minutes);
    assert.deepEqual(items.map((x) => x.name), w.moves);
    assert.ok(Math.abs(total(items, w.minutes) - w.minutes) <= 10, `${w.name} ${total(items, w.minutes)}`);
  });
  assert.ok(total(T.buildWorkout(S, 'Gym endurance', 30), 30) < 35);
});

test('one-week programs wait for a full week', () => {
  assert.equal(T.startProgram(person(), '1-Week Introduction', '2026-12-24').program.monday, '2026-12-28');
  assert.equal(T.startProgram(person(), '1-Week Introduction', '2026-12-21').program.monday, '2026-12-21');
});

test('Total Body Strength is an hour a day with no gear, biceps included', () => {
  const S = person(), p = PROGRAMS.find((x) => x.name === 'Total Body Strength');
  assert.deepEqual([p.weeks, p.days, p.level, p.gear, T.programMinutes(S, p), T.fullBodyShare(S, p)], [4, 6, 'Medium', ['No gear'], [60, 60], 1]);
  p.workouts.forEach((w) => assert.ok(T.workoutNamed(S, w).moves.some((m) => T.moveNamed(m).main.includes('biceps')), w));
});

/* ---------- What the training research asks of the library ---------- */
/* Weekly sets per muscle, averaged over a program. A muscle that only helps counts half. */
const GROUPS = { quads: ['quadriceps'], 'back of legs': ['hamstring', 'gluteal'], chest: ['chest'], back: ['upper-back'], shoulders: ['deltoids'], biceps: ['biceps'], triceps: ['triceps'] };
function weeklySets(S, p) {
  const sum = Object.fromEntries(Object.keys(GROUPS).map((g) => [g, 0]));
  for (let week = 1; week <= p.weeks; week++) T.programWeek(p, week).forEach((x) => {
    const w = T.workoutNamed(S, x.workout);
    T.workoutItems(S, w, w.moves).forEach(({ name, sets }) => {
      const m = T.moveNamed(name);
      Object.entries(GROUPS).forEach(([g, list]) => { sum[g] += sets / p.weeks * (m.main.some((x) => list.includes(x)) ? 1 : m.also.some((x) => list.includes(x)) ? 0.5 : 0); });
    });
  });
  return sum;
}
test('muscle building programs give every big muscle eight to ten sets a week or more for six weeks or more', () => {
  const S = person({ place: 'Gym' });
  PROGRAMS.filter((p) => p.styles.includes('Muscle building')).forEach((p) => {
    assert.ok(p.weeks >= 6, p.name);
    Object.entries(weeklySets(S, p)).forEach(([g, n]) => assert.ok(n >= (['shoulders', 'biceps', 'triceps'].includes(g) ? 7.5 : 8), `${p.name}: ${g} ${n}`));
  });
});
test('strength programs work every big muscle at least three or four sets a week', () => {
  const S = person({ place: 'Gym' });
  PROGRAMS.filter((p) => p.styles.includes('Strength') || p.styles.includes('Calisthenics')).forEach((p) => Object.entries(weeklySets(S, p)).forEach(([g, n]) => assert.ok(n >= (p.days * T.programMinutes(S, p)[1] <= 30 ? 1.9 : 2.9), `${p.name}: ${g} ${n}`)));
});
test('hard days are never back to back, and there are at most three a week', () => {
  const S = person(), hard = (w) => w.level === 'Hard' || (w.level === 'Medium' && w.minutes > 35);
  /* A split of lifting days rests one part of the body while another works, so all its days can be hard. */
  PROGRAMS.filter((p) => !p.split || !p.styles.some((s) => ['Strength', 'Muscle building', 'Calisthenics'].includes(s))).forEach((p) => { for (let week = 1; week <= p.weeks; week++) {
    const days = T.programWeek(p, week).filter((x) => hard(T.workoutNamed(S, x.workout))).map((x) => x.day);
    assert.ok(days.length <= 3 && !days.some((d) => days.includes(d + 1)), `${p.name}, week ${week}: ${days}`);
  } });
});
test('fat burning programs last six weeks or more and add up to enough minutes', () => {
  const S = person();
  PROGRAMS.filter((p) => p.styles.includes('Fat burning')).forEach((p) => {
    const minutes = T.programWeek(p, 1).reduce((n, x) => n + T.workoutNamed(S, x.workout).minutes, 0);
    assert.ok(p.weeks >= 6 && minutes >= (p.level === 'Hard' ? 75 : 90), `${p.name}: ${p.weeks} weeks, ${minutes} min`);
  });
});
test('strength workouts put big lifts before curls, and core and cardio after them', () => {
  const small = ['Dumbbell curl', 'Band curl', 'Hand-resisted curl', 'Triceps pushdown', 'Leg extension'];
  const rank = (m) => m.type === 'Stretch' ? 3 : (m.type === 'Cardio' && !['Kettlebell swing', 'Squat jump'].includes(m.name)) || (m.main.length && m.main.every((x) => ['abs', 'obliques', 'lower-back'].includes(x))) || m.name === 'Plank' ? 2 : small.includes(m.name) ? 1 : 0;
  WORKOUTS.filter((w) => ['Strength', 'Calisthenics'].includes(w.type) && T.isFullBody(w) && !w.part && w.name !== 'Total body light session').forEach((w) => {
    const list = w.moves.map((n) => rank(T.moveNamed(n))), last = list.lastIndexOf(0), first = list.findIndex((r) => r >= 1);
    if (first >= 0 && first < last) assert.ok(list.slice(0, last).filter((r) => r >= 2).length === 0 && last - first <= 2, `${w.name}: ${w.moves[first]} comes early`);
  });
});

test('a plan that uses an old library name carries on', () => {
  const S = tidy({ program: { name: 'Biceps and Full Body', monday: '2026-12-28', from: '2026-12-28' }, changed: { '2027-01-03': 'Biceps and legs' }, liked: ['Biceps and push-ups'], myPrograms: [{ name: 'Mine', workouts: ['Light biceps and cardio'] }] });
  assert.equal(T.plannedFor(S, '2026-12-28'), 'Total body strength A');
  assert.equal(T.plannedFor(S, '2027-01-03'), 'Total body strength A');
  assert.deepEqual([S.liked, S.myPrograms[0].workouts], [['Total body strength B'], ['Total body light session']]);
});

test('no workout needs a towel, and past ones that did still open', () => {
  assert.deepEqual(WORKOUTS.filter((w) => w.moves.some((m) => m.startsWith('Towel'))), []);
  assert.equal(MOVES.some((m) => m.name.startsWith('Towel')), false);
  assert.equal(T.moveNamed('Towel row').name, 'Towel row');
});

test('a split program never works the same arm, chest, back or leg muscles two days in a row', () => {
  const S = person(), core = ['abs', 'obliques', 'lower-back'], main = (x) => T.workoutNamed(S, x.workout).moves.filter((n) => T.moveNamed(n).type !== 'Cardio' || T.moveNamed(n).level === 'Hard').flatMap((n) => T.moveNamed(n).main).filter((m) => !core.includes(m));
  const splits = PROGRAMS.filter((p) => p.split);
  assert.ok(splits.length);
  splits.forEach((p) => { for (let week = 1; week <= p.weeks; week++) {
    const days = T.programWeek(p, week);
    days.forEach((x) => { const next = days.find((y) => y.day === x.day + 1); if (next) assert.deepEqual(main(x).filter((m) => main(next).includes(m)), [], `${p.name}, day ${x.day}`); });
  } });
});

test('renamed programs and workouts exist, and no old name is used again', () => {
  const S = person();
  Object.entries(NEW_PROGRAM_NAMES).forEach(([old, now]) => { assert.ok(PROGRAMS.some((p) => p.name === now), now); assert.equal(T.programNamed(S, old), undefined, old); });
  Object.entries(NEW_WORKOUT_NAMES).forEach(([old, now]) => { assert.ok(T.workoutNamed(S, now), now); assert.equal(T.workoutNamed(S, old), undefined, old); });
});
test('someone\u2019s own program keeps its name even if the library used it once', () => {
  const S = tidy({ program: { name: 'Gym Muscle', monday: '2026-12-28', from: '2026-12-28' }, myPrograms: [{ name: 'Gym Muscle', workouts: ['Mine'] }], myWorkouts: [{ name: 'Gym legs' }], liked: ['Gym legs'] });
  assert.deepEqual([S.program.name, S.liked], ['Gym Muscle', ['Gym legs']]);
});
test('program progress starts at nothing, grows with workouts, and the custom plan has none', async () => {
  const { programPart } = await import('../js/history.js'), { makePlan } = await import('../js/custom.js');
  const S = { ...person(), program: { name: 'Low-Impact Strength', monday: '2026-12-21', from: '2026-12-21' }, sessions: [] }, { weeks } = T.programNamed(S, 'Low-Impact Strength');
  assert.equal(programPart(S), 0);
  const days = Array.from({ length: weeks * 7 }, (_, i) => new Date(Date.UTC(2026, 11, 21 + i)).toISOString().slice(0, 10)).filter((d) => T.plannedFor(S, d));
  S.sessions = [{ date: '2026-12-01', kind: 'Workout' }, { date: days[0], kind: 'Workout' }];
  assert.equal(programPart(S), 1 / days.length);
  S.sessions = days.map((date) => ({ date, kind: 'Workout' }));
  assert.equal(programPart(S), 1);
  S.custom = makePlan(S); S.program = { ...S.program, name: S.custom.program.name };
  assert.equal(programPart(S), 0);
});

test('a rest picked during a workout goes for every lift, unless a move has its own', () => {
  const S = person({ rest: 75, rests: { 'Push-up': 40 } });
  assert.deepEqual([T.restFor(S, 'Push-up'), T.restFor(S, 'Band row')], [40, 75]);
  assert.equal(T.restFor(S, 'Cobra stretch'), T.restAdvice('Cobra stretch'));
  assert.equal(tidy({ ready: true }).rest, 0);
});
test('timers ding once at 5, 2, 1 and 0 seconds', () => {
  let rung = 30;
  const heard = [];
  for (let left = 30; left >= 0; left -= 1) for (let again = 0; again < 2; again++) { const now = T.dingDue(left, rung); if (now !== null) { rung = now; heard.push(left); } }
  assert.deepEqual(heard, [5, 2, 1, 0]);
  /* Back from a locked phone: only the last one. */
  assert.equal(T.dingDue(0, 30), 0);
});
test('a timed set gets ready first and does both sides', () => {
  assert.deepEqual(T.timerSteps('Plank', 25).map((x) => x.seconds), [5, 25]);
  assert.deepEqual(T.timerSteps('Side plank', 20).map((x) => x.label), ['Get ready', 'Hold', 'Switch sides', 'Hold']);
  assert.equal(T.timerSteps('High knees', 30)[1].label, 'Go');
});

test('the warm-up adds its own time, and none when it is off', () => {
  const S = fresh(), items = T.buildWorkout(S, WORKOUTS[0].name, 30);
  assert.ok(T.warmUpMinutes(S, items, 30) >= 1);
  assert.equal(T.warmUpMinutes({ ...S, warm: false }, items, 30), 0);
  assert.equal(T.warmUpMinutes({ ...S, warmKind: 'Any', warmMinutes: 30 }, items, 30), 30);
});
test('the times on Home always hold the planned length and the one picked', async () => {
  const { timeChoices } = await import('../js/screens.js');
  assert.deepEqual(timeChoices(60, 60), [15, 30, 45, 60, 90, 120]);
  for (let a = 5; a <= 120; a += 5) for (let b = 5; b <= 120; b += 5) { const list = timeChoices(a, b); assert.ok(list.includes(a) && list.includes(b) && list.length === 6 && new Set(list).size === 6, `${a} ${b}`); }
});
