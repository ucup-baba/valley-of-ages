import type { Geo } from '../../world/geo';
import { rng } from '../../core/rng';
import { chain, hull, quill } from '../quad';
import { eyes, shape } from '../beasts';
import type { StriderDef } from '../strider';
import { clamp, fang, jag, lerp, limb, mixHex, onHull, smooth, trunk, V, vein, type V3 } from './kit';

const BACK = '#2c5a5c', DARK = '#142c3a', BELLY = '#ecd6a4', BAR = '#e2752e', TIP = '#ffd256', BOLT = '#7fe9ff', LEG = '#23404a', CLAW = '#f2e6cc';
/** Old Thunder: eleven metres of dinosaur, a mane that stands up when it is cross, and lightning just under the skin. */
export const REX: StriderDef = {
  id: 'rex', hip: 4.4, up: 0.84, len: 2.5, w: 0.62, drop: 0.35, l: [1.45, 1.35, 1.0, 0.25], lean: 0.12, lids: true, lod: 2.2, jaw: [-0.16, 0.06], crest: [0.36, -0.10], saddle: ['mid', 5.16, 0.75],
  neck: { n: 3, seg: 0.44, y: 0.34, z: 0.16 }, tail: { n: 9, seg: 0.70, y: 0.06, z: 0.30, a: 0.08, c: 0.14 }, arm: { x: 0.52, y: -0.52, z: 0.18, l: [0.46, 0.42] },
  pose: { stand: [0.72, 0.6, -0.08], graze: [-0.75, -0.4, -0.5], alert: [0.92, 0.5, 0.0], run: [0.42, 0.2, 0.0], threat: [0.30, -0.25, 0.02] },
  build(K, H) {
    K.uv = 0.55; const { g, B, d } = K as any as { g: Geo; B: Record<string, number>; d: StriderDef }, P = K as any, r = rng(66), mix = (s: number) => mixHex(BELLY, BACK, smooth(-0.70, -0.15, s)), bar = (z: number) => smooth(0.55, 0.85, Math.sin(z * 4.6 + 0.6 * Math.sin(z * 2.3)));
    const T: number[][] = [[-1.78, H + 0.10, 0.03, 0.03, 0.03], [-1.56, H + 0.08, 0.50, 0.50, 0.56], [-1.00, H + 0.04, 0.84, 0.74, 0.98], [-0.20, H, 0.98, 0.80, 1.18], [0.62, H + 0.03, 0.96, 0.82, 1.22], [1.22, H + 0.14, 0.78, 0.76, 1.02], [1.62, H + 0.30, 0.54, 0.58, 0.72], [1.86, H + 0.40, 0.04, 0.04, 0.04]];
    hull(K, T, 40, 46, { us: 2.2, swap: true, bump: (a, z) => 0.022 * Math.sin(a * 9 + z * 5) * Math.sin(z * 11), paint: (_, t, s) => { const z = lerp(-1.78, 1.86, t); g.set('scale', mixHex(mixHex(mix(s), DARK, s > -0.2 ? bar(z) * 0.85 : 0), DARK, smooth(0.80, 1, s) * 0.5)); } });
    chain(K, 'n', 3, d.neck.seg, V(0, H + d.neck.y, d.len / 2 + d.neck.z), 'fwd', (t) => [lerp(0.60, 0.40, smooth(0, 0.9, t)), lerp(0.70, 0.46, smooth(0, 0.9, t))], 28, 7, { swap: true, root: B.sh, from: -0.38, us: 1.6, paint: (_, t, s) => g.set('scale', mixHex(mix(s + 0.1), DARK, s > -0.1 ? smooth(0.2, 0.8, Math.sin(t * 13)) * 0.8 : 0)) });
    chain(K, 't', 9, d.tail.seg, V(0, H + d.tail.y, -d.len / 2 - d.tail.z), 'back', (t) => [lerp(0.56, 0.05, t ** 0.74), lerp(0.62, 0.06, t ** 0.74)], 24, 5, { swap: true, root: B.hip, from: -0.06, us: 1.6, paint: (_, t, s) => g.set('scale', mixHex(mix(s + 0.2), t > 0.86 ? BAR : DARK, s > -0.45 ? smooth(0.15, 0.7, Math.sin(t * 34)) * 0.88 : 0)) });
    // lightning along the flanks: from the hip to the shoulder, forking
    const bolt = (pts: [number, number][], w: number, n = 4, k = 0.16) => { const c = jag(pts.map(([z, a]) => onHull(T, z, a, 0.015)[0]), n, k, r).map((p) => { const y0 = H + 0.05, a = Math.atan2(p.y - y0, p.x), [q] = onHull(T, p.z, a, 0.012); return q; }); g.set('glow', BOLT, 0, { emit: 0.42 }).line(0); vein(g, c, w, (i) => trunk(P, c[i].z)); };
    for (const s of [1, -1]) { const A = (a: number) => (s > 0 ? a : Math.PI - a); bolt([[-1.30, A(0.55)], [-0.55, A(0.95)], [0.20, A(0.45)], [1.05, A(0.85)]], 0.042); bolt([[-0.55, A(0.95)], [-0.35, A(0.25)], [-0.05, A(-0.10)]], 0.028, 3); bolt([[0.20, A(0.45)], [0.62, A(0.05)], [0.80, A(-0.35)]], 0.028, 3); bolt([[-1.0, A(0.75)], [-1.25, A(0.15)]], 0.022, 3); }
    { const ty = H + d.tail.y, tz = -d.len / 2 - d.tail.z; for (const s of [1, -1]) for (const [a, b] of [[0.3, 2.9], [3.2, 5.0], [5.3, 6.6]]) { const n = 7, c: V3[] = []; for (let i = 0; i <= n; i++) { const q = lerp(a, b, clamp((i + (r() - 0.5) * 0.7) / n)), R = lerp(0.56, 0.05, (q / 9) ** 0.74) + 0.012, an = 0.52 + (i % 2 ? 1 : -1) * lerp(0.05, 0.36, r()); c.push(V(s * Math.cos(an) * R, ty + Math.sin(an) * R * 1.1, tz - q * d.tail.seg)); } g.set('glow', BOLT, 0, { emit: 0.42 }).line(0); vein(g, c, 0.028, (i) => g.bone(B['t' + Math.min(8, Math.floor(lerp(a, b, i / n)))])); } }
    // the mane: from the crown down the spine, and a brush at the end of the tail
    const spine = (z: number) => onHull(T, z, Math.PI / 2, -0.04)[0]; for (let i = 0; i < 12; i++) { const z = lerp(1.32, -1.35, i / 11), b = spine(z); for (const s of [-1, 0, 1]) { trunk(P, z); quill(g, b.clone().add(V(s * 0.10, -Math.abs(s) * 0.02, (r() - 0.5) * 0.08)), V(s * 0.34, 0.52, -1), V(0, 1, 0.5), lerp(0.86, 0.40, i / 11) * (s ? 0.82 : 1), 0.082, i % 2 ? BAR : mixHex(BAR, DARK, 0.45), TIP, 0.05, { at: 0.66 }); } }
    for (let i = 0; i < 7; i++) { const q = i / 6, z = d.len / 2 + d.neck.z + q * 1.18, y = H + d.neck.y + lerp(0.62, 0.42, q); for (const s of [-1, 0, 1]) { g.bone(B['n' + Math.min(2, Math.floor(q * 2.99))]); quill(g, V(s * 0.12, y - Math.abs(s) * 0.05, z), V(s * 0.42, 0.62, -1), V(0, 1, 0.5), 0.92 - q * 0.1, 0.085, i % 2 ? BAR : mixHex(BAR, DARK, 0.45), TIP, 0.06, { at: 0.64 }); } }
    { const ty = H + d.tail.y, tz = -d.len / 2 - d.tail.z; for (let i = -3; i <= 3; i++) { const a = i * 0.27; g.bone(B.t8); quill(g, V(i * 0.012, ty + 0.02, tz - d.tail.seg * 8.35), V(Math.sin(a), 0.05, -Math.cos(a)), V(0, 1, 0), 0.95 - Math.abs(i) * 0.08, 0.10, i % 2 ? BAR : DARK, TIP, 0, { at: 0.66 }); } }
    for (const s of [1, -1] as const) {
      const S = s > 0 ? 'L' : 'R', x = s * d.w, [a, b, c, k] = d.l, y0 = a + b + c + k, y1 = y0 - a, y2 = y1 - b, y3 = y2 - c;
      g.bone(B['a' + S]); limb(g, x + s * 0.06, y0 + 0.10, y1 + 0.06, 0.02, (t) => lerp(0.76, 0.34, smooth(0, 0.92, t)), 24, 18, 0.66, (t, an) => g.set('scale', mixHex(BACK, DARK, smooth(0.35, 0.8, Math.sin(t * 13 + Math.cos(an) * 0.9)) * 0.85)), 0.55);
      { const pts: V3[] = []; for (let i = 0; i < 9; i++) { const t = i / 8, R = lerp(0.76, 0.34, smooth(0, 0.92, t * 0.86)) + 0.014, an = (s > 0 ? 0 : Math.PI) + (i % 2 ? 0.34 : -0.20) * s; pts.push(V(x + s * 0.06 + Math.cos(an) * R * 0.66, lerp(y0 - 0.05, y1 + 0.15, t), 0.02 + Math.sin(an) * R)); } g.set('glow', BOLT, 0, { emit: 0.42 }).line(0); g.bone(B['a' + S]); vein(g, pts, 0.032, () => {}); }
      g.bone(B['b' + S]); limb(g, x, y1, y2 + 0.04, 0, (t) => lerp(0.41, 0.185, smooth(0.10, 0.85, t)), 20, 14, 0.84, (t) => g.set('scale', mixHex(BACK, LEG, smooth(0.3, 0.7, t))), 0.55);
      g.bone(B['c' + S]).set('scale', LEG); limb(g, x, y2, y3 + 0.05, 0, (t) => lerp(0.205, 0.190, t), 16, 8, 0.92, undefined, 0.55); for (let i = 0; i < 5; i++) { const y = lerp(y2 - 0.12, y3 + 0.16, i / 4); g.set('scale', mixHex(LEG, BACK, 0.4)).at(x, y, 0.125, () => g.ball(0.135, 0.085, 0.10, 10)); }
      g.bone(B['d' + S]).set('scale', LEG).at(x, 0.17, 0.02, () => g.ball(0.27, 0.17, 0.30, 16)); for (const [q, L, w] of [[-0.44, 0.62, 0.145], [0.02, 0.78, 0.160], [0.46, 0.66, 0.145]] as const) { const e = V(x + Math.sin(q) * L * s, 0.10, Math.cos(q) * L), m = V(x + Math.sin(q) * L * 0.55 * s, 0.20, Math.cos(q) * L * 0.5); g.set('scale', LEG).tube([V(x, 0.20, 0), m, e], (t) => lerp(w * 1.12, w * 0.74, t), 12, { rows: 9 }); g.set('bone', CLAW); fang(g, V(e.x - Math.sin(q) * 0.05 * s, 0.13, e.z - 0.03), V(e.x + Math.sin(q) * 0.24 * s, 0.015, e.z + 0.26), w * 0.62, V(0, 0.075, 0), 10, 8); }
      g.set('scale', LEG).tube([V(x, 0.20, -0.05), V(x, 0.14, -0.30)], (t) => lerp(0.13, 0.08, t), 9, { rows: 4 }); g.set('bone', CLAW); fang(g, V(x, 0.13, -0.30), V(x, 0.02, -0.46), 0.055, V(0, 0.03, 0));
      // arms: small, and sensitive about it
      const A = d.arm, ax = s * A.x, ay = H + A.y, az = d.len / 2 + A.z, ey = ay - A.l[0]; g.bone(B['u' + S]); limb(g, ax, ay + 0.04, ey, az, (t) => lerp(0.20, 0.10, t), 14, 9, 0.9, () => g.set('scale', BACK), 0.7); g.bone(B['f' + S]); limb(g, ax, ey, ey - A.l[1], az, (t) => lerp(0.10, 0.07, t), 12, 8, 1, () => g.set('scale', LEG), 0.7); for (const q of [-0.5, 0.5]) { const e = V(ax + q * 0.10, ey - A.l[1] - 0.14, az + 0.05 + Math.abs(q) * 0.02); g.set('scale', LEG).tube([V(ax + q * 0.03, ey - A.l[1] + 0.03, az), e], () => 0.040, 8, { rows: 4 }); g.set('bone', CLAW); fang(g, e, V(e.x + q * 0.04, e.y - 0.15, e.z + 0.10), 0.036, V(0, -0.02, 0.05)); }
      for (let i = 0; i < 4; i++) { g.bone(B['f' + S]); quill(g, V(ax, ey - i * 0.10, az - 0.05), V(s * 0.25, -0.7, -1), V(s, 0, 0.1), 0.42 - i * 0.05, 0.055, i % 2 ? BAR : DARK, TIP, 0.02, { at: 0.66 }); }
    }
    head(K, g, B, d, H);
  },
};
function head(K: any, g: Geo, B: Record<string, number>, d: StriderDef, H: number) {
  const hy = H + d.neck.y, hz = d.len / 2 + d.neck.z + d.neck.n * d.neck.seg, at = (bn: string, fn: () => void) => { g.bone(B[bn]).at(0, hy, hz, fn); }, r = rng(9);
  at('head', () => {
    shape(K, [[-0.34, 0.06, 0.03, 0.03, 0.03], [-0.24, 0.10, 0.40, 0.36, 0.30], [0.05, 0.16, 0.485, 0.35, 0.30], [0.36, 0.15, 0.415, 0.33, 0.26], [0.72, 0.09, 0.300, 0.285, 0.20], [1.10, 0.04, 0.262, 0.250, 0.17], [1.38, 0.00, 0.215, 0.195, 0.15], [1.48, -0.02, 0.10, 0.09, 0.08], [1.50, -0.02, 0.02, 0.02, 0.02]], 36, 34, (a, t) => { const s = Math.sin(a); g.set('scale', s < -0.35 ? mixHex(BELLY, BACK, 0.2) : mixHex(BACK, DARK, smooth(0.5, 0.95, s) * 0.8 + (t > 0.3 && s > 0.1 ? 0.35 * smooth(0.3, 0.9, Math.sin(t * 40)) : 0))); }, 2.5);
    // brows like gateposts, a ridge down the nose
    for (const s of [1, -1]) { g.set('bone', '#3b3a44').tube([V(s * 0.38, 0.40, -0.02), V(s * 0.415, 0.52, 0.20), V(s * 0.345, 0.47, 0.44), V(s * 0.27, 0.37, 0.62)], (t) => lerp(0.115, 0.045, t), 12, { rows: 12 }); fang(g, V(s * 0.39, 0.46, 0.08), V(s * 0.52, 0.80, -0.16), 0.105, V(s * 0.05, 0.05, 0.06), 10, 8); for (let i = 0; i < 5; i++) g.at(s * lerp(0.14, 0.10, i / 4), lerp(0.36, 0.215, i / 4), lerp(0.62, 1.26, i / 4), () => g.ball(0.052, 0.045, 0.062, 8)); }
    eyes(K, 0.405, 0.245, 0.345, 0.074, '#120c10', DARK, '#ffb52e', { cross: 0.80, slit: true, glow: 0.95, out: 0.92 });
    g.bone(B.lid); for (const s of [1, -1]) g.at(s * 0.413, 0.245, 0.345, () => { g.set('scale', mixHex(BACK, DARK, 0.35)).ball(0.142, 0.150, 0.082, 18); g.set('plain', '#0c1820').line(0).tube([V(-0.125, 0.012, 0.058), V(-0.06, -0.042, 0.082), V(0.02, -0.058, 0.086), V(0.12, -0.02, 0.060)], (t) => 0.004 + 0.012 * Math.sin(Math.PI * t), 6, { rows: 10 }); }, s * 0.92, -0.1); g.bone(B.head);
  g.set('plain', '#1a1016'); for (const s of [1, -1]) g.at(s * 0.118, 0.095, 1.425, () => g.ball(0.036, 0.030, 0.045, 9));
    // the scar that gave the name: lightning struck here, and lost
    for (const s of [1]) { const c = [V(s * 0.17, 0.44, 0.12), V(s * 0.27, 0.40, 0.44), V(s * 0.19, 0.33, 0.54), V(s * 0.285, 0.27, 0.76), V(s * 0.215, 0.20, 0.88), V(s * 0.255, 0.12, 1.14)].map((p) => p.add(V(s * 0.012, 0.02, 0))); g.set('glow', BOLT, 0, { emit: 0.55 }).line(0); vein(g, c, 0.028, () => {}); }
    g.set('bone', '#fff4dc'); for (const s of [1, -1]) for (let i = 0; i < 11; i++) { const q = i / 10, z = lerp(1.41, 0.30, q), x = s * lerp(0.13, 0.355, q ** 0.7), L = (i % 3 === 1 ? 0.235 : 0.165) * lerp(1, 0.7, q) * (0.9 + r() * 0.2); fang(g, V(x, -0.10, z), V(x * 0.96, -0.10 - L, z - 0.035), 0.036, V(s * 0.008, 0, 0.018)); }
    for (const x of [-0.07, 0.07]) fang(g, V(x, -0.10, 1.46), V(x, -0.255, 1.44), 0.028);
    g.set('skin', '#7d2b35').at(0, -0.09, 0.66, () => g.ball(0.25, 0.05, 0.70, 14));
  });
  at('jaw', () => {
    shape(K, [[-0.16, -0.20, 0.03, 0.03, 0.03], [-0.04, -0.22, 0.375, 0.09, 0.20], [0.30, -0.255, 0.345, 0.045, 0.165], [0.72, -0.265, 0.250, 0.035, 0.135], [1.12, -0.25, 0.205, 0.035, 0.115], [1.34, -0.225, 0.135, 0.03, 0.08], [1.40, -0.215, 0.02, 0.02, 0.02]], 28, 22, (a) => g.set('scale', mixHex(BELLY, BACK, smooth(-0.5, 0.2, Math.sin(a)) * 0.75)), 2.3);
    g.set('skin', '#c84a50').at(0, -0.205, 0.62, () => g.ball(0.155, 0.055, 0.56, 14)); g.set('bone', '#fff4dc'); for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const q = i / 8, z = lerp(1.32, 0.36, q), x = s * lerp(0.105, 0.285, q ** 0.7), L = (i % 2 ? 0.17 : 0.115) * lerp(1, 0.75, q); fang(g, V(x, -0.225, z), V(x * 0.95, -0.225 + L, z - 0.02), 0.032); }
    for (let i = 0; i < 5; i++) quill(g, V((i - 2) * 0.05, -0.38, 0.62 + (i % 2) * 0.12), V((i - 2) * 0.12, -0.75, -0.6), V(0, -0.4, 1), 0.36, 0.05, i % 2 ? BAR : DARK, TIP, 0.02, { at: 0.64 });
  });
  at('crest', () => { for (let i = 0; i < 9; i++) { const q = i / 8, sd = i % 2 ? 1 : -1, w = sd * (0.12 + 0.30 * q); quill(g, V(sd * 0.075 * (i ? 1 : 0), 0.36 - q * 0.05, 0.02 - q * 0.26), V(w, 0.62 - q * 0.34, -1), V(0, 1, 0.45), lerp(1.30, 0.85, q), 0.115, i % 2 ? BAR : mixHex(BAR, '#b8321e', 0.45), TIP, 0.12, { at: 0.62 }); } });
}
