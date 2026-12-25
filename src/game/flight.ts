import * as THREE from 'three';
import type { Col } from '../world/colliders';
import { groundAt, pushOut } from '../world/colliders';
import { emit, G, on, who } from '../core/g';
import { inp } from '../core/input';
import { tx, type Tx } from '../core/i18n';
import { clamp, damp, dampAngle, lerp, smooth, TAU, turnTo, wrapPi } from '../core/math';
import { settings } from '../core/settings';
import { save, touch } from '../core/state';
import { U } from '../render/uniforms';
import { roofOf, type Roof } from '../world/roof';
import type { Giant } from './giants';
import { act } from './interact';
import type { Going } from './mounts';
import type { Seat } from './player';

type V3 = THREE.Vector3; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), N = V();
/** What anything with wings has to be able to do to carry somebody. */
export interface Winged {
  root: THREE.Object3D; saddle: THREE.Object3D; cols: Col[]; look: V3 | null; tips: V3[];
  goal: { open: number; tuck: number; eff: number; flare: number; crouch: number; pitch: number; roll: number; jaw: number; show?: number; np?: number; nc?: number; hp?: number; ny?: number }; cur: { open: number };
  update(dt: number, pos: V3, yaw: number, vx: number, vz: number, aloft: boolean): void; settle(pos: V3, yaw: number): void; ground: (x: number, z: number) => number; onBeat: (eff: number) => void; onStep: (p: V3) => void;
}
export interface FlyDef {
  id: string; era: number; label: Tx; voice: string; s: number; /** On foot, cruising, and with wings drawn in. */ walk: number; cruise: number; fast: number; /** Metres a second upwards, and how quickly it turns, slow and fast. */ climb: number; turn: [number, number];
  /** Never lower than this over whatever is below; never higher than that. */ clear: number; ceil: number; /** How wide it stands, and how near one has to come. */ r: number; reach: number; cam: number; eye: number;
  h: number; legs: [number, number, number, number]; grip: [number, number, number]; hop: [number, number]; back: [number, number]; lean: number; room: number;
  /** Its own argument, from the air or from the ground. */ gust: { dur: number; at: number; R: number; rest: number };
}
export const PTERO: FlyDef = { id: 'ptero', era: 0, label: tx('Ride the wind lizard', 'Naiki pterosaurus'), voice: 'ptero', s: 1.12, walk: 2.6, cruise: 13, fast: 23, climb: 6.4, turn: [1.75, 0.95], clear: 2.6, ceil: 66, r: 0.95, reach: 3.6, cam: 2.35, eye: 1.0, h: 0.13, legs: [0.27, -0.3, -0.36, 0.7], grip: [0.13, -0.34, 0.42], hop: [0.75, 0.55], back: [0.36, 0.4], lean: 0.62, room: 2.4, gust: { dur: 1.0, at: 0.34, R: 6.5, rest: 1.1 } };
type Mode = 'perch' | 'launch' | 'fly' | 'land'; const MODES: Mode[] = ['perch', 'launch', 'fly', 'land'];
/** One of them, with somewhere to go home to. */
export interface Flyer { d: FlyDef; b: Winged; pos: V3; yaw: number; home: { x: number; z: number; yaw: number }; mode: Mode; t: number; v: number; vy: number; yawV: number; vel: V3; /** Seconds since anybody sat on it. */ alone: number; spot: { x: number; y: number; z: number; yaw: number } | null; from: V3; fromV: V3; T: number; mood: number; act: 'look' | 'preen' | 'stretch' | 'call' | 'rest'; pushed: boolean; greeted: boolean; /** The friend is on it. */ taken?: boolean; /** One of the six very large ones, which looks after itself at home. */ giant?: Giant }
interface Wish { /** Where to, as a heading, and how much. */ yaw: number; m: number; up: boolean; fast: boolean }
type St = 'free' | 'greet' | 'ride';

/** Riding on somebody with wings: up when asked, over the trees without being asked, and down wherever there is room. */
export class Flight {
  st: St = 'free'; t = 0; who: Flyer | null = null; list: Flyer[] = []; private seat: Seat | null = null; private blow = -1; private rest = 0; private puff = 0; private mat = new THREE.Matrix4(); private inv = new THREE.Matrix4(); private hiT = 0; private safeT = 0; /** Seconds in the air on this outing. */ up = 0;
  constructor(/** The friend's outing, as seen from here. */ private far = false) {}
  get on() { return this.st !== 'free'; } get riding() { return this.st === 'ride'; } /** Off the ground with somebody on its back. */ get aloft() { return this.st === 'ride' && this.who!.mode !== 'perch'; }
  /** How much of a rush it is, 0 to 1. */ get rush() { return this.aloft ? smooth(8, this.who!.d.fast, this.who!.v) : 0; } get def() { return this.who?.d ?? null; }

  init() {
    for (const w of G.cast.wings) this.add(PTERO, w.b, w.x, w.z, w.yaw); this.settle();
    const P = () => G.player, still = () => Math.hypot(inp.x, inp.y) < 0.1; let near: Flyer | null = null;
    act({ id: 'up-wing', era: null, r: 5, rank: -0.3, label: { get 0() { return near?.d.label[0] ?? ''; }, get 1() { return near?.d.label[1] ?? ''; }, length: 2 } as unknown as Tx, at: (o) => { near = this.nearest(); return near ? o.copy(near.pos).setY(near.pos.y + 1.5) : o.set(0, -99, 0); }, when: () => { const f = this.nearest(); return !!f && this.st === 'free' && f.mode === 'perch' && Math.hypot(f.pos.x - P().pos.x, f.pos.z - P().pos.z) < f.d.reach && !G.ride.on && !G.mounts.busy && !G.foes?.busy; }, run: () => { if (near) this.mount(near); } });
    act({ id: 'land', era: null, r: 9, up: 9, in: ['ride'], label: tx('Land', 'Mendarat'), dock: true, at: (o) => o.copy(P().pos).setY(P().pos.y + 1.15), when: () => this.st === 'ride' && this.who!.mode === 'fly' && !!this.found(), run: () => this.land(this.who!, this.spotted!) });
    act({ id: 'off-wing', era: null, r: 9, up: 9, in: ['ride'], label: tx('Get down', 'Turun'), at: (o) => o.copy(P().pos).setY(P().pos.y + 1.15), when: () => this.st === 'ride' && this.who!.mode === 'perch' && this.t > 1.2 && this.blow < 0 && still() && this.who!.b.cur.open < 0.25, run: () => this.dismount() });
    on('arrive', () => this.reset()); on('near', (k: number) => { for (const f of this.list) if (f.d.era === k && !f.giant) { this.roost(f); f.b.update(1 / 60, f.pos, f.yaw, 0, 0, false); } });
  }
  add(d: FlyDef, b: Winged, x: number, z: number, yaw: number): Flyer {
    const f: Flyer = { d, b, pos: V(x, 0, z), yaw, home: { x, z, yaw }, mode: 'perch', t: 0, v: 0, vy: 0, yawV: 0, vel: V(), alone: 99, spot: null, from: V(), fromV: V(), T: 1, mood: 2 + this.list.length * 1.7, act: 'look', pushed: false, greeted: false };
    b.ground = (px, pz) => groundAt(px, pz, f.pos.y, 0.8).y; b.onBeat = (e) => emit('wingbeat', f.pos, d.s, e); b.onStep = (p) => emit('hoof', d.id, 2, p, d.s); this.list.push(f); return f;
  }
  /** Puts everybody back on their roosts. */
  settle() { for (const f of this.list) this.roost(f); }
  private roost(f: Flyer) {
    const away = !!f.giant && this.holds(f.giant); f.pos.set(f.home.x, 0, f.home.z); f.pos.y = G.era === f.d.era ? groundAt(f.home.x, f.home.z, f.giant ? 0 : 90, 0).y : G.terrain.h(f.home.x, f.home.z); f.yaw = f.home.yaw; f.mode = 'perch'; f.t = 0; f.v = f.vy = f.yawV = 0; f.vel.set(0, 0, 0); f.spot = null; f.alone = 99; f.b.settle(f.pos, f.yaw); if (away) f.giant!.reset();
  }
  private get here() { return this.list.filter((f) => f.d.era === G.era && !f.taken && this.tame(f)); }
  /** A giant has to have made its mind up first. */ private tame(f: Flyer) { return !f.giant || (f.giant.st === 'friend' && !G.giants.film); }
  /** Whether it is me who is moving this giant just now, and not its own affairs. */
  holds(g: Giant) { const f = this.list.find((q) => q.giant === g); return !!f && (this.who === f || (!f.taken && this.astray(f))); }
  private astray(f: Flyer) { return f.mode !== 'perch' || Math.hypot(f.pos.x - f.home.x, f.pos.z - f.home.z) > 3; }
  /** The evening somebody is flying about with. */ get sky() { return this.aloft ? this.who!.giant?.air ?? null : null; }
  nearest(): Flyer | null { const p = G.player.pos; let q = 1e9, best: Flyer | null = null; for (const f of this.list) if (f.d.era === G.era && !f.taken && this.tame(f)) { const l = f.pos.distanceToSquared(p); if (l < q) { q = l; best = f; } } return best; }
  private get roof(): Roof { return roofOf(G.era); }

  // ------------------------------------------------------------------------------------------------ on and off
  private mount(f: Flyer) {
    const p = G.player; this.who = f; this.st = 'greet'; this.t = 0; this.blow = -1; this.rest = 0.5; this.up = 0; f.alone = 0; Object.assign(f.b.goal, { crouch: 1, show: 0, np: 0.1, nc: -0.45, hp: -0.25 }); f.b.look = p.pos.clone().setY(p.pos.y + 1); p.frozen = true; p.vel.set(0, 0, 0); p.carry(null); emit('animal', f.d.voice, f.pos, 1); emit('greeted', f.d.id); roofOf(G.era);
  }
  private astride() {
    const f = this.who!, d = f.d; this.st = 'ride'; this.t = 0; this.seat = { obj: f.b.saddle, pos: V(), yaw: 0, h: d.h, pose: 'ride', legs: [...d.legs], grip: [...d.grip], hop: d.hop, vel: f.vel, eye: d.eye, lean: 0, room: (p, gap) => this.outside(p, gap) }; G.player.frozen = false; G.player.sit(this.seat); f.b.look = null; Object.assign(f.b.goal, { crouch: 0, np: 1.0, nc: 0.25, hp: -0.05 }); emit('mounting', d.id); emit('mounted', true, d.id);
  }
  dismount() {
    const f = this.who!, p = G.player, from = p.pos.clone(), w = f.d.r + 0.85, y = f.pos.y; let best: [number, number, number] | null = null;
    for (const a of [Math.PI / 2, -Math.PI / 2, 2.3, -2.3, Math.PI, 0.7, -0.7]) { const x = f.pos.x + Math.sin(f.yaw + a) * w, z = f.pos.z + Math.cos(f.yaw + a) * w, g = groundAt(x, z, y + 1, 0.3), t = { x, z }; pushOut(t, 0.32, g.y + 0.1, g.y + 1.6, 0.4, f.b.cols); if (Math.hypot(t.x - x, t.z - z) > 0.12 || Math.abs(g.y - y) > 2.5 || (G.iceY == null && G.terrain.h(x, z) < U.uWater.value - 1)) continue; best = [x, z, g.y]; break; }
    const [x, z, g] = best ?? [f.pos.x + Math.cos(f.yaw) * w, f.pos.z - Math.sin(f.yaw) * w, y], dx = x - from.x, dz = z - from.z, vy = 3, T = (vy + Math.sqrt(vy * vy + 30 * Math.max(0.05, from.y - g))) / 15; this.release(); p.stand(from.x, from.z, from.y); p.yaw = Math.atan2(dx, dz); p.vel.set(dx / T, vy, dz / T); p.spd = Math.hypot(p.vel.x, p.vel.z); p.airborne = true; p.fallTop = p.pos.y; p.set('air'); emit('jump'); emit('mounted', false, f.d.id);
  }
  /** Over the side, umbrella first. */
  /** In the air, and with nothing else on. */ get steady() { return this.who?.mode === 'fly' && this.blow < 0; }
  /** Lets go, with the umbrella up. */
  jump() { const f = this.who!, p = G.player, v = f.vel.clone(); this.release(); p.stand(p.pos.x, p.pos.z, p.pos.y + 0.5); p.yaw = f.yaw; p.vel.set(v.x * 0.72, 4.6, v.z * 0.72); p.spd = Math.hypot(p.vel.x, p.vel.z); p.airborne = true; p.fallTop = p.pos.y; p.set('air'); p.openUmbrella(); p.vel.y = 4.2; emit('jump'); emit('hopped', f.d.id); emit('mounted', false, f.d.id); }
  private release() { const f = this.who; if (!f) return; f.alone = 0; Object.assign(f.b.goal, { crouch: 0, np: 1.12, nc: 0.25, hp: -0.1, jaw: 0 }); f.b.look = null; this.st = 'free'; this.who = null; this.seat = null; this.t = 0; this.blow = -1; }
  /** Off, here and now. */ drop() { if (this.st === 'free') return; const p = G.player; this.release(); p.frozen = false; if (p.state === 'ride') p.stand(p.pos.x, p.pos.z, groundAt(p.pos.x, p.pos.z, p.pos.y).y); }
  reset() { this.drop(); this.settle(); }

  // ------------------------------------------------------------------------------------------------ every frame, before the player
  update(dt: number) {
    if (this.st !== 'free' && (this.who!.d.era !== G.era || G.travel?.moving)) { this.reset(); return; } if (G.travel?.moving) return;
    const p = G.player; this.t += dt; this.rest -= dt; for (const f of this.here) if (f !== this.who) { if (f.giant && !this.astray(f)) { f.pos.copy(f.giant.pos); f.yaw = f.giant.yaw; f.alone = 99; } else this.wild(f, dt); } const f = this.who; if (!f) return;
    p.camScale = damp(p.camScale, f.mode === 'perch' ? 1.5 : f.d.cam, 1.6, dt); if (this.st === 'greet') { const to = Math.atan2(f.pos.x - p.pos.x, f.pos.z - p.pos.z); p.yaw = dampAngle(p.yaw, to, 9, dt); f.b.look?.copy(p.pos).setY(p.pos.y + 1); this.pose(f, dt); if (this.t > 0.62) this.astride(); return; }
    if (p.state !== 'ride') { this.release(); return; } this.drive(f, dt); if (!this.who) return; f.b.root.updateMatrixWorld(); f.b.saddle.updateWorldMatrix(true, false); this.mat.copy(f.b.saddle.matrixWorld); this.inv.copy(this.mat).invert();
  }
  private drive(f: Flyer, dt: number) {
    const p = G.player, d = f.d, play = G.mode === 'play' && !p.frozen && this.t > d.hop[0] * 0.8, ix = play ? inp.x : 0, iy = play ? inp.y : 0; let m = Math.min(1, Math.hypot(ix, iy)); if (m < 0.1) { m = 0; if (settings.sprintToggle && f.mode === 'perch') p.running = false; }
    const cy = G.cam.yaw, wx = -Math.sin(cy) * iy + Math.cos(cy) * ix, wz = -Math.cos(cy) * iy - Math.sin(cy) * ix, fast = play && (settings.sprintToggle ? p.running : !!inp.held.sprint), o = f.pos.clone(); if (settings.sprintToggle && play && inp.take('sprint')) p.running = !p.running;
    const wish: Wish = { yaw: m ? Math.atan2(wx, wz) : f.yaw, m, up: play && !!inp.held.jump, fast };
    if (f.mode === 'perch') { if (play && inp.take('jump')) this.launch(f); else this.stroll(f, wish, dt); } else { this.up += dt; if (f.mode === 'land' && play && inp.take('jump')) { f.mode = 'fly'; f.spot = null; f.b.goal.flare = 0; f.v = Math.max(f.v, 6); } if (f.mode === 'launch') this.lift(f, wish, dt); else if (f.mode === 'fly') this.soar(f, wish, dt); else this.settleDown(f, dt); if (play && this.aloft && inp.take('guard') && f.pos.y - groundAt(f.pos.x, f.pos.z, f.pos.y).y > 3) { this.jump(); return; } }
    if (play && this.blow < 0 && this.rest <= 0 && f.mode !== 'launch' && inp.take('attack')) { this.blow = 0; emit('swing', 'mount', 2); emit('animal', d.voice, f.pos, 1.2); emit('trick', d.id); } if (this.blow >= 0) { if (f.giant) this.wonder(f, f.giant, dt); else this.gale(f, dt); } this.pose(f, dt); this.passenger(f, dt);
    const went = Math.hypot(f.pos.x - o.x, f.pos.z - o.z); if (went < 3) { save.stats.rode += went; if (f.mode !== 'perch') save.stats.flown = (save.stats.flown ?? 0) + went; } if (this.aloft) this.trails(f, dt);
    if ((this.safeT -= dt) < 0) { this.safeT = 0.4; if (f.mode === 'perch' && G.terrain.h(f.pos.x, f.pos.z) > U.uWater.value + 0.2 && Math.hypot(f.pos.x, f.pos.z) < 108) { const w = d.r + 0.9; p.safe.set(f.pos.x + Math.cos(f.yaw) * w, f.pos.y, f.pos.z - Math.sin(f.yaw) * w); p.safe.y = groundAt(p.safe.x, p.safe.z, f.pos.y + 0.5).y; touch(); } }
  }
  /** On its knuckles. */
  private stroll(f: Flyer, w: Wish, dt: number) {
    const d = f.d, off = w.m ? wrapPi(w.yaw - f.yaw) : 0; f.yaw = turnTo(f.yaw, w.yaw, w.m ? 1.7 * dt * clamp(Math.abs(off) * 2.4, 0.1, 1) : 0); f.v = damp(f.v, w.m * d.walk * (w.fast ? 1.6 : 1) * clamp(1.4 - Math.abs(off) * 0.8, 0.1, 1), 2.6, dt); if (!w.m && f.v < 0.05) f.v = 0; const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), x0 = f.pos.x, z0 = f.pos.z;
    if (f.v) { const x = f.pos.x + fx * f.v * dt, z = f.pos.z + fz * f.v * dt, g = groundAt(x + fx * 0.6, z + fz * 0.6, f.pos.y, 0.7).y, deep = G.iceY == null && g < U.uWater.value - 0.9; if (!deep && Math.hypot(x, z) < 108 && f.pos.y - g < 2.2 && g - f.pos.y < 0.85) { f.pos.x = x; f.pos.z = z; } else f.v = damp(f.v, 0, 12, dt); pushOut(f.pos, d.r, f.pos.y + 0.4, f.pos.y + 2.6, 0.5, f.b.cols); }
    const g = groundAt(f.pos.x, f.pos.z, f.pos.y, 0.8).y; f.pos.y = f.pos.y - g > 0.02 ? Math.max(g, f.pos.y - 7 * dt) : damp(f.pos.y, g, 16, dt); f.vel.set((f.pos.x - x0) / Math.max(dt, 1e-4), 0, (f.pos.z - z0) / Math.max(dt, 1e-4)); if (f.vel.lengthSq() > 100) f.vel.set(0, 0, 0); f.vy = 0; f.yawV = 0; Object.assign(f.b.goal, { open: 0, flare: 0, eff: 0, tuck: 0 });
  }
  /** Down on all fours, and then up with everything it has. */
  launch(f: Flyer) { f.mode = 'launch'; f.t = 0; f.pushed = false; f.b.goal.crouch = 1; f.b.goal.show = 0; f.spot = null; if (f === this.who) emit('launched', f.d.id); }
  private lift(f: Flyer, w: Wish, dt: number) {
    f.t += dt; const g = f.b.goal; if (f.t < 0.34) { f.vel.set(0, 0, 0); return; }
    if (!f.pushed) { f.pushed = true; f.vy = 9.5 * Math.sqrt(f.d.s); f.v = Math.max(f.v, 3.5); g.crouch = 0; g.open = 1; g.eff = 1; (f.b as any).phase = 0.12; this.dust(f.pos, 16, 3.4); emit('wingbeat', f.pos, f.d.s, 1.3); if (f === this.who) { G.cam.kick(2.2); inp.buzz(0.4, 90); } }
    g.pitch = damp(g.pitch, 0.5, 4, dt); if (w.m) f.yawV = damp(f.yawV, clamp(wrapPi(w.yaw - f.yaw) * 1.5, -1, 1) * 1.1, 3, dt); f.yaw += f.yawV * dt; f.vy = damp(f.vy, 6, 1.6, dt); f.v = damp(f.v, 9.5, 1.5, dt); this.move(f, dt); if (f.t > 1.25) { f.mode = 'fly'; f.t = 0; }
  }
  private soar(f: Flyer, w: Wish, dt: number) {
    f.t += dt; const d = f.d, R = this.roof, p = f.pos, g = f.b.goal; let yaw = w.yaw, m = w.m; const e = Math.hypot(p.x, p.z), k = smooth(88, 104, e); if (k > 0) { const back = Math.atan2(-p.x, -p.z); yaw += wrapPi(back - yaw) * k; m = Math.max(m, k); }
    const off = m ? wrapPi(yaw - f.yaw) : 0, rate = lerp(d.turn[0], d.turn[1], clamp((f.v - 9) / (d.fast - 9))); f.yawV = damp(f.yawV, clamp(off * 1.7, -1, 1) * rate, 3, dt); f.yaw += f.yawV * dt;
    // ---- up and down: what is asked for, what the speed is good for, warm air, and the trees
    const extra = Math.max(0, f.v - d.cruise), lift = this.warm(p); let vy = w.up ? d.climb + extra * 0.75 : w.fast ? -8.5 : -0.9 + extra * 0.12; vy += lift * 0.55; let min = -99; const over = p.y - R.at(p.x, p.z), clear = d.clear - (G.iceY == null && over < 8 && G.terrain.h(p.x, p.z) < U.uWater.value - 0.4 ? 0.8 : 0);
    for (const t of [0.001, 0.35, 0.8, 1.3, 1.9, 2.6]) { const a = f.yaw + f.yawV * t * 0.5, l = Math.max(f.v, 7) * t, h = R.at(p.x + Math.sin(a) * l, p.z + Math.cos(a) * l) + clear - p.y, need = h / Math.max(0.25, t - 0.3); if (t < 0.9 || need > 6) min = Math.max(min, need); } // far ahead it only matters if it is steep
    if (w.fast && over < 9) vy = Math.max(vy, -over * 0.95 + 1.5); vy = Math.max(vy, Math.min(min, 12)); vy = Math.min(vy, (Math.max(d.ceil, G.climb?.lid ?? 0) - p.y) * 0.7); f.vy = damp(f.vy, vy, vy > f.vy ? 2.8 : 1.6, dt);
    const want = w.fast ? d.fast : lerp(8.5, d.cruise, Math.max(m, w.up ? 0.6 : 0)) - (f.vy > 2 ? 1.6 : 0); f.v = damp(f.v, want, w.fast ? 1.5 : f.v > want ? 0.5 : 1.2, dt); this.move(f, dt);
    // ---- and how that looks
    const work = clamp((f.vy + 0.6) / 5) * (1 - clamp(extra / 8)), idle = Math.sin(G.time * 0.7 + f.home.x) > 0.55 ? 0.42 : 0.06; g.open = 1; g.crouch = 0; g.tuck = damp(g.tuck, w.fast ? 1 : clamp(extra / 12) * 0.6, 5, dt); g.eff = w.up || f.vy > 1.4 ? lerp(0.6, 1, work) : w.fast ? 0 : f.v < 9 ? Math.max(idle, 0.4) : idle; g.flare = 0; g.pitch = clamp(Math.atan2(f.vy, Math.max(6, f.v)) * 0.85, -0.7, 0.6); g.roll = clamp(-f.yawV * lerp(0.42, 0.8, clamp(f.v / d.fast)), -1, 1);
  }
  private warm(p: V3) { let l = 0; for (const q of (G.lifts ?? []) as any[]) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < q.r + 1.5 && p.y > q.y0 - 1 && p.y < q.y1 + 4) l = Math.max(l, q.v * (q.pulse?.() ?? 1)); } return l; }
  private move(f: Flyer, dt: number) {
    const p = f.pos, x0 = p.x, y0 = p.y, z0 = p.z; p.x += Math.sin(f.yaw) * f.v * dt; p.z += Math.cos(f.yaw) * f.v * dt; p.y += f.vy * dt; const e = Math.hypot(p.x, p.z); if (e > 110) { p.x *= 110 / e; p.z *= 110 / e; } const bx = p.x, bz = p.z; pushOut(p, f.d.r + 0.6, p.y + 0.3, p.y + 2.2, 0, f.b.cols); const hit = Math.hypot(p.x - bx, p.z - bz); if (hit > 1e-3) { const a = Math.atan2(p.x - bx, p.z - bz); f.yaw += clamp(wrapPi(a - f.yaw), -1, 1) * 2.4 * dt; f.v = Math.max(6, f.v * Math.exp(-2 * dt)); f.vy = Math.max(f.vy, 3); }
    const low = Math.max(groundAt(p.x, p.z, y0 + 0.5, 0.5).y, G.iceY ?? U.uWater.value) + 0.9; if (p.y < low) { p.y = low; f.vy = Math.max(0.5, f.vy); } f.vel.set((p.x - x0) / Math.max(dt, 1e-4), (p.y - y0) / Math.max(dt, 1e-4), (p.z - z0) / Math.max(dt, 1e-4)); if (f.vel.lengthSq() > 2500) f.vel.set(0, 0, 0);
  }
  // ------------------------------------------------------------------------------------------------ and down again
  private spotted: Flyer['spot'] = null; private spotT = 0;
  /** Somewhere to land, looked for a few times a second. */
  private found() { if (G.time > this.spotT) { this.spotT = G.time + 0.22; this.spotted = this.look(this.who!); } return this.spotted; }
  private fits(f: Flyer, x: number, z: number): number | null {
    if (Math.hypot(x, z) > 104) return null; const y = groundAt(x, z, 200, 0).y, water = U.uWater.value, room = f.d.room; if (G.iceY == null && y < water + 0.12) return null; let lo = y, hi = y; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, h = groundAt(x + Math.cos(a) * room * 0.6, z + Math.sin(a) * room * 0.6, 200, 0).y; lo = Math.min(lo, h); hi = Math.max(hi, h); } if (hi - lo > 1.05 || (G.iceY == null && lo < water)) return null; if (!this.roof.clear(x, z, room, y + 0.6)) return null;
    for (const c of (G.dynCols ?? []) as Col[]) if (!f.b.cols.includes(c) && Math.hypot(c.x - x, c.z - z) < (c.r ?? 1) + room + 0.6 && c.y0 < y + 3) return null; return y;
  }
  private look(f: Flyer): Flyer['spot'] { const lead = clamp(6 + f.v * 0.62 + Math.max(0, f.pos.y - this.roof.at(f.pos.x, f.pos.z)) * 0.35, 8, 26); for (const l of [lead, lead + 5, lead + 10, lead + 16, lead + 24, lead + 34]) for (const a of [0, 0.3, -0.3, 0.65, -0.65, 1.05, -1.05, 1.6, -1.6]) { const x = f.pos.x + Math.sin(f.yaw + a) * l, z = f.pos.z + Math.cos(f.yaw + a) * l, y = this.fits(f, x, z); if (y != null) return { x, y, z, yaw: f.yaw + a }; } return null; }
  land(f: Flyer, s: NonNullable<Flyer['spot']>) { f.mode = 'land'; f.t = 0; f.spot = { ...s }; f.from.copy(f.pos); f.fromV.set(Math.sin(f.yaw) * f.v, f.vy, Math.cos(f.yaw) * f.v); const l = Math.hypot(s.x - f.pos.x, s.z - f.pos.z), h = Math.abs(f.pos.y - s.y); f.T = clamp(Math.max(l / Math.max(6, f.v * 0.68), h / 7.5), 1.5, 7); if (f === this.who) emit('landing', f.d.id); }
  private settleDown(f: Flyer, dt: number) {
    f.t += dt; const s = f.spot!, T = f.T, k = clamp(f.t / T), g = f.b.goal, k2 = k * k, k3 = k2 * k, a = 2 * k3 - 3 * k2 + 1, b = k3 - 2 * k2 + k, c = -2 * k3 + 3 * k2, e = k3 - k2, ex = Math.sin(s.yaw) * 2.2 * T, ez = Math.cos(s.yaw) * 2.2 * T, x = a * f.from.x + b * f.fromV.x * T + c * s.x + e * ex, z = a * f.from.z + b * f.fromV.z * T + c * s.z + e * ez; let y = a * f.from.y + b * f.fromV.y * T + c * s.y + e * -1.2 * T;
    y = Math.max(y, lerp(this.roof.at(x, z) + 0.6, s.y, smooth(0.55, 0.9, k))); const p = f.pos, ox = p.x, oy = p.y, oz = p.z; p.x = x; p.z = z; p.y = k < 0.9 ? damp(p.y, y, 9, dt) : lerp(p.y, y, 0.4); f.vel.set((x - ox) / Math.max(dt, 1e-4), (p.y - oy) / Math.max(dt, 1e-4), (z - oz) / Math.max(dt, 1e-4)); f.v = Math.hypot(f.vel.x, f.vel.z); f.vy = f.vel.y; const yaw = k < 0.8 && f.v > 2 ? Math.atan2(f.vel.x, f.vel.z) : s.yaw, y0 = f.yaw; f.yaw = dampAngle(f.yaw, yaw, 5, dt); f.yawV = wrapPi(f.yaw - y0) / Math.max(dt, 1e-4);
    const fl = smooth(0.52, 0.82, k); g.flare = fl; g.eff = lerp(0.05, 0.95, smooth(0.5, 0.7, k)); g.tuck = 0; g.open = 1; g.pitch = lerp(clamp(f.vy / 14, -0.4, 0.2), 0, fl); g.roll = clamp(-f.yawV * 0.6, -0.9, 0.9) * (1 - fl);
    if (k >= 1) { p.set(s.x, s.y, s.z); f.mode = 'perch'; f.t = 0; f.v = 1.2; f.vy = 0; f.yawV = 0; f.spot = null; Object.assign(g, { open: 0, flare: 0, eff: 0, pitch: 0, roll: 0, crouch: 0 }); this.dust(p, 14, 2.6); emit('landed', f.d.id, p, 4); if (f === this.who) { G.cam.kick(-1.4); this.up = 0; } }
  }

  // ------------------------------------------------------------------------------------------------ with the friend on its back
  /** What the friend has to know. */
  get word(): Going | null { const f = this.who; return f && { q: f.b, pos: f.pos, yaw: f.yaw, vel: f.vel, v: f.v, stage: MODES.indexOf(f.mode), air: f.pushed, blow: this.blow }; }
  take(f: Flyer) { this.who = f; this.st = 'ride'; this.t = 0; this.blow = -1; f.taken = true; f.alone = 0; f.spot = null; }
  /** Got off again, wherever that was. */
  leave() { const f = this.who; if (!f) return; f.taken = false; if (f.mode !== 'perch') { f.mode = 'fly'; f.t = 0; } this.release(); }
  show(dt: number, w: Going, hold: () => void, look: V3 | null) {
    const f = this.who!, was = f.mode, up = f.pushed, m = MODES[w.stage] ?? 'perch'; f.pos.copy(w.pos); f.yaw = w.yaw; f.vel.copy(w.vel); f.v = w.v; f.vy = w.vel.y; f.pushed = w.air; f.alone = 0; if (m !== was) { f.mode = m; f.t = 0; } if (m === 'launch' && f.pushed && !up) { this.dust(f.pos, 16, 3.4); emit('wingbeat', f.pos, f.d.s, 1.3); } if (m === 'perch' && was !== 'perch') { this.dust(f.pos, 14, 2.6); emit('landed', f.d.id, f.pos, 4); }
    if (w.blow >= 0) { if (this.blow < 0) { this.blow = 0; emit('animal', f.d.voice, f.pos, 1.2); } const step = w.blow - this.blow; if (step > 0) { if (f.giant) this.wonder(f, f.giant, step); else this.gale(f, step); } } else if (this.blow >= 0) { this.blow = -1; f.b.goal.show = 0; f.b.goal.jaw = 0; }
    f.b.look = look; hold(); if (this.aloft) this.trails(f, dt); this.pose(f, dt); f.b.root.updateMatrixWorld(); f.b.saddle.updateWorldMatrix(true, false); this.mat.copy(f.b.saddle.matrixWorld); this.inv.copy(this.mat).invert();
  }
  // ------------------------------------------------------------------------------------------------ with nobody on its back
  private wild(f: Flyer, dt: number) {
    const p = who(f.pos), g = f.b.goal, dist = Math.hypot(p.pos.x - f.pos.x, p.pos.z - f.pos.z), home = Math.hypot(f.pos.x - f.home.x, f.pos.z - f.home.z); f.alone += dt; f.t += f.mode === 'perch' ? dt : 0;
    if (f.mode === 'launch') { this.lift(f, { yaw: Math.atan2(f.home.x - f.pos.x, f.home.z - f.pos.z), m: 1, up: true, fast: false }, dt); this.pose(f, dt); return; }
    if (f.mode === 'land') { this.settleDown(f, dt); this.pose(f, dt); return; }
    if (f.mode === 'fly') { const to = Math.atan2(f.home.x - f.pos.x, f.home.z - f.pos.z), hy = groundAt(f.home.x, f.home.z, 90, 0).y, off = Math.abs(wrapPi(to - f.yaw)), high = f.pos.y < hy + 7 + home * 0.12; if (home < 34 && home > 9 && off < 0.75) { this.land(f, { x: f.home.x, y: hy, z: f.home.z, yaw: Math.abs(wrapPi(f.home.yaw - to)) < 1 ? f.home.yaw : to }); } else this.soar(f, { yaw: home < 12 ? f.yaw : to, m: 1, up: high, fast: false }, dt); this.pose(f, dt); return; }
    // on its feet: waits a while for whoever got off, then goes home
    f.v = 0; f.vel.set(0, 0, 0); g.open = 0; g.flare = 0; f.pos.y = damp(f.pos.y, groundAt(f.pos.x, f.pos.z, f.pos.y, 0.8).y, 12, dt); if (home > 5 && f.b.cur.open < 0.1 && ((f.alone > 16 && dist > 9) || dist > 34)) { this.launch(f); return; }
    if (home < 5 && Math.abs(wrapPi(f.home.yaw - f.yaw)) > 0.05 && dist > 7) f.yaw = turnTo(f.yaw, f.home.yaw, 0.7 * dt);
    if (dist < 13 && f.alone > 4) { f.b.look = V(p.pos.x, p.pos.y + 1.4, p.pos.z); if (!f.greeted && dist < 11) { f.greeted = true; f.act = 'stretch'; f.mood = 2.6; emit('animal', f.d.voice, f.pos, 1); } } else { f.b.look = null; if (dist > 30) f.greeted = false; }
    if ((f.mood -= dt) < 0) { const r = Math.random(); f.act = r < 0.3 ? 'preen' : r < 0.45 ? 'stretch' : r < 0.6 ? 'call' : r < 0.8 ? 'rest' : 'look'; f.mood = f.act === 'stretch' ? 3.4 : f.act === 'call' ? 1.3 : 3 + Math.random() * 4; g.ny = (Math.random() - 0.5) * 1.6; if (f.act === 'call') emit('animal', f.d.voice, f.pos, 1); }
    const a = f.act; g.show = a === 'stretch' ? smooth(0, 0.7, Math.min(f.mood, 3.4 - f.mood)) : 0; g.eff = a === 'stretch' ? 0.12 : 0; g.jaw = a === 'call' ? 0.8 : 0; if (f.b.look) { g.np = 1.0; g.nc = 0.2; g.hp = -0.1; } else if (a === 'preen') { g.np = 0.55; g.nc = -0.9; g.hp = -1.2 + 0.18 * Math.sin(G.time * 7); g.ny = g.ny! > 0 ? 2.3 : -2.3; } else if (a === 'rest') { g.np = 0.85; g.nc = 0.5; g.hp = -0.25; } else { g.np = 1.15; g.nc = 0.22; g.hp = 0.02; } g.crouch = a === 'rest' && !f.b.look ? 0.35 : 0; this.pose(f, dt);
  }
  private pose(f: Flyer, dt: number) { const aloft = f.mode === 'fly' || f.mode === 'land' || (f.mode === 'launch' && f.pushed); (f.b as any).rate = f.mode === 'launch' ? 7 : f.mode === 'perch' ? 4.4 : 5; if (f.giant) { f.giant.pos.copy(f.pos); f.giant.yaw = f.yaw; } const own = !aloft || !!f.giant; f.b.update(dt, f.pos, f.yaw, own ? f.vel.x : 0, own ? f.vel.z : 0, aloft); }

  // ------------------------------------------------------------------------------------------------ whoever sits on it, and what the air does
  private passenger(f: Flyer, dt: number) { const s = this.seat!, on = this.aloft; s.lean = damp(s.lean ?? 0, on ? f.d.lean * (0.75 + 0.45 * this.rush) : 0.1, 4, dt); s.cheer = damp(s.cheer ?? 0, this.blow >= 0 && this.blow < 0.7 ? 1 : 0, 8, dt); s.bob = 0; s.eye = damp(s.eye ?? 1, on ? f.d.eye : 1.2, 3, dt); }
  outside(p: V3, gap: number) { const f = this.who; if (!f) return; const [rx, ry] = f.d.back, l = N.copy(p).applyMatrix4(this.inv); if (Math.abs(l.z) > 0.95 || l.y > 0.25) return; const q = gap * 0.8, a = rx + q, c = ry + q, y = l.y + ry - 0.02, e = Math.hypot(l.x / a, y / c); if (e >= 1 || y < -ry * 0.6) return; const k = 1 / Math.max(e, 0.15); l.x *= k; l.y = y * k - ry + 0.02; p.copy(l.applyMatrix4(this.mat)); }
  private trails(f: Flyer, dt: number) {
    const F = G.fx, p = f.pos, water = U.uWater.value, wet = G.iceY == null && G.terrain.h(p.x, p.z) < water; if (f.v > f.d.cruise + 1.5) { this.hiT += dt * smooth(f.d.cruise, f.d.fast, f.v) * 44; while (this.hiT > 1) { this.hiT--; for (const t of f.b.tips) F.add({ x: t.x, y: t.y, z: t.z, vx: f.vel.x * 0.12, vy: f.vel.y * 0.12, vz: f.vel.z * 0.12, size: 0.2, life: 0.4, kind: 8, hex: '#ffffff', a: 0.42, drag: 0.5, wind: 0 }); } }
    if (wet && p.y < water + 5) { this.puff += dt * f.v; if (this.puff > 1.5) { this.puff = 0; const k = 1 - (p.y - water) / 5; G.r.water.ripple(p.x, p.z, 0.4 * k); if (p.y < water + 3) { emit('skim', p); for (const s of [1, -1]) F.add({ x: p.x + Math.cos(f.yaw) * s * 1.6, y: water + 0.05, z: p.z - Math.sin(f.yaw) * s * 1.6, vx: f.vel.x * 0.3 + Math.cos(f.yaw) * s * 1.4, vy: 1.7 * k + F.rand(), vz: f.vel.z * 0.3 - Math.sin(f.yaw) * s * 1.4, g: 7, size: 0.07 + 0.07 * F.rand(), life: 0.6, kind: 3, hex: '#ffffff', a: 0.8, drag: 0.5 }); } } }
  }
  /** Whoever sees to the dust, and to those who are in the way. */ private get crew() { return this.far ? G.both.steed.feet : G.mounts; }
  /** Whatever it is that this one does. */
  private wonder(f: Flyer, g: Giant, dt: number) { const q = f.d.gust, t0 = this.blow, t = (this.blow += dt); g.feat(t, (k) => t0 < k && t >= k, dt, this.crew); if (t >= q.dur) { this.blow = -1; this.rest = q.rest; f.b.goal.show = 0; } }
  /** One great clap of the wings: whoever is in front, or underneath, goes for a tumble. */
  private gale(f: Flyer, dt: number) {
    const d = f.d, q = d.gust, t0 = this.blow, t = (this.blow += dt), g = f.b.goal, F = G.fx, fx = Math.sin(f.yaw), fz = Math.cos(f.yaw); g.jaw = t < 0.7 ? 1 : 0; if (f.mode === 'perch') { g.show = t < 0.75 ? 1 : 0; g.eff = t < 0.7 ? 1 : 0; (f.b as any).phase = t < q.at ? 0.25 : 0.25 + smooth(q.at, q.at + 0.22, t) * 0.5; } else g.eff = 1;
    if (t0 < q.at && t >= q.at) { const l = f.mode === 'perch' ? 3.4 : 5, x = f.pos.x + fx * l, z = f.pos.z + fz * l, y = groundAt(x, z, f.pos.y + 1).y, near = f.pos.y - y < 11, at = V(x, y, z); emit('gale', f.pos); this.crew.shake(0.35); if (near) { this.crew.ring(at, q.R, '#ffffff'); this.crew.ring(at, q.R * 0.6, '#fff2d0'); this.dust(at, 16, 6); this.crew.shock(at, q.R, { dmg: 2, push: 9, lift: 5.4, kind: 'heavy', stop: 0.06 }); } for (let i = 0; i < 26; i++) { const a = (F.rand() - 0.5) * 1.5, c = Math.cos(a), s = Math.sin(a), dx = fx * c + fz * s, dz = fz * c - fx * s, sp = 13 + F.rand() * 8; F.add({ x: f.pos.x + dx * 1.5, y: f.pos.y + 0.6 + F.rand() * 1.5, z: f.pos.z + dz * 1.5, vx: dx * sp, vy: (f.mode === 'perch' ? 0 : -5) + (F.rand() - 0.5) * 2, vz: dz * sp, size: 0.3, life: 0.42, kind: 8, hex: '#ffffff', a: 0.42, drag: 1.4, wind: 0 }); } if (f.mode === 'fly') f.vy += 4; }
    if (t >= q.dur) { this.blow = -1; this.rest = q.rest; g.show = 0; g.jaw = 0; }
  }
  private dust(p: V3, n: number, sp: number) { const y = groundAt(p.x, p.z, p.y + 1).y; if (G.iceY == null && y < U.uWater.value) { emit('splash', p.x, p.z, 1); return; } G.fx.burst(n, { x: p.x, y: y + 0.12, z: p.z, size: 0.2, grow: 0.9, life: 0.6, hex: ['#c9a878', '#ffffff', '#cbb98f', '#e6ecdf', '#d9c48f', '#e2bfa6'][G.era], a: 0.5, vy: 0.5, drag: 2.6 }, 1, sp); }
}
