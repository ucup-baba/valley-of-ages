import * as THREE from 'three';
import { clamp, lerp, TAU } from '../../core/math';
import { AT } from '../layout';
import type { Geo } from '../geo';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const BRASS = '#dba947', GOLD = '#ecc96c', DARK = '#a87a30', WALNUT = '#5d3b27', OAK = '#8a5f3e', IVORY = '#f3ead2', BLUE = '#1f5f8c', RED = '#a83c34', INK = '#2b3550';
/** Where the tower hangs, and how it is divided: the lowest floor, the height of a storey, the floor that goes up and down in it, and what stands round that. */
export const SITE = { x: AT.island[0], z: AT.island[1], y0: 30, H: 6, R: 14, rail: 13.35, in: 14.3, post: 15.9, out: 18.3, wheel: 19.9, /** The front, with the pendulum, looks at the machine. */ yaw: Math.atan2(-AT.island[0], -AT.island[1]), /** Storeys in the story's tower; the last one is the terrace. */ n: 11 };
/** How closely something is going to be looked at. */
export type Fine = boolean;
export const pick = (f: Fine, a: number, b: number) => (f ? a : b);

/** `n` times round the axis at `r`, with +z pointing outwards each time. */
export function around(g: Geo, n: number, r: number, fn: (i: number, a: number) => void, a0 = 0) { for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; g.at(Math.sin(a) * r, 0, Math.cos(a) * r, () => fn(i, a), a); } }
/** A flat ring with square edges. */
export function slab(g: Geo, r0: number, r1: number, y0: number, y1: number, seg = 48, arc?: [number, number]) { return g.lathe([[r0, y0], [r1, y0], [r1, y0], [r1, y1], [r1, y1], [r0, y1], [r0, y1], [r0, y0]], seg, arc ? { from: arc[0], arc: arc[1] } : {}); }
/** One tile of a round floor. */
export function tile(g: Geo, r0: number, r1: number, a0: number, a1: number, y = 0) { const P = (r: number, a: number) => V(Math.sin(a) * r, y, Math.cos(a) * r); return g.poly([P(r0, a0), P(r1, a0), P(r1, a1), P(r0, a1)]); }
/** A bar between two points of the xy plane. */
export function bar(g: Geo, x0: number, y0: number, x1: number, y1: number, w: number, t: number, b = 0) { const dx = x1 - x0, dy = y1 - y0; g.at((x0 + x1) / 2, (y0 + y1) / 2, 0, () => g.box(w, Math.hypot(dx, dy), t, { mid: true, b }), 0, 0, -Math.atan2(dx, dy)); }

export const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
/** A numeral in the xy plane, its middle at the origin. Four is IIII, as it is on every clock that has any manners. */
export function roman(g: Geo, s: string, h: number, t = 0.02, serif = true) {
  const w = h * 0.135, adv: Record<string, number> = { I: h * 0.3, V: h * 0.68, X: h * 0.66 }, e = h * 0.07, y = h / 2; let x = -[...s].reduce((a, c) => a + adv[c], 0) / 2; const cap = (cx: number, top: boolean, l = h * 0.25) => { if (serif) bar(g, cx - l / 2, top ? y : -y, cx + l / 2, top ? y : -y, h * 0.045, t); };
  for (const c of s) { const a = adv[c], l = x + e, r = x + a - e, m = x + a / 2; if (c === 'I') { bar(g, m, -y, m, y, w, t); cap(m, true); cap(m, false); } else if (c === 'V') { bar(g, l + e, y, m, -y, w, t); bar(g, r - e, y, m, -y, w * 0.55, t); cap(l + e, true); cap(r - e, true); } else { bar(g, l + e, y, r - e, -y, w, t); bar(g, r - e, y, l + e, -y, w * 0.55, t); for (const q of [l + e, r - e]) { cap(q, true); cap(q, false); } } x += a; }
}
export interface Cog { hex?: string; dark?: string; spokes?: number; hub?: number; seg?: number; rim?: number; tooth?: number }
/** A toothed wheel lying in the xz plane, `R` to the tips of its `n` teeth and `w` thick. */
export function cog(g: Geo, R: number, n: number, w: number, o: Cog = {}) {
  const hex = o.hex ?? BRASS, dark = o.dark ?? DARK, k = o.tooth ?? 0.1, r1 = R * (1 - k), r0 = r1 - R * (o.rim ?? 0.17), tw = ((TAU * r1) / n) * 0.52, hub = o.hub ?? R * 0.16, s = o.spokes ?? 6;
  g.set('brass', hex); slab(g, r0, r1, -w / 2, w / 2, o.seg ?? clamp(n, 12, 40)); around(g, n, r1, () => g.at(0, 0, R * k * 0.5 - 0.02 * R, () => g.box(tw, w * 0.92, R * k + 0.04 * R, { mid: true, b: 0 })));
  if (s) { g.set('brass', dark); around(g, s, 0, () => g.at(0, 0, (r0 + hub) / 2, () => g.box(R * 0.085, w * 0.55, r0 - hub + R * 0.06, { mid: true, b: 0 }))); g.set('brass', hex).at(0, -w * 0.8, 0, () => g.cyl(hub, hub * 0.82, w * 1.6, 12, w * 0.2)); }
}
/** The outline of a pointed leaf, along +y from the origin. */
export const leafOut = (l: number, w: number): [number, number][] => [[0, 0], [w * 0.62, l * 0.2], [w * 0.5, l * 0.34], [w, l * 0.5], [w * 0.62, l * 0.64], [w * 0.6, l * 0.78], [0, l], [-w * 0.6, l * 0.78], [-w * 0.62, l * 0.64], [-w, l * 0.5], [-w * 0.5, l * 0.34], [-w * 0.62, l * 0.2]];
/** A lamp on its own foot: a globe between two caps. `h` is where the light sits. */
export function globe(g: Geo, h: number, r: number, light: string, o: { metal?: string; emit?: number; seg?: number } = {}) {
  const s = o.seg ?? 10; g.set('brass', o.metal ?? DARK).cyl(r * 0.5, r * 0.22, h - r * 0.8, 7, 0.02); g.at(0, h - r * 0.9, 0, () => g.lathe([[0, 0], [r * 0.7, 0.02], [r * 0.8, r * 0.18], [r * 0.4, r * 0.24]], s)); g.set('glow', light, 0, { emit: o.emit ?? 0.8 }).at(0, h, 0, () => g.ball(r, r, r, s)); g.set('brass', o.metal ?? DARK).at(0, h + r * 0.78, 0, () => g.lathe([[r * 0.62, 0], [r * 0.5, r * 0.22], [r * 0.12, r * 0.5], [0, r * 0.95]], s));
}
/** A chain, link through link, down the y axis from the origin. */
export function chain(g: Geo, len: number, s = 1, side = 4) { const p = 0.62 * s; for (let i = 0; i * p < len; i++) g.at(0, -i * p - p * 0.5, 0, () => { g.push().scale(0.72, 1.5, 0.72); g.at(0, 0, 0, () => g.torus(0.27 * s, 0.062 * s, 8, side), 0, Math.PI / 2); g.pop(); }, (i % 2) * (Math.PI / 2)); }
/** A pine cone the size of a boat: what drives a clock like this. The origin is the ring it hangs by. */
export function cone(g: Geo, h: number, r: number, f: Fine) {
  g.set('brass', DARK).at(0, 0, 0, () => g.torus(0.3, 0.09, 10, 5), 0, Math.PI / 2); g.set('iron', '#4c3626').at(0, -h, 0, () => g.surf(pick(f, 12, 8), 6, (u, w) => { const a = u * TAU, k = Math.sin(w * Math.PI) ** 0.7 * r * 0.86 * lerp(0.8, 1.08, w); return V(Math.cos(a) * k, w * h * 0.96, Math.sin(a) * k); }, { close: true, us: 4, vs: 5 }));
  const rows = pick(f, 9, 6), n = pick(f, 11, 8); for (let j = 0; j < rows; j++) { const w = (j + 0.6) / rows, k = Math.sin(w * Math.PI) ** 0.7 * r * 0.86 * lerp(0.8, 1.08, w), y = -h + w * h * 0.96; around(g, n, k * 0.9, (i) => { g.set('wood', ['#7c5230', '#8d6038', '#6d4628'][(i + j) % 3], 0.05); const s = r * lerp(0.55, 0.78, Math.sin(w * Math.PI)); g.at(0, y, 0, () => g.surf(4, 3, (u, v) => { const x = (u - 0.5) * 2, e = v; return V(x * s * 0.5 * Math.sin(Math.min(1, e * 1.15 + 0.18) * Math.PI * 0.62) * (1 - 0.35 * e * Math.abs(x)), -e * s * 0.72 + 0.05, (1 - x * x * 0.55) * s * 0.34 * Math.sin(e * Math.PI * 0.86 + 0.28)); }, { us: 0.6, vs: 0.5 }), 0, 0.12); }, (j % 2) * (Math.PI / n)); }
}
