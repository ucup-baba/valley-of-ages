import * as THREE from 'three';
import { emit, G, on } from '../core/g';
import { clamp, damp, lerp, smooth, TAU, turnTo, wrapPi } from '../core/math';
import { rng, type Rng } from '../core/rng';
import { settings } from '../core/settings';
import { save, touch, visiting } from '../core/state';
import { party } from '../net/party';
import { foeUniforms, type FoeU } from '../render/hero';
import { U } from '../render/uniforms';
import { COMMON, FOG } from '../render/glsl';
import { pushOut } from '../world/colliders';
import type { Npc } from '../actors/npc';
import { drawUp, ofAge } from '../actors/rig';
import { page } from '../net/tape';
import { blockedBy } from './interact';
import { BY_ERA, KINDS, PACKS, type Blow, type KindDef } from './foekinds';
import { Holes } from './holes';
import { stage, under as ground } from './stage';

type V3 = THREE.Vector3; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), N = V();
export type FoeState = 'roam' | 'notice' | 'circle' | 'close' | 'wind' | 'strike' | 'rest' | 'hurt' | 'air' | 'down' | 'stun' | 'cower' | 'home' | 'away' | 'gone';
/** What an umbrella does to whoever is in the way. */
export interface Hit { dmg: number; /** Direction and strength of the shove. */ dx: number; dz: number; push: number; /** Upwards, in metres a second. */ lift?: number; kind: 'light' | 'heavy' | 'pop' | 'plunge' | 'riposte' | 'bash' | 'suds'; /** Seconds of seeing stars. */ daze?: number }
export interface Pack { era: number; n: number; x: number; z: number; foes: Foe[]; awake: boolean; beaten: boolean; far: number; boss: boolean; /** Seconds before it may take offence again. */ calm: number; /** Whoever plays here is in the middle of it. */ in: boolean }
/** Somebody to be cross with: whoever plays here, or the friend. */
export interface Prey { pos: V3; yaw: number; state: string; eye: number; airborne: boolean; hand: { kind: string | null } }
/** What the host's copy of a foe is up to, for the visitor's. */
interface Word { st: FoeState; t: number; dur: number; blow: number; x: number; z: number; yaw: number; y: number; vx: number; vz: number; vy: number; hp: number; side: number; you: boolean; mood: number; at: number }
/** States in which a foe takes part in the argument. */
const KEEN = new Set<FoeState>(['circle', 'close', 'wind', 'strike', 'rest', 'hurt', 'air', 'down', 'stun', 'cower']), LOST = new Set<FoeState>(['away', 'gone']);
/** What the player may be doing and still be fair game. */
const FAIR = new Set(['ground', 'air', 'slide', 'roll', 'mantle', 'swing', 'plunge', 'hurt']);
/** The order in which states go over the wire, and the ones that play themselves once they have begun. */
const STATES: FoeState[] = ['roam', 'notice', 'circle', 'close', 'wind', 'strike', 'rest', 'hurt', 'air', 'down', 'stun', 'cower', 'home', 'away', 'gone'], PLAYED = new Set<FoeState>(['wind', 'strike', 'hurt', 'air', 'down', 'stun', 'away', 'gone']);
/** Numbers for one foe, foes to an age, packs to an age. */
const EACH = 15, MOST = 12, FEW = 4, HEAD = 3 + FEW, sheet = page(3, HEAD + MOST * EACH);

/** Somebody who would rather you weren't here. */
export class Foe {
  body: any; u: FoeU = foeUniforms(); pos = V(); yaw = 0; vx = 0; vz = 0; v = 0; /** Height above the ground, and how fast that changes. */ y = 0; vy = 0; st: FoeState = 'roam'; t = 0; dur = 1; /** Progress through the state, 0..1. */ q = 0; clock: number; /** Which way it was knocked. */ side = 1; mood = 0.5; hp: number; max: number; s: number; r: number; h: number; /** From the middle to the front end. */ nose: number;
  blow: Blow = null; cool = 0; wait = 0; sink = 0; kick = 0; /** Where the player's face is. */ eye = V(); /** The last swing that touched it: one swing, one blow. */ mark = 0; flash = 0; gone = 0; /** Has touched the player with this attack. */ landed = false; poise = 5; /** Blows it has taken since it was beaten. */ private extra = 0; x0 = 0; z0 = 0; yaw0 = 0; private fired = false; private orbit = 1; private aimYaw = 0; private dodge = 0; private chk = 0; private step = 0; private away = 0; private rnd: Rng; private to: { x: number; z: number } | null = null; private glint = false; private hopped = 0; private starT = 0; private dashD = 0; private folded = false; private scare = 0; /** Out of breath from running away, seconds. */ private winded = 0;
  /** Where it really lives, wherever it may have been asked to. */ readonly kin: Pack; /** On its way in, out of a hole in the time. */ private fresh = false; /** Only half here: the other half is waiting for its turn, 0..1. */ ghost = 0; ghostly = false;
  /** Whom it has it in for: whoever is nearer, or was the last to hit it. */ prey: Prey = G.player; private grudge = 0; /** In somebody else's valley: what the host's copy does. This one does it too. */ led: Word | null = null; /** The number of the last blow from here that the host was told of. */ asked = 0; private was: FoeState = 'roam';
  constructor(public k: KindDef, public boss: boolean, seed: number, public pack: Pack, like?: any) {
    this.kin = pack; this.s = boss ? k.bossS : k.s; this.r = k.r * this.s; this.h = k.h * this.s; this.nose = k.nose * this.s; this.max = this.hp = boss ? k.bossHp : k.hp; this.clock = seed * 1.7; this.rnd = rng(seed * 131 + 7); this.body = k.make(boss, this.s, seed, this.u, like); this.body.onStep = (_: number, v: number, p: V3) => { if (this.dist() < 26) emit('hoof', k.id, v, p, this.s); };
  }
  get keen() { return KEEN.has(this.st); } get out() { return LOST.has(this.st); }
  /** Can be hit: there, and not already leaving. */ get solid() { return !LOST.has(this.st) && this.gone < 0.5; }
  dist(p: { x: number; z: number } = G.player.pos) { return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }
  /** Bearing of its opponent in body space, height difference and distance. */
  toward(P: { x: number; y: number; z: number } = this.prey.pos) { const dx = P.x - this.pos.x, dz = P.z - this.pos.z; return { a: wrapPi(Math.atan2(dx, dz) - this.yaw), d: Math.hypot(dx, dz), dy: P.y + 1.1 - (this.pos.y + this.h * 0.7) }; }
  set(st: FoeState, dur = 1) { this.was = this.st; this.st = st; this.t = 0; this.q = 0; this.dur = dur; this.step = 0; this.fired = false; }
  /** Back where it lives, as good as new. */
  settle() { const a = this.rnd() * TAU, d = 1.2 + this.rnd() * 2.2, x = this.pack.x + Math.cos(a) * d, z = this.pack.z + Math.sin(a) * d, ok = this.free(x, z); this.pos.set(ok ? x : this.pack.x, 0, ok ? z : this.pack.z); this.x0 = this.pos.x; this.z0 = this.pos.z; this.yaw = this.yaw0 = this.rnd() * TAU; this.pos.y = ground(this.pos.x, this.pos.z); this.y = this.vy = this.vx = this.vz = this.gone = this.flash = this.sink = 0; this.hp = this.max; this.poise = 5; this.folded = false; this.to = null; this.cool = 0; this.wait = this.rnd.range(0, 4); this.u.uGone.value = 0; this.u.uWarn.value.w = this.u.uFlash.value.w = 0; this.set('roam'); this.body.place(this.pos, this.yaw); if (this.body.cur) { this.k.pose(this, 0.016); Object.assign(this.body.cur, this.body.goal); } const r = this.body.root; r.visible = true; r.scale.setScalar(this.s); for (let i = 0; i < 2; i++) this.body.update(1 / 60, this.pos, 0, 0, this.yaw); }
  /** Somewhere it is willing to stand. */
  free(x: number, z: number) { if (stage.on) { if (Math.hypot(x - stage.x, z - stage.z) > stage.r - this.r - 0.25) return false; const q = { x, z }; return !pushOut(q, this.r * 0.9, stage.y + 0.25, stage.y + this.h, 0.45) || Math.hypot(q.x - x, q.z - z) < 0.05; } const y = ground(x, z), e = Math.hypot(x, z); if (e > 107) return false; if (G.iceY == null && G.terrain.h(x, z) < U.uWater.value + 0.04) return false; if (G.terrain.normal(x, z, N).y < 0.72 && !(G.iceY != null && y === G.iceY)) return false; if (G.foes.haven(x, z)) return false; const q = { x, z }; return !pushOut(q, this.r * 0.9, y + 0.25, y + this.h, 0.45) || Math.hypot(q.x - x, q.z - z) < 0.05; }

  update(dt: number) {
    const k = this.k, P = this.prey, { pos } = this, L = this.led; this.grudge -= dt; this.clock += dt; this.t += dt; this.q = clamp(this.t / this.dur); this.cool -= dt; this.wait -= dt; this.winded = Math.max(0, this.winded - dt * 0.6); this.kick = damp(this.kick, 0, 8, dt); this.sink = 0; this.eye.set(P.pos.x, P.pos.y + (P.eye ?? 1.45) - 0.1, P.pos.z);
    const dx = P.pos.x - pos.x, dz = P.pos.z - pos.z, d = Math.hypot(dx, dz) || 1e-3, a = Math.atan2(dx, dz), gentle = settings.foes === 'gentle' ? 1.35 : 1; let wx = 0, wz = 0, acc = 10, face: number | null = null, turn = k.turn, free = false; const go = (ang: number, sp: number) => { const b = this.steer(ang, dt); wx = Math.sin(b) * sp; wz = Math.cos(b) * sp; return b; };
    /** Somebody very large is coming, with somebody on it. */ const flee = (): boolean => { const T = G.foes.terror(pos); if (!T) return false; face = go(T.a + Math.PI + this.side * 0.3, k.run * clamp(1.5 - T.d / 9, 0.55, 1) * lerp(1, 0.42, smooth(2.2, 4.2, (this.winded = Math.min(6, this.winded + dt * 1.6))))); turn *= 1.6; this.to = null; this.wait = Math.max(this.wait, 0.4); this.t = 0; if ((this.scare -= dt) < 0) { this.scare = 3.5; emit('foe', k.id, 'startle', pos, this.s, this); this.dust(4, 1.1); } return true; };
    if (L && !PLAYED.has(this.st)) { const on = performance.now() - L.at < 450 ? 1 : 0; wx = L.vx * on; wz = L.vz * on; acc = 18; face = L.yaw; turn *= 1.6; } else switch (this.st) {
      case 'roam': {
        if (flee()) break;
        if (this.to) { const tx = this.to.x - pos.x, tz = this.to.z - pos.z, l = Math.hypot(tx, tz); if (l < 0.5 || this.t > 9) { this.to = null; this.wait = this.rnd.range(1.5, 5); this.mood = this.rnd(); } else face = go(Math.atan2(tx, tz), k.walk * clamp(l)); }
        else if (this.wait < 0) { const b = this.rnd() * TAU, l = Math.sqrt(this.rnd()) * 4.2, x = this.pack.x + Math.cos(b) * l, z = this.pack.z + Math.sin(b) * l; this.t = 0; if (this.rnd() < 0.55 && this.free(x, z)) this.to = { x, z }; else { this.wait = this.rnd.range(1.5, 5); this.mood = this.rnd(); } } turn *= 0.45; break;
      }
      case 'notice': face = a; if (this.q >= 1) { this.set('circle'); this.orbit = this.rnd.sign(); this.cool = Math.max(this.cool, this.rnd.range(0.1, 0.8)); } break;
      case 'circle': {
        if (flee()) break; face = a; if (this.fearful) { this.set('cower'); break; } const ring = k.ring * (this.boss ? 1.12 : 1) + (G.foes.fair ? 0 : 2.2); if (this.wait < 0) { this.wait = this.rnd.range(1.1, 2.8); this.orbit = this.rnd() < 0.24 ? 0 : this.rnd.sign(); }
        if (d > ring + 3.2) { face = go(a, k.run * clamp((d - ring) / 4, 0.45, 1)); break; }
        const from = a + Math.PI, crowd = G.foes.elbow(this, from), tan = from + (crowd || this.orbit) * (Math.PI / 2), rad = clamp((d - ring) * 1.5, -2.6, 2.6), sp = crowd ? 2.3 : this.orbit ? k.walk * 0.95 : 0; wx = Math.sin(tan) * sp * (crowd || this.orbit ? 1 : 0) + Math.sin(a) * rad; wz = Math.cos(tan) * sp * (crowd || this.orbit ? 1 : 0) + Math.cos(a) * rad; if (!this.free(pos.x + wx * 0.45, pos.z + wz * 0.45)) { wx = wz = 0; this.orbit *= -1; } acc = 7; break;
      }
      case 'cower': { face = a; if (!this.fearful) { this.set('circle'); break; } const rad = clamp((d - 5.6) * 1.6, -3.6, 2.2); wx = Math.sin(a) * rad + Math.cos(a) * this.orbit * 0.5; wz = Math.cos(a) * rad - Math.sin(a) * this.orbit * 0.5; if (this.wait < 0) { this.wait = this.rnd.range(1.5, 3); this.orbit = this.rnd.sign(); if (this.rnd() < 0.5) emit('foe', k.id, 'growl', pos, this.s); } break; }
      case 'close': face = go(a, k.run); if (this.fearful) this.set('cower'); else if (d <= this.blow.far * 0.88 && d >= this.blow.near) this.ready(); else if (d < this.blow.near) { this.blow = this.choose(d) ?? this.blow; if (d >= this.blow.near) this.ready(); else this.set('circle'); } else if (this.t > 2.4) { this.set('circle'); this.cool = 0.6; } break;
      case 'wind': {
        const b = this.blow, hide = b.blink ? 0.42 : 0; acc = 16; if (hide && this.t < hide) { this.gone = this.t < 0.2 ? smooth(0, 0.2, this.t) : 1 - smooth(0.24, 0.42, this.t); if (this.step === 0 && this.t > 0.2) { this.step = 1; this.behind(); } } else this.gone = 0;
        const w = clamp((this.t - hide) / (this.dur - hide)); this.q = w; if (w < 0.8 && this.step !== 9) { face = a; turn *= 1.6; this.aimYaw = this.yaw; } this.u.uWarn.value.w = this.gone > 0.3 ? 0 : smooth(0, 0.35, w) * (0.72 + 0.28 * Math.sin(this.t * 34));
        if (!this.glint && this.dur - this.t < 0.2) { this.glint = true; if (b.reach || b.fire) { const p = this.head(N); G.fx.add({ x: p.x, y: p.y + 0.12, z: p.z, size: 0.42 * (this.boss ? 1.5 : 1), grow: -0.9, life: 0.24, kind: 5, hex: '#ffe07a', a: 1, wind: 0, spin: 5, drag: 0 }); emit('foe', k.id, 'glint', pos, this.s); } }
        if (this.t >= this.dur) this.launch(d); break;
      }
      case 'strike': {
        const b = this.blow, q = this.q, D = this.dashD, prof = 1.55 - 1.1 * q; free = true; if (b.spin) { this.yaw += (b.spin / b.go) * dt; const sp = (b.dash ?? 0) / b.go; if (sp) { this.vx = damp(this.vx, Math.sin(a) * sp, 3.5, dt); this.vz = damp(this.vz, Math.cos(a) * sp, 3.5, dt); } } else { const sp = (D / b.go) * prof; this.vx = Math.sin(this.aimYaw) * sp; this.vz = Math.cos(this.aimYaw) * sp; } this.y = b.leap ? b.leap * 4 * q * (1 - q) : 0;
        if (b.fire && !this.fired && q >= (b.at ?? 0)) { this.fired = true; b.fire(this); } if (!this.landed && b.reach && q >= b.hit[0] && q <= b.hit[1]) this.reach(b);
        if (b.id === 'howl' || b.id === 'fan' || b.id === 'suds' || b.id === 'buffet') { face = a; turn *= 0.7; this.vx = damp(this.vx, 0, 8, dt); this.vz = damp(this.vz, 0, 8, dt); } if (q >= 1) { this.y = 0; if (b.leap) this.dust(8, 1.6); this.set('rest', b.rest * (gentle > 1 ? 1.25 : 1)); if (d < this.nose + 1.3 && k.id !== 'crab') { const back = k.id === 'snuffer' ? 2.6 : 4.2; this.vx = -Math.sin(a) * back; this.vz = -Math.cos(a) * back; } this.cool = this.rnd.range(0.7, 1.7) * gentle; } break;
      }
      case 'rest': acc = 5; if (this.q >= 1) this.set(G.foes.fair || stage.on ? 'circle' : 'home'); break;
      case 'hurt': free = true; this.slow(dt, 6.5); if (this.q >= 1) { if (this.hp <= 0) this.off(); else { this.set('circle'); this.cool = Math.max(this.cool, this.boss ? 0.25 : 0.6); } } break;
      case 'air': free = true; if (this.fresh) { this.gone = 1 - smooth(0.02, 0.2, this.t); face = a; if (this.y <= 0.02 - this.vy * dt) { this.fresh = false; this.y = this.vy = this.vx = this.vz = this.gone = 0; this.dust(8, 1.8); emit('foe', k.id, 'thud', pos, this.s); this.set('notice', 0.5); break; } } this.vy -= 15.5 * dt; this.y += this.vy * dt; this.slow(dt, 0.7); if (this.y <= 0) { this.y = 0; this.dust(9, 2.1); emit('foe', k.id, 'thud', pos, this.s); if (this.vy < -7.5 && this.hopped < 1) { this.hopped++; this.vy *= -0.32; } else { this.vy = 0; this.vx *= 0.35; this.vz *= 0.35; this.hopped = 0; this.set('down', this.hp <= 0 ? 0.62 : 0.95); } } break;
      case 'down': free = true; this.slow(dt, 7); if (this.q >= 1) { if (this.hp <= 0) this.off(); else { this.set('circle'); this.cool = 0.7; } } break;
      case 'stun': this.slow(dt, 7); free = true; this.starT -= dt; if (this.starT < 0) { this.starT = 0.15; const p = this.head(N), b = this.clock * 5.5; for (const o of [0, Math.PI]) G.fx.add({ x: p.x + Math.cos(b + o) * 0.34 * Math.sqrt(this.s), y: p.y + 0.30 * Math.sqrt(this.s), z: p.z + Math.sin(b + o) * 0.34 * Math.sqrt(this.s), size: 0.17, life: 0.34, kind: 5, hex: '#ffd84f', a: 1, wind: 0, drag: 0, spin: 3 }); } if (this.q >= 1) { if (this.hp <= 0) this.off(); else { this.set('circle'); this.cool = 0.5; } } break;
      case 'home': { if (flee()) break; const tx = this.x0 - pos.x, tz = this.z0 - pos.z, l = Math.hypot(tx, tz); this.hp = Math.min(this.max, this.hp + dt * this.max * 0.2); if (l < 0.7) { this.set('roam'); this.wait = 1; } else face = go(Math.atan2(tx, tz), Math.min(k.run * 0.55, k.walk + l * 0.25)); if (this.t > 16) this.set('roam'); break; }
      case 'away': [wx, wz, face] = this.leaving(dt, a, go); acc = 14; break;
      case 'gone': return;
    }
    if (!free) { this.vx = damp(this.vx, wx, acc, dt); this.vz = damp(this.vz, wz, acc, dt); } this.v = Math.hypot(this.vx, this.vz); if (this.v < 0.02) this.v = this.vx = this.vz = 0; if (face != null) this.yaw = turnTo(this.yaw, face, turn * dt * clamp(Math.abs(wrapPi(face - this.yaw)) * 2.2, 0.2, 1));
    if (this.v) { const x0 = pos.x, z0 = pos.z; pos.x += this.vx * dt; pos.z += this.vz * dt; if (stage.on) this.rail(); if (this.st !== 'away' || k.exit !== 'run') pushOut(pos, this.r * 0.85, pos.y + 0.3, pos.y + this.h, 0.5); const wet = !stage.on && G.iceY == null && G.terrain.h(pos.x, pos.z) < U.uWater.value - 0.25; if (wet || Math.hypot(pos.x, pos.z) > 111) { pos.x = x0; pos.z = z0; this.vx = this.vz = 0; } }
    if (L && this.st !== 'gone') { const age = Math.min(0.2, (performance.now() - L.at) / 1000), ex = L.x + L.vx * age - pos.x, ez = L.z + L.vz * age - pos.z, e = Math.hypot(ex, ez), c = e > 2.6 ? 1 : this.asked > G.foes.heard ? 0 : 1 - Math.exp(-(e > 0.7 ? 13 : 6) * dt); pos.x += ex * c; pos.z += ez * c; if (face == null && this.st !== 'strike') this.yaw = turnTo(this.yaw, L.yaw, 6 * dt); }
    const gy = ground(pos.x, pos.z); pos.y = this.y > 0.02 ? gy + this.y : damp(pos.y, gy, 16, dt); if (Math.abs(pos.y - gy) > 3 && this.y <= 0.02) pos.y = gy; this.flash = damp(this.flash, 0, 15, G.brolly.beat || dt); this.u.uFlash.value.w = clamp(this.flash * 1.15 - 0.1) * 0.8; if (this.ghost || this.ghostly) this.haunt(dt); if (this.st !== 'wind') this.u.uWarn.value.w = this.st === 'strike' ? Math.max(0, this.u.uWarn.value.w - dt * 3) : damp(this.u.uWarn.value.w, 0, 12, dt); this.u.uGone.value = this.gone;
    k.pose(this, dt); const lie = this.sink * this.s; pos.y -= lie; this.body.root.visible = this.gone < 0.995; if (!(k.exit === 'dig' && this.st === 'away')) this.body.update(dt, pos, this.vx, this.vz, this.yaw); else { this.body.update(dt, pos, 0, 0, this.yaw); this.body.root.position.y -= this.away; } pos.y += lie;
  }
  /** The railing goes all the way round, and gives a little. Whoever is thrown against it has to think about that. */
  private rail() {
    const p = this.pos, dx = p.x - stage.x, dz = p.z - stage.z, l = Math.hypot(dx, dz), m = stage.r - this.r * 0.8; if (l <= m) return; const nx = dx / l, nz = dz / l, out = this.vx * nx + this.vz * nz; p.x = stage.x + nx * m; p.z = stage.z + nz * m; if (out > 0) { this.vx -= nx * out * 1.35; this.vz -= nz * out * 1.35; }
    if (out > 4.2 && (this.st === 'hurt' || this.st === 'air' || this.st === 'stun')) { this.flash = 0.7; emit('foe', this.k.id, 'rail', p, this.s, this); const y = p.y + this.y + this.h * 0.4; G.fx.burst(9, { x: p.x + nx * 0.4, y, z: p.z + nz * 0.4, size: 0.2, life: 0.3, kind: 8, hex: '#ffd977', vy: 2, g: 8, drag: 1.2 }, 0.2, 5); if (!settings.reduceMotion) G.cam.shakeAmt = Math.max(G.cam.shakeAmt, 0.3); if (this.st === 'hurt' && this.hp > 0 && !this.led) this.set('stun', this.boss ? 0.7 : 1.1); }
  }
  /** Fades to a shadow of itself, or back; a shadow neither gives nor takes. Whatever it has begun it finishes first. */
  private haunt(dt: number) { const mid = this.st === 'wind' || this.st === 'strike' || this.st === 'air' || this.st === 'down' || this.st === 'stun' || this.st === 'hurt' || this.out; this.ghost = clamp(this.ghost + (this.ghostly && !mid ? dt : -dt) / 0.6); if (!this.out && !mid) { this.gone = this.ghost * 0.72; if (this.ghostly) this.cool = Math.max(this.cool, 0.5); } }
  /** In through a hole in the time, `h` metres up. */
  enter(x: number, z: number, h = 2.7) { const P = this.prey.pos; this.settle(); this.pos.set(x, ground(x, z), z); this.yaw = Math.atan2(P.x - x, P.z - z); this.set('air'); this.fresh = true; this.y = h; this.vy = -0.5; this.gone = 1; this.hopped = 0; this.u.uGone.value = 1; this.body.place(this.pos.clone().setY(this.pos.y + h), this.yaw); G.foes.hole(this, h); }
  /** Stands by at a place, a shadow of itself, until it is called. */
  bide(x: number, z: number) { this.settle(); const P = G.player.pos; this.pos.set(x, ground(x, z), z); this.yaw = Math.atan2(P.x - x, P.z - z); this.fresh = false; this.ghost = 1; this.ghostly = true; this.gone = 0.72; this.wait = 1e6; this.body.place(this.pos, this.yaw); }
  /** Its turn. */
  called() { if (!this.ghostly) return; this.ghostly = false; this.wait = 1; this.set('notice', 0.7); emit('foe', this.k.id, 'notice', this.pos, this.s, this); }
  /** Asked up to the tower, and given `k` times its usual patience for the occasion; or, with nobody asking, back home. */
  lend(p: Pack | null, k = 1) { this.pack = p ?? this.kin; this.max = this.hp = Math.round((this.boss ? this.k.bossHp : this.k.hp) * k * 2) / 2; this.fresh = this.ghostly = false; this.ghost = 0; G.cast.lend(this.body.root, !!p); if (p) { this.set('gone'); this.body.root.visible = false; this.body.root.scale.setScalar(this.s); } }
  private get fearful() { return this.k.id === 'wolf' && this.prey.hand.kind === 'torch' && (this.prey === G.player ? G.fire.k : (this.prey as any).flame) > 0.05; }
  /** Chooses between two people: the nearer one, unless it has just been hit by the other. */
  weigh() { const o = G.both?.other, P = G.player, F = G.foes; if (!o) { this.prey = P; return; } if (this.grudge > 0 || this.st === 'wind' || this.st === 'strike') return; if (F.mine !== F.theirs) { this.prey = F.mine ? P : o; return; } const a = this.dist(P.pos), b = this.dist(o.pos); this.prey = this.prey === o ? (a < b * 0.75 ? P : o) : b < a * 0.75 ? o : P; }
  /** Everything about it, for the other side. */
  tell(f: Float32Array, i: number) { const l = this.boss ? this.k.bossBlows : this.k.blows; [STATES.indexOf(this.st), this.t, this.dur, this.blow ? l.indexOf(this.blow) : -1, this.pos.x, this.pos.z, this.yaw, this.y, this.vx, this.vz, this.vy, this.hp, this.side, this.prey === G.player ? 0 : 1, this.ghostly ? -1 - this.mood : this.mood].forEach((v, j) => { f[i + j] = v; }); }
  /** The newest from the host. It is a moment old; whatever plays itself may well have got there first. */
  told(f: Float32Array, i: number, heard: number) {
    const st = STATES[f[i]] ?? 'roam', first = !this.led, L: Word = (this.led = { st, t: f[i + 1], dur: f[i + 2], blow: f[i + 3], x: f[i + 4], z: f[i + 5], yaw: f[i + 6], y: f[i + 7], vx: f[i + 8], vz: f[i + 9], vy: f[i + 10], hp: f[i + 11], side: f[i + 12], you: f[i + 13] > 0.5, mood: f[i + 14], at: performance.now() });
    this.prey = L.you ? G.player : (G.both.friend ?? G.player); this.ghostly = L.mood < 0; this.mood = L.mood < 0 ? -1 - L.mood : L.mood; if (stage.on && st === 'air' && this.out && L.y > 1) { this.enter(L.x, L.z, L.y); this.t = L.t; this.hp = L.hp; return; } if (first || (this.out && !LOST.has(st))) { this.settle(); this.pos.set(L.x, ground(L.x, L.z), L.z); this.yaw = L.yaw; this.body.place(this.pos, this.yaw); if (this.ghostly) { this.ghost = 1; this.gone = 0.72; } } if (heard < this.asked) return; /* it has not felt that yet */
    if (L.hp <= 0 && this.hp > 0 && !first) emit('foe', this.k.id, 'beaten', this.pos, this.s, this); this.hp = L.hp; if (st === this.st) { if (Math.abs(this.t - L.t) > 0.22) this.t = L.t; return; } if (this.was === st && this.t < 0.28) return;
    const l = this.boss ? this.k.bossBlows : this.k.blows, y = this.y; this.side = L.side; if (L.blow >= 0) this.blow = l[L.blow]; if (st === 'wind') this.ready(); else if (st === 'strike') { this.aimYaw = L.yaw; this.launch(this.dist(this.prey.pos)); } else if (st === 'away') { if (!first) this.leave(); else this.set('gone'); } else { this.set(st, L.dur); if (st === 'air') { this.vy = L.vy; this.y = Math.max(y, L.y, 0.05); this.hopped = 0; } if (st === 'stun') { this.flash = 1; emit('foe', this.k.id, 'stun', this.pos, this.s, this); } } if (st !== 'air' && st !== 'strike') this.y = 0; this.t = L.t; if (st === 'hurt' || st === 'air' || st === 'stun') { this.vx = L.vx; this.vz = L.vz; } if (st === 'gone') this.body.root.visible = false;
  }
  private slow(dt: number, k: number) { const e = Math.exp(-k * dt); this.vx *= e; this.vz *= e; }
  /** Where to look it in the eye. */
  eyeLevel(o: V3) { return o.set(this.pos.x, this.pos.y + this.h * 0.82, this.pos.z); }
  head(o: V3): V3 { return this.body.headAt ? this.body.headAt(o) : o.set(this.pos.x, this.pos.y + this.h, this.pos.z); }
  /** Bends a course round whatever is in the way. */
  private steer(ang: number, dt: number) { this.chk -= dt; if (this.chk < 0) { this.chk = 0.16; const L = this.r + 0.5 + this.v * 0.28, ok = (b: number) => this.free(this.pos.x + Math.sin(b) * L, this.pos.z + Math.cos(b) * L); this.dodge = 0; if (!ok(ang)) for (const b of [0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.3, -2.3]) if (ok(ang + b)) { this.dodge = b; break; } } return ang + this.dodge; }
  choose(d: number): Blow | null { const l = (this.boss ? this.k.bossBlows : this.k.blows).filter((b) => d >= b.near * 0.9 && (b.id !== 'howl' || G.foes.hunt <= 0)); if (!l.length) return null; let t = 0; const w = l.map((b) => (b.odds ?? 1) * (d <= b.far ? 1 : 0.35) * (b === this.blow ? 0.6 : 1)); for (const q of w) t += q; let r = this.rnd() * t; for (const [i, q] of w.entries()) if ((r -= q) <= 0) return l[i]; return l[0]; }
  /** Its turn: picks something and gets on with it. */
  turn() { const d = this.dist(this.prey.pos), b = this.choose(d); if (!b) return false; this.blow = b; if (d <= b.far * 0.95 && d >= b.near) this.ready(); else this.set('close'); return true; }
  private ready() { const g = settings.foes === 'gentle' ? 1.35 : 1; this.set('wind', this.blow.wind * g + (this.blow.blink ? 0.42 : 0)); this.landed = this.glint = false; emit('foe', this.k.id, this.blow.blink ? 'vanish' : 'wind', this.pos, this.s, this); if (this.blow.blink) this.smoke(); }
  private launch(d: number) { const b = this.blow; this.set('strike', b.go); this.u.uWarn.value.w = 0.9; this.landed = false; this.dashD = b.dash ? (b.id === 'dash' ? b.dash : clamp(d - this.nose - (b.id === 'poke' || b.id === 'bonk' || b.id === 'slam' ? b.reach * 0.72 : 0.22), b.leap ? 0.6 : 0, b.dash)) : 0; emit('foe', this.k.id, 'strike', this.pos, this.s, this); if (b.leap || (b.dash ?? 0) > 3) this.dust(6, 1.2); }
  /** Up in smoke here, out of it over there, which is to say behind you. */
  private behind() { const P = this.prey, c = P.yaw + Math.PI; this.smoke(); for (const q of [0, 0.5, -0.5, 1.1, -1.1, 1.8, -1.8, 2.6]) { const x = P.pos.x + Math.sin(c + q) * 1.75, z = P.pos.z + Math.cos(c + q) * 1.75; if (this.free(x, z)) { this.pos.set(x, ground(x, z), z); break; } } this.vx = this.vz = 0; this.yaw = this.aimYaw = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z); this.body.place(this.pos, this.yaw); this.smoke(); emit('foe', this.k.id, 'appear', this.pos, this.s, this); }
  smoke(n = 9) { G.fx.burst(n, { x: this.pos.x, y: this.pos.y + this.h * 0.5, z: this.pos.z, size: 0.22, grow: 0.75, life: 0.5, hex: this.k.dust, a: 0.8, vy: 0.45, drag: 2.6 }, 0.4 * this.s, 1.5); }
  dust(n: number, sp: number) { const h = this.k.dust; G.fx.burst(n, { x: this.pos.x, y: this.pos.y + 0.12, z: this.pos.z, size: 0.22, grow: 0.8, life: 0.6, hex: h, a: 0.7, vy: 0.5, drag: 2.6 }, 0.3 * this.s, sp); }
  /** Is anybody in front of it? */
  private reach(b: Blow) { const P = G.player, t = this.toward(P.pos); if (t.d > b.reach + this.nose || Math.abs(t.a) > b.arc + (t.d < this.r + 0.5 ? 0.9 : 0) || P.pos.y - this.pos.y > b.top || this.pos.y - P.pos.y > 1.6) return; const r = G.brolly.meet({ foe: this, x: this.pos.x, z: this.pos.z, hurt: b.hurt ?? 1, push: b.push ?? 4 }); if (r === 'miss') return; this.landed = true; if (r === 'parry') this.parried(); else if (r === 'block') { this.vx *= -0.3; this.vz *= -0.3; } }
  /** Turned aside at the last moment, and very much surprised by it. */
  parried(by: Prey = G.player) { if (this.led && by === G.player) this.asked = G.foes.ask(this, null); const P = by.pos, a = Math.atan2(this.pos.x - P.x, this.pos.z - P.z), p = this.boss ? 3 : 4.5; this.poise = 0; this.y = 0; this.side = this.rnd.sign(); this.set('stun', this.boss ? 2.1 : 2.6); this.vx = Math.sin(a) * p; this.vz = Math.cos(a) * p; this.flash = 1; emit('foe', this.k.id, 'stun', this.pos, this.s, this); }
  /** Somebody has hit it with an umbrella. */
  struck(h: Hit, by: Prey = G.player): 'hit' | 'clang' | 'none' {
    if (!this.solid) return 'none'; if (this.led && by === G.player) this.asked = G.foes.ask(this, h); this.prey = by; this.grudge = 3.5; const P = by.pos, front = Math.abs(wrapPi(Math.atan2(P.x - this.pos.x, P.z - this.pos.z) - this.yaw)) < 1.15, open = this.st === 'stun', shut = this.st === 'circle' || this.st === 'close' || this.st === 'notice' || this.st === 'home'; G.foes.rouse(this.pack, this);
    if (this.k.guard && front && shut && h.kind === 'light') { this.kick = 1; this.vx += h.dx * 1.2; this.vz += h.dz * 1.2; emit('foe', this.k.id, 'clang', this.pos, this.s, this); return 'clang'; }
    // already beaten: a few more blows for the fun of it, and after that nothing starts over, or it would never get to leave
    this.extra = this.hp <= 0 ? this.extra + 1 : 0; if (this.extra > 5) { this.flash = 0.6; this.kick = 1; return 'hit'; }
    if (!this.led) this.hp -= h.dmg * (open && h.kind !== 'riposte' ? 1.35 : 1); this.poise -= h.dmg; this.flash = 1; this.kick = 1; this.side = Math.sign(Math.sin(this.yaw) * h.dz - Math.cos(this.yaw) * h.dx) || 1; this.gone = 0; const busy = this.st === 'wind' || this.st === 'strike', over = this.hp <= 0; emit('foe', this.k.id, over ? 'beaten' : 'hurt', this.pos, this.s, this);
    if (this.boss && !over && !open) { // leaders shrug things off until they have had enough
      if (this.poise > 0 && this.st !== 'air' && this.st !== 'down') { this.vx += h.dx * h.push * 0.22; this.vz += h.dz * h.push * 0.22; if (!busy && h.kind !== 'light') this.set('hurt', 0.26); return 'hit'; } this.poise = 6;
    }
    const w = this.boss ? 0.5 : this.k.heavy ? 0.55 : 1; this.vx = h.dx * h.push * w; this.vz = h.dz * h.push * w; let lift = h.lift ?? 0; if (over && !this.k.heavy) lift = Math.max(lift, 5.4); if (this.st === 'air' && !this.k.heavy) lift = Math.max(lift, h.kind === 'plunge' ? 0 : 4.1);
    if (this.k.heavy && !over && (lift > 3 || h.kind === 'pop' || h.kind === 'plunge' || h.kind === 'bash')) { this.set('stun', h.daze ?? 1.7); return 'hit'; }
    if (h.daze) { this.y = 0; this.set('stun', h.daze); return 'hit'; }
    if (h.kind === 'plunge' && this.st === 'air') { this.vy = -13; this.hopped = 0; return 'hit'; }
    if (lift > 0 && !this.k.heavy && (!this.boss || over || lift > 5)) { this.vy = lift * (this.boss ? 0.72 : 1); this.y = Math.max(this.y, 0.05); if (this.st !== 'air') { this.hopped = 0; this.set('air'); } } else if (this.st !== 'air' && this.st !== 'down') { this.y = 0; this.set('hurt', open ? 0.5 : h.kind === 'light' ? 0.36 : 0.52); }
    return 'hit';
  }
  /** The host's copy decides when it goes; here it hangs on for another moment. */
  private off() { if (!this.led) this.leave(); }
  /** Has had enough. */
  private leave() { this.set('away', 9); this.away = 0; this.y = 0; emit('foe', this.k.id, 'leave', this.pos, this.s, this); if (this.k.exit === 'smoke' && !stage.on) { this.smoke(20); } G.foes.lost(this); }
  private leaving(dt: number, a: number, go: (ang: number, sp: number) => number): [number, number, number | null] {
    const t = this.t; if (stage.on) { this.gone = smooth(0.32, 0.8, t); this.slow(dt, 6); if (t > 0.12 && !this.folded) { this.folded = true; G.foes.hole(this, 0.1); } if (t > 0.95) this.set('gone'); return [0, 0, null]; } switch (this.k.exit) {
      case 'run': { if (t > 1.7) this.gone = smooth(1.7, 2.5, t); if (t > 1.68 && !this.folded) { this.folded = true; this.smoke(9); } if (t > 2.55) this.set('gone'); const b = go(a + Math.PI + 0.3 * Math.sin(this.clock * 3), this.k.run * (0.7 + 0.45 * smooth(0, 0.6, t))); return [Math.sin(b) * this.k.run, Math.cos(b) * this.k.run, b]; }
      case 'fold': if (t > 0.42 && !this.folded) { this.folded = true; this.dust(8, 1.2); emit('foe', this.k.id, 'fold', this.pos, this.s, this); } if (t > 1.5 && t % 2.4 < dt) { const p = this.pos; G.fx.add({ x: p.x, y: p.y + 0.5 * this.s, z: p.z, vy: 0.35, size: 0.09, grow: 0.05, life: 1.6, kind: 0, hex: '#ffffff', a: 0.7, wind: 0.6 }); } return [0, 0, null];
      case 'smoke': this.gone = smooth(0.25, 0.75, t); if (t > 0.3 && !this.folded) { this.folded = true; this.smoke(18); } if (t > 0.9) this.set('gone'); return [0, 0, null];
      case 'dig': this.away = smooth(0.35, 1.5, t) * 1.25 * this.s; if (G.fx.rand() < dt * 34 && t > 0.3) { const p = this.pos, b = G.fx.rand() * TAU, r = this.r * 0.9; G.fx.add({ x: p.x + Math.cos(b) * r, y: p.y + 0.1, z: p.z + Math.sin(b) * r, vx: Math.cos(b) * 1.1, vz: Math.sin(b) * 1.1, vy: 1.5, g: 5, size: 0.17, grow: 0.3, life: 0.6, hex: this.k.dust, a: 0.85 }); } if (t > 1.55) this.set('gone'); return [0, 0, null];
    }
  }
  // ---------------------------------------------------------------- special effects of the more elaborate attacks
  shock(R: number) { const p = this.pos, f = this.k.id === 'crab' ? 1.1 : 0.85; G.foes.ring(p.x + Math.sin(this.aimYaw) * f * this.s, p.z + Math.cos(this.aimYaw) * f * this.s, R, this); }
  gale() { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), p = this.pos; emit('foe', this.k.id, 'gale', p, this.s, this); for (let i = 0; i < 26; i++) { const sp = 5 + 4 * G.fx.rand(), a = (G.fx.rand() - 0.5) * 1.3, x = Math.sin(this.yaw + a), z = Math.cos(this.yaw + a); G.fx.add({ x: p.x + s * 0.6, y: p.y + 0.5 + G.fx.rand() * 1.4, z: p.z + c * 0.6, vx: x * sp, vz: z * sp, vy: 0.5, size: i % 3 ? 0.3 : 0.09, grow: i % 3 ? 1.1 : 0, life: 0.8, kind: i % 3 ? 0 : 4, hex: i % 3 ? '#ffffff' : '#fbf7ee', a: i % 3 ? 0.4 : 1, drag: 1.6 }); } }
  blowBubbles(n: number) { const b = this.body, o = b.nozzle.getWorldPosition(V()) as V3, t = this.eye.clone().setY(this.eye.y - 0.35).sub(o), base = Math.atan2(t.x, t.z), up = clamp(t.y / Math.max(1, Math.hypot(t.x, t.z)), -0.5, 0.5); this.kick = 1; for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.34; G.foes.bubble(o, V(Math.sin(a), up, Math.cos(a)), this); } emit('foe', this.k.id, 'bubble', this.pos, this.s, this); }
}

/** A large, slow, insulting soap bubble. */
interface Bubble { m: THREE.Mesh; p: V3; v: V3; r: number; t: number; from: Foe; mine: boolean; live: boolean; wob: number; /** Had its chance, and only drifts on. */ past?: boolean; /** Whom it is after. */ at: Prey }
interface Ring { x: number; z: number; y: number; r: number; R: number; from: Foe; hit: boolean }
const film = () => new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: COMMON + 'varying vec3 vW, vN, vL; void main(){ vL = position; vec3 p = position * (1. + .05 * sin(uTime * 7. + position.y * 5.) + .04 * sin(uTime * 9.3 + position.x * 6.)); vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: COMMON + FOG + `varying vec3 vW, vN, vL; void main(){ if (uClip > -900.) discard; vec3 V = normalize(cameraPosition - vW), N = normalize(vN); float f = 1. - abs(dot(N, V)), a = uTime * .8 + vL.y * 3. + f * 5.; vec3 h = .62 + .38 * cos(a + vec3(0., 2.1, 4.2)); float rim = smoothstep(.45, 1., f), hl = smoothstep(.955, .97, dot(N, normalize(V + uSunDir * .9 + vec3(0., .5, 0.)))); float lo = smoothstep(.965, .975, dot(N, normalize(V - uSunDir * .6 - vec3(0., .5, 0.)))); vec3 c = mix(vec3(.75, .95, 1.), h, .7) * (rim * 1.05 + .10) * uDay + (hl + lo * .5) * 1.3; float al = clamp(rim * .8 + .10 + hl, 0., 1.); gl_FragColor = vec4(fogged(c, vW) * smoothstep(0., .02, al), al * .75); }` });

/** Everybody with a grievance, and whose turn it is. */
export class Foes {
  packs: Pack[][] = []; all: Foe[] = []; /** Whoever has been asked up to the tower, in place of the people of this age. */ guests: Pack | null = null; /** What they come and go by. */ readonly holes = new Holes(); /** How many more than usual may have a go at the same time. */ crush = 0; /** Somebody is close enough to matter. */ near = false; /** … or close enough to be hit without warning. */ close = false; /** Somebody has taken offence. */ busy = 0; /** Somebody here may be set upon: whoever plays here, the friend, or either. */ mine = false; theirs = false; fair = false; hunt = 0; /** In somebody else's valley: how many of the blows dealt here the host knows of. */ heard = 0; private dealt = 0; private acc2 = 0; private last = 0; private large: { x: number; y: number; z: number; r: number }[] = []; private beat = 0; private unfair = 0; private bubbles: Bubble[] = []; private rings: Ring[] = []; private r = rng(9091); private film = film(); private sphere = new THREE.SphereGeometry(1, 28, 18); private quietT = 0; private folk: { x: number; z: number }[] = []; private acc = 0;
  *build(): Generator<void> {
    for (let e = 0; e < 6; e++) { const k = KINDS[BY_ERA[e]], list: Pack[] = []; let mould: any, first: any; for (const [n, [x, z, m, boss]] of PACKS[e].entries()) { const p: Pack = { era: e, n, x, z, foes: [], awake: false, beaten: false, far: 0, boss: !!boss, calm: 0, in: false }; for (let i = 0; i < m + (boss ? 1 : 0); i++) { const B = !!boss && i === 0, f = ofAge(e, () => new Foe(k, B, e * 31 + n * 7 + i + 1, p, B ? first : mould)); if (B) first ??= f.body; else mould ??= f.body; G.cast.put(e, f.body.root, f.s); p.foes.push(f); this.all.push(f); yield; } list.push(p); } this.packs.push(list); }
    for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(this.sphere, this.film); m.visible = false; m.frustumCulled = false; m.renderOrder = 82; G.r.show(m, { late: true }); G.r.scene.add(m); this.bubbles.push({ m, p: V(), v: V(), r: 0.3, t: 0, from: null, mine: false, live: false, wob: 0, at: G.player }); }
    on('near', (k: number) => { this.muster(k); this.set.add(k); }); on('arrive', (i: number) => { if (!this.set.has(i)) this.muster(); this.set.clear(); }); on('talk', () => (this.quietT = 1.5)); on('party', () => { this.dealt = this.heard = this.last = 0; for (const f of this.all) { f.led = null; f.asked = 0; f.prey = G.player; } });
    party.catch(3, (v) => this.hear(new Float32Array(v.buffer, 4))); party.hear('hit', ([i, h, n, w]) => { const f = this.own[i], o = G.both?.friend; this.heard = n; if (!f || !o || !party.host || w !== this.whose) return; if (h) f.struck(h, o); else f.parried(o); this.acc2 = 0; });
  }
  /** Everybody of this age with a grievance, and whatever can be reached of the giant. */
  get here(): Foe[] { const own = this.own, g = G.giants?.parts; return g?.length ? own.concat(g as unknown as Foe[]) : own; }
  private get own(): Foe[] { return this.guests?.foes ?? (stage.on ? [] : this.packs[G.era]?.flatMap((p) => p.foes) ?? []); }
  private get local(): Pack[] { return this.guests ? [this.guests] : stage.on ? [] : (this.packs[G.era] ?? []); }
  /** Asks people up: for each lot its age, how many of them, and whether the leader is to come. They wait out of sight until they are let in, see `Foe.enter`. */
  invite(lots: [number, number, boolean?][], tough = 1): Foe[] {
    this.dismiss(); const g: Pack = { era: -1, n: 0, x: stage.x, z: stage.z, foes: [], awake: true, beaten: false, far: 0, boss: false, calm: 0, in: false };
    for (const [e, n, boss] of lots) { while (drawUp(e)) { /* nobody comes without a shape */ } const l = this.packs[e].flatMap((p) => p.foes).filter((f) => !g.foes.includes(f)); if (boss) g.foes.push(...l.filter((f) => f.boss).slice(0, 1)); g.foes.push(...l.filter((f) => !f.boss).slice(0, n)); }
    this.guests = g; for (const f of g.foes) { f.led = null; f.asked = 0; f.lend(g, tough); } this.quiet(); return g.foes;
  }
  /** It is settled, as far as whoever is left is concerned. */
  settled(f?: Foe) { const g = this.guests; if (g) { g.beaten = true; g.awake = false; this.part(g, true, f); } }
  /** Everybody goes back to where they came from, there and then. */
  dismiss() { const g = this.guests; if (!g) return; this.part(g); this.guests = null; const up = stage.on; stage.on = false; for (const f of g.foes) { f.lend(null); f.led = null; G.world.as(f.kin.era, () => f.settle()); f.body.root.visible = false; } stage.on = up; this.quiet(); }
  private quiet() { for (const b of this.bubbles) this.drop(b); this.rings.length = 0; this.busy = 0; this.near = this.close = false; this.hunt = 0; this.beat = 1; this.unfair = 0; }
  /** A clock opens over somebody's head to let them in, or goes up over them and takes them along. */
  hole(f: Foe, h: number) { const { x, y, z } = f.pos; if (h > 1) this.holes.open(x, y + h + f.h * 0.75, z, Math.max(0.85, f.nose * 1.25), 0.8); else this.holes.open(x, y + 0.06, z, Math.max(0.75, f.nose * 1.15), 0.95, f.h + 0.4); emit('foe', f.k.id, h > 1 ? 'enter' : 'sent', f.pos, f.s, f); }
  /** Ages whose people took their places while the machine was still on its way: nobody has moved since. */ private set = new Set<number>();
  /** Everyone of this age back at home. */
  muster(e = G.era) { for (const p of this.packs[e]) { p.awake = p.beaten = p.in = false; p.calm = 0; p.far = 0; for (const f of p.foes) if (f.pack === p) f.settle(); } this.quiet(); }
  /** Nobody makes trouble round the machine, or in front of people. */
  haven(x: number, z: number, more = 0) { if (stage.on) return false; if (Math.hypot(x, z) < 8.5 + more) return true; for (const q of this.folk) if (Math.hypot(x - q.x, z - q.z) < 5.5 + more) return true; return false; }
  private judge() { const P = G.player; return settings.foes !== 'off' && G.mode === 'play' && !G.talk.active && !G.scene.on && !G.ending.on && !G.travel.open && !G.travel.moving && !P.frozen && !P.goal && !blockedBy.size && !G.brolly.out && FAIR.has(P.state) && !this.haven(P.pos.x, P.pos.z); }
  /** Somebody very large is near, with somebody on it. */
  terror(p: V3): { a: number; d: number } | null { for (const q of this.large) { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < q.r && Math.abs(q.y - p.y) < 6) return { a: Math.atan2(dx, dz), d }; } return null; }
  rouse(p: Pack, by?: Foe) { if (p.awake || p.beaten || visiting()) return; p.awake = true; p.far = 0; let i = 0; for (const f of p.foes) if (!f.out && !f.keen && f.st !== 'notice') { f.set('notice', f === by ? 0.45 : 0.75 + i * 0.12); i++; } const f = by ?? p.foes[0]; emit('foe', f.k.id, 'notice', f.pos, f.s, f); this.join(p); this.beat = Math.max(this.beat, 1.1); }
  /** Whoever plays here is drawn into it, or is well out of it again. */
  private join(p: Pack) { if (p.in || (G.both?.other && !p.foes.some((f) => !f.out && (f.prey === G.player || f.dist() < 18)))) return; p.in = true; emit('scuffle', true, p); }
  private part(p: Pack, won = false, f?: Foe) { if (!p.in) return; p.in = false; if (won) save.stats.scuffles = (save.stats.scuffles ?? 0) + 1; emit('scuffle', false, p, won, f); }
  rally(f: Foe) { this.hunt = 5; for (const o of f.pack.foes) if (o !== f && o.st === 'circle') o.cool = 0; }
  lost(f: Foe) { const p = f.pack; save.stats.seenOff = (save.stats.seenOff ?? 0) + 1; touch(); emit('seenoff', f); if (p === this.guests) return; /* there may be more where that came from */ if (!p.beaten && p.foes.every((o) => o.out)) { p.beaten = true; p.awake = false; this.part(p, true, f); } }
  /** Which way to edge round so as not to stand in somebody's lap: -1, 0 or 1. */
  elbow(f: Foe, from: number) { let s = 0, m = 0.95; const P = f.prey.pos; for (const o of f.pack.foes) { if (o === f || !o.keen || o.prey !== f.prey) continue; const b = wrapPi(Math.atan2(o.pos.x - P.x, o.pos.z - P.z) - from); if (Math.abs(b) < m) { m = Math.abs(b); s = b > 0 ? -1 : 1; if (!b) s = f.boss ? 1 : -1; } } return s; }
  /** The middle of the trouble. */
  centre(): { x: number; z: number } | null { let x = 0, z = 0, n = 0; for (const f of this.own) if (this.ours(f)) { x += f.pos.x; z += f.pos.z; n++; } return n ? { x: x / n, z: z / n } : null; }
  /** It is awake, and it is this player's business. */
  private ours(f: Foe) { return (f.keen || f.st === 'notice') && (!G.both?.other || f.prey === G.player || f.dist() < 18); }
  inView(f: Foe) { const c = G.r.camera, x = f.pos.x - c.position.x, z = f.pos.z - c.position.z, e = c.matrixWorld.elements, l = Math.hypot(x, z) || 1; return (x * -e[8] + z * -e[10]) / l > 0.62; }
  ring(x: number, z: number, R: number, from: Foe) { const y = ground(x, z); this.rings.push({ x, z, y, r: 0.4, R, from, hit: false }); G.fx.add({ x, y: y + 0.16, z, size: 0.4, grow: 7.4, life: (R - 0.2) / 7.4, kind: 7, hex: from.k.id === 'crab' ? '#ffb37a' : '#b9a4ff', a: 1, wind: 0, drag: 0 }); G.fx.burst(14, { x, y: y + 0.15, z, size: 0.3, grow: 1, life: 0.7, hex: from.k.dust, a: 0.8, vy: 1.6, g: 3 }, 0.5, 3); if (!settings.reduceMotion) G.cam.shakeAmt = Math.max(G.cam.shakeAmt, 0.5); emit('foe', from.k.id, 'slam', from.pos, from.s, from); }
  bubble(o: V3, d: V3, from: Foe) { const b = this.bubbles.find((q) => !q.live); if (!b) return; b.live = true; b.p.copy(o); b.v.copy(d).multiplyScalar(4.2); b.r = 0.05; b.t = 0; b.from = from; b.at = from.prey; b.mine = b.past = false; b.m.visible = true; }
  private drop(b: Bubble, pop = false) { if (pop && b.live) { G.fx.burst(9, { x: b.p.x, y: b.p.y, z: b.p.z, size: 0.045, life: 0.5, kind: 3, hex: '#dff8ff', a: 0.9, g: 6 }, 0.25, 2.6); G.fx.add({ x: b.p.x, y: b.p.y, z: b.p.z, size: 0.25, grow: 2.2, life: 0.22, kind: 6, hex: '#bff4ff', a: 0.9, wind: 0 }); emit('foe', 'tidier', 'pop', b.p, 1); } b.live = false; b.m.visible = false; }
  /** Bubbles in reach of a swing: sent back where they came from. */
  bat(hit: (p: V3, r: number) => boolean) { let n = 0; for (const b of this.bubbles) if (b.live && !b.mine && b.r > 0.12 && hit(b.p, b.r)) { this.back(b); n++; } return n; }
  back(b: Bubble) { b.mine = true; b.t = 0; const t = b.from.solid ? b.from.pos.clone().setY(b.from.pos.y + b.from.h * 0.75) : b.p.clone().addScaledVector(b.v, -4); b.v.copy(t).sub(b.p).normalize().multiplyScalar(13); emit('foe', 'tidier', 'return', b.p, 1); }

  update(dt: number) {
    const P = G.player, e = G.era; this.holes.update(dt); if (G.travel.moving) { this.near = this.close = false; this.busy = 0; for (const f of this.all) if (f.st === 'gone') f.body.root.visible = false; for (const b of this.bubbles) if (b.live) this.drop(b); this.rings.length = 0; return; }
    const o = G.both?.other as (Prey & { fair: boolean; shaken: boolean; dread: number }) | null, led = visiting(); this.folk = (Object.values(G.cast.people) as Npc[]).filter((n) => n.era === e).map((n) => n.pos); this.mine = this.judge(); this.theirs = !!o?.fair; this.fair = this.mine || this.theirs; this.large = []; if (G.mounts?.riding) this.large.push({ x: P.pos.x, y: P.pos.y, z: P.pos.z, r: G.mounts.dread }); if (o?.dread) this.large.push({ x: o.pos.x, y: o.pos.y, z: o.pos.z, r: o.dread });
    /* whoever may be set upon counts; failing that, whoever is there */ const all: Prey[] = o ? [P, o] : [P], eyes = this.mine === this.theirs || !o ? all : this.mine ? [P] : [o], far = (f: Foe) => Math.min(...eyes.map((q) => f.dist(q.pos))); this.unfair = this.fair ? 0 : this.unfair + dt; this.quietT = Math.max(0, this.quietT - dt); this.hunt -= dt; let busy = 0, near = false; const list = this.own, big = !!G.giants?.on;
    if (led) for (const p of this.local) { if (p.awake) this.join(p); } else if (this.guests) { const p = this.guests; if (!p.beaten) { for (const f of p.foes) if (!f.out) f.weigh(); if (p.foes.some((f) => !f.out)) this.join(p); } } else for (const p of this.local) {
      if (p.beaten) continue; p.calm -= dt; let m = 1e9; for (const f of p.foes) if (!f.out) { f.weigh(); m = Math.min(m, far(f)); } const home = Math.min(...eyes.map((q) => Math.hypot(q.pos.x - p.x, q.pos.z - p.z)));
      if (!p.awake) { if (this.fair && !big && m < 11 && p.calm < 0 && this.quietT <= 0) { const f = p.foes.filter((q) => !q.out).sort((a, b) => far(a) - far(b))[0]; if (f && eyes.some((q) => f.dist(q.pos) < 11 && Math.abs(q.pos.y - f.pos.y) < 4.5)) this.rouse(p, f); } }
      else { this.join(p); p.far = m > 17 || home > 30 || this.unfair > 1.6 || eyes.every((q) => Math.abs(q.pos.y - G.terrain.h(q.pos.x, q.pos.z)) > 2.6 && !q.airborne) ? p.far + dt : 0; if (p.far > (this.unfair > 1.6 ? 0.1 : 2)) { p.awake = false; p.calm = 4; for (const f of p.foes) if (!f.out && f.st !== 'stun' && f.st !== 'air' && f.st !== 'down') f.set('home'); this.part(p); } }
    }
    /* the far ones take turns, each its own: with one count between them, four far foes would always have been the same one's turn */ this.acc++; for (const [i, f] of list.entries()) {
      if (f.st === 'gone') { f.body.root.visible = false; continue; } const d0 = f.dist(), d = o ? Math.min(d0, f.dist(o.pos)) : d0; if (!led && !f.pack.awake && f.keen && f.t > 0.3 && f.st === 'circle') f.set('home'); if (d > 100) { f.body.root.visible = false; continue; } if (d > 52 && !f.keen && ((this.acc + i) & 3)) continue; f.update(d > 52 && !f.keen ? dt * 4 : dt); if (o && d0 > 100) f.body.root.visible = false; if (!f.out && d0 < 14) near = true; if (this.ours(f)) busy++;
    }
    if (big) { near = true; busy++; } this.elbows(list, dt); this.busy = busy; this.near = settings.foes !== 'off' && (near || busy > 0); this.close = this.near && (busy > 0 || list.some((f) => f.solid && f.dist() < 4)); if (!led) this.direct(dt, list); this.float(dt); this.roll(dt); if (o && party.host && (this.acc2 -= dt) < 0) { this.acc2 = this.local.some((p) => p.awake) || list.some((f) => f.st === 'away') ? 0.07 : 0.2; this.speak(list); }
  }
  // ------------------------------------------------------------------------------------ two of them
  /** The people of this age, or guests: a different list, and not to be mixed up. */ private get whose() { return G.era + (this.guests ? 10 : 0); }
  /** How things stand, for the visitor. */
  private speak(list: Foe[]) { const f = sheet.f; f.fill(0); f[1] = this.whose; f[2] = this.heard; for (const p of this.local) f[3 + p.n] = p.beaten ? 2 : p.awake ? 1 : 0; list.slice(0, MOST).forEach((q, i) => q.tell(f, HEAD + i * EACH)); party.send(sheet.stamp()); }
  /** …and what the visitor makes of it. */
  private hear(f: Float32Array) {
    if (!visiting() || f[1] !== this.whose || G.travel.moving || !G.both?.friend || (f[0] <= this.last && this.last - f[0] < 2000)) return; this.last = f[0]; this.heard = f[2]; this.own.slice(0, MOST).forEach((q, i) => q.told(f, HEAD + i * EACH, f[2]));
    for (const p of this.local) { const s = f[3 + p.n], on = s === 1; if (on && !p.awake) { p.beaten = false; const q = p.foes.find((x) => !x.out) ?? p.foes[0]; emit('foe', q.k.id, 'notice', q.pos, q.s, q); } else if (!on && p.awake) this.part(p, s === 2); p.awake = on; p.beaten = s === 2; }
  }
  /** A blow dealt here is felt over there. Without one, its own was turned aside. */
  ask(f: Foe, h: Hit | null) { const r = (n?: number) => (n == null ? undefined : Math.round(n * 1000) / 1000); party.say('hit', [this.own.indexOf(f), h && { dmg: r(h.dmg), dx: r(h.dx), dz: r(h.dz), push: r(h.push), lift: r(h.lift), kind: h.kind, daze: r(h.daze) }, ++this.dealt, this.whose]); return this.dealt; }
  /** Decides who may go next, so that it is never a mob. */
  private direct(dt: number, list: Foe[]) {
    const o = G.both?.other, may = (q: Prey) => (q === G.player ? this.mine && !G.brolly.shaken : this.theirs && !o?.shaken); this.beat -= dt; if (!this.fair || this.beat > 0 || (!may(G.player) && !(o && may(o)))) return; const gentle = settings.foes === 'gentle', at = list.filter((f) => f.st === 'close' || f.st === 'wind' || f.st === 'strike').length; if (at >= (gentle ? 1 : (this.hunt > 0 ? 3 : 2) + this.crush) + (o && this.mine && this.theirs ? 1 : 0)) return;
    let best: Foe | null = null, bs = -1e9; for (const f of list) { if (f.st !== 'circle' || f.cool > 0 || f.t < 0.35 || !f.pack.awake || !may(f.prey)) continue; const s = this.r() + (f.prey !== G.player || this.inView(f) ? 0.9 : 0) + (f.boss ? 0.3 : 0) - f.dist(f.prey.pos) * 0.06; if (s > bs) { bs = s; best = f; } } if (best && best.turn()) this.beat = this.r.range(0.75, 1.35) * (gentle ? 1.8 : at ? 1.3 : 1) * (G.brolly.combo > 2 ? 1.25 : 1);
  }
  /** Nobody stands inside anybody else. */
  private elbows(list: Foe[], dt: number) {
    const P = G.player, L = list.filter((f) => f.solid && f.y < 0.8); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 1e-3, m = (a.r + b.r) * 1.05; if (d < m) { const k = ((m - d) / d) * 0.5 * Math.min(1, dt * 12); a.pos.x -= dx * k; a.pos.z -= dz * k; b.pos.x += dx * k; b.pos.z += dz * k; } }
    const o = G.both?.other as Prey | null; if (o && !visiting() && (!o.airborne || o.state === 'swing')) for (const f of L) { /* the friend gives way over there; here only the foe does */ if (f.k.exit === 'fold' && f.st === 'away') continue; const dx = o.pos.x - f.pos.x, dz = o.pos.z - f.pos.z, d = Math.hypot(dx, dz) || 1e-3, m = f.r + 0.3; if (d < m && o.pos.y - f.pos.y < f.h * 0.8 && f.st !== 'strike') { const k = ((m - d) / d) * Math.min(1, dt * 10); f.pos.x -= dx * k; f.pos.z -= dz * k; } }
    if (P.airborne && P.state !== 'swing') return; let px = 0, pz = 0; for (const f of L) {
      if (f.k.exit === 'fold' && f.st === 'away') continue; const dx = P.pos.x - f.pos.x, dz = P.pos.z - f.pos.z, d = Math.hypot(dx, dz) || 1e-3, c = Math.max(0, (dx * Math.sin(f.yaw) + dz * Math.cos(f.yaw)) / d), m = lerp(f.r + 0.28, f.nose + 0.24, c * c); if (d >= m || P.pos.y - f.pos.y > f.h * 0.8) continue;
      const k = (m - d) / d, w = f.k.heavy || f.boss ? 0.5 : 0.15, q = Math.min(1, dt * 14); px += dx * k * w * q; pz += dz * k * w * q; if (f.st !== 'strike' || f.landed) { f.pos.x -= dx * k * (1 - w) * q; f.pos.z -= dz * k * (1 - w) * q; }
    }
    const l = Math.hypot(px, pz), m = 1.5 * dt; if (l > 0 && (P.state === 'ground' || P.state === 'swing')) { const k = l > m ? m / l : 1; P.pos.x += px * k; P.pos.z += pz * k; } // people are only ever nudged, not shoved across the grass
  }
  private float(dt: number) {
    const P = G.player, o = G.both?.other as Prey | null, at = (q: Prey) => V(q.pos.x, q.pos.y + 1.1, q.pos.z); for (const b of this.bubbles) {
      if (!b.live) continue; b.t += dt; b.r = damp(b.r, b.mine ? 0.3 : 0.36, 7, dt);
      if (b.mine) { if (b.from.solid && b.p.distanceTo(V(b.from.pos.x, b.from.pos.y + b.from.h * 0.7, b.from.pos.z)) < b.r + b.from.r + 0.35) { const l = Math.hypot(b.v.x, b.v.z) || 1; b.from.struck({ dmg: 1.5, dx: b.v.x / l, dz: b.v.z / l, push: 4, kind: 'suds', daze: 2.2 }); emit('suds', b.from); this.drop(b, true); continue; } if (b.t > 1.6) { this.drop(b, true); continue; } }
      else { const to = at(o ? b.at : P).sub(b.p), l0 = to.length(), d = at(P).distanceTo(b.p); if (b.t < 2.4 && !b.past) { const s = b.v.length(); b.v.addScaledVector(to.divideScalar(l0 || 1), dt * 5).setLength(s); } b.v.multiplyScalar(Math.exp(-0.16 * dt)); if (o && at(o).distanceTo(b.p) < b.r + 0.4) { this.drop(b, true); continue; } if (d < b.r + 0.42 && this.mine && !b.past) { /* what counts is where it comes from, not which side of the umbrella it brushes */ const l = Math.hypot(b.v.x, b.v.z) || 1, r = G.brolly.meet({ foe: b.from, x: P.pos.x - (b.v.x / l) * 1.2, z: P.pos.z - (b.v.z / l) * 1.2, hurt: 1, push: 2.5, soap: true }); if (r === 'parry') { this.back(b); continue; } if (r !== 'miss' || G.brolly.guarding) { this.drop(b, true); continue; } b.past = true; } if (b.t > 5 || b.p.y < ground(b.p.x, b.p.z) + 0.1) { this.drop(b, true); continue; } }
      b.p.addScaledVector(b.v, dt); if (!b.mine) b.p.y += Math.sin(b.t * 4 + b.from.clock) * 0.12 * dt; b.m.position.copy(b.p); b.m.scale.setScalar(b.r);
    }
  }
  private roll(dt: number) { const P = G.player; for (let i = this.rings.length - 1; i >= 0; i--) { const q = this.rings[i], was = q.r; q.r += 7.4 * dt; const d = Math.hypot(P.pos.x - q.x, P.pos.z - q.z); if (!q.hit && d > was - 0.35 && d < q.r + 0.35 && Math.abs(P.pos.y - ground(P.pos.x, P.pos.z)) < 0.42 && this.mine) { q.hit = true; G.brolly.meet({ foe: q.from, x: q.x, z: q.z, hurt: 1, push: 4.5, ring: true }); } if (q.r > q.R) this.rings.splice(i, 1); } }
}
