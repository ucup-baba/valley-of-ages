import * as THREE from 'three';
import { G } from '../core/g';
import { clamp, damp, dampAngle, ease, lerp, mixHex, smooth, TAU, wrapPi } from '../core/math';
import { heroPlain, type Skin } from '../render/hero';
import type { Geo } from '../world/geo';
import { Rig, aim, ik } from './rig';
import { chain, hull, quill, type Kit } from './quad';
import { eyes, shape } from './beasts';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type V3 = THREE.Vector3;
const E = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
export type Carry = 'stand' | 'graze' | 'alert' | 'run' | 'threat';

/** Measurements of something that walks on two legs with its knees hidden and its heels in the air. Rest pose: legs straight down, arms down, wings straight out. */
export interface StriderDef {
  id: string; /** Height of the middle of the trunk in the rest pose, and how much of it is left when standing. */ hip: number; up: number; len: number; /** Half width between the legs, drop from the trunk to the joint. */ w: number; drop: number; /** Thigh, shank, instep, height of the toe joint. */ l: [number, number, number, number];
  neck: { n: number; seg: number; y: number; z: number }; tail: { n: number; seg: number; y: number; z: number; a: number; c: number }; jaw: [number, number]; crest?: [number, number];
  /** Has eyelids, on a bone of their own called `lid`. */ lids?: boolean;
  arm?: { x: number; y: number; z: number; l: [number, number] }; wing?: { x: number; y: number; z: number; l: [number, number] };
  /** Pitch of the trunk, chest up. */ lean: number; /** Neck pitch at the base, curl along it, pitch of the head. */ pose: Record<Carry, [number, number, number]>; /** Where somebody can sit: the bone, height, place along the back. */ saddle?: [string, number, number]; /** How much further away it is still worth drawing carefully. */ lod?: number; build: (K: Kit, H: number) => void;
}
interface Foot { p: V3; from: V3; to: V3; down: boolean; t: number; pitch: number; q: number }
const X = V(), Y = V(), Z = V(), MT = new THREE.Matrix4();
const along = (dir: V3, right: V3) => { Z.copy(dir).normalize(); Y.crossVectors(Z, right); if (Y.lengthSq() < 1e-6) Y.set(0, 1, 0); Y.normalize(); X.crossVectors(Y, Z); return new THREE.Quaternion().setFromRotationMatrix(MT.makeBasis(X, Y, Z)); };
/** Turns x towards `a` and -z towards `c`. */
const wingQ = (a: V3, c: V3) => { X.copy(a).normalize(); Z.copy(c).negate(); Z.addScaledVector(X, -X.dot(Z)).normalize(); Y.crossVectors(Z, X); return new THREE.Quaternion().setFromRotationMatrix(MT.makeBasis(X, Y, Z)); };

/** Raptors, geese and anybody else with two feet and a grudge. */
export class Strider {
  rig: Rig; root: THREE.Group; feet: Foot[]; phase = 0; v = 0; yaw = 0; clock: number; head = new THREE.Object3D(); mouth = new THREE.Object3D(); saddle = new THREE.Object3D();
  /** What it would like to be doing. `legs`: 0 under the body, 1 tucked up, 2 thrown forwards. */
  goal = { np: 0, nc: 0, hp: 0, ny: 0, crouch: 0, pitch: 0, roll: 0, twist: 0, jaw: 0, wing: 0, wlift: 0, arm: 0, tail: 0, tside: 0, crest: 0, legs: 0, tall: 0, /** Eyes shut. */ lid: 0 }; cur = { ...this.goal }; /** Metres each foot is held up, and forward, whatever the walk is doing. */ raise: [number, number, number, number] = [0, 0, 0, 0]; private wink = 3;
  /** Off the ground: the feet go with the body. */ air = false; /** Wing beats: how wide and how fast. */ flap = 0; beat = 3.2; look: V3 | null = null; rate = 9; onStep: (i: number, v: number, p: V3) => void = () => {};
  ground = (x: number, z: number) => { const h = G.terrain.h(x, z); return G.iceY != null && h < G.iceY ? G.iceY : h; };
  private gh = 0; private lim = 0; private lastYaw = 0; private turn = 0; private lookY = 0; private lookP = 0; private lookW = 0; private fl = 0; private airK = 0;
  constructor(public d: StriderDef, public s = 1, seed = 1, skin?: Skin) {
    this.clock = seed * 4.73; const H = d.hip, N: Record<string, [number, number, number]> = { hip: [0, H, -d.len / 2], mid: [0, H, 0], sh: [0, H, d.len / 2] }, ny = H + d.neck.y, nz = d.len / 2 + d.neck.z, hz = nz + d.neck.n * d.neck.seg;
    for (let i = 0; i < d.neck.n; i++) N['n' + i] = [0, ny, nz + i * d.neck.seg]; N.head = [0, ny, hz]; N.jaw = [0, ny + d.jaw[0], hz + d.jaw[1]]; if (d.crest) N.crest = [0, ny + d.crest[0], hz + d.crest[1]]; if (d.lids) N.lid = [0, ny, hz]; for (let i = 0; i < d.tail.n; i++) N['t' + i] = [0, H + d.tail.y, -d.len / 2 - d.tail.z - i * d.tail.seg];
    const [a, b, c, k] = d.l; for (const [S, sd] of [['L', 1], ['R', -1]] as const) {
      N['a' + S] = [sd * d.w, a + b + c + k, 0]; N['b' + S] = [sd * d.w, b + c + k, 0]; N['c' + S] = [sd * d.w, c + k, 0]; N['d' + S] = [sd * d.w, k, 0];
      if (d.arm) { N['u' + S] = [sd * d.arm.x, H + d.arm.y, d.len / 2 + d.arm.z]; N['f' + S] = [sd * d.arm.x, H + d.arm.y - d.arm.l[0], d.len / 2 + d.arm.z]; } if (d.wing) { N['w' + S] = [sd * d.wing.x, H + d.wing.y, d.wing.z]; N['x' + S] = [sd * (d.wing.x + d.wing.l[0]), H + d.wing.y, d.wing.z]; }
    }
    const f = (): Foot => ({ p: V(), from: V(), to: V(), down: true, t: 1, pitch: 0, q: 0 }); this.feet = [f(), f()]; const r = (this.rig = new Rig(N)); const pen = r.geo; pen.wob = 0; r.finish(skin?.mat ?? heroPlain(), skin?.ink ?? true, skin?.like?.rig, () => d.build({ g: pen, B: r.id, d: d as any, S: (n) => n, hi: true }, H)); this.root = r.root; this.root.scale.setScalar(s); this.root.add(this.head, this.mouth, this.saddle); this.set('stand', true);
  }
  set(p: Carry, now = false) { const [a, b, c] = this.d.pose[p]; this.goal.np = a; this.goal.nc = b; this.goal.hp = c; if (now) Object.assign(this.cur, this.goal); }
  private rest(i: number, pos: V3, yaw: number, o: V3) { const c = Math.cos(yaw), s = Math.sin(yaw), x = (i ? -1 : 1) * this.d.w * 1.05 * this.s, z = 0.02 * this.s; o.set(pos.x + c * x + s * z, 0, pos.z - s * x + c * z); o.y = this.ground(o.x, o.z); return o; }
  place(pos: V3, yaw: number) { this.yaw = this.lastYaw = yaw; this.feet.forEach((f, i) => { this.rest(i, pos, yaw, f.p); f.down = true; f.t = 1; f.pitch = 0; }); this.gh = 0; }
  update(dt: number, pos: V3, vx: number, vz: number, yaw: number) {
    const cam = G.r.camera.position, far = Math.hypot(cam.x - pos.x, cam.z - pos.z) > 46 * (this.d.lod ?? 1); this.rig.ink.visible = !far;
    const { d, s, rig, root, cur, goal } = this, k = 1 - Math.exp(-this.rate * dt); this.clock += dt; const t = this.clock; for (const n in cur) (cur as any)[n] += ((goal as any)[n] - (cur as any)[n]) * k; this.airK = damp(this.airK, this.air ? 1 : 0, this.air ? 30 : 18, dt);
    const [A, B, C, K0] = d.l, leg = A + B + C + K0, hh = d.hip * d.up * s; if (this.feet[0].p.distanceToSquared(pos) > (leg * s * 4 + 4) ** 2) this.place(pos, yaw); this.yaw = yaw; const yr = clamp(wrapPi(yaw - this.lastYaw) / Math.max(dt, 1e-3), -6, 6); this.lastYaw = yaw; this.turn = damp(this.turn, clamp(yr * 0.16, -0.45, 0.45), 7, dt);
    // ---- feet: planted until they lift, and set down where the body is going to be
    const v = (this.v = this.air ? 0 : Math.hypot(vx, vz)), Fr = (v * v) / (9.8 * hh), moving = v > 0.06, stride = Math.max(0.6, 2.35 * Math.max(Fr, 0.004) ** 0.32) * hh, duty = clamp(0.6 - 0.2 * Math.log10(Math.max(Fr, 1e-3) / 0.12), 0.3, 0.76), T = moving ? stride / v : 1; if (moving) this.phase = (this.phase + dt / T) % 1; let gl = 0; const tmp = V();
    this.feet.forEach((f, i) => {
      if (this.air) { this.rest(i, pos, yaw, f.p); f.down = true; f.t = 1; f.pitch = damp(f.pitch, 0.5, 8, dt); f.q = 0.5; return; }
      if (moving) {
        const ph = (this.phase + i * 0.5) % 1;
        if (ph < duty) { if (!f.down) { f.down = true; f.p.copy(f.to); f.p.y = this.ground(f.p.x, f.p.z); this.onStep(i, v, f.p); } f.t = 1; f.q = ph / duty; f.pitch = smooth(0.6, 1, f.q) * 0.9; }
        else { if (f.down) { f.down = false; f.from.copy(f.p); } const q = (ph - duty) / (1 - duty), left = (1 - ph) * T, ahead = duty * T * 0.45; f.t = q; f.q = 1 + q; this.rest(i, pos, yaw + yr * left * 0.4, f.to); f.to.x += vx * (left + ahead); f.to.z += vz * (left + ahead); f.to.y = this.ground(f.to.x, f.to.z); f.p.lerpVectors(f.from, f.to, lerp(q, ease(q), 0.75)); f.p.y += Math.sin(Math.PI * q ** 0.85) * leg * s * clamp(0.13 + Fr * 0.1, 0.13, 0.30); f.pitch = lerp(1.25, -0.2, smooth(0.1, 0.85, q)); }
      } else {
        const r = this.rest(i, pos, yaw, tmp.clone()), o = this.feet[1 - i]; f.q = damp(f.q % 1, 0.3, 8, dt); f.pitch *= 1 - Math.min(1, dt * 12);
        if (f.t >= 1) { f.down = true; const off = Math.hypot(f.p.x - r.x, f.p.z - r.z); if (off > 0.2 * hh && o.t >= 1) { f.from.copy(f.p); f.t = 0; } else if (off < 0.05 * hh) f.p.y += (r.y - f.p.y) * Math.min(1, dt * 9); }
        else { f.t = Math.min(1, f.t + dt / 0.17); f.p.lerpVectors(f.from, r, ease(f.t)); f.p.y += Math.sin(Math.PI * f.t) * 0.16 * hh; if (f.t >= 1) { f.p.copy(r); this.onStep(i, 0.4, f.p); } }
      }
      gl += (this.ground(f.p.x, f.p.z) - pos.y) / s / 2;
    });
    this.gh = damp(this.gh, this.air ? 0 : gl, 9, dt); const ty = 1 + cur.tall * 0.22, tx = 1 - cur.tall * 0.12; root.position.copy(pos); root.rotation.set(0, yaw, 0); root.scale.set(s * tx, s * ty, s * tx); root.updateMatrixWorld(); const cy = Math.cos(yaw), sy = Math.sin(yaw), loc = (p: V3, o = V()) => { const x = p.x - pos.x, z = p.z - pos.z; return o.set((x * cy - z * sy) / s / tx, (p.y - pos.y) / s / ty, (x * sy + z * cy) / s / tx); };
    // ---- the trunk
    const mv = smooth(0.05, 0.6, Math.sqrt(Fr)), run = clamp(Fr - 0.25), b2 = Math.sin((this.phase + 0.02) * TAU * 2), b1 = Math.sin(this.phase * TAU), an = this.feet.map((f, i) => { const p = loc(f.p); p.y += this.raise[i * 2] / s; p.z += this.raise[i * 2 + 1] / s; p.y += K0 * Math.cos(f.pitch) + Math.max(0, Math.sin(f.pitch)) * K0 * 1.4; return p; });
    let y = d.hip * d.up * (1 - cur.crouch * 0.38) + this.gh + b2 * d.hip * lerp(0.018, 0.045, run) * mv + Math.sin(t * 1.9) * d.hip * 0.006, lim = 99; if (!this.air) for (const [i, p] of an.entries()) if (this.feet[i].down && !this.raise[i * 2]) { const dx = p.x - (i ? -d.w : d.w), r = (A + B + C) * 0.985, w = Math.hypot(dx, p.z); lim = Math.min(lim, p.y + Math.sqrt(Math.max(0.01, r * r - w * w)) + d.drop); } this.lim = lim > 50 ? damp(this.lim || y, y, 10, dt) : Math.min(lim, damp(this.lim || lim, lim, 12, dt)); if (!this.air) y = Math.min(y, this.lim);
    const pitch = d.lean + cur.pitch - run * 0.10 * d.lean - cur.crouch * 0.10 + b2 * 0.03 * mv, sway = b1 * 0.07 * mv, roll = cur.roll - this.turn * clamp(v * 0.09, 0, 0.4) + sway * 0.7, mid = V(b1 * d.w * 0.22 * mv * (1 - run), y, 0), qB = E(-pitch, cur.twist, roll), qH = E(-pitch, cur.twist - sway - this.turn * 0.5, roll), qS = E(-pitch, cur.twist + sway + this.turn * 0.4, roll), H2 = d.len / 2, hip = V(0, 0, -H2).applyQuaternion(qH).add(mid), sh = V(0, 0, H2).applyQuaternion(qS).add(mid); rig.set('mid', mid, qB); rig.set('hip', hip, qH); rig.set('sh', sh, qS);
    // ---- neck and head: the head floats while the body jogs beneath it
    const n = d.neck.n, nb = V(0, d.neck.y, d.neck.z).applyQuaternion(qS).add(sh), R = d.pose.run, np = lerp(cur.np, R[0], run * 0.8) + pitch * 0.25 - b2 * 0.05 * mv, nc = lerp(cur.nc, R[1], run * 0.8); let ny = this.turn * 1.2 + cur.ny + cur.twist * 0.6, hp = lerp(cur.hp, R[2], run * 0.8) + Math.sin(t * 0.43) * 0.03;
    if (this.look) { const q = loc(this.look).sub(nb), a = Math.atan2(q.x, q.z), on = Math.abs(a) < 2.5; if (on) { this.lookY = dampAngle(this.lookY, clamp(a, -1.5, 1.5), 7, dt); const top = Math.sin(np) * n * d.neck.seg; this.lookP = damp(this.lookP, clamp(Math.atan2(q.y - top, Math.hypot(q.x, q.z)), -0.9, 0.7), 7, dt); } this.lookW = damp(this.lookW, on ? 1 : 0, 5, dt); } else this.lookW = damp(this.lookW, 0, 5, dt);
    ny = lerp(ny, this.lookY * 0.7, this.lookW * 0.9); hp = lerp(hp, this.lookP, this.lookW * 0.7); const hy = this.lookY * 0.3 * this.lookW, pts = [nb.clone()]; for (let i = 0; i < n; i++) { const a = np + (n > 1 ? nc * (i / (n - 1) - 0.5) : 0) + Math.sin(t * 1.1 - i * 0.5) * 0.012, b = ny * ((i + 1) / n); pts.push(pts[i].clone().add(V(Math.sin(b) * Math.cos(a), Math.sin(a), Math.cos(b) * Math.cos(a)).multiplyScalar(d.neck.seg))); }
    const right = V(Math.cos(ny * 0.6), 0, -Math.sin(ny * 0.6)); for (let i = 0; i < n; i++) rig.set('n' + i, pts[i], along(pts[i + 1].clone().sub(pts[i]), right)); const hd = pts[n], qh = E(-hp, ny + hy, roll * 0.3), on = (x: number, yy: number, z: number) => V(x, yy, z).applyQuaternion(qh).add(hd); rig.set('head', hd, qh); rig.set('jaw', on(0, d.jaw[0], d.jaw[1]), qh.clone().multiply(E(cur.jaw * 0.62, 0, 0))); if (d.crest) rig.set('crest', on(0, d.crest[0], d.crest[1]), qh.clone().multiply(E(lerp(-0.12, 0.85, cur.crest) + Math.sin(t * 7) * 0.05 * cur.crest, 0, 0))); if (d.lids) { if ((this.wink -= dt) < -0.16) this.wink = 2 + 3.5 * Math.abs(Math.sin(t * 7.3)); rig.set('lid', hd, qh).scale.setScalar(lerp(0.80, 1, Math.max(clamp(cur.lid), this.wink < 0 ? 1 : 0))); } this.head.position.copy(hd); this.head.quaternion.copy(qh); this.mouth.position.copy(on(0, d.jaw[0] * 0.5, d.neck.seg * 1.3));
    // ---- tail
    { const K = d.tail; let p = V(0, K.y, -K.z).applyQuaternion(qH).add(hip); for (let i = 0; i < K.n; i++) { const q = (i + 1) / K.n, a = K.a + K.c * q - pitch * 0.7 + cur.tail * (0.3 + q) - b2 * 0.05 * mv * q, b = -cur.twist * 0.5 - this.turn * 1.5 * q + cur.tside * (0.35 + q) + Math.sin(this.phase * TAU - i * 0.5) * 0.10 * mv + Math.sin(t * 1.3 - i * 0.55) * 0.05, dv = V(Math.sin(b) * Math.cos(a), Math.sin(a), -Math.cos(b) * Math.cos(a)); rig.set('t' + i, p, along(dv.clone().negate(), V(Math.cos(b), 0, Math.sin(b)))); p = p.clone().addScaledVector(dv, K.seg); } }
    if (d.saddle) { const [nm, sy2, sz] = d.saddle, i = rig.id[nm], b = rig.bones[i], o = rig.rest[i]; this.saddle.position.set(0, sy2 - o.y, sz - o.z).applyQuaternion(b.quaternion).add(b.position); this.saddle.quaternion.copy(b.quaternion); }
    // ---- legs: hip, knee, heel, toes
    const fz = V(0, 0, 1), up = V(0, 1, 0); for (const [i, S] of ['L', 'R'].entries()) {
      const sd = i ? -1 : 1, f = this.feet[i], j = V(sd * d.w, -d.drop, 0).applyQuaternion(qB).add(mid); let a = an[i], mt = f.q < 1 ? lerp(0.72, -0.25, smooth(0.35, 1, f.q)) : lerp(-0.25, 0.95, smooth(1, 1.45, f.q)) - 0.35 * smooth(1.6, 2, f.q); mt = lerp(mt, 0.62 + cur.crouch * 0.35, 1 - mv);
      if (this.airK > 0.01) { const thr = clamp(cur.legs - 1), tk = V(sd * d.w * 1.15, -leg * lerp(0.50, 0.20, thr), leg * lerp(-0.04, 0.62, thr)).applyQuaternion(qB).add(mid); a = a.clone().lerp(tk, this.airK); mt = lerp(mt, lerp(0.95, -1.05, thr), this.airK); }
      const m = V(0, Math.cos(mt), -Math.sin(mt)), h = a.clone().addScaledVector(m, C), max = (A + B) * 0.992; if (h.distanceTo(j) > max) { const to = j.clone().sub(a).normalize(); for (let w = 0.25; w <= 1 && h.distanceTo(j) > max; w += 0.25) h.copy(a).addScaledVector(m.clone().lerp(to, w).normalize(), C); }
      const kn = ik(j, h, A, B, V(sd * 0.12, 0.05, 1)); rig.set('a' + S, j, aim(kn.clone().sub(j), fz)); rig.set('b' + S, kn, aim(h.clone().sub(kn), fz)); rig.set('c' + S, h, aim(a.clone().sub(h), fz)); rig.set('d' + S, a, E(lerp(f.pitch, clamp(cur.legs - 1) > 0.3 ? -0.5 : 0.7, this.airK), sd * 0.10, 0));
      if (d.arm) { const o = V(sd * d.arm.x, d.arm.y, d.arm.z).applyQuaternion(qS).add(sh), w = cur.arm, sw = Math.sin(this.phase * TAU + i * Math.PI) * 0.12 * mv, du = V(sd * lerp(0.28, 0.85, w), lerp(-0.80, 0.05, w), lerp(-0.42, -0.30, w) + sw).normalize().applyQuaternion(qS), el = o.clone().addScaledVector(du, d.arm.l[0]), df = V(sd * lerp(0.05, 0.72, w), lerp(-0.42, 0.42, w), lerp(0.85, 0.42, w) + sw).normalize().applyQuaternion(qS); rig.set('u' + S, o, aim(du, fz)); rig.set('f' + S, el, aim(df, up)); }
      if (d.wing) {
        const w = clamp(cur.wing), W = d.wing, o = V(sd * W.x, W.y, W.z).applyQuaternion(qB).add(mid); if (!i) this.fl = (this.fl + dt * this.beat) % 1; const fp = Math.sin(this.fl * TAU) * this.flap, lag = Math.sin(this.fl * TAU - 0.9) * this.flap, u0 = cur.wlift + fp, u1 = cur.wlift * 0.7 + lag * 1.25;
        const open = (e: number) => wingQ(V(Math.cos(e), Math.sin(e), -0.12), V(0, -0.05, -1)), shut = wingQ(V(0.22, -0.10, -1), V(0.16, -1, 0.05)), shut2 = wingQ(V(-0.14, -0.10, -1), V(0.10, -1, 0.05)), mir = (q: THREE.Quaternion) => (sd > 0 ? q : new THREE.Quaternion(q.x, -q.y, -q.z, q.w)), q0 = qB.clone().multiply(mir(shut.clone().slerp(open(u0), w))), q1 = qB.clone().multiply(mir(shut2.slerp(open(u1), smooth(0.1, 1, w)))), e = o.clone().add(V(sd * W.l[0], 0, 0).applyQuaternion(q0)), sq = lerp(0.52, 1, w); rig.set('w' + S, o, q0).scale.set(1, 1, sq); rig.set('x' + S, e, q1).scale.set(1, 1, sq);
      }
    }
  }
  headAt(o = V()) { return this.head.getWorldPosition(o); }
  mouthAt(o = V()) { return this.mouth.getWorldPosition(o); }
}

// ------------------------------------------------------------------------------------------------ parts
/** A length of limb with round ends, hanging from y0 to y1. */
const bone = (g: Geo, x: number, y0: number, y1: number, z: number, r: (t: number) => number, seg = 10, rows = 8, flat = 1, paint?: (t: number) => void) => { const L = y0 - y1; g.surf(seg, rows, (u, v) => { const t = lerp(-r(0) / L, 1 + r(1) / L, v), q = clamp(t), e = t < 0 ? Math.sqrt(Math.max(0, 1 - (t * L / r(0)) ** 2)) : t > 1 ? Math.sqrt(Math.max(0, 1 - (((t - 1) * L) / r(1)) ** 2)) : 1, a = u * TAU, R = r(q) * e; return V(x + Math.cos(a) * R * flat, y0 - t * L, z + Math.sin(a) * R); }, { close: true, flip: true, swap: true, us: r(0.3) * 6, vs: L * 1.4, color: paint ? (_, v) => paint(v) : undefined }); };

export interface RaptorLook { back: string; belly: string; bar: string; crest: string; tip: string; eye: string; leg?: string }
/** Big heads: how much larger than life. */
const RH = 1.42, GH = 1.42;
/** Knee-high at the shoulder, all elbows, and quite sure of itself. */
export const raptorDef = (o: RaptorLook): StriderDef => ({
  id: 'raptor', hip: 0.76, up: 0.79, len: 0.46, w: 0.085, drop: 0.05, l: [0.24, 0.26, 0.17, 0.04], lean: 0.10, jaw: [-0.022 * RH, 0.012 * RH], crest: [0.052 * RH, -0.022 * RH],
  neck: { n: 3, seg: 0.098, y: 0.045, z: 0.05 }, tail: { n: 6, seg: 0.155, y: 0.02, z: 0.07, a: 0.10, c: 0.25 }, arm: { x: 0.082, y: -0.045, z: -0.02, l: [0.13, 0.13] },
  pose: { stand: [0.95, 0.5, -0.05], graze: [-0.6, -0.5, -0.55], alert: [1.2, 0.35, 0.05], run: [0.55, 0.15, 0.0], threat: [0.42, -0.5, 0.0] },
  build(K, H) {
    K.uv = 2.2; const { g, B, d } = K as any as { g: Geo; B: Record<string, number>; d: StriderDef }, leg = o.leg ?? '#4b4350', mix = (s: number) => mixHex(o.belly, o.back, smooth(-0.62, -0.18, s)), bars = (z: number) => smooth(0.80, 0.93, Math.sin(z * 34));
    hull(K, [[-0.34, H + 0.01, 0.01, 0.01, 0.01], [-0.29, H + 0.01, 0.066, 0.072, 0.07], [-0.15, H, 0.098, 0.098, 0.115], [0.02, H - 0.004, 0.112, 0.108, 0.142], [0.17, H + 0.012, 0.102, 0.1, 0.136], [0.26, H + 0.034, 0.072, 0.08, 0.094], [0.315, H + 0.05, 0.01, 0.01, 0.01]], 24, 26, { us: 1.4, swap: true, paint: (_, t, s) => g.set('fur', mixHex(mix(s), o.bar, s > -0.1 ? bars(t * 0.72) * 0.85 : 0)) });
    chain(K, 'n', 3, 0.098, V(0, H + d.neck.y, d.len / 2 + d.neck.z), 'fwd', (t) => [lerp(0.082, 0.056, smooth(0, 0.8, t)), lerp(0.092, 0.060, smooth(0, 0.8, t))], 16, 6, { swap: true, root: B.sh, from: -0.35, paint: (_, t, s) => g.set('fur', mixHex(mix(s + 0.1), o.bar, s > 0.55 ? 0.8 : 0)) });
    chain(K, 't', 6, 0.155, V(0, H + d.tail.y, -d.len / 2 - d.tail.z), 'back', (t) => [lerp(0.066, 0.014, smooth(0, 0.95, t)), lerp(0.070, 0.015, smooth(0, 0.95, t))], 14, 4, { swap: true, root: B.hip, from: -0.05, paint: (_, t, s) => g.set('fur', Math.sin(t * 38) > 0.35 && s > -0.55 ? o.bar : mix(s + 0.25)) });
    const tz = -d.len / 2 - d.tail.z, ty = H + d.tail.y; for (let i = -3; i <= 3; i++) { const a = i * 0.24; g.bone(B.t5).set('fur', o.back); quill(g, V(i * 0.006, ty + 0.004, tz - 0.155 * (5.15 + Math.abs(i) * 0.09)), V(Math.sin(a), 0.03, -Math.cos(a)), V(0, 1, 0), 0.23 - Math.abs(i) * 0.016, 0.034, i % 2 ? o.back : o.crest, o.tip, -0.012, { at: 0.72 }); } for (const s of [1, -1]) for (let i = 0; i < 3; i++) { g.bone(B.t4).set('fur', o.bar); quill(g, V(s * 0.012, ty + 0.002, tz - 0.155 * (4.0 + i * 0.36)), V(s * 0.75, 0.02, -0.9), V(0, 1, 0), 0.13 - i * 0.008, 0.024, o.bar, o.crest, -0.006); }
    // the ruff, and shaggy trousers
    for (let i = 0; i < 9; i++) { const a = lerp(-0.15, Math.PI + 0.15, i / 8), c = Math.cos(a), s = Math.sin(a); g.bone(B.sh, B.n0, 0.5).set('fur', o.back); quill(g, V(c * 0.074, H + 0.045 + s * 0.082, 0.245 - Math.abs(c) * 0.01), V(c * 0.42, s * 0.34, -1), V(c, s, 0.2), 0.125 + s * 0.03, 0.03, i % 2 ? o.back : mixHex(o.back, o.bar, 0.5), i % 2 ? o.tip : o.crest, 0.012, { at: 0.7 }); }
    for (const s of [1, -1] as const) {
      const S = s > 0 ? 'L' : 'R', x = s * d.w, [a, b, c, k] = d.l, y0 = a + b + c + k, y1 = y0 - a, y2 = y1 - b, y3 = y2 - c;
      g.bone(B['a' + S]).set('fur', o.back); bone(g, x, y0 - 0.005, y1 + 0.01, 0, (t) => lerp(0.106, 0.054, smooth(0, 0.9, t)), 14, 10, 0.78, (v) => g.color(mixHex(o.back, o.bar, bars(v * 0.25 + 0.03) * 0.8))); for (let i = 0; i < 4; i++) quill(g, V(x + s * 0.018, y0 - 0.075 - i * 0.04, -0.045 + i * 0.006), V(s * 0.22, -0.66, -0.8), V(s, 0.2, -0.4), 0.105 - i * 0.008, 0.024, o.back, o.belly, 0.004, { at: 0.72 });
      g.bone(B['b' + S]).set('fur', o.back); bone(g, x, y1, y2 + 0.01, 0, (t) => lerp(0.060, 0.025, smooth(0, 0.62, t)), 12, 10, 0.86, (v) => g.set(v > 0.60 ? 'scale' : 'fur', v > 0.60 ? leg : o.back)); g.bone(B['c' + S]).set('scale', leg); bone(g, x, y2, y3, 0, (t) => lerp(0.0270, 0.0215, t), 10, 6);
      g.bone(B['d' + S]); for (const [q, L] of [[-0.46, 0.125], [0.02, 0.160], [0.50, 0.135]] as const) { const e = V(x + Math.sin(q) * L * s, 0.012, Math.cos(q) * L), m = V(x + Math.sin(q) * L * 0.5 * s, 0.030, Math.cos(q) * L * 0.5); g.set('scale', leg).tube([V(x, k * 0.8, 0), m, e], (t) => lerp(0.0225, 0.0140, t), 8, { rows: 6 }); g.set('bone', '#efe4cf').tube([e, V(e.x + Math.sin(q) * 0.018 * s, 0.021, e.z + 0.024), V(e.x + Math.sin(q) * 0.030 * s, 0.001, e.z + 0.044)], (t) => lerp(0.0120, 0.0012, t), 7, { rows: 5 }); }
      g.set('bone', '#efe4cf').tube([V(x - s * 0.018, 0.040, 0.018), V(x - s * 0.026, 0.090, 0.052), V(x - s * 0.026, 0.078, 0.104)], (t) => lerp(0.0160, 0.0012, t), 8, { rows: 7 }); g.set('scale', leg).tube([V(x, k * 0.7, -0.005), V(x, 0.016, -0.045)], (t) => lerp(0.012, 0.006, t), 7, { rows: 3 });
      // arms with their fans
      const A = d.arm, ax = s * A.x, ay = H + A.y, az = d.len / 2 + A.z, ey = ay - A.l[0]; g.bone(B['u' + S]).set('fur', o.back); bone(g, ax, ay, ey, az, (t) => lerp(0.038, 0.019, t), 10, 6); g.bone(B['f' + S]).set('fur', o.back); bone(g, ax, ey, ey - A.l[1], az, (t) => lerp(0.0195, 0.012, t), 9, 6); for (let i = 0; i < 6; i++) { const q = i / 5; quill(g, V(ax, ey + 0.01 - q * A.l[1] * 0.95, az - 0.012), V(s * 0.12, -0.35 - q * 0.75, -1 + q * 0.35), V(s, 0, 0.1), 0.125 + q * 0.045, 0.021, i % 2 ? o.back : o.bar, i % 2 ? o.tip : o.crest, 0.006, { at: 0.66 }); }
      for (const q of [-0.35, 0, 0.35]) g.set('bone', '#2b2430').tube([V(ax, ey - A.l[1] + 0.006, az + q * 0.03), V(ax + q * 0.02, ey - A.l[1] - 0.022, az + 0.014 + q * 0.045), V(ax + q * 0.022, ey - A.l[1] - 0.046, az + 0.004 + q * 0.055)], (t) => lerp(0.0068, 0.001, t), 6, { rows: 5 });
    }
    // the head
    const hy = H + d.neck.y, hz = d.len / 2 + d.neck.z + d.neck.n * d.neck.seg, at = (bn: string, fn: () => void) => { g.bone(B[bn]).at(0, hy, hz, fn); };
    at('head', () => {
      g.scale(RH); shape(K, [[-0.082, 0.004, 0.01, 0.01, 0.01], [-0.055, 0.012, 0.056, 0.056, 0.050], [0.015, 0.020, 0.062, 0.058, 0.046], [0.075, 0.010, 0.046, 0.042, 0.030], [0.135, -0.001, 0.035, 0.030, 0.021], [0.190, -0.008, 0.025, 0.021, 0.015], [0.210, -0.012, 0.005, 0.005, 0.005]], 20, 20, (a, t) => { const s = Math.sin(a); g.set('fur', s < -0.42 ? o.belly : t > 0.40 && s > 0.62 ? o.bar : o.back); });
      eyes(K, 0.049, 0.033, 0.040, 0.0180, '#170f12', o.bar, o.eye, { cross: 0.55, slit: true, glow: 0.65, out: 0.92 }); g.set('skin', '#3b2226'); for (const s of [1, -1]) g.at(s * 0.016, 0.008, 0.188, () => g.ball(0.0055, 0.0045, 0.007, 7)); g.set('bone', '#fff3dc'); for (const s of [1, -1]) for (let i = 0; i < 6; i++) { const q = i / 5; g.at(s * lerp(0.020, 0.036, q), lerp(-0.024, -0.020, q), lerp(0.190, 0.085, q), () => g.lathe([[0.0056 - q * 0.001, 0], [0.004, -0.008], [0, -0.0185 + q * 0.005]].reverse() as [number, number][], 6)); }
    });
    at('jaw', () => { g.scale(RH); g.set('fur', o.belly); shape(K, [[-0.045, -0.030, 0.008, 0.006, 0.006], [-0.020, -0.034, 0.044, 0.012, 0.018], [0.060, -0.034, 0.035, 0.010, 0.015], [0.140, -0.032, 0.026, 0.009, 0.012], [0.182, -0.031, 0.018, 0.008, 0.010], [0.196, -0.031, 0.004, 0.004, 0.004]], 14, 12); g.set('skin', '#d25a5e').at(0, -0.025, 0.075, () => g.ball(0.020, 0.0065, 0.078, 10)); g.set('bone', '#fff3dc'); for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const q = i / 4; g.at(s * lerp(0.0165, 0.029, q), -0.025, lerp(0.176, 0.085, q), () => g.lathe([[0.0046, 0], [0.003, 0.006], [0, 0.0125 - q * 0.003]], 6)); } });
    at('crest', () => { g.scale(RH); for (let i = 0; i < 7; i++) { const q = i / 6, sd = i % 2 ? 1 : -1, w = sd * (0.10 + 0.10 * q); quill(g, V(sd * 0.012 * (i > 0 ? 1 : 0), 0.050 - q * 0.030, 0.012 - q * 0.055), V(w, 0.50 - q * 0.42, -1), V(0, 1, 0.45), lerp(0.205, 0.125, q), 0.0225, i % 2 ? o.crest : mixHex(o.crest, o.bar, 0.35), o.tip, 0.022, { at: 0.64 }); } });
  },
});

export interface GooseLook { body: string; back: string; tip: string; bill?: string; eye?: string; rosette?: boolean }
/** Four kilograms of bad temper. */
export const gooseDef = (o: GooseLook): StriderDef => ({
  id: 'goose', hip: 0.41, up: 0.90, len: 0.30, w: 0.066, drop: 0.055, l: [0.10, 0.135, 0.09, 0.03], lean: 0.12, jaw: [-0.010 * GH, 0.026 * GH],
  neck: { n: 5, seg: 0.076, y: 0.062, z: 0.028 }, tail: { n: 1, seg: 0.1, y: 0.045, z: 0.10, a: 0.35, c: 0 }, wing: { x: 0.100, y: 0.052, z: 0.135, l: [0.165, 0.165] },
  pose: { stand: [1.18, 1.05, -0.12], graze: [-0.55, -1.1, -0.9], alert: [1.42, 0.35, 0.02], run: [0.35, 0.7, -0.05], threat: [0.12, 0.95, -0.02] },
  build(K, H) {
    K.uv = 2.6; const { g, B, d } = K as any as { g: Geo; B: Record<string, number>; d: StriderDef }, bill = o.bill ?? '#f08a2c', mix = (s: number) => mixHex(o.body, o.back, smooth(-0.05, 0.45, s));
    hull(K, [[-0.315, H + 0.075, 0.006, 0.006, 0.006], [-0.270, H + 0.060, 0.048, 0.034, 0.050], [-0.165, H + 0.020, 0.100, 0.084, 0.108], [-0.010, H + 0.000, 0.124, 0.110, 0.136], [0.120, H + 0.006, 0.118, 0.115, 0.138], [0.205, H + 0.034, 0.082, 0.096, 0.108], [0.252, H + 0.058, 0.008, 0.008, 0.008]], 26, 22, { us: 1.6, swap: true, bump: (a, z) => (Math.sin(a) < 0.2 ? 0.014 * Math.sin(a * 11 + z * 9) * smooth(0.2, -0.4, Math.sin(a)) : 0), paint: (_, t, s) => g.set('fur', t < 0.2 ? o.body : mix(s)) });
    chain(K, 'n', 5, 0.076, V(0, H + d.neck.y, d.len / 2 + d.neck.z), 'fwd', (t) => [lerp(0.068, 0.038, smooth(0, 0.75, t)), lerp(0.076, 0.040, smooth(0, 0.75, t))], 16, 4, { swap: true, root: B.sh, from: -0.22, paint: (_, t, s) => g.set('fur', mixHex(o.body, o.back, smooth(0.35, 0.8, s) * smooth(0.0, 0.3, t))) });
    const ty = H + d.tail.y, tz = -d.len / 2 - d.tail.z; g.bone(B.t0, B.hip, 0.7).set('fur', o.body).at(0, ty, tz + 0.02, () => g.ball(0.044, 0.030, 0.062, 12)); for (let i = -3; i <= 3; i++) { const a = i * 0.20; g.bone(B.t0).set('fur', o.back); quill(g, V(i * 0.008, ty + 0.012 - Math.abs(i) * 0.003, tz + 0.01), V(Math.sin(a), 0.12, -Math.cos(a)), V(0, 1, 0), 0.125 - Math.abs(i) * 0.006, 0.025, i % 2 ? o.back : mixHex(o.back, '#3a3440', 0.25), '#fffaf0', 0.012, { at: 0.72 }); }
    for (const s of [1, -1] as const) {
      const S = s > 0 ? 'L' : 'R', x = s * d.w, [a, b, c, k] = d.l, y0 = a + b + c + k, y1 = y0 - a, y2 = y1 - b, y3 = y2 - c; g.bone(B['a' + S]).set('fur', o.body); bone(g, x, y0 - 0.01, y1 + 0.012, 0, (t) => lerp(0.064, 0.040, t), 14, 8, 0.86); g.bone(B['b' + S]); bone(g, x, y1, y2 + 0.006, 0, (t) => lerp(0.036, 0.0118, smooth(0.05, 0.5, t)), 11, 9, 1, (v) => g.set(v > 0.45 ? 'scale' : 'fur', v > 0.45 ? bill : o.body)); g.bone(B['c' + S]).set('scale', bill); bone(g, x, y2, y3, 0, (t) => lerp(0.0125, 0.0105, t), 9, 5);
      g.bone(B['d' + S]).set('scale', bill); const toes = [-0.50, 0.02, 0.54].map((q, i) => { const L = [0.104, 0.126, 0.108][i]; return V(x + Math.sin(q) * L * s, 0.0065, Math.cos(q) * L); }); for (const e of toes) { g.set('scale', bill).tube([V(x, k * 0.7, 0), V((x + e.x) / 2, 0.016, e.z / 2), e], (t) => lerp(0.0120, 0.0068, t), 7, { rows: 5 }); g.set('bone', '#5c3420').at(e.x, 0.007, e.z + 0.004, () => g.ball(0.0055, 0.005, 0.010, 7)); }
      g.set('scale', mixHex(bill, '#c85a1c', 0.35)); for (const f of [false, true]) g.surf(8, 5, (u, v) => { const q = u * 2, i = Math.min(1, q | 0), w = q - i, e = toes[i].clone().lerp(toes[i + 1], w); e.z -= Math.sin(w * Math.PI) * 0.020; return V(lerp(x, e.x, v), f ? 0.0035 : 0.0105, lerp(0.004, e.z * 0.97, v)); }, { flip: (s > 0) !== f, us: 0.3, vs: 0.3 }); g.set('scale', bill).tube([V(x, k * 0.7, 0), V(x, 0.012, -0.026)], (t) => lerp(0.0085, 0.005, t), 6, { rows: 3 });
      // a wing: arm, coverts, a row of secondaries, a fan of primaries. Straight out in the rest pose, feathers behind
      const W = d.wing, wx = W.x, wy = H + W.y, [l0, l1] = W.l, n = V(0, 1, 0), pt = (q: number, z = 0, y = 0) => V(s * (wx + q), wy + y, W.z + z); g.bone(B['w' + S]).set('fur', o.back).tube([pt(-0.02, -0.01), pt(l0 * 0.5, 0.012), pt(l0 + 0.01, 0.004)], (t) => lerp(0.032, 0.021, t), 10, { rows: 6, flat: 0.8 }); for (let i = 0; i < 6; i++) { const q = i / 5; quill(g, pt(q * l0, -0.012, -0.006), V(s * 0.10, 0, -1), n, 0.165 + q * 0.012, 0.026, o.back, o.tip, -0.012, { at: 0.72 }); } for (let i = 0; i < 6; i++) { const q = i / 5; quill(g, pt(q * l0, 0.004, 0.007), V(s * 0.08, 0, -1), n, 0.092, 0.024, i % 2 ? o.body : mixHex(o.body, o.back, 0.5), '#fffaf0', -0.004, { at: 0.62 }); }
      g.bone(B['x' + S]).set('fur', o.back).tube([pt(l0 - 0.005, 0.004), pt(l0 + l1 * 0.5, 0.010), pt(l0 + l1, -0.004)], (t) => lerp(0.022, 0.011, t), 10, { rows: 6, flat: 0.8 }); for (let i = 0; i < 5; i++) { const q = i / 4; quill(g, pt(l0 + q * l1 * 0.72, 0.002, 0.006), V(s * 0.16, 0, -1), n, 0.088, 0.022, i % 2 ? o.body : mixHex(o.body, o.back, 0.5), '#fffaf0', -0.004, { at: 0.62 }); } for (let i = 0; i < 8; i++) { const q = i / 7, a = lerp(0.12, 1.32, q ** 1.15); quill(g, pt(l0 + lerp(0.03, l1, q), -0.010, -0.005 - i * 0.0006), V(s * Math.sin(a), 0, -Math.cos(a)), n, lerp(0.180, 0.215, Math.sin(q * Math.PI * 0.8)), 0.0225, i > 1 ? mixHex(o.back, '#34303c', 0.55) : o.back, '#2b2833', -0.010, { at: 0.55 }); }
    }
    const hy = H + d.neck.y, hz = d.len / 2 + d.neck.z + d.neck.n * d.neck.seg, at = (bn: string, fn: () => void) => { g.bone(B[bn]).at(0, hy, hz, fn); };
    at('head', () => {
      g.scale(GH); shape(K, [[-0.050, 0.002, 0.006, 0.006, 0.006], [-0.034, 0.006, 0.0375, 0.038, 0.034], [0.008, 0.009, 0.0430, 0.043, 0.036], [0.040, 0.003, 0.0310, 0.029, 0.025], [0.052, 0.000, 0.0100, 0.010, 0.010]], 18, 14, (a) => g.set('fur', mixHex(o.body, o.back, smooth(0.45, 0.85, Math.sin(a)))));
      g.set('bone', bill); shape(K, [[0.026, 0.002, 0.0100, 0.010, 0.010], [0.034, 0.001, 0.0265, 0.027, 0.014], [0.062, -0.003, 0.0235, 0.020, 0.009], [0.096, -0.010, 0.0195, 0.011, 0.006], [0.118, -0.014, 0.0120, 0.006, 0.005], [0.123, -0.015, 0.0030, 0.003, 0.003]], 16, 12); g.set('bone', '#7a3a1a').at(0, -0.008, 0.114, () => g.ball(0.0075, 0.0052, 0.0075, 8)); for (const s of [1, -1]) g.set('plain', '#7a3a1a').at(s * 0.0135, 0.010, 0.066, () => g.ball(0.0030, 0.0026, 0.0060, 6));
      eyes(K, 0.0335, 0.016, 0.016, 0.0125, '#170f12', o.back, o.eye ?? '#58a6d8', { cross: 0.62, glow: 0.5, out: 0.98 });
    });
    at('jaw', () => { g.scale(GH); g.set('bone', mixHex(bill, '#b85a18', 0.3)); shape(K, [[0.000, -0.010, 0.006, 0.004, 0.004], [0.008, -0.011, 0.0230, 0.005, 0.011], [0.040, -0.013, 0.0195, 0.004, 0.009], [0.074, -0.017, 0.0140, 0.003, 0.006], [0.088, -0.018, 0.0030, 0.002, 0.002]], 14, 10); g.set('skin', '#e4737a').at(0, -0.0085, 0.042, () => g.ball(0.0115, 0.0040, 0.036, 9)); });
    if (o.rosette) { // first prize, 1898
      const p = V(0.030, H + 0.018, 0.232); g.bone(B.sh).set('linen', '#d23c3c'); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; quill(g, p.clone().add(V(0, 0, 0.004)), V(Math.cos(a), Math.sin(a), 0.10), V(0, 0, 1), 0.046, 0.0125, '#d23c3c', '#f06a5a', 0.004, { rows: 5, at: 0.6 }); } g.set('brass', '#f0c24a').at(p.x, p.y, p.z + 0.012, () => g.ball(0.0205, 0.0205, 0.008, 14)); for (const s of [1, -1]) quill(g, p.clone().add(V(s * 0.008, -0.012, 0.004)), V(s * 0.24, -1, 0.10), V(0, 0, 1), 0.098, 0.0135, '#d23c3c', '#f3efe2', 0.008, { at: 0.82 });
    }
  },
});
export const RAPTOR: RaptorLook = { back: '#cf6234', belly: '#f6e0b4', bar: '#2f4c5e', crest: '#2cb7ab', tip: '#f7cf5e', eye: '#ffd23f' }, RAPTOR_CHIEF: RaptorLook = { back: '#5a4794', belly: '#efe0cc', bar: '#2a2347', crest: '#ef5a3c', tip: '#ffc94a', eye: '#ff8a3c', leg: '#3a3046' };
export const GOOSE: GooseLook = { body: '#fbf7ee', back: '#e9e3d6', tip: '#c9c4bc' }, GANDER: GooseLook = { body: '#f7f1e4', back: '#7d6f68', tip: '#5a5054', eye: '#e8b23c', rosette: true };
