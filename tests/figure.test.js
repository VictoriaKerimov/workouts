import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, OLD_MOVES } from '../js/data.js';
import { DEMOS } from '../js/poses.js';
import { body, frame } from '../js/figure.js';

const ALL = MOVES.concat(OLD_MOVES), moments = Array.from({ length: 101 }, (_, i) => i / 100), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const LIMBS = [['hip', 'k', 50], ['k', 'f', 50], ['Hip', 'K', 50], ['K', 'F', 50], ['sh', 'e', 32], ['e', 'w', 32], ['Sh', 'E', 32], ['E', 'W', 32]];

test('every move has a drawn demo, and no demo is left over', () => {
  assert.deepEqual(Object.keys(DEMOS).sort(), ALL.map((m) => m.name).sort());
});
test('nobody goes through the floor or out of the picture at any moment', () => {
  const lowest = { h: 202.5, s: 202.5, c: 202.5, k: 209.5, K: 209.5, f: 208.5, F: 208.5, t: 208.5, T: 208.5, e: 211, E: 211, w: 211, W: 211 };
  ALL.forEach((m) => moments.forEach((f) => {
    const j = body(m, f);
    Object.entries(lowest).forEach(([k, y]) => assert.ok(j[k][1] <= y, `${m.name}: ${k} is at ${j[k][1].toFixed(1)} at ${f}`));
    Object.entries(j).forEach(([k, q]) => assert.ok(q.every(Number.isFinite) && q[0] > 30 && q[0] < 340 && q[1] > -40, `${m.name}: ${k} is at ${q} at ${f}`));
    assert.ok(frame(m, f).every((x) => !/NaN|undefined/.test(x.p + x.c + x.w)), m.name);
  }));
});
test('arms and legs never stretch, and only shorten when they point toward you', () => {
  ALL.forEach((m) => moments.forEach((f) => {
    const j = body(m, f), { poses } = DEMOS[m.name], toward = poses.some((p) => p.k || p.e);
    LIMBS.forEach(([a, b, l]) => { const d = far(j[a], j[b]); assert.ok(d < l + 4.5 && (toward || d > l - 1), `${m.name}: ${a}${b} is ${d.toFixed(1)} at ${f}`); });
  }));
});
test('moves run smoothly, with no joint jumping between two moments', () => {
  ALL.forEach((m) => { for (let i = 1; i <= 200; i++) { const a = body(m, (i - 1) / 200), b = body(m, i / 200); Object.keys(a).forEach((k) => assert.ok(far(a[k], b[k]) < 14, `${m.name}: ${k} jumps ${far(a[k], b[k]).toFixed(1)} at ${i / 200}`)); } });
});
test('no two moves are the same one with another name', () => {
  const seen = {};
  MOVES.forEach((m) => { const key = JSON.stringify([m.gear[0], m.main, DEMOS[m.name]]); assert.ok(!seen[key], `${m.name} and ${seen[key]}`); seen[key] = m.name; });
  assert.equal(new Set(MOVES.map((m) => m.steps.join())).size, MOVES.length);
});
