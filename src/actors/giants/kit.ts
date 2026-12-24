import * as THREE from 'three';
import { clamp, lerp, mixHex, smooth, TAU } from '../../core/math';
import type { Geo } from '../../world/geo';
import { quill, spl, type Kit } from '../quad';

export type V3 = THREE.Vector3; export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** What the drawing needs to know of any body: pen, bones, measurements. */
export type Pen = { g: Geo; B: Record<string, number>; d: { len: number } };

/** Which bones carry a point of the trunk at `z`. */
export const trunk = (K: Pen, z: number) => { const { g, B, d } = K, H = d.len / 2; if (z < 0) g.bone(B.hip, B.mid, smooth(-H, 0, z)); else g.bone(B.mid, B.sh, smooth(0, H, z)); };
/** A point on a trunk drawn with `hull`: at `z` along it, `a` round it (0 the left side, π/2 the top), and which way is out. */
export function onHull(rows: number[][], z: number, a: number, out = 0): [V3, V3] {
  let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (spl(rows, m)[0] < z) lo = m; else hi = m; } const [, y, rx, up, dn] = spl(rows, lo), s = Math.sin(a), c = Math.cos(a), ry = s > 0 ? up : dn, n = V(c / Math.max(rx, 0.01), s / Math.max(ry, 0.01), 0).normalize(); return [V(c * rx, y + s * ry, z).addScaledVector(n, out), n];
}
/** A raised line through points, thick in the middle and gone at both ends, each point with its own bones. */
export function vein(g: Geo, pts: V3[], r: number, bones: (i: number) => void, o: { sides?: number; blunt?: boolean } = {}) {
  const n = pts.length - 1, N = o.sides ?? 5, up = V(0, 1, 0); g.surf(N, n, (u, v) => {
    const i = Math.round(v * n), p = pts[i], d = pts[Math.min(n, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), s = Math.abs(d.y) > 0.94 ? V(1, 0, 0) : up, x = s.clone().cross(d).normalize(), y = d.clone().cross(x), a = u * TAU, k = r * (i === 0 || i === n ? 0.02 : o.blunt ? 1 : Math.sin(Math.PI * clamp(0.12 + 0.76 * v)) ** 0.6); return p.clone().addScaledVector(x, Math.cos(a) * k).addScaledVector(y, Math.sin(a) * k);
  }, { close: true, flip: true, us: 0.3, vs: 0.6, color: (_, v) => bones(Math.round(v * n)) });
}
/** A jagged course between points, like lightning. */
export const jag = (pts: V3[], n: number, k: number, r: () => number) => { const out: V3[] = [pts[0].clone()]; for (let i = 1; i < pts.length; i++) for (let j = 1; j <= n; j++) { const p = pts[i - 1].clone().lerp(pts[i], j / n); if (j < n || i < pts.length - 1) p.add(V((r() - 0.5) * k, (r() - 0.5) * k, (r() - 0.5) * k)); out.push(p); } return out; };
/** A tooth, a claw, a spike: from `a`, bending over to `b`. */
export const fang = (g: Geo, a: V3, b: V3, r: number, bend: V3 = V(), seg = 7, rows = 6) => g.tube([a, a.clone().lerp(b, 0.5).add(bend), b], (t) => lerp(r, r * 0.05, t ** 0.85), seg, { rows });
/** A lump of crystal: six flat sides and a point. */
export const crystal = (g: Geo, a: V3, b: V3, r: number, sides = 6, turn = 0.3) => { const L = a.distanceTo(b); g.along(a, b, () => { const R = [r * 0.72, r, r * 0.9, 0.001], Y = [0, L * 0.18, L * 0.66, L], ring = (i: number, k: number) => { const q = turn + (k / sides) * TAU; return V(Math.cos(q) * R[i], Y[i], Math.sin(q) * R[i]); }; for (let i = 0; i < 3; i++) for (let k = 0; k < sides; k++) { const p = [ring(i, k), ring(i + 1, k), ring(i + 1, k + 1), ring(i, k + 1)]; g.poly(i === 2 ? [p[0], p[1], p[3]] : p); } }); };
/** A row of feathers, blades or hairs over a surface: `n` across an arc, laid along `dir`. */
export function mane(g: Geo, n: number, at: (q: number) => { b: V3; dir: V3; n: V3; len: number; w: number; hex: string; tip: string; bend?: number }, bones?: (q: number) => void) { for (let i = 0; i < n; i++) { const q = n > 1 ? i / (n - 1) : 0.5; bones?.(q); const o = at(q); quill(g, o.b, o.dir, o.n, o.len, o.w, o.hex, o.tip, o.bend ?? 0, { at: 0.62, fat: 0.3 }); } }
/** A limb with round ends, hanging from y0 to y1. */
export const limb = (g: Geo, x: number, y0: number, y1: number, z: number, r: (t: number) => number, seg = 14, rows = 12, flat = 1, paint?: (t: number, a: number) => void, uv = 1) => { const L = y0 - y1; g.surf(seg, rows, (u, v) => { const t = lerp(-r(0) / L, 1 + r(1) / L, v), q = clamp(t), e = t < 0 ? Math.sqrt(Math.max(0, 1 - (t * L / r(0)) ** 2)) : t > 1 ? Math.sqrt(Math.max(0, 1 - (((t - 1) * L) / r(1)) ** 2)) : 1, a = u * TAU, R = r(q) * e; return V(x + Math.cos(a) * R * flat, y0 - t * L, z + Math.sin(a) * R); }, { close: true, flip: true, swap: true, us: r(0.3) * 5 * uv, vs: L * 1.1 * uv, color: paint ? (u, v) => paint(v, u * TAU) : undefined }); };
export { lerp, smooth, mixHex, TAU, clamp };
export type { Kit };
