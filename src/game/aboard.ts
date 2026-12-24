import * as THREE from 'three';
import type { Beast } from '../actors/beast';
import { emit, G } from '../core/g';
import { inp } from '../core/input';
import { tx } from '../core/i18n';
import { damp } from '../core/math';
import { visiting } from '../core/state';
import { page, Tape } from '../net/tape';
import { U } from '../render/uniforms';
import { groundAt, pushOut, type Col } from '../world/colliders';
import { HIGH } from './colossus';
import { Flight } from './flight';
import type { Friend } from './friend';
import type { Giant } from './giants';
import { act } from './interact';
import { hopOff, MOUNTS, Mounts, type Going, type MountDef } from './mounts';
import type { Seat } from './player';
import { paws } from './ride';

type V3 = THREE.Vector3; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), L = V(), LOOK = V(), REACH = V();
/** What somebody can be up on: feet, wings, the head of a long neck, or whatever the one who reads this is up on. */
const FEET = 1, WINGS = 2, NECK = 3, YOURS = 4, ALL: MountDef[] = [...MOUNTS, ...HIGH];
/** Everything that says how a body holds itself: room for so many numbers. */
const DIALS = 40;
const SAYS = { t: 1, pos: 3, yaw: 1, vel: 3, v: 1, seat: 3, turn: 1, look: 3, reach: 3, reachW: 1, dials: DIALS, /* and from here on as it is */ kind: 1, def: 1, which: 1, stage: 1, obj: 1, air: 1, blow: 1, looks: 1, reaches: 1 };
const I = {} as Record<keyof typeof SAYS, number>; let size = 0; for (const k in SAYS) { I[k as keyof typeof SAYS] = size; size += SAYS[k as keyof typeof SAYS]; } const mine = page(6, size);

interface Dial { get(): number; set(v: number): void }
const known = new WeakMap<object, Dial[]>();
/** The numbers of a body, always in the same order: the friend's animal is the same animal. */
function dials(q: any): Dial[] {
  let l = known.get(q); if (l) return l; l = []; const at = (o: () => any, k: string | number) => l!.push({ get: () => o()[k], set: (v) => { o()[k] = v; } });
  if (q.goal) for (const k of Object.keys(q.cur && 'np' in q.goal === 'np' in q.cur ? q.cur : q.goal).sort()) at(() => q.goal, k); else for (const k of ['low', 'guard', 'slam', 'tip', 'hop']) at(() => q, k); if (typeof q.rate === 'number') at(() => q, 'rate');
  for (const k of ['clawW', 'flat', 'follow', 'raise']) if (Array.isArray(q[k])) for (let i = 0; i < q[k].length; i++) at(() => q[k], i); if (q.claw) for (const i of [0, 1]) for (const k of ['x', 'y', 'z']) at(() => q.claw[i], k); known.set(q, l.slice(0, DIALS)); return known.get(q)!;
}

/** Where the friend sits, on this side: on what, where on it, and facing which way. */
export interface Perch { obj: THREE.Object3D; at: V3; turn: number; room: ((p: V3, gap: number) => void) | null }
/** Room for a second person: how much further back (and up) than the first, in the animal's own measure, and where the hands go. */
interface Pillion { y: number; z: number; x?: number; legs?: [number, number, number, number]; grip?: [number, number, number]; h?: number }
const BEHIND: Record<string, Pillion> = { trike: { y: 0.02, z: -0.62 }, mammoth: { y: -0.04, z: -0.62 }, horse: { y: 0.0, z: -0.40 }, elephant: { y: -0.02, z: -0.60 }, stag: { y: 0.0, z: -0.36 }, crab: { y: -0.02, z: -0.30 }, rex: { y: -0.05, z: -0.62 }, cat: { y: 0, z: -0.60 }, wyrm: { y: 0, z: -0.62 }, halcyon: { y: 0, z: -0.5 }, tide: { y: 0, z: -0.66 }, ptero: { y: 0, z: -0.42 }, empress: { y: 0, z: -0.6 }, longneck: { y: 0, z: -0.5 } };

/** The friend up on something: the animal is moved here as it moves over there, and the friend sits on it. And there is room for two. */
export class Aboard {
  /** Those who see to the dust, and to nobody's bruises. */ feet = new Mounts(true); private air = new Flight(true); private long: Beast | null = null; /** The giant the friend is on. */ giant: Giant | null = null;
  private tape = new Tape(size, { turns: [I.yaw, I.turn], hard: I.kind, same: [I.kind, I.def, I.which, I.obj] }); private key = 0; private kind = 0; private rest = 0; private go: Going = { q: null, pos: V(), yaw: 0, vel: V(), v: 0, stage: 0, air: false, blow: -1 }; private seat: Perch = { obj: null!, at: V(), turn: 0, room: null }; /** Somebody is in the front seat. */ private driven = false;
  /** One is up behind the friend. */ behind = false; private t = 0; private late = 0; private mySeat: Seat | null = null; private seen: [Col, boolean][] = [];
  constructor() {
    const P = () => G.player; act({ id: 'behind', era: null, r: 9, up: 6, rank: 0.6, in: ['ground', 'swim'], label: tx('Hop up behind', 'Ikut naik'), at: (o) => (this.key ? o.copy(this.kind === NECK ? this.long!.q.crown.getWorldPosition(L) : this.go.pos).setY(P().pos.y + 1.4) : o.set(0, -99, 0)), when: () => this.room(), run: () => this.join() });
    act({ id: 'off-behind', era: null, r: 9, up: 9, in: ['ride'], label: tx('Get down', 'Turun'), at: (o) => o.copy(P().pos).setY(P().pos.y + 1.15), when: () => this.behind && this.kind !== NECK && this.t > 1.2 && this.still, run: () => this.off() });
  }
  hears(v: DataView) { this.tape.put(v); }
  clear() { this.tape.clear(); this.release(); this.behind = false; this.rest = 0; }
  /** Whether it is the friend who is moving this giant. */ holds(g: Giant) { return this.giant === g; } /** Being flown about by somebody else. */ get winged() { return this.behind && this.kind === WINGS; } get aloft() { return this.winged && this.air.aloft; } get sky() { return this.winged ? this.air.sky : null; } /** Behind somebody, on something that walks. */ get afoot() { return this.behind && this.kind === FEET; }
  private get id() { return this.kind === FEET ? this.feet.def!.id : this.kind === WINGS ? this.air.def!.id : 'longneck'; }
  /** Standing about, with somebody up. */ private get still() { return this.driven && Math.abs(this.go.v) < 1.1 && (this.kind === FEET ? this.go.stage === 2 && !this.go.air : this.kind === WINGS ? this.go.stage === 0 : true); }

  // ------------------------------------------------------------------------------------------------ what to say
  /** One frame about whatever is under whoever is playing here; and, for a moment afterwards, that there is nothing any more. */
  tell(): Uint8Array | null {
    const P = G.player, M = G.mounts as Mounts, F = G.flight as Flight, R = G.ride, f = mine.f; let w: Going | null = null, kind = 0, def = 0, which = 0; if (M.busy) { w = M.word; kind = FEET; def = ALL.indexOf(M.def!); which = (M.def!.who() as unknown[]).indexOf(M.who); } else if (F.on) { w = F.word; kind = WINGS; which = F.list.indexOf(F.who!); } else if (R.st !== 'free') { w = R.word; kind = NECK; which = G.cast.longs.indexOf(R.b); } else if (this.behind) kind = YOURS;
    if (!kind && --this.rest < 0) return null; if (kind) this.rest = 10; f.fill(0); const v = (i: number, q: V3) => { f[i] = q.x; f[i + 1] = q.y; f[i + 2] = q.z; }, s = P.seat as Seat | null, q = w?.q; f[I.kind] = kind; f[I.def] = def; f[I.which] = which; f[I.obj] = -1; f[I.blow] = -1;
    if (w) { v(I.pos, w.pos); f[I.yaw] = w.yaw; v(I.vel, w.vel); f[I.v] = w.v; f[I.stage] = w.stage; f[I.air] = +w.air; f[I.blow] = w.blow; if (q.look) { v(I.look, q.look); f[I.looks] = 1; } if (q.reach) { v(I.reach, q.reach); f[I.reaches] = 1; } f[I.reachW] = q.reachW ?? 0; dials(q).forEach((d, i) => { f[I.dials + i] = d.get(); }); }
    if (kind && P.state === 'ride' && s?.obj) { f[I.obj] = q ? (s.obj === q.mouth ? 1 : s.obj === q.crown ? 2 : 0) : this.kind === NECK ? 2 : 0; if (P.t > (s.hop?.[0] ?? 0.55)) L.copy(s.pos); else s.obj.worldToLocal(L.copy(P.human.root.position)); v(I.seat, L); f[I.turn] = s.yaw; } return mine.stamp();
  }

  // ------------------------------------------------------------------------------------------------ and what to make of it
  /** Before anybody here moves. */
  update(dt: number, o: Friend) {
    const f = this.tape.read(), kind = f && this.tape.age < 1.5 && !G.travel.moving ? f[I.kind] : 0, key = kind && kind !== YOURS ? kind * 1e4 + f![I.def] * 100 + f![I.which] : 0; if (key !== this.key) { this.release(); if (key && this.take(kind, f![I.def], f![I.which])) { this.key = key; this.kind = kind; } }
    o.dread = 0; o.perch = null; this.driven = false; if (this.key) { this.move(dt, f!, o); this.driven = f![I.obj] >= 0; }
    if (kind && f![I.obj] >= 0) { const s = this.seat, obj = kind === YOURS ? this.own(s) : this.body(f![I.obj]); if (obj && (this.key || kind === YOURS)) { s.obj = obj; s.at.set(f![I.seat], f![I.seat + 1], f![I.seat + 2]); s.turn = f![I.turn]; if (kind !== YOURS) s.room = this.coat; o.perch = s; } } if (this.behind) this.along(dt, o);
  }
  private body(code: number): THREE.Object3D | null { return this.kind === FEET ? (code === 1 ? (this.feet.who as Beast).q.mouth : this.feet.saddle()) : this.kind === WINGS ? this.air.who!.b.saddle : this.long?.q.crown ?? null; }
  /** Behind one's own back. */
  private own(s: Perch): THREE.Object3D | null { const M = G.mounts as Mounts, F = G.flight as Flight, R = G.ride; if (M.who) { s.room = (p, gap) => M.outside(p, gap); return M.saddle(); } if (F.who) { s.room = (p, gap) => F.outside(p, gap); return F.who.b.saddle; } s.room = null; return R.st !== 'free' ? R.b.q.crown : null; }
  private get coat() { return this.kind === FEET ? (p: V3, gap: number) => this.feet.outside(p, gap) : this.kind === WINGS ? (p: V3, gap: number) => this.air.outside(p, gap) : null; }
  /** Two people had the same idea at the same moment. It is the host's valley. */
  private first(let_go: () => void) { if (!visiting()) return false; let_go(); return true; }
  private take(kind: number, def: number, which: number): boolean {
    if (kind === FEET) { const d = ALL[def], b = d?.era === G.era ? d.who()[which] : null; if (!b || (G.mounts.who === b && !this.first(() => G.mounts.reset()))) return false; this.feet.take(d, b); this.giant = d.giant ? this.feet.giant : null; return true; }
    if (kind === WINGS) { const w = (G.flight as Flight).list[which]; if (!w || w.d.era !== G.era || (w.giant && w.giant.st !== 'friend') || (G.flight.who === w && !this.first(() => G.flight.drop()))) return false; this.air.take(w); this.giant = w.giant ?? null; return true; }
    const b = G.era === 0 ? (G.cast.longs[which] as Beast) : null; if (!b || (G.ride.st !== 'free' && G.ride.b === b && !this.first(() => G.ride.giveWay()))) return false; this.long = b; b.shown = true; b.led = null; G.cast.busy.add(b); return true;
  }
  private release() {
    if (this.kind === FEET) this.feet.release(); else if (this.kind === WINGS) this.air.leave(); else if (this.kind === NECK && this.long) { const b = this.long, q = b.q; this.long = null; b.shown = false; G.cast.busy.delete(b); q.reach = null; q.hands = null; q.goal.rear = 0; q.look = null; if (!visiting()) G.ride.home(b); } if (!this.behind) this.kind = 0; this.key = 0; this.giant = null;
  }
  private move(dt: number, f: Float32Array, o: Friend) {
    const w = this.go, q = (w.q = this.kind === FEET ? ('c' in this.feet.who! ? this.feet.who.c : this.feet.who!.q) : this.kind === WINGS ? this.air.who!.b : this.long!.q), l = dials(q), hold = () => { for (let i = 0; i < l.length; i++) l[i].set(f[I.dials + i]); }, look = f[I.looks] ? LOOK.set(f[I.look], f[I.look + 1], f[I.look + 2]).clone() : null;
    w.pos.set(f[I.pos], f[I.pos + 1], f[I.pos + 2]); w.yaw = f[I.yaw]; w.vel.set(f[I.vel], f[I.vel + 1], f[I.vel + 2]); w.v = f[I.v]; w.stage = f[I.stage]; w.air = f[I.air] > 0.5; w.blow = f[I.blow]; G.both.mute = true; /* it has been heard over there already */
    if (this.kind === FEET) { this.feet.show(dt, w, hold, look, o); if (w.stage === 2) o.dread = this.feet.def!.big ? 8.5 : 6.5; } else if (this.kind === WINGS) { this.air.show(dt, w, hold, look); o.dread = 8; }
    else { const b = this.long!, h = b.q; b.pos.copy(w.pos); b.yaw = w.yaw; b.v = w.v; h.look = look; h.reach = f[I.reaches] ? REACH.set(f[I.reach], f[I.reach + 1], f[I.reach + 2]).clone() : null; h.reachW = f[I.reachW]; hold(); h.hands = h.goal.rear > 0.04 ? paws() : null; b.colliders(); h.update(dt, b.pos, w.vel.x, w.vel.z, b.yaw); h.root.updateMatrixWorld(); }
    G.both.mute = false;
  }

  // ------------------------------------------------------------------------------------------------ up behind
  /** Whether there is a place to hop up to, near enough, and standing still. */
  private room() {
    const P = G.player, w = this.go; if (!this.key || this.behind || !this.still || (P.state !== 'ground' && P.state !== 'swim') || G.mounts.on || G.ride.on || G.foes?.busy || Math.abs(w.pos.y - P.pos.y) > (this.giant ? 5 : 3)) return false; if (this.kind === NECK) { const c = this.long!.q.crown.getWorldPosition(L); return c.y - P.pos.y < 2.6 && Math.hypot(c.x - P.pos.x, c.z - P.pos.z) < 5.5; }
    return Math.hypot(w.pos.x - P.pos.x, w.pos.z - P.pos.z) < (this.kind === FEET ? this.feet.def!.reach : this.air.def!.reach) + 0.9;
  }
  private join() {
    const P = G.player, d = (this.kind === FEET ? this.feet.def : this.kind === WINGS ? this.air.def : null) as MountDef | null, b = BEHIND[this.id] ?? { y: 0, z: -0.5 }, crab = this.kind === FEET && 'c' in this.feet.who!; P.carry(null);
    this.mySeat = { obj: this.body(0)!, pos: V(b.x ?? 0, b.y, (d?.z ?? 0) + b.z), yaw: 0, h: b.h ?? d?.h ?? 0.2, pose: 'ride', legs: b.legs ?? (d ? [...d.legs] : [0.27, -0.45, 0.16, 0.9]), grip: b.grip ?? [0.13, -0.20, 0.36], hop: d?.giant ? [1.1, 2] : d?.hop ?? [0.75, 0.5], vel: this.go.vel, eye: d?.eye ?? 1.0, lean: 0, bob: 0, room: crab || this.kind === NECK ? undefined : this.coat ?? undefined }; P.frozen = false; P.sit(this.mySeat); this.behind = true; this.t = 0; this.late = 0; this.see(true); emit('mounting', this.id);
  }
  private get cols(): Col[] { return this.kind === FEET ? this.feet.who?.cols ?? [] : this.kind === WINGS ? this.air.who?.b.cols ?? [] : this.long?.cols ?? []; }
  /** Whether the camera minds the animal. */
  private see(through: boolean) { for (const [c, was] of this.seen) c.noCam = was; this.seen = through ? this.cols.map((c) => [c, !!c.noCam]) : []; for (const [c] of this.seen) c.noCam = true; }
  /** Wherever the friend is going. */
  private along(dt: number, o: Friend) {
    const P = G.player, s = this.mySeat!; this.t += dt; if (P.state !== 'ride' || P.seat !== s) { this.leave(); return; } if (G.travel.moving) { this.leave(); P.stand(P.pos.x, P.pos.z, groundAt(P.pos.x, P.pos.z, P.pos.y).y); return; }
    if (G.mode === 'play' && this.t > 0.9 && inp.take('jump')) { this.leap(); return; }
    if (!this.driven) { /* nobody in front: time to get down as well */ if ((this.late += dt) > (this.kind === NECK && !o.grounded ? 3 : 0.3)) this.off(o); return; } this.late = 0;
    const cam = this.kind === FEET ? this.feet.def!.cam : this.kind === WINGS ? this.air.def!.cam : 2.3; P.camScale = damp(P.camScale, cam, 1.8, dt); s.lean = damp(s.lean ?? 0, this.kind === WINGS && this.go.stage ? 0.45 : Math.min(0.4, Math.abs(this.go.v) * 0.03), 5, dt);
  }
  /** Not waiting for it to stop: from high up umbrella first, from anywhere else to one side. */
  private leap() {
    const P = G.player, v = this.go.vel; if (P.pos.y - Math.max(G.terrain.h(P.pos.x, P.pos.z), G.iceY == null ? U.uWater.value : -99) < 3.6 + (this.giant ? 2 : 0)) { this.off(); return; }
    this.leave(); P.stand(P.pos.x, P.pos.z, P.pos.y + 0.5); P.vel.set(v.x * 0.72, 4.6, v.z * 0.72); P.spd = Math.hypot(P.vel.x, P.vel.z); P.airborne = true; P.fallTop = P.pos.y; P.set('air'); P.openUmbrella(); P.vel.y = 4.2; emit('jump');
  }
  /** Whoever sat in front is not there any more. From high up it is the umbrella again; `home`: this one is on the way out as well. */
  left(home: boolean) { if (!this.behind) return; const P = G.player, y = groundAt(P.pos.x, P.pos.z, P.pos.y).y; if (!home && P.pos.y - y > 6) this.leap(); else { this.leave(); P.stand(P.pos.x, P.pos.z, y); } }
  private leave() { this.see(false); this.behind = false; this.mySeat = null; if (!this.key) this.kind = 0; }
  /** Down: beside the friend, if the friend got off somewhere particular, or else beside the animal. */
  private off(o: Friend | null = null) {
    const P = G.player, y0 = P.pos.y, w = this.go, long = this.kind === NECK; if (o?.here && o.grounded && Math.hypot(o.pos.x - P.pos.x, o.pos.z - P.pos.z) < 9 && Math.abs(o.pos.y - y0) < 5) for (const r of [1.0, 1.5]) for (let i = 0; i < 8; i++) {
      const a = o.yaw + Math.PI / 2 + i * 0.785, x = o.pos.x + Math.sin(a) * r, z = o.pos.z + Math.cos(a) * r, g = groundAt(x, z, o.pos.y + 0.7, 0.3).y, t = { x, z }; pushOut(t, 0.32, g + 0.1, g + 1.6, 0.4); if (Math.abs(g - o.pos.y) > 0.6 || Math.hypot(t.x - x, t.z - z) > 0.12) continue; const from = P.pos.clone(), yaw = Math.atan2(x - from.x, z - from.z); this.leave(); P.stand(from.x, from.z, from.y); P.yaw = yaw; P.vault(from, V(x, g, z), yaw, true); return;
    }
    if (long && o?.here && o.grounded && o.pos.y - G.terrain.h(o.pos.x, o.pos.z) > 4) { /* a very small place, very high up */ const from = P.pos.clone(), to = o.pos.clone(), yaw = Math.atan2(to.x - from.x, to.z - from.z); this.leave(); P.stand(from.x, from.z, from.y); P.yaw = yaw; P.vault(from, to, yaw, true); return; }
    const d = this.kind === FEET ? this.feet.def : null; hopOff((long ? P.pos : w.pos).clone(), w.yaw, long ? 1.4 : (d?.r ?? this.air.def?.r ?? 0.95) + 0.8, long ? 0 : d?.nose ?? 0.4, d?.id === 'crab', this.cols); this.leave();
  }
}
