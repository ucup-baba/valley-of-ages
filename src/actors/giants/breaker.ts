import { rng } from '../../core/rng';
import type { Geo } from '../../world/geo';
import { spl } from '../quad';
import { clamp, fang, lerp, mixHex, smooth, V, vein, type V3 } from './kit';

const DEEP = '#0f5068', MID = '#1f8f96', LIT = '#63e2cc', PALE = '#c9f5ea', FOAM = '#fbfffb', SHADE = '#9fdcd8';
/** Seen from the side, back to front: up, over, and a very long way down. */
const CUT = [[-9.5, -4], [-8.2, -0.4], [-6.0, 0.7], [-3.9, 1.95], [-2.0, 3.3], [-0.5, 4.25], [0.9, 4.65], [2.1, 4.48], [2.95, 3.9], [3.18, 3.3], [2.72, 3.36], [2.0, 3.56], [1.25, 3.2], [0.72, 2.3], [0.60, 1.3], [0.95, 0.35], [1.7, -0.5], [2.1, -4]];

/** Half of a wave that somebody once made a famous print of: `w` metres, from x = 0 off to one side, running towards +z. */
export function breaker(g: Geo, w: number, s: 1 | -1) {
  const R = rng(s > 0 ? 5 : 9), high = (x: number) => (1 + 0.12 * Math.sin(x * 0.55 + 1 + s) + 0.07 * Math.sin(x * 1.35)) * lerp(0.42, 1, smooth(0, 2.6, x)), at = (x: number, v: number, out = 0): V3 => { const [z, y] = spl(CUT, v), [z2, y2] = spl(CUT, Math.min(1, v + 0.01)), l = Math.hypot(z2 - z, y2 - y) || 1, h = high(x), lag = 0.55 * Math.sin(x * 0.8 + s) + 0.3 * Math.sin(x * 2.1), n = out / l; return V(s * (x - 1.1 * smooth(0.30, 0.55, v) * (1 - smooth(0, 2.4, x))), y * h - (z2 - z) * -n, z + lag + (y2 - y) * -n); };
  g.surf(Math.round(w * 1.2), 40, (u, v) => at(u * w, v), { flip: s < 0, us: w * 0.3, vs: 3, color: (_, v) => { if (v < 0.30) g.set('wax', mixHex(DEEP, MID, smooth(0.05, 0.28, v))); else if (v < 0.61) g.set('skin', v < 0.36 ? SHADE : FOAM); else g.set('wax', v < 0.65 ? PALE : v < 0.78 ? mixHex(LIT, MID, smooth(0.65, 0.78, v)) : mixHex(MID, DEEP, smooth(0.78, 0.95, v))); } });
  // the lines it was cut with
  for (let i = 0; i < w / 0.85; i++) { const x = 0.35 + i * 0.85 + 0.25 * R(), hex = i % 3 === 0 ? FOAM : i % 3 === 1 ? PALE : LIT; g.set('skin', hex).line(0); for (const [a, b] of [[0.66, 0.93], [0.08, 0.30]]) { const pts: V3[] = []; for (let k = 0; k <= 9; k++) { const v = lerp(a, b, k / 9); pts.push(at(Math.min(w, x + 0.5 * Math.sin(k * 0.55 + i) * (k / 9)), v, 0.03)); } vein(g, pts, i % 3 ? 0.075 : 0.115, () => {}, { sides: 5 }); } }
  // and claws
  for (let i = 0; i < w / 0.62; i++) { const x = 0.15 + i * 0.62 + 0.3 * R(), v = 0.50 + 0.04 * R(), a = at(Math.min(w, x), v), k = 0.75 + 0.6 * R(), sw = (R() - 0.5) * 0.5, tip = a.clone().add(V(sw, -0.62 * k, 0.62 * k)); g.set('skin', i % 4 ? FOAM : PALE); fang(g, a.clone().add(V(0, 0.16, -0.18)), tip, 0.21 * k, V(-sw * 0.3, 0.20 * k, 0.26 * k), 6, 5); for (const q of [-1, 1]) { const m = a.clone().lerp(tip, 0.42).add(V(0, 0.12, 0.12)); fang(g, m, m.clone().add(V(q * 0.34 * k, -0.34 * k, 0.22 * k)), 0.09 * k, V(q * 0.06, 0.10 * k, 0.06), 5, 4); } }
  for (let i = 0; i < w * 1.1; i++) { const x = R() * w, top = i % 2 === 0, r = 0.13 + 0.24 * R(), p = at(x, top ? 0.36 + 0.10 * R() : 0.90 + 0.02 * R(), top ? 0.05 : 0.1); g.set('skin', FOAM).at(p.x, p.y, p.z, () => g.ball(r * 1.25, r, r, 8)); } void clamp;
}
