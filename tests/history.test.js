import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, load, readBackup, save, backupText, tidy } from '../js/store.js';
import { readHealth } from '../js/activities.js';
import { badgeGroups, isPerfectWeek, loadOf, longestStreak, moveHistory, movesDone, newBadges, typeOf, weekStreak } from '../js/history.js';
import { addDays, minutesText, weeksBetween } from '../js/dates.js';

const at = (date, hour = 12) => new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`).toISOString();
const run = (date, minutes = 30) => ({ id: date, date, at: at(date), kind: 'Run', name: 'Run', minutes });
const lift = (date, name, reps, weight, hour) => ({ id: date + name, date, at: at(date, hour), kind: 'Workout', name: 'Lift', minutes: 20, moves: [{ name, sets: [{ reps, weight }] }] });
const got = (S) => badgeGroups(S).flatMap((g) => g.badges).filter((b) => b.earned).map((b) => b.title);

test('streaks count weeks, and this week never breaks one', () => {
  const s = [run('2026-12-08'), run('2026-12-16')];
  assert.equal(weekStreak(s, '2026-12-24'), 2);
  assert.equal(weekStreak(s.concat(run('2026-12-24')), '2026-12-24'), 3);
  assert.equal(weekStreak(s, '2026-12-28'), 0);
  assert.equal(weekStreak([], '2026-12-24'), 0);
  assert.equal(longestStreak(s), 2);
  assert.equal(longestStreak([run('2026-12-28'), run('2027-01-04')]), 2);
});

test('muscles, types and records', () => {
  assert.deepEqual(loadOf(run('2026-12-24')), { calves: 2, quadriceps: 2, hamstring: 2 });
  assert.equal(typeOf(lift('2026-12-24', 'Plank', 20)), 'Calisthenics');
  const s = [lift('2026-12-20', 'Goblet squat', 10, 15), lift('2026-12-22', 'Goblet squat', 8, 20)];
  assert.deepEqual(moveHistory(s, 'Goblet squat').rows.map((r) => r.weight), [15, 20]);
  assert.equal(moveHistory(s, 'Goblet squat').unit, 'weight');
  assert.deepEqual(movesDone(s), ['Goblet squat']);
});

test('badges are earned for real reasons only, and stay', () => {
  const S = fresh();
  assert.deepEqual(got(S), []);
  S.sessions = [run('2026-12-24')];
  assert.deepEqual(got(S), ['First workout']);
  S.sessions = [lift('2026-12-20', 'Goblet squat', 10, 15, 7), lift('2026-12-22', 'Goblet squat', 10, 20), lift('2026-12-23', 'Plank', 60)];
  ['Weight up', 'New best', 'Early bird', 'One-minute plank', 'On a roll'].forEach((b) => assert.ok(got(S).includes(b), b));
  assert.ok(!got(S).includes('First push-up'));
  S.badges = { 'Fifty strong': '2026-01-01' };
  assert.ok(got(S).includes('Fifty strong') && !newBadges(S).some((b) => b.title === 'Fifty strong'));
});

test('a perfect week needs every planned workout', () => {
  const S = { ...fresh(), program: { name: 'Low-Impact Strength', monday: '2026-12-21', from: '2026-12-21' } };
  S.sessions = [run('2026-12-21'), run('2026-12-23')];
  assert.equal(isPerfectWeek(S, '2026-12-21'), false);
  S.sessions.push(run('2026-12-26'));
  assert.equal(isPerfectWeek(S, '2026-12-21'), true);
});

test('Apple Health lines', () => {
  const read = (line) => readHealth(line, '2026-12-24')[0];
  const x = read('Outdoor Run, Dec 22, 28 min, 2.6 mi, 262 cal');
  assert.deepEqual([x.kind, x.minutes, x.date, x.name, x.extra.join()], ['Run', 28, '2026-12-22', 'Outdoor Run', '2.6 mi,262 cal']);
  assert.equal(read('Yoga, Dec 28, 1h 5 min').date, '2025-12-28');
  assert.equal(read('Yoga, Dec 28, 1h 5 min').minutes, 65);
  assert.equal(read('Pool Swim 12/20/2026 0:45:10').minutes, 45);
  assert.equal(read('Pool Swim 12/20/2026 0:45:10').date, '2026-12-20');
  assert.equal(read('Walk 7:30 AM 20 minutes').minutes, 20);
  assert.equal(readHealth('hello\nHeart rate 80\n', '2026-12-24').length, 0);
});

test('saving, loading and backups', () => {
  const box = {}, storage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; } };
  const S = { ...fresh(), ready: true, sessions: [run('2026-12-24')], theme: 'matcha-green' };
  assert.equal(save(S, storage), true);
  assert.deepEqual(load(storage), S);
  assert.deepEqual(load({ getItem: () => '{broken' }), fresh());
  assert.equal(save(S, { setItem() { throw new Error('full'); } }), false);
  assert.deepEqual(readBackup(backupText(S, '2026-12-24')), S);
  assert.equal(readBackup('{"app":"plate"}'), null);
  assert.equal(readBackup('nope'), null);
  assert.equal(tidy({ sessions: 'x', days: 4 }).days, 4);
  assert.deepEqual(tidy({ sessions: 'x' }).sessions, []);
});

test('dates', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-07', 2), '2026-03-09');
  assert.equal(weeksBetween('2026-12-24', '2027-01-04'), 2);
  assert.equal(minutesText(90), '1 hr 30 min');
});
