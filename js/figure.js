// Draws a move as a figure made of thick lines, moving between the two poses in data.js.
// Every line is { p: points, c: colour, w: width, o: opacity }.
import { moveColor } from './muscles.js';

/* Where every joint is, from the hip (0, 0) out. */
function joints(p, heels) {
  const R = Math.PI / 180, go = (o, a, l) => [o[0] + Math.cos(a * R) * l, o[1] + Math.sin(a * R) * l];
  const j = { h: [0, 0] };
  j.s = go(j.h, p[2], 58); j.k = go(j.h, p[3], 50); j.f = go(j.k, p[4], 50); j.K = go(j.h, p[5], 50); j.F = go(j.K, p[6], 50);
  j.e = go(j.s, p[7], 32); j.w = go(j.e, p[8], 32); j.E = go(j.s, p[9], 32); j.W = go(j.E, p[10], 32); j.c = go(j.s, p[2], 29);
  j.t = go(j.f, p[4] - 90 + heels, 15); j.T = go(j.F, p[6] - 90 + heels, 15); j.b = go(j.c, p[2] - 70, 17); j.q = go(j.c, p[2] - 55, 5);
  return j;
}
/* The drawing at one moment: f runs from 0 to 1 over one repeat, and 0.48 is the hardest point of the move. */
export function frame(m, f = 0.48, tint = moveColor(m)) {
  const e = f < 0.42 ? (1 - Math.cos(f / 0.42 * Math.PI)) / 2 : f < 0.55 ? 1 : f < 0.95 ? (1 + Math.cos((f - 0.55) / 0.4 * Math.PI)) / 2 : 0;
  const mix = m.from.map((a, i) => i ? a + (m.to[i] - a) * e : a), a = m.anchor;
  const j = joints(mix, m.scene.includes('heels') ? 42 * e : 0), dx = mix[0] === undefined ? 0 : mix[11] - j[a][0], dy = mix[12] - j[a][1];
  Object.keys(j).forEach((k) => { j[k] = [j[k][0] + dx, j[k][1] + dy]; });
  /* Feet that swing past the floor halfway through a move stay on it. */
  [['k'], ['K'], ['f', 't'], ['F', 'T']].forEach(([k, toe]) => { const under = Math.max(0, j[k][1] - 208); j[k][1] -= under; if (toe) j[toe][1] -= under; });
  const lift = Math.max(0, j.c[1] - 201); ['c', 'b', 'q'].forEach((k) => { j[k][1] -= lift; });
  const out = [], P = (pts, c, w, o) => out.push({ p: pts.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '), c, w, o: o || 1 }), dot = (q, c, w) => P([q, [q[0] + 0.1, q[1]]], c, w);
  const g = (n) => m.scene.indexOf(n) >= 0, wood = 'color-mix(in srgb, var(--ink2) 45%, var(--card))', steel = 'var(--ink2)', acc = 'var(--gear)', reg = tint, near = 'var(--' + reg + '-ink)', mid = 'color-mix(in srgb, var(--' + reg + '-ink) 62%, var(--' + reg + '))';
  if (g('mat')) P([[56, 219], [330, 219]], near, 7, 0.3); else P([[40, 219], [350, 219]], near, 4, 0.3);
  if (g('chair')) { P([[108, 96], [108, 214]], wood, 8); P([[108, 180], [178, 180], [178, 214]], wood, 8); }
  if (g('wall')) P([[287, -30], [287, 214]], 'color-mix(in srgb, var(--ink2) 22%, var(--card))', 42);
  if (g('dipbench')) { P([[62, 162], [138, 162]], wood, 15); P([[76, 166], [76, 214]], wood, 8); P([[128, 166], [128, 214]], wood, 8); }
  if (g('bench')) { P([[74, 158], [208, 158]], wood, 14); P([[92, 162], [92, 214]], wood, 8); P([[192, 162], [192, 214]], wood, 8); }
  if (g('wallback')) P([[112, -30], [112, 214]], 'color-mix(in srgb, var(--ink2) 22%, var(--card))', 42);
  if (g('step')) { P([[218, 178], [290, 178]], wood, 14); P([[222, 182], [222, 214]], wood, 8); P([[286, 182], [286, 214]], wood, 8); }
  if (g('boxR')) { P([[232, 158], [312, 158]], wood, 15); P([[242, 162], [242, 214]], wood, 8); P([[302, 162], [302, 214]], wood, 8); }
  if (g('incline')) { P([[118, 108], [176, 168], [204, 172]], wood, 14); P([[150, 146], [150, 214]], wood, 8); P([[198, 178], [198, 214]], wood, 8); }
  if (g('shoulderpad')) { P([[250, 214], [250, 30]], steel, 7); P([[250, j.s[1] - 14], [j.s[0] - 8, j.s[1] - 14]], steel, 12); }
  if (g('cablelow')) { P([[318, 214], [318, 60]], steel, 8); P([j.w, [318, 200]], steel, 4); }
  if (g('banddoor')) { P([[300, 214], [300, -30]], wood, 10); P([[300, -26], j.w], acc, 5); }
  if (g('bar')) { P([[96, 214], [96, 24], [284, 24], [284, 214]], steel, 7); }
  if (g('pulldown')) { P([[132, 171], [206, 171]], wood, 14); P([[168, 176], [168, 214]], steel, 8); P([[70, 214], [70, -30], [206, -30], j.w], steel, 4); }
  if (g('press')) { P([[60, 110], [98, 188], [146, 196]], wood, 15); P([[104, 196], [104, 214]], steel, 8); }
  if (g('seat')) { P([[100, 74], [112, 162]], wood, 14); P([[112, 170], [180, 170]], wood, 14); P([[146, 176], [146, 214]], steel, 8); }
  if (g('handle')) P([[j.w[0], j.w[1] - 26], [j.w[0], j.w[1] + 26]], steel, 8);
  if (g('cablerow')) { P([[96, 204], [168, 204]], wood, 12); P([[318, 214], [318, 60]], steel, 8); P([[262, 176], [262, 214]], steel, 10); P([j.w, [318, 148]], steel, 4); }
  if (g('cabletop')) { P([[300, 214], [300, -30], [226, -30], j.w], steel, 4); P([[300, 214], [300, -30]], steel, 8); P([[j.w[0] - 9, j.w[1]], [j.w[0] + 9, j.w[1]]], steel, 8); }
  const ring = (q, r) => { dot(q, steel, r * 2); dot(q, 'var(--card)', r * 0.7); }, db = (q) => { const edge = 'var(--' + reg + ')'; P([[q[0] - 11, q[1] - 6], [q[0] - 11, q[1] + 6]], edge, 14); P([[q[0] + 11, q[1] - 6], [q[0] + 11, q[1] + 6]], edge, 14); P([[q[0] - 10, q[1]], [q[0] + 10, q[1]]], acc, 6); P([[q[0] - 11, q[1] - 6], [q[0] - 11, q[1] + 6]], acc, 9); P([[q[0] + 11, q[1] - 6], [q[0] + 11, q[1] + 6]], acc, 9); };
  if (g('dbBoth')) db([j.W[0] + 7, j.W[1] - 5]);
  P([j.s, j.E, j.W], near, 11, 0.45);
  P([j.h, j.K, j.F, j.T], near, 17, 0.45);
  P([j.h, j.k, j.f, j.t], near, 18);
  if (g('press')) P([[j.t[0] + 12, j.t[1] - 34], [j.t[0] + 22, j.t[1] + 34]], steel, 12);
  if (g('pad')) dot([j.f[0], j.f[1] - 8], steel, 17);
  P([j.h, j.s], mid, 29);
  dot([j.c[0] + (j.c[0] - j.q[0]) * 0.3, j.c[1] + (j.c[1] - j.q[1]) * 0.3], near, 31);
  if (g('backbar')) { const q = [j.s[0] - 13, j.s[1] + 2]; dot(q, steel, 48); dot(q, 'var(--card)', 12); }
  if (g('band')) P([j.t, j.w], acc, 5);
  if (g('bandfoot')) P([[j.f[0] + 6, j.f[1] + 7], j.w], acc, 5);
  if (g('bandback')) P([[j.s[0] + (j.b[0] - j.c[0]) * -0.9, j.s[1] + (j.b[1] - j.c[1]) * -0.9], [j.w[0], j.w[1] + 9]], acc, 5);
  if (g('bandhands')) P([j.W, j.w], acc, 5);
  if (g('bandheel')) P([[j.f[0] - 6, j.f[1] + 7], [j.s[0] - 22, j.s[1] + 6], j.w], acc, 5);
  if (g('bandknees')) P([[j.k[0] - 9, j.k[1] - 6], [j.K[0] + 9, j.K[1] + 6]], acc, 12);
  if (g('barhip')) { dot([j.h[0] + 4, j.h[1] - 22], steel, 46); dot([j.h[0] + 4, j.h[1] - 22], 'var(--card)', 12); }
  if (g('barbell')) { dot(j.w, steel, 62); dot(j.w, 'var(--card)', 16); }
  if (g('barsmall')) { dot(j.w, steel, 46); dot(j.w, 'var(--card)', 14); }
  P([j.s, j.e, j.w], 'var(--' + reg + ')', 17); P([j.s, j.e, j.w], near, 12);
  if (g('dbN') || g('dbBoth')) db(j.w);
  if (g('kb')) { P([j.w, [j.w[0], j.w[1] + 1]], steel, 14); const v = Math.atan2(j.w[1] - j.e[1], j.w[0] - j.e[0]); dot([j.w[0] + Math.cos(v) * 17, j.w[1] + Math.sin(v) * 17], acc, 29); }
  return out;
}
