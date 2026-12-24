import * as THREE from 'three';
import type { Beast } from '../actors/beast';
import { emit, G } from '../core/g';
import { tx } from '../core/i18n';
import { damp, dampAngle, lerp, smooth, wrapPi } from '../core/math';
import { U } from '../render/uniforms';
import { groundAt, pushOut } from '../world/colliders';
import { AT, type XZ } from '../world/layout';
import { HIGH } from '../world/props';
import { PARTY } from '../text/party';
import { act, after } from './interact';
import type { Going } from './mounts';
import { Route, Trail } from './route';

type V3 = THREE.Vector3; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type St = 'free' | 'come' | 'bow' | 'ride' | 'climb' | 'edge' | 'top' | 'down';
/** Somewhere high that a long neck is fond of: where she stands, which way she faces, and where whoever is on her head gets off. Without a ledge she simply puts her head down. */
interface Lookout { id: 'nest' | 'rock' | 'hill' | 'home'; x: number; z: number; yaw: number; ledge?: V3 }
/** Where the biggest of them stands to put a passenger on the nest, and which way she faces. */
const [PX, PZ] = AT.pinnacle; export const STAND = { x: 61.6, z: PZ + 11.9, yaw: 0 }; STAND.yaw = Math.atan2(PX - STAND.x, PZ - STAND.z);
/** Where her front feet go when she stands up against the rock. */
export const paws = (): [V3, V3] => { const y0 = G.terrain.h(PX, PZ), c = Math.cos(STAND.yaw), s = Math.sin(STAND.yaw), hand = (sd: number) => V(PX - s * 3.9 + c * sd * 1.5, y0 + 13.2 + sd * 0.5, PZ - c * 3.9 - s * sd * 1.5); return [hand(1), hand(-1)]; };
/**
 * Long necks: solid, unhurried, and willing to take somebody along on the crown of their heads. Nobody steers. Each has a high
 * place she likes best, and that is where one is put down. The largest can be called over with ferns, and reaches the nest.
 */
export class Ride {
  st: St = 'free'; t = 0; /** Whoever is, or was last, on duty. */ b: Beast; where: Lookout | null = null; private o0: any = null; private from = { x: 0, z: 0 }; private homes = new Map<Beast, { x: number; z: number; yaw: number }>();
  /** One press is enough: she bends down and the passenger steps up without being asked twice. */ private auto = false; private led = false; /** Seconds she keeps her head down for a second passenger. */ private waits = 0; private heard = 0; private way: Route | null = null; private wide = 0; private trail: Trail | null = null; private stuck = 0; private was: boolean[] = [];
  /** Those on their way back. */ private homing = new Map<Beast, { way: Route; trail: Trail | null; t: number }>();
  get on() { return this.st === 'ride' || this.st === 'climb' || this.st === 'edge' || this.st === 'top' || (this.st === 'down' && G.player.state === 'ride'); }
  init() {
    const ferns = V(47.5, G.terrain.h(47.5, 4.5), 4.5), P = () => G.player; let near: Beast | null = null; this.b = G.cast.matriarch; for (const b of G.cast.longs as Beast[]) this.homes.set(b, { x: b.pos.x, z: b.pos.z, yaw: b.yaw }); const mum = G.cast.matriarch as Beast;
    act({ id: 'ferns', era: 0, at: (o) => o.copy(ferns).setY(ferns.y + 0.7), r: 2.4, label: tx('Pick some ferns', 'Petik pakis'), when: () => P().hand.kind !== 'fern' && this.st === 'free', run: () => P().act('kneel', 1.3, () => { P().carry('fern'); emit('pick', 'fern'); }, 0.6) });
    act({ id: 'call', era: 0, at: (o) => mum.q.headAt(o).setY(P().pos.y + 1.9), r: 30, up: 40, label: tx('Hold up the ferns', 'Acungkan pakisnya'), rank: -8, when: () => P().hand.kind === 'fern' && this.st === 'free' && !mum.shown, run: () => { P().act('wave', 1.2); this.call(); } });
    act({ id: 'mount', era: 0, at: (o) => this.b.q.crown.getWorldPosition(o), r: 3.4, rank: 2, label: tx('Climb on', 'Naik'), when: () => this.st === 'bow' && !this.auto && this.t > 1.6, run: () => this.mount() });
    // the short way: walk up to any of them and ask
    const legs = (o: V3) => { let q = 1e9; near = null; for (const b of G.cast.longs as Beast[]) if (!b.shown) for (const f of b.q.feet) { const l = Math.hypot(f.p.x - P().pos.x, f.p.z - P().pos.z) - 0.46 * b.s; if (l < q) { q = l; near = b; o.set(f.p.x, P().pos.y + 1.7, f.p.z); } } return o; };
    act({ id: 'up-long', era: 0, at: legs, r: 5, rank: -0.5, label: tx('Ride the long neck', 'Naiki si leher panjang'), when: () => this.st === 'free' && !G.mounts.on && !G.foes?.busy && P().hand.kind !== 'fern' && P().col?.tag !== 'longneck', run: () => { if (near) this.ask(near); } });
    act({ id: 'up-back', era: 0, at: (o) => o.copy(P().pos).setY(P().pos.y + 1.3), r: 4, rank: 1, label: tx('Up to her head', 'Naik ke kepalanya'), when: () => this.st === 'free' && P().col?.tag === 'longneck', run: () => { legs(V()); if (near) { this.take(near); this.auto = true; this.mount(1.25, 1.7); } } });
    act({ id: 'getoff', era: 0, at: (o) => o.copy(P().pos).setY(P().pos.y + 1.2), r: 9, up: 9, in: ['ride'], label: tx('Ask to be put down', 'Minta diturunkan'), when: () => this.st === 'ride' && this.t > 2.4, run: () => this.go('down') });
    act({ id: 'stepoff', era: 0, at: (o) => o.set(PX, G.terrain.h(PX, PZ) + 26, PZ), r: 12, up: 20, rank: 3, in: ['ride'], label: tx('Step off on to the rock', 'Melangkah ke puncak batu'), when: () => this.st === 'top' && this.t > 1.2, run: () => this.onNest() });
  }
  private go(s: St) { this.st = s; this.t = 0; }
  // ------------------------------------------------------------------------------------------------ whose turn it is, and where to
  private take(b: Beast) {
    this.homing.delete(b); this.b = b; G.cast.busy.add(b); this.o0 = b.o; b.o = { ...b.o, walk: 2.5, turn: 0.55, r: 1.35 }; b.halt(); b.face = null; b.q.look = null; b.q.reach = null; this.auto = this.led = false; this.trail = null; this.stuck = 0; this.where = this.pick(b); this.wide = 0; this.search(); emit('animal', 'longneck', b.pos, b.s);
  }
  /** Her favourite place; or home, when she is standing in it. */
  private pick(b: Beast): Lookout {
    const i = (G.cast.longs as Beast[]).indexOf(b), h = this.homes.get(b)!, home: Lookout = { id: 'home', ...h }; let L: Lookout;
    if (i === 0) L = { id: 'nest', ...STAND }; else if (i === 1) { const y = G.terrain.h(HIGH.x, HIGH.z) + HIGH.top, ledge = V(HIGH.x + 1.1, y, HIGH.z + 1.35), a = 0.38, D = 10.9 * b.s; L = { id: 'rock', x: ledge.x + Math.sin(a) * D, z: ledge.z + Math.cos(a) * D, yaw: a + Math.PI, ledge }; } else L = { id: 'hill', x: AT.mill[0] - 5, z: AT.mill[1] + 1.2, yaw: Math.PI / 2 };
    return Math.hypot(b.pos.x - L.x, b.pos.z - L.z) < 14 ? home : L;
  }
  private search() { const b = this.b, L = this.where!, r = [4.4, 3, 2, 1.3][this.wide]; this.way = new Route([b.pos.x, b.pos.z], [L.x, L.z], (x, z) => b.free(x, z, r)); }
  /** She has noticed the ferns. */
  call() { this.take(G.cast.matriarch); this.go('come'); }
  /** What the friend has to know. */
  get word(): Going | null { const b = this.b; return this.st === 'free' ? null : { q: b.q, pos: b.pos, yaw: b.yaw, vel: V(Math.sin(b.yaw) * b.v, 0, Math.cos(b.yaw) * b.v), v: b.v, stage: this.on ? 1 : 0, air: false, blow: -1 }; }
  /** Lets go of whoever is being ridden, because somebody else was first. */
  giveWay() { const p = G.player; if (this.st === 'free') return; if (p.state === 'ride') p.stand(p.pos.x, p.pos.z, groundAt(p.pos.x, p.pos.z, p.pos.y).y); this.release(); }
  /** Left somewhere by the friend: she knows the way. */
  home(b: Beast) { const h = this.homes.get(b); if (!h || (this.b === b && this.st !== 'free')) return; b.home = { x: h.x, z: h.z }; b.set('idle', 6); b.halt(); b.face = null; b.pose('stand'); if (Math.hypot(b.pos.x - h.x, b.pos.z - h.z) > 9) this.homing.set(b, { way: new Route([b.pos.x, b.pos.z], [h.x, h.z], (x, z) => b.free(x, z, 2.2)), trail: null, t: 0 }); }
  /** Asked politely, from close by. */
  ask(b: Beast) { this.take(b); this.auto = true; b.o.turn = 0.95; G.player.frozen = true; this.go('bow'); }
  private release() {
    const b = this.b, p = G.player, h = this.homes.get(b)!; if (this.o0) b.o = this.o0; this.o0 = null; b.q.goal.rear = 0; b.q.hands = null; b.q.reach = null; b.home = { x: h.x, z: h.z }; b.set('idle', 6); b.halt(); b.face = null; b.pose('stand'); this.see(false); G.cast.busy.delete(b); if (this.auto && this.st === 'bow') { p.frozen = false; p.goal = null; }
    if (Math.hypot(b.pos.x - h.x, b.pos.z - h.z) > 9) this.homing.set(b, { way: new Route([b.pos.x, b.pos.z], [h.x, h.z], (x, z) => b.free(x, z, 2.2)), trail: null, t: 0 }); this.auto = false; this.where = null; this.way = null; this.go('free');
  }
  /** Whether the camera minds her. */
  private see(through: boolean) { const c = this.b.cols; if (through) { if (!this.was.length) this.was = c.map((q) => !!q.noCam); for (const q of c) q.noCam = true; } else if (this.was.length) { c.forEach((q, i) => (q.noCam = this.was[i])); this.was = []; } }
  private mount(sec = 0.75, up = 0.5) {
    const b = this.b, p = G.player; p.goal = null; p.frozen = false; p.carry(null); emit('animal', 'munch', b.pos, 1); p.sit({ obj: b.q.crown, pos: V(0, 0, 0), yaw: 0, h: 0.2, pose: 'ride', hop: [sec, up] }); b.q.look = null; this.see(true); const o = G.both?.other; this.waits = b.q.reach && o?.grounded && Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) < 9 ? 9 : 0; if (this.waits) G.hud.say(PARTY.room); else after(sec, () => { if (this.st === 'ride') { b.q.reach = null; b.pose('alert'); } }); b.o.walk = 3.1 + 0.4 * (1.5 - b.s); b.o.turn = 0.6; this.go('ride'); emit('ridden', true);
  }
  private onNest() { const y = G.terrain.h(PX, PZ) + 25.05; this.off(V(PX - 0.1, y, PZ + 0.55), false); }
  /** From her head to somewhere that keeps still. */
  private off(to: V3, hop = true) { const p = G.player, a = p.pos.clone(), yaw = Math.atan2(to.x - a.x, to.z - a.z); p.stand(a.x, a.z, a.y); p.yaw = yaw; p.vault(a, to, yaw, hop); emit('ridden', false); this.b.pose(this.second ? 'down' : 'stand'); this.waits = 0; this.go('down'); this.t = -1.6; if (this.where && this.where.id !== 'home') G.story?.think('lookout', { delay: 2.2 }); }
  reset() { if (this.st !== 'free') { this.auto = false; this.release(); } this.homing.clear(); for (const [b, h] of this.homes) { b.halt(); b.place(h.x, h.z, h.yaw); b.home = { x: h.x, z: h.z }; } }

  // ------------------------------------------------------------------------------------------------ every frame
  update(dt: number) {
    this.t += dt; const b = this.b, q = b.q, p = G.player, g = q.goal; if (G.era !== 0) { if (this.st !== 'free') { if (p.state === 'ride') p.stand(b.pos.x + 4, b.pos.z + 2, G.terrain.h(b.pos.x + 4, b.pos.z + 2)); this.release(); } return; }
    for (const [w, h] of this.homing) this.amble(w, h, dt);
    if (!G.mounts.on) p.camScale = damp(p.camScale, this.on ? 2.3 : this.st === 'bow' && this.auto ? 1.7 : 1, 2, dt); q.reachW = damp(q.reachW, q.reach ? 1 : 0, this.st === 'top' || this.st === 'climb' ? 1.6 : 2.4, dt); if (this.st === 'free') return;
    if (this.way && this.way.work(2) && !this.way.path && this.wide < 3) { this.wide++; this.search(); } const reachLen = b.d.neck.n * b.d.neck.seg * b.s;
    if (this.st === 'bow' && this.auto) { this.bend(dt); return; }
    if (this.st === 'come' || this.st === 'bow') {
      const d = b.dist(), want = reachLen * 0.78; if (p.hand.kind !== 'fern' && this.st === 'come') { this.release(); return; } q.look = q.reach ? null : V(p.pos.x, p.pos.y + 1.6, p.pos.z);
      if (d > want + 1.6) { b.pose('stand'); q.reach = null; if (!b.to || Math.hypot(b.to.x - p.pos.x, b.to.z - p.pos.z) > 1.5) b.go(p.pos.x, p.pos.z, d > 26, want); if (this.st === 'bow') this.go('come'); if (d > 60 || this.t > 50) this.release(); return; }
      b.halt(); b.face = b.bearing(); const off = Math.abs(wrapPi(b.bearing() - b.yaw)); if (off < 0.5 && this.st === 'come') this.go('bow');
      if (this.st === 'bow') { if (p.state === 'ground' && !q.reach) { this.towards(); emit('animal', 'huff', b.pos, 1); } else if (q.reach && Math.hypot(q.reach.x - p.pos.x, q.reach.z - p.pos.z) > 5) { q.reach = null; } if (this.t > 60) this.release(); }
      return;
    }
    if (this.on && p.state !== 'ride') { this.release(); return; }
    if (this.st === 'ride') { this.stroll(dt); return; }
    if (this.st === 'climb') { // the last few steps to the foot of the rock
      const d = Math.hypot(b.pos.x - STAND.x, b.pos.z - STAND.z); if (!b.to) b.face = STAND.yaw; const off = Math.abs(wrapPi(STAND.yaw - b.yaw)); if (d > 1.2 && !b.to) b.go(STAND.x, STAND.z, false, 0.6); if (this.t > 22 && d > 1.2) { b.pos.x = damp(b.pos.x, STAND.x, 1, dt); b.pos.z = damp(b.pos.z, STAND.z, 1, dt); }
      if (d < 1.3 && off < 0.12) { this.go('top'); emit('animal', 'longneck', b.pos, b.s); } return;
    }
    if (this.st === 'edge') { // her chin on the ledge, and time to say thank you
      const L = this.where!; b.halt(); b.face = L.yaw; const off = Math.abs(wrapPi(L.yaw - b.yaw)); if (!q.reach && (off < 0.16 || this.t > 4)) { q.reach = L.ledge!.clone().add(V(-Math.sin(L.yaw) * 0.5, 0.5, -Math.cos(L.yaw) * 0.5)); b.pose('down'); this.heard = this.t; emit('animal', 'huff', b.pos, 1); }
      if (q.reach && q.reachW > 0.96 && this.t - this.heard > 1.7) this.off(L.ledge!); return;
    }
    if (this.st === 'top') { const y0 = G.terrain.h(PX, PZ), k = smooth(0, 2.6, this.t); g.rear = lerp(0, 1.12, k); b.pos.x = damp(b.pos.x, STAND.x, 1.5, dt); b.pos.z = damp(b.pos.z, STAND.z, 1.5, dt); b.face = STAND.yaw; const c = Math.cos(STAND.yaw), s = Math.sin(STAND.yaw); q.hands = paws(); q.reach = V(PX - s * 2.9, y0 + 25.2, PZ - c * 2.9); if (this.t > 7 && q.reachW > 0.96) this.onNest(); return; }
    if (this.st === 'down') {
      if (p.state !== 'ride' && this.t < 0.9 && this.second) { /* the other one has to get down as well: she keeps quite still, but not for ever */ if ((this.waits += dt) < 5) this.t = Math.min(this.t, 0); return; }
      g.rear = damp(g.rear, 0, 1.4, dt); if (g.rear >= 0.05) { q.reach = null; return; } q.hands = null; if (p.state !== 'ride') { q.reach = null; if (this.t > 1) this.release(); return; }
      b.halt(); if (!q.reach || this.t < dt * 1.5) { const x = b.pos.x + Math.sin(b.yaw) * reachLen * 0.84, z = b.pos.z + Math.cos(b.yaw) * reachLen * 0.84; q.reach = V(x, Math.max(G.terrain.h(x, z), U.uWater.value) + 0.8, z); b.pose('down'); }
      if (this.t > 2.4 && q.reachW > 0.97) { const h = q.crown.getWorldPosition(V()); let best = V(h.x, groundAt(h.x, h.z, h.y).y, h.z), bs = 1e9; for (const a of [Math.PI / 2, -Math.PI / 2, 0.6, -0.6, 0]) { const x = h.x + Math.sin(b.yaw + a) * 1.7, z = h.z + Math.cos(b.yaw + a) * 1.7, t = { x, z }, y = groundAt(x, z, h.y).y; pushOut(t, 0.35, y + 0.1, y + 1.6, 0.4); const bad = Math.hypot(t.x - x, t.z - z) * 4 + (y < U.uWater.value - 0.4 ? 5 : 0) + Math.abs(a) * 0.01; if (bad < bs) { bs = bad; best = V(x, y, z); } } this.off(best); }
    }
  }
  /** The head comes down to a point just in front of whoever is asking. */
  private towards() { const b = this.b, p = G.player, dx = b.pos.x - p.pos.x, dz = b.pos.z - p.pos.z, l = Math.hypot(dx, dz) || 1, k = 1.9; this.from.x = p.pos.x + (dx / l) * k; this.from.z = p.pos.z + (dz / l) * k; b.q.reach = V(this.from.x, G.terrain.h(this.from.x, this.from.z) + 0.75, this.from.z); b.q.look = null; b.pose('down'); }
  private bend(dt: number) {
    const b = this.b, q = b.q, p = G.player, near = 5.9 * b.s + 1.2, d = b.dist(); b.halt();
    if (!this.led) { // out from between her feet, to where she can see who it is
      this.led = true; const a0 = b.bearing(); let to: XZ | null = null; for (const a of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.5, -2.5, 3.1]) { const x = b.pos.x + Math.sin(a0 + a) * near, z = b.pos.z + Math.cos(a0 + a) * near, y = G.terrain.h(x, z), t = { x, z }; if (y < U.uWater.value - 0.3) continue; pushOut(t, 0.4, y + 0.1, y + 1.6, 0.4, b.cols); if (Math.hypot(t.x - x, t.z - z) < 0.05 && Math.abs(y - b.pos.y) < 3.5) { to = [x, z]; break; } }
      if (to && Math.hypot(to[0] - p.pos.x, to[1] - p.pos.z) > 0.8) p.goTo(to[0], to[1], undefined, true, 0.5);
    }
    b.face = b.bearing(); const off = Math.abs(wrapPi(b.bearing() - b.yaw)); if (!q.reach) q.look = V(p.pos.x, p.pos.y + 1.6, p.pos.z); if (p.goal && this.t > 4) p.goal = null; if (!p.goal) p.yaw = dampAngle(p.yaw, b.bearing() + Math.PI, 7, dt);
    if (!q.reach && off < 0.95 && !p.goal) { this.towards(); this.heard = this.t; emit('animal', 'huff', b.pos, 1); } if (q.reach && q.reachW > 0.955 && this.t - this.heard > 1.35) this.mount(); else if (this.t > 12 || p.state !== 'ground' && p.state !== 'act' && !p.airborne) { void d; this.release(); }
  }
  /** Her pace, her way. */
  private stroll(dt: number) {
    const b = this.b, L = this.where!; if (this.waits > 0 && this.company(dt)) return; if (this.t < 1.3) return; b.pose('alert'); b.q.look = null; if (!this.way!.done) return; this.trail ??= new Trail(this.way!.path ?? [[b.pos.x, b.pos.z], [L.x, L.z]]); const d = Math.hypot(b.pos.x - L.x, b.pos.z - L.z);
    if (d < (L.id === 'nest' ? 5 : 1.6)) { b.halt(); if (L.id === 'nest') { b.go(STAND.x, STAND.z, false, 0.6, () => { b.face = STAND.yaw; }); this.go('climb'); } else this.go(L.ledge ? 'edge' : 'down'); return; }
    const [x, z] = this.trail.aim(b.pos.x, b.pos.z, 4.6 * b.s); if (!b.to) b.go(x, z, false, 0.3); else { b.to.x = x; b.to.z = z; } this.stuck = b.v < 0.5 ? this.stuck + dt : 0; if (this.stuck > 7) { this.stuck = 0; this.go('down'); }
  }
  /** The friend sits behind. */
  private get second() { const o = G.both?.other; return !!o && o.state === 'ride' && o.perch?.obj === this.b.q.crown; }
  /** Somebody else would like to come along, or is just climbing up. */
  private company(dt: number) {
    const o = G.both?.other, p = G.player, up = this.second; this.waits = up ? Math.min(this.waits, 1.1) - dt : o?.grounded && Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z) < 9 ? this.waits - dt : 0; if (this.waits > 0) return true;
    this.waits = 0; this.t = 0.8; this.b.q.reach = null; this.b.pose('alert'); return true;
  }
  private amble(b: Beast, h: { way: Route; trail: Trail | null; t: number }, dt: number) {
    h.t += dt; const to = this.homes.get(b)!; if (h.t < 5) return; if (!h.way.work(1)) return; h.trail ??= new Trail(h.way.path ?? [[b.pos.x, b.pos.z], [to.x, to.z]]); if (Math.hypot(b.pos.x - to.x, b.pos.z - to.z) < 5 || h.t > 260) { b.halt(); this.homing.delete(b); b.wait = 3; return; } const [x, z] = h.trail.aim(b.pos.x, b.pos.z, 4.6 * b.s); b.wait = 2; b.pose('stand'); if (!b.to) b.go(x, z, false, 0.3); else { b.to.x = x; b.to.z = z; }
  }
}
