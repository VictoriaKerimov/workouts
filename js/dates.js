// Days as plain "2026-12-24" text in the phone's own time zone, so nothing shifts at midnight or across time zones.
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const FULL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const two = (n) => String(n).padStart(2, '0');
export const dayKey = (date = new Date()) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
/* Noon, so adding days never lands on the wrong date when the clocks change. */
export const toDate = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (key, n) => { const d = toDate(key); d.setDate(d.getDate() + n); return dayKey(d); };
/* 0 is Monday, 6 is Sunday. */
export const weekday = (key) => (toDate(key).getDay() + 6) % 7;
export const mondayOf = (key) => addDays(key, -weekday(key));
export const daysBetween = (from, to) => Math.round((toDate(to) - toDate(from)) / 86400000);
export const weeksBetween = (from, to) => Math.round(daysBetween(mondayOf(from), mondayOf(to)) / 7);
export const shortDate = (key) => { const d = toDate(key); return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`; };
export const longDate = (key) => { const d = toDate(key); return `${FULL_DAYS[weekday(key)]}, ${MONTHS[d.getMonth()]} ${d.getDate()}`; };

/* 45 is "45 min", 90 is "1 hr 30 min". */
export const minutesText = (n) => n < 60 ? `${n} min` : `${Math.floor(n / 60)} hr${n % 60 ? ` ${n % 60} min` : ''}`;
/* 90 seconds is "1:30". */
export const clockText = (seconds) => `${Math.floor(seconds / 60)}:${two(seconds % 60)}`;
