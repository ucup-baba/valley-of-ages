import * as THREE from 'three';
import { emit, G, on, who } from '../core/g';
import { inp } from '../core/input';
import { L, type Tx } from '../core/i18n';
import { clamp, damp, lerp, smooth, TAU, turnTo, wrapPi } from '../core/math';
import { rng, type Rng } from '../core/rng';
import { settings } from '../core/settings';
import { flag, save, setFlag, touch, writeSave } from '../core/state';
import { foeSkin, foeUniforms, type FoeU } from '../render/hero';
import { Beam, Bolts, bubble, Marks, type MarkKind } from '../render/marks';
import { U } from '../render/uniforms';
import { gilded } from '../render/echo';
import { hand } from '../actors/giants/cuckoo';
import { crystal } from '../actors/giants/kit';
import { ofAge, owed, stage } from '../actors/rig';
import { ARENAS, type Arena } from '../world/arenas';
import type { Air } from '../world/world';
import type { Col } from '../world/colliders';
import { model } from '../world/eraworld';
import type { Geo } from '../world/geo';
import { BRASS, cone, GOLD, INK, IVORY, RED } from '../world/tower/kit';
import { Accord, type Prey } from './accord';
import { Finale } from './finale';
import { GIANT } from '../text/giants';
import { act, hold } from './interact';
import type { Foe, Hit } from './foes';
import type { FlyDef, Winged } from './flight';
import type { Mounts } from './mounts';
import { stage as loft, under } from './stage';

export type V3 = THREE.Vector3; export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); const A = V(), B = V();
/** A stretch of behaviour, one frame per `yield`; what comes back is how long the frame was. */
export type Act = Generator<void, void, number>;
/** The ground, or the ice on it. */
export const floor = under;
/** The ground, or whatever water lies on it. */
export const surface = (x: number, z: number) => Math.max(floor(x, z), G.iceY != null || loft.on ? -99 : U.uWater.value);
const gentle = () => G.giants.two.mild === 1;
/** What happens a second time, a little later, is this colour. */
export const AGAIN = '#ffcf5c';

// ------------------------------------------------------------------------------------------------ what can be hit
export interface PartDef { id: string; /** Half width and height. */ r: number; h: number; /** Its middle, in the world. */ at: (o: V3) => V3; /** How much it minds. */ mul?: number; /** How much it takes the wind out of it. */ stag?: number; /** Whether it is there to be hit just now. */ when?: () => boolean; /** Glances off. */ hard?: () => boolean }
/** One place on a giant that an umbrella can reach. Looks to the rest of the scuffling rules like anybody else with a grievance. */
export class Part {
  readonly part = true; pos = V(); yaw = 0; vx = 0; vz = 0; y = 0; mark = 0; boss = true; s = 2; r: number; h: number; nose: number; keen = true;
  constructor(public g: Giant, public d: PartDef) { this.r = d.r; this.h = d.h; this.nose = d.r; }
  get hp() { return this.g.hp; } get max() { return this.g.max; } get k() { return this.g.kind; } get st() { return this.g.st === 'stun' ? 'stun' : 'circle'; }
  get solid() { return this.g.fighting && this.pos.y < G.player.pos.y + 3.1 && (this.d.when?.() ?? true); }
  dist(p: { x: number; z: number } = G.player.pos) { return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }
  struck(h: Hit) { return this.g.struck(this, h); }
  head(o: V3) { return o.set(this.pos.x, this.pos.y + this.h, this.pos.z); } eyeLevel(o: V3) { return o.set(this.pos.x, this.pos.y + this.h * 0.6, this.pos.z); }
  place() { this.d.at(this.pos); this.pos.y -= this.h / 2; }
}

// ------------------------------------------------------------------------------------------------ what can hit
export interface Blow { hurt?: number; push?: number; /** Reaches this high above the ground. */ top?: number; /** An umbrella held up does not stop all of it. */ heavy?: boolean; /** Turning it aside makes the giant stagger. */ parry?: boolean; ring?: boolean }
type Met = 'hit' | 'block' | 'parry' | 'miss';
/** A piece of ground on which something is about to happen. */
export class Zone {
  k = 0; fill = 0; hot = 0; done = false; hex = new THREE.Color(); private y = 0;
  constructor(public g: Giant, public kind: MarkKind, public x: number, public z: number, public R: number, public yaw = 0, public a = 0.5, public b = 0, hex = '#ff5a2a') { this.hex.set(hex); }
  inside(x: number, z: number, pad = 0.22) {
    const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz), { R, a, b } = this; switch (this.kind) {
      case 'disc': return d < R + pad; case 'ring': return d < R + pad && d > R * a - pad;
      case 'cone': return d < R + pad && d > R * b - pad && (d < 0.4 || Math.abs(wrapPi(Math.atan2(dx, dz) - this.yaw)) < a + pad / Math.max(d, 0.5));
      case 'lane': { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), f = dx * s + dz * c, w = dx * c - dz * s; return f > -pad && f < R + pad && Math.abs(w) < a * R + pad; } default: return false;
    }
  }
  /** Goes off. Says what became of the player. */
  fire(b: Blow = {}): Met {
    if (this.done) return 'miss'; this.done = true; this.fill = 1; this.hot = 1; const P = G.player; if (!this.inside(P.pos.x, P.pos.z) || P.pos.y - Math.max(floor(P.pos.x, P.pos.z), -99) > (b.top ?? 1.6)) return 'miss'; return this.g.lands(this.kind === 'lane' || this.kind === 'cone' ? this.g.pos.x : this.x, this.kind === 'lane' || this.kind === 'cone' ? this.g.pos.z : this.z, b);
  }
  /** Comes to nothing. */
  drop() { if (!this.done) { this.done = true; this.hot = 0; this.fill = 0; } }
  /** False once there is nothing left to draw. */
  step(dt: number) { this.k = this.done ? this.k - dt * (this.hot ? 3.4 : 7) : Math.min(1, this.k + dt * 7); if (this.hot) this.hot = Math.max(0.001, this.hot - dt * 4.5); void this.y; return this.k > 0; }
}
interface Wave { g: Giant; x: number; z: number; r: number; R: number; v: number; b: Blow; hit: boolean; hex: THREE.Color; w: number; grit: number }
export type ShotKind = 'rock' | 'ice' | 'coal' | 'can' | 'orb' | 'drop' | 'rocket' | 'pin' | 'bubble' | 'cone' | 'dart' | 'egg';
/** Something nasty left lying about: burning, sleepy or electric. */
interface Patch { g: Giant; x: number; z: number; r: number; t: number; T: number; kind: 'fire' | 'dust' | 'volt'; b: Blow; cool: number; hex: THREE.Color; puff: number }
export interface Shot { g: Giant; kind: ShotKind; p: V3; v: V3; gy: number; r: number; t: number; life: number; zone: Zone | null; b: Blow; /** Can be sent back with an umbrella. */ bat: boolean; mine: boolean; home: number; trail: number; m: THREE.Object3D | null; spin: V3; hex: string; onLand?: (s: Shot) => void; past?: boolean; /** Goes along the ground. */ roll?: boolean; /** Whom it is after. */ at: Prey }

/** How much each kind of blow takes the wind out of something that size. */
const STAG: Record<Hit['kind'], number> = { light: 2.6, heavy: 6, pop: 7, plunge: 9, riposte: 22, bash: 4, suds: 13 };
export type GiantState = 'sleep' | 'wake' | 'stalk' | 'act' | 'stun' | 'shift' | 'last' | 'fall' | 'friend' | 'wait';
/** Something it can do about you. */
export interface Trick { id: string; /** Distances from its middle at which it makes sense. */ near: number; far: number; odds: number; /** Only from this phase on. */ from?: number; /** …and only up to this one. */ upto?: number; /** Only when the player is this far round from the front, at least and at most. */ arc?: [number, number]; run: () => Act }

/** Something very large with something on its mind. */
export abstract class Giant {
  abstract id: string; abstract name: Tx; abstract title: Tx; abstract tricks: Trick[];
  era: number; body: any; u: FoeU = foeUniforms(); pos = V(); yaw = 0; vx = 0; vz = 0; hp: number; max: number; phase = 0; st: GiantState = 'sleep'; t = 0; stag = 0; parts: Part[] = []; cols: Col[] = []; home: Arena; /** Seconds of this fight, blows landed, blows taken. */ clock = 0; blows = 0; taken = 0; kind: any;
  r: number; /** How near it likes to be. */ keep = 6; walk = 2.6; run = 5; turn = 1.5; /** 0..1 how angry it looks, on top of the phase. */ rage = 0; charge = 0; flash = 0; dust = '#c9a878'; hex = '#ff5a2a';
  /** Whom it has in mind: whoever plays here, or the friend. */ prey: Prey = G.player; private readonly base: number; /** In somebody else's valley: where the host's copy is. */ goal: { x: number; z: number; yaw: number; vx: number; vz: number; at: number } | null = null; /** Somebody has seen enough of its entrance. */ cue = false; /** The entrance is being watched from here. */ seen = false;
  /** The light it brings along, and lamps of its own. */ readonly air: Air | null = null; lights: { x: number; y: number; z: number; k: number }[] = [];
  /** How wide the gap is through which the player stays in sight. */ private veil = 0;
  /** Never stands between the camera and the player, on its back or in front of it. */
  see(dt: number) { const p = G.player.pos, on = this.st !== 'wake' && !G.giants.film && !G.eye && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 45; this.veil = damp(this.veil, on ? (G.mounts?.high === this ? 2.3 : 1.3) : 0, on ? 5 : 14, dt); this.u.uVeil.value.set(p.x, p.y + (G.player.state === 'ride' ? 0.5 : 0.85), p.z, this.veil < 0.05 ? 0 : this.veil); }
  /** Where it is solid: bone, radius, half height, and how far along or above the bone. */ protected lumps: [string, number, number, number?, number?][] = [];
  protected script: Act | null = null; protected last = ''; protected cool = 1.5; protected rnd: Rng; protected still = 0; lastHit = 9; private zones: Zone[] = []; readonly beams: [Beam, Beam]; private topple = 0; private hush = 0;
  constructor(era: number, hp: number, r: number) { this.era = era; this.home = ARENAS[era]; this.base = this.max = this.hp = hp; this.r = r; this.rnd = rng(era * 77 + 5); this.beams = G.giants.beams; this.u.uNear.value = 2.6; this.u.uCharge.value = 0.4; }
  get skin() { return foeSkin(this.u); }
  protected part(id: string, r: number, h: number, at: (o: V3) => V3, o: Omit<PartDef, 'id' | 'r' | 'h' | 'at'> = {}) { const p = new Part(this, { id, r, h, at, ...o }); this.parts.push(p); return p; }
  /** The drawn line round it warms up as a blow comes nearer: 0 not at all, 1 now. */
  warn(q: number) { this.u.uWarn.value.w = q <= 0 ? 0 : smooth(0.1, 0.5, q) * (0.6 + 0.4 * Math.sin(this.t * lerp(12, 40, q * q))); }
  get fighting() { return this.st === 'stalk' || this.st === 'act' || this.st === 'stun' || this.st === 'shift'; }
  get won() { return !!save.f.giants?.[this.id]; }
  /** As it lies there, it can be spoken to. */
  get open() { return this.st === 'sleep'; }
  /** For making friends: how far from its nose one stands; the camera to the side of that, ahead of it and up; how far behind and above the person it looks, and how wide. */
  readonly meets: { gap: number; cam: [number, number, number]; look: [number, number]; fov: number } = { gap: 0.62, cam: [3.9, 1.0, 1.35], look: [0.9, 1.15], fov: 42 };
  /** It is being thanked, this very moment. */
  get thanked() { const f = G.giants.finale; return f.st === 'pat' && f.g === this; }
  /** Somewhere on it that a camera should look at. */
  abstract face(o: V3): V3; /** Somewhere on it that likes to be patted. */ nose(o: V3) { return this.face(o); }
  // ---- what every giant does in its own way
  protected abstract rest(dt: number): void; protected abstract friend(dt: number): void; protected abstract wander(dt: number, d: number, a: number): void; abstract intro(): Act; protected abstract roar(): Act; protected abstract down(): Act; protected abstract up(): Act; /** Beaten: sits down with stars round its head. */ abstract fall(): Act; /** Makes itself comfortable after the fight. */ abstract settle(): void;
  /** Where one of its bones is, `f` metres in front of it and `up` above. */
  bone(n: string, o: V3, f = 0, up = 0) { const b = this.body.rig.bones[this.body.rig.id[n]] as THREE.Bone; b.updateWorldMatrix(true, false); const s = this.body.s ?? 1; return o.set(0, up / s, f / s).applyMatrix4(b.matrixWorld); }
  /** A place on one of its bones, in its own measurements. */
  local(n: string, x: number, y: number, z: number, o = V()) { const b = this.body.rig.bones[this.body.rig.id[n]] as THREE.Bone; b.updateWorldMatrix(true, false); return o.set(x, y, z).applyMatrix4(b.matrixWorld); }
  protected solid() { this.lumps.forEach(([n, r, h, f, up], i) => { const c = (this.cols[i] ??= { t: 'c', x: 0, z: 0, y0: 0, y1: 0, r, noStand: true, noCam: true, tag: 'giant' }); this.bone(n, A, f ?? 0, up ?? 0); c.x = A.x; c.z = A.z; c.r = r; c.y0 = A.y - h; c.y1 = A.y + h; }); }
  /** Where it holds its eyes. */
  protected gaze(on: boolean) { if (this.body.look !== undefined) this.body.look = on ? A.copy(this.prey.pos).setY(this.prey.pos.y + 1.3).clone() : null; }

  // ---- words for the scripts
  /** Waits, doing something the while. */
  *wait(sec: number, f?: (q: number, dt: number) => void): Act { let t = 0; while (t < sec) { const dt: number = yield; t += dt; f?.(Math.min(1, t / sec), dt); } }
  /** Seconds of warning: kinder on request, shorter when it is cross. */
  wind(s: number) { return s * (gentle() ? 1.35 : 1) * [1, 0.94, 0.88][this.phase]; }
  toward() { const P = this.prey.pos, dx = P.x - this.pos.x, dz = P.z - this.pos.z; return { a: wrapPi(Math.atan2(dx, dz) - this.yaw), d: Math.hypot(dx, dz), yaw: Math.atan2(dx, dz) }; }
  /** Turns to whoever it is. */
  aim(dt: number, rate = this.turn) { const { a, yaw } = this.toward(); this.yaw = turnTo(this.yaw, yaw, rate * dt * clamp(Math.abs(a) * 3, 0.15, 1)); }
  /** Straight ahead, at this speed. */
  go(v: number) { this.vx = Math.sin(this.yaw) * v; this.vz = Math.cos(this.yaw) * v; }
  halt() { this.vx = this.vz = 0; }
  ahead(l: number, side = 0, o = V()) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return o.set(this.pos.x + s * l + c * side, this.pos.y, this.pos.z + c * l - s * side); }
  zone(kind: MarkKind, x: number, z: number, R: number, o: { yaw?: number; a?: number; b?: number; hex?: string } = {}) { const q = new Zone(this, kind, x, z, R, o.yaw ?? 0, o.a ?? 0.5, o.b ?? 0, o.hex ?? this.hex); this.zones.push(q); G.giants.zones.push(q); return q; }
  /** Something reaches the player. */
  lands(x: number, z: number, b: Blow): Met {
    if (!G.foes.mine || (!this.fighting && this.st !== 'last')) return 'miss'; const r: Met = G.brolly.meet({ foe: this.nearest(), x, z, hurt: b.hurt ?? 1, push: b.push ?? 5, ring: b.ring, heavy: b.heavy }); if (r === 'hit') { this.taken++; this.hush = 1.5; G.giants.two.ask(this, 'ouch'); } if (r === 'parry' && b.parry) this.parried(); else if (r === 'parry') this.tire(9); return r;
  }
  nearest(): Foe { let b = this.parts[0], s = 1e9; for (const p of this.parts) { const d = p.dist() + (p.solid ? 0 : 50); if (d < s) { s = d; b = p; } } return b as unknown as Foe; }
  wave(x: number, z: number, R: number, b: Blow = {}, v = 8, hex = '#ffe0a0', w = 0.5) { G.giants.waves.push({ g: this, x, z, r: 0.6, R, v, b: { top: 0.42, push: 4.5, ring: true, ...b }, hit: false, hex: new THREE.Color(hex), w, grit: 0 }); }
  bits(x: number, z: number, n: number, sp: number, hex = this.dust, size = 0.5) { const y = surface(x, z); G.fx.burst(n, { x, y: y + 0.25, z, size, grow: 1.6, life: 0.9, hex, a: 0.8, vy: 1.4, g: 2.2, drag: 2.2 }, 0.8, sp); }
  /** Clods of whatever the ground is made of. */
  clods(x: number, z: number, n: number, sp = 5, hex = this.dust) { const y = surface(x, z), F = G.fx; for (let i = 0; i < n; i++) { const a = F.rand() * TAU, s = sp * (0.4 + F.rand()); F.add({ x: x + Math.cos(a) * 0.5, y: y + 0.2, z: z + Math.sin(a) * 0.5, vx: Math.cos(a) * s * 0.7, vy: s * (0.7 + F.rand() * 0.8), vz: Math.sin(a) * s * 0.7, g: 14, size: 0.10 + 0.20 * F.rand(), life: 0.95, kind: 14, hex, drag: 0.4, wind: 0, spin: (F.rand() - 0.5) * 12 }); } }
  quake(k: number, at: V3 = this.pos) { if (settings.reduceMotion) return; const d = Math.hypot(at.x - G.player.pos.x, at.z - G.player.pos.z); G.cam.shakeAmt = Math.max(G.cam.shakeAmt, k * clamp(1.35 - d / 26, 0.1, 1)); }
  /** Rests between two thoughts. */
  protected *breath(sec: number, f?: (q: number, dt: number) => void): Act { yield* this.wait(sec * (gentle() ? 1.3 : 1), f); }

  // ---- and friends
  /** Makes itself low enough to climb. */
  kneel() {}
  /** Holds out a hand, flat, for somebody standing there. Says how much of it has arrived, 0..1. */
  offer(_at: V3, _dt: number) { return 1; }
  /** Somebody is on its back: it holds itself accordingly. */
  mounted() {}
  /** What it does when its rider asks for something impressive: `now(k)` is true once, `k` seconds in. */
  feat(_t: number, _now: (k: number) => boolean, _dt: number, _m: Mounts) {}
  /** What the water does with somebody who goes for a swim in the middle of an argument. */
  surge(_p: V3): V3 | null { return null; }
  /** Puts the solid parts where the bones are. */
  feel() { this.solid(); }
  /** Those with wings are ridden by the rules of flying. */
  get wings(): { d: FlyDef; b: Winged } | null { return null; }
  /** At full tilt, with somebody up. */ protected fast = false;
  /** Going about with somebody on top; the rider sees to the rest. */
  carried(dt: number, _by: Mounts) { this.t += dt; this.flash = 0; this.u.uFlash.value.w = 0; this.charge = damp(this.charge, 0, 2.5, dt); this.u.uCharge.value = damp(this.u.uCharge.value, 0.9 + this.charge * 1.6, 6, dt); }

  // ---- the fight
  set(st: GiantState, script: Act | null = null) { this.st = st; this.t = 0; this.script = script; }
  protected clear() { this.warn(0); for (const z of this.zones) z.drop(); this.zones.length = 0; for (const b of this.beams) b.off(); }
  /** Everything as it was before anybody said anything. */
  reset() { this.clear(); this.high = null; this.cue = this.seen = false; this.goal = null; this.prey = G.player; this.hp = this.max = this.base; this.phase = 0; this.stag = this.rage = this.charge = this.flash = this.clock = this.blows = this.taken = 0; this.vx = this.vz = 0; this.pos.set(this.home.x, floor(this.home.x, this.home.z), this.home.z); this.yaw = this.home.yaw; this.last = ''; this.set(this.won ? 'friend' : 'sleep'); this.u.uFlash.value.w = this.u.uWarn.value.w = 0; this.body.place(this.pos, this.yaw); this.settle(); if (this.body.cur) Object.assign(this.body.cur, this.body.goal); }
  /** Woken: a few pictures, which any button cuts short, and then it is serious. */
  *opening(): Act {
    const P = G.player, two = G.giants.two; P.frozen = true; P.vel.set(0, 0, 0); hold('giant', true); emit('giant', this, 'wake', this.pos); const it = this.intro(); let t = 0, said = false; it.next(0);
    /* two people see it through together: it is over when the host's is, or when either has seen enough */ for (;;) { const dt: number = yield; t += dt; const over = (t > 0.5 && G.giants.skip) || !!it.next(dt).done; if (this.cue) break; if (!over) { if (said && t > 20) break; continue; } if (!two.led) break; if (!said) { said = true; two.ask(this, 'go'); } }
    this.stage(); this.ready(); G.cam.yaw = P.yaw + Math.PI + 0.35; G.cam.pitch = 0.14; G.cam.to(null, 0.8); P.frozen = false; hold('giant', false); this.seen = false; this.begin(); emit('giant', this, 'begin', this.pos);
  }
  /** The same with nobody looking, at least not from here. */
  *unseen(): Act { yield* this.up(); this.ready(); let t = 0; while (!this.cue && t < 18) { const dt: number = yield; t += dt; this.gaze(true); this.aim(dt, 0.8); } this.ready(); this.begin(); }
  /** Where the camera stands while it introduces itself. */ protected shot = { pos: V(), look: V(), fov: 40 };
  /** A picture of it, from so far in front and to the side and so high up, looking at a place just as described. */
  protected frame(f: number, side: number, up: number, lf: number, ls: number, lu: number, fov: number) { const S = this.shot; this.ahead(f, side, S.pos); S.pos.y = surface(S.pos.x, S.pos.z) + up; this.ahead(lf, ls, S.look); S.look.y = this.pos.y + lu; S.fov = fov; }
  private staged = false;
  /** What is left of it when it changes its mind, and when it changes it again. */ readonly gates: readonly [number, number] = [2 / 3, 1 / 3];
  /** Puts the player where the fight will start, facing it, once nobody is looking. */
  protected stage(l = 9.5) { if (this.staged) return; this.staged = true; const P = G.player, two = G.giants.two; this.ahead(l, two.on ? (two.led ? 1.3 : -1.3) : 0, B); P.place(B.x, B.z, this.yaw + Math.PI, loft.on ? loft.y : undefined); P.frozen = true; }
  /** On its feet, whatever it was doing. */
  protected ready() {}
  /** How much more of it there is than the first time. */ protected get grade() { return 1; }
  wake() { const two = G.giants.two; if (two.led) { two.ask(this, 'wake'); return; } this.max = this.hp = Math.round(this.base * this.grade * two.weight); two.tell(this, 'wake', this.max, two.mild); this.rouse(); }
  rouse() { this.staged = this.fresh = this.cue = false; this.topple = 0; this.blows = this.taken = 0; this.seen = G.giants.two.watching(this); if (!this.seen) this.staged = true; this.prey = this.seen ? G.player : (G.both?.other ?? G.player); this.set('wake', this.seen ? this.opening() : this.unseen()); }
  begin() { this.set('stalk'); this.cue = false; this.cool = 0.5; this.clock = 0; this.lastHit = 9; if (this.seen || !G.giants.two.on || G.giants.two.near(this)) G.brolly.refill(); G.giants.two.tell(this, 'begin'); }
  /** It has been going on for a while. */
  join() { this.clear(); this.halt(); this.up().next(0); this.ready(); this.set('stalk'); this.cue = false; this.lastHit = 9; }
  /** Somebody has had to sit down: good manners, for the length of a cup of tea. */
  pause() { this.clear(); this.halt(); G.giants.clear(); this.stag = 0; this.up().next(0); this.ready(); this.set('wait'); G.giants.two.tell(this, 'pause'); }
  resume() { this.ready(); this.set('stalk'); this.cool = 1.6; this.lastHit = 9; G.giants.two.tell(this, 'resume'); }
  struck(p: Part, h: Hit): 'hit' | 'clang' | 'none' {
    if (!this.fighting || this.st === 'shift') return this.st === 'shift' ? 'clang' : 'none'; const two = G.giants.two; if (two.led) { /* what it is worth is for the host to say */ const hard = !!p.d.hard?.(); two.ask(this, 'hit', this.parts.indexOf(p), { dmg: h.dmg, dx: h.dx, dz: h.dz, push: h.push, kind: h.kind }); if (!hard) { this.flash = 1; this.lastHit = 0; } emit('giant', this, hard ? 'clang' : 'hurt', p.pos, h.kind); return hard ? 'clang' : 'hit'; } if (p.d.hard?.()) { this.tire(STAG[h.kind] * 0.4); emit('giant', this, 'clang', p.pos); return 'clang'; }
    const down = this.st === 'stun', dmg = h.dmg * (p.d.mul ?? 1) * (down ? 1.6 : 1); this.hp -= dmg; this.flash = 1; this.blows++; this.lastHit = 0; emit('giant', this, 'hurt', p.pos, h.kind);
    const gate = this.phase < 2 ? this.max * this.gates[this.phase] : 0; if (this.hp <= gate) { this.hp = Math.max(gate, 0.001); if (this.phase < 2) this.turnOver(); else this.finished(); return 'hit'; }
    if (!down) this.tire(STAG[h.kind] * (p.d.stag ?? 1)); return 'hit';
  }
  /** Winded, a little. At a hundred it goes over. */
  tire(n: number) { if (!this.fighting || this.st === 'stun' || this.st === 'shift') return; if (G.giants.two.led) { G.giants.two.ask(this, 'tire', n); return; } this.stag = Math.min(100, this.stag + (n * (gentle() ? 1.25 : 1)) / (1 + 0.3 * this.topple) / (this.max > this.base * this.grade * 1.05 ? 1.5 : 1)); if (this.stag >= 100) this.over(); }
  private twinkle = 0;
  /** What it can see just now. */
  protected stars(dt: number) { if ((this.twinkle -= dt) > 0) return; this.twinkle = 0.12; this.face(A); const b = this.t * 4.5; for (let i = 0; i < 3; i++) { const a = b + (i * TAU) / 3; G.fx.add({ x: A.x + Math.cos(a) * 1.1, y: A.y + 1.3 + 0.15 * Math.sin(a * 2), z: A.z + Math.sin(a) * 1.1, size: 0.42, life: 0.3, kind: 5, hex: '#ffd84f', a: 1, wind: 0, drag: 0, spin: 3 }); } }
  parried() { const two = G.giants.two; emit('giant', this, 'parried', this.pos); if (two.led) two.ask(this, 'parry'); else this.tire(30); if (this.st === 'act' && this.last !== 'flinch') { two.tell(this, 'flinch'); this.recoil(); } }
  recoil() { if (this.last === 'flinch' && this.st === 'act') return; this.clear(); this.last = 'flinch'; this.set('act', this.flinch()); }
  /** What the host's copy has thought of. This one had better hurry. */
  told(i: number, dice: Rng, phase: number) { const t = this.tricks[i]; if (!t) return; if (!this.fighting) { this.phase = phase; this.join(); } if (this.script) { this.clear(); this.high = null; this.ready(); } this.rnd = dice; this.last = t.id; this.set('act', t.run()); }
  /** Back on its feet, and looking up at what is about to happen. */
  *awe(): Act { yield* this.up(); this.ready(); for (;;) { this.gaze(true); const dt: number = yield; this.aim(dt, 0.6); } }
  /** Sits down at once, without going through how. */
  ease() { this.settle(); if (this.body.cur) Object.assign(this.body.cur, this.body.goal); }
  /** The ground has an opinion too. */
  boom(k = 1) { const { x, z } = this.pos; this.bits(x, z, 34 * k, 13, this.dust, 1.3 * k); this.clods(x, z, 34 * k, 12); }
  /** Turned aside: a step back, and a moment to think about it. */
  protected *flinch(): Act { this.halt(); yield* this.wait(1.3, (_, dt) => this.aim(dt, 0.4)); }
  over() { G.giants.two.tell(this, 'over'); this.clear(); this.stag = 100; this.halt(); this.topple++; emit('giant', this, 'topple', this.pos); G.brolly.freeze(0.1, 0.5); const me = this; this.set('stun', (function* (): Act { yield* me.down(); yield* me.wait(gentle() ? 6.5 : 5.2, (q, dt) => { me.stag = 100 * (1 - q); me.stars(dt); }); me.stag = 0; yield* me.up(); })()); }
  /** Loses its temper, and gets on with it differently. */
  turnOver() { G.giants.two.tell(this, 'shift'); this.clear(); this.halt(); this.stag = 0; const me = this; this.set('shift', (function* (): Act { yield* me.up(); me.phase++; me.fresh = true; emit('giant', me, 'phase', me.pos, me.phase); yield* me.roar(); })()); }
  finished(from?: number) { const two = G.giants.two; if (two.on) from ??= two.bearing(this); two.tell(this, 'last', from, [this.clock, this.blows, this.taken]); this.clear(); this.halt(); this.stag = 0; this.set('last', this.down()); if (two.near(this)) emit('giant', this, 'last', this.pos); G.giants.last(this, from); }
  /** One moment. */
  update(dt: number) {
    this.t += dt; this.u.uNear.value = this.st === 'wake' || G.giants.finale.on ? 0.3 : 2.6; this.flash = damp(this.flash, 0, 14, G.brolly.beat || dt); this.u.uFlash.value.w = clamp(this.flash * 1.15 - 0.1) * 0.55; const two = G.giants.two; if (two.on && !this.fighting && this.st !== 'wake' && !G.giants.finale.on) this.prey = who(this.pos) as Prey; const { a, d } = this.toward(); this.lastHit += dt; this.hush -= dt;
    if (this.fighting) { this.clock += dt; if (this.st !== 'stun' && this.lastHit > 3.5) this.stag = Math.max(0, this.stag - dt * 4); }
    const lit = this.st === 'sleep' ? 0.25 : this.st === 'friend' ? 0.7 : [0.8, 1.5, 2.5][this.phase]; this.u.uCharge.value = damp(this.u.uCharge.value, lit + this.charge * 1.6 + this.rage, 6, dt) ; this.charge = damp(this.charge, 0, 2.5, dt);
    const now = this.script; if (now) { if (now.next(dt).done && this.script === now /* it may have been given something else to do on the way */) { const was = this.st; if (was !== 'wake') { this.script = null; if (was === 'act' || was === 'stun' || was === 'shift') { this.set('stalk'); if (!two.led) this.prey = two.weigh(this, this.rnd()); this.cool = this.rnd.range(0.35, 0.95) * [1, 0.8, 0.6][this.phase] * (gentle() ? 1.8 : 1); } } } }
    else switch (this.st) {
      case 'sleep': this.rest(dt); break; case 'friend': this.friend(dt); break;
      case 'wait': this.friend(dt); break;
      case 'stalk': this.wander(dt, d, a); if (two.led) break; if (two.on && !two.fit(this.prey, this)) this.prey = two.weigh(this, 0); this.cool -= dt; if (this.cool < 0 && two.ready(this) && (this.hush < 0 || this.prey !== G.player)) { const t = this.choose(d, Math.abs(a)); if (t) { this.last = t.id; if (two.on) { const s = 1 + Math.floor(this.rnd() * 1e6); this.rnd = rng(s); two.tell(this, 'act', this.tricks.indexOf(t), s, this.prey === G.player ? 0 : 1, this.phase); } this.set('act', t.run()); } else this.cool = 0.25; } break;
    }
    this.move(dt); this.solid(); for (const p of this.parts) p.place(); this.zones = this.zones.filter((z) => !z.done);
  }
  private fresh = false;
  protected choose(d: number, a: number): Trick | null {
    if (this.fresh) { this.fresh = false; const t = this.tricks.find((t) => t.from === this.phase); if (t) return t; } // whatever is new in this act comes first
    const l = this.tricks.filter((t) => d >= t.near && d <= t.far && this.phase >= (t.from ?? 0) && this.phase <= (t.upto ?? 9) && (!t.arc || (a >= t.arc[0] && a <= t.arc[1]))); if (!l.length) return null; const w = l.map((t) => t.odds * (t.id === this.last ? 0.25 : 1)); let r = this.rnd() * w.reduce((x, y) => x + y, 0); for (const [i, q] of w.entries()) if ((r -= q) <= 0) return l[i]; return l[0];
  }
  /** Goes where it is going, within reason. */
  protected move(dt: number) {
    const h = this.home, p = this.pos, q = this.goal; p.x += this.vx * dt; p.z += this.vz * dt; if (q && this.fighting && G.giants.two.led) { const age = clamp((performance.now() - q.at) / 1000, 0, 0.25), ex = q.x + q.vx * age - p.x, ez = q.z + q.vz * age - p.z, e = Math.hypot(ex, ez), k = e > 6 && this.high == null ? 1 : 1 - Math.exp(-(e > 1.2 ? 4.5 : 2.2) * dt); p.x += ex * k; p.z += ez * k; this.yaw = turnTo(this.yaw, q.yaw, 0.9 * dt); } if (this.st !== 'friend') { const dx = p.x - h.x, dz = p.z - h.z, l = Math.hypot(dx, dz), m = this.reach; if (l > m) { p.x = h.x + (dx / l) * m; p.z = h.z + (dz / l) * m; } } this.footing(dt); this.body.update(dt, p, this.vx, this.vz, this.yaw);
  }
  /** Takes up its place this instant, whether anybody is looking or not. */
  lie() { this.move(1 / 60); }
  /** How far from the middle of its ground it will go. */
  protected get reach() { return this.home.r - 2; }
  /** Off the ground: how high the soles of its feet are. */ protected high: number | null = null;
  protected footing(dt: number) { if (this.high != null) { this.pos.y = this.high; return; } const y = floor(this.pos.x, this.pos.z); this.pos.y = Math.abs(this.pos.y - y) > 3 ? y : damp(this.pos.y, y, 10, dt); }
  /** Everything it left lying about disappears with it. */
  leave() { this.clear(); }
}

// ------------------------------------------------------------------------------------------------ keeping track of them
const SHOTS: Record<ShotKind, ((g: Geo) => void) | null> = {
  rock: (g) => g.set('stone', '#8d7a68', 0.1).rock(0.62, 0.52, 0.58, 4, 14, 7),
  ice: (g) => { g.set('crystal', '#bfeaff', 0, { emit: 0.25 }); crystal(g, V(0, -0.9, 0), V(0, 0.85, 0), 0.215); g.set('crystal', '#8fd8f8', 0, { emit: 0.2 }); crystal(g, V(0.05, -0.85, 0.05), V(0.23, 0.18, 0.10), 0.105, 6, 1); },
  coal: (g) => { g.set('stone', '#3a2622').rock(0.34, 0.30, 0.32, 9, 10, 6); g.set('glow', '#ff8a2a', 0, { emit: 1 }).ball(0.29, 0.27, 0.29, 9); },
  can: (g) => { g.set('ceramic', '#f3efe6').lathe([[0, -0.42], [0.15, -0.40], [0.17, -0.1], [0.17, 0.2], [0, 0.55]], 14); g.set('glow', '#ff9a3a', 0, { emit: 1 }).at(0, -0.44, 0, () => g.ball(0.11, 0.06, 0.11, 8)); g.set('ceramic', '#e2725a').at(0, 0.02, 0, () => g.cyl(0.178, 0.178, 0.08, 14)); for (let i = 0; i < 3; i++) g.at(0, -0.34, 0, () => g.at(0.2, 0, 0, () => g.box(0.16, 0.2, 0.03)), (i * TAU) / 3); },
  orb: (g) => { g.set('glow', '#fff2c0', 0, { emit: 1 }).ball(0.26, 0.26, 0.26, 14); }, drop: null, bubble: () => {},
  rocket: (g) => { g.set('cloth', '#d8343a').at(0, -0.05, 0, () => g.cyl(0.11, 0.11, 0.42, 12)); g.set('cloth', '#ffd468').at(0, 0.10, 0, () => g.cyl(0.115, 0.115, 0.09, 12)); g.set('cloth', '#2a4b91').at(0, 0.37, 0, () => g.lathe([[0.15, 0], [0, 0.26]], 12)); g.set('wood', '#d9b98a').tube([V(0.12, 0.2, 0), V(0.12, -0.5, 0), V(0.12, -0.95, 0)], () => 0.018, 5, { rows: 2 }); g.set('glow', '#ffb04a', 0, { emit: 1 }).at(0, -0.08, 0, () => g.ball(0.08, 0.05, 0.08, 8)); },
  pin: (g) => { g.set('wood', '#e8cfa0').ball(0.10, 0.07, 0.10, 10); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, b = a + 0.8; g.set('cloth', ['#d8343a', '#f8e9c9', '#2a4b91'][i % 3]).tube([V(Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07), V(Math.cos(a + 0.25) * 0.26, 0, Math.sin(a + 0.25) * 0.26), V(Math.cos(b) * 0.40, 0, Math.sin(b) * 0.40)], (t) => lerp(0.045, 0.062, t), 7, { rows: 6 }); g.set('glow', '#ffd27a', 0, { emit: 1 }).at(Math.cos(b) * 0.42, 0, Math.sin(b) * 0.42, () => g.ball(0.06, 0.06, 0.06, 7)); } },
  cone: (g) => g.at(0, 0.52, 0, () => cone(g, 1.02, 0.36, true)), dart: (g) => g.at(0, -0.85, 0, () => hand(g, 1.7, true)),
  egg: (g) => { // hatches at the hour, whichever hour that turns out to be
    g.set('ceramic', IVORY).at(0, 0.02, 0, () => g.lathe([[0, -0.33], [0.17, -0.29], [0.28, -0.14], [0.30, 0.02], [0.25, 0.18], [0.14, 0.31], [0, 0.36]], 20)); g.set('brass', GOLD).at(0, 0, 0.275, () => g.torus(0.185, 0.032, 24, 6), 0, Math.PI / 2); g.set('ceramic', '#fffaf0').at(0, 0, 0.27, () => g.ball(0.18, 0.18, 0.035, 18)); g.set('iron', INK); for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; g.at(Math.sin(a) * 0.14, Math.cos(a) * 0.14, 0.302, () => g.box(0.014, i % 3 ? 0.02 : 0.04, 0.01, { mid: true, b: 0 }), 0, 0, -a); } g.set('ceramic', RED); g.at(0, 0, 0.312, () => g.at(0, 0.05, 0, () => g.box(0.022, 0.12, 0.01, { mid: true, b: 0 })), 0, 0, 0.9); g.at(0, 0, 0.314, () => g.at(0, 0.035, 0, () => g.box(0.028, 0.085, 0.01, { mid: true, b: 0 })), 0, 0, -0.7);
    g.set('brass', BRASS); for (const s of [-1, 1]) { g.at(s * 0.155, 0.31, 0, () => g.dome(0.115, 0.10, 14), 0, 0, -s * 0.5); g.at(s * 0.15, -0.33, 0.05, () => g.ball(0.05, 0.075, 0.09, 8)); } g.set('iron', INK).tube([V(0, 0.34, 0), V(0, 0.42, 0)], () => 0.014, 5, { rows: 2 }); g.at(0, 0.44, 0, () => g.ball(0.035, 0.035, 0.035, 8)); g.set('brass', GOLD).at(0, 0.45, 0, () => g.torus(0.075, 0.014, 14, 5), 0, 0, Math.PI / 2);
  },
};
/** Seconds between the rings of a roar. What fills the picture must not flash more than three times a second: some heads cannot take it. */
export const PULSE = 0.36;
/** The six giants, and everything they throw. */
export class Giants {
  list: Giant[] = []; marks = new Marks(); beams: [Beam, Beam] = [new Beam(), new Beam()]; bolts = new Bolts(); zones: Zone[] = []; waves: Wave[] = []; shots: Shot[] = []; private patches: Patch[] = []; private spikes: { m: THREE.Object3D; t: number; h: number; x: number; y: number; z: number }[] = []; private pool: Record<string, THREE.Object3D[]> = {}; private r = rng(4242); /** Seconds the player has been too far away. */ private gone = 0; private rim = 0;
  /** The camera may leave the player for this. */ film: Act | null = null; readonly finale = new Finale(); /** For when there are two people. */ readonly two = new Accord(this);
  private lit = stage.age == null;
  constructor() { for (const m of [this.marks.mesh, this.beams[0].mesh, this.beams[1].mesh, this.bolts.mesh]) { m.userData.later = true; G.r.show(m, { late: true }); G.r.scene.add(m); } on('arrive', () => this.muster()); /* on its own ground now, and on its own ice */ on('near', (k: number) => { const g = this.list.find((q) => q.era === k); g?.reset(); g?.lie(); }); }
  *build(makers: [number, () => Giant][]): Generator<void> { for (const [e, make] of makers) { const g = ofAge(e, make, true); g.body.root.traverse((c) => { c.userData.later = true; }); g.feel(); const w = g.wings; if (w) G.flight.add(w.d, w.b, g.home.x, g.home.z, g.home.yaw).giant = g; G.cast.put(e, g.body.root, g.body.s ?? 1); G.eras[e].actors.push({ cols: g.cols }); this.list.push(g); yield; } }
  /** The giant of this age. */
  get here(): Giant | null { return loft.on ? this.guest : (this.list.find((g) => g.era === G.era) ?? null); }
  /** Whoever lives at the top of the tower, once one gets there. */ guest: Giant | null = null; /** Somebody has put the lights out: what that looks like, and how far they have got with it. */ gloom: { air: Air; k: number } | null = null;
  /** …if it is up and cross. */
  get on(): Giant | null { const g = this.here; return g && (g.fighting || g.st === 'last' || g.st === 'wait') && this.two.near(g) ? g : null; }
  get parts(): Part[] { const g = this.here; return g?.fighting ? g.parts : []; }
  /** What the camera should mind besides the player: a place, and how strongly. */
  view(o: V3): V3 | null { const g = this.on; return g ? g.face(o) : null; }
  /** Out of arguments: time for the last word. */
  last(g: Giant, from?: number) { this.clear(); if (!this.two.watching(g)) return; this.film = this.finale.film(g, from); this.film.next(0); }
  /** Nothing but the film matters just now. */
  get filming() { const g = this.here; return this.finale.on || (g?.st === 'wake' && g.seen); }
  /** What can be said to it, and by whom. */
  init() {
    const P = () => G.player, free = () => !this.film && !G.mounts?.on && !G.ride?.on && !G.foes?.busy, home = (g: Giant) => Math.hypot(g.pos.x - g.home.x, g.pos.z - g.home.z) < 5, at = (o: V3) => { const g = this.here; return g ? g.nose(o).setY(Math.min(o.y + 0.5, P().pos.y + 2.4)) : o.set(0, -99, 0); }, off = () => this.two.mild === 2;
    act({ id: 'wake-giant', era: null, r: 6.5, up: 9, rank: 0.1, label: () => L(off() ? GIANT.meet : GIANT.wake[G.era]), at, when: () => !!this.here?.open && free() && (!loft.on || off()), run: () => { const g = this.here!; if (off()) { this.film = this.finale.meet(g); this.film.next(0); } else g.wake(); } });
    act({ id: 'spar-giant', era: null, r: 3.2, up: 9, rank: 0.3, label: GIANT.again, at, when: () => { const g = this.here; return !!g && g.st === 'friend' && g.t > 3 && !off() && free() && (home(g) || loft.on) && !G.both?.steed.holds(g); }, run: () => this.here!.wake() });
    on('sitdown', () => { const g = this.here; if (g?.fighting && !this.two.on) g.pause(); });
  }
  /** Everybody back to bed, also in the other ages. */
  muster() { this.finale.stop(); for (const g of this.list) { g.reset(); g.lie(); } this.clear(); this.film = null; hold('giant', false); }
  clear() { this.zones.length = 0; this.waves.length = 0; for (const s of this.shots) if (s.m) s.m.visible = false; this.shots.length = 0; for (const s of this.spikes) s.m.visible = false; this.spikes.length = 0; this.patches.length = 0; for (const b of this.beams) b.off(); this.bolts.clear(); }

  // ---- things in the air
  shoot(g: Giant, kind: ShotKind, p: V3, v: V3, o: Partial<Shot> = {}): Shot {
    let m: THREE.Object3D | null = null; const make = SHOTS[kind], late = o.hex === AGAIN; if (make) { const l = (this.pool[late ? kind + '2' : kind] ??= []); m = l.find((q) => !q.visible) ?? null; if (!m && l.length < 16) { if (kind === 'bubble') G.r.show((m = bubble()), { late: true }); else m = late ? gilded(make, this.r) : model(make, this.r, 'dynamic'); G.r.scene.add(m); l.push(m); } if (m) { m.visible = true; m.position.copy(p); m.scale.setScalar(1); } }
    const s: Shot = { g, kind, p: p.clone(), v: v.clone(), gy: 0, r: 0.4, t: 0, life: 6, zone: null, b: {}, bat: false, mine: false, home: 0, trail: 0, m, spin: V(this.r() * 5, this.r() * 5, this.r() * 5), hex: g.hex, at: g.prey, ...o }; if (m) m.scale.setScalar(s.r / 0.4); this.shots.push(s); return s;
  }
  /** Thrown in an arc, with a circle where it will come down. */
  lob(g: Giant, kind: ShotKind, from: V3, x: number, z: number, T: number, R: number, b: Blow, o: Partial<Shot> = {}) { const y = surface(x, z), gy = o.gy ?? 14, v = V((x - from.x) / T, (y - from.y) / T + 0.5 * gy * T, (z - from.z) / T); const zone = g.zone('disc', x, z, R, { hex: o.hex }); return this.shoot(g, kind, from, v, { gy, life: T, zone, b, ...o }); }
  /** Ice, or something like it, comes up out of the ground, and goes again. */
  spike(x: number, z: number, h = 1, hex = '#dff6ff') {
    const l = (this.pool.ice ??= []); let m = l.find((q) => !q.visible); if (!m && l.length < 90) { m = model(SHOTS.ice!, this.r, 'dynamic'); G.r.scene.add(m); l.push(m); } const y = surface(x, z); G.fx.burst(3, { x, y: y + 0.2, z, size: 0.3, grow: 0.8, life: 0.5, hex, a: 0.7, vy: 1.6, g: 3, drag: 2 }, 0.3, 2.4); if (!m) return;
    m.visible = true; m.rotation.set((this.r() - 0.5) * 0.5, this.r() * TAU, (this.r() - 0.5) * 0.5); m.scale.set(h * 1.15, h, h * 1.15); m.position.set(x, y - h, z); this.spikes.push({ m, t: 0, h, x, y, z });
  }
  /** Leaves something on the ground that is better not stood in. */
  burn(g: Giant, x: number, z: number, r: number, T: number, kind: Patch['kind'] = 'fire', b: Blow = { hurt: 1, push: 3 }, hex = kind === 'fire' ? '#ff7a2a' : kind === 'dust' ? '#c9a2ff' : '#7fe9ff') { if (this.patches.length > 26) this.patches.shift(); this.patches.push({ g, x, z, r, t: 0, T, kind, b, cool: 0.12, hex: new THREE.Color(hex), puff: 0 }); }
  private smoulder(p: Patch, dt: number) {
    p.t += dt; const P = G.player.pos, F = G.fx, k = smooth(0, 0.15, p.t) * (1 - smooth(p.T - 0.4, p.T, p.t)); p.cool -= dt; if (p.cool < 0 && k > 0.4 && Math.hypot(P.x - p.x, P.z - p.z) < p.r + 0.1 && P.y - surface(p.x, p.z) < 1.1) { p.cool = 0.9; p.g.lands(p.x, p.z, p.b); }
    if ((p.puff -= dt) < 0) { p.puff = 0.05 / Math.max(0.6, p.r); const a = F.rand() * TAU, l = p.r * Math.sqrt(F.rand()), x = p.x + Math.cos(a) * l, z = p.z + Math.sin(a) * l, y = surface(x, z); if (p.kind === 'fire') F.add({ x, y: y + 0.1, z, vy: 1.6 + 1.8 * F.rand(), size: (0.32 + 0.4 * F.rand()) * k, grow: -0.2, life: 0.42, kind: 1, hex: F.rand() < 0.3 ? '#ffd27a' : '#ff8a2e', a: 0.9, wind: 0.2 }); else if (p.kind === 'dust') F.add({ x, y: y + 0.3 + 0.5 * F.rand(), z, vy: 0.35, size: 0.10 + 0.12 * F.rand(), life: 1.1, kind: F.rand() < 0.4 ? 5 : 2, hex: F.rand() < 0.5 ? '#e6c8ff' : '#ffe9a8', a: 0.75 * k, wind: 0.3, spin: 2 }); else F.add({ x, y: y + 0.15, z, vy: 2.4, vx: (F.rand() - 0.5) * 5, vz: (F.rand() - 0.5) * 5, size: 0.28, life: 0.16, kind: 8, hex: '#bff4ff', a: 0.9 * k, wind: 0 }); }
    return p.t < p.T;
  }
  /** Something for the crowd: a chrysanthemum of sparks. */
  firework(x: number, y: number, z: number, hex: string, k = 1) { const F = G.fx, n = Math.round(22 * k + 8); for (let i = 0; i < n; i++) { const a = F.rand() * TAU, b = Math.asin(2 * F.rand() - 1), s = (5.5 + F.rand()) * k; F.add({ x, y, z, vx: Math.cos(a) * Math.cos(b) * s, vy: Math.sin(b) * s + 0.8, vz: Math.sin(a) * Math.cos(b) * s, g: 3.4, drag: 1.7, size: (0.20 + 0.14 * F.rand()) * Math.sqrt(k), life: 0.9 + 0.5 * F.rand(), kind: i % 3 ? 2 : 5, hex: i % 4 ? hex : '#fff6d8', a: 1, wind: 0.1, spin: 4 }); } F.add({ x, y, z, size: 0.6 * k, grow: 7 * k, life: 0.3, kind: 6, hex, a: 0.8, wind: 0, drag: 0 }); F.add({ x, y, z, size: 1.5 * k, life: 0.16, kind: 2, hex: '#fff6d8', a: 0.9, wind: 0, drag: 0 }); emit('giant', this.here, 'firework', V(x, y, z), k); }
  private end(i: number) { const s = this.shots[i]; if (!s) return; if (s.m) s.m.visible = false; this.shots.splice(i, 1); }
  /** An umbrella swings through whatever is flying about. */
  bat(hit: (p: V3, r: number) => boolean): number { let n = 0; for (const s of this.shots) if (s.bat && !s.mine && hit(s.p, s.r + 0.2)) { this.back(s); n++; } return n; }
  private back(s: Shot) { s.mine = true; s.t = 0; s.life = 2.2; s.gy = 0; s.zone?.drop(); s.zone = null; const t = s.g.face(A), l = t.distanceTo(s.p); s.v.copy(t).sub(s.p).multiplyScalar(17 / Math.max(l, 1)); emit('giant', s.g, 'return', s.p); G.fx.add({ x: s.p.x, y: s.p.y, z: s.p.z, size: 0.4, grow: 5, life: 0.25, kind: 6, hex: '#fff6d0', a: 0.9, wind: 0 }); }
  /** Down it comes. */
  strike(x: number, z: number, hex = '#8fe6ff', w = 0.55) { const y = surface(x, z); this.bolts.add(V(x + (this.r() - 0.5) * 7, y + 26, z + (this.r() - 0.5) * 7), V(x, y, z), hex, w); G.fx.burst(10, { x, y: y + 0.2, z, size: 0.26, life: 0.35, kind: 8, hex, vy: 4, g: 10, drag: 1.4 }, 0.3, 7); G.fx.add({ x, y: y + 0.14, z, size: 0.5, grow: 9, life: 0.24, kind: 7, hex, a: 1, wind: 0, drag: 0 }); G.fx.add({ x, y: y + 0.6, z, size: 1.6, grow: 2, life: 0.2, kind: 2, hex, a: 0.9, wind: 0, drag: 0 }); emit('giant', this.here, 'bolt', V(x, y, z)); }

  update(dt: number, real: number) {
    if (G.travel.moving) { this.clear(); G.world.tinge(null, 0, real * 3); return; } const P = G.player, o = G.both?.other as Prey | null, g = this.here, up = !!g && (g.fighting || g.st === 'wake' || g.st === 'last' || g.st === 'wait') && this.two.near(g); const dim = this.gloom, sky = up ? g!.air : dim ? dim.air : G.flight?.sky ?? G.both?.steed.sky ?? null; G.world.tinge(sky, up ? [0.8, 0.92, 1][g!.phase] : dim ? dim.k : sky ? 0.85 : 0, real); this.bolts.update(real); if (this.film) { if (this.film.next(real).done) this.film = null; }
    if (!this.lit) this.lit = !owed(G.era) && G.r.primed;
    for (const q of loft.on ? (g ? [g] : []) : this.list) if (q === this.guest || q.era === G.era) { const out = (p: Prey) => Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) > 95, off = !this.lit || (out(P) && G.mode === 'play'), far = off && !(this.lit && o && !out(o)); q.body.root.visible = !off; const by = G.both?.steed.holds(q) ? G.both.steed.feet : G.mounts?.giant === q || G.flight?.holds(q) ? G.mounts : null, held = !!by; if (by) q.carried(dt, by); else if (!far) q.update(dt); if (!far) q.see(real); if (q.st === 'friend' && q.t > 6 && !held && !this.two.led) this.stray(q); }
    for (let i = this.spikes.length - 1; i >= 0; i--) { const s = this.spikes[i], t = (s.t += dt), k = t < 0.09 ? t / 0.09 : 1 - smooth(1.5, 2.1, t); s.m.position.y = s.y - s.h * 0.9 + s.h * 1.55 * k; if (t > 2.1) { s.m.visible = false; this.spikes.splice(i, 1); } }
    // any of these may reach the player, who may then sit down for tea, which clears the table: so look twice
    for (let i = this.patches.length - 1; i >= 0; i--) { const p = this.patches[i]; if (p && !this.smoulder(p, dt)) this.patches.splice(i, 1); }
    for (let i = this.zones.length - 1; i >= 0; i--) if (!this.zones[i].step(real)) this.zones.splice(i, 1);
    for (let i = this.waves.length - 1; i >= 0; i--) { const w = this.waves[i]; if (!w) continue; const was = w.r; w.r += w.v * dt; const d = Math.hypot(P.pos.x - w.x, P.pos.z - w.z), up = P.pos.y - floor(P.pos.x, P.pos.z); if (!w.hit && d > was - w.w * 0.6 && d < w.r + w.w * 0.6 && up < (w.b.top ?? 0.42)) { w.hit = true; w.g.lands(w.x, w.z, w.b); } if ((w.grit -= w.v * dt) < 0) { w.grit = 1.1; const n = Math.ceil(w.r * 1.3); for (let k = 0; k < n; k++) { const a = this.r() * TAU, x = w.x + Math.cos(a) * w.r, z = w.z + Math.sin(a) * w.r; G.fx.add({ x, y: surface(x, z) + 0.15, z, vx: Math.cos(a) * 2, vz: Math.sin(a) * 2, vy: 1.2, size: 0.26, grow: 0.9, life: 0.5, hex: w.g.dust, a: 0.6, g: 1.5, drag: 2 }); } } if (w.r > w.R) this.waves.splice(i, 1); }
    for (let i = this.shots.length - 1; i >= 0; i--) if (this.shots[i]) this.fly(this.shots[i], i, dt); if (g) this.mind(g, real); this.two.update(real, g);
    const L = this.marks.list; L.length = 0; for (const z of this.zones) L.push({ kind: z.kind, x: z.x, z: z.z, yaw: z.yaw, R: z.R, a: z.a, b: z.b, fill: z.fill, hot: z.hot, hex: z.hex, k: clamp(z.k) }); for (const p of this.patches) L.push({ kind: 'disc', x: p.x, z: p.z, yaw: 0, R: p.r, a: 0, b: 0, fill: 1, hot: 0, hex: p.hex, k: 0.62 * smooth(0, 0.2, p.t) * (1 - smooth(p.T - 0.5, p.T, p.t)) }); for (const w of this.waves) L.push({ kind: 'wave', x: w.x, z: w.z, yaw: 0, R: w.r + w.w, a: w.r / (w.r + w.w), b: w.w / (w.r + w.w), fill: 0, hot: 0, hex: w.hex, k: 1 - smooth(w.R * 0.8, w.R, w.r) });
    this.rim = damp(this.rim, g?.fighting && up ? 1 : 0, 2.5, real); if (this.rim > 0.02 && g) { const R = g.home.r + 3; L.push({ kind: 'wave', x: g.home.x, z: g.home.z, yaw: 0, R, a: 0.985, b: 0.014, fill: 0, hot: 0, hex: RIM.set(g.hex), k: this.rim * 0.4 }); } this.marks.draw(loft.on ? loft.y : G.iceY ?? (G.era === 5 ? U.uWater.value : -99));
  }
  /** Left somewhere, it finds its own way home, once nobody is looking. */
  private stray(g: Giant) { const h = g.home; if (Math.hypot(g.pos.x - h.x, g.pos.z - h.z) < 5) return; for (const { pos: P } of [G.player, G.both?.other].filter(Boolean)) if (Math.hypot(P.x - g.pos.x, P.z - g.pos.z) < 38 || Math.hypot(P.x - h.x, P.z - h.z) < 38) return; this.two.tell(g, 'reset'); g.reset(); }
  private fly(s: Shot, i: number, dt: number) {
    const P = G.player; s.t += dt; if (s.mine) { const t = s.g.face(A), l = t.distanceTo(s.p); if (l < 1.5 || !s.g.fighting) { this.end(i); if (s.g.fighting) { s.g.struck(s.g.parts[s.g.parts.length - 1], { dmg: 3, dx: 0, dz: 1, push: 0, kind: 'suds' }); this.boom(s.p, s.hex, 1.2); emit('suds', s.g); } return; } s.v.copy(t).sub(s.p).multiplyScalar(17 / l); }
    else if (s.home) { B.copy(s.at.pos).setY(s.at.pos.y + 1.1).sub(s.p).normalize(); const v = s.v.length(); s.v.addScaledVector(B, s.home * dt).setLength(v); }
    s.v.y -= s.gy * dt; s.p.addScaledVector(s.v, dt); if (s.roll && !s.mine) s.p.y = surface(s.p.x, s.p.z) + s.r; else if (s.kind === 'bubble' && !s.mine) s.p.y = Math.max(s.p.y, surface(s.p.x, s.p.z) + s.r * 1.05); if (s.zone) s.zone.fill = clamp(s.t / s.life); if (s.m) { s.m.position.copy(s.p); if (s.kind === 'pin') { s.m.rotation.set(0, Math.atan2(s.v.x, s.v.z), Math.PI / 2, 'YXZ'); s.m.rotateY(-s.t * 13); } else if (s.kind === 'ice' || s.kind === 'can' || s.kind === 'rocket' || s.kind === 'dart') { B.copy(s.v).normalize(); s.m.quaternion.setFromUnitVectors(UP, B); if (s.kind === 'dart') s.m.rotateY(s.t * 11); } else if (s.kind === 'egg' && s.roll && !s.mine) { /* hopping with impatience */ const q = clamp(s.t / s.life), w = lerp(9, 21, q); s.m.position.y += Math.abs(Math.sin(s.t * w * 0.5)) * lerp(0.05, 0.30, q); s.m.rotation.set(0, Math.atan2(P.pos.x - s.p.x, P.pos.z - s.p.z), Math.sin(s.t * w) * lerp(0.06, 0.26, q)); } else { s.m.rotation.x += s.spin.x * dt; s.m.rotation.y += s.spin.y * dt; } }
    if ((s.trail -= dt) < 0) { s.trail = 0.03; const F = G.fx; if (s.hex === AGAIN && !s.mine) { F.add({ x: s.p.x, y: s.p.y, z: s.p.z, size: s.r * 2, grow: -1, life: 0.34, kind: 2, hex: AGAIN, a: 0.6, wind: 0, drag: 0 }); if (F.rand() < 0.4) F.add({ x: s.p.x, y: s.p.y, z: s.p.z, vx: (F.rand() - 0.5) * 2, vy: (F.rand() - 0.5) * 2, vz: (F.rand() - 0.5) * 2, size: 0.16, life: 0.6, kind: 5, hex: '#fff0b8', a: 1, drag: 1, spin: 4 }); } else if (s.kind === 'egg') { if (s.roll) s.trail = 9; else F.add({ x: s.p.x, y: s.p.y, z: s.p.z, size: 0.2, life: 0.4, kind: 5, hex: '#ffe9a8', a: 0.9, drag: 1, spin: 4 }); } else if (s.kind === 'dart') F.add({ x: s.p.x, y: s.p.y, z: s.p.z, vx: s.v.x * 0.4, vy: s.v.y * 0.4, vz: s.v.z * 0.4, size: 0.8, life: 0.16, kind: 8, hex: s.mine ? '#fff6d0' : s.hex, a: 0.8, wind: 0, drag: 0 }); else if (s.kind === 'cone') { F.add({ x: s.p.x, y: s.p.y, z: s.p.z, size: 0.34, grow: 1.1, life: 0.7, hex: '#8f8378', a: 0.55, drag: 1 }); F.add({ x: s.p.x, y: s.p.y - 0.4, z: s.p.z, size: 0.4, life: 0.2, kind: 1, hex: '#ff9a3e', a: 0.9 }); } else if (s.kind === 'rocket' || s.kind === 'pin') { for (let k = 0; k < 2; k++) F.add({ x: s.p.x, y: s.p.y, z: s.p.z, vx: (F.rand() - 0.5) * 3 - s.v.x * 0.15, vy: (F.rand() - 0.2) * 3, vz: (F.rand() - 0.5) * 3 - s.v.z * 0.15, g: 5, size: 0.15 + 0.1 * F.rand(), life: 0.5, kind: k ? 5 : 2, hex: k ? '#fff0b8' : s.hex, a: 1, drag: 1.2, spin: 4 }); } else if (s.kind === 'coal' || s.kind === 'can') { F.add({ x: s.p.x, y: s.p.y, z: s.p.z, size: 0.22, grow: 0.5, life: 0.5, hex: '#8a7f78', a: 0.5, drag: 1 }); F.add({ x: s.p.x, y: s.p.y, z: s.p.z, size: 0.2, life: 0.22, kind: 1, hex: '#ffb04a', a: 0.9 }); } else if (s.kind === 'ice') F.add({ x: s.p.x, y: s.p.y, z: s.p.z, size: 0.12, grow: 0.3, life: 0.4, hex: '#eafaff', a: 0.6 }); else if (s.kind === 'bubble') { if (F.rand() < 0.25) F.add({ x: s.p.x, y: s.p.y - s.r * 0.6, z: s.p.z, vy: -0.3, size: 0.09 + 0.06 * F.rand(), life: 0.7, kind: 11, hex: '#e4fbff', a: 0.9 }); } else if (s.kind === 'orb') F.add({ x: s.p.x, y: s.p.y, z: s.p.z, size: 0.5, grow: -0.8, life: 0.4, kind: 2, hex: s.mine ? '#ffffff' : s.hex, a: 0.8, wind: 0 }); else if (s.kind === 'drop') { const q = s.r * 0.35; F.add({ x: s.p.x, y: s.p.y, z: s.p.z, vx: s.v.x * 0.96, vy: s.v.y * 0.96, vz: s.v.z * 0.96, size: s.r * 1.5, life: 0.12, kind: 13, hex: '#dff6ff', a: 1, g: s.gy, wind: 0, drag: 0 }); F.add({ x: s.p.x + (F.rand() - 0.5) * q, y: s.p.y + 0.3, z: s.p.z + (F.rand() - 0.5) * q, vx: s.v.x * 0.5, vy: s.v.y * 0.5, vz: s.v.z * 0.5, size: s.r * (0.25 + 0.3 * F.rand()), life: 0.4, kind: 13, hex: '#dff6ff', a: 0.9, g: 6 }); } else F.add({ x: s.p.x, y: s.p.y, z: s.p.z, size: 0.16, grow: 0.4, life: 0.4, hex: s.g.dust, a: 0.45 }); }
    if (s.mine) { if (s.t > s.life) this.end(i); return; }
    if (!s.zone) { const o = G.both?.other as Prey | null; if (o && !s.past && Math.hypot(s.p.x - o.pos.x, (s.p.y - o.pos.y - 1.1) * 0.8, s.p.z - o.pos.z) < s.r + 0.4) { this.burst(s); this.end(i); return; } const y = P.pos.y + 1.1, d = Math.hypot(s.p.x - P.pos.x, (s.p.y - y) * 0.8, s.p.z - P.pos.z); if (d < s.r + 0.42 && !s.past) { const l = Math.hypot(s.v.x, s.v.z) || 1, r = s.g.lands(P.pos.x - (s.v.x / l) * 1.4, P.pos.z - (s.v.z / l) * 1.4, s.b); if (r === 'parry' && s.bat) { this.back(s); return; } if (r !== 'miss') { this.burst(s); this.end(i); return; } s.past = true; } if (s.p.y < surface(s.p.x, s.p.z) + 0.05 || s.t > s.life) { this.burst(s); s.onLand?.(s); this.end(i); } return; }
    if (s.t >= s.life) { s.p.y = surface(s.p.x, s.p.z) + 0.2; s.zone.fire(s.b); this.boom(s.p, s.hex, s.zone.R * 0.7); emit('giant', s.g, 'crash', s.p, s.kind); s.g.quake(0.45, s.p); s.onLand?.(s); this.end(i); }
  }
  /** The end of whatever it was. */
  private burst(s: Shot) { if (s.kind !== 'bubble') { this.boom(s.p, s.hex, 0.8); return; } const F = G.fx, { x, y, z } = s.p; F.add({ x, y, z, size: s.r, grow: 5, life: 0.18, kind: 6, hex: '#ffffff', a: 0.9, wind: 0, drag: 0 }); F.burst(16, { x, y, z, size: 0.2, life: 0.55, kind: 13, hex: '#dff6ff', a: 0.95, vy: 1.5, g: 11, drag: 0.5, wind: 0 }, s.r, 5); F.burst(5, { x, y, z, size: 0.10, life: 0.9, kind: 11, hex: '#e4fbff', a: 0.9, g: -0.3, drag: 1.5 }, s.r, 2); emit('giant', s.g, 'pop', s.p); }
  boom(p: V3, hex: string, k: number) { const F = G.fx; F.burst(8, { x: p.x, y: p.y + 0.2, z: p.z, size: 0.4 * k, grow: 1.4, life: 0.6, hex: '#e8dccb', a: 0.7, vy: 1.2, drag: 2.4 }, 0.4 * k, 3 * k); F.burst(8, { x: p.x, y: p.y + 0.2, z: p.z, size: 0.3, life: 0.3, kind: 8, hex, vy: 3, g: 9, drag: 1.4 }, 0.2, 6 * k); F.add({ x: p.x, y: p.y + 0.14, z: p.z, size: 0.4, grow: 6 * k, life: 0.24, kind: 7, hex, a: 0.9, wind: 0, drag: 0 }); }
  /** Whoever walks away from an argument has ended it. */
  private mind(g: Giant, dt: number) {
    const P = G.player, d = Math.hypot(P.pos.x - g.home.x, P.pos.z - g.home.z); if (!g.fighting) { this.gone = 0; if (d < 26 && g.st === 'sleep' && G.mode === 'play' && P.grounded && !loft.on) G.story.think('g.see'); return; } if (this.two.led) return; const o = G.both?.other as Prey | null, off = (d > g.home.r + 6 || !!G.flight?.on || !!G.mounts?.on) && !(o && Math.hypot(o.pos.x - g.home.x, o.pos.z - g.home.z) < g.home.r + 6); this.gone = off ? this.gone + dt * (d > g.home.r + 14 ? 3 : 1) : 0; if (this.gone > 3.5) { this.two.tell(g, 'bored'); if (this.two.near(g) || !this.two.on) emit('giant', g, 'bored', g.pos); this.clear(); g.reset(); this.gone = 0; }
  }
  /** What to call it a day with, for the record. */
  settle(g: Giant) { if (this.two.led) return; /* it goes into the host's book */ const t = Math.round(g.clock); if (g === this.guest) { const was = this.best(g); setFlag('tower', { ...((flag('tower') as object) ?? {}), time: was && t ? Math.min(was, t) : was || t }); return; } const all = (save.f.giants ??= {}), was = all[g.id]; all[g.id] = { n: (was?.n ?? 0) + 1, t: was?.t && t ? Math.min(was.t, t) : was?.t || t }; touch(); writeSave(); }
  /** The quickest it has ever been settled, in seconds. */
  best(g: Giant): number { return (g === this.guest ? (flag('tower') as { time?: number } | undefined)?.time : save.f.giants?.[g.id]?.t) ?? 0; }
  /** Buttons that would hurry a film along. */
  get skip() { return inp.take('act') || inp.take('attack') || inp.take('jump'); }
  /** Somewhere at the edge, on the player's side, for a sit-down. */
  refuge() { const g = this.on; if (!g) return null; const P = G.player.pos, h = g.home, a = Math.atan2(P.x - g.pos.x, P.z - g.pos.z) + (this.two.on ? (this.two.led ? 0.1 : -0.1) : 0); let x = h.x + Math.sin(a) * (h.r + 1), z = h.z + Math.cos(a) * (h.r + 1); for (let i = 0; i < 12; i++) { const q = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5, X = h.x + Math.sin(q) * (h.r + 1), Z = h.z + Math.cos(q) * (h.r + 1); if (floor(X, Z) > (G.iceY != null ? -9 : U.uWater.value + 0.3) && G.terrain.normal(X, Z, A).y > 0.86) { x = X; z = Z; break; } } return { x, z, yaw: Math.atan2(g.pos.x - x, g.pos.z - z), g }; }
}
const RIM = new THREE.Color(), UP = V(0, 1, 0);
