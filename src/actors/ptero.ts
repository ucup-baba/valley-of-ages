import * as THREE from 'three';
import { G } from '../core/g';
import { clamp, damp, ease, lerp, mixHex, smooth, TAU, wrapPi } from '../core/math';
import { rng } from '../core/rng';
import { heroPlain, outline } from '../render/hero';
import { Buf, Geo } from '../world/geo';
import type { Col } from '../world/colliders';
import { eyes, shape } from './beasts';
import { chain, quill, spl, type Kit } from './quad';
import { Rig, aim, ik, shape as later } from './rig';

type V3 = THREE.Vector3;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), E = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
/** Upper arm, forearm, palm, and the three long bones of the finger that carries the sail; thigh and shin. Metres. */
const ARM = [0.64, 0.98, 1.1, 1.22, 0.94, 0.68], LEG = [0.66, 0.84], SH = V(0.27, 0.1, 0.42), HP = V(0.16, -0.1, -0.5), NECK = { n: 5, seg: 0.42, y: 0.17, z: 0.64 };
/** Everything is drawn hanging straight down from up here, so that each bone rests unturned. */
const HB = 6.4;
/** Which way each bone of the wing points when it is spread, and when it is drawn in for speed: left side, seen from the body. */
const OUT = [V(0.9, 0.06, -0.43), V(0.9, 0.03, 0.43), V(0.985, 0, 0.17), V(0.978, 0, -0.2), V(0.93, 0, -0.37), V(0.84, 0, -0.54)], IN = [V(0.8, 0.02, -0.6), V(0.72, 0, 0.69), V(0.84, 0, -0.54), V(0.5, 0, -0.87), V(0.26, 0, -0.965), V(0.12, 0, -0.993)];
/** The same finger folded away like an umbrella. */
const FOLD = [V(0.05, 0.93, -0.36), V(0.09, 0.85, -0.52), V(0.05, 0.7, -0.71)];
/** How deep the sail is behind each joint, from the shoulder to the tip. */
const CHORD = [1.7, 1.34, 1.42, 1.3, 0.92, 0.5, 0];
const RUST = '#9c5542', CLAY = '#c17f60', CREAM = '#f3e2ca', DARK = '#4b2d34', SAIL = '#eeb486', FLAME = '#d9593c', GOLD = '#ffc75c';

const SEG = [6, 8, 9, 10, 8, 7], NU = SEG.reduce((a, b) => a + b, 0), NV = 9, FU = 8, FV = 3, W1 = NU + 1, W2 = FU + 1;
/** Where along the wing each column of the sail is: joint and fraction. */
const COLS = (() => { const o: [number, number][] = []; SEG.forEach((n, i) => { for (let k = 0; k < n; k++) o.push([i, k / n]); }); o.push([5, 1]); return o; })();
const sailShape = () => {
  const g = new Geo(); g.S = new Buf(false, false); g.r = rng(8); const eye = (x: number, v: number) => Math.hypot((x - 3.42) * 1.25, (v - 0.46) * 1.5);
  const paint = (x: number, v: number, below: boolean) => { const d = eye(x, v), rib = 0.5 + 0.5 * Math.cos(x * 21), far = smooth(2.6, 5.9, x); let c = mixHex(SAIL, FLAME, clamp(far * 0.95 + smooth(0.62, 1, v) * 0.45)); c = mixHex(c, DARK, 0.86 * smooth(0.89, 0.99, v) + 0.18 * rib * smooth(0.3, 0.9, v)); if (x < 2.2) c = mixHex(c, RUST, 0.55 * smooth(0.45, 0, v)); const band = Math.sin(x * 2.35 + v * 1.2); if (x > 1 && band > 0.86) c = mixHex(c, DARK, 0.5 * smooth(0.86, 0.95, band)); if (d < 0.40) c = d < 0.13 ? DARK : d < 0.22 ? GOLD : d < 0.30 ? '#2f7c86' : DARK; g.set('leather', below ? mixHex(c, CREAM, 0.2) : c, 0, { emit: below ? 0.17 : 0.03 }); }; // the light comes through from above
  for (const s of [1, -1]) for (const low of [false, true]) g.surf(NU, NV, (u, v) => V(s * (0.3 + u * 5), 2 + (low ? -0.006 : 0.006), 0.4 - v * CHORD[Math.min(6, Math.round(u * 6))]), { flip: (s > 0) !== low, us: 6, vs: 1.7, color: (u, v) => { const [i, f] = COLS[Math.round(u * NU)]; paint(i + f, v, low); } });
  for (const s of [1, -1]) for (const low of [false, true]) g.surf(FU, FV, (u, v) => V(s * (0.3 + u * 1.5), 2 + (low ? -0.006 : 0.006), 0.5 + v * 0.3), { flip: (s > 0) === low, us: 1.6, vs: 0.4, color: (_, v) => g.set('leather', mixHex(SAIL, RUST, 0.75 - 0.5 * v)) });
  return g.S.geometry(false);
};
let sailCopy: THREE.BufferGeometry | null = null;
/** The skin between the fingers: worked out afresh every frame from where the bones are and what the air is doing. */
class Sail {
  mesh: THREE.Mesh; ink: THREE.Mesh; private g: THREE.BufferGeometry; private p: Float32Array; private n: Int8Array; private ready = false; private X = new Float32Array(W1 * (NV + 1) * 3);
  constructor() { this.g = later(() => (sailCopy ??= sailShape()).clone()); this.mesh = new THREE.Mesh(this.g, heroPlain()); this.mesh.frustumCulled = false; this.ink = outline(this.mesh); this.ink.frustumCulled = false; }
  private open() { const a = this.g.getAttribute('position') as THREE.BufferAttribute; if (!a) return false; const b = this.g.getAttribute('normal') as THREE.BufferAttribute; a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); this.p = a.array as Float32Array; this.n = b.array as Int8Array; return (this.ready = true); }
  /** `X` holds a grid of points; writes both faces of it from vertex `at` on. */
  private sheet(at: number, W: number, H: number, up: number) {
    const { X, p, n } = this, N = W * H; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = (j * W + i) * 3, a = (j * W + Math.max(0, i - 1)) * 3, b = (j * W + Math.min(W - 1, i + 1)) * 3, c = (Math.max(0, j - 1) * W + i) * 3, d = (Math.min(H - 1, j + 1) * W + i) * 3, ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2], vx = X[d] - X[c], vy = X[d + 1] - X[c + 1], vz = X[d + 2] - X[c + 2];
      let x = (uy * vz - uz * vy) * up, y = (uz * vx - ux * vz) * up, z = (ux * vy - uy * vx) * up; const l = Math.hypot(x, y, z); if (l < 1e-9) { x = 0; y = 1; z = 0; } else { x /= l; y /= l; z /= l; }
      const o = (at + j * W + i) * 3, q = o + N * 3, e = (at + j * W + i) * 4, f = e + N * 4, th = 0.006; p[o] = X[k] + x * th; p[o + 1] = X[k + 1] + y * th; p[o + 2] = X[k + 2] + z * th; p[q] = X[k] - x * th; p[q + 1] = X[k + 1] - y * th; p[q + 2] = X[k + 2] - z * th; n[e] = x * 127; n[e + 1] = y * 127; n[e + 2] = z * 127; n[f] = -x * 127; n[f + 1] = -y * 127; n[f + 2] = -z * 127;
    }
  }
  /** One wing. `L` the joints from shoulder to tip, `R` the edge behind them, `belly` how far each stretch bulges upwards, `front` where the little sail before the elbow starts. */
  draw(side: 0 | 1, L: V3[], R: V3[], belly: number[], front: V3, t: number, flutter: number) {
    if (!this.ready && !this.open()) return; const s = side ? -1 : 1, X = this.X, a = V(), b = V(), c = V(), n = V();
    COLS.forEach(([i, f], u) => {
      const r0 = R[Math.max(0, i - 1)], r1 = R[i], r2 = R[i + 1], r3 = R[Math.min(6, i + 2)], f2 = f * f, f3 = f2 * f, h = (k: 'x' | 'y' | 'z') => 0.5 * (2 * r1[k] + (r2[k] - r0[k]) * f + (2 * r0[k] - 5 * r1[k] + 4 * r2[k] - r3[k]) * f2 + (3 * r1[k] - r0[k] - 3 * r2[k] + r3[k]) * f3);
      a.lerpVectors(L[i], L[i + 1], f); b.set(h('x'), h('y'), h('z')).sub(a); c.subVectors(L[i + 1], L[i]); n.crossVectors(c, b).multiplyScalar(-s); if (n.y < 0 && flutter > 0.02) n.negate(); n.normalize(); const x = i + f, k = lerp(belly[i], belly[i + 1], f), notch = 1 - 0.055 * Math.sin(x * Math.PI * 1.6) ** 2;
      for (let j = 0; j <= NV; j++) { const v = j / NV, w = v * notch, up = k * 3.4 * v * (1 - v) * (1.3 - 0.5 * v) + flutter * v * v * Math.sin(t * 17 + x * 4.1) * 0.05, o = (j * W1 + u) * 3; X[o] = a.x + b.x * w + n.x * up; X[o + 1] = a.y + b.y * w + n.y * up; X[o + 2] = a.z + b.z * w + n.z * up; }
    }); const N = W1 * (NV + 1); this.sheet(side * 2 * N, W1, NV + 1, s);
    for (let i = 0; i <= FU; i++) { const f = i / FU; if (f < 0.42) a.lerpVectors(L[0], L[1], f / 0.42); else a.lerpVectors(L[1], L[2], (f - 0.42) / 0.58); b.lerpVectors(front, L[2], f); b.lerp(a, 0.12 * Math.sin(f * Math.PI)); for (let j = 0; j <= FV; j++) { const v = j / FV, o = (j * W2 + i) * 3; X[o] = lerp(a.x, b.x, v); X[o + 1] = lerp(a.y, b.y, v) + 0.05 * Math.sin(v * Math.PI) * flutter; X[o + 2] = lerp(a.z, b.z, v); } }
    const M = W2 * (FV + 1); this.sheet(4 * N + side * 2 * M, W2, FV + 1, -s); (this.g.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true; (this.g.getAttribute('normal') as THREE.BufferAttribute).needsUpdate = true;
  }
}

const NAMES = () => {
  const o: Record<string, [number, number, number]> = { pel: [0, HB, -0.5], tor: [0, HB, 0.3], tl: [0, HB - 0.02, -0.82], head: [0, HB + NECK.y, NECK.z + NECK.n * NECK.seg], jaw: [0, HB + NECK.y - 0.05, NECK.z + NECK.n * NECK.seg + 0.04] }; for (let i = 0; i < NECK.n; i++) o['n' + i] = [0, HB + NECK.y, NECK.z + i * NECK.seg];
  for (const s of [1, -1]) { const S = s > 0 ? 'L' : 'R'; let y = HB + SH.y; for (const [i, k] of ['u', 'r', 'm', 'f', 'g', 'e'].entries()) { o[k + S] = [s * SH.x, y, SH.z]; y -= ARM[i]; if (k === 'm') o['h' + S] = [s * SH.x, y, SH.z]; } y = HB + HP.y; o['t' + S] = [s * HP.x, y, HP.z]; o['s' + S] = [s * HP.x, (y -= LEG[0]), HP.z]; o['p' + S] = [s * HP.x, y - LEG[1], HP.z]; } return o;
};
/** Puts the whole animal down, limbs dangling. */
function draw(g: Geo, B: Record<string, number>) {
  const K: Kit = { g, B, d: { len: 1.6, sh: HB, neck: { n: NECK.n, seg: NECK.seg, y: NECK.y, z: NECK.z - 0.8 } } as any, S: (n) => n, hi: true, uv: 1.2 }, r = rng(21); g.r = r;
  // ---- the body: small for the wings, and furry all over
  const rows = [[-0.9, 0.0, 0.01, 0.01, 0.01], [-0.8, 0.0, 0.10, 0.09, 0.1], [-0.5, -0.01, 0.245, 0.21, 0.25], [-0.1, -0.02, 0.315, 0.27, 0.35], [0.28, 0.01, 0.355, 0.31, 0.40], [0.56, 0.07, 0.275, 0.26, 0.34], [0.76, 0.14, 0.17, 0.17, 0.2], [0.82, 0.15, 0.01, 0.01, 0.01]];
  g.surf(30, 26, (u, v) => { const [z, y, rx, up, dn] = spl(rows, v), a = u * TAU, s = Math.sin(a), k = 1 + 0.02 * Math.sin(a * 13 + z * 9); return V(Math.cos(a) * Math.max(0, rx) * k, HB + y + s * Math.max(0, s > 0 ? up : dn) * k, z); }, { close: true, flip: true, us: 2.2, vs: 2.2, ao: (u) => lerp(0.68, 1, smooth(-0.9, 0.3, Math.sin(u * TAU))), color: (u, v) => { const z = spl(rows, v)[0], s = Math.sin(u * TAU); g.bone(B.pel, B.tor, smooth(-0.4, 0.25, z)); g.set('fur', mixHex(mixHex(CREAM, CLAY, smooth(-0.55, -0.1, s)), RUST, smooth(0.1, 0.75, s))); if (s > 0.985) g.set('fur', DARK); } });
  // ---- neck, with the light throat and a few dark rings
  chain(K, 'n', NECK.n, NECK.seg, V(0, HB + NECK.y, NECK.z), 'fwd', (t) => { const q = lerp(0.185, 0.092, smooth(-0.1, 0.55, t)) * (1 + 0.03 * Math.sin(t * 70)); return [q, q * 1.12]; }, 18, 6, { from: -0.12, root: B.tor, us: 0.9, vs: 2.4, paint: (a, t) => { const s = Math.sin(a), ring = Math.sin(t * 24) > 0.72 && t > 0.3; g.set('fur', ring && s > -0.35 ? mixHex(RUST, DARK, 0.65) : mixHex(CREAM, mixHex(CLAY, RUST, smooth(0.1, 0.8, s)), smooth(-0.5, 0.15, s))); } });
  // a mane down the nape, and a ruff where the neck comes out of the chest
  for (let i = 0; i < 52; i++) { const t = i / 51, z = NECK.z - 0.18 + t * (NECK.n * NECK.seg + 0.1), k = clamp(Math.floor((z - NECK.z) / NECK.seg), 0, NECK.n - 1), q = lerp(0.2, 0.1, smooth(0, 0.6, t)); g.bone(z < NECK.z ? B.tor : B['n' + k]); for (const x of i % 2 ? [-0.05, 0.05] : [0.0]) { g.set('fur', CREAM); quill(g, V(x, HB + NECK.y + q * 0.86, z), V(x * 3.5 + (r() - 0.5) * 0.2, lerp(0.42, 0.62, r()), -0.9), V(0, 0.9, 0.5), lerp(0.36, 0.2, t) * (0.85 + 0.3 * r()), lerp(0.05, 0.036, t), i % 3 ? RUST : CLAY, i % 3 ? GOLD : CREAM, -0.05, { rows: 5, at: 0.62, fat: 0.4 }); } }
  g.bone(B.tor); for (let k = 0; k < 2; k++) for (let i = 0; i < 17; i++) { const a = ((i + k * 0.5) / 17) * TAU, x = Math.cos(a), y = Math.sin(a), R = 0.17 + k * 0.05; g.set('fur', CREAM); quill(g, V(x * R, HB + 0.13 + y * R * 1.05, 0.70 - k * 0.09), V(x * 0.7, y * 0.7 - 0.1, -0.75), V(x, y, 0.4), 0.22 + 0.06 * r(), 0.034, y > 0.35 ? CLAY : CREAM, y > 0.35 ? GOLD : '#fffaf0', 0.02, { rows: 5, at: 0.6 }); }
  g.bone(B.tl).set('fur', RUST).tube([V(0, HB, -0.72), V(0, HB + 0.01, -0.95), V(0, HB - 0.03, -1.22)], (t) => lerp(0.085, 0.02, t), 9, { rows: 8 }); for (const x of [-0.05, 0, 0.05]) quill(g, V(x * 0.4, HB, -1.06), V(x * 2, -0.02, -1), V(0, 1, 0), 0.34, 0.04, RUST, GOLD, 0, { rows: 5 });
  // ---- arms, all one length of skin from the shoulder to the tip of the wing
  for (const s of [1, -1]) {
    const S = s > 0 ? 'L' : 'R', ids = ['u', 'r', 'm', 'f', 'g', 'e'].map((k) => B[k + S]), ends = ARM.reduce<number[]>((a, l) => [...a, (a[a.length - 1] ?? 0) + l], []), LL = ends[5], x = s * SH.x, y0 = HB + SH.y;
    const rad = (p: number) => { const [a, b, c, d, e] = ends; const knob = (q: number, w: number, h: number) => h * Math.exp(-(((p - q) / w) ** 2)); return (p < a ? lerp(0.165, 0.085, smooth(0, a, p)) : p < b ? lerp(0.088, 0.055, smooth(a, b, p)) : p < c ? lerp(0.053, 0.043, (p - b) / (c - b)) : lerp(0.05, 0.012, ((p - c) / (LL - c)) ** 0.85)) + knob(a, 0.08, 0.012) + knob(b, 0.07, 0.018) + knob(c, 0.06, 0.03) + knob(d, 0.05, 0.012) + knob(e, 0.04, 0.008); };
    g.surf(12, 78, (u, v) => { const p = v * LL, a = u * TAU, q = v > 0.985 ? rad(p) * (1 - v) / 0.015 : rad(p); return V(x + Math.cos(a) * q, y0 - p, SH.z + Math.sin(a) * q * (p < ends[0] ? 1.15 : 1)); }, { close: true, flip: true, swap: true, us: 0.6, vs: 6, color: (u, v) => { const p = v * LL; let i = ends.findIndex((e) => p < e); if (i < 0) i = 5; const near = (j: number) => smooth(-0.07, 0.07, p - ends[j]); if (i > 0 && p - ends[i - 1] < 0.07) g.bone(ids[i - 1], ids[i], near(i - 1)); else if (i < 5 && ends[i] - p < 0.07) g.bone(ids[i], ids[i + 1], near(i)); else g.bone(ids[i]); if (p < ends[0] + 0.25) g.set('fur', mixHex(mixHex(CLAY, RUST, 0.5 + 0.5 * Math.sin(u * TAU)), DARK, smooth(ends[0] - 0.2, ends[0] + 0.25, p) * 0.7)); else g.set('leather', p < ends[2] ? mixHex('#6d4240', DARK, smooth(ends[1], ends[2], p)) : mixHex(DARK, '#33202a', 0.5)); } });
    // tufts along the upper arm, three walking fingers
    for (let i = 0; i < 9; i++) { const t = i / 8; g.bone(ids[t < 0.8 ? 0 : 1]).set('fur', RUST); quill(g, V(x + s * 0.02, y0 - 0.08 - t * 0.62, SH.z - lerp(0.17, 0.08, t)), V(s * 0.1, -0.75, -0.65), V(s, 0, -0.4), 0.22, 0.032, RUST, i % 2 ? CLAY : GOLD, 0.02, { rows: 4 }); }
    const ky = y0 - ends[2]; g.bone(B['h' + S]); for (const [k, a] of [[0, -0.62], [1, 0], [2, 0.6]]) { const dx = Math.sin(a), dz = Math.cos(a); g.set('leather', '#6d4240').tube([V(x + dx * 0.02, ky, SH.z + dz * 0.02), V(x + dx * 0.1, ky + 0.015, SH.z + dz * 0.1), V(x + dx * 0.19, ky - 0.045, SH.z + dz * 0.19)], (t) => lerp(0.032, 0.02, t), 8, { rows: 6 }); g.set('bone', '#2a1c20').tube([V(x + dx * 0.185, ky - 0.035, SH.z + dz * 0.185), V(x + dx * 0.25, ky - 0.045, SH.z + dz * 0.25), V(x + dx * 0.285, ky - 0.088, SH.z + dz * 0.285)], (t) => lerp(0.021, 0.003, t), 7, { rows: 5 }); void k; }
    // ---- legs, and feet that could almost be hands
    const hx = s * HP.x, hy = HB + HP.y, l = LEG[0] + LEG[1]; g.surf(12, 26, (u, v) => { const p = v * l, a = u * TAU, q = (p < LEG[0] ? lerp(0.14, 0.068, smooth(0, LEG[0], p)) : lerp(0.07, 0.036, smooth(LEG[0], l * 0.94, p))) + 0.01 * Math.exp(-(((p - LEG[0]) / 0.06) ** 2)); return V(hx + Math.cos(a) * q * 0.9, hy - p, HP.z + Math.sin(a) * q); }, { close: true, flip: true, swap: true, us: 0.6, vs: 2, color: (_, v) => { const p = v * l; g.bone(B['t' + S], B['s' + S], smooth(LEG[0] - 0.08, LEG[0] + 0.08, p)); if (p < LEG[0] * 1.25) g.set('fur', mixHex(CLAY, RUST, smooth(0, 0.8, p))); else g.set('leather', '#6d4240'); } });
    const fy = hy - l; g.bone(B['p' + S]); g.set('leather', '#6d4240').at(hx, fy - 0.01, HP.z + 0.02, () => g.ball(0.046, 0.042, 0.075, 12)); for (let i = 0; i < 4; i++) { const a = lerp(-0.42, 0.42, i / 3), dx = Math.sin(a), dz = Math.cos(a), L = 0.30 - Math.abs(i - 1.5) * 0.02; g.set('leather', '#6d4240').tube([V(hx + dx * 0.02, fy - 0.012, HP.z), V(hx + dx * L * 0.55, fy - 0.022, HP.z + dz * L * 0.55), V(hx + dx * L, fy - 0.045, HP.z + dz * L)], (t) => lerp(0.028, 0.016, t), 7, { rows: 6 }); g.set('bone', '#2a1c20').tube([V(hx + dx * L * 0.97, fy - 0.04, HP.z + dz * L * 0.97), V(hx + dx * (L + 0.05), fy - 0.042, HP.z + dz * (L + 0.05)), V(hx + dx * (L + 0.08), fy - 0.065, HP.z + dz * (L + 0.08))], (t) => lerp(0.016, 0.003, t), 6, { rows: 4 }); }
    for (const low of [false, true]) g.set('leather', low ? '#8a5248' : '#7b4a42').surf(12, 5, (u, v) => { const a = lerp(-0.42, 0.42, u), L = v * (0.25 - 0.035 * Math.sin(u * Math.PI * 3) ** 2); return V(hx + Math.sin(a) * L, fy - 0.03 - (low ? 0.008 : 0) - 0.012 * v, HP.z + Math.cos(a) * L); }, { flip: low, us: 0.3, vs: 0.3 });
  }
  // ---- the head: mostly beak, and a sail of its own on top
  const hz = NECK.z + NECK.n * NECK.seg, hy = HB + NECK.y; g.bone(B.head).at(0, hy, hz, () => {
    shape(K, [[-0.17, 0.0, 0.01, 0.01, 0.01], [-0.12, 0.012, 0.09, 0.1, 0.09], [0.0, 0.035, 0.12, 0.122, 0.11], [0.15, 0.028, 0.108, 0.112, 0.09], [0.29, 0.012, 0.078, 0.09, 0.058], [0.40, 0.004, 0.058, 0.074, 0.03]], 22, 20, (a, t) => { const s = Math.sin(a), side = Math.abs(Math.cos(a)); g.set('fur', side > 0.55 && s > -0.1 && s < 0.62 && t > 0.3 ? DARK : s < 0.0 ? CREAM : mixHex(CLAY, RUST, smooth(0.2, 0.9, s))); });
    shape(K, [[0.27, 0.012, 0.074, 0.088, 0.03], [0.44, 0.006, 0.056, 0.07, 0.016], [0.74, -0.004, 0.036, 0.044, 0.008], [1.06, -0.016, 0.018, 0.022, 0.005], [1.32, -0.03, 0.003, 0.004, 0.002]], 18, 22, (a, t) => { const s = Math.sin(a); g.set('bone', mixHex(mixHex('#f2d694', '#f7efd8', smooth(0.35, -0.2, s)), t > 0.82 ? DARK : '#e58a4a', t > 0.82 ? smooth(0.82, 0.9, t) : 0.5 * smooth(0.55, 0.1, t))); });
    g.set('plain', '#3a2226'); for (const s of [1, -1]) g.at(s * 0.043, 0.036, 0.52, () => g.ball(0.008, 0.008, 0.05, 8), 0, -0.05);
    eyes(K, 0.112, 0.052, 0.088, 0.034, '#1a1012', RUST, '#ffb02e', { slit: true, sl: 0.28, out: 1.12, glow: 0.3 });
    // the crest
    const base = (u: number) => V(0, lerp(0.075, 0.075, u) + 0.05 * Math.sin(u * Math.PI), lerp(0.62, -0.13, u)), crest = (u: number, v: number) => { const b = base(u), h = 0.62 * Math.sin(Math.PI * clamp(u * 0.93 + 0.03) ** 1.25) ** 0.85; return V(0, b.y + h * v - 0.03 * (1 - v), b.z - (0.12 + 0.62 * u) * v ** 1.25 * h * 1.25); };
    for (const s of [1, -1]) g.surf(26, 14, (u, v) => { const p = crest(u, v); p.x = s * 0.03 * Math.sqrt(Math.max(0, 1 - v)) * Math.sin(Math.PI * clamp(u, 0.02, 0.98)) ** 0.5; return p; }, { flip: s < 0, us: 1.4, vs: 1.2, color: (u, v) => { const d = Math.hypot((u - 0.62) * 1.5, (v - 0.55) * 1); g.set('skin', v > 0.86 ? GOLD : v > 0.8 ? DARK : d < 0.10 ? DARK : d < 0.19 ? GOLD : d < 0.25 ? '#2f7c86' : mixHex('#f2503a', '#ff9d4a', clamp(u * 0.7 + v * 0.35)) ); if (v <= 0.8 && d > 0.25 && Math.sin(u * 30 - v * 5) > 0.86) g.set('skin', '#cf3a30'); } });
    for (const s of [1, -1]) for (let i = 0; i < 6; i++) quill(g, V(s * lerp(0.05, 0.105, i / 5), lerp(0.1, -0.05, i / 5), -0.1), V(s * 0.45, lerp(0.35, -0.35, i / 5), -1), V(s, 0.4, 0), 0.24, 0.03, i % 2 ? CREAM : CLAY, i % 2 ? '#fffaf0' : GOLD, 0.02, { rows: 5 });
  });
  g.bone(B.jaw).at(0, hy, hz, () => { shape(K, [[0.0, -0.075, 0.05, 0.015, 0.03], [0.1, -0.072, 0.074, 0.02, 0.046], [0.3, -0.05, 0.056, 0.016, 0.044], [0.65, -0.034, 0.032, 0.012, 0.026], [1.0, -0.034, 0.015, 0.01, 0.013], [1.24, -0.04, 0.003, 0.003, 0.003]], 16, 18, (_, t) => g.set('bone', t < 0.2 ? CREAM : mixHex('#f0d6a0', DARK, smooth(0.8, 0.92, t)))); g.set('skin', '#c4574a').at(0, -0.045, 0.34, () => g.ball(0.034, 0.012, 0.22, 10)); });
}

interface Limb { p: V3; from: V3; to: V3; t: number; x: number; z: number }
let MADE: Rig | null = null;
/** What it is being asked to do. All 0 to 1 unless it says otherwise. */
export interface Manner { /** 0 folded up on all fours, 1 airborne. */ open: number; /** Wings drawn in. */ tuck: number; /** How hard it beats them. */ eff: number; /** Standing on its tail to stop. */ flare: number; crouch: number; /** Nose up, and leaning over: radians. */ pitch: number; roll: number; /** Neck above the horizontal, curl along it, and the head. */ np: number; nc: number; hp: number; ny: number; jaw: number; /** Wings held out while standing. */ show: number }
/** An enormous flying reptile with fur, a crest, and eleven metres from tip to tip. Walks on its knuckles, vaults into the air. */
export class Ptero {
  rig: Rig; root: THREE.Group; sail = new Sail(); saddle = new THREE.Object3D(); crown = new THREE.Object3D(); goal: Manner = { open: 0, tuck: 0, eff: 0, flare: 0, crouch: 0, pitch: 0, roll: 0, np: 1.12, nc: 0.25, hp: -0.1, ny: 0, jaw: 0, show: 0 }; cur: Manner = { ...this.goal }; rate = 4; look: V3 | null = null;
  private t: number; phase = 0; private lookP = 0; private limbs: Limb[]; private wasAir = false; private skip = 0; cols: Col[] = []; onStep: (p: V3) => void = () => {}; onBeat: (eff: number) => void = () => {}; /** Wing tips, in the world, for whatever wants to trail from them. */ tips = [V(), V()];
  ground = (x: number, z: number) => G.terrain.h(x, z);
  constructor(public s = 1, seed = 1) {
    this.t = seed * 3.7; const R = (this.rig = new Rig(NAMES())), like = MADE, pen = R.geo; if (!like) MADE = R; R.finish(heroPlain(), true, like ?? undefined, () => draw(pen, R.id)); this.root = R.root; this.root.scale.setScalar(s); this.root.add(this.sail.mesh, this.sail.ink, this.saddle, this.crown); this.limbs = [[1, 0.52, 0.7], [-1, 0.52, 0.7], [1, 0.27, -0.6], [-1, 0.27, -0.6]].map(([q, x, z]) => ({ p: V(), from: V(), to: V(), t: -1, x: q * x, z }));
    this.cols = [{ t: 'c', x: 1e5, z: 1e5, y0: 0, y1: 0, r: 0.78 * s, noStand: true, noCam: true, tag: 'ptero' }, { t: 'c', x: 1e5, z: 1e5, y0: 0, y1: 0, r: 0.34 * s, noStand: true, noCam: true, tag: 'ptero' }];
  }
  /** Straight on to its feet, wherever it is. */
  settle(pos: V3, yaw: number) { Object.assign(this.cur, this.goal, { open: 0, flare: 0, eff: 0, tuck: 0, crouch: 0, pitch: 0, roll: 0, show: 0 }); Object.assign(this.goal, { open: 0, flare: 0, eff: 0, tuck: 0, crouch: 0, pitch: 0, roll: 0, show: 0 }); this.plant(pos, yaw); }
  private plant(pos: V3, yaw: number) { const c = Math.cos(yaw), s = Math.sin(yaw); for (const l of this.limbs) { const x = pos.x + (l.x * c + l.z * s) * this.s, z = pos.z + (l.z * c - l.x * s) * this.s; l.p.set(x, this.ground(x, z), z); l.t = -1; } }
  update(dt: number, pos: V3, yaw: number, vx: number, vz: number, /** Off the ground, whatever its wings are doing. */ aloft: boolean) {
    const { cur: m, goal: o, rig: R, s } = this; this.t += dt; const far = G.r?.camera ? G.r.camera.position.distanceToSquared(pos) : 0;
    for (const k of Object.keys(o) as (keyof Manner)[]) if (k !== 'ny') m[k] = damp(m[k], o[k], k === 'jaw' ? 12 : this.rate, dt); const w = m.open, ground = 1 - w; this.root.position.copy(pos); this.root.rotation.set(0, yaw, 0);
    // ---- wing beats
    const beat = lerp(0.42, 1.28, m.eff) * lerp(1, 1.35, m.flare); const was = this.phase; this.phase += dt * beat; if (w > 0.6 && Math.floor(was + 0.8) !== Math.floor(this.phase + 0.8) && m.eff > 0.2) this.onBeat(m.eff);
    const c = this.phase * TAU, A = lerp(0.045, 0.62, m.eff) * lerp(1, 0.75, m.tuck), up = Math.max(0, Math.cos(c)) * m.eff, down = Math.max(0, -Math.cos(c)) * m.eff, f1 = Math.sin(c) * A + lerp(0.13, 0.06, m.eff) - 0.05 * m.tuck + 0.25 * m.flare, f2 = Math.sin(c - 0.85) * A * 1.3 + lerp(0.1, 0.0, m.eff) - 0.1 * m.tuck + 0.12 * m.flare, tuck = clamp(m.tuck + up * 0.42);
    // ---- the body
    const crouch = m.crouch * ground, breathe = Math.sin(this.t * 1.5) * 0.012, hB = lerp(lerp(1.74, 1.12, crouch), 1.0, w) + breathe * ground - Math.sin(c - 0.2) * 0.13 * m.eff * w, pit = lerp(0.24 - crouch * 0.12, m.pitch + 0.95 * m.flare, w), QB = E(-pit, 0, m.roll * w), C = V(0, hB, 0), at = (v: V3) => v.applyQuaternion(QB).add(C);
    R.set('tor', at(V(0, 0, 0.3)), QB); const QP = QB.clone().multiply(E(0.08 * Math.sin(c) * m.eff * w + 0.1 * ground, 0, 0)); R.set('pel', at(V(0, 0, -0.5)), QP); R.set('tl', at(V(0, -0.02, -0.82)), QP.clone().multiply(E(-0.35 * ground + 0.15 * Math.sin(this.t * 1.1), 0.12 * Math.sin(this.t * 0.7), 0)));
    this.saddle.position.copy(at(V(0, 0.29, 0.02))); this.saddle.quaternion.copy(QB);
    // ---- neck and head
    const L = this.look; let ny = o.ny, hy = 0, hp = m.hp; if (L) { const dx = L.x - pos.x, dz = L.z - pos.z, a = clamp(wrapPi(Math.atan2(dx, dz) - yaw), -1.9, 1.9); ny = a * 0.8; hy = a * 0.2; hp = clamp(Math.atan2(L.y - pos.y - 3 * s, Math.hypot(dx, dz)), -1.1, 0.5); } m.ny = damp(m.ny, ny, 3, dt); this.lookP = damp(this.lookP, hy, 3, dt);
    const np = lerp(m.np, m.pitch * 0.7 + 0.18, w), nc = lerp(m.nc, -0.2, w), j = V(0, NECK.y, NECK.z).applyQuaternion(QB).add(C), dir = V(), q = new THREE.Quaternion(); let a = np, b = 0; for (let i = 0; i < NECK.n; i++) { const f = i / (NECK.n - 1); a = np + nc * (f - 0.5) * 2 + 0.03 * Math.sin(this.t * 0.8 + i * 0.7) * ground; b = m.ny * (i + 1) / NECK.n + 0.02 * Math.sin(this.t * 0.6 + i); q.copy(E(-a, b, 0)); R.set('n' + i, j, q); j.add(dir.set(0, 0, NECK.seg).applyQuaternion(q)); }
    const hq = E(-(lerp(hp, m.pitch * 0.45 - 0.04 + 0.3 * m.flare, w) + 0.02 * Math.sin(this.t * 0.9)), m.ny + this.lookP, m.roll * w * 0.25); R.set('head', j, hq); R.set('jaw', V(0, -0.05, 0.04).applyQuaternion(hq).add(j), hq.clone().multiply(E(m.jaw * 0.42, 0, 0))); this.crown.position.copy(V(0, 0.2, 0).applyQuaternion(hq).add(j)); this.crown.quaternion.copy(hq);
    // ---- feet: four of them stay where they were put until it is their turn
    const cs = Math.cos(yaw), sn = Math.sin(yaw), v = Math.hypot(vx, vz), local = (p: V3) => { const x = (p.x - pos.x) / s, z = (p.z - pos.z) / s; return V(x * cs - z * sn, (p.y - pos.y) / s, x * sn + z * cs); };
    if (aloft) this.wasAir = true; else { if (this.wasAir) { this.plant(pos, yaw); this.wasAir = false; } const T = clamp(0.44 - v * 0.05, 0.26, 0.44); for (const [i, l] of this.limbs.entries()) { const hx = pos.x + (l.x * cs + l.z * sn) * s + vx * 0.3, hz = pos.z + (l.z * cs - l.x * sn) * s + vz * 0.3; if (l.t < 0) { const e = Math.hypot(l.p.x - hx, l.p.z - hz), lim = 0.16 * s + v * 0.08; if (e > 2.4 * s) { l.p.set(hx, this.ground(hx, hz), hz); continue; } if (e > lim && this.limbs[i ^ 1].t < 0 && this.limbs[i ^ 2].t < 0) { l.t = 0; l.from.copy(l.p); } else continue; } l.t += dt / T; l.to.set(hx + vx * 0.12, this.ground(hx, hz), hz + vz * 0.12); const k = ease(clamp(l.t)); l.p.lerpVectors(l.from, l.to, k); l.p.y += Math.sin(Math.PI * clamp(l.t)) * 0.2 * s; if (l.t >= 1) { l.t = -1; l.p.copy(l.to); this.onStep(l.p); } } }
    // ---- legs
    const hips: V3[] = [], shins: V3[] = [], ankles: V3[] = []; for (const [i, sd] of [1, -1].entries()) {
      const S = i ? 'R' : 'L', H = at(V(HP.x * sd, HP.y, HP.z)), foot = aloft ? V(sd * 0.27, 0.06, -0.6) : local(this.limbs[2 + i].p).add(V(0, 0.06, 0)), knee = ik(H, foot, LEG[0], LEG[1], V(sd * 0.55, 0.1, 1)); const g0 = knee.clone().sub(H).normalize(), g1 = foot.clone().sub(knee).normalize(), fl = m.flare, a0 = V(sd * 0.2, lerp(-0.1, -0.85, fl), lerp(-0.97, 0.45, fl)).normalize().applyQuaternion(QB), a1 = V(sd * 0.12, lerp(-0.13, -0.95, fl) + 0.05 * Math.sin(c + 1) * m.eff, lerp(-0.98, 0.1, fl)).normalize().applyQuaternion(QB); const k = smooth(0.05, 0.75, w); g0.lerp(a0, k).normalize(); g1.lerp(a1, k).normalize();
      const kn = H.clone().addScaledVector(g0, LEG[0]), an = kn.clone().addScaledVector(g1, LEG[1]); R.set('t' + S, H, aim(g0, V(sd * 0.4, 0, 1).applyQuaternion(QB))); R.set('s' + S, kn, aim(g1, V(sd * 0.2, k * 0.6, 1).applyQuaternion(QB))); R.set('p' + S, an, E(lerp(this.limbs[2 + i].t >= 0 ? 0.45 : 0, 1.35 - fl * 1.2, k), sd * 0.3, 0).premultiply(k > 0.5 ? QB : new THREE.Quaternion())); hips.push(H); shins.push(kn); ankles.push(an);
    }
    // ---- wings
    const draws = far < 70 * 70 || ((this.skip = (this.skip + 1) % 3) === 0 && far < 170 * 170); for (const [i, sd] of [1, -1].entries()) {
      const S = i ? 'R' : 'L', Sh = at(V(SH.x * sd, SH.y, SH.z)), hand = aloft ? V(sd * 0.52, 0.09, 0.7) : local(this.limbs[i].p).add(V(0, 0.095, 0)), wr = hand.clone().addScaledVector(V(-0.03 * sd, 1, -0.02 + 0.16 * crouch).normalize(), ARM[2]), el = ik(Sh, wr, ARM[0], ARM[1], V(sd * 0.62, 0.35, -1)), gd: V3[] = [el.clone().sub(Sh), wr.clone().sub(el), hand.clone().sub(wr), ...FOLD.map((d) => V(d.x * sd, d.y, d.z))].map((d) => d.normalize());
      const P: V3[] = [Sh], D: V3[] = [], open = Math.max(w, m.show); for (let k = 0; k < 6; k++) {
        const e = OUT[k].clone().lerp(IN[k], k > 1 ? tuck : tuck * 0.7), ph = k < 2 ? f1 : k === 2 ? lerp(f1, f2, 0.5) : f2 + (k - 3) * (0.07 + 0.16 * down - 0.2 * up), fw = m.flare * 0.4 * (k > 0 ? 1 : 0); e.set(e.x * Math.cos(ph) * sd, e.y + e.x * Math.sin(ph), e.z + fw).applyQuaternion(QB); const st = [0, 0.06, 0.14, 0.24, 0.3, 0.36][k], kk = smooth(st, st + 0.62, open); D.push(gd[k].lerp(e, kk).normalize()); P.push(P[k].clone().addScaledVector(D[k], ARM[k]));
      }
      const back = V(0, 0, -1).applyQuaternion(QB), high = V(0, 1, 0).applyQuaternion(QB); for (const [k, n] of ['u', 'r', 'm', 'f', 'g', 'e'].entries()) R.set(n + S, P[k], aim(D[k], k < 2 ? high : back.clone().negate())); const hq2 = E(0, sd * 0.35, 0), fq = QB.clone().multiply(E(1.25, sd * 0.2, 0)); R.set('h' + S, P[3], hq2.slerp(fq, smooth(0.1, 0.5, w)));
      if (!draws) continue; const lag = 0.34 * down - 0.2 * up + 0.1 * m.flare, Rr: V3[] = [], belly: number[] = []; for (let k = 0; k <= 6; k++) {
        const deep = CHORD[k] * lerp(1, 0.7, tuck), fly = k === 0 ? shins[i].clone().lerp(ankles[i], 0.55) : P[k].clone().addScaledVector(back, deep).addScaledVector(high, deep * lag * (k / 6 + 0.25)).add(V(k === 1 ? 0.12 * sd : 0, 0, 0)), rest = k === 0 ? hips[i].clone().add(V(sd * 0.1, -0.1, 0.1)) : k === 1 ? P[1].clone().lerp(hips[i], 0.4).add(V(sd * 0.05, -0.14, 0)) : k === 2 ? P[2].clone().add(V(0, -0.02, -0.34)) : k === 3 ? P[3].clone().add(V(0, 0.2, -0.13)) : k < 6 ? P[k].clone().add(V(-0.14 * sd, -0.14, -0.13)) : P[6].clone();
        Rr.push(rest.lerp(fly, smooth(0.15, 0.9, open))); belly.push(deep * lerp(0.02, 0.085 + 0.16 * down - 0.07 * up + 0.05 * m.flare, open));
      } this.sail.draw(i as 0 | 1, P, Rr, belly, at(V(0.13 * sd, 0.12, 0.72)), this.t, w); this.tips[i].copy(P[6]).multiplyScalar(s).applyQuaternion(this.root.quaternion).add(pos);
    }
    const near = !aloft && G.player && pos.distanceToSquared(G.player.pos) < 400; for (const [k, z] of [0.05, 1.0].entries()) { const q2 = this.cols[k]; if (!near) { q2.x = q2.z = 1e5; continue; } q2.x = pos.x + sn * z * s; q2.z = pos.z + cs * z * s; q2.y0 = pos.y - 0.4; q2.y1 = pos.y + (k ? 3 : 2.1) * s; }
  }
}
