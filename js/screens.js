// The values each screen shows. S is the saved data, U is what is open right now, and `act` holds everything a tap can do (app.js).
// Names here match the ones used in index.html.
import { DAY_AREAS, FOCUS, TYPES, areaName, betterDays, changeDays, dayFor, isStale } from './custom.js';
import { dayNames, lightLines, readWishes, wishLines } from './wishes.js';
import { MOVES, WORKOUTS } from './data.js';
import { THEMES } from './themes.js';
import { frame } from './figure.js';
import { ACTIVITIES, WARM_UPS, readHealth } from './activities.js';
import { DAYS, FULL_DAYS, MONTHS, addDays, clockText, dayKey, longDate, minutesText, mondayOf, shortDate, toDate, weekday } from './dates.js';
import { MUSCLES, bodyMap, moveColor, muscleTags, musclesOf } from './muscles.js';
import { TYPE_COLORS, badgeGroups, loadBetween, loadOf, moveHistory, movesDone, programPart, tally, typeOf, weekStreak } from './history.js';
import * as T from './training.js';
import { easierOne } from './harder.js';

const BRAND = 'var(--brand)', ON_BRAND = 'var(--on-brand)', INK = 'var(--ink)', INK2 = 'var(--ink2)';
const tint = (c) => `var(--${c})`, dark = (c) => `var(--${c}-ink)`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const turned = (open) => open ? 'rotate(-90deg)' : 'rotate(90deg)';

/* ---------- Pieces many screens share ---------- */
const chips = (list, isOn, pick, off = 'var(--fill)') => list.map((t) => {
  const on = isOn(t);
  return { t, on, b: on ? BRAND : off, c: on ? ON_BRAND : INK, pick: () => pick(t) };
});
const segments = (list, value, pick) => list.map((t) => {
  const on = t === value;
  return { t, on, b: on ? 'var(--seg-on)' : 'transparent', c: on ? INK : INK2, c2: on ? 'var(--sky)' : 'var(--sky-ink)', pick: () => pick(t) };
});
const LEVEL_COLORS = { Easy: 'mint', Medium: 'butter', Hard: 'pink' };
const level = (lv) => ({ lv, l2: lv === 'Easy' ? 0.25 : 1, l3: lv === 'Hard' ? 1 : 0.25, lc: dark(LEVEL_COLORS[lv]) });
const toggle = (o, name, on) => { o[`${name}On`] = on; o[`${name}Side`] = on ? 'flex-end' : 'flex-start'; o[`${name}Bg`] = on ? 'var(--brand-line)' : 'var(--knob)'; };
const place = (n, low, high) => `${((n - low) / (high - low) * 100).toFixed(2)}%`;
const minuteTicks = (now, color, from = 5) => Array.from({ length: (120 - from) / 5 + 1 }, (_, i) => {
  const n = from + i * 5, big = n % 30 === 0 || n === from;
  return { x: place(n, from, 120), h: big ? '20px' : '11px', c: n <= now ? 'var(--brand-line)' : `color-mix(in srgb, ${color} 35%, transparent)`, l: big ? String(n) : '' };
});
/* A ruler with two handles. Moving one handle past the other takes it along. */
const RULERS = { weeks: ['Weeks', 'week', 1], days: ['Days a week', 'day', 1], length: ['Workout length', 'min', 30] };
function rangeText(key, [low, high]) {
  if (key !== 'length') return low === high ? plural(low, RULERS[key][1]) : `${low} to ${high} ${RULERS[key][1]}s`;
  return low === high ? minutesText(low) : high < 60 ? `${low} to ${high} min` : `${minutesText(low)} to ${minutesText(high)}`;
}
function ruler(key, [low, high], set) {
  const { min, max, step } = T.SLIDERS[key], [title, , every] = RULERS[key], near = (n) => Math.abs(n - low) < Math.abs(n - high) || (low === high && n < low);
  return { title, min, max, step, low: String(low), high: String(high), x: place(low, min, max), x2: place(high, min, max), w: `${(high - low) / (max - min) * 100}%`,
    value: T.wholeRange(key, [low, high]) ? 'Any' : rangeText(key, [low, high]), lowName: `${title}, from`, highName: `${title}, to`,
    ticks: Array.from({ length: (max - min) / step + 1 }, (_, i) => { const n = min + i * step, big = n === min || n % every === 0; return { x: place(n, min, max), h: big ? '20px' : '11px', c: n >= low && n <= high ? 'var(--brand-line)' : 'var(--knob)', l: big ? String(n) : '' }; }),
    setLow: (e) => { const n = +e.target.value; set([n, Math.max(n, high)]); }, setHigh: (e) => { const n = +e.target.value; set([Math.min(n, low), n]); },
    /* A tap on the ruler moves the nearest handle there. */
    tap: (e) => { if (e.target !== e.currentTarget) return; const box = e.currentTarget.getBoundingClientRect(), part = Math.min(1, Math.max(0, (e.clientX - box.left - 22) / (box.width - 44))), n = min + Math.round(part * (max - min) / step) * step; set(near(n) ? [n, high] : [low, n]); } };
}
/* What a filter button does: turns one choice on or off. */
const flipIn = (F, set) => (key) => (t) => set({ ...F, onlyMine: key === 'gear' ? false : F.onlyMine, [key]: F[key].includes(t) ? F[key].filter((x) => x !== t) : F[key].concat(t) });
function moveFilters(o, F, flip) {
  const row = (key, list) => chips(list, (t) => F[key].includes(t), flip(key));
  o.fMu = row('muscles', ['Full body', ...Object.values(MUSCLES)]); o.fLv = row('level', T.LEVELS); o.fSt = row('type', ['Calisthenics', 'Strength', 'Cardio', 'Pilates', 'Core', 'Stretch']);
  o.fG = row('gear', ['No gear', 'Gym', 'Dumbbells', 'Kettlebell', 'Barbell', 'Band', 'Bench', 'Pull-up bar', 'Machine']);
}
/* Its label, colour and text colour. */
const filterButton = (n) => [n ? `Filter (${n})` : 'Filter', n ? BRAND : 'var(--soft)', n ? ON_BRAND : 'var(--brand-ink)'];
const FULL_BODY = [{ t: 'Full body', b: 'var(--lilac)', c: 'var(--lilac-ink)' }];
const still = {};
const picture = (move) => (still[move.name] ||= frame(move));
const muscleText = (tags) => tags.map((x, i) => i ? x.t.toLowerCase() : x.t).join(', ');
/* "3 sets, 10 reps", with the reps someone went up to when 10 were too easy. */
/* "8", or "8 to 12" when sets differ. */
const span = (list, text = String) => { const low = Math.min(...list), high = Math.max(...list); return low === high ? text(low) : `${text(low)} to ${text(high)}`; };
const repsOf = (S, name, sets, aims = []) => Array.from({ length: sets }, (_, k) => (aims[k] || {}).reps || T.repsNow(S, name));
const restsOf = (S, name, sets, aims = []) => Array.from({ length: sets }, (_, k) => (aims[k] || {}).rest || T.restFor(S, name));
const setsText = (S, name, sets, aims) => `${plural(sets, 'set')}, ${span(repsOf(S, name, sets, aims))} ${T.dose(name).unit}${(S.harder[name] || {}).slow ? ', slow' : ''}`;
/* `among` is every move of the workout it is in. */
const moveRow = (S, name, sets, act, among = [], aims = []) => {
  const m = T.moveNamed(name);
  return { n: name, d: setsText(S, name, sets, aims), fig: picture(m), bg: tint(moveColor(m)), mus: muscleText(muscleTags(musclesOf(m))), info: `${m.level} · ${T.shortGear(m.gear)}`, open: () => act.go('detail', { move: name, among }), swap: () => act.openSwap(name, among) };
};
const medal = (b) => ({
  t: b.title, d: b.text, p: b.progress, pc: b.part, sh: b.shape, g: b.icon, num: b.number, hasG: !!b.icon, hasN: !b.icon, fs: b.number.length > 2 ? 19 : 25, locked: !b.earned,
  rim: b.earned ? '#efb02e' : 'var(--knob)', rim2: b.earned ? '#c98a12' : 'var(--hair)', inn: b.earned ? tint(b.color) : 'var(--fill)',
  gc: b.earned ? dark(b.color) : INK2, rb: b.earned ? dark(b.color) : 'var(--knob)', tc: b.earned ? INK : INK2,
});
function programCard(S, p, act) {
  const first = T.moveNamed(T.workoutNamed(S, p.workouts[0]).moves[0]), [low, high] = T.programMinutes(S, p);
  return { n: p.name, b: p.about, st: (p.styles || []).map((x, i) => i ? x.toLowerCase() : x).join(', '), bg: tint(p.color), ink: dark(p.color), wk: p.weeks, wkL: p.weeks === 1 ? 'week' : 'weeks', dy: p.days, sub: `${p.ongoing ? 'Ongoing' : plural(p.weeks, 'week')}, ${plural(p.days, 'day')} a week`, gt: T.shortGear(p.gear), time: low === high ? minutesText(high) : high < 60 ? `${low} to ${high} min` : `${minutesText(low)} to ${minutesText(high)}`, ...level(p.level),
    fig: frame(first, 0.48, p.color), open: () => act.go('prog', { program: p.name, week: 0, ahead: 0 }) };
}
const programOver = (S, today) => { const p = S.program && T.programNamed(S, S.program.name); return !!p && T.weekNumber(S, today) > T.lastWeek(p); };

/* The card on Plan about the program that is on. */
function myProgram(o, S, act, today) {
  const p = S.program && T.programNamed(S, S.program.name);
  o.hasProg = !!p; o.noProg = !p;
  o.toProgs = () => act.go('lib', { tab: 'Programs' });
  if (!p) return;
  const week = T.weekNumber(S, today), over = week > T.lastWeek(p);
  o.my = { ...programCard(S, p, act), at: over ? 'Finished' : week ? p.ongoing ? `${p.days} days a week` : `Week ${week} of ${p.weeks}` : `Starts ${longDate(S.program.monday)}`, pc: `${Math.round(programPart(S) * 100)}%`, bar: !p.ongoing, custom: !!p.custom };
}

/* What Home offers today: the planned workout, or an extra one on a rest day or once the plan is done. */
export function todayPlan(S, today) {
  const planned = T.plannedFor(S, today), done = S.sessions.some((s) => s.date === today && s.kind === 'Workout');
  const name = done ? '' : planned, w = name ? T.workoutNamed(S, name) : null, best = w ? w.minutes : T.lengthOf(S);
  const minutes = S.minutes && S.minutes.date === today ? S.minutes.n : best;
  /* The custom plan's rules also fill an extra workout, and a custom day that has more or less time or another place than planned. */
  const asPlanned = !!w && minutes === w.minutes && T.fitMoves(S, w.moves, S.place).length === w.moves.length;
  return { name: name || 'Full body', planned: !!name, done, label: name ? 'Today’s workout' : 'Extra workout', best, minutes, items: T.withAims(w, !w || (w.custom && !asPlanned) ? dayFor(S, w, minutes) : T.buildWorkout(S, name, minutes)) };
}
/* "Push tomorrow", for the next day with a workout. */
function nextUp(S, today) {
  const day = Array.from({ length: 14 }, (_, i) => addDays(today, i + 1)).find((d) => T.plannedFor(S, d));
  return day ? `Next: ${T.plannedFor(S, day)}, ${day === addDays(today, 1) ? 'tomorrow' : FULL_DAYS[weekday(day)]}` : '';
}

/* "30 min walk" */
const warmText = (S) => `${minutesText(S.warmMinutes)} ${WARM_UPS[S.warmKind].text}`;

/* How long a workout takes with the warm-up. */
const wholeTime = (S, items, minutes) => minutesText(minutes + T.warmUpMinutes(S, items, minutes));
/* The lengths to choose from on Home. The planned one, and the one picked now, take the place of the nearest. */
export function timeChoices(...minutes) {
  const list = [15, 30, 45, 60, 90, 120], own = [];
  minutes.forEach((n) => {
    if (list.includes(n)) { own.push(n); return; }
    const near = list.filter((x) => !own.includes(x)).sort((a, b) => Math.abs(a - n) - Math.abs(b - n))[0];
    list[list.indexOf(near)] = n; own.push(n);
  });
  return list.sort((a, b) => a - b);
}
/* "every Tuesday and Sunday" */
const everyDay = (on) => `every ${on.map((d) => FULL_DAYS[d]).join(', ').replace(/, ([^,]*)$/, ' and $1')}`;
const customOn = (S) => !!S.custom && !!S.program && S.program.name === S.custom.program.name;

/* A word for a calendar day: the part of the body a workout is for, or the kind of training. */
export function shortName(w) {
  if (w.short || w.mine) return w.short || w.name;
  const part = w.name.match(/\b(push|pull|quads|glutes|upper|lower|legs|arms|core)\b/i);
  return part ? part[0][0].toUpperCase() + part[0].slice(1).toLowerCase() : T.isFullBody(w) ? 'Full' : w.type;
}
/* The Plan tab: a month of workouts, and what is on the day that was tapped. A day in the past only shows what was done. */
function planMonth(o, S, U, act, today) {
  const now = toDate(today), at = (n) => dayKey(new Date(now.getFullYear(), now.getMonth() + n, 1, 12)), away = (date) => { const d = toDate(date); return (d.getFullYear() - now.getFullYear()) * 12 + d.getMonth() - now.getMonth(); };
  const p = S.program && T.programNamed(S, S.program.name), end = !p ? today : p.ongoing ? at(5) : addDays(S.program.monday, p.weeks * 7 - 1);
  const least = away(S.sessions.reduce((min, s) => s.date < min ? s.date : min, today)), most = away(Object.keys(S.changed).filter((d) => S.changed[d]).reduce((max, d) => d > max ? d : max, end > today ? end : today));
  const month = Math.min(most, Math.max(least, U.planMonth)), first = at(month), shown = toDate(first), count = new Date(shown.getFullYear(), shown.getMonth() + 1, 0).getDate();
  const inMonth = (d) => !!d && d.slice(0, 7) === first.slice(0, 7), picked = inMonth(U.planDay) ? U.planDay : month ? '' : today;
  const on = (d) => { const done = S.sessions.filter((s) => s.date === d), w = !done.length && d >= today && T.workoutNamed(S, T.plannedFor(S, d)); return { done, w: w || null }; };
  o.pmT = MONTHS[shown.getMonth()] + (shown.getFullYear() === now.getFullYear() ? '' : ` ${shown.getFullYear()}`); o.pmHead = DAYS.map((d) => ({ d }));
  const go = (n) => () => { if (month + n >= least && month + n <= most) act.show({ planMonth: month + n, planDay: '' }); };
  o.pmPrev = go(-1); o.pmNext = go(1); o.pmPrevO = month > least ? '1' : '.35'; o.pmNextO = month < most ? '1' : '.35';
  o.pm = Array.from({ length: weekday(first) }, () => ({ blank: true })).concat(Array.from({ length: count }, (_, i) => {
    const d = addDays(first, i), { done, w } = on(d), color = done.length ? TYPE_COLORS[typeOf(done[done.length - 1])] || 'sky' : w && w.color, what = done.length ? `${[...new Set(done.map((s) => s.name))].join(', ')}, done` : w ? w.name : d < today ? 'nothing logged' : 'rest';
    return { day: true, n: String(i + 1), t: w ? shortName(w) : '', ok: done.length > 0, on: d === picked, b: color ? tint(color) : 'transparent', c: color ? dark(color) : INK2, l: `${longDate(d)}, ${what}`,
      ring: d === picked ? 'inset 0 0 0 2.5px var(--brand-line)' : 'none', dot: d === today, plain: d !== today, pick: () => act.show({ planDay: d }) };
  }));
  o.hasPd = !!picked; o.editPlan = () => act.editPlanWorkouts(T.plannedFor(S, picked || today));
  if (!picked) return;
  o.pdEditGo = () => customOn(S) || T.plannedFor(S, picked) ? act.openDayMenu(picked) : act.pickDate(picked);
  const { done, w } = on(picked), isToday = picked === today; o.pdBtns = !done.length && picked >= today; o.pdEditT = w ? 'Change day' : 'Add a workout'; o.pdOwn = !!w && (!!w.mine || !!w.custom);
  o.pdT = isToday ? 'Today' : longDate(picked);
  o.pdDone = done.map((s) => ({ t: s.name, s: minutesText(s.minutes), open: () => act.show({ day: picked }) })); o.pdAny = done.length > 0 || !!w; o.pdNone = !o.pdAny; o.pdRest = picked < today ? 'Nothing logged' : 'Rest';
  o.pdW = !!w; o.pdGo = isToday && !!w; o.pdStartT = S.run ? 'Continue workout' : 'Start workout'; o.pdStart = S.run ? () => act.go('play') : act.startToday;
  const plan = isToday && w ? todayPlan(S, today) : null;
  if (w) o.pd = { t: w.name, s: `${plan ? wholeTime(S, plan.items, plan.minutes) : wholeTime(S, act.itemsOf(w), w.minutes)}, ${w.level.toLowerCase()}`, fig: picture(T.moveNamed(w.moves[0])), bg: tint(moveColor(T.moveNamed(w.moves[0]))), open: () => act.go('wdetail', { workout: w.name }), edit: () => act.editWorkout(w) };
}

/* ---------- One function per screen ---------- */
const SCREENS = {
  welcome(o) {
    o.hero = [['Kettlebell swing', 'pink', 0.3], ['Reverse lunge', 'butter', 0.48], ['Push-up', 'mint', 0.48], ['Pull-up', 'sky', 0.48]].map(([n, c, f]) => ({ fig: frame(T.moveNamed(n), f, c), bg: tint(c) }));
  },

  quiz(o, S, U, act) {
    const list = questions(S, U, act).filter((q) => U.more || !q.extra), i = Math.min(U.question, list.length - 1), q = list[i], ink = dark(q.color), bg = tint(q.color), last = i === list.length - 1;
    o.q = { t: q.title, bg, ink, pct: `${(i + 1) / list.length * 100}%`, pos: `${i + 1} of ${list.length}`, cols: q.many ? 'repeat(2,minmax(0,1fr))' : 'minmax(0,1fr)', next: last ? 'See my plan' : 'Next', more: last && !U.more, sub: q.sub, isLen: !!q.length, len: q.length, groups: q.groups, isAsk: !!q.typed, ask: q.typed,
      opts: (q.options || []).map((x) => ({ t: q.key === 'days' ? `${x.t} days` : x.t, on: x.on, pick: x.pick, b: x.on ? ink : 'var(--tint-plus)', c: x.on ? bg : INK })) };
    o.qNext = () => q.missing && q.missing() ? act.say(q.missing()) : last ? act.finishSetup() : act.ask(i + 1);
    /* The rest of the questions are there for who wants them. All of them are in My plan too. */
    o.qMore = () => { act.show({ more: true }); act.ask(i + 1); };
    o.qBack = () => i ? act.ask(i - 1) : act.back();
  },
  me(o, S, U, act) {
    const gearT = T.gearText(T.ownGear(S, 'Home').slice(1)) || 'None', list = (key, none) => S[key].length ? S[key].map((x, i) => i ? x.toLowerCase() : x).join(', ') : none;
    const w = readWishes(S.ask), typed = lightLines({ ...w, hard: [], lightMinutes: 0 }), now = { goal: ['Goal', S.goal], where: ['Place', S.where], gear: ['Equipment', gearT], days: ['Days a week', String(S.days)], length: ['Workout length'], intensity: ['Intensity'], difficulty: ['Difficulty'], light: ['Light days', w.light.length ? dayNames(w.light) : typed.length ? typed[0] : ''], focus: ['Focus', list('focus', 'All equally')], types: ['Training', list('types', 'A mix')], care: ['Go easy on', list('care', 'Nothing')], ask: ['Requests', S.ask.trim() || 'None'] };
    o.me = questions(S, U, act).map((q) => { const on = U.answer === q.key, [t, v] = now[q.key]; return { t, v: v || q.length.t, on, turn: turned(on), tap: () => q.key === 'gear' ? act.go('gear') : act.show({ answer: on ? '' : q.key }), sub: q.sub, opts: q.options, hasOpts: !!q.options, isLen: !!q.length, len: q.length, isAsk: !!q.typed, ask: q.typed }; });
    o.meBtn = !S.custom ? 'Make my custom plan' : isStale(S) ? 'Update my plan' : 'See my plan'; o.meGo = () => isStale(S) ? act.customPlan() : act.seeCustom();
  },

  home(o, S, U, act, today) {
    const plan = todayPlan(S, today), names = plan.items.map((x) => x.name), sets = plan.items[0].sets;
    const over = plan.done || (!plan.planned && !!S.program); o.noProg = !S.program; o.toProgs = () => act.go('lib', { tab: 'Programs' });
    o.resting = over && !U.extra && !S.run; o.training = !o.resting; o.extra = () => act.show({ extra: true });
    o.restN = plan.done ? 'Done today' : 'Rest day'; o.restS = nextUp(S, today);
    o.startT = S.run ? 'Continue workout' : 'Start workout'; if (S.run) o.startToday = () => act.go('play');
    o.dateT = longDate(today);
    o.todayL = plan.label; o.todayN = plan.name;
    o.todayF = plan.name.length <= 10 ? '38px' : plan.name.length <= 16 ? '31px' : '26px';
    o.homeSum = `${plural(names.length, 'exercise')}, ${plan.items.every((x) => x.sets === sets) ? `${plural(sets, 'set')} each` : plural(plan.items.reduce((n, x) => n + x.sets, 0), 'set')}`;
    const warm = T.warmUpMinutes(S, plan.items, plan.minutes);
    if (warm && !T.cardioFirst(S)) o.warmT = `${warm} min, easy`;
    o.dayEdit = !!S.program && !plan.done && !S.run; o.dayEditGo = () => act.openDayMenu(today);
    const own = plan.planned && T.workoutNamed(S, plan.name); o.homeEdit = !!own && (own.mine || own.custom) && !S.run; o.homeEditGo = () => act.editWorkout(own);
    o.homeRows = plan.items.map((x) => moveRow(S, x.name, x.sets, act, names, x.aims));
    o.hmap = bodyMap(tally(names.map((n) => [n, 2])), 4);
    o.tmT = minutesText(plan.minutes + warm);
    o.times = timeChoices(plan.best, plan.minutes).map((n) => { const on = n === plan.minutes; return { t: String(n), l: minutesText(n), on, pick: () => act.save({ minutes: { date: today, n } }) }; });
    o.places = ['Home', 'Gym'].map((t) => { const on = t === S.place; return { t, on, pick: () => act.save({ place: t }) }; });
    const monday = mondayOf(today), days = DAYS.map((_, i) => addDays(monday, i)), trained = days.filter((d) => S.sessions.some((s) => s.date === d));
    const planned = days.filter((d) => T.plannedFor(S, d));
    o.weekDone = planned.length >= trained.length && planned.length ? `${trained.length} of ${planned.length} done` : trained.length ? `${plural(trained.length, 'day')} done` : '';
    o.strip = days.map((d, i) => {
      const done = trained.includes(d), workout = T.workoutNamed(S, T.plannedFor(S, d)), now = d === today;
      return { l: DAYS[i][0], w: now ? 800 : 600, lc: now ? INK : INK2, done, b: done ? dark('mint') : workout && d >= today ? tint(workout.color) : 'var(--fill)', c: tint('mint'), ring: now ? 'inset 0 0 0 2.5px var(--brand-line)' : workout && d > today && !done ? `inset 0 0 0 2px color-mix(in srgb, ${dark(workout.color)} 45%, transparent)` : 'none' };
    });
  },

  plan(o, S, U, act, today) {
    myProgram(o, S, act, today);
    const p = S.program && T.programNamed(S, S.program.name);
    const better = betterDays(S, today); o.offer = better > 0; o.offCustom = !S.custom || !p || !p.custom; o.customBtn = S.custom ? 'See my custom plan' : 'Make a custom plan'; o.toMe = () => S.custom ? act.seeCustom() : act.go('me');
    o.offerT = `You’ve been training ${plural(better, 'day')} a week. Change your plan to match?`; o.offerYes = `Change to ${plural(better, 'day')}`; o.offerGo = () => act.fitDays(better); o.offerNo = () => act.fitDays(0);
    planMonth(o, S, U, act, today);
  },

  lib(o, S, U, act) {
    const F = U.filters, tab = U.tab, find = (list) => T.search(S, list, F, U.words);
    const on = (key) => (t) => F[key].includes(t);
    const slide = (key) => (range) => act.show({ filters: { ...F, [key]: range } });
    const flip = flipIn(F, (filters) => act.show({ filters }));
    o.libTabs = segments(['Exercises', 'Workouts', 'Programs'], tab, (t) => act.show({ tab: t, words: '' }));
    o.tabMoves = tab === 'Exercises'; o.tabWorks = tab === 'Workouts'; o.tabProgs = tab === 'Programs'; o.notProgs = !o.tabProgs; o.hasOwn = !o.tabMoves;
    o.ph = o.tabMoves ? 'Exercise or muscle' : `Search ${tab.toLowerCase()}`; o.s = U.words; o.typeS = (e) => act.show({ words: e.target.value });
    o.ownL = o.tabProgs ? 'Add a program' : 'Add a workout'; o.ownGo = () => o.tabProgs ? act.newProgram() : act.newWorkout();
    let found;
    if (o.tabMoves) {
      found = find(T.allMoves(S));
      o.list = found.map((m) => ({ ...moveRow(S, m.name, 3, act), gt: T.gearText(m.gear), ...level(m.level) }));
    } else if (o.tabWorks) {
      found = find(T.listedWorkouts(S));
      o.wlist = found.map((w) => {
        const first = T.moveNamed(w.moves[0]);
        return { n: w.name, sub: `${w.type}, ${w.minutes} min`, gt: T.shortGear(w.gear), fig: picture(first), bg: tint(moveColor(first)), mus: muscleText(T.isFullBody(w) ? FULL_BODY : muscleTags(T.workoutMuscles(w).slice(0, 3))), info: `${w.minutes} min · ${w.level} · ${T.shortGear(w.gear)}`, ...level(w.level), open: () => act.go('wdetail', { workout: w.name }) };
      });
    } else {
      found = find(T.allPrograms(S));
      o.plist = found.map((p) => programCard(S, p, act));
    }
    o.offerPlan = o.tabProgs && !S.custom; o.toMe = () => act.go('me');
    o.count = plural(found.length, tab.toLowerCase().slice(0, -1)); o.show = `Show ${o.count}`; o.none = !found.length;
    moveFilters(o, F, flip);
    if (o.tabProgs) {
      const word = { None: 'No gear' };
      o.fG = chips(['All', 'Gym', 'Some equipment', 'None'], (t) => t === 'All' ? !F.gear.length : on('gear')(word[t] || t), (t) => t === 'All' ? act.show({ filters: { ...F, gear: [], onlyMine: false } }) : flip('gear')(word[t] || t));
      o.fGo = chips(T.GOALS, on('goal'), flip('goal')); o.fSty = chips(T.STYLES, on('style'), flip('style'));
    }
    o.rulers = (o.tabProgs ? ['weeks', 'days', 'length'] : o.tabWorks ? ['length'] : []).map((key) => ruler(key, F[key], slide(key)));
    o.active = (o.tabProgs ? ['level', 'style', 'weeks', 'days', 'length', 'muscles', 'gear', 'goal'] : o.tabWorks ? ['level', 'length', 'muscles', 'gear', 'type'] : ['level', 'muscles', 'gear', 'type']).flatMap((key) => !T.SLIDERS[key] ? F[key].map((t) => ({ t, cut: () => flip(key)(t) }))
      : T.wholeRange(key, F[key]) ? [] : [{ t: rangeText(key, F[key]), cut: () => slide(key)([T.SLIDERS[key].min, T.SLIDERS[key].max]) }]);
    o.hasF = o.active.length > 0; [o.fLabel, o.fB, o.fC] = filterButton(o.active.length);
    o.sheet = U.filtersOpen; o.openF = () => act.show({ filtersOpen: true }); o.closeF = () => act.show({ filtersOpen: false }); o.clearF = act.clearFilters;
  },

  detail(o, S, U, act) {
    const m = T.moveNamed(U.move), added = U.draft.moves.includes(m.name);
    moveView(o, S, U, act, m);
    if (S.run) { o.addLabel = 'Back to my workout'; o.addCur = () => act.go('play'); return; }
    o.addLabel = added ? 'In my workout' : 'Add to my workout'; o.addCur = () => act.go('build', { draft: { ...U.draft, moves: added ? U.draft.moves : U.draft.moves.concat(m.name), sets: added ? U.draft.sets : U.draft.sets.concat(3) } });
  },

  play(o, S, U, act) {
    if (act.warming()) {
      const { warm } = S.run, left = act.warmLeft();
      o.is_play = false; o.is_warming = true; o.leave = act.leaveRun;
      o.wu = { t: clockText(left), over: warm.from && !left, ready: !warm.from, go: warm.from ? () => act.endWarm() : act.startWarm, goT: warm.from ? 'Start the exercises' : 'Start timer', did: () => act.endWarm(warm.minutes), skip: () => act.endWarm(0),
        kinds: chips(Object.keys(WARM_UPS), (t) => t === warm.kind, (t) => act.save({ run: { ...S.run, warm: { ...warm, kind: t } } })) };
      return;
    }
    const run = S.run, item = run.items[run.at], m = T.moveNamed(item.name), sets = act.setsOf(run.at), left = act.restLeft();
    moveView(o, S, U, act, m);
    const full = (i) => act.setsOf(i).every((x) => x.done), count = run.items.filter((_, i) => full(i)).length, every = run.items.flatMap((_, i) => act.setsOf(i));
    o.runN = run.name; o.pos = `${count} of ${run.items.length} done`; o.runP = `${every.filter((x) => x.done).length / every.length * 100}%`; o.leave = act.leaveRun;
    o.howTo = () => act.go('detail', { move: m.name, among: run.items.map((x) => x.name) });
    const inRun = run.items.map((x) => x.name);
    o.runRows = run.items.map((x, i) => { const on = i === run.at, done = full(i), before = i ? run.items[i - 1].part : undefined, part = x.part || ''; return { ...moveRow(S, x.name, x.sets, act, inRun, x.aims), head: part !== (before || '') ? part || 'Workout' : '', edge: on ? 'var(--fill)' : 'transparent', done, open: () => act.toMove(i) }; });
    const { step } = T.dose(m.name);
    const { hold } = U, now = hold && hold.steps[hold.step], timed = T.isTimed(m.name), weighed = sets.some((x) => x.weight != null);
    /* One set is open: the one someone tapped, or the first that isn't done. */
    const first = sets.findIndex((x) => !x.done), k = hold ? hold.i : sets[U.setAt] ? U.setAt : first < 0 ? sets.length - 1 : first, set = sets[k];
    o.setT = `Set ${k + 1} of ${sets.length}`;
    o.setDots = sets.map((x, i) => ({ t: String(i + 1), l: `Set ${i + 1}${x.done ? ', done' : ''}`, on: i === k, d: x.done, todo: !x.done, b: x.done ? 'var(--mint)' : 'var(--fill)', c: x.done ? 'var(--mint-ink)' : INK, ring: i === k ? '0 0 0 2px var(--brand-line)' : 'none', pick: () => act.show({ setAt: i, hold: null }) }));
    o.hasW = weighed && set.weight != null; o.wLabel = m.gear[0] === 'Band' ? 'Band' : 'Weight'; o.wText = weightName(S, set.weight); o.wPick = () => act.show({ weighing: k });
    o.rLabel = timed ? 'Seconds' : 'Reps'; o.rSide = o.cur.u.endsWith('each side') ? 'Each side' : ''; o.rText = String(set.reps); o.rLess = () => act.changeSet(k, { reps: Math.max(step, set.reps - step) }); o.rMore = () => act.changeSet(k, { reps: set.reps + step });
    o.timing = !!hold; o.notTiming = !hold; o.clock = hold ? clockText(act.holdLeft()) : ''; o.clockT = hold ? now.label : '';
    o.markT = set.done ? 'Mark as not done' : timed ? 'Mark as done' : ''; o.mark = () => act.tickSet(k);
    const before = S.sessions.filter((s) => s.kind === 'Workout' && s.moves.some((x) => x.name === m.name)).pop();
    o.hasLast = !!before && !item.part;
    if (o.hasLast) o.lastT = setsLine(S, before.moves.find((x) => x.name === m.name).sets);
    o.restT = clockText(left || act.restNow()); o.restB = left ? dark('butter') : tint('butter'); o.restC = left ? tint('butter') : dark('butter'); o.restOpen = () => act.show({ restOf: m.name });
    /* The next move that isn't finished. Moves can be done in any order. */
    const next = act.nextMove(), onward = () => next < 0 ? act.finishRun() : act.toMove(next);
    o.hasNext = next >= 0; o.nextN = o.hasNext ? run.items[next].name : ''; o.nextTap = onward;
    [o.mainT, o.main] = hold ? ['Stop timer', act.stopHold] : first < 0 ? [next < 0 ? 'Finish' : 'Next exercise', onward] : set.done ? [`Go to set ${first + 1}`, () => act.show({ setAt: -1 })] : timed ? ['Start timer', () => act.startHold(k)] : ['Set done', () => act.tickSet(k)];
    o.listOpen = () => act.show({ listOn: true }); o.listX = () => act.show({ listOn: false }); o.listOn = U.listOn; o.finish = act.finishRun;
  },

  done(o, S, U, act) {
    const s = S.sessions.find((x) => x.id === U.finished);
    o.dMin = minutesText(s.minutes); o.dTime = () => act.editTime(s); o.dmap = bodyMap(loadOf(s), 4);
    o.feel = segments(['Too easy', 'Just right', 'Too hard'], s.feel, act.setFeel);
    o.changes = U.changes.map((c) => ({ from: c.from, to: c.to, open: () => act.go('detail', { move: c.to }) })); o.hasChanges = U.changes.length > 0;
    o.hasWon = !!U.won; o.noWon = !U.won; if (U.won) o.won = medal(U.won);
  },

  wdetail(o, S, U, act) {
    const w = T.workoutNamed(S, U.workout), items = act.itemsOf(w), warm = T.warmUpMinutes(S, items, w.minutes);
    o.wmap = bodyMap(tally(items.map((x) => [x.name, 2])), 4);
    o.w = { n: w.name, b: w.mine ? '' : w.about, min: warm ? `${minutesText(w.minutes)} + ${minutesText(warm)} warm-up` : minutesText(w.minutes), gt: T.shortGear(w.gear), bg: tint(w.color), ink: dark(w.color), lv: w.level, own: !!w.mine, sideT: w.mine || w.custom ? 'Edit' : 'Add to plan', side: () => w.mine || w.custom ? act.editWorkout(w) : act.show({ picking: { workout: w.name } }),
      rows: items.map((x) => { const row = moveRow(S, x.name, x.sets, act, items.map((y) => y.name), x.aims); return { ...row, d: `${row.d}, rest ${span(restsOf(T.timed(S, w.minutes), x.name, x.sets, x.aims), clockText)}` }; }),
      cut: () => act.deleteWorkout(w), plan: () => act.show({ picking: { workout: w.name } }) };
    o.startW = () => act.begin(w.name, items, w.minutes);
  },

  prog(o, S, U, act, today) {
    const p = T.programNamed(S, U.program), list = [...new Set(p.workouts)].map((n) => T.workoutNamed(S, n)), mine = !!S.program && S.program.name === p.name && !programOver(S, today);
    o.p = { ...programCard(S, p, act), mine: !!p.mine || !!p.custom, edit: () => p.custom ? act.editPlanWorkouts() : act.editProgram(p), cut: () => p.custom ? act.deleteCustom() : act.deleteProgram(p) };
    if (p.ongoing) { o.p.wk = T.programMinutes(S, p)[1]; o.p.wkL = 'minutes'; }
    o.byWeek = !p.ongoing; o.ongoing = !!p.ongoing;
    o.p.big = !p.custom && !p.mine;
    o.p.hasLv = !p.custom || !S.custom.intensity; o.p.hasScale = !o.p.hasLv;
    if (o.p.hasScale) { o.p.int = T.INTENSITY[S.custom.intensity - 1]; o.p.dif = T.DIFFICULTY[S.custom.difficulty - 1]; }
    if (p.custom) { planCalendar(o, S, U, act, today, p, list, mine); o.log = S.custom.log.map((c) => ({ t: `${c.to} replaced ${c.from.toLowerCase()}`, d: shortDate(c.date) })); o.hasLog = o.log.length > 0; o.notes = S.custom.notes || []; o.hasNotes = o.notes.length > 0; }
    o.pmap2 = bodyMap(tally(list.flatMap((w) => w.moves.map((n) => [n, 1]))), Math.max(2, list.length * 1.3));
    o.pw = list.map((w) => { const first = T.moveNamed(w.moves[0]); return { n: w.name, sub: `${w.type}, ${w.minutes} min`, fig: picture(first), bg: tint(moveColor(first)), open: () => act.go('wdetail', { workout: w.name }) }; });
    o.pweeks = Array.from({ length: p.weeks }, (_, i) => {
      const on = U.week === i;
      return { k: String(i + 1), on, r: turned(on), tap: () => act.show({ week: on ? -1 : i }), rows: on ? T.programWeek(p, i + 1).map((x) => ({ a: DAYS[x.day], t: x.workout, min: `${T.workoutNamed(S, x.workout).minutes} min`, open: () => act.go('wdetail', { workout: x.workout }) })) : [] };
    });
    o.pBtn = mine ? 'Open my plan' : p.custom ? 'Start this plan' : 'Start this program'; o.pGo = () => mine ? act.go('plan') : act.startProgram(p.name);
  },

  build(o, S, U, act) {
    const D = U.draft, set = (more) => act.show({ draft: { ...D, ...more } });
    o.bName = D.name; o.bType = (e) => set({ name: e.target.value });
    const custom = S.custom && S.custom.workouts.find((w) => w.name === D.was);
    /* Every move opens to what can be changed about it. */
    const pick = (t, now, list, text, put) => ({ t, v: String(now), pick: (e) => put(+e.target.value), list: [...new Set(list.concat(now))].sort((a, b) => a - b).map((n) => ({ v: String(n), t: text(n) })) });
    const upTo = (n, step) => Array.from({ length: n / step }, (_, i) => (i + 1) * step), long = (n) => n < 60 ? `${n} sec` : clockText(n);
    o.bRows = D.moves.map((n, i) => {
      const m = T.moveNamed(n), seconds = T.isTimed(n), on = U.fitting === n, aims = D.aims[n], reps = repsOf(S, n, D.sets[i], aims), rests = restsOf(S, n, D.sets[i], aims), each = T.dose(n).unit.endsWith('each side') ? ' each side' : '';
      return { n, on, r: turned(on), d: `${plural(D.sets[i], 'set')} · ${span(reps, seconds ? long : String)}${each || (seconds ? '' : ' reps')} · ${span(rests, long)} rest`, bg: tint(moveColor(m)), fig: picture(m), open: () => act.show({ fitting: on ? '' : n }), drag: (e) => act.dragMove(n, e),
        h1: seconds ? 'Time' : 'Reps', many: reps.length > 1, more: reps.length < 10, addSet: () => act.addSet(n),
        rows: !on ? [] : reps.map((x, k) => ({ k: String(k + 1), cut: () => act.cutSet(n, k), cutL: `Delete set ${k + 1}`,
          picks: [pick(`${seconds ? 'Time' : 'Reps'}, set ${k + 1}`, x, seconds ? upTo(60, 5).concat(75, 90, 105, 120, 150, 180, 240, 300, 600) : upTo(30, 1).concat(35, 40, 50, 60, 80, 100), seconds ? long : String, (v) => act.aimSet(n, k, { reps: v })),
            pick(`Rest, set ${k + 1}`, rests[k], upTo(240, 15), long, (v) => act.aimSet(n, k, { rest: v }))] })),
        tools: !on ? [] : [['Swap', 'M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4', () => act.openSwap(n, D.moves), `Swap ${n}`], ['Up', 'M12 19V5M6 11l6-6 6 6', () => act.shiftMove(n, -1), `Move ${n} up`, !i], ['Down', 'M12 5v14M6 13l6 6 6-6', () => act.shiftMove(n, 1), `Move ${n} down`, i === D.moves.length - 1],
          ['Delete', 'M4.5 7h15M9 7V4h6v3M6.5 7l1 13h9l1-13', () => act.toggleMove(n), `Delete ${n}`]].map(([t, d, go, l, off]) => ({ t, d, go, l, o: off ? '.35' : '1' })) };
    });
    const all = custom ? [...new Set(S.custom.program.workouts)] : []; o.bMany = all.length > 1; o.bWork = chips(all, (n) => n === D.was, act.switchWorkout);
    o.pickMoves = () => act.openAdd(); o.bSave = act.saveWorkout;
    o.bT = D.was ? 'Edit workout' : D.day === undefined ? 'New workout' : FULL_DAYS[D.day]; o.bCan = D.was ? act.edited() : D.moves.length > 0;
    const was = D.was && T.workoutNamed(S, D.was), same = !!was && !act.edited({ name: was.name }); o.bSum = same ? minutesText(was.minutes) : D.moves.length ? `About ${minutesText(T.guessMinutes(S, D.moves, D.sets, act.draftAims()))}` : '';
  },

  myp(o, S, U, act) {
    const D = U.plan, set = (more) => act.show({ plan: { ...D, ...more } });
    o.mpN = D.name; o.mpType = (e) => set({ name: e.target.value }); o.mpWk = chips([1, 2, 4, 6, 8, 10], (n) => n === D.weeks, (n) => set({ weeks: n }));
    o.mpDays = DAYS.map((a, i) => ({ a, t: D.on[i] || 'Rest', c: D.on[i] ? INK : INK2, open: () => act.openDay(i) }));
    o.mpGo = Object.keys(D.on).length ? D.was ? 'Save my program' : 'Start my program' : 'Pick a workout first'; o.mpSave = act.saveProgram;
  },

  health(o, S, U, act, today) {
    const found = readHealth(U.paste, today);
    o.hp = U.paste; o.hpType = (e) => act.show({ paste: e.target.value }); o.hpPaste = act.paste;
    o.hRows = found.map((x) => { const a = ACTIVITIES[x.kind]; return { n: x.name, sub: [x.date === today ? 'Today' : shortDate(x.date), `${x.minutes} min`, ...x.extra].join(', '), d: a.icon, b: tint(a.color), c: dark(a.color) }; });
    o.hAny = found.length > 0; o.hBad = !o.hAny && !!U.paste.trim(); o.hBtn = o.hAny ? `Add ${plural(found.length, 'workout')}` : 'Nothing to add yet'; o.hAdd = () => act.addHealth(found);
  },

  data(o, S, U, act, today) {
    const month = MONTHS[toDate(today).getMonth()], span = U.span || 'This week';
    const [from, full] = { 'This week': [mondayOf(today), 8], '2 weeks': [addDays(today, -13), 12] }[span] || [`${today.slice(0, 7)}-01`, 24];
    const load = loadBetween(S.sessions, from, today), order = Object.keys(MUSCLES).sort((a, b) => (load[b] || 0) - (load[a] || 0)), low = order.filter((x) => !load[x]);
    o.total = plural(S.sessions.length, 'workout');
    o.map = bodyMap(load, full); o.spans = segments(['This week', '2 weeks', month], span, (t) => act.show({ span: t }));
    o.hasTops = low.length < order.length;
    o.tops = order.slice(0, 4).filter((x) => load[x]).map((x) => { const n = Math.round(load[x] * 2) / 2; return { n: MUSCLES[x], v: plural(n, 'set'), w: `${Math.round(load[x] / Math.max(full, load[order[0]]) * 100)}%` }; });
    o.hasLow = low.length > 0; o.lowT = low.slice(0, 3).map((x) => MUSCLES[x].toLowerCase()).join(', ');
    calendar(o, S, U, act, today);
    chart(o, S, U, act);
    const all = badgeGroups(S).flatMap((g) => g.badges), earned = all.filter((b) => b.earned).sort((a, b) => a.date < b.date ? 1 : -1), next = all.filter((b) => !b.earned).sort((a, b) => b.part - a.part);
    o.bgN = `${earned.length} of ${all.length} earned`; o.bgTop = earned.concat(next).slice(0, 4).map(medal);
  },
  badges(o, S) {
    const groups = badgeGroups(S), all = groups.flatMap((g) => g.badges);
    o.bgN = `${all.filter((b) => b.earned).length} of ${all.length} earned`;
    o.bg = groups.map((g) => ({ t: g.group, n: `${g.badges.filter((b) => b.earned).length} of ${g.badges.length}`, rows: g.badges.map(medal) }));
  },

  settings(o, S, U, act) {
    o.setTheme = THEMES.find((x) => x.id === S.theme).name; o.setGear = S.where === 'At the gym' ? 'Gym' : T.gearText(T.ownGear(S, 'Home').slice(1)) || 'None'; o.setPlan = `${plural(S.days, 'day')}, ${minutesText(T.lengthOf(S))}`;
    o.qaN = `${S.quickAdd.length} of 9`;
    toggle(o, 'sound', S.chime); o.flipSound = act.flipChime;
    toggle(o, 'auto', S.autoplay); o.flipAuto = () => act.save({ autoplay: !S.autoplay });
    o.linkT = act.linkStatus();
    o.canSave = act.canSaveFiles; o.backup = act.backup; o.restore = act.restore; o.backupT = S.lastBackup ? shortDate(S.lastBackup) : 'None yet';
  },
  link(o, S, U, act) {
    o.linkOn = act.linked(); o.linkOff = !o.linkOn; o.linkT = act.linkStatus();
    o.code = U.code; o.codeType = (e) => act.show({ code: e.target.value }); o.linkGo = act.connect; o.linkEnd = act.disconnect;
  },
  warm(o, S, U, act) {
    const cardio = !!WARM_UPS[S.warmKind];
    toggle(o, 'cool', S.cool); o.flipCool = () => act.save({ cool: !S.cool });
    o.wuOn = S.warm; o.wuCardio = S.warm && cardio;
    o.wuWays = chips(['Easy exercises', 'Cardio'], (t) => (t === 'Cardio') === cardio, (t) => act.save({ warmKind: t === 'Cardio' ? cardio ? S.warmKind : 'Any' : 'Moves' }));
    o.wuKinds = chips(Object.keys(WARM_UPS), (t) => t === S.warmKind, (t) => act.save({ warmKind: t }));
    o.wuLen = slider(act, 'warmMinutes', 'Warm-up length, in minutes', S.warmMinutes, [5, 60, 5], minutesText(S.warmMinutes), (n) => n % 15 === 0 || n === 5);
  },
  themes(o, S, U, act) {
    const tile = (t) => { const on = t.id === S.theme; return { name: t.name, paper: t.paper, ink: t.ink, c0: t.swatch[0], c1: t.swatch[1], c2: t.swatch[2], on, rw: on ? 3 : 1.5, ring: on ? 'var(--brand-line)' : 'var(--hair)', pick: () => act.save({ theme: t.id }) }; };
    o.light = THEMES.filter((t) => !t.dark).map(tile); o.darkT = THEMES.filter((t) => t.dark).map(tile);
  },
  qa(o, S, U, act) {
    const full = S.quickAdd.length >= 9;
    o.qaN = `${S.quickAdd.length} of 9`;
    o.qaL = Object.entries(ACTIVITIES).map(([t, a]) => {
      const on = S.quickAdd.includes(t);
      return { t, d: a.icon, on, b: on ? BRAND : 'var(--fill)', c: on ? ON_BRAND : INK, op: !on && full ? '.4' : '1', pick: () => { if (on ? S.quickAdd.length > 1 : !full) act.save({ quickAdd: on ? S.quickAdd.filter((x) => x !== t) : S.quickAdd.concat(t) }); } };
    });
  },
  gear(o, S, U, act) { gear(o, S, U, act, () => [BRAND, ON_BRAND, 'var(--fill)']); },
};

/* Every workout of the custom plan, four weeks at a time. Before it starts, the dates are the ones it would get today. */
function planCalendar(o, S, U, act, today, p, list, mine) {
  const on = mine ? S : { ...S, ...T.startProgram(S, p.name, today) }, first = mine ? mondayOf(today) : on.program.monday, page = Math.min(5, U.ahead), from = addDays(first, page * 28);
  o.calT = `${shortDate(from)} to ${shortDate(addDays(from, 27))}`; o.calPrev = () => act.show({ ahead: Math.max(0, page - 1) }); o.calNext = () => act.show({ ahead: Math.min(5, page + 1) }); o.calPrevO = page ? '1' : '.35'; o.calNextO = page < 5 ? '1' : '.35';
  o.trade = act.openTrade;
  o.calHead = DAYS.map((d) => ({ d }));
  o.planCal = Array.from({ length: 28 }, (_, i) => {
    const d = addDays(from, i), w = T.workoutNamed(S, T.plannedFor(on, d)), cell = { n: String(toDate(d).getDate()), ring: d === today ? 'inset 0 0 0 2.5px var(--brand-line)' : 'none' };
    return w ? { ...cell, w: true, t: shortName(w), b: tint(w.color), c: dark(w.color), l: `${longDate(d)}, ${w.name}, ${w.minutes} min`, open: () => act.go('wdetail', { workout: w.name }) } : { ...cell, rest: true, l: `${longDate(d)}, rest. Change`, open: () => act.editDays([weekday(d)]) };
  });
  o.planRows = list.map((w) => ({ n: w.name, s: `${minutesText(w.minutes)}, ${plural(w.moves.length, 'exercise')}`, b: tint(w.color), c: dark(w.color), open: () => act.go('wdetail', { workout: w.name }) }));
}

/* A slider on a ruler. `tick` says which steps get a long line and what is written there. */
const slider = (act, key, name, n, [min, max, step], t, tick) => ({ t, v: String(n), min, max, step, name, x: place(n, min, max), set: (e) => act.save({ [key]: +e.target.value }),
  ticks: Array.from({ length: (max - min) / step + 1 }, (_, i) => { const at = min + i * step, big = tick(at); return { x: place(at, min, max), h: big ? '20px' : '11px', c: at <= n ? 'var(--brand-line)' : 'color-mix(in srgb, var(--ink) 30%, transparent)', l: big ? String(at) : '' }; }) });

/* ---------- Setup questions, also used in My plan ---------- */
function questions(S, U, act) {
  const one = (key, list) => chips(list, (t) => String(S[key]) === t, (t) => act.answer(key, t));
  /* Several answers, with one that clears the rest. */
  const several = (key, none, list) => chips([none, ...list], (t) => t === none ? !S[key].length : S[key].includes(t),
    (t) => act.save({ [key]: t === none ? [] : S[key].includes(t) ? S[key].filter((x) => x !== t) : S[key].concat(t) }));
  const minutes = T.lengthOf(S), light = Math.min(S.light, S.days - 1);
  const scale = (...more) => slider(act, ...more);
  const all = [
    { key: 'goal', title: 'What’s your goal?', color: 'pink', options: one('goal', T.GOALS) },
    { key: 'where', title: 'Where do you work out?', color: 'butter', options: one('where', ['At home', 'At the gym', 'Both']) },
    { key: 'gear', title: 'What equipment do you have?', color: 'sky', many: true, ...gearQuestion(S, U, act) },
    { key: 'days', title: 'How many days a week?', color: 'lilac', options: one('days', ['2', '3', '4', '5', '6']) },
    { key: 'length', title: 'How long is a workout?', color: 'pink', length: scale('length', 'Workout length, in minutes', minutes, [10, 120, 5], minutesText(minutes), (n) => n % 30 === 0 || n === 10) },
    { key: 'intensity', title: 'Intensity', sub: 'How hard you work.', color: 'butter', length: scale('intensity', 'Intensity', S.intensity, [1, 5, 1], T.INTENSITY[S.intensity - 1], () => true) },
    { key: 'difficulty', title: 'Difficulty', sub: 'How hard the exercises are to get right.', color: 'mint', length: scale('difficulty', 'Difficulty', S.difficulty, [1, 5, 1], T.DIFFICULTY[S.difficulty - 1], () => true) },
    { key: 'light', extra: true, title: 'How many of those are light days?', sub: 'Easy cardio, core and stretching.', color: 'mint', length: scale('light', 'Light days a week', light, [0, S.days - 1, 1], light ? plural(light, 'day') : 'None', () => true) },
    { key: 'focus', extra: true, title: 'Any muscles to focus on?', color: 'sky', many: true, options: several('focus', 'All equally', FOCUS) },
    { key: 'types', extra: true, title: 'What do you like doing?', color: 'pink', many: true, options: several('types', 'A mix', TYPES) },
    { key: 'care', extra: true, title: 'Anything to go easy on?', color: 'lilac', many: true, options: several('care', 'Nothing', ['Knees', 'Back', 'Wrists', 'Shoulders', 'Hips', 'Ankles', 'Neck']) },
    { key: 'ask', extra: true, title: 'Anything else?', sub: 'Exercises, muscles, sore spots, days off or light days.', color: 'sky', typed: { v: S.ask, set: (e) => act.save({ ask: e.target.value }), lines: wishLines(S.ask, true).map((x) => ({ ...x, o: x.ok ? '1' : '.75' })) } },
  ];
  return all.filter((q) => q.key !== 'gear' || S.where !== 'At the gym');
}
/* Equipment in setup: pick a kind, then the weights there are of it. */
function gearQuestion(S, U, act) {
  const g = {}, unit = S.unit;
  gear(g, S, U, act);
  const kinds = { Dumbbells: ['dumbbells', [], g.dbC, `Dumbbells (${unit})`], Kettlebells: ['kettlebells', [], g.kbC, `Kettlebells (${unit})`], 'Resistance bands': ['bands', [], g.bdC, 'Resistance bands'], Barbell: ['bar', 0, g.barC.slice(1), `Barbell (${unit})`] };
  const has = (t) => kinds[t] ? (kinds[t][0] === 'bar' ? S.bar > 0 : S[kinds[t][0]].length > 0) : S.other.includes(t), open = (t) => has(t) || U.open.includes(t), names = Object.keys(kinds);
  const pick = (t) => {
    if (t === 'None') { act.save({ dumbbells: [], kettlebells: [], bands: [], bar: 0, plates: [], other: [] }); act.show({ open: [] }); return; }
    if (!kinds[t]) { act.save({ other: has(t) ? S.other.filter((x) => x !== t) : S.other.concat(t) }); return; }
    if (open(t)) { const [key, empty] = kinds[t]; act.save({ [key]: empty, ...(key === 'bar' ? { plates: [] } : {}) }); act.show({ open: U.open.filter((x) => x !== t) }); } else act.show({ open: U.open.concat(t) });
  };
  const groups = names.filter(open).map((t) => ({ t: kinds[t][3], rows: kinds[t][2].map((c) => ({ ...c, q: c.q || '' })) }));
  if (S.bar > 0) groups.push({ t: `Plates (${unit})`, rows: g.plC });
  return { options: chips(['None', 'Dumbbells', 'Kettlebells', 'Resistance bands', 'Bench', 'Pull-up bar', 'Barbell'], (t) => t === 'None' ? !S.other.length && !names.some(open) : open(t), pick), groups,
    missing: () => { const t = names.find((x) => open(x) && !has(x)); return t ? `Tap the ${t === 'Barbell' ? 'bar' : t.toLowerCase()} you have` : ''; } };
}

/* ---------- A move: used on its own page and while working out ---------- */
function moveView(o, S, U, act, m) {
  const color = moveColor(m), sore = T.soreSpots(S, m), other = sore.length ? T.swapFor(S, m) : null, choices = T.weightChoices(S, m.name);
  o.cur = { n: m.name, tags: muscleTags(musclesOf(m)), bg: tint(color), ink: dark(color), gt: T.gearText(m.gear), ...level(m.level), fig: frame(m, U.f), e: m.easier, u: T.dose(m.name).unit,
    s0: m.steps[0], s1: m.steps[1], s2: m.steps[2], t0: m.tips[0], t1: m.tips[1], t2: m.tips[2], yt: `https://www.youtube.com/results?search_query=${encodeURIComponent(`how to do a ${m.name.toLowerCase()} proper form`)}` };
  o.hasSteps = m.steps.length > 0; o.ownMove = !!m.own && !m.gone && !S.run; o.cutMove = () => act.deleteMove(m.name);
  o.sore = sore.length > 0; o.soreT = `This one loads your ${sore.join(' and ').toLowerCase()}.${other ? ` Try ${other.name.toLowerCase()} instead.` : ' Skip it for now.'}`;
  o.hasAlt = !!other; o.altT = other ? `Show me ${other.name.toLowerCase()}` : ''; o.altGo = () => act.useInstead(m.name, other.name);
  o.hasPick = choices.length > 0; o.noPick = !choices.length && T.usesWeight(m.name) && m.gear[0] !== 'Machine';
  o.pickList = choices.map((x) => ({ t: x.text, on: x.on, b: x.on ? BRAND : 'var(--fill)', c: x.on ? ON_BRAND : INK, pick: () => act.pickWeight(m.name, x.weight) }));
  o.canSwap = U.screen === 'play' || (U.among || []).length > 0;
  o.swapGo = () => act.openSwap(m.name, U.screen === 'play' ? S.run.items.map((x) => x.name) : U.among);
  const up = S.harder[m.name] || {}, from = easierOne(S, m.name);
  o.easyT = up.to ? `Now ${up.to.toLowerCase()}` : up.slow && !up.weight ? 'Take 3 seconds to lower' : up.reps ? `${up.reps} ${T.dose(m.name).unit}` : up.weight !== undefined ? `${typeof up.weight === 'number' ? T.weightText(S, up.weight) : up.weight}` : '';
  o.easyBack = up.was || up.to ? 'Undo' : from ? `Back to ${from.toLowerCase()}` : ''; o.easyUndo = () => act.notEasy(up.was || up.to ? m.name : from);
  o.mmap = bodyMap(m.main.length ? tally([[m.name, 2]]) : { [m.stretches[0]]: 1 }, 2);
  o.showM = U.muscles; o.showD = !U.muscles; o.musT = U.muscles ? 'Show the exercise' : 'Show muscles'; o.flipM = () => act.show({ muscles: !U.muscles });
  o.tipsOn = U.tips; o.tipR = turned(U.tips); o.flipTips = () => act.show({ tips: !U.tips });
  o.playing = act.playing(); o.paused = !o.playing; o.flipPlay = act.flipDemo;
}
const weightName = (S, w) => w == null ? '' : typeof w === 'number' ? T.weightText(S, w) : w;
/* "10, 10, 8, 15 lb", or "10 with 8 lb, 8 with 10 lb" when the weight changed between sets. */
function setsLine(S, sets) {
  const text = (w) => typeof w === 'string' ? `${w.toLowerCase()} band` : weightName(S, w), has = (w) => w != null && w !== 0, groups = [];
  sets.forEach((x) => { const last = groups[groups.length - 1]; if (last && last.w === x.weight) last.reps.push(x.reps); else groups.push({ w: x.weight, reps: [x.reps] }); });
  return groups.length === 1 ? groups[0].reps.join(', ') + (has(groups[0].w) ? `, ${text(groups[0].w)}` : '') : groups.map((g) => g.reps.join(', ') + (has(g.w) ? ` with ${text(g.w)}` : '')).join('; ');
}

/* ---------- Parts of Data ---------- */
function calendar(o, S, U, act, today) {
  const now = toDate(today), first = dayKey(new Date(now.getFullYear(), now.getMonth() + U.month, 1, 12)), shown = toDate(first), count = new Date(shown.getFullYear(), shown.getMonth() + 1, 0).getDate();
  const byDay = {}, used = new Set();
  S.sessions.forEach((s) => { (byDay[s.date] ||= []).push(s); });
  o.monthT = MONTHS[shown.getMonth()] + (shown.getFullYear() === now.getFullYear() ? '' : ` ${shown.getFullYear()}`);
  o.cal = Array.from({ length: weekday(first) }, () => ({})).concat(Array.from({ length: count }, (_, i) => {
    const d = addDays(first, i), list = byDay[d], cell = { t: String(i + 1), ring: d === today ? 'inset 0 0 0 2px var(--brand-line)' : 'none' };
    if (!list) return { ...cell, plain: true };
    const type = typeOf(list[list.length - 1]), color = TYPE_COLORS[type] || 'sky';
    used.add(type);
    return { ...cell, l: `${longDate(d)}, ${plural(list.length, 'workout')}`, b: tint(color), c: dark(color), open: () => act.show({ day: d }) };
  }));
  const kinds = Object.keys(TYPE_COLORS).filter((t) => used.has(t));
  /* Pilates and stretching share a colour, so they share a line. */
  o.legend = kinds.filter((t, i) => kinds.findIndex((x) => TYPE_COLORS[x] === TYPE_COLORS[t]) === i).map((t) => ({ t: kinds.filter((x) => TYPE_COLORS[x] === TYPE_COLORS[t]).join(', '), b: tint(TYPE_COLORS[t]), c: dark(TYPE_COLORS[t]) })); o.hasLegend = used.size > 0;
  const oldest = S.sessions.reduce((min, s) => s.date < min ? s.date : min, today).slice(0, 7), canBack = first.slice(0, 7) > oldest;
  o.mPrev = () => { if (canBack) act.show({ month: U.month - 1 }); }; o.mNext = () => { if (U.month < 0) act.show({ month: U.month + 1 }); }; o.mPrevO = canBack ? '1' : '.3'; o.mNextO = U.month < 0 ? '1' : '.3';
}
function chart(o, S, U, act) {
  const moves = movesDone(S.sessions).slice(0, 6), name = moves.includes(U.chart) ? U.chart : moves[0];
  o.hasChart = !!name;
  if (!name) return;
  const { rows, unit } = moveHistory(S.sessions, name), color = moveColor(T.moveNamed(name)), kg = S.unit === 'kg';
  const values = rows.slice(-9).map((r) => unit === 'weight' ? parseFloat(T.weightText(S, r.weight)) : r.reps), low = Math.min(...values), high = Math.max(...values), a = values[0], z = values[values.length - 1];
  const what = { weight: `Heaviest weight each workout, in ${kg ? 'kg' : 'lb'}`, reps: 'Reps each workout', seconds: 'Seconds each workout' }[unit];
  o.chart = { t: name, s: z > a ? `${what}, up from ${a} to ${z}` : what, more: moves.length > 1, moves: chips(moves, (t) => t === name, (t) => act.show({ chart: t })),
    bars: values.map((v, i) => ({ v: i === 0 || i === values.length - 1 ? String(v) : '', h: `${high === low ? 70 : Math.round(34 + (v - low) / (high - low) * 72)}px`, b: i === values.length - 1 ? dark(color) : tint(color) })) };
}

/* ---------- My equipment ---------- */
function gear(o, S, U, act, paint = (c) => [dark(c), tint(c), 'var(--tint-plus)']) {
  const kg = S.unit === 'kg', short = (lb) => T.weightText(S, lb).split(' ')[0], near = T.sameWeight, byWeight = (a, b) => a - b;
  const typed = (text) => { const n = parseFloat(String(text).replace(',', '.')); return n > 0 && n < 500 ? (kg ? n / 0.45359237 : n) : 0; };
  const shelf = (usual, own) => usual.map((x) => kg ? x / 0.45359237 : x).filter((x) => !own.some((y) => near(x, y))).concat(own).sort(byWeight);
  const look = (c, on) => { const [b, ink, off] = paint(c); return { on, b: on ? b : off, c: on ? ink : INK }; };
  o.units = segments(['lb', 'kg'], S.unit, (t) => act.save({ unit: t }));

  /* Dumbbells: tap once for a pair, again for just one, again to take it off. */
  const D = S.dumbbells, addDumbbell = (lb) => D.filter((x) => !near(x[0], lb)).concat([[lb, 2]]).sort((a, b) => a[0] - b[0]);
  o.dbC = shelf(kg ? [1, 2, 3, 4, 5, 6, 8, 10, 12, 16] : [2, 3, 5, 8, 10, 12, 15, 20, 25, 30], D.map((x) => x[0])).map((lb) => {
    const own = D.find((x) => near(x[0], lb));
    return { t: short(lb), q: own ? own[1] === 2 ? 'Pair' : 'One' : '', ...look('sky', !!own), pick: () => act.save({ dumbbells: !own ? addDumbbell(lb) : own[1] === 2 ? D.map((x) => x === own ? [x[0], 1] : x) : D.filter((x) => x !== own) }) };
  });
  o.nDb = U.newDumbbell; o.tDb = (e) => act.show({ newDumbbell: e.target.value }); o.addDb = () => { const lb = typed(U.newDumbbell); if (lb) { act.save({ dumbbells: addDumbbell(lb) }); act.show({ newDumbbell: '' }); } };

  const K = S.kettlebells, addKettlebell = (lb) => K.filter((x) => !near(x, lb)).concat(lb).sort(byWeight);
  o.kbC = shelf(kg ? [4, 6, 8, 10, 12, 16, 20, 24] : [5, 10, 15, 20, 25, 30, 35, 45], K).map((lb) => { const own = K.some((x) => near(x, lb)); return { t: short(lb), q: '', ...look('sky', own), pick: () => act.save({ kettlebells: own ? K.filter((x) => !near(x, lb)) : addKettlebell(lb) }) }; });
  o.nKb = U.newKettlebell; o.tKb = (e) => act.show({ newKettlebell: e.target.value }); o.addKb = () => { const lb = typed(U.newKettlebell); if (lb) { act.save({ kettlebells: addKettlebell(lb) }); act.show({ newKettlebell: '' }); } };

  const strengths = ['Extra light', 'Light', 'Medium', 'Heavy', 'Extra heavy'];
  o.bdC = strengths.map((t, i) => { const own = S.bands.includes(t); return { t, w: String(1.5 + i * 1.7), ...look('sky', own), pick: () => act.save({ bands: strengths.filter((x) => x === t ? !own : S.bands.includes(x)) }) }; });

  const bars = kg ? [0, 10, 15, 20].map((x) => x / 0.45359237) : [0, 15, 35, 45], plates = kg ? [1.25, 2.5, 5, 10, 15, 20].map((x) => x / 0.45359237) : [2.5, 5, 10, 25, 35, 45];
  o.barC = bars.map((lb) => ({ t: lb ? short(lb) : 'None', q: '', ...look('sky', near(S.bar, lb)), pick: () => act.save({ bar: lb, plates: lb ? S.plates : [] }) })); o.hasBar = S.bar > 0;
  o.plC = plates.map((lb) => { const own = S.plates.some((x) => near(x, lb)); return { t: kg ? String(Math.round(lb * 0.45359237 * 100) / 100) : short(lb), q: '', ...look('sky', own), pick: () => act.save({ plates: own ? S.plates.filter((x) => !near(x, lb)) : S.plates.concat(lb).sort(byWeight) }) }; });

  const list = (weights) => weights.length ? `${weights.map(short).join(', ')} ${S.unit}` : 'None';
  const sums = { db: list(D.map((x) => x[0])), kb: list(K), bd: S.bands.length ? T.gearText(S.bands) : 'None', bar: S.bar ? `${T.weightText(S, S.bar)} bar` : 'None' };
  o.eq = Object.fromEntries(Object.entries(sums).map(([key, s]) => { const on = U.shelf === key; return [key, { s, on, r: turned(on), tap: () => act.show({ shelf: on ? '' : key }) }]; }));
  [['bench', 'Bench', 'flipBench'], ['pbar', 'Pull-up bar', 'flipPbar']].forEach(([key, t, flip]) => {
    const own = S.other.includes(t);
    toggle(o, key, own); o[flip] = () => act.save({ other: own ? S.other.filter((x) => x !== t) : S.other.concat(t) });
  });
  o.useMine = act.showDoable;
}

/* ---------- Things that open over a screen ---------- */
function overlays(o, S, U, act, today) {
  o.qmMenu = U.quick === 'menu'; o.qmKind = !!ACTIVITIES[U.quick]; o.qmX = () => act.show({ quick: '' }); o.qmBack = () => act.show({ quick: 'menu' });
  if (o.qmMenu) {
    const plan = todayPlan(S, today);
    o.kinds = Object.keys(ACTIVITIES).filter((t) => S.quickAdd.includes(t)).map((t) => ({ t, d: ACTIVITIES[t].icon, pick: () => act.show({ quick: t }) }));
    o.todayN = plan.name; o.tmT = wholeTime(S, plan.items, plan.minutes);
  }
  if (o.qmKind) {
    o.kd = { t: U.quick, d: ACTIVITIES[U.quick].icon }; o.lm = String(U.logMinutes); o.lmT = minutesText(U.logMinutes); o.lmX = place(U.logMinutes, 5, 120); o.lticks = minuteTicks(U.logMinutes, INK2);
    o.setLm = (e) => act.show({ logMinutes: +e.target.value }); o.logSave = () => act.logActivity(U.quick, U.logMinutes);
  }

  o.rsOn = !!U.restOf;
  if (o.rsOn) {
    const left = U.screen === 'play' ? act.restLeft() : 0, seconds = act.restNow(), length = 590.6;
    o.rsN = U.restOf; o.rsRun = left > 0; o.rsSet = !left; o.rsT = clockText(left || seconds); o.rsX = () => act.show({ restOf: '' });
    o.rsDash = `${(length * Math.min(1, left ? left / U.rest.total : seconds / 240)).toFixed(1)} ${length}`;
    o.rsV = String(seconds); o.rsSetV = (e) => act.setRest(U.restOf, +e.target.value); o.rsX2 = place(seconds, 15, 240); o.rsRec = place(T.restAdvice(U.restOf, S.intensity, S.run ? S.run.minutes : T.lengthOf(S)), 15, 240);
    o.rticks = Array.from({ length: 16 }, (_, i) => { const n = 15 + i * 15, big = n % 60 === 0 || n === 15; return { x: place(n, 15, 240), h: big ? '20px' : '11px', c: n <= seconds ? 'var(--brand-line)' : 'color-mix(in srgb, var(--ink2) 35%, transparent)', l: big ? clockText(n) : '' }; });
    o.rsGoT = U.screen === 'play' ? 'Start rest' : 'Done'; o.rsGo = () => U.screen === 'play' ? act.startRest(seconds) : act.show({ restOf: '' }); o.rsMore = act.restMore; o.rsSkip = act.skipRest;
    o.chOn = S.chime; o.chOff = !S.chime; o.chFlip = act.flipChime;
  }

  /* One sheet to choose from: a move to swap in, moves to add, or what a day of someone's own program is. */
  const day = U.picking && !U.picking.workout ? U.picking.day ?? -1 : -1, date = U.picking ? U.picking.date : '', forDay = day >= 0 || !!date, chosen = date ? T.plannedFor(S, date) : U.plan.on[day];
  o.swOn = !!U.swap || U.adding || forDay; o.swX = () => act.show({ swap: '', adding: false, picking: null }); o.swAdd = U.adding; o.swBtns = [];
  if (o.swOn) {
    const F = U.swapFilters, filters = ['level', 'muscles', 'gear', 'type'].reduce((n, key) => n + F[key].length, 0) + (T.wholeRange('length', F.length) ? 0 : 1);
    const find = U.find.trim(), open = T.search(S, (date ? T.listedWorkouts(S) : forDay ? S.myWorkouts.concat(WORKOUTS.filter((w) => !w.part)) : T.allMoves(S)).filter((m) => m.name !== U.swap), F, find), best = U.adding || forDay ? [] : T.alternatives(S, U.swap, U.among).filter((n) => open.some((m) => m.name === n)), names = (list) => list.map((m) => m.name);
    const dayRow = (n) => { const w = T.workoutNamed(S, n), first = T.moveNamed(w.moves[0]); return { n, ok: chosen === n, s: `${w.minutes} min · ${w.level} · ${T.shortGear(w.gear)}`, o: '1', fig: picture(first), bg: tint(moveColor(first)), pick: () => date ? act.setDate(date, n) : act.setProgramDay(day, n) }; };
    const row = (n) => {
      const m = T.moveNamed(n), ok = U.adding && U.draft.moves.includes(n), here = !U.adding && U.among.includes(n);
      return { n, ok, s: here ? 'Already in this workout' : `${muscleText(muscleTags(musclesOf(m)))} · ${T.gearText(m.gear)}`, o: here ? '.5' : '1', fig: picture(m), bg: tint(moveColor(m)),
        pick: () => U.adding ? act.toggleMove(n) : here ? act.say('Already in this workout') : U.screen === 'build' ? act.swapDraft(U.swap, n) : act.swapMove(U.swap, n) };
    };
    o.swS = U.find; o.swType = (e) => { act.show({ find: e.target.value }); act.listTop(); };
    o.swGroups = (find || U.adding || forDay ? [['', names(open)]] : [['Suggested', best], ['All exercises', names(open).filter((n) => !best.includes(n))]]).filter(([, list]) => list.length).map(([t, list]) => ({ t, rows: list.map(forDay ? dayRow : row) })); o.swNone = !o.swGroups.length;
    [o.swL, o.swB, o.swC] = filterButton(filters); o.swF = () => act.show({ filtersOpen: true });
    if (U.filtersOpen) {
      moveFilters(o, F, flipIn(F, (swapFilters) => act.show({ swapFilters })));
      Object.assign(o, { sheet: true, tabProgs: false, notProgs: true, rulers: forDay ? [ruler('length', F.length, (length) => act.show({ swapFilters: { ...F, length } }))] : [], show: `Show ${plural(open.length, forDay ? 'workout' : 'exercise')}`, closeF: () => act.show({ filtersOpen: false }), clearF: () => act.show({ swapFilters: T.NO_FILTERS }) });
    }
    o.swP = forDay ? 'Workout or muscle' : 'Exercise or muscle';
    if (U.adding) o.swBtns = [{ t: 'Make my own exercise', go: act.makeMove }];
    if (forDay && !date) o.swBtns = [{ t: 'Rest day', go: () => act.setProgramDay(day, '') }, { t: S.myWorkouts.some((w) => w.name === U.plan.on[day]) ? 'Edit exercises' : 'My own exercises', go: () => act.ownDay(day) }];
    o.swT = date ? longDate(date) : forDay ? FULL_DAYS[day] : U.adding ? 'Add exercises' : `Swap ${U.swap.toLowerCase()}`; o.swDone = `Done, ${plural(U.draft.moves.length, 'exercise')}`;
  }

  /* A move that isn't in the library */
  o.mkOn = !!U.making; o.mkX = () => act.show({ making: null });
  if (o.mkOn) {
    const M = U.making, set = (more) => act.show({ making: { ...M, ...more } });
    o.mkN = M.name; o.mkType = (e) => set({ name: e.target.value }); o.mkSave = act.saveMove;
    o.mkMu = chips(Object.values(MUSCLES), (t) => M.muscles.some((m) => MUSCLES[m] === t), (t) => { const key = Object.keys(MUSCLES).find((m) => MUSCLES[m] === t); set({ muscles: M.muscles.includes(key) ? M.muscles.filter((m) => m !== key) : M.muscles.concat(key) }); });
    o.mkG = chips(['No gear', 'Dumbbells', 'Kettlebell', 'Barbell', 'Band', 'Machine'], (t) => t === M.gear, (gear) => set({ gear }));
    o.mkC = segments(['Reps', 'Time'], M.timed ? 'Time' : 'Reps', (t) => set({ timed: t === 'Time' }));
  }

  /* A day of the plan: what can change about it */
  o.dmOn = !!U.dayMenu; o.dmX = () => act.show({ dayMenu: '' });
  if (o.dmOn) {
    const d = U.dayMenu, name = FULL_DAYS[weekday(d)], now = T.plannedFor(S, d), usual = T.programDay(S, d), then = (f) => () => { act.show({ dayMenu: '' }); f(); };
    o.dmT = d === today ? 'Today' : longDate(d); o.dmS = now || 'Rest';
    o.dmGroups = [{ t: d === today ? 'Only today' : 'Only this day', rows: [{ t: now ? 'Pick another workout' : 'Pick a workout', go: () => act.pickDate(d) }, ...(now ? [{ t: 'Rest', go: () => act.setDate(d, '') }] : []), ...(usual && usual !== now ? [{ t: `Back to ${usual}`, go: () => act.setDate(d, usual) }] : [])] },
      ...(customOn(S) ? [{ t: `Every ${name}`, rows: [{ t: 'Change workout or length', go: then(() => act.editDays([weekday(d)])) }, { t: 'Switch with another day', go: then(act.openTrade) }] }] : [])];
  }

  /* Workouts of the custom plan trading days */
  o.trOn = !!U.trading && !!S.custom; o.trX = () => act.show({ trading: null });
  if (o.trOn) {
    const { on, workouts } = S.custom.program, { day } = U.trading;
    o.trHint = day === null ? 'Tap the day to move.' : `Now tap the day to switch ${FULL_DAYS[day]} with.`;
    o.trRows = FULL_DAYS.map((t, d) => { const w = on.includes(d) && T.workoutNamed(S, workouts[on.indexOf(d)]), picked = d === day; return { t, n: w ? w.name : 'Rest', s: w ? `${w.minutes} min` : '', on: picked, b: w ? tint(w.color) : 'var(--fill)', c: w ? dark(w.color) : INK2, ring: picked ? 'inset 0 0 0 2.5px var(--brand-line)' : 'none', pick: () => act.tradeDay(d) }; });
  }

  /* Changing a weekday of the custom plan */
  o.edOn = !!U.editing && !!S.custom; o.edX = () => act.show({ editing: null });
  if (o.edOn) {
    const { on, area, minutes, was } = U.editing, set = (more) => act.show({ editing: { ...U.editing, ...more } }), word = (key) => key === 'rest' ? 'Rest' : key === 'only' ? 'As it is' : areaName(key);
    const only = S.custom.program.on.every((d) => on.includes(d)), keys = (was === 'only' ? ['only'] : []).concat(DAY_AREAS).filter((key) => key !== 'rest' || !only);
    const day = area === 'rest' ? null : changeDays(S, on, area, minutes), w = day && day.workouts.find((x) => x.name === day.program.workouts[day.program.on.indexOf(on[0])]);
    o.edT = everyDay(on).replace(/^e/, 'E'); o.edKinds = chips(keys.map(word), (t) => t === word(area), (t) => set({ area: keys.find((key) => word(key) === t) }));
    o.edTrain = !!w; o.edTm = String(minutes); o.edTmT = minutesText(minutes); o.edTmX = place(minutes, 10, 120); o.edTicks = minuteTicks(minutes, INK2, 10); o.edSet = (e) => set({ minutes: +e.target.value });
    if (w) { o.edMoves = w.moves.map((n, i) => `${i ? n.toLowerCase() : n}`).join(', '); o.edShort = w.minutes < minutes ? `This comes to ${minutesText(w.minutes)} with your equipment` : ''; }
    o.edSave = act.saveDays;
  }

  /* The weight or band of one set */
  o.wtOn = U.weighing >= 0 && U.screen === 'play' && !act.warming(); o.wtX = () => act.show({ weighing: -1 });
  if (o.wtOn) {
    const { name } = S.run.items[S.run.at], now = act.setsOf(S.run.at)[U.weighing].weight;
    o.wtT = `Set ${U.weighing + 1}`; o.wtN = name;
    o.wtRows = T.weightsFor(S, name).map((w) => ({ t: weightName(S, w), on: w === now, b: w === now ? BRAND : 'var(--fill)', c: w === now ? ON_BRAND : INK, pick: () => act.setWeight(U.weighing, w) }));
  }

  o.pkOn = !!U.picking && !!U.picking.workout; o.pkX = () => act.show({ picking: null });
  if (o.pkOn) {
    o.pkT = 'Which day?';
    o.pkRows = Array.from({ length: 14 }, (_, i) => addDays(today, i)).map((d, i) => { const now = T.plannedFor(S, d); return { t: i ? `${FULL_DAYS[weekday(d)]}, ${shortDate(d)}` : 'Today', s: now === U.picking.workout ? '' : now || 'Rest', on: now === U.picking.workout, pick: () => act.planDay(d, U.picking.workout) }; });
  }

  const rows = U.day ? S.sessions.filter((s) => s.date === U.day) : [];
  o.dayOn = rows.length > 0; o.dayX = () => act.show({ day: '' });
  if (o.dayOn) {
    o.dayT = longDate(U.day);
    o.dayRows = rows.map((s) => ({ t: s.name, s: minutesText(s.minutes), moves: (s.warm ? [{ n: 'Warm-up', d: `${minutesText(s.warm.minutes)} ${(Object.values(WARM_UPS).find((x) => x.kind === s.warm.kind) || WARM_UPS.Any).text}` }] : []).concat((s.moves || []).map((m) => ({ n: m.name, d: setsLine(S, m.sets) }))), time: () => act.editTime(s), cut: () => act.deleteSession(s) }));
  }

  o.tmOn = !!U.timing;
  if (U.timing) {
    const { n } = U.timing, max = Math.max(120, Math.ceil(n / 30) * 30), every = max > 240 ? 60 : 30, set = (m) => act.show({ timing: { ...U.timing, n: Math.min(max, Math.max(1, m)) } });
    o.te = { t: minutesText(n), v: String(n), max: String(max), x: place(n, 0, max), set: (e) => set(+e.target.value), less: () => set(n - 1), more: () => set(n + 1), save: act.saveTime, close: () => act.show({ timing: null }),
      ticks: Array.from({ length: max / 5 + 1 }, (_, i) => { const at = i * 5, big = at % every === 0; return { x: place(at, 0, max), h: big ? '20px' : '11px', c: at <= n ? 'var(--brand-line)' : 'color-mix(in srgb, var(--ink) 30%, transparent)', l: big ? String(at) : '' }; }) };
  }

  o.askOn = !!U.ask; o.askX = () => act.show({ ask: null });
  if (U.ask) { o.askT = U.ask.title; o.askS = U.ask.text || ''; o.askB = U.ask.buttons.map((b, i) => ({ t: b.text, main: !i, side: !!i, go: () => { act.show({ ask: null }); if (b.run) b.run(); } })); }
  o.toast = U.toast;
}

export function values(S, U, act) {
  const today = dayKey(), o = { [`is_${U.screen}`]: true, go: {}, back: act.back, startQuiz: () => act.go('quiz', { question: 0 }), startToday: act.startToday, seePlan: () => act.go('plan') };
  ['home', 'plan', 'lib', 'data', 'settings', 'themes', 'gear', 'me', 'qa', 'badges', 'health', 'warm', 'link'].forEach((k) => { o.go[k] = () => act.go(k); });
  o.go.build = act.newWorkout; o.go.myp = act.newProgram; o.go.log = () => act.show({ quick: 'menu' });
  const streak = weekStreak(S.sessions, today); o.streakT = plural(streak, 'week');
  o.warmT = o.warmT || (!S.warm ? 'Off' : T.cardioFirst(S) ? warmText(S) : 'A few easy exercises');
  toggle(o, 'warm', S.warm); o.flipWarm = () => act.save({ warm: !S.warm });
  SCREENS[U.screen](o, S, U, act, today);
  overlays(o, S, U, act, today);
  return o;
}
