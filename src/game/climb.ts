import * as THREE from 'three';
import { emit, G, on } from '../core/g';
import { fill, type Tx } from '../core/i18n';
import { clamp, damp, ease, lerp, smooth, TAU, wrapPi } from '../core/math';
import { rng } from '../core/rng';
import { flag, setFlag, visiting, writeSave } from '../core/state';
import { settings } from '../core/settings';
import { drawUp, ofAge, owed } from '../actors/rig';
import { U } from '../render/uniforms';
import type { Col } from '../world/colliders';
import { PLAN, SITE, type Tower } from '../world/tower';
import { AGAIN, clock, FLOORS, HIGH, MOODS, PLACES, TOWER } from '../text/tower';
import { floorCard, offFloor } from '../ui/cards';
import { LateBird } from './bouts/cuckoo';
import { act, after, facing, hold } from './interact';
import type { Shot } from './camera';
import type { Player } from './player';
import { Rope, type Standing } from './roped';
import { stage } from './stage';
import { Trial } from './trials';
import { said, once } from './talk';

type V3 = THREE.Vector3; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** What is remembered of it: whether it has come yet, the next floor to be seen to, how often somebody got to the end, the highest floor so far, and how the rest of it is shuffled. */
export interface Kept { seen: boolean; at: number; won: number; best: number; seed: number }
const NEW: Kept = { seen: false, at: 1, won: 0, best: 0, seed: 0 };
export const kept = (): Kept => ({ ...NEW, ...((flag('tower') as Partial<Kept>) ?? {}) });
/** Eleven floors to a landing. There were only ever eleven, until somebody won. */
export const LANDING = 11; export const block = (f: number) => Math.floor((f - 1) / LANDING); export const isTop = (f: number) => f % LANDING === 0;
/** Text with numbers in it, in both languages. */
export const put = (t: Tx, v: Record<string, string | number>): Tx => [fill(t[0], v), fill(t[1], v)] as Tx;
/** The age storey `c` was taken from. */
export function kindOf(c: number, seed: number): number { if (c < PLAN.length) return PLAN[c]; if (c % LANDING === LANDING - 1) return 4; const r = rng(seed * 131 + c * 17 + 5); r(); let k = Math.floor(r() * 6); if (k === kindOf(c - 1, seed)) k = (k + 1 + Math.floor(r() * 5)) % 6; return k; }
/** From which storey to which the tower shows, on its way to landing `b`. */
const span = (b: number) => { const top = LANDING * b + LANDING - 1, n = 10 + Math.min(5 * b, 10); return { top, scroll: top - n }; };
export type Where = 'away' | 'there' | 'up' | 'on' | 'down';

/**
 * The clock over the lake: how it comes, how one gets up into it, how its floor goes up, and the way down again.
 * It belongs to no age, so while somebody is in there it is the valley that has to keep up.
 */
export class Climb {
  /** The other one, if there are two. */ readonly rope = new Rope(this); where: Where = 'away'; /** Which floor one is on. */ floor = 1; phase: 'rest' | 'ride' | 'trial' | 'film' = 'rest'; /** Floors done on this visit, or before it in the story: minutes on the dials. */ got = 0; /** The floor that is waiting to be done. */ next = 1; /** Solids that are nobody's age's. */ cols: Col[] = []; /** The age one came from, and goes back to. */ from = 2;
  private making: Generator<void> | null = null; /** Drawn, but the card has not been told how all of it is painted. */ private raw = false; private fledged = false; private nap = 0; private calm = 0; private q = { y0: 0, y1: 0, t: 0, T: 1, to: 1 }; private wound = 0; private disc: Col; private hoop: Col; private post: Col; private board: Col; private house: Col; private outer: Col[]; private hang = V(); private face = 0; private go = V(); private shut = 0; /** What there is to be done on the floor one is on. */ readonly trial = new Trial(() => this.cleared());
  /** Whoever lives at the top. Drawn on the way there, a sitting at a time: there is a good deal of it. */ bird: LateBird | null = null; private sitting = 0;
  constructor() {
    const { x, z, yaw } = SITE, c = Math.cos(yaw), s = Math.sin(yaw), at = (a: number, b: number) => ({ x: x + a * c + b * s, z: z - a * s + b * c });
    this.disc = { t: 'c', x, z, r: 13.9, y0: 29, y1: SITE.y0, surf: 'wood', tag: 'tower', noCam: true }; this.hoop = { t: 'o', x, z, r: 13.0, y0: 0, y1: 999, noStand: true, noCam: true }; this.post = { t: 'c', ...at(-4.4, 11.7), r: 0.5, y0: 30, y1: 31.6, noStand: true, noCam: true };
    this.board = { t: 'b', ...at(0, 15.3), hx: 0.62, hz: 2.3, c, s, y0: 29.8, y1: 30.08, surf: 'wood', noCam: true }; this.house = { t: 'b', ...at(0, -20), hx: 6.0, hz: 4.0, c, s, y0: 90, y1: 104, noStand: true };
    this.outer = [{ t: 'c', x, z, r: 12, y0: 20, y1: 26 }, { t: 'c', x, z, r: 20.4, y0: 26, y1: 92 }, { t: 'd', x, z, r: 19, y0: 92, y1: 125 }].map((o) => ({ ...o, noStand: true, tag: 'tower' }) as Col);
  }
  get tower(): Tower { return G.tower; }
  get ended() { return !!flag('ended'); }
  /** Won, and not brought home yet: eleven of them, flying round somebody's head. */ get owing() { return kept().won > 0 && !flag('homed'); }
  /** Which landing it has grown up to. It keeps to eleven floors until the first eleven minutes are home. */ private get tier() { return flag('homed') ? block(kept().at) : 0; }
  /** What the dials have made up so far, before anybody does anything about it today. */ private get due() { return this.owing ? LANDING : this.tier ? 0 : Math.min(LANDING, kept().at - 1); }
  /** On the way up, in there, or on the way down: the valley is somebody else's business. */ get aloft() { return this.where === 'up' || this.where === 'on' || this.where === 'down'; }
  /** One can always go: by the little gate, and never mind the rest of it. */ private get leaving() { return this.where === 'on' && !G.giants.film && !this.rope.waits && (this.phase === 'rest' || (this.phase === 'trial' && (isTop(this.floor) || this.trial.open))); }
  /** This floor belongs to somebody. */ get top() { return isTop(this.floor); }
  /** The first time, whoever lives at the top has manners: an argument waits while somebody has tea. */ get polite() { return isTop(this.floor) && !block(this.floor); }
  /** Nothing is going on and nothing is on its way. */ get resting() { return this.where === 'on' && this.phase === 'rest'; }
  /** Where a save puts whoever is up there: on the island, on dry feet. */ get mooring(): V3 { const d = Math.hypot(SITE.x, SITE.z), x = SITE.x * (1 - 2.6 / d), z = SITE.z * (1 - 2.6 / d); return V(x, G.terrain.h(x, z), z); }
  /** What the plate in the corner says while one is in there. */
  plate(): [Tx, Tx] | null { if (this.where !== 'on') return null; const f = this.floor; return [clock(10 + this.got), isTop(f) ? TOWER.terrace : f < LANDING ? put(TOWER.of, { n: f }) : put(TOWER.floor, { n: f })]; }

  /** What there is to be done about it just now. */
  goal(): [string, V3 | null, string?] | null {
    const k = kept(); if (this.owing && this.where === 'there') { const n = G.cast.people.penhallow; return G.era === 2 ? ['towerHome', n.pos.clone(), 'penhallow'] : ['towerHome', V(0, G.terrain.h(0, 0) + 0.6, 0)]; } if (this.owing && this.resting) return ['towerHome', this.tower.out(0, this.tower.y + 1.1, stage.r > 15 ? 19.6 : 13.2)];
    if (this.where === 'there') return !k.won ? ['towerGo', this.mooring.setY(this.mooring.y + 1)] : k.best <= LANDING ? ['towerHigh', this.mooring.setY(this.mooring.y + 1)] : null;
    if (this.where !== 'on') return null; return this.phase === 'trial' ? isTop(this.floor) ? ['towerBird', this.bird?.face(V()) ?? null] : [this.trial.calm ? 'towerCatch' : 'towerTrial', this.trial.prey] : ['towerKey', this.tower.out(-4.4, this.tower.y + 1.2, 11.7)];
  }
  init() {
    const P = () => G.player as Player, T = () => this.tower;
    act({ id: 'tower.up', era: null, rank: 0.15, r: 4.4, up: 4, at: (o) => { const h = G.terrain.h(SITE.x, SITE.z); return o.set(SITE.x, Math.max(h, P().pos.y) + 1.2, SITE.z); }, label: TOWER.up, when: () => this.where === 'there' && this.free && P().pos.y < 8, run: () => facing(SITE.x, SITE.z, () => this.ascend()) });
    act({ id: 'tower.key', era: null, rank: 0.4, r: 2.5, up: 4, lift: 0.9, at: (o) => T().out(-4.4, T().y + 1.2, 11.7, o), label: (() => this.keyText()) as unknown as Tx, when: () => this.resting && !this.owing && !this.rope.waits && !G.foes.busy && !G.giants.on && !G.giants.film && /* not from the far side of it, where the floor will not be for much longer */ Math.hypot(P().pos.x - SITE.x, P().pos.z - SITE.z) < 12.8, run: () => this.wind() });
    act({ id: 'tower.down', era: null, rank: 0.1, r: 2.2, up: 4, lift: 0.5, at: (o) => T().out(0, T().y + 1.1, stage.r > 15 ? 19.6 : 13.2, o), label: TOWER.down, when: () => this.leaving, run: () => this.descend() });
    act({ id: 'tower.land', era: null, rank: 0.6, r: 9, up: 9, in: ['ride'], dock: true, label: TOWER.land, at: (o) => o.copy(P().pos).setY(P().pos.y + 1.15), when: () => { const p = P().pos; return this.where === 'there' && this.free && G.flight.aloft && G.flight.steady && p.y > 20 && p.y < this.lid && Math.hypot(p.x - SITE.x, p.z - SITE.z) < 36; }, run: () => this.alight() });
    on('flag', (k: string) => { if (visiting() && (k === 'tower' || k === 'homed')) this.heed(); }); on('ended', () => this.make()); on('ending', (b: boolean, kind?: string) => { if (!b) return; this.calm = -4; if (kind === 'home' && !visiting()) this.rope.say('home'); });
    on('giant', (g: unknown, what: string) => { if (what === 'never') G.story.think('towerNever', { delay: 0.5 }); if (what !== 'friend' || !g || g !== this.bird || this.phase !== 'trial') return; /* it lets go of what it was keeping */ this.phase = 'film'; if (!visiting()) this.keep({ won: kept().won + 1 }); this.trial.win(this.bird.nose(V())); });
  }
  private get free() { return !G.foes.busy && !G.giants.on && !G.travel.open && !this.rope.waits; }
  private keyText(): string { const f = this.next, t = f === 1 && this.floor === 1 && this.got === 0 ? TOWER.key.start : f === this.floor ? TOWER.key.again : f < this.floor ? TOWER.key.back : isTop(f) ? TOWER.key.top : TOWER.key.up, v = put(t, { n: f }); return settings.lang === 'id' ? v[1] : v[0]; }
  /** How high there is still something to fly round. */ get lid() { const T = this.tower; return this.where === 'there' && T.group.visible ? T.level(T.top) + 32 : 0; }
  keep(p: Partial<Kept>) { setFlag('tower', { ...kept(), ...p }); }

  // ------------------------------------------------------------------------------------ there it is
  /** Draws it, a piece at a time; `now` all of it. */
  make(now = false) { if (this.tower.built) return; this.making ??= this.tower.build(); if (now) { for (const _ of this.making) void _; this.made(); this.raw = G.r.prime(this.tower.group, true); } }
  private made() { this.making = null; this.trial.minutes.build(); this.raw = true; }
  /** The storeys it has got at present. */
  private lay(now = true) { const k = kept(), { top, scroll } = span(this.tier), l: number[] = []; for (let c = scroll; c < top; c++) l.push(kindOf(c, k.seed)); this.tower.lay(l, scroll, now); this.outer[1].y1 = this.tower.level(this.tower.top) + 2; this.outer[2].y0 = this.outer[1].y1; this.outer[2].y1 = this.outer[1].y1 + 33; }
  growth: { t: number; T: number; r0: number; r1: number; s0: number; s1: number; n: number } | null = null;
  /** There is room for more, and it puts more on: new storeys come out from under the terrace, and the oldest go down into the stone. */
  sprout(sec: number, b = this.tier): boolean { const T = this.tower, { top, scroll } = span(b), r0 = T.top, s0 = T.scroll, l: number[] = [], k = kept(); if (this.growth || top <= r0) return false; for (let c = s0; c < top; c++) l.push(kindOf(c, k.seed)); T.lay(l, s0, false); T.reach = r0; this.growth = { t: 0, T: sec, r0, r1: top, s0, s1: scroll, n: r0 }; emit('tower', 'grow', sec); return true; }
  private growing(dt: number) {
    const g = this.growth, T = this.tower; if (!g) return; g.t = Math.min(g.T, g.t + dt); const e = ease(g.t / g.T); T.reach = lerp(g.r0, g.r1, e); T.scroll = lerp(g.s0, g.s1, e); T.rush = Math.max(T.rush, 0.8 * Math.sin(clamp(g.t / g.T) * Math.PI)); const n = Math.floor(T.reach + 0.02); if (n > g.n) { g.n = n; emit('tower', 'clonk', n); if (!settings.reduceMotion && this.aloft) G.cam.shakeAmt = Math.max(G.cam.shakeAmt, 0.3); const y = T.level(n) - 0.4; for (let i = 0; i < 7; i++) { const a = G.fx.rand() * TAU; G.fx.add({ x: SITE.x + Math.sin(a) * 19, y, z: SITE.z + Math.cos(a) * 19, vx: Math.sin(a) * 4, vy: 0.6, vz: Math.cos(a) * 4, size: 1.1, grow: 1.6, life: 1.1, kind: i % 2 ? 2 : 0, hex: i % 2 ? '#ffe08a' : '#f3e4c4', a: 0.7, drag: 1.3, wind: 0.2 }); } }
    if (g.t >= g.T) { this.growth = null; T.rush = 0; this.lay(); T.strike(); emit('tower', 'bell'); }
  }
  /** Standing on the floor while that goes on: from which storey to which, whatever becomes of the tower meanwhile. */ private rise: { a: number; b: number } | null = null;
  /** The bird is still on its way in. */ private parting = false;
  /** Up on the terrace without anybody having climbed there, with whoever lives in that house; and down again. For the film. */
  visit(on: boolean) { const T = this.tower; this.posed = true; if (on) { this.make(true); this.settle(); T.y = T.level(T.top); T.sunk = 1; this.floors(); stage.on = true; this.occupy(); } else { this.vacate(); stage.on = false; T.sunk = 0; this.settle(); } }
  /** Somebody else says what it does, for as long as this is set. */ posed = false;
  /** As the save has it, whatever was going on. */
  reset() {
    const P = G.player as Player, T = this.tower; this.stop(); this.vacate(); this.posed = this.parting = false; this.growth = this.rise = null; this.rope.off(); this.trial.minutes.clear(); P.led = null; stage.on = false; stage.gust = 0; this.phase = 'rest'; this.cols = []; this.calm = 0; T.blow = T.rush = T.iris = T.sunk = T.door = T.shroud = 0; T.keyA = T.handA = 0; hold('tower', false);
    const k = kept(); if (this.ended && k.seen) { this.make(true); this.settle(); } else { this.where = 'away'; T.show(false); T.here = 0; } G.hud?.plate();
  }
  /** In its place, with nobody in it. */
  settle(grow = false) {
    const T = this.tower, k = kept(), M = this.trial.minutes; this.where = 'there'; if (!grow) this.growth = null; if (!grow || !this.sprout(6.5)) this.lay(); T.here = 1; T.show(true); T.blow = 1; T.y = SITE.y0; T.iris = 0; T.sunk = 0; this.got = this.due; T.minute = 10 + this.got; T.wrong = this.owing ? T.minute : -1; this.next = k.at; this.cols = this.outer; stage.on = false; G.enterEra?.(G.era);
    /* they come along, all the way home */ const n = this.owing ? LANDING : 0; if (M.flock !== n || (n && M.list.length !== n)) M.hold(n, this.trial.keeper?.pos ?? V());
  }
  /** In somebody else's valley, whatever they have done about it shows: it grows, and what was flying round their head has gone home. */
  private heed() { if (this.posed) return; if (this.where !== 'there' || !this.tower.built) return; const M = this.trial.minutes; if (!this.owing && M.flock) M.release(V(-45.3, 12.3, -14.2)); if (span(this.tier).top > this.tower.top || this.owing !== !!M.flock) this.settle(true); else { this.next = kept().at; this.got = this.due; this.tower.minute = 10 + this.got; } }
  /** There, at once, if there is one at all. */
  ready() { if (this.where === 'away' && this.ended && kept().seen) { this.make(true); this.settle(); } return this.where === 'there'; }
  /** It comes while one is visiting. Whoever is busy just then hears it strike. */
  shown() { const P = G.player as Player; this.make(true); if (G.mode === 'play' && P.state === 'ground' && !P.frozen && !G.scene.on && !G.talk.active && !G.travel.open) { this.reveal(); return; } this.settle(); emit('tower', 'bell'); floorCard(TOWER.arrive.top, TOWER.name, TOWER.arrive.line, 4.4); }
  /** What this floor has going on, off: see `trials.ts`. */
  private stop() { this.wound = 0; this.trial.stop(); }

  /** It has been quiet for a moment. Then it is too quiet. */
  private reveal() {
    const P = G.player as Player, T = this.tower, y = G.terrain.h(P.pos.x, P.pos.z), look = V(SITE.x, 50, SITE.z), away = V(P.pos.x - SITE.x, 0, P.pos.z - SITE.z).normalize(), side = V(away.z, 0, -away.x), calm = settings.reduceMotion, few = calm ? 0.6 : 1;
    if (P.state === 'ground') P.yaw = Math.atan2(-away.x, -away.z); const A: Shot = { pos: P.pos.clone().addScaledVector(away, -2.1).addScaledVector(side, 0.9).setY(P.pos.y + 1.25), look: P.pos.clone().setY(P.pos.y + 1.5), fov: 34 }; A.pos.y = Math.max(A.pos.y, G.terrain.h(A.pos.x, A.pos.z) + 0.4, U.uWater.value + 0.4);
    const v0 = V(3, 0, 4); v0.y = Math.max(G.terrain.h(v0.x, v0.z) + 5.5, y + 2); const B: Shot = { pos: v0.clone(), look: look.clone(), fov: 60 }, turn = (k: number) => { B.pos.set(lerp(3, 11, k), v0.y + 5 * k, lerp(4, -3, k)); }, far: Shot = { pos: V(30, 24, -36), look: V(SITE.x, 60, SITE.z), fov: 52 }; let last = -1;
    this.lay(); T.here = 0; T.shroud = 0; T.minute = 10; T.y = SITE.y0; T.show(true); G.sceneCards = true; emit('tower', 'stop');
    G.scene.play([
      { t: 2.6, blend: 0.8, shot: A, run: () => { P.human.look = V(SITE.x, 40, SITE.z); P.human.feel('surprise', 3); G.story.think('towerTick'); }, tick: (_, dt) => { T.shroud = Math.min(0.2, T.shroud + dt * 0.08); } },
      { t: 2.8 * few, blend: 0, shot: B, run: () => { T.shroud = 0.1; emit('tower', 'gather'); }, tick: (k) => { T.shroud = lerp(0.1, 1, ease(k)); B.look.y = lerp(26, 38, ease(k)); turn(k * 0.25); } },
      { t: 6.6 * few, shot: B, blend: 0.01, run: () => { T.shroud = 1; }, tick: (k) => { T.here = k * 0.985; B.look.y = lerp(38, 68, ease(clamp(k * 1.1))); turn(0.25 + 0.5 * k); const n = T.storeys.filter((s) => s.in >= 1).length; if (n !== last) { if (last >= 0) { emit('tower', 'clonk', n); if (!calm) G.cam.shakeAmt = Math.max(G.cam.shakeAmt, 0.5); } last = n; } T.shroud = lerp(1, 0.62, smooth(0.35, 1, k)); } },
      { t: 1.5, shot: B, blend: 0.01, run: () => { T.here = 1; T.strike(); emit('tower', 'tock'); if (!calm) G.cam.shakeAmt = 1.2; this.burst(); }, tick: (k) => { T.shroud = lerp(0.62, 0.34, ease(k)); B.look.y = 68; B.fov = lerp(60, 57, ease(k)); turn(0.75 + 0.08 * k); } },
      { t: 5.6 * few, shot: far, blend: 0, run: () => { emit('tower', 'bell'); floorCard(TOWER.arrive.top, TOWER.name, TOWER.arrive.line, 4.4); }, tick: (k) => { T.shroud = lerp(0.34, 0, ease(clamp(k * 1.5))); far.pos.set(lerp(30, 26.5, ease(k)), lerp(24, 28, ease(k)), lerp(-36, -31, ease(k))); } },
    ], () => { T.here = 1; T.shroud = 0; P.human.look = null; G.sceneCards = false; if (!visiting()) this.keep({ seen: true, seed: 1 + Math.floor(Math.random() * 9999) }); this.settle(); writeSave(); emit('tower', 'there'); G.story.think('towerHere', { delay: 1.4 }); G.story.think('towerGo', { delay: 8.5 }); }, 1.6);
  }
  private burst() { const T = this.tower; for (let i = 0; i < 40; i++) { const a = G.fx.rand() * TAU, y = lerp(26, T.level(T.top) + 10, G.fx.rand()), r = 22; G.fx.add({ x: SITE.x + Math.sin(a) * r, y, z: SITE.z + Math.cos(a) * r, vx: Math.sin(a) * 6, vz: Math.cos(a) * 6, vy: 1, size: 0.5, grow: 0.3, life: 1.6, kind: 2, hex: '#ffe08a', a: 1, drag: 1.4, wind: 0 }); } }

  // ------------------------------------------------------------------------------------ up
  /** Out of whatever one was doing, and off whatever one was doing it on. */
  loosen() { const P = G.player as Player, { x, y, z } = P.pos; for (const q of [G.ride, G.mounts, G.flight, G.brolly]) q.reset(); G.angler.drop(); P.carry(null); P.goal = null; P.frozen = false; P.led = null; P.stand(x, z, y); }
  /** The other one is on the way up already: over to the island, if one is somewhere else, and in on the far side of them. */
  private fetch(a: number) {
    const P = G.player as Player, far = Math.hypot(P.pos.x - SITE.x, P.pos.z - SITE.z) > 5 || P.pos.y > 7, was = P.pos.clone(); this.loosen(); if (!far) return; const x = SITE.x + Math.sin(a + Math.PI) * 2.2, z = SITE.z + Math.cos(a + Math.PI) * 2.2, y = G.terrain.h(x, z);
    for (const at of [was, V(x, y, z)]) G.fx.burst(26, { x: at.x, y: at.y + 0.9, z: at.z, size: 0.05, life: 1.1, kind: 2, hex: '#ffe08a', a: 1, vy: 1.2, g: 0.6 }, 0.5, 1.8); P.stand(x, z, y); emit('whoosh', P.pos, 0.7); G.cam.snap();
  }
  /** Up the wind, past the weights, through the stone and out of the floor. `after`: behind somebody, who set out from that side. */
  ascend(after: { a: number; first: boolean } | null = null) {
    if (this.where !== 'there') return; if (after) this.fetch(after.a); const P = G.player as Player, T = this.tower, two = this.rope.on, first = after ? after.first : !said('tower.in'), ax = SITE.x, az = SITE.z, y0 = P.pos.y, a0 = Math.atan2(P.pos.x - ax, P.pos.z - az), r0 = Math.min(5, Math.hypot(P.pos.x - ax, P.pos.z - az)), UP = first ? 8.3 : 4.1, top = SITE.y0 + 1.7, half = after ? wrapPi(after.a + Math.PI - a0) : 0; let t = 0; if (!after) this.rope.say('up', a0, first);
    for (const q of [G.ride, G.mounts, G.flight, G.brolly]) q.reset(); G.angler.drop(); P.carry(null); P.goal = null; this.where = 'up'; this.from = G.era; T.y = SITE.y0; T.sunk = 0; T.iris = 0; this.shut = 0; hold('tower', true); G.sceneCards = true; P.led = null; P.set('glide'); P.wantUmb = true; emit('tower', 'up'); this.hang.copy(P.pos); this.face = P.yaw;
    const land = T.out(two ? (after ? 1.4 : -1.4) : 0, SITE.y0, two ? 5.6 : 5.0), end = V(), move = (dt: number) => {
      t += dt; const q = clamp(t / UP), turn = first ? 8.6 : 5.2, a = a0 + (turn + half) * ease(q); if (q < 1) { const r = lerp(r0, two ? 0.85 : 0.5, smooth(0, 0.42, q)), y = lerp(y0, top, smooth(0.03, 1, q) * 0.6 + q * q * 0.4); this.go.set(ax + Math.sin(a) * r, y, az + Math.cos(a) * r).sub(this.hang).divideScalar(Math.max(dt, 1e-3)); this.hang.addScaledVector(this.go, dt); this.face = a + Math.PI * 0.5 + 0.4; end.copy(this.hang); }
      else { const u = clamp((t - UP) / 0.95), e = ease(u); this.hang.lerpVectors(end, land, e); this.hang.y = lerp(top, SITE.y0, u * u) + Math.sin(u * Math.PI) * 0.35; this.go.set(0, -1.5, 0); this.face = this.face + wrapPi(SITE.yaw + Math.PI - this.face) * Math.min(1, dt * 7); if (u >= 1 && P.state === 'glide') { P.led = null; P.stand(land.x, land.z, SITE.y0); P.yaw = SITE.yaw + Math.PI; P.wantUmb = false; emit('land', 'wood', 3.5); this.aboard(); } }
      T.iris = damp(T.iris, q > 0.66 && t < UP + 0.35 ? 1 : 0, 9, dt); if (T.iris > 0.5 && !this.shut) { this.shut = 1; emit('tower', 'iris'); } if (G.fx.rand() < dt * 26 && q < 1) { const b = G.fx.rand() * TAU; G.fx.add({ x: this.hang.x + Math.sin(b) * 1.1, y: this.hang.y - 1.2, z: this.hang.z + Math.cos(b) * 1.1, vy: 9, size: 0.7, life: 0.5, kind: 8, hex: '#fffbe6', a: 0.6, wind: 0, drag: 0 }); }
    }; P.led = () => { P.pos.copy(this.hang); P.vel.copy(this.go); P.yaw = this.face; P.spd = 1; P.lift = 5; };
    const u = V(-ax, 0, -az).normalize(), s = V(u.z, 0, -u.x), base = Math.max(G.terrain.h(ax + u.x * 6, az + u.z * 6), U.uWater.value, G.iceY ?? -9), S1: Shot = { pos: V(ax + u.x * 5.4 + s.x * 2.4, base + 0.75, az + u.z * 5.4 + s.z * 2.4), look: P.pos.clone().setY(y0 + 1.2), fov: 58 }, S2: Shot = { pos: V(), look: V(), fov: 62 }, S3: Shot = { pos: V(), look: V(), fov: 64 }, S4: Shot = { pos: T.out(-5.6, SITE.y0 + 2.2, 9.6), look: V(), fov: 50 };
    const out = (k: number) => { const a = Math.atan2(u.x, u.z) + 0.55 + 0.5 * k; S2.pos.set(ax + Math.sin(a) * lerp(15, 12.5, k), Math.max(base + 1.4, this.hang.y - lerp(1.5, 3.4, k)), az + Math.cos(a) * lerp(15, 12.5, k)); S2.look.set(ax, this.hang.y + lerp(3.4, 2.6, k), az); }, down = () => { S3.pos.set(ax + 1.15, Math.min(this.hang.y + 4.9, SITE.y0 - 0.9), az + 0.7); S3.look.copy(this.hang).setY(this.hang.y + 0.5); }, hall = (k: number) => { T.out(-5.6 + 1.6 * k, SITE.y0 + 2.2 - 0.3 * k, 9.6 - 0.9 * k, S4.pos); S4.look.copy(this.hang).setY(Math.max(SITE.y0 + 0.9, this.hang.y + 0.9)); };
    G.scene.play([
      { t: first ? 2.4 : 1.7, blend: first ? 0.9 : 0.6, shot: S1, tick: (_, dt) => { move(dt); S1.look.copy(this.hang).setY(this.hang.y + 1.3); } },
      ...(first ? [{ t: 2.3, blend: 0, shot: S2, run: () => out(0), tick: (k: number, dt: number) => { move(dt); out(k); } }] : []),
      { t: first ? 2.5 : 1.3, blend: 0, shot: S3, run: () => down(), tick: (_, dt) => { move(dt); down(); } },
      { t: first ? 3.6 : 3.0, blend: 0, shot: S4, run: () => hall(0), tick: (k, dt) => { move(dt); hall(k); } },
    ], () => this.inside(land), 1.1);
  }
  /** In, one way or another. */
  private inside(at: V3) { const P = G.player as Player, T = this.tower; if (this.where === 'up') { P.led = null; P.stand(at.x, at.z, SITE.y0); P.yaw = SITE.yaw + Math.PI; P.wantUmb = false; this.aboard(); } T.iris = 0; hold('tower', false); G.sceneCards = false; G.cam.yaw = P.yaw + Math.PI; G.cam.pitch = 0.16; once('tower.in'); G.story.think('towerIn', { delay: 1.2 }); G.story.think('towerKey', { delay: 8 }); }
  /** Off whatever one came flying on, round to the front under the umbrella, and in by the gate. `after`: from the seat behind. */
  alight(after?: number) {
    const back = after != null; if (this.where !== 'there' || !(back ? G.both.steed.aloft : G.flight.aloft)) return; const P = G.player as Player, T = this.tower, v0 = V(), two = this.rope.on; if (back) G.both.steed.leap(); else { this.rope.say('up', Math.atan2(P.pos.x - SITE.x, P.pos.z - SITE.z), !said('tower.in'), true); G.flight.jump(); } v0.copy(P.vel); this.where = 'up'; this.from = G.era; T.y = SITE.y0; T.sunk = T.iris = 0; hold('tower', true); G.sceneCards = true; emit('tower', 'up'); this.hang.copy(P.pos); this.face = P.yaw; P.set('glide'); P.wantUmb = true;
    const s0 = P.pos.clone(), a0 = Math.atan2(s0.x - SITE.x, s0.z - SITE.z), r0 = Math.hypot(s0.x - SITE.x, s0.z - SITE.z), d = wrapPi(SITE.yaw - a0), gate = SITE.y0 + (back ? 3.4 : 2.5), wide = back ? 27.4 : 25.5, W = clamp((Math.abs(d) * 27) / 13 + Math.abs(s0.y - gate) / 13, 1.9, 6.5), IN = 2.2, side = two ? (back ? 1.4 : -1.4) : 0, land = T.out(side, SITE.y0, two ? 5.6 : 5.0), w = V(); let t = 0;
    const fly = (dt: number) => {
      t += dt; const old = this.hang.clone(); if (t < W) { const q = ease(t / W), r = lerp(r0, wide, smooth(0, 0.7, t / W)), a = a0 + d * q; w.set(SITE.x + Math.sin(a) * r, lerp(s0.y, gate, q), SITE.z + Math.cos(a) * r); } else { const u = clamp((t - W) / IN); T.out(side * ease(u), lerp(gate, SITE.y0, u * u) + Math.sin(u * Math.PI) * 0.4, lerp(wide, two ? 5.6 : 5, ease(u)), w); }
      const m = smooth(0, 1.1, t); this.hang.copy(s0).addScaledVector(v0, Math.min(t, 1.1) * (1 - 0.35 * t)).lerp(w, m); this.go.copy(this.hang).sub(old).divideScalar(Math.max(dt, 1e-3)); if (Math.hypot(this.go.x, this.go.z) > 0.5) this.face += wrapPi(Math.atan2(this.go.x, this.go.z) - this.face) * Math.min(1, dt * 6);
      if (t >= W + IN && P.state === 'glide') { P.led = null; P.stand(land.x, land.z, SITE.y0); P.yaw = SITE.yaw + Math.PI; P.wantUmb = false; emit('land', 'wood', 3.5); this.aboard(); }
    }; P.led = () => { P.pos.copy(this.hang); P.vel.copy(this.go); P.yaw = this.face; P.spd = Math.hypot(this.go.x, this.go.z); P.lift = 0; };
    const S1: Shot = { pos: V(), look: V(), fov: 60 }, S2: Shot = { pos: T.out(-5.8, SITE.y0 + 2.3, -3.2), look: V(), fov: 54 }, chase = this.chaser(S1);
    G.scene.play([{ t: W, blend: 0.6, shot: S1, run: () => chase(0), tick: (_, dt) => { fly(dt); chase(dt); } }, { t: IN + 0.9, blend: 0, shot: S2, run: () => S2.look.copy(this.hang).setY(this.hang.y + 0.8), tick: (k, dt) => { fly(dt); S2.look.copy(this.hang).setY(this.hang.y + 0.8); T.out(-5.8 + 1.4 * k, SITE.y0 + 2.3 - 0.4 * k, -3.2 + 1.2 * k, S2.pos); } }], () => this.inside(land), 1.0);
  }
  /** A camera on the outside of whoever is going round the tower, a little behind. */
  private chaser(S: Shot) { const d = V(), w = V(); return (dt: number) => { d.set(this.hang.x - SITE.x, 0, this.hang.z - SITE.z).normalize(); w.copy(this.hang).addScaledVector(d, 6.2).setY(this.hang.y + 1.6); w.x -= Math.sin(this.face) * 3.6; w.z -= Math.cos(this.face) * 3.6; if (!dt) S.pos.copy(w); else S.pos.lerp(w, 1 - Math.exp(-9 * dt)); S.look.copy(this.hang).setY(this.hang.y + 0.8); }; }
  /** Feet on the floor. */
  private aboard() {
    const T = this.tower, k = kept(); this.where = 'on'; this.phase = 'rest'; this.next = k.at; this.floor = T.scroll + 1; if (this.growth) { this.growth = null; this.lay(); } this.got = this.due; T.minute = 10 + this.got; this.vacate(); T.sunk = 0; this.floors(); stage.on = true; this.solids(); G.player.safe.copy(G.player.pos); G.foes.muster(); G.giants.muster(); this.trial.minutes.hold(this.got, this.trial.keeper.pos); floorCard(clock(10 + this.got), TOWER.name, TOWER.hall); emit('tower', 'in'); G.hud.plate();
  }
  /** In at the door while the host is up there already: straight to where they are. */
  join([f, got, next, from, mild]: Standing) {
    const P = G.player as Player, T = this.tower, age = kindOf(f - 1, kept().seed); this.make(true); this.growth = null; this.lay(); this.stop(); this.vacate(); this.loosen(); this.where = 'on'; this.phase = 'rest'; this.rise = null; this.parting = false; this.from = from; this.floor = f; this.got = got; this.next = next; if (G.travel.moving) G.travel.cut(); if (G.era !== age) { G.world.setEra(age); G.enterEra(age); emit('drifted', age, from); }
    T.here = 1; T.show(true); T.y = T.level(f - 1); T.shroud = T.rush = T.iris = 0; T.sunk = isTop(f) ? 1 : 0; T.minute = 10 + got; T.wrong = -1; this.floors(); stage.on = true; if (isTop(f)) this.occupy(); else this.solids(); const at = T.out(1.4, T.y, 5.6); P.stand(at.x, at.z, T.y); P.yaw = SITE.yaw + Math.PI; P.safe.copy(P.pos); G.cam.yaw = P.yaw + Math.PI; G.cam.pitch = 0.16; G.cam.snap(); G.foes.muster(); G.giants.muster(); this.trial.minutes.hold(got, this.trial.keeper.pos); hold('tower', false); emit('tower', 'in'); G.hud.plate(); if (mild >= 0) this.begin(f, mild);
  }
  /** What is solid up here just now. */
  private solids() { const b = G.giants.guest === this.bird ? this.bird : null; b?.feel(); this.cols = [this.disc, this.hoop, this.post, this.board, ...(b ? [this.house, ...b.solids] : [])]; G.enterEra(G.era); }
  /** Gets whoever lives at the top ready to be looked at; `now` all of it. */
  private hatch(dt: number, now = false) { if (this.bird && this.fledged) return this.bird; const b = (this.bird ??= ofAge(6, () => new LateBird(), true)), send = (most?: number) => (this.fledged = ![b.q.root, b.ghost.mesh, b.arm.group].some((o) => G.r.prime(o, true, most))); if (now) { while (drawUp(6)) { /* every last shingle */ } send(); } else if ((this.sitting -= dt) < 0) { this.sitting = 0.05; if (owed(6)) drawUp(6); else send(1); } return b; }
  /** Up on the terrace: somebody lives here. */
  private occupy() { const b = this.hatch(0, true); G.giants.clear(); G.giants.guest = b; b.reset(); this.trial.aside = { p: this.tower.out(0, this.tower.y + 14.6, -19.5), r: 5.2 }; this.solids(); }
  /** …and not on any other floor. */
  private vacate() { this.trial.aside = null; const b = this.bird; if (!b || G.giants?.guest !== b) return; G.giants.finale.stop(); G.giants.clear(); G.giants.film = null; hold('giant', false); G.giants.guest = null; b.polite = false; b.leave(); this.tower.door = 0; }
  /** The floor is where the tower says it is. */
  private floors() { const T = this.tower, y = T.y, up = T.sunk > 0.5; stage.y = this.disc.y1 = y; this.disc.y0 = y - 1; this.disc.r = up ? 21 : 13.9; this.hoop.r = up ? 20.3 : 13.0; stage.r = up ? 19.9 : 12.7; stage.cam = up ? 24 : 16.4; this.hoop.y0 = y - 2; this.hoop.y1 = y + 40; this.post.y0 = y - 0.2; this.post.y1 = y + 1.7; this.board.y0 = y - 0.3; this.board.y1 = y + 0.08; this.house.y0 = y - 1; this.house.y1 = y + 13; }

  // ------------------------------------------------------------------------------------ and up
  /** Both hands on the key. In somebody else's clock that is only a suggestion. */
  wind() { const P = G.player as Player, k = this.tower.out(-4.4, 0, 11.7); this.phase = 'ride'; this.parting = this.more; this.rope.say('key'); facing(k.x, k.z, () => { P.act('reach', 1.5, () => { this.wound = 1; emit('tower', 'key'); after(0.75, () => { if (visiting()) this.rope.say('wind'); else if (this.where === 'on') this.haul(this.next); }); }, 0.35); }); }
  /** The next floor is one that is not there yet. */ private get more() { return this.next - 1 > this.tower.top && span(this.tier).top > this.tower.top; }
  /** How far round from the key this one stands. */ private side = 0;
  /** Beside whoever has their hands on the key. */ private get nook(): V3 { const a = Math.atan2(-4.4, 11.7) - 0.17; return this.tower.out(Math.sin(a) * 11.3, this.tower.y, Math.cos(a) * 11.3); }
  /** Somebody else is winding it up: over there, to see. */
  beside() { const P = G.player as Player, p = this.nook; if (P.state === 'ground' && !P.frozen && !G.brolly.out) P.goTo(p.x, p.z, undefined, true); after(0.65, () => { this.wound = 1; emit('tower', 'key'); }); }
  /** It is wound up, and off it goes to floor `f`, with `got` minutes made up. `mine`: whether it was this one who did that. */
  haul(f: number, mine = true, got = this.got) {
    const P = G.player as Player; G.hud.untally(); if (this.trial.on) this.trial.stop(); if (got !== this.got) { this.got = got; this.tower.minute = 10 + got; this.trial.minutes.hold(got, this.trial.keeper.pos); } this.next = f; this.parting = this.more; this.phase = 'ride'; this.rope.off(); if (!visiting()) this.rope.say('ride', f, mine, this.got, G.giants.two.mild); this.side = mine ? 0 : -0.2; if (!mine) { const p = this.nook; P.goal = null; if (G.brolly.out) this.loosen(); if (Math.hypot(P.pos.x - p.x, P.pos.z - p.z) > 1) P.place(p.x, p.z, Math.atan2(p.x - SITE.x, p.z - SITE.z), this.tower.y); }
    if (this.parting) this.shoot(f); else this.ride(f);
  }
  /**
   * There is no such floor, yet. The bird goes in, the eleven minutes go back where they came from, and out of the roof come eleven
   * more: the terrace leaves, house and all, without whoever happens to be standing in the middle of it.
   */
  private shoot(f: number) {
    const P = G.player as Player, T = this.tower, b = this.bird, calm = settings.reduceMotion, GO = calm ? 5.2 : 8.6, age = kindOf(f - 1, kept().seed), KEY = Math.atan2(-4.4, 11.7), c0 = this.floor - 1, eye = V(), look = V(), S: Shot = { pos: V(), look: V(), fov: 60 }, E: Shot = { pos: V(), look: V(), fov: 54 }, polar = (a: number, r: number, y: number, o: V3) => T.out(Math.sin(a) * r, y, Math.cos(a) * r, o);
    this.phase = 'ride'; this.parting = true; G.sceneCards = true;
    const turn = (dt: number, x: number, z: number) => { P.yaw += wrapPi(Math.atan2(x - P.pos.x, z - P.pos.z) - P.yaw) * Math.min(1, dt * 5); }, roof = () => T.level(T.reach), views = {
      /** From behind whoever wound it up: there goes the house. */ in: (k: number) => { polar(KEY + 0.15, lerp(12.9, 12.3, k), T.y + lerp(2.0, 0.95, k), S.pos); T.out(-0.6, Math.min(roof() + 4.2, T.y + lerp(4.4, 21, ease(k))), -9.5, S.look); S.fov = lerp(60, 70, ease(k)); },
      /** And from out there, all of it. */ out: (k: number) => { polar(KEY - 0.6 + 0.16 * k, lerp(134, 126, k), lerp(74, 108, ease(k)), S.pos); T.out(0, roof() - lerp(24, 13, ease(k)), 0, S.look); S.fov = 49; },
    }, l: (keyof typeof views)[] = calm ? ['out'] : ['in', 'out'];
    const go = () => { const at = polar(KEY + 0.02 + this.side, 8.3, T.y, V()); P.place(at.x, at.z, Math.atan2(SITE.x - at.x, SITE.z - at.z), T.y); this.vacate(); this.parting = false; this.solids(); this.got = 0; T.minute = 10; T.wrong = -1; this.rise = { a: c0, b: f - 1 }; this.sprout(GO); /* and by the time one looks from out there it is broad daylight, whenever that is */ G.travel.drift(age, GO * 0.56); P.human.feel('surprise', 2.2); after(2.4, () => P.human.feel('joy', 4)); P.human.look = look; };
    G.scene.play([
      { t: 3.35, blend: 0.8, shot: E, run: () => { b?.homeward(2.2); this.trial.minutes.release(T.out(0, T.y + 8.5, -15.4)); T.out(-2.0, T.y + 2.1, 13.1, E.pos); T.out(-0.6, T.y + 2.9, -13, E.look); E.fov = 56; P.human.look = T.out(0, T.y + 3, -13, eye); }, tick: (k, dt) => { turn(dt, SITE.x, SITE.z); T.out(-2.0 + 0.5 * k, T.y + 2.1 + 0.3 * k, 13.1 - 2.4 * ease(k), E.pos); } },
      ...l.map((v, i) => ({ t: GO / l.length, blend: 0, shot: S, run: () => { if (!i) go(); views[v](0); }, tick: (k: number, dt: number) => { const x = T.out(0, 0, -13, eye); turn(dt, x.x, x.z); look.set(x.x, Math.min(roof() + 3, T.y + 30), x.z); views[v](k); } })),
      { t: 1.9, blend: 0, shot: E, run: () => { if (this.growth) { this.growth.t = this.growth.T; this.growing(0); } this.rise = null; this.trial.minutes.clear(); if (G.travel.moving) G.travel.cut(); this.q.y1 = T.level(f - 1); this.landed(f); polar(KEY + 0.17, 13.5, T.y + 2.2, E.pos); T.out(0, T.y + 1.3, -1, E.look); E.fov = 54; }, tick: (k, dt) => { turn(dt, SITE.x, SITE.z); polar(KEY + 0.17 - 0.05 * k, 13.5 - 0.9 * ease(k), T.y + 2.2 - 0.2 * k, E.pos); } },
    ], () => { P.human.look = null; G.sceneCards = false; P.yaw = Math.atan2(SITE.x - P.pos.x, SITE.z - P.pos.z); G.cam.yaw = P.yaw + Math.PI; G.cam.pitch = 0.2; if (this.where === 'on') this.rope.arrived(f); G.story.think('towerMore', { delay: 1.2 }); }, 0.8);
  }
  /** The floor goes up to floor `f`, and outside the valley goes where it belongs. A ride like that deserves to be looked at from more than one side. */
  ride(f: number) {
    const P = G.player as Player, T = this.tower, c = f - 1, n = Math.abs(T.level(c) - T.y) / SITE.H, calm = settings.reduceMotion, sec = (n > 0.01 ? 4.2 + 1.05 * Math.min(n, 6) : 2.2) * (calm ? 0.8 : 1), age = kindOf(c, kept().seed), KEY = Math.atan2(-4.4, 11.7), up = T.level(c) >= T.y; if (isTop(this.floor)) { this.vacate(); this.solids(); } this.phase = 'ride'; this.q = { y0: T.y, y1: T.level(c), t: 0, T: sec, to: f }; emit('tower', 'ride', sec, n); G.travel.drift(age, sec);
    const S: Shot = { pos: V(), look: V(), fov: 50 }, E: Shot = { pos: V(), look: V(), fov: 54 }, polar = (a: number, r: number, h: number, o: V3) => T.out(Math.sin(a) * r, T.y + h, Math.cos(a) * r, o), at = (o: V3, h: number) => o.copy(P.pos).setY(T.y + h), out = T.out(Math.sin(KEY) * 60, T.y + 6, Math.cos(KEY) * 60); P.human.look = out; P.human.feel(n > 0.5 ? 'happy' : 'smug', sec);
    const views = { in: (k: number) => { polar(lerp(KEY + 0.38, KEY - 0.5, k), lerp(8.4, 5.2, k), lerp(1.2, 2.5, k), S.pos); at(S.look, lerp(1.25, 1.75, k)); S.fov = lerp(46, 54, k); }, over: (k: number) => { T.out(Math.sin(KEY + Math.PI) * 1.6, T.y + lerp(10.4, 8.2, k), Math.cos(KEY + Math.PI) * 1.6, S.pos); polar(KEY, 5.2, 0, S.look); S.fov = 62; }, out: (k: number) => { polar(KEY - 0.62 + 0.14 * k, lerp(80, 74, k), lerp(17, 5, k), S.pos); T.out(0, T.y + 5, 0, S.look); S.fov = 40; } }; let view = 'in', beam = 0;
    const room = T.level(T.top) - Math.max(T.y, this.q.y1) > 11, l: (keyof typeof views)[] = calm || n < 0.5 ? ['in'] : n > 3 ? (room ? ['in', 'out', 'over'] : ['in', 'out']) : f % 3 === 1 ? ['in'] : f % 3 === 2 || !room ? ['in', 'out'] : ['in', 'over'];
    const drive = (dt: number) => { P.yaw += wrapPi(Math.atan2(out.x - P.pos.x, out.z - P.pos.z) - P.yaw) * Math.min(1, dt * 3.4); out.y = T.y + 5 + (up ? 5 : -3); const F = G.fx; if (view === 'out' && (beam -= dt) < 0) { /* seen from out there: a floor of light, on its way up */ beam = 0.07; F.add({ x: SITE.x, y: T.y + 0.35, z: SITE.z, size: 27, grow: 5, life: 0.5, kind: 7, hex: '#ffd873', a: 0.75, wind: 0 }); for (let i = 0; i < 4; i++) { const a = F.rand() * TAU, b = polar(a, 13.2, 0.6, V()); F.add({ x: b.x, y: b.y, z: b.z, size: 2.4 + 1.6 * F.rand(), life: 0.7, kind: 2, hex: '#ffe39a', a: 0.7, wind: 0 }); } } if (T.rush < 0.05) return; for (let i = F.rand() < dt * 34 * T.rush ? 1 : 0; i > 0; i--) { const a = F.rand() * TAU, r = 14.6 + 4 * F.rand(), b = V(); polar(a, r, up ? 9 : -3, b); F.add({ x: b.x, y: b.y, z: b.z, vy: (up ? -1 : 1) * (9 + 7 * T.rush), size: 0.6, life: 0.7, kind: 8, hex: '#fff3cf', a: 0.5 * T.rush, wind: 0, drag: 0 }); } if (F.rand() < dt * 9 * T.rush) { const a = F.rand() * TAU, b = polar(a, 13.6, 0.1, V()); F.burst(5, { x: b.x, y: b.y, z: b.z, size: 0.14, life: 0.4, kind: 8, hex: '#ffcf6a', vy: 1.4, g: 9, drag: 1 }, 0.1, 3.4); } };
    G.sceneCards = true; const share = sec / l.length; G.scene.play([...l.map((v, i) => ({ t: share, blend: i ? 0 : 0.7, shot: S, run: () => { view = v; views[v](0); }, tick: (k: number, dt: number) => { drive(dt); views[v](k); } })),
      ...(isTop(f) ? [{ t: calm ? 3.2 : 4.8, blend: 0, shot: E, run: () => { if (G.travel.moving) G.travel.cut(); this.landed(f); }, /* over the heads of everybody, to a small door with a clock above it */ tick: (k: number, dt: number) => { const e = ease(k); P.yaw += wrapPi(Math.atan2(SITE.x - P.pos.x, SITE.z - P.pos.z) - P.yaw) * Math.min(1, dt * 5); T.out(lerp(-8.2, -1.5, e), T.y + lerp(0.9, 6.6, e), lerp(17.0, 18.8, e), E.pos); T.out(lerp(-2.6, 0, e), T.y + lerp(2.6, 6.2, e), lerp(4, -15, e), E.look); E.fov = lerp(56, 62, e); } }] : [
      { t: n < 0.5 ? 1.1 : 1.8, blend: 0, shot: E, run: () => { if (G.travel.moving) G.travel.cut(); this.landed(f); polar(KEY + 0.17, 13.5, 2.2, E.pos); T.out(0, T.y + 1.3, -1, E.look); }, tick: (k: number, dt: number) => { P.yaw += wrapPi(Math.atan2(SITE.x - P.pos.x, SITE.z - P.pos.z) - P.yaw) * Math.min(1, dt * 7); polar(KEY + 0.17 - 0.05 * k, 13.5 - 0.9 * ease(k), 2.2 - 0.2 * k, E.pos); } }])],
      () => { P.human.look = null; G.sceneCards = false; P.yaw = Math.atan2(SITE.x - P.pos.x, SITE.z - P.pos.z); G.cam.yaw = P.yaw + Math.PI; G.cam.pitch = 0.2; if (this.where === 'on') this.rope.arrived(f); }, 0.8);
  }
  /** There. */
  private landed(f: number) { const T = this.tower, P = G.player as Player; this.floor = f; T.y = this.q.y1; /* whoever has seen enough of the ride is there already */ if (Math.abs(P.pos.y - T.y) > 0.3) P.stand(P.pos.x, P.pos.z, T.y); T.rush = 0; this.phase = 'film'; this.floors(); if (isTop(f)) this.occupy(); if (!settings.reduceMotion) G.cam.kick(1.4); emit('tower', 'floor', f); const [name, line] = this.named(f); floorCard(clock(10 + this.got), name, line, 3.6); G.hud.plate(); }
  /** What a floor is called, and what is said of it. */
  named(f: number): [Tx, Tx] { if (f < LANDING) return [FLOORS[f - 1].name, G.giants.two.mild === 2 ? TOWER.calm : FLOORS[f - 1].line]; if (isTop(f)) return [FLOORS[LANDING - 1].name, f === LANDING ? FLOORS[LANDING - 1].line : AGAIN[(block(f) - 1) % AGAIN.length]]; const r = rng(kept().seed * 53 + f * 19); r(); const m = MOODS[Math.floor(r() * MOODS.length)], p = PLACES[kindOf(f - 1, kept().seed)]; return [[`${m[0]} ${p[0]}`, `${m[1]} ${p[1]}`] as Tx, f > kept().best ? HIGH : G.giants.two.mild === 2 ? TOWER.calm : put(TOWER.floor, { n: f })]; }
  /** What there is to be done here begins. */
  begin(f: number, mild: number = G.giants.two.mild) { this.phase = 'trial'; const b = this.bird, led = visiting(); if (led) G.giants.two.mind(mild); if (isTop(f) && b) { if (mild === 2) b.polite = true; else if (!led) b.wake(); return; } this.trial.start(f, kindOf(f - 1, kept().seed), kept().seed, mild); if (this.trial.eased > 1) G.story.think('towerTired', { delay: 1.6 }); }
  /** One minute back. */
  private cleared() {
    if (this.phase === 'rest') return; const f = this.floor, k = kept(), T = this.tower, story = block(f) === 0; this.got++; T.minute = 10 + this.got; T.strike(); emit('tower', 'tock', f); if (!settings.reduceMotion) G.cam.shakeAmt = Math.max(G.cam.shakeAmt, 0.35); this.phase = 'rest'; this.next = f + 1; if (!visiting()) this.keep({ best: Math.max(k.best, f), at: story || isTop(f) ? Math.max(k.at, f + 1) : k.at }); G.hud.plate(); G.hud.tally('clock', put(f > k.best && f > LANDING ? TOWER.best : TOWER.cleared, { n: f }), 4); G.player.human.feel('happy', 2);
    const say = ({ 1: 'towerOne', 3: 'towerCall1', 5: 'towerFive', 6: 'towerCall2', 9: 'towerCall3', 10: 'towerTen', 11: 'towerWon' } as Record<number, string>)[f]; if (say) { if (f % 3 === 0) after(1.6, () => emit('tower', 'call', f)); G.story.think(say, { delay: f % 3 === 0 ? 3.4 : 1.6 }); }
  }
  /** Somebody has had to sit down. The clock waits, after its own fashion: this floor again, or, further up, all of them. */
  tea(): { x: number; z: number; yaw: number } {
    const T = this.tower, a = T.out(visiting() ? 1.1 : -1.6, T.y, 9.4); /* the bird has manners, the first time; after that it has a tower to run. And as long as one of two is on their feet, the floor goes on */ if (!this.rope.on && !(isTop(this.floor) && (this.polite || this.phase !== 'trial'))) this.again(); return { x: a.x, z: a.z, yaw: Math.atan2(SITE.x - a.x, SITE.z - a.z) };
  }
  /** From the beginning: of this floor, or, further up, of all of them. */
  again() { const T = this.tower, b = block(this.floor); if (isTop(this.floor)) this.bird?.reset(); this.trial.lapse(); this.trial.stop(); this.phase = 'rest'; if (b) { this.next = b * LANDING + 1; this.got = 0; T.minute = 10; this.trial.minutes.hold(0, this.trial.keeper.pos); } else this.next = this.floor; G.hud.plate(); }

  // ------------------------------------------------------------------------------------ and down
  /** Off the little board, once round the whole of it, and out over the lake. `theirs`: after somebody who has gone first. */
  descend(theirs = false) {
    if (theirs ? this.where !== 'on' : !this.leaving) return; this.rope.off(); offFloor(); if (theirs) this.loosen(); else this.rope.say('down'); const LAG = theirs ? 0.6 : 0; if (!this.resting) { this.trial.stop(); if (this.bird?.fighting || this.bird?.st === 'wait') this.bird.reset(); G.giants.clear(); this.phase = 'rest'; } const P = G.player as Player, T = this.tower, y0 = T.y + 0.08, wide = stage.r > 15, z0 = wide ? 19 : 12.2, z1 = wide ? 21.4 : 17.0, W = 1.5, calm = settings.reduceMotion, F = calm ? 3.4 : clamp(4.6 + (y0 - 30) / 26, 4.6, 7); this.where = 'down'; hold('tower', true); let t = -LAG, open = false; const start = P.pos.clone(), a1 = SITE.yaw - 4.712, yEnd = 21; this.hang.copy(P.pos); emit('tower', 'gate');
    const fly = (dt: number) => {
      t += dt; const old = this.hang.clone(); if (t < W) { const q = ease(clamp(t / W)); T.out(0, y0, lerp(z0, z1, q), this.hang); this.hang.lerpVectors(start, this.hang, smooth(0, 0.45, t / W)); this.hang.y = lerp(start.y, y0, clamp(t / 0.4)); }
      else { if (!open) { open = true; P.set('glide'); P.wantUmb = true; emit('jump'); emit('tower', 'leap'); G.travel.drift(this.from, Math.max(2.4, F - 0.3)); } const q = clamp((t - W) / F), a = lerp(SITE.yaw, a1, q * 0.66 + 0.34 * q * q), r = lerp(z1, theirs ? 28.4 : 26, smooth(-0.03, 0.17, q)); this.hang.set(SITE.x + Math.sin(a) * r, lerp(y0, yEnd, smooth(-0.06, 1, q)) + Math.sin(clamp((t - W) / 0.7) * Math.PI) * 0.9, SITE.z + Math.cos(a) * r); }
      this.go.copy(this.hang).sub(old).divideScalar(Math.max(dt, 1e-3)); if (Math.hypot(this.go.x, this.go.z) > 0.4) this.face = Math.atan2(this.go.x, this.go.z); if (open && t > W + 0.7) { const steep = -this.go.y > 8.5 && t < W + F - 1.1; P.set(steep ? 'dive' : 'glide'); }
    }; P.set('ground'); this.face = P.yaw; P.led = () => { P.pos.copy(this.hang); P.yaw += wrapPi(this.face - P.yaw) * 0.2; P.vel.copy(this.go); P.spd = Math.hypot(this.go.x, this.go.z); P.lift = 0; P.airborne = open; };
    const S1: Shot = { pos: T.out(2.0, y0 + 1.9, z0 - 5.6), look: T.out(-0.2, y0 + 0.9, z1 + 1), fov: 56 }, S2: Shot = { pos: V(), look: V(), fov: 60 }, chase = this.chaser(S2);
    const loose = () => { const a = this.hang, h = this.face; P.led = null; P.pos.copy(a); P.vel.set(Math.sin(h) * 7, -1.5, Math.cos(h) * 7); P.yaw = h; P.spd = 7; P.fallTop = a.y; P.airborne = true; P.set('glide'); P.wantUmb = settings.umbrellaToggle; this.ashore(); G.cam.yaw = h + Math.PI; G.cam.pitch = 0.24; };
    G.scene.play([{ t: W + LAG, blend: 0.7, shot: S1, tick: (_, dt) => fly(dt) }, { t: F, blend: 0.35, shot: S2, run: () => { this.stageOff(); T.bare = true; this.face = SITE.yaw; chase(0); }, tick: (_, dt) => { fly(dt); chase(dt); } }], () => { if (t < W + F - 0.1) { G.travel.cut(); const a = a1, r = theirs ? 28 : 25.5; this.hang.set(SITE.x + Math.sin(a) * r, yEnd, SITE.z + Math.cos(a) * r); this.face = a - Math.PI / 2; if (G.era !== this.from) { G.world.setEra(this.from); G.enterEra(this.from); emit('drifted', this.from, G.era); } } loose(); hold('tower', false); }, 0.9);
  }
  private stageOff() { this.vacate(); this.tower.sunk = 0; stage.on = false; stage.gust = 0; this.cols = this.outer; G.enterEra(G.era); }
  private ashore() { this.stop(); /* what has not been paid for goes back to the clock */ const M = this.trial.minutes, T = this.tower; if (!this.owing && M.flock) M.release(T.out(0, T.level(T.top) + 8.5, -15.4)); this.settle(true); G.foes.muster(); G.giants.muster(); G.cast.settle(true); writeSave(); emit('tower', 'out'); G.hud.plate(); }

  // ------------------------------------------------------------------------------------ all the time
  update(dt: number) {
    const T = this.tower, P = G.player as Player; if (!this.ended) { if (this.where !== 'away') this.reset(); return; }
    if (!T.built) { if (!this.making) this.make(); if (this.making && (this.nap -= dt) < 0) { this.nap = 0.06; if (this.making.next().done) this.made(); } return; }
    if (this.raw) { if ((this.nap -= dt) < 0) { this.nap = 0.06; this.raw = G.r.prime(T.group, true, 1); } if (this.raw && this.where === 'away') return; }
    this.growing(dt); this.rope.update(dt); if (this.posed) { this.trial.update(dt); return; }
    if (this.where === 'away') { if (kept().seen && !G.scene.on) { this.settle(); return; } if (visiting()) return; const ok = G.mode === 'play' && !G.talk.active && !G.scene.on && !G.travel.moving && !G.travel.open && !G.ending.on && !G.foes.busy && !G.giants.on && !G.hud.talking && P.state === 'ground' && !P.goal && !P.frozen && !P.hand.kind && !this.rope.waits; this.calm = ok ? this.calm + dt : Math.min(this.calm, 0); if (this.calm > 5) { this.rope.say('reveal'); this.reveal(); } return; }
    T.blow = this.where === 'there' || this.where === 'up' ? 1 : 0.35; if (this.wound > 0) { this.wound = Math.max(0, this.wound - dt / 1.6); T.keyA -= dt * 6.5 * Math.sin(Math.min(1, this.wound * 1.2) * Math.PI) ** 0.5; }
    if (T.bare && this.where === 'there' && P.state !== 'glide' && P.state !== 'dive' && P.state !== 'air') T.bare = false; if (this.where !== 'up') this.trial.update(dt);
    if (this.where === 'there') { if (this.owing) this.hatch(dt); /* it will be wanted for the film */ T.y = damp(T.y, SITE.y0, 1.2, dt); if ((P.state === 'glide' || P.state === 'dive') && this.free && G.mode === 'play' && P.pos.y > 3.4 && P.pos.y < 26 && Math.hypot(P.pos.x - SITE.x, P.pos.z - SITE.z) < 2.3) this.ascend(); return; }
    if (this.where !== 'on') return; this.hatch(dt); T.sunk = clamp(T.sunk + (isTop(this.floor) && (this.phase !== 'ride' || this.parting) ? dt : -dt) / 1.1); if (this.rise) { const g = this.growth; T.y = T.level(lerp(this.rise.a, this.rise.b, g ? ease(g.t / g.T) : 1)); T.keyA -= dt * 2.4 * T.rush; T.handA += dt * 1.1 * T.rush; }
    else if (this.phase === 'ride' && G.travel.moving) { const q = this.q; q.t = Math.min(q.T, q.t + dt); const k = q.t / q.T; T.y = lerp(q.y0, q.y1, ease(k)); T.rush = Math.sin(clamp(k) * Math.PI); T.keyA -= dt * 2.4 * T.rush; T.handA += dt * 1.1 * T.rush; if (!settings.reduceMotion) G.cam.shakeAmt = Math.max(G.cam.shakeAmt, 0.16 * T.rush); }
    this.floors(); if (P.pos.y < T.y - 1.6 && !P.led && P.state !== 'sit') { const at = T.out(0, T.y, 5); P.stand(at.x, at.z, T.y); } // nobody falls out of a clock
  }
}
