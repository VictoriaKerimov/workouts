// Saves everything on this phone (localStorage) and makes and reads backup files.
import { ACTIVITIES } from './activities.js';

const KEY = 'workouts.data';
export const VERSION = 1;

/* What a new person starts with. `run` is a workout in progress, so closing the app never loses it. */
export const fresh = () => ({
  version: VERSION, ready: false,
  goal: 'Get stronger', level: 'Just starting', where: 'At home', days: 3, care: [],
  theme: 'lavender', unit: 'lb', dumbbells: [], kettlebells: [], bands: [], bar: 0, plates: [], other: [],
  quickAdd: ['Walk', 'Run', 'Bike', 'Swim', 'Sport', 'Class'], chime: true, warm: true, autoplay: true, place: 'Home', rests: {}, weights: {}, targets: {},
  minutes: null, program: null, changed: {}, liked: [], myWorkouts: [], myPrograms: [], sessions: [], badges: {}, perfect: [], run: null, lastBackup: '',
});
/* Library names that changed, so a plan that uses the old one carries on. */
const NEW_NAMES = { 'Biceps and Full Body': 'Full Body Hour', 'Biceps and legs': 'Full body hour', 'Biceps and push-ups': 'Full body hour 2', 'Light biceps and cardio': 'Light full body hour' };
const newName = (name) => NEW_NAMES[name] || name;
const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
/* Fills in anything a saved copy from an older version doesn't have, and drops values of the wrong kind. */
export function tidy(saved) {
  const S = fresh();
  Object.keys(S).forEach((key) => {
    const value = saved[key], like = S[key];
    if (value === undefined) return;
    if (like === null ? value === null || isObject(value) : Array.isArray(like) ? Array.isArray(value) : isObject(like) ? isObject(value) : typeof value === typeof like) S[key] = value;
  });
  if (S.program) S.program = { ...S.program, name: newName(S.program.name) };
  S.changed = Object.fromEntries(Object.entries(S.changed).map(([date, name]) => [date, newName(name)]));
  S.liked = S.liked.map(newName);
  S.myPrograms = S.myPrograms.map((p) => ({ ...p, workouts: (p.workouts || []).map(newName) }));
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
    return { ...tidy(file.data), sessions: file.data.sessions.filter(ok) };
  } catch { return null; }
}
