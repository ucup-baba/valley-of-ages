import * as THREE from 'three';
import { BAR, WHEN } from '../audio/clock';
import { emit, G } from '../core/g';
import { clamp, col, ease, easeOut, lerp, smooth, TAU } from '../core/math';
import { rng } from '../core/rng';
import { save, setFlag, visiting, writeSave } from '../core/state';
import type { Human, Pose } from '../actors/human';
import type { Npc } from '../actors/npc';
import { U } from '../render/uniforms';
import { HOME } from '../text/tower';
import { CAKE, PLATES, slice, TOP } from '../world/cake';
import { drawn, model } from '../world/eraworld';
import { HOUSE, houseAt } from '../world/era2';
import { Kitchen, ROOM } from '../world/kitchen';
import type { XZ } from '../world/layout';
import { cup } from '../world/props';
import type { Tower } from '../world/tower';
import { SITE } from '../world/tower/kit';
import type { Minute } from '../world/tower/minute';
import type { LateBird } from './bouts/cuckoo';
import { DARK, type Card, type View } from './ending';
import { after } from './interact';
import type { Player } from './player';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A = V(), B = V(), C = V(), M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(); type V3 = THREE.Vector3; type At = [number, number, number];
/** The table in the garden, measured from its own middle: to the right, and towards the gate. */
const TAB = houseAt(5.6, 8.8), COS = Math.cos(HOUSE.yaw), SIN = Math.sin(HOUSE.yaw), tab = (x: number, z: number): XZ => [TAB[0] + COS * x + SIN * z, TAB[1] - SIN * x + COS * z];
/** Who sits where. */
const MINE: XZ = [0.95, 0.35], HERS: XZ = [-0.35, -0.95], CATS: XZ = [-0.8, 0.6], to = ([x, z]: XZ) => { const [a, b] = tab(x, z); return Math.atan2(TAB[0] - a, TAB[1] - b); };
/** Where each of the eleven sits down among the tea things, and how far above the cloth. The last three stay longest. */
const PERCH: At[] = [[-0.54, 0, -0.17], [-0.28, 0, 0.0], [-0.12, 0, -0.24], [0.0, 0, 0.47], [0.13, 0, 0.27], [0.24, 0, 0.07], [0.06, 0, -0.53], [-0.33, 0, 0.42], [-0.56, 0, 0.02], [0.06, 0.205, -0.08], [-0.45, 0.083, -0.06]];
const SMALL = 0.44, N = 11, GILT = '#ffe08a';
/** How far the mouth is open, for somebody who has something to say between two moments. */
const chat = (t: number, a: number, b: number) => (t < a || t > b ? 0 : clamp(0.42 + 0.4 * Math.sin(t * 12.5) + 0.3 * Math.sin(t * 7.3 + 1)) * smooth(a, a + 0.15, t) * (1 - smooth(b - 0.2, b, t)));
/** What somebody is asked to do with themselves for the length of a picture. */
class Part {
  look: V3 | null = null; talk = 0; brow = 0; /** Where the wrists go, out in the valley, and which way the elbows point. */ l: V3 | null = null; r: V3 | null = null; elbow: At = [0.35, -0.9, -0.35]; more: ((P: Pose) => void) | null = null;
  rest() { this.look = this.l = this.r = this.more = null; this.talk = this.brow = 0; this.elbow = [0.35, -0.9, -0.35]; return this; }
  readonly play = (P: Pose, h: Human) => { this.more?.(P); const [x, y, z] = this.elbow; if (this.l) { this.reach(h, this.l, P.hl); P.el.set(x, y, z); } if (this.r) { this.reach(h, this.r, P.hr); P.er.set(-x, y, z); } h.look = this.look; h.talk = this.talk; h.brow = this.brow; };
  /** The animator counts from between the shoulders. */
  private reach(h: Human, w: V3, o: V3) { o.copy(w).applyMatrix4(M4.copy(h.root.matrixWorld).invert()).sub(h.back.position).applyQuaternion(Q4.copy(h.back.quaternion).invert()); o.y -= 0.15; }
}
/** The afternoon with eleven minutes more in it. The bird goes home, the minutes come to tea, and then somebody puts the clock back. */
export class Homecoming {
  private kit = new Kitchen(); private set: THREE.Group | null = null; private bits: THREE.Object3D[] = []; private mug!: THREE.Object3D; private me = new Part(); private pen = new Part(); private done = new Set<string>(); private up = false; private steam = 0;
  private get host(): Npc { return G.cast.people.penhallow; }
  private get list(): Minute[] { return G.climb.trial.minutes.list; }
  /** Height of the garden there. */ private get y() { return G.terrain.h(...TAB) as number; }
  /** Something that happens once in a picture. */
  private at(k: string, t: number, when: number, f: () => void) { if (t >= when && !this.done.has(k)) { this.done.add(k); f(); } }
  private gar(x: number, y: number, z: number): At { const [a, b] = tab(x, z); return [a, this.y + y, b]; }
  private spot(x: number, y: number, z: number, o = V()) { const [a, b] = tab(x, z); return o.set(a, this.y + y, b); }
  private room(x: number, y: number, z: number): At { const p = this.kit.at(x, y, z); return [p.x, p.y, p.z]; }

  private build() {
    if (this.set) return; const s = (this.set = new THREE.Group()), r = rng(411); s.position.set(TAB[0], this.y, TAB[1]); s.rotation.y = HOUSE.yaw; for (let i = 0; i < 2; i++) { const o = model((g) => slice(g, 0), r); this.bits.push(o); s.add(o); } G.r.scene.add(s); this.mug = drawn(cup, rng(31)); this.mug.scale.setScalar(1.3); G.r.scene.add(this.mug); this.kit.build();
  }
  /** Before the first picture. */
  begin() { this.build(); G.climb.posed = true; this.host.part = this.pen.rest().play; (G.player as Player).part = this.me.rest().play; this.host.human!.feel('calm'); this.set!.visible = this.mug.visible = false; this.done.clear(); }
  /** Everything back on its shelf. */
  strike() {
    const P = G.player as Player, n = this.host, c = G.climb; if (this.up) c.visit(false); this.up = false; this.outdoors(); this.set!.visible = this.mug.visible = false; n.part = P.part = null; n.floor = n.want = null; n.place(...houseAt(4.0, 8.25), HOUSE.yaw + 0.15); n.human!.look = P.human.look = null; n.human!.talk = P.human.talk = 0; P.human.feel('calm'); n.human!.feel('calm');
    const k = G.cast; k.eyed = null; k.swat = 0; k.seatCat(...houseAt(7.43, 8.64), HOUSE.yaw + 0.7); c.trial.minutes.clear(); c.posed = false;
  }
  /** After the last, or whenever somebody has seen enough: it all happened, whichever way. */
  end() {
    this.strike(); if (!save.f.homed) { this.homed(); save.stats.tea++; } G.climb.settle(); for (const e of G.world.eras) e.refresh(); save.era = 2; save.inMachine = false; writeSave(); emit('homed'); after(3.5, () => G.story.think('towerHigh'));
  }

  // -------------------------------------------------------------------------------------------- the pictures
  cards(): Card[] {
    const T = G.tower as Tower, y = SITE.y0 + 10 * SITE.H, up = (a: number, b: number, c: number): At => { const p = T.out(a, y + b, c, V()); return [p.x, p.y, p.z]; }, g = (a: number, b: number, c: number) => this.gar(a, b, c), k = (a: number, b: number, c: number) => this.room(a, b, c);
    // a picture is as long as its music is, and the dark before it is part of the last bar
    const long = (bars: number) => bars * BAR - DARK - 0.02, card = (t: Card['t'], v: (Omit<View, 'e' | 'abs' | 'sec'> & { bars: number })[], mark?: Card['mark']): Card => ({ t, mark, sec: v.reduce((s, q) => s + long(q.bars), 0), v: v.map(({ bars, ...q }) => ({ ...q, sec: long(bars), e: 2, abs: true, run: () => { this.done.clear(); q.run?.(); /* everybody is in their place before the light goes up */ const P = G.player as Player; for (let i = 0; i < 14; i++) { q.tick?.(0, 1 / 60); if (q.me) P.update(1 / 30); this.host.update(1 / 30); } this.done.clear(); } })) });
    return [
      card(HOME.open, [{ bars: 4, a: up(8.2, 2.7, 0.4), b: up(6.2, 2.1, -3.2), at: up(0.2, 3.7, -12.6), to: up(-0.4, 3.0, -15.4), fov: [52, 45], run: () => this.terrace(), tick: (t) => this.at('go', t, 0.7, () => (G.climb.bird as LateBird).homeward()) }]),
      card(HOME.give, [{ bars: 4, me: true, a: g(1.3, 1.95, 3.3), b: g(0.62, 1.62, 2.5), at: g(0.04, 0.98, -0.1), to: g(-0.02, 0.87, -0.1), fov: [41, 36], run: () => this.sit(), tick: (t) => this.give(t) }]),
      card(HOME.ask, [{ bars: 3, a: g(1.24, 1.27, 0.06), b: g(1.1, 1.23, -0.02), at: g(-0.27, 1.07, -0.84), fov: [31, 28], run: () => this.sit(), tick: (t) => this.ask(t) }]),
      card(HOME.spend, [{ bars: 5, me: true, a: g(-2.5, 1.95, 1.7), b: g(-2.05, 1.7, 2.0), at: g(0.08, 0.98, -0.16), fov: [42, 38], run: () => this.sit(), tick: (t, dt) => this.spend(t, dt) }]),
      card(HOME.last3, [{ bars: 5, me: true, a: [-41.35, this.y + 1.0, -25.5], b: [-41.15, this.y + 0.86, -25.0], at: [-40.7, this.y + 4.5, -14], to: [-40.6, this.y + 5.1, -14], fov: [62, 64], run: () => this.sit(), tick: (t) => this.last(t) }]),
      card(HOME.back, [{ bars: 5 / 3, a: k(-1.2, 1.62, 1.95), b: k(-1.02, 1.6, 1.68), at: k(0.34, 1.4, 0.3), to: k(0.28, 1.46, 0.3), fov: [44, 41], run: () => this.indoors(), tick: (t, dt) => this.open(t, dt) }, { bars: 10 / 3, a: k(-0.36, 1.74, 1.02), b: k(-0.3, 1.74, 0.92), at: k(0.015, 1.715, 0.17), fov: [35, 33], run: () => this.indoors(), tick: (t, dt) => this.wind(t, dt) }]),
      card(HOME.why, [{ bars: 2, me: true, a: k(0.02, 1.5, 3.15), b: k(0.04, 1.49, 2.85), at: k(0.04, 1.42, 0.5), fov: [43, 41], run: () => { this.indoors(true); }, tick: (t, dt) => this.say(t, dt) }, { bars: 4, a: [-37.4, 10.6, -37.4], b: [-39.2, 12.4, -41.5], at: [-52, 27, 14], to: [-52, 40, 24], fov: [58, 63], run: () => this.off(), tick: (t) => this.fly(t) }]),
      card(HOME.last, [{ bars: 5, me: true, a: [-41.2, 6.4, -26.4], b: [-19, 43, -104], at: [-40.6, 10.2, -12], to: [-37.5, 69, 58], fov: [62, 60], run: () => { this.outdoors(); this.sit(); for (const q of this.list) q.s = 0; }, tick: (t) => this.after(t) }], 'minute'),
    ];
  }
  /** Eleven, and they do as they are told. */
  private muster() { if (this.list.length !== N || this.list[0].st !== 'set') G.climb.trial.minutes.cast(N, this.spot(0, 1.4, 0)); }
  /** Up on the terrace, where somebody lives. */
  private terrace() { this.up = true; G.climb.visit(true); this.list.length = 0; (G.climb.bird as LateBird).outside(); G.r.staticDirty = true; }
  /** Everybody to the table: the cat has a chair as well. */
  private sit() {
    if (this.up) { this.up = false; G.climb.visit(false); } const P = G.player as Player, h = (p: XZ) => G.terrain.h(...tab(...p)) as number, [mx, mz] = tab(...MINE), my = to(MINE), n = this.host; P.place(mx, mz, my, h(MINE)); P.sit({ pos: V(mx, h(MINE), mz), yaw: my, h: 0.46 }); P.t = 1; n.floor = null; n.place(...tab(...HERS), to(HERS), 0.46); n.want = to(HERS); n.rt = 12.6; this.me.rest(); this.pen.rest(); const k = G.cast; k.eyed = null; k.swat = 0; k.seatCat(...tab(...CATS), to(CATS), 0.46);
    this.muster(); for (const [i, q] of this.list.entries()) { this.spot(PERCH[i][0], TOP + PERCH[i][1] + 0.125 * SMALL, PERCH[i][2], q.p); q.from.copy(q.p); q.s = SMALL; q.rest = 1; }
    this.set!.visible = true; for (const [i, b] of this.bits.entries()) { b.visible = true; b.scale.setScalar(1); b.position.set(...CAKE); b.rotation.set(0, ((7 + i) / 8) * TAU, 0); } G.r.staticDirty = true;
  }
  private seat(i: number, o: V3) { return this.spot(PERCH[i][0], TOP + PERCH[i][1] + 0.125 * SMALL, PERCH[i][2], o); }
  /** One after another they come down out of the air and fold their wings. */
  private give(t: number) {
    const L = this.list, [mx, mz] = tab(0.7, 0.22); let now = N - 1; for (let i = 0; i < N; i++) {
      const q = L[i], last = i === N - 1, ti = last ? 5.5 : 0.25 + (WHEN[i] * BAR) / 6, u = clamp((t - ti) / (last ? 1.5 : 1.15)), e = ease(u), a = t * 1.7 + (i / N) * TAU, r = last ? 0.55 : 0.5, s = this.seat(i, A), y0 = this.y; B.set(mx + Math.sin(a) * r, y0 + 1.72 + 0.12 * (i % 3) + 0.05 * Math.sin(t * 2.2 + i), mz + Math.cos(a) * r); if (last) B.set(TAB[0] + Math.sin(t * 1.9) * 0.4, y0 + 1.16 + 0.1 * Math.sin(t * 3.1), TAB[1] + Math.sin(t * 1.35 + 1) * 0.34);
      q.p.lerpVectors(B, s, e); q.p.y += Math.sin(u * Math.PI) * 0.12; q.s = lerp(0.62, SMALL, e); q.rest = smooth(0.8, 1, u); q.fright = last ? 0.35 * (1 - u) : 0; if (u < 1 && i < now) now = i; this.at('l' + i, t, ti + (last ? 1.5 : 1.15), () => { emit('home', 'land', i); G.fx.burst(4, { x: s.x, y: s.y - 0.04, z: s.z, vy: 0.35, size: 0.035, grow: 0.03, life: 0.6, kind: 5, hex: GILT, a: 0.9, drag: 1.5, spin: 4 }, 0.05, 0.4); });
    }
    const eye = t > 7 ? L[N - 1].p : L[now].p, out = smooth(0.1, 0.9, t) * (1 - smooth(5.0, 5.8, t)), m = this.me, p = this.pen; m.look = eye; m.more = (P) => { P.spine += 0.1 * out; }; m.l = out > 0.02 ? this.spot(lerp(0.78, 0.5, out), lerp(0.62, 1.02 + 0.03 * Math.sin(t * 5.4), out), lerp(0.42, 0.4, out)) : null; m.elbow = [0.7, -0.7, -0.4]; m.brow = 0.3; if (m.l) { const f = m.more; m.more = (P) => { f(P); P.gl = 0.05; P.wl += 1.5 * out; }; } this.at('h', t, 0.2, () => (G.player as Player).human.feel('happy', 7));
    p.look = eye; p.brow = 0.6; p.more = (P) => { P.spine += 0.1 * smooth(1.2, 2.2, t); P.headR = 0.06 * Math.sin(t * 0.9); }; this.at('s', t, 1.2, () => this.host.human!.feel('surprise', 2.4)); this.at('c', t, 3.8, () => this.host.human!.feel('curious', 5)); const k = G.cast; k.eyed = L[N - 1].p; k.swat = smooth(7.15, 7.35, t) * (1 - smooth(7.7, 7.95, t)); if (t > 7.3) { const w = clamp((t - 7.3) / 0.45); L[N - 1].p.y += Math.sin(w * Math.PI) * 0.09; L[N - 1].rest = 1 - Math.sin(w * Math.PI); }
  }
  /** One of them has come to be looked at. */
  private ask(t: number) {
    const q = this.list[2], n = this.host, h = n.human!, p = this.pen, u = smooth(0.1, 1.2, t), s = this.seat(2, A); n.head(B); const f = 0.35 - 0.03 * smooth(3.2, 3.8, t); C.set(B.x + Math.sin(n.yaw - 0.1) * f, B.y - 0.045 + 0.02 * Math.sin(t * 2.6) * (1 - smooth(3.6, 4.2, t)), B.z + Math.cos(n.yaw - 0.1) * f); q.p.lerpVectors(s, C, u); q.rest = 1 - smooth(0, 0.15, t) + smooth(3.9, 4.4, t); q.s = SMALL * lerp(1, 0.9, u); q.fright = 0.2;
    p.look = u > 0.1 ? q.p : s; p.brow = lerp(0.9, 0.3, smooth(3.4, 4.4, t)); p.talk = chat(t, 0.9, 1.7) + chat(t, 2.0, 3.3); p.more = (P) => { P.spine += 0.06 - 0.1 * smooth(0.6, 1.2, t) * (1 - smooth(2.6, 3.4, t)); P.headR = 0.12 * smooth(1.8, 2.4, t); P.gr = 0.4; }; // a hand to sit on
    const g = smooth(2.9, 3.8, t); p.r = g > 0.01 ? C.clone().add(V(-Math.sin(n.yaw) * 0.015, -0.128, -Math.cos(n.yaw) * 0.015)).lerp(this.spot(-0.42, 0.72, -0.72, V()), 1 - g) : null; p.elbow = [0.5, -1, -0.15]; this.at('q', t, 0.3, () => h.feel('curious', 3)); this.at('p', t, 4.2, () => { h.feel('happy', 4); emit('home', 'land', 11); }); G.cast.eyed = null;
  }
  /** Eight of them are had, one after another, and go off like that. */
  private spend(t: number, dt: number) {
    const L = this.list, n = this.host, m = this.me, p = this.pen, now = V(); for (let i = 0; i < 8; i++) {
      const q = L[i], ti = 0.6 + (i * BAR) / 2, u = clamp((t - ti) / 2.0), e = easeOut(u), s = this.seat(i, A), a = u * 5 + i; q.p.set(s.x + Math.sin(a) * 0.1 * u, s.y + 0.95 * e, s.z + Math.cos(a) * 0.1 * u); q.rest = 1 - smooth(0, 0.16, u); q.s = SMALL * (1 - smooth(0.66, 0.98, u)); if (u > 0 && u < 1) now.copy(q.p);
      this.at('r' + i, t, ti, () => emit('home', 'rise', i)); this.at('g' + i, t, ti + 1.5, () => { emit('home', 'had', i); G.fx.burst(12, { x: q.p.x, y: q.p.y, z: q.p.z, vy: 0.5, size: 0.06, grow: 0.02, life: 1.1, kind: 5, hex: GILT, a: 1, drag: 1.3, spin: 3 }, 0.06, 0.8); G.fx.add({ x: q.p.x, y: q.p.y, z: q.p.z, vy: 0.12, size: 0.24, grow: 0.5, life: 0.7, kind: 2, hex: GILT, a: 0.8 }); });
    }
    for (const [i, b] of this.bits.entries()) { const t0 = 1.6 + i * 1.5, u = clamp((t - t0) / 0.7), e = ease(u), [px, py, pz] = PLATES[i], a0 = ((7 + i) / 8) * TAU, a1 = i ? 2.4 : 0.6; b.rotation.y = lerp(a0, a1, e); const eat = t < t0 + 1.9 ? 1 : t < t0 + 3.2 ? 0.68 : t < t0 + 4.4 ? 0.36 : 0; b.visible = eat > 0; b.scale.set(1, 1, Math.max(eat, 0.01)); b.position.set(lerp(CAKE[0], px - Math.sin(a1) * 0.07, e), lerp(CAKE[1], py, e) + Math.sin(u * Math.PI) * 0.17, lerp(CAKE[2], pz - Math.cos(a1) * 0.07, e)); this.at('b' + i, t, t0, () => emit('home', 'cake')); }
    // Penhallow has a cup of their own, and a clock in the wrist for it
    this.at('cup', t, 0, () => { n.rt = 6.0; }); const q0 = 6 + t, sip = smooth(6, 6.8, q0) * (1 - smooth(11, 12, q0)), lift = smooth(7.2, 7.9, q0) * (1 - smooth(9.2, 9.9, q0)); p.more = (P) => { P.hl.lerp(A.set(0.05, -0.36, 0.2), sip); P.hr.lerp(A.set(lerp(-0.1, -0.03, lift), lerp(-0.26, 0.05, lift), lerp(0.26, 0.17, lift)), sip); P.headP -= 0.1 * lift; const w = smooth(6.2, 6.7, t) * (1 - smooth(8.6, 9.2, t)); P.hr.lerp(A.set(-0.24, -0.16 + 0.05 * Math.sin(t * 6), 0.3), w); P.gr = lerp(P.gr, 0.05, w); P.wr += 0.7 * w; };
    const mine = n.human!.headTop.getWorldPosition(V()), hers = (G.player as Player).human.headTop.getWorldPosition(V()), M = smooth(4.4, 5.0, t) * (1 - smooth(8.4, 9.0, t)), S = smooth(5.6, 6.1, t) * (1 - smooth(7.4, 7.9, t)); mine.y -= 0.16; hers.y -= 0.16; p.look = t < 0.7 || (t > 9.2 && now.y) ? (now.y ? now : hers) : hers; m.look = t > 3.0 && t < 3.6 && now.y ? now : mine; m.talk = chat(t, 0.5, 1.9) + chat(t, 2.7, 4.2) + chat(t, 9.3, 10.2); p.talk = chat(t, 4.3, 5.6) + chat(t, 6.1, 7.2) + chat(t, 7.6, 9.0); this.at('j', t, 5.4, () => { (G.player as Player).human.feel('joy', 3.5); n.human!.feel('happy', 5); });
    const talk = m.talk ? 1 : 0; m.more = (P) => { const w = talk * (1 - M); P.hl.lerp(A.set(0.27, -0.13 + 0.05 * Math.sin(t * 7), 0.28), 0.85 * w); P.gl = lerp(P.gl, 0.05, w); P.hr.lerp(A.set(lerp(-0.1, -0.025, S), lerp(-0.3, 0.06, S), lerp(0.27, 0.165, S)), M); P.er.lerp(A.set(-0.8, -0.6, -0.2), M); P.gr = lerp(P.gr, 0.8, M); P.headP -= 0.12 * S; };
    this.mug.visible = M > 0.35; if (this.mug.visible) { const h = (G.player as Player).human, s = Math.sin(h.yaw), c = Math.cos(h.yaw); this.mug.position.copy(h.handR.position).applyMatrix4(h.root.matrixWorld); this.mug.position.x += s * 0.03 + c * 0.03; this.mug.position.z += c * 0.03 - s * 0.03; this.mug.position.y -= 0.03; this.mug.rotation.set(0, h.yaw, 0); this.mug.rotateX(-0.75 * S); if ((this.steam -= dt) < 0) { this.steam = 0.24; const o = this.mug.position; G.fx.add({ x: o.x, y: o.y + 0.1, z: o.z, vy: 0.2, size: 0.045, grow: 0.09, life: 1.2, hex: '#ffffff', a: 0.36, wind: 0.15 }); } }
    this.at('nap', t, 0.1, () => G.cast.cat.set('nap', 60)); G.cast.eyed = null;
  }
  /** Three are left over, for nothing. */
  private last(t: number) {
    const L = this.list, o = this.spot(0.0, 1.72, 0.0); for (let i = 0; i < N; i++) { const q = L[i], j = i - 8; if (j < 0) { q.s = 0; continue; } const a = t * 0.42 + (j / 3) * TAU; q.p.set(o.x + Math.sin(a) * 0.3, o.y + 0.07 * Math.sin(t * 1.1 + j * 2.1), o.z + Math.cos(a) * 0.3); q.s = 0.78; q.rest = 0.3; this.at('w' + Math.floor(t * 5) + j, 1, 0, () => G.fx.add({ x: q.p.x, y: q.p.y, z: q.p.z, vy: 0.05, size: 0.3, grow: 0.12, life: 1.3, kind: 2, hex: '#ffcf6a', a: 0.3 })); } this.eaten();
    const m = this.me, p = this.pen, w = smooth(4.6, 6.2, t), far = V(SITE.x, 60, SITE.z); m.look = p.look = V().lerpVectors(o, far, 0.0 + 0.04 * w); m.more = (P) => { P.spine -= 0.07; P.headR = 0.1; }; p.more = (P) => { P.spine -= 0.04; P.headR = -0.08; }; this.at('f', t, 0, () => { (G.player as Player).human.feel('calm'); this.host.human!.feel('happy', 12); }); G.cast.eyed = o;
  }
  private eaten() { for (const b of this.bits) b.visible = false; }

  // -------------------------------------------------------------------------------------------- indoors
  /** In the kitchen, at ten to whatever it likes. */
  private indoors(two = false) {
    const K = this.kit, n = this.host, P = G.player as Player; K.show(true); if (!G.dynCols.includes(K.floor)) G.dynCols.push(K.floor); this.set!.visible = this.mug.visible = false; G.world.apply(G.s); const s = ROOM.sun, c = Math.cos(ROOM.yaw), z = Math.sin(ROOM.yaw); for (const [u, hex] of [[U.uSunCol, '#ffdba4'], [U.uShade, '#c79f80'], [U.uSky, '#e6c9a2'], [U.uGlow, '#ffc27a']] as const) u.value.copy(col(hex)); U.uFogD.value = 0; U.uSunDir.value.set(s.x * c + s.z * z, s.y, -s.x * z + s.z * c); this.pen.rest(); this.me.rest(); n.floor = ROOM.y; n.rt = 12.6;
    const p = two ? K.at(0.52, 0, 0.86) : K.at(0.4, 0, 0.66); n.want = ROOM.yaw + (two ? -0.85 : -2.62); n.place(p.x, p.z, n.want); if (two) { const q = K.at(-0.5, 0, 0.92); P.place(q.x, q.z, ROOM.yaw + 0.8, q.y); } this.muster(); for (const q of this.list) { q.s = 0; q.rest = 0; } G.cast.eyed = null; G.r.staticDirty = true;
  }
  private outdoors() { if (!this.kit.group.visible) return; this.kit.show(false); const l = G.dynCols as unknown[], i = l.indexOf(this.kit.floor); if (i >= 0) l.splice(i, 1); this.host.floor = null; G.world.apply(G.s); G.r.staticDirty = true; }
  /** The wrist, for a hand that is to touch `x, y, z` in that room. */
  private touch(x: number, y: number, z: number) { return this.kit.at(x + 0.026, y - 0.062, z + 0.075); }
  /** The glass first. */
  private open(t: number, dt: number) {
    const K = this.kit, p = this.pen, g = smooth(1.35, 2.2, t), a = g * 2.1, h = smooth(0.15, 1.2, t), m = smooth(2.3, 3.1, t); K.minute = 21; K.glass = g; K.update(dt); const knob = this.touch(0.112 - 0.2285 * Math.cos(a), ROOM.clock.y, 0.1855 + 0.2285 * Math.sin(a)), tip = this.tip(21), low = K.at(0.2, 1.05, 0.42); p.l = low.lerp(knob, h).lerp(tip, m); p.look = K.at(0, ROOM.clock.y, 0.18); p.more = (P) => { P.gl = lerp(0.3, 0.7, h); P.spine += 0.03; }; this.at('f', t, 0.2, () => this.host.human!.feel('calm')); this.at('o', t, 1.4, () => emit('home', 'glass'));
  }
  /** Where the long hand ends, with a finger under it. */
  private tip(m: number) { const a = (m / 60) * TAU; return this.touch(Math.sin(a) * 0.078, ROOM.clock.y + Math.cos(a) * 0.078, 0.19); }
  /** Back by eleven, and out they come again. */
  private wind(t: number, dt: number) {
    const K = this.kit, p = this.pen, L = this.list, step = BAR / 6, t0 = 0.1 * step + step, n = clamp((t - t0) / step, 0, N), k = Math.floor(n), f = n - k; K.minute = 21 - (k + (k < N ? smooth(0.5, 1, f) : 0)); const fin = t0 + N * step, on = t - fin; K.glass = 1; K.door = smooth(0.2, 0.36, on) * (1 - smooth(2.0, 2.3, on)); K.peek = on > 0.34 && on < 1.95 ? 1 : 0; const call = (b: number) => (on > b && on < b + 0.34 ? Math.sin(((on - b) / 0.34) * Math.PI) : 0), c = call(0.665) + call(1.19); K.jaw = c; K.nod = c; K.update(dt);
    this.at('d', on, 0.2, () => emit('home', 'hatch')); this.at('c1', on, 0.665, () => emit('home', 'cuckoo', 0)); this.at('c2', on, 1.19, () => emit('home', 'cuckoo', 1)); this.at('s', on, 2.2, () => emit('home', 'shut'));
    const away = smooth(0.0, 0.7, on); p.l = this.tip(K.minute).lerp(K.at(0.34, 1.12, 0.5), away); p.look = K.at(0, ROOM.clock.y + (on > 0.3 ? 0.2 : 0), 0.18); p.more = (P) => { P.gl = 0.42; };
    for (let i = 0; i < N; i++) { const q = L[i], ti = t0 + (i + 0.9) * step, u = t - ti; if (u < 0) { q.s = 0; continue; } const a0 = ((20 - i) / 60) * TAU, e = easeOut(clamp(u / 1.1)), r = lerp(0.092, 0.27 + 0.05 * (i % 3), e), a = a0 + u * 0.85 + e * 0.6; K.at(Math.sin(a) * r * 1.35, ROOM.clock.y + 0.03 + Math.cos(a) * r * 0.86, 0.19 + e * (0.13 + 0.03 * (i % 2)), q.p); q.s = lerp(0.05, 0.24, e); q.rest = 0; q.fright = 0.7 * (1 - e); this.at('m' + i, t, ti, () => { emit('home', 'tick', i); K.at(Math.sin(a0) * 0.092, ROOM.clock.y + Math.cos(a0) * 0.092, 0.2, A); G.fx.burst(7, { x: A.x, y: A.y, z: A.z, size: 0.022, grow: 0.02, life: 0.55, kind: 5, hex: GILT, a: 1, drag: 2, spin: 4 }, 0.01, 0.35); }); }
  }
  /** The reason. */
  private say(t: number, dt: number) {
    const K = this.kit, p = this.pen, m = this.me, L = this.list, P = G.player as Player, h = this.host.human!, a = h.headTop.getWorldPosition(V()), b = P.human.headTop.getWorldPosition(V()); a.y -= 0.16; b.y -= 0.16; K.minute = 10; K.glass = 1 - smooth(0.1, 0.8, t); K.door = K.peek = 0; K.update(dt); p.look = b; m.look = t > 3 ? K.at(0, 2.05, 0.7) : a; p.talk = chat(t, 0.6, 2.7); p.brow = 0.4 * smooth(0.8, 1.4, t);
    this.at('f', t, 0, () => { h.feel('happy', 8); P.human.feel('calm'); }); this.at('j', t, 2.3, () => P.human.feel('joy', 4)); const w = smooth(0.9, 1.4, t) * (1 - smooth(2.5, 3.1, t)); p.more = (Q) => { Q.hr.lerp(A.set(-0.2, -0.2 + 0.04 * Math.sin(t * 6), 0.3), w); Q.gr = lerp(Q.gr, 0.05, w); Q.wr += 0.8 * w; Q.headR = 0.07; Q.hl.lerp(A.set(0.06, -0.4, 0.19), 1); }; m.more = (Q) => { Q.headR = -0.07 * smooth(1.5, 2.2, t); };
    for (let i = 0; i < N; i++) { const q = L[i], u = t * 0.9 + (i / N) * TAU, up = smooth(3.4, 4.4, t); K.at(Math.sin(u) * (0.62 - 0.1 * up) + 0.02, 2.03 + 0.07 * Math.sin(t * 1.7 + i * 1.9) + 0.12 * up, 0.62 + Math.cos(u) * 0.3, q.p); q.s = 0.36; q.rest = 0; }
  }

  // -------------------------------------------------------------------------------------------- and back up
  /** Out by the kitchen chimney. */
  private off() { this.outdoors(); this.sit(); this.eaten(); for (const q of this.list) { q.s = 0; q.rest = 0; } this.homed(); }
  /** Two people see the same picture, and it is the host's afternoon; but it comes to the same. */ private homed() { setFlag('homed', true, visiting()); }
  /** From the chimney to the clock, in a string, with a tail to each. */
  private fly(t: number) {
    const [cx, cz] = houseAt(3.4, -0.6), y0 = this.y + 7.9, T = G.tower as Tower, F = G.fx, L = this.list; let home = 0; for (let i = 0; i < N; i++) {
      const q = L[i], ti = 0.35 + i * 0.3, u = clamp((t - ti) / 3.4); if (t < ti || u >= 1) { q.s = 0; if (u >= 1) home++; continue; } const e = u * u * (2 - u) * 0.6 + u * 0.4, w = 1 - e, s = i % 2 ? 1 : -1, p1 = A.set(cx + s * 1.4, y0 + 15 + (i % 3) * 2.4, cz + 3), p2 = B.set(lerp(cx, SITE.x, 0.6) + s * 6, 66 + (i % 3) * 5, lerp(cz, SITE.z, 0.6)), r = 0.7 * Math.sin(u * Math.PI);
      q.p.set(w * w * w * cx + 3 * w * w * e * p1.x + 3 * w * e * e * p2.x + e * e * e * SITE.x, w * w * w * y0 + 3 * w * w * e * p1.y + 3 * w * e * e * p2.y + e * e * e * 62, w * w * w * cz + 3 * w * w * e * p1.z + 3 * w * e * e * p2.z + e * e * e * (SITE.z - 13)); q.p.x += Math.sin(u * 17 + i) * r; q.p.y += Math.cos(u * 17 + i) * r; q.s = lerp(1.1, 4.2, smooth(0, 0.6, u)); q.rest = 0; q.fright = 0.8;
      F.add({ x: q.p.x, y: q.p.y, z: q.p.z, vy: -0.3, size: lerp(0.4, 1.7, u), grow: -0.35, life: 0.8, kind: 2, hex: '#ffb52e', a: 0.3, drag: 0.6 }); if (F.rand() < 0.3) F.add({ x: q.p.x + (F.rand() - 0.5) * 0.6, y: q.p.y + (F.rand() - 0.5) * 0.6, z: q.p.z + (F.rand() - 0.5) * 0.6, vy: -0.8, size: lerp(0.3, 1.1, u), life: 1.3, kind: 5, hex: '#ffe9a8', a: 1, drag: 0.4, spin: 3 }); this.at('u' + i, t, ti, () => emit('home', 'off', i));
    }
    T.minute = 21 - home; for (let i = 0; i < home; i++) this.at('in' + i, 1, 0, () => { emit('tower', 'clonk', 10 - i); T.strike(); }); this.at('grow', t, 5.0, () => G.climb.sprout(7.5));
  }
  /** Nobody looked. */
  private after(t: number) {
    const o = this.spot(0, 1.2, 0), m = this.me, p = this.pen, a = this.host.human!.headTop.getWorldPosition(V()), b = (G.player as Player).human.headTop.getWorldPosition(V()); this.eaten(); (G.tower as Tower).minute = 10; a.y -= 0.16; b.y -= 0.16; m.look = a; p.look = b; m.talk = chat(t, 0.4, 1.5) + chat(t, 3.2, 4.6); p.talk = chat(t, 1.7, 3.0); this.at('nap', t, 0, () => { G.cast.cat.set('nap', 60); (G.player as Player).human.feel('happy', 9); }); void o; if (!G.climb.growth && !this.done.has('grown')) { this.done.add('grown'); G.climb.sprout(5); }
  }
}
