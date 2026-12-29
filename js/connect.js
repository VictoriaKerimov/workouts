// The connection to Yum! - Calorie Tracker: sends it the workouts of the last weeks, so it can count the calories they burned, and the planned ones, so it can show today's.
// Nothing is sent until a sync code from the Calorie Tracker has been entered.
import { addDays, dayKey } from './dates.js';
import { typeOf } from './history.js';
import * as Sync from './sync.js';
import { plannedFor, warmUpMinutes, workoutItems, workoutNamed } from './training.js';

const URL = 'https://yum-sync.vkerimov.workers.dev', KEY = 'workouts.sync', ME = 'workouts', TRACKER = 'plate';
const DAYS_BACK = 60, DAYS_AHEAD = 14, SEND_WAIT = 1500, CHECK_EVERY = 120000;

/* When a workout ended, in milliseconds: one done move by move is saved with its start, one logged afterwards with the time
   it was logged. Pasted ones have no time (they are saved as noon). The Calorie Tracker compares this with its Apple Health number. */
function endOf({ kind, date, at, minutes }) {
  const time = +new Date(at);
  if (!time || time === +new Date(`${date}T12:00:00`)) return {};
  return { end: kind === 'Workout' ? time + minutes * 60000 : time };
}

/* What the Calorie Tracker gets. `from` tells it which days this covers, so a workout deleted here goes away there too. */
export function workoutsDoc(sessions, today, plan = []) {
  const from = addDays(today, -DAYS_BACK);
  return { v: 1, from, plan, done: sessions.filter((s) => s.date >= from).map((s) => ({ id: s.id, date: s.date, kind: s.kind, type: typeOf(s), name: s.name, minutes: s.minutes, ...endOf(s), ...(s.warm ? { warm: s.warm } : {}), ...(s.kcal ? { kcal: s.kcal } : {}) })) };
}

/* The planned workouts from today on, without the days that already have one done. Two weeks, so the Calorie Tracker
   still knows today's when this app hasn't been opened for a while. The warm-up is part of the time, as on Home. */
export function planAhead(S, today) {
  return Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i)).flatMap((date) => {
    const w = !S.sessions.some((s) => s.date === date && s.kind === 'Workout') && workoutNamed(S, plannedFor(S, date));
    if (!w) return [];
    const minutes = S.minutes && S.minutes.date === date ? S.minutes.n : w.minutes;
    return [{ date, name: w.name, type: w.type, minutes: minutes + warmUpMinutes(S, workoutItems(S, w), minutes) }];
  });
}

/* `sessions` gives the saved workouts, `plan` the planned ones for a day on, `changed` runs when there is something new to show. */
export function connection({ sessions, plan = () => [], changed, storage = localStorage, url = URL }) {
  let link = null, room = null, lastSent = '', lastSeen = '', failed = false, running = null, again = false, timer = 0;
  try { link = JSON.parse(storage.getItem(KEY)); } catch { /* not connected */ }
  const keep = (next) => {
    link = next;
    try { if (next) storage.setItem(KEY, JSON.stringify(next)); else storage.removeItem(KEY); } catch { /* still works until the app closes */ }
  };

  const docNow = () => { const today = dayKey(); return workoutsDoc(sessions(), today, plan(today)); };

  async function once() {
    const mine = link;
    room ||= await Sync.openRoom(mine.code);
    const doc = docNow(), text = JSON.stringify(doc);
    if (text !== lastSent) { await Sync.push(url, room, ME, doc); lastSent = text; }
    const others = await Sync.pull(url, room, ME);
    if (link === mine) keep({ code: mine.code, at: Date.now(), found: !!others[TRACKER] });
  }
  /* One at a time. A change made during one starts another straight after it. */
  function sync() {
    if (!link) return Promise.resolve();
    if (running) { again = true; return running; }
    clearTimeout(timer);
    running = (async () => {
      do {
        again = false;
        try { await once(); failed = false; } catch { failed = true; }
      } while (again && !failed && link);
      running = null;
      changed();
    })();
    return running;
  }

  return {
    sync,
    every: CHECK_EVERY,
    connected: () => !!link,
    /* Sends soon after the workouts or the plan changed. */
    saved() {
      if (!link) return;
      const text = JSON.stringify(docNow());
      if (text === lastSeen) return;
      lastSeen = text;
      clearTimeout(timer); timer = setTimeout(sync, SEND_WAIT);
    },
    /* False when the text isn't a sync code. */
    connect(text) {
      const code = Sync.cleanCode(text);
      if (!code) return false;
      room = null; lastSent = ''; failed = false;
      keep({ code, at: 0, found: false });
      sync();
      return true;
    },
    async disconnect() {
      const { code } = link, old = room;
      clearTimeout(timer);
      keep(null);
      changed();
      try { await running; await Sync.leave(url, old || await Sync.openRoom(code), ME); } catch { /* offline: the encrypted copy stays on the server */ }
      if (!link) room = null;
    },
    status() {
      if (!link) return 'Not connected';
      if (failed) return 'Couldn’t connect. It will try again by itself.';
      if (!link.at) return 'Connecting…';
      return link.found ? 'Connected' : 'Calorie Tracker not found. Check that it shows the same code.';
    },
  };
}
