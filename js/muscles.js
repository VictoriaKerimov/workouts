// The muscle groups: their names, the colour family of each, and how the two body drawings are filled in.
import { BODY } from './body.js';

export const MUSCLES = {
  chest: 'Chest', deltoids: 'Shoulders', triceps: 'Triceps', biceps: 'Biceps', forearm: 'Forearms',
  'upper-back': 'Upper back', trapezius: 'Traps', 'lower-back': 'Lower back', abs: 'Abs', obliques: 'Obliques',
  gluteal: 'Glutes', quadriceps: 'Quads', hamstring: 'Hamstrings', adductors: 'Adductors', calves: 'Calves',
};
const COLORS = {
  chest: 'pink', deltoids: 'pink', triceps: 'pink',
  biceps: 'sky', forearm: 'sky', 'upper-back': 'sky', trapezius: 'sky',
  'lower-back': 'butter', abs: 'butter', obliques: 'butter',
};
/* Pushing muscles are pink, pulling sky, core butter, legs mint. */
export const muscleColor = (muscle) => COLORS[muscle] || 'mint';
/* Stretches work no muscle, so they are lilac and named after what they stretch. */
export const moveColor = (move) => move.main.length ? muscleColor(move.main[0]) : 'lilac';
export const musclesOf = (move) => move.main.length ? move.main : move.stretches;
export const muscleTags = (muscles) => muscles.map((m) => ({ t: MUSCLES[m], b: `var(--${muscleColor(m)})`, c: `var(--${muscleColor(m)}-ink)` }));

/* Front (a) and back (b) of the body. `sets` is sets per muscle; `full` is how many make a muscle fully red. */
export function bodyMap(sets, full) {
  const side = ({ outline, muscles }) => [{ d: outline, o: 0, w: 5 }].concat(muscles.map(([name, d]) => (
    { d, o: name ? Math.min(1, (sets[name] || 0) / full).toFixed(2) : 0, w: 4 })));
  return { a: side(BODY[0]), b: side(BODY[1]) };
}
export function addLoads(a, b, times = 1) {
  const sum = { ...a };
  Object.keys(b).forEach((m) => { sum[m] = (sum[m] || 0) + b[m] * times; });
  return sum;
}
