import test from 'node:test';
import assert from 'node:assert/strict';
import { readHealth } from '../js/activities.js';
import { fresh } from '../js/store.js';
import * as T from '../js/training.js';
import { connection, planAhead, workoutsDoc } from '../js/connect.js';
import { addDays } from '../js/dates.js';
import * as Sync from '../js/sync.js';

/* The same code and document are checked in the Calorie Tracker's tests/sync.test.js, so the apps can't drift apart. */
const CODE = '01234-56789-ABCDE-FGHJK-MNPQR-S';
const ROOM = '39dde48952ccf47a8f98555c7a190f2391193fd139d7c8372601236a77cd1f98';
const SEALED = '5lzoJGDh6s6g/u1W.A5iYVWe131Z+TZ33v85HjLL4laeMQjYfABVS8Kqshw3HpE5GAul3ZZw79A==';
const run = { id: 'a', date: '2026-12-24', at: '2026-12-24T17:00:00.000Z', kind: 'Run', name: 'Run', minutes: 30 };
const lift = { id: 'b', date: '2026-12-25', at: '2026-12-25T17:00:00.000Z', kind: 'Workout', name: 'Full body', minutes: 45, feel: 'Just right', moves: [{ name: 'Goblet squat', sets: [{ reps: 10, weight: 20 }] }] };

test('the code makes the same room as in the Calorie Tracker, and its documents open here', async () => {
  const room = await Sync.openRoom(CODE);
  assert.equal(room.id, ROOM);
  assert.deepEqual(await Sync.unseal(room, 'yum', SEALED), { hello: 'Crème brûlée' });
});

test('only what the Calorie Tracker needs is shared, for the last 60 days', () => {
  const old = { ...run, id: 'old', date: '2026-10-01' };
  assert.deepEqual(workoutsDoc([old, run, { ...lift, kcal: 210, warm: { kind: 'Bike', minutes: 10 } }], '2026-12-25'), { v: 1, from: '2026-10-26', plan: [], done: [
    { id: 'a', date: '2026-12-24', kind: 'Run', type: 'Cardio', name: 'Run', minutes: 30, end: Date.parse('2026-12-24T17:00:00Z') },
    { id: 'b', date: '2026-12-25', kind: 'Workout', type: 'Strength', name: 'Full body', minutes: 45, end: Date.parse('2026-12-25T17:45:00Z'), warm: { kind: 'Bike', minutes: 10 }, kcal: 210 },
  ] });
});

test('a workout pasted without a time is shared without an end', () => {
  const [sent] = workoutsDoc([{ ...run, at: new Date('2026-12-24T12:00:00').toISOString() }], '2026-12-25').done;
  assert.equal('end' in sent, false);
});

test('the planned workouts of the next two weeks are shared, until they are done', () => {
  const today = '2026-12-28', S = { ...fresh(), ...T.startProgram(fresh(), 'Total Body Strength', today) }, days = Array.from({ length: 14 }, (_, i) => addDays(today, i)).filter((d) => T.plannedFor(S, d));
  const plan = planAhead(S, today);
  assert.ok(plan.length > 0);
  assert.deepEqual(plan.map((p) => p.date), days);
  assert.equal(plan[0].name, T.plannedFor(S, days[0]));
  assert.equal(planAhead({ ...S, warmKind: 'Run', warmMinutes: 20 }, today)[0].minutes, planAhead({ ...S, warm: false }, today)[0].minutes + 20);
  assert.equal(planAhead({ ...S, warm: false, minutes: { date: days[0], n: 25 } }, today)[0].minutes, 25);
  /* The easy moves of a warm-up count too, so both apps show the same time. */
  assert.ok(plan[0].minutes > planAhead({ ...S, warm: false }, today)[0].minutes);
  assert.equal(planAhead({ ...S, sessions: [{ ...lift, date: days[0] }] }, today)[0].date, days[1]);
  assert.deepEqual(planAhead(fresh(), today), []);
});

test('calories in a pasted Apple Health workout are kept', () => {
  assert.equal(readHealth('Outdoor Run, 30 min, 312 kcal', '2026-12-25')[0].kcal, 312);
  assert.equal('kcal' in readHealth('Outdoor Run, 30 min', '2026-12-25')[0], false);
});

test('connects, sends changes, notices the tracker, says when it fails, and disconnects', async () => {
  const docs = {}, room = await Sync.openRoom(CODE), kept = {}, real = globalThis.fetch;
  const storage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; }, removeItem: (k) => { delete kept[k]; } };
  let down = false, list = [run];
  globalThis.fetch = async (url, { method, body, headers }) => {
    assert.equal(headers.Authorization, `Bearer ${ROOM}`);
    if (down) throw new Error('offline');
    const app = url.split('/v1/docs/')[1];
    if (method === 'PUT') docs[app] = { body };
    if (method === 'DELETE') { delete docs[app]; return new Response(null, { status: 204 }); }
    return Response.json({ docs });
  };
  try {
    const link = connection({ sessions: () => list, changed() {}, storage, url: 'https://sync.test' });
    assert.equal(link.connect('nope'), false);
    assert.equal(link.status(), 'Not connected');
    assert.equal(link.connect(CODE.toLowerCase()), true);
    await link.sync();
    assert.match(link.status(), /not found/);
    assert.equal((await Sync.unseal(room, 'workouts', docs.workouts.body)).done.length, 1);
    docs.plate = { body: await Sync.seal(room, 'plate', { v: 1 }) };
    list = [run, lift];
    await link.sync();
    assert.equal(link.status(), 'Connected');
    assert.equal((await Sync.unseal(room, 'workouts', docs.workouts.body)).done.length, 2);
    down = true;
    await link.sync();
    assert.match(link.status(), /try again/);
    down = false;
    assert.equal(connection({ sessions: () => list, changed() {}, storage }).connected(), true);
    await link.disconnect();
    assert.equal(docs.workouts, undefined);
    assert.equal(link.connected(), false);
    assert.deepEqual(kept, {});
  } finally { globalThis.fetch = real; }
});
