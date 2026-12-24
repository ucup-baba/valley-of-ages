import * as THREE from 'three';
import { clamp, lerp, smooth, TAU } from '../core/math';
import { rng, type Rng } from '../core/rng';
import type { Geo, SurfOpt } from '../world/geo';
import type { M } from '../render/materials';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export type V3 = THREE.Vector3; export type Hue = string | THREE.Color; export type Mat = keyof typeof M;
export const LEG = 0.415, SHIN = 0.415, ARM = 0.27, FORE = 0.25, HIP = 0.92, COLS = 8, SH = 0.156, SCARF = 7;
/** What is particular to one face. Lengths are in units of ten centimetres. */
export interface FaceKit {
  iris: [string, string]; lash?: string; brow?: string; lip?: string; /** half width, above, below, from the middle */ eye?: [number, number, number, number]; tilt?: number; /** Where the upper lid is highest: below 0 towards the nose, above 0 towards the temple. */ lid?: number; lashes?: number; irisK?: number; browT?: number; browY?: number; browTilt?: number;
  /** How wide the eyes are when nothing is happening. */ open?: number; blush?: number; freckles?: number; years?: number; paint?: 0 | 1 | 2 | 3; paintC?: string; mouth?: number; smile?: number; line?: number; nose?: number; mouthY?: number; /** Height of the fringe's shadow on the forehead; 0 for none. */ fringe?: number;
}
export type Style = 'merryn' | 'penhallow' | 'trubshaw' | 'hazel' | 'wren' | 'jory' | 'ila' | 'pennalo';
/** What a person looks like. Sizes are for a 1.75 m adult; `h` scales the whole figure, `w` the build, `head` the head. */
export interface Look { h?: number; w?: number; head?: number; stoop?: number; skin: string; hair: string; /** What the hair fades to at the tips, and comes from at the crown. */ tip?: string; root?: string; style: Style; coat?: number; scarf?: string; bag?: boolean; /** The same clothes in other colours. */ dye?: (c: THREE.Color) => THREE.Color; face: FaceKit; /** Printed or woven into the main garment: 1 plaid, 2 stripes, 3 sprigs, 4 stars, 5 quilting; in which colour, how strongly. */ print?: [number, string, number]; /** Locks that swing: where they hang from the head, how many joints, how long each is. */ swing?: { at: [number, number, number]; n: number; seg: number }[] }

/** A smooth curve through a table of [x, y]. */
export const tab = (p: number[][], i = 1) => (x: number) => { let k = 0; while (k < p.length - 2 && x > p[k + 1][0]) k++; const a = p[k], b = p[k + 1], t = clamp((x - a[0]) / (b[0] - a[0])), s = (m: number) => { const q = p[clamp(m - 1, 0, p.length - 1)], r = p[clamp(m + 1, 0, p.length - 1)]; return (r[i] - q[i]) / (r[0] - q[0] || 1); }, h = b[0] - a[0], t2 = t * t, t3 = t2 * t; return a[i] * (2 * t3 - 3 * t2 + 1) + s(k) * h * (t3 - 2 * t2 + t) + b[i] * (3 * t2 - 2 * t3) + s(k + 1) * h * (t3 - t2); };
export const shade = (hex: Hue, k: number) => { const c = new THREE.Color(hex); return k < 1 ? c.multiplyScalar(k) : c.multiplyScalar(1 + (k - 1) * 1.6).lerp(new THREE.Color('#ffffff'), (k - 1) * 0.12); };
/** Coat panels run from the front opening, round the back, to the opening again. */
export const skirtAngle = (i: number) => lerp(0.34, TAU - 0.34, i / (COLS - 1));

/** How far the eye line lies below the middle of the head. */
export const EYE = 0.026;
/** height, half width, half depth, middle */
const TORSO = [[0.88, 0.120, 0.100, -0.002], [0.94, 0.136, 0.110, -0.004], [1.0, 0.130, 0.102, -0.002], [1.06, 0.115, 0.090, 0], [1.12, 0.117, 0.091, 0.002], [1.2, 0.132, 0.100, 0.006], [1.28, 0.145, 0.108, 0.008], [1.345, 0.150, 0.102, 0.003], [1.395, 0.147, 0.089, -0.003], [1.425, 0.130, 0.078, -0.007], [1.447, 0.098, 0.068, -0.009], [1.467, 0.066, 0.059, -0.009], [1.485, 0.05, 0.05, -0.008]];
const HW = tab([[-1, 0], [-0.975, 1.55], [-0.92, 2.8], [-0.83, 4.3], [-0.7, 6.35], [-0.55, 8.25], [-0.38, 9.75], [-0.2, 10.75], [0, 11.35], [0.2, 11.6], [0.42, 11.1], [0.64, 9.4], [0.82, 6.9], [0.94, 4.1], [1, 0]]);
const HF = tab([[-1, 5.6], [-0.975, 7.9], [-0.92, 9.0], [-0.83, 9.55], [-0.7, 9.75], [-0.55, 10.05], [-0.38, 10.55], [-0.2, 10.9], [0, 11.15], [0.2, 11.6], [0.42, 11.3], [0.64, 9.8], [0.82, 7.2], [0.94, 4.3], [1, 0]]);
const HB = tab([[-1, 5.6], [-0.975, 3.4], [-0.92, 1.2], [-0.83, -1.6], [-0.7, -4.6], [-0.55, -7.2], [-0.38, -9.6], [-0.2, -11.4], [0, -12.6], [0.2, -13.0], [0.42, -12.5], [0.64, -10.6], [0.82, -7.8], [0.94, -4.6], [1, 0]]);

/** A place on the scalp: degrees round from the front (towards the left ear), degrees up, how far out. */
export type Pt = [number, number, number] | V3;
export const scalp = (az: number, el: number, r = 1) => { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180, c = Math.cos(e), f = Math.cos(a); return V(Math.sin(a) * c * 0.1195 * r, Math.sin(e) * 0.153 * r, f * c * (f > 0 ? 0.117 : 0.13) * r); };
const pt = (p: Pt) => (Array.isArray(p) ? scalp(...p) : p.clone());
const out = (p: V3) => V(p.x / 0.0143, (p.y / 0.0234) * 0.8, p.z / 0.0154).normalize();
export interface LockOpt { th?: number; tint?: number; bone?: (t: number) => void; sg?: number; /** Where along it the lock is widest. */ belly?: number; root?: number; /** Turns the flat side. */ twist?: number; col?: string | THREE.Color; mat?: Mat; blunt?: boolean; n?: V3; /** Sides of the tube. */ sides?: number; /** Weight of the drawn outline. */ ink?: number }

/** An upright tube somebody drew: where it stands, its radii and its bones. */
export interface Tube { cx: number; f: ((y: number) => number)[]; bind: (y: number) => void }

/** Everything needed to cut, sew and comb a person. Methods leave the pen's bone set to whatever they last used. */
export class Tailor {
  k: number; w: number; wz: number; r: Rng = rng(41); prof = TORSO;
  constructor(public g: Geo, public L: Look, public B: Record<string, number>) { this.k = L.head ?? 1; this.w = L.w ?? 1; this.wz = lerp(1, this.w, 0.8); }

  // ---- trunk
  ring(y: number) { const p = this.prof; let i = 0; while (i < p.length - 2 && y > p[i + 1][0]) i++; const a = p[i], b = p[i + 1], t = clamp((y - a[0]) / (b[0] - a[0])), k = y < 1.44 ? 1 : 0, w = lerp(1, this.w, k), wz = lerp(1, this.wz, k); return [lerp(a[1], b[1], t) * w, lerp(a[2], b[2], t) * wz, lerp(a[3], b[3], t)]; }
  /** Bones for a height on the trunk. */
  sp(y: number) { const { g, B } = this; if (y < 1.09) g.bone(B.pelvis, B.spine, smooth(0.98, 1.1, y)); else g.bone(B.spine, B.chest, smooth(1.09, 1.3, y)); }
  /** A point on the trunk: angle (0 the left side, a quarter turn the front), height, how far out. */
  T(a: number, y: number, off = 0) { const [rx, rz, z] = this.ring(y); return V(Math.cos(a) * (rx + off), y, z + Math.sin(a) * (rz + off)); }
  /** The front (or back) of the trunk at x. */
  F(x: number, y: number, off = 0, back = false) { const [rx, rz, z] = this.ring(y), q = Math.sqrt(Math.max(0.02, 1 - (x / (rx + off)) ** 2)); return V(x, y, z + (back ? -1 : 1) * (rz + off) * q); }
  torso(mat: Mat, hex: Hue, o: { from?: number; to?: number; off?: number; seg?: number; ao?: (y: number) => number } = {}) {
    const { g } = this, y0 = o.from ?? 0.88, y1 = o.to ?? 1.485, n = 16; g.set(mat, hex); g.tag = 1;
    g.surf(o.seg ?? 22, n, (u, v) => this.T(u * TAU, lerp(y0, y1, v), o.off ?? 0), { close: true, us: 0.9, vs: 0.6, ao: (_, v) => { const y = lerp(y0, y1, v); return o.ao ? o.ao(y) : lerp(1, 0.72, smooth(1.42, 1.48, y)); }, color: (_, v) => this.sp(lerp(y0, y1, v)) }); return this;
  }
  /** A flat piece laid on the front of the trunk: f gives x and height with u to the left and v downwards. */
  piece(nu: number, nv: number, f: (u: number, v: number) => [number, number], off: number, o: { flip?: boolean; back?: boolean; ao?: SurfOpt['ao']; bulge?: number } = {}) {
    const { g } = this; g.surf(nu, nv, (u, v) => { const [x, y] = f(u, v), b = (o.bulge ?? 0) * Math.sin(u * Math.PI) * Math.sin(v * Math.PI); return this.F(x, y, off + b, o.back); }, { flip: !!o.flip !== !!o.back, us: 0.2, vs: 0.3, ao: o.ao, color: (u, v) => this.sp(f(u, v)[1]) }); return this;
  }
  /** A waistcoat or tunic round the whole trunk, open down the front by `gap(height 0..1)` radians each side. */
  wrap(mat: Mat, hex: Hue, y0: number, y1: number, gap: (v: number) => number, off: number, edge?: Hue) { const { g } = this, sheet = (o: number, c: Hue, f: (u: number, v: number) => number, nu: number, flip: boolean) => { g.set(mat, c); g.surf(nu, 12, (u, v) => this.T(f(u, v), lerp(y0, y1, v), o), { flip, us: 0.9, vs: 0.4, ao: (_, v) => lerp(0.92, 1, v), color: (_, v) => this.sp(lerp(y0, y1, v)) }); }; sheet(off, hex, (u, v) => Math.PI / 2 + gap(v) + u * (TAU - 2 * gap(v)), 34, false); if (edge) for (const s of [1, -1]) sheet(off + 0.002, edge, (u, v) => Math.PI / 2 + s * (gap(v) + u * 0.075), 1, s < 0); return this; }
  /** A band right round the trunk. */
  band(y: number, h: number, off: number, o: { seg?: number; tilt?: number } = {}) { const { g } = this, t = [[0, -0.006], [0.12, 0], [0.88, 0], [1, -0.006]]; g.surf(o.seg ?? 22, 3, (u, v) => { const q = t[Math.round(v * 3)], a = u * TAU, yy = y + q[0] * h + Math.cos(a) * (o.tilt ?? 0); return this.T(a, yy, off + q[1]); }, { close: true, us: 0.9, vs: h, color: (_, v) => this.sp(y + v * h) }); return this; }
  buckle(y: number, h: number, off: number, x = 0) { const { g } = this, p = this.F(x, y + h / 2, off); this.sp(y); g.set('brass', '#e0b04c').at(p.x, p.y, p.z, () => { for (const s of [1, -1]) { g.at(s * h * 0.62, 0, 0, () => g.box(0.008, h * 1.25, 0.012, { b: 0.003, mid: true })); g.at(0, s * h * 0.6, 0, () => g.box(h * 1.3, 0.008, 0.012, { b: 0.003, mid: true })); } g.at(0, 0, 0.002, () => g.box(h * 1.05, 0.005, 0.01, { b: 0.002, mid: true })); }); return this; }
  /** A strap over one shoulder and under the other arm: s says which shoulder. */
  strap(s: number, wd: number, off: number, mat: Mat, hex: Hue, low = 1.03) {
    const { g } = this, N = 44, P: V3[] = [], n: V3[] = []; g.set(mat, hex);
    for (let i = 0; i <= N; i++) { const t = (i / N) * 2, back = t > 1, q = back ? 2 - t : t, e = q * q * (3 - 2 * q), y = lerp(1.452, low, q ** 0.92), a0 = s > 0 ? lerp(1.02, Math.PI, e) : lerp(Math.PI - 1.02, 0, e), a = back ? -a0 : a0, p = this.T(a, y, off), [rx, rz, z] = this.ring(y); P.push(p); n.push(V(p.x / rx / rx, 0.12, (p.z - z) / rz / rz).normalize()); }
    g.surf(4, N, (u, v) => { const i = Math.round(v * N), a = P[(i + N - 1) % N], b = P[(i + 1) % N], t = b.clone().sub(a).normalize(), sd = t.clone().cross(n[i]).normalize(), q = u * 2 - 1; return P[i].clone().addScaledVector(sd, q * wd * 0.5).addScaledVector(n[i], -0.005 * q ** 4); }, { flip: true, us: wd, vs: 1.5, color: (_, v) => this.sp(P[Math.round(v * N)].y) }); return this;
  }
  /** Something round standing off the front of the trunk. */
  stud(x: number, y: number, off: number, r = 0.0105, mat: Mat = 'brass', hex: Hue = '#e2b04a', back = false) { const { g } = this, p = this.F(x, y, off, back); this.sp(y); g.set(mat, hex).at(p.x, p.y, p.z, () => { g.ball(r, r, r * 0.55, 9); }); return this; }

  // ---- what is sewn on: ribbons, seams, little shapes
  /** A ribbon laid along a line on a person: `f` says where, `n` which way is out. */
  tape(N: number, f: (q: number) => V3, n: (q: number) => V3, wd: number | ((q: number) => number), bind: (q: number) => void) {
    const W = typeof wd === 'number' ? () => wd : wd; this.g.surf(1, N, (u, v) => { const T = f(Math.min(1, v + 0.01)).sub(f(Math.max(0, v - 0.01))).normalize(); return f(v).addScaledVector(n(v).normalize().cross(T).normalize(), (u - 0.5) * W(v)); }, { us: 0.03, vs: 0.6, color: (_, v) => bind(v) }); return this;
  }
  /** Braid on the trunk: `f` gives angle (a quarter turn is the front) and height. */
  braid(N: number, f: (q: number) => [number, number], wd: number | ((q: number) => number), off = 0.0062) { return this.tape(N, (q) => this.T(...f(q), off), (q) => { const [a, y] = f(q), [rx, rz] = this.ring(y); return V(Math.cos(a) / rx, 0.5, Math.sin(a) / rz); }, wd, (q) => this.sp(f(q)[1])); }
  /** Braid on the skirt: `f` gives the angle from the front opening and how far down. */
  piping(N: number, f: (q: number) => [number, number], wd: number | ((q: number) => number), off = 0.0042) { return this.tape(N, (q) => this.K(...f(q), off), (q) => { const a = f(q)[0]; return V(Math.sin(a), 0.18, Math.cos(a)); }, wd, (q) => { const a = f(q)[0]; this.kb(a < 0 ? a + TAU : a % TAU, f(q)[1]); }); }
  /** Braid on a sleeve or a trouser leg: `f` gives the angle (0 to the left, a quarter turn to the front) and the height. */
  round(tb: Tube, N: number, f: (q: number) => [number, number], wd: number | ((q: number) => number), off = 0.0030) { return this.tape(N, (q) => { const [a, y] = f(q); return V(tb.cx + Math.cos(a) * (tb.f[0](y) + off), y, tb.f[2](y) + Math.sin(a) * (tb.f[1](y) + off)); }, (q) => { const a = f(q)[0]; return V(Math.cos(a), 0, Math.sin(a)); }, wd, (q) => tb.bind(f(q)[1])); }
  /** Runs `fn` with the origin at p and z pointing along n, y as far up as it can be. */
  on(p: V3, n: V3, fn: () => void, roll = 0) { const { g } = this, z = n.clone().normalize(), x = V(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x); g.push(); g.m.multiply(new THREE.Matrix4().makeBasis(x, y, z).setPosition(p)); if (roll) g.rot(0, 0, roll); fn(); g.pop(); return this; }
  /** The same on the trunk, at an angle and a height … */
  onT(a: number, y: number, off: number, fn: () => void, roll = 0) { const [rx, rz] = this.ring(y); this.sp(y); return this.on(this.T(a, y, off), V(Math.cos(a) / rx, 0, Math.sin(a) / rz), fn, roll); }
  /** … and on the skirt. */
  onK(a: number, v: number, off: number, fn: () => void, roll = 0) { this.kb(((a % TAU) + TAU) % TAU, v); return this.on(this.K(a, v, off), V(Math.sin(a), 0.18, Math.cos(a)), fn, roll); }
  /** Flat shapes, facing you: a lozenge, a star with n points, a flower with n petals. */
  gem(w: number, h: number) { this.g.poly([V(0, h / 2), V(-w / 2, 0), V(0, -h / 2), V(w / 2, 0)]); return this; }
  star(r: number, n = 5, k = 0.42) { this.g.poly(Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / n, q = i % 2 ? r * k : r; return V(Math.cos(a) * q, Math.sin(a) * q); })); return this; }
  flower(r: number, hex: Hue, eye: Hue, n = 5) { const { g } = this; g.color(hex).poly(Array.from({ length: n * 4 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / (n * 2), q = r * (i % 4 === 2 ? 0.46 : i % 4 === 0 ? 1 : 0.92); return V(Math.cos(a) * q, Math.sin(a) * q); })); g.color(eye).poly(Array.from({ length: 6 }, (_, i) => V(Math.cos(i * 1.047) * r * 0.32, Math.sin(i * 1.047) * r * 0.32, 0.0012))); return this; }

  // ---- limbs: upright tubes from [height, radius, radius front to back, middle front to back]
  /** The last tubes drawn, newest first, for whatever is sewn onto them. */
  tubes: Tube[] = [];
  tube(cx: number, prof: number[][], bind: (y: number) => void, o: { seg?: number; fold?: (a: number, y: number) => number; ao?: (y: number) => number; caps?: boolean; rows?: number } = {}) {
    const { g } = this, n = o.rows ?? Math.max(prof.length - 1, 8), y0 = prof[0][0], y1 = prof.at(-1)[0], f = [1, 2, 3].map((i) => tab(prof.map((p) => [p[0], p[i] ?? (i === 2 ? p[1] : 0)]))), c = o.caps === false ? 0 : 1; this.tubes = [{ cx, f, bind }, ...this.tubes.slice(0, 1)];
    g.surf(o.seg ?? 12, n + 2 * c, (u, v) => { const j = Math.round(v * (n + 2 * c)), end = c && (j === 0 || j === n + 2), y = lerp(y0, y1, clamp((j - c) / n)), a = u * TAU, d = end ? 0 : 1 + (o.fold ? o.fold(a, y) : 0); return V(cx + Math.cos(a) * f[0](y) * d, y, f[2](y) + Math.sin(a) * f[1](y) * d); }, { close: true, us: 0.35, vs: y1 - y0, ao: (_, v) => (o.ao ? o.ao(lerp(y0, y1, v)) : 1), color: (_, v) => bind(lerp(y0, y1, v)) }); return this;
  }
  arm = (S: string) => (y: number) => { this.g.bone(this.B['arm' + S], this.B['fore' + S], smooth(1.2, 1.1, y)); };
  leg = (S: string) => (y: number) => { this.g.bone(this.B['thigh' + S], this.B['shin' + S], smooth(0.555, 0.455, y)); };
  /** A sleeve from the shoulder to `to`, creased at the elbow. */
  sleeve(s: number, mat: Mat, hex: Hue, o: { to?: number; r?: number; puff?: number; end?: number } = {}) {
    const S = s > 0 ? 'L' : 'R', w = lerp(1, this.w, 0.6), R = (o.r ?? 0.05) * w, to = o.to ?? 0.925, p = o.puff ?? 0, x = s * SH; this.g.set(mat, hex); this.g.tag = 2;
    const pr = [[to, o.end ?? R * 0.86], [lerp(to, 1.15, 0.45), R * 0.93], [1.13, R * 0.95], [1.2, R * 0.98], [1.3, R * (1.03 + p * 0.5)], [1.36, R * (1.04 + p)], [1.398, R * (0.93 + p * 0.8)], [1.422, R * (0.64 + p * 0.5)], [1.434, R * 0.32]].filter((q, i) => i === 0 || q[0] > to + 0.012);
    return this.tube(x, pr, this.arm(S), { seg: 14, rows: 18, fold: (a, y) => 0.055 * Math.sin(y * 165 + a * 1.6 * s) * Math.exp(-(((y - 1.15) / 0.045) ** 2)) + 0.045 * Math.sin(y * 120 - a * 1.3) * Math.exp(-(((y - to - 0.03) / 0.03) ** 2)) + 0.03 * Math.sin(a * 3 + y * 40) * p, ao: (y) => lerp(0.78, 1, smooth(1.41, 1.36, y)) });
  }
  /** Turned-back cuff. */
  cuff(s: number, y: number, h: number, r: number, mat: Mat, hex: Hue, flare = 0.006) { const S = s > 0 ? 'L' : 'R', { g, B } = this, w = lerp(1, this.w, 0.6); g.set(mat, hex).bone(B['fore' + S]).at(s * SH, y, 0, () => g.lathe([[r * w - 0.008, -0.002], [r * w, 0], [(r + flare) * w, h * 0.92], [(r + flare) * w - 0.006, h], [r * w - 0.008, h - 0.004]], 14)); return this; }
  /** A hand with four fingers and a thumb; the palm faces the body. `glove`: colour of the leather, `tips`: fingers stay bare. */
  hand(s: number, o: { glove?: Hue; tips?: boolean; size?: number } = {}) {
    const { g, B, L } = this, S = s > 0 ? 'L' : 'R', H = B['hand' + S], f1 = B['fg' + S], f2 = B['ft' + S], th = B['th' + S], q = o.size ?? 1, bare = !o.glove || o.tips; const x = s * SH, skin = () => g.set('skin', L.skin), palm = () => (o.glove ? g.set('leather', o.glove) : skin());
    palm().bone(H); g.surf(12, 8, (u, v) => { const a = u * TAU, t = v, y = lerp(0.922, 0.832, t), wz = lerp(0.021, 0.036, smooth(0, 0.5, t)) * lerp(1, 0.9, smooth(0.8, 1, t)) * q, wx = lerp(0.0175, 0.0145, t) * q, e = t > 0.97 ? 0.5 : t < 0.03 ? 0.3 : 1; return V(x + Math.cos(a) * wx * e, y, Math.sin(a) * wz * e + 0.002); }, { close: true, flip: true, us: 0.2, vs: 0.1 });
    if (o.glove) g.color(shade(o.glove, 0.72)).bone(H, B['fore' + S], 0.5).at(x, 0.905, 0, () => g.lathe([[0.02 * q, -0.012], [0.0265 * q, -0.01], [0.028 * q, 0.022], [0.02 * q, 0.024]], 12));
    const len = [0.060, 0.068, 0.063, 0.050], z = [0.0275, 0.0095, -0.0085, -0.0255];
    for (let i = 0; i < 4; i++) { const l = len[i] * q, r = [0.0084, 0.0088, 0.0084, 0.0074][i] * q, y0 = 0.846, sg = (from: number, to: number, bn: () => void) => g.surf(8, 5, (u, v) => { const a = u * TAU, t = lerp(from, to, v), end = to === 1 ? Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2)) : 1, k = r * lerp(1.04, 0.82, t) * end; return V(x + Math.cos(a) * k * 0.94, y0 - t * l, z[i] * q + Math.sin(a) * k); }, { close: true, flip: true, us: 0.05, vs: 0.06, color: (_, v) => { bn(); const t = lerp(from, to, v); if (t < 0.12) g.bone(H, f1, 0.4); else if (t < 0.62) g.bone(f1, f2, smooth(0.46, 0.62, t)); else g.bone(f2); } }); if (o.glove && bare) { sg(0, 0.42, () => {}); g.color(shade(o.glove, 0.72)).bone(f1).at(x, y0 - 0.42 * l, z[i] * q, () => g.torus(r * 0.98, r * 0.16, 10, 4)); skin(); sg(0.4, 1, () => {}); palm(); } else sg(0, 1, () => {}); }
    const T0 = V(x - s * 0.002, 0.893, 0.021 * q), T1 = V(x - s * 0.006, 0.868, 0.043 * q), T2 = V(x - s * 0.009, 0.838, 0.052 * q); g.tube([T0, T1, T2], (t) => q * (t > 0.9 ? 0.0055 : lerp(0.0115, 0.0085, t)), 8, { rows: 7, color: (_, v) => g.bone(H, th, smooth(0.15, 0.4, v)) }); return this;
  }
  /** Trouser legs. */
  legs(mat: Mat, hex: Hue, o: { r?: number; to?: number; loose?: number } = {}) {
    const w = lerp(1, this.w, 0.65), R = (o.r ?? 0.076) * w, q = o.loose ?? 0, to = o.to ?? 0.13; this.g.set(mat, hex); this.g.tag = 3;
    for (const s of [1, -1]) { const S = s > 0 ? 'L' : 'R'; this.tube(s * 0.088 * lerp(1, this.w, 0.35), [[to, R * (0.6 + q), R * (0.62 + q), -0.002], [0.3, R * (0.72 + q), R * (0.78 + q), -0.008], [0.46, R * (0.72 + q * 0.6), R * (0.74 + q * 0.6), 0.002], [0.53, R * (0.78 + q * 0.5), R * (0.82 + q * 0.5), 0.006], [0.7, R * (0.98 + q * 0.3), R * (1.06 + q * 0.3), 0.004], [0.86, R * 1.06, R * 1.2, 0], [0.96, R * 0.9, R * 1.05, 0]], this.leg(S), { seg: 14, rows: 18, fold: (a, y) => 0.035 * Math.sin(y * 130 + a * 1.4 * s) * Math.exp(-(((y - 0.5) / 0.055) ** 2)) + (0.02 + q * 0.12) * Math.sin(y * 95 - a) * Math.exp(-(((y - to - 0.07) / 0.05) ** 2)) }); }
    return this;
  }
  /** Boots: shaft up to `top`, a turned-down cuff, straps or laces. */
  boots(hex: Hue, o: { top?: number; cuff?: Hue; cuffMat?: Mat; mat?: Mat; sole?: string; lace?: 'strap' | 'lace' | 'wrap' | 'none'; trim?: Hue; r?: number; toe?: Hue } = {}) {
    const { g, B } = this, w = lerp(1, this.w, 0.5), top = o.top ?? 0.35, m = o.mat ?? 'leather', R = (o.r ?? 0.052) * w;
    for (const s of [1, -1]) {
      const S = s > 0 ? 'L' : 'R', N = B['shin' + S], F = B['foot' + S], x = s * 0.092; const bind = (y: number) => g.bone(F, N, smooth(0.075, 0.13, y));
      g.set(m, hex); g.tag = 5; this.tube(x, [[0.05, R * 0.98, R * 1.12, 0.004], [0.1, R * 0.94, R * 1.04, 0], [0.17, R, R * 1.06, -0.004], [Math.max(0.2, top * 0.72), R * 1.18, R * 1.26, -0.009], [top, R * 1.22, R * 1.26, -0.005]], bind, { seg: 14, rows: 9, fold: (a, y) => 0.05 * Math.sin(y * 150 + a) * Math.exp(-(((y - 0.13) / 0.035) ** 2)) });
      if (o.cuff) g.set(o.cuffMat ?? 'leather', o.cuff).bone(N).at(x, top - 0.052, -0.006, () => { g.scale(1, 1, 1.05); g.lathe([[R * 1.2, 0.002], [R * 1.42, 0], [R * 1.36, 0.05], [R * 1.26, 0.064], [R * 1.1, 0.058]], 14, { flute: (a) => 1 + (o.cuffMat === 'fur' ? 0.07 : 0.015) * Math.sin(a * (o.cuffMat === 'fur' ? 9 : 3) + s) }); });
      if (o.lace === 'strap') for (const y of [0.15, 0.225]) { g.set('leather', shade(hex, 0.7)).bone(N).at(x, y, -0.004, () => { g.scale(1, 1, 1.07); g.lathe([[R * 1.02, 0], [R * 1.13, 0.002], [R * 1.15, 0.016], [R * 1.04, 0.018]], 14); }); g.set('brass', '#dcae4d').at(x + s * R * 1.12, y + 0.009, 0.008, () => g.box(0.006, 0.02, 0.018, { b: 0.002, mid: true })); }
      if (o.lace === 'lace') for (let i = 0; i < 5; i++) { const y = 0.12 + i * 0.036; g.set('linen', o.trim ?? '#e8d9b8').bone(i ? N : F, N, 0.5); for (const q of [1, -1]) g.rod(V(x - 0.02 * q, y - 0.012, R * 1.1 + 0.002 + i * 0.001), V(x + 0.02 * q, y + 0.018, R * 1.13 + 0.002 + i * 0.001), 0.0032, 0.0032, 5); }
      if (o.lace === 'wrap') for (let i = 0; i < 5; i++) { g.set('leather', o.trim ?? '#d9c39a').bone(N).at(x, 0.135 + i * 0.045, -0.005, () => { g.scale(1, 1, 1.08); g.lathe([[R * (1.0 + i * 0.045), 0], [R * (1.1 + i * 0.045), 0.003], [R * (1.1 + i * 0.045), 0.011], [R * (1.0 + i * 0.045), 0.014]], 12); }, 0, 0, i % 2 ? 0.3 : -0.3); }
      g.bone(F).set(m, hex); // the foot itself: rounded toe, arch, heel
      g.surf(16, 12, (u, v) => { const a = u * TAU, t = (v - 0.5) * Math.PI, zz = Math.sin(a) * Math.cos(t), xx = Math.cos(a) * Math.cos(t), yy = Math.sin(t), f = clamp(zz * 0.5 + 0.5), wd = lerp(0.036, 0.046, smooth(0.1, 0.75, f)) * w, hi = lerp(0.062, 0.036, smooth(0.35, 1, f)); return V(x + xx * wd + s * 0.004 * f, 0.020 + (yy > 0 ? yy * hi : yy * 0.004), 0.045 + zz * 0.122); }, { close: true, us: 0.5, vs: 0.3 });
      if (o.toe) { g.color(o.toe); g.surf(12, 6, (u, v) => { const a = lerp(0, Math.PI, u), t = lerp(0.04, 1.35, v), c = Math.cos(t); return V(x + Math.cos(a) * c * 0.0475 * w + s * 0.004, 0.022 + Math.sin(t) * 0.04, 0.085 + Math.sin(a) * c * 0.085); }, { us: 0.2, vs: 0.1 }); }
      g.set('leather', o.sole ?? '#2b1d18'); g.surf(18, 3, (u, v) => { const a = u * TAU, c = Math.cos(a), z = Math.sin(a), f = z * 0.5 + 0.5, wd = lerp(0.038, 0.050, smooth(0.1, 0.75, f)) * w, y = [0.0, 0.0, 0.022, 0.022][Math.round(v * 3)], e = v < 0.1 || v > 0.9 ? 0.7 : 1; return V(x + c * wd * e + s * 0.004 * f, y, 0.045 + z * 0.128 * e); }, { close: true, us: 0.5, vs: 0.05 });
    }
    return this;
  }

  // ---- skirts and coat tails: eight swinging columns
  coat: { len: number; rx: [number, number]; rz: [number, number]; y0: number; gap: [number, number]; wave: number; /** A skirt, not a coat: no opening. */ closed?: boolean } = { len: 0.6, rx: [0.128, 0.225], rz: [0.1, 0.205], y0: 1.06, gap: [0.1, 0.5], wave: 0.05 };
  /** A point of the skirt: angle from the front opening, 0..1 downwards, how far out. */
  K(a: number, v: number, off = 0) { const c = this.coat, k = v ** 0.8, wx = lerp(1, this.w, 0.9), wv = 1 + c.wave * k * (Math.sin(a * 7 + 0.5) ** 3 * 1.25 + 0.4 * Math.sin(a * 12 + 1.3)); return V(Math.sin(a) * (lerp(c.rx[0], c.rx[1], k) * wx * wv + off), c.y0 - v * c.len, Math.cos(a) * (lerp(c.rz[0], c.rz[1], k) * wx * wv + off)); }
  kb(a: number, v: number) { const { g, B } = this, d0 = smooth(0.38, 0.62, v), z = a < 0.34 ? a + TAU : a; if (this.coat.closed && z > TAU - 0.34) { const q = clamp((z - TAU + 0.34) / 0.68), l = COLS - 1; if (v < 0.07) g.bone(B.pelvis, B.spine, 0.4); else g.bone(B['k' + l], B.k0, q, B['K' + l], B.K0, q, d0); return; } const c = clamp(((a - 0.34) / (TAU - 0.68)) * (COLS - 1), 0, COLS - 1), i = Math.min(COLS - 2, c | 0), f = c - i, d = smooth(0.38, 0.62, v); if (v < 0.07) g.bone(B.pelvis, B.spine, 0.4); else g.bone(B['k' + i], B['k' + (i + 1)], f, B['K' + i], B['K' + (i + 1)], f, d); }
  gapAt(v: number) { const [a, b] = this.coat.gap; return lerp(a, b, v ** 0.75); }
  skirt(mat: Mat, hex: Hue, lining: Hue, o: { trim?: Hue; hem?: number; seam?: Hue; edge?: Hue } = {}) {
    const { g } = this, sheet = (off: number, c: Hue, flip: boolean, m: Mat, v0 = 0, v1 = 1, nu = 52, nv = 8) => { g.set(m, c); g.tag = nv > 2 ? 4 : 0; g.surf(nu, nv, (u, v) => { const q = lerp(v0, v1, v), gp = this.gapAt(q); return this.K(lerp(gp, TAU - gp, u), q, off); }, { us: 1.4, vs: this.coat.len, flip, ao: (_, v) => (flip ? 0.5 : lerp(0.8, 1, smooth(0, 0.3, v))), color: (u, v) => { const q = lerp(v0, v1, v), gp = this.gapAt(q); this.kb(lerp(gp, TAU - gp, u), q); } }); };
    sheet(0, hex, false, mat); sheet(-0.011, lining, true, mat); const h = o.hem ?? 0.05;
    if (o.trim) { sheet(0.003, o.trim, false, mat, 1 - h, 1.004, 52, 1); if (o.edge) sheet(0.0045, o.edge, false, 'brass', 1 - h - 0.018, 1 - h - 0.006, 52, 1); }
    if (o.trim && this.coat.gap[1] > 0.05) for (const s of [1, -1]) { g.set(mat, o.trim); g.surf(1, 9, (u, v) => { const gp = this.gapAt(v), a = gp + u * 0.085 * (1 - 0.35 * v); return this.K(s > 0 ? a : TAU - a, v, 0.0035); }, { flip: s < 0, us: 0.05, vs: 0.6, color: (_, v) => { const gp = this.gapAt(v) + 0.03; this.kb(s > 0 ? gp : TAU - gp, v); } }); }
    if (o.seam) { g.set(mat, o.seam); for (const a of [Math.PI]) g.surf(1, 8, (u, v) => this.K(a + (u - 0.5) * 0.045 * (1 - 0.5 * v), v * 0.99, 0.0025), { us: 0.02, vs: 0.6, color: (_, v) => this.kb(a, v) }); }
    return this;
  }
  /** A pocket, patch or flap lying on the skirt. */
  onSkirt(a0: number, a1: number, v0: number, v1: number, off: number, f?: (u: number, v: number) => [number, number]) { this.g.surf(5, 4, (u, v) => { const [p, q] = f ? f(u, v) : [u, v]; return this.K(lerp(a0, a1, p), lerp(v0, v1, q), off); }, { flip: a1 < a0, us: 0.15, vs: 0.1, color: (u, v) => this.kb(lerp(a0, a1, u), lerp(v0, v1, v)) }); return this; }

  /** A frill or fringe along a path: `f` gives the edge, `d` which way the cloth goes, `n` waves. Seen from both sides. */
  ruffle(N: number, f: (q: number) => V3, d: (q: number) => V3, h: number, n: number, bind: (q: number) => void, amp = 0.3) { const at = (u: number, v: number) => { const p = f(u), e = d(u), q = f(Math.min(1, u + 0.004)).sub(f(Math.max(0, u - 0.004))).normalize().cross(e).normalize(); return p.addScaledVector(e, v * h).addScaledVector(q, v * h * amp * Math.sin(u * n * TAU)); }; for (const flip of [false, true]) this.g.surf(N, 2, at, { flip, us: 1, vs: h, ao: (_, v) => lerp(0.7, 1, v), color: (u) => bind(u) }); return this; }
  /** Fur standing up along a path: short pointed tufts. */
fluff(n: number, f: (q: number) => V3, d: (q: number, i: number) => V3, len: number, wd: number, hex: Hue, bind: (q: number) => void) { const N = Math.round(n * 1.5); for (let i = 0; i < N; i++) { const q = (i + 0.5 * (i % 2 ? 0.8 : 1.2)) / N, p = f(q), e = d(q, i).normalize(), l = len * (0.72 + this.r() * 0.4); this.lock([p, p.clone().addScaledVector(e, l * 0.5), p.clone().addScaledVector(e, l).add(V(0, -l * 0.2, 0))], wd * (1.15 + this.r() * 0.35), { col: hex, th: wd * 0.7, root: 0.95, belly: 0.4, sg: 3, n: e.clone().cross(V(0, 1, 0)).cross(e).add(V(0, 0.001, 0)).normalize(), bone: () => bind(q), tint: (this.r() - 0.5) * 0.07 }); } return this; }

  // ---- head. Inside `head()` the origin is the middle of the head, x to the left, z to the front, metres before scaling
  head(f: () => void) { const { g, k } = this; g.push().move(0, 1.56, 0); g.scale(k); g.move(0, 0.085, 0); f(); g.pop(); return this; }
  skull(o: { round?: number; jaw?: number; ears?: boolean } = {}) {
    const { g, B, L } = this, rd = o.round ?? 0, jw = o.jaw ?? 1, wd = (y: number) => lerp(HW(y), Math.sqrt(Math.max(0, 1 - y * y)) * 11.75, rd * smooth(0.1, -0.5, y) * 0.55) * lerp(1, jw, smooth(-0.2, -0.75, y)) * 0.01, N = (x: number, y: number, z: number) => V(x * 0.92, (y + 0.01) * 0.42, z * 0.9 + 0.012);
    g.set('face', L.skin).bone(B.head);
    this.head(() => {
      const f = (a: number, y: number) => { const F = HF(y), K = HB(y), c = (F + K) / 200, h = (F - K) / 200, s = Math.sin(a), q = y < 0.3 ? lerp(1, 0.84, smooth(0.3, -0.1, y) * smooth(-1, -0.75, y)) : 1; return V(Math.cos(a) * wd(y), y * (y < 0 ? 0.1445 : 0.152), c + h * (s > 0 ? s ** q : s)); };
      g.surf(40, 30, (u, v) => f(u * TAU, Math.sin((v - 0.5) * Math.PI)), { close: true, us: 0.7, vs: 0.45, ao: (u, v) => { const y = Math.sin((v - 0.5) * Math.PI); return y < -0.8 && Math.sin(u * TAU) < 0.5 ? 0.55 : 1; }, nrm: (u, v) => { const p = f(u * TAU, Math.sin((v - 0.5) * Math.PI)); return N(p.x, p.y, p.z); } });
      const ny = (L.face.nose ?? -0.42) * 0.1 - EYE + 0.007; g.line(0).surf(14, 12, (u, v) => { const a = u * TAU, y = lerp(-1, 1, v), k = smooth(-1.02, -0.60, y) * (1 - smooth(-0.62, 1.05, y)) ** 0.75, c = Math.sqrt(Math.max(0, 1 - y * y)), s = Math.sin(a); return V(Math.cos(a) * (c * 0.0055 + k * 0.0045), ny + y * 0.0215, 0.1035 + (s > 0 ? s * (c * 0.0055 + k * 0.0125) : s * c * 0.004)); }, { close: true, nrm: () => N(0, ny, 0.115), us: 0.1, vs: 0.1 });
      if (o.ears !== false) for (const s of [1, -1]) { g.set('skin', L.skin).at(s * 0.1095, -0.030, -0.008, () => g.ball(0.0125, 0.032, 0.0215, 12), 0, 0, s * -0.12); g.color(shade(L.skin, 0.72)).line(0).at(s * 0.117, -0.026, -0.002, () => g.ball(0.0065, 0.019, 0.011, 9), 0, 0, s * -0.12); }
    });
    g.set('skin', shade(L.skin, 0.985)); this.tube(0, [[1.43, 0.052, 0.05, -0.012], [1.47, 0.0425, 0.043, -0.010], [1.53, 0.0395 * lerp(1, this.k, 0.5), 0.041 * lerp(1, this.k, 0.5), -0.006], [1.575, 0.041 * this.k, 0.043 * this.k, -0.004]], (y) => g.bone(B.neck, B.head, smooth(1.5, 1.57, y)), { seg: 14, rows: 6, ao: (y) => lerp(1, 0.5, smooth(1.47, 1.52, y)) }); return this;
  }
  private no = 0; private tone: THREE.Color[];
  /** One lock: lens-shaped across, pointed at the tip, lying along its path. Its place in the brush pattern tells the painter which strand is which. */
  lock(path: Pt[], wd: number, o: LockOpt = {}) {
    const { g, L } = this, P = path.map(pt), c = new THREE.CatmullRomCurve3(P, false, 'centripetal'), n = o.sg ?? 9, th = o.th ?? wd * 0.42, bl = o.belly ?? 0.34, rt = o.root ?? 0.55, k = 1 + (o.tint ?? (this.r() - 0.5) * 0.16), hair = !o.col;
    this.tone ??= [new THREE.Color(L.root ?? L.hair), new THREE.Color(L.hair), new THREE.Color(L.tip ?? L.hair)].map((q, i) => (i === 0 && !L.root ? q.offsetHSL(-0.012, 0.03, -0.045) : i === 2 && !L.tip ? q.offsetHSL(0.012, 0, 0.055) : q)); const base = new THREE.Color(o.col ?? L.hair).multiplyScalar(k), [t0, t1, t2] = this.tone, q = new THREE.Color();
    const at: V3[] = [], nn: V3[] = [], ss: V3[] = []; for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPoint(t), d = c.getTangent(t), q = (o.n ?? out(p)).clone(); if (o.twist) q.applyAxisAngle(d, o.twist * t); const s = d.clone().cross(q).normalize(); at.push(p); ss.push(s); nn.push(s.clone().cross(d).normalize()); }
    const W = (t: number) => wd * (t < bl ? lerp(rt, 1, Math.sin((t / bl) * Math.PI * 0.5)) : o.blunt ? 1 - 0.25 * ((t - bl) / (1 - bl)) ** 3 : Math.max(0, 1 - ((t - bl) / (1 - bl)) ** 1.75) ** 0.95);
    g.mat(o.mat ?? 'hair'); if (o.ink != null) g.line(o.ink); const sg = o.sides ?? 8;
    g.surf(sg, n + 1, (u, v) => { const i = Math.min(n, Math.round(v * (n + 1))), last = Math.round(v * (n + 1)) === n + 1, t = i / n, w = last ? 0 : Math.max(W(t), i === n ? 0.0003 : 0), a = u * TAU, h = Math.sin(a); return at[i].clone().addScaledVector(ss[i], Math.cos(a) * w).addScaledVector(nn[i], (h > 0 ? h * th * lerp(0.6, 1, t < bl ? t / bl : 1) : h * th * 0.4) * (w / wd)); }, {
      close: true, us: 1, vs: hair ? 1 : 0.6, uv0: hair ? [(this.no = (this.no + 1) % 100), 0] : undefined, nrm: (u, v) => { const i = Math.min(n, Math.round(v * (n + 1))), a = u * TAU, h = Math.sin(a), l = nn[i].clone().multiplyScalar(h * 0.75).addScaledVector(ss[i], Math.cos(a) * 0.8); return h > -0.2 ? l.multiplyScalar(0.62).addScaledVector(out(at[i]), 0.55).normalize() : l.normalize(); },
      color: (_, v) => { const t = clamp(v); if (hair) g.color((t < 0.4 ? q.copy(t0).lerp(t1, smooth(0, 0.4, t)) : q.copy(t1).lerp(t2, smooth(0.4, 1, t))).multiplyScalar(k)); else g.color(q.copy(base).multiplyScalar(lerp(0.80, 1.10, smooth(0, 0.85, t)))); o.bone?.(t); },
    }); return this;
  }
  /** A tuft: one broad lock with thinner ones lying on it that leave it on the way down and end where they please. */
  tuft(path: Pt[], wd: number, o: LockOpt & { /** How many thinner ones. */ k?: number; /** How far they stray. */ spread?: number; /** Longer (or shorter) than the broad one by up to this much. */ over?: number } = {}) {
    const P = path.map(pt), c = new THREE.CatmullRomCurve3(P, false, 'centripetal'), n = o.k ?? 3, sp = o.spread ?? 1, ov = o.over ?? 0.12, len = c.getLength(); this.lock(path, wd, o);
    for (let i = 0; i < n; i++) {
      const sd = i % 2 ? 1 : -1, a = lerp(0.30, 0.56, this.r()), e = 0.90 + this.r() * (0.10 + ov), j = 0.45 + 0.6 * this.r(), Q = [0, 0.3, 0.65, 1].map((u) => { const t = lerp(a, Math.min(1, e), u), p = c.getPoint(t), d = c.getTangent(t), q = (o.n ?? out(p)).clone(), s = d.clone().cross(q).normalize(); return p.addScaledVector(s, sd * wd * (0.34 + (0.10 + 0.85 * j * sp) * u ** 1.4)).addScaledVector(q, (o.th ?? wd * 0.42) * (0.42 - 0.10 * i) + 0.0012 * u).addScaledVector(d, u === 1 ? Math.max(0, e - 1) * len : 0); });
      this.lock(Q, wd * lerp(0.36, 0.56, this.r()), { ...o, th: (o.th ?? wd * 0.42) * 0.70, root: 0.10, belly: 0.40, ink: 0.55, blunt: false, sg: Math.max(5, (o.sg ?? 9) - 2), sides: 6, tint: (this.r() - 0.4) * 0.20, bone: o.bone ? (u) => o.bone(lerp(a, Math.min(1, e), u)) : undefined });
    } return this;
  }
  /** A hair or two that got away. */
  wisp(path: Pt[], wd = 0.0035, o: LockOpt = {}) { return this.lock(path, wd, { th: wd * 0.6, root: 0.5, belly: 0.35, sides: 5, tint: 0.06, ink: 0.5, ...o }); }
  /** The mass under the locks. `front` and `back`: how far down it comes, in degrees. */
  cap(front: number, back: number, puff = 1.05, o: { side?: number; col?: string } = {}) {
    const { g, L } = this, D = Math.PI / 180, low = (a: number) => { const f = Math.sin(a); return (f > 0 ? lerp(o.side ?? (front + back) / 2, front, smooth(0, 0.8, f)) : lerp(o.side ?? (front + back) / 2, back, smooth(0, 0.6, -f))) * D; };
    g.mat('hair').color(shade(o.col ?? L.hair, 0.86)); g.surf(28, 10, (u, v) => { const a = u * TAU, t = lerp(low(a), Math.PI / 2, v), c = Math.cos(t), z = Math.sin(a); return V(Math.cos(a) * c * 0.1195 * puff, Math.sin(t) * 0.153 * puff, z * c * (z > 0 ? 0.117 : 0.13) * puff); }, { close: true, us: 11, vs: -0.9, uv0: [0, 0.95], ao: (_, v) => lerp(0.7, 1, smooth(0, 0.25, v)) }); return this;
  }
  /** Rows of locks from the crown down over the back and sides. */
  back(rows: { n: number; from: number; to: number; el0: number; el1: number; r: number; w: number; tip?: number; flick?: number; k?: number; bone?: (t: number, az: number) => void }[]) {
    for (const q of rows) for (let i = 0; i < q.n; i++) { const f = (i + 0.5) / q.n, az = lerp(q.from, q.to, f), j = (this.r() - 0.5) * 7, l = q.el1 + (this.r() - 0.5) * (q.tip ?? 10); this.tuft([[az * 0.5 + 90, q.el0, q.r * 0.97], [az + j * 0.3, lerp(q.el0, l, 0.35), q.r * 1.02], [az + j, lerp(q.el0, l, 0.7), q.r * 1.03], [az + j * 1.6, l, q.r * (1 + (q.flick ?? 0))]], q.w * (0.9 + this.r() * 0.25), { th: q.w * 0.34, root: 0.7, belly: 0.5, k: q.k ?? 2, bone: q.bone ? (t) => q.bone(t, az) : undefined }); }
    return this;
  }
}
