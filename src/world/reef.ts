import * as THREE from 'three';
import { clamp, col, lerp, mixHex, smooth, TAU } from '../core/math';
import { noise3, type Rng } from '../core/rng';
import { TILE } from '../render/atlas';
import type { EraWorld } from './eraworld';
import { SPECIES, type Species } from './flora';
import type { Geo } from './geo';
import { AT } from './layout';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), BASE = '#cdbfb4', PALE = '#fffaf2';
type Make = (g: Geo, r: Rng, lod: number) => void;
/** One piece of a branch: a ring at each end and a rounded tip. */
function twig(g: Geo, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, seg: number, flat = 1) {
  const d = b.clone().sub(a).normalize(), s = Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), x = s.clone().cross(d).normalize(), y = d.clone().cross(x);
  g.surf(seg, 2, (u, v) => { const k = u * TAU, R = v < 0.25 ? r0 : v < 0.75 ? r1 : 0, p = v < 0.25 ? a : b; return p.clone().addScaledVector(x, Math.cos(k) * R).addScaledVector(y, Math.sin(k) * R * flat).addScaledVector(d, v > 0.75 ? r1 * 0.8 : 0); }, { close: true, us: r0 * 8, vs: 1, flip: true });
}
const turned = (d: THREE.Vector3, r: Rng, k: number, up = 0.25) => d.clone().add(V((r() - 0.5) * k, (r() - 0.2) * k * 0.5 + up, (r() - 0.5) * k)).normalize();

/** Branches of branches. `lamp` puts a light at the end of each. */
const branching = (lamp = false): Make => (g, r, lod) => {
  const go = (p: THREE.Vector3, d: THREE.Vector3, L: number, R: number, k: number) => {
    const e = p.clone().addScaledVector(d, L); g.set('bone', mixHex(BASE, PALE, k / 2.2), 0.05); twig(g, p, e, R, R * 0.78, lod ? 4 : 6); if (k < (lod ? 1 : 2)) { const n = k ? 2 : 3; for (let i = 0; i < n; i++) go(e.clone().addScaledVector(d, -R * 0.5), turned(d, r, 1.5), L * r.range(0.6, 0.85), R * 0.74, k + 1); }
    else if (lamp) { g.set('wax', PALE, 0, { emit: 0.62 }); g.at(e.x, e.y, e.z, () => g.ball(R * 1.5, R * 1.7, R * 1.5, lod ? 5 : 8)); } else { g.set('bone', '#ffffff'); twig(g, e.clone().addScaledVector(d, -0.01), e.clone().addScaledVector(d, R * 1.3), R * 0.80, R * 0.36, lod ? 3 : 5); }
  };
  const n = lod ? 4 : 6; for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.5, k = i ? 0.45 + 0.4 * r() : 0.1; go(V(Math.cos(a) * 0.05, -0.08, Math.sin(a) * 0.05), V(Math.cos(a) * k, 0.85, Math.sin(a) * k).normalize(), r.range(0.24, 0.38), 0.058, 0); }
};
const plate: Make = (g, r, lod) => {
  const tier = (x: number, y: number, z: number, R: number, ph: number) => { g.set('bone', BASE); twig(g, V(x * 0.3, -0.1, z * 0.3), V(x, y + 0.03, z), 0.10 * R + 0.03, 0.15 * R, lod ? 5 : 8); g.at(x, y, z, () => g.lathe([[0.13 * R, 0], [0.60 * R, 0.055], [0.98 * R, 0.120], [R, 0.150], [0.88 * R, 0.142], [0.45 * R, 0.115], [0, 0.105]], lod ? 11 : 26, { flute: (a) => 1 + 0.07 * Math.sin(a * 5 + ph) + 0.035 * Math.sin(a * 13 + ph), us: 3, vs: 2, color: (_, v) => { g.set('bone', v > 0.42 && v < 0.62 ? '#ffffff' : v < 0.4 ? '#a89a92' : mixHex(PALE, BASE, smooth(0.6, 1, v))); } }), 0, (r() - 0.5) * 0.14, (r() - 0.5) * 0.14); };
  tier(0, 0.32, 0, 0.62, r() * 6); tier(0.34, 0.16, 0.22, 0.38, r() * 6); if (!lod) tier(-0.30, 0.52, 0.12, 0.40, r() * 6);
};
const brain: Make = (g, r, lod) => {
  const s = r() * 40; g.set('bone', BASE); g.surf(lod ? 12 : 40, lod ? 6 : 19, (u, v) => { const a = u * TAU, t = lerp(-0.25, Math.PI / 2, v), d = V(Math.cos(a) * Math.cos(t), Math.sin(t), Math.sin(a) * Math.cos(t)), m = lod ? 0.5 : 0.5 + 0.5 * Math.sin(noise3(d.x * 2.1 + s, d.y * 2.1, d.z * 2.1, 9) * 21), k = 1 + 0.055 * m + 0.06 * noise3(d.x * 1.3, d.y * 1.3 + s, d.z * 1.3, 4); g.color(mixHex('#a3958c', PALE, smooth(0.25, 0.75, m))); return d.multiplyScalar(0.46 * k).setY(d.y * 0.80); }, { close: true, us: 3, vs: 2, ao: (_, v) => smooth(-0.1, 0.45, v) * 0.5 + 0.5 });
};
const tubes: Make = (g, r, lod) => {
  const n = lod ? 4 : 7; for (let i = 0; i < n; i++) { const a = i * 2.4, q = 0.16 * Math.sqrt(i), h = r.range(0.35, 0.82) * (1 - i * 0.05), R = r.range(0.062, 0.095); g.at(Math.cos(a) * q, -0.05, Math.sin(a) * q, () => g.lathe([[R * 0.74, 0], [R * 0.95, h * 0.45], [R * 1.12, h * 0.96], [R * 1.02, h], [R * 0.80, h * 0.97], [R * 0.6, h * 0.8], [0, h * 0.7]], lod ? 6 : 10, { us: 1, vs: 1.4, color: (_, v) => { g.set('plain', v > 0.75 ? '#5a4c52' : v > 0.42 ? '#ffffff' : mixHex(BASE, PALE, v * 2)); } }), a, 0.05 + 0.10 * r(), (r() - 0.5) * 0.3); }
};
/** A net held up across the current. */
const fan: Make = (g, r, lod) => {
  const go = (x: number, y: number, a: number, L: number, R: number, k: number) => { const e = V(x + Math.sin(a) * L, y + Math.cos(a) * L, (r() - 0.5) * 0.03); g.set('bone', mixHex(BASE, PALE, k / 5), 0, { sway: clamp(y * 0.26) }); twig(g, V(x, y, 0), e, R, R * 0.74, lod ? 3 : 4, 0.7); if (k < (lod ? 3 : 5) && Math.abs(a) < 1.9) for (const s of [-1, 1]) go(e.x, e.y, a + s * r.range(0.22, 0.44), L * r.range(0.74, 0.90), R * 0.72, k + 1); };
  go(0, -0.06, 0, 0.22, 0.040, 0); go(0, 0.02, 0.5, 0.18, 0.026, 1); go(0, 0.02, -0.5, 0.18, 0.026, 1);
};
const anemone = (lamp = false): Make => (g, r, lod) => {
  g.set('skin', BASE).lathe([[0.15, -0.05], [0.12, 0.08], [0.15, 0.17], [0.17, 0.20], [0.10, 0.205], [0, 0.18]], lod ? 8 : 14); const n = lod ? 12 : 36;
  for (let i = 0; i < n; i++) { const q = Math.sqrt((i + 0.5) / n), a = i * 2.4, l = lerp(0.20, 0.30, q) * r.range(0.85, 1.15), o = V(Math.cos(a), 0, Math.sin(a)), p = o.clone().multiplyScalar(q * 0.15).setY(0.19), e = p.clone().addScaledVector(o, l * q * 0.85).add(V(0, l * (1.05 - 0.5 * q), 0)), m = p.clone().lerp(e, 0.5).add(V(0, l * 0.12, 0)), pts = [p, m, e]; g.surf(lod ? 3 : 5, lod ? 2 : 4, (u, v) => { const k = u * TAU, c = pts[0].clone().multiplyScalar((1 - v) ** 2).addScaledVector(pts[1], 2 * v * (1 - v)).addScaledVector(pts[2], v * v), R = v > 0.99 ? 0 : v > 0.7 ? 0.0200 : lerp(0.0175, 0.012, v); g.set(lamp && v > 0.6 ? 'wax' : 'skin', v > 0.6 ? '#ffffff' : mixHex(BASE, PALE, v), 0, { sway: 0.16 + v * 0.22, emit: lamp && v > 0.6 ? 0.6 : 0 }); return c.add(V(Math.cos(k) * R, 0, Math.sin(k) * R)); }, { close: true }); }
};
/** As tall as the water lets it be. */
const kelp: Make = (g, r, lod) => {
  const n = lod ? 2 : 4; for (let i = 0; i < n; i++) {
    const a = i * 1.9 + r(), q = i ? 0.22 : 0, h = r.range(2.6, 3.7), at = (t: number) => V(Math.cos(a) * q * (1 + t) + Math.sin(t * 3.4 + i) * 0.13, h * t - 0.05, Math.sin(a) * q * (1 + t) + Math.cos(t * 2.8 + i * 2) * 0.11 - 0.1), sw = (y: number) => clamp(0.05 + y * 0.21); const rows = lod ? 4 : 9;
    g.surf(lod ? 3 : 5, rows, (u, v) => { const p = at(v), k = u * TAU, R = lerp(0.026, 0.010, v); g.set('plain', '#d8cfa8', 0, { sway: sw(p.y) }); return p.add(V(Math.cos(k) * R, 0, Math.sin(k) * R)); }, { close: true });
    const m = lod ? 6 : 13; for (let j = 0; j < m; j++) { const t = lerp(0.10, 1, (j + 0.5) / m), p = at(t), b = j * 2.4 + i, l = lerp(0.62, 0.92, r()) * (t > 0.85 ? 1.15 : 1), o = V(Math.cos(b), 0, Math.sin(b)), side = V(-o.z, 0, o.x), up = lerp(0.25, 0.95, t); if (!lod) { g.set('plain', '#ffffff', 0, { sway: sw(p.y) }); g.at(p.x + o.x * 0.035, p.y, p.z + o.z * 0.035, () => g.ball(0.024, 0.032, 0.024, 6)); }
      const th = o.clone().multiplyScalar(-up).add(V(0, 1, 0)).normalize(); g.surf(4, lod ? 2 : 6, (u, v) => { const K = [-1, 0, 1, 0, -1][Math.round(u * 4)], T = [0, 1, 0, -1, 0][Math.round(u * 4)], w = 0.075 * Math.sin(clamp(v * 1.06) ** 0.7 * Math.PI) + 0.006, c = p.clone().addScaledVector(o, l * v * (1 - 0.25 * v)).add(V(0, l * up * v * (0.55 + 0.1 * v), 0)).addScaledVector(side, Math.sin(v * 9 + j) * 0.028); g.set('plain', mixHex('#e2d6ae', '#ffffff', v), 0, { sway: clamp(sw(p.y) + v * 0.06) }); return c.addScaledVector(side, K * w).addScaledVector(th, T * 0.007); }, { us: 1, vs: 2, flip: true }); }
  }
};
const clam: Make = (g, r, lod) => {
  const lip = r.pick(['#38c8e0', '#9a6af0', '#4ad89a']), spot = mixHex(lip, '#ffffff', 0.55), n = lod ? 14 : 34, wave = (u: number) => Math.abs(Math.sin(u * Math.PI * 4.5));
  for (const s of [1, -1]) g.surf(n, lod ? 4 : 7, (u, v) => { const x = lerp(-1, 1, u), k = Math.sqrt(1 - x * x * 0.88), w = wave(u); g.set('ceramic', mixHex('#8d8a7c', '#e8ddc8', v), 0); return V(x * 0.44 * lerp(0.25, 1, v ** 0.6), -0.06 + 0.40 * v * k * lerp(0.8, 1, w), s * (0.05 + (0.23 * Math.sin(v * 2.5) + 0.05 * v * w) * k)); }, { flip: s > 0, us: 3, vs: 1 });
  g.surf(n, 4, (u, v) => { const x = lerp(-0.97, 0.97, u), k = Math.sqrt(1 - x * x * 0.88), w = wave(u), q = lerp(-1, 1, v), y = -0.055 + 0.40 * k * lerp(0.8, 1, w) * (1 - 0.12 * (1 - Math.abs(q)) * 2); g.set('skin', Math.abs(q) > 0.8 ? spot : lip, 0, { emit: 0.12 }); return V(x * 0.43, y + 0.012, q * (0.215 + 0.035 * w) * k); });
};
/** Shells that grew like organ pipes and built reefs before there were many corals to do it. */
const rudist: Make = (g, r, lod) => {
  const n = lod ? 4 : 7; for (let i = 0; i < n; i++) { const a = i * 2.4, q = 0.19 * Math.sqrt(i), h = r.range(0.38, 0.72), R = r.range(0.085, 0.125), lx = (r() - 0.5) * 0.24, lz = (r() - 0.5) * 0.24, seg = lod ? 7 : 16; g.at(Math.cos(a) * q, -0.08, Math.sin(a) * q, () => { const ax = (t: number) => V(lx * t * t, h * t, lz * t * t); g.surf(seg, lod ? 3 : 6, (u, v) => { const k = u * TAU, rr = R * lerp(0.42, 1.04, v ** 0.7) * (1 + (lod ? 0 : 0.055 * Math.cos(k * 8))); g.set('ceramic', mixHex('#a89880', PALE, v * 0.8 + 0.2 * Math.abs(Math.sin(v * 12)))); return ax(v).add(V(Math.cos(k) * rr, 0, Math.sin(k) * rr)); }, { close: true }); const t = ax(1); g.set('ceramic', '#e8dccb').at(t.x, t.y + 0.012, t.z, () => g.dome(R * 1.02, R * 0.42, seg, lod ? 2 : 4), 0, (r() - 0.5) * 0.4); }); }
};
const sealily: Make = (g, r, lod) => {
  const h = r.range(0.75, 1.25), bend = 0.16, at = (t: number) => V(Math.sin(t * 1.8) * bend, h * t - 0.05, Math.sin(t * 2.6) * 0.05); g.surf(lod ? 4 : 6, lod ? 3 : 8, (u, v) => { const k = u * TAU, R = 0.017 * (1 + 0.25 * (Math.round(v * 8) % 2)); g.set('bone', BASE, 0, { sway: clamp(v * h * 0.24) }); return at(v).add(V(Math.cos(k) * R, 0, Math.sin(k) * R)); }, { close: true });
  const c = at(1), sw = clamp(h * 0.24), n = lod ? 7 : 13; g.set('bone', BASE, 0, { sway: sw }).at(c.x, c.y, c.z, () => g.lathe([[0.02, -0.03], [0.05, 0.02], [0.055, 0.06], [0, 0.07]], 8)); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, out = i % 2 ? 0.95 : 0.5, d = V(Math.cos(a) * out, 0.85, Math.sin(a) * out).normalize(), L = 0.17, side = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.085); g.mat('plant', { sway: clamp(sw + 0.08) }).color(i % 2 ? PALE : '#ecdccb'); g.leaf(c.clone().addScaledVector(d, L + 0.03), side, d.clone().multiplyScalar(L), TILE.fern, d.clone().setY(0.6).normalize(), 1); }
};
const barrel: Make = (g, r, lod) => { const h = r.range(0.62, 0.95); g.lathe([[0.18, -0.08], [0.27, h * 0.35], [0.30, h * 0.72], [0.25, h], [0.20, h * 1.02], [0.17, h * 0.9], [0.12, h * 0.6], [0, h * 0.5]], lod ? 10 : 30, { flute: (a) => 1 + (lod ? 0 : 0.06 * Math.cos(a * 10)), us: 2, vs: 2, color: (_, v) => { g.set('fur', v > 0.68 ? '#5d4d50' : v > 0.48 ? '#ffffff' : mixHex('#b6a69c', PALE, v * 2)); } }); };
const urchin: Make = (g, r, lod) => { g.set('ceramic', '#b8a8b8').at(0, 0.07, 0, () => g.ball(0.085, 0.07, 0.085, lod ? 6 : 10)); const n = lod ? 14 : 44; for (let i = 0; i < n; i++) { const y = 1 - (1.35 * (i + 0.5)) / n, k = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4, d = V(Math.cos(a) * k, y, Math.sin(a) * k); g.set('ceramic', i % 3 ? '#e8dcea' : '#ffffff'); twig(g, d.clone().multiplyScalar(0.06).add(V(0, 0.07, 0)), d.clone().multiplyScalar(0.17 + 0.05 * r()).add(V(0, 0.07, 0)), 0.0085, 0.0025, 3); } };
const star: Make = (g, _r, lod) => { g.surf(lod ? 20 : 40, lod ? 2 : 4, (u, v) => { const a = u * TAU, p = Math.cos(a * 2.5) ** 2, R = 0.19 * (0.34 + 0.66 * p ** 1.3), k = 1 - v; g.set('fur', v > 0.55 || (!lod && Math.round(u * 40) % 8 === 0 && v > 0.2) ? '#ffffff' : mixHex(PALE, BASE, 0.5)); return V(Math.cos(a) * R * k, 0.012 + 0.042 * Math.sin(v * 1.57), Math.sin(a) * R * k); }, { close: true, us: 2, vs: 1 }); };
const finger: Make = (g, r, lod) => { const n = lod ? 4 : 8; for (let i = 0; i < n; i++) { const a = i * 2.4, q = 0.12 * Math.sqrt(i), h = r.range(0.16, 0.34), R = r.range(0.055, 0.08); g.set('skin', PALE, 0.04, { sway: 0.06 }).at(Math.cos(a) * q, h * 0.8, Math.sin(a) * q, () => g.surf(lod ? 6 : 11, lod ? 4 : 8, (u, v) => { const k = u * TAU, t = (v - 0.5) * Math.PI, b = 1 + (lod ? 0 : 0.10 * Math.sin(k * 5 + i) * Math.sin(v * 13)); return V(Math.cos(k) * Math.cos(t) * R * b, Math.sin(t) * h, Math.sin(k) * Math.cos(t) * R * b); }, { close: true }), 0, (r() - 0.5) * 0.6, (r() - 0.5) * 0.6); } };
/** What everything else stands on. */
const boulder: Make = (g, r, lod) => {
  const seed = Math.floor(r() * 90); g.set('stone', '#cfc6c0', 0.06).at(0, 0.24, 0, () => g.rock(0.95, 0.60, 0.82, seed, lod ? 9 : 17, 9, 0.12)); if (lod) return; const crust = ['#ff9ab0', '#ffd08a', '#c0a8ff', '#a8e0c0', '#ff8a6a', '#fff0d8']; for (let i = 0; i < 9; i++) { const a = i * 2.4 + r(), t = r.range(0.1, 1.2), d = V(Math.cos(a) * Math.cos(t), Math.sin(t), Math.sin(a) * Math.cos(t)), R = r.range(0.10, 0.22); g.set('fur', r.pick(crust), 0.06); g.along(V(d.x * 0.80, 0.24 + d.y * 0.48, d.z * 0.70), V(d.x * 1.8, 0.24 + d.y * 1.5, d.z * 1.7), () => g.ball(R, 0.075, R * r.range(0.7, 1.2), 9)); }
};
/** A frame hung with cuttings: how the city got its reef back. */
const nursery: Make = (g, r, lod) => {
  g.set('ceramic', '#f2efe6').at(0, -0.1, 0, () => g.cyl(0.26, 0.22, 0.2, lod ? 7 : 14)); g.set('ceramic', '#e8e4d8'); g.rod(V(0, 0, 0), V(0, 2.1, 0), 0.030, 0.026, lod ? 5 : 8); g.set('wax', '#ffb45a', 0, { emit: 0.35 }).at(0, 2.18, 0, () => g.ball(0.085, 0.085, 0.085, lod ? 6 : 10));
  for (let k = 0; k < 4; k++) { const y = 0.70 + k * 0.40, w = 0.72 - k * 0.09, a = k * 0.79; for (const s of [0, 1]) { const b = a + s * Math.PI / 2, d = V(Math.cos(b) * w, 0, Math.sin(b) * w); g.set('ceramic', '#e8e4d8'); g.rod(d.clone().negate().setY(y), d.clone().setY(y), 0.014, 0.014, lod ? 3 : 6); for (const q of [-1, 1]) { const p = d.clone().multiplyScalar(q * 0.93).setY(y), e = p.clone().add(V(0, -0.13, 0)); g.set('linen', '#fffdf4'); twig(g, p, e, 0.004, 0.004, 3); const hex = ['#ff8ab0', '#ffc46a', '#a890ff', '#78dcd0'][(k + (q > 0 ? 1 : 0) + s * 2) % 4]; for (let i = 0; i < (lod ? 2 : 5); i++) { const dir = V(Math.cos(i * 1.3 + k) * 0.7, -0.35 + 0.3 * i % 1, Math.sin(i * 1.3 + k) * 0.7).normalize(), m = e.clone().addScaledVector(dir, 0.10); g.set('bone', hex); twig(g, e, m, 0.022, 0.017, lod ? 3 : 5); if (!lod) { g.set('bone', mixHex(hex, '#ffffff', 0.5)); twig(g, m, m.clone().addScaledVector(turned(dir, r, 0.9, 0), 0.075), 0.017, 0.009, 4); } } } } }
};
/** A hollow dome with round doors, cast to be moved into. */
const shelter: Make = (g, r, lod) => {
  g.set('ceramic', '#cfd4d2'); g.surf(lod ? 12 : 30, lod ? 5 : 11, (u, v) => { const a = u * TAU, t = (v * Math.PI) / 2, R = 0.72; return V(Math.cos(a) * Math.cos(t) ** 0.8 * R, Math.sin(t) * R * 0.95 - 0.08, Math.sin(a) * Math.cos(t) ** 0.8 * R); }, { close: true, us: 4, vs: 2 }); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, up = i % 2 ? 0.95 : 0.42, d = V(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)); g.along(V(d.x * 0.70, d.y * 0.67 - 0.06, d.z * 0.70), V(d.x * 2, d.y * 2, d.z * 2), () => { g.set('ceramic', '#aeb8b8').torus(0.135, 0.022, lod ? 8 : 16, lod ? 3 : 5, TAU); g.set('plain', '#1f3038').cyl(0.13, 0.13, 0.012, lod ? 8 : 16); }); }
  const hex = ['#ff8ab0', '#ffd07a', '#a890ff', '#8ae0c0', '#ff9a5a']; for (let i = 0; i < (lod ? 4 : 10); i++) { const a = i * 2.4 + 0.4, t = r.range(0.75, 1.45), p = V(Math.cos(a) * Math.cos(t) * 0.72, Math.sin(t) * 0.68 - 0.07, Math.sin(a) * Math.cos(t) * 0.72), d = p.clone().normalize(); if (i % 3 === 2) { g.set('bone', hex[i % 5]).at(p.x, p.y, p.z, () => g.ball(0.10, 0.075, 0.10, lod ? 6 : 10)); continue; } for (let j = 0; j < (lod ? 2 : 5); j++) { const e = p.clone().addScaledVector(turned(d, r, 1.1, 0.4), r.range(0.14, 0.24)); g.set('bone', hex[i % 5]); twig(g, p, e, 0.026, 0.018, lod ? 3 : 5); g.set('bone', mixHex(hex[i % 5], '#ffffff', 0.55)); twig(g, e, e.clone().addScaledVector(d, 0.03), 0.018, 0.010, lod ? 3 : 5); } }
};

const kind = (h: number, r: number, make: Make, o: Partial<Species> = {}): Species => ({ crown: 'round', h, r, trunk: r * 0.5, bark: '#fff', tile: 0, a: '#fff', b: '#fff', make, kinds: 2, full: 12, seen: 50, ...o });
Object.assign(SPECIES, {
  staghorn: kind(0.95, 0.6, branching()), lampcoral: kind(0.95, 0.6, branching(true)), plate: kind(0.7, 0.75, plate), brain: kind(0.42, 0.5, brain), tubes: kind(0.8, 0.4, tubes), fan: kind(1.1, 0.7, fan), anemone: kind(0.5, 0.35, anemone(), { full: 10 }), glowanemone: kind(0.5, 0.35, anemone(true), { full: 10 }), kelp: kind(3.6, 0.9, kelp, { full: 14, seen: 60 }), clam: kind(0.45, 0.45, clam), rudist: kind(0.75, 0.5, rudist), sealily: kind(1.4, 0.35, sealily, { full: 11 }), barrel: kind(0.95, 0.35, barrel, { kinds: 1 }), urchin: kind(0.25, 0.2, urchin, { kinds: 1, full: 8, seen: 26 }), star: kind(0.06, 0.2, star, { kinds: 1, full: 8, seen: 26 }), finger: kind(0.5, 0.3, finger), boulder: kind(0.8, 0.95, boulder), nursery: kind(2.3, 0.8, nursery, { kinds: 1 }), shelter: kind(0.75, 0.75, shelter, { kinds: 1 }),
});

/** what, how many, in which colours, how large, how deep, and how close together; `on` keeps to one part of the water */
interface Bed { k: string; n: number; tint: string[]; s: [number, number]; d: [number, number]; on?: [number, number, number]; gap?: number; clump?: number; solid?: number; slope?: number }
const CREST: [number, number, number] = [-28, 45, 13], ISLE: [number, number, number] = [AT.island[0], AT.island[1], 17], LAKE: [number, number, number] = [AT.lake[0], AT.lake[1], 31], OUTER: [number, number, number] = [-28, 84, 34];
const BEDS: (Bed[] | null)[] = [
  [ // the giants' reef is mostly shell and sponge
    { k: 'boulder', n: 26, tint: ['#c8c0a8', '#b8b89a', '#cfc0a0'], s: [0.6, 1.7], d: [1.4, 6.5], gap: 2.4, solid: 0.8 }, { k: 'rudist', n: 54, tint: ['#e8cfa0', '#dba878', '#f2e2c4', '#c98f78'], s: [0.8, 1.7], d: [1.3, 5], clump: -0.05, gap: 0.8 }, { k: 'barrel', n: 20, tint: ['#d08a58', '#e8b45a', '#b8687a'], s: [0.8, 1.6], d: [1.8, 6], gap: 1.6, solid: 0.26 }, { k: 'sealily', n: 54, tint: ['#ffd08a', '#f28a7a', '#ece4b4', '#d8a0d0'], s: [0.9, 1.7], d: [2, 6.6], clump: -0.1, gap: 0.7 },
    { k: 'plate', n: 18, tint: ['#94c0a4', '#ccb878', '#d8987a'], s: [0.9, 1.7], d: [1.6, 5], gap: 1.6 }, { k: 'brain', n: 20, tint: ['#bccc78', '#dda470', '#c89aa8'], s: [0.7, 1.7], d: [1.3, 5], gap: 1.1, solid: 0.4 }, { k: 'fan', n: 20, tint: ['#d0687a', '#ecb44e'], s: [0.8, 1.5], d: [2, 6] }, { k: 'clam', n: 10, tint: ['#ffffff'], s: [0.9, 1.6], d: [1.6, 4.5], gap: 2 }, { k: 'star', n: 16, tint: ['#e8804a', '#c85a6a'], s: [0.9, 1.4], d: [1, 5] },
  ], null, [ // cold, green and full of weed
    { k: 'boulder', n: 22, tint: ['#b4b8b8', '#a4a8a4'], s: [0.6, 1.6], d: [1.4, 6], gap: 2.4, solid: 0.8 }, { k: 'kelp', n: 84, tint: ['#a8913a', '#8f8030', '#b89f48', '#7f8a3a'], s: [0.7, 1.35], d: [2.4, 6.2], clump: -0.02, gap: 0.8 }, { k: 'anemone', n: 30, tint: ['#f29ab0', '#fbe4c4', '#c4dc9a', '#ec6a5a'], s: [0.8, 1.5], d: [1, 5], clump: -0.1 }, { k: 'finger', n: 30, tint: ['#fff2e2', '#ffb880', '#f4d6b4'], s: [0.8, 1.6], d: [1.4, 5.5], gap: 0.8 }, { k: 'fan', n: 16, tint: ['#e8788a', '#f0b0a0'], s: [0.8, 1.4], d: [2, 5.5] },
    { k: 'urchin', n: 30, tint: ['#8a4f9a', '#5f8460', '#b05a6a'], s: [0.8, 1.3], d: [0.8, 5], clump: -0.1 }, { k: 'star', n: 30, tint: ['#f28444', '#dc4c5a', '#f4c864', '#b06ac0'], s: [0.8, 1.5], d: [0.5, 5] }, { k: 'tubes', n: 10, tint: ['#f0c060', '#f0a070'], s: [0.6, 1.1], d: [2, 5.5] },
  ], [ // what was dead, planted again by hand
    { k: 'boulder', n: 20, tint: ['#c8ccd0', '#bcc4cc'], s: [0.6, 1.6], d: [1.4, 6], gap: 2.4, solid: 0.8 }, { k: 'shelter', n: 9, tint: ['#ffffff'], s: [0.9, 1.3], d: [1.9, 5], gap: 4, solid: 0.65 }, { k: 'nursery', n: 6, tint: ['#ffffff'], s: [0.8, 1.1], d: [3, 5.5], gap: 4.5 }, { k: 'staghorn', n: 78, tint: ['#ff94b4', '#ffd07a', '#b8a0ff', '#84e4da', '#fff0dc', '#ff9a6a'], s: [0.7, 1.6], d: [1.1, 5], clump: -0.12, gap: 0.8 }, { k: 'plate', n: 30, tint: ['#f0a4cc', '#a4cced', '#ffc48c', '#c4e88c'], s: [0.8, 1.7], d: [1.4, 5], gap: 1.4 }, { k: 'brain', n: 28, tint: ['#b8e88c', '#ffd494', '#dcaaf0', '#8ce0d0'], s: [0.7, 1.7], d: [1.1, 5], gap: 1, solid: 0.4 },
    { k: 'tubes', n: 24, tint: ['#ff7ab4', '#ffb43c', '#9080ff', '#50d8e8'], s: [0.8, 1.5], d: [1.6, 5.5] }, { k: 'fan', n: 30, tint: ['#ff5c90', '#b464ff', '#ffb850'], s: [0.8, 1.6], d: [1.8, 5.5] }, { k: 'anemone', n: 26, tint: ['#c4ffa0', '#ffd4ec', '#a4f4e4', '#ffe09a'], s: [1, 1.9], d: [1.3, 4.6], gap: 1.4 }, { k: 'clam', n: 10, tint: ['#ffffff'], s: [0.9, 1.7], d: [1.5, 4.5], gap: 2 }, { k: 'finger', n: 20, tint: ['#ffc0dc', '#ffe0a0', '#d0b0ff'], s: [0.8, 1.6], d: [1.2, 5] }, { k: 'star', n: 16, tint: ['#5a8cff', '#ff7a5a', '#ffd45a'], s: [0.9, 1.4], d: [0.8, 5] },
  ], [ // nobody planted this
    { k: 'boulder', n: 18, tint: ['#a8a0b0', '#988fa8'], s: [0.7, 1.7], d: [1.4, 6], gap: 2.4, solid: 0.8 }, { k: 'lampcoral', n: 80, tint: ['#84f0ff', '#ffaae4', '#ffe08c', '#a8ffbc'], s: [0.7, 1.7], d: [1.1, 5.6], clump: -0.12, gap: 0.8 }, { k: 'glowanemone', n: 34, tint: ['#8ce8ff', '#ffc0f0', '#d8ff9c'], s: [1, 2.1], d: [1.2, 5], gap: 1.1 }, { k: 'fan', n: 26, tint: ['#b080ff', '#ff8cc0', '#70c8e8'], s: [1, 1.9], d: [1.7, 5.5] }, { k: 'sealily', n: 34, tint: ['#ffc8a0', '#c0a8ff', '#ffe8b0'], s: [1.1, 2.1], d: [2, 5.8], gap: 0.8 }, { k: 'kelp', n: 44, tint: ['#5fae92', '#84c8a4', '#4f98a0'], s: [0.7, 1.3], d: [2.4, 5.6], clump: -0.02, gap: 0.9 }, { k: 'plate', n: 18, tint: ['#e8a0b0', '#90b8d8'], s: [1, 2.1], d: [1.5, 5], gap: 1.8 }, { k: 'tubes', n: 18, tint: ['#7ad8ff', '#ffb070'], s: [0.9, 1.7], d: [1.6, 5.5] },
  ], [ // and this is what became of it: bones on the sand, and a little life where there is still water
    { k: 'staghorn', n: 66, tint: ['#fff2e6', '#f2dcd2', '#e8ccc4'], s: [0.8, 1.9], d: [-3.4, 0.3], on: CREST, clump: -0.15, gap: 0.9 }, { k: 'plate', n: 26, tint: ['#fff0e2', '#ecd4ca'], s: [0.9, 2], d: [-3.4, 0.2], on: CREST, gap: 1.6 }, { k: 'brain', n: 26, tint: ['#f8e6d8', '#e4c8be'], s: [0.8, 2], d: [-3.6, 0.3], on: CREST, gap: 1.3, solid: 0.4 }, { k: 'fan', n: 18, tint: ['#e8c8c0', '#d8aca8'], s: [0.8, 1.5], d: [-3.2, 0], on: CREST }, { k: 'shelter', n: 7, tint: ['#e8cfc4'], s: [0.9, 1.3], d: [-3.2, 0], on: ISLE, gap: 4, solid: 0.65 }, { k: 'boulder', n: 14, tint: ['#a08488', '#8f7478'], s: [0.7, 1.7], d: [-2.4, 3.4], gap: 2.4, solid: 0.8 },
    { k: 'lampcoral', n: 22, tint: ['#ff7a5a', '#ffb070'], s: [0.6, 1.1], d: [1, 3.8], clump: -0.1, gap: 0.8 }, { k: 'tubes', n: 16, tint: ['#e07060', '#f0a080'], s: [0.7, 1.3], d: [1, 3.8] }, { k: 'anemone', n: 14, tint: ['#ffc0a8', '#ff9a90'], s: [0.8, 1.4], d: [0.8, 3.8] }, { k: 'star', n: 26, tint: ['#f0b8a0', '#d88878'], s: [0.9, 1.6], d: [-2.5, 2.5] },
  ],
];
/** Where anemones stand: somebody lives in them. */
export const HOMES: Record<number, [number, number, number][]> = {};
/** Winter: where the seal breathes, and where somebody has been fishing. */
export const HOLE: [number, number] = [-27, 41], CATCH: [number, number] = [-17.6, 34.6];
function holes(W: EraWorld) {
  /** Dark water with a rim of what was dug out of it. */
  const hole = (g: Geo, R: number, k: number) => {
    const n = 26, wob = (a: number) => 1 + 0.06 * Math.sin(a * 3 + k) + 0.035 * Math.sin(a * 7 + k * 2); g.snow = 0; g.set('plain', '#0b4560').at(0, 0.014, 0, () => g.lathe([[R * 1.03, 0], [R * 0.5, 0.001], [0, 0.002]], n, { flute: wob })); g.set('ice', '#9fd6ea', 0.03).lathe([[R * 1.02, 0.012], [R, 0.05], [R * 1.05, 0.085], [R * 1.16, 0.095]].reverse() as [number, number][], n, { flute: wob }); g.snow = 1; g.set('plain', '#ffffff', 0.02).lathe([[R * 1.95, -0.01], [R * 1.6, 0.045], [R * 1.32, 0.105], [R * 1.10, 0.092]], n, { flute: (a) => wob(a) * (1 + 0.05 * Math.sin(a * 5 + k)) });
    for (let i = 0; i < 15; i++) { const a = i * 2.4 + k, d = R * g.r.range(1.25, 2.3), s = g.r.range(0.05, 0.15); g.set('ice', i % 3 ? '#dff2f8' : '#b4e0ee', 0.05).at(Math.cos(a) * d, s * 0.35, Math.sin(a) * d, () => g.rock(s, s * 0.6, s * 0.8, i + 30, 8, 8), a); } for (let i = 0; i < 4; i++) { const a = i * 1.9 + k, d = R * 0.62; g.set('ice', '#c8eaf4').at(Math.cos(a) * d, 0.022, Math.sin(a) * d, () => g.cyl(R * 0.13, R * 0.12, 0.02, 6), a); }
  };
  const catchOf = (g: Geo, s: number) => { // hung by the tail: dark back, spots, and a belly the colour of embers
    g.snow = 0; g.surf(14, 12, (u, v) => { const a = u * TAU, y = lerp(-0.205, 0.165, v), k = v < 0.02 || v > 0.98 ? 0.12 : Math.sin(clamp(v * 1.02) ** 0.62 * Math.PI) ** 0.75, b = Math.cos(a); g.set('scale', b < -0.35 ? (Math.sin(v * 40 + u * 31) > 0.72 ? '#c8d4c8' : '#4a6470') : b < 0.4 ? '#9fb2b4' : '#f0925a'); return V(Math.sin(a) * 0.030 * k * s, y * s, b * 0.062 * k * s); }, { close: true, flip: true }); for (const q of [-1, 1]) g.set('plain', '#12161c').at(q * 0.019 * s, -0.165 * s, -0.008 * s, () => g.ball(0.006 * s, 0.009 * s, 0.009 * s, 7)); g.set('scale', '#5f5a58').poly([V(0, -0.02 * s, -0.055 * s), V(0, 0.05 * s, -0.095 * s), V(0, 0.05 * s, -0.045 * s)]).poly([V(0, 0.05 * s, -0.045 * s), V(0, 0.05 * s, -0.095 * s), V(0, -0.02 * s, -0.055 * s)]); const t = [V(0, 0.145 * s, 0), V(0, 0.235 * s, 0.075 * s), V(0, 0.20 * s, 0), V(0, 0.235 * s, -0.075 * s)]; g.poly(t); g.poly([...t].reverse()); };
  W.put(...HOLE, 0, (g) => hole(g, 0.56, 1), { y: 0, noGround: true });
  W.put(...CATCH, 0.7, (g) => {
    hole(g, 0.36, 4); g.at(0, 0, -1.05, () => { g.set('bark', '#6f5a48').cyl(0.26, 0.24, 0.42, 12, 0.03); g.snow = 0; g.set('fur', '#b8a084').at(0, 0.42, 0, () => g.dome(0.29, 0.08, 16, 4)); g.snow = 1; });
    g.set('bark', '#80684f'); g.rod(V(0.42, 0, -0.30), V(0.30, 0.52, -0.16), 0.022, 0.017, 6); g.rod(V(0.12, 0, -0.52), V(0.30, 0.52, -0.16), 0.022, 0.017, 6); g.set('bone', '#e6d9bf').rod(V(0.62, 0.36, -0.62), V(0.03, 0.66, 0.10), 0.017, 0.008, 6); g.set('linen', '#efe6d2').rod(V(0.03, 0.655, 0.10), V(0.02, 0.0, 0.06), 0.0035, 0.0035, 4);
    g.at(1.55, 0, 0.2, () => { g.set('bark', '#77604d', 0.08); for (const s of [-1, 1]) { g.rod(V(s * 0.82, 0, -0.22), V(s * 0.74, 1.30, 0.03), 0.034, 0.026, 6); g.rod(V(s * 0.82, 0, 0.22), V(s * 0.74, 1.30, -0.03), 0.034, 0.026, 6); } g.rod(V(-0.98, 1.22, 0), V(0.98, 1.24, 0), 0.028, 0.024, 6); for (let i = 0; i < 6; i++) { const x = -0.58 + i * 0.235; g.set('linen', '#d8c8a8').rod(V(x, 1.23, 0), V(x, 1.05, 0), 0.004, 0.004, 4); g.at(x, 0.80 + 0.02 * Math.sin(i * 5), 0, () => catchOf(g, i % 2 ? 1 : 1.16), 1.57 + 0.4 * Math.sin(i * 3)); } g.hitBox(0, 0, 0, 1.7, 1.25, 0.3, { noStand: true, noCam: true }); }, 1.35);
    for (const [x, z, a] of [[-0.85, -0.55, 0.6], [-1.02, -0.32, 0.9]]) g.at(x, 0.035, z, () => catchOf(g, 1.2), a, 0, Math.PI / 2); g.hitCyl(0, 0, -1.05, 0.24, 0.44, { surf: 'wood' });
  }, { y: 0, noGround: true }); W.keep.push([...HOLE, 1.6], [...CATCH, 2.6]);
}
/** Plants the bed of the lake and of the bay beyond it. */
export function* reef(W: EraWorld): Generator<void> {
  if (W.i === 1) { holes(W); yield; return; }
  const list = BEDS[W.i]; if (!list) return; const w = W.water, homes: [number, number, number][] = (HOMES[W.i] = []);
  for (const [i, b] of list.entries()) {
    const areas = b.on ? [[b.on, 1]] as const : [[CREST, 0.42], [ISLE, 0.24], [LAKE, 0.14], [OUTER, 0.20]] as const, h = SPECIES[b.k].h;
    areas.forEach(([area, share], q) => W.scatter({ n: Math.round(b.n * share), area, hMin: w - b.d[1], hMax: w - b.d[0], path: 0, avoid: 0.3, slope: b.slope ?? 0.62, gap: b.gap ?? 0.5, clump: b.clump }, (x, z, y) => {
      const room = b.d[0] > 0 ? (w - y - 0.25) / h : 9, s = Math.min(W.r.range(...b.s), room); if (s < b.s[0] * 0.55) return; const t = col(W.r.pick(b.tint)).clone().multiplyScalar(W.r.range(0.86, 1.08)); W.forest.add(b.k, x, y - 0.04, z, s, W.r() * TAU, t, W.r);
      if (b.k === 'anemone' || b.k === 'glowanemone') homes.push([x, y + 0.35 * s, z]); if (b.solid) W.cols.add({ t: 'c', x, z, y0: y - 1, y1: y + h * s * 0.86, r: b.solid * s, noCam: true, surf: 'stone' });
    }, 300 + i * 4 + q)); yield;
  }
  if (W.i !== 5) W.plants([[TILE.grass, 0.55, 0.85, W.i === 3 ? '#8fd0a0' : W.i === 4 ? '#7fc8b8' : '#8fae4c', 2], [TILE.sedge, 0.6, 1.0, W.i === 3 ? '#a0d8a8' : W.i === 4 ? '#8fd4c4' : '#a4bc5a', 2], [TILE.grass, 0.5, 0.7, W.i === 4 ? '#b0a0d8' : '#7f9c48', 2]], { n: 420, area: LAKE, hMin: w - 4.6, hMax: w - 1.15, path: 0, slope: 0.7, clump: 0.02 }, 340); yield;
}
