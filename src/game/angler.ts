import * as THREE from 'three';
import type { Feeling, Human, Pose } from '../actors/human';
import { bodyOf } from '../actors/seafolk';
import { figure, makeFloat, Reel, THINGS, Twine, Whip } from '../actors/tackle';
import { emit, G, on } from '../core/g';
import { inp } from '../core/input';
import type { Tx } from '../core/i18n';
import { clamp, damp, dampAngle, ease, lerp, smooth, wrapPi } from '../core/math';
import { settings } from '../core/settings';
import { save, touch } from '../core/state';
import { Swarm } from '../render/swim';
import { U } from '../render/uniforms';
import { CATCHES, FISHING, type Catch } from '../text/fishing';
import { FOUND, SEA } from '../text/sea';
import { blocked, groundAt } from '../world/colliders';
import { CATCH, HOLE } from '../world/reef';
import { act } from './interact';
import { Tussle } from './tussle';

type V3 = THREE.Vector3; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), DOWN = V(0, -1, 0), W = V(), W2 = V(), D = V(), E = new THREE.Euler(), ONE = [1, 1, 1];
/** ready: rod out; wind, cast; wait: float on the water; strike, fight; land: out it comes; show; free: back it goes; lost; reel: in again for another go */
type St = 'off' | 'ready' | 'wind' | 'cast' | 'wait' | 'strike' | 'fight' | 'land' | 'show' | 'free' | 'lost' | 'reel';
/** Somewhere to throw to: a heading, and from where to where along it there is water enough. */
interface Reach { yaw: number; a: number; b: number; /** The first water along the way, however shallow. */ edge: number; ice?: [number, number] }
/** Whatever is taking an interest in the bait. */
interface Bait { c: Catch; s: number; L: number; cm: number; p: V3; v: V3; yaw: number; pitch: number; roll: number; bend: number; beat: number; side: number; fear: boolean; tint: readonly number[] }
export interface Haul { c: Catch; cm: number; first: boolean; record: boolean; clean: boolean; keep: boolean }
const NEED = 0.6, BITE = 0.95, HAND = V(0, 1.07, 0);

/** Merryn, an umbrella with a rod in it, and whoever is hungry. */
export class Angler {
  st: St = 'off'; t = 0; power = 0; tus: Tussle | null = null; got: Haul | null = null; /** What there is to say about the last try. */ msg: { t: Tx; line?: Tx; bad?: boolean; n: number } | null = null; bait: Bait | null = null; /** Seconds since it bit, or -1. */ bite = -1; hold = false; /** Where the rod points, in body space. */ el = 0.7; az = 0; float = V(); tip = V();
  private place: Reach | null = null; private at: Reach = { yaw: 0, a: 3, b: 6, edge: 1 }; private look = 0; private still = 0; private was = false; private nibs = 0; private clock = 0; private dip = 0; private near = 0; private from = V(); private to = V(); private T = 1; private flown = false; private load = 0; private pull = V(0, -1, 0); private out = 0; private crank = 0; private ticks = 0; private lateral = 0; private luck = [0, 0, 0, 0, 0, 0]; private fled = 0; private strained = 0; private ring = 0; private leapt = 0; private said = 0; private quits = 0;
  private whip = new Whip(); private twine = new Twine(); private bob = makeFloat(); private reel = new Reel(); private things: Record<string, THREE.Group> = {}; private swarms: Record<string, Swarm> = {}; private shown: Swarm | null = null; private thing: THREE.Group | null = null; private mark = V(0, 0, 0);
  private shot = { pos: V(), look: V(), fov: 48 }; private aim = { pos: V(), look: V(), fov: 48 }; private yawTo = 0; stance: [number, number, number][] = [[0.12, 0.1, 0.25], [-0.12, -0.1, -0.45]]; private q = Q(); private up = V(0, 1, 0); private fin = V(); private rest = 0;
  get on() { return this.st !== 'off'; }
  /** Which little picture the bar shows. */ get figure() { return this.bait ? figure(this.bait.c.body) : 'fish'; }
  /** What a face does meanwhile. */
  get mood(): Feeling { const s = this.st; return s === 'fight' ? (this.tus!.strain > 0.35 || this.tus!.slack > 0.5 ? 'wince' : 'firm') : s === 'strike' ? 'shout' : s === 'wind' || s === 'cast' ? 'firm' : s === 'wait' ? (this.bite >= 0 ? 'surprise' : 'curious') : s === 'show' ? (this.got!.c.body === 'thing' ? 'curious' : 'joy') : s === 'land' ? (this.t > 0.5 ? 'joy' : 'surprise') : s === 'lost' ? (this.t < 0.5 ? 'surprise' : 'sad') : s === 'free' ? 'happy' : 'calm'; }

  init() {
    for (const o of [this.whip.group, this.twine.group, this.bob]) { G.r.show(o, { shadow: 'dynamic', reflect: true }); o.visible = false; G.r.scene.add(o); } this.reel.group.visible = false; G.r.show(this.reel.group, { shadow: 'dynamic', reflect: true }); G.player.umb.group.add(this.reel.group);
    const P = () => G.player; act({ id: 'fish', era: null, rank: -0.9, r: 12, up: 14, label: (() => (this.place?.ice ? FISHING.ice : FISHING.start)) as unknown as Tx, at: (o) => { const q = this.place; return q ? (q.ice ? o.set(q.ice[0], this.level + 0.25, q.ice[1]) : o.set(P().pos.x + Math.sin(q.yaw) * (q.a + 0.6), this.level + 0.2, P().pos.z + Math.cos(q.yaw) * (q.a + 0.6))) : o.set(0, -99, 0); }, when: () => !!this.place && this.st === 'off' && this.still > 0.3 && this.free, run: () => this.begin() });
    act({ id: 'unfish', era: null, r: 20, up: 20, in: ['fish'], dock: 'corner', label: FISHING.stop, at: (o) => o.copy(P().pos).setY(P().pos.y + 1), when: () => (this.st === 'ready' || this.st === 'wait') && this.t > 0.2 && this.bite < 0, run: () => this.quit() });
    act({ id: 'keepfish', era: 2, r: 20, up: 20, in: ['fish'], dock: 'none', label: FISHING.keep, at: (o) => o.copy(P().pos).setY(P().pos.y + 1), when: () => this.st === 'show' && this.t > 0.5 && !!this.got?.keep, run: () => this.keep() });
    on('arrive', () => this.drop()); on('scuffle', (go: boolean) => { if (go && this.on) this.quit(); });
  }
  /** The reel goes with whichever umbrella is Merryn's. */
  clip(umb: { group: THREE.Group }) { umb.group.add(this.reel.group); }
  private get level() { return G.iceY ?? U.uWater.value; }
  /** Nothing else wants doing first. */
  private get free() { const P = G.player; return P.state === 'ground' && !P.hand.kind && !G.foes?.busy && !G.ride.on && !G.mounts.on && !G.flight.on && !G.talk.active && !G.scene.on; }
  private depth(x: number, z: number) { return U.uWater.value - G.terrain.h(x, z); }
  private wet(x: number, z: number) { return this.depth(x, z) > NEED && Math.hypot(x, z) < 116 && groundAt(x, z, U.uWater.value + 1.4, 0, 0.1).y < U.uWater.value - 0.3; }
  /** Water along one heading, if a cast could get there. */
  private reach(x: number, y: number, z: number, yaw: number): Reach | null {
    const s = Math.sin(yaw), c = Math.cos(yaw); let a = -1, b = -1, edge = -1;
    for (let d = 0.5; d < 11; d += 0.35) { const px = x + s * d, pz = z + c * d; if (edge < 0 && this.depth(px, pz) > 0.12 && groundAt(px, pz, y + 0.6, 0, 0.1).y < U.uWater.value) edge = d; if (a < 0 && blocked(px, Math.max(y, this.level) + 1.25, pz, 0.15)) return null; if (this.wet(px, pz)) { if (d < 1.9) continue; if (a < 0) a = d; b = d; } else if (a > 0) break; else if (d > 6) return null; }
    return a > 0 && b - a > 1 ? { yaw, a, b: Math.min(b - 0.3, a + 6), edge: Math.min(edge, a) } : null;
  }
  /** Looks for water in front of somebody who has stopped to look at it. */
  private seek(dt: number) {
    const P = G.player; this.still = P.state === 'ground' && P.speed < 0.2 ? this.still + dt : 0; if ((this.look -= dt) > 0) return; this.look = 0.22; this.place = null; if (this.still < 0.2 || !this.free) return; const { x, y, z } = P.pos;
    if (G.iceY != null) { for (const h of [HOLE, CATCH]) { const d = Math.hypot(h[0] - x, h[1] - z), yaw = Math.atan2(h[0] - x, h[1] - z); if (d < 2.7 && d > 0.75 && Math.abs(y - G.iceY) < 0.3 && Math.abs(wrapPi(yaw - P.yaw)) < 1.5) this.place = { yaw, a: d, b: d, edge: d, ice: h }; } return; }
    if (y > U.uWater.value + 5 || this.depth(x, z) > 0.45 && !P.col) return; for (const o of [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95]) { const r = this.reach(x, y, z, P.yaw + o); if (r) { this.place = r; return; } }
  }
  private go(s: St) { this.st = s; this.t = 0; emit('angling', s); }
  begin() {
    const P = G.player; if (!this.place) return; this.at = this.place; this.yawTo = this.at.yaw; P.vel.set(0, 0, 0); P.spd = 0; P.set('fish'); this.out = 0; this.el = 1.2; this.az = 0; this.load = 0; this.msg = null; this.got = null; this.quits = 0; this.was = true; this.up.set(0, 1, 0); this.tip.copy(P.pos).setY(P.pos.y + 2); this.float.copy(this.tip); this.go('ready'); this.view(9, true); G.cam.to(this.shot, 1.1); P.human.look = null;
  }
  /** Everything away again, and feet on the ground. */
  quit() { if (!this.on) return; const P = G.player; this.drop(); if (P.state === 'fish') P.set('ground'); if (G.mode === 'play') G.cam.to(null, 0.9); G.cam.yaw = P.yaw + Math.PI; }
  drop() { if (!this.on) return; this.st = 'off'; this.bait = null; this.tus = null; this.got = null; this.bite = -1; this.still = 0; this.place = null; this.hold = false; G.player.human.look = null; if (G.player.state !== 'fish' && G.cam.shot === this.shot) G.cam.to(null, 0.6); emit('angling', 'off'); }

  // ------------------------------------------------------------------------------------------------ who comes
  private choose(): Catch {
    const e = G.era, met: Record<string, { n: number }> = save.f.fish ?? {}, here = CATCHES.filter((c) => c.era === e), any = here.some((c) => met[c.id]); const list = here.filter((c) => (any ? true : c.body !== 'thing' && !c.giant)); let s = 0; const w = list.map((c) => (s += c.rare * (c.id === this.last ? 0.35 : 1) * (met[c.id] || c.giant ? 1 : 1.5))); const r = Math.random() * s; return list[w.findIndex((q) => r < q)] ?? list[0];
  }
  private last = '';
  private invite() {
    const c = this.next ? CATCHES.find((q) => q.id === this.next)! : this.choose(); this.next = ''; const s = lerp(...c.size, Math.random() ** 1.5), L = c.body === 'thing' ? 0.25 : bodyOf(c.body).L, a = this.at.yaw + (Math.random() < 0.5 ? 1 : -1) * lerp(0.7, 1.5, Math.random()), r = this.at.ice ? 1.6 : lerp(2.6, 3.8, Math.random()), t = c.tint ? new THREE.Color(c.tint) : null;
    this.bait = { c, s, L, cm: Math.round(L * s * c.cm), p: V(this.float.x + Math.sin(a) * r, this.level - 1.1, this.float.z + Math.cos(a) * r), v: V(), yaw: a + Math.PI, pitch: 0, roll: 0, bend: 0, beat: 0, side: Math.sin(a - this.at.yaw) > 0 ? 1 : -1, fear: false, tint: t ? [t.r, t.g, t.b] : ONE };
    this.last = c.id; this.nibs = c.body === 'thing' ? 0 : c.giant ? 1 : Math.floor(Math.random() * 3.4); this.clock = lerp(1.7, 3.6, Math.random()) * (c.body === 'thing' ? 1.3 : 1); this.near = 0; this.bite = -1; this.fled = 0; this.model();
  }
  /** For tests: who is to bite next. */ next = '';
  private model() {
    const b = this.bait!; if (this.shown) this.shown.group.visible = false; if (this.thing) this.thing.visible = false; this.shown = this.thing = null;
    if (b.c.body === 'thing') { const g = (this.things[b.c.id] ??= (() => { const o = THINGS[b.c.id](); G.r.show(o, { shadow: 'dynamic', reflect: true }); G.r.scene.add(o); return o; })()); this.thing = g; g.visible = false; g.scale.setScalar(1.35); }
    else { const w = (this.swarms[b.c.body] ??= (() => { const o = new Swarm(bodyOf(b.c.body), 1, { value: 1 }); G.r.scene.add(o.group); return o; })()); this.shown = w; }
  }

  // ------------------------------------------------------------------------------------------------ what happens
  update(dt: number) {
    const P = G.player; if (!this.on) { if (G.mode === 'play') this.seek(dt); return; } if (P.state !== 'fish') { this.drop(); return; } if (G.mode !== 'play') { this.was = true; this.hold = false; return; }
    const down = !P.frozen && !!(inp.held.jump || inp.held.attack), press = (down && !this.was) || inp.hit('jump') || (inp.hit('attack') && !this.was); this.was = down; this.hold = down; this.t += dt; const t = this.t;
    // the stick: a little to either side, or enough of this
    if ((this.st === 'ready' || this.st === 'wind') && !this.at.ice && Math.abs(inp.x) > 0.25) { const y = this.at.yaw - inp.x * dt * 0.95, r = this.reach(P.pos.x, P.pos.y, P.pos.z, y); if (r) { this.at = r; this.yawTo = y; } }
    if ((this.st === 'ready' || (this.st === 'wait' && this.bite < 0)) && inp.y < -0.7 && t > 0.4) { if ((this.quits += dt) > 0.45) { this.quit(); return; } } else this.quits = 0; if (inp.take('guard') && (this.st === 'ready' || this.st === 'wait')) { this.quit(); return; }
    this.out = damp(this.out, this.st === 'show' || this.st === 'free' || (this.st === 'land' && t > 0.75) ? 0 : 1, this.st === 'ready' ? 7 : 11, dt); if (this.st === 'show' || this.st === 'free') { if (this.out < 0.02) this.out = 0; } this.fled -= dt; this.said -= dt;
    switch (this.st) {
      case 'ready': this.power = 0; if (press && t > 0.25) this.go('wind'); break;
      case 'wind': this.power = clamp(t / 0.95); if (!down && t > 0.12) { this.throwIt(); } break;
      case 'cast': { if (!this.flown && t > 0.15) { this.flown = true; this.from.copy(this.tip); emit('cast', this.power, P.pos); } if (this.flown) { const k = clamp((t - 0.15) / this.T); this.float.lerpVectors(this.from, this.to, k); this.float.y += Math.sin(k * Math.PI) * lerp(0.7, 1.9, this.power) * (this.at.ice ? 0.35 : 1); if (k >= 1) { this.float.copy(this.to); emit('float', this.to.x, this.to.z); this.ripple(this.to.x, this.to.z, 0.7); if (!this.at.ice) G.wet?.spray(this.to.x, this.to.z, 7, 1.1, 0.05, 0.45); this.invite(); this.go('wait'); } } break; }
      case 'wait': this.waiting(dt, press); break;
      case 'strike': if (t > 0.42) { const c = this.bait!.c; this.tus = new Tussle(c, 1 - 0.13 * Math.min(4, this.luck[G.era]) - ((save.f.fish ?? {}).total ? 0 : 0.18)); this.lateral = 0; this.leapt = 0; this.go('fight'); } break;
      case 'fight': this.fight(dt); break;
      case 'land': if (t > 1.2) { this.show(); } break;
      case 'show': if (press && t > 0.55) { this.yawTo = this.at.yaw; this.go('free'); } break;
      case 'free': if (t > 1.95) { this.bait = null; this.again(); } break;
      case 'lost': if (t > 1.5) this.again(); break;
      case 'reel': { const k = ease(clamp(t / 0.6)); this.float.lerpVectors(this.from, this.tip, k); this.float.y += Math.sin(k * Math.PI) * 0.35; if (t > 0.62) this.again(); break; }
    }
    P.yaw = dampAngle(P.yaw, this.st === 'land' ? (t > 0.42 ? this.facing : this.at.yaw) : this.st === 'show' ? this.facing : this.yawTo - this.lateral * 0.16, this.st === 'land' || this.st === 'show' ? 8 : 7, dt);
  }
  /** Where the camera is, seen from here, near enough. */
  private get facing() { const P = G.player.pos; return Math.atan2(this.aim.pos.x - P.x, this.aim.pos.z - P.z) + 0.26; }
  private again() { this.msg = null; this.got = null; this.tus = null; this.bite = -1; this.yawTo = this.at.yaw; this.was = true; if (this.shown) this.shown.group.visible = false; if (this.thing) this.thing.visible = false; this.bait = null; this.go('ready'); }
  private throwIt() { const a = this.at, P = G.player.pos, d = a.ice ? a.a : lerp(a.a + 0.35, a.b, ease(this.power)); this.to.set(P.x + Math.sin(a.yaw) * d, this.level, P.z + Math.cos(a.yaw) * d); if (a.ice) this.to.set(a.ice[0], this.level + 0.012, a.ice[1]); this.T = 0.42 + d * 0.045; this.flown = false; this.go('cast'); }
  private ripple(x: number, z: number, k: number) { if (!this.at.ice) G.r.water.ripple(x, z, k); }
  private haulIn(m?: Tx, bad = true, line?: Tx) { this.from.copy(this.float); if (m) this.tell(m, bad, line); this.go('reel'); }
  private tell(t: Tx, bad = true, line?: Tx) { this.msg = { t, bad, line, n: (this.msg?.n ?? 0) + 1 }; emit('anglersays', t); }

  private waiting(dt: number, press: boolean) {
    const b = this.bait!, w = this.level, thing = b.c.body === 'thing'; this.clock -= dt; this.dip = damp(this.dip, this.bite >= 0 ? 1 : 0, this.bite >= 0 ? 16 : 7, dt); const f = this.float; f.y = w + Math.sin(G.time * 2.1) * 0.012 + Math.sin(G.time * 3.4 + 1) * 0.007 - this.dip * (this.at.ice ? 0.1 : 0.17);
    if (this.fled > 0) { b.fear = true; this.swim(dt, W.set(f.x + Math.sin(this.at.yaw + b.side) * 9, w - 1.6, f.z + Math.cos(this.at.yaw + b.side) * 9), 5.2); return; }
    if (this.bite >= 0) { // now, or never
      this.bite += dt; this.near = 0; W.set(f.x, w - 0.34 - 0.2 * Math.sin(this.bite * 9), f.z); W.x += Math.sin(this.at.yaw + b.side) * 0.35 * this.bite; W.z += Math.cos(this.at.yaw + b.side) * 0.35 * this.bite; this.swim(dt, W, 2.4); if ((this.ring -= dt) < 0) { this.ring = 0.16; this.ripple(f.x, f.z, 0.5); }
      if (press) { this.strikeNow(); return; } if (this.bite > BITE + (this.luck[G.era] ? 0.25 : 0) + (inp.device === 'touch' ? 0.12 : 0)) { this.bite = -1; this.fled = 0.9; this.luck[G.era] += 0.5; emit('slipped', f); G.after(0.45, () => { if (this.st === 'wait') this.haulIn(FISHING.late); }); } return;
    }
    if (press && this.t > 0.2) { if (this.near > 0 && !thing) { this.fled = 0.9; emit('slipped', f); G.after(0.3, () => { if (this.st === 'wait') this.haulIn(FISHING.early); }); } else this.haulIn(); return; }
    this.near -= dt; const a = G.time * 0.9 + b.beat * 0.02, r = this.clock > 1.4 ? 1.5 : 0.62; W.set(f.x + Math.sin(a * b.side) * r, w - lerp(0.42, 0.75, clamp(this.clock / 2)), f.z + Math.cos(a * b.side) * r); if (this.clock < 0.34) W.set(f.x, w - 0.2, f.z); this.swim(dt, W, this.clock < 0.34 ? 2.6 : b.p.distanceTo(W) > 1.4 ? 1.7 : 0.85);
    if (this.clock > 0) return; if (this.nibs > 0) { this.nibs--; this.near = 0.75; this.dip = 0.42; this.clock = lerp(0.75, 1.7, Math.random()); emit('nibble', f); this.ripple(f.x, f.z, 0.35); inp.buzz(0.25, 60); } else { this.bite = 0; this.ring = 0; emit('bite', f, b.c.giant); this.ripple(f.x, f.z, 0.9); if (!this.at.ice) G.wet?.spray(f.x, f.z, 9, 1.5, 0.06, 0.6); inp.buzz(0.8, 160); G.player.human.feel('surprise', 0.7); }
  }
  /** One stroke of the tail towards a place. */
  private swim(dt: number, to: V3, v: number) {
    const b = this.bait!; if (b.c.body === 'thing') return; D.subVectors(to, b.p); const l = D.length() || 1e-3, sp = Math.min(v, l * 3.2); D.multiplyScalar(sp / l); b.v.lerp(D, 1 - Math.exp(-4.5 * dt)); b.p.addScaledVector(b.v, dt); const bed = G.terrain.h(b.p.x, b.p.z) + 0.16, h = Math.hypot(b.v.x, b.v.z); b.p.y = Math.max(b.p.y, bed); if (h > 0.12) { const y = Math.atan2(b.v.x, b.v.z), o = wrapPi(y - b.yaw); b.yaw = dampAngle(b.yaw, y, 6, dt); b.bend = damp(b.bend, clamp(-o * 0.6, -0.7, 0.7) / Math.max(1, b.L * b.s), 6, dt); } b.pitch = damp(b.pitch, clamp(-b.v.y / Math.max(0.6, h), -0.7, 0.7), 5, dt); b.roll = damp(b.roll, 0, 5, dt); b.beat += dt * (3.5 + b.v.length() * 5);
  }
  private strikeNow() { const f = this.float; this.go('strike'); this.dip = 0; emit('struck', f); if (!settings.reduceMotion) { G.brolly.freeze(0.11, 0.2); G.cam.kick(1.5); } inp.buzz(1, 200); this.ripple(f.x, f.z, 1.1); if (!this.at.ice) { G.wet?.spray(f.x, f.z, 16, 2.6, 0.1, 0.9); G.fx.burst(7, { x: f.x, y: f.y + 0.15, z: f.z, kind: 5, size: 0.13, life: 0.34, hex: '#fff2b0', a: 1 }, 0.35, 1.5); } }

  private fight(dt: number) {
    const u = this.tus!, b = this.bait!, w = this.level, a = this.at, P = G.player.pos, r = u.step(dt, this.hold), D0 = Math.hypot(this.to.x - P.x, this.to.z - P.z), d = lerp(D0 + 1.2, Math.min(D0, Math.max(a.a * 0.75, 2.2)), smooth(0, 1, u.won)); this.lateral = damp(this.lateral, u.side, 1.6, dt);
    const sd = this.lateral * (a.ice ? 0.5 : 1.5) - (a.ice ? 0 : 0.95 * u.won), s = Math.sin(a.yaw), c = Math.cos(a.yaw), x = P.x + s * d + c * sd, z = P.z + c * d - s * sd, deep = Math.min(1.25, Math.max(0.45, this.depth(x, z) - 0.2)); let y = w - lerp(deep, 0.03, smooth(0, 0.95, clamp(u.y)));
    if (u.leaping > 0) { const k = 1 - u.leaping / 0.7, up = Math.sin(k * Math.PI); y = w + up * lerp(0.75, 1.15, clamp(b.L * b.s)) - 0.15 * (1 - up); if (this.leapt === 0) { this.leapt = 1; emit('splash', x, z, 0.35); emit('leapt', b.p); } } else if (this.leapt) { this.leapt = 0; emit('splash', x, z, 0.45); }
    if (a.ice) { W.set(a.ice[0] + (x - a.ice[0]) * 0.9, w - 0.35 - (1 - u.y) * 1.3, a.ice[1] + (z - a.ice[1]) * 0.9); } else W.set(x, y, z);
    const k = 1 - Math.exp(-(u.leaping > 0 ? 16 : 5) * dt); D.copy(b.p); b.p.lerp(W, k); if (dt > 0) b.v.subVectors(b.p, D).divideScalar(dt); const h = Math.hypot(b.v.x, b.v.z), away = a.yaw + this.lateral * 0.7 + Math.sin(u.t * 2.3) * 0.5; b.yaw = dampAngle(b.yaw, h > 0.7 ? Math.atan2(b.v.x, b.v.z) : away, 5, dt); b.pitch = damp(b.pitch, u.leaping > 0 ? clamp(-b.v.y * 0.3, -1.1, 1.1) : clamp(-b.v.y * 0.35, -0.6, 0.6) + (this.hold ? -0.22 : 0.12), 9, dt); b.roll = damp(b.roll, u.leaping > 0 ? b.side * 0.9 : this.lateral * 0.35, 7, dt); b.bend = Math.sin(u.t * 7) * 0.35 / Math.max(1, b.L * b.s); b.beat += dt * (12 + 10 * Math.abs(u.push));
    this.crank += this.hold ? dt * lerp(13, 9, u.strain) : dt * -2.2 * clamp(u.push + 0.4); if (this.hold && Math.floor(this.crank / 0.9) !== this.ticks) { this.ticks = Math.floor(this.crank / 0.9); emit('reeling', u.strain); } if (!this.hold && u.push * u.v > 0.02 && Math.random() < dt * 6) emit('lineout', u.push);
    if ((this.ring -= dt) < 0) { this.ring = lerp(0.3, 0.1, clamp(Math.abs(u.v) * 1.6)); if (u.leaping <= 0) { const q = this.enters(W2); this.ripple(q.x, q.z, 0.28 + 0.3 * u.y); if (u.y > 0.8 && !a.ice) G.wet?.spray(b.p.x, b.p.z, 5, 1.3, 0.16, 0.7); } } if (u.strain > 0.25 && (this.strained -= dt) < 0) { this.strained = 0.42; emit('strain', u.strain); inp.buzz(0.4 + 0.5 * u.strain, 90); }
    if (!r) return; if (r === 'won') { this.haul(); return; } this.luck[G.era]++; const m = b.c.giant ? b.c.name : r === 'snap' ? FISHING.snap : FISHING.slip; this.tell(m, true, b.c.giant ? b.c.line : undefined); emit(r === 'snap' ? 'snapped' : 'slipped', this.tip); this.tus = null; this.float.copy(this.enters(W2)); this.from.copy(this.float); if (r === 'snap') { G.cam.kick(1.2); inp.buzz(1, 160); } this.go('lost');
  }
  /** Where the line goes into the water. */
  private enters(o: V3) { const w = this.level, a = this.tip, b = this.bait?.p ?? this.float, k = clamp((a.y - w) / Math.max(0.01, a.y - b.y)); return this.at.ice ? o.set(this.at.ice[0], w, this.at.ice[1]) : o.lerpVectors(a, b, k); }
  private haul() { const b = this.bait!; this.luck[G.era] = 0; this.tus = null; emit('hauled', b.p, b.c.body === 'thing'); emit('splash', this.enters(W2).x, W2.z, this.at.ice ? 0.12 : 0.55); this.from.copy(b.p); if (this.at.ice) this.from.set(this.at.ice[0], this.level, this.at.ice[1]); inp.buzz(0.8, 220); G.cam.kick(0.8); this.go('land'); }
  /** Works out what it is, and whether that is news. */
  private show() {
    const b = this.bait!, all: any = (save.f.fish ??= {}), was = all[b.c.id] as { n: number; cm: number } | undefined, thing = b.c.body === 'thing', kept = save.f.kept ?? {}; this.got = { c: b.c, cm: b.cm, first: !was, record: !!was && b.cm > was.cm && !thing, clean: this.clean && !thing, keep: G.era === 2 && !thing && !(kept[b.c.id] >= b.s) };
    all[b.c.id] = { n: (was?.n ?? 0) + 1, cm: Math.max(was?.cm ?? 0, b.cm) }; all.total = (all.total ?? 0) + 1; const s = SEA.find((q) => q.id === b.c.id), met: string[] = (save.f.sea ??= []); if (s && !met.includes(s.id)) { met.push(s.id); emit('sighted', s.id, met.length); G.hud.tally('fish', FOUND(s.name, met.length)); } touch(); emit('caught', b.c, this.got); this.go('show');
  }
  private get clean() { return this.neat; } private neat = false;
  private keep() { const b = this.bait!, kept: Record<string, number> = (save.f.kept ??= {}); kept[b.c.id] = b.s; touch(); emit('kept', b.c.id); G.hud.say(FISHING.kept, { now: true }); this.yawTo = this.at.yaw; this.again(); }

  // ------------------------------------------------------------------------------------------------ the picture
  /** What the body does; called while the player's pose is being worked out. Returns how briskly. */
  pose(P: Pose, h: Human, dt: number): number {
    const st = this.st, t = this.t, c = G.time, u = this.tus, hd = (this.rest = damp(this.rest, this.hold && st === 'fight' ? 1 : 0, 9, dt)); let k = 12; const S = this.stance, foot = (lx: number, lz: number, la: number, rx: number, rz: number, ra: number) => { S[0][0] = lx; S[0][1] = lz; S[0][2] = la; S[1][0] = -rx; S[1][1] = rz; S[1][2] = -ra; };
    let el = 0.72, az = -0.05, rate = 7, reel = 1; P.hr.set(-0.15, -0.30, 0.27); P.er.set(-0.8, -0.5, -0.5); P.el.set(0.8, -0.5, -0.4); P.gr = 1; foot(0.12, 0.1, 0.25, 0.12, -0.1, 0.45); P.spine = 0.03 + Math.sin(c * 1.7) * 0.01; h.look = this.on ? this.gaze(this.fin) : null;
    if (st === 'wind') { const q = ease(clamp(t / 0.32)), p = this.power; el = lerp(0.72, 1.95 + 0.55 * p, q); az = 0.34 * q; rate = 16; P.hr.set(lerp(-0.15, -0.25, q), lerp(-0.30, 0.06 + 0.05 * p, q), lerp(0.27, 0.02, q)); P.twist = -0.5 * q; P.pitch = -0.07 * q; P.spine = -0.08 * q; P.yaw = -0.14 * q; P.hl.set(lerp(0.2, 0.16, q), lerp(-0.3, 0.02, q), lerp(0.2, 0.40, q)); P.headY = 0.4 * q; P.x = -0.05 * q; reel = 0; foot(0.13, 0.22, 0.1, 0.13, -0.2, 0.75); P.y = -0.03 * q; k = 14; P.roll = Math.sin(c * 31) * 0.004 * p; }
    else if (st === 'cast') { const q = smooth(0, 0.17, t), r = smooth(0.24, 0.8, t); el = lerp(lerp(2.4, 0.22, q), 0.62, r); az = lerp(0.34, 0, q); rate = 60; P.hr.set(lerp(-0.25, -0.08, q), lerp(lerp(0.08, -0.02, q), -0.26, r), lerp(lerp(0.02, 0.5, q), 0.32, r)); P.twist = lerp(lerp(-0.5, 0.42, q), 0, r); P.pitch = lerp(lerp(-0.07, 0.24, q), 0, r); P.spine = lerp(lerp(-0.08, 0.2, q), 0.03, r); P.headP = lerp(-0.2 * q, 0, r); P.yaw = lerp(lerp(-0.14, 0.12, q), 0, r); P.hl.set(lerp(0.16, 0.30, q), lerp(0.02, -0.34, q), lerp(0.4, -0.16, q)); reel = r > 0.6 ? 1 : 0; foot(0.13, 0.22, 0.1, 0.13, -0.2, 0.75); k = t < 0.3 ? 40 : 11; }
    else if (st === 'wait') { const n = this.near > 0 || this.bite >= 0 ? 1 : 0; el = 0.58 + 0.025 * Math.sin(c * 1.1) - 0.12 * this.dip; az = 0.03 * Math.sin(c * 0.7); if (n) { P.spine = 0.12; P.pitch = 0.06; P.headP = 0.02; P.y = -0.04; foot(0.14, 0.24, 0.1, 0.14, -0.16, 0.6); } else { reel = this.t > 0.9 && this.t < 60 ? 0 : 1; P.hl.set(0.235, -0.40, 0.045); P.el.set(1, 0.05, -0.45); P.x = 0.035; P.bend = -0.05; P.roll = -0.02; P.headR = 0.05 + 0.03 * Math.sin(c * 0.6); foot(0.1, 0.12, 0.5, 0.11, -0.06, 0.3); } k = 9; }
    else if (st === 'strike') { const q = smooth(0, 0.14, t); el = lerp(0.5, 1.5, q); rate = 45; P.hr.set(-0.16, lerp(-0.28, 0.02, q), lerp(0.3, 0.2, q)); P.pitch = -0.2 * q; P.spine = -0.12 * q; P.headP = 0.16 * q; P.y = -0.07; P.twist = -0.14 * q; P.z = -0.05 * q; foot(0.16, 0.30, 0.1, 0.17, -0.26, 0.75); k = 34; }
    else if (st === 'fight' && u) {
      const s = u.strain, j = Math.sin(c * 43) * 0.006 * (0.4 + 2 * s) + Math.sin(c * 11.3) * 0.004; el = 0.74 + 0.42 * hd - 0.10 * u.push + 0.1 * s; az = this.lateral * -0.34; rate = 11; P.hr.set(-0.14 + this.lateral * 0.03, lerp(-0.26, -0.11, hd) + j, lerp(0.38, 0.23, hd)); P.pitch = lerp(0.05, -0.2, hd) - 0.05 * s; P.spine = lerp(0.1, -0.1, hd); P.headP = lerp(0, 0.16, hd); P.y = -0.09 - 0.05 * hd; P.z = lerp(0.05, -0.08, hd); P.twist = -0.1 * hd + this.lateral * -0.2; P.x = this.lateral * -0.05 + j; P.roll = this.lateral * 0.06; foot(0.17, 0.33, 0.1, 0.18, -0.28, 0.8); k = 13;
    } else if (st === 'lost') { const q = Math.exp(-t * 2.6), v = smooth(0.35, 0.9, t); el = lerp(1.15, 0.62, v); rate = 20; P.pitch = -0.3 * q; P.spine = lerp(-0.2 * q, 0.22, v); P.headP = 0.26 * v; P.y = -0.07 * q - 0.02; P.z = -0.12 * q; P.hl.set(0.33, lerp(-0.05, -0.42, v), lerp(0.28, 0.06, v)); reel = 0; P.hr.set(-0.2, lerp(-0.1, -0.36, v), lerp(0.24, 0.26, v)); foot(0.15, 0.02, 0.3, 0.17, -0.34, 0.7); k = 17; }
    else if (st === 'reel') { el = 0.62 + 0.5 * Math.sin(clamp(t / 0.6) * Math.PI); rate = 16; this.crank += dt * 16; k = 14; }
    else if (st === 'land') { const q = smooth(0, 0.22, t); el = lerp(1.1, 1.75, q); rate = 24; reel = 0; P.hr.set(-0.2, lerp(-0.1, 0.24, q), lerp(0.24, 0.14, q)); P.pitch = -0.16 * q * (1 - smooth(0.5, 0.9, t)); P.spine = -0.1 * q; P.headP = -0.24 * q * (1 - smooth(0.7, 1.05, t)); P.y = -0.05 + 0.06 * q; P.hl.set(0.26, lerp(-0.2, 0.2, q), 0.3); foot(0.14, 0.12, 0.3, 0.14, -0.12, 0.5); k = 18; if (t > 0.62) this.hold2(P, smooth(0.62, 1, t)); }
    else if (st === 'show') { reel = 0; this.hold2(P, 1); foot(0.12, 0.06, 0.32, 0.12, -0.05, 0.42); k = 11; const b = 0.5 + 0.5 * Math.sin(c * 2.2); P.y = 0.008 * b; P.headR = 0.07 + 0.02 * Math.sin(c * 1.3); }
    else if (st === 'free') { const q = smooth(0.12, 0.55, t) * (1 - smooth(1.35, 1.9, t)), o = smooth(0.78, 0.95, t); P.y = -0.43 * q; P.pitch = 0.3 * q; P.spine = 0.26 * q; P.headP = 0.22 * q; foot(0.14, 0.22 * q, 0.1, 0.13, -0.32 * q, 0.2); P.tr = 0.9 * q; const wide = lerp(0.12, 0.2, o); P.hl.set(wide, lerp(-0.2, -0.42, q), 0.38 + 0.08 * o); P.hr.set(-wide, lerp(-0.2, -0.42, q), 0.38 + 0.08 * o); P.gl = P.gr = lerp(0.5, 0.05, o); reel = 0; k = 12; }
    if (reel) { const g = this.reel.grip; g.updateWorldMatrix(true, false); this.inChest(h, W.setFromMatrixPosition(g.matrixWorld)); if (W.length() < 0.75) P.hl.copy(W); P.gl = 0.92; }
    this.reel.turn(this.crank - this.spun); this.spun = this.crank; this.el = damp(this.el, el, rate, dt); this.az = damp(this.az, az, rate, dt); return k;
  }
  private spun = 0;
  /** How a catch is held up for inspection: by the lip beside one's face, or along both arms. */
  private hold2(P: Pose, k: number) {
    const b = this.bait!; if (!b) return; if (b.c.hang) { P.hr.lerp(W.set(-0.40, 0.10 + 0.012 * Math.sin(G.time * 2.2), 0.24), k); P.er.set(-0.75, -1, -0.1); P.hl.lerp(W.set(0.235, -0.40, 0.045), k); P.el.set(1, 0.05, -0.45); P.x = lerp(P.x, 0.03, k); P.bend = -0.05 * k; P.twist = -0.16 * k; P.spine = -0.04; P.headY = -0.10 * k; }
    else { const j = b.c.body === 'lamp' || b.c.body === 'rust', w = j ? 0.15 : clamp(b.L * b.s * 0.24, 0.17, 0.27), y = j ? -0.26 : -0.29; P.hr.lerp(W.set(-w, y, 0.33), k); P.hl.lerp(W.set(w, y + 0.03, 0.33), k); P.er.set(-0.8, -0.9, -0.2); P.el.set(0.8, -0.9, -0.2); P.gl = lerp(P.gl, 0.3, k); P.gr = lerp(P.gr, 0.3, k); P.spine = -0.07; P.pitch = -0.03; }
  }
  /** From the world into the frame the hands are given in. */
  private inChest(h: Human, v: V3) { return v.applyMatrix4(this.inv.copy(h.root.matrixWorld).invert()).sub(h.back.position).applyQuaternion(this.q.copy(h.back.quaternion).invert()).setY(v.y - 0.13); }
  private inv = new THREE.Matrix4();
  private gaze(o: V3) { const st = this.st; return st === 'show' ? o.copy(G.r.camera.position) : (st === 'fight' || st === 'land' || st === 'free' || st === 'strike') && this.bait ? o.copy(this.bait.p) : st === 'ready' || st === 'wind' ? o.set(G.player.pos.x + Math.sin(this.at.yaw) * 5, this.level + 0.4, G.player.pos.z + Math.cos(this.at.yaw) * 5) : o.copy(this.float); }
  /** The umbrella while there is a rod in it. */
  get mode(): 'rod' | 'back' { return this.st === 'show' || this.st === 'free' || (this.st === 'land' && this.t > 0.8) ? 'back' : 'rod'; }

  /** Rod, line, float and fish, once everybody is standing where they are going to stand. */
  after(dt: number) {
    const on = this.on, st = this.st, t = this.t; if (!on) { if (this.twine.group.visible || this.bob.visible) { for (const o of [this.whip.group, this.twine.group, this.bob]) o.visible = false; this.reel.group.visible = false; if (this.shown) this.shown.group.visible = false; if (this.thing) this.thing.visible = false; this.out = 0; } return; }
    const u = G.player.umb.group as THREE.Group, b = this.bait, h: Human = G.player.human, w = this.level, k = u.scale.x; D.set(0, 1, 0).applyQuaternion(u.quaternion); W.copy(HAND).multiplyScalar(k).applyQuaternion(u.quaternion).add(u.position); this.reel.group.visible = this.out > 0.12; const water = st === 'fight' || st === 'strike', far = this.float.distanceTo(W);
    // what the rod has to put up with
    let load = 0.1; const T0 = water && b ? b.p : this.float; this.pull.subVectors(T0, W); if (this.pull.lengthSq() < 0.01) this.pull.copy(DOWN); this.pull.normalize(); if (st === 'fight' && this.tus) load = 0.42 + 0.34 * this.rest + 0.2 * this.tus.strain + 0.05 * Math.sin(this.tus.t * 9); else if (st === 'strike') load = 0.7 * smooth(0, 0.12, t); else if (st === 'cast') load = t < 0.17 ? -0.0 : 0.05; else if (st === 'land') load = 0.5 * (1 - smooth(0.25, 0.6, t)); else if (st === 'wait') load = 0.12 + 0.35 * this.dip; else if (st === 'ready' || st === 'wind') { load = 0.13; this.pull.copy(DOWN); }
    if (st === 'cast' && t < 0.3) { load = 0.75 * Math.sin(clamp(t / 0.3) * Math.PI); this.pull.set(-Math.sin(this.at.yaw), 0.35, -Math.cos(this.at.yaw)).normalize(); } this.load = damp(this.load, load, st === 'lost' ? 30 : 18, dt); const sway = st === 'lost' ? Math.sin(t * 34) * Math.exp(-t * 4) : st === 'ready' ? 0.02 * Math.sin(G.time * 2) : 0; this.whip.out = this.out; this.whip.update(W, D, this.pull, this.load, sway); this.tip.copy(this.whip.tip);
    // the float
    const hang = st === 'ready' || st === 'wind' || (st === 'cast' && !this.flown); if (hang) { const l = 0.42 + 0.1 * Math.sin(G.time * 1.3); this.to2.copy(this.tip).setY(this.tip.y - l); this.float.lerp(this.to2, 1 - Math.exp(-(st === 'cast' ? 9 : 15) * dt)); if (this.float.distanceTo(this.tip) > l * 1.2) this.float.sub(this.tip).setLength(l * 1.2).add(this.tip); } if (st === 'lost') { this.float.lerpVectors(this.from, this.tip, ease(clamp((t - 0.05) / 0.5))); this.float.y += Math.sin(clamp((t - 0.05) / 0.5) * Math.PI) * 0.9; }
    if (st === 'fight' || st === 'strike') this.float.copy(this.enters(W2)); const bobs = this.out > 0.35 && st !== 'land' && st !== 'show' && st !== 'free' && !(st === 'fight'); this.bob.visible = bobs; const size = clamp(G.r.camera.position.distanceTo(this.float) * 0.16, 0.9, 1.7); this.bob.scale.setScalar(size); this.bob.position.copy(this.float); this.up.lerp(hang || st === 'reel' || st === 'lost' || st === 'cast' ? W2.subVectors(this.tip, this.float).normalize() : W2.set(Math.sin(G.time * 1.7) * 0.1 + 0.25 * this.dip * (b?.side ?? 1), 1, Math.cos(G.time * 1.3) * 0.1).normalize(), 1 - Math.exp(-12 * dt)).normalize(); this.bob.quaternion.setFromUnitVectors(W2.set(0, 1, 0), this.up);
    // the fish
    if (b) this.beast(b, h, w, dt); const end = (st === 'fight' || st === 'strike' || st === 'land') && b ? this.mouth(W2, b) : W2.copy(this.float).addScaledVector(this.up, 0.19 * size); if (st === 'strike') end.lerp(this.float, 0.3); const l = this.tip.distanceTo(end), sag = hang ? 0 : st === 'wait' ? Math.min(0.9, l * 0.16) * (1 - 0.8 * this.dip) : st === 'cast' ? 0.25 + l * 0.05 : st === 'reel' || st === 'lost' ? 0.2 : st === 'fight' ? 0.10 * (1 - this.rest) : 0.02; this.twine.group.visible = this.out > 0.3 && st !== 'show' && st !== 'free' && !(st === 'land' && t > 0.8); if (this.twine.group.visible) this.twine.update(this.tip, end, sag, st === 'fight' ? 0.25 + this.rest * 0.5 + (this.tus?.strain ?? 0) : 0, st === 'fight' || st === 'land' || st === 'strike' ? -99 : this.at.ice ? w + 0.01 : w + 0.008);
    if (st === 'wind' && this.power > 0.02 && !this.at.ice) { const a = this.at, d = lerp(a.a + 0.35, a.b, ease(this.power)), P = G.player.pos; this.mark.set(P.x + Math.sin(a.yaw) * d, w + 0.03, P.z + Math.cos(a.yaw) * d); if ((this.ring -= dt) < 0) { this.ring = 0.07; G.fx.add({ x: this.mark.x, y: this.mark.y, z: this.mark.z, kind: 7, size: 0.42, grow: 0.9, life: 0.4, hex: '#ffe9a0', a: 0.75 }); } }
    if (st === 'show') G.player.human.look = this.gaze(this.fin); this.view(dt); void far;
  }
  private to2 = V();
  /** Where the hook sits. */
  private mouth(o: V3, b: Bait) { if (b.c.body === 'thing') return o.copy(b.p); const l = b.L * b.s * 0.47, cp = Math.cos(b.pitch); return o.set(b.p.x + Math.sin(b.yaw) * cp * l, b.p.y - Math.sin(b.pitch) * l, b.p.z + Math.cos(b.yaw) * cp * l); }
  /** Where the hands would have it. */
  private held(o: V3, h: Human, b: Bait) {
    const l = b.L * b.s, R = h.handR.position, Lh = h.handL.position, M = h.root.matrixWorld; if (b.c.hang) { o.copy(R).applyMatrix4(M); if (b.c.body !== 'thing') { o.y -= l * 0.47 - 0.02; W.set(Math.sin(h.yaw), 0, Math.cos(h.yaw)); o.addScaledVector(W, 0.05); } else o.y -= 0.14; return o; } const jelly = b.c.body === 'lamp' || b.c.body === 'rust'; o.copy(R).add(Lh).multiplyScalar(0.5).applyMatrix4(M); o.y += jelly ? 0.03 : 0.075; W.set(Math.sin(h.yaw), 0, Math.cos(h.yaw)); return o.addScaledVector(W, jelly ? 0.1 : 0.05);
  }
  private beast(b: Bait, h: Human, w: number, dt: number) {
    const st = this.st, t = this.t, thing = b.c.body === 'thing', hy = h.yaw, side = b.c.hang; let amp = 1, tail = b.bend;
    if (st === 'fight') this.neat = this.tus?.clean ?? this.neat;
    if (st === 'strike') { this.swim(dt, W.set(this.float.x + Math.sin(this.at.yaw) * 1.2, w - 0.6, this.float.z + Math.cos(this.at.yaw) * 1.2), 3); }
    else if (st === 'land') { // out of the water, over her head and into her hands
      const k = clamp((t - 0.02) / 0.86), e = k * k * (3 - 2 * k) * 0.35 + k * 0.65, to = this.held(this.to2, h, b), top = Math.max(1.5, to.y - w + 0.9); b.p.lerpVectors(this.from, to, e); b.p.y += Math.sin(k * Math.PI) * top * 0.62; const v = Math.cos(k * Math.PI); b.pitch = lerp(-1.25 * clamp(v + 0.2, -0.6, 1), side ? -Math.PI / 2 : 0, smooth(0.62, 1, k)); b.yaw = dampAngle(b.yaw, hy - Math.PI / 2, smooth(0.35, 0.9, k) * 16, dt); b.roll = (1 - k) * Math.sin(k * 9) * 1.1; tail = (Math.sin(t * 26) * 0.75) / Math.max(1, b.L * b.s); b.beat += dt * 30; amp = 1.8;
      if (k < 0.97 && (this.ring -= dt) < 0) { this.ring = 0.022; const F = G.fx, r = Math.random; F.add({ x: b.p.x + (r() - 0.5) * 0.3, y: b.p.y - 0.05, z: b.p.z + (r() - 0.5) * 0.3, vx: (r() - 0.5) * 0.9, vy: 0.4 * r(), vz: (r() - 0.5) * 0.9, g: 9.6, size: 0.014 + 0.022 * r(), life: 0.75, kind: r() < 0.4 ? 12 : 3, hex: '#dff6ff', a: 0.9, wind: 0 }); if (r() < 0.35) F.add({ x: b.p.x + (r() - 0.5) * 0.5, y: b.p.y + (r() - 0.5) * 0.4, z: b.p.z + (r() - 0.5) * 0.5, kind: 5, size: 0.07 + 0.08 * r(), life: 0.32, hex: '#fff2b0', a: 1 }); } if (k >= 1) this.held(b.p, h, b);
    } else if (st === 'show') { this.held(b.p, h, b); b.roll = 0; b.pitch = side ? -Math.PI / 2 : 0.03 * Math.sin(G.time * 2); b.yaw = hy - Math.PI / 2 + (side ? 0.14 * Math.sin(G.time * 1.1) : 0.12); const q = Math.exp(-t * 0.55), fl = Math.max(0, Math.sin(G.time * 2.1 + Math.sin(G.time * 0.7) * 2)) ** 3; tail = (Math.sin(G.time * 19) * (0.55 * q + 0.24 * fl)) / Math.max(1, b.L * b.s); b.beat += dt * lerp(5, 22, q * 0.7 + fl * 0.3); amp = 0.5 + q + fl; }
    else if (st === 'free') { const a = this.at, P = G.player.pos, d = a.ice ? a.a : Math.max(1.15, a.edge + 0.35); this.mark.set(a.ice ? a.ice[0] : P.x + Math.sin(a.yaw) * d, w, a.ice ? a.ice[1] : P.z + Math.cos(a.yaw) * d); if (t < 0.8) { const o = this.held(this.to2, h, { ...b, c: { ...b.c, hang: false } }); b.p.lerp(o, 1 - Math.exp(-16 * dt)); if (thing) b.p.y = Math.max(b.p.y, o.y); this.from.copy(b.p); b.pitch = damp(b.pitch, 0, 12, dt); b.roll = damp(b.roll, 0, 9, dt); b.yaw = dampAngle(b.yaw, a.yaw - (t > 0.5 ? 0 : Math.PI / 2), 9, dt); b.beat += dt * 12; this.leapt = 0; }
      else if (t < 1.22) { const k = (t - 0.8) / 0.42; b.p.lerpVectors(this.from, this.mark, k); b.p.y += Math.sin(k * Math.PI) * (0.25 + 0.16 * d); b.pitch = damp(b.pitch, lerp(-0.4, 1.1, k), 14, dt); b.yaw = dampAngle(b.yaw, a.yaw, 12, dt); b.beat += dt * 24; tail = (Math.sin(t * 30) * 0.5) / Math.max(1, b.L * b.s); } else { if (!this.leapt) { this.leapt = 1; b.v.set(Math.sin(a.yaw) * 2.4, -1.2, Math.cos(a.yaw) * 2.4); emit(a.ice ? 'plop' : 'splash', ...(a.ice ? [this.mark, 0.6] : [this.mark.x, this.mark.z, clamp(0.12 + 0.3 * b.L * b.s, 0.15, 0.5)])); emit('letgo', b.c.id, thing); } if (thing) { b.p.addScaledVector(W.set(0, -1, 0), dt); b.p.y -= dt * 0.4; } else this.swim(dt, W.set(this.mark.x + Math.sin(a.yaw + 0.4 * b.side) * 7, w - 1.7, this.mark.z + Math.cos(a.yaw + 0.4 * b.side) * 7), 4.6); } }
    if (thing) { const g = this.thing!, wet = st === 'fight' || st === 'strike'; g.visible = st === 'land' || st === 'show' || st === 'free' || wet; g.position.copy(b.p); if (st === 'show') g.position.y += 0.16; g.rotation.set(st === 'show' ? 0.1 * Math.sin(G.time * 2) : Math.sin(t * 9) * 0.5, st === 'show' ? hy + 0.5 * Math.sin(G.time * 0.9) : t * 5, st === 'show' ? 0.08 * Math.cos(G.time * 1.7) : 0); return; }
    const s = this.shown; if (!s) return; const hidden = st === 'lost' || st === 'reel' || (this.at.ice && b.p.y < w && st !== 'free' && st !== 'land'); s.begin(); if (st === 'lost' && b.c.giant ? t < 1.4 : !hidden || st === 'reel') { if (st === 'lost' || st === 'reel') this.swim(dt, W.set(this.float.x + Math.sin(this.at.yaw) * 14, w - 2.4, this.float.z + Math.cos(this.at.yaw) * 14), 5); s.add(false, b.p.x, b.p.y, b.p.z, b.s, b.yaw, b.pitch, b.roll, tail, b.beat, amp, b.tint); } s.end();
  }
  /** The camera stands behind one shoulder; when there is something to look at, it walks round. */
  private view(dt: number, now = false) {
    const P = G.player.pos, a = this.at, s = Math.sin(a.yaw), c = Math.cos(a.yaw), st = this.st, A = this.aim, set = (o: V3, back: number, right: number, up: number) => o.set(P.x - s * back - c * right, P.y + up, P.z - c * back + s * right), drop = clamp((P.y - this.level) * 0.35, 0, 1.2); let rate = 3.2; const near = innerHeight < 480 ? 0.94 : 1;
    if (st === 'show' || (st === 'land' && this.t > 0.34)) { const big = this.bait && !this.bait.c.hang ? clamp(this.bait.L * this.bait.s - 0.6, 0, 1.4) * 0.5 : 0; set(A.pos, (2.12 + big) * near, 0.78, 1.42); set(A.look, 0, 0.44 + 0.22 * big, 1.25); A.fov = 43; rate = 4.4; } else if (st === 'free') { set(A.pos, 0.55, -2.35, 1.12 - drop * 0.2); set(A.look, -0.95, 0.1, 0.42 - drop * 0.5); A.fov = 46; rate = 4; } else if (st === 'fight' || st === 'strike') { const u = this.tus, q = u ? u.strain + u.slack : 0; set(A.pos, 2.75, 1.12, 1.72 + drop * 0.5); set(A.look, -3.3, 0.55 - this.lateral * 0.35, 0.72 - drop); A.fov = 47 - 2.5 * clamp(q); rate = st === 'strike' ? 7 : 3; }
    else { const d = this.st === 'wait' ? clamp(Math.hypot(this.float.x - P.x, this.float.z - P.z), 3, 7) : 4.6; set(A.pos, 3.1, 1.22, 2.05 + drop * 0.4); set(A.look, -d, 0.62, 0.5 - drop); A.fov = 50; if (this.bite >= 0) { A.fov = 42; rate = 8; } }
    // no walls and no bushes between the two
    const e = W.set(P.x, P.y + 1.45, P.z), v = W2.subVectors(A.pos, e), l = v.length(); v.divideScalar(l || 1); let m = l; for (let d = 0.5; d < l + 0.1; d += 0.2) if (blocked(e.x + v.x * d, e.y + v.y * d, e.z + v.z * d, 0.18)) { m = Math.max(0.9, d - 0.3); break; } if (m < l) A.pos.copy(e).addScaledVector(v, m); A.pos.y = Math.max(A.pos.y, G.terrain.h(A.pos.x, A.pos.z) + 0.4);
    const k = now ? 1 : 1 - Math.exp(-rate * dt), S = this.shot; S.pos.lerp(A.pos, k); S.look.lerp(A.look, k); S.fov += (A.fov - S.fov) * k; E.set(0, 0, 0);
  }
}
