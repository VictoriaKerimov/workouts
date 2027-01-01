// "Too easy": makes one move harder from now on, everywhere it comes up, until its person takes that back.
// S.harder[name] is { to } for the move that takes its place, { weight } for the least to use, { slow } for lowering slowly, or { reps } for a longer hold, with `was` as it was before.
// Also swaps a move for good when someone doesn't like it or can't get it right.
import { LADDERS, belongs } from './custom.js';
import * as T from './training.js';

const NO_MORE = 60;
/* The next step up: a heavier weight there is, then the next move on its ladder when that is only a little harder, then the same move lowered slowly. More of the same
   is only for cardio and holds, where there is nothing else to add. Empty when it is as hard as it gets. */
export function stepUp(S, name, taken = [], area = '') {
  const all = T.weightsFor(S, name), now = T.weightNow(S, name), heavier = all[all.indexOf(now) + 1], move = T.moveNamed(name), level = (m) => T.LEVELS.indexOf(m.level);
  if (T.usesWeight(name) && heavier !== undefined) return { weight: heavier };
  const next = LADDERS.filter((l) => l.includes(name)).flatMap((l) => l.slice(l.indexOf(name) + 1)).map(T.moveNamed)
    .find((m) => level(m) >= level(move) && level(m) <= level(move) + 1 && m.skill <= move.skill + 1 && !taken.includes(m.name) && T.canSwapIn(S, m) && (!area || belongs(m, area)) && !leadsTo(S, m.name, name));
  if (next) return { to: next.name };
  const { step, unit } = T.dose(name), reps = T.repsNow(S, name);
  if (move.type !== 'Cardio' && !unit.startsWith('seconds')) return move.type === 'Stretch' || (S.harder[name] || {}).slow ? {} : { slow: true };
  return reps >= T.dose(name).count + NO_MORE * step ? {} : { reps: reps + Math.max(2 * step, Math.round(reps / 4 / step) * step) };
}
/* Would going up from one move come back round to the other? */
function leadsTo(S, from, name) {
  for (let at = from, n = 0; at && n < 9; at = (S.harder[at] || {}).to, n++) if (at === name) return true;
  return false;
}
const put = (w, from, to) => w.moves.includes(from) && !w.moves.includes(to) ? { ...w, moves: w.moves.map((n) => n === from ? to : n) } : w;
/* A move picked by hand goes in whatever part of the body the day is for. */
const inPlans = (S, from, to, picked = false) => ({
  myWorkouts: S.myWorkouts.map((w) => { const next = put(w, from, to); return next === w ? w : { ...next, ...T.combined(next.moves.map(T.moveNamed)) }; }),
  custom: S.custom && { ...S.custom, workouts: S.custom.workouts.map((w) => { const next = picked || !w.area || belongs(T.moveNamed(to), w.area) ? put(w, from, to) : w; return next === w ? w : { ...next, ...T.combined(next.moves.map(T.moveNamed)) }; }) },
});
/* What to save when a move is too easy. */
export function makeHarder(S, name, taken, area) {
  const step = stepUp(S, name, taken, area), old = S.harder[name] || {}, was = old.was || { reps: S.targets[name] || 0, weight: S.weights[name] ?? null };
  if (step.to) {
    const { myWorkouts, custom } = inPlans(S, name, step.to);
    return { harder: { ...S.harder, [name]: { ...old, to: step.to } }, myWorkouts, custom: custom && { ...custom, skip: custom.skip.filter((n) => n !== step.to).concat(name), reached: custom.reached.filter((n) => n !== name && n !== step.to).concat(step.to) } };
  }
  if (step.weight !== undefined) { const { reps, ...rest } = old; return { harder: { ...S.harder, [name]: { ...rest, weight: step.weight, was } }, weights: { ...S.weights, [name]: step.weight }, targets: { ...S.targets, [name]: T.countOf(S, name) } }; }
  if (step.slow) return { harder: { ...S.harder, [name]: { ...old, slow: true, was } }, targets: { ...S.targets, [name]: T.countOf(S, name) } };
  return step.reps ? { harder: { ...S.harder, [name]: { ...old, reps: step.reps, was } }, targets: { ...S.targets, [name]: step.reps } } : {};
}
const without = (object, key) => { const { [key]: gone, ...rest } = object; return rest; };
/* Takes it back: the move it stepped up to first, then the reps or weight. */
export function takeBack(S, name) {
  const { to, was, ...aims } = S.harder[name] || {};
  if (to) {
    const { myWorkouts, custom } = inPlans(S, to, name);
    return { harder: was ? { ...S.harder, [name]: { ...aims, was } } : without(S.harder, name), myWorkouts, custom: custom && { ...custom, skip: custom.skip.filter((n) => n !== name), reached: custom.reached.filter((n) => n !== to) } };
  }
  if (!was) return {};
  return { harder: without(S.harder, name), targets: was.reps ? { ...S.targets, [name]: was.reps } : without(S.targets, name), weights: was.weight === null ? without(S.weights, name) : { ...S.weights, [name]: was.weight } };
}
/* The move this one took the place of. */
export const easierOne = (S, name) => Object.keys(S.harder).find((n) => S.harder[n].to === name) || '';
/* The aim for next time never drops under what someone asked for, unless the workout felt too hard. */
export function keepHarder(S, name, next) {
  const { weight, reps } = S.harder[name] || {}, all = T.weightsFor(S, name);
  if (weight !== undefined && all.indexOf(next.weight) >= 0 && all.indexOf(next.weight) < all.indexOf(weight)) return { reps: T.countOf(S, name), weight };
  return reps ? { ...next, reps: Math.max(reps, next.reps) } : next;
}

/* Swaps a move for good, everywhere, for any other move. It never comes up by itself again until someone swaps back to it or puts it in a workout. */
export function leaveOut(S, name, to, why) {
  const swapped = inPlans(S, name, to, true), out = { ...Object.fromEntries(Object.entries(S.out).map(([n, x]) => [n, x.to === name ? { ...x, to } : x])), [name]: { why, to } };
  delete out[to];
  /* A workout that already has the new move gets a different one, or goes without. */
  const clear = (w) => {
    const at = w.moves.indexOf(name);
    if (at < 0) return w;
    const other = T.alternatives({ ...S, out }, name, w.moves).find((n) => !w.area || belongs(T.moveNamed(n), w.area));
    if (!other && w.moves.length < 2) return w;
    const moves = other ? w.moves.map((n) => n === name ? other : n) : w.moves.filter((n) => n !== name);
    return { ...w, moves, ...(w.sets && !other ? { sets: w.sets.filter((_, i) => i !== at) } : {}), ...T.combined(moves.map(T.moveNamed)) };
  };
  const myWorkouts = swapped.myWorkouts.map(clear), custom = swapped.custom && { ...swapped.custom, workouts: swapped.custom.workouts.map(clear) };
  /* Moves that had stepped up to this one go to the new one instead. */
  const harder = Object.fromEntries(Object.entries(S.harder).filter(([n, x]) => !(n === to && x.to === name)).map(([n, x]) => [n, x.to === name ? { ...x, to } : x]));
  return { out, harder, myWorkouts, custom: custom && { ...custom, skip: custom.skip.filter((n) => n !== to).concat(name), reached: custom.reached.filter((n) => n !== name && n !== to).concat(to) } };
}
export const bringBack = (S, name) => ({ out: without(S.out, name), custom: S.custom && { ...S.custom, skip: S.custom.skip.filter((n) => n !== name) } });
/* Until December 27, 2026 "Too easy" could answer with only more reps. Turns those into more resistance. */
export function repsToWeight(S) {
  const now = { ...S };
  Object.keys(S.harder).filter((n) => S.harder[n].reps && !S.harder[n].to && T.moveNamed(n)).forEach((name) => {
    const { reps, ...rest } = now.harder[name];
    now.harder = { ...now.harder, [name]: rest };
    now.targets = without(now.targets, name);
    Object.assign(now, makeHarder(now, name));
  });
  return { harder: now.harder, targets: now.targets, weights: now.weights, myWorkouts: now.myWorkouts, custom: now.custom };
}
