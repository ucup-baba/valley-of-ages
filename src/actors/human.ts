import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp } from '../core/math';
import { G } from '../core/g';
import { faceUniforms, heroMaterial, type FaceU } from '../render/hero';
import { Rig, Strand, aim, ik } from './rig';
import { ARM, COLS, EYE, FORE, HIP, LEG, SCARF, SH, SHIN, skirtAngle, Tailor, type Look } from './tailor';
import { WARDROBE } from './wardrobe';

export type { Look } from './tailor';
export { ARM, COLS, FORE, HIP, LEG, SHIN } from './tailor';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type V3 = THREE.Vector3;

/** Everything the animator can say about a body. Hands are relative to the shoulders' midpoint in chest space; feet to the root. */
export class Pose {
  y = 0; z = 0; x = 0; pitch = 0; roll = 0; yaw = 0; spine = 0; bend = 0; twist = 0; headP = 0; headY = 0; headR = 0;
  hl = V(0.25, -0.5, 0.05); hr = V(-0.25, -0.5, 0.05); el = V(0.35, -0.2, -1); er = V(-0.35, -0.2, -1);
  fl = V(0.1, 0, 0); fr = V(-0.1, 0, 0); tl = 0; tr = 0; kl = 0.12; kr = 0.12; /** How far up the knees want to go. */ ku = 0.12;
  /** How far the fingers are closed: 0 flat, 0.3 at rest, 1 a fist. */ gl = 0.3; gr = 0.3; /** Turns the hands about the forearm, and bends them at the wrist. */ wl = 0; wr = 0; bl = 0; br = 0;
  /** 0: feet are given relative to the ground point; 1: relative to the hips, so they turn with the body. */ fs = 0;
  static nums = ['y', 'z', 'x', 'pitch', 'roll', 'yaw', 'spine', 'bend', 'twist', 'headP', 'headY', 'headR', 'tl', 'tr', 'kl', 'kr', 'ku', 'gl', 'gr', 'wl', 'wr', 'bl', 'br', 'fs'] as const;
  approach(t: Pose, k: number, dt: number) {
    const a = 1 - Math.exp(-k * dt); for (const n of Pose.nums) (this as any)[n] += ((t as any)[n] - (this as any)[n]) * a;
    for (const n of ['hl', 'hr', 'el', 'er', 'fl', 'fr'] as const) this[n].lerp(t[n], a);
  }
}

/** A mood as a face shows it. */
interface Look2 { open: number; smile: number; lift: number; slant: number; curve: number; wide: number; mouth: number; round: number; blush: number; iris: number; spark: number }
const F = (o: Partial<Look2>): Look2 => ({ open: 1, smile: 0, lift: 0, slant: 0, curve: 0.35, wide: 1, mouth: 0, round: 0, blush: 0, iris: 1, spark: 1, ...o });
export type Feeling = 'calm' | 'happy' | 'joy' | 'worry' | 'sad' | 'angry' | 'firm' | 'surprise' | 'stern' | 'tired' | 'wince' | 'curious' | 'shy' | 'smug' | 'shout' | 'yawn' | 'asleep';
export const FEEL: Record<Feeling, Look2> = {
  calm: F({}), happy: F({ open: 0.95, smile: 0.35, lift: 0.35, slant: -0.1, curve: 1.1, wide: 1.18, mouth: 0.12, blush: 0.25, spark: 1.1 }), joy: F({ open: 0, smile: 1, lift: 0.7, slant: -0.15, curve: 1.25, wide: 1.25, mouth: 0.62, blush: 0.5 }),
  worry: F({ open: 0.95, lift: 0.3, slant: -0.85, curve: -0.6, wide: 0.85, iris: 0.94 }), sad: F({ open: 0.78, lift: 0.1, slant: -1.1, curve: -0.95, wide: 0.8, spark: 1.2 }), angry: F({ open: 0.92, lift: -0.55, slant: 1.05, curve: -0.8, wide: 0.95, iris: 0.92 }),
  firm: F({ open: 0.92, lift: -0.35, slant: 0.7, curve: 0.05, wide: 0.92, iris: 0.97 }), surprise: F({ open: 1.12, lift: 1.05, slant: -0.1, curve: 0, wide: 0.62, mouth: 0.5, round: 1, iris: 0.80 }), stern: F({ open: 0.74, lift: -0.25, slant: 0.42, curve: -0.5, wide: 0.86 }),
  tired: F({ open: 0.5, lift: -0.05, slant: -0.4, curve: -0.35, wide: 0.8 }), wince: F({ open: 0, smile: 0.1, lift: -0.5, slant: 0.9, curve: -0.9, wide: 1, mouth: 0.22 }), curious: F({ open: 1.06, lift: 0.75, slant: -0.2, curve: 0.55, wide: 0.8, spark: 1.15 }),
  shy: F({ open: 0.72, smile: 0.2, lift: 0.35, slant: -0.55, curve: 0.8, wide: 0.75, blush: 0.75 }), smug: F({ open: 0.66, smile: 0.25, lift: 0.2, slant: 0.35, curve: 1.2, wide: 1.05 }), shout: F({ open: 1.02, lift: -0.45, slant: 1.0, curve: 0.1, wide: 1.12, mouth: 0.95, iris: 0.88 }), yawn: F({ open: 0.1, lift: 0.75, slant: -0.55, curve: -0.1, wide: 0.72, mouth: 0.85, round: 1 }), asleep: F({ open: 0, lift: 0.1, slant: -0.2, curve: 0.3, wide: 0.7 }),
};

function build(L: Look, face: FaceU): Rig {
  const names: Record<string, [number, number, number]> = {
    pelvis: [0, 0.96, 0], spine: [0, 1.08, 0], chest: [0, 1.27, 0], neck: [0, 1.48, 0], head: [0, 1.56, 0],
    thighL: [0.092, HIP, 0], shinL: [0.092, HIP - LEG, 0], footL: [0.092, 0.09, 0], thighR: [-0.092, HIP, 0], shinR: [-0.092, HIP - LEG, 0], footR: [-0.092, 0.09, 0],
    armL: [SH, 1.42, 0], foreL: [SH, 1.42 - ARM, 0], handL: [SH, 0.9, 0], fgL: [SH, 0.842, 0], ftL: [SH, 0.812, 0], thL: [SH, 0.888, 0.024], armR: [-SH, 1.42, 0], foreR: [-SH, 1.42 - ARM, 0], handR: [-SH, 0.9, 0], fgR: [-SH, 0.842, 0], ftR: [-SH, 0.812, 0], thR: [-SH, 0.888, 0.024],
    bag: [-0.17, 1.0, 0.02],
  };
  const len = L.coat ?? 0, y0 = 1.04, k = L.head ?? 1;
  if (len) for (let i = 0; i < COLS; i++) { const a = skirtAngle(i), x = Math.sin(a) * 0.14, z = Math.cos(a) * 0.108; names['k' + i] = [x, y0, z]; names['K' + i] = [x * 1.25, y0 - len / 2, z * 1.25]; }
  if (L.scarf) for (const s of 'ab') for (let i = 0; i < SCARF; i++) names['s' + s + i] = [s === 'a' ? 0.045 : -0.02, 1.47 - i * 0.145, -0.095];
  for (const [i, q] of (L.swing ?? []).entries()) for (let j = 0; j < q.n; j++) names[`q${i}_${j}`] = [q.at[0] * k, 1.56 + (0.085 + q.at[1] - j * q.seg) * k, q.at[2] * k];
  const r = new Rig(names), pen = r.geo; pen.wob = 0; return r.finish(heroMaterial(face), true, undefined, () => { pen.dye = L.dye ?? null; WARDROBE[L.style](new Tailor(pen, L, r.id)); });
}
/** Sets out a face from its description. */
function features(L: Look, U: FaceU) {
  const f = L.face, k = L.head ?? 1, e = f.eye ?? [0.285, 0.25, 0.185, 0.53], C = (u: { value: THREE.Color }, h: string) => u.value.set(h);
  U.uF0.value.set(10 / k, 1.56 + (0.085 - EYE) * k, f.nose ?? -0.42, f.mouthY ?? -0.725); U.uEye.value.set(...e); U.uEye2.value.set(f.tilt ?? 0.06, f.lashes ?? 1, f.irisK ?? 1, f.fringe ?? 0.86); U.uBrow.value.set(0, 0, f.browT ?? 0.018, f.browY ?? 0.47);
  U.uMark.value.set(f.blush ?? 0.3, f.freckles ?? 0, f.years ?? 0, f.paint ?? 0); C(U.uIrisA, f.iris[0]); C(U.uIrisB, f.iris[1]); C(U.uLash, f.lash ?? '#2a1c22'); C(U.uBrowC, f.brow ?? '#' + new THREE.Color(L.hair).multiplyScalar(0.55).getHexString()); C(U.uLip, f.lip ?? '#7a2f2c'); C(U.uPaintC, f.paintC ?? '#a8452c'); U.uHem.value = 1.055 - (L.coat ?? 0.6); if (L.print) { const c = new THREE.Color(L.print[1]); U.uPrint.value.set(c.r, c.g, c.b, L.print[0] + Math.min(0.98, L.print[2])); }
}

/** One person: a body, a pose, and the small involuntary things that make them look alive. */
export class Human {
  rig: Rig; root: THREE.Group; pose = new Pose(); goal = new Pose(); scale: number; /** The drawn face. */ face = faceUniforms();
  yaw = 0; look: V3 | null = null; talk = 0; brow = 0; blinkT = 2; stress = 0; /** Where the eyes point, on top of the head: -1 to 1 each way. */ gaze = V(); mood: Feeling = 'calm';
  wind = V(); handL = new THREE.Object3D(); handR = new THREE.Object3D(); back = new THREE.Object3D(); headTop = new THREE.Object3D();
  private skirt: Strand[] = []; private scarf: Strand[] = []; /** Which way whatever the scarf lies on is, point by point, and which way its inner side has turned. */ private lie: V3[][] = []; private inner: V3[][] = []; private hair: Strand[] = []; private lid = 1; private mouth = 0; private hy = 0; private hp = 0; private clock: number; private bagS = V(); private now: Look2 = { ...FEEL.calm }; private moodT = 0; private under: Feeling = 'calm'; private dart = V(); private dartT = 1; private g = V();
  /** Where the water stands, for cloth that floats in it. */ level = -999; /** Keeps cloth where there is room for it, when the ground is not simply level: inside a boat, over the back of an animal. */ room: ((p: V3, gap: number) => void) | null = null; /** How much of the coat is gathered up, for sitting: 0 none. */ gather = 0; /** How hard the water she swims through presses the coat to her legs, 0..1. */ flow = 0;
  /** World-space ankle targets from the walker, or null to use the pose's own feet. */
  feet: { p: V3; pitch: number; yaw: number; down?: boolean }[] | null = null; footW = 0;
  constructor(public L: Look, seed = 1) {
    features(L, this.face); this.rig = build(L, this.face); this.root = this.rig.root; this.scale = L.h ?? 1; this.root.scale.setScalar(this.scale); this.clock = seed * 3.7;
    if (L.coat) for (let i = 0; i < COLS; i++) this.skirt.push(new Strand(3, (L.coat / 2) * this.scale, 0.1));
    if (L.scarf) for (let i = 0; i < 2; i++) { this.scarf.push(new Strand(SCARF, 0.145 * this.scale)); for (const l of [this.lie, this.inner]) l.push(Array.from({ length: SCARF }, () => V())); }
    for (const q of L.swing ?? []) this.hair.push(new Strand(q.n, q.seg * (L.head ?? 1) * this.scale, 0.42));
    this.root.add(this.handL, this.handR, this.back, this.headTop);
  }
  /** The middle of the eye line, in the world. */
  eyes(o: V3) { const h = this.rig.bones[this.rig.id.head]; return this.root.localToWorld(o.set(0, (0.085 - EYE) * (this.L.head ?? 1), 0).applyQuaternion(h.quaternion).add(h.position)); }
  /** Which way the head is turned, in the world. */
  facing(o: V3) { return o.set(0, 0, 1).applyQuaternion(this.rig.bones[this.rig.id.head].quaternion).applyQuaternion(this.root.quaternion); }
  /** Changes the face. With `sec` it is a passing look, and the lasting one comes back afterwards. */
  feel(m: Feeling, sec = 0) { this.mood = m; if (sec > 0) this.moodT = sec; else { this.under = m; this.moodT = 0; } }
  private express(dt: number, qh: THREE.Quaternion, wq: THREE.Quaternion) {
    const U = this.face;
    if (this.moodT > 0 && (this.moodT -= dt) <= 0) this.mood = this.under; const T = FEEL[this.mood], N = this.now, a = 1 - Math.exp(-13 * dt); for (const k in T) (N as any)[k] += ((T as any)[k] - (N as any)[k]) * a;
    this.blinkT -= dt; if (this.blinkT < 0) this.blinkT = ((this.clock * 7.13) % 1) < 0.16 ? 0.34 : 1.7 + ((this.clock * 5.31) % 1) * 3.4; const bl = this.blinkT < 0.13 ? 0 : 1; this.lid = damp(this.lid, bl, bl ? 26 : 55, dt); this.mouth = damp(this.mouth, this.talk, 28, dt);
    // eyes hold still, then jump: small darts round whatever is being looked at
    this.dartT -= dt; if (this.dartT < 0) { const r = (n: number) => { const s = Math.sin(this.clock * n) * 437.58; return s - Math.floor(s) - 0.5; }; this.dartT = 0.5 + (r(3.1) + 0.5) * 1.9; const w = this.look ? 0.16 : 0.75; this.dart.set(r(5.7) * w, r(9.1) * w * 0.5, 0); } this.g.lerp(this.dart.clone().add(this.gaze), 1 - Math.exp(-30 * dt));
    this.paint(); U.uHeadR.value.setFromMatrix4(MR.makeRotationFromQuaternion(QR.copy(wq).multiply(qh).invert()));
  }
  /** Shows a face for the length of `fn`, for a portrait, and then puts the old one back. */
  wear<T>(f: Feeling, fn: () => T): T { const k = this.now, l = this.lid, m = this.mouth, g = this.g.clone(); this.now = { ...FEEL[f] }; this.lid = 1; this.mouth = 0; this.g.set(0, 0, 0); this.paint(); const r = fn(); this.now = k; this.lid = l; this.mouth = m; this.g.copy(g); this.paint(); return r; }
  /** A breath that can be seen. */
  puff() { const m = this.eyes(V()), f = this.facing(V()), q = this.scale; m.addScaledVector(f, 0.17 * q); m.y -= 0.075 * q; for (let i = 0; i < 4; i++) G.fx?.add({ x: m.x + f.x * i * 0.03, y: m.y, z: m.z + f.z * i * 0.03, vx: f.x * (0.26 + i * 0.13), vy: 0.04 + 0.035 * i, vz: f.z * (0.26 + i * 0.13), size: 0.03 + i * 0.011, grow: 0.1 + 0.02 * i, life: 0.95 + i * 0.16, kind: 10, hex: '#ffffff', a: 0.28, drag: 1.6, wind: 0.22 }); }
  private paint() {
    const U = this.face, K = this.L.face, N = this.now, br = this.brow, open = (K.open ?? 1) * N.open * this.lid, tk = this.mouth, mo = Math.max(N.mouth * (1 - tk * 0.4), tk * 0.72), wide = (K.mouth ?? 0.13) * N.wide * (1 - tk * 0.18 * (1 - N.mouth));
    U.uLid.value.set(open, open, N.smile, K.lid ?? 0); U.uBrow.value.x = N.lift + br * 0.5 + tk * 0.10; U.uBrow.value.y = N.slant + (K.browTilt ?? 0); U.uMouth.value.set(mo, wide, N.curve * (K.smile ?? 1), N.round); U.uGaze.value.set(clamp(this.g.x, -1, 1), clamp(this.g.y, -1, 1), N.iris, N.spark); U.uMark.value.x = (K.blush ?? 0.3) + N.blush;
  }
  /** Somewhere along the hem of the coat, or on a sleeve: where drops fall from. */
  hem(u: number) { const n = this.skirt.length; if (n && u < 0.8) return this.skirt[Math.min(n - 1, (u / 0.8) * n | 0)].p[2].clone(); return this.root.localToWorld((u < 0.9 ? this.handL : this.handR).position.clone()); }
  /** What hangs behind lies on the coat, not in it. */
  private over(p: V3, pel: V3) {
    const n = this.skirt.length; if (!n) return; const c = this.root.localToWorld(pel.clone()); if (p.y > c.y + 0.1 || p.y < c.y - this.L.coat * this.scale * 1.1) return;
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || 1e-3, a = Math.atan2(dx, dz) - this.yaw; let R = 0, sum = 0;
    for (let i = 0; i < n; i++) { const w = Math.max(0, Math.cos(a - skirtAngle(i)) - 0.55); if (w <= 0) continue; const q = this.skirt[i].p, j = p.y > q[1].y ? 0 : 1, f = clamp((p.y - q[j].y) / (q[j + 1].y - q[j].y || 1e-3)); R += w * w * Math.hypot(lerp(q[j].x, q[j + 1].x, f) - c.x, lerp(q[j].z, q[j + 1].z, f) - c.z); sum += w * w; }
    if (sum) { R = R / sum + 0.035 * this.scale; if (d < R) { p.x += (dx / d) * (R - d); p.z += (dz / d) * (R - d); } }
  }
  /** Solves the whole body for this frame. `pos` is the ground point between the feet. */
  update(dt: number, pos: V3, k = 14) {
    const P = this.pose; P.approach(this.goal, k, dt); const out = (this.clock * 0.29) % 1; this.clock += dt; if (G.era === 1 && out < 0.42 && (this.clock * 0.29) % 1 >= 0.42 && this.root.visible && (G.r?.camera.position.distanceToSquared(pos) ?? 1e9) < 500) this.puff();
    const { rig, root } = this, s = this.scale; root.position.copy(pos); root.rotation.set(0, this.yaw, 0); root.updateMatrixWorld();
    const inv = root.matrixWorld.clone().invert(), Q = () => new THREE.Quaternion(), E = (x: number, y: number, z: number) => Q().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
    const br = Math.sin(this.clock * 1.82) * 0.0075 * (1 + this.stress * 2), stoop = this.L.stoop ?? 0;
    const qp = E(P.pitch, P.yaw, P.roll), pel = V(P.x, HIP + 0.04 + P.y, P.z), qs = qp.clone().multiply(E(P.spine * 0.5 + stoop * 0.5, P.twist * 0.5, P.bend * 0.5)), qc = qp.clone().multiply(E(P.spine + stoop, P.twist, P.bend));
    // a planted foot never leaves its spot: if the leg cannot reach, the hips come down to it
    if (this.feet && this.footW > 0.6) for (const [i, w] of this.feet.entries()) if (w.down) {
      const q = w.p.clone().applyMatrix4(inv), hip = pel.clone().add(V(i ? -0.092 : 0.092, -0.04, 0).applyQuaternion(qp)), d2 = (q.x - hip.x) ** 2 + (q.z - hip.z) ** 2, m = (LEG + SHIN) * 0.999, top = q.y + Math.sqrt(Math.max(0.02, m * m - d2)); if (hip.y > top) pel.y -= hip.y - top;
    }
    const spine = pel.clone().add(V(0, 0.12, 0).applyQuaternion(qp)), chest = spine.clone().add(V(0, 0.19, 0).applyQuaternion(qs)); chest.y += br;
    const neck = chest.clone().add(V(0, 0.21, 0).applyQuaternion(qc));
    // the head turns towards whatever is interesting, within reason
    let ty = P.headY, tp = P.headP;
    if (this.look) { const d = this.look.clone().applyMatrix4(inv).sub(neck), a = Math.atan2(d.x, d.z); if (Math.abs(a) < 2.1) { ty = clamp(a, -1.15, 1.15); tp = clamp(-Math.atan2(d.y - 0.12, Math.hypot(d.x, d.z)), -0.7, 0.6); } }
    this.hy = dampAngle(this.hy, ty, 6, dt); this.hp = damp(this.hp, tp, 6, dt);
    const qh = E(this.hp + (this.look ? 0 : 0) + P.pitch * 0.35 * (P.pitch > 1 ? 0 : 1), this.hy + (this.look ? 0 : P.yaw * 0.2), P.headR + P.roll * 0.3), body = P.pitch > 0.9 || P.pitch < -0.6; if (body) qh.premultiply(qc.clone().slerp(Q(), 0.25));
    const head = neck.clone().add(V(0, 0.08, 0).applyQuaternion(qc.clone().slerp(qh, 0.5)));
    rig.set('pelvis', pel, qp); rig.set('spine', spine, qs); rig.set('chest', chest, qc); rig.set('neck', neck, qc.clone().slerp(qh, 0.5)); rig.set('head', head, qh);
    this.headTop.position.copy(head).add(V(0, 0.24, 0).applyQuaternion(qh)); this.back.position.copy(chest); this.back.quaternion.copy(qc);
    // legs
    const front = V(0, 0, 1).applyQuaternion(qp), hips: V3[] = [], knees: V3[] = [];
    for (const [i, S] of ['L', 'R'].entries()) {
      const sd = i ? -1 : 1, hip = pel.clone().add(V(sd * 0.092, -0.04, 0).applyQuaternion(qp)), f = (i ? P.fr : P.fl).clone(); let pit = i ? P.tr : P.tl, fy = 0;
      f.y += 0.09; if (P.fs > 0.001) f.lerp(f.clone().sub(V(0, HIP + 0.04, 0)).applyQuaternion(qp).add(pel), P.fs);
      if (this.feet && this.footW > 0) { const w = this.feet[i], q = w.p.clone().applyMatrix4(inv); f.lerp(q, this.footW); pit = lerp(pit, w.pitch, this.footW); fy = (w.yaw - this.yaw) * this.footW; }
      const kn = i ? P.kr : P.kl, pole = front.clone().multiplyScalar(1).add(V(sd * kn, P.ku, 0)), knee = ik(hip, f, LEG, SHIN, pole);
      rig.set('thigh' + S, hip, aim(knee.clone().sub(hip), pole)); rig.set('shin' + S, knee, aim(f.clone().sub(knee), pole)); rig.set('foot' + S, f, E(pit, fy + sd * 0.12, 0)); hips.push(hip); knees.push(knee);
    }
    // arms
    const mid = chest.clone().add(V(0, 0.15, 0).applyQuaternion(qc)), wx = SH * lerp(1, this.L.w ?? 1, 0.85), joints: V3[] = [];
    for (const [i, S] of ['L', 'R'].entries()) {
      const sd = i ? -1 : 1, sh = mid.clone().add(V(sd * wx, 0, 0).applyQuaternion(qc)), h = mid.clone().add((i ? P.hr : P.hl).clone().applyQuaternion(qc)), pole = (i ? P.er : P.el).clone().applyQuaternion(qc), elb = ik(sh, h, ARM, FORE + 0.02, pole); joints.push(sh, elb, h);
      rig.set('arm' + S, sh, aim(elb.clone().sub(sh), pole.clone().negate())); const qf = aim(h.clone().sub(elb), pole.clone().negate()); rig.set('fore' + S, elb, qf);
      const qhand = qf.clone().multiply(E(i ? P.br : P.bl, (i ? -1 : 1) * 0.3 + (i ? P.wr : P.wl), 0)); rig.set('hand' + S, h, qhand); const o = i ? this.handR : this.handL; o.position.copy(h).add(V(-sd * 0.016, -0.052, 0.006).applyQuaternion(qhand)); o.quaternion.copy(qhand);
      // fingers: two joints that close towards the palm, and a thumb that closes over them
      const gp = i ? P.gr : P.gl, c1 = -sd * lerp(0.06, 1.42, gp), c2 = -sd * lerp(0.10, 1.62, gp), p1 = h.clone().add(V(0, -0.058, 0).applyQuaternion(qhand)), q1 = qhand.clone().multiply(E(0, 0, c1)), p2 = p1.clone().add(V(0, -0.030, 0).applyQuaternion(q1)); rig.set('fg' + S, p1, q1); rig.set('ft' + S, p2, q1.clone().multiply(E(0, 0, c2))); rig.set('th' + S, h.clone().add(V(0, -0.012, 0.024).applyQuaternion(qhand)), qhand.clone().multiply(E(gp * 0.35, 0, -sd * lerp(0.12, 0.85, gp))));
    }
    this.express(dt, qh, root.quaternion); const hk = this.L.head ?? 1;
    // cloth and hair hang from the body and answer to its motion and the wind
    const W = root.matrixWorld, toW = (p: V3) => p.clone().applyMatrix4(W), wq = root.quaternion, wind = this.wind, step = Math.min(dt, 1 / 40);
    const near = !G.r || G.r.camera.position.distanceToSquared(pos) < 900;
    if (this.skirt.length) {
      const kw = knees.map(toW), hw = hips.map(toW), low = [rig.bones[rig.id.footL].position, rig.bones[rig.id.footR].position].map(toW), rad = 0.085 * s, len = this.L.coat, mid = [hw, kw, low].map((q) => q[0].clone().add(q[1]).multiplyScalar(0.5)), wide = [hw, kw, low].map((q) => q[0].distanceTo(q[1]) * 0.5), legs = V(0, -1, 0).applyQuaternion(qp).applyQuaternion(wq);
      for (let c = 0; c < COLS; c++) {
        const a = skirtAngle(c), out = V(Math.sin(a), 0, Math.cos(a)), an = pel.clone().add(V(Math.sin(a) * 0.14, 0.08, Math.cos(a) * 0.108).applyQuaternion(qp)), aw = toW(an), dw = V(out.x * 0.17, -1, out.z * 0.17).applyQuaternion(qp).normalize().applyQuaternion(wq), ow = out.clone().applyQuaternion(qp).applyQuaternion(wq), st = this.skirt[c], sh = 1 - 0.66 * this.gather; st.seg = (len / 2) * s * sh;
        if (near) st.step(step, aw, dw, wind, 3.2, 9, (p, i) => {
          for (let l = 0; l < 2; l++) { // keep the panel outside both legs
            const A = i === 1 ? hw[l] : kw[l], Bp = i === 1 ? kw[l] : low[l], d = Bp.clone().sub(A), t = clamp(p.clone().sub(A).dot(d) / d.lengthSq()), q = A.clone().addScaledVector(d, t), e = p.clone().sub(q), dist = e.dot(ow);
            if (dist < rad) p.addScaledVector(ow, (rad - dist) * 0.9);
          }
          if (this.flow > 0.01) { // a stream closes a coat
            const A = mid[i - 1], d = mid[i].clone().sub(A), t = clamp(p.clone().sub(A).dot(d) / (d.lengthSq() || 1)), q = A.clone().addScaledVector(d, t), e = p.clone().sub(q), l = e.length(), most = (i === 1 ? 0.13 : 0.115) * s + wide[i] * 0.9; if (l > most) p.addScaledVector(e, (most / l - 1) * 0.7 * this.flow);
          }
          if (this.room) this.room(p, 0.035); else if (p.y < pos.y + 0.03 && this.flow < 0.5) p.y = pos.y + 0.03;
          const low1 = (p.x - aw.x) * legs.x + (p.y - aw.y) * legs.y + (p.z - aw.z) * legs.z, least = st.seg * (i === 1 ? 0.02 : 0.12); if (low1 < least) p.addScaledVector(legs, least - low1); // it may stand out like a dancer's, but never turn over
        }, this.level);
        const m1 = st.p[1].clone().applyMatrix4(inv), m2 = st.p[2].clone().applyMatrix4(inv), fr = V(0, 0, 1).applyQuaternion(qp);
        if (!near) { m1.copy(an).add(V(out.x * 0.05, -len / 2, out.z * 0.05)); m2.copy(m1).add(V(out.x * 0.04, -len / 2, out.z * 0.04)); }
        rig.set('k' + c, an.clone().add(V(0, 0, 0)), aim(m1.clone().sub(an).add(V(-out.x * 0.035, 0, -out.z * 0.027)), fr)).scale.y = sh; rig.set('K' + c, m1, aim(m2.clone().sub(m1).add(V(-out.x * 0.035, 0, -out.z * 0.027)), fr)).scale.y = sh;
      }
    }
    if (near) for (const [i, st] of this.scarf.entries()) {
      const n = i ? 'sb' : 'sa', an = neck.clone().add(V(i ? -0.02 : 0.045, -0.01, -0.095).applyQuaternion(qc)), aw = toW(an), bk = toW(chest), rr = 0.17 * s, J = joints.map(toW), lie = this.lie[i];
      st.step(step, aw, V(0, -1, -0.25).applyQuaternion(wq), wind, 2.1, 6.5, (p, j) => {
        const d = p.clone().sub(bk); d.y = 0; const l = d.length(); if (l < rr && p.y < aw.y && p.y > pel.y * s + pos.y) p.addScaledVector(d.divideScalar(l || 1), rr - l);
        for (const [a, b, r] of LIMBS) if (outside(p, J[a], J[b], r * s)) lie[j].lerp(EN, 0.25); this.over(p, pel); if (this.room) this.room(p, 0.05); else if (p.y < pos.y + 0.04) p.y = pos.y + 0.04;
      }, this.level);
      // it lies flat on whatever it touches, and carries that turn on down to the fringe
      const pt = st.p.map((p) => p.clone().applyMatrix4(inv)), un = wq.clone().invert(), flat = V(0, 0, 1), was = V(0, -1, 0), slow = 1 - Math.exp(-11 * dt);
      for (let j = 0; j < SCARF; j++) {
        const o = (j < SCARF - 1 ? pt[j + 1].clone().sub(pt[j]) : pt[j].clone().sub(pt[j - 1])).normalize(), f = this.inner[i][j]; flat.applyQuaternion(Q().setFromUnitVectors(was, o)).sub(lie[j].clone().applyQuaternion(un)); flat.addScaledVector(o, -flat.dot(o)).normalize(); was.copy(o); lie[j].multiplyScalar(1 - Math.min(1, dt * 5));
        f.addScaledVector(o, -f.dot(o)); if (f.lengthSq() < 0.02) f.copy(flat); f.normalize(); f.applyAxisAngle(o, Math.atan2(EN.crossVectors(f, flat).dot(o), f.dot(flat)) * slow); // cloth takes a moment to turn over
        rig.set(n + j, pt[j], aim(o, f.clone().applyAxisAngle(o, Math.sin(this.clock * 2 + j) * 0.2)));
      }
    }
    for (const [i, st] of this.hair.entries()) {
      const sw = this.L.swing[i], an = head.clone().add(V(sw.at[0], sw.at[1] + 0.085, sw.at[2]).multiplyScalar(hk).applyQuaternion(qh)), dn = V(0, -1, 0).applyQuaternion(qh), ow = V(sw.at[0], 0, sw.at[2]).normalize().applyQuaternion(qh).applyQuaternion(wq), hd = toW(head.clone().add(V(0, 0.02 * hk, 0).applyQuaternion(qh))), rr = 0.112 * hk * s;
      if (near) st.step(step, toW(an), dn.clone().applyQuaternion(wq), wind, 3.4, 6, (p) => { const d = p.clone().sub(hd), q = d.dot(ow); if (d.length() < rr * 1.25 && q < rr) p.addScaledVector(ow, (rr - q) * 0.5); }, this.level); const h = st.p.map((p, j) => (near ? p.clone().applyMatrix4(inv) : an.clone().addScaledVector(dn, j * sw.seg * hk)));
      for (let j = 0; j < sw.n; j++) rig.set(`q${i}_${j}`, h[j], aim(j < sw.n - 1 ? h[j + 1].clone().sub(h[j]) : h[j].clone().sub(h[j - 1]), V(0, 0, 1).applyQuaternion(qh)));
    }
    if (rig.id.bag != null) { this.bagS.lerp(V(P.roll * 0.5, 0, P.pitch * 0.5), 0.2); rig.set('bag', pel.clone().add(V(-0.17, 0.04, 0.02).applyQuaternion(qp)), qp.clone().multiply(E(-this.bagS.z, 0, this.bagS.x))); }
  }
}
const MR = new THREE.Matrix4(), QR = new THREE.Quaternion(), EN = V();
/** What a scarf cannot hang through: the shoulders, and both arms. Joints are shoulder, elbow and wrist, left and then right. */
const LIMBS: [number, number, number][] = [[0, 3, 0.088], [0, 1, 0.084], [1, 2, 0.068], [3, 4, 0.084], [4, 5, 0.068]];
/** Moves a point out of a limb from `a` to `b`. Which way that was is left in EN. */
const outside = (p: V3, a: V3, b: V3, r: number) => {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / (dx * dx + dy * dy + dz * dz || 1)), x = p.x - a.x - dx * t, y = p.y - a.y - dy * t, z = p.z - a.z - dz * t, l = Math.hypot(x, y, z); if (l >= r || l < 1e-5) return false;
  const k = (r - l) / l; p.x += x * k; p.y += y * k; p.z += z * k; EN.set(x / l, y / l, z / l); return true;
};
