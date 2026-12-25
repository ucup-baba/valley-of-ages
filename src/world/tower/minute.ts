import * as THREE from 'three';
import { G } from '../../core/g';
import { clamp, damp, lerp, smooth, TAU, turnTo } from '../../core/math';
import { rng } from '../../core/rng';
import { toonMaterial } from '../../render/materials';
import { Geo } from '../geo';
import { bar, BRASS, DARK, GOLD, INK, IVORY, leafOut, RED, V } from './kit';

type V3 = THREE.Vector3; const N = 14, UP = V(0, 1, 0);
/** One minute, about its own business: loose, on its way to somebody, or one of the flock. */
export interface Minute { p: V3; v: V3; yaw: number; tip: number; ph: number; s: number; st: 'loose' | 'come' | 'flock' | 'leave' | 'set'; t: number; from: V3; a: number; /** Startled, 0..1: the wings go faster. */ fright: number; /** Sat down, 0..1: they are folded. */ rest: number; done?: () => void; to?: V3 }
/** Sixty seconds, in a gold case, with wings. They startle easily, and once somebody has caught one it stays. */
export class Minutes {
  list: Minute[] = []; group = new THREE.Group(); private body!: THREE.InstancedMesh; private wing!: THREE.InstancedMesh; private r = rng(1111); private glint = 0; private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private E = new THREE.Euler(); private W = new THREE.Matrix4(); private S = V(); /** Somewhere the flock would rather be than in the way: round there, this far out. */ perch: { p: V3; r: number } | null = null;
  build() {
    if (this.body) return; const m = toonMaterial(), inst = (fn: (g: Geo) => void, n: number) => { const g = new Geo(); g.r = this.r; fn(g); const q = g.S.geometry(false), t = new Float32Array(n * 4); for (let i = 0; i < n; i++) t.set([1, 1, 1, 0], i * 4); q.setAttribute('aTint', new THREE.InstancedBufferAttribute(t, 4)); const o = new THREE.InstancedMesh(q, m, n); o.frustumCulled = false; o.count = 0; G.r.show(o, { shadow: 'dynamic' }); this.group.add(o); return o; };
    this.body = inst((g) => {
      const disc = (r: number, z: number, d: number, s = 20) => g.at(0, 0, z, () => g.at(0, -d / 2, 0, () => g.cyl(r, r, d, s, Math.min(d, r) * 0.25)), 0, Math.PI / 2); g.set('brass', GOLD); disc(0.125, 0, 0.055); g.set('brass', DARK).at(0, 0, 0.018, () => g.torus(0.118, 0.014, 22, 6), 0, Math.PI / 2); g.set('ceramic', IVORY); disc(0.104, 0.026, 0.012);
      g.set('ceramic', INK); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, r0 = i % 3 ? 0.082 : 0.07; bar(g, Math.sin(a) * r0, Math.cos(a) * r0, Math.sin(a) * 0.095, Math.cos(a) * 0.095, i % 3 ? 0.006 : 0.011, 0.074); } bar(g, 0, -0.012, 0.0, 0.074, 0.014, 0.084); g.set('ceramic', RED); bar(g, -0.008, -0.008, 0.045, 0.045, 0.012, 0.09); g.set('brass', BRASS).at(0, 0, 0.04, () => g.ball(0.013, 0.013, 0.01, 7));
      g.set('brass', DARK).at(0, 0.12, 0, () => g.cyl(0.022, 0.018, 0.035, 8, 0.004)); g.set('brass', GOLD).at(0, 0.182, 0, () => g.torus(0.032, 0.008, 12, 5), 0, Math.PI / 2);
    }, N);
    this.wing = inst((g) => { for (const [i, [l, w, a]] of ([[0.34, 0.062, 0.34], [0.32, 0.066, 0.06], [0.26, 0.062, -0.24], [0.19, 0.055, -0.56]] as const).entries()) g.at(0.02, 0.008 * i, 0, () => { g.set('cloth', ['#fffaea', '#fff2cf', '#ffe9b4', '#ffdf96'][i]); g.extrude(leafOut(l, w * 0.62), 0.012, 0.003); }, 0, 0, a - Math.PI / 2); g.set('brass', GOLD).at(0.02, 0, 0.004, () => g.ball(0.026, 0.026, 0.022, 7)); }, N * 2); G.r.scene.add(this.group);
  }
  /** As many as belong to whoever it is that has them, here and now. */
  hold(n: number, at: V3) { this.list = this.list.filter((q) => q.st !== 'flock' && q.st !== 'leave').slice(0, 1); for (let i = 0; i < Math.min(n, 11); i++) this.list.push(this.one(at.clone().add(V((this.r() - 0.5) * 1.4, 1.4 + this.r(), (this.r() - 0.5) * 1.4)), 'flock')); }
  private one(p: V3, st: Minute['st']): Minute { return { p: p.clone(), v: V(), yaw: this.r() * TAU, tip: 0, ph: this.r() * TAU, s: 1, st, t: 0, from: p.clone(), a: this.r() * TAU, fright: 0, rest: 0 }; }
  /** `n` of them for a film, which then says where each of them is. */
  cast(n: number, at: V3) { this.clear(); for (let i = 0; i < n; i++) this.list.push(this.one(at, 'set')); return this.list; }
  get flock() { return this.list.filter((q) => q.st === 'flock').length; }
  get loose() { return this.list.find((q) => q.st === 'loose') ?? null; }
  /** One gets out: `at` is where. */
  free(at: V3, s = 1.7) { const q = this.one(at, 'loose'); q.s = s; this.list.push(q); return q; }
  /** That one has been won: once round, and over to whoever won it. */
  come(q: Minute, done: () => void) { q.st = 'come'; q.t = 0; q.from.copy(q.p); q.done = done; }
  /** The whole flock is off, to `to`. */
  release(to: V3) { this.list.forEach((q, i) => { q.st = 'leave'; q.t = -i * 0.16; q.to = to; q.from.copy(q.p); }); }
  clear() { this.list.length = 0; if (this.body) this.body.count = this.wing.count = 0; }

  update(dt: number, P: { pos: V3; yaw: number }) {
    if (!this.body) return; const L = this.list, F = G.fx; let k = 0; this.glint -= dt; const spark = this.glint < 0; if (spark) this.glint = 0.09;
    for (let i = L.length - 1; i >= 0; i--) {
      const q = L[i]; q.t += dt; q.fright = damp(q.fright, 0, 1.2, dt); if (q.st === 'flock') { // round and round over the head of whoever they belong to, or further up, out of the way
        const far = this.perch, n = this.flock, a = G.time * (far ? 0.2 : 0.62) + (k / n) * TAU, l = far ? far.r : 0.62 + 0.085 * n + 0.1 * Math.sin(G.time * 0.8 + k * 2.4), T = this.S.copy(far?.p ?? P.pos); T.x += Math.sin(a) * l; T.z += Math.cos(a) * l; T.y += far ? 0.3 * Math.sin(G.time * 1.1 + k * 1.9) : /* lower, when it is them that people are talking about */ (G.talk?.active ? 1.98 : 2.55) + 0.17 * (k % 3) + 0.12 * Math.sin(G.time * 1.6 + k * 1.3); k++;
        const d = T.sub(q.p), l0 = d.length(); if (l0 > 24) q.p.add(d); else { q.v.addScaledVector(d, dt * 11); const vm = 9; if (q.v.length() > vm) q.v.setLength(vm); } q.v.multiplyScalar(Math.exp(-4.2 * dt)); q.p.addScaledVector(q.v, dt); q.s = damp(q.s, 1, 3, dt);
      } else if (q.st === 'come') { const T = 1.7, u = clamp(q.t / T), e = u * u * (3 - 2 * u), a = q.a + e * 7.5, r = (1 - e) * 2.4 * smooth(0, 0.25, u), o = q.p.clone(); q.p.lerpVectors(q.from, this.S.copy(P.pos).setY(P.pos.y + 1.35), e); q.p.x += Math.sin(a) * r; q.p.z += Math.cos(a) * r; q.p.y += Math.sin(u * Math.PI) * 1.5; q.v.copy(q.p).sub(o).divideScalar(Math.max(dt, 1e-3)); q.fright = 0.6; if (u >= 1) { q.st = 'flock'; q.t = 0; q.v.set(0, 2.5, 0); const f = q.done; q.done = undefined; f?.(); } }
      else if (q.st === 'leave') { if (q.t < 0) continue; const u = clamp(q.t / 2.6), e = u * u * (3 - 2 * u), a = q.a + u * 6, r = Math.sin(u * Math.PI) * 1.3, o = q.p.clone(); q.p.lerpVectors(q.from, q.to!, e); q.p.x += Math.sin(a) * r; q.p.z += Math.cos(a) * r; q.p.y += Math.sin(u * Math.PI) * 2.2; q.v.copy(q.p).sub(o).divideScalar(Math.max(dt, 1e-3)); q.s = lerp(1, 0.2, smooth(0.9, 1, u)); if (u >= 1) { L.splice(i, 1); continue; } }
      else if (q.st === 'set') { q.v.copy(q.p).sub(q.from).divideScalar(Math.max(dt, 1e-3)); if (q.v.length() > 60) q.v.set(0, 0, 0); q.from.copy(q.p); if (q.s < 0.02) continue; }
      if (spark && F && (q.st === 'loose' || q.st === 'come' || q.st === 'leave' || F.rand() < (q.rest > 0.5 ? 0.03 : 0.22))) F.add({ x: q.p.x + (F.rand() - 0.5) * 0.16 * q.s, y: q.p.y - 0.08 * q.s, z: q.p.z + (F.rand() - 0.5) * 0.16 * q.s, vy: -0.35 * Math.min(1, q.s), size: (0.07 + 0.09 * F.rand()) * Math.min(1, q.s), life: 0.7, kind: F.rand() < 0.5 ? 5 : 2, hex: '#ffe08a', a: 0.9, wind: 0.1, spin: 3 });
    }
    const n = Math.min(N, L.length); for (let i = 0; i < n; i++) {
      const q = L[i], v = Math.hypot(q.v.x, q.v.z), c = G.r.camera.position, want = v > 1.1 ? Math.atan2(q.v.x, q.v.z) : Math.atan2(c.x - q.p.x, c.z - q.p.z); /* shows its face when it has nothing better to do */ q.yaw = turnTo(q.yaw, want, 7 * dt); q.tip = damp(q.tip, clamp(v * 0.07, 0, 0.6), 6, dt); q.ph += dt * (17 + 22 * q.fright + clamp(q.v.y, -1, 3) * 3) * (1 - 0.72 * q.rest); const flap = Math.sin(q.ph), y = q.p.y + flap * -0.02 * (1 - q.rest);
      this.M.compose(this.S.set(q.p.x, y, q.p.z), this.Q.setFromEuler(this.E.set(q.tip, q.yaw, 0, 'YXZ')), V(q.s, q.s, q.s)); this.body.setMatrixAt(i, this.M); for (const s of [0, 1]) { this.W.makeRotationY(s ? Math.PI : 0); this.W.setPosition(s ? -0.1 : 0.1, 0.05, -0.02); this.W.multiply(new THREE.Matrix4().makeRotationZ(lerp(0.35 + flap * 0.95, 1.02 + flap * 0.07, q.rest))); this.wing.setMatrixAt(i * 2 + s, this.W.premultiply(this.M)); }
    }
    this.body.count = n; this.wing.count = n * 2; this.body.instanceMatrix.needsUpdate = this.wing.instanceMatrix.needsUpdate = true; void UP;
  }
}
