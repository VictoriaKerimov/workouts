// Draws a move as a figure made of thick lines, moving through its poses in poses.js.
// Every line is { p: points, c: colour, w: width, o: opacity }.
import { moveColor } from './muscles.js';
import { DEMOS, NO_DEMO } from './poses.js';

const demoOf = (m) => DEMOS[m.name] || NO_DEMO;

const TORSO = 58, LEG = 50, ARM = 32, NECK = 29, FOOT = 15, SOLE = 208;
const go = (o, a, l) => [o[0] + Math.cos(a * Math.PI / 180) * l, o[1] + Math.sin(a * Math.PI / 180) * l];
const mix = (a, b, e) => Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * e) : typeof a === 'number' ? a + ((b ?? a) - a) * e : a;

/* The knee or elbow between two points, for a limb with two equal halves. A point out of reach is moved closer. */
function reach(from, to, half, side) {
  const dx = to[0] - from[0], dy = to[1] - from[1], far = Math.hypot(dx, dy), d = Math.min(far, half * 2), way = Math.atan2(dy, dx) * 180 / Math.PI;
  return [go(from, way + side * Math.acos(d / half / 2) * 180 / Math.PI, half), far > d ? go(from, way, d) : to];
}
/* One pose with the other side filled in, so any two poses of a move can be mixed. */
function whole(p, front) {
  const q = { ...p }, flip = (v, point) => !front || !v ? v : point ? [2 * p.h[0] - v[0], v[1]] : v.map((x) => 180 - x);
  if (!q.L && !q.F) { q.L = flip(p.l); q.F = flip(p.f, true); q.K = p.root === 'k' ? undefined : flip(p.k, true); q.T = front || p.t === undefined ? undefined : p.t; }
  if (!q.A && !q.W) { q.A = flip(p.a); q.W = flip(p.w, true); q.E = flip(p.e, true); }
  return q;
}
const blend = (a, b, e) => Object.fromEntries(Object.keys(a).filter((k) => a[k] !== undefined).map((k) => [k, b[k] === undefined ? a[k] : mix(a[k], b[k], e)]));

/* Where every joint is: small letters for the near side, capitals for the other one. */
function joints(p, front) {
  const j = {}, root = p.root || 'h', b = p.b;
  if (root === 'h') j.h = p.h;
  if (root === 's') j.h = go(p.s, b + 180, TORSO);
  if (root === 'k') j.h = go(p.k, p.l[0] + 180, LEG);
  if (root === 'f') j.h = go(go(p.f, p.l[1] + 180, LEG), p.l[0] + 180, LEG);
  j.s = go(j.h, b, p.tl || TORSO); j.c = go(j.s, b + (p.hd || 0), p.nk || NECK);
  const wide = (o, d) => front ? go(o, b + 90, d) : o;
  j.hip = wide(j.h, 10); j.Hip = wide(j.h, -10); j.sh = wide(j.s, 21); j.Sh = wide(j.s, -21);
  const leg = (hip, l, f, k, t, side) => {
    let knee, foot;
    if (l) { knee = go(hip, l[0], LEG); foot = go(knee, l[1], LEG); } else if (k) { knee = k; foot = f; } else [knee, foot] = reach(hip, f, LEG, side);
    const toe = t ?? (front ? (side < 0 ? 15 : 165) : Math.atan2(foot[1] - knee[1], foot[0] - knee[0]) * 180 / Math.PI - 90), size = front ? 9 : FOOT;
    /* A foot that turns while it moves is lifted enough to keep its toes on the floor. */
    const under = Math.max(0, go(foot, toe, size)[1] - SOLE, foot[1] - SOLE);
    if (under) { foot = [foot[0], foot[1] - under]; if (!k) [knee, foot] = reach(hip, foot, LEG, side); }
    return [knee, foot, go(foot, toe, size)];
  };
  const arm = (sh, a, w, e, side) => { if (!w) { const elbow = go(sh, a[0], ARM); return [elbow, go(elbow, a[1], ARM)]; } return e ? [e, w] : reach(sh, w, ARM, side); };
  [j.k, j.f, j.t] = leg(j.hip, p.l, p.f, root === 'k' ? undefined : p.k, p.t, -1);
  [j.K, j.F, j.T] = leg(j.Hip, p.L, p.F, p.K, p.T, front ? 1 : -1);
  [j.e, j.w] = arm(j.sh, p.a, p.w, p.e, 1);
  [j.E, j.W] = arm(j.Sh, p.A, p.W, p.E, front ? -1 : 1);
  return j;
}
/* The body at one moment: f runs from 0 to 1 over one repeat, and 0.48 is the hardest point of the move. */
export function body(m, f = 0.48) {
  const d = demoOf(m), e = f < 0.42 ? (1 - Math.cos(f / 0.42 * Math.PI)) / 2 : f < 0.55 ? 1 : f < 0.95 ? (1 + Math.cos((f - 0.55) / 0.4 * Math.PI)) / 2 : 0;
  const poses = d.poses.map((p) => whole(p, d.front)), at = e * (poses.length - 1), i = Math.min(Math.floor(at), poses.length - 2);
  return joints(blend(poses[i], poses[i + 1], at - i), d.front);
}
/* The drawing at one moment. */
export function frame(m, f = 0.48, tint = moveColor(m)) {
  const { front, scene = [] } = demoOf(m), j = body(m, f), out = [];
  const P = (pts, c, w, o) => out.push({ p: pts.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '), c, w, o: o || 1 }), dot = (q, c, w) => P([q, [q[0] + 0.1, q[1]]], c, w);
  const g = (n) => scene.includes(n), all = (n) => scene.filter((x) => x[0] === n).map((x) => x.slice(1));
  const wood = 'color-mix(in srgb, var(--ink2) 45%, var(--card))', wall = 'color-mix(in srgb, var(--ink2) 22%, var(--card))', steel = 'var(--ink2)', acc = 'var(--gear)', near = `var(--${tint}-ink)`, mid = `color-mix(in srgb, var(--${tint}-ink) 62%, var(--${tint}))`;
  const both = [[j.w, j.f, j.k], [j.W, j.F, j.K]], cx = j.s[0], apart = Math.hypot(j.w[0] - j.W[0], j.w[1] - j.W[1]) > 6;

  /* The room */
  all('wall').forEach(([x]) => P([[x, -60], [x, 214]], wall, 42));
  if (g('mat')) P([[56, 219], [330, 219]], near, 7, 0.3); else P([[40, 219], [350, 219]], near, 4, 0.3);
  all('chair').forEach(([x, X, y]) => { P([[x, y - 84], [x, 214]], wood, 8); P([[x, y], [X, y], [X, 214]], wood, 8); });
  if (g('backpad')) P([[195, 66], [195, 158]], wood, 58);
  all('box').forEach(([x, X, y, w]) => { P([[x, y], [X, y]], wood, w || 15); if (y < 200) { P([[x + 12, y + 4], [x + 12, 214]], wood, 8); P([[X - 12, y + 4], [X - 12, 214]], wood, 8); } });
  if (g('incline')) { P([[106, 108], [172, 174]], wood, 14); P([[180, 181], [212, 181]], wood, 14); P([[146, 152], [146, 214]], wood, 8); P([[204, 186], [204, 214]], wood, 8); }
  if (g('shoulderpad')) { P([[258, 214], [258, -20]], steel, 7); P([[258, j.s[1] - 12], [j.s[0] - 10, j.s[1] - 12]], steel, 11); }
  all('cable').forEach(([x, y]) => { P([[x, 214], [x, 50]], steel, 8); P([j.w, [x, y]], steel, 4); });
  if (g('banddoor')) { P([[300, 214], [300, -30]], wood, 10); P([[300, -26], j.w], acc, 5); }
  if (g('bar')) P([[96, 214], [96, 14], [294, 14], [294, 214]], steel, 7);
  if (g('kneepad')) { const y = Math.max(j.k[1], j.f[1]) + 15; P([[195, y], [195, 214]], steel, 8); P([[166, y], [224, y]], wood, 12); }
  if (g('pulldown')) { P([[96, 214], [96, -32], [294, -32], [294, 214]], steel, 6); P([[195, -32], [195, j.w[1]]], steel, 4); P([[j.W[0] - 16, j.W[1] + 5], [j.W[0], j.w[1]], j.w, [j.w[0] + 16, j.w[1] + 5]], steel, 6); }
  if (g('press')) { P([[62, 112], [98, 190], [146, 198]], wood, 15); P([[104, 198], [104, 214]], steel, 8); P([[172, 192], [316, 116]], steel, 6); P([[300, 126], [300, 214]], steel, 8); }
  if (g('seat')) { P([[119, 72], [127, 160]], wood, 14); P([[128, 170], [184, 170]], wood, 14); P([[156, 176], [156, 214]], steel, 8); }
  if (g('hippad')) { P([[196, 156], [196, 214]], steel, 8); P([[215, 128], [186, 157]], wood, 15); P([[104, 178], [104, 214]], steel, 8); P([[92, 184], [112, 204]], wood, 11); P([[104, 212], [196, 212]], steel, 7); }
  if (g('handle')) P([[j.w[0], j.w[1] - 26], [j.w[0], j.w[1] + 26]], steel, 8);
  if (g('footplate')) P([[245, 160], [245, 214]], steel, 9);
  if (g('cabletop')) { P([[300, 214], [300, -30], [226, -30], j.w], steel, 4); P([[300, 214], [300, -30]], steel, 8); P([[j.w[0] - 9, j.w[1]], [j.w[0] + 9, j.w[1]]], steel, 8); }
  if (g('rope')) { P([[318, 214], [318, -20]], steel, 8); P([[318, 26], j.w], steel, 4); }
  if (g('levers')) both.forEach(([w], i) => { const x = i ? 96 : 294; P([[x, 214], [x, w[1]], w], steel, 6); });
  const onBack = go(j.s, Math.atan2(j.s[1] - j.h[1], j.s[0] - j.h[0]) * 180 / Math.PI - 92, 12);
  const plate = (q, r) => dot(q, steel, r * 2), hub = (q) => { dot(q, steel, 17); dot(q, 'var(--card)', 7); };
  if (g('barbell')) plate(j.w, 30);
  if (g('barsmall')) plate(j.w, 24);

  /* Weights: `turn` is the way the handle points */
  const db = (q, turn = 0) => {
    const ends = [-11, 11].map((d) => { const c = go(q, turn, d); return [go(c, turn + 90, 6), go(c, turn - 90, 6)]; });
    ends.forEach((x) => P(x, `var(--${tint})`, 14)); P([go(q, turn, -10), go(q, turn, 10)], acc, 6); ends.forEach((x) => P(x, acc, 9));
  };
  const lower = (e, w) => Math.atan2(w[1] - e[1], w[0] - e[0]) * 180 / Math.PI;
  const hold = (e, w) => {
    if (g('db')) db(w);
    if (g('dbUp')) db(w, 90);
    if (g('dbTurn')) db(w, lower(e, w) - 90);
    if (g('dbEnd')) { dot(w, `var(--${tint})`, 29); dot(w, acc, 24); dot(w, `var(--${tint})`, 7); }
    if (g('kb')) { dot(w, steel, 14); dot(go(w, lower(e, w), 17), acc, 29); }
  };

  /* The person */
  const legs = () => { P([j.Hip, j.K, j.F, j.T], near, 17, front ? 1 : 0.45); P([j.hip, j.k, j.f, j.t], near, 18); };
  if (!front) {
    if (apart && !g('dbUp') && !g('box') && scene.every((x) => x[0] !== 'box')) hold(j.E, j.W);
    P([j.s, j.E, j.W], near, 11, 0.45);
  }
  const seat = front && g('backpad') || g('pulldown');
  if (!seat) legs();
  if (g('press')) { const c = go(j.f, -28, 13); P([go(c, 62, 32), go(c, 62, -36)], steel, 11); }
  if (g('pad')) dot(go(j.f, lower(j.k, j.f) - 90, 13), steel, 17);
  if (g('padunder')) dot(go(j.f, lower(j.k, j.f) + 90, 14), steel, 17);
  if (g('backbar')) plate(onBack, 25);
  if (front) {
    const b = Math.atan2(j.s[1] - j.h[1], j.s[0] - j.h[0]) * 180 / Math.PI, at = (o, along, side) => go(go(o, b, along), b + 90, side);
    P([at(j.s, -4, -13), at(j.s, -4, 13), at(j.h, 2, 8), at(j.h, 2, -8), at(j.s, -4, -13), at(j.h, 2, 0)], mid, 22); P([at(j.s, -8, 0), j.h], mid, 26);
  } else P([j.h, j.s], mid, 29);
  if (seat) legs();
  if (g('thighpad')) P([[172, 146], [218, 146]], steel, 13);
  if (g('innerpads')) [j.k, j.K].forEach((k, i) => { const x = k[0] + (i ? 14 : -14); P([[x, k[1] - 10], [x, k[1] + 14]], steel, 9); });
  if (g('sidepads')) [j.k, j.K].forEach((k, i) => { const x = k[0] + (i ? -15 : 15); P([[x, k[1] - 10], [x, k[1] + 14]], steel, 11); });
  dot(j.c, near, 31);
  if (g('backbar')) hub(onBack);
  if (g('band')) P([j.t, j.w], acc, 5);
  if (g('bandfoot')) P([[j.f[0] + 6, j.f[1] + 7], j.w], acc, 5);
  if (g('bandfeet')) both.forEach(([w, foot]) => P([[foot[0], foot[1] + 7], w], acc, 5));
  if (g('bandback')) { const b = lower(j.h, j.s); P([go(go(j.s, b - 90, 14), b + 180, 16), [j.w[0], j.w[1] + 5]], acc, 5); }
  if (g('bandheel')) P([[j.f[0] - 6, j.f[1] + 7], [j.s[0] - 20, j.s[1] + 8], j.w], acc, 5);
  if (g('bandknees')) P([[j.K[0] - 7, j.K[1] - 9], [j.k[0] + 7, j.k[1] - 9]], acc, 9);
  if (g('bandthigh')) { const a = lower(j.h, j.k), q = go(j.k, a, -14); P([go(q, a + 90, 9), go(q, a - 90, 9)], acc, 9); }
  if (g('barhip')) { const q = [j.h[0] + 4, j.h[1] - 22]; plate(q, 23); hub(q); }
  const arm = (sh, e, w) => { P([sh, e, w], `var(--${tint})`, 17); P([sh, e, w], near, 12); };
  if (g('barfront')) { P([[cx - 82, j.w[1]], [cx + 82, j.w[1]]], steel, 6); [-72, 72].forEach((d) => P([[cx + d, j.w[1] - 17], [cx + d, j.w[1] + 17]], steel, 12)); }
  if (g('grips')) both.forEach(([w]) => P([[w[0], w[1] - 16], [w[0], w[1] + 16]], steel, 8));
  if (front) { arm(j.Sh, j.E, j.W); hold(j.E, j.W); }
  arm(j.sh, j.e, j.w);
  if (m.name === 'Hand-resisted curl') arm(j.Sh, j.E, j.W);
  if (g('bandhands')) P([j.W, j.w], acc, 5);
  if (g('barbell') || g('barsmall')) hub(j.w);
  hold(j.e, j.w);
  return out;
}
