import * as THREE from 'three';
import { emit, G, on } from '../core/g';
import { inp } from '../core/input';
import { tx, type Tx } from '../core/i18n';
import { clamp, damp, dampAngle, lerp, smooth, TAU, turnTo, wrapPi } from '../core/math';
import { settings } from '../core/settings';
import { save, touch } from '../core/state';
import type { Beast } from '../actors/beast';
import type { Crab } from '../actors/crab';
import { Rig } from '../actors/rig';
import { heroPlain } from '../render/hero';
import { U } from '../render/uniforms';
import { groundAt, pushOut, type Col, type Colliders } from '../world/colliders';
import type { Colossus } from './colossus';
import type { Foe } from './foes';
import type { Giant } from './giants';
import { HIGH } from './colossus';
import { act } from './interact';
import type { Win } from './moves';
import type { Seat } from './player';

type V3 = THREE.Vector3; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), N = V();
export interface CrabRec { c: Crab; pos: V3; yaw: number; dir: number; t: number; v: number; s: number; cols: Col[]; led?: { x: number; z: number; yaw: number } | null; /** Which way it means to face, once something was in the way. */ to?: number | null }
/** Whatever can be sat on: a four-legged animal, or the crab. */
type Back = Beast | CrabRec; const isCrab = (b: Back): b is CrabRec => 'c' in b;

export interface MountDef {
  /** One of the six very large ones, which know their own tricks. */ giant?: boolean; /** Goes on the water as others go on the ground. */ swims?: boolean;
  id: string; era: number; label: Tx; who: () => Back[]; /** How near one has to be, and how wide it is. */ reach: number; r: number; /** From the middle to the chest, for walls. */ nose: number;
  walk: number; run: number; /** Quickness off the mark. */ acc: number; /** Turning, radians a second, standing and at a run. */ turn: [number, number]; /** Leap, and how fast it comes down again. */ vy: number; g: number; /** Wades this deep. */ wade: number; /** Will jump down this far. */ drop: number; /** Steepest bank it will go up. */ climb: number;
  cam: number; eye: number; h: number; /** Sits this much further forward, or back. */ z?: number; legs: [number, number, number, number]; grip: [number, number, number]; hop: [number, number]; /** Half width and depth of the back under the coat. */ back: [number, number]; /** Leaning at a run, and how lively it is to sit on. */ lean: number; bob: number;
  /** How it lets somebody up. */ up: 'step' | 'bow' | 'low' | 'trunk' | 'kneel' | 'hand'; /** Shakes the ground. */ big?: boolean; reins?: boolean; /** What it says when pleased. */ voice: string;
  /** Its own argument: how long it takes, when it lands, how soon again. */ blow: { dur: number; at: number; rest: number };
}
const steedy = (k: 'horse' | 'elephant' | 'stag') => () => (G.cast[k] ? [G.cast[k] as Beast] : []);
/** One broad back, or several, in every age. */
export const MOUNTS: MountDef[] = [
  { id: 'trike', era: 0, label: tx('Ride the three-horn', 'Naiki si tanduk tiga'), who: () => G.cast.trikes.slice(0, 2), reach: 3.5, r: 1.15, nose: 1.5, walk: 3, run: 7.6, acc: 1.2, turn: [1.9, 1.15], vy: 4.6, g: 16, wade: 1.05, drop: 4, climb: 0.8, cam: 1.5, eye: 0.85, h: 0.13, legs: [0.56, -0.50, 0.20, 0.72], grip: [0.17, -0.22, 0.40], hop: [0.85, 0.75], back: [0.62, 0.62], lean: 0.32, bob: 0.035, up: 'bow', big: true, voice: 'trike', blow: { dur: 1.25, at: 0.12, rest: 1.5 } },
  { id: 'mammoth', era: 1, label: tx('Ride the mammoth', 'Naiki mammoth'), who: () => G.cast.mammoths, reach: 4, r: 1.25, nose: 1.45, walk: 2.9, run: 6.2, acc: 1, turn: [1.5, 0.95], vy: 3.9, g: 16, wade: 1.3, drop: 4, climb: 0.85, cam: 1.8, eye: 0.85, h: 0.12, legs: [0.50, -0.52, 0.16, 0.6], grip: [0.15, -0.36, 0.34], hop: [0.95, 0.9], back: [0.60, 0.7], lean: 0.2, bob: 0.04, up: 'trunk', big: true, voice: 'mammoth', blow: { dur: 1.7, at: 0.98, rest: 1.6 } },
  { id: 'horse', era: 2, label: tx('Ride Biscuit', 'Naiki Biscuit'), who: steedy('horse'), reach: 2.3, r: 0.5, nose: 0.95, walk: 5.2, run: 11.5, acc: 1.7, turn: [3.3, 2.1], vy: 6.4, g: 15, wade: 0.8, drop: 6, climb: 0.95, cam: 1.22, eye: 0.85, h: 0.12, legs: [0.385, -0.60, 0.03, 0.34], grip: [0.085, -0.30, 0.33], hop: [0.6, 0.42], back: [0.40, 0.50], lean: 0.55, bob: 0.06, up: 'step', reins: true, voice: 'horse', blow: { dur: 1.15, at: 0.62, rest: 0.9 } },
  { id: 'elephant', era: 3, label: tx('Ride Marigold', 'Naiki Marigold'), who: steedy('elephant'), reach: 3.7, r: 1.05, nose: 1.4, walk: 3, run: 6.6, acc: 1.05, turn: [1.7, 1.05], vy: 3.9, g: 16, wade: 1.35, drop: 4, climb: 0.8, cam: 1.7, eye: 0.85, h: 0.14, z: -0.16, legs: [0.40, -0.50, -0.02, 0.78], grip: [0.12, -0.30, 0.40], hop: [0.95, 0.9], back: [0.58, 0.7], lean: 0.16, bob: 0.035, up: 'trunk', big: true, voice: 'elephant', blow: { dur: 1.9, at: 0.5, rest: 1.2 } },
  { id: 'stag', era: 4, label: tx('Ride the old stag', 'Naiki rusa tua'), who: steedy('stag'), reach: 2.4, r: 0.55, nose: 0.9, walk: 5.6, run: 12.5, acc: 1.7, turn: [3.2, 2.0], vy: 8.6, g: 12.5, wade: 0.95, drop: 14, climb: 1.35, cam: 1.25, eye: 0.85, h: 0.12, legs: [0.34, -0.56, 0.14, 0.42], grip: [0.11, -0.26, 0.36], hop: [0.65, 0.45], back: [0.32, 0.42], lean: 0.6, bob: 0.06, up: 'bow', voice: 'deer', blow: { dur: 0.95, at: 0.34, rest: 0.9 } },
  { id: 'crab', era: 5, label: tx('Ride the great crab', 'Naiki kepiting raksasa'), who: () => G.cast.crabs.filter((k: CrabRec) => k.s > 2), reach: 3.6, r: 1.5, nose: 0, walk: 3.4, run: 7.2, acc: 2.1, turn: [2.1, 1.5], vy: 6.8, g: 15, wade: 1.3, drop: 6, climb: 1.1, cam: 1.55, eye: 0.7, h: 0.13, legs: [0.17, 0.05, 0.36, 0.95], grip: [0.20, -0.42, 0.26], hop: [0.9, 0.9], back: [0, 0], lean: 0.1, bob: 0.03, up: 'low', big: true, voice: 'crab', blow: { dur: 0.95, at: 0.42, rest: 0.9 } },
];
/** How a ride stands, for somebody who cannot see it from where they are: a body, where it is going, and how far through whatever it is up to. */
export interface Going { q: any; pos: V3; yaw: number; vel: V3; v: number; stage: number; air: boolean; blow: number }
const DUST = ['#c9a878', '#ffffff', '#cbb98f', '#e6ecdf', '#d9c48f', '#e2bfa6'];
type St = 'free' | 'greet' | 'lift' | 'ride'; const STAGES: St[] = ['greet', 'lift', 'ride'];

/**
 * Riding, for everybody who is not the matriarch. The animal stays the animal: it leans into its turns, minds walls,
 * deep water and steep banks, and takes a moment to get going. Whoever sits on it goes where its back goes.
 */
export class Mounts {
  st: St = 'free'; t = 0; def: MountDef | null = null; who: Back | null = null; private seat: Seat | null = null; private ground: ((x: number, z: number) => number) | null = null; private was: boolean[] = [];
  /** Forwards, and up. */ v = 0; vy = 0; air = false; private vel = V(); private yaw = 0; private dir = 1; /** The side the crab was last going towards. */ private going = 1; private lead = 0; private airT = 0; private top = 0; private jolt = 0; private jv = 0;
  /** The blow under way, seconds in, and seconds until the next. */ private blow = -1; private rest = 0; private hit = new Set<Foe>(); private bumped = new Map<Foe, number>(); private puffT = 0; private safeT = 0; private quiet = 0;
  private inv = new THREE.Matrix4(); private mat = new THREE.Matrix4(); private lines: Reins | null = null;
  constructor(/** The friend's: it is shown here, but nobody here is sitting on it, and whoever it hits is hit over there. */ private far = false) {}
  /** Somebody is up, here, in the air, or behind somebody else. */ get on() { return this.st !== 'free' || !!G.flight?.on || !!G.both?.steed.behind; } /** Up on something with feet. */ get busy() { return this.st !== 'free'; } get riding() { return this.st === 'ride' || !!G.flight?.riding; }
  /** How far away it is wise to be from whatever is being ridden. */ get dread() { return this.st === 'ride' ? (this.def!.big ? 8.5 : 6.5) : G.flight?.riding ? 8 : 0; }
  /** How much of a gallop it is, 0 to 1. */ get rush() { return this.def && this.st === 'ride' ? smooth(this.def.walk, this.def.run, Math.abs(this.v)) : G.flight?.rush ?? 0; }

  init() {
    const P = () => G.player, inp0 = () => Math.hypot(inp.x, inp.y) < 0.1; let near: Back | null = null;
    for (const d of [...MOUNTS, ...HIGH]) act({ id: `up-${d.id}`, era: d.era, r: d.reach, rank: -0.4, label: d.label, at: (o) => { near = this.nearest(d); return near ? o.copy(near.pos).setY(near.pos.y + Math.min(1.7, this.height(near) * 0.62)) : o.set(0, -99, 0); }, when: () => !this.on && !G.ride.on && !G.foes?.busy && !G.cast.busy.has(this.nearest(d)), run: () => this.mount(d, near ?? this.nearest(d)!) });
    act({ id: 'down', era: null, r: 9, up: 9, in: ['ride'], label: tx('Get down', 'Turun'), at: (o) => o.copy(P().pos).setY(P().pos.y + 1.15), when: () => this.st === 'ride' && this.t > 1.4 && this.bye <= 0 && !this.air && this.blow < 0 && Math.abs(this.v) < 0.7 && inp0(), run: () => this.dismount() });
    on('arrive', () => this.reset());
  }
  /** The giant one is on top of, whoever is telling it where to go. */ get high(): Giant | null { return this.giant ?? (G.both?.steed.behind ? G.both.steed.giant : null); }
  /** The giant being ridden, if that is what it is. */
  get giant(): Giant | null { return this.def?.giant ? (this.who as unknown as Colossus).g : null; }
  private height(b: Back) { return isCrab(b) ? b.s * 0.96 : b.d.saddle![1] * b.s; }
  private nearest(d: MountDef): Back | null { const p = G.player.pos; let best: Back | null = null, q = 1e9; for (const b of d.who()) { const l = Math.hypot(b.pos.x - p.x, b.pos.z - p.z); if (l < q) { q = l; best = b; } } return best; }
  /** What there is to go on: ground, or water for those who can. */
  private under(d: MountDef, x: number, z: number, y: number, up: number) { const h = groundAt(x, z, y, up).y; return d.swims && G.iceY == null ? Math.max(h, U.uWater.value) : h; }
  saddle(b: Back = this.who!) { return isCrab(b) ? b.c.saddle : b.q.saddle; }
  /** What the friend has to know. */
  get word(): Going | null { const b = this.who; return b && { q: isCrab(b) ? b.c : b.q, pos: b.pos, yaw: this.yaw, vel: this.vel, v: isCrab(b) ? this.v * this.dir : this.v, stage: STAGES.indexOf(this.st), air: this.air, blow: this.blow }; }
  // ------------------------------------------------------------------------------------------------ getting on and off
  private mount(d: MountDef, b: Back) {
    const p = G.player; this.take(d, b); this.was = b.cols.map((c) => !!c.noCam); for (const c of b.cols) c.noCam = true;
    if (!isCrab(b)) { Object.assign(b.q.goal, { trunk: 0, sit: 0, lie: 0, rear: 0, crouch: 0, hop: 0, bow: d.up === 'bow' ? 1 : 0, wag: 0.35, ear: 0 }); if (d.giant) this.giant?.kneel(); b.q.look = p.pos.clone().setY(p.pos.y + 1.4); } else { b.c.low = 1; b.c.guard = 0; }
    p.frozen = true; p.vel.set(0, 0, 0); emit('animal', d.voice, b.pos, isCrab(b) ? 1.4 : b.s); emit('greeted', d.id);
  }
  /** From here on it does not do as it likes. */
  take(d: MountDef, b: Back) {
    this.def = d; this.who = b; this.st = 'greet'; this.t = 0; this.v = 0; this.vy = 0; this.air = false; this.blow = -1; this.rest = 0.6; this.yaw = b.yaw; this.lead = 0; this.jolt = this.jv = 0; this.was = []; G.cast.busy.add(b); if (isCrab(b)) return;
    b.led = null; b.halt(); b.face = null; b.pose('stand'); b.v = 0; this.ground = b.q.ground; b.q.ground = (x, z) => this.under(d, x, z, b.pos.y, 0.55);
  }
  private sit(seat: Seat) { this.seat = seat; G.player.frozen = false; G.player.sit(seat); emit('mounting', this.def!.id); }
  private astride() {
    const d = this.def!, b = this.who!; this.st = 'ride'; this.t = 0; this.sit({ obj: this.saddle(b), pos: V(0, 0, d.z ?? 0), yaw: 0, h: d.h, pose: 'ride', legs: [...d.legs], grip: [...d.grip], hop: d.hop, vel: this.vel, eye: d.eye, room: d.back[0] ? (p, gap) => this.outside(p, gap) : undefined });
    if (!isCrab(b)) { b.q.look = null; b.q.goal.bow = 0; b.q.goal.trunk = 0; b.q.goal.crouch = 0; if (d.giant) this.giant?.mounted(); } else b.c.low = 0; if (d.reins && !this.lines) this.lines = new Reins(); emit('mounted', true, d.id);
  }
  /** Seconds until a giant is low enough to be got off. */ private bye = 0;
  dismount(now = false) {
    if (this.def?.giant && !now && !this.air) { if (this.bye <= 0) { this.bye = 0.75; this.giant!.kneel(); } return; } this.bye = 0;
    const d = this.def!, b = this.who!, y = b.pos.y, yaw = this.yaw, at = b.pos.clone(); this.release(); hopOff(at.setY(y), yaw, d.r + 0.75, d.nose, isCrab(b)); emit('mounted', false, d.id);
  }
  /** Lets the animal be an animal again. */
  release() {
    const b = this.who, d = this.def; if (!b || !d) return; if (this.was.length) b.cols.forEach((c, i) => (c.noCam = this.was[i])); G.cast.busy.delete(b); if (this.lines) this.lines.root.visible = false;
    if (isCrab(b)) { b.c.low = 0; b.c.slam = 0; b.c.tip = 0; b.c.air = false; b.c.hop = 0; b.v = 0; b.t = 4; b.dir = 0; } else { if (this.ground) b.q.ground = this.ground; this.ground = null; b.q.air = false; b.q.reach = null; b.q.reachW = 0; Object.assign(b.q.goal, { rear: 0, bow: 0, trunk: 0, crouch: 0, hop: 0, ear: 0, np: 0 }); b.q.rate = 3.2; b.pose('stand'); b.v = 0; b.to = null; b.face = null; b.set('idle', 5); if (d.id === 'horse' || d.id === 'elephant' || d.id === 'stag') b.home = { x: b.pos.x, z: b.pos.z }; }
    this.st = 'free'; this.bye = 0; this.who = null; this.def = null; this.seat = null; this.t = 0; this.v = 0; this.vel.set(0, 0, 0);
  }
  reset() { if (this.st === 'free') return; const p = G.player; this.release(); p.frozen = false; if (p.state === 'ride') { const y = groundAt(p.pos.x, p.pos.z, p.pos.y).y; p.stand(p.pos.x, p.pos.z, y); } }

  // ------------------------------------------------------------------------------------------------ every frame, before the player
  update(dt: number) {
    if (this.st === 'free') return; const p = G.player, d = this.def!, b = this.who!; this.t += dt; this.rest -= dt;
    if (G.era !== d.era || G.travel?.moving) { this.reset(); return; }
    p.camScale = damp(p.camScale, d.cam, 2.2, dt); if (this.st !== 'greet' && p.state !== 'ride') { this.release(); return; }
    if (this.st === 'greet') this.greet(dt, d, b); else if (this.st === 'lift') this.lift(dt, d, b); else this.drive(dt, d, b);
    if (!this.who) return; const s = this.saddle(b); (isCrab(b) ? b.c.root : b.q.root).updateMatrixWorld(); s.updateWorldMatrix(true, false); this.mat.copy(s.matrixWorld); this.inv.copy(this.mat).invert();
  }
  /** After the player has moved: what runs between the two of them. */
  after() { if (this.lines) { const b = this.who, on = this.st === 'ride' && !!this.def?.reins && this.t > 0.35; this.lines.root.visible = on; if (on && b && !isCrab(b)) this.lines.update(b, G.player, this.seat?.cheer ?? 0); } }

  private stand(dt: number, b: Back, yaw = this.yaw) { if (isCrab(b)) { b.yaw = yaw; b.c.update(dt, b.pos, 0, 0, yaw); } else { b.yaw = yaw; b.pos.y = damp(b.pos.y, b.q.ground(b.pos.x, b.pos.z), 10, dt); b.colliders(); b.q.update(dt, b.pos, 0, 0, yaw); } }
  private greet(dt: number, d: MountDef, b: Back) {
    const p = G.player, to = Math.atan2(b.pos.x - p.pos.x, b.pos.z - p.pos.z); p.yaw = dampAngle(p.yaw, to, 9, dt);
    if (d.up === 'trunk' && !isCrab(b)) { // turns to look at whoever it is, and holds out its nose
      const want = to + Math.PI, off = Math.abs(wrapPi(want - this.yaw)); this.yaw = turnTo(this.yaw, want, dt * 2.6 * clamp(off * 2, 0.2, 1)); b.q.look = off < 0.5 ? null : p.pos.clone().setY(p.pos.y + 1.2); this.stand(dt, b);
      if ((off < 0.14 && this.t > 0.55) || this.t > 2.6) { this.st = 'lift'; this.t = 0; this.sit({ obj: b.q.mouth, pos: V(0, 0.03, 0.05), yaw: Math.PI, h: 0.9, pose: 'ride', legs: [0.09, 0, 0.02, 0.05], grip: [0.05, 0.02, 0.24], hop: [0.45, 0.25], eye: 1.35 }); }
      return;
    }
    if (d.up === 'hand' && !isCrab(b)) { // goes down on one knee and puts a hand where the feet are
      const want = to + Math.PI, off = Math.abs(wrapPi(want - this.yaw)); this.yaw = turnTo(this.yaw, want, dt * 2.2 * clamp(off * 2, 0.2, 1)); b.q.look = p.pos.clone().setY(p.pos.y + 1.2); const there = this.giant!.offer(p.pos, off < 0.5 && this.t > 0.5 ? dt : 0); this.stand(dt, b);
      if ((there >= 1 && this.t > 1.7) || this.t > 3.6) { this.st = 'lift'; this.t = 0; this.sit({ obj: b.q.mouth, pos: V(0, 0, 0), yaw: Math.PI, h: 0.44, pose: 'ride', legs: [0.13, 0.02, 0.42, 0.10], grip: [0.30, -0.42, -0.06], hop: [0.6, 0.55], eye: 1.35 }); }
      return;
    }
    this.stand(dt, b); if (this.t > (d.up === 'step' ? 0.28 : 0.62)) this.astride();
  }
  /** On the end of the trunk, and up. */
  private lift(dt: number, d: MountDef, b: Back) {
    if (isCrab(b)) return; const k = this.t, hand = d.up === 'hand', go = hand ? 0.85 : 0.5; b.q.goal.trunk = k > go ? 1 : 0; b.q.rate = k > go ? (hand ? 2.6 : 3.4) : 5; if (!hand) b.q.look = null; this.stand(dt, b); if (this.seat && !hand) this.seat.legs![2] = 0.02;
    if (k > (hand ? 2.5 : 1.55)) { emit('swish', 1); this.astride(); G.cam.kick(-2); }
  }

  // ------------------------------------------------------------------------------------------------ going places
  private ok(d: MountDef, b: Back, x: number, z: number) {
    const y = b.pos.y; if (Math.hypot(x, z) > (d.swims ? 116 : 111)) return false; const h = this.under(d, x, z, y, this.air ? 0.2 : 0.75); if (G.iceY == null && h < U.uWater.value - d.wade && G.terrain.h(x, z) < U.uWater.value - d.wade) return false;
    if (this.air) return h < y + 0.35; if (y - h > d.drop) return false; const l = Math.hypot(x - b.pos.x, z - b.pos.z); if (l < 1e-6) return true; const fx = (x - b.pos.x) / l, fz = (z - b.pos.z) / l, L = 0.55, to = groundAt(x + fx * L, z + fz * L, y, 0.75), rise = (to.y - h) / L; if (rise <= 0.02 || h < y - 0.05) return true; if (rise > (to.col ? 1.15 : d.climb)) return false; return !!to.col || G.iceY != null || rise < d.climb * 0.45 || G.terrain.normal(x, z, N).y > 1 / Math.hypot(1, d.climb * 1.06); // along a steep bank or down it, by all means, but not up
  }
  private drive(dt: number, d: MountDef, b: Back) {
    if (this.bye > 0 && (this.bye -= dt) <= 0) { this.dismount(true); return; }
    const p = G.player, play = G.mode === 'play' && !p.frozen && this.bye <= 0 && this.t > d.hop[0] * 0.8, crab = isCrab(b), pos = b.pos, yaw0 = G.cam.yaw; let ix = play ? inp.x : 0, iy = play ? inp.y : 0, m = Math.min(1, Math.hypot(ix, iy)); if (m < 0.1) { m = 0; if (settings.sprintToggle) p.running = false; }
    const wx = -Math.sin(yaw0) * iy + Math.cos(yaw0) * ix, wz = -Math.cos(yaw0) * iy - Math.sin(yaw0) * ix, run = m > 0.1 && (settings.sprintToggle ? p.running : !!inp.held.sprint), head = crab ? this.yaw + (this.dir * Math.PI) / 2 : this.yaw; let want = m ? Math.atan2(wx, wz) : head;
    if (d.swims && m) { const k = smooth(98, 112, Math.hypot(pos.x, pos.z)), out = Math.atan2(pos.x, pos.z), q = wrapPi(want - out), a = Math.PI / 2 + 0.35; if (k > 0 && Math.abs(q) < a) want = out + (q >= 0 ? 1 : -1) * lerp(Math.abs(q), a, k); } // the open sea goes on, but the story does not: round, not against a wall
    // ---- which way
    let off: number; const top = lerp(d.turn[0], d.turn[1], clamp(Math.abs(this.v) / d.run)), y0 = this.yaw;
    if (crab) { const a = want - Math.PI / 2, c = want + Math.PI / 2, oa = Math.abs(wrapPi(a - this.yaw)), oc = Math.abs(wrapPi(c - this.yaw)); if (m) { const best = oa <= oc ? 1 : -1; if (best !== this.dir && Math.min(oa, oc) + 0.5 < Math.max(oa, oc)) this.dir = best; } const w = this.dir > 0 ? a : c; off = m ? wrapPi(w - this.yaw) : 0; this.yaw = turnTo(this.yaw, w, m ? top * dt * clamp(Math.abs(off) * 2.6, 0.12, 1) : 0); }
    else { off = m ? wrapPi(want - this.yaw) : 0; const ch = this.blow >= 0 && d.id === 'trike' ? 0.35 : this.blow >= 0 ? 0.6 : 1; this.yaw = turnTo(this.yaw, want, m ? top * ch * dt * clamp(Math.abs(off) * 2.6, 0.12, 1) : 0); }
    if (this.dir !== this.going) { this.going = this.dir; if (crab) this.v = -this.v; }
    const h0 = crab ? this.yaw + (this.dir * Math.PI) / 2 : this.yaw, fx = Math.sin(h0), fz = Math.cos(h0), water = U.uWater.value, deep = G.iceY == null ? water - pos.y : -1;
    // ---- how fast
    let sp = m ? lerp(d.walk * 0.45, run ? d.run : d.walk, run ? 1 : clamp((m - 0.12) / 0.6)) : 0; sp *= clamp(1.55 - Math.abs(off) * 0.8, 0.1, 1); if (deep > 0.1) sp *= 1 - 0.5 * clamp(deep / d.wade);
    if (!this.air) { const L = 0.9, rise = (this.under(d, pos.x + fx * L, pos.z + fz * L, pos.y, 0.75) - pos.y) / L; sp *= clamp(1 - Math.max(0, rise) * 0.55, 0.45, 1); }
    const cur = this.v; let nv = damp(cur, sp, this.air ? 0.25 : sp > cur ? d.acc : m ? 2.4 : 2.9, dt); if (!m && nv < 0.05) nv = 0; if (this.blow >= 0) nv = this.pace(d, nv, dt); this.v = nv;
    // ---- off the ground
    if (play && !this.air && inp.take('jump')) { this.vy = d.vy * (0.92 + 0.12 * clamp(nv / d.run)); this.air = true; this.airT = 0; this.top = pos.y; emit('leap', d.id, pos); this.dust(pos, d.big ? 9 : 5, 1.6); if (!d.big) emit('jump'); this.jv += 1.2; }
    if (play && this.blow < 0 && this.rest <= 0 && inp.take('attack')) this.start(d, b);
    // ---- and what is in the way
    if (d.giant && nv > 0.6 && !this.air) this.weave(dt, d, b, fx, fz, nv);
    const step = nv * dt, x = pos.x + fx * step, z = pos.z + fz * step, ox = pos.x, oz = pos.z; if (step) { if (this.ok(d, b, x, z)) { pos.x = x; pos.z = z; } else if (Math.abs(fx) > 0.2 && this.ok(d, b, x, pos.z)) { pos.x = x; this.v *= Math.exp(-3 * dt); } else if (Math.abs(fz) > 0.2 && this.ok(d, b, pos.x, z)) { pos.z = z; this.v *= Math.exp(-3 * dt); } else { if (this.v > 2.5) this.jv += 1.4; this.v *= Math.exp(-14 * dt); } }
    const hi = pos.y + this.height(b) + 0.9, lo = pos.y + (this.air ? 0.1 : 0.3); pushOut(pos, d.r, lo, hi, 0.55, b.cols); if (d.nose) { const q = { x: pos.x + fx * d.nose, z: pos.z + fz * d.nose }, qx = q.x, qz = q.z; pushOut(q, d.r * 0.72, lo, hi, 0.55, b.cols); pos.x += q.x - qx; pos.z += q.z - qz; }
    if (step > 0.01) { const went = (pos.x - ox) * fx + (pos.z - oz) * fz; if (went < step * 0.35) { if (this.v > 4) this.jv += 1.6; this.v = Math.max(0, damp(this.v, went / dt, 14, dt)); } }
    // ---- up and down
    const g = this.under(d, pos.x, pos.z, pos.y, 0.75);
    if (this.air) { this.airT += dt; this.vy -= d.g * dt * (this.vy > 0 && !inp.held.jump && this.airT > 0.08 ? 1.5 : 1); pos.y += this.vy * dt; this.top = Math.max(this.top, pos.y); if (d.id === 'stag') this.sparkle(b, 0.7); if (pos.y <= g && this.vy <= 0) { pos.y = g; this.land(d, b, -this.vy); } }
    else if (pos.y - g > 0.55 && Math.abs(this.v) > 1.5) { this.air = true; this.airT = 0; this.vy = 0; this.top = pos.y; } else pos.y = damp(pos.y, g, 16, dt);
    // ---- the animal's own business
    const vx = fx * this.v, vz = fz * this.v; this.vel.set((pos.x - ox) / Math.max(dt, 1e-4), this.air ? this.vy : 0, (pos.z - oz) / Math.max(dt, 1e-4)); if (this.vel.lengthSq() > 900) this.vel.set(vx, 0, vz);
    if (this.blow >= 0) this.strike(dt, d, b); b.yaw = this.yaw; if (!isCrab(b)) { b.v = this.v; const q = b.q; q.air = this.air; if (this.blow < 0) { q.rate = 4.5; q.set(this.v > d.walk * 1.25 ? 'run' : this.v > 0.4 ? 'alert' : 'stand'); q.goal.ear = this.rush * 0.6; } b.colliders(); q.update(dt, pos, vx, vz, this.yaw); } else { b.v = this.v * this.dir; b.c.air = this.air; for (const c of b.cols) { c.x = pos.x; c.z = pos.z; c.y0 = pos.y - 0.5; c.y1 = pos.y + b.s * 0.9; } b.c.update(dt, pos, vx, vz, this.yaw); }
    this.bowl(dt, d, b, fx, fz); this.passenger(dt, d, b, wrapPi(this.yaw - y0) / Math.max(dt, 1e-4)); const went = Math.hypot(pos.x - ox, pos.z - oz); if (went < 2) save.stats.rode += went;
    if ((this.safeT -= dt) < 0) { this.safeT = 0.4; if (!this.air && deep < 0 && Math.hypot(pos.x, pos.z) < 108 && G.terrain.normal(pos.x, pos.z, N).y > 0.86) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), w = d.r + 0.9; p.safe.set(pos.x + c * w, pos.y, pos.z - s * w); p.safe.y = groundAt(p.safe.x, p.safe.z, pos.y + 0.5).y; touch(); } }
    this.kickUp(dt, d, pos, fx, fz, deep);
    if ((this.quiet -= dt) < 0) { this.quiet = 9 + Math.random() * 12; if (Math.random() < 0.5) emit('animal', d.voice === 'horse' && this.rush < 0.4 ? 'huff' : d.voice, pos, isCrab(b) ? 1.4 : b.s); }
  }
  private kickUp(dt: number, d: MountDef, pos: V3, fx: number, fz: number, deep: number) { if (!this.air && Math.abs(this.v) > d.walk * 1.15 && (this.puffT -= dt * Math.abs(this.v)) < 0) { this.puffT = d.big ? 1.5 : 1.9; if (deep < -0.05) this.dust({ x: pos.x - fx * d.nose, y: pos.y, z: pos.z - fz * d.nose } as V3, d.big ? 3 : 2, 0.7); } }
  /** The friend's ride, put where it is over there, doing what it does over there. `hold` sets everything about it that is a number. */
  show(dt: number, w: Going, hold: () => void, look: V3 | null, rider: { human: { root: THREE.Object3D; handL: THREE.Object3D; handR: THREE.Object3D } }) {
    const d = this.def!, b = this.who!, crab = isCrab(b), pos = b.pos, st = STAGES[w.stage] ?? 'ride', up = this.air, drop = -this.vy; this.t += dt; if (st !== this.st) { this.st = st; this.t = 0; if (d.giant) { if (st === 'greet') this.giant!.kneel(); else if (st === 'ride') this.giant!.mounted(); } }
    pos.copy(w.pos); this.yaw = b.yaw = w.yaw; this.vel.copy(w.vel); this.air = w.air; this.vy = w.air ? w.vel.y : 0; this.v = Math.abs(w.v); if (crab && w.v) this.dir = Math.sign(w.v); const h = crab ? w.yaw + (this.dir * Math.PI) / 2 : w.yaw, fx = Math.sin(h), fz = Math.cos(h), deep = G.iceY == null ? U.uWater.value - pos.y : -1;
    if (w.blow >= 0) { if (this.blow < 0) this.start(d, b); if (w.blow > this.blow) this.strike(dt, d, b, w.blow); } else if (this.blow >= 0) this.strike(dt, d, b, 99);
    if (this.air) { if (!up) { this.top = pos.y; this.dust(pos, d.big ? 9 : 5, 1.6); } this.top = Math.max(this.top, pos.y); if (d.id === 'stag') this.sparkle(b, 0.7); } else if (up && drop > 0.4) this.land(d, b, drop);
    if (crab) { b.v = w.v; b.c.air = this.air; hold(); for (const c of b.cols) { c.x = pos.x; c.z = pos.z; c.y0 = pos.y - 0.5; c.y1 = pos.y + b.s * 0.9; } b.c.update(dt, pos, w.vel.x, w.vel.z, w.yaw); } else { b.v = this.v; b.q.air = this.air; b.q.look = look; hold(); b.colliders(); b.q.update(dt, pos, fx * this.v, fz * this.v, w.yaw); }
    this.kickUp(dt, d, pos, fx, fz, deep); const s = this.saddle(b); (crab ? b.c.root : b.q.root).updateMatrixWorld(); s.updateWorldMatrix(true, false); this.mat.copy(s.matrixWorld); this.inv.copy(this.mat).invert();
    if (d.reins && !crab) { this.lines ??= new Reins(); const on = (this.lines.root.visible = st === 'ride' && this.t > 0.6); this.lead = damp(this.lead, this.blow >= 0 ? 1 : 0, 9, dt); if (on) this.lines.update(b, rider, this.lead); }
  }
  private lane = 1;
  /** Something that size does not stop for a tree. It does not walk through one either: it steps round. */
  private weave(dt: number, d: MountDef, b: Back, fx: number, fz: number, v: number) {
    const L = d.nose + 1.5 + v * 0.7, pos = b.pos; let near = L, push = 0; for (const c of (G.cols as Colliders).near(pos.x + fx * L * 0.5, pos.z + fz * L * 0.5, L * 0.5 + 2)) {
      if (c.t !== 'c' || c.thin || c.r! > 1.3 || c.y1 < pos.y + 1.2 || c.y0 > pos.y + 6) continue; const dx = c.x - pos.x, dz = c.z - pos.z, f = dx * fx + dz * fz, w = dx * fz - dz * fx, room = d.r + c.r! + 0.3 - Math.abs(w); if (f < -0.5 || f > near || room <= 0) continue; near = Math.max(f, 0.1); if (Math.abs(w) > 0.12) this.lane = w > 0 ? -1 : 1; push = this.lane * clamp(room / Math.max(0.1, (near - d.nose * 0.7) / v), 0, 5.5);
    }
    if (!push) return; const x = pos.x + fz * push * dt, z = pos.z - fx * push * dt; if (this.ok(d, b, x, z)) { pos.x = x; pos.z = z; }
  }
  /** Where the person on top is, and how much of the ride reaches them. */
  private passenger(dt: number, d: MountDef, b: Back, rate: number) {
    const s = this.seat!, u = this.rush; this.jv += (-this.jolt * 90 - this.jv * 11) * dt; this.jolt = clamp(this.jolt + this.jv * dt, -0.2, 0.2);
    const ph = isCrab(b) ? b.c.phase : b.q.phase, go = clamp(Math.abs(this.v) / d.walk), beat = u > 0.45 && !d.big ? Math.sin(ph * TAU + 0.9) : Math.sin(ph * TAU * 2 + 0.6); s.bob = (this.air ? 0 : beat * d.bob * lerp(0.4, 1, u) * go) - this.jolt * 0.5 + (this.air ? 0.03 : 0); s.lean = damp(s.lean ?? 0, this.air ? (this.vy > 0 ? 0.45 : 0.05) : d.lean * u + (this.blow >= 0 && d.id === 'trike' ? 0.45 : 0), 6, dt);
    s.cheer = damp(s.cheer ?? 0, this.blow >= 0 && d.id !== 'trike' ? 1 : 0, 9, dt); if (d.reins && s.cheer < 0.05) s.grip![2] = d.grip[2] + (0.06 * u) - 0.05 * this.jolt; if (isCrab(b)) { this.lead = dampAngle(this.lead, this.v > 0.4 ? (this.dir * Math.PI) / 2 : this.lead, 5, dt); s.yaw = this.lead; }
  }
  private land(d: MountDef, b: Back, vy: number) {
    const fell = this.top - b.pos.y, wet = G.iceY == null && b.pos.y < U.uWater.value - 0.1; this.air = false; this.vy = 0; this.jv -= clamp(vy * 0.32, 0.5, 3.4); this.v *= d.big ? 0.72 : 0.94; if (wet) { if (!this.far) emit('splash', b.pos.x, b.pos.z, d.big ? 1.6 : 1.1); } else this.dust(b.pos, d.big ? 14 : 8, d.big ? 3 : 1.8); emit('landed', d.id, b.pos, vy); if (!isCrab(b)) { b.q.cur.crouch = clamp(vy * 0.06, 0.2, 0.75); b.q.goal.crouch = 0; } else { b.c.low = 0.9; setTimeout(() => { b.c.low = 0; }, 90); }
    if (d.big && (vy > 4 || fell > 0.5)) { this.ring(b.pos, 5.2, '#fff2d0'); if (!this.far) emit('quake', b.pos); this.shake(0.55); this.shock(b.pos, 4.6, { dmg: 1.5, push: 4.5, lift: 5, kind: 'plunge', stop: 0.05 }); } else if (d.id === 'stag') { this.ring(b.pos, 3, '#ffe9a0'); this.sparkle(b, 14); } else this.shock(b.pos, 1.7, { dmg: 1.5, push: 5, lift: 4, kind: 'plunge', stop: 0.05 });
  }
  /** Keeps cloth outside the animal. */
  outside(p: V3, gap: number) {
    if (!this.def?.back[0]) return; const [rx, ry] = this.def.back, l = N.copy(p).applyMatrix4(this.inv); if (Math.abs(l.z) > 1.1 || l.y > 0.25) return; const q = gap * 0.8, a = rx + q, c = ry + q, y = l.y + ry - 0.02, e = Math.hypot(l.x / a, y / c); if (e >= 1 || y < -ry * 0.6) return; const k = 1 / Math.max(e, 0.15); l.x *= k; l.y = y * k - ry + 0.02; p.copy(l.applyMatrix4(this.mat));
  }

  // ------------------------------------------------------------------------------------------------ and an opinion of its own
  private start(d: MountDef, b: Back) { this.blow = 0; this.hit.clear(); if (!this.far) { emit('swing', 'mount', 2); emit('trick', d.id); } emit('animal', d.voice, b.pos, isCrab(b) ? 1.4 : b.s); if (d.id === 'trike') this.dust(b.pos, 8, 2); }
  /** What a blow does to the going. */
  private pace(d: MountDef, v: number, dt: number) { const t = this.blow; if (d.id === 'trike') return t < 0.14 ? damp(v, 0.8, 8, dt) : t < 0.95 ? damp(v, 11.5, 9, dt) : damp(v, d.walk, 4, dt); if (d.id === 'stag') return t < 0.3 ? v : damp(v, Math.min(v, d.walk), 2, dt); if (d.id === 'elephant') return Math.min(v, damp(v, d.walk * 0.7, 3, dt)); if (d.giant) return Math.min(v, damp(v, d.walk * 0.6, 2.4, dt)); return damp(v, 0, 5, dt); }
  private strike(dt: number, d: MountDef, b: Back, to = this.blow + dt) {
    const t0 = this.blow, t = (this.blow = to), { at, dur, rest } = d.blow, now = (k: number) => t0 < k && t >= k, pos = b.pos, h = isCrab(b) ? this.yaw : this.yaw, fx = Math.sin(h), fz = Math.cos(h), fx3 = G.fx;
    const g = isCrab(b) ? null : b.q.goal; if (!isCrab(b)) b.q.rate = 9;
    if (d.giant) this.giant!.feat(t, now, dt, this); else switch (d.id) {
      case 'trike': { if (!isCrab(b)) b.q.set(t < 0.95 ? 'graze' : 'alert'); if (t > at && t < 0.98) { if (fx3.rand() < dt * 40) this.dust(pos, 1, 1.4); this.cone(b, 2.7, 1.0, { dmg: 3, push: 9, lift: 6.2, kind: 'heavy', stop: 0.07 }); if (fx3.rand() < dt * 22) { const w = (fx3.rand() < 0.5 ? -1 : 1) * (1.5 + fx3.rand() * 1.2), l = fx3.rand() * 2.6 - 0.4; fx3.add({ x: pos.x + fx * l + fz * w, y: pos.y + 0.7 + fx3.rand() * 1.9, z: pos.z + fz * l - fx * w, vx: -fx * 7, vz: -fz * 7, size: 0.3, life: 0.22, kind: 8, hex: '#fff2cf', a: 0.34, drag: 1, wind: 0 }); } } if (now(0.96)) { this.dust(pos, 10, 2.4); this.shake(0.3); } break; }
      case 'mammoth': { g!.trunk = t < 0.85 ? 1 : 0.2; g!.rear = t > 0.2 && t < 0.78 ? 0.34 : 0; g!.ear = 0.8; if (now(at)) this.stamp(d, b, 7.5); break; }
      case 'horse': { g!.rear = t < 0.52 ? 0.92 : 0; if (!isCrab(b)) { b.q.set('alert'); b.q.rate = t < 0.52 ? 8 : 12; } if (now(0.3)) this.cone(b, 2.6, 1.1, { dmg: 1.5, push: 5, lift: 4.6, kind: 'heavy', stop: 0.06 }); if (now(at)) { this.hit.clear(); this.jv -= 1.6; if (this.far) emit('landed', d.id, pos, 6); else emit('land', 'dirt', 9); this.dust({ x: pos.x + fx * 1.1, y: pos.y, z: pos.z + fz * 1.1 } as V3, 9, 2); this.ring({ x: pos.x + fx * 1.1, y: pos.y, z: pos.z + fz * 1.1 } as V3, 2.8, '#fff2d0'); this.cone(b, 3, 1.2, { dmg: 2, push: 7.5, lift: 3.5, kind: 'heavy', stop: 0.07 }); this.shake(0.28); } break; }
      case 'elephant': { g!.trunk = lerp(0.15, 0.94, smooth(0, 0.35, t)) * (t < 1.55 ? 1 : 0.3); g!.ear = 0.9; if (t > at && t < 1.6) this.spray(dt, b, fx, fz, t); if (now(at)) emit('foam', pos); break; }
      case 'stag': { g!.np = t < 0.22 ? -0.15 : t < 0.5 ? 1.05 : 0.8; g!.hp = t < 0.22 ? -0.9 : t < 0.5 ? 0.35 : 0.1; if (!isCrab(b)) b.q.rate = 13; if (now(at)) { const q = { x: pos.x + fx * 1.7, y: pos.y, z: pos.z + fz * 1.7 } as V3; this.ring(q, 4.2, '#ffe28a'); this.ring(q, 2.4, '#ffffff'); this.sparkle(b, 26); fx3.add({ x: q.x, y: q.y + 1.9, z: q.z, size: 0.7, grow: 2.6, life: 0.3, kind: 2, hex: '#ffd98a', a: 0.4, wind: 0 }); emit('glint', q); this.cone(b, 3.8, 1.25, { dmg: 2, push: 5, lift: 7.4, kind: 'pop', stop: 0.07 }); } break; }
      case 'crab': { if (isCrab(b)) { b.c.rate = 15; b.c.slam = t < 0.34 ? 1 : t < 0.62 ? -1 : 0; b.c.tip = t < 0.34 ? -0.2 : t < 0.62 ? 0.18 : 0; } if (now(at)) { const q = { x: pos.x + fx * 2.7, y: G.terrain.h(pos.x + fx * 2.7, pos.z + fz * 2.7), z: pos.z + fz * 2.7 } as V3; this.stamp(d, b, 5.4, q); } break; }
    }
    if (t >= dur) { this.blow = -1; this.rest = rest; if (d.giant) this.giant!.mounted(); else if (g) { g.rear = 0; g.trunk = 0; g.ear = 0; } if (isCrab(b)) { b.c.slam = 0; b.c.tip = 0; b.c.rate = 12; } this.hit.clear(); }
  }
  private stamp(d: MountDef, b: Back, R: number, at: V3 = b.pos) { this.ring(at, R, '#fff2d0'); this.ring(at, R * 0.6, '#ffffff'); this.dust(at, 18, 4); if (!this.far) emit('quake', at); this.shake(0.8); this.jv -= 2.4; this.shock(at, R, { dmg: 2, push: 6.5, lift: 6, kind: 'plunge', stop: 0.08 }); if (d.era === 1) for (let i = 0; i < 26; i++) { const f = G.fx, a = f.rand() * TAU, l = 2 + f.rand() * R; f.add({ x: at.x + Math.cos(a) * l, y: at.y + 0.15, z: at.z + Math.sin(a) * l, vx: Math.cos(a) * 1.5, vy: 2 + f.rand() * 2.4, vz: Math.sin(a) * 1.5, g: 5, size: 0.05 + 0.06 * f.rand(), life: 0.9, kind: 0, hex: '#ffffff', a: 0.95, drag: 0.8 }); } }
  /** A trunk full of the fountain. */
  /** A trunk full of water: a thick jet in an arc, drops that fall out of it on the way, and a splash where it comes down. */
  private spray(dt: number, b: Back, fx: number, fz: number, t: number) {
    if (isCrab(b)) return; const F = G.fx, r = () => F.rand(), o = b.q.mouth.getWorldPosition(V()), sw = Math.sin((t - 0.5) * 5.2) * 0.42, c = Math.cos(sw), s = Math.sin(sw), dx = fx * c + fz * s, dz = fz * c - fx * s, out = 5.5, up = 4.5, g = 9.5;
    const jet = (kind: 0 | 3 | 8 | 12, k: number, loose: number, size: number, life: number, hex: string, a: number) => { const j = (r() - 0.5) * loose, e = r() * dt, v = out * k; F.add({ x: o.x + dx * v * e, y: o.y + up * k * e, z: o.z + dz * v * e, vx: (dx + dz * j) * v + this.vel.x, vy: up * k * (1 + (r() - 0.5) * loose), vz: (dz - dx * j) * v + this.vel.z, g: kind ? g : 4, grow: kind ? 0 : 0.7, size, life, kind, hex, a, drag: kind ? 0.04 : 0.8, wind: 0, spin: 0 }); };
    for (let i = Math.ceil(dt * 140); i > 0; i--) jet(8, 0.96 + 0.08 * r(), 0.07, 0.34 + 0.2 * r(), 1.3, i % 3 ? '#a4daf2' : '#e4f8ff', 0.6); if (r() < dt * 55) jet(12, 0.7 + 0.35 * r(), 0.2, 0.06 + 0.07 * r(), 1.25, '#8fcfe6', 0.8); for (let i = Math.ceil(dt * 90); i > 0; i--) jet(3, 0.4 + 0.65 * r(), 0.24, 0.022 + 0.034 * r(), 1.1, '#dff6ff', 0.9); if (r() < dt * 26) jet(0, 0.7 + 0.3 * r(), 0.2, 0.2 + 0.14 * r(), 0.8, '#f2fbff', 0.2);
    if (r() < dt * 34) { // where some of it comes down, and when
      const k = 0.6 + 0.45 * r(), h = Math.max(0.2, o.y - b.pos.y), sec = (up * k + Math.sqrt((up * k) ** 2 + 2 * g * h)) / g, l = out * k * sec, x = o.x + dx * l + (r() - 0.5) * 0.7, z = o.z + dz * l + (r() - 0.5) * 0.7, y0 = b.pos.y + 0.5;
      G.after(sec, () => { const y = groundAt(x, z, y0).y, w = G.iceY ?? U.uWater.value, top = Math.max(y, w); F.burst(5, { x, y: top + 0.06, z, size: 0.045, life: 0.45, kind: 3, hex: '#e8f9ff', vy: 1.9, g: 9, drag: 0.4, wind: 0 }, 0.16, 1.5); F.add({ x, y: top + 0.12, z, size: 0.22, grow: 0.9, life: 0.5, hex: '#f2fbff', a: 0.22, vy: 0.4, wind: 0.2 }); if (y < w) G.r.water.ripple(x, z, 0.35); else F.burst(2, { x, y: y + 0.1, z, size: 0.08, life: 1.4, hex: ['#ffb8d0', '#ffd977', '#ffffff'][Math.floor(r() * 3)], kind: 4, vy: 2.2, g: 2.6, drag: 0.8 }, 0.3, 0.9); });
    }
    this.cone(b, Math.min(7, 1.5 + (t - 0.5) * 7), 0.62, { dmg: 1.5, push: 5.5, kind: 'bash', daze: 2.4, stop: 0.02 });
  }
  /** Everybody ahead of it, once each. */
  cone(b: Back, reach: number, arc: number, w: Omit<Win, 'from' | 'to' | 'reach' | 'arc'>) { if (this.far) return; const h = this.yaw; for (const f of (G.foes?.here ?? []) as Foe[]) { if (!f.solid || f.hp <= 0 || this.hit.has(f)) continue; const dx = f.pos.x - b.pos.x, dz = f.pos.z - b.pos.z, l = Math.hypot(dx, dz); if (l - f.r > reach + this.def!.nose || Math.abs(f.pos.y - b.pos.y) > 2.4 || Math.abs(wrapPi(Math.atan2(dx, dz) - h)) > arc + Math.atan2(f.r, Math.max(l, 0.4))) continue; this.hit.add(f); this.land1(f, w, reach, arc); } }
  shock(at: V3, R: number, w: Omit<Win, 'from' | 'to' | 'reach' | 'arc'>) { if (!this.far) for (const f of (G.foes?.here ?? []) as Foe[]) if (f.solid && f.hp > 0 && Math.hypot(f.pos.x - at.x, f.pos.z - at.z) - f.r < R && Math.abs(f.pos.y - at.y) < 2) this.land1(f, w, R, 4); }
  private land1(f: Foe, w: Omit<Win, 'from' | 'to' | 'reach' | 'arc'>, reach: number, arc: number) { G.brolly.connect(G.player, f, { from: 0, to: 0, reach, arc, ...w }); }
  /** At a run, people get out of the way. Those who do not are helped. */
  private bowl(dt: number, d: MountDef, b: Back, fx: number, fz: number) {
    for (const [f, t] of this.bumped) { if (t < dt) this.bumped.delete(f); else this.bumped.set(f, t - dt); } if (Math.abs(this.v) < 4.2) return;
    for (const f of (G.foes?.here ?? []) as Foe[]) { if (!f.solid || f.hp <= 0 || this.bumped.has(f)) continue; const dx = f.pos.x - b.pos.x - fx * d.nose * 0.6, dz = f.pos.z - b.pos.z - fz * d.nose * 0.6; if (Math.hypot(dx, dz) > d.r + f.r + 0.35 || Math.abs(f.pos.y - b.pos.y) > 1.8 || dx * fx + dz * fz < -0.4) continue; this.bumped.set(f, 1.1); this.land1(f, { dmg: d.big ? 2 : 1.2, push: Math.abs(this.v) * 0.85, lift: 4.4, kind: 'heavy', stop: 0.04 }, 3, 4); this.v *= 0.86; }
  }
  ring(p: V3, R: number, hex: string) { G.fx.add({ x: p.x, y: p.y + 0.09, z: p.z, size: 0.5, grow: R * 2.6, life: 0.42, kind: 7, hex, a: 0.9, wind: 0, drag: 0 }); }
  shake(k: number) { if (this.far) { const p = G.player.pos, q = this.who?.pos ?? G.both.friend?.pos; k *= q ? smooth(16, 4, Math.hypot(p.x - q.x, p.z - q.z)) * 0.7 : 0; } if (!settings.reduceMotion) G.cam.shakeAmt = Math.max(G.cam.shakeAmt, k); if (!this.far) inp.buzz(k, 120); }
  dust(p: { x: number; y: number; z: number }, n: number, sp: number) { const y = groundAt(p.x, p.z, p.y + 0.6).y; if (G.iceY == null && y < U.uWater.value) return; G.fx.burst(n, { x: p.x, y: y + 0.12, z: p.z, size: 0.17, grow: 0.8, life: 0.5, hex: DUST[G.era], a: 0.5, vy: 0.45, drag: 2.8 }, this.def?.big ? 0.9 : 0.45, sp); }
  private sparkle(b: Back, n: number) { const F = G.fx, k = n < 1 ? (F.rand() < n ? 1 : 0) : n; for (let i = 0; i < k; i++) F.add({ x: b.pos.x + (F.rand() - 0.5) * 1.6, y: b.pos.y + 0.3 + F.rand() * 1.8, z: b.pos.z + (F.rand() - 0.5) * 1.6, vx: (F.rand() - 0.5) * 1.6, vy: 0.3 + F.rand(), vz: (F.rand() - 0.5) * 1.6, size: 0.07 + 0.08 * F.rand(), life: 0.8 + F.rand() * 0.7, kind: i % 3 ? 2 : 4, hex: i % 2 ? '#ffe79a' : '#ffd0a0', a: 0.95, g: -0.2, drag: 1.2 }); }
}

/** Down from an animal, to wherever there is room beside it. */
export function hopOff(at: V3, yaw: number, w: number, nose: number, crab = false, cols: Col[] = []) {
  const p = G.player, y = at.y, from = p.pos.clone(); let best: [number, number, number] | null = null; const side = G.both?.steed.behind ? -1 : 1; /* two people get down on two sides */
  for (const flat of [0.85, 0.7, 0]) for (const a of crab ? [Math.PI, 2.6, -2.6, 2.1, -2.1, 1.2, -1.2, 0] /* away from the claws */ : [Math.PI / 2, -Math.PI / 2, 2.2, -2.2, Math.PI, 0.8, -0.8, 0]) { if (best) break; const q = yaw + a * side, l = w + (Math.abs(Math.cos(a)) > 0.5 ? nose + 0.4 : 0), x = at.x + Math.sin(q) * l, z = at.z + Math.cos(q) * l, g = groundAt(x, z, y + 1.2, 0.3), t = { x, z }; pushOut(t, 0.32, g.y + 0.1, g.y + 1.6, 0.4, cols); if (Math.hypot(t.x - x, t.z - z) > 0.12) continue; if (G.iceY == null && G.terrain.h(x, z) < U.uWater.value - 1.1) continue; if (Math.abs(g.y - y) > 3 || (!g.col && G.terrain.normal(x, z, N).y < flat)) continue; best = [x, z, g.y]; }
  const [x, z, g] = best ?? [at.x + Math.cos(yaw) * w * side, at.z - Math.sin(yaw) * w * side, groundAt(at.x + Math.cos(yaw) * w * side, at.z - Math.sin(yaw) * w * side, y + 1).y], dx = x - from.x, dz = z - from.z, vy = 3.1, G0 = 15, rise = Math.max(0.05, from.y - g), T = (vy + Math.sqrt(vy * vy + 2 * G0 * rise)) / G0;
  p.stand(from.x, from.z, from.y); p.yaw = Math.atan2(dx, dz); p.vel.set(dx / T, vy, dz / T); p.spd = Math.hypot(p.vel.x, p.vel.z); p.airborne = true; p.fallTop = p.pos.y; p.set('air'); emit('jump');
}

/** Two leather lines from the bit to the hands. */
class Reins {
  root: THREE.Group; private rig: Rig; private n = 9;
  constructor() {
    const names: Record<string, [number, number, number]> = {}; for (const s of ['L', 'R']) for (let i = 0; i <= this.n; i++) names[s + i] = [0, 0, i]; const r = (this.rig = new Rig(names)), g = r.geo;
    for (const s of ['L', 'R']) g.set('leather', '#9a3a2c').surf(5, this.n, (u, v) => V(Math.cos(u * TAU) * 0.0085, Math.sin(u * TAU) * 0.0052, v * this.n), { close: true, flip: true, us: 0.1, vs: 1, color: (_, v) => { g.bone(r.id[s + Math.round(v * this.n)]); } });
    r.finish(heroPlain(), true); this.root = r.root; G.r.show(this.root, { shadow: 'dynamic', reflect: false }); G.r.scene.add(this.root); this.root.visible = false;
  }
  /** `wave`: the right hand is busy, so the left one holds both. */
  update(b: Beast, P: { human: { root: THREE.Object3D; handL: THREE.Object3D; handR: THREE.Object3D } }, wave = 0) {
    const q = b.q, s = b.s, h = q.head, side = V(Math.cos(b.yaw), 0, -Math.sin(b.yaw)); q.root.updateMatrixWorld();
    for (const [k, sd] of [['L', 1], ['R', -1]] as const) {
      const a = V(sd * 0.088, -0.03, 0.332).applyQuaternion(h.quaternion).add(h.position).applyMatrix4(q.root.matrixWorld), held = P.human.handL.position.clone().lerp(P.human.handR.position, sd > 0 ? 0 : 1 - smooth(0.05, 0.5, wave)), c = P.human.root.localToWorld(held), pts: V3[] = [];
      for (let i = 0; i <= this.n; i++) { const t = i / this.n, w = Math.sin(Math.PI * t); pts.push(a.clone().lerp(c, t).addScaledVector(side, sd * 0.075 * s * w ** 0.7 * (1 - 0.35 * t)).addScaledVector(UP, -0.075 * s * w)); }
      for (let i = 0; i <= this.n; i++) { const d = pts[Math.min(this.n, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), x = side.clone().addScaledVector(d, -side.dot(d)).normalize(), y = d.clone().cross(x); this.rig.set(k + i, pts[i], new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, d))); }
    }
  }
}

