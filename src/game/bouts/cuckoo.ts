import { emit, G } from '../../core/g';
import { clamp, damp, ease, lerp, smooth, TAU, turnTo, wrapPi } from '../../core/math';
import { flag } from '../../core/state';
import { Clockbird } from '../../actors/clockbird';
import { CUCKOO } from '../../actors/giants';
import { Echo } from '../../render/echo';
import { LATE as TEXT } from '../../text/tower';
import type { Col } from '../../world/colliders';
import { Arm } from '../../world/tower/arm';
import { SITE } from '../../world/tower/kit';
import { Sweeper } from '../../world/tower/perils';
import type { Air } from '../../world/world';
import { AGAIN as GOLD, floor, Giant, PULSE, V, type Act, type Blow, type Shot, type Trick, type V3, type Zone } from '../giants';
import { stage } from '../stage';

const A = V(), Q = V(), HEAD = V();
type Poise = Partial<Clockbird['goal']>;
/** How late everything is the second time it happens. */
export const LATE = 1.3;
/** Its door, as seen from the middle of the floor; how far behind it the bird sits; how far round the door-post it can point; how high the perch is; and what it does to a terrace when it sweeps it. */
const DOOR = -15.9, IN = -4.7, WAY = 0.85, PERCH = 1.0, ARM = 1.2, REACH = 19.4;
const SPARK = ['#ffe9a8', '#ffcf5c', '#fff6d8'];
/** In the dark, behind the door. */ const TUCK: Poise = { alt: 2.55, pitch: 0.3, crane: 1.2, sit: 1, lid: 0.2, crest: -0.2, fold: 1 };
/** Thrown. */ const DART: Poise = { alt: 2.25, pitch: -0.27, crane: 0.04, ext: 0.35, firm: 1, jaw: 0.5, crest: -0.2, sit: 1, tail: 0, cock: 0, brow: 1, lid: 0.12, key: 2.5, mood: -1 };
/** On both feet, with its wings put away. */ const STAND: Poise = { land: 1, fold: 1, alt: 2.45, pitch: 0.52, amp: 0, tail: 0.2, cock: 0.12 };
/** Sat down rather suddenly. */ const SPLAT: Poise = { land: 1, sit: 1, alt: 1.62, pitch: 1.0, fold: 0.12, dih: -0.24, bend: -0.16, sweep: 0.35, amp: 0.01, beat: 0.5, limp: 1, door: 1, whirl: 1, lid: 0.45, brow: -0.5, crest: -0.2, tail: 0.9, cock: 0.95, crane: 0.9, key: 0.04 };
/** At peace, and on nothing in particular. */ const HEN: Poise = { land: 1, sit: 1, alt: 1.42, pitch: 0.12, fold: 1, amp: 0, crane: 1.0, mood: 1, lid: 0.12, low: 0.45, crest: 0.15, key: 0.12, tail: 0.12, cock: 0.16 };

/** The bird out of Penhallow's kitchen clock. Has been eleven minutes late ever since somebody aged four had a look inside, and by now it is a matter of principle. */
export class LateBird extends Giant {
  id = 'cuckoo'; name = TEXT.name; title = TEXT.title; q: Clockbird; /** What it did a moment ago. */ readonly ghost: Echo; readonly arm: Arm;
  /** Off its arm, and not going back on it. */ loose = false; /** How far out of the door it is. */ out = IN; /** Nobody cares to argue today: it comes out by itself, to see who is there. */ polite = false; /** The solid part of the arm. */ readonly bar: Col;
  private way = SITE.yaw; private door = V(); /** How far the door is open, should be, and how fast it gets there; how it shivers. */ private ajar = 0; private gate = 0; private haste = 9; private shiver = 0;
  /** What is still to come of something it has done; and whether that is the second time round. */ private due: { it: Act; gold: boolean }[] = []; private side = 1; private grit = 0; private coo = 4; private peep = 0;
  /** The big hand of the floor, and the same hand, later. */ private big: Sweeper | null = null; private gilt: Sweeper | null = null; private turning: { a: number; v: number; up: number; was: { t: number; a: number }[]; cool: number; cool2: number } | null = null;
  readonly air: Air = { sky: '#2c3f7c', fog: '#e9b27c', glow: '#ffdf9e', sun: '#ffc46b', shade: '#6a5a94', cloudA: '#ffcf9a', cloudB: '#6b4f7f', waterA: '#e8b98a', waterB: '#3a4d84', stars: 0.35, cloud: 0.55, day: 0.85, sunSize: 2.4, fogD: 0.0065 };
  readonly meets = { gap: 0.66, cam: [4.4, 1.4, 1.35] as [number, number, number], look: [1.2, 1.35] as [number, number], fov: 46 };
  constructor() {
    super(4, 230, 1.6); this.home = { ...this.home, x: SITE.x, z: SITE.z, r: 17, yaw: SITE.yaw }; this.q = this.body = new Clockbird(CUCKOO, 1, 1, this.skin); this.keep = 6.4; this.walk = 2.8; this.run = 7; this.turn = 2; this.dust = '#e6cfa2'; this.hex = '#ff5a2a'; this.kind = { id: 'cuckoo', name: this.name, boss: this.name, heavy: true, dust: this.dust };
    this.q.onBeat = (k) => { emit('giant', this, 'flap', this.pos, k); if (this.q.cur.alt < 4.6 && k > 0.25) this.bits(this.pos.x, this.pos.z, 3, 3.5, this.dust, 0.35); };
    this.lumps = [['body', 1.12, 1.25], ['head', 0.86, 0.9], ['t2', 0.42, 0.4, -1.1], ['wL1', 0.45, 0.4], ['wR1', 0.45, 0.4], ['wL2', 0.4, 0.4], ['wR2', 0.4, 0.4]]; const out = () => this.loose || this.out > 1;
    this.part('tail', 0.75, 1.6, (o) => this.bone('t2', o, -0.9), { mul: 0.7, when: out }); this.part('heart', 0.75, 1.4, (o) => this.bone('heart', o), { mul: 1.8, when: () => this.st === 'stun' && this.q.cur.door > 0.5 });
    this.part('body', 1.45, 2.9, (o) => this.bone('body', o, 0, -0.2), { when: out }); this.part('head', 1.0, 1.9, (o) => this.bone('head', o), { mul: 1.35, stag: 1.5, when: out });
    this.q.root.userData.later = true; this.q.root.traverse((c) => { c.userData.later = true; }); G.r.show(this.q.root, { shadow: 'dynamic', reflect: true }); this.q.root.visible = false; G.r.scene.add(this.q.root); this.ghost = new Echo(this.q.lo); this.ghost.late = LATE; this.arm = new Arm(G.tower.mats.solid); G.r.scene.add(this.arm.group);
    this.bar = { t: 'b', x: 0, z: 0, hx: 1.4, hz: 1, c: 1, s: 0, y0: -99, y1: -98, noStand: true, noCam: true, tag: 'giant' } as Col; this.solid();
  }
  get won() { return ((flag('tower') as { won?: number } | undefined)?.won ?? 0) > 0; }
  /** Further up it has had time to practise. */ protected get grade() { return 1 + 0.12 * Math.min(5, Math.floor((G.climb.floor - 1) / 11)); }
  /** The first part of it is only good manners. */ readonly gates = [0.79, 0.43] as const;
  get open() { return this.st === 'sleep' && this.polite && this.out > 7; }
  /** Everything solid about it. */
  get solids(): Col[] { return [...this.cols, this.bar]; }
  /** A head on a spring wants a moment before it is where it is going to be. */ ease() { super.ease(); for (let i = 0; i < 100; i++) this.q.update(1 / 60, this.pos, 0, 0, this.yaw); }
  face(o: V3) { return this.bone('head', o, 0.5, 0.05); } nose(o: V3) { return this.bone('beak', o, 0.95, -0.02); }
  protected solid() { super.solid(); if (this.loose || this.out < 1) return; const c = this.cols[0]; c.y0 = stage.y; }
  protected get reach() { return this.loose ? this.home.r - 0.5 : 60; }

  // ---- how it holds itself
  private pose(o: Poise, rate = 5) {
    const t = this.t, p = this.phase, air = this.loose; this.q.rate = rate; Object.assign(this.q.goal, { alt: air ? 3.25 + 0.2 * Math.sin(t * 1.1) : 3.05 + 0.05 * Math.sin(t * 1.7), x: 0, z: 0, pitch: air ? 0.62 : 0.45, roll: 0, twist: 0, beat: 1.15, amp: air ? 0.42 : 0, dih: 0.16, sweep: 0, bend: 0, fold: air ? 0 : 1, fan: 1, tail: air ? 0.55 : 0.2, cock: 0.1, crane: 0.92, ext: 0, firm: 0, nod: 0, turn: 0, tilt: 0, jaw: 0, lid: 0.05, brow: [0.5, 0.75, 1][p], low: 0, mood: -0.8, whirl: 0, crest: [0.3, 0.6, 1][p], key: [0.25, 0.5, 1.1][p], door: 0, chick: 0, land: air ? 0 : 1, sit: 0, limp: 0 }, o);
  }
  /** Lets go of whatever its head was after. */
  private slack(k = 0.8) { this.q.lureW *= k; if (this.q.lureW < 0.02) this.q.lureW = 0; }
  protected ready() { this.high = null; this.q.lureW = 0; if (this.phase > 0 && !this.loose) this.off(); this.stop(); this.pose({}, 6); this.gaze(true); }
  /** On its own wings, whatever became of the arm. */
  private off() { this.loose = true; if (this.arm.off < 0) this.arm.group.visible = false; this.doors(1, 6); }
  private stop() { this.turning = null; for (const h of [this.big, this.gilt]) h?.set(stage.y, 0, 0); G.tower.rush = 0; }
  reset() {
    this.loose = this.polite = false; this.arm.mend(); this.arm.group.visible = false; this.ajar = this.gate = this.shiver = 0; this.due = []; G.tower.wrong = -1; super.reset(); this.stop(); this.set('sleep'); this.rail(IN, SITE.yaw); this.settle(); this.q.place(this.pos, this.yaw); Object.assign(this.q.cur, this.q.goal); this.ghost.reset(); this.q.root.visible = false; this.feel();
  }
  protected clear() { super.clear(); this.due = []; }
  /** Out on the floor in front of its own house, with nothing to prove. */
  outside(z = -7.4) { this.off(); this.arm.group.visible = false; const o = G.tower.out(0, stage.y, z, A); G.tower.out(0, stage.y, DOOR, this.door); this.pos.copy(o); this.yaw = SITE.yaw; this.set('friend'); this.pose(HEN, 5); this.q.place(this.pos, this.yaw); Object.assign(this.q.cur, this.q.goal); this.ajar = this.gate = 1; }
  /** Home. It has grown a good deal since it last went in by that door, and nobody has told it. Afterwards it is as if nobody had called. */
  homeward(pace = 1) { if (this.st === 'friend') this.set('friend', this.retire(pace)); }
  private *retire(k: number): Act {
    const T = G.tower, y = stage.y, me = this; this.gaze(false); this.q.look = null; this.halt(); T.out(0, y, DOOR, this.door); if (this.gate < 1) emit('giant', this, 'creak', this.door); this.doors(1, 4);
    const go = (z: number, sec: number, pose: Poise, sway: number, rate = 8): Act => { const o = T.out(0, y, z, A), x = o.x, w = o.z; let foot = 0; return me.to(x, w, sec / k, (_, dt) => { me.slack(0.8); me.yaw = turnTo(me.yaw, SITE.yaw + Math.PI, 3.1 * k * dt); const s = Math.sin(me.t * 9 * k), i = Math.floor((me.t * 9 * k) / Math.PI); if (i !== foot) { foot = i; emit('giant', me, 'stomp', me.pos, 0.3); } me.pose({ ...HEN, ...pose, alt: (pose.alt ?? 1.95) + 0.1 * Math.abs(s), roll: sway * s }, rate); }); };
    yield* go(-11.4, 2.3, { sit: 0.15, crane: 0.95, low: 0.1, mood: 1 }, 0.13);
    // the lintel is where it has always been
    yield* go(-12.5, 0.3, { sit: 0.1, crane: 0.95, pitch: 0.5 }, 0, 14); this.face(Q); emit('giant', this, 'boing', Q, 1); this.flare(Q, 9, 3.2, 1.2); G.cam.kick(0.6); yield* go(-11.7, 0.5, { sit: 0.6, crane: 0.2, crest: -0.2, lid: 0.7, brow: -0.6, pitch: -0.12, tilt: 0.3 }, 0.05, 16); yield* this.wait(0.65 / k, () => this.pose({ ...HEN, sit: 0.5, crane: 0.9, nod: -0.5, lid: 0.05, brow: 0.9, crest: -0.1, tilt: 0.2 * Math.sin(this.t * 7) }, 9));
    // so: down, and in, with whatever is left following on
    yield* go(-16.6, 1.7, { alt: 1.2, sit: 1, crane: -0.1, pitch: 0.62, low: 0.6, crest: -0.2, tail: 0.1, fold: 1 }, 0.09, 10); yield* go(-20.6, 1.0, { alt: 1.1, sit: 1, crane: -0.1, pitch: 0.4, crest: -0.2, tail: 0, fold: 1 }, 0.07, 10);
    this.doors(0, 11); yield* this.wait(0.3); emit('giant', this, 'shut', this.door); this.bits(this.door.x, this.door.z, 12, 4, this.dust, 0.7); G.cam.kick(0.5); const told = T.wrong; this.reset(); T.wrong = told;
  }
  leave() { super.leave(); this.q.root.visible = this.ghost.mesh.visible = this.arm.group.visible = false; this.ghost.reset(); this.stop(); G.tower.door = 0; }
  settle() { this.high = null; this.q.lureW = 0; if (this.st === 'friend' || this.thanked) { this.off(); this.arm.group.visible = false; this.stop(); this.q.look = null; this.pose({ ...HEN, ...(this.thanked ? { crane: -0.1, lid: 0.75, low: 0.8 } : {}) }, 3); } else { this.rail(IN, SITE.yaw); this.pose(TUCK, 8); } }
  /** Nobody has called yet. Unless they have come for tea: then it is out before they can knock. */
  protected rest(dt: number) {
    if (!this.polite) { this.doors(0, 16); this.rail(IN, SITE.yaw); this.pose(TUCK, 8); /* it is a tight fit in there */ this.q.root.visible = this.ajar > 0.05; return; }
    if (this.ajar < 0.05 && this.gate < 1) { emit('giant', this, 'creak', this.door); this.doors(1, 2.4); } if (this.ajar > 0.55) { if (this.out < -4) emit('giant', this, 'rattle', this.pos, 1.6); this.rail(this.out + (8.2 - this.out) * (1 - Math.exp(-1.7 * dt)), SITE.yaw); } this.gaze(true); const near = this.toward().d < 11; this.pose({ alt: 2.75, sit: 0.5, mood: 0.2, brow: 0, low: 0.2, tilt: 0.28 * Math.sin(this.t * 0.8), crane: near ? 0.35 : 0.8, crest: 0.5 }, 3.5); this.hail(dt);
  }
  protected friend(dt: number) {
    this.halt(); this.slack(0.9); G.tower.wrong = G.tower.minute; if (this.st === 'wait') { /* good manners, for the length of a cup of tea */ this.gaze(true); if (!this.loose) { this.doors(1, 6); this.rail(this.out + (3.4 - this.out) * (1 - Math.exp(-3 * dt))); this.pose({ alt: 2.75, sit: 0.6, brow: 0, tilt: 0.2 * Math.sin(this.t * 0.9), mood: 0 }, 3); } else { /* and it gives them room */ const o = G.tower.out(0, 0, -3, A), dx = o.x - this.pos.x, dz = o.z - this.pos.z, l = Math.hypot(dx, dz), v = clamp(l * 1.2, 0, 3.2) / Math.max(l, 1e-3); this.vx = dx * v; this.vz = dz * v; this.aim(dt, 1.6); this.pose({ ...HEN, alt: l > 0.8 ? 1.9 + 0.1 * Math.sin(this.t * 9) : HEN.alt, roll: l > 0.8 ? 0.12 * Math.sin(this.t * 9) : 0, mood: 0, brow: 0.2, low: 0.1 }, l > 0.8 ? 8 : 3); } return; }
    const { d, a } = this.toward(), near = d < 9; this.gaze(near && Math.abs(a) < 2.4 && !this.thanked); this.peep = damp(this.peep, near ? 1 : 0, 1.6, dt); this.pose({ ...HEN, crane: this.thanked ? -0.1 : near ? 0.8 : 1.0, lid: this.thanked ? 0.8 : near ? 0.08 : 0.45 + 0.3 * Math.sin(this.t * 0.4), low: this.thanked ? 0.85 : 0.45, tilt: this.thanked ? 0 : near ? 0.22 * Math.sin(this.t * 0.9) : 0, crest: near ? 0.5 : 0.1 }, this.thanked ? 6 : 2.6); this.hail(dt);
  }
  /** Says its name, softly, now and then. */
  private hail(dt: number) { const was = this.coo; this.coo -= dt; if (this.coo < 0.9 && this.coo > 0.55) this.q.goal.jaw = 0.7; if (this.coo < 0.5 && this.coo > 0.1) { this.q.goal.jaw = 0.5; this.q.goal.nod = 0.25; } if (was >= 0.9 && this.coo < 0.9) emit('giant', this, 'coo', this.pos); if (this.coo < 0) this.coo = this.thanked ? 1.9 : 7 + 6 * this.rnd(); }

  // ---- its house, and the arm it comes out on
  /** So far out of the door, that way. */
  private rail(out: number, way = this.way) { this.out = out; this.way = way; const d = G.tower.out(0, stage.y, DOOR, this.door); this.pos.x = d.x + Math.sin(way) * out; this.pos.z = d.z + Math.cos(way) * out; this.yaw = way; this.vx = this.vz = 0; }
  /** Where whoever it is stands, from the door. It cannot see round the post. */
  private bearing() { const P = this.prey.pos, D = G.tower.out(0, stage.y, DOOR, this.door), dx = P.x - D.x, dz = P.z - D.z; return { a: SITE.yaw + clamp(wrapPi(Math.atan2(dx, dz) - SITE.yaw), -WAY, WAY), d: Math.hypot(dx, dz) }; }
  private doors(k: number, haste = 9) { this.gate = k; this.haste = haste; }
  /** In again, and the doors shut behind it. */
  private *back(): Act {
    this.slack(0); if (this.out > IN + 0.1) { const o = this.out, T = clamp((o - IN) / 21, 0.34, 1.15); emit('giant', this, 'rattle', this.pos, T); yield* this.wait(T, (q) => { this.rail(lerp(o, IN, ease(q))); this.pose({ alt: 2.65, sit: 0.8, pitch: 0.15, crane: 0.7, ext: -0.2, firm: 0.25, lid: 0.25, crest: -0.1, key: -1.5 }, 9); if (this.out < -1.2) this.doors(0, 20); }); this.rail(IN); }
    if (this.gate > 0 || this.ajar > 0.1) { this.doors(0, 20); yield* this.wait(0.12); } if (this.ajar > 0.02) emit('giant', this, 'shut', this.door);
  }
  // ---- everything comes twice
  /** The same again, in gold, once everybody has relaxed. */
  private again(z: Zone, b: Blow, also?: (z: Zone) => void) { const me = this, q = this.zone(z.kind, z.x, z.z, z.R, { yaw: z.yaw, a: z.a, b: z.b, hex: GOLD }); this.due.push({ gold: true, it: (function* (): Act { yield* me.wait(LATE, (k) => { q.fill = k; }); if (q.done) return; me.smite(q, b); also?.(q); })() }); }
  private later(sec: number, f: () => void, gold = true) { const me = this; this.due.push({ gold, it: (function* (): Act { yield* me.wait(sec); f(); })() }); }
  /** Goes off where it was aimed, not where anybody is by now. */
  private smite(z: Zone, b: Blow) {
    if (z.done) return 'miss'; z.done = true; z.fill = z.hot = 1; const P = G.player.pos; emit('giant', this, 'late', A.set(z.x, stage.y, z.z)); if (!z.inside(P.x, P.z) || P.y - floor(P.x, P.z) > (b.top ?? 1.6)) return 'miss'; if (z.kind === 'lane') return this.lands(P.x - Math.sin(z.yaw) * 2, P.z - Math.cos(z.yaw) * 2, b); return this.lands(z.x, z.z, b);
  }

  // ---- all the time
  update(dt: number) {
    const l = this.due; for (const s of [...l]) { if (this.due !== l) break; if (s.it.next(dt).done) { const i = l.indexOf(s); if (i >= 0) l.splice(i, 1); } } if (this.turning) this.grind(dt);
    super.update(dt); const T = G.tower, y = stage.y, q = this.q, on = !this.loose && this.st !== 'friend'; this.ajar = damp(this.ajar, this.gate, this.haste, dt); T.door = clamp(this.ajar + this.shiver * 0.035 * Math.abs(Math.sin(this.t * 41))); if (this.st === 'friend' && this.ajar < 0.16 && T.into(this.pos.x, this.pos.z)[1] < -16) q.root.visible = false; q.perch = on ? y + PERCH : null; q.goal.chick = this.st === 'friend' ? Math.max(this.thanked ? 1 : 0, this.peep) : 0; if (this.st === 'friend' && !this.thanked) q.goal.door = this.peep; q.root.visible = this.loose || this.st === 'friend' || this.ajar > 0.015 || this.out > IN + 0.2;
    const R = this.arm, bar = this.bar; if (R.off < 0) { R.group.visible = on && this.out > -0.9; if (R.group.visible) R.set(T.out(0, y + 1.15, DOOR - ARM, A), Q.set(this.pos.x + Math.sin(this.yaw) * 0.32, y + 0.4, this.pos.z + Math.cos(this.yaw) * 0.32)); } R.update(dt, y);
    if (on && this.out > 2.4) { const m = (this.out - 0.9) / 2, d = this.door; Object.assign(bar, { x: d.x + Math.sin(this.way) * m, z: d.z + Math.cos(this.way) * m, hx: R.half + 0.06, hz: m, c: Math.cos(this.way), s: Math.sin(this.way), y0: y, y1: y + 0.92 }); } else { bar.y0 = -99; bar.y1 = -98; }
    this.ghost.k = damp(this.ghost.k, this.due.some((s) => s.gold) || this.turning ? 0.95 : 0, 8, dt); this.ghost.update(dt); this.shine(dt);
  }
  /** Loose screws, sparks off its elbows, and a light in its chest. */
  private shine(dt: number) {
    const F = G.fx; this.bone('heart', Q); this.lights = this.q.root.visible ? [{ x: Q.x, y: Q.y, z: Q.z, k: 0.35 + 0.9 * this.q.cur.door }] : []; if (!this.q.root.visible || this.st === 'friend' || (this.grit -= dt) > 0) return; this.grit = [0.4, 0.2, 0.07][this.phase] * (0.6 + F.rand());
    const S = F.rand() < 0.5 ? 'L' : 'R', j = (F.rand() * 3) | 0; this.bone('w' + S + j, Q); F.burst(2, { x: Q.x, y: Q.y, z: Q.z, size: 0.13, life: 0.45, kind: 8, hex: SPARK[j], vy: 0.5, g: 9, drag: 1 }, 0.15, 2.6); if (this.phase === 2 && F.rand() < 0.3) { this.bone('key', Q); F.add({ x: Q.x, y: Q.y + 0.6, z: Q.z, vy: 1.6, size: 0.4, grow: 1.4, life: 0.8, hex: '#f1e6d2', a: 0.45, drag: 1 }); }
  }
  private flare(p: V3, n: number, sp: number, k = 1, hex?: string) { const F = G.fx; for (let i = 0; i < n; i++) { const a = F.rand() * TAU, b = F.rand() * 1.3 - 0.2, s = sp * (0.5 + 0.7 * F.rand()); F.add({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * Math.cos(b) * s, vy: Math.sin(b) * s + 1, vz: Math.sin(a) * Math.cos(b) * s, g: 7, drag: 1.4, size: (0.14 + 0.14 * F.rand()) * k, life: 0.6 + 0.5 * F.rand(), kind: i % 3 ? 5 : 8, hex: hex ?? SPARK[i % 3], a: 1, wind: 0.1, spin: 5 }); } F.add({ x: p.x, y: p.y, z: p.z, size: 0.4 * k, grow: 7 * k, life: 0.26, kind: 6, hex: hex ?? '#ffe6b0', a: 0.75, wind: 0, drag: 0 }); }
  /** Splinters: painted wood, mostly, and the odd screw. */
  private chips(p: V3, n: number, sp: number) { const F = G.fx; for (let i = 0; i < n; i++) { const a = F.rand() * TAU, s = sp * (0.4 + F.rand()); F.add({ x: p.x, y: p.y + 0.15, z: p.z, vx: Math.cos(a) * s * 0.7, vy: s * (0.6 + 0.8 * F.rand()), vz: Math.sin(a) * s * 0.7, g: 14, size: 0.08 + 0.15 * F.rand(), life: 1.0, kind: 14, hex: ['#8a5f3e', '#c98b52', '#dba947', '#a83c34'][i % 4], drag: 0.4, wind: 0, spin: (F.rand() - 0.5) * 14 }); } }
  /** The nearest spot to there that is still on the floor. */
  private within(x: number, z: number, r = 16.5): [number, number] { const dx = x - stage.x, dz = z - stage.z, l = Math.hypot(dx, dz), k = l > r ? r / l : 1; const p: [number, number] = [stage.x + dx * k, stage.z + dz * k], [u, w] = G.tower.into(p[0], p[1]); /* and not on the doorstep */ if (Math.abs(u) < 7 && w < -13) { const o = G.tower.out(u, 0, -13, A); return [o.x, o.z]; } return p; }
  /** How far one can go that way without leaving. */
  private room(yaw: number, most: number) { const m = this.reach, s = Math.sin(yaw), c = Math.cos(yaw), dx = this.pos.x - this.home.x, dz = this.pos.z - this.home.z, b = dx * s + dz * c, q = b * b - (dx * dx + dz * dz - m * m); return clamp(-b + Math.sqrt(Math.max(0, q)), 0, most); }
  /** Over there, in so many seconds. */
  private *to(x: number, z: number, sec: number, f?: (q: number, dt: number) => void): Act { const x0 = this.pos.x, z0 = this.pos.z; yield* this.wait(sec, (q, dt) => { const e = ease(q), k = 1 / Math.max(dt, 1e-3); this.vx = (lerp(x0, x, e) - this.pos.x) * k; this.vz = (lerp(z0, z, e) - this.pos.z) * k; f?.(q, dt); }); this.halt(); }

  protected wander(dt: number, d: number, a: number) {
    this.gaze(true); this.slack(); if (!this.loose) { this.shiver = damp(this.shiver, 0, 6, dt); if (this.out > IN) { this.rail(Math.max(IN, this.out - 19 * dt)); this.pose({ alt: 2.65, sit: 0.8, pitch: 0.15, crane: 0.7, key: -1.5 }, 9); if (this.out < -1) this.doors(0, 20); } else { this.doors(0, 20); this.rail(IN, this.bearing().a); this.pose(TUCK, 9); } return; }
    this.pose({ roll: 0.10 * Math.sin(this.t * 0.7) }, 4); this.aim(dt, this.turn * (Math.abs(a) > 1.2 ? 1.7 : 1)); const s = Math.sin(this.t * 0.6) * 2.2, r = clamp((d - this.keep) * 0.9, -2.6, d > 11 ? this.run : this.walk * 1.4), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); this.vx = damp(this.vx, sy * r + cy * s, 3, dt); this.vz = damp(this.vz, cy * r - sy * s, 3, dt);
  }

  // ---- what it has been practising since the kitchen
  tricks: Trick[] = [
    { id: 'burst', near: 0, far: 60, odds: 2.0, upto: 0, run: () => this.burst(this.clock > 22 ? 2 : 1) }, { id: 'cones', near: 0, far: 60, odds: 0.9, upto: 0, run: () => this.cones(this.clock > 22 ? 7 : 5) }, { id: 'call', near: 0, far: 60, odds: 0.9, run: () => this.call() },
    { id: 'dive', near: 5, far: 60, odds: 1.4, from: 1, run: () => this.dive([1, 2, 3][this.phase]) }, { id: 'peck', near: 0, far: 14, odds: 1.7, from: 1, run: () => this.peck([3, 3, 4][this.phase]) }, { id: 'darts', near: 4, far: 60, odds: 1.2, from: 1, run: () => this.darts([3, 3, 5][this.phase]) }, { id: 'gale', near: 0, far: 14, odds: 0.8, from: 1, arc: [0, 1.4], run: () => this.gale() }, { id: 'whirl', near: 0, far: 11, odds: 1.0, from: 1, run: () => this.whirl([2, 2.3, 2.8][this.phase]) },
    { id: 'eleven', near: 0, far: 60, odds: 1.3, from: 2, run: () => this.eleven() }, { id: 'turn', near: 0, far: 60, odds: 1.1, from: 2, run: () => this.sweep() }, { id: 'eggs', near: 0, far: 60, odds: 1.1, from: 2, run: () => this.eggs(5) },
  ];

  /** Tick, tick, and out. */
  private *burst(n: number): Act {
    for (let i = 0; i < n; i++) {
      yield* this.back(); const b0 = this.bearing(), T = this.wind(i ? 1.0 : 1.35), peek = !i && this.rnd() < 0.5; let a = b0.a, L = clamp(b0.d + 5, 13, 31), tick = 0, beat = 0; const z = this.zone('lane', this.door.x, this.door.z, L, { yaw: a, a: 1.75 / L });
      yield* this.wait(T, (q, dt) => {
        if (q < 0.74) { const b = this.bearing(); a = turnTo(a, b.a, 3.4 * dt); L = clamp(b.d + 5, 13, 31); } z.yaw = a; z.R = L; z.a = 1.75 / L; z.fill = q; this.warn(q); const eye = peek ? smooth(0.08, 0.2, q) * (1 - smooth(0.5, 0.58, q)) : 0; /* who is it, please? */ this.doors(eye * 0.24, 14); this.rail(lerp(IN, -3.05, eye), a); this.pose({ ...TUCK, crane: lerp(1.2, 0.95, eye), lid: 0.35, mood: -1, brow: 1 }, 10); this.gaze(eye > 0.3); this.shiver = q * q; if ((tick -= dt) < 0) { tick = lerp(0.36, 0.11, q); emit('giant', this, 'tick', this.door, beat++); }
      });
      // and out, wings shut, beak first
      this.warn(0); this.shiver = 0; this.ajar = 0.6; this.doors(1, 60); this.gaze(false); emit('giant', this, 'slam', this.door); emit('giant', this, 'lunge', this.door); this.bits(this.door.x + Math.sin(a) * 1.5, this.door.z + Math.cos(a) * 1.5, 14, 6, this.dust, 0.8);
      const end = L - 3.4, blow: Blow = { hurt: 1, push: 9, top: 3, parry: true }; let fired = false; const go = () => { if (fired) return; fired = true; this.again(z, { hurt: 0.5, push: 7, top: 3 }, () => emit('giant', this, 'lunge', this.door)); z.fire(blow); }; yield* this.wait(0.3, (q) => { const e = 1 - (1 - q) ** 2.4; this.rail(lerp(IN, end + 1, e), a); this.pose(DART, 40); const P = G.player.pos, f = (P.x - this.door.x) * Math.sin(a) + (P.z - this.door.z) * Math.cos(a); if (this.out + 4 > f) go(); for (let k = 0; k < 3; k++) { this.bone('body', Q, -1 - k, 0.3 - 0.3 * k); G.fx.add({ x: Q.x, y: Q.y, z: Q.z, size: 1.6, life: 0.24, kind: 8, vx: -Math.sin(a) * 9, vz: -Math.cos(a) * 9, hex: '#fff3cf', a: 0.7, wind: 0, drag: 0 }); } }); go();
      // out of arm. The head finds out last
      this.quake(0.8); emit('giant', this, 'boing', this.pos, 1); this.q.knock(Math.sin(a) * 19, 3, Math.cos(a) * 19); this.q.jolt(3); const m = i < n - 1; yield* this.wait(0.3, (q) => { this.rail(end + 1 - ease(q) + 0.35 * Math.sin(q * 15) * (1 - q)); this.pose({ alt: 2.75, pitch: 0.2, crane: 0.35, sit: 0.4, firm: 0, jaw: 0.3, crest: 1 }, 12); });
      yield* this.breath(m ? 0.55 : 3.0, (q) => { this.rail(end + 0.05 * Math.sin(this.t * 7) * (1 - q)); const k = 1 - smooth(0.6, 1, q); this.pose({ alt: 2.72, sit: 0.35, pitch: 0.34, crane: 0.5, limp: 0.42 * k, whirl: 0.75 * k, lid: 0.35 * k, brow: -0.3 * k, tilt: 0.3 * k * Math.sin(this.t * 3.1), roll: 0.07 * k * Math.sin(this.t * 2.3), crest: 0.1, key: 0.05 }, 5); });
    } yield* this.back();
  }
  /** There is a chimney, and there is no fire. */
  private *cones(n: number): Act {
    yield* this.back(); const F = G.fx, top = G.tower.out(3.4, stage.y + 13.4, -21.3), P = this.prey, puff = (k: number, gold = false) => { F.burst(6, { x: top.x, y: top.y, z: top.z, size: 0.9 * k, grow: 2.2, life: 1.2, hex: gold ? '#ffe0a0' : '#d8cbb8', a: 0.7, vy: 3.4 * k, g: -0.6, drag: 1.6 }, 0.4, 1.8); F.add({ x: top.x, y: top.y + 0.3, z: top.z, size: 0.5, grow: 5, life: 0.4, kind: 7, hex: gold ? GOLD : '#ffb070', a: 0.9, wind: 0, drag: 0 }); }; emit('giant', this, 'inhale', this.door); let cough = 0;
    yield* this.wait(this.wind(0.85), (q, dt) => { this.rail(IN); this.pose(TUCK, 8); this.shiver = q; if ((cough -= dt) < 0) { cough = 0.28; puff(0.4 + 0.3 * q); } });
    for (let i = 0; i < n; i++) {
      const r = i % 2 ? 2 + 3.2 * this.rnd() : 0, a = this.rnd() * TAU, [x, z] = this.within(P.pos.x + P.vel.x * 0.55 + Math.sin(a) * r, P.pos.z + P.vel.z * 0.55 + Math.cos(a) * r, 18.6), T = this.wind(1.55), lob = (gold: boolean) => { puff(1, gold); emit('giant', this, 'cone', top, gold); G.giants.lob(this, 'cone', top.clone(), x, z, T, 1.75, gold ? { hurt: 0.5, push: 4 } : { hurt: 1, push: 5 }, { gy: 17, r: 0.52, hex: gold ? GOLD : this.hex, onLand: (s) => this.chips(s.p, 9, 5) }); }; lob(false); this.later(LATE, () => lob(true)); yield* this.wait(0.3 - 0.03 * this.phase, () => { this.rail(IN); this.pose(TUCK, 8); this.shiver = 1; });
    }
    // it cannot help having a look at how that went
    yield* this.wait(0.7, () => this.pose(TUCK, 8)); this.shiver = 0; emit('giant', this, 'creak', this.door); this.doors(1, 7); const w = this.bearing().a; yield* this.wait(0.5, (q) => { this.rail(lerp(IN, 4.2, ease(q)), w); this.pose({ alt: 2.8, pitch: 0.3, sit: 0.4, crane: 0.7, crest: 0.6, mood: 1, low: 0.5, brow: 0.2 }, 9); }); this.gaze(true); emit('giant', this, 'chirp', this.pos);
    yield* this.breath(2.2, (q) => { this.rail(4.2 + 1.2 * ease(q)); this.pose({ alt: 2.7, pitch: 0.28, sit: 0.5, crane: 0.45, ext: 0.5 * smooth(0.1, 0.4, q), tilt: 0.4 * Math.sin(q * 7), mood: q > 0.72 ? -1 : 1, low: q > 0.72 ? 0 : 0.6, brow: q > 0.72 ? 1 : 0, lid: 0.1, crest: q > 0.72 ? 1 : 0.4 }, 6); }); yield* this.back();
  }
  /** It knows two notes, and there is nothing wrong with either. */
  private *call(): Act {
    if (!this.loose) { const w = this.bearing().a; if (this.out < 2) { emit('giant', this, 'slam', this.door, 0.6); this.doors(1, 26); const o = this.out; yield* this.wait(0.3, (q) => { this.rail(lerp(o, 5.2, ease(q)), w); this.pose({ alt: 2.8, pitch: 0.3, crane: 0.8 }, 10); }); } }
    else { const [x, z] = this.within(this.home.x + (this.pos.x - this.home.x) * 0.5, this.home.z + (this.pos.z - this.home.z) * 0.5, 9); yield* this.to(x, z, 0.6, (q, dt) => { this.aim(dt, 4); this.pose({ ...STAND, fold: smooth(0.4, 1, q), alt: lerp(3.4, 2.45, q * q), land: smooth(0.6, 1, q), amp: 0.5 * (1 - q), beat: 1.7, brow: 1 }, 9); }); this.q.jolt(2.5); emit('giant', this, 'stomp', this.pos, 0.7); }
    const base = this.loose ? STAND : { alt: 2.85, sit: 0.2 }, two = this.phase > 0, ring = (k: number, gold: boolean) => { const p = this.ahead(this.loose ? 0 : 1.5, 0, Q); this.wave(p.x, p.z, 37, gold ? { hurt: 0.5, push: 4 } : { hurt: 0.5, push: 5 }, 9.5 + 0.8 * this.phase, gold ? GOLD : '#ff9a5a', 0.55); emit('giant', this, 'cuckoo', this.pos, k + (gold ? 2 : 0)); this.face(HEAD); G.fx.add({ x: HEAD.x, y: HEAD.y, z: HEAD.z, size: 0.8, grow: 13, life: 0.4, kind: 6, hex: gold ? GOLD : '#ffe6c0', a: 0.55, wind: 0, drag: 0 }); };
    this.gaze(true); emit('giant', this, 'inhale', this.pos); yield* this.wait(this.wind(0.85), (q, dt) => { if (this.loose) this.aim(dt, 2.5); else this.rail(this.out); this.warn(q * 0.8); this.charge = q; this.pose({ ...base, pitch: 0.78, crane: 1.35, ext: 0.45 * q, nod: -0.3, lid: 0.5, crest: 1, tail: 0.8, cock: 0.5, z: -0.3 * q, brow: 0.6 }, 7); }); this.warn(0);
    for (const k of [0, 1]) { if (two || k) { ring(k, false); this.later(LATE, () => ring(k, true)); } else emit('giant', this, 'cuckoo', this.pos, k); this.quake(0.35); this.q.knock(Math.sin(this.yaw) * 4, k ? -5 : 2, Math.cos(this.yaw) * 4); yield* this.wait(k ? 0.5 : 0.42, () => this.pose({ ...base, pitch: k ? 0.25 : 0.4, crane: k ? 0.45 : 0.9, ext: 0.3, jaw: 1, nod: k ? 0.35 : -0.25, crest: 1, tail: 1, cock: 0.6, brow: 1 }, 14)); }
    yield* this.breath(1.5, (q, dt) => { if (!this.loose) this.rail(this.out); else this.aim(dt, 1); this.pose({ ...base, crane: 0.75, tilt: 0.3 * Math.sin(q * 6), mood: 0.4, low: 0.3 }, 5); }); if (!this.loose) yield* this.back(); else yield* this.rise();
  }
  private *rise(): Act { yield* this.wait(0.5, (q) => this.pose({ fold: 1 - smooth(0, 0.5, q), alt: lerp(2.3, 3.3, q), land: 1 - smooth(0.3, 0.7, q), amp: 0.62, beat: 1.9 }, 9)); }

  /** Down the length of the terrace, and up again; and then once more, when it is already somewhere else. */
  private *dive(n: number): Act {
    for (let i = 0; i < n; i++) {
      const T = this.wind(i ? 0.9 : 1.2), z = this.zone('lane', this.pos.x, this.pos.z, 12, { yaw: this.yaw, a: 0.14 }); let a = this.yaw, L = 12; this.gaze(true); emit('giant', this, 'inhale', this.pos);
      yield* this.wait(T, (q, dt) => { const { yaw } = this.toward(); if (q < 0.78) { this.aim(dt, 4.2); a = yaw; } this.go(-3.4 * (1 - q)); L = Math.max(8, this.room(a, 26)); z.x = this.pos.x; z.z = this.pos.z; z.yaw = a; z.R = L; z.a = 1.8 / L; z.fill = q; this.warn(q); this.slack(); this.pose({ alt: lerp(3.4, 6.4, smooth(0, 0.7, q)), pitch: lerp(0.9, 0.2, smooth(0.5, 1, q)), dih: 0.5, amp: 0.5 * (1 - q), beat: 1.7, sweep: 0.3 * smooth(0.6, 1, q), crest: 1 }, 6); });
      z.done = true; z.hot = 0.7; this.warn(0); this.yaw = a; this.gaze(false); emit('giant', this, 'swoop', this.pos); const v = 19, go = L / v, x0 = this.pos.x, z0 = this.pos.z, sa = Math.sin(a), ca = Math.cos(a), me = this, hits = (x: number, zz: number, b: Blow) => { const P = G.player.pos, dx = P.x - x, dz = P.z - zz, f = dx * sa + dz * ca, w = dx * ca - dz * sa; return Math.abs(w) < 1.75 && f < 2.4 && f > -1.5 && P.y - floor(P.x, P.z) < 2.6 ? me.lands(P.x - sa * 2, P.z - ca * 2, b) : 'miss'; };
      // the other one, which is going to be late
      { const g = this.zone('lane', x0, z0, L, { yaw: a, a: 1.8 / L, hex: GOLD }); this.due.push({ gold: true, it: (function* (): Act { yield* me.wait(LATE, (k) => { g.fill = k; }); if (g.done) return; g.done = true; g.hot = 0.8; emit('giant', me, 'swoop', me.pos); let hit = false; yield* me.wait(go, (q) => { if (hit || q < 0.12) return; hit = hits(x0 + sa * L * q, z0 + ca * L * q, { hurt: 0.5, push: 8, heavy: true }) !== 'miss'; }); })() }); }
      let hit = false, t = 0, puff = 0; while (t < go) { const dt: number = yield; t += dt; const q = clamp(t / go), low = smooth(0, 0.28, q) * (1 - smooth(0.82, 1, q)); this.go(v); this.pose({ alt: lerp(6.2, 1.9, low), pitch: lerp(-0.4, 0.04, smooth(0, 0.35, q)) + 0.5 * smooth(0.8, 1, q), sweep: 0.75, dih: 0.2, amp: 0.02, fan: 0.4, crane: 0.12, firm: 0.9, jaw: 0.6, crest: -0.2, tail: 0.1, brow: 1, lid: 0.2 }, 16); if (!hit && low > 0.4) { const r = hits(this.pos.x, this.pos.z, { hurt: 1.5, push: 10, heavy: true, parry: true }); if (r === 'parry') return; hit = r !== 'miss'; } if ((puff -= dt) < 0) { puff = 0.045; this.bits(this.pos.x, this.pos.z, 1, 4, this.dust, 0.5); for (const p of this.q.tips) G.fx.add({ x: p.x, y: p.y, z: p.z, size: 0.4, grow: -0.4, life: 0.5, kind: 2, hex: '#ffe2a0', a: 0.8, wind: 0, drag: 0 }); } }
      this.quake(0.35); yield* this.wait(0.45, (q, dt) => { this.go(v * 0.4 * (1 - q)); this.pose({ alt: 3.9, pitch: 1.0, amp: 0.55, beat: 1.6 }, 6); this.aim(dt, 5); }); this.halt();
    } yield* this.breath(1.6, (_, dt) => { this.gaze(true); this.pose({ alt: 2.5, pitch: 0.6, lid: 0.25 }, 4); this.aim(dt, 1.2); });
  }
  /** What a neck like that is for. The floor, however, is oak. */
  private *peck(n: number): Act {
    const P = this.prey, { yaw, d } = this.toward(), k = clamp(d - 5.6, -4, 14), [x, zz] = this.within(this.pos.x + Math.sin(yaw) * k, this.pos.z + Math.cos(yaw) * k); this.gaze(true); emit('giant', this, 'swoop', this.pos); yield* this.to(x, zz, 0.6, (q, dt) => { this.aim(dt, 5); this.pose({ ...STAND, alt: lerp(3.6, 2.45, q * q), fold: smooth(0.5, 1, q), land: smooth(0.65, 1, q), pitch: lerp(0.95, 0.52, q), amp: 0.5 * (1 - q), beat: 1.7 }, 10); }); this.q.jolt(3); emit('giant', this, 'stomp', this.pos, 0.8); this.bits(this.pos.x, this.pos.z, 10, 5);
    const s = V(); for (let i = 0; i < n; i++) {
      const last = i === n - 1, z = this.zone('disc', P.pos.x, P.pos.z, last ? 1.8 : 1.4); emit('giant', this, 'tick', this.pos, i);
      yield* this.wait(this.wind(i ? 0.56 : 0.85), (q, dt) => { if (q < 0.6) { this.aim(dt, 5); const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, l = Math.hypot(dx, dz) || 1, m = clamp(l, 2.6, 8.4) / l, g = 1 - Math.exp(-14 * dt); z.x += (this.pos.x + dx * m - z.x) * g; z.z += (this.pos.z + dz * m - z.z) * g; } z.fill = q; this.warn(q); this.slack(0.82); const e = smooth(0, 0.6, q); this.pose({ ...STAND, pitch: 0.7, crane: lerp(0.96, 1.4, e), ext: -0.3 * e, z: -0.35 * e, nod: 0.3 * e, jaw: 0.1, brow: 1, crest: 1, tail: 0.6, firm: 0.4 }, 11); });
      this.warn(0); this.gaze(false); s.set(z.x - this.pos.x, 0, z.z - this.pos.z).normalize(); const y = floor(z.x, z.z); this.q.lure.set(z.x - s.x * 0.85, y + 1.72, z.z - s.z * 0.85); emit('giant', this, 'swing', this.pos, 0.8); yield* this.wait(0.1, () => { this.q.lureW = 1; this.pose({ ...STAND, pitch: 0.2, crane: 0.1, z: 0.45, firm: 1, nod: 1.12, jaw: 0, crest: -0.2, brow: 1 }, 34); });
      HEAD.set(z.x, y + 0.1, z.z); const b: Blow = { hurt: last ? 1.5 : 1, push: last ? 7 : 5, top: 2.4, parry: true }; this.again(z, { hurt: 0.5, push: 5, top: 2.4 }, (q) => { A.set(q.x, y + 0.1, q.z); this.flare(A, 8, 4, 0.9, GOLD); emit('giant', this, 'peck', A, 0.6); }); emit('giant', this, 'peck', HEAD, last ? 1.3 : 1); this.chips(HEAD, last ? 20 : 10, last ? 7 : 5); this.quake(last ? 0.7 : 0.35, HEAD); if (z.fire(b) === 'parry') return; if (last) break; yield* this.wait(0.16, () => { this.slack(0.7); this.pose({ ...STAND, crane: 0.7, firm: 0.1 }, 10); }); this.gaze(true);
    }
    // stuck. This has happened before, and it is not to be mentioned
    emit('giant', this, 'groan', this.pos); let tug = 0.3, pull = 0; yield* this.breath(2.3, (_, dt) => { if ((tug -= dt) < 0) { tug = 0.42; pull = 1; emit('giant', this, 'creak', this.pos); } pull = damp(pull, 0, 7, dt); this.q.lureW = 1; this.pose({ ...STAND, alt: 2.25 - 0.2 * pull, z: -0.15 - 0.75 * pull, pitch: 0.15 - 0.3 * pull, firm: 1, nod: 1.12, brow: -0.8, whirl: 0.25, lid: 0.3 * pull, crest: 0.3 + pull, tail: pull, cock: 0.4, fold: 1 - 0.18 * pull }, 9); });
    this.q.lureW = 0; this.q.knock(-s.x * 14, 16, -s.z * 14); this.bone('beak', HEAD, 0.9); this.chips(HEAD, 14, 6); emit('giant', this, 'boing', this.pos, 1.2); yield* this.wait(1.0, (q) => this.pose({ ...STAND, firm: 0, crane: 1.05, limp: 0.25 * (1 - q), whirl: 0.8 * (1 - q), lid: 0.2, brow: 0, crest: 1 }, 7)); this.gaze(true); yield* this.rise();
  }
  /** It has fourteen hands on it. It can spare a few. */
  private *darts(n: number): Act {
    const P = this.prey, F = G.fx; let was = -1; this.gaze(true); emit('giant', this, 'inhale', this.pos); yield* this.wait(this.wind(1.05), (q, dt) => { this.halt(); this.slack(); this.aim(dt, 3.2); this.pose({ alt: 3.7, pitch: 0.98, dih: lerp(0.16, 0.5, ease(q)), sweep: -0.2 * q, fan: 1.15, amp: 0.05, beat: 0.7, crest: 1 }, 7); this.charge = q; const c = Math.floor(q * n); if (c !== was) { was = c; emit('giant', this, 'chime', this.pos, c); } for (const p of this.q.tips) F.add({ x: p.x, y: p.y, z: p.z, size: 0.5 + 1.1 * q, life: 0.09, kind: 2, hex: '#ffb070', a: 0.75, wind: 0, drag: 0 }); });
    for (let i = 0; i < n; i++) {
      const s = i % 2, p = this.q.tips[s].clone(), v = V().copy(P.pos).setY(P.pos.y + 1.0).addScaledVector(P.vel, 0.14).sub(p).normalize().multiplyScalar(16.5 + this.phase), cast = (gold: boolean) => { G.giants.shoot(this, 'dart', p.clone(), v.clone(), { b: gold ? { hurt: 0.5, push: 3.5, parry: true } : { hurt: 1, push: 4.5, parry: true }, bat: true, r: 0.42, life: 2.6, hex: gold ? GOLD : '#ff8a4a' }); emit('giant', this, 'dart', p, gold); this.flare(p, 5, 3, 0.8, gold ? GOLD : undefined); }; cast(false); this.later(LATE, () => cast(true));
      yield* this.wait([0.42, 0.4, 0.28][this.phase], (q, dt) => { this.aim(dt, 2.6); const e = Math.sin(Math.min(1, q * 1.6) * Math.PI); this.pose({ alt: 3.5, pitch: 0.8, twist: (s ? 1 : -1) * 0.5 * e, roll: (s ? -1 : 1) * 0.25 * e, dih: 0.3, amp: 0.1, fan: 1.1, jaw: 0.4 * e, crest: 1 }, 13); });
    } yield* this.breath(1.7, (_, dt) => { this.pose({ alt: 2.5, pitch: 0.6, lid: 0.15 }, 4); this.aim(dt, 1.1); });
  }
  /** Sixteen metres of wing, shut at once. The second draught has been held up. */
  private *gale(): Act {
    const F = G.fx, R = 15, z = this.zone('cone', this.pos.x, this.pos.z, R, { yaw: this.yaw, a: 0.5, b: 0.10 }); this.halt(); this.gaze(true); emit('giant', this, 'inhale', this.pos);
    yield* this.wait(this.wind(1.1), (q, dt) => { if (q < 0.55) this.aim(dt, 2.4); z.x = this.pos.x; z.z = this.pos.z; z.yaw = this.yaw; z.fill = q; this.warn(q); const e = smooth(0, 0.7, q); this.slack(); this.pose({ pitch: 1.12, alt: 3.4, dih: lerp(0.16, 1.1, e), bend: -0.1 * e, amp: 0.03, beat: 0.3, z: -0.8 * e, crest: 1 }, 8); });
    const x0 = z.x, z0 = z.z, w = z.yaw, s = Math.sin(w), c = Math.cos(w), blast = (gold: boolean) => { emit('giant', this, 'gale', A.set(x0, stage.y + 2, z0)); for (let j = 0; j < 58; j++) { const a = (F.rand() - 0.5) * 1.2, sa = s * Math.cos(a) + c * Math.sin(a), ca = c * Math.cos(a) - s * Math.sin(a), v = 15 + 12 * F.rand(), r = 1.5 + 3 * F.rand(); F.add({ x: x0 + sa * r, y: stage.y + 0.3 + 3.2 * F.rand(), z: z0 + ca * r, vx: sa * v, vy: (F.rand() - 0.4) * 2, vz: ca * v, size: j % 3 ? 0.55 : 0.2, life: 0.55 + 0.2 * F.rand(), kind: j % 3 ? 8 : 4, hex: gold ? GOLD : j % 3 ? '#ffffff' : ['#a83c34', '#1f5f8c', '#f3ead2'][(j / 3) % 3 | 0], a: j % 3 ? 0.55 : 1, drag: 1.1, wind: 0, spin: 6 }); } for (let j = 1; j < 5; j++) this.bits(x0 + s * j * 2.8, z0 + c * j * 2.8, 5, 5, this.dust, 0.7); };
    this.warn(0); yield* this.wait(0.09, () => this.pose({ pitch: 0.7, alt: 3.0, dih: -0.5, bend: 0.2, amp: 0.02, z: 0.7, jaw: 0.8 }, 30)); blast(false); this.again(z, { hurt: 0.5, push: 9, top: 5 }, () => blast(true)); this.quake(0.7); if (z.fire({ hurt: 0.5, push: 11, top: 5, parry: true }) === 'parry') return; yield* this.wait(0.36, () => this.pose({ pitch: 0.7, alt: 3.0, dih: -0.45, bend: 0.18, amp: 0.02, z: 0.5 }, 14)); yield* this.breath(1.5, (_, dt) => { this.pose({ alt: 2.5, pitch: 0.65 }, 4); this.aim(dt, 1); });
  }
  /** Somebody has wound it up, and let go. It was the bird. */
  private *whirl(sec: number): Act {
    const R = 7.4, z = this.zone('disc', this.pos.x, this.pos.z, R), s = (this.side = -this.side), F = G.fx, me = this; let crank = 0; this.gaze(false); yield* this.wait(this.wind(1.35), (q, dt) => { this.go(1.8 * (1 - q)); z.x = this.pos.x; z.z = this.pos.z; z.fill = q; this.warn(q); this.slack(); if ((crank -= dt) < 0) { crank = 0.27; emit('giant', this, 'crank', this.pos, q); } const e = smooth(0, 0.7, q); this.pose({ land: smooth(0.15, 0.5, q), alt: lerp(3.2, 2.3, e), pitch: 0.3, dih: lerp(0.3, -0.02, e), sweep: 0.25 * e, twist: -0.55 * s * e, amp: 0.05, key: -3.5, crane: 1.2, ext: -0.3, crest: 1, brow: 1, whirl: q }, 7); });
    this.warn(0); /* the circle goes along with it */ z.fill = 1; emit('giant', this, 'spin', this.pos, sec); const path: [number, number][] = []; let t = 0, cool = 0.1, whoosh = 0, grit = 0; const spun = (x: number, zz: number, b: Blow) => { const P = G.player.pos; return Math.hypot(P.x - x, P.z - zz) < R - 0.4 && P.y - floor(P.x, P.z) < 1.9 && this.lands(x, zz, b) !== 'miss'; };
    this.due.push({ gold: true, it: (function* (): Act { const g = me.zone('disc', z.x, z.z, R, { hex: GOLD }); yield* me.wait(LATE, (k) => { g.fill = k; }); let i = 0, c = 0; while (i < path.length && !g.done) { const dt: number = yield; i += dt * 60; const p = path[Math.min(path.length - 1, i | 0)]; g.x = p[0]; g.z = p[1]; c -= dt; if (c < 0 && spun(p[0], p[1], { hurt: 0.5, push: 7 })) c = 0.9; } g.done = true; g.hot = 0.01; })() });
    let owed = 0; while (t < sec) { const dt: number = yield; t += dt; const q = t / sec, w = s * 10.5 * smooth(0, 0.15, q) * (1 - smooth(0.8, 1, q)), { yaw, d } = this.toward(); this.yaw = wrapPi(this.yaw + w * dt); const v = d > 2 ? 3.1 : 0; this.vx = damp(this.vx, Math.sin(yaw) * v, 2.2, dt); this.vz = damp(this.vz, Math.cos(yaw) * v, 2.2, dt); this.pose({ land: 1, alt: 2.2, pitch: 0.12, dih: -0.24, bend: -0.05, fan: 1.1, amp: 0.02, twist: 0.2 * s, key: 5 * (1 - q), crane: 1.35, ext: 0.25, firm: 0.3, whirl: 1, lid: 0.1, crest: 1, tail: 1, cock: 0.4 }, 9); z.x = this.pos.x; z.z = this.pos.z; for (owed += dt * 60; owed >= 1; owed--) path.push([this.pos.x, this.pos.z]); cool -= dt; if (cool < 0 && q > 0.05 && q < 0.93 && spun(this.pos.x, this.pos.z, { hurt: 1, push: 9, parry: true })) cool = 0.9; if ((whoosh -= Math.abs(w) * dt) < 0) { whoosh = Math.PI; emit('giant', this, 'swing', this.pos, 1); } if ((grit -= dt) < 0) { grit = 0.05; for (const p of this.q.tips) { this.bits(p.x, p.z, 1, 3, this.dust, 0.35); F.add({ x: p.x, y: p.y, z: p.z, size: 0.5, grow: -0.6, life: 0.4, kind: 2, hex: '#ffe2a0', a: 0.7, wind: 0, drag: 0 }); } } }
    // the room goes on for a while
    z.done = true; z.hot = 0.01; this.halt(); yield* this.breath(2.6, (q) => { const k = 1 - q; this.pose({ ...STAND, fold: 0.55, dih: -0.2, alt: 2.35, roll: 0.26 * k * Math.sin(this.t * 3.4), pitch: 0.4 + 0.16 * k * Math.cos(this.t * 3.4), limp: 0.45 * k, whirl: 0.9 * k, tilt: 0.4 * k * Math.sin(this.t * 2.6), lid: 0.4 * k, brow: -0.6, crest: 0.1, key: 0.1 }, 5); this.yaw += this.side * 0.6 * k * 0.016; }); yield* this.rise();
  }

  // ---- and once it is wound up altogether
  /** On the axle, in the middle of everything. */
  private *centre(): Act { this.gaze(false); emit('giant', this, 'swoop', this.pos); yield* this.to(this.home.x, this.home.z, 0.85, (q) => { this.yaw = turnTo(this.yaw, SITE.yaw, 0.09); this.slack(); this.pose({ alt: lerp(4.2, 2.45, q * q), pitch: 0.6, fold: smooth(0.6, 1, q), land: smooth(0.7, 1, q), amp: 0.5, beat: 1.7 }, 9); }); this.q.jolt(3.5); emit('giant', this, 'stomp', this.pos, 1); this.bits(this.pos.x, this.pos.z, 16, 6); }
  /** Takes the big hand of the floor by its axle, and turns it. There are two of it; one is late. */
  private *sweep(): Act {
    yield* this.centre(); this.big ??= new Sweeper(SITE.x, SITE.z); if (!this.gilt) { this.gilt = new Sweeper(SITE.x, SITE.z, true); } for (const h of [this.big, this.gilt]) h.group.scale.set(REACH / 12.5, 1.2, REACH / 12.5); const s = (this.side = -this.side), a0 = this.toward().yaw - s * 2.0; this.turning = { a: a0, v: 0, up: 0, was: [], cool: 0, cool2: 0 }; const T = this.turning; emit('giant', this, 'crank', this.pos, 0); let click = 0;
    yield* this.wait(this.wind(1.2), (q, dt) => { T.up = ease(q); this.charge = q; if ((click -= dt) < 0) { click = 0.3; emit('giant', this, 'crank', this.pos, q); } this.pose({ ...STAND, alt: 2.3, pitch: 0.35, twist: -0.5 * s * q, key: -3, crane: 1.1, crest: 1, brow: 1 }, 7); }); let whoosh = 0, pulse = 1.1;
    const legs = [3.4, 3.8]; for (const [i, sec] of legs.entries()) { const dir = i ? -s : s; emit('giant', this, 'grind', this.pos, dir); yield* this.wait(sec, (q, dt) => { const w = dir * lerp(0.95, 1.2, this.phase / 2) * smooth(0, 0.18, q) * (1 - smooth(0.88, 1, q)); T.v = w; this.yaw = wrapPi(this.yaw + w * dt); this.pose({ ...STAND, alt: 2.35 + 0.08 * Math.sin(this.t * 14), pitch: 0.3, twist: 0.25 * dir, roll: -0.1 * dir, crane: 1.0, whirl: 0.6, key: 2.4, crest: 1, jaw: 0.3, brow: 1, tail: 0.8 }, 8); if ((pulse -= dt) < 0) { /* it is no use hiding by its feet, either */ pulse = 2.3; emit('giant', this, 'stomp', this.pos, 0.7); this.wave(stage.x, stage.z, 5.4, { hurt: 0.5, push: 6 }, 6, '#ffd9a0', 0.4); } if ((whoosh -= Math.abs(w) * dt) < 0) { whoosh = 0.9; emit('giant', this, 'clack', this.pos); } }); T.v = 0; if (!i) { emit('giant', this, 'tock', this.pos); yield* this.wait(this.wind(0.6), () => this.pose({ ...STAND, twist: 0.5 * s, brow: 1 }, 9)); } }
    yield* this.wait(LATE, () => { this.pose({ ...STAND, lid: 0.4, limp: 0.2 }, 4); }); yield* this.wait(0.4, (q) => { T.up = 1 - ease(q); }); this.stop(); yield* this.breath(1.6, () => this.pose({ ...STAND, alt: 2.2, sit: 0.3, limp: 0.35, lid: 0.35, brow: -0.4, crest: 0 }, 4)); yield* this.rise();
  }
  /** The hands themselves, wherever its mind is. */
  private grind(dt: number) {
    const T = this.turning!, was = T.a; T.a += T.v * dt; T.cool -= dt; T.cool2 -= dt; T.was.push({ t: this.t, a: T.a }); while (T.was.length > 2 && this.t - T.was[1].t >= LATE) T.was.shift(); const old = this.t - T.was[0].t >= LATE * 0.9 ? T.was[0].a : null; this.big!.set(stage.y, T.up, T.a); const prev = this.ghostA; this.ghostA = old ?? T.a; this.gilt!.set(stage.y, old == null ? 0 : T.up * 0.98, this.ghostA); G.tower.rush = damp(G.tower.rush, Math.abs(T.v) * 0.5, 3, dt); if (T.up < 0.9) return;
    const P = G.player.pos, dx = P.x - stage.x, dz = P.z - stage.z, l = Math.hypot(dx, dz), feet = P.y - stage.y, over = (from: number, to: number) => { const v = to - from, s = Math.sign(v); if (Math.abs(v) < 1e-4 || l < 3.4 || l > REACH || feet > 0.6) return 0; const b = wrapPi(Math.atan2(dx, dz) - from) * s, w = (Math.abs(v) * l + 0.42) / l; return b > -0.36 / l && b < w ? s : 0; };
    const hit = (s: number, b: Blow) => this.lands(P.x - (dz / l) * s * 1.4, P.z + (dx / l) * s * 1.4, b); let s = over(was, T.a); if (s && T.cool < 0 && hit(s, { hurt: 1, push: 7, heavy: true }) !== 'miss') { T.cool = 1; emit('giant', this, 'clonk', P); } s = old == null || prev == null ? 0 : over(prev, this.ghostA); if (s && this.turning && T.cool2 < 0 && hit(s, { hurt: 0.5, push: 6, heavy: true }) !== 'miss') { T.cool2 = 1; emit('giant', this, 'clonk', P); }
  }
  private ghostA: number | null = null;
  /** Laid on the move, set for any minute now. */
  private *eggs(n: number): Act {
    const P = this.prey, h = this.home, [x, z] = this.within(h.x + (h.x - P.pos.x) * 0.55, h.z + (h.z - P.pos.z) * 0.55, 10); this.gaze(true); emit('giant', this, 'swoop', this.pos); yield* this.to(x, z, 0.9, (q, dt) => { this.slack(); this.aim(dt, 5); this.pose({ alt: 3.4, pitch: lerp(0.6, 1.05, q), amp: 0.5, beat: 1.5, door: smooth(0.6, 1, q) }, 7); }); emit('giant', this, 'hatch', this.pos);
    for (let i = 0; i < n; i++) { const a = this.toward().yaw + (i - (n - 1) / 2) * 0.62 + (this.rnd() - 0.5) * 0.2, l = i % 2 ? 5.5 : 9, [ex, ez] = this.within(this.pos.x + Math.sin(a) * l, this.pos.z + Math.cos(a) * l, 17.5); this.bone('heart', HEAD); this.lay(HEAD.clone(), ex, ez, i); yield* this.wait(0.34, (q, dt) => { this.aim(dt, 1); this.pose({ alt: 3.3 + 0.35 * Math.sin(q * Math.PI), pitch: 1.05, amp: 0.36, beat: 1.5, door: 1, chick: 1.1, crest: 1, low: 0.3 }, 9); }); }
    yield* this.breath(2.2, (_, dt) => { this.pose({ alt: 2.6, pitch: 0.75, door: 0.4, lid: 0.15 }, 4); this.aim(dt, 1.2); });
  }
  private lay(from: V3, x: number, z: number, i: number) {
    const me = this, T = 0.95, gy = 15, y = stage.y + 0.5, v = V((x - from.x) / T, (y - from.y) / T + 0.5 * gy * T, (z - from.z) / T); let down = false; emit('giant', this, 'lay', from, i); G.giants.shoot(this, 'egg', from, v, { gy, life: T + 0.3, r: 0.5, bat: true, b: { hurt: 0.5, push: 3 }, hex: '#ffd9a0', onLand: () => { down = true; } });
    this.due.push({ gold: false, it: (function* (): Act {
      let w = 0; while (!down && w < T + 0.5) { const dt: number = yield; w += dt; } if (!down) return; const life = me.wind(2.4 + 0.22 * i), R = 2.5, spot = me.zone('disc', x, z, R), s: Shot = G.giants.shoot(me, 'egg', V(x, y, z), V(), { roll: true, life, r: 0.5, zone: spot, bat: true, b: { hurt: 1, push: 7, top: 2 }, hex: '#ffb45a' }); let tick = 0, t = 0;
      while (G.giants.shots.includes(s) && !s.mine) { const dt: number = yield; t += dt; const q = t / life; if ((tick -= dt) < 0) { tick = lerp(0.42, 0.12, q); emit('giant', me, q > 0.7 ? 'ring' : 'tick', s.p, i); } } if (s.mine) return; me.again(spot, { hurt: 0.5, push: 5, top: 2 }, (g) => { A.set(g.x, stage.y + 0.4, g.z); me.flare(A, 12, 5, 1, GOLD); });
    })() });
  }
  /** Ladies and gentlemen: the time. It has never yet got as far as twelve. */
  private *eleven(): Act {
    yield* this.centre(); const F = G.fx, half = Math.PI / 12, hour = (k: number) => SITE.yaw + Math.PI - (k * Math.PI) / 6, T = G.tower; emit('giant', this, 'inhale', this.pos); yield* this.wait(this.wind(0.8), (q) => { this.charge = q; T.handA = turnTo(T.handA, Math.PI, 0.12); this.pose({ ...STAND, alt: 2.9, pitch: 0.8, crane: 1.45, ext: 0.5 * q, crest: 1, whirl: q, tail: 1, cock: 0.6 }, 6); });
    const gap = this.wind(0.56), lead = this.wind(1.25), live: { z: Zone; k: number; t: number }[] = []; let k = 0, clock = 0, struck = 0; const bang = (z: Zone, n: number, gold: boolean) => { for (let j = 0; j < 14; j++) { const a = z.yaw + (F.rand() - 0.5) * half * 1.8, l = 3 + 16 * F.rand(), x = z.x + Math.sin(a) * l, zz = z.z + Math.cos(a) * l; F.add({ x, y: stage.y + 0.2, z: zz, vy: 7 + 8 * F.rand(), size: 0.9, life: 0.32, kind: 8, hex: gold ? GOLD : '#ffb27a', a: 0.9, wind: 0, drag: 1 }); if (j % 4 === 0) this.bits(x, zz, 2, 2.5, this.dust, 0.5); } emit('giant', this, 'strike', A.set(z.x + Math.sin(z.yaw) * 10, stage.y, z.z + Math.cos(z.yaw) * 10), n + (gold ? 20 : 0)); };
    while (struck < 11) {
      const dt: number = yield; clock += dt; while (k < 11 && clock >= k * gap) { k++; live.push({ z: this.zone('cone', stage.x, stage.z, 20, { yaw: hour(k), a: half * 0.97, b: 0.09 }), k, t: clock }); } for (let i = live.length - 1; i >= 0; i--) { const e = live[i], q = (clock - e.t) / lead; e.z.fill = clamp(q); if (q < 1) continue; live.splice(i, 1); struck = e.k; T.wrong = e.k * 5; this.again(e.z, { hurt: 0.5, push: 4, top: 1.9 }, (g) => bang(g, e.k, true)); bang(e.z, e.k, false); this.quake(0.4); this.q.knock(0, e.k % 2 ? 6 : -5, 0); e.z.fire({ hurt: 1, push: 5, top: 1.9 }); if (this.script == null || this.st !== 'act') return; }
      const want = Math.PI - (Math.max(struck, 0) * Math.PI) / 6; T.handA += wrapPi(want - T.handA) * (1 - Math.exp(-14 * dt)); this.yaw = turnTo(this.yaw, SITE.yaw + want, 5 * dt); const p = clamp((clock - lead) / gap - Math.floor((clock - lead) / gap)); this.warn(clamp(live[0]?.z.fill ?? 0) * 0.6); this.pose({ ...STAND, alt: 2.6, pitch: 0.45, crane: 0.9, jaw: p < 0.45 ? 1 : 0.1, nod: p < 0.45 ? 0.3 : -0.2, crest: 1, tail: 1, cock: 0.5, whirl: 0.4, brow: 1 }, 13);
    }
    // and that is as far as it goes
    this.warn(0); emit('giant', this, 'tick', this.pos, 0); emit('giant', this, 'never', this.pos); yield* this.breath(3.2, (q) => { const u = q > 0.3 ? 1 : 0; T.wrong = u ? 0 : 55 + 3.4 * Math.max(0, Math.sin(q * 46)); this.pose({ ...STAND, alt: 2.15, sit: 0.4, limp: 0.35 * u, jaw: q < 0.3 ? 0.7 : 0.1, tilt: 0.3 * Math.sin(q * 5), brow: -0.9 * u, lid: 0.35 * u, mood: -1, crest: 0.6 - 0.6 * u, tail: 0.2, whirl: 0.15 }, 5); }); yield* this.rise();
  }

  // ---- how it takes things
  protected *flinch(): Act {
    this.halt(); this.q.lureW = 0; this.shiver = 0; this.gaze(false); emit('giant', this, 'boing', this.pos, 0.9); this.q.knock(-Math.sin(this.yaw) * 17, 7, -Math.cos(this.yaw) * 17); if (!this.loose) { const o = Math.max(this.out, 3), e = Math.max(3, o - 5); yield* this.wait(1.7, (q) => { this.rail(lerp(o, e, 1 - (1 - q) ** 3)); const k = 1 - q; this.pose({ alt: 2.75, sit: 0.3, pitch: 0.7 - 0.3 * q, limp: 0.4 * k, whirl: k, roll: 0.2 * k * Math.sin(q * 11), brow: -0.8, crest: 1, lid: 0.3 * k }, 8); }); this.gaze(true); return; }
    const s = this.side; yield* this.wait(1.45, (q, dt) => { this.go(-3.6 * (1 - smooth(0, 0.6, q))); this.aim(dt, 0.3); this.pose({ alt: 2.8, pitch: 1.1 - 0.4 * q, roll: 0.5 * s * Math.sin(q * 9) * (1 - q), dih: 0.7 * (1 - q), amp: 0.34, beat: 2.2, whirl: 1 - q, brow: -0.8, crest: 1 }, 9); }); this.halt(); this.gaze(true);
  }
  protected *roar(): Act { if (this.phase === 1) yield* this.free(); else yield* this.overwind(); }
  /** Both notes at once, as loud as they go. */
  private *shout(sec: number, o: Poise): Act { let k = 0; const F = G.fx; emit('giant', this, 'roar', this.pos); this.wave(this.pos.x, this.pos.z, 20, { hurt: 0.5, push: 10 }, 13, '#ffd9a0', 0.8); yield* this.wait(sec, (q, dt) => { this.pose({ jaw: 1, crest: 1, tail: 1, brow: 1, whirl: 0.5, nod: -0.2 + 0.06 * Math.sin(this.t * 38), ...o }, 14); this.charge = 1; this.quake(0.5 * (1 - q)); if ((k -= dt) < 0) { k = PULSE; this.face(HEAD); F.add({ x: HEAD.x, y: HEAD.y, z: HEAD.z, size: 1, grow: 17, life: 0.5, kind: 6, hex: SPARK[(F.rand() * 3) | 0], a: 0.5, wind: 0, drag: 0 }); } }); }
  /** Eleven pairs of slats, and it has had enough of every one of them. */
  private *free(): Act {
    this.gaze(false); this.slack(0); const w = this.out > 4 ? this.way : this.bearing().a; if (this.out < 7) { emit('giant', this, 'slam', this.door); this.doors(1, 50); const o = this.out; yield* this.wait(0.4, (q) => { this.rail(lerp(o, 9, ease(q)), w); this.pose(DART, 20); }); } const o = Math.min(this.out, 22); emit('giant', this, 'groan', this.pos);
    for (let i = 0; i < 3; i++) { yield* this.wait(0.42, (q) => { this.rail(o + (i + 1) * 0.8 * ease(q) + 0.07 * Math.sin(this.t * 50) * q); this.pose({ alt: 2.6, pitch: 0.0, sit: 0.2, crane: 0.12, ext: 0.7, firm: 0.5, brow: 1, lid: 0.35, jaw: 0.2, crest: 0.4, fold: 1 - 0.12 * q, tail: q, z: 0.5 * q, key: 1.5 }, 10); }); emit('giant', this, 'creak', this.door, 1 + i); this.quake(0.4 + 0.2 * i, this.pos); this.chips(this.door, 5 + 4 * i, 5); if (i < 2) yield* this.wait(0.2, (q) => { this.rail(o + (i + 1) * 0.8 - 0.6 * ease(q)); this.pose({ alt: 2.75, pitch: 0.4, crane: 0.8, brow: 1 }, 10); }); }
    this.arm.snap(); this.loose = true; this.doors(1, 6); emit('giant', this, 'snap', this.pos); this.flare(A.copy(this.pos).setY(stage.y + 1), 26, 8, 1.4); this.quake(1.3); G.brolly.freeze(0.1, 0.4); this.q.jolt(-4); let was = this.yaw;
    // it has never had room to do this before
    yield* this.wait(1.15, (q, dt) => { this.go(6 * (1 - q)); this.yaw = was = wrapPi(was + 1.6 * Math.sin(q * Math.PI) * dt); this.pose({ fold: 1 - smooth(0.04, 0.42, q), alt: lerp(2.8, 5.0, ease(q)), land: 1 - smooth(0.05, 0.3, q), pitch: lerp(0.1, 1.05, ease(q)), amp: 0.62, beat: 1.8, dih: 0.3, roll: 0.45 * Math.sin(q * 8) * (1 - q), lid: 0, brow: -0.6 * (1 - q), low: 0, crest: 1, jaw: 0.4, mood: 1 - 2 * q, tail: 1, crane: 0.9 }, 9); }); this.halt();
    yield* this.shout(1.3, { alt: 4.5, pitch: 1.0, dih: 0.3 + 0.05 * Math.sin(this.t * 30), amp: 0.06, beat: 0.6 }); yield* this.wait(0.3, () => this.pose({}, 5));
  }
  /** One turn too many. */
  private *overwind(): Act {
    yield* this.centre(); emit('giant', this, 'groan', this.pos); for (let i = 0; i < 4; i++) { emit('giant', this, 'crank', this.pos, i / 3); yield* this.wait(0.3, (q) => { this.charge = i / 3; this.pose({ ...STAND, alt: 2.4 + 0.12 * i, pitch: 0.55, key: q < 0.6 ? 6 : 0, crane: 1.0 + 0.1 * i, ext: 0.1 * i, lid: 0.3, brow: 1, roll: 0.05 * Math.sin(this.t * 60), crest: 0.3 * i, whirl: 0.3 * i, fold: 1 - 0.05 * i }, 12); G.tower.rush = 0.2 * i; }); }
    this.bone('key', HEAD); this.flare(HEAD, 40, 9, 1.4); emit('giant', this, 'snap', this.pos); emit('giant', this, 'boing', this.pos, 1.4); this.q.knock(0, 20, 0); this.quake(1.1); this.chips(HEAD, 24, 8); yield* this.wait(0.5, (q) => this.pose({ fold: 1 - smooth(0, 0.4, q), alt: lerp(2.6, 4.4, q), land: 1 - smooth(0, 0.3, q), pitch: 1.0, amp: 0.6, beat: 2, whirl: 1, crest: 1, key: 4 }, 11)); yield* this.shout(1.4, { alt: 4.4, pitch: 1.0, dih: 0.34, amp: 0.08, beat: 0.8, whirl: 1, key: 3 }); this.stop(); yield* this.wait(0.3, () => this.pose({}, 5));
  }
  protected *down(): Act {
    this.gaze(false); this.q.lureW = 0; this.shiver = 0; this.stop(); emit('giant', this, 'groan', this.pos);
    if (!this.loose) { this.out = Math.max(this.out, 5); this.doors(1, 20); yield* this.wait(0.55, (q) => { this.rail(this.out); this.pose({ alt: lerp(3.0, 2.5, q), sit: 0.5, pitch: lerp(0.3, 0.92, q), limp: q, whirl: 1, brow: -0.5, lid: 0.4, tail: 0.8, cock: 0.7, roll: 0.15 * Math.sin(q * 12), door: q > 0.4 ? 1 : 0 }, 9); }); this.rail(this.out); this.pose({ alt: 2.42, sit: 0.6, pitch: 0.95, limp: 1, whirl: 1, brow: -0.5, lid: 0.45, tail: 0.9, cock: 0.75, crest: -0.2, door: 1, key: 0.04 }, 6); emit('giant', this, 'hatch', this.pos); return; }
    const s = this.side; yield* this.wait(0.6, (q) => this.pose({ alt: lerp(3.4, 1.8, q * q), pitch: lerp(0.8, 1.0, q), roll: 0.55 * s * Math.sin(q * 7) * (1 - q), dih: 0.9 * (1 - q), amp: 0.3, beat: 2.6, land: smooth(0.7, 1, q), sit: q, whirl: 1, limp: 0.4, brow: -0.8, cock: 0.95 * q, fold: 0 }, 11)); this.pose(SPLAT, 13); yield* this.wait(0.14); emit('giant', this, 'thud', this.pos); this.quake(1.1); this.q.jolt(4); this.bits(this.pos.x, this.pos.z, 34, 8, this.dust, 0.8); this.chips(this.pos, 16, 7); emit('giant', this, 'hatch', this.pos); this.q.rate = 5;
  }
  protected *up(): Act { if (!this.q.goal.limp) return; emit('giant', this, 'boing', this.pos, 0.6); if (!this.loose) { yield* this.wait(0.55, (q) => { this.rail(this.out); this.pose({ alt: 2.9, pitch: lerp(0.8, 0.4, q), crane: 1.1, ext: 0.4 * Math.sin(q * Math.PI), crest: 1, roll: 0.14 * Math.sin(q * 26) * (1 - q) }, 11); }); return; } yield* this.wait(0.8, (q) => this.pose({ alt: lerp(1.9, 3.3, q * q), pitch: lerp(0.9, 0.62, q), land: 1 - smooth(0.25, 0.6, q), sit: 1 - q, fold: 0, dih: 0.35, amp: 0.62 * smooth(0, 0.3, q), beat: 1.9, crest: 1 }, 9)); }
  *fall(): Act { this.off(); this.stop(); this.q.lureW = 0; this.gaze(false); yield* this.wait(2.3, (q) => { const u = smooth(0.45, 0.95, q); this.pose({ ...SPLAT, limp: 1 - u, whirl: 1 - smooth(0.3, 0.6, q), mood: lerp(-1, 1, u), lid: lerp(0.5, 0.1, u), brow: -0.9, crest: 0.3 * u, chick: 1.1 * smooth(0.25, 0.4, q), crane: lerp(0.9, 1.1, u) }, 6); }); }

  // ---- a small clock, a small door, and what is behind it
  /** A picture taken from there, of that, both as seen from the middle of the floor. */
  private look(x: number, up: number, z: number, lx: number, lup: number, lz: number, fov: number, blend = 0) { const S = this.shot, T = G.tower, y = stage.y; T.out(x, y + up, z, S.pos); T.out(lx, y + lup, lz, S.look); S.fov = fov; if (blend >= 0) G.cam.to(S, blend); }
  protected stage() { super.stage(-IN - DOOR); }
  *intro(): Act {
    const T = G.tower, S = this.shot, y = stage.y, h = G.player.human, F = G.fx, W = SITE.yaw; let n = 0, tick = 0.12; this.loose = false; this.arm.mend(); this.ajar = this.gate = 0; this.rail(IN, W); this.pose(TUCK, 30); this.gaze(false); this.stage(); h.look = T.out(0, y + 5, DOOR);
    // it says a minute to four. It has said so for years
    this.look(1.5, 6.7, -8.8, 0, 8.45, DOOR, 34); let four = false; T.wrong = -1; yield* this.wait(2.3, (q, dt) => { T.out(1.5 - 0.5 * q, y + 6.7 + 0.5 * q, -8.8 - 1.0 * q, S.pos); if (!four && (tick -= dt) < 0) { tick = 0.5; emit('giant', this, 'tick', this.door, n++); } if (!four && q > 0.4) T.wrong = -1 + 0.28 * Math.max(0, Math.sin(q * 60)); if (q > 0.7 && !four) { four = true; T.wrong = 0; emit('giant', this, 'hour', this.door); this.quake(0.25, this.door); } });
    // somebody is at home
    this.look(0.75, 1.45, -9.2, 0.1, 3.3, DOOR - 2, 42); emit('giant', this, 'creak', this.door); this.doors(0.22, 2.6); yield* this.wait(2.3, (q, dt) => { if (q > 0.34) this.doors(0.56, 5); this.rail(lerp(IN - 0.5, -3.0, ease(clamp((q - 0.36) / 0.5))), W); this.gaze(q > 0.5); this.pose({ ...TUCK, alt: 2.75, crane: 0.95, lid: q < 0.2 ? 1 : q > 0.66 && q < 0.71 ? 1 : 0.2, brow: q > 0.76 ? 1 : 0.2, mood: -1, tilt: 0.35 * smooth(0.55, 0.68, q) }, 9); this.charge = 1.8 * smooth(0.16, 0.3, q); if ((tick -= dt) < 0 && q < 0.85) { tick = 0.5; emit('giant', this, 'tick', this.door, n++); } });
    // and not used to waiting any longer than it has to
    const nose = 9.0; this.look(4.7, 1.45, 1.5, 0.1, 1.95, -2.3, 50); this.doors(1, 60); this.gaze(false); emit('giant', this, 'slam', this.door); emit('giant', this, 'lunge', this.door); h.feel('surprise', 2.6); yield* this.wait(0.3, (q) => { this.rail(lerp(IN, nose + 0.9, 1 - (1 - q) ** 2.4), W); this.pose({ ...DART, pitch: -0.2 }, 40); });
    this.q.knock(Math.sin(W) * 5, 2, Math.cos(W) * 5); emit('giant', this, 'boing', this.pos, 1); this.quake(0.9); this.nose(HEAD); for (let i = 0; i < 16; i++) F.add({ x: HEAD.x + (F.rand() - 0.5) * 2, y: y + 0.4 + 2 * F.rand(), z: HEAD.z + (F.rand() - 0.5) * 2, vx: Math.sin(W) * (7 + 6 * F.rand()), vz: Math.cos(W) * (7 + 6 * F.rand()), size: 0.8, life: 0.4, kind: 8, hex: '#fff3cf', a: 0.6, wind: 0, drag: 1 });
    yield* this.wait(1.5, (q) => { this.rail(nose + 0.9 * (1 - ease(clamp(q * 4))) + 0.12 * Math.sin(q * 22) * (1 - q)); this.gaze(q > 0.4); this.pose({ alt: 2.35, sit: 0.9, pitch: -0.12, crane: 0.1, firm: 0.12, ext: 0.1, lid: q > 0.55 && q < 0.62 ? 1 : 0, tilt: 0.55 * smooth(0.5, 0.7, q), brow: 0.1, low: 0, mood: lerp(1, -1, smooth(0.3, 0.8, q)), crest: 0.9 }, 9); });
    // this, for the record, is what it sounds like
    this.look(-6.6, 0.8, 4.6, 0.2, 3.9, -7.2, 62); this.gaze(false); emit('giant', this, 'inhale', this.pos); yield* this.wait(0.5, (q) => { this.rail(lerp(nose, nose - 2, ease(q))); this.pose({ alt: 3.0, pitch: 0.85, crane: 1.4, ext: 0.5, nod: -0.35, lid: 0.6, crest: 1, tail: 0.8, cock: 0.6 }, 9); });
    for (const k of [0, 1]) { emit('giant', this, 'cuckoo', this.pos, k); if (k) { emit('giant', this, 'roar', this.pos); emit('giant', this, 'card', this.pos); this.quake(1); } this.face(HEAD); for (let i = 0; i < 1 + k; i++) F.add({ x: HEAD.x, y: HEAD.y, z: HEAD.z, size: 1, grow: 14 + 5 * i, life: 0.5, kind: 6, hex: SPARK[i + k], a: 0.6, wind: 0, drag: 0 }); const p = this.ahead(1, 0, Q); this.wave(p.x, p.z, 34, {}, 12, '#ffd9a0', 0.6); yield* this.wait(k ? 2.3 : 0.44, (q) => { this.charge = 1; this.pose({ alt: 3.05, pitch: k ? 0.42 : 0.55, crane: k ? lerp(0.6, 0.95, q) : 1.0, ext: 0.45, jaw: k ? (q < 0.5 ? 1 : 0.15) : 1, nod: k ? 0.2 : -0.25, crest: 1, tail: 1, cock: 0.7, brow: 1, fold: 1 - 0.07 * (1 - q), key: 2 }, 13); if (k && q > 0.5) this.gaze(true); }); }
    h.look = null; yield* this.wait(0.2, () => this.pose({}, 6));
  }
}
