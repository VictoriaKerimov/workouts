// The custom plan: made from the setup answers, then changed a little after each workout. docs/training-rules.md has the reasons.
// S.custom is { made, program, workouts, skip, reached, log, asked, ask, notes }. `ask` is what was typed under "Anything else?" and `notes` what came of it. `skip` holds moves to leave out, `reached` moves that were
// grown into or picked by hand, so making the plan again never starts from zero.
import { MOVES, OLD_PROGRAMS, PROGRAMS, WORKOUTS } from './data.js';
import { addDays, mondayOf } from './dates.js';
import { MUSCLES } from './muscles.js';
import * as T from './training.js';
import { dayNames, readWishes, spotNames } from './wishes.js';

export const TYPES = ['Strength', 'Calisthenics', 'Pilates', 'Cardio', 'Core', 'Stretching'];
export const FOCUS = ['Chest', 'Shoulders', 'Biceps', 'Triceps', 'Upper back', 'Abs', 'Glutes', 'Quads', 'Hamstrings', 'Calves'];

/* Moves from easier to harder. A move that has become easy makes way for the next one its person can do. */
export const LADDERS = [
  ['Wall push-up', 'Kneeling push-up', 'Push-up', 'Pike push-up'], ['Chair squat', 'Bodyweight squat', 'Reverse lunge'], ['Goblet squat', 'Reverse lunge'],
  ['Superman pull', 'Doorway row', 'Pull-up'], ['Dead hang', 'Pull-up'], ['Glute bridge', 'Reverse plank'], ['Dead bug', 'Plank'], ['Bird dog', 'Plank'],
  ['Single-leg stretch', 'Roll-up', 'Double-leg stretch', 'Teaser'], ['The hundred', 'Double-leg stretch'], ['March in place', 'High knees'], ['Step back and reach', 'Squat thrust', 'Squat jump'],
  ['Mountain climber', 'Squat thrust'], ['Dumbbell curl', 'Hand-resisted curl'], ['Band curl', 'Hand-resisted curl'], ['Shoulder press', 'Pike push-up'],
];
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
  return move.main.length === 1 && ['biceps', 'triceps', 'calves', 'forearm'].includes(move.main[0]) || move.name === 'Leg extension' ? 1 : 0;
}
/* The areas a week is split into: name, short name for the calendar, the muscles it may work, and its moves with the most important first.
   Core goes with every area. */
const AREAS = {
  full: ['Full body', 'Full', Object.keys(MUSCLES), ['legs', 'push', 'pull', 'hinge', 'shoulders', 'biceps', 'triceps']],
  upper: ['Upper body', 'Upper', ['chest', 'deltoids', 'triceps', 'upper-back', 'biceps', 'trapezius', 'forearm'], ['push', 'pull', 'shoulders', 'biceps', 'triceps', 'pull', 'push']],
  lower: ['Lower body', 'Lower', ['quadriceps', 'gluteal', 'hamstring', 'adductors', 'calves'], ['legs', 'hinge', 'legs', 'hinge', 'glutes', 'legs', 'hinge']],
  push: ['Push', 'Push', ['chest', 'deltoids', 'triceps'], ['push', 'shoulders', 'triceps', 'push', 'shoulders', 'triceps', 'push']],
  pull: ['Pull', 'Pull', ['upper-back', 'biceps', 'trapezius', 'forearm'], ['pull', 'pull', 'biceps', 'pull', 'biceps', 'pull']],
  quads: ['Quads', 'Quads', ['quadriceps', 'gluteal', 'adductors', 'calves'], ['legs', 'legs', 'legs', 'legs', 'calves']],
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
   the other lifts and one core move. `rest` fills whatever time is left once the lifts have enough sets. */
const onlyKinds = (S) => readWishes(S.ask).types.filter((x) => x.only && FILL[x.name]).map((x) => x.name);
function slotsFor(S, key) {
  const [, , muscles, lifts] = AREAS[key], liked = S.types.map((t) => FILL[t]).filter(Boolean);
  if (key === 'only') return { first: Array(12).fill(onlyKinds(S).map((t) => FILL[t])).flat(), rest: ['stretch', 'stretch'] };
  if (key === 'light') return { first: [...liked, ...lifts], rest: [] };
  const focus = S.focus.map((name) => Object.keys(MUSCLES).find((m) => MUSCLES[m] === name)).filter((m) => muscles.includes(m) || CORE.includes(m)).map((m) => `focus:${m}`);
  const asked = readWishes(S.ask).want.map((_, i) => `want:${i}`), onlyLiked = liked.length > 0 && liked.length === S.types.length, cardio = ['More energy', 'Stay healthy'].includes(S.goal) ? ['cardio'] : [], start = key === 'full' ? 3 : 2;
  const wanted = { push: 'Chest', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', pull: 'Upper back', legs: 'Quads', hinge: 'Hamstrings', glutes: 'Glutes', calves: 'Calves' }, others = lifts.slice(start), mine = others.filter((slot) => S.focus.includes(wanted[slot]));
  return { first: [...asked, ...lifts.slice(0, start), ...focus, ...liked, ...(onlyLiked ? [...liked, ...liked] : []), ...mine, ...focus, ...others.filter((slot) => !mine.includes(slot)), ...cardio, 'core'], rest: ['core', 'pilates', 'cardio', 'core', 'stretch', 'pilates', 'core', 'stretch'] };
}
/* May a move be part of a day? Cardio may, unless it is as hard as a lift. */
export function belongs(m, key) {
  const fits = (list) => list.every((x) => AREAS[key][2].includes(x) || CORE.includes(x));
  return m.type === 'Stretch' || fits(m.main) || (m.type === 'Cardio' && m.level !== 'Hard');
}
function pickMove(S, slot, { key, level, skill, can, taken, used, skip, reached }) {
  const wishes = readWishes(S.ask), want = slot.startsWith('want:') ? wishes.want[slot.slice(5)].moves : null;
  const any = slot === 'any', muscle = slot.startsWith('focus:') ? slot.slice(6) : { glutes: 'gluteal', calves: 'calves' }[slot], light = key === 'light';
  const fits = want ? (m) => want.includes(m.name) : any ? (m) => key !== 'only' || onlyKinds(S).some((t) => SLOTS[FILL[t]](m)) : muscle ? (m) => m.type !== 'Stretch' && m.main.includes(muscle) : SLOTS[slot];
  /* A much easier version of a move that is already in adds nothing. */
  const far = (m) => LADDERS.some((l) => l.includes(m.name) && taken.some((n) => l.includes(n) && Math.abs(l.indexOf(n) - l.indexOf(m.name)) > 1));
  /* Something to do less of comes up once in a workout at most. */
  const enough = (m) => wishes.less.some((x) => x.moves.includes(m.name) && x.moves.some((n) => taken.includes(n)));
  const all = MOVES.filter((m) => fits(m) && belongs(m, key) && !taken.includes(m.name) && !skip.includes(m.name) && (want || ((any || !far(m)) && !enough(m))) && can(m));
  let open = all.filter((m) => ((levelOf(m) <= level && m.skill <= skill) || (!light && reached.includes(m.name))));
  /* A move asked for by name is in even when it is harder than the sliders. */
  if (want && !open.length) open = all.sort((a, b) => a.skill - b.skill).slice(0, 1);
  const likesOnly = (type) => S.types.includes(type) && !S.types.includes(type === 'Strength' ? 'Calisthenics' : 'Strength');
  const score = (m) => (likesOnly(m.type) ? 4 : 0) + (T.usesWeight(m.name) && !likesOnly('Calisthenics') ? 3 : 0) + (reached.includes(m.name) ? 4 : 0) + (light ? 0 : levelOf(m) * [0, 0, 2, 2, 3][S.intensity - 1] + m.skill)
    + (m.main.some((x) => S.focus.includes(MUSCLES[x])) ? 1 : 0) + (AREAS[key][2].includes(m.main[0]) ? 2 : 0) - Math.min(2, used[m.name] || 0) * 1.4 - (m.name === 'Dead hang' ? 3 : 0);
  return open.sort((a, b) => score(b) - score(a))[0];
}
/* Fills one day: as many moves as fit in the time, then more sets while there is time left. `start` is what is already in it. */
export function makeDay(S, key, minutes, used = {}, memory = { skip: [], reached: [] }, can = (m) => canDo(S, m), start = []) {
  const light = key === 'light', level = light ? 0 : T.topLevel(S.intensity), skill = light ? Math.min(2, S.difficulty) : S.difficulty;
  const base = light || minutes <= 20 ? 2 : minutes <= 75 && S.intensity < 5 && S.goal !== 'Build muscle' ? 3 : 4, most = light ? 3 : minutes >= 90 || S.intensity >= 4 ? 5 : 4;
  const chosen = start.map((x) => ({ ...x })), cost = (x) => T.setMinutes(S, x.name) * x.sets, total = () => chosen.reduce((sum, x) => sum + cost(x), 0), wishes = readWishes(S.ask), wanted = (m) => wishes.want.some((x) => x.moves.includes(m.name)), inFocus = (m) => !light && (wanted(m) || m.main.some((x) => S.focus.includes(MUSCLES[x])));
  const less = (m) => wishes.less.some((x) => x.moves.includes(m.name));
  const fill = (slots, skill) => slots.forEach((slot) => {
    if (chosen.length >= T.mostMoves(minutes)) return;
    const move = pickMove(S, slot, { key, level, can, taken: chosen.map((x) => x.name), used, ...memory, skill });
    if (!move) return;
    const item = { name: move.name, sets: move.type === 'Stretch' || less(move) ? Math.min(2, base) : base + (inFocus(move) && base < 5 ? 1 : 0) };
    if (chosen.length < 2 || total() + cost(item) <= minutes + 1) chosen.push(item);
  });
  const moreSets = (which, extra = 0) => {
    for (let added = true; added;) {
      added = false;
      chosen.map((x) => [x, T.moveNamed(x.name)]).filter(([, m]) => which(m)).forEach(([x, m]) => {
        if (x.sets < (m.type === 'Stretch' || less(m) ? 2 : (inFocus(m) ? 5 : most) + extra) && total() + T.setMinutes(S, x.name) <= minutes + 1) { x.sets++; added = true; }
      });
    }
  };
  const { first, rest } = slotsFor(S, key);
  fill(first, skill);
  moreSets((m) => order(m) < 2);
  for (let had = -1; total() < minutes * 0.9 && had < chosen.length;) { had = chosen.length; fill(rest, skill); }
  /* Too few simple moves to fill the time: let in ones that are a step trickier. */
  if (total() < minutes * 0.8) fill([...first, ...rest], skill + 1);
  if (!chosen.length) {
    const any = MOVES.filter((m) => can(m) && m.main.length && m.skill <= skill + 1).map((m) => m.name);
    (any.length ? any.slice(0, 2) : ['Dead bug', 'Glute bridge']).forEach((name) => chosen.push({ name, sets: base }));
  }
  while (total() > minutes + 1 && chosen.some((x) => x.sets > 1)) chosen.reduce((a, b) => b.sets >= a.sets ? b : a).sets--;
  moreSets(() => true);
  /* A long day can still be short here. The length someone picked counts, so any other move that suits the day may fill it, and then up to two more sets. */
  const short = () => !light && total() < minutes - 4;
  for (let had = -1; short() && had < chosen.length;) { had = chosen.length; fill(['any'], skill + 1); }
  moreSets(() => true);
  for (let extra = 1; extra <= 2 && short(); extra++) moreSets(() => true, extra);
  chosen.sort((a, b) => order(T.moveNamed(a.name)) - order(T.moveNamed(b.name)));
  chosen.forEach((x) => { used[x.name] = (used[x.name] || 0) + 1; });
  const real = total(), count = {};
  chosen.forEach((x) => { const { type } = T.moveNamed(x.name); count[type] = (count[type] || 0) + x.sets; });
  return { type: Object.keys(count).sort((a, b) => count[b] - count[a])[0], about: ABOUT[key] || `${onlyKinds(S).join(' and ')}.`, minutes: Math.abs(real - minutes) <= 7 ? minutes : Math.max(5, Math.round(real / 5) * 5), moves: chosen.map((x) => x.name), sets: chosen.map((x) => x.sets) };
}
export const areaName = (key) => AREAS[key][0];
const ON = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
/* The days of the week to train on, without the ones asked to be free: the usual days when they fit, otherwise the most spread out ones. */
export function daysOn(days, off) {
  if (ON[days] && !ON[days].some((d) => off.includes(d))) return ON[days];
  const open = [0, 1, 2, 3, 4, 5, 6].filter((d) => !off.includes(d)), pick = (n, from) => n === 0 ? [[]] : open.filter((d) => d >= from).flatMap((d) => pick(n - 1, d + 1).map((more) => [d, ...more]));
  const tight = (week) => week.reduce((sum, d, i) => { const gap = (week[(i + 1) % week.length] - d + 7) % 7 || 7; return sum + 1 / gap ** 2; }, 0);
  return pick(days, 0).sort((a, b) => tight(a) - tight(b))[0];
}
/* The areas for some days. One whose every muscle was asked to be left out becomes a core day.
   Asking for only Pilates, cardio, core or stretching makes every day that. */
const areasFor = (S, days) => { if (onlyKinds(S).length) return Array(days).fill('only'); const avoid = readWishes(S.ask).avoid.flatMap((x) => x.muscles); return SPLITS[days].map((key) => AREAS[key][2].slice(0, { push: 3, pull: 2, quads: 2, glutes: 2, arms: 3, lower: 3, upper: 5 }[key]).every((m) => avoid.includes(m)) ? 'core' : key); };
/* Which area each training day gets. Light days are only there when someone asks for them, spread over the week. */
export function weekOf(days, light, areas = SPLITS[days - light].slice()) {
  const at = Array.from({ length: light }, (_, k) => Math.floor((k + 0.5) * days / light));
  return Array.from({ length: days }, (_, i) => at.includes(i) ? 'light' : areas.shift());
}
const COLORS = { full: 'sky', upper: 'pink', lower: 'mint', push: 'pink', pull: 'sky', quads: 'mint', glutes: 'butter', arms: 'pink', core: 'butter', only: 'mint', light: 'lilac' };
const ANSWERS = ['goal', 'where', 'days', 'light', 'intensity', 'difficulty', 'focus', 'types', 'care'];
const answersOf = (S) => JSON.stringify([...ANSWERS.map((key) => S[key]), T.lengthOf(S), S.where === 'At home' ? [S.dumbbells, S.kettlebells, S.bands, S.bar > 0, S.other] : 0, ...(S.ask.trim() ? [S.ask.trim()] : [])]);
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
    ...(days < S.days ? [said(false, `That leaves room for ${days} ${days === 1 ? 'day' : 'days'} a week, not ${S.days}`)] : []),
    ...(S.ask.trim() && custom.workouts.some((x) => !x.light && x.minutes < T.lengthOf(S) * 0.7) ? [said(false, 'Too few moves are left to fill every workout, so some are shorter')] : []), ...w.asked.map((x) => said(false, `“${x}” has its own question`)), ...w.unused.map((x) => said(false, `Couldn’t use “${x}”`))];
}
export function makePlan(answers) {
  const S = withWishes(answers), { off, want } = readWishes(S.ask), old = S.custom;
  /* Moves someone called too easy, which made way for a harder one. */
  const easy = Object.keys(S.harder).filter((n) => S.harder[n].to);
  /* Asking for a move brings back one that was taken out before. */
  const back = old && (old.ask || '') !== S.ask ? want.flatMap((x) => x.moves) : [], memory = { skip: [...new Set((old ? old.skip : []).concat(easy))].filter((n) => !back.includes(n)), reached: [...new Set((old ? old.reached : []).concat(easy.map((n) => S.harder[n].to)))].filter((n) => !easy.includes(n) || back.includes(n)) }, used = {}, length = T.lengthOf(S), taken = S.myWorkouts.concat(WORKOUTS).map((w) => w.name);
  const days = Math.min(7 - off.length, 6, Math.max(2, S.days)), light = Math.min(days - 1, S.light), keys = weekOf(days, light, areasFor(S, days - light)), seen = {}, week = [], workouts = [];
  keys.forEach((key) => {
    seen[key] = (seen[key] || 0) + 1;
    /* Light days, and days of only one kind of training, are the same workout each time. */
    const same = key === 'light' || key === 'only';
    if (same && seen[key] > 1) { week.push(week[keys.indexOf(key)]); return; }
    const twice = !same && keys.filter((k) => k === key).length > 1, letter = twice ? ` ${'ABCDEF'[seen[key] - 1]}` : '', [long, short] = key === 'only' ? [onlyKinds(S).join(' and '), onlyKinds(S)[0].replace('ing', '')] : AREAS[key];
    let name = long + letter;
    while (taken.includes(name)) name = `Custom ${name.toLowerCase()}`;
    week.push(name);
    workouts.push({ name, short: short + letter, color: COLORS[key], ...makeDay(S, key, key === 'light' ? Math.min(45, length) : length, used, memory), area: key, light: key === 'light', custom: true });
  });
  let name = 'Custom Plan';
  while (S.myPrograms.concat(PROGRAMS, OLD_PROGRAMS).some((p) => p.name === name)) name = `My ${name}`;
  const program = { name, weeks: 4, ongoing: true, custom: true, days, on: daysOn(days, off), workouts: week, color: 'lilac', about: 'Made from your answers. It changes as you get stronger.', goals: [S.goal], styles: [] };
  const made = { workouts, ...memory };
  return withTotals({ made: answersOf(answers), full: true, clean: true, ask: S.ask, notes: notesFor(S, made, days), intensity: S.intensity, difficulty: S.difficulty, program, workouts, ...memory, log: old ? old.log : [], asked: old ? old.asked : '' });
}
/* Plans made before December 26, 2026 could come out shorter than the length someone picked. Fills those workouts up once and keeps the rest. */
export function fillUp(answers) {
  const { custom } = answers;
  if (!custom || custom.full || isStale(answers)) return custom && { ...custom, full: true };
  const S = withWishes(answers), length = T.lengthOf(S), used = {};
  const workouts = custom.workouts.map((w) => w.light || !AREAS[w.area] || w.minutes > length - 5 ? w
    : { ...w, ...makeDay(S, w.area, length, used, { skip: custom.skip, reached: custom.reached }, (m) => canDo(S, m), w.moves.map((name, i) => ({ name, sets: w.sets[i] }))) });
  return withTotals({ ...custom, workouts, full: true, ...(custom.notes ? { notes: notesFor(S, { ...custom, workouts }, custom.program.days) } : {}) });
}
/* Until December 26, 2026 a new custom plan kept planned days from the one before. Takes them out once; logged workouts are not touched. */
export function clearOld(S, today) {
  if (!S.custom || S.custom.clean) return {};
  const mine = S.program && S.program.name === S.custom.program.name;
  return { custom: { ...S.custom, clean: true }, ...(mine ? { changed: {}, program: { ...S.program, from: S.program.from > today ? S.program.from : today } } : {}) };
}
/* The plan with one workout edited by hand. Moves taken out stay out, and moves put in are kept when the plan is made again. */
export function editPlan(S, was, name, moves) {
  const { custom } = S, before = custom.workouts.find((w) => w.name === was), gone = before.moves.filter((n) => !moves.includes(n)), added = moves.filter((n) => !before.moves.includes(n));
  const sets = moves.map((n) => before.sets[before.moves.indexOf(n)] || 3);
  const minutes = Math.max(5, Math.round(moves.reduce((sum, n, i) => sum + T.setMinutes(S, n) * sets[i], 0) / 5) * 5);
  return withTotals({ ...custom, workouts: custom.workouts.map((w) => w === before ? { ...w, name, short: name === was ? w.short : name, moves, sets, minutes: gone.length || added.length ? minutes : w.minutes } : w),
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
    const { count } = T.dose(m.name), least = Math.min(...m.sets.map((x) => x.reps)), { weight } = m.sets[m.sets.length - 1];
    const heavier = typeof weight === 'number' && T.weightsFor(S, m.name).some((w) => w > weight + 0.3), enough = m.sets.length >= Math.min(2, workout.sets[workout.moves.indexOf(m.name)]);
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
