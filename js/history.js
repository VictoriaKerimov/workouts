// What the saved workouts add up to: muscles, streaks, records, the chart and the badges.
// A saved workout is { id, date, at, kind, name, minutes, moves: [{ name, sets: [{ reps, weight }] }], feel, warm }.
// `warm` is { kind, minutes } when it began with cardio.
// `kind` is 'Workout', or an activity such as 'Walk' that only has a time.
import { ACTIVITIES } from './activities.js';
import { addDays, mondayOf } from './dates.js';
import { MUSCLES, addLoads } from './muscles.js';
import { dose, moveNamed, plannedFor, programNamed, weekNumber } from './training.js';

export const TYPE_COLORS = { Strength: 'sky', Calisthenics: 'pink', Cardio: 'mint', Core: 'butter', Pilates: 'lilac', Stretch: 'lilac' };

/* Sets per muscle for a list of [move name, sets]. A muscle that only helps counts half. */
export function tally(list) {
  const sum = {};
  list.forEach(([name, sets]) => {
    const move = moveNamed(name);
    if (!move) return;
    move.main.forEach((m) => { sum[m] = (sum[m] || 0) + sets; });
    move.also.forEach((m) => { sum[m] = (sum[m] || 0) + sets / 2; });
  });
  return sum;
}
export function loadOf(session) {
  const timed = ({ kind, minutes }) => Object.fromEntries(((ACTIVITIES[kind] || {}).muscles || []).map((m) => [m, minutes / 15]));
  if (session.kind !== 'Workout') return timed(session);
  const moves = tally(session.moves.map((m) => [m.name, m.sets.length]));
  return session.warm ? addLoads(moves, timed(session.warm)) : moves;
}
export const loadBetween = (sessions, from, to) => sessions.filter((s) => s.date >= from && s.date <= to).reduce((sum, s) => addLoads(sum, loadOf(s)), {});

/* The kind of training most of a workout was, for the calendar's colours. */
export function typeOf(session) {
  if (session.kind !== 'Workout') return ACTIVITIES[session.kind].type;
  const count = {};
  session.moves.forEach((m) => { const t = (moveNamed(m.name) || {}).type; if (t) count[t] = (count[t] || 0) + m.sets.length; });
  return Object.keys(count).sort((a, b) => count[b] - count[a])[0] || 'Strength';
}

/* ---------- Streaks ---------- */
/* Weeks in a row with a workout. This week only counts once it has one, but it never breaks the streak. */
export function weekStreak(sessions, today) {
  const weeks = new Set(sessions.map((s) => mondayOf(s.date)));
  let week = mondayOf(today), n = 0;
  if (!weeks.has(week)) week = addDays(week, -7);
  while (weeks.has(week)) { n++; week = addDays(week, -7); }
  return n;
}
export function longestStreak(sessions) {
  const weeks = new Set(sessions.map((s) => mondayOf(s.date)));
  return Math.max(0, ...[...weeks].map((week) => { let n = 0; for (let w = week; weeks.has(w); w = addDays(w, -7)) n++; return n; }));
}
/* A week is perfect when it had at least two planned workouts and that many days with one. */
export function isPerfectWeek(S, monday) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const planned = days.filter((d) => plannedFor(S, d)).length;
  return planned >= 2 && days.filter((d) => S.sessions.some((s) => s.date === d)).length >= planned;
}

/* How much of the program with an end is done, from 0 to 1: its workout days that have a workout. The custom plan has no end. */
export function programPart(S) {
  const program = S.program && programNamed(S, S.program.name);
  if (!program || program.ongoing) return 0;
  const days = Array.from({ length: program.weeks * 7 }, (_, i) => addDays(S.program.monday, i)).filter((d) => plannedFor(S, d));
  return days.length ? days.filter((d) => S.sessions.some((s) => s.date === d)).length / days.length : 0;
}

/* ---------- One move over time ---------- */
/* The best set of each workout that had this move: by weight when it has one, otherwise by reps or seconds. */
export function moveHistory(sessions, name) {
  const rows = sessions.filter((s) => s.kind === 'Workout').slice().sort((a, b) => a.at < b.at ? -1 : 1).flatMap((s) => {
    const sets = s.moves.filter((m) => m.name === name).flatMap((m) => m.sets);
    return sets.length ? [{ date: s.date, reps: Math.max(...sets.map((x) => x.reps)), weight: Math.max(0, ...sets.map((x) => typeof x.weight === 'number' ? x.weight : 0)) }] : [];
  });
  const weighted = rows.some((r) => r.weight);
  return { rows, unit: weighted ? 'weight' : dose(name).unit === 'seconds' ? 'seconds' : 'reps' };
}
/* Moves done most often first, without warm-ups and stretches. */
export function movesDone(sessions) {
  const count = {};
  sessions.forEach((s) => (s.moves || []).forEach((m) => { if (!m.part && moveNamed(m.name) && moveNamed(m.name).type !== 'Stretch') count[m.name] = (count[m.name] || 0) + 1; }));
  return Object.keys(count).sort((a, b) => count[b] - count[a]);
}

/* ---------- Badges ---------- */
const ICONS = {
  bolt: 'M13 2L5 13.5h6L10 22l9-12.5h-6.5z', flame: 'M12 3c1 4 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2.5 1.5-3.5 2-5.5 1.5.8 2 2 2 3C12 9.5 12.5 6 12 3z',
  up: 'M12 20V5M5.5 11.5L12 5l6.5 6.5', check: 'M5 12.5l4.5 4.5L19 7.5', body: 'M12 3a2.2 2.2 0 1 0 .1 0M5 10h14M12 9.5v5M12 14.5l-3.5 7M12 14.5l3.5 7',
  flag: 'M6 22V3.5M6 4.5h12l-3 4 3 4H6', pen: 'M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z',
  sun: 'M12 8a4 4 0 1 0 .1 0M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  clock: 'M12 3a9 9 0 1 0 .1 0M12 7.5V12l3.5 2', weight: ACTIVITIES.Strength.icon, plank: 'M3 17h18M5 13.5l11-3.5M18.5 7.5a1.8 1.8 0 1 0 .1 0M16 10v7',
  hang: 'M3 4h18M8 4v5M16 4v5M8 9c0 3 8 3 8 0M12 11.5V17M12 17l-2.5 4.5M12 17l2.5 4.5',
};
/* Every badge: [title, how to earn it, colour, shape, icon or number, how much is needed, unit], in four groups. */
const BADGES = {
  Workouts: [
    ['First workout', 'Finish one workout', 'mint', 'rose', '1', 1], ['High five', 'Finish 5 workouts', 'sky', 'hex', '5', 5], ['Double digits', 'Finish 10 workouts', 'pink', 'star', '10', 10],
    ['Quarter century', 'Finish 25 workouts', 'butter', 'shield', '25', 25], ['Fifty strong', 'Finish 50 workouts', 'lilac', 'oct', '50', 50], ['The hundred', 'Finish 100 workouts', 'mint', 'star', '100', 100],
  ],
  Streaks: [
    ['On a roll', 'Work out 2 weeks in a row', 'pink', 'round', 'flame', 2, 'weeks'], ['Perfect week', 'Do every planned workout in a week', 'pink', 'shield', 'check', 1],
    ['Full month', 'Work out 4 weeks in a row', 'pink', 'hex', 'flame', 4, 'weeks'], ['Unstoppable', 'Work out 12 weeks in a row', 'pink', 'star', 'bolt', 12, 'weeks'],
  ],
  Strength: [
    ['New best', 'Beat your own record on any move', 'pink', 'star', 'up', 1], ['Weight up', 'Move up to a heavier weight', 'sky', 'oct', 'weight', 1], ['First push-up', 'Do one full push-up', 'butter', 'hex', 'plank', 1],
    ['One-minute plank', 'Hold a plank for 60 seconds', 'mint', 'round', 'clock', 60, 'sec'], ['First pull-up', 'Do one full pull-up', 'lilac', 'shield', 'hang', 1],
  ],
  Explorer: [
    ['My own way', 'Make your own workout', 'lilac', 'rose', 'pen', 1], ['Head to toe', 'Work every muscle group in one week', 'sky', 'round', 'body', Object.keys(MUSCLES).length], ['Finisher', 'Complete a whole program', 'mint', 'shield', 'flag', 0, 'weeks'],
    ['Early bird', 'Work out before 8 AM', 'butter', 'star', 'sun', 1], ['Full hour', 'Do a workout of 60 minutes or more', 'pink', 'oct', 'clock', 1],
  ],
};
/* How far along each badge is, from the saved workouts. */
function badgeCounts(S) {
  const all = S.sessions, histories = movesDone(all).map((name) => moveHistory(all, name)), most = (name) => Math.max(0, ...moveHistory(all, name).rows.map((r) => r.reps));
  const weeks = [...new Set(all.map((s) => mondayOf(s.date)))], streak = longestStreak(all), program = S.program && programNamed(S, S.program.name);
  const better = (rows, key) => rows.some((r, i) => i && r[key] > Math.max(...rows.slice(0, i).map((x) => x[key])) && rows[0][key] > 0);
  return {
    workouts: all.length, streak, weeksNeeded: program ? program.weeks : 1,
    'Perfect week': S.perfect.length,
    'New best': histories.some((h) => better(h.rows, h.unit === 'weight' ? 'weight' : 'reps')) ? 1 : 0,
    'Weight up': histories.some((h) => better(h.rows, 'weight')) ? 1 : 0,
    'First push-up': most('Push-up') ? 1 : 0, 'First pull-up': most('Pull-up') ? 1 : 0, 'One-minute plank': most('Plank'),
    'My own way': S.myWorkouts.length ? 1 : 0,
    'Head to toe': Math.max(0, ...weeks.map((w) => Object.values(loadBetween(all, w, addDays(w, 6))).filter((sets) => sets >= 1).length)),
    Finisher: program && !program.ongoing ? weeks.filter((w) => weekNumber(S, w) >= 1 && weekNumber(S, w) <= program.weeks).length : 0,
    'Early bird': all.some((s) => s.kind === 'Workout' && new Date(s.at).getHours() < 8) ? 1 : 0,
    'Full hour': all.some((s) => s.minutes >= 60) ? 1 : 0,
  };
}
/* An earned badge is kept in S.badges with its date, so deleting a workout or changing program never takes it away. */
export function badgeGroups(S) {
  const counts = badgeCounts(S);
  return Object.entries(BADGES).map(([group, rows]) => ({
    group,
    badges: rows.map(([title, text, color, shape, icon, amount, unit]) => {
      const need = amount || counts.weeksNeeded, have = group === 'Workouts' ? counts.workouts : counts[title] ?? counts.streak, earned = !!S.badges[title] || have >= need;
      return { title, text, color, shape: SHAPES[shape], icon: ICONS[icon] || '', number: ICONS[icon] ? '' : icon, earned, date: S.badges[title] || '', part: Math.round(Math.min(1, have / need) * 100),
        progress: earned ? 'Earned' : need === 1 ? 'Not yet' : `${have} of ${need}${unit ? ` ${unit}` : ''}` };
    }),
  }));
}
export const newBadges = (S) => badgeGroups(S).flatMap((g) => g.badges).filter((b) => b.earned && !S.badges[b.title]);

function polygon(points, radius) {
  const corner = (_, i) => { const a = i / points * 2 * Math.PI - Math.PI / 2, r = radius(i); return `${(40 + Math.cos(a) * r).toFixed(1)} ${(38 + Math.sin(a) * r).toFixed(1)}`; };
  return `M${Array.from({ length: points }, corner).join('L')}Z`;
}
const SHAPES = {
  rose: polygon(32, (i) => i % 2 ? 31 : 35), hex: polygon(6, () => 36), star: polygon(16, (i) => i % 2 ? 28 : 37), oct: polygon(8, () => 35),
  shield: 'M40 3C49 9 59 11 70 11V38C70 55 57 67 40 74C23 67 10 55 10 38V11C21 11 31 9 40 3Z', round: 'M40 4A34 34 0 1 1 39.9 4Z',
};
