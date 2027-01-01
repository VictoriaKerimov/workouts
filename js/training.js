// The coach: which moves fit someone's equipment, sore spots and time, how heavy, how long to rest, and what is planned.
// Everything here is a plain function of the saved data (S), so it can be tested without a browser.
import { searchFor } from './search.js';
import { MOVES, OLD_MOVES, WORKOUTS, PROGRAMS, OLD_PROGRAMS } from './data.js';
import { MUSCLES, moveColor, musclesOf } from './muscles.js';
import { WARM_UPS } from './activities.js';
import { addDays, mondayOf, weekday, weeksBetween } from './dates.js';
import { readWishes } from './wishes.js';

export const LEVELS = ['Easy', 'Medium', 'Hard'];
export const GOALS = ['Get stronger', 'Build muscle', 'More energy', 'Stay healthy'];
export const STYLES = ['Strength', 'Muscle building', 'Calisthenics', 'Pilates', 'Fat burning', 'High intensity', 'Low intensity'];
/* Two sliders from 1 to 5. Intensity is how much work: harder moves, more sets, shorter rests. Difficulty is how hard the moves are to
   get right, which is the `skill` of a move. A move's `level` is how hard it is on the muscles. */
export const INTENSITY = ['Very light', 'Light', 'Moderate', 'Hard', 'Very hard'];
export const DIFFICULTY = ['Very simple', 'Simple', 'Moderate', 'Tricky', 'Very tricky'];
/* The hardest level of move for an intensity. */
export const topLevel = (intensity) => [0, 1, 1, 2, 2][intensity - 1];
const GYM_GEAR = ['Barbell', 'Machine', 'Bench'];

const BY_NAME = Object.fromEntries(MOVES.concat(OLD_MOVES).map((m) => [m.name, m]));
export const moveNamed = (name) => BY_NAME[name];
/* Moves someone made themselves. The app never puts them in a plan by itself. A deleted one is `gone` from lists, but stays in the workouts that have it. */
export const allMoves = (S) => S.myMoves.filter((m) => !m.gone).concat(MOVES);
export const knowMoves = (S) => S.myMoves.forEach((m) => { if (!BY_NAME[m.name] || BY_NAME[m.name].own) BY_NAME[m.name] = m; });
export const ownMove = ({ name, muscles, gear, timed }) => ({ name, own: true, skill: 2, type: 'Strength', level: 'Medium', gear: [gear], dose: timed ? '30 seconds' : '10 reps', steps: [], tips: [], easier: '', main: muscles, also: [], stretches: [], care: [] });
/* Workouts someone made or has in their plan leave out moves that are gone, and aren't there with no moves left. */
const whole = (w) => { if (w.moves.every((n) => BY_NAME[n])) return w; const on = w.moves.map((n) => !!BY_NAME[n]); return { ...w, moves: w.moves.filter((_, i) => on[i]), ...(w.sets ? { sets: w.sets.filter((_, i) => on[i]) } : {}) }; };
export const allWorkouts = (S) => S.myWorkouts.concat(S.custom ? S.custom.workouts : []).map(whole).filter((w) => w.moves.length).concat(WORKOUTS);
/* A workout made only for a split program is `part` of it, so it is left out of lists. */
export const listedWorkouts = (S) => allWorkouts(S).filter((w) => !w.part);
/* A day whose workout is gone is a rest day, so one missing workout never stops the whole library. */
function withoutGaps(S, program) {
  if (!program.on) return { ...program, on: [] };
  const there = program.on.map((_, i) => !!workoutNamed(S, program.workouts[i])), keep = (list) => list.filter((_, i) => there[i]);
  return there.every(Boolean) ? program : { ...program, days: keep(program.on).length, on: keep(program.on), workouts: keep(program.workouts) };
}
export const allPrograms = (S) => (S.custom ? [S.custom.program] : []).concat(S.myPrograms).map((p) => withoutGaps(S, p)).filter((p) => p.on.length).concat(PROGRAMS);
export const workoutNamed = (S, name) => allWorkouts(S).find((w) => w.name === name);
export const programNamed = (S, name) => allPrograms(S).concat(OLD_PROGRAMS).find((p) => p.name === name);

/* ---------- Equipment ---------- */
export function ownGear(S, place = S.place) {
  if (place === 'Gym') return ['No gear', 'Dumbbells', 'Kettlebell', 'Band', 'Barbell', 'Bench', 'Pull-up bar', 'Machine'];
  const gear = ['No gear', ...S.other];
  if (S.dumbbells.length) gear.push('Dumbbells');
  if (S.kettlebells.length) gear.push('Kettlebell');
  if (S.bands.length) gear.push('Band');
  if (S.bar) gear.push('Barbell');
  return gear;
}
const hasGear = (item, gear) => item.gear.every((g) => gear.includes(g));
/* The equipment and difficulty of a workout or program made from other pieces. */
export function combined(items) {
  const gear = [...new Set(items.flatMap((x) => x.gear))].filter((g) => g !== 'No gear');
  return { gear: gear.length ? gear : ['No gear'], level: LEVELS[Math.max(0, ...items.map((x) => LEVELS.indexOf(x.level)))] };
}
/* The words that the equipment filter matches. */
export function gearWords(item) {
  const gym = item.gear.some((g) => GYM_GEAR.includes(g));
  const heavy = item.gear.includes('Machine') || item.gear.includes('Barbell');
  const none = item.gear[0] === 'No gear';
  return item.gear.concat(item.weeks ? (heavy ? ['Gym'] : none ? [] : ['Some equipment']) : gym ? ['Gym'] : []);
}
export const gearText = (gear) => gear.map((g, i) => i ? g.toLowerCase() : g).join(', ');
export const shortGear = (gear) => gear.includes('Machine') || gear.includes('Barbell') ? 'Gym' : gearText(gear);

/* ---------- Sore spots and swaps ---------- */
/* Sore spots come from their question and from what was typed under "Anything else?". */
export const soreSpots = (S, move) => move.care.filter((c) => S.care.includes(c) || readWishes(S.ask).care.includes(c));
/* A move someone picked themselves in a swap. It counts more than what the app would rather give. */
export const isPicked = (S, name) => !S.out[name] && Object.values(S.out).some((x) => x.to === name);
/* What someone swapped a move for, or the move itself. */
export const nowFor = (S, name) => { let at = name; for (let n = 0; S.out[at] && BY_NAME[S.out[at].to] && n < 20; n++) at = S.out[at].to; return at; };
/* Is there gear for it? A move picked by hand that needs gear someone has nowhere is still what they want. */
const canUse = (S, move, gear) => hasGear(move, gear) || (isPicked(S, move.name) && !['Home', 'Gym'].some((place) => (place === 'Home' || S.where !== 'At home') && hasGear(move, ownGear(S, place))));
/* Moves the app should not bring up by itself. */
export const isUnwanted = (S, move) => !isPicked(S, move.name) && (soreSpots(S, move).length > 0 || !!S.out[move.name] || readWishes(S.ask).avoid.some((x) => x.moves.includes(move.name)));
/* A move for the same muscle that is no harder, needs only what is there and is kind to sore spots. Weights are swapped for weights if possible. */
export function swapFor(S, move, not = [], gear = ownGear(S)) {
  const to = BY_NAME[nowFor(S, move.name)];
  if (to !== move && !not.includes(to.name) && canUse(S, to, gear)) return to;
  const fits = MOVES.filter((x) => x.name !== move.name && !not.includes(x.name) && !isUnwanted(S, x)
    && x.main.some((m) => move.main.includes(m)) && LEVELS.indexOf(x.level) <= LEVELS.indexOf(move.level) && hasGear(x, gear));
  const simple = fits.filter((x) => x.skill <= move.skill), list = simple.length ? simple : fits;
  return (usesWeight(move.name) && list.find((x) => usesWeight(x.name) && !tooLight(S, x.name))) || list.find((x) => !tooLight(S, x.name)) || list[0];
}
/* Other moves for the same muscle, the closest first. `easier` only gives ones that are simpler to get right, still as hard on the muscles as they come. */
export function alternatives(S, name, not = [], easier = false) {
  const move = BY_NAME[name], level = (m) => LEVELS.indexOf(m.level), kind = (m) => ['Strength', 'Calisthenics'].includes(m.type) ? 'lift' : m.type === 'Pilates' ? 'Core' : m.type;
  const works = (m) => move.main.length ? m.main.includes(move.main[0]) : !m.main.length;
  const score = (m) => (easier ? 2 * level(m) - m.skill : -2 * Math.abs(level(m) - level(move)) - Math.max(0, m.skill - move.skill)) + (m.main[0] === move.main[0] ? 2 : 0) + (kind(m) === kind(move) ? 3 : 0) + move.main.filter((x) => m.main.includes(x)).length + (usesWeight(m.name) ? 1 : 0) - (tooLight(S, m.name) ? 6 : 0);
  return MOVES.filter((m) => m.name !== name && !not.includes(m.name) && works(m) && (!easier || m.skill < move.skill || (move.skill === 1 && m.skill === 1)) && canSwapIn(S, m)).sort((a, b) => score(b) - score(a)).slice(0, 6).map((m) => m.name);
}
/* May the app put this move in by itself, with what there is here? */
export const canSwapIn = (S, move) => canUse(S, move, ownGear(S)) && !isUnwanted(S, move) && (isPicked(S, move.name) || !usesWeight(move.name) || weightsFor(S, move.name).length > 0);
/* A library workout's moves, with the harder ones someone moved up to (harder.js). The custom plan and own workouts are changed themselves. */
export function movesNow(S, workout) {
  if (workout.mine || workout.custom) return workout.moves;
  const out = [];
  workout.moves.forEach((name, i) => {
    const steps = [name], left = workout.moves.slice(i + 1);
    for (let to = (S.harder[name] || {}).to; to && !steps.includes(to); to = (S.harder[to] || {}).to) steps.push(to);
    out.push(steps.reverse().find((n) => n === name || (!out.includes(n) && !left.includes(n) && canSwapIn(S, BY_NAME[n]))));
  });
  return out;
}
/* The list with moves that hurt swapped or left out. With a place, moves that need gear it doesn't have are swapped too. */
export function fitMoves(S, names, place) {
  const out = [];
  names.forEach((name) => {
    const move = BY_NAME[name];
    if (!move || out.includes(name)) return;
    const gear = place ? ownGear(S, place) : ownGear(S).concat(move.gear);
    if (!S.out[name] && (isPicked(S, name) || !soreSpots(S, move).length) && canUse(S, move, gear)) { out.push(name); return; }
    const other = swapFor(S, move, out.concat(names), gear);
    if (other) out.push(other.name);
  });
  return out;
}
const safeMoves = (S, names, place) => { const list = fitMoves(S, names, place); return list.length ? list : ['Dead bug', 'Glute bridge']; };

/* ---------- Rest and time ---------- */
/* Heavy lifts rest longest and stretches shortest. A higher intensity rests less, but a lift never gets under a minute and heavy barbell lifts keep theirs.
   Someone who picked long workouts gets longer rests, not only more moves. */
export function restAdvice(name, intensity = 3, length = 0) {
  const m = BY_NAME[name], times = [1.25, 1.1, 1, 0.85, 0.7][intensity - 1] * (length < 75 || !['Strength', 'Calisthenics'].includes(m.type) ? 1 : length < 90 ? 1.25 : 1.5), scaled = (n, least) => Math.max(least, Math.round(n * times / 5) * 5);
  if (m.type === 'Stretch') return 15;
  if (m.type === 'Cardio' || m.type === 'Pilates') return scaled(30, 20);
  if (m.type === 'Core') return scaled(45, 30);
  return m.gear[0] === 'Barbell' ? 180 : scaled({ Easy: 60, Medium: 90, Hard: 120 }[m.level], 60);
}
/* A rest picked for one move counts first, then the one last picked during a workout, which goes for every lift. */
export const isLift = (name) => ['Strength', 'Calisthenics'].includes(BY_NAME[name].type);
export const restFor = (S, name) => S.rests[name] || (isLift(name) && S.rest) || restAdvice(name, S.intensity, S.run ? S.run.minutes : lengthOf(S));
/* The same answers for a workout of another length, because longer ones have longer rests. */
export const timed = (S, minutes) => ({ ...S, length: minutes, run: null });
/* "8 each side" is { count: 8, unit: 'each side', step: 1 }. */
export function dose(name) {
  const [count, ...unit] = BY_NAME[name].dose.split(' ');
  return { count: +count, unit: unit.join(' '), step: unit[0] === 'seconds' ? 5 : 1 };
}
/* The usual reps or seconds of a move: what someone picked in the workout editor, else its own. */
export const countOf = (S, name) => S.reps[name] || dose(name).count;
export function setMinutes(S, name, { reps, rest } = {}) {
  const { unit } = dose(name), count = reps || countOf(S, name);
  const work = (unit.startsWith('seconds') ? count : count * ((S.harder[name] || {}).slow ? 6 : 4)) * (unit.endsWith('each side') ? 2 : 1);
  return (work + (rest || restFor(S, name))) / 60;
}
export const isTimed = (name) => dose(name).unit.startsWith('seconds');
/* What the timer of a timed set goes through: getting ready, then the work, once for each side. */
export function timerSteps(name, seconds) {
  const work = { label: isLift(name) || BY_NAME[name].type === 'Core' ? 'Hold' : 'Go', seconds };
  return [{ label: 'Get ready', seconds: 5 }, work, ...(dose(name).unit.endsWith('each side') ? [{ label: 'Switch sides', seconds: 5 }, work] : [])];
}
/* Seconds left at which a timer dings: 5, 2, 1 and 0. Gives the one that is due now, or null. `rung` is the last one that sounded. */
export const dingDue = (left, rung) => { const due = [5, 2, 1, 0].filter((n) => left <= n && n < rung); return due.length ? due[due.length - 1] : null; };
/* Getting to the next move, picking the weight and finding your place takes time as well. */
export const settingUp = (name) => ['Strength', 'Calisthenics'].includes(BY_NAME[name].type) ? 1 : 0.5;
export const totalMinutes = (S, items) => items.reduce((sum, x) => sum + Array.from({ length: x.sets }, (_, k) => setMinutes(S, x.name, (x.aims || [])[k])).reduce((a, b) => a + b, 0) + settingUp(x.name), 0);
/* What someone picked for single sets of a move: `aims` of a workout has [{ reps, rest }] for a move, and either can be left out. */
export const aimsOf = (workout, name) => ((workout && workout.aims) || {})[name] || [];
export const withAims = (workout, items) => items.map((x) => { const aims = aimsOf(workout, x.name); return aims.length ? { ...x, aims } : x; });
/* The length someone gets who never chose one. `level` is a setup answer from older versions. */
export const lengthOf = (S) => S.length || ({ 'Just starting': 20, 'Now and then': 30, 'Every week': 45, 'Most days': 60 })[S.level] || 30;
export const guessMinutes = (S, names, sets = [], aims = {}) => Math.max(5, Math.round(totalMinutes(S, withAims({ aims }, names.map((name, i) => ({ name, sets: sets[i] || 3 })))) / 5) * 5);

/* ---------- Today's workout ---------- */
const FULL_BODY = {
  Home: ['Goblet squat', 'Push-up', 'Bent-over row', 'Glute bridge', 'Shoulder press', 'Plank', 'Romanian deadlift', 'Dumbbell curl', 'Reverse lunge', 'Dead bug'],
  Gym: ['Leg press', 'Barbell bench press', 'Lat pulldown', 'Leg curl', 'Barbell overhead press', 'Cable row', 'Plank', 'Triceps pushdown', 'Leg extension', 'Dumbbell curl'],
};
/* A few moves done well: strength programs and apps give 5 to 7 an hour. More time means more sets and rest first, then more moves. */
export const mostMoves = (minutes) => minutes <= 15 ? 3 : minutes <= 25 ? 4 : minutes <= 40 ? 5 : minutes <= 55 ? 6 : minutes <= 75 ? 7 : minutes <= 100 ? 8 : 9;
const setsFor = (minutes) => minutes <= 25 ? 2 : minutes <= 60 ? 3 : minutes <= 100 ? 4 : 5;
/* A workout's moves with as many sets as fill its time. Past four sets a move adds little, so only very long workouts get five. */
export function workoutItems(answers, workout, names = fitMoves(answers, movesNow(answers, workout))) {
  const S = timed(answers, workout.minutes);
  const list = names.length ? names : ['Dead bug', 'Glute bridge'], once = list.reduce((sum, n) => sum + setMinutes(S, n), 0), setting = list.reduce((sum, n) => sum + settingUp(n), 0);
  if (workout.sets) return withAims(workout, list.map((name, i) => ({ name, sets: (list.length === workout.moves.length ? workout.sets[i] : workout.sets[workout.moves.indexOf(name)]) || 3 })));
  return list.map((name) => ({ name, sets: workout.mine ? 3 : Math.max(1, Math.min(workout.minutes >= 90 ? 5 : 4, Math.round((workout.minutes - setting) / once))) }));
}
/* The moves for a day in the time there is: the planned workout as it is when it gets its own time. Otherwise its moves first, then full-body moves while there is time left. */
export function buildWorkout(answers, plannedName, minutes) {
  const S = timed(answers, minutes);
  const planned = plannedName && workoutNamed(S, plannedName);
  if (planned && minutes === planned.minutes) {
    const names = fitMoves(S, movesNow(S, planned), S.place);
    if (names.length === planned.moves.length) return workoutItems(S, planned, names);
  }
  const top = topLevel(S.intensity);
  const fillers = planned && planned.type === 'Stretch' ? [] : FULL_BODY[S.place].map((n) => {
    if (LEVELS.indexOf(BY_NAME[n].level) <= top && BY_NAME[n].skill <= S.difficulty && !isUnwanted(S, BY_NAME[n])) return n;
    const easier = swapFor(S, { ...BY_NAME[n], level: LEVELS[top], skill: S.difficulty }, FULL_BODY[S.place]);
    return easier && easier.name;
  }).filter(Boolean);
  const list = safeMoves(S, (planned ? movesNow(S, planned) : []).concat(movesNow(S, { moves: fillers })), S.place);
  /* The warm-up and cool-down come on top of this time. */
  const budget = minutes;
  const sets = setsFor(minutes);
  const chosen = [];
  let used = 0;
  for (const name of list) {
    const cost = setMinutes(S, name) * sets + settingUp(name);
    if (chosen.length && (used + cost > budget + 1 || chosen.length === mostMoves(minutes))) break;
    chosen.push({ name, sets });
    used += cost;
  }
  /* Time left over goes to more sets. */
  for (let more = true, top = minutes >= 60 ? 7 : 5; more && used < budget - 3;) {
    more = false;
    chosen.forEach((x) => {
      const cost = setMinutes(S, x.name);
      if (x.sets < top && used + cost <= budget + 1) { x.sets++; used += cost; more = true; }
    });
  }
  return chosen;
}
/* Someone can warm up with cardio of their own instead. It has its own time, on top of the workout. */
export const cardioFirst = (S) => S.warm && !!WARM_UPS[S.warmKind];
/* Five easy minutes around a workout: two moves to warm up and two stretches after. */
export function withWarmUp(S, items) {
  const names = items.map((x) => x.name);
  const pick = (from) => [...new Set(from.map((n) => nowFor(S, n)))].filter((n) => !names.includes(n) && !isUnwanted(S, BY_NAME[n])).slice(0, 2);
  const before = !S.warm || cardioFirst(S) ? [] : pick(['High knees', 'Bird dog', 'Glute bridge', 'Dead bug', 'Wall push-up']);
  const after = !S.cool ? [] : pick(['Child’s pose', 'Cobra stretch', 'Seated forward fold']);
  return [...before.map((name) => ({ name, sets: 1, part: 'Warm-up' })), ...items, ...after.map((name) => ({ name, sets: 1, part: 'Cool-down' }))];
}
/* Minutes the warm-up adds to a workout, 0 when it is off. */
export function warmUpMinutes(S, items, minutes) {
  if (cardioFirst(S)) return S.warmMinutes;
  return minutes < 15 ? 0 : Math.round(totalMinutes(S, withWarmUp(S, items).filter((x) => x.part === 'Warm-up')));
}

/* How long a workout really took, in minutes. `spent` is the cardio part, `lastAt` when the last set was ticked.
   Cardio done before the app was opened is added, but only the part that isn't already on the clock.
   When Finish was tapped long after the last set, the time since that set doesn't count. */
const FORGOTTEN = 10 * 60000;
export function workedMinutes(run, spent, now) {
  const opened = +new Date(run.startedAt), { before, at = opened } = run.warm || {};
  const start = before ? Math.min(opened, at - spent * 60000) : opened, end = run.lastAt && now - run.lastAt > FORGOTTEN ? run.lastAt : now;
  const total = Math.max(1, spent, Math.round((end - start) / 60000)), planned = run.minutes + spent;
  return total > planned * 2 + 30 ? planned : total;
}

/* ---------- Weights ---------- */
const KG = 0.45359237;
export const weightText = (S, lb) => S.unit === 'kg' ? `${Math.round(lb * KG * 2) / 2} kg` : `${Math.round(lb * 10) / 10} lb`;
export const sameWeight = (a, b) => Math.abs(a - b) < 0.3;
const range = (from, to, step) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const GYM_WEIGHTS = {
  lb: { Dumbbells: range(5, 100, 5), Kettlebell: [10, 15, 20, 25, 30, 35, 45, 53, 62, 70, 80], Barbell: range(45, 405, 10), Machine: range(10, 300, 10) },
  kg: { Dumbbells: range(2, 50, 2), Kettlebell: range(4, 40, 4), Barbell: range(20, 180, 5), Machine: range(5, 140, 5) },
};
/* What to try first at moderate intensity, in pounds (for each hand with dumbbells). Our own judgement. */
const FIRST_WEIGHT = {
  'Goblet squat': 20, 'Dumbbell curl': 12, 'Hammer curl': 12, 'Shoulder press': 10, 'Squat to press': 10, 'Bent-over row': 15, 'One-arm row': 20, 'Romanian deadlift': 20, 'Dumbbell bench press': 15, 'Dumbbell floor press': 15, 'Incline dumbbell press': 15,
  'Lateral raise': 5, 'Reverse fly': 5, 'Overhead triceps extension': 10, 'Dumbbell split squat': 10, 'Single-leg Romanian deadlift': 10,
  'Kettlebell deadlift': 30, 'Kettlebell swing': 20, 'Leg press': 90, 'Lat pulldown': 50, 'Cable row': 50, 'Machine chest press': 40, 'Machine shoulder press': 30, 'Machine calf raise': 50, 'Hip abduction machine': 50, 'Leg curl': 40, 'Leg extension': 40, 'Triceps pushdown': 30, 'Pec fly machine': 40, 'Assisted pull-up': 60,
  'Sumo squat': 25, 'Seated calf raise': 15, 'Farmer’s carry': 25, 'Dumbbell pullover': 15, 'Shrug': 20, 'Upright row': 8, 'Renegade row': 10, 'Front raise': 5, 'Triceps kickback': 5, 'Hip adduction machine': 50, 'Back extension': 10, 'Straight-arm pulldown': 30, 'Cable crunch': 40,
};
const firstWeight = (S, name) => (FIRST_WEIGHT[name] || 0) * [0.6, 0.8, 1, 1.25, 1.5][S.intensity - 1];
const BANDS = ['Extra light', 'Light', 'Medium', 'Heavy', 'Extra heavy'];
/* Two bands held together are the next step up from the heaviest one. "Light + Heavy" is saved as one weight. */
function bandWeights(own) {
  const one = BANDS.filter((b) => own.includes(b)), pull = (b) => 2 ** BANDS.indexOf(b), pairs = one.flatMap((a, i) => one.slice(i + 1).map((b) => [`${a} + ${b.toLowerCase()}`, pull(a) + pull(b)]));
  return one.map((b) => [b, pull(b)]).concat(pairs).sort((a, b) => a[1] - b[1]).map(([b]) => b);
}
/* Is even the heaviest one there is too light to do much? */
export function tooLight(S, name) {
  const all = weightsFor(S, name), top = all[all.length - 1];
  return typeof top === 'number' && top < firstWeight(S, name) * 0.75;
}
function barbellWeights(S) {
  let totals = [0];
  S.plates.forEach((p) => { totals = totals.concat(totals.map((t) => t + 2 * p)); });
  return [...new Set(totals)].sort((a, b) => a - b).map((t) => S.bar + t);
}
const ONE_DUMBBELL = ['Goblet squat', 'One-arm row', 'Overhead triceps extension', 'Sumo squat', 'Dumbbell pullover'];
/* Every weight there is for a move, lightest first. Bands are words, everything else is in pounds. */
export function weightsFor(S, name) {
  const kind = BY_NAME[name].gear[0];
  if (S.place === 'Gym' && GYM_WEIGHTS.lb[kind]) return S.unit === 'kg' ? GYM_WEIGHTS.kg[kind].map((x) => x / KG) : GYM_WEIGHTS.lb[kind];
  if (kind === 'Dumbbells') return S.dumbbells.filter(([, count]) => ONE_DUMBBELL.includes(name) || count === 2).map(([lb]) => lb);
  if (kind === 'Kettlebell') return S.kettlebells;
  if (kind === 'Band') return bandWeights(S.bands.length || S.place !== 'Gym' ? S.bands : ['Light', 'Medium', 'Heavy']);
  if (kind === 'Barbell' && S.bar) return barbellWeights(S);
  return [];
}
export const usesWeight = (name) => ['Dumbbells', 'Kettlebell', 'Band', 'Barbell', 'Machine'].includes(BY_NAME[name].gear[0]);
/* The weight to start with: the last one used, or a light one the first time. */
export function weightNow(S, name) {
  const all = weightsFor(S, name), last = S.weights[name];
  if (!all.length) return null;
  /* A light band for someone taking it easy, the middle one of theirs for everyone else. */
  if (typeof all[0] === 'string') return all.includes(last) ? last : S.intensity <= 2 ? all[0] : all[Math.min(all.length - 1, Math.floor(BANDS.filter((b) => all.includes(b)).length / 2))];
  const goal = typeof last === 'number' ? last : firstWeight(S, name) || (BY_NAME[name].gear[0] === 'Machine' ? 20 : all[0]);
  return all.filter((x) => x <= goal + 0.3).pop() ?? all[0];
}
/* At most `show` choices around the current one, so a gym's whole rack doesn't fill the screen. */
export function weightChoices(S, name, show = 5) {
  const all = weightsFor(S, name), now = weightNow(S, name), at = all.indexOf(now);
  const start = Math.max(0, Math.min(at - Math.floor(show / 2), all.length - show));
  return all.slice(start, start + show).map((w) => ({ weight: w, text: typeof w === 'number' ? weightText(S, w) : w, on: w === now }));
}

/* ---------- Getting a little better each time ---------- */
export const repsNow = (S, name) => S.targets[name] || countOf(S, name);
/* The next weight up from one just used, if there is one. */
export function heavierThan(S, name, weight) {
  const all = weightsFor(S, name), at = weight == null ? -1 : all.findIndex((w) => typeof w === 'number' && typeof weight === 'number' ? w > weight - 0.3 : w === weight);
  return at < 0 ? undefined : all[at + 1];
}
/* What to aim for next time, from the sets just done and how they felt. Too easy means more weight straight away. Otherwise one more rep at a time,
   then the next weight up. Without a heavier one the reps stop at one and a half times the usual, where a harder move takes over (custom.js, harder.js). */
export function nextTime(S, name, sets, feel) {
  const { step } = dose(name), count = countOf(S, name), least = Math.min(...sets.map((s) => s.reps)), weight = sets[sets.length - 1].weight;
  const heavier = heavierThan(S, name, weight);
  const change = { 'Too easy': 2, 'Just right': 1, 'Too hard': -1 }[feel] * step, reps = Math.max(step, least + change);
  if (heavier !== undefined && (feel === 'Too easy' ? least >= count : reps > count + 4 * step)) return { reps: count, weight: heavier };
  return { reps: Math.min(reps, Math.max(Math.ceil(count * 1.5 / step) * step, least)), weight };
}

/* The same for reps someone picked themselves: those stay, so only the weight goes up. */
export function nextWeight(S, name, sets, feel, aims) {
  const { weight } = sets[sets.length - 1], heavier = heavierThan(S, name, weight);
  return feel === 'Too easy' && heavier !== undefined && sets.every((x, k) => x.reps >= (aims[k] || {}).reps) ? heavier : weight;
}

/* ---------- Programs and the plan ---------- */
const TRAINING_DAYS = { 1: [2], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };
/* One week of a program: [{ day: 0, workout: 'Gym push' }]. A person's own program names its days itself. */
export function programWeek(program, week) {
  if (program.on) return program.on.map((day, i) => ({ day, workout: program.workouts[i] }));
  const days = TRAINING_DAYS[program.days];
  return days.map((day, i) => ({ day, workout: program.workouts[((week - 1) * days.length + i) % program.workouts.length] }));
}
/* Which week of their program a day falls in: 0 before it starts, more than its length once it is over. */
export const weekNumber = (S, date) => S.program ? Math.max(0, weeksBetween(S.program.monday, date) + 1) : 0;
/* The custom plan has no last week. */
export const lastWeek = (program) => program.ongoing ? Infinity : program.weeks;
export function programDay(S, date) {
  const program = S.program && programNamed(S, S.program.name), week = weekNumber(S, date);
  if (!program || date < S.program.from || week < 1 || week > lastWeek(program)) return '';
  const slot = programWeek(program, week).find((x) => x.day === weekday(date));
  return slot ? slot.workout : '';
}
/* The workout planned for a day, or '' for a rest day. Days the person changed win over the program. */
export function plannedFor(S, date) {
  const name = S.changed[date] !== undefined ? S.changed[date] : programDay(S, date);
  return name && workoutNamed(S, name) ? name : '';
}
/* Start this week if a training day is still to come, otherwise next Monday. A program of one or two
   weeks waits for a full week. Swaps in the old program go, workouts added to rest days stay. The custom plan starts clean,
   with nothing left from before. */
export function startProgram(S, name, today) {
  const program = programNamed(S, name), monday = mondayOf(today);
  const days = programWeek(program, 1).map((x) => x.day), left = days.filter((d) => d >= weekday(today));
  const thisWeek = program.weeks <= 2 ? left.length === days.length : left.length > 0;
  const changed = program.custom ? {} : Object.fromEntries(Object.entries(S.changed).filter(([date]) => date < today || !programDay(S, date)));
  return { program: { name, monday: thisWeek ? monday : addDays(monday, 7), from: thisWeek ? today : addDays(monday, 7) }, changed, minutes: null };
}
export const usesGymToo = (S) => S.where !== 'At home';
/* Workouts this person has the equipment for. */
export const doableWorkouts = (S) => { const gear = ownGear(S, usesGymToo(S) ? 'Gym' : 'Home'); return listedWorkouts(S).filter((w) => hasGear(w, gear)); };

/* ---------- Library search ---------- */
export const muscleNames = (move) => musclesOf(move).map((m) => MUSCLES[m]);
/* A workout's muscles, most used first. */
export function workoutMuscles(workout) {
  const count = {};
  workout.moves.forEach((n) => musclesOf(BY_NAME[n]).forEach((m) => { count[m] = (count[m] || 0) + 1; }));
  return Object.keys(count).sort((a, b) => count[b] - count[a]);
}
const LEGS = ['quadriceps', 'gluteal', 'hamstring', 'adductors', 'calves'], CORE = ['abs', 'obliques', 'lower-back'], PUSH = ['chest', 'deltoids', 'triceps'], PULL = ['upper-back', 'biceps'];
/* A full body workout has a leg move, a push and a pull. One move is full body when it works legs, upper body and core. */
export function isFullBody(item) {
  const works = (list, muscles) => list.some((m) => muscles.includes(m));
  if (item.moves) { const main = item.moves.flatMap((n) => BY_NAME[n].main); return works(main, LEGS) && works(main, PUSH) && works(main, PULL); }
  const all = item.main.concat(item.also);
  return works(all, LEGS) && works(all, CORE) && works(all, PUSH.concat(PULL));
}
/* The part of a program's training days that are full body, from 0 to 1. */
export function fullBodyShare(S, program) {
  const days = Array.from({ length: program.weeks }, (_, i) => programWeek(program, i + 1)).flat();
  return days.filter((x) => isFullBody(workoutNamed(S, x.workout))).length / days.length;
}
/* The ends and steps of the sliders in the filters. */
export const SLIDERS = { weeks: { min: 1, max: 10, step: 1 }, days: { min: 2, max: 6, step: 1 }, length: { min: 10, max: 120, step: 5 } };
export const wholeRange = (key, [low, high]) => low === SLIDERS[key].min && high === SLIDERS[key].max;
/* An end left where it starts lets everything past it through too. */
const inRange = (key, n, [low, high]) => (n >= low || low === SLIDERS[key].min) && (n <= high || high === SLIDERS[key].max);
/* The shortest and longest workout in a program. Its longest one decides if it fits the length filter. */
export function programMinutes(S, program) {
  const all = program.workouts.map((w) => workoutNamed(S, w).minutes);
  return [Math.min(...all), Math.max(...all)];
}
export const NO_FILTERS = { muscles: [], level: [], gear: [], type: [], goal: [], style: [], weeks: [1, 10], days: [2, 6], length: [10, 120], onlyMine: false };
/* Everyday words for the part of the body some muscles are in. */
function partsOf(main) {
  const works = (list) => main.some((m) => list.includes(m)), top = works(PUSH) || works(PULL);
  return [works(LEGS) && 'legs lower body', top && 'upper body', works(['biceps', 'triceps', 'forearm']) && 'arms', works(CORE) && 'core', works(PUSH) && 'push', works(PULL) && 'pull'].filter(Boolean).join(' ');
}
/* What the search looks through besides the name. A workout is a leg workout when legs are among its three main muscles. */
function textFor(item, muscles) {
  const main = item.main ? musclesOf(item) : item.moves ? workoutMuscles(item).slice(0, 3) : Object.keys(MUSCLES).filter((m) => muscles.includes(MUSCLES[m]));
  return [item.type, item.level, ...(item.styles || []), gearText(item.gear), item.gear[0] === 'No gear' ? 'bodyweight' : '', item.about, ...muscles, partsOf(main), ...(item.weeks ? [] : item.moves || []),
    item.minutes ? `${item.minutes} min ${item.minutes === 60 ? '1 hour' : item.minutes === 120 ? '2 hour' : ''}` : ''].filter(Boolean).join(' ');
}
/* How well one library item fits the search words, with every filter that is on: 2 by its name, 1 by the rest, 0 not at all. */
function fits(S, item, filters, look) {
  const any = (values, wanted) => !wanted.length || values.some((v) => wanted.includes(v));
  const muscles = item.weeks ? [...new Set(item.workouts.flatMap((w) => workoutMuscles(workoutNamed(S, w)).map((m) => MUSCLES[m])))]
    : item.moves ? workoutMuscles(item).map((m) => MUSCLES[m]) : muscleNames(item);
  if (item.weeks ? fullBodyShare(S, item) > 0.5 : isFullBody(item)) muscles.push('Full body');
  const length = item.weeks ? programMinutes(S, item)[1] : item.minutes;
  return any([item.level], filters.level) && any(muscles, filters.muscles)
    && (filters.onlyMine ? hasGear(item, filters.gear) : any(gearWords(item), filters.gear))
    && (item.weeks ? any(item.goals || [], filters.goal) && any(item.styles || [], filters.style) && inRange('weeks', item.weeks, filters.weeks) && inRange('days', item.days, filters.days) : any([item.type], filters.type))
    && (!length || inRange('length', length, filters.length)) ? look(item.name, textFor(item, muscles)) : 0;
}
export const matches = (S, item, filters, words) => fits(S, item, filters, searchFor(words)) > 0;
/* A list with the search words and filters, the ones with the words in their name first. Typos only count when nothing else is found. */
export function search(S, list, filters, words) {
  const go = (loose) => { const look = searchFor(words, loose), found = list.map((x) => [x, fits(S, x, filters, look)]); return [2, 1].flatMap((n) => found.filter((x) => x[1] === n).map(([x]) => x)); };
  const found = go(false);
  return found.length || !words.trim() ? found : go(true);
}
export const colorOfMove = (name) => moveColor(BY_NAME[name]);
