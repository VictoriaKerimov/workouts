// How the search boxes match words: any order, with or without hyphens and plurals, everyday names for muscles and moves, and small typos.

/* What people call things, in the words the app uses. Any one of the choices is enough. */
const SAME = {
  situp: ['crunch', 'rollup'], burpee: ['squat thrust'], rdl: ['romanian'], ohp: ['overhead press', 'shoulder press'], skullcrusher: ['triceps extension'], chinup: ['pullup'], pressup: ['pushup'],
  butt: ['glute', 'butt'], bum: ['glute'], booty: ['glute'], ass: ['glute'], tummy: ['ab'], stomach: ['ab'], belly: ['ab'], abdominal: ['ab'], thigh: ['quad', 'hamstring', 'adductor'], pec: ['chest', 'pec'], delt: ['shoulder'], lat: ['upper back', 'lat'], tri: ['tricep'], bi: ['bicep'],
  db: ['dumbbell'], kb: ['kettlebell'], bb: ['barbell'], weight: ['dumbbell', 'kettlebell', 'barbell'], equipment: ['gear', 'equipment'], beginner: ['easy', 'beginner'], advanced: ['hard', 'advanced'], intermediate: ['medium'], stretching: ['stretch'], hiit: ['hiit', 'high intensity', 'cardio'], minute: ['min'], hr: ['hour'],
};
const SKIP = ['a', 'an', 'the', 'for', 'with', 'and', 'of', 'to', 'my', 'exercise', 'workout', 'move', 'program', 'day'];
const single = (w) => /^(ab|up|bi|tri|db|kb)s$/.test(w) ? w.slice(0, -1) : /(ch|sh|ss|x)es$/.test(w) ? w.slice(0, -2) : w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w;
const wordsOf = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').split(/[^a-z0-9]+/).filter(Boolean).map(single);
/* Words, and a short one joined to the word before it, so "pushup" finds "push-up". */
const withPairs = (words) => words.concat(words.slice(1).map((w, i) => w.length < 4 ? words[i] + w : '').filter(Boolean));

/* One letter wrong, missing, extra or swapped with the next. */
function nearly(a, b) {
  if (Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (x, n) => x.slice(i + n);
  return rest(a, 1) === rest(b, 1) || rest(a, 1) === rest(b, 0) || rest(a, 0) === rest(b, 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(a, 2) === rest(b, 2));
}
/* Short words have to be whole, so "ab" isn't "about". A word still being typed counts from three letters. */
const starts = (word, w) => word === w || (w.length > 2 && word.startsWith(w));
function has(there, w, loose) {
  if (there.some((x) => starts(x, w))) return true;
  return loose && w.length > 3 && there.some((x) => nearly(w, x) || (x.length > w.length && nearly(w, x.slice(0, w.length))));
}
/* Makes a test for some typed words: 2 when they are all in the name, 1 when they are in the rest, 0 when they aren't there. */
export function searchFor(typed, loose = false) {
  const all = wordsOf(typed), some = all.filter((w) => !SKIP.includes(w)), asked = some.length ? some : all, whole = asked.join('');
  const every = (there, list) => list.every((w) => has(there, w, loose) || (SAME[w] || []).some((x) => wordsOf(x).every((y) => has(there, y, false))));
  const inside = (there) => every(there, asked) || (asked.length > 1 && (has(there, whole, loose) || (!!SAME[whole] && every(there, [whole]))));
  return (name, text) => !all.length || inside(withPairs(wordsOf(name))) ? 2 : inside(withPairs(wordsOf(`${name} ${text}`))) ? 1 : 0;
}
