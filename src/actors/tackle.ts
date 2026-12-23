import * as THREE from 'three';
import { G } from '../core/g';
import { clamp, lerp, TAU } from '../core/math';
import { rng } from '../core/rng';
import { heroPlain, outline } from '../render/hero';
import { Buf, Geo } from '../world/geo';

type V3 = THREE.Vector3; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), T = V(), B1 = V(), B2 = V();
const pen = (seed = 5) => { const g = new Geo(); g.S = new Buf(false, false); g.r = rng(seed); g.wob = 0; return g; };
/** A shape of its own, painted and inked like the people. */
export const solid = (draw: (g: Geo) => void, seed = 5) => { const g = pen(seed); draw(g); const m = new THREE.Mesh(g.S.geometry(false), heroPlain()), o = new THREE.Group(); o.add(m, outline(m)); return o; };

/** A length of something round that is laid out afresh every frame along a row of points: a rod that bends, a line that hangs. */
export class Cord {
  group = new THREE.Group(); pts: V3[]; private g: THREE.BufferGeometry; private p: Float32Array; private n: Int8Array;
  constructor(public rows: number, public sides: number, paint: (g: Geo, v: number) => void, ink = true) {
    const g = pen(); g.surf(sides, rows, (u, v) => V(Math.cos(u * TAU) * 0.01, v, Math.sin(u * TAU) * 0.01), { close: true, us: 0.1, vs: 2, color: (_, v) => paint(g, v) }); this.g = g.S.geometry(false);
    const a = this.g.getAttribute('position') as THREE.BufferAttribute, b = this.g.getAttribute('normal') as THREE.BufferAttribute; a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); this.p = a.array as Float32Array; this.n = b.array as Int8Array;
    const m = new THREE.Mesh(this.g, heroPlain()); m.frustumCulled = false; this.group.add(m); if (ink) { const o = outline(m); o.frustumCulled = false; this.group.add(o); } this.pts = Array.from({ length: rows + 1 }, () => V());
  }
  /** Puts the skin around `pts`. */
  draw(rad: (v: number, i: number) => number) {
    const { pts, p, n, rows, sides } = this, W = sides + 1; for (let j = 0; j <= rows; j++) {
      T.subVectors(pts[Math.min(rows, j + 1)], pts[Math.max(0, j - 1)]); if (T.lengthSq() < 1e-12) T.set(0, 1, 0); else T.normalize(); if (!j) B1.set(0, 1, 0).cross(T).lengthSq() < 0.02 ? B1.set(1, 0, 0) : B1.normalize(); B1.addScaledVector(T, -B1.dot(T)); if (B1.lengthSq() < 1e-6) B1.set(T.y, -T.x, 0); B1.normalize(); B2.crossVectors(B1, T);
      const r = rad(j / rows, j), c = pts[j]; for (let i = 0; i < W; i++) { const a = (i / sides) * TAU, x = Math.cos(a), y = Math.sin(a), nx = B1.x * x + B2.x * y, ny = B1.y * x + B2.y * y, nz = B1.z * x + B2.z * y, k = j * W + i; p[k * 3] = c.x + nx * r; p[k * 3 + 1] = c.y + ny * r; p[k * 3 + 2] = c.z + nz * r; n[k * 4] = nx * 127; n[k * 4 + 1] = ny * 127; n[k * 4 + 2] = nz * 127; }
    } (this.g.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true; (this.g.getAttribute('normal') as THREE.BufferAttribute).needsUpdate = true;
  }
}

/** What slides out of the end of the umbrella: brass, in five lengths, each a little thinner than the last. */
export class Whip {
  cord = new Cord(30, 7, (g, v) => { const k = v * 5, f = k % 1; if (f < 0.09 || v > 0.985) g.set('brass', '#fff0b8'); else if (f < 0.16) g.set('plain', '#7c2a22'); else g.set('brass', k | 1 ? '#e8b64e' : '#d9a03c'); }); tip = V(); /** 0 pushed in, 1 all the way out. */ out = 0; readonly length = 1.75;
  get group() { return this.cord.group; }
  /** `at` is the end of the umbrella, `dir` the way it points, `pull` the way the line pulls and `load` how hard. */
  update(at: V3, dir: V3, pull: V3, load: number, sway = 0) {
    const c = this.cord, n = c.rows, L = this.length * this.out, d = V(), a = clamp(Math.acos(clamp(dir.dot(pull), -1, 1)) / 2.4), side = V(dir.z, 0, -dir.x).normalize(); c.group.visible = this.out > 0.01; c.pts[0].copy(at);
    for (let i = 1; i <= n; i++) { const v = i / n, k = clamp(load) * v ** 1.45 * lerp(1, 0.72, a); d.copy(dir).lerp(pull, k * 0.92).addScaledVector(side, sway * v * v * 0.35); if (d.lengthSq() < 1e-4) d.copy(dir); d.normalize(); c.pts[i].copy(c.pts[i - 1]).addScaledVector(d, L / n); }
    this.tip.copy(c.pts[n]); const far = G.r.camera.position.distanceTo(at); c.draw((v) => { const k = Math.min(4.999, v * 5), f = k % 1; return Math.max(0.0125 - 0.0018 * (k | 0) + (f < 0.09 ? 0.0024 : 0), far * 0.0007); });
  }
}
/** Silk, twelve pounds: hangs when there is nothing to hold, and hums when there is. */
export class Twine {
  cord = new Cord(22, 4, (g) => g.set('linen', '#fff6de', 0, { emit: 0.42 }), false); get group() { return this.cord.group; }
  /** `sag` is how far it hangs, in metres; it does not go under `floor`. */
  update(a: V3, b: V3, sag: number, hum: number, floor = -99) {
    const c = this.cord, n = c.rows, t = G.time, cam = G.r.camera.position as V3; for (let i = 0; i <= n; i++) { const k = i / n, q = 4 * k * (1 - k), p = c.pts[i].lerpVectors(a, b, k); p.y -= sag * q; if (hum) p.y += hum * 0.03 * q * Math.sin(t * 74 + k * 9); if (k < 0.995 && p.y < floor) p.y = Math.min(floor, Math.max(p.y, floor)); }
    c.draw((_, i) => Math.max(0.0017, cam.distanceTo(c.pts[i]) * 0.00072));
  }
}
/** Cork and paint. Its origin is where the water comes up to. */
export const makeFloat = () => solid((g) => {
  g.set('plain', '#f8f1df').lathe([[0, -0.062], [0.022, -0.056], [0.041, -0.036], [0.050, -0.008], [0.0505, 0.004]], 18); g.set('plain', '#e23c2a').lathe([[0.0505, 0.004], [0.048, 0.022], [0.037, 0.043], [0.018, 0.056], [0.0075, 0.060]], 18); g.set('plain', '#1f3a52').lathe([[0.0512, 0.000], [0.0522, 0.004], [0.0512, 0.008]], 18);
  g.set('wood', '#d9a45a').at(0, -0.16, 0, () => g.cyl(0.005, 0.0065, 0.10, 7)); g.set('plain', '#fff4cf').at(0, 0.055, 0, () => g.cyl(0.0068, 0.0055, 0.075, 7)); g.set('plain', '#ff8a2a', 0, { emit: 0.35 }).at(0, 0.128, 0, () => g.ball(0.0125, 0.0145, 0.0125, 10));
});
/** A small brass reel that clips to the umbrella's shaft, and the handle that turns it. */
export class Reel {
  group = new THREE.Group(); private crank: THREE.Group; /** Where the left hand holds it. */ grip = new THREE.Object3D(); private a = 0;
  constructor() {
    const body = solid((g) => { g.set('brass', '#e6b553').at(0, 0.165, 0, () => g.cyl(0.0125, 0.0125, 0.05, 10)); g.set('iron', '#5f6f7a').rod(V(0, 0.19, 0.008), V(0, 0.19, 0.034), 0.006, 0.006, 7); g.at(-0.021, 0.19, 0.058, () => { g.set('brass', '#e6b553').lathe([[0, 0], [0.034, 0], [0.036, 0.004], [0.034, 0.008], [0.021, 0.0085]], 18); g.set('linen', '#fff2d0').lathe([[0.021, 0.0085], [0.0235, 0.012], [0.0235, 0.030], [0.021, 0.0335]], 18); g.set('brass', '#e6b553').lathe([[0.021, 0.0335], [0.034, 0.034], [0.036, 0.038], [0.034, 0.042], [0, 0.0425]], 18); }, 0, 0, -Math.PI / 2); });
    this.crank = solid((g) => { g.set('iron', '#6d7f8a').rod(V(0, 0, 0), V(0.010, 0, 0), 0.007, 0.007, 8); g.set('brass', '#f0c765').rod(V(0.010, 0, 0), V(0.012, 0.046, 0), 0.005, 0.0045, 7); g.set('wood', '#8a3a2a').at(0.012, 0.046, 0, () => g.lathe([[0, 0], [0.007, 0.001], [0.0095, 0.010], [0.0105, 0.022], [0.007, 0.031], [0, 0.032]], 10), 0, 0, -Math.PI / 2); }); this.crank.position.set(0.0215, 0.19, 0.058); this.grip.position.set(0.032, 0.046, 0); this.crank.add(this.grip); this.group.add(body, this.crank);
  }
  turn(d: number) { this.a += d; this.crank.rotation.x = this.a; }
}

/** What turns up when no fish does. Each hangs from its own top. */
export const THINGS: Record<string, () => THREE.Group> = {
  tooth: () => solid((g) => { g.set('bone', '#f3e6c4').at(0, -0.02, 0, () => g.surf(12, 14, (u, v) => { const a = u * TAU, r = 0.036 * (1 - v) ** 0.72 * (1 + 0.12 * Math.cos(a * 2)); return V(Math.cos(a) * r * 0.72 + 0.05 * v * v, -v * 0.17, Math.sin(a) * r); }, { close: true, flip: true, ao: (_, v) => lerp(0.75, 1, v) })); g.set('bone', '#b08a60').at(0, -0.026, 0, () => g.lathe([[0.030, 0], [0.036, 0.008], [0.028, 0.022], [0.010, 0.030], [0, 0.031]], 14, { flute: (a) => 1 + 0.1 * Math.sin(a * 5) })); }),
  mitten: () => solid((g) => { const w = '#4f86c6'; g.set('linen', '#f3ead6').at(0, -0.052, 0, () => g.lathe([[0.041, 0], [0.047, 0.006], [0.047, 0.044], [0.042, 0.050], [0.034, 0.046]], 16, { flute: (a) => 1 + 0.045 * Math.cos(a * 14) })); g.set('linen', w).surf(18, 14, (u, v) => { const a = u * TAU, k = Math.sin(clamp(0.18 + v * 0.82) * Math.PI) ** 0.55, r = 0.052 * (v < 0.55 ? 1 : k); return V(Math.cos(a) * r * (1 + 0.012 * Math.cos(v * 60)), -0.05 - v * 0.155, Math.sin(a) * r * 0.55); }, { close: true, flip: true, color: (_, v) => g.set('linen', v > 0.3 && v < 0.42 ? '#f3ead6' : v > 0.46 && v < 0.5 ? '#e2574a' : w) }); g.set('linen', w).tube([V(0.036, -0.105, 0), V(0.068, -0.118, 0), V(0.082, -0.148, 0)], (t) => lerp(0.024, 0.017, t), 10, { rows: 8 }); }),
  boot: () => solid((g) => {
    g.set('leather', '#7a4a30').surf(18, 12, (u, v) => { const a = u * TAU; return V(Math.cos(a) * lerp(0.050, 0.044, v), -0.01 - v * 0.17, Math.sin(a) * lerp(0.058, 0.052, v)); }, { close: true, flip: true }); g.set('leather', '#5a3323').at(0, -0.022, 0, () => g.lathe([[0.049, 0], [0.057, 0.004], [0.057, 0.020], [0.048, 0.024]], 18, { flute: (a) => 1 + 0.06 * Math.abs(Math.sin(a)) })); g.set('plain', '#241812').at(0, -0.006, 0, () => g.cyl(0.047, 0.047, 0.002, 16));
    g.set('leather', '#7a4a30').tube([V(0, -0.165, -0.012), V(0, -0.205, 0.022), V(0, -0.222, 0.082), V(0, -0.226, 0.128)], (t) => lerp(0.055, 0.040, t), 14, { rows: 14, cap: true }); g.set('leather', '#3a241a').at(0, -0.268, 0.045, () => g.box(0.078, 0.018, 0.205, { b: 0.008, mid: true })); g.at(0, -0.284, -0.028, () => g.box(0.074, 0.026, 0.058, { b: 0.006, mid: true })); for (let i = 0; i < 4; i++) g.set('linen', '#e9d8a8').rod(V(-0.022, -0.100 - i * 0.026, 0.050 + i * 0.007), V(0.022, -0.094 - i * 0.026, 0.050 + i * 0.007), 0.0034, 0.0034, 5); g.set('plant', '#5f9a4a').tube([V(0.05, -0.06, 0.02), V(0.066, -0.13, 0.03), V(0.05, -0.2, 0.05), V(0.06, -0.26, 0.05)], (t) => 0.007 * (1 - t * 0.7), 5, { rows: 12, flat: 0.4 });
  }),
  duck: () => solid((g) => { const y = '#ffcf33'; g.set('plain', y).at(0, -0.135, 0, () => g.ball(0.068, 0.052, 0.086, 18)); g.at(0, -0.062, 0.036, () => g.ball(0.046, 0.046, 0.046, 16)); g.tube([V(0, -0.125, -0.066), V(0, -0.095, -0.098), V(0, -0.072, -0.108)], (t) => 0.030 * (1 - t * 0.85), 10, { rows: 8 }); g.set('plain', '#ff8a2a').at(0, -0.069, 0.082, () => g.ball(0.024, 0.0085, 0.022, 10)); for (const s of [-1, 1]) { g.set('plain', '#ffffff').at(s * 0.024, -0.050, 0.070, () => g.ball(0.012, 0.014, 0.008, 10)); g.set('plain', '#1a2028').at(s * 0.025, -0.050, 0.0765, () => g.ball(0.007, 0.009, 0.005, 9)); g.set('plain', '#f0b81e').at(s * 0.062, -0.128, -0.012, () => g.ball(0.014, 0.030, 0.046, 12), 0, 0.15); } g.set('plain', '#20507a').at(0, -0.020, 0.030, () => g.lathe([[0.038, 0], [0.036, 0.010], [0.027, 0.012], [0.026, 0.026], [0.032, 0.036], [0.018, 0.042], [0, 0.043]], 16)); g.set('brass', '#e6b553').at(0, 0.006, 0.058, () => g.ball(0.007, 0.007, 0.003, 9)); }),
  bottle: () => solid((g) => { g.set('glass', '#5fb08a').at(0, -0.255, 0, () => g.lathe([[0, 0.004], [0.036, 0], [0.041, 0.008], [0.041, 0.125], [0.034, 0.150], [0.0165, 0.172], [0.0145, 0.215], [0.019, 0.218], [0.019, 0.228], [0.013, 0.230]], 18)); g.set('wood', '#d2a873').at(0, -0.026, 0, () => g.cyl(0.013, 0.0145, 0.026, 10)); g.set('linen', '#fff6dc', 0, { emit: 0.2 }).at(0.0, -0.225, 0.0355, () => g.surf(8, 6, (u, v) => { const a = (u - 0.5) * 1.5; return V(Math.sin(a) * 0.0435, v * 0.075, Math.cos(a) * 0.0435 - 0.0355); }, { us: 0.1, vs: 0.1 })); g.set('plain', '#3f5a86'); for (let i = 0; i < 4; i++) g.at(0, -0.166 - i * 0.014, 0.0442, () => g.box(0.040 - (i === 3 ? 0.018 : 0), 0.0028, 0.001, { mid: true })); g.set('plant', '#5f9a4a').at(0, -0.215, 0, () => g.torus(0.0428, 0.0045, 18, 5), 0, 0.2, 0.15); }),
  button: () => solid((g) => { g.set('brass', '#efc058').at(0, -0.062, 0, () => { g.lathe([[0, 0.008], [0.030, 0.007], [0.044, 0.012], [0.054, 0.012], [0.058, 0.005], [0.056, -0.004], [0.048, -0.008], [0, -0.008]].reverse() as [number, number][], 26); g.set('brass', '#b8862c'); for (let i = 0; i < 4; i++) { const a = i * (TAU / 4) + TAU / 8; g.at(Math.cos(a) * 0.015, 0.0085, Math.sin(a) * 0.015, () => g.cyl(0.0062, 0.0062, 0.0022, 9)); } }, 0, Math.PI / 2); g.set('linen', '#b9382c').tube([V(0, -0.046, 0.006), V(0.012, -0.02, 0.01), V(0, 0, 0)], 0.0028, 5, { rows: 8 }); }),
};
/** How much of a jelly, a crab or a shell: which small picture stands for it on the bar. */
export const figure = (body: string) => (body === 'thing' ? 'thing' : body === 'lamp' || body === 'rust' ? 'jelly' : body === 'crawler' || body === 'horseshoe' ? 'crab' : body === 'ammonite' ? 'shell' : ['gar', 'pike', 'ribbon', 'plesiosaur'].includes(body) ? 'long' : ['tang', 'butterfly', 'perch', 'clown'].includes(body) ? 'round' : 'fish');

