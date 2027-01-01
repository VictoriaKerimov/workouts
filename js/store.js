// Saves everything on this phone (localStorage) and makes and reads backup files.
import { ACTIVITIES } from './activities.js';
import { NEW_MOVE_NAMES, NEW_PROGRAM_NAMES, NEW_WORKOUT_NAMES } from './names.js';

const KEY = 'workouts.data';
export const VERSION = 1;

/* What a new person starts with. `out` holds moves someone doesn't like or can't get right: { why, to }. `reps` holds the reps or seconds someone picked for a move. `run` is a workout in progress, so closing the app never loses it. */
export const fresh = () => ({
  version: VERSION, ready: false, rules: 2,
  goal: 'Get stronger', level: 'Now and then', where: 'At home', days: 3, care: [], intensity: 3, difficulty: 2, light: 0, length: 0, focus: [], types: [], ask: '',
  theme: 'lavender', unit: 'lb', dumbbells: [], kettlebells: [], bands: [], bar: 0, plates: [], other: [],
  quickAdd: ['Walk', 'Run', 'Bike', 'Swim', 'Sport', 'Class'], chime: true, warm: true, warmKind: 'Moves', warmMinutes: 30, cool: true, autoplay: true, place: 'Home', rests: {}, rest: 0, weights: {}, targets: {}, reps: {}, harder: {}, out: {},
  minutes: null, program: null, custom: null, changed: {}, liked: [], myWorkouts: [], myPrograms: [], myMoves: [], sessions: [], badges: {}, perfect: [], run: null, lastBackup: '',
});
const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
/* Puts today's move names everywhere in the saved data. Where both names were in use, today's name keeps its own settings. Lists that repeat something else, like the workouts of a week, stay as they are. */
function renameMoves(x) {
  const now = (n) => Object.hasOwn(NEW_MOVE_NAMES, n) ? NEW_MOVE_NAMES[n] : n;
  if (typeof x === 'string') return now(x);
  if (Array.isArray(x)) { const list = x.map(renameMoves); return list.some((n, i) => typeof n === 'string' && n !== x[i]) ? [...new Set(list)] : list; }
  if (!isObject(x)) return x;
  const next = {};
  Object.entries(x).forEach(([key, value]) => {
    if (now(key) !== key && Object.hasOwn(x, now(key))) return;
    const v = renameMoves(value);
    /* A move swapped for what is now itself isn't swapped. */
    if (!(isObject(v) && v.to === now(key))) next[now(key)] = v;
  });
  /* A workout that had both keeps one, and its sets. */
  if (Array.isArray(x.moves) && Array.isArray(x.sets) && next.moves.length < x.moves.length) next.sets = x.sets.filter((_, i) => x.moves.findIndex((n) => now(n) === now(x.moves[i])) === i);
  return next;
}
/* Fills in anything a saved copy from an older version doesn't have, and drops values of the wrong kind. */
export function tidy(old) {
  const S = fresh(), saved = Object.keys(NEW_MOVE_NAMES).some((n) => JSON.stringify(old).includes(JSON.stringify(n))) ? renameMoves(old) : { ...old };
  /* Intensity used to be a word, and difficulty comes from the experience question it replaced. */
  if (typeof saved.intensity === 'string') saved.intensity = { Easy: 2, Medium: 3, Hard: 5 }[saved.intensity];
  if (saved.difficulty === undefined && saved.level) saved.difficulty = { 'Just starting': 2, 'Now and then': 3, 'Every week': 4, 'Most days': 5 }[saved.level];
  /* One switch used to turn the warm-up and the cool-down off together. */
  if (saved.cool === undefined && saved.warm === false) saved.cool = false;
  /* Which coaching rules the plan was made with. upgrade.js brings an older one up to date. */
  if (saved.rules === undefined) saved.rules = 1;
  Object.keys(S).forEach((key) => {
    const value = saved[key], like = S[key];
    if (value === undefined) return;
    if (like === null ? value === null || isObject(value) : Array.isArray(like) ? Array.isArray(value) : isObject(like) ? isObject(value) : typeof value === typeof like) S[key] = value;
  });
  ['intensity', 'difficulty'].forEach((key) => { S[key] = Math.min(5, Math.max(1, Math.round(S[key]) || 3)); });
  /* Names that changed in the library. Something the person made themselves keeps its name. */
  const own = (list) => list.map((x) => x.name), program = own(S.myPrograms), workout = own(S.myWorkouts);
  const nowNamed = (name) => (!workout.includes(name) && NEW_WORKOUT_NAMES[name]) || name;
  if (S.program && !program.includes(S.program.name)) S.program = { ...S.program, name: NEW_PROGRAM_NAMES[S.program.name] || S.program.name };
  S.changed = Object.fromEntries(Object.entries(S.changed).map(([date, name]) => [date, nowNamed(name)]));
  S.liked = S.liked.map(nowNamed);
  S.myPrograms = S.myPrograms.map((p) => ({ ...p, workouts: (p.workouts || []).map(nowNamed) }));
  if (S.custom && !(isObject(S.custom.program) && ['workouts', 'skip', 'reached', 'log'].every((key) => Array.isArray(S.custom[key])))) S.custom = null;
  S.myMoves = S.myMoves.filter((m) => isObject(m) && typeof m.name === 'string' && typeof m.dose === 'string' && ['gear', 'main', 'also', 'steps', 'tips', 'stretches', 'care'].every((key) => Array.isArray(m[key])) && m.gear.length && m.main.length);
  S.version = VERSION;
  return S;
}
export function load(storage = localStorage) {
  try { const text = storage.getItem(KEY); return text ? tidy(JSON.parse(text)) : fresh(); } catch { return fresh(); }
}
/* False when the phone refused, for example because it is out of space. */
export function save(S, storage = localStorage) {
  try { storage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; }
}

export const backupText = (S, today) => JSON.stringify({ app: 'workouts', saved: today, data: { ...S, run: null } });
/* The data in a backup file, or null when the file isn't one of ours. */
export function readBackup(text) {
  try {
    const file = JSON.parse(text);
    if (file.app !== 'workouts' || !isObject(file.data) || !Array.isArray(file.data.sessions) || file.data.version > VERSION) return null;
    const ok = (s) => isObject(s) && /^\d{4}-\d\d-\d\d$/.test(s.date) && (s.kind === 'Workout' || !!ACTIVITIES[s.kind]) && s.minutes >= 0 && (s.kind !== 'Workout' || Array.isArray(s.moves));
    const data = tidy(file.data);
    return { ...data, sessions: data.sessions.filter(ok) };
  } catch { return null; }
}
