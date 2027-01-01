// Runs the app: keeps the saved data (S) and what is open now (U), does what taps ask for, and draws the screen again.
import { connection, planAhead } from './connect.js';
import { areaOn, changeDays, clearOld, editPlan, grow, isStale, makePlan, tradeDays, usualDays, mendWeeks } from './custom.js';
import { WARM_UPS } from './activities.js';
import { readWishes } from './wishes.js';
import { FULL_DAYS, dayKey, longDate, mondayOf, shortDate, weekday } from './dates.js';
import { frame } from './figure.js';
import { isPerfectWeek, newBadges } from './history.js';
import { values, todayPlan } from './screens.js';
import * as Sound from './sound.js';
import { backupText, load, readBackup, save } from './store.js';
import * as T from './training.js';
import { bringBack, keepHarder, leaveOut, takeBack } from './harder.js';
import { upgrade } from './upgrade.js';
import { mount, setValue } from './view.js';
import { THEMES } from './themes.js';

const root = document.querySelector('#app');
const draw = mount(document.querySelector('#screens'), root);
const { NO_FILTERS } = T;
/* A workout being edited. `sets` goes with `moves`, and `aims` has the sets with their own reps or rest. */
const emptyDraft = () => ({ name: '', moves: [], sets: [], aims: {}, was: '' });
const draftOf = (w) => ({ name: w.name, moves: w.moves.slice(), sets: w.moves.map((_, i) => (w.sets && w.sets[i]) || 3), aims: w.aims || {}, was: w.name });
const emptyPlan = () => ({ name: '', weeks: 6, on: {}, was: '' });
const DEMO_MS = 2800, STILL = 0.48;

let S = load();
T.knowMoves(S);
const U = {
  screen: 'welcome', trail: [], question: 0, ahead: 0, tab: 'Exercises', words: '', filters: NO_FILTERS, filtersOpen: false,
  move: '', workout: '', program: '', week: 0, draft: emptyDraft(), plan: emptyPlan(), f: STILL, demo: null, muscles: false, tips: false,
  quick: '', logMinutes: 30, timing: null, restOf: '', rest: null, picking: null, day: '', planDay: '', planMonth: 0, ask: null, toast: '', paste: '', finished: '', won: null,
  more: false, extra: false, swap: '', adding: false, after: '', making: null, fitting: '', among: [], find: '', swapFilters: NO_FILTERS, trading: null, dayMenu: '', editing: null, weighing: -1, setAt: -1, listOn: false, hold: null, answer: '',
  before: null, beforeHarder: {}, changes: [], open: [],
  span: '', month: 0, chart: '', shelf: 'db', newDumbbell: '', newKettlebell: '', code: '',
};
const tracker = connection({ sessions: () => S.sessions, plan: (today) => planAhead(S, today), changed: () => render() });

/* ---------- Drawing ---------- */
let waiting = false;
function render() {
  if (waiting) return;
  waiting = true;
  queueMicrotask(() => {
    waiting = false;
    const theme = THEMES.find((t) => t.id === S.theme) || THEMES[0];
    document.documentElement.dataset.theme = theme.id;
    document.documentElement.style.colorScheme = theme.dark ? 'dark' : 'light';
    document.querySelector('meta[name=theme-color]').content = theme.paper;
    draw(values(S, U, act));
  });
}
const scroller = () => root.querySelector('[data-scroll]');
const scrollTo = (y) => queueMicrotask(() => { const el = scroller(); if (el) el.scrollTop = y; });

/* The button of the workout being edited, when it is off the side of the screen. */
const showChip = () => queueMicrotask(() => { const el = root.querySelector('.chip-line [aria-pressed="true"]'); if (el) el.parentNode.scrollLeft = el.offsetLeft - (el.parentNode.clientWidth - el.offsetWidth) / 2; });

/* The looping demo only moves the lines of the drawing, not the whole screen. */
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
let demoStart = Date.now();
setInterval(() => {
  if (document.hidden || U.muscles || !['detail', 'play'].includes(U.screen) || !act.playing()) return;
  const svg = root.querySelector('svg[aria-label^="Looping demo"]');
  if (!svg) return;
  U.f = (Date.now() - demoStart) % DEMO_MS / DEMO_MS;
  const name = U.screen === 'play' ? S.run.items[S.run.at].name : U.move;
  const lines = frame(T.moveNamed(name), U.f);
  if (svg.children.length === lines.length) lines.forEach((line, i) => setValue(svg.children[i], 'points', line.p));
}, 40);

let toastTimer;
function toast(text) {
  clearTimeout(toastTimer);
  act.show({ toast: text });
  toastTimer = setTimeout(() => act.show({ toast: '' }), 2600);
}
let warned = false;
function keep(more) {
  Object.assign(S, more);
  if (!save(S) && !warned) { warned = true; toast('This phone couldn’t save. Free up some space.'); }
  tracker.saved();
  render();
}
const ask = (title, text, ...buttons) => act.show({ toast: '', ask: { title, text, buttons } });

/* ---------- Saving workouts ---------- */
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
/* Adds finished workouts, keeps any badge or perfect week they earned, and says which badge is new. */
function addSessions(list) {
  S.sessions = S.sessions.concat(list.map((s) => ({ id: newId(), ...s }))).sort((a, b) => a.at < b.at ? -1 : 1);
  list.forEach((s) => { const week = mondayOf(s.date); if (!S.perfect.includes(week) && isPerfectWeek(S, week)) S.perfect.push(week); });
  return earnBadges();
}
function earnBadges() {
  const won = newBadges(S);
  won.forEach((b) => { S.badges[b.title] = dayKey(); });
  return won.map((b) => ({ ...b, earned: true }))[0] || null;
}
const badgeToast = (won, otherwise) => toast(won ? `You earned the ${won.title} badge` : otherwise);
/* Noon of a day, for things logged without a time. */
const noon = (date) => new Date(`${date}T12:00:00`).toISOString();

/* ---------- Names of a person's own workouts and programs ---------- */
function freeName(wanted, taken, was) {
  let name = wanted, n = 2;
  while (name !== was && taken.includes(name)) name = `${wanted} ${n++}`;
  return name;
}
const swapKeys = (days, change) => Object.fromEntries(Object.entries(days).flatMap(([key, name]) => { const next = change(name); return next === null ? [] : [[key, next]]; }));

/* ---------- Everything a tap can do ---------- */
const act = {
  show(more) { Object.assign(U, more); render(); },
  save: keep,
  /* The list in a sheet, back at its start. */
  listTop() { queueMicrotask(() => { const el = root.querySelector('.sheet .run-list'); if (el) el.scrollTop = 0; }); },
  go(screen, more = {}) {
    const el = scroller();
    if (screen !== U.screen || more.workout || more.move) U.trail = U.trail.concat({ screen: U.screen, y: el ? el.scrollTop : 0, move: U.move, among: U.among, workout: U.workout, program: U.program, tab: U.tab, planDay: U.planDay, planMonth: U.planMonth }).slice(-12);
    Object.assign(U, { filtersOpen: false, quick: '', restOf: '', swap: '', adding: false, making: null, fitting: '', trading: null, dayMenu: '', editing: null, weighing: -1, listOn: false, extra: false, picking: null, day: '', planDay: '', planMonth: 0, demo: null, f: STILL, tips: false, muscles: screen === 'play' && U.muscles }, more, { screen });
    demoStart = Date.now();
    render();
    scrollTo(0);
  },
  /* Back to the last screen that still makes sense: never into setup, a finished workout or something deleted. */
  back(leave) {
    let to;
    if (U.screen === 'build' && leave !== true && act.edited()) { ask('Save your changes?', '', { text: 'Save', run: act.saveWorkout }, { text: 'Don’t save', run: () => act.back(true) }); return; }
    if (U.screen === 'build' && U.draft.day !== undefined) U.draft = emptyDraft();
    do { to = U.trail.pop(); } while (to && ((to.screen === 'play' && !S.run) || to.screen === 'done' || (S.ready && ['welcome', 'quiz'].includes(to.screen))
      || (to.screen === 'wdetail' && !T.workoutNamed(S, to.workout)) || (to.screen === 'prog' && !T.programNamed(S, to.program))));
    const { y = 0, ...open } = to || { screen: S.ready ? 'home' : 'welcome' };
    Object.assign(U, { quick: '', restOf: '', swap: '', adding: false, making: null, fitting: '', trading: null, dayMenu: '', editing: null, weighing: -1, listOn: false, picking: null, demo: null, f: STILL, tips: false }, open);
    render();
    scrollTo(y);
  },

  /* Setup and My plan */
  answer(key, value) { keep({ [key]: key === 'days' ? +value : value, ...(key === 'where' ? { place: value === 'At the gym' ? 'Gym' : 'Home' } : {}) }); },
  ask(question) { act.show({ question }); scrollTo(0); },
  say: toast,
  finishSetup() {
    S.custom = makePlan(S);
    keep({ ready: true });
    U.trail = [];
    act.seeCustom();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  },
  /* Shows the whole custom plan. It only starts from the button there. */
  seeCustom() { act.go('prog', { program: S.custom.program.name, week: 0, ahead: 0 }); },
  /* The custom plan: made the first time, then made again from the new answers. It starts over from today, and logged workouts stay. */
  customPlan(remake = false) {
    const mine = !!S.custom && !!S.program && S.program.name === S.custom.program.name;
    if (remake || isStale(S)) {
      /* Asking for a move that was swapped away brings it back. */
      if (S.custom && (S.custom.ask || '') !== S.ask) readWishes(S.ask).want.filter((x) => x.moves.every((n) => S.out[n])).forEach((x) => Object.assign(S, bringBack(S, x.moves[0])));
      S.custom = makePlan(S);
      if (mine) Object.assign(S, T.startProgram(S, S.custom.program.name, dayKey()));
      else S.changed = Object.fromEntries(Object.entries(S.changed).filter(([, name]) => !name || T.workoutNamed(S, name)));
      keep();
    }
    act.seeCustom();
    if (mine) toast('Plan updated');
  },
  /* Trains more or fewer days than planned: change the plan, or leave it alone for four weeks. */
  fitDays(days) {
    if (days) { S.days = days; S.custom = usualDays(S.custom); act.customPlan(true); return; }
    keep({ custom: { ...S.custom, asked: dayKey() } });
  },
  deleteCustom() {
    ask(`Delete ${S.custom.program.name}?`, 'Your past workouts stay.', { text: 'Delete', run() {
      const names = S.custom.workouts.map((w) => w.name);
      if (S.program && S.program.name === S.custom.program.name) S.program = null;
      S.changed = swapKeys(S.changed, (x) => names.includes(x) ? null : x);
      S.liked = S.liked.filter((x) => !names.includes(x));
      keep({ custom: null });
      act.go('lib', { tab: 'Programs' });
    } }, { text: 'Keep it' });
  },

  /* The plan */
  /* Plan, on the first day there is something to do. */
  showStart() {
    const now = new Date(), day = Array.from({ length: 14 }, (_, i) => dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 12))).find((d) => T.plannedFor(S, d) && !S.sessions.some((s) => s.date === d)) || dayKey();
    act.go('plan', { planDay: day, planMonth: day.slice(0, 7) === dayKey().slice(0, 7) ? 0 : 1 });
  },
  startProgram(name) {
    const start = () => { keep(T.startProgram(S, name, dayKey())); act.showStart(); };
    const old = S.program && T.programNamed(S, S.program.name), week = T.weekNumber(S, dayKey());
    if (old && old.name !== name && week > 1 && week <= T.lastWeek(old)) ask(`Switch to ${name}?`, `This ends ${old.name} in week ${week}. Your past workouts stay.`, { text: 'Switch', run: start }, { text: 'Keep my program' });
    else start();
  },
  /* Everything that can change about a day: only this one, or every week. */
  openDayMenu(date) { act.show({ dayMenu: date }); },
  /* Another workout on one day, or '' for rest. */
  setDate(date, name) {
    const changed = { ...S.changed, [date]: name };
    if (name === T.programDay(S, date)) delete changed[date];
    if (date === dayKey()) S.minutes = null;
    Object.assign(U, { picking: null, dayMenu: '' });
    keep({ changed });
    toast('Plan updated');
  },
  pickDate(date) { act.show({ dayMenu: '', picking: { date }, find: '', swapFilters: NO_FILTERS, filtersOpen: false }); },
  /* Changing what a weekday of the custom plan is, and how long. It stays that way until it is changed again. */
  editDays(on, minutes) {
    const area = areaOn(S.custom, on[0]), w = S.custom.workouts.find((x) => x.name === S.custom.program.workouts[S.custom.program.on.indexOf(on[0])]);
    act.show({ editing: { on, area: area === 'rest' ? 'full' : area, minutes: minutes || (w ? w.minutes : T.lengthOf(S)), was: area } });
  },
  saveDays() {
    const { on, area, minutes } = U.editing, today = dayKey();
    S.custom = changeDays(S, on, area, minutes);
    /* One-time swaps on those days make way, and so do ones for a workout that is gone. */
    S.changed = Object.fromEntries(Object.entries(S.changed).filter(([d, name]) => (d < today || !on.includes(weekday(d))) && (!name || T.workoutNamed(S, name))));
    S.liked = S.liked.filter((name) => T.workoutNamed(S, name));
    if (on.includes(weekday(today))) S.minutes = null;
    U.editing = null;
    keep();
    if (U.screen === 'wdetail' && !T.workoutNamed(S, U.workout)) act.back();
    toast('Plan updated');
  },
  /* Two weekdays of the custom plan trade places for good: tap one, then the other. */
  openTrade() { act.show({ trading: { day: null } }); },
  tradeDay(day) {
    const first = U.trading.day, today = dayKey();
    if (first === null || first === day) { act.show({ trading: { day: first === day ? null : day } }); return; }
    S.custom = tradeDays(S.custom, first, day);
    S.changed = Object.fromEntries(Object.entries(S.changed).filter(([d]) => d < today || ![first, day].includes(weekday(d))));
    if ([first, day].includes(weekday(today))) S.minutes = null;
    U.trading = { day: null };
    keep();
  },
  planDay(date, name) {
    keep({ changed: { ...S.changed, [date]: name } });
    act.show({ picking: null });
    toast(`Added to ${date === dayKey() ? 'today' : shortDate(date)}`);
  },

  /* The library */
  clearFilters() { act.show({ filters: NO_FILTERS, words: '' }); },
  showDoable() { act.go('lib', { words: '', filters: { ...NO_FILTERS, gear: T.ownGear(S, 'Home'), onlyMine: true } }); },
  useInstead(name, other) {
    if (U.screen !== 'play') { act.go('detail', { move: other }); return; }
    const { run } = S;
    delete run.log[run.at];
    run.items[run.at] = { ...run.items[run.at], name: other, aims: undefined };
    keep();
  },

  /* A person's own workouts and programs */
  newWorkout() { act.go('build', U.draft.was ? { draft: emptyDraft() } : {}); },
  /* Choosing what a day of someone's own program is: a workout, rest, or moves they pick, which become a workout of theirs. */
  openDay(day) { act.show({ picking: { day }, find: '', swapFilters: NO_FILTERS, filtersOpen: false }); },
  ownDay(day) {
    const w = S.myWorkouts.find((x) => x.name === U.plan.on[day]);
    act.go('build', { adding: !w, find: '', swapFilters: NO_FILTERS, draft: { ...(w ? draftOf(w) : { ...emptyDraft(), name: `${FULL_DAYS[day]} workout` }), day } });
  },
  /* A move that isn't in the library. It goes straight into the workout being edited. */
  makeMove() { act.show({ making: { name: U.find.trim(), muscles: [], gear: 'No gear', timed: false } }); },
  saveMove() {
    const name = U.making.name.trim();
    if (!name || !U.making.muscles.length) { toast(name ? 'Pick a muscle' : 'Name it first'); return; }
    if (T.allMoves(S).some((m) => m.name.toLowerCase() === name.toLowerCase())) { toast('There is already one called that'); return; }
    if (T.moveNamed(name) && !T.moveNamed(name).own) { toast('Pick another name'); return; }
    keep({ myMoves: [T.ownMove({ ...U.making, name }), ...S.myMoves.filter((m) => m.name !== name)] });
    T.knowMoves(S);
    Object.assign(U, { making: null, find: '', swapFilters: NO_FILTERS });
    if (!U.draft.moves.includes(name)) act.toggleMove(name); else render();
  },
  deleteMove(name) {
    ask(`Delete ${name}?`, 'Workouts that have it keep it.', { text: 'Delete', run() {
      keep({ myMoves: S.myMoves.map((m) => m.name === name ? { ...m, gone: true } : m) });
      T.knowMoves(S);
      act.back();
    } }, { text: 'Keep it' });
  },
  editWorkout(w) { act.go('build', { draft: draftOf(w) }); showChip(); },
  /* The custom plan's workouts in the editor, starting with the one given. */
  editPlanWorkouts(name) {
    const { workouts, program } = S.custom;
    act.editWorkout(workouts.find((w) => w.name === name) || workouts.find((w) => w.name === program.workouts[0]));
  },
  /* On to another workout of the plan. What was changed in this one is saved first. */
  switchWorkout(name) {
    const { moves, was } = U.draft, w = S.custom.workouts.find((x) => x.name === was);
    if (name === was) return;
    if (!moves.length) { toast('Add an exercise first'); return; }
    if (JSON.stringify(U.draft) !== JSON.stringify(draftOf(w))) act.savePlanWorkout();
    const next = S.custom.workouts.find((x) => x.name === name);
    act.show({ draft: draftOf(next) });
    scrollTo(0);
    showChip();
  },
  /* Has the workout in the editor changed since it was opened? */
  edited(but = {}) {
    const { day, ...now } = { ...U.draft, ...but }, w = now.was ? T.workoutNamed(S, now.was) : null;
    return w ? JSON.stringify(now) !== JSON.stringify(draftOf(w)) : day !== undefined && now.moves.length > 0;
  },
  /* Some places earlier or later in the workout. */
  shiftMove(name, by) {
    const { draft } = U, at = draft.moves.indexOf(name), to = at + by, put = (list) => { const next = list.slice(); next.splice(to, 0, ...next.splice(at, 1)); return next; };
    if (to >= 0 && to < draft.moves.length) act.show({ draft: { ...draft, moves: put(draft.moves), sets: put(draft.sets) } });
  },
  /* Dragging a move by its handle. The rows only slide while the finger is down, and the order changes when it lifts. */
  dragMove(name, e) {
    if (e.button) return;
    e.preventDefault();
    const handle = e.currentTarget, el = scroller(), at = U.draft.moves.indexOf(name);
    let y = e.clientY, to = at, rows = null, timer = 0;
    act.show({ fitting: '' });
    const place = () => {
      /* Measured once the open row has closed, from the top of the list so scrolling doesn't matter. */
      if (!rows) { const top = el.getBoundingClientRect().top - el.scrollTop; rows = [...el.querySelectorAll('.drop')].map((row) => { const box = row.getBoundingClientRect(); return { row, top: box.top - top, h: box.height }; }); rows[at].row.classList.add('dragged'); }
      const mine = rows[at], middle = y - el.getBoundingClientRect().top + el.scrollTop, first = rows[0].top, last = rows[rows.length - 1], start = Math.min(last.top + last.h - mine.h, Math.max(first, middle - mine.h / 2)), center = start + mine.h / 2;
      to = rows.filter((x, i) => i !== at && x.top + x.h / 2 + (i > at ? -mine.h / 2 : mine.h / 2) < center).length;
      rows.forEach((x, i) => { x.row.style.transform = i === at ? `translateY(${start - mine.top}px)` : i > at && i <= to ? `translateY(${-mine.h}px)` : i < at && i >= to ? `translateY(${mine.h}px)` : ''; });
    };
    const move = (x) => { y = x.clientY; place(); };
    const end = (x) => {
      clearInterval(timer);
      ['pointermove', 'pointerup', 'pointercancel'].forEach((type, i) => handle.removeEventListener(type, i ? end : move));
      if (rows) rows.forEach(({ row }) => { row.style.transform = ''; row.classList.remove('dragged'); });
      if (x.type === 'pointerup' && to !== at) act.shiftMove(name, to - at);
    };
    try { handle.setPointerCapture(e.pointerId); } catch { /* The finger already lifted. */ }
    handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', end); handle.addEventListener('pointercancel', end);
    /* Near the top or bottom of the screen the list scrolls along. */
    timer = setInterval(() => { const box = el.getBoundingClientRect(), by = y < box.top + 70 ? -8 : y > box.bottom - 70 ? 8 : 0; if (by && rows) { el.scrollTop += by; place(); } }, 16);
    queueMicrotask(() => queueMicrotask(place));
  },
  /* A move goes into the workout being edited, or out of it. */
  toggleMove(name) {
    const { draft } = U, at = draft.moves.indexOf(name), moves = draft.moves.slice(), sets = draft.sets.slice();
    if (at >= 0) { moves.splice(at, 1); sets.splice(at, 1); } else {
      const to = moves.includes(U.after) ? moves.indexOf(U.after) + 1 : moves.length;
      moves.splice(to, 0, name); sets.splice(to, 0, 3);
      if (U.after) U.after = name;
    }
    act.show({ draft: { ...draft, moves, sets } });
  },
  /* One set of a move in the editor. Picking reps for one fixes the others as they are. What is picked for the first set goes for every set that was the same. */
  aimSet(name, k, more) {
    const { draft } = U, n = draft.sets[draft.moves.indexOf(name)], now = draft.aims[name] || [], [key] = Object.keys(more);
    const list = Array.from({ length: n }, (_, i) => ({ ...(more.reps ? { reps: T.repsNow(S, name) } : {}), ...now[i] })), was = list[0][key];
    act.show({ draft: { ...draft, aims: { ...draft.aims, [name]: list.map((x, i) => i === k || (!k && x[key] === was) ? { ...x, ...more } : x) } } });
  },
  /* One set more, the same as the last one, or one less. */
  addSet(name) { act.setSets(name, 1, (list) => list.concat({ ...list[list.length - 1] })); },
  cutSet(name, k) { act.setSets(name, -1, (list) => list.filter((_, i) => i !== k)); },
  setSets(name, by, change) {
    const { draft } = U, at = draft.moves.indexOf(name), now = draft.aims[name], sets = draft.sets.map((x, i) => i === at ? x + by : x);
    act.show({ draft: { ...draft, sets, aims: now ? { ...draft.aims, [name]: change(now) } : draft.aims } });
  },
  draftAims() { const { moves, aims } = U.draft; return Object.fromEntries(Object.entries(aims).filter(([n]) => moves.includes(n))); },
  savePlanWorkout() {
    const { moves, sets, was } = U.draft, name = freeName(U.draft.name.trim() || was, T.allWorkouts(S).map((w) => w.name), was), rename = (x) => x === was ? name : x;
    moves.filter((n) => S.out[n]).forEach((n) => Object.assign(S, bringBack(S, n)));
    S.custom = editPlan(S, was, name, moves, sets, act.draftAims());
    U.trail = U.trail.map((x) => x.workout === was ? { ...x, workout: name } : x);
    S.myPrograms = S.myPrograms.map((p) => ({ ...p, workouts: p.workouts.map(rename) }));
    S.changed = swapKeys(S.changed, rename);
    S.liked = S.liked.map(rename);
    keep();
  },
  saveWorkout() {
    const { moves, sets, was } = U.draft;
    if (!moves.length) { toast('Add an exercise first'); return; }
    if (S.custom && S.custom.workouts.some((w) => w.name === was)) {
      act.savePlanWorkout();
      U.draft = emptyDraft();
      act.back();
      toast('Saved');
      return;
    }
    const name = freeName(U.draft.name.trim() || 'My workout', T.allWorkouts(S).map((w) => w.name), was);
    const aims = act.draftAims(), workout = { name, type: 'My workout', minutes: T.guessMinutes(S, moves, sets, aims), color: 'lilac', about: 'Made by you.', moves, sets, aims, ...T.combined(moves.map(T.moveNamed)), mine: true };
    const rename = (x) => x === was ? name : x;
    /* A move put in by hand is wanted again. */
    moves.filter((n) => S.out[n]).forEach((n) => Object.assign(S, bringBack(S, n)));
    S.myWorkouts = [workout, ...S.myWorkouts.filter((w) => w.name !== was)];
    if (was) {
      S.myPrograms = S.myPrograms.map((p) => ({ ...p, workouts: p.workouts.map(rename) }));
      S.changed = swapKeys(S.changed, rename);
      S.liked = S.liked.map(rename);
    }
    const won = earnBadges();
    U.plan = { ...U.plan, on: { ...swapKeys(U.plan.on, rename), ...(U.draft.day === undefined ? {} : { [U.draft.day]: name }) } };
    keep();
    if (U.draft.day !== undefined) {
      U.draft = emptyDraft();
      while (U.trail.length && U.trail[U.trail.length - 1].screen !== 'myp') U.trail.pop();
      if (U.trail.length) act.back(); else act.go('myp');
      badgeToast(won, 'Saved');
      return;
    }
    U.draft = emptyDraft();
    if (was) { U.trail = U.trail.map((x) => x.workout === was ? { ...x, workout: name } : x); act.back(); } else act.go('wdetail', { workout: name });
    badgeToast(won, 'Saved');
  },
  deleteWorkout(w) {
    ask(`Delete ${w.name}?`, 'Your past workouts stay.', { text: 'Delete', run() {
      const drop = (x) => x === w.name ? null : x;
      S.myWorkouts = S.myWorkouts.filter((x) => x.name !== w.name);
      S.changed = swapKeys(S.changed, drop);
      S.liked = S.liked.filter((x) => x !== w.name);
      S.myPrograms = S.myPrograms.map((p) => withDays(p, swapKeys(Object.fromEntries(p.on.map((d, i) => [d, p.workouts[i]])), drop))).filter(Boolean);
      U.plan = { ...U.plan, on: swapKeys(U.plan.on, drop) };
      if (S.program && !T.programNamed(S, S.program.name)) S.program = null;
      keep();
      act.go('lib', { tab: 'Workouts' });
    } }, { text: 'Keep it' });
  },
  newProgram() { act.go('myp', U.plan.was ? { plan: emptyPlan() } : {}); },
  editProgram(p) { act.go('myp', { plan: { name: p.name, weeks: p.weeks, on: Object.fromEntries(p.on.map((d, i) => [d, p.workouts[i]])), was: p.name } }); },
  setProgramDay(day, name) {
    const on = { ...U.plan.on };
    if (name) on[day] = name; else delete on[day];
    act.show({ plan: { ...U.plan, on }, picking: null });
  },
  saveProgram() {
    const { on, weeks, was } = U.plan;
    if (!Object.keys(on).length) return;
    const name = freeName(U.plan.name.trim() || 'My program', T.allPrograms(S).map((p) => p.name), was);
    S.myPrograms = [withDays({ name, weeks, color: 'lilac', about: 'Made by you.', goals: [], mine: true }, on), ...S.myPrograms.filter((p) => p.name !== was)];
    if (was && S.program && S.program.name === was) S.program = { ...S.program, name };
    keep();
    U.plan = emptyPlan();
    if (was) act.go('prog', { program: name, week: 0 }); else act.startProgram(name);
  },
  deleteProgram(p) {
    ask(`Delete ${p.name}?`, 'Your past workouts stay.', { text: 'Delete', run() {
      S.myPrograms = S.myPrograms.filter((x) => x.name !== p.name);
      if (S.program && S.program.name === p.name) S.program = null;
      keep();
      act.go('lib', { tab: 'Programs' });
    } }, { text: 'Keep it' });
  },

  /* Doing a workout */
  itemsOf(w) {
    return T.workoutItems(S, w);
  },
  startToday() { const plan = todayPlan(S, dayKey()); act.begin(plan.name, plan.items, plan.minutes); },
  begin(name, items, minutes) {
    const start = () => {
      const all = minutes >= 15 ? T.withWarmUp(S, items) : items, warm = T.cardioFirst(S) ? { kind: S.warmKind, minutes: S.warmMinutes, from: 0, done: -1 } : null;
      keep({ run: { name, minutes, startedAt: new Date().toISOString(), items: all, at: 0, log: {}, warm } });
      act.skipRest();
      act.go('play', { muscles: false });
      stayAwake();
    };
    if (S.run) ask('A workout is still going', `You started ${S.run.name}.`, { text: 'Keep going', run: () => act.go('play') }, { text: 'Start the new one', run: start });
    else start();
  },
  /* Cardio before the moves. `from` is when its timer started, `done` the minutes that were done, -1 until it is over. */
  warming: () => !!S.run && !!S.run.warm && S.run.warm.done < 0,
  warmLeft() { const { from, minutes } = S.run.warm; return from ? Math.max(0, Math.ceil(minutes * 60 - (Date.now() - from) / 1000)) : minutes * 60; },
  warmSpent() { const { warm } = S.run || {}; return !warm ? 0 : warm.done >= 0 ? warm.done : warm.from ? Math.min(warm.minutes * 2, Math.round((Date.now() - warm.from) / 60000)) : 0; },
  startWarm() { Sound.ready(); keep({ run: { ...S.run, warm: { ...S.run.warm, from: Date.now(), rung: S.run.warm.minutes * 60 } } }); },
  /* `minutes` is given when the cardio was done before the workout was opened, or skipped. */
  endWarm(minutes) {
    const done = minutes === undefined ? act.warmSpent() : minutes;
    demoStart = Date.now();
    keep({ run: { ...S.run, warm: { ...S.run.warm, done, before: minutes > 0, at: Date.now() } } });
    scrollTo(0);
  },
  setsOf(i) {
    const { name, sets, aims = [] } = S.run.items[i];
    return (S.run.log[i] || Array.from({ length: sets }, (_, k) => ({ reps: (aims[k] || {}).reps || T.repsNow(S, name), done: false }))).map((x) => x.weight === undefined ? { ...x, weight: T.weightNow(S, name) } : x);
  },
  changeSet(i, more) {
    const { run } = S;
    run.log[run.at] = act.setsOf(run.at).map((x, k) => k === i ? { ...x, ...more } : x);
    keep();
  },
  /* The weight or band of one set. The sets still to come follow it. */
  setWeight(i, weight) {
    const { run } = S, sets = act.setsOf(run.at).map((x, k) => k === i || (k > i && !x.done) ? { ...x, weight } : x);
    act.pickWeight(run.items[run.at].name, weight);
    run.log[run.at] = sets;
    U.weighing = -1;
    keep();
  },
  /* Any other move can take a move's place. `among` is what else is in the workout. */
  /* New moves go at the end, or under the one they were added from. */
  openAdd(after = '') { act.show({ adding: true, after, find: '', swapFilters: NO_FILTERS, filtersOpen: false }); },
  openSwap(name, among = []) { act.show({ swap: name, among, find: '', swapFilters: NO_FILTERS, filtersOpen: false }); },
  /* While a workout is being made or edited, a swap is only for that workout. */
  swapDraft(name, to) { act.show({ swap: '', draft: { ...U.draft, moves: U.draft.moves.map((n) => n === name ? to : n) } }); },
  /* Another move takes this one's place, now and in every workout. */
  swapMove(name, to) {
    const { run } = S, at = run ? run.items.findIndex((x) => x.name === name) : -1;
    Object.assign(S, leaveOut(S, name, to, ''));
    U.before = null; U.swap = '';
    if (at >= 0 && !run.items.some((x) => x.name === to)) {
      const sets = act.setsOf(at), done = sets.filter((x) => x.done), left = sets.length - done.length, item = run.items[at];
      if (!done.length) { run.items[at] = { ...item, name: to, aims: undefined }; delete run.log[at]; }
      else if (left) {
        /* Finished sets stay with the old move. The new one takes the sets that are left. */
        run.items.splice(at, 1, { ...item, sets: done.length }, { ...item, name: to, sets: left, aims: undefined });
        run.log = Object.fromEntries(Object.entries(run.log).map(([i, x]) => [+i > at ? +i + 1 : i, x]));
        run.log[at] = done;
        if (run.at >= at) run.at++;
      }
      if (run.items[run.at].name === to) Object.assign(U, { hold: null, setAt: -1 });
    }
    if (U.screen === 'detail') U.move = to;
    demoStart = Date.now();
    keep();
  },
  notEasy(name) { act.changeMove(name, takeBack(S, name)); },
  changeMove(name, more) {
    const { run } = S, before = S.harder[name] || {}, after = (more.harder || S.harder)[name] || {}, from = after.to ? name : before.to, to = after.to || name;
    U.before = null;
    Object.assign(S, more);
    if (run) {
      const at = run.items.findIndex((x) => !x.part && x.name === (from && before.to !== after.to ? from : name));
      if (at >= 0) {
        const log = run.log[at], done = !!log && log.some((s) => s.done);
        if (from && before.to !== after.to && !done && !run.items.some((x) => x.name === to)) { run.items[at] = { ...run.items[at], name: to, aims: undefined }; delete run.log[at]; }
        else if (log && before.to === after.to) run.log[at] = log.map((s) => s.done ? s : { ...s, reps: T.repsNow(S, name), weight: T.weightNow(S, name) });
      }
    }
    if (U.screen === 'detail' && from && before.to !== after.to) U.move = to;
    demoStart = Date.now();
    keep();
  },
  pickWeight(name, weight) {
    const { weight: aim, ...rest } = S.harder[name] || {}, all = T.weightsFor(S, name);
    /* Going back to a lighter weight by hand takes the heavier one back. */
    const lighter = aim !== undefined && all.indexOf(weight) < all.indexOf(aim), harder = { ...S.harder };
    if (lighter) { if (rest.to || rest.reps) harder[name] = rest; else delete harder[name]; }
    const { run } = S, at = run ? run.items.findIndex((x) => x.name === name) : -1;
    if (at >= 0 && run.log[at]) run.log[at] = run.log[at].map((x) => x.done ? x : { ...x, weight });
    keep({ weights: { ...S.weights, [name]: weight }, harder });
  },
  /* The next move with sets left, coming back round to ones that were skipped. -1 when all are done. */
  nextMove() {
    const { items, at } = S.run, order = items.map((_, i) => (at + 1 + i) % items.length).filter((i) => i !== at);
    return order.find((i) => !act.setsOf(i).every((x) => x.done)) ?? -1;
  },
  /* The rest after one set of the move that is on. */
  restAfter(k) { const { name, aims = [] } = S.run.items[S.run.at]; return (aims[k] || {}).rest || T.restFor(S, name); },
  /* The set a rest is for: the last one done, or the first. */
  restNow() { return act.restAfter(Math.max(0, act.setsOf(S.run.at).filter((x) => x.done).length - 1)); },
  tickSet(i) {
    const { run } = S, { name } = run.items[run.at], done = !act.setsOf(run.at)[i].done;
    U.hold = null; U.setAt = -1;
    if (done) run.lastAt = Date.now();
    act.changeSet(i, { done });
    const next = act.nextMove(), full = act.setsOf(run.at).every((x) => x.done);
    if (done && !(full && next < 0)) act.startRest(act.restAfter(i));
    /* The last set of a move opens the next one. */
    if (done && full && next >= 0) { run.at = next; demoStart = Date.now(); keep(); scrollTo(0); }
  },
  toMove(i) {
    S.run.at = i;
    Object.assign(U, { hold: null, restOf: '', setAt: -1, listOn: false });
    demoStart = Date.now();
    U.demo = null; U.tips = false;
    keep();
    scrollTo(0);
  },
  leaveRun() {
    const sets = Object.values(S.run.log).flat().some((x) => x.done), any = sets || act.warmSpent() > 0, drop = { text: any ? 'Leave without saving' : 'Leave', run() { act.skipRest(); keep({ run: null }); U.trail = []; act.go('home'); U.trail = []; } };
    if (any) ask('Stop here?', '', { text: 'Save what I did', run: sets ? act.finishRun : act.saveWarm }, drop, { text: 'Keep going' });
    else ask('Leave this workout?', '', { text: 'Keep going' }, drop);
  },
  /* Only the cardio was done. */
  saveWarm() {
    const { run } = S, { kind, text } = WARM_UPS[run.warm.kind], minutes = act.warmSpent();
    const ended = new Date(+new Date(run.startedAt) + minutes * 60000).toISOString();   // like any logged activity, saved with its end
    act.skipRest();
    S.run = null;
    const won = addSessions([{ date: dayKey(new Date(run.startedAt)), at: ended, kind, name: text[0].toUpperCase() + text.slice(1), minutes }]);
    keep();
    U.trail = [];
    act.go('home');
    U.trail = [];
    badgeToast(won, 'Saved');
  },
  finishRun() {
    const { run } = S;
    const moves = run.items.map((x, i) => ({ name: x.name, part: x.part, sets: (run.log[i] || []).filter((s) => s.done).map(({ reps, weight }) => weight == null ? { reps } : { reps, weight }) })).filter((m) => m.sets.length);
    if (!moves.length) {
      ask('No sets done yet', '', { text: 'Mark all sets done', run() { run.items.forEach((x, i) => { run.log[i] = act.setsOf(i).map((s) => ({ ...s, done: true })); }); act.finishRun(); } }, { text: 'Go back' });
      return;
    }
    const date = dayKey(new Date(run.startedAt));
    const id = newId(), warm = act.warmSpent(), minutes = T.workedMinutes(run, warm, Date.now());
    act.skipRest();
    S.run = null;
    U.won = addSessions([{ id, date, at: run.startedAt, kind: 'Workout', name: run.name, minutes, moves, feel: 'Just right', ...(warm ? { warm: { kind: WARM_UPS[run.warm.kind].kind, minutes: warm } } : {}) }]);
    U.before = S.custom; U.beforeHarder = S.harder;
    aimNext(S.sessions.find((s) => s.id === id));
    growPlan(S.sessions.find((s) => s.id === id));
    keep();
    U.finished = id;
    U.trail = [];
    act.go('done');
    U.trail = [];
  },
  setFeel(feel) {
    const session = S.sessions.find((s) => s.id === U.finished);
    session.feel = feel;
    aimNext(session);
    growPlan(session);
    keep();
  },

  /* Rest: kept as the time it ends, so it stays right when the phone was locked. */
  restLeft: () => U.rest ? Math.max(0, Math.ceil((U.rest.end - Date.now()) / 1000)) : 0,
  /* Turning the sound on plays it once. */
  flipChime() { act.save({ chime: !S.chime }); if (S.chime) { Sound.ready(); Sound.ding(true); } },
  startRest(seconds) { Sound.ready(); U.hold = null; act.keepRest({ end: Date.now() + seconds * 1000, total: seconds, rung: seconds }); },
  restMore() { act.keepRest({ end: U.rest.end + 15000, total: U.rest.total + 15, rung: act.restLeft() + 15 }); act.setRest(U.restOf, Math.min(240, act.restNow() + 15)); },
  skipRest() { act.keepRest(null); U.restOf = ''; },
  /* Saved with the workout, so it goes on when the app was closed. */
  keepRest(rest) { U.rest = rest; if (S.run) S.run.rest = rest; keep(); },
  /* A rest picked during a workout goes for every lift from then on, and for the rest of the moves in this workout. */
  setRest(name, seconds) {
    if (U.screen !== 'play') { keep({ rests: { ...S.rests, [name]: seconds } }); return; }
    S.run.items = S.run.items.map((x) => x.aims ? { ...x, aims: x.aims.map(({ rest, ...more }) => more) } : x);
    const rests = { ...S.rests }, parts = S.run.items.filter((x) => !x.part || x.name === name).map((x) => x.name);
    parts.forEach((n) => { if (T.isLift(n)) delete rests[n]; else rests[n] = seconds; });
    keep({ rests, rest: parts.some(T.isLift) ? seconds : S.rest });
  },

  /* The timer of one timed set. It ticks the set when it is done. */
  startHold(i) {
    const { name } = S.run.items[S.run.at];
    Sound.ready();
    U.rest = null; S.run.rest = null;
    U.hold = { i, steps: T.timerSteps(name, act.setsOf(S.run.at)[i].reps), step: 0, end: 0, rung: 0 };
    act.holdStep(0);
  },
  holdStep(step) {
    const { seconds } = U.hold.steps[step];
    U.hold = { ...U.hold, step, end: Date.now() + seconds * 1000, rung: seconds };
    keep();
  },
  holdLeft: () => U.hold ? Math.max(0, Math.ceil((U.hold.end - Date.now()) / 1000)) : 0,
  stopHold() { act.show({ hold: null }); },
  playing: () => U.demo === null ? S.autoplay && !calm.matches : U.demo,
  flipDemo() { demoStart = Date.now() - U.f * DEMO_MS; act.show({ demo: !act.playing() }); },

  /* Logging */
  logActivity(kind, minutes) {
    const won = addSessions([{ date: dayKey(), at: new Date().toISOString(), kind, name: kind, minutes }]);
    keep();
    act.go('data');
    badgeToast(won, 'Saved');
  },
  async paste() {
    try { const text = await navigator.clipboard.readText(); if (text) act.show({ paste: text }); } catch { document.querySelector('#hp').focus(); toast('Press and hold the box to paste'); }
  },
  addHealth(found) {
    const fresh = found.filter((x) => !S.sessions.some((s) => s.date === x.date && s.kind === x.kind && s.minutes === x.minutes));
    if (!found.length) return;
    if (!fresh.length) { toast('These are already saved'); return; }
    const won = addSessions(fresh.map((x) => ({ date: x.date, at: noon(x.date), kind: x.kind, name: x.name, minutes: x.minutes, ...(x.kcal ? { kcal: x.kcal } : {}) })));
    keep();
    act.go('data', { paste: '' });
    badgeToast(won, `Added ${fresh.length}`);
  },
  /* Puts right how long a saved workout took. A new list, so the Calorie Tracker gets it too. */
  editTime(s) { act.show({ timing: { id: s.id, n: s.minutes } }); },
  saveTime() {
    const { id, n } = U.timing;
    U.timing = null;
    keep({ sessions: S.sessions.map((s) => s.id !== id ? s : { ...s, minutes: n, ...(s.warm ? { warm: { ...s.warm, minutes: Math.min(s.warm.minutes, n) } } : {}) }) });
    toast('Saved');
  },
  deleteSession(s) {
    ask(`Delete ${s.name}?`, longDate(s.date), { text: 'Delete', run: () => keep({ sessions: S.sessions.filter((x) => x !== s) }) }, { text: 'Keep it' });
  },

  /* The Calorie Tracker */
  linkStatus: tracker.status,
  linked: tracker.connected,
  connect() {
    if (!tracker.connect(U.code)) { toast('That code doesn’t look right. It has 26 letters and numbers.'); return; }
    act.show({ code: '' });
  },
  disconnect() {
    ask('Disconnect Calorie Tracker?', 'Workouts already there stay.', { text: 'Disconnect', run: tracker.disconnect }, { text: 'Keep it' });
  },

  /* Backup. A page shown inside another one can't save files. */
  canSaveFiles: window.self === window.top,
  async backup() {
    const name = `yum-workouts-backup-${dayKey()}.json`, file = new File([backupText(S, dayKey())], name, { type: 'application/json' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) await navigator.share({ files: [file] });
      else {
        const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      }
      keep({ lastBackup: dayKey() });
    } catch (e) { if (e.name !== 'AbortError') toast('The backup didn’t save. Try again.'); }
  },
  restore() {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
    input.onchange = async () => {
      const data = readBackup(await input.files[0].text());
      if (!data) { toast('That isn’t a Yum! Workouts backup'); return; }
      const n = data.sessions.length;
      ask('Restore this backup?', `It has ${n} ${n === 1 ? 'workout' : 'workouts'} and replaces everything on this phone.`, { text: 'Restore', run() { S = data; T.knowMoves(S); Object.assign(S, mendWeeks(S)); Object.assign(S, upgrade(S)); U.trail = []; keep({ ready: true }); act.go('home'); toast('Restored'); } }, { text: 'Cancel' });
    };
    input.click();
  },
};

/* A program someone made, with its days filled in. Null when no days are left. */
function withDays(program, on) {
  const days = Object.keys(on).map(Number).sort((a, b) => a - b), workouts = days.map((d) => on[d]);
  return days.length ? { ...program, days: days.length, on: days, workouts, ...T.combined(workouts.map((n) => T.workoutNamed(S, n)).filter(Boolean)) } : null;
}
/* Changes the custom plan after a workout. It always starts from the plan as it was before, so the answer to how it felt can change. */
function growPlan(session) {
  U.changes = [];
  if (!U.before) return;
  const { custom, changes } = grow(S, U.before, session);
  /* Too hard twice also takes back a move that was called too easy. */
  const back = changes.filter((c) => (U.beforeHarder[c.to] || {}).to === c.from).map((c) => c.to);
  S.custom = custom; S.harder = Object.fromEntries(Object.entries(U.beforeHarder).filter(([n]) => !back.includes(n))); U.changes = changes;
}
/* Sets what each move aims for next time. */
function aimNext(session) {
  session.moves.filter((m) => !m.part).forEach((m) => {
    const aims = T.aimsOf(T.workoutNamed(S, session.name), m.name);
    if (aims.some((x) => x.reps)) { const weight = T.nextWeight(S, m.name, m.sets, session.feel, aims); if (weight != null) S.weights[m.name] = weight; return; }
    const wanted = T.nextTime(S, m.name, m.sets, session.feel), next = session.feel === 'Too hard' ? wanted : keepHarder(S, m.name, wanted);
    S.targets[m.name] = next.reps;
    if (next.weight != null) S.weights[m.name] = next.weight;
  });
}

/* ---------- The clock: warm-up and rest countdown, a new day, coming back to the app ---------- */
function ring(timer, left) {
  const now = T.dingDue(left, timer.rung);
  if (now === null) return;
  timer.rung = now;
  if (S.chime) Sound.ding(now === 0);
}
let shownSecond = -1, shownDay = dayKey();
setInterval(() => {
  if (dayKey() !== shownDay) { shownDay = dayKey(); render(); }
  if (act.warming() && U.screen === 'play' && S.run.warm.from) {
    const { warm } = S.run, left = act.warmLeft();
    ring(warm, left);
    if (left !== shownSecond) { shownSecond = left; render(); }
  }
  if (U.hold) {
    const left = act.holdLeft(), { hold } = U;
    ring(hold, left);
    if (!left) { if (hold.step + 1 < hold.steps.length) act.holdStep(hold.step + 1); else act.tickSet(hold.i); shownSecond = -1; return; }
    if (left !== shownSecond) { shownSecond = left; render(); }
  }
  if (!U.rest) return;
  const left = act.restLeft();
  ring(U.rest, left);
  if (!left) act.skipRest();
  if (left !== shownSecond) { shownSecond = left; render(); }
}, 200);
/* Keeps the screen on during a workout, where the phone allows it. */
let awake = null;
async function stayAwake() {
  if (!S.run || U.screen !== 'play' || !navigator.wakeLock) return;
  try { if (!awake || awake.released) awake = await navigator.wakeLock.request('screen'); } catch { awake = null; }
}
setInterval(() => { if (awake && !awake.released && U.screen !== 'play') awake.release(); }, 5000);
/* Every tap during a workout keeps the timer sound ready. */
document.addEventListener('click', () => { if (S.run) Sound.ready(); }, true);
document.addEventListener('visibilitychange', () => { Sound.shown(!document.hidden); if (!document.hidden) { render(); stayAwake(); } tracker.sync(); });
window.addEventListener('online', tracker.sync);
setInterval(() => { if (!document.hidden) tracker.sync(); }, tracker.every);
/* The same data can be open in two windows: take the newest. */
window.addEventListener('storage', () => { S = load(); T.knowMoves(S); Object.assign(S, mendWeeks(S)); if (!S.run && U.screen === 'play') act.go('home'); render(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') act.show({ quick: '', restOf: '', swap: '', adding: false, making: null, fitting: '', trading: null, dayMenu: '', editing: null, weighing: -1, listOn: false, picking: null, day: '', ask: null, filtersOpen: false });
  /* Search on the keyboard puts the keyboard away, so the whole list shows. */
  if (e.key === 'Enter' && e.target.type === 'search') e.target.blur();
  if (e.key === 'Enter' && ['ndb', 'nkb'].includes(e.target.id)) e.target.nextElementSibling.click();
});

/* ---------- Start ---------- */
Object.assign(S, mendWeeks(S));
if (S.custom && !S.custom.clean) { Object.assign(S, clearOld(S, dayKey())); save(S); }
const newRules = S.ready && S.rules < 2;
if (S.rules < 2) { Object.assign(S, upgrade(S)); save(S); }
if (S.run && Date.now() - new Date(S.run.startedAt) > 6 * 3600000) {
  /* Left open since long ago: keep the sets that were done and close it. */
  if (Object.values(S.run.log).flat().some((x) => x.done)) act.finishRun(); else if (S.run.warm && S.run.warm.done > 0) act.saveWarm(); else S.run = null;
  U.screen = 'home'; U.ask = null;
  save(S);
} else U.screen = S.run ? 'play' : S.ready ? 'home' : 'welcome';
if (S.run && S.run.rest && S.run.rest.end > Date.now()) U.rest = S.run.rest;
render();
if (newRules && S.custom) toast('Your plan now has fewer, harder exercises');
document.querySelector('#app').dataset.ready = 'yes';
tracker.sync();
if ('serviceWorker' in navigator && window.self === window.top && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
