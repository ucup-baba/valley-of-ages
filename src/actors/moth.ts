import * as THREE from 'three';
import { G } from '../core/g';
import { clamp, damp, ease, lerp, TAU } from '../core/math';
import { heroPlain, type Skin } from '../render/hero';
import { Buf, Geo } from '../world/geo';
import { aim, ik, Rig, shape, Strand } from './rig';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type V3 = THREE.Vector3;
/** What a builder draws with. */
export interface Cut { g: Geo; B: Record<string, number>; S: (n: number) => number; hi: boolean }
export interface MothDef { id: string; lod: number; saddle: [string, number, number]; build: (K: Cut) => void }
const E = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const QX = V(1, 0, 0), QY = V(0, 1, 0), QZ = V(0, 0, 1), about = (a: V3, r: number) => new THREE.Quaternion().setFromAxisAngle(a, r);
/** How long one piece of a tail is, and how many there are. */
export const TAIL = { n: 6, seg: 0.86 };
/** Where the joints are, for the left side; metres, lying flat, nose along +z, wings out. */
export const JOINTS = { f: [[0.50, 0.34, 0.42], [2.90, 0.34, 1.35], [5.10, 0.34, 1.75]], h: [[0.46, 0.26, -0.30], [2.10, 0.26, -1.55], [2.95, 0.26, -3.20]], tail: [3.02, 0.26, -4.42], leg: [0.50, 0.10, -0.32] } as const;

/** Four wings, two long ribbons with a lantern on each, and very good posture. */
export class Moth {
  rig: Rig; root: THREE.Group; saddle = new THREE.Object3D(); head = new THREE.Object3D(); yaw = 0; clock: number; phase = 0; look: V3 | null = null; rate = 3; went = 0;
  /** What it would like to be doing. */
  goal = { /** Height of its middle above the ground. */ alt: 1, /** Head up: 0 lying in the air, 1.5 standing in it. */ pitch: 0, roll: 0, twist: 0, /** Wingbeats a second, and how wide. */ beat: 1, amp: 0.5, /** Wings held up, or down. */ dih: 0.1, /** Drawn back, like a dart. */ sweep: 0, /** Closed round itself, like a bud. */ wrap: 0, /** Bent at the joints. */ bend: 0, curl: 0.1, nod: 0, turn: 0, tilt: 0, lid: 0, ear: 0, /** Standing on its feet. */ land: 0, x: 0, z: 0 }; cur = { ...this.goal };
  /** Where its lanterns ought to be, and how much. */ lure: [V3, V3] = [V(), V()]; lureW: [number, number] = [0, 0]; private long: [number, number] = [1, 1]; tails: [Strand, Strand] = [new Strand(TAIL.n + 1, TAIL.seg, 0.03), new Strand(TAIL.n + 1, TAIL.seg, 0.03)]; tips: V3[] = [V(), V()]; lamps: [V3, V3] = [V(), V()];
  ground = (x: number, z: number) => { const h = G.terrain.h(x, z); return G.iceY != null && h < G.iceY ? G.iceY : h; };
  onBeat: (k: number) => void = () => {};
  private lo: THREE.SkinnedMesh; private skip = 0; private acc = 0; private lookY = 0; private lookP = 0; private lookW = 0; private wink = 2; private was = V(); private lag = V(); private down = false; private wind = V();
  constructor(public d: MothDef, public s = 1, seed = 1, skin?: Skin) {
    this.clock = seed * 3.1; const names: Record<string, [number, number, number]> = { thorax: [0, 0, 0], head: [0, 0.20, 1.02], lid: [0, 0.27, 1.33], ab0: [0, -0.04, -0.70], ab1: [0, -0.08, -1.50], ab2: [0, -0.10, -2.25], ab3: [0, -0.12, -2.95] };
    for (const [S, q] of [['L', 1], ['R', -1]] as const) { names['an' + S + 0] = [q * 0.22, 0.58, 1.24]; names['an' + S + 1] = [q * 0.86, 1.52, 1.95]; for (let i = 0; i < 3; i++) { const [a, b, c] = JOINTS.f[i], [e, f, g] = JOINTS.h[i]; names['f' + S + i] = [q * a, b, c]; names['h' + S + i] = [q * e, f, g]; names['g' + S + i] = [q * 0.30, -0.42, JOINTS.leg[i]]; names['k' + S + i] = [q * 0.30, -1.04, JOINTS.leg[i]]; } const [x, y, z] = JOINTS.tail; for (let i = 0; i <= TAIL.n; i++) names[(i < TAIL.n ? 't' + S + i : 'lamp' + S)] = [q * x, y - i * TAIL.seg, z]; }
    const r = (this.rig = new Rig(names)), like = skin?.like as Moth | undefined, pen = r.geo; pen.wob = 0; r.finish(skin?.mat ?? heroPlain(), skin?.ink ?? true, like?.rig, () => d.build({ g: pen, B: r.id, S: (n) => n, hi: true })); this.root = r.root;
    const low = like?.lo.geometry ?? shape(() => { const lg = new Geo(); lg.S = new Buf(false, true); lg.wob = 0; d.build({ g: lg, B: r.id, S: (n) => Math.max(4, Math.round(n * 0.45)), hi: false }); return lg.S.geometry(false); }); this.lo = new THREE.SkinnedMesh(low, skin?.mat ?? heroPlain()); this.lo.bind(r.mesh.skeleton, new THREE.Matrix4()); this.lo.frustumCulled = false; this.lo.boundingSphere = low.boundingSphere; this.lo.visible = false; r.root.add(this.lo); this.root.scale.setScalar(s); this.root.add(this.head, this.saddle);
  }
  set(_: string) {}
  place(pos: V3, yaw: number) { this.yaw = yaw; this.was.copy(pos); this.lag.set(0, 0, 0); for (const t of this.tails) (t as any).live = false; }
  update(dt: number, pos: V3, vx: number, vz: number, yaw: number) {
    const cam = G.r.camera.position, dist = Math.hypot(cam.x - pos.x, cam.z - pos.z) / this.d.lod, far = dist > 38; this.rig.mesh.visible = !far; this.rig.ink!.visible = !far; this.lo.visible = far && dist < 230; this.acc += dt; if (dist > 60 && ++this.skip % (dist > 110 ? 4 : 2)) { this.root.position.copy(pos); return; } dt = Math.min(this.acc, 0.1); this.acc = 0;
    const { s, rig, root, cur, goal } = this, k = 1 - Math.exp(-this.rate * dt), t = (this.clock += dt); for (const n in cur) (cur as any)[n] += ((goal as any)[n] - (cur as any)[n]) * k; this.yaw = yaw; if (this.was.distanceToSquared(pos) > 36) this.place(pos, yaw);
    this.phase = (this.phase + dt * cur.beat) % 1; const w = this.phase * TAU, A = cur.amp, stroke = Math.cos(w); if (stroke < 0 && !this.down) { this.down = true; if (A > 0.16) this.onBeat(A); } else if (stroke > 0) this.down = false;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), loc = (p: V3, o = V()) => { const x = p.x - pos.x, z = p.z - pos.z; return o.set((x * cy - z * sy) / s, (p.y - pos.y) / s, (x * sy + z * cy) / s); }, out = (p: V3, o = V()) => o.set(pos.x + (p.x * cy + p.z * sy) * s, pos.y + p.y * s, pos.z + (-p.x * sy + p.z * cy) * s);
    root.position.copy(pos); root.rotation.set(0, yaw, 0); root.updateMatrixWorld(); this.was.copy(pos); this.lag.set(damp(this.lag.x, vx * cy - vz * sy, 3, dt), 0, damp(this.lag.z, vx * sy + vz * cy, 3, dt));
    // ---- the middle of it: up on the downstroke, and leaning into where it is going
    const lean = clamp(this.lag.z * 0.045, -0.32, 0.5) * (1 - cur.land), qB = E(-(cur.pitch - lean) + 0.05 * Math.sin(w - 0.5) * A, cur.twist, cur.roll - clamp(this.lag.x * 0.05, -0.4, 0.4) * (1 - cur.land)), c0 = V(cur.x, cur.alt + (-Math.cos(w - 0.7) * 0.24 * A + 0.05 * Math.sin(t * 0.9)) * (1 - cur.land) + 0.02 * Math.sin(t * 1.5), cur.z), on = (p: readonly [number, number, number], q = 1, o = V()) => o.set(p[0] * q, p[1], p[2]).applyQuaternion(qB).add(c0); rig.set('thorax', c0, qB);
    // ---- the rest of the body, which arrives a little later
    { let p = on([0, -0.04, -0.70]), q = qB.clone(); const R = rig.rest; for (let i = 0; i < 4; i++) { q = q.clone().multiply(E(-cur.curl * (0.7 + 0.5 * i) - 0.10 * A * Math.sin(w - 0.9 - i * 0.6) + clamp(this.lag.z * 0.012, -0.1, 0.14) * i, 0.05 * Math.sin(t * 0.8 - i * 0.7) + clamp(this.lag.x * 0.02, -0.15, 0.15), 0)); rig.set('ab' + i, p, q); if (i < 3) p = p.clone().add(R[rig.id['ab' + (i + 1)]].clone().sub(R[rig.id['ab' + i]]).applyQuaternion(q)); } }
    // ---- head, eyes, feelers
    const np = on([0, 0.20, 1.02]), inv = qB.clone().invert(); if (this.look) { const q = loc(this.look).sub(np).applyQuaternion(inv), l = Math.hypot(q.x, q.z) || 1; this.lookY = damp(this.lookY, clamp(Math.atan2(q.x, Math.max(q.z, -q.y * 0.9)), -1.1, 1.1), 4, dt); this.lookP = damp(this.lookP, clamp(Math.atan2(-q.y, Math.max(q.z, 0.2)), -0.5, 1.75), 4, dt); this.lookW = damp(this.lookW, 1, 3.5, dt); void l; } else this.lookW = damp(this.lookW, 0, 3, dt);
    const qH = qB.clone().multiply(E(lerp(cur.pitch * 0.86, this.lookP, this.lookW) + cur.nod, lerp(cur.turn, this.lookY, this.lookW), cur.tilt + 0.03 * Math.sin(t * 0.7))), hd = (x: number, y: number, z: number) => V(x, y - 0.20, z - 1.02).applyQuaternion(qH).add(np); rig.set('head', np, qH); this.head.position.copy(np); this.head.quaternion.copy(qH); if ((this.wink -= dt) < -0.16) this.wink = 1.8 + 3 * Math.abs(Math.sin(t * 5.3)); const shut = Math.max(cur.lid, this.wink < 0 ? Math.sin((-this.wink / 0.16) * Math.PI) : 0); rig.set('lid', hd(0, 0.27, 1.33), qH.clone().multiply(E(lerp(-2.3, 0.02, clamp(shut, -0.2, 1)), 0, 0)));
    // ---- wings: the stroke runs outwards, so the tips are always the last to hear of it
    for (const [S, q] of [['L', 1], ['R', -1]] as const) {
      const beat = (lag: number) => Math.sin(w - lag), wr = cur.wrap * (q > 0 ? 1 : 0.93), // one over the other, like a coat
         R = rig.rest, id = rig.id, piece = (n: string, P: readonly (readonly [number, number, number])[], a: number[], sw: number, tw: number) => { let p = on(P[0], q), r = qB.clone().multiply(about(QZ, q * a[0])).multiply(about(QY, q * sw)).multiply(about(QX, tw)); rig.set(n + S + 0, p, r); for (let i = 1; i < 3; i++) { p = p.clone().add(R[id[n + S + i]].clone().sub(R[id[n + S + (i - 1)]]).applyQuaternion(r)); r = r.clone().multiply(about(QZ, q * a[i])).multiply(about(QY, q * sw * 0.18)); rig.set(n + S + i, p, r); } return { p, r }; };
      piece('f', JOINTS.f, [cur.dih + A * beat(0) - wr * 1.02, 0.34 * A * beat(0.8) - wr * 1.22 + cur.bend, 0.42 * A * beat(1.5) - wr * 1.24 + cur.bend], cur.sweep + wr * 0.10, 0.22 * A * Math.cos(w));
      const { p, r } = piece('h', JOINTS.h, [cur.dih * 0.8 + 0.85 * A * beat(0.35) - wr * 1.12, 0.32 * A * beat(1.1) - wr * 0.86 + cur.bend * 0.8, 0.40 * A * beat(1.8) - wr * 0.55 + cur.bend], cur.sweep * 0.45 - wr * 0.10, 0.18 * A * Math.cos(w - 0.35)); this.tips[q > 0 ? 0 : 1].copy(out(V(q * 2.1, 0.02, 0.5).applyQuaternion(rig.bones[id['f' + S + 2]].quaternion).add(rig.bones[id['f' + S + 2]].position)));
      // the ribbon, and the lantern on it
      const T = this.tails[q > 0 ? 0 : 1], [tx, ty, tz] = JOINTS.tail, a0 = V(q * tx, ty, tz).sub(R[id['h' + S + 2]]).applyQuaternion(r).add(p), aw = out(a0), dir = V(0, -0.35, -1).applyQuaternion(r); dir.set(dir.x * cy + dir.z * sy, dir.y, -dir.x * sy + dir.z * cy).normalize(); this.wind.set(vx * -0.2 + Math.sin(t * 0.8 + q) * 0.7, 0.2 * Math.sin(t * 1.3 + q), vz * -0.2 + Math.cos(t * 0.7) * 0.5); const i0 = q > 0 ? 0 : 1; T.step(dt, aw, dir, this.wind, 1.5, 4.2, (u, i) => { const y = this.ground(u.x, u.z) + (i === TAIL.n ? 0.55 : 0.10) * s; if (u.y < y) u.y = y; });
      const lw = ease(clamp(this.lureW[i0])), P = T.p, n = TAIL.n; this.long[i0] = Math.max(1, lerp(1, clamp(P[0].distanceTo(this.lure[i0]) / (n * TAIL.seg * s * 0.97), 1, 4), lw), this.long[i0] - 5 * dt); /* silk gives, if asked properly */ if (lw > 0.01 || this.long[i0] > 1.01) { const L = TAIL.seg * s * this.long[i0]; P[n].lerp(this.lure[i0], lw); for (let j = 0; j < 4; j++) { for (let i = n - 1; i > 0; i--) P[i].sub(P[i + 1]).setLength(L).add(P[i + 1]); for (let i = 1; i <= n; i++) P[i].sub(P[i - 1]).setLength(L).add(P[i - 1]); } }
      const front = V(0, 0, 1).applyQuaternion(qB); for (let i = 0; i < TAIL.n; i++) { const a = loc(T.p[i]), b = loc(T.p[i + 1]); const l = b.sub(a).length(); rig.set('t' + S + i, a, aim(b, front)).scale.y = Math.max(1, l / TAIL.seg); } const e = loc(T.p[TAIL.n]), h = e.clone().sub(loc(T.p[TAIL.n - 1])).normalize().add(V(0, -1.6, 0)); rig.set('lamp' + S, e, aim(h, front)); this.lamps[i0].copy(T.p[TAIL.n]).y -= 0.4 * s;
      // feelers and legs
      const f0 = hd(q * 0.22, 0.58, 1.24), fa = qH.clone().multiply(E(-0.10 * cur.ear + 0.05 * Math.sin(t * 1.7 + q) + 0.10 * A * beat(1), 0, q * (-0.10 * Math.sin(t * 1.1) + 0.45 * cur.lid))); rig.set('an' + S + 0, f0, fa); rig.set('an' + S + 1, V(q * 0.64, 0.94, 0.71).applyQuaternion(fa).add(f0), fa.clone().multiply(E(0.22 * Math.sin(t * 1.7 - 0.9 + q) - 0.3 * cur.ear + 0.2 * A * beat(1.8) + 0.5 * cur.lid, 0, q * -0.12 * Math.sin(t * 1.3))));
      for (let i = 0; i < 3; i++) { const j = on([0.30, -0.42, JOINTS.leg[i]], q), air = on(([[0.13 + 0.25 * cur.wrap, -1.02, 1.20 - 1.15 * cur.wrap], [0.52, -1.42, 0.50 - 0.6 * cur.wrap], [0.46, -1.34, -0.60]] as const)[i], q), g = V(q * [1.02, 1.22, 0.98][i] + cur.x, 0, [1.15, 0.20, -0.72][i] + cur.z); g.y = loc(V(0, this.ground(out(g).x, out(g).z), 0)).y; air.y += 0.05 * Math.sin(t * 2 + i + q); const e2 = air.lerp(g, cur.land), kn = ik(j, e2, 0.62, 0.92, V(q * 0.9, 0.9 * cur.land - 0.3, 0.2)); rig.set('g' + S + i, j, aim(kn.clone().sub(j), front)); rig.set('k' + S + i, kn, aim(e2.sub(kn), front)); }
    }
    { const [n, y, z] = this.d.saddle, b = rig.bones[rig.id[n]], o = rig.rest[rig.id[n]]; this.saddle.position.set(0, y - o.y, z - o.z).applyQuaternion(b.quaternion).add(b.position); this.saddle.quaternion.copy(b.quaternion); }
  }
}
