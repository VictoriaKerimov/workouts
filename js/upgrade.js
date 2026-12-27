// Brings a plan made with older coaching rules up to date, once. Logged workouts, the days of the plan and the names someone gave are kept.
import { makePlan } from './custom.js';
import { repsToWeight } from './harder.js';

/* Rules 2, from December 27, 2026: fewer moves for the time, and the hardest ones the answers allow. */
export function upgrade(S) {
  if (S.rules >= 2) return {};
  const now = { ...S, rules: 2 };
  Object.assign(now, repsToWeight(now));
  if (now.custom) {
    const old = now.custom, plan = makePlan(now), names = {};
    /* Workouts are matched by the part of the body they train, in order. A name someone typed carries over. */
    plan.workouts.forEach((w, i) => { const before = old.workouts.filter((x) => x.area === w.area)[plan.workouts.slice(0, i).filter((x) => x.area === w.area).length]; if (before && !plan.workouts.some((x) => x.name === before.name)) names[w.name] = before; });
    now.custom = { ...plan, clean: old.clean, workouts: plan.workouts.map((w) => names[w.name] ? { ...w, name: names[w.name].name, short: names[w.name].short || w.short } : w),
      program: { ...plan.program, name: old.program.name, workouts: plan.program.workouts.map((n) => names[n] ? names[n].name : n) } };
    /* Days that name a workout that is gone go back to the plan. */
    const gone = old.workouts.map((w) => w.name).filter((n) => !now.custom.workouts.some((w) => w.name === n));
    now.changed = Object.fromEntries(Object.entries(S.changed).filter(([, n]) => !gone.includes(n)));
    now.liked = S.liked.filter((n) => !gone.includes(n));
  }
  return now;
}
