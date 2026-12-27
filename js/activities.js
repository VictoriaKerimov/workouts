// The things that can be logged by time (a walk, a swim, a class) and what they work. Also reads workouts pasted from Apple Health.
import { addDays, dayKey } from './dates.js';

/* icon: a 24 by 24 line drawing. muscles: what 15 minutes counts as one set of. */
export const ACTIVITIES = {
  Walk: { color: 'mint', type: 'Cardio', muscles: ['calves', 'quadriceps'], icon: 'M10.2 4a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0M12 8.5l-1 6 3 2.5 1 5M11 14.5l-1.5 3.5-2 4M8 12.5l.8-3 3.2-1.2 2 2.7 2.5 1' },
  Run: { color: 'pink', type: 'Cardio', muscles: ['calves', 'quadriceps', 'hamstring'], icon: 'M13.2 4a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0M5.5 10l3-2.5 4.5 1-2.5 5.5 3.5 2.5-1 5.5M10 15l-1.5 3H4.5M13 8.5l2 3 3.5-.5' },
  Hike: { color: 'butter', type: 'Cardio', muscles: ['quadriceps', 'gluteal', 'calves'], icon: 'M9.2 4a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0M11 8.5l-1 6 3 2.5 1 5M10 14.5l-1.5 3.5-2 4M7 12.5l.8-3 3.2-1.2 2 2.7 4.5 1M18 9.5v12.5' },
  Bike: { color: 'butter', type: 'Cardio', muscles: ['quadriceps', 'gluteal'], icon: 'M1.7 16.5a3.8 3.8 0 1 0 7.6 0a3.8 3.8 0 1 0 -7.6 0M14.7 16.5a3.8 3.8 0 1 0 7.6 0a3.8 3.8 0 1 0 -7.6 0M5.5 16.5l4-7.5h5.5l3.5 7.5M9.5 9l3 7.5M12.5 16.5L15 9l-1-3h3M8 6.5h3' },
  Swim: { color: 'sky', type: 'Cardio', muscles: ['upper-back', 'deltoids'], icon: 'M15 8a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M3 14.5l7-3.5-2-3 5-2M2.5 18c1.6-1.3 3.2-1.3 4.8 0s3.2 1.3 4.7 0 3.2-1.3 4.8 0 3.2 1.3 4.7 0' },
  Row: { color: 'sky', type: 'Cardio', muscles: ['upper-back', 'quadriceps', 'biceps'], icon: 'M3 14.5h18l-3 4.5H6zM16.5 14.5L7 5M5 3l3.5 3.5' },
  Yoga: { color: 'lilac', type: 'Stretch', muscles: ['abs', 'hamstring'], icon: 'M10.2 4.5a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0M12 8.5v6M12 9.5l-5 5.5M12 9.5l5 5.5M4 19.5c4 0 5-5 8-5s4 5 8 5M8 20.5h8' },
  Dance: { color: 'pink', type: 'Cardio', muscles: ['calves', 'quadriceps', 'abs'], icon: 'M9 18V6l10-2v12M4 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M14 16a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0' },
  Class: { color: 'lilac', type: 'Cardio', muscles: ['abs', 'gluteal'], icon: 'M9.5 6.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0M3.2 9a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0M17.2 9a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0M7 20v-4a5 5 0 0 1 10 0v4M2 19v-2.5a3 3 0 0 1 3-3M22 19v-2.5a3 3 0 0 0-3-3' },
  Strength: { color: 'sky', type: 'Strength', muscles: ['chest', 'upper-back', 'quadriceps'], icon: 'M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11' },
  Sport: { color: 'mint', type: 'Cardio', muscles: ['quadriceps', 'calves'], icon: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M5.5 5.7c3.5 3.5 3.5 9.1 0 12.6M18.5 5.7c-3.5 3.5-3.5 9.1 0 12.6M3 12h18M12 3v18' },
  Climb: { color: 'mint', type: 'Strength', muscles: ['forearm', 'upper-back', 'biceps'], icon: 'M2.5 19.5L9 6.5l4.2 7.5 2.3-3 6 8.5z' },
};

/* Cardio to warm up with. `Any` is saved as a sport, because it works about the same muscles. */
export const WARM_UPS = { Any: { text: 'cardio', kind: 'Sport' }, Walk: { text: 'walk', kind: 'Walk' }, Run: { text: 'run', kind: 'Run' }, Bike: { text: 'bike', kind: 'Bike' }, Row: { text: 'row', kind: 'Row' } };

const KINDS = [
  ['Run', /\brun|jog/i], ['Hike', /hik/i], ['Walk', /walk/i], ['Bike', /cycl|bik|spin/i], ['Swim', /swim/i], ['Row', /\brow/i], ['Yoga', /yoga|pilates|stretch|flexib/i],
  ['Dance', /danc/i], ['Climb', /climb/i], ['Strength', /strength|weight|functional|core/i], ['Class', /class|hiit|interval|cardio/i],
  ['Sport', /soccer|football|basket|tennis|volley|badminton|hockey|baseball|golf|skat|ski|sport/i],
];
const MONTH = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');

/* The day named in a line, as a day key. A date without a year is the latest one that isn't in the future. No date is today. */
function dayIn(line, today) {
  const iso = line.match(/\b(\d{4})-(\d\d)-(\d\d)\b/);
  if (iso) return iso[0];
  if (/\byesterday\b/i.test(line)) return addDays(today, -1);
  const word = line.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})\b(?:,?\s+(\d{4}))?/i);
  const digits = line.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (!word && !digits) return today;
  const month = word ? MONTH.indexOf(word[1].toLowerCase()) : digits[1] - 1, day = +(word || digits)[2], year = +(word || digits)[3];
  if (month > 11 || !day || day > 31) return today;
  if (year) return dayKey(new Date(year < 100 ? 2000 + year : year, month, day, 12));
  const thisYear = +today.slice(0, 4), key = dayKey(new Date(thisYear, month, day, 12));
  return key > today ? dayKey(new Date(thisYear - 1, month, day, 12)) : key;
}
function minutesIn(line) {
  const clock = line.match(/\b(\d{1,2}):(\d\d)(?::(\d\d))?\b(?!\s*[ap]\.?m)/i);
  const hours = line.match(/(\d+)\s*h(?:r|our)?s?\b/i), mins = line.match(/(\d+)\s*m(?:in(?:ute)?s?)?\b/i);
  if (hours || mins) return (hours ? hours[1] * 60 : 0) + (mins ? +mins[1] : 0);
  if (!clock) return 0;
  return clock[3] ? clock[1] * 60 + +clock[2] : Math.max(1, Math.round(+clock[1] + clock[2] / 60));
}
/* One workout per line that names a kind of workout and how long it took. */
export function readHealth(text, today) {
  return text.split('\n').map((line) => {
    const kind = KINDS.find(([, pattern]) => pattern.test(line)), minutes = minutesIn(line);
    if (!kind || !minutes || minutes > 1440) return null;
    const distance = line.match(/[\d.]+\s*(?:mi|km)\b/i), calories = line.match(/(\d+)\s*k?cal/i);
    return { kind: kind[0], minutes, date: dayIn(line, today), name: line.split(/[,\t]/)[0].trim().slice(0, 60) || kind[0], extra: [distance && distance[0], calories && `${calories[1]} cal`].filter(Boolean), ...(calories ? { kcal: +calories[1] } : {}) };
  }).filter(Boolean);
}
