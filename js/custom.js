// The custom plan: made from the setup answers, then changed a little after each workout. docs/training-rules.md has the reasons.
// S.custom is { made, program, workouts, skip, reached, log, asked, ask, notes }. `ask` is what was typed under "Anything else?" and `notes` what came of it. `days` holds weekdays changed by hand, and `from` the ones that traded places. `skip` holds moves to leave out, `reached` moves that were
// grown into or picked by hand, so making the plan again never starts from zero.
import { MOVES, OLD_PROGRAMS, PROGRAMS, WORKOUTS } from './data.js';
import { addDays, mondayOf } from './dates.js';
import { MUSCLES } from './muscles.js';
import * as T from './training.js';
import { WHICH_DAYS, dayNames, lightLines, readWishes, settingLine, spotNames } from './wishes.js';

export const TYPES = ['Strength', 'Calisthenics', 'Pilates', 'Cardio', 'Core', 'Stretching'];
export const FOCUS = ['Chest', 'Shoulders', 'Biceps', 'Triceps', 'Upper back', 'Abs', 'Glutes', 'Quads', 'Hamstrings', 'Calves'];

/* Moves from easier to harder. A move that has become easy makes way for the next one its person can do. Earlier lines win, so resistance comes first. */
export const LADDERS = [
  ['Push-up', 'Band push-up', 'Decline push-up'], ['Wall push-up', 'Incline push-up', 'Kneeling push-up', 'Push-up', 'Decline push-up'], ['Dumbbell floor press', 'Dumbbell bench press', 'Barbell bench press'], ['Dumbbell floor press', 'Band chest press', 'Push-up'], ['Band chest press', 'Push-up'], ['Close-grip push-up', 'Decline push-up'],
  ['Chair squat', 'Bodyweight squat', 'Band squat', 'Band split squat', 'Bulgarian split squat'], ['Wall sit', 'Bodyweight squat', 'Split squat', 'Dumbbell split squat', 'Bulgarian split squat'], ['Goblet squat', 'Band squat'], ['Goblet squat', 'Dumbbell split squat'], ['Reverse lunge', 'Dumbbell split squat', 'Bulgarian split squat'], ['Step-up', 'Split squat'], ['Leg press', 'Barbell back squat'],
  ['Glute bridge', 'Band glute bridge', 'Single-leg glute bridge', 'Single-leg hip thrust'], ['Glute bridge', 'Hip thrust', 'Barbell hip thrust'], ['Hip thrust', 'Single-leg hip thrust'], ['Side leg lift', 'Band lateral walk'], ['Single-leg deadlift', 'Single-leg Romanian deadlift'], ['Romanian deadlift', 'Barbell Romanian deadlift', 'Barbell deadlift'], ['Romanian deadlift', 'Band Romanian deadlift', 'Single-leg Romanian deadlift'], ['Kettlebell deadlift', 'Romanian deadlift'],
  ['Superman pull', 'Doorway row', 'Band row', 'Band bent-over row'], ['Doorway row', 'One-arm doorway row'], ['One-arm row', 'Bent-over row', 'Barbell row'], ['Bent-over row', 'Band bent-over row'], ['Dead hang', 'Assisted pull-up', 'Pull-up'], ['Dead hang', 'Pull-up'], ['Lat pulldown', 'Assisted pull-up'], ['Reverse fly', 'Band pull-apart'],
  ['Shoulder press', 'Barbell overhead press'], ['Shoulder press', 'Band overhead press', 'Pike push-up'], ['Lateral raise', 'Band lateral raise'], ['Dumbbell curl', 'Band curl', 'Hand-resisted curl'], ['Hammer curl', 'Band curl'],
  ['Overhead triceps extension', 'Band triceps extension', 'Chair dip'], ['Chair dip', 'Close-grip push-up'], ['Calf raise', 'Single-leg calf raise'],
  ['Dead bug', 'Plank', 'Side plank', 'Hollow hold'], ['Bird dog', 'Plank'], ['Superman', 'Swimming'], ['Bicycle crunch', 'Leg raise', 'Double-leg stretch'],
  ['Single-leg stretch', 'Bicycle crunch'], ['Single-leg stretch', 'Roll-up', 'Double-leg stretch', 'Teaser'], ['The hundred', 'Double-leg stretch'], ['March in place', 'High knees'], ['Step back and reach', 'Squat thrust', 'Squat jump'], ['Mountain climber', 'Squat thrust'],
  ['Crunch', 'Bicycle crunch'], ['Bear plank', 'Plank', 'Plank shoulder tap', 'Renegade row'], ['Flutter kicks', 'Hollow hold'], ['Glute bridge', 'Hamstring walkout'], ['Donkey kick', 'Single-leg glute bridge'], ['Pike push-up', 'Wall handstand'], ['Butt kick', 'Jumping jack', 'Squat jump'],
];
/* Moves that are much the same. A workout gets one of each kind before it gets a second one. */
const KINDS = [
  ['Wall push-up', 'Kneeling push-up', 'Incline push-up', 'Push-up', 'Decline push-up', 'Band push-up', 'Close-grip push-up'], ['Dumbbell bench press', 'Barbell bench press', 'Machine chest press', 'Dumbbell floor press', 'Band chest press'],
  ['Bodyweight squat', 'Chair squat', 'Goblet squat', 'Band squat', 'Barbell back squat', 'Wall sit', 'Squat to press', 'Sumo squat'], ['Reverse lunge', 'Split squat', 'Bulgarian split squat', 'Dumbbell split squat', 'Band split squat', 'Lateral lunge'],
  ['Glute bridge', 'Single-leg glute bridge', 'Band glute bridge', 'Hip thrust', 'Single-leg hip thrust', 'Barbell hip thrust', 'Reverse plank', 'Hamstring walkout'], ['Romanian deadlift', 'Band Romanian deadlift', 'Barbell Romanian deadlift', 'Single-leg deadlift', 'Single-leg Romanian deadlift', 'Kettlebell deadlift', 'Barbell deadlift', 'Good morning'], ['Side leg lift', 'Band lateral walk', 'Hip abduction machine', 'Clamshell', 'Donkey kick'],
  ['Bent-over row', 'One-arm row', 'Band row', 'Band bent-over row', 'Barbell row', 'Cable row', 'Doorway row', 'One-arm doorway row'], ['Lat pulldown', 'Band pulldown', 'Pull-up', 'Assisted pull-up', 'Dead hang', 'Straight-arm pulldown', 'Dumbbell pullover'], ['Reverse fly', 'Band pull-apart', 'Face pull', 'Superman pull'],
  ['Shoulder press', 'Band overhead press', 'Barbell overhead press', 'Machine shoulder press', 'Pike push-up', 'Wall handstand'], ['Lateral raise', 'Band lateral raise', 'Front raise', 'Upright row'], ['Shrug', 'Farmer’s carry'], ['Dumbbell curl', 'Band curl', 'Cable curl', 'Hand-resisted curl'],
  ['Overhead triceps extension', 'Band triceps extension', 'Triceps pushdown', 'Triceps kickback'], ['Chair dip', 'Close-grip push-up'], ['Calf raise', 'Single-leg calf raise', 'Machine calf raise', 'Seated calf raise'], ['Bird dog', 'Superman', 'Swimming', 'Back extension'], ['Crunch', 'Bicycle crunch', 'Roll-up', 'Cable crunch'], ['Leg raise', 'Flutter kicks', 'Hanging knee raise'], ['Plank', 'Plank shoulder tap', 'Bear plank', 'Renegade row'], ['Russian twist', 'Band woodchop'], ['March in place', 'High knees', 'Mountain climber', 'Step back and reach', 'Squat thrust', 'Squat jump', 'Jumping jack', 'Butt kick', 'Shadow boxing'],
];
/* Moves for one joint. They come after the big ones that work several muscles at once. */
const SMALL = ['Lateral raise', 'Band lateral raise', 'Reverse fly', 'Band pull-apart', 'Face pull', 'Superman pull', 'Pec fly machine', 'Hip abduction machine', 'Band lateral walk', 'Side leg lift', 'Leg curl', 'Leg extension', 'Hip adduction machine', 'Clamshell', 'Donkey kick', 'Front raise', 'Upright row', 'Shrug', 'Farmer’s carry', 'Straight-arm pulldown'];
const alike = (a, b) => KINDS.some((k) => k.includes(a) && k.includes(b));
const levelOf = (move) => T.LEVELS.indexOf(move.level);
const CORE = ['abs', 'obliques', 'lower-back'];
const planPlace = (S) => S.where === 'At home' ? 'Home' : 'Gym';
/* The right equipment and a weight to use with it. */
function hasGear(S, move) {
  const at = { ...S, place: planPlace(S) }, gear = T.ownGear(at);
  return move.gear.every((g) => gear.includes(g)) && (!T.usesWeight(move.name) || at.place === 'Gym' || T.weightsFor(at, move.name).length > 0);
}
/* The gear for it, no sore spot in the way, and not something its person asked to leave out. */
const canDo = (S, move) => hasGear(S, move) && !T.isUnwanted(S, move);

/* ---------- Making the plan ---------- */
const works = (...muscles) => (m) => ['Strength', 'Calisthenics'].includes(m.type) && m.main.some((x) => muscles.includes(x));
const SLOTS = {
  legs: works('quadriceps'), push: works('chest'), pull: works('upper-back'), shoulders: works('deltoids'), biceps: works('biceps'), triceps: works('triceps'),
  hinge: (m) => works('hamstring', 'gluteal')(m) && !m.main.includes('quadriceps'),
  core: (m) => (m.type === 'Core' || m.name === 'Plank' || m.type === 'Pilates') && m.main.some((x) => ['abs', 'lower-back'].includes(x)),
  pilates: (m) => m.type === 'Pilates', cardio: (m) => m.type === 'Cardio', stretch: (m) => m.type === 'Stretch',
};
/* Big lifts, then small ones, then core and cardio, then stretches. */
function order(move) {
  if (move.type === 'Stretch') return 3;
  if (['Cardio', 'Core', 'Pilates'].includes(move.type) || move.name === 'Plank') return 2;
  return move.main.length === 1 && ['biceps', 'triceps', 'calves', 'forearm'].includes(move.main[0]) || SMALL.includes(move.name) ? 1 : 0;
}
/* The areas a week is split into: name, short name for the calendar, the muscles it may work, and its moves with the most important first.
   Core goes with every area. */
const AREAS = {
  full: ['Full body', 'Full', Object.keys(MUSCLES), ['legs', 'push', 'pull', 'hinge', 'shoulders', 'biceps', 'triceps']],
  upper: ['Upper body', 'Upper', ['chest', 'deltoids', 'triceps', 'upper-back', 'biceps', 'trapezius', 'forearm'], ['push', 'pull', 'shoulders', 'pull', 'biceps', 'triceps', 'push', 'shoulders']],
  lower: ['Lower body', 'Lower', ['quadriceps', 'gluteal', 'hamstring', 'adductors', 'calves'], ['legs', 'hinge', 'legs', 'hinge', 'calves', 'glutes', 'legs']],
  push: ['Push', 'Push', ['chest', 'deltoids', 'triceps'], ['push', 'shoulders', 'push', 'triceps', 'shoulders', 'triceps', 'push']],
  pull: ['Pull', 'Pull', ['upper-back', 'biceps', 'trapezius', 'forearm'], ['pull', 'pull', 'biceps', 'pull', 'biceps', 'pull', 'pull']],
  quads: ['Quads', 'Quads', ['quadriceps', 'gluteal', 'adductors', 'calves'], ['legs', 'legs', 'calves', 'legs', 'legs', 'glutes']],
  glutes: ['Hamstrings and glutes', 'Glutes', ['gluteal', 'hamstring', 'adductors'], ['hinge', 'hinge', 'glutes', 'hinge', 'glutes', 'hinge']],
  arms: ['Shoulders and arms', 'Arms', ['deltoids', 'biceps', 'triceps', 'chest'], ['shoulders', 'biceps', 'triceps', 'shoulders', 'biceps', 'triceps']],
  only: ['', '', Object.keys(MUSCLES), []],
  core: ['Core', 'Core', [], ['core', 'core', 'core', 'pilates', 'core']],
  light: ['Light day', 'Light', Object.keys(MUSCLES), ['cardio', 'core', 'pilates', 'stretch', 'cardio', 'core', 'pilates', 'stretch', 'core', 'pilates', 'stretch']],
};
const ABOUT = { full: 'Legs, push and pull.', upper: 'Chest, back, shoulders and arms.', lower: 'Quads, glutes and hamstrings.', push: 'Chest, shoulders and triceps, then core.', pull: 'Back and biceps, then core.',
  quads: 'Front of the legs, then core.', glutes: 'Back of the legs, then core.', arms: 'Shoulders, biceps and triceps, then core.', core: 'Abs, sides and lower back.', light: 'Easy cardio, core and stretching.' };
/* The split for each number of training days. No two areas next to each other share a muscle, apart from core. */
export const SPLITS = { 1: ['full'], 2: ['upper', 'lower'], 3: ['push', 'lower', 'pull'], 4: ['push', 'quads', 'pull', 'glutes'], 5: ['push', 'quads', 'pull', 'glutes', 'arms'], 6: ['push', 'pull', 'quads', 'push', 'pull', 'glutes'] };
const FILL = { Pilates: 'pilates', Cardio: 'cardio', Core: 'core', Stretching: 'stretch' };
/* The parts of a day, most important first. `first` is its two main lifts, muscles to focus on, the kinds of training someone likes,
   and the other lifts. `last` keeps its place at the end. `rest` fills whatever time is left once the lifts have enough sets. */
const onlyKinds = (S) => readWishes(S.ask).types.filter((x) => x.only && FILL[x.name]).map((x) => x.name);
function slotsFor(S, key) {
  const [, , muscles, lifts] = AREAS[key], liked = S.types.map((t) => FILL[t]).filter(Boolean);
  if (key === 'only') return { first: Array(12).fill(onlyKinds(S).map((t) => FILL[t])).flat(), last: [], rest: ['stretch', 'stretch'] };
  if (key === 'light') return { first: [...liked, ...lifts], last: [], rest: [] };
  const focus = S.focus.map((name) => Object.keys(MUSCLES).find((m) => MUSCLES[m] === name)).filter((m) => muscles.includes(m) || CORE.includes(m)).map((m) => `focus:${m}`);
  const asked = readWishes(S.ask).want.map((_, i) => `want:${i}`), onlyLiked = liked.length > 0 && liked.length === S.types.length, cardio = ['More energy', 'Stay healthy'].includes(S.goal) ? ['cardio'] : [], start = key === 'full' ? 3 : 2;
  const wanted = { push: 'Chest', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', pull: 'Upper back', legs: 'Quads', hinge: 'Hamstrings', glutes: 'Glutes', calves: 'Calves' }, others = lifts.slice(start), mine = others.filter((slot) => S.focus.includes(wanted[slot]));
  return { first: [...asked, ...lifts.slice(0, start), ...focus, ...liked, ...(onlyLiked ? [...liked, ...liked] : []), ...mine, ...focus, ...others.filter((slot) => !mine.includes(slot))], last: [...cardio, 'core'], rest: ['core', 'pilates', 'cardio', 'core', 'stretch'] };
}
/* May a move be part of a day? Cardio may, unless it is as hard as a lift. */
export function belongs(m, key) {
  const fits = (list) => list.every((x) => AREAS[key][2].includes(x) || CORE.includes(x));
  return m.type === 'Stretch' || fits(m.main) || (m.type === 'Cardio' && m.level !== 'Hard');
}
function pickMove(S, slot, { key, level, skill, can, taken, used, skip, reached, more }) {
  const wishes = readWishes(S.ask), want = slot.startsWith('want:') ? wishes.want[slot.slice(5)].moves : null;
  const any = slot === 'any', muscle = slot.startsWith('focus:') ? slot.slice(6) : { glutes: 'gluteal', calves: 'calves' }[slot], light = key === 'light';
  const fits = want ? (m) => want.includes(m.name) : any ? (m) => key !== 'only' || onlyKinds(S).some((t) => SLOTS[FILL[t]](m)) : muscle ? (m) => m.type !== 'Stretch' && m.main.includes(muscle) : SLOTS[slot];
  /* A much easier version of a move that is already in adds nothing. */
  const far = (m) => LADDERS.some((l) => l.includes(m.name) && taken.some((n) => l.includes(n) && l.indexOf(n) - l.indexOf(m.name) > 1));
  /* A second move of the same kind adds little. */
  const same = (m) => !more && taken.some((n) => alike(n, m.name)), lift = (m) => ['Strength', 'Calisthenics'].includes(m.type) && !m.main.every((x) => CORE.includes(x));
  /* Something to do less of comes up once in a workout at most. */
  const enough = (m) => wishes.less.some((x) => x.moves.includes(m.name) && x.moves.some((n) => taken.includes(n)));
  const all = MOVES.filter((m) => fits(m) && belongs(m, key) && !taken.includes(m.name) && !skip.includes(m.name) && (want || (!same(m) && !far(m) && !enough(m))) && can(m));
  let open = all.filter((m) => ((levelOf(m) <= level && m.skill <= skill) || (!light && reached.includes(m.name))));
  /* A move asked for by name is in even when it is harder than the sliders. */
  if (want && !open.length) open = all.sort((a, b) => a.skill - b.skill).slice(0, 1);
  const likesOnly = (type) => S.types.includes(type) && !S.types.includes(type === 'Strength' ? 'Calisthenics' : 'Strength');
  /* The hardest moves the sliders allow come first, with a weight or band when it is heavy enough to matter. Easy ones with no weight only fill gaps. */
  const atGym = planPlace(S) === 'Gym', load = (m) => !T.usesWeight(m.name) ? (lift(m) && !light && S.intensity >= 3 && levelOf(m) === 0 ? -3 : atGym && lift(m) ? -2 : 0) : T.tooLight(S, m.name) ? -6 : likesOnly('Calisthenics') ? 0 : !atGym ? 3 : ['Machine', 'Barbell'].includes(m.gear[0]) ? 4 : m.gear[0] === 'Band' ? 0 : 3;
  const score = (m) => (likesOnly(m.type) ? 4 : 0) + load(m) + (reached.includes(m.name) ? 4 : 0) + (light ? 0 : levelOf(m) * [0, 0, 2, 2, 3][S.intensity - 1] + (S.difficulty >= 4 ? m.skill / 2 : 0))
    + (SMALL.includes(m.name) && !muscle ? -4 : 0) + (slot === 'cardio' && S.intensity >= 3 && levelOf(m) === 0 && !light ? -3 : 0) + (slot === 'core' && m.type === 'Pilates' && !S.types.includes('Pilates') ? -1 : 0) + (muscle && !CORE.includes(muscle) && !lift(m) ? -4 : 0) + (m.main.some((x) => S.focus.includes(MUSCLES[x])) ? 1 : 0) + (AREAS[key][2].includes(m.main[0]) ? 2 : 0) - Math.min(2, used[m.name] || 0) * 1.4 - (m.name === 'Dead hang' ? 3 : 0);
  return open.sort((a, b) => score(b) - score(a))[0];
}
/* Fills one day: a few moves, then more sets until the time is used. `start` is what is already in it. */
export function makeDay(answers, key, minutes, used = {}, memory = { skip: [], reached: [] }, can = (m) => canDo(answers, m), start = []) {
  const S = T.timed(answers, minutes);
  const light = key === 'light', level = light ? 0 : T.topLevel(S.intensity), skill = light ? Math.min(2, S.difficulty) : S.difficulty, wishes = readWishes(S.ask);
  /* Core, cardio and stretches take less time, so days of only those get more of them. */
  const cap = T.mostMoves(minutes) + (light || key === 'only' || key === 'core' ? 4 : 0) + (S.types.length && S.types.every((t) => FILL[t]) ? 2 : 0), base = light || minutes <= 20 ? 2 : 3, top = light ? 3 : minutes >= 75 || S.intensity >= 4 ? 5 : 4;
  /* A lifting day gets one or two of core and cardio before anything else is tried. */
  const few = !light && !['only', 'core'].includes(key) && !(S.types.length && S.types.every((t) => FILL[t]));
  const chosen = start.slice(0, cap).map((x) => ({ ...x })), cost = (x) => T.setMinutes(S, x.name) * x.sets + T.settingUp(x.name), total = () => T.totalMinutes(S, chosen);
  const wanted = (m) => wishes.want.some((x) => x.moves.includes(m.name)), inFocus = (m) => !light && (wanted(m) || m.main.some((x) => S.focus.includes(MUSCLES[x]))), less = (m) => wishes.less.some((x) => x.moves.includes(m.name)), small = (m) => order(m) > 1;
  const fill = (slots, limit, skill, more = false, extras) => slots.forEach((slot) => {
    if (chosen.length >= limit) return;
    const move = pickMove(S, slot, { key, level, can, taken: chosen.map((x) => x.name), used, ...memory, skill, more });
    if (!move || (extras !== undefined && small(move) && chosen.filter((x) => small(T.moveNamed(x.name))).length >= extras)) return;
    const item = { name: move.name, sets: move.type === 'Stretch' || less(move) ? Math.min(2, base) : base + (inFocus(move) ? 1 : 0) };
    if (chosen.length < 2 || total() + cost(item) <= minutes + 2) chosen.push(item);
  });
  const moreSets = (which, limit) => {
    for (let added = true; added;) {
      added = false;
      chosen.map((x) => [x, T.moveNamed(x.name)]).filter(([, m]) => which(m)).forEach(([x, m]) => {
        if (x.sets < (m.type === 'Stretch' || less(m) ? 2 : limit + (inFocus(m) ? 1 : 0)) && total() + T.setMinutes(S, x.name) <= minutes + 1) { x.sets++; added = true; }
      });
    }
  };
  const { first, last, rest } = slotsFor(S, key), kept = cap > 3 ? last.length : 0, short = () => total() < minutes - 4;
  fill(first, cap - kept, skill);
  fill(last, cap, skill);
  moreSets((m) => !small(m), base + 1);
  /* Not enough simple moves of different kinds for the time: ones a step trickier, then a second one of a kind, then core and cardio. */
  if (short()) fill(first, cap, skill + 1);
  if (short()) fill(first, cap, skill, true);
  if (short()) fill(rest, cap, skill, false, few ? 2 : undefined);
  if (!chosen.length) {
    const any = MOVES.filter((m) => can(m) && m.main.length && m.skill <= skill + 1).map((m) => m.name);
    (any.length ? any.slice(0, 2) : ['Dead bug', 'Glute bridge']).forEach((name) => chosen.push({ name, sets: base }));
  }
  while (total() > minutes + 1 && chosen.some((x) => x.sets > 1)) chosen.reduce((a, b) => b.sets >= a.sets ? b : a).sets--;
  moreSets((m) => !small(m), top);
  moreSets(() => true, Math.min(4, top));
  /* The length someone picked counts, so a day that is still short gets a few more moves, and then sets. */
  if (few && short()) moreSets((m) => !small(m), top + 1);
  /* Only a light day someone made longer by hand is over 45 minutes. */
  const easyOnly = light && minutes <= 45;
  for (let n = 1; n <= 4 && !easyOnly && short(); n++) { fill([...rest, ...first, 'any', 'any'], cap + n, light ? skill : skill + 1, true); moreSets(() => true, Math.min(4, top)); }
  if (!easyOnly && short()) moreSets(() => true, top + 1);
  chosen.sort((a, b) => order(T.moveNamed(a.name)) - order(T.moveNamed(b.name)));
  chosen.forEach((x) => { used[x.name] = (used[x.name] || 0) + 1; });
  const real = total(), count = {};
  chosen.forEach((x) => { const { type } = T.moveNamed(x.name); count[type] = (count[type] || 0) + x.sets; });
  return { type: Object.keys(count).sort((a, b) => count[b] - count[a])[0], about: ABOUT[key] || `${onlyKinds(S).join(' and ')}.`, minutes: Math.abs(real - minutes) <= 7 ? minutes : Math.max(5, Math.round(real / 5) * 5), moves: chosen.map((x) => x.name), sets: chosen.map((x) => x.sets) };
}
/* The moves for today when someone has more or less time than planned, trains somewhere else, or has nothing planned. */
export function dayFor(answers, workout, minutes) {
  const S = withWishes(answers), { skip = [], reached = [] } = S.custom || {}, all = { ...S, out: {} }, can = (m) => T.canSwapIn(S.out[m.name] ? all : S, m), area = workout ? workout.area : 'full';
  const start = !workout ? [] : workout.moves.map((name, i) => ({ name, sets: workout.sets[i] || 3 })).filter((x) => T.moveNamed(x.name) && can(T.moveNamed(x.name)));
  const day = makeDay(S, area, minutes, {}, { skip: skip.filter((n) => !S.out[n]), reached }, can, start.slice(0, T.mostMoves(minutes)).map((x) => minutes < workout.minutes ? { ...x, sets: Math.min(3, x.sets) } : x));
  /* A move that was swapped shows up as what it was swapped for. */
  const items = [];
  day.moves.forEach((name, i) => {
    const now = T.nowFor(S, name), not = day.moves.concat(items.map((x) => x.name)), other = now === name || !not.includes(now) ? now : T.alternatives(S, name, not)[0];
    if (other) items.push({ name: other, sets: day.sets[i] });
  });
  return items;
}
export const areaName = (key) => AREAS[key][0];
const ON = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
/* The days of the week to train on, without the ones asked to be free and with the ones in `must`: the usual days when they fit, otherwise the most spread out ones. */
export function daysOn(days, off, must = []) {
  if (ON[days] && !ON[days].some((d) => off.includes(d)) && must.every((d) => ON[days].includes(d))) return ON[days];
  const open = [0, 1, 2, 3, 4, 5, 6].filter((d) => !off.includes(d)), pick = (n, from) => n === 0 ? [[]] : open.filter((d) => d >= from).flatMap((d) => pick(n - 1, d + 1).map((more) => [d, ...more]));
  const tight = (week) => week.reduce((sum, d, i) => { const gap = (week[(i + 1) % week.length] - d + 7) % 7 || 7; return sum + 1 / gap ** 2; }, 0);
  return pick(days, 0).filter((week) => must.every((d) => week.includes(d))).sort((a, b) => tight(a) - tight(b))[0];
}
/* The areas for some days. One whose every muscle was asked to be left out becomes a core day.
   Asking for only Pilates, cardio, core or stretching makes every day that. */
const areasFor = (S, days) => { if (!days) return []; if (onlyKinds(S).length) return Array(days).fill('only'); const avoid = readWishes(S.ask).avoid.flatMap((x) => x.muscles); return SPLITS[days].map((key) => AREAS[key][2].slice(0, { push: 3, pull: 2, quads: 2, glutes: 2, arms: 3, lower: 3, upper: 5 }[key]).every((m) => avoid.includes(m)) ? 'core' : key); };
const spread = (days, light) => Array.from({ length: light }, (_, k) => Math.floor((k + 0.5) * days / light));
/* Which training days are light: the ones someone asked for, then the ones furthest from those. */
function lightAt(on, light, asked, not) {
  const at = asked.slice(0, light);
  if (!at.length && !not.some((d) => spread(on.length, light).includes(on.indexOf(d)))) return spread(on.length, light);
  const gap = (i) => Math.min(on.length, ...at.map((x) => Math.min((i - x + on.length) % on.length, (x - i + on.length) % on.length)));
  while (at.length < light) at.push(on.map((_, i) => i).filter((i) => !at.includes(i)).sort((a, b) => not.includes(on[a]) - not.includes(on[b]) || gap(b) - gap(a) || a - b)[0]);
  return at;
}
/* The light days of a week with `on.length` workouts: how many, and which ones. What was typed wins over the slider. */
function lightDays(S, w, on) {
  const days = on.length, most = days - 1, named = w.light.filter((d) => on.includes(d)).map((d) => on.indexOf(d)), usual = Math.min(most, w.count === undefined ? S.light : w.count);
  if (named.length) return { light: Math.max(named.length, usual), at: (light) => lightAt(on, light, named, w.hard) };
  /* Next to an area: as many light days as there are of those, unless there is a number. */
  if (w.beside) {
    const hits = (light) => areasFor(S, days - light).map((key, i) => !w.beside.areas || w.beside.areas.includes(key) ? i : -1).filter((i) => i >= 0);
    let light = usual;
    if (!light) for (light = most; light > 1 && hits(light).length < light; light--);
    /* Each light day before this one moves it along by one. */
    return { light, at: () => lightAt(on, light, hits(light).slice(0, light).map((i, k) => i + k + (w.beside.side === 'after' ? 1 : 0)), w.hard) };
  }
  /* Someone who says how light days should be wants at least one. */
  const least = w.count !== undefined ? 0 : w.apart ? 2 : w.lightMinutes ? 1 : 0;
  const every = w.every ? on.map((_, i) => i).filter((i) => i % w.every === w.every - 1) : w.atEnd ? [days - 1] : [];
  return { light: usual || Math.min(most, Math.max(every.length, least)), at: (light) => lightAt(on, light, every, w.hard) };
}
/* Which area each training day gets. Light days are only there when someone asks for them, spread over the week. */
export function weekOf(days, light, areas = SPLITS[days - light].slice(), at = spread(days, light)) {
  return Array.from({ length: days }, (_, i) => at.includes(i) ? 'light' : areas.shift());
}
const COLORS = { full: 'sky', upper: 'pink', lower: 'mint', push: 'pink', pull: 'sky', quads: 'mint', glutes: 'butter', arms: 'pink', core: 'butter', only: 'mint', light: 'lilac' };
const ANSWERS = ['goal', 'where', 'days', 'light', 'intensity', 'difficulty', 'focus', 'types', 'care'];
const answersOf = (S) => JSON.stringify([...ANSWERS.map((key) => S[key]), T.lengthOf(S), S.where === 'At home' ? [S.dumbbells, S.kettlebells, S.bands, S.bar > 0, S.other] : 0, ...(S.ask.trim() ? [S.ask.trim(), ...lightLines(readWishes(S.ask))] : [])]);
/* What was understood about light days counts too, so a request typed before the app could read it can still be used. */
/* Do the answers differ from the ones the plan was made from? */
export const isStale = (S) => !S.custom || S.custom.made !== answersOf(S);

const withTotals = (custom) => {
  const workouts = custom.workouts.map((w) => ({ ...w, ...T.combined(w.moves.map(T.moveNamed)) }));
  return { ...custom, workouts, program: { ...custom.program, ...T.combined(workouts) } };
};
/* The answers together with what was typed. What was typed wins. */
function withWishes(S) {
  const { avoid, focus, types } = readWishes(S.ask), no = avoid.flatMap((x) => x.muscles).map((m) => MUSCLES[m]), only = types.filter((x) => x.only), names = (list) => list.map((x) => x.name), out = avoid.map((x) => x.label.toLowerCase());
  const liked = only.length ? names(only) : types.length && !S.types.length ? names(types) : S.types.concat(names(types));
  return { ...S, focus: [...new Set(S.focus.concat(focus.flatMap((x) => x.muscles.map((m) => MUSCLES[m]))))].filter((name) => !no.includes(name)), types: [...new Set(liked)].filter((t) => !out.includes(t.toLowerCase())) };
}
/* What came of the light days someone typed. */
function lightNotes(w, custom, days) {
  const { on } = custom.program, isLight = (d) => areaOn(custom, d) === 'light', yes = w.light.filter(isLight), no = w.light.filter((d) => !isLight(d)), stuck = w.hard.filter(isLight), count = on.filter(isLight).length;
  const beside = w.beside && !on.some((d, i) => isLight(d) && on.some((x, k) => !isLight(x) && (!w.beside.areas || w.beside.areas.includes(areaOn(custom, x))) && k === (i + (w.beside.side === 'after' ? -1 : 1) + on.length) % on.length));
  const fits = { ...w, light: yes, hard: w.hard.filter((d) => !isLight(d)), beside: beside ? null : w.beside, count: w.count === count ? count : undefined };
  return [...lightLines(fits).map((t) => ({ ok: true, t })), ...(no.length ? [{ ok: false, t: `Couldn’t make ${dayNames(no)} light: only ${days} days a week` }] : []), ...(stuck.length ? [{ ok: false, t: `${dayNames(stuck)} had to stay light` }] : []),
    ...(beside ? [{ ok: false, t: `Couldn’t put light days ${w.beside.side} ${w.beside.label} days` }] : []), ...(w.count !== undefined && w.count !== count ? [{ ok: false, t: `${count} light ${count === 1 ? 'day' : 'days'}, not ${w.count}` }] : [])];
}
/* What came of each thing someone typed, in one line each. `ok` is false when the plan can't do it. */
function notesFor(S, custom, days) {
  const w = readWishes(S.ask), names = [...new Set(custom.workouts.flatMap((x) => x.moves))], found = (x) => names.filter((n) => x.moves.includes(n)), said = (ok, t) => ({ ok, t }), low = (list) => list.map((n) => n.toLowerCase()).join(', ');
  const why = (x) => {
    const moves = x.moves.map(T.moveNamed), fit = moves.filter((m) => hasGear(S, m)), kind = fit.filter((m) => !T.soreSpots(S, m).length), open = kind.filter((m) => !T.isUnwanted(S, m));
    if (!fit.length) return `needs ${moves[0].gear.map((g) => g.toLowerCase()).join(' and ')}`;
    if (!kind.length) return `hard on: ${T.soreSpots(S, fit[0]).join(', ').toLowerCase()}`;
    if (!open.length) return 'you asked to leave it out';
    if (open.every((m) => custom.skip.includes(m.name))) return 'you moved on from it or took it out';
    return open.some((m) => custom.workouts.some((y) => !y.light && belongs(m, y.area))) ? 'no time left for it' : 'it works muscles that are on different days';
  };
  const added = (word) => (x) => { const here = found(x); return here.length ? said(true, word === 'Added' ? `Added ${low(here)}` : `${x.only ? FILL[x.name] ? 'Only' : 'Mostly' : word} ${x.label}`) : said(false, `Couldn’t add ${x.label}: ${why(x)}`); };
  return [...w.avoid.map((x) => { const left = found(x); return left.length ? said(false, `Couldn’t leave out ${low(left)}`) : said(true, `No ${x.label}`); }), ...w.less.map((x) => said(true, `Less ${x.label}`)),
    ...w.want.map(added('Added')), ...w.focus.concat(w.types).map(added('More')), ...(w.care.length ? [said(true, `Easy on: ${spotNames(w.care)}`)] : []), ...(w.off.length ? [said(true, `No workouts on ${dayNames(w.off)}`)] : []),
    ...lightNotes(w, custom, days),
    ...(days < S.days ? [said(false, `That leaves room for ${days} ${days === 1 ? 'day' : 'days'} a week, not ${S.days}`)] : []),
    ...(S.ask.trim() && custom.workouts.some((x) => !x.light && x.minutes < T.lengthOf(S) * 0.7) ? [said(false, 'Too few moves are left to fill every workout, so some are shorter')] : []), ...w.asked.map((x) => said(false, settingLine(x))), ...(w.vague ? [said(false, WHICH_DAYS)] : []), ...w.unused.map((x) => said(false, `Couldn’t use “${x}”`))];
}
export function makePlan(answers) {
  const S = withWishes(answers), wishes = readWishes(S.ask), { off, want } = wishes, old = S.custom, asked = !old || (old.ask || '') !== S.ask;
  /* Moves someone called too easy, which made way for a harder one. */
  const easy = Object.keys(S.harder).filter((n) => S.harder[n].to);
  /* Asking for a move brings back one that was taken out before. */
  const back = old && asked ? want.flatMap((x) => x.moves) : [], memory = { skip: [...new Set((old ? old.skip : []).concat(easy))].filter((n) => !back.includes(n)), reached: [...new Set((old ? old.reached : []).concat(easy.map((n) => S.harder[n].to)))].filter((n) => !easy.includes(n) || back.includes(n)) }, used = {}, length = T.lengthOf(S), taken = S.myWorkouts.concat(WORKOUTS).map((w) => w.name);
  const days = Math.min(7 - off.length, 6, Math.max(2, S.days)), on = daysOn(days, off, wishes.light.slice(0, days)), { light, at } = lightDays(S, wishes, on), keys = weekOf(days, light, areasFor(S, days - light), at(light)), seen = {}, week = [], workouts = [];
  keys.forEach((key) => {
    seen[key] = (seen[key] || 0) + 1;
    /* Light days, and days of only one kind of training, are the same workout each time. */
    const same = key === 'light' || key === 'only';
    if (same && seen[key] > 1) { week.push(week[keys.indexOf(key)]); return; }
    const twice = !same && keys.filter((k) => k === key).length > 1, letter = twice ? ` ${'ABCDEF'[seen[key] - 1]}` : '', [long, short] = key === 'only' ? [onlyKinds(S).join(' and '), onlyKinds(S)[0].replace('ing', '')] : AREAS[key];
    let name = long + letter;
    while (taken.includes(name)) name = `Custom ${name.toLowerCase()}`;
    week.push(name);
    workouts.push({ name, short: short + letter, color: COLORS[key], ...makeDay(S, key, key === 'light' ? wishes.lightMinutes || Math.min(45, length) : length, used, memory), area: key, light: key === 'light', custom: true });
  });
  let name = 'Custom Plan';
  while (S.myPrograms.concat(PROGRAMS, OLD_PROGRAMS).some((p) => p.name === name)) name = `My ${name}`;
  const program = { name, weeks: 4, ongoing: true, custom: true, days, on, workouts: week, color: 'lilac', about: 'Made from your answers. It changes as you get stronger.', goals: [S.goal], styles: [] };
  const base = { program, workouts, ...memory, days: {} };
  /* Days changed by hand stay that way, unless the new plan has something else on that day or something new was typed about light days. */
  const aboutLight = asked && lightLines(wishes).length > 0, typed = ([day, x]) => aboutLight && (x.was === 'light' || x.area === 'light' || wishes.light.concat(wishes.hard).includes(+day));
  const changed = Object.entries(old && old.days || {}).filter((x) => x[1].was === areaOn(base, +x[0]) && !typed(x)), same = {};
  changed.forEach(([day, { area, minutes }]) => { const key = `${area} ${minutes}`; same[key] = { area, minutes, on: [...(same[key] ? same[key].on : []), +day] }; });
  const plan = Object.values(same).reduce((now, x) => fitDay(S, now, x.on, x.area, x.minutes), base), made = { workouts: plan.workouts, program: plan.program, ...memory };
  /* Days that were traded stay that way while the week has the same kinds of days, unless something new was typed about days. */
  const stay = old && old.from && !(asked && (aboutLight || off.length)) && WEEK.every((d) => baseArea(old, d) === areaOn(base, slotOf(old, d))), { program: inOrder, from } = stay ? reorder(plan, old.from) : plan;
  return withTotals({ made: answersOf(answers), clean: true, ask: S.ask, notes: notesFor(S, made, days), intensity: S.intensity, difficulty: S.difficulty, program: inOrder, workouts: plan.workouts, days: plan.days, ...(from ? { from } : {}), ...memory, log: old ? old.log : [], asked: old ? old.asked : '' });
}
/* ---------- Changing single days ---------- */
const workoutOn = (custom, day) => custom.workouts.find((w) => w.name === custom.program.workouts[custom.program.on.indexOf(day)]);
/* What a weekday is for: an area, or 'rest'. */
export const areaOn = (custom, day) => { const w = workoutOn(custom, day); return w ? w.area : 'rest'; };
/* Workouts that traded days: `from` says which day of the plan as it was made a weekday has now. `days` goes by those days too. */
const slotOf = (custom, day) => (custom.from || {})[day] ?? day;
const baseArea = (custom, day) => { const x = (custom.days || {})[slotOf(custom, day)]; return x ? x.was : areaOn(custom, day); };
const WEEK = [0, 1, 2, 3, 4, 5, 6];
/* The plan with its days in another order. `order[day]` is the day whose workout, or rest, it gets. */
function reorder(custom, order) {
  const { on, workouts } = custom.program, now = WEEK.filter((d) => on.includes(order[d]));
  return { ...custom, from: Object.fromEntries(WEEK.map((d) => [d, slotOf(custom, order[d])])), program: { ...custom.program, on: now, workouts: now.map((d) => workouts[on.indexOf(order[d])]) } };
}
/* On January 1, 2027 an update dropped repeated workouts from the weeks in saved data, so a plan could have more days than workouts.
   The answers still say what each day was. A program someone made goes round its workouts again. */
export function mendWeeks(S) {
  const broken = (p) => !!p.on && p.on.length !== p.workouts.length || p.workouts.some((n) => !n);
  const myPrograms = S.myPrograms.map((p) => { const names = p.workouts.filter(Boolean); return broken(p) && names.length ? { ...p, workouts: p.on.map((_, i) => p.workouts.length === p.on.length && p.workouts[i] || names[i % names.length]) } : p; });
  if (!S.custom || !broken(S.custom.program)) return { myPrograms };
  const { custom } = S, { on, workouts } = custom.program, names = workouts.filter(Boolean), made = makePlan({ ...S, custom: { ...custom, from: undefined } }), plan = custom.from ? reorder(made, custom.from) : made;
  const same = (w) => w && custom.workouts.filter((x) => x.area === w.area)[plan.workouts.filter((x) => x.area === w.area).indexOf(w)], was = on.map((d) => (same(workoutOn(plan, d)) || {}).name);
  const again = custom.workouts.find((w) => w.light) || custom.workouts[0], fits = was.every(Boolean) && [...new Set(was)].join('\n') === names.join('\n');
  const week = workouts.length === on.length ? workouts.map((n, i) => n || was[i] || again.name) : fits ? was : on.map((_, i) => names[i] || again.name);
  return { myPrograms, custom: { ...custom, program: { ...custom.program, workouts: week } } };
}
/* Two weekdays trade places for good. */
export const tradeDays = (custom, a, b) => reorder(custom, Object.fromEntries(WEEK.map((d) => [d, d === a ? b : d === b ? a : d])));
/* What a day can be changed to: a rest day, any area, or an easy day. */
export const DAY_AREAS = ['rest', 'full', 'upper', 'lower', 'push', 'pull', 'quads', 'glutes', 'arms', 'core', 'light'];
/* The moves of a changed day. A different length keeps the day's own moves, most important first, so a shorter one is just as hard. */
function movesFor(S, custom, before, area, minutes) {
  const start = before && before.area === area ? before.moves.map((name, i) => ({ name, sets: before.sets[i] })) : [], used = {};
  custom.workouts.filter((w) => w !== before).forEach((w) => w.moves.forEach((n) => { used[n] = (used[n] || 0) + 1; }));
  return makeDay(S, area, minutes, used, { skip: custom.skip, reached: custom.reached }, undefined, start.slice(0, T.mostMoves(minutes)).map((x) => minutes < before.minutes ? { ...x, sets: Math.min(3, x.sets) } : x));
}
function fitDay(S, custom, on, area, minutes) {
  const was = Object.fromEntries(on.map((d) => [d, baseArea(custom, d)]));
  const week = Object.fromEntries(custom.program.on.map((d, i) => [d, custom.program.workouts[i]])), before = workoutOn(custom, on[0]);
  let { workouts } = custom;
  if (area === 'rest') on.forEach((d) => { delete week[d]; });
  else {
    const elsewhere = !!before && Object.keys(week).some((d) => week[d] === before.name && !on.includes(+d)), keep = before && before.area === area;
    const taken = S.myWorkouts.concat(WORKOUTS, workouts.filter((w) => w !== before || elsewhere)).map((w) => w.name), [long, short] = area === 'only' ? [before.name, before.short] : AREAS[area];
    /* A workout that is also on another day stays as it is there, so this one gets a letter. */
    let name = keep ? before.name : long, letter = '';
    for (let i = 1; taken.includes(name); i++) { letter = ` ${'ABCDEFGH'[i]}`; name = long + letter; }
    const day = { name, short: keep && !letter ? before.short : short + letter, color: COLORS[area], ...movesFor(S, custom, before, area, minutes), ...(keep && before.aims ? { aims: before.aims } : {}), area, light: area === 'light', custom: true };
    workouts = keep && !elsewhere ? workouts.map((w) => w === before ? day : w) : workouts.concat(day);
    on.forEach((d) => { week[d] = name; });
  }
  const days = Object.keys(week).map(Number).sort((a, b) => a - b), names = days.map((d) => week[d]);
  return { ...custom, workouts: workouts.filter((w) => names.includes(w.name)), program: { ...custom.program, days: days.length, on: days, workouts: names },
    days: { ...custom.days, ...Object.fromEntries(on.map((d) => [slotOf(custom, d), { was: was[d], area, minutes }])) } };
}
/* The plan with some weekdays changed for good. */
export const changeDays = (answers, on, area, minutes) => withTotals(fitDay(withWishes(answers), answers.custom, on, area, minutes));
/* Which days to train comes from the answers again. Other changes to days stay. */
export const usualDays = (custom) => ({ ...custom, days: Object.fromEntries(Object.entries(custom.days || {}).filter(([, x]) => x.was !== 'rest' && x.area !== 'rest')) });

/* Until December 26, 2026 a new custom plan kept planned days from the one before. Takes them out once; logged workouts are not touched. */
export function clearOld(S, today) {
  if (!S.custom || S.custom.clean) return {};
  const mine = S.program && S.program.name === S.custom.program.name;
  return { custom: { ...S.custom, clean: true }, ...(mine ? { changed: {}, program: { ...S.program, from: S.program.from > today ? S.program.from : today } } : {}) };
}
/* The plan with one workout edited by hand. `picked` is the sets of each move and `aims` the reps and rest of single sets. Moves taken out stay out, and moves put in are kept when the plan is made again. */
export function editPlan(S, was, name, moves, picked = [], aims = {}) {
  const { custom } = S, before = custom.workouts.find((w) => w.name === was), gone = before.moves.filter((n) => !moves.includes(n)), added = moves.filter((n) => !before.moves.includes(n));
  const sets = moves.map((n, i) => picked[i] || before.sets[before.moves.indexOf(n)] || (moves.length === before.moves.length && before.sets[i]) || 3);
  const minutes = Math.max(5, Math.round(T.totalMinutes(S, T.withAims({ aims }, moves.map((name, i) => ({ name, sets: sets[i] })))) / 5) * 5);
  return withTotals({ ...custom, workouts: custom.workouts.map((w) => w === before ? { ...w, name, short: name === was ? w.short : name, moves, sets, aims, ...(gone.length || added.length ? T.combined(moves.map(T.moveNamed)) : {}), minutes: gone.length || added.length || JSON.stringify(aims) !== JSON.stringify(before.aims || {}) || sets.join() !== before.sets.join() ? minutes : w.minutes } : w),
    program: { ...custom.program, workouts: custom.program.workouts.map((x) => x === was ? name : x) },
    skip: custom.skip.filter((n) => !added.includes(n)).concat(gone), reached: custom.reached.filter((n) => !gone.includes(n)).concat(added) });
}

/* ---------- Growing with the person ---------- */
function rung(S, name, up, limit, not, area) {
  for (const ladder of LADDERS.filter((l) => l.includes(name))) {
    const at = ladder.indexOf(name), list = up ? ladder.slice(at + 1) : ladder.slice(0, at).reverse();
    const next = list.find((n) => !not.includes(n) && levelOf(T.moveNamed(n)) <= limit && T.moveNamed(n).skill <= S.difficulty + 1 && (!area || belongs(T.moveNamed(n), area)) && canDo(S, T.moveNamed(n)));
    if (next) return next;
  }
  return '';
}
/* What the plan becomes after a workout. A move makes way for a harder one once every set reaches one and a half times its reps
   and there is no heavier weight, or at its normal reps when two of the same kind of day in a row felt too easy (never
   straight to a Hard move). It gets at most one step trickier than the difficulty slider and stays in its area of the body. Two that felt too hard, or sets
   under half the reps, bring an easier one back. At most two moves change at a time. */
export function grow(S, custom, session) {
  const workout = custom.workouts.find((w) => w.name === session.name);
  if (!workout) return { custom, changes: [] };
  const before = S.sessions.filter((s) => s.id !== session.id && s.at < session.at && custom.workouts.some((w) => w.name === s.name && w.light === workout.light)).pop();
  const twice = !!before && before.feel === session.feel, limit = workout.light ? 0 : Math.min(2, T.topLevel(S.intensity) + 1);
  const next = { ...custom, workouts: custom.workouts.map((w) => ({ ...w, moves: w.moves.slice(), sets: w.sets.slice() })), skip: custom.skip.slice(), reached: custom.reached.slice() }, changes = [];
  session.moves.filter((m) => !m.part && workout.moves.includes(m.name)).forEach((m) => {
    if (changes.length === 2) return;
    const picked = T.aimsOf(workout, m.name).map((x) => x.reps).filter(Boolean), count = picked.length ? Math.min(...picked) : T.countOf(S, m.name), least = Math.min(...m.sets.map((x) => x.reps)), { weight } = m.sets[m.sets.length - 1];
    const heavier = T.heavierThan(S, m.name, weight) !== undefined, enough = m.sets.length >= Math.min(2, workout.sets[workout.moves.indexOf(m.name)]);
    const up = session.feel !== 'Too hard' && enough && !heavier && least >= count * (session.feel === 'Too easy' && twice ? 1 : 1.5);
    const down = session.feel === 'Too hard' && (least < count / 2 || (twice && least <= count));
    const other = up || down ? rung(S, m.name, up, up && least < count * 1.5 ? Math.min(limit, 1) : limit, next.workouts[custom.workouts.indexOf(workout)].moves, workout.area) : '';
    if (!other) return;
    /* Light days keep their easy moves, so a change on another day stays off them. */
    next.workouts.filter((w) => w.light === workout.light && (!w.area || belongs(T.moveNamed(other), w.area)) && w.moves.includes(m.name) && !w.moves.includes(other)).forEach((w) => { w.moves[w.moves.indexOf(m.name)] = other; });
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
  const real = a < days && b < days ? Math.max(2, a, b) : a > days && b > days ? Math.min(6, 7 - readWishes(S.ask).off.length, a, b) : days;
  return real === days ? 0 : real;
}
