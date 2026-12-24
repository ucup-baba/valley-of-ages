import * as THREE from 'three';
import { G } from '../core/g';
import { clamp, damp, dampAngle, ease, lerp, mixHex, smooth, TAU, wrapPi } from '../core/math';
import { Buf, Geo } from '../world/geo';
import { heroPlain, type Skin } from '../render/hero';
import { Rig, aim, ik, shape } from './rig';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type V3 = THREE.Vector3; type Q4 = THREE.Quaternion;
export type NeckPose = 'stand' | 'graze' | 'alert' | 'run' | 'down';

/** Measurements of a four-legged animal, metres, standing square and facing +z. */
export interface QuadDef {
  id: string; hip: number; sh: number; len: number;
  /** Legs: half width, drop from the spine to the joint, offset along z, [upper, lower, ankle height], which way the middle joint bends. */
  f: { w: number; drop: number; z: number; l: [number, number, number]; pole: number }; h: { w: number; drop: number; z: number; l: [number, number, number]; pole: number };
  neck: { n: number; seg: number; y: number; z: number }; tail: { n: number; seg: number; y: number; z: number; a: number; c: number };
  trunk?: { n: number; seg: number; y: number; z: number }; ears?: [number, number, number]; jaw?: [number, number];
  /** Neck pitch at the base, curl along it, pitch of the head. */ pose: Record<NeckPose, [number, number, number]>;
  gallop?: boolean; heavy?: boolean; stride?: number; lod?: number; /** Has eyelids, on a bone of their own called `lid`. */ lids?: boolean; /** Where somebody can sit: the bone that carries them, height and place along the back. */ saddle?: [string, number, number]; build: (K: Kit) => void;
  /** Bones of its own, where they rest; and who moves them, once the back is where it is. */ extra?: Record<string, [number, number, number]>; move?: (q: Quad, f: Frames, dt: number) => void;
}
/** Where the parts of the back are just now, in the animal's own measurements. */
export type Frames = Record<'hip' | 'mid' | 'sh' | 'head', { p: V3; q: Q4 }>;
/** What a builder draws with: pen, bone numbers, measurements, a segment count that shrinks for the distant version. */
export interface Kit { g: Geo; B: Record<string, number>; d: QuadDef; S: (n: number) => number; hi: boolean; /** Finer brush strokes for smaller coats. */ uv?: number }

/** Smooth curve through rows of numbers. */
export const spl = (r: number[][], t: number): number[] => { const n = r.length - 1, x = clamp(t) * n, i = Math.min(n - 1, x | 0), f = x - i, a = r[Math.max(0, i - 1)], b = r[i], c = r[i + 1], d = r[Math.min(n, i + 2)]; return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
type Paint = (a: number, t: number, sin: number) => void;
/** The trunk of the body: rows of [z, y, half width, height above, depth below] from rump to chest. */
export function hull(K: Kit, rows: number[][], seg: number, nv: number, o: { paint?: Paint; bump?: (a: number, z: number) => number; us?: number; vs?: number; swap?: boolean } = {}) {
  const { g, B, d } = K, H = d.len / 2; let at = -1, row: number[] = null; const ring = (v: number) => (v === at ? row : (row = spl(rows, (at = v))));
  g.surf(K.S(seg), K.S(nv), (u, v) => { const [z, y, rx, up, dn] = ring(v), a = u * TAU, s = Math.sin(a), k = 1 + (o.bump?.(a, z) ?? 0); return V(Math.cos(a) * Math.max(0, rx) * k, y + s * Math.max(0, s > 0 ? up : dn) * k, z); }, {
    close: true, flip: true, swap: o.swap, us: (o.us ?? 2) * (K.uv ?? 1), vs: (o.vs ?? d.len * 1.4) * (K.uv ?? 1), ao: (u) => lerp(0.62, 1, smooth(-0.9, 0.3, Math.sin(u * TAU))),
    color: (u, v) => { const z = ring(v)[0], a = u * TAU; if (z < 0) g.bone(B.hip, B.mid, smooth(-H, 0, z)); else g.bone(B.mid, B.sh, smooth(0, H, z)); o.paint?.(a, v, Math.sin(a)); },
  });
}
/** A tube along a chain of bones: necks run forwards, tails backwards, trunks down. */
export function chain(K: Kit, pre: string, n: number, seg: number, base: V3, dir: 'fwd' | 'back' | 'down', rad: (t: number) => [number, number], sides: number, per: number, o: { paint?: Paint; root?: number; vs?: number; us?: number; tip?: number; from?: number; swap?: boolean } = {}) {
  const { g, B } = K, L = n * seg, id = (i: number) => (i < 0 ? o.root ?? B[pre + 0] : B[pre + i]), t0 = o.from ?? 0;
  g.surf(K.S(sides), K.S(n * per), (u, v) => { const t = lerp(t0, 1, v), a = u * TAU, [rx, ry] = rad(Math.max(0, t)), tp = o.tip ?? 0.1, end = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 1 + tp) / tp) ** 2)) * (t0 < 0 ? Math.sqrt(clamp((t - t0) / (-t0 * 0.7))) : 1), x = Math.cos(a) * rx * end, y = Math.sin(a) * ry * end, p = t * L; return dir === 'fwd' ? V(base.x + x, base.y + y, base.z + p) : dir === 'back' ? V(base.x + x, base.y + y, base.z - p) : V(base.x + x, base.y - p, base.z + y); }, {
    close: true, flip: dir !== 'back', swap: o.swap, us: (o.us ?? 1.2) * (K.uv ?? 1), vs: (o.vs ?? L) * (K.uv ?? 1), color: (u, v) => { const t = lerp(t0, 1, v), x = t * n, i = clamp(Math.floor(x), 0, n - 1), f = x - i; if (f < 0.5) g.bone(id(i - 1), id(i), i === 0 && o.root == null ? 1 : 0.5 + f); else g.bone(id(i), id(Math.min(n - 1, i + 1)), i === n - 1 ? 0 : f - 0.5); o.paint?.(u * TAU, t, Math.sin(u * TAU)); },
  });
}
/** One leg, straight down from the joint; `rad` runs 0 at the top to 1 at the ankle. */
export function leg(K: Kit, which: 'f' | 'h', side: 1 | -1, rad: (t: number) => number, sides = 9, o: { paint?: (t: number) => void; flat?: number; top?: number; swap?: boolean } = {}) {
  const { g, B, d } = K, q = d[which], [a, b, k] = q.l, y0 = a + b + k, x = side * q.w, z = (which === 'f' ? 1 : -1) * (d.len / 2) + q.z, S = which + (side > 0 ? 'L' : 'R'), up = o.top ?? a * 0.25, N = K.S(12), Y = (t: number) => lerp(y0 + up, k * 0.75, t);
  g.surf(K.S(sides), N, (u, v) => { const A = u * TAU, t = v, r = rad(Math.max(0, (y0 - Y(t)) / (a + b))) * (v < 0.02 ? 0.5 : 1); return V(x + Math.cos(A) * r * (o.flat ?? 0.86), Y(t), z + Math.sin(A) * r); }, { close: true, flip: true, swap: o.swap ?? true, us: rad(0.3) * 5 * (K.uv ?? 1), vs: (a + b) * 1.2 * (K.uv ?? 1), ao: (_, v) => lerp(0.75, 1, v), color: (_, v) => { const y = Y(v); g.bone(B[S + 0], B[S + 1], smooth(b + k + (a + b) * 0.09, b + k - (a + b) * 0.09, y)); o.paint?.(v); } });
  return { x, z, ankle: k, bone: B[S + 2], up: B[S + 0], low: B[S + 1], S };
}

/** One feather: flat, pointed, a little bent. `n` is the side it shows. */
export const quill = (g: Geo, b: V3, dir: V3, n: V3, len: number, w: number, hex: string, tip = hex, bend = 0, o: { rows?: number; at?: number; fat?: number; seg?: number } = {}) => {
  const D = dir.clone().normalize(), N = n.clone().addScaledVector(D, -n.dot(D)).normalize(), S = N.clone().cross(D), th = w * (o.fat ?? 0.22); g.surf(o.seg ?? 8, o.rows ?? 7, (u, v) => { const a = u * TAU, k = Math.sin(Math.PI * clamp(0.10 + v * 0.90) ** 0.72) ** 0.8; return b.clone().addScaledVector(D, v * len).addScaledVector(S, Math.cos(a) * w * k).addScaledVector(N, Math.sin(a) * th * k + bend * v * v); }, { close: true, flip: true, us: w * 5, vs: len * 1.2, swap: true, color: (_, v) => g.color(mixHex(hex, tip, smooth((o.at ?? 0.55) - 0.06, (o.at ?? 0.55) + 0.06, v))) });
};

const OFF = { walk: [0.25, 0.75, 0, 0.5], trot: [0.5, 0, 0, 0.5], gallop: [0.5, 0.63, 0, 0.13] };
interface Foot { p: V3; from: V3; to: V3; down: boolean; t: number; off: number; pitch: number; x: number; z: number }
const X = V(), Y = V(), Z = V(), MT = new THREE.Matrix4();
/** Rotation that takes +z to `dir`, keeping x near `right`. */
const along = (dir: V3, right: V3): Q4 => { Z.copy(dir).normalize(); Y.crossVectors(Z, right); if (Y.lengthSq() < 1e-6) Y.set(0, 1, 0); Y.normalize(); X.crossVectors(Y, Z); return new THREE.Quaternion().setFromRotationMatrix(MT.makeBasis(X, Y, Z)); };
const E = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));

/** The first body made from each set of measurements. Its flock wears the same shape, so that six sheep cost no more to make than one. */
const MADE = new WeakMap<QuadDef, Quad>();
/** A four-legged animal: where its feet are, how its back carries, what its neck is doing. */
export class Quad {
  rig: Rig; root: THREE.Group; feet: Foot[] = []; phase = 0; v = 0; yaw = 0; clock: number; head = new THREE.Object3D(); crown = new THREE.Object3D(); mouth = new THREE.Object3D(); /** Moves with the back; its origin is on the skin. */ saddle = new THREE.Object3D();
  /** What it would like to be doing. */ goal = { np: 0, nc: 0, hp: 0, ny: 0, sit: 0, lie: 0, rear: 0, tail: 0, wag: 0.2, jaw: 0, ear: 0, trunk: 0, crouch: 0, roll: 0, hop: 0, /** Front end down, tail up: come and play. */ bow: 0, /** Left front paw to the mouth. */ paw: 0, /** Eyes shut. */ lid: 0, /** Turned at the waist. */ twist: 0, /** Wings, if any: folded or spread, and beating. */ wing: 0, flap: 0, /** Whatever goes round, goes round this fast. */ spin: 0, /** Feet up off the ground, for going on wheels or on nothing. */ tuck: 0 }; /** Metres walked, for things on wheels. */ went = 0; cur = { ...this.goal };
  look: V3 | null = null; /** World point the head should be at, and how much it insists. */ reach: V3 | null = null; reachW = 0; hands: [V3, V3] | null = null; /** Where a front foot has better things to do than stand: the place, and how much it is there. */ claw: [V3, V3] = [V(), V()]; clawW: [number, number] = [0, 0]; private wink = 3; rate = 3.2;
  ground = (x: number, z: number) => { const h = G.terrain.h(x, z); return G.iceY != null && h < G.iceY ? G.iceY : h; };
  onStep: (i: number, v: number, p: V3) => void = () => {}; /** Off the ground: the feet go with the body. */ air = false; private airK = 0; private gf = 0; private gh = 0; private lastYaw = 0; private turn = 0; private bobA = 0; private lo: THREE.SkinnedMesh; private limF = 0; private limH = 0; private seedd: number; private skip = 0; private acc = 0;
  constructor(public d: QuadDef, public s = 1, seed = 1, skin?: Skin) {
    this.seedd = seed; this.clock = seed * 5.31; const names: Record<string, [number, number, number]> = { hip: [0, d.hip, -d.len / 2], mid: [0, (d.hip + d.sh) / 2, 0], sh: [0, d.sh, d.len / 2] }, nb = [d.sh + d.neck.y, d.len / 2 + d.neck.z];
    for (let i = 0; i < d.neck.n; i++) names['n' + i] = [0, nb[0], nb[1] + i * d.neck.seg]; const hz = nb[1] + d.neck.n * d.neck.seg; names.head = [0, nb[0], hz]; if (d.jaw) names.jaw = [0, nb[0] + d.jaw[0], hz + d.jaw[1]]; if (d.lids) names.lid = [0, nb[0], hz]; if (d.ears) { names.eL = [d.ears[0], nb[0] + d.ears[1], hz + d.ears[2]]; names.eR = [-d.ears[0], nb[0] + d.ears[1], hz + d.ears[2]]; }
    for (let i = 0; i < d.tail.n; i++) names['t' + i] = [0, d.hip + d.tail.y, -d.len / 2 - d.tail.z - i * d.tail.seg]; if (d.trunk) for (let i = 0; i < d.trunk.n; i++) names['k' + i] = [0, nb[0] + d.trunk.y - i * d.trunk.seg, hz + d.trunk.z];
    for (const w of ['f', 'h'] as const) for (const sd of [1, -1]) { const q = d[w], [a, b, k] = q.l, S = w + (sd > 0 ? 'L' : 'R'), z = (w === 'f' ? 1 : -1) * (d.len / 2) + q.z; names[S + 0] = [sd * q.w, a + b + k, z]; names[S + 1] = [sd * q.w, b + k, z]; names[S + 2] = [sd * q.w, k, z]; this.feet.push({ p: V(), from: V(), to: V(), down: true, t: 1, off: 0, pitch: 0, x: sd * q.w * (d.heavy ? 1 : 0.92), z }); }
    Object.assign(names, d.extra); const r = (this.rig = new Rig(names)); this.feet.forEach((f, i) => (f.off = OFF.walk[i])); const like = (skin?.like ?? MADE.get(d)) as Quad | undefined; if (!like) MADE.set(d, this); const pen = r.geo; pen.wob = 0; r.finish(skin?.mat ?? heroPlain(), skin?.ink ?? true, like?.rig, () => d.build({ g: pen, B: r.id, d, S: (n) => n, hi: true })); this.root = r.root;
    const low = like?.lo.geometry ?? shape(() => { const lg = new Geo(); lg.S = new Buf(false, true); d.build({ g: lg, B: r.id, d, S: (n) => Math.max(4, Math.round(n * 0.5)), hi: false }); return lg.S.geometry(false); }); this.lo = new THREE.SkinnedMesh(low, skin?.mat ?? heroPlain()); this.lo.bind(r.mesh.skeleton, new THREE.Matrix4()); this.lo.frustumCulled = false; this.lo.boundingSphere = low.boundingSphere; this.lo.visible = false; r.root.add(this.lo);
    this.root.scale.setScalar(s); this.root.add(this.head, this.crown, this.mouth, this.saddle); this.set('stand', true);
  }
  set(p: NeckPose, now = false) { const [a, b, c] = this.d.pose[p]; this.goal.np = a; this.goal.nc = b; this.goal.hp = c; if (now) Object.assign(this.cur, this.goal); }
  private rest(i: number, pos: V3, yaw: number, o: V3) { const f = this.feet[i], c = Math.cos(yaw), s = Math.sin(yaw), sit = this.cur.sit, z = (f.z + (i > 1 ? sit * this.d.len * 0.42 : 0)) * this.s, x = f.x * (1 + (i > 1 ? sit * 0.35 : 0)) * this.s; o.set(pos.x + c * x + s * z, 0, pos.z - s * x + c * z); o.y = this.ground(o.x, o.z); return o; }
  place(pos: V3, yaw: number) { this.yaw = this.lastYaw = yaw; this.feet.forEach((f, i) => { this.rest(i, pos, yaw, f.p); f.down = true; f.t = 1; f.pitch = 0; }); this.gf = this.gh = 0; }

  update(dt: number, pos: V3, vx: number, vz: number, yaw: number) {
    const cam = G.r.camera.position, dist = Math.hypot(cam.x - pos.x, cam.z - pos.z) / Math.max(1, this.d.lod ?? 1), far = dist > 38; this.rig.mesh.visible = !far; this.rig.ink.visible = !far; this.lo.visible = far && dist < 230;
    // far away, one careful step in three looks the same as three
    this.acc += dt; if (dist > 60 && ++this.skip % (dist > 110 ? 4 : 2)) { this.root.position.copy(pos); return; } dt = Math.min(this.acc, 0.12); this.acc = 0;
    const { d, s, rig, root, cur, goal } = this, k = 1 - Math.exp(-this.rate * dt); this.clock += dt; const t = this.clock; for (const n in cur) (cur as any)[n] += ((goal as any)[n] - (cur as any)[n]) * k;
    if (this.feet[0].p.distanceToSquared(pos) > (d.len * s * 4 + 6) ** 2) this.place(pos, yaw); this.yaw = yaw; const yr = clamp(wrapPi(yaw - this.lastYaw) / Math.max(dt, 1e-3), -3, 3); this.lastYaw = yaw; this.turn = damp(this.turn, clamp(yr * 0.22, -0.4, 0.4), 5, dt);
    // ---- feet
    const v = (this.v = Math.hypot(vx, vz)), hh = d.hip * s, Fr = (v * v) / (9.8 * hh), moving = v > 0.05, stride = Math.max(0.55, (d.stride ?? 2.15) * Math.max(Fr, 0.004) ** 0.3) * hh, duty = Math.min(clamp(0.66 - 0.18 * Math.log10(Math.max(Fr, 1e-3) / 0.1), d.gallop ? 0.24 : 0.42, 0.78), (1.02 * (d.f.l[0] + d.f.l[1]) * s) / stride), T = moving ? stride / v : 1, gait = d.gallop && Fr > 2.2 ? 'gallop' : !d.heavy && Fr > 0.55 ? 'trot' : 'walk';
    if (moving) this.phase = (this.phase + dt / T) % 1; let air = 0; for (const f of this.feet) if (!f.down) air++; let gF = 0, gH = 0, limF = 99, limH = 99; const tmp = V();
    const aloft = this.air || goal.tuck > 0.5; this.airK = damp(this.airK, aloft ? 1 : 0, aloft ? 30 : 16, dt); this.feet.forEach((f, i) => {
      if (aloft) { this.rest(i, pos, yaw, f.p); f.p.y = pos.y; f.down = false; f.t = 0; f.from.copy(f.p); f.pitch = damp(f.pitch, 0.6, 8, dt); return; }
      f.off = (f.off + clamp(wrapPi((OFF[gait][i] - f.off) * TAU) / TAU, -dt * 0.9, dt * 0.9) + 1) % 1; const reachy = d[i < 2 ? 'f' : 'h'].l;
      if (moving) {
        const ph = (this.phase + f.off) % 1;
        if (ph < duty) { if (!f.down) { f.down = true; f.p.copy(f.to); f.p.y = this.ground(f.p.x, f.p.z); this.onStep(i, v, f.p); } f.t = 1; f.pitch = smooth(0.62, 1, ph / duty) * 0.55; }
        else { if (f.down) { f.down = false; f.from.copy(f.p); } const q = (ph - duty) / (1 - duty), left = (1 - ph) * T, ahead = duty * T * 0.46; f.t = q; this.rest(i, pos, yaw + yr * left * 0.5, f.to); f.to.x += vx * (left + ahead); f.to.z += vz * (left + ahead); f.to.y = this.ground(f.to.x, f.to.z); f.p.lerpVectors(f.from, f.to, lerp(q, ease(q), 0.7)); f.p.y += Math.sin(Math.PI * q ** 0.85) * (reachy[0] + reachy[1]) * s * clamp(0.1 + Fr * 0.09, 0.1, 0.24) * (d.heavy ? 0.75 : 1); f.pitch = lerp(1.0, -0.15, smooth(0, 0.8, q)); }
      } else {
        const r = this.rest(i, pos, yaw, tmp.clone()); f.pitch *= 1 - Math.min(1, dt * 10);
        if (f.t >= 1) { f.down = true; const off = Math.hypot(f.p.x - r.x, f.p.z - r.z); if (off > 0.13 * hh && air < 1) { f.from.copy(f.p); f.t = 0; air++; } else if (off < 0.04 * hh) f.p.y += (r.y - f.p.y) * Math.min(1, dt * 8); }
        else { f.t = Math.min(1, f.t + dt / lerp(0.24, 0.6, clamp(hh / 4))); f.p.lerpVectors(f.from, r, ease(f.t)); f.p.y += Math.sin(Math.PI * f.t) * 0.1 * hh; if (f.t >= 1) { f.p.copy(r); this.onStep(i, 0.3, f.p); } }
      }
      const gy = (this.ground(f.p.x, f.p.z) - pos.y) / s / 2; if (i < 2) gF += gy; else gH += gy;
    });
    this.gf = damp(this.gf, gF, 7, dt); this.gh = damp(this.gh, gH, 7, dt); root.position.copy(pos); root.rotation.set(0, yaw, 0); root.updateMatrixWorld(); const cy = Math.cos(yaw), sy = Math.sin(yaw), loc = (p: V3, o = V()) => { const x = p.x - pos.x, z = p.z - pos.z; return o.set((x * cy - z * sy) / s, (p.y - pos.y) / s, (x * sy + z * cy) / s); };
    // ---- the back: as high as the standing legs allow
    const mvK = smooth(0.05, 0.6, Fr ** 0.5), gal = gait === 'gallop' ? 1 : 0; this.bobA = damp(this.bobA, gal, 4, dt); const w2 = Math.sin((this.phase + 0.1) * TAU * 2), gw = Math.sin((this.phase + 0.18) * TAU), low = cur.crouch * 0.3, ankles = this.feet.map((f) => { const p = loc(f.p), q = d[f.z > 0 ? 'f' : 'h']; p.y += q.l[2] * Math.cos(f.pitch) + (f.pitch > 0 ? Math.sin(f.pitch) * q.l[2] * 0.4 : 0); return p; });
    let hy = d.hip * (1 - low - cur.lie * 0.52 - cur.sit * 0.56) + this.gh + w2 * d.hip * 0.012 * mvK + gw * d.hip * 0.05 * this.bobA + cur.hop, syy = d.sh * (1 - low - cur.lie * 0.5 - cur.bow * 0.42) + this.gf + (this.bobA > 0.1 ? -gw : w2) * d.sh * lerp(0.012, 0.045, this.bobA) * mvK + cur.hop;
    ankles.forEach((p, i) => { if (!this.feet[i].down || (i < 2 && this.clawW[i] > 0.05)) return; const q = d[i < 2 ? 'f' : 'h'], L = (q.l[0] + q.l[1]) * 0.997, sd = i % 2 ? -1 : 1, jx = sd * q.w, jz = (i < 2 ? 1 : -1) * (d.len / 2) + q.z, m = p.y + Math.sqrt(Math.max(0.01, L * L - (p.x - jx) ** 2 - (p.z - jz) ** 2)) + q.drop; if (i < 2) limF = Math.min(limF, m); else limH = Math.min(limH, m); });
    this.limF = Math.min(limF, damp(this.limF, limF, 9, dt)); this.limH = Math.min(limH, damp(this.limH, limH, 9, dt)); if (cur.sit < 0.05 && cur.lie < 0.05 && cur.hop < 0.01 && cur.bow < 0.05 && !aloft) { hy = Math.min(hy, this.limH); syy = Math.min(syy, this.limF); }
    const breathe = Math.sin(t * (d.heavy ? 0.9 : 1.7)) * d.sh * 0.004, sway = Math.sin(this.phase * TAU) * 0.035 * mvK * (d.heavy ? 1.3 : 1), rollB = sway - this.turn * clamp(v * 0.06, 0, 0.35) + cur.roll, hipC = V(0, hy, -d.len / 2), pitch = Math.atan2(syy - hy, d.len) + cur.rear, shC = hipC.clone().add(V(0, Math.sin(pitch) * d.len, Math.cos(pitch) * d.len)); shC.y += breathe;
    const qB = E(-pitch, 0, rollB), qHip = E(-pitch, -this.turn * 0.5 + sway * 0.8 - cur.twist * 0.5, rollB + sway * 0.6), qSh = E(-pitch, this.turn * 0.5 - sway * 0.8 + cur.twist * 0.5, rollB - sway * 0.6), midC = hipC.clone().lerp(shC, 0.5); midC.y += breathe * 1.5 + (this.bobA * -w2 * 0.02 + cur.sit * 0.03) * d.hip;
    rig.set('hip', hipC, qHip); rig.set('mid', midC, qB); rig.set('sh', shC, qSh);
    // ---- neck and head
    const N = d.neck.n, nb = V(0, d.neck.y, d.neck.z).applyQuaternion(qSh).add(shC), run = clamp(Fr - 0.4) * (d.gallop ? 0.7 : 0.35), P = d.pose, np = lerp(cur.np, P.run[0], run) + Math.sin(this.phase * TAU * 2 + 0.6) * 0.03 * mvK + pitch * 0.35 * (cur.rear > 0.05 ? 1.6 : 1), nc = lerp(cur.nc, P.run[1], run); let ny = this.turn * 1.4 + cur.ny, hp = lerp(cur.hp, P.run[2], run) + Math.sin(t * 0.37 + this.seedd) * 0.04, hyw = 0;
    if (this.look) { const q = loc(this.look).sub(nb), a = Math.atan2(q.x, q.z); if (Math.abs(a) < 2.4) { this.lookY = dampAngle(this.lookY, clamp(a, -1.5, 1.5), 3.5, dt); const top = nb.y + Math.sin(np) * N * d.neck.seg; this.lookP = damp(this.lookP, clamp(Math.atan2(q.y - (top - nb.y), Math.hypot(q.x, q.z)), -0.9, 0.6), 3.5, dt); this.lookW = damp(this.lookW, 1, 3, dt); } else this.lookW = damp(this.lookW, 0, 3, dt); } else this.lookW = damp(this.lookW, 0, 2.5, dt);
    ny = lerp(ny, this.lookY * (N > 4 ? 0.9 : 0.6), this.lookW); hyw = this.lookY * (N > 4 ? 0.1 : 0.4) * this.lookW; hp = lerp(hp, this.lookP, this.lookW * 0.85);
    const pts = [nb.clone()]; for (let i = 0; i < N; i++) { const a = np + (N > 1 ? nc * (i / (N - 1) - 0.5) : 0) + (N > 4 ? Math.sin(t * 0.5 - i * 0.5) * 0.012 : 0), b = ny * ((i + 1) / N) * (N > 4 ? 1.1 : 1) + this.turn * 0.5; pts.push(pts[i].clone().add(V(Math.sin(b) * Math.cos(a), Math.sin(a), Math.cos(b) * Math.cos(a)).multiplyScalar(d.neck.seg))); }
    if (this.reach && this.reachW > 0.001) { const tg = loc(this.reach), Q = pts.map((p) => p.clone()); for (let it = 0; it < 6; it++) { Q[N].copy(tg); for (let i = N - 1; i >= 0; i--) Q[i].sub(Q[i + 1]).setLength(d.neck.seg).add(Q[i + 1]); Q[0].copy(nb); for (let i = 1; i <= N; i++) Q[i].sub(Q[i - 1]).setLength(d.neck.seg).add(Q[i - 1]); } const w = ease(this.reachW); for (let i = 1; i <= N; i++) pts[i].lerp(Q[i], w); for (let i = 1; i <= N; i++) pts[i].sub(pts[i - 1]).setLength(d.neck.seg).add(pts[i - 1]); }
    const right = V(Math.cos(ny * 0.6), 0, -Math.sin(ny * 0.6)); for (let i = 0; i < N; i++) rig.set('n' + i, pts[i], along(pts[i + 1].clone().sub(pts[i]), right));
    const hd = pts[N], qH = E(-hp, ny + hyw, rollB * 0.4 + cur.roll * 0.3); rig.set('head', hd, qH); this.head.position.copy(hd); this.head.quaternion.copy(qH); const on = (x: number, y: number, z: number) => V(x, y, z).applyQuaternion(qH).add(hd);
    if (d.lids) { if ((this.wink -= dt) < -0.16) this.wink = 2 + 3.5 * Math.abs(Math.sin(t * 7.3)); rig.set('lid', hd, qH).scale.setScalar(lerp(0.80, 1, Math.max(clamp(cur.lid), this.wink < 0 ? 1 : 0))); }
    if (d.jaw) rig.set('jaw', on(0, d.jaw[0], d.jaw[1]), qH.clone().multiply(E(cur.jaw * 0.5, 0, 0)));
    if (d.ears) for (const sd of [1, -1]) { const fl = Math.max(0, Math.sin(t * 0.8 + sd * 1.7 + this.seedd) - 0.93) * 9 * Math.sin(t * 22), w = d.trunk ? Math.sin(t * 1.1) * 0.2 + 0.1 : 0; rig.set(sd > 0 ? 'eL' : 'eR', on(sd * d.ears[0], d.ears[1], d.ears[2]), qH.clone().multiply(E(cur.ear * -0.9 + fl * 0.25, sd * (w + run * 0.5), sd * fl * 0.3))); }
    if (d.trunk) { const K = d.trunk; let p = on(0, K.y, K.z); const f = V(Math.sin(ny + hyw), 0, Math.cos(ny + hyw)), r = V(f.z, 0, -f.x); for (let i = 0; i < K.n; i++) { const q = i / (K.n - 1), a = lerp(lerp(0.32, -0.42, q), lerp(0.7, 2.7, q), cur.trunk) + Math.sin(t * 1.2 - i * 0.6 + this.seedd) * 0.07 - run * 0.2, side = Math.sin(t * 0.7 - i * 0.5) * 0.09 * (1 + mvK) - this.turn * 0.3 * q, dv = f.clone().multiplyScalar(Math.sin(a)).add(V(0, -Math.cos(a), 0)).addScaledVector(r, side).normalize(); rig.set('k' + i, p, aim(dv, f)); p = p.clone().addScaledVector(dv, K.seg); } this.mouth.position.copy(p); }
    if (d.move) { this.went += (v + cur.spin) * dt / s; d.move(this, { hip: { p: hipC, q: qHip }, mid: { p: midC, q: qB }, sh: { p: shC, q: qSh }, head: { p: hd, q: qH } }, dt); }
    // ---- tail
    { const K = d.tail; let p = V(0, K.y, -K.z).applyQuaternion(qHip).add(hipC); const wag = Math.sin(t * lerp(1.6, 13, cur.wag)) * lerp(0.1, 0.5, cur.wag); for (let i = 0; i < K.n; i++) { const q = (i + 1) / K.n, a = K.a + K.c * q + cur.tail * (0.4 + q) + run * 0.25 - pitch * 0.4 + cur.sit * 0.3, b = -this.turn * 1.4 * q + wag * (0.35 + q) + Math.sin(this.phase * TAU - i * 0.55) * 0.07 * mvK + Math.sin(t * 0.7 - i * 0.6) * 0.05, dv = V(Math.sin(b) * Math.cos(a), Math.sin(a), -Math.cos(b) * Math.cos(a)); rig.set('t' + i, p, along(dv.clone().negate(), V(Math.cos(b), 0, Math.sin(b)))); p = p.clone().addScaledVector(dv, K.seg); } }
    // ---- legs
    const fz = V(0, 0, 1).applyQuaternion(E(0, 0, 0)); for (let i = 0; i < 4; i++) { const w = i < 2 ? 'f' : 'h', q = d[w], sd = i % 2 ? -1 : 1, S = w + (sd > 0 ? 'L' : 'R'), C = i < 2 ? shC : hipC, Qc = i < 2 ? qSh : qHip, j = V(sd * q.w, -q.drop, q.z).applyQuaternion(Qc).add(C); let a = ankles[i]; if (i === 0 && cur.paw > 0.02) a = a.clone().lerp(on(0.01, -0.05, d.neck.seg * 0.35), smooth(0.02, 0.8, cur.paw)); if (i < 2 && cur.bow > 0.05) a = a.clone().add(V(0, 0, d.len * 0.24 * cur.bow));
      if (i < 2 && cur.rear > 0.05) { const w1 = smooth(0.05, 0.4, cur.rear), g = this.hands ? loc(this.hands[i]) : j.clone().add(V(sd * 0.05, -(q.l[0] + q.l[1]) * 0.72, (q.l[0] + q.l[1]) * 0.35 + Math.sin(t * 2 + i) * 0.05)); a = a.clone().lerp(g, w1); } if (cur.hop > 0.02 || this.airK > 0.01) { const w1 = Math.max(smooth(0.02, 0.3, cur.hop / d.hip), this.airK), g = j.clone().add(V(0, -(q.l[0] + q.l[1]) * lerp(0.8, 0.12, cur.tuck), (i < 2 ? 0.25 : -0.3) * d.hip * (1 + cur.tuck * 0.9))); a = a.clone().lerp(g, w1); }
      if (i < 2 && this.clawW[i] > 0.01) a = a.clone().lerp(loc(this.claw[i]), smooth(0, 1, this.clawW[i]));
      const pole = V(sd * 0.08, 0, q.pole), kn = ik(j, a, q.l[0], q.l[1], pole); rig.set(S + 0, j, aim(kn.clone().sub(j), fz)); rig.set(S + 1, kn, aim(a.clone().sub(kn), fz)); rig.set(S + 2, a, E(this.feet[i].pitch, 0, 0)); }
    if (d.saddle) { const [n, y, z] = d.saddle, i = rig.id[n], b = rig.bones[i], o = rig.rest[i]; this.saddle.position.set(0, y - o.y, z - o.z).applyQuaternion(b.quaternion).add(b.position); this.saddle.quaternion.copy(b.quaternion); }
    const cr = (d as any).crown as [number, number, number] | undefined; if (cr) { this.crown.position.copy(on(...cr)); this.crown.quaternion.copy(qH); } if (!d.trunk) this.mouth.position.copy(on(0, -0.02, d.neck.seg * 0.8));
  }
  private lookY = 0; private lookP = 0; private lookW = 0;
  /** World position of the head joint. */
  headAt(o = V()) { return this.head.getWorldPosition(o); }
}
