import * as THREE from 'three';
import { G } from '../../core/g';
import { clamp, smooth, TAU } from '../../core/math';
import { rng } from '../../core/rng';
import { Geo } from '../geo';
import { BRASS, DARK, GOLD, IVORY, V, WALNUT } from './kit';

/** Pairs of crossed slats, how long a slat is, and how far the two layers are from the middle. */
const N = 11, L = 3.05, W = 0.24;
type V3 = THREE.Vector3;
const X = V(), Y = V(), Z = V(), D = V(), P = V(), M = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion();
/** The arm a cuckoo comes out of its house on: eleven pairs of crossed slats, lying flat, which is how such things have always been made. Does not like being pulled. */
export class Arm {
  group = new THREE.Group(); private bars: THREE.InstancedMesh; private pins: THREE.InstancedMesh; private perch: THREE.Mesh; /** Seconds since it came apart, or -1. */ off = -1; private bits: { m: THREE.Matrix4; v: V3; w: V3; pin: boolean; i: number }[] = [];
  constructor(mat: THREE.Material) {
    const solid = (fn: (g: Geo) => void) => { const g = new Geo(); g.wob = 0; fn(g); return g.S.geometry(false); }, inst = (geo: THREE.BufferGeometry, n: number) => { const t = new Float32Array(n * 4); for (let i = 0; i < n; i++) t.set([1, 1, 1, 0], i * 4); geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(t, 4)); const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; G.r.show(m, { shadow: 'dynamic' }); this.group.add(m); return m; };
    this.bars = inst(solid((g) => { g.set('brass', BRASS).box(0.21, L + 0.18, 0.07, { mid: true, b: 0.02 }); g.set('wood', WALNUT); for (const s of [1, -1]) g.at(0, s * L * 0.25, 0, () => g.box(0.12, L * 0.40, 0.085, { mid: true, b: 0 })); }), N * 4);
    this.pins = inst(solid((g) => g.at(0, 0, 0, () => { g.set('brass', DARK).at(0, -W - 0.12, 0, () => g.cyl(0.075, 0.075, W * 2 + 0.24, 9, 0.02)); g.set('brass', GOLD); for (const s of [1, -1]) g.at(0, s * (W + 0.12), 0, () => g.ball(0.13, 0.07, 0.13, 9)); }, 0, 0, Math.PI / 2)), N * 3 + 2);
    this.perch = new THREE.Mesh(solid((g) => g.at(0, 0, 0, () => { g.set('wood', WALNUT).at(0, -1.15, 0, () => g.cyl(0.13, 0.13, 2.3, 12, 0.02)); g.set('ceramic', IVORY); for (const s of [1, -1]) g.at(0, s * 1.22, 0, () => g.ball(0.21, 0.21, 0.21, 12)); }, 0, 0, Math.PI / 2)), mat); G.r.show(this.perch, { shadow: 'dynamic' }); this.group.add(this.perch); this.group.visible = false;
  }
  /** Half as wide as it is just now. */ half = L / 2;
  /** Stretched from `a`, in the house, to `b`, under its feet. */
  set(a: V3, b: V3) {
    if (this.off >= 0) return; D.copy(b).sub(a); const d = Math.max(0.2, D.length()); D.divideScalar(d); const l = Math.min(d / N, L * 0.985), h = (this.half = 0.5 * Math.sqrt(L * L - l * l)); Y.set(D.z, 0, -D.x).normalize(); X.copy(D).cross(Y); let k = 0;
    // X up, D along it, Y across it
    const slat = (cx: number, up: number, side: number, lift: number) => { P.copy(a).addScaledVector(D, cx).addScaledVector(X, side + lift); const y = D.clone().multiplyScalar(l).addScaledVector(Y, up * 2 * h).normalize(); Z.copy(X); M.makeBasis(y.clone().cross(Z), y, Z).setPosition(P); this.bars.setMatrixAt(k++, M); };
    for (let i = 0; i < N; i++) for (const s of [1, -1]) { slat((i + 0.5) * l, 1, s * W, s * 0.04); slat((i + 0.5) * l, -1, s * W, s * -0.04); }
    k = 0; const pin = (cx: number, up: number) => { P.copy(a).addScaledVector(D, cx).addScaledVector(Y, up); M.makeBasis(X, Y, Z.copy(X).cross(Y)).setPosition(P); this.pins.setMatrixAt(k++, M); }; for (let i = 0; i <= N; i++) for (const s of [1, -1]) pin(i * l, s * h); for (let i = 0; i < N - 1; i++) pin((i + 0.5) * l, 0); while (k < N * 3 + 2) { this.pins.setMatrixAt(k++, M.makeScale(0, 0, 0)); }
    this.perch.position.copy(b).addScaledVector(X, W + 0.24); this.perch.quaternion.setFromRotationMatrix(M.makeBasis(Y, X, Z.copy(Y).cross(X))); this.bars.instanceMatrix.needsUpdate = this.pins.instanceMatrix.needsUpdate = true;
  }
  /** Once too often. */
  snap() {
    if (this.off >= 0) return; this.off = 0; const r = rng(11); this.bits = []; for (const [pin, q] of [[false, this.bars], [true, this.pins]] as const) for (let i = 0; i < q.count; i++) { const m = new THREE.Matrix4(); q.getMatrixAt(i, m); if (Math.abs(m.determinant()) < 0.01) continue; const a = r() * TAU; this.bits.push({ m, pin, i, v: V(Math.cos(a) * r.range(1.5, 6), r.range(3, 9), Math.sin(a) * r.range(1.5, 6)), w: V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(14) }); }
  }
  /** Whole again. */
  mend() { this.off = -1; this.bits = []; this.perch.visible = true; }
  update(dt: number, floor: number) {
    if (this.off < 0) return; this.off += dt; const k = 1 - smooth(1.7, 2.3, this.off); if (this.off > 2.4) { this.group.visible = false; return; }
    for (const b of this.bits) { b.m.decompose(P, Q, S); b.v.y -= 15 * dt; P.addScaledVector(b.v, dt); if (P.y < floor + 0.12 && b.v.y < 0) { P.y = floor + 0.12; b.v.y *= -0.38; b.v.x *= 0.7; b.v.z *= 0.7; b.w.multiplyScalar(0.55); } const a = b.w.length() * dt; if (a > 1e-5) Q.premultiply(new THREE.Quaternion().setFromAxisAngle(Z.copy(b.w).normalize(), a)); b.m.compose(P, Q, S.setScalar(1)); M.compose(P, Q, S.setScalar(clamp(k, 0.001, 1))); (b.pin ? this.pins : this.bars).setMatrixAt(b.i, M); }
    this.perch.position.y = Math.max(floor + 0.15, this.perch.position.y - 5 * dt); this.perch.scale.setScalar(clamp(k, 0.001, 1)); if (this.off <= dt * 1.01) this.perch.scale.setScalar(1); this.bars.instanceMatrix.needsUpdate = this.pins.instanceMatrix.needsUpdate = true;
  }
}
