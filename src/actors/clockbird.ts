import * as THREE from 'three';
import { G } from '../core/g';
import { clamp, damp, ease, lerp, TAU, wrapPi } from '../core/math';
import { under } from '../game/stage';
import { heroPlain, type Skin } from '../render/hero';
import { Buf, Geo } from '../world/geo';
import { aim, ik, Rig, shape, Strand } from './rig';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type V3 = THREE.Vector3;
/** What a builder draws with. */
export interface Cut { g: Geo; B: Record<string, number>; S: (n: number) => number; hi: boolean }
/** Drawing one takes a while, so it is done in sittings. */
export interface BirdDef { id: string; lod: number; build: (K: Cut) => Generator<void> }
const E = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const QX = V(1, 0, 0), QY = V(0, 1, 0), QZ = V(0, 0, 1), about = (a: V3, r: number) => new THREE.Quaternion().setFromAxisAngle(a, r);

/** Where everything is screwed on: metres, lying level, beak along +z, wings out, the left side. */
export const AT = {
  /** The neck: where the spring starts, how far the middle of the head is from there, and how steeply. */ neck: V(0, 0.50, 1.48), crane: 0.96, reach: 1.72, coil: 6, head: V(0, 0.50 + 1.72 * Math.sin(0.96), 1.48 + 1.72 * Math.cos(0.96)), R: 0.96,
  /** The eyes: which way they look, how far inside the head their middle is, and how large the ball. */ eye: V(0.66, 0.17, 0.735).normalize(), deep: 0.407, ball: 0.62,
  beak: V(0, -0.16, 0.80), crest: [V(0, 0.90, 0.06), V(0.30, 0.84, 0), V(-0.30, 0.84, 0)],
  wing: V(1.02, 0.62, 0.80), elbow: V(3.07, 0.62, 1.05), wrist: V(4.82, 0.62, 0.90), fold: V(1.24, 0.36, 0.98), fingers: 7,
  tail: V(0, 0.34, -1.84), planks: 5, key: V(0, 1.10, -0.36), hip: V(0.58, -0.90, -0.22), thigh: 0.74, shank: 1.08,
  chain: V(0.40, -0.36, -1.66), link: 0.40, links: 4, /** The little door in front of its heart: the middle of it, which way it looks, and how wide. */ door: V(0, -1.24, 0.60), out: V(0, -0.994, 0.11).normalize(), gap: 0.58,
};
/** Where each finger of a wing starts. */
export const finger = (i: number) => V(AT.wrist.x + 0.06 + 0.02 * i, AT.wrist.y - 0.022 * i, AT.wrist.z + 0.14 - 0.10 * i);
/** The wing folded away: along the back, and up to the ridge, like half a roof. */
const ROOF = (() => { const a = V(0.05, -0.12, -0.99).normalize(), c = V(-0.70, 0.71, 0).addScaledVector(a, -V(-0.70, 0.71, 0).dot(a)).normalize(), n = a.clone().cross(c); return [1, -1].map((s) => { const X = V(a.x * s, a.y, a.z).multiplyScalar(s), Y = V(n.x * s, n.y, n.z), Z = V(-c.x * s, -c.y, -c.z); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); }); })();
/** What its eyes say: twenty past eight, ten past four, ten past ten. */
const FACES = [[8 + 20 / 60, 20], [4 + 10 / 60, 10], [10 + 10 / 60, 10]].map(([h, m]) => [(h / 12) * TAU, (m / 60) * TAU]);

/** A cuckoo out of a kitchen clock, as seen by somebody the size of a crumb. Wood, brass, and a spring where other birds have a neck. */
export class Clockbird {
  rig: Rig; root: THREE.Group; head = new THREE.Object3D(); yaw = 0; clock: number; rate = 5; phase = 0; look: V3 | null = null;
  /** What it would like to be doing. */
  goal = {
    /** Height of its middle above the ground, and where that is. */ alt: 2.45, x: 0, z: 0, /** Beak up; wing down; turned aside. */ pitch: 0.55, roll: 0, twist: 0,
    /** Wingbeats a second, how wide, and round what. */ beat: 1, amp: 0, dih: 0.1, sweep: 0, bend: 0, /** Wings away: a roof. */ fold: 1, /** Its fingers spread. */ fan: 1,
    /** Tail spread, and up. */ tail: 0.2, cock: 0.1, /** Neck: how steep, how much longer than it is, and how stiff. */ crane: AT.crane, ext: 0, firm: 0, nod: 0, turn: 0, tilt: 0, jaw: 0,
    /** Shutters over its eyes, how crossly they hang, and how much it smiles below them. */ lid: 0, brow: 0, low: 0, /** What time its eyes say: -1 twenty past eight, 0 ten past four, 1 ten past ten; or all of them at once. */ mood: 0, whirl: 0,
    crest: 0.2, /** Turns of the key in its back, a second. */ key: 0.25, /** The little door in front of its heart, and who lives behind it. */ door: 0, chick: 0, /** Feet on the ground; sitting on them. */ land: 1, sit: 0, /** Nothing holds the head up. */ limp: 0,
  }; cur = { ...this.goal };
  /** What it stands on, if not the ground: a height. */ perch: number | null = null; /** The head, out there on its spring, and how fast it is going. */ hp = V(); private hv = V(); private bob = 0; private bv = 0; private hands = [0, 0]; private wound = 0; private live = false;
  /** Where the head is wanted, and how much: for pecking. */ lure = V(); lureW = 0; weights: [Strand, Strand] = [new Strand(AT.links + 1, AT.link, 0.02), new Strand(AT.links + 1, AT.link, 0.02)]; tips: V3[] = [V(), V()]; /** The end of its beak. */ tip = V();
  onBeat: (k: number) => void = () => {}; ground = under;
  /** The same with fewer shingles, for far away. */ readonly lo: THREE.SkinnedMesh; private lookY = 0; private lookP = 0; private lookW = 0; private wantY = 0; private wantP = 0; private wink = 2; private was = V(); private lag = V(); private down = false; private wind = V();
  constructor(public d: BirdDef, public s = 1, seed = 1, skin?: Skin) {
    this.clock = seed * 3.1; const P = (v: V3, q = 1): [number, number, number] => [v.x * q, v.y, v.z], H = AT.head, names: Record<string, [number, number, number]> = { body: [0, 0, 0], key: P(AT.key), head: P(H), beak: [0, H.y + AT.beak.y, H.z + AT.beak.z], jaw: [0, H.y + AT.beak.y - 0.10, H.z + AT.beak.z - 0.06], heart: P(AT.door), chick: P(AT.door) };
    for (let i = 0; i < AT.coil; i++) { const l = (i / (AT.coil - 1)) * 1.06; names['k' + i] = [0, AT.neck.y + Math.sin(AT.crane) * l, AT.neck.z + Math.cos(AT.crane) * l]; } AT.crest.forEach((c, i) => { names['c' + i] = [c.x, H.y + c.y, H.z + c.z]; });
    for (let i = 0; i < AT.planks; i++) names['t' + i] = [(i - 2) * 0.05, AT.tail.y - 0.012 * Math.abs(i - 2), AT.tail.z];
    for (const [S, q] of [['L', 1], ['R', -1]] as const) {
      const e: [number, number, number] = [H.x + AT.eye.x * AT.deep * q, H.y + AT.eye.y * AT.deep, H.z + AT.eye.z * AT.deep]; for (const n of ['up', 'lo', 'hh', 'mh']) names[n + S] = e; names['w' + S + 0] = P(AT.wing, q); names['w' + S + 1] = P(AT.elbow, q); names['w' + S + 2] = P(AT.wrist, q); for (let i = 0; i < AT.fingers; i++) names['f' + S + i] = P(finger(i), q);
      names['g' + S] = P(AT.hip, q); names['a' + S] = [q * AT.hip.x, AT.hip.y - AT.thigh, AT.hip.z]; names['p' + S] = [q * AT.hip.x, AT.hip.y - AT.thigh - AT.shank, AT.hip.z]; names['d' + S] = [q * AT.gap, AT.door.y, AT.door.z]; for (let i = 0; i <= AT.links; i++) names[(i < AT.links ? 'v' + S + i : 'cone' + S)] = [q * AT.chain.x, AT.chain.y - i * AT.link, AT.chain.z];
    }
    const r = (this.rig = new Rig(names)), pen = r.geo; pen.wob = 0; r.finish(skin?.mat ?? heroPlain(), skin?.ink ?? true, undefined, () => d.build({ g: pen, B: r.id, S: (n) => n, hi: true })); this.root = r.root;
    const low = shape(function* () { const g = new Geo(); g.S = new Buf(false, true); g.wob = 0; yield* d.build({ g, B: r.id, S: (n) => Math.max(4, Math.round(n * 0.45)), hi: false }); return g.S.geometry(false); }); this.lo = new THREE.SkinnedMesh(low, skin?.mat ?? heroPlain()); this.lo.bind(r.mesh.skeleton, new THREE.Matrix4()); this.lo.frustumCulled = false; this.lo.boundingSphere = low.boundingSphere; this.lo.visible = false; r.root.add(this.lo); this.root.scale.setScalar(s); this.root.add(this.head);
  }
  set(_: string) {}
  /** Here, this instant; the head comes along. */
  place(pos: V3, yaw: number) { this.yaw = yaw; this.was.copy(pos); this.lag.set(0, 0, 0); this.live = false; for (const t of this.weights) (t as any).live = false; }
  /** Gives the head a push; it will take a while to get over it. */
  knock(x: number, y: number, z: number) { this.hv.x += x; this.hv.y += y; this.hv.z += z; }
  /** Comes down on its springs. */
  jolt(v: number) { this.bv -= v; }
  update(dt: number, pos: V3, vx: number, vz: number, yaw: number) {
    const cam = G.r.camera.position, far = Math.hypot(cam.x - pos.x, cam.y - pos.y, cam.z - pos.z) > 38 * this.d.lod; this.rig.mesh.visible = this.rig.ink!.visible = !far; this.lo.visible = far; dt = Math.min(dt, 0.1); if (dt <= 0) dt = 1e-4;
    const { s, rig, root, cur, goal } = this, t = (this.clock += dt), quick = Math.max(this.rate, 15); for (const n in cur) (cur as any)[n] += ((goal as any)[n] - (cur as any)[n]) * (1 - Math.exp(-(n === 'jaw' || n === 'lid' || n === 'brow' || n === 'low' || n === 'crest' ? quick : this.rate) * dt)); this.yaw = yaw; if (this.was.distanceToSquared(pos) > 64) this.place(pos, yaw);
    this.phase = (this.phase + dt * cur.beat) % 1; const w = this.phase * TAU, open = 1 - cur.fold, A = cur.amp * open, stroke = Math.cos(w); if (stroke < 0 && !this.down) { this.down = true; if (A > 0.14) this.onBeat(A); } else if (stroke > 0) this.down = false;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), loc = (p: V3, o = V()) => { const x = p.x - pos.x, z = p.z - pos.z; return o.set((x * cy - z * sy) / s, (p.y - pos.y) / s, (x * sy + z * cy) / s); }, out = (p: V3, o = V()) => o.set(pos.x + (p.x * cy + p.z * sy) * s, pos.y + p.y * s, pos.z + (-p.x * sy + p.z * cy) * s);
    root.position.copy(pos); root.rotation.set(0, yaw, 0); this.was.copy(pos); this.lag.set(damp(this.lag.x, vx * cy - vz * sy, 3, dt), 0, damp(this.lag.z, vx * sy + vz * cy, 3, dt));
    // ---- the body: one piece of wood, on two springs
    { const K = 150, C = 9; this.bv += (-K * this.bob - C * this.bv) * dt; this.bob = clamp(this.bob + this.bv * dt, -0.8, 0.5); }
    const air = 1 - cur.land, lean = clamp(this.lag.z * 0.035, -0.3, 0.42) * air, qB = E(-(cur.pitch - lean) + 0.04 * Math.sin(w - 0.5) * A, cur.twist, cur.roll - clamp(this.lag.x * 0.045, -0.4, 0.4) * air), c0 = V(cur.x, cur.alt + this.bob * (0.3 + 0.7 * cur.land) - Math.cos(w - 0.7) * 0.30 * A * air + 0.018 * Math.sin(t * 1.6), cur.z), on = (p: V3, q = 1, o = V()) => o.set(p.x * q, p.y, p.z).applyQuaternion(qB).add(c0); rig.set('body', c0, qB);
    this.wound += cur.key * dt * TAU; rig.set('key', on(AT.key), qB.clone().multiply(about(QY, this.wound)));
    // ---- the little door, and what is behind it
    { const N = AT.out, up = QZ.clone().addScaledVector(N, -N.z).normalize(), k = clamp(cur.door) * 2.25; for (const [S, q] of [['L', 1], ['R', -1]] as const) rig.set('d' + S, on(V(q * AT.gap, AT.door.y, AT.door.z)), qB.clone().multiply(about(up, q * k))); rig.set('heart', on(AT.door), qB.clone().multiply(about(N, 0.42 * Math.sin(t * (5.2 + 5 * cur.whirl))))); const c = clamp(cur.chick, 0, 1.2); rig.set('chick', on(AT.door.clone().addScaledVector(N, 0.50 * c - 0.2)), qB.clone().multiply(about(up, 0.3 * Math.sin(t * 2.3)))).scale.setScalar(Math.max(0.001, c)); }
    // ---- a tail of planks, and the weights
    for (let i = 0; i < AT.planks; i++) { const k = i - 2; rig.set('t' + i, on(V(k * 0.05, AT.tail.y - 0.012 * Math.abs(k), AT.tail.z)), qB.clone().multiply(E(cur.cock + 0.04 * Math.sin(t * 1.3) - 0.10 * A * Math.sin(w - 1.4) - clamp(this.lag.z * 0.012, -0.1, 0.15) - 0.05 * Math.abs(k) * cur.tail, k * (0.045 + 0.27 * cur.tail), 0))); }
    for (const [i, q] of [1, -1].entries()) {
      const S = i ? 'R' : 'L', T = this.weights[i], a = out(on(AT.chain, q)); this.wind.set(vx * -0.15 + Math.sin(t * 0.9 + i) * 0.4, 0, vz * -0.15 + Math.cos(t * 0.7 + i) * 0.4); T.step(Math.min(dt, 1 / 30), a, V(0, -1, 0), this.wind, 0.9, 11, (p, j) => { const y = this.ground(p.x, p.z) + (j === AT.links ? 0.85 : 0.08) * s; if (p.y < y && p.y > y - 3) p.y = y; });
      const front = V(0, 0, 1).applyQuaternion(qB); for (let j = 0; j < AT.links; j++) { const p = loc(T.p[j]), n = loc(T.p[j + 1]); rig.set('v' + S + j, p, aim(n.sub(p), front)); } const e = loc(T.p[AT.links]), h = e.clone().sub(loc(T.p[AT.links - 1])).normalize().add(V(0, -0.7, 0)); rig.set('cone' + S, e, aim(h, front));
    }
    // ---- the head: it is where it is; the neck does its best
    const a0 = on(AT.neck), stem = E(0, cur.twist, 0).multiply(E(-(cur.crane + (cur.pitch - lean) * 0.42), 0, 0)), way = V(0, 0, 1).applyQuaternion(stem), len = AT.reach + cur.ext, rest = a0.clone().addScaledVector(way, len); rest.y -= 1.1 * cur.limp; rest.z += 0.5 * cur.limp; const want = out(rest); if (this.lureW > 0) want.lerp(this.lure, clamp(this.lureW));
    if (!this.live) { this.live = true; this.hp.copy(want); this.hv.set(0, 0, 0); } { const f = cur.firm, W = lerp(13.5, 46, f) * (1 - 0.45 * cur.limp), D = lerp(0.13, 1, f), n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n, g = V(); for (let i = 0; i < n; i++) { g.copy(want).sub(this.hp).multiplyScalar(W * W).addScaledVector(this.hv, -2 * D * W); this.hv.addScaledVector(g, h); this.hp.addScaledVector(this.hv, h); } const m = Math.max(len + 1.6, this.lureW > 0 ? 9 : 0) * s, a = out(a0); g.copy(this.hp).sub(a); const l = g.length(), lo = 0.95 * s; if (l > m || l < lo) { g.setLength(clamp(l, lo, m)); this.hp.copy(a).add(g); this.hv.multiplyScalar(0.8); } const y = this.ground(this.hp.x, this.hp.z) + 0.92 * s; if (this.hp.y < y && this.hp.y > y - 4) { this.hp.y = y; this.hv.y = Math.abs(this.hv.y) * 0.25; } }
    // birds do not follow things with their heads: they look, and then they look again
    if (this.look) { const q = loc(this.look).sub(loc(this.hp)), l = Math.hypot(q.x, q.z), y = clamp(Math.atan2(q.x, q.z), -1.9, 1.9), p = clamp(Math.atan2(-q.y, Math.max(l, 0.3)), -0.7, 1.15); if (Math.abs(y - this.wantY) > 0.16 || Math.abs(p - this.wantP) > 0.14) { this.wantY = y; this.wantP = p; } this.lookY = damp(this.lookY, this.wantY, 13, dt); this.lookP = damp(this.lookP, this.wantP, 13, dt); this.lookW = damp(this.lookW, 1, 7, dt); } else this.lookW = damp(this.lookW, 0, 4, dt);
    const hc = loc(this.hp), off = hc.clone().sub(rest), qH = E(lerp(0.10, this.lookP, this.lookW) + cur.nod + clamp(off.z * 0.42, -0.7, 0.7) + 0.9 * cur.limp * 0.5, lerp(cur.twist + cur.turn, this.lookY + cur.turn, this.lookW), cur.tilt - clamp(off.x * 0.42, -0.7, 0.7)), hd = (p: V3) => p.clone().applyQuaternion(qH).add(hc); rig.set('head', hc, qH); this.head.position.copy(hc); this.head.quaternion.copy(qH);
    rig.set('beak', hd(AT.beak), qH.clone().multiply(about(QX, -0.34 * cur.jaw))); rig.set('jaw', hd(V(0, AT.beak.y - 0.10, AT.beak.z - 0.06)), qH.clone().multiply(about(QX, 0.62 * cur.jaw))); this.tip.copy(out(hd(V(0, AT.beak.y - 0.12, AT.beak.z + 1.12))));
    AT.crest.forEach((c, i) => rig.set('c' + i, hd(c), qH.clone().multiply(E(lerp(-0.95, 0.10, clamp(cur.crest, -0.2, 1.2)) + clamp(-off.z * 0.5, -0.5, 0.5) + 0.05 * Math.sin(t * 2.1 + i), 0, (i === 1 ? -1 : i === 2 ? 1 : 0) * (0.06 + 0.16 * cur.crest)))));
    // ---- a spring instead of a neck: from the shoulders to the back of the head, whichever way that takes it
    { const t0 = V(0, 0.45, 0.89).applyQuaternion(qB), b1 = hd(V(0, -0.62, -0.42)), t1 = V(0, 0.80, 0.60).applyQuaternion(qH), l = b1.distanceTo(a0) * 0.42, p1 = a0.clone().addScaledVector(t0, l), p2 = b1.clone().addScaledVector(t1, -l), at = (k: number) => { const m = 1 - k; return a0.clone().multiplyScalar(m * m * m).addScaledVector(p1, 3 * m * m * k).addScaledVector(p2, 3 * m * k * k).addScaledVector(b1, k * k * k); }, turn = about(QX, Math.PI / 2 - AT.crane).invert(), side = V(1, 0, 0).applyQuaternion(qB); for (let i = 0; i < AT.coil; i++) { const k = i / (AT.coil - 1), p = at(k), d = at(Math.min(1, k + 0.04)).sub(at(Math.max(0, k - 0.04))).normalize(), z = side.clone().cross(d).normalize(), x = d.clone().cross(z); rig.set('k' + i, p, new THREE.Quaternion().setFromRotationMatrix(MB.makeBasis(x, d, z)).multiply(turn)); side.copy(x); } }
    // ---- eyes: shutters, and two hands each
    if ((this.wink -= dt) < -0.14) this.wink = 1.4 + 3.4 * Math.abs(Math.sin(t * 5.3)); const shut = Math.max(cur.lid, this.wink < 0 ? Math.sin((-this.wink / 0.14) * Math.PI) : 0), m = clamp(cur.mood, -1, 1), F = m < 0 ? [FACES[1], FACES[0], -m] as const : [FACES[1], FACES[2], m] as const; for (const i of [0, 1]) { const to = F[0][i] + wrapPi(F[1][i] - F[0][i]) * ease(F[2] as number); if (cur.whirl > 0.02) this.hands[i] = wrapPi(this.hands[i] + dt * cur.whirl * (i ? 17 : -11)); if (cur.whirl < 0.5) this.hands[i] += wrapPi(to - this.hands[i]) * (1 - Math.exp(-7 * (1 - 2 * cur.whirl) * dt)); }
    for (const [S, q] of [['L', 1], ['R', -1]] as const) {
      const n = V(AT.eye.x * q, AT.eye.y, AT.eye.z), h = V(0, 1, 0).cross(n).normalize(), p = hd(n.clone().multiplyScalar(AT.deep)), roll = about(n, q * 0.42 * cur.brow); rig.set('up' + S, p, qH.clone().multiply(roll).multiply(about(h, lerp(-0.86, 0.72, clamp(shut, -0.2, 1))))); rig.set('lo' + S, p, qH.clone().multiply(about(h, lerp(0.86, 0.06, clamp(cur.low + 0.2 * shut, 0, 1))))); rig.set('hh' + S, p, qH.clone().multiply(about(n, -this.hands[0]))); rig.set('mh' + S, p, qH.clone().multiply(about(n, -this.hands[1])));
      // ---- wings: a roof when it is at home, sixteen metres of it when it is not
      const F2 = ease(clamp(cur.fold)), R = ROOF[q > 0 ? 0 : 1], ang = (k: number, lag: number) => k * A * Math.sin(w - lag), q0 = qB.clone().multiply(about(QZ, q * ((cur.dih + ang(1, 0)) * open))).multiply(about(QY, q * cur.sweep * open)).multiply(new THREE.Quaternion().slerp(R, F2)), P = on(V(lerp(AT.wing.x, AT.fold.x, F2), lerp(AT.wing.y, AT.fold.y, F2), lerp(AT.wing.z, AT.fold.z, F2)), q); rig.set('w' + S + 0, P, q0);
      const o1 = AT.elbow.clone().sub(AT.wing).lerp(V(0.66, -0.07, 0), F2), q1 = q0.clone().multiply(about(QZ, q * (ang(0.36, 0.8) + cur.bend * open))).multiply(about(QY, q * cur.sweep * 0.35 * open)), P1 = V(o1.x * q, o1.y, o1.z).applyQuaternion(q0).add(P); rig.set('w' + S + 1, P1, q1); const o2 = AT.wrist.clone().sub(AT.elbow).lerp(V(0.60, -0.07, 0), F2), q2 = q1.clone().multiply(about(QZ, q * (ang(0.40, 1.5) + cur.bend * open))).multiply(about(QY, q * cur.sweep * 0.5 * open)), P2 = V(o2.x * q, o2.y, o2.z).applyQuaternion(q1).add(P1); rig.set('w' + S + 2, P2, q2);
      const fan = clamp(cur.fan, 0, 1.15) * (1 - F2); for (let i = 0; i < AT.fingers; i++) { const r = finger(i).sub(AT.wrist), a = lerp(0.03 + 0.012 * i, lerp(-0.20, 1.22, i / (AT.fingers - 1)), fan); rig.set('f' + S + i, V(r.x * q, r.y, r.z).applyQuaternion(q2).add(P2), q2.clone().multiply(about(QZ, q * (ang(0.30, 1.9 + i * 0.07) + 0.03 * i * fan * (1 - A)))).multiply(about(QY, q * a))); }
      this.tips[q > 0 ? 0 : 1].copy(out(V(q * 3.2, 0, 0).applyQuaternion(rig.bones[rig.id['f' + S + 1]].quaternion).add(rig.bones[rig.id['f' + S + 1]].position)));
      // ---- legs
      const hip = on(AT.hip, q), high = on(V(AT.hip.x, AT.hip.y - 0.62, AT.hip.z - 1.0), q), floor = this.perch != null ? (this.perch - pos.y) / s : loc(V(0, this.ground(pos.x, pos.z), 0)).y, st = V(q * lerp(0.62, 0.72, cur.sit) + cur.x, floor, lerp(0.30, 1.25, cur.sit) + cur.z), foot = high.lerp(st, clamp(cur.land)), kn = ik(hip, foot, AT.thigh, AT.shank, V(q * 0.15, 0.1, -1)), front = V(0, 0, 1); rig.set('g' + S, hip, aim(kn.clone().sub(hip), front)); rig.set('a' + S, kn, aim(foot.clone().sub(kn), front)); rig.set('p' + S, foot, E(lerp(0.95 - cur.pitch, 0, clamp(cur.land)), q * 0.16, 0));
    }
  }
}
const MB = new THREE.Matrix4();
