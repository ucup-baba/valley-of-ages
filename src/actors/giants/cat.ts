import type { Geo } from '../../world/geo';
import { rng } from '../../core/rng';
import { chain, hull, leg, quill, type Kit, type QuadDef } from '../quad';
import { eyes, headY, headZ, inHead, shape } from '../beasts';
import { crystal, fang, lerp, limb, mixHex, onHull, smooth, TAU, trunk, V, vein, type V3 } from './kit';

const BACK = '#6b8fbe', STRIPE = '#24365f', BELLY = '#f4f9ff', RUFF = '#ffffff', ICE = '#bdefff', DEEP = '#5cc8f2', DAWN = ['#7dffd2', '#9be0ff', '#c79bff'];
/** Frostfang: three metres at the shoulder, a coat like a night with northern lights in it, and two teeth that have never thawed. */
export const CAT: QuadDef = {
  id: 'cat', hip: 2.55, sh: 2.95, len: 2.5, gallop: true, lod: 2.2, lids: true, f: { w: 0.47, drop: 0.64, z: 0.05, l: [1.06, 1.0, 0.25], pole: -1 }, h: { w: 0.45, drop: 0.42, z: -0.05, l: [1.0, 0.90, 0.23], pole: -1 },
  neck: { n: 3, seg: 0.34, y: 0.18, z: 0.24 }, tail: { n: 8, seg: 0.42, y: 0.14, z: 0.32, a: -0.42, c: 1.35 }, ears: [0.33, 0.40, -0.08], jaw: [-0.18, 0.12], saddle: ['mid', 3.36, 0.55],
  pose: { stand: [0.50, 0.1, -0.05], graze: [-0.75, -0.2, -0.35], alert: [0.72, 0.1, 0.0], run: [0.22, 0, 0.05], down: [-0.35, 0, -0.1] },
  build(K) {
    K.uv = 0.6; const { g, B, d } = K, r = rng(41), P = K as any, H = d.hip, mix = (s: number) => mixHex(BELLY, BACK, smooth(-0.55, 0.0, s)), bar = (z: number, s: number) => smooth(0.35, 0.72, Math.sin(z * 6.2 + Math.sin(z * 2.1 + 1) * 1.4 + s * 0.9)) * smooth(-0.42, -0.05, s);
    const T = [[-1.74, 2.60, 0.03, 0.03, 0.03], [-1.52, 2.58, 0.46, 0.42, 0.54], [-1.02, 2.55, 0.64, 0.52, 0.76], [-0.22, 2.56, 0.61, 0.52, 0.74], [0.56, 2.72, 0.74, 0.62, 0.98], [1.14, 2.92, 0.80, 0.68, 1.08], [1.54, 3.04, 0.60, 0.56, 0.80], [1.80, 3.08, 0.03, 0.03, 0.03]];
    hull(K, T, 38, 42, { us: 2.4, swap: true, bump: (a, z) => 0.030 * Math.sin(a * 11 + z * 4) * Math.sin(z * 9 + a * 3), paint: (_, t, s) => { const z = lerp(-1.74, 1.80, t); g.set('fur', mixHex(mix(s), STRIPE, bar(z, s))); } });
    chain(K, 'n', 3, d.neck.seg, V(0, headY(d), d.len / 2 + d.neck.z), 'fwd', (t) => [lerp(0.62, 0.46, t), lerp(0.70, 0.50, t)], 26, 6, { swap: true, root: B.sh, from: -0.45, paint: (_, t, s) => g.set('fur', mixHex(mix(s + 0.1), STRIPE, s > 0 ? smooth(0.3, 0.8, Math.sin(t * 11)) * 0.9 : 0)) });
    const ty = H + d.tail.y, tz = -d.len / 2 - d.tail.z, tr = (t: number) => lerp(0.17, 0.27, smooth(0, 0.55, t)) * lerp(1, 0.4, smooth(0.86, 1, t));
    chain(K, 't', 8, d.tail.seg, V(0, ty, tz), 'back', (t) => [tr(t), tr(t)], 18, 4, { swap: true, root: B.hip, from: -0.05, paint: (_, t, s) => g.set('fur', Math.sin(t * 30) > 0.25 || t > 0.9 ? STRIPE : mix(s + 0.35)) });
    // northern lights, along both sides
    if (K.hi) for (const s of [1, -1]) for (const [k, hex] of DAWN.entries()) { const c: V3[] = [], n = 22, a0 = 0.62 - k * 0.26; for (let i = 0; i <= n; i++) { const q = i / n, z = lerp(-1.36 + k * 0.10, 1.22 - k * 0.18, q), a = a0 + 0.17 * Math.sin(q * 9 + k * 1.1) + 0.06 * Math.sin(q * 23); c.push(onHull(T, z, s > 0 ? a : Math.PI - a, 0.02)[0]); } g.set('glow', hex, 0, { emit: 0.42 }).line(0); vein(g, c, 0.040 - k * 0.006, (i) => trunk(P, c[i].z)); }
    // the ruff, and everything else that stands up in the cold
    if (K.hi) {
      const nz = d.len / 2 + d.neck.z, ny = headY(d); for (let j = 0; j < 4; j++) for (let i = 0; i < 17; i++) { const a = ((i + (j % 2) * 0.5) / 17) * TAU, c = Math.cos(a), s = Math.sin(a), z = nz + 0.86 - j * 0.30, R = lerp(0.47, 0.64, j / 3); if (j < 3) g.bone(B['n' + (2 - j)], B['n' + Math.max(0, 1 - j)], 0.25); else g.bone(B.n0, B.sh, 0.6); g.set('fur', RUFF); quill(g, V(c * R, ny - 0.02 + s * R * 1.08, z), V(c * 0.72, s * 0.62 - 0.16, -0.95), V(c, s, 0.4), 0.72 + 0.22 * Math.max(0, -s) + 0.12 * r(), 0.155, mixHex(RUFF, BACK, s > 0.3 ? 0.55 : 0.08), s > 0.3 ? STRIPE : '#dcebff', -0.05, { rows: 6, fat: 0.34 }); }
      for (let i = 0; i < 9; i++) { const z = lerp(1.05, -1.35, i / 8), [b] = onHull(T, z, Math.PI / 2, -0.05); for (const s of [-1, 1]) { trunk(P, z); quill(g, b.clone().add(V(s * 0.11, -0.01, r() * 0.06)), V(s * 0.30, 0.42, -1), V(0, 1, 0.4), 0.46, 0.10, STRIPE, BACK, 0, { rows: 5, fat: 0.4 }); } }
      for (const s of [1, -1]) for (let i = 0; i < 4; i++) { g.bone(B['f' + (s > 0 ? 'L' : 'R') + 0]).set('fur', BACK); quill(g, V(s * 0.56, 1.92 - i * 0.20, d.len / 2 - 0.22), V(s * 0.16, -0.5, -1), V(s, 0.2, -0.2), 0.52, 0.12, i % 2 ? STRIPE : BACK, BELLY, 0, { rows: 5, fat: 0.4 }); g.bone(B['h' + (s > 0 ? 'L' : 'R') + 0]); quill(g, V(s * 0.56, 1.86 - i * 0.22, -d.len / 2 - 0.34), V(s * 0.14, -0.66, -1), V(s, 0.2, -0.2), 0.50, 0.125, i % 2 ? STRIPE : BACK, BELLY, 0, { rows: 5, fat: 0.4 }); }
      // ice where a knight would have plate
      const ice = (a: V3, b: V3, q: number, k = 0.3) => { g.set('crystal', mixHex(ICE, DEEP, k), 0, { emit: 0.26 }); crystal(g, a, b, q, 6, r() * 3); };
      for (const s of [1, -1]) for (const [z, a, L, q] of [[1.12, 0.92, 1.05, 0.155], [0.86, 0.66, 0.80, 0.135], [1.30, 0.52, 0.72, 0.125], [0.62, 1.05, 0.62, 0.115], [1.02, 0.28, 0.52, 0.105]] as const) { const [p, n] = onHull(T, z, s > 0 ? a : Math.PI - a, -0.10); trunk(P, z); ice(p, p.clone().addScaledVector(n, L).add(V(s * 0.10, L * 0.28, -L * 0.62)), q, 0.15 + 0.5 * r()); }
      for (let i = 0; i < 7; i++) { const z = lerp(0.42, -1.34, i / 6), [p] = onHull(T, z, Math.PI / 2, -0.08); trunk(P, z); ice(p, p.clone().add(V((i % 2 ? 1 : -1) * 0.10, lerp(0.62, 0.34, i / 6), -0.34)), 0.095 - i * 0.004, 0.2 + 0.5 * r()); }
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, b = V(Math.cos(a) * 0.10, ty + Math.sin(a) * 0.10, tz - d.tail.seg * 7.7); g.bone(B.t7); ice(b, b.clone().add(V(Math.cos(a) * 0.44, Math.sin(a) * 0.44, -0.50 - 0.30 * r())), 0.095, 0.2 + 0.5 * r()); }
    }
    for (const w of ['f', 'h'] as const) for (const s of [1, -1] as const) {
      const hind = w === 'h', S = w + (s > 0 ? 'L' : 'R'), q = d[w], [a, b, c] = q.l, x = s * q.w, z = (hind ? -1 : 1) * (d.len / 2) + q.z, y0 = a + b + c, y1 = b + c, L = { x, z, ankle: c, bone: B[S + 2], low: B[S + 1] }, k = 0.33, coat = (t: number, u: number) => g.set('fur', Math.sin(t * 13 + Math.cos(u) * 0.7) > 0.5 ? STRIPE : mixHex(BACK, BELLY, smooth(0.55, 1.1, t)));
      if (K.hi) { g.bone(B[S + 0]); limb(g, x, y0 + (hind ? 0.16 : 0.10), y1 - 0.02, z + (hind ? 0.06 : 0), (t) => lerp(hind ? 0.66 : 0.52, 0.27, smooth(0, 0.95, t)), 22, 16, hind ? 0.68 : 0.76, coat, 0.5); g.bone(B[S + 1]); limb(g, x, y1, c * 0.9, z, (t) => lerp(0.275, 0.205, smooth(0, 0.7, t)), 18, 12, 0.88, (t) => g.set('fur', t < 0.35 && Math.sin(t * 26) > 0.4 ? STRIPE : mixHex(BACK, BELLY, smooth(0.0, 0.42, t))), 0.5); }
      else leg(K, w, s, (t) => (t < 0.48 ? lerp(hind ? 0.60 : 0.46, 0.28, smooth(0, 0.48, t)) : lerp(0.28, 0.215, smooth(0.48, 0.9, t))), 18, { flat: 0.80, paint: (t) => g.set('fur', mixHex(BACK, BELLY, smooth(0.30, 0.72, t))) });
      g.bone(L.bone).set('fur', RUFF).at(L.x, L.ankle * 0.60, L.z + 0.10, () => g.ball(k * 0.98, L.ankle * 0.66, k * 1.22, K.S(14))); if (!K.hi) continue; for (let i = 0; i < 4; i++) g.at(L.x + (i - 1.5) * 0.165, L.ankle * 0.42, L.z + 0.46 - Math.abs(i - 1.5) * 0.055, () => { g.set('fur', RUFF).ball(0.105, 0.115, 0.145, 9); g.set('crystal', ICE, 0, { emit: 0.2 }); fang(g, V(0, 0.01, 0.10), V(0, -0.085, 0.33), 0.044, V(0, 0.045, 0.01), 6, 5); }); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; g.set('fur', RUFF); quill(g, V(L.x + Math.cos(a) * 0.19, L.ankle + 0.20, L.z + Math.sin(a) * 0.19), V(Math.cos(a) * 0.42, -1, Math.sin(a) * 0.42), V(Math.cos(a), 0.2, Math.sin(a)), 0.32, 0.085, RUFF, '#dcebff', 0, { rows: 4, fat: 0.4 }); }
      if (!hind) { g.bone(L.low); for (let i = 0; i < 3; i++) { const y = 1.10 - i * 0.24, b = V(L.x + s * 0.17, y, L.z + 0.06); g.set('crystal', mixHex(ICE, DEEP, 0.2 + 0.4 * r()), 0, { emit: 0.26 }); crystal(g, b, b.clone().add(V(s * 0.26, 0.40 - i * 0.05, -0.16)), 0.082, 6, r() * 3); } }
    }
    face(K, g, B, d);
  },
};
function face(K: Kit, g: Geo, B: Record<string, number>, d: QuadDef) {
  const r = rng(12);
  inHead(K, () => {
    shape(K, [[-0.42, 0.06, 0.03, 0.03, 0.03], [-0.28, 0.10, 0.48, 0.42, 0.36], [0.04, 0.14, 0.585, 0.45, 0.38], [0.30, 0.10, 0.54, 0.40, 0.33], [0.51, 0.00, 0.41, 0.30, 0.23], [0.70, -0.05, 0.345, 0.225, 0.185], [0.83, -0.06, 0.225, 0.150, 0.14], [0.87, -0.06, 0.02, 0.02, 0.02]], 34, 30, (a, t) => { const s = Math.sin(a), c = Math.cos(a), z = lerp(-0.42, 0.87, t); g.set('fur', s < 0.12 || (z > 0.46 && Math.abs(c) > 0.35) ? BELLY : mixHex(BACK, STRIPE, smooth(0.35, 0.8, Math.sin(Math.abs(c) * 14 + z * 4)) * smooth(0.2, 0.5, s) * (z < 0.55 ? 1 : 0.3))); }, 2.2);
    for (const s of [1, -1]) g.set('fur', BELLY).at(s * 0.155, -0.10, 0.75, () => g.ball(0.175, 0.130, 0.150, 14)); g.set('skin', '#4d3a66').at(0, 0.050, 0.855, () => g.ball(0.095, 0.060, 0.050, 12));
    eyes(K, 0.325, 0.200, 0.435, 0.088, '#141a33', STRIPE, '#ffd23e', { cross: 0.78, slit: true, glow: 0.95, out: 0.58 });
    if (K.hi) {
      for (const s of [1, -1]) { g.set('fur', STRIPE); vein(g, [V(s * 0.40, 0.10, 0.50), V(s * 0.45, 0.00, 0.40), V(s * 0.52, -0.06, 0.24), V(s * 0.575, -0.06, 0.05)], 0.034, () => {}); vein(g, [V(s * 0.09, 0.495, 0.32), V(s * 0.15, 0.415, 0.39), V(s * 0.24, 0.315, 0.455), V(s * 0.37, 0.255, 0.435)], 0.034, () => {}); }
      // a crown nobody else asked for
      for (const [x, z, L] of [[0, 0.16, 0.66], [0.15, 0.10, 0.50], [-0.15, 0.10, 0.50], [0.29, -0.02, 0.36], [-0.29, -0.02, 0.36]]) { g.set('crystal', mixHex(ICE, DEEP, 0.2 + 0.35 * r()), 0, { emit: 0.3 }); crystal(g, V(x, 0.50 - Math.abs(x) * 0.35, z), V(x * 1.9, 0.52 + L, z - L * 0.62), 0.078, 6, r() * 3); }
      for (const s of [1, -1]) for (let i = 0; i < 8; i++) { const q = i / 7; g.set('fur', BELLY); quill(g, V(s * lerp(0.50, 0.44, q), lerp(0.20, -0.26, q), lerp(-0.05, 0.10, q)), V(s * 0.95, lerp(0.20, -0.72, q), -0.62), V(s, 0.1, 0.5), 0.62 - 0.10 * Math.abs(q - 0.5), 0.115, i % 3 === 1 ? BACK : BELLY, '#ffffff', 0, { rows: 6, fat: 0.36 }); }
      g.set('bone', '#e9f5ff'); for (const s of [1, -1]) for (const [i, L] of [0.10, 0.08, 0.075].entries()) fang(g, V(s * (0.075 + i * 0.05), -0.19, 0.82 - i * 0.015), V(s * (0.075 + i * 0.05), -0.19 - L, 0.82 - i * 0.015), 0.024);
    }
    // the reason for the name
    for (const s of [1, -1]) { g.set('crystal', '#d6f6ff', 0, { emit: 0.34 }); fang(g, V(s * 0.235, -0.13, 0.73), V(s * 0.275, -1.20, 0.62), 0.094, V(s * 0.01, 0, 0.13), 8, 12); }
  });
  g.bone(B.lid).at(0, headY(d), headZ(d), () => { for (const s of [1, -1]) g.at(s * 0.332, 0.200, 0.438, () => { g.set('fur', STRIPE).ball(0.166, 0.174, 0.102, 16); g.set('plain', '#0c1226').line(0).tube([V(-0.14, 0.01, 0.062), V(-0.06, -0.05, 0.095), V(0.03, -0.06, 0.100), V(0.13, -0.01, 0.070)], (t) => 0.005 + 0.013 * Math.sin(Math.PI * t), 6, { rows: 9 }); }, s * 0.58, -0.1); });
  inHead(K, () => {
    shape(K, [[-0.14, -0.20, 0.03, 0.03, 0.03], [0.0, -0.22, 0.40, 0.08, 0.17], [0.34, -0.245, 0.29, 0.05, 0.145], [0.56, -0.245, 0.225, 0.045, 0.12], [0.70, -0.235, 0.12, 0.04, 0.08], [0.74, -0.23, 0.02, 0.02, 0.02]], 22, 16, () => g.set('fur', BELLY), 2.1);
    g.set('skin', '#c4566e').at(0, -0.20, 0.44, () => g.ball(0.125, 0.045, 0.32, 12)); if (K.hi) { g.set('bone', '#e9f5ff'); for (const s of [1, -1]) { fang(g, V(s * 0.12, -0.21, 0.64), V(s * 0.13, 0.0, 0.65), 0.034); for (let i = 0; i < 3; i++) fang(g, V(s * (0.17 + i * 0.03), -0.21, 0.56 - i * 0.12), V(s * (0.17 + i * 0.03), -0.09, 0.55 - i * 0.12), 0.028); } for (let i = 0; i < 6; i++) quill(g, V((i - 2.5) * 0.055, -0.36, 0.52 + (i % 2) * 0.08), V((i - 2.5) * 0.10, -0.9, -0.42), V(0, -0.3, 1), 0.36, 0.068, BELLY, '#dcebff', 0, { rows: 5, fat: 0.4 }); }
  }, 'jaw');
  for (const s of [1, -1]) g.bone(B[s > 0 ? 'eL' : 'eR']).at(s * d.ears![0], headY(d) + d.ears![1], headZ(d) + d.ears![2], () => {
    const ear = (R: number, h: number, D: number, y = 0) => g.surf(K.S(14), 7, (u, v) => { const a = u * TAU, q = (1 - v ** 1.7) * (1 - 0.1 * v); return V(Math.cos(a) * R * q, y + v * h, Math.sin(a) * D * q); }, { close: true, us: 0.4, vs: 0.4 });
    g.set('fur', STRIPE).at(0, -0.10, 0, () => ear(0.20, 0.52, 0.125), s * -0.35, 0, s * -0.30); g.set('skin', '#d9a9c4').at(s * 0.02, -0.05, 0.062, () => ear(0.125, 0.36, 0.075), s * -0.35, 0, s * -0.30); if (K.hi) for (let i = 0; i < 4; i++) { g.set('fur', RUFF); quill(g, V(s * (0.0 + i * 0.03), -0.03 + i * 0.03, 0.09), V(s * (0.24 - i * 0.10), 1, 0.25), V(0, 0, 1), 0.30, 0.05, RUFF, '#ffffff', 0, { rows: 4 }); }
  });
}
