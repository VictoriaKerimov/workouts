// The custom plan: made from the setup answers, then changed a little after each workout. docs/training-rules.md has the reasons.
// S.custom is { made, program, workouts, skip, reached, log, asked }. `skip` holds moves to leave out, `reached` moves that were
// grown into or picked by hand, so making the plan again never starts from zero.
import { MOVES, OLD_PROGRAMS, PROGRAMS, WORKOUTS } from './data.js';
import { addDays, mondayOf } from './dates.js';
import { MUSCLES } from './muscles.js';
import * as T from './training.js';

export const TYPES = ['Strength', 'Calisthenics', 'Pilates', 'Cardio', 'Core', 'Stretching'];
export const FOCUS = ['Chest', 'Shoulders', 'Biceps', 'Triceps', 'Upper back', 'Abs', 'Glutes', 'Quads', 'Hamstrings', 'Calves'];
export const lengthOf = (S) => S.length || T.levelMinutes(S);

/* Moves from easier to harder. A move that has become easy makes way for the next one its person can do. */
const LADDERS = [
  ['Wall push-up', 'Kneeling push-up', 'Push-up', 'Pike push-up'], ['Chair squat', 'Bodyweight squat', 'Reverse lunge'], ['Goblet squat', 'Reverse lunge'],
  ['Superman pull', 'Doorway row', 'Pull-up'], ['Dead hang', 'Pull-up'], ['Glute bridge', 'Reverse plank'], ['Dead bug', 'Plank'], ['Bird dog', 'Plank'],
  ['Single-leg stretch', 'Roll-up', 'Double-leg stretch', 'Teaser'], ['The hundred', 'Double-leg stretch'], ['March in place', 'High knees'], ['Step back and reach', 'Squat thrust', 'Squat jump'],
  ['Mountain climber', 'Squat thrust'], ['Dumbbell curl', 'Hand-resisted curl'], ['Band curl', 'Hand-resisted curl'], ['Shoulder press', 'Pike push-up'],
];
const levelOf = (move) => T.LEVELS.indexOf(move.level);
const planPlace = (S) => S.where === 'At home' ? 'Home' : 'Gym';
/* The right equipment, a weight to use with it, and no sore spot in the way. */
function canDo(S, move) {
  const at = { ...S, place: planPlace(S) }, gear = T.ownGear(at);
  return move.gear.every((g) => gear.includes(g)) && !T.soreSpots(S, move).length && (!T.usesWeight(move.name) || at.place === 'Gym' || T.weightsFor(at, move.name).length > 0);
}

/* ---------- Making the plan ---------- */
const works = (...muscles) => (m) => ['Strength', 'Calisthenics'].includes(m.type) && m.main.some((x) => muscles.includes(x));
const SLOTS = {
  legs: works('quadriceps'), push: works('chest'), pull: works('upper-back'), shoulders: works('deltoids'), biceps: works('biceps'), triceps: works('triceps'),
  hinge: (m) => works('hamstring', 'gluteal')(m) && !m.main.includes('quadriceps'),
  core: (m) => (m.type === 'Core' || m.name === 'Plank' || m.type === 'Pilates') && m.main.some((x) => ['abs', 'lower-back'].includes(x)),
  pilates: (m) => m.type === 'Pilates', cardio: (m) => m.type === 'Cardio', stretch: (m) => m.type === 'Stretch',
};
const TYPE_SLOTS = { Strength: ['legs', 'push', 'pull', 'hinge'], Calisthenics: ['push', 'legs', 'pull', 'core'], Pilates: ['pilates', 'pilates'], Cardio: ['cardio', 'cardio'], Core: ['core', 'core'], Stretching: ['stretch'] };
/* Big lifts, then small ones, then core and cardio, then stretches. */
function order(move) {
  if (move.type === 'Stretch') return 3;
  if (['Cardio', 'Core', 'Pilates'].includes(move.type) || move.name === 'Plank') return 2;
  return move.main.length === 1 && ['biceps', 'triceps', 'calves', 'forearm'].includes(move.main[0]) || move.name === 'Leg extension' ? 1 : 0;
}
/* The parts of a day, most important first. Every full day starts with legs, a push and a pull. */
function slotsFor(S, light) {
  const focus = S.focus.map((name) => `focus:${Object.keys(MUSCLES).find((m) => MUSCLES[m] === name)}`), types = S.types.flatMap((t) => TYPE_SLOTS[t]);
  const lifts = !S.types.length || S.types.some((t) => ['Strength', 'Calisthenics'].includes(t)), cardio = ['More energy', 'Stay healthy'].includes(S.goal) ? ['cardio'] : [];
  const extra = S.types.filter((t) => !['Strength', 'Calisthenics'].includes(t)).flatMap((t) => TYPE_SLOTS[t].slice(0, 1));
  if (light) return [...(extra.length ? types.filter((s) => ['pilates', 'cardio', 'core', 'stretch'].includes(s)) : ['cardio']), 'legs', 'push', 'pull', 'hinge', 'core', 'cardio', 'stretch', 'core', 'stretch', 'pilates', 'stretch'];
  if (!lifts) return ['legs', 'push', 'pull', ...focus, ...types, 'hinge', ...types, 'core', ...types];
  return ['legs', 'push', 'pull', ...focus, ...extra, 'hinge', ...cardio, 'core', 'shoulders', 'biceps', 'triceps', 'legs', 'pull', 'push', ...focus, 'core', 'hinge'];
}
function pickMove(S, slot, { cap, light, taken, used, skip, reached }) {
  const muscle = slot.startsWith('focus:') && slot.slice(6);
  const fits = muscle ? (m) => m.type !== 'Stretch' && m.main.includes(muscle) : SLOTS[slot];
  /* A much easier version of a move that is already in adds nothing. */
  const far = (m) => LADDERS.some((l) => l.includes(m.name) && taken.some((n) => l.includes(n) && Math.abs(l.indexOf(n) - l.indexOf(m.name)) > 1));
  const open = MOVES.filter((m) => fits(m) && !taken.includes(m.name) && !far(m) && canDo(S, m) && (levelOf(m) <= cap || (!light && reached.includes(m.name))));
  const list = open.some((m) => !skip.includes(m.name)) ? open.filter((m) => !skip.includes(m.name)) : open;
  const likesOnly = (type) => S.types.includes(type) && !S.types.includes(type === 'Strength' ? 'Calisthenics' : 'Strength');
  const score = (m) => (likesOnly(m.type) ? 4 : 0) + (T.usesWeight(m.name) && !likesOnly('Calisthenics') ? 3 : 0) + (reached.includes(m.name) ? 4 : 0)
    + (light ? 0 : levelOf(m) * 3) + (m.main.some((x) => S.focus.includes(MUSCLES[x])) ? 1 : 0) - Math.min(2, used[m.name] || 0) * 1.4 - (m.name === 'Dead hang' ? 3 : 0);
  return list.sort((a, b) => score(b) - score(a))[0];
}
/* Fills one day: as many moves as fit in the time, then more sets while there is time left. */
function makeDay(S, minutes, light, used, memory) {
  const top = { Easy: 0, Medium: 1, Hard: 2 }[S.intensity], able = { 'Just starting': S.intensity === 'Hard' ? 1 : 0, 'Now and then': 1 }[S.level] ?? 2;
  const cap = light ? 0 : Math.min(top, able), base = minutes <= 20 ? 2 : minutes <= 75 ? 3 : 4, most = light ? 3 : minutes >= 90 ? 5 : 4;
  const chosen = [], cost = (x) => T.setMinutes(S, x.name) * x.sets, total = () => chosen.reduce((sum, x) => sum + cost(x), 0);
  slotsFor(S, light).forEach((slot, i) => {
    if (chosen.length >= 12) return;
    const move = pickMove(S, slot, { cap, light, taken: chosen.map((x) => x.name), used, ...memory });
    if (!move) return;
    const item = { name: move.name, sets: move.type === 'Stretch' ? Math.min(2, base) : base + (slot.startsWith('focus:') && base < most ? 1 : 0) };
    if (i < 3 || total() + cost(item) <= minutes + 1) chosen.push(item);
  });
  if (!chosen.length) chosen.push({ name: 'Dead bug', sets: base }, { name: 'Glute bridge', sets: base });
  while (total() > minutes + 1 && chosen.some((x) => x.sets > 1)) chosen.reduce((a, b) => b.sets >= a.sets ? b : a).sets--;
  for (let added = true; added;) {
    added = false;
    chosen.forEach((x) => { if (x.sets < most && total() + T.setMinutes(S, x.name) <= minutes + 1) { x.sets++; added = true; } });
  }
  chosen.sort((a, b) => order(T.moveNamed(a.name)) - order(T.moveNamed(b.name)));
  chosen.forEach((x) => { used[x.name] = (used[x.name] || 0) + 1; });
  const real = total();
  return { minutes: Math.abs(real - minutes) <= 7 ? minutes : Math.max(5, Math.round(real / 5) * 5), moves: chosen.map((x) => x.name), sets: chosen.map((x) => x.sets) };
}
/* Full days never sit next to each other. The days between them are light. */
const WEEKS = { 2: 'AB', 3: 'ABC', 4: 'AaBb', 5: 'AaBCb', 6: 'AaBbCa' };
const ON = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
const COLORS = { A: 'sky', B: 'pink', C: 'butter', a: 'mint', b: 'lilac' };
const ANSWERS = ['goal', 'level', 'where', 'days', 'intensity', 'focus', 'types', 'care'];
const answersOf = (S) => JSON.stringify([...ANSWERS.map((key) => S[key]), lengthOf(S), S.where === 'At home' ? [S.dumbbells, S.kettlebells, S.bands, S.bar > 0, S.other] : 0]);
/* Do the answers differ from the ones the plan was made from? */
export const isStale = (S) => !S.custom || S.custom.made !== answersOf(S);

const withTotals = (custom) => {
  const workouts = custom.workouts.map((w) => ({ ...w, ...T.combined(w.moves.map(T.moveNamed)) }));
  return { ...custom, workouts, program: { ...custom.program, ...T.combined(workouts) } };
};
export function makePlan(S) {
  const old = S.custom, memory = { skip: old ? old.skip : [], reached: old ? old.reached : [] }, used = {}, length = lengthOf(S);
  const names = {}, taken = S.myWorkouts.concat(WORKOUTS).map((w) => w.name), days = Math.min(6, Math.max(2, S.days)), week = [...WEEKS[days]];
  const workouts = [...new Set(week)].sort((a, b) => (a > 'Z') - (b > 'Z')).map((key) => {
    const light = key > 'Z', day = makeDay(S, light ? Math.min(60, length) : length, light, light ? {} : used, light && key === 'b' ? { ...memory, skip: memory.skip.concat(['March in place', 'Chair squat', 'Wall push-up']) } : memory);
    let name = `${light ? 'Light day' : 'Full body'} ${key.toUpperCase()}`;
    while (taken.includes(name)) name = `Custom ${name.toLowerCase()}`;
    names[key] = name;
    const count = {};
    day.moves.forEach((n) => { const { type } = T.moveNamed(n); count[type] = (count[type] || 0) + 1; });
    return { name, type: Object.keys(count).sort((a, b) => count[b] - count[a])[0], color: COLORS[key], about: light ? 'Easier moves between the full days.' : 'Legs, push and pull.', ...day, light, custom: true };
  });
  let name = 'Custom Plan';
  while (S.myPrograms.concat(PROGRAMS, OLD_PROGRAMS).some((p) => p.name === name)) name = `My ${name}`;
  const program = { name, weeks: 4, ongoing: true, custom: true, days, on: ON[days], workouts: week.map((key) => names[key]), color: 'lilac', about: 'Made from your answers. It changes as you get stronger.', goals: [S.goal], styles: [] };
  return withTotals({ made: answersOf(S), program, workouts, ...memory, log: old ? old.log : [], asked: old ? old.asked : '' });
}
/* The plan with one workout edited by hand. Moves taken out stay out, and moves put in are kept when the plan is made again. */
export function editPlan(S, was, name, moves) {
  const { custom } = S, before = custom.workouts.find((w) => w.name === was), gone = before.moves.filter((n) => !moves.includes(n)), added = moves.filter((n) => !before.moves.includes(n));
  const sets = moves.map((n) => before.sets[before.moves.indexOf(n)] || 3);
  const minutes = Math.max(5, Math.round(moves.reduce((sum, n, i) => sum + T.setMinutes(S, n) * sets[i], 0) / 5) * 5);
  return withTotals({ ...custom, workouts: custom.workouts.map((w) => w === before ? { ...w, name, moves, sets, minutes: gone.length || added.length ? minutes : w.minutes } : w),
    program: { ...custom.program, workouts: custom.program.workouts.map((x) => x === was ? name : x) },
    skip: custom.skip.filter((n) => !added.includes(n)).concat(gone), reached: custom.reached.filter((n) => !gone.includes(n)).concat(added) });
}

/* ---------- Growing with the person ---------- */
function rung(S, name, up, limit, not) {
  for (const ladder of LADDERS.filter((l) => l.includes(name))) {
    const at = ladder.indexOf(name), list = up ? ladder.slice(at + 1) : ladder.slice(0, at).reverse();
    const next = list.find((n) => !not.includes(n) && levelOf(T.moveNamed(n)) <= limit && canDo(S, T.moveNamed(n)));
    if (next) return next;
  }
  return '';
}
/* What the plan becomes after a workout. A move makes way for a harder one once every set reaches one and a half times its reps
   and there is no heavier weight, or at its normal reps when two of the same kind of day in a row felt too easy (never
   straight to a Hard move). Two that felt too hard, or sets
   under half the reps, bring an easier one back. At most two moves change at a time. */
export function grow(S, custom, session) {
  const workout = custom.workouts.find((w) => w.name === session.name);
  if (!workout) return { custom, changes: [] };
  const before = S.sessions.filter((s) => s.id !== session.id && s.at < session.at && custom.workouts.some((w) => w.name === s.name && w.light === workout.light)).pop();
  const twice = !!before && before.feel === session.feel, limit = workout.light ? 0 : S.intensity === 'Easy' ? 1 : 2;
  const next = { ...custom, workouts: custom.workouts.map((w) => ({ ...w, moves: w.moves.slice(), sets: w.sets.slice() })), skip: custom.skip.slice(), reached: custom.reached.slice() }, changes = [];
  session.moves.filter((m) => !m.part && workout.moves.includes(m.name)).forEach((m) => {
    if (changes.length === 2) return;
    const { count } = T.dose(m.name), least = Math.min(...m.sets.map((x) => x.reps)), { weight } = m.sets[m.sets.length - 1];
    const heavier = typeof weight === 'number' && T.weightsFor(S, m.name).some((w) => w > weight + 0.3), enough = m.sets.length >= Math.min(2, workout.sets[workout.moves.indexOf(m.name)]);
    const up = session.feel !== 'Too hard' && enough && !heavier && least >= count * (session.feel === 'Too easy' && twice ? 1 : 1.5);
    const down = session.feel === 'Too hard' && (least < count / 2 || (twice && least <= count));
    const other = up || down ? rung(S, m.name, up, up && least < count * 1.5 ? Math.min(limit, 1) : limit, workout.moves) : '';
    if (!other) return;
    /* Light days keep their easy moves, so a change on a full day stays on full days. */
    next.workouts.filter((w) => w.light === workout.light && w.moves.includes(m.name) && !w.moves.includes(other)).forEach((w) => { w.moves[w.moves.indexOf(m.name)] = other; });
    if (!workout.light) {
      next.skip = next.skip.filter((n) => n !== other).concat(m.name);
      next.reached = next.reached.filter((n) => n !== m.name && n !== other).concat(other);
    }
    changes.push({ from: m.name, to: other });
  });
  if (!changes.length) return { custom, changes };
  next.log = [...changes.map((c) => ({ date: session.date, ...c })), ...custom.log].slice(0, 20);
  return { custom: withTotals(next), changes };
}
/* The number of days a week this person really trains, when their last two full weeks both missed or both beat the plan. 0 when it fits. */
export function betterDays(S, today) {
  if (!S.custom || !S.program || S.program.name !== S.custom.program.name) return 0;
  const monday = mondayOf(today), { days } = S.custom.program, weeks = [-14, -7].map((n) => addDays(monday, n));
  if (S.program.from > weeks[0] || (S.custom.asked && S.custom.asked > addDays(today, -28))) return 0;
  const [a, b] = weeks.map((w) => new Set(S.sessions.filter((s) => s.date >= w && s.date < addDays(w, 7)).map((s) => s.date)).size);
  if (a + b === 0) return 0;
  const real = a < days && b < days ? Math.max(2, a, b) : a > days && b > days ? Math.min(6, a, b) : days;
  return real === days ? 0 : real;
}
