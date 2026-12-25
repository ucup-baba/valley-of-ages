import * as THREE from 'three';
import { emit, G } from '../core/g';
import { clamp, damp, ease, lerp, smooth, TAU, wrapPi } from '../core/math';
import { rng, type Rng } from '../core/rng';
import { settings } from '../core/settings';
import { visiting } from '../core/state';
import { SITE } from '../world/tower';
import { Belfry, Lamps, Sweeper, Swing } from '../world/tower/perils';
import type { Air } from '../world/world';
import type { Foe } from './foes';
import type { Prey } from './accord';
import { V, Zone, type Blow, type Giant, type V3 } from './giants';
import { stage } from './stage';

/** Somebody to look at when there is nobody to blame. */
const NOBODY = { solid: false, part: false, pos: V(), h: 1, r: 1, s: 1, k: { id: 'tower' }, dist: () => 99, eyeLevel: (o: V3) => o } as unknown as Foe;
/** Answers for whatever the clock itself does to people. Cannot be hit back. */
class Works {
  id = 'tower'; era = -1; pos = V(SITE.x, 0, SITE.z); hex = '#ffb02e'; dust = '#efe2c4'; parts: never[] = []; fighting = true;
  get prey(): Prey { return G.player; }
  lands(x: number, z: number, b: Blow) { return G.foes.mine ? G.brolly.meet({ foe: NOBODY, x, z, hurt: b.hurt ?? 1, push: b.push ?? 5, ring: b.ring, heavy: b.heavy }) : 'miss'; }
  zone(kind: Zone['kind'], x: number, z: number, R: number, o: { yaw?: number; a?: number; b?: number; hex?: string } = {}) { const q = new Zone(this as unknown as Giant, kind, x, z, R, o.yaw ?? 0, o.a ?? 0.5, o.b ?? 0, o.hex ?? this.hex); G.giants.zones.push(q); return q; }
  quake(k: number, at: V3) { if (!settings.reduceMotion) G.cam.shakeAmt = Math.max(G.cam.shakeAmt, k * clamp(1.35 - Math.hypot(at.x - G.player.pos.x, at.z - G.player.pos.z) / 26, 0.1, 1)); }
  face(o: V3) { return o.copy(this.pos); } struck() {}
}
export const works = new Works(), clockwork = works as unknown as Giant;
const AMBER = new THREE.Color('#ffc85a');
const slow = () => (G.giants.two.mild === 1 ? 1.3 : 1), PI = Math.PI;
/** Whoever is in charge of this visit, and the other one: on both devices the same two, in the same order. */
export const pair = (): Prey[] => { const o = G.both?.other as Prey | null, P = G.player as Prey; return o ? (visiting() ? [o, P] : [P, o]) : [P]; };
/** What it knocks over besides whoever it was meant for. */
const folk = (): Foe[] => (visiting() ? [] : (G.foes.guests?.foes ?? []).filter((f: Foe) => f.solid));

/** Something the clock does while people are busy. It arrives, gets on with it, and goes when the floor is done. */
export abstract class Peril {
  /** How far it has come, 0..1. */ k = 0; protected t = 0; protected r: Rng = rng(1); constructor(readonly id: string, private lead: number, private takes = 1.5) {}
  /** From the beginning, `seed` for its dice. */
  begin(seed: number) { this.k = 0; this.t = -this.lead; this.r = rng(seed); this.fresh(); }
  protected fresh() {} protected abstract step(dt: number, on: boolean): void; protected abstract show(): void;
  /** One moment; `on` while the floor lasts. */
  update(dt: number, on: boolean) { this.t += dt; const was = this.k; if (on ? this.t > 0 : true) this.k = clamp(this.k + (on ? dt : -dt * 1.3) / this.takes); if (on && was === 0 && this.k > 0) emit('tower', 'peril', this.id); if (this.k > 0 || was > 0) { this.step(dt, on); this.show(); } }
  /** Gone, there and then. */
  gone() { this.k = 0; this.show(); }
  // ---- two people, one clock
  /** How it stands, in four numbers, for the other side. */ tell(): number[] { return []; }
  /** How it stands over there. Each side has set it going at the same moment with the same dice, so there is hardly ever anything to put right; but somebody may have come in late. */
  hear(f: ArrayLike<number>, i: number) { if (f[i + 4] > 0.99 && this.k < 0.5 && this.t < 0) this.t = 0; this.told([f[i], f[i + 1], f[i + 2], f[i + 3]]); }
  protected told(_: number[]) {}
}

/** Through the middle of the room, in its own time. It leans towards whoever it has seen last. */
export class Pendulum extends Peril {
  private static m: Swing; private a = 0; private a0 = 0; private a1 = 0; private ph = -PI / 2; private turn = 1; private z: Zone | null = null; private had = new Set<Foe>(); private me = false; private n = 0; private whoosh = false; /** How far behind the other side's it is, and for how long it does not want to hear about it. */ private off = 0; private deaf = 0;
  constructor(lead = 2.2) { super('swing', lead, 1.9); }
  protected fresh() { Pendulum.m ??= new Swing(SITE.x, SITE.z, SITE.yaw); this.ph = -PI / 2; this.a = this.a0 = this.a1 = 0; this.turn = 1; this.n = 0; this.off = this.deaf = 0; this.z = null; this.me = false; this.had.clear(); }
  tell() { return [this.ph % TAU, this.n, this.a, 0]; }
  protected told([ph, n, a]: number[]) { if (this.deaf > 0 || !n) return; const d = wrapPi(ph - this.ph); if (Math.abs(d) < 1.2 && Math.abs(n - this.n) < 2) { this.off = d; return; } this.ph = ph; this.n = n; this.a = this.a0 = this.a1 = a; this.turn = 1; this.off = 0; if (this.z) { this.z.drop(); this.z = null; } }
  /** Somebody has sent it back where it came from. */
  back() { this.ph = PI - this.ph; this.z = null; this.n++; this.off = 0; this.deaf = 0.5; this.sparks(Pendulum.m.bob); }
  private get th() { return Math.sin(this.ph) * 0.98; }
  /** At the end of its swing: which way next, and a mark on the floor where that will be. */
  private lean() {
    const l = pair(), p = l[this.n++ % l.length].pos, want = Math.atan2(-(p.z - stage.z), p.x - stage.x), d = wrapPi((want - this.a) * 2) / 2; this.a0 = this.a; this.a1 = this.a + clamp(d, -0.75, 0.75); this.turn = 0; this.me = this.whoosh = false; this.had.clear();
    const s = Math.sin(this.ph) > 0 ? -1 : 1, yaw = this.a1 + (s > 0 ? PI / 2 : -PI / 2), x = Math.sin(yaw), z = Math.cos(yaw), L = 7.4; this.z = works.zone('lane', stage.x - x * L, stage.z - z * L, L * 2, { yaw, a: 1.0 / (L * 2), hex: '#ffb02e' });
  }
  protected step(dt: number, on: boolean) {
    const M = Pendulum.m; if (this.k >= 1 && !this.z && this.turn >= 1 && this.n === 0) this.lean(); if (this.n > 0) { const w = TAU / (4.9 * slow()), was = this.ph, by = clamp(this.off * 2.4, -0.5 * w, 0.8 * w) * dt; this.off -= by; this.deaf -= dt; this.ph += dt * w + by; const half = Math.floor((this.ph + PI / 2) / PI) !== Math.floor((was + PI / 2) / PI); if (half && on) this.lean(); }
    if (this.turn < 1) { this.turn = Math.min(1, this.turn + dt / 0.55); this.a = lerp(this.a0, this.a1, ease(this.turn)); }
    const q = ((this.ph + PI / 2) % PI) / PI, was = M.bob.clone(); this.show(); if (this.z) { this.z.fill = clamp(q / 0.44); if (q > 0.45 && !this.z.done) { this.z.done = true; this.z.hot = 0.6; } if (q > 0.5) this.z = null; }
    if (!this.whoosh && q > 0.34 && q < 0.6 && this.n) { this.whoosh = true; emit('tower', 'whoosh', M.bob.clone()); } if (this.k < 0.6 || !this.n) return;
    // the disc is thin, and very large: whoever is in the plane of it and not further off than its rim has been hit by a clock
    const cs = Math.cos(this.a), sn = -Math.sin(this.a), vx = M.bob.x - was.x, vz = M.bob.z - was.z, dir = Math.sign(vx * cs + vz * sn) || 1, hits = (x: number, y: number, z: number, h: number, r: number) => { const dx = x - M.bob.x, dz = z - M.bob.z, u = dx * cs + dz * sn, w = Math.abs(-dx * sn + dz * cs), v = clamp(M.bob.y, y + 0.1, y + h) - M.bob.y; return w < 0.42 + r && u * u + v * v < (1.86 + r * 0.6) ** 2; };
    const P = G.player; if (!this.me && hits(P.pos.x, P.pos.y, P.pos.z, 1.55, 0.26)) { const m = works.lands(P.pos.x - cs * dir * 1.5, P.pos.z - sn * dir * 1.5, { hurt: 1, push: 9.5, heavy: true }); if (m !== 'miss') { this.me = true; emit('tower', 'bong', M.bob.clone(), m === 'parry'); if (m === 'parry' && on) { this.back(); G.climb.rope.say('bong'); } } }
    for (const f of folk()) if (!this.had.has(f) && hits(f.pos.x, f.pos.y + f.y, f.pos.z, f.h, f.r)) { this.had.add(f); emit('tower', 'bong', M.bob.clone(), false); this.sparks(f.head(V())); f.struck({ dmg: 2, dx: cs * dir, dz: sn * dir, push: 9, lift: 5.6, kind: 'heavy' }); }
  }
  private sparks(p: V3) { G.fx.burst(12, { x: p.x, y: p.y, z: p.z, size: 0.24, life: 0.34, kind: 8, hex: '#ffd977', vy: 2, g: 9, drag: 1.2 }, 0.3, 7); G.fx.add({ x: p.x, y: p.y, z: p.z, size: 0.5, grow: 6, life: 0.24, kind: 6, hex: '#fff0c0', a: 0.9, wind: 0, drag: 0 }); }
  protected show() { Pendulum.m?.set(stage.y, this.k, this.a, this.th); }
}

/** A bell in the middle, practising. What it says goes across the floor at the height of an ankle. */
export class Bells extends Peril {
  private static m: Belfry; private at = 0; private cycle = 0; private z: Zone | null = null; private lean = 0; private sway = 0; private due: number[] = [];
  constructor(lead = 2.6) { super('bells', lead, 1.9); }
  protected fresh() { Bells.m ??= new Belfry(SITE.x, SITE.z, SITE.yaw); this.at = 1.2; this.cycle = 0; this.z = null; this.lean = this.sway = 0; this.due = []; }
  tell() { return [this.at, this.cycle, 0, 0]; }
  protected told([at, n]: number[]) { const d = Math.abs(at - this.at), c = Math.abs(n - this.cycle); if (c === 1 || (!c && d < (this.z ? 0.6 : 0.2))) return; this.at = at; this.cycle = n; if (this.z) { this.z.drop(); this.z = null; } }
  protected step(dt: number, on: boolean) {
    const T = 1.15 * slow(); if (this.k >= 1 && on) { this.at -= dt; if (this.at < T && !this.z) { this.z = works.zone('disc', stage.x, stage.z, 2.7, { hex: '#ffb02e' }); emit('tower', 'creak', Bells.m.mouth.clone()); } if (this.z) this.z.fill = clamp(1 - this.at / T); if (this.at <= 0) { this.z?.fire({ hurt: 0.5, push: 6, top: 2.4 }); this.z = null; this.due = this.cycle++ % 3 === 2 ? [0, 0.72] : [0]; this.at = 5.4 * slow() + (this.cycle % 3 === 0 ? 0.8 : 0); } }
    for (let i = this.due.length - 1; i >= 0; i--) if ((this.due[i] -= dt) <= 0) { this.due.splice(i, 1); this.ring(); }
    const up = this.z ? smooth(0, 1, this.z.fill) * 0.72 : 0; this.sway = this.z ? 0 : Math.max(0, this.sway - dt * 0.55); this.lean = this.z ? damp(this.lean, up, 9, dt) : damp(this.lean, Math.cos(this.t * 5.4) * 0.6 * this.sway ** 1.5, 16, dt);
  }
  private ring() { this.sway = 1; const m = Bells.m.mouth, { x, z, y } = stage; emit('tower', 'bong', m.clone(), false); G.giants.waves.push({ g: clockwork, x, z, r: 1.4, R: stage.r + 0.6, v: 7.8, b: { hurt: 0.5, push: 4.5, ring: true, top: 0.42 }, hit: false, hex: AMBER, w: 0.55, grit: 0 }); G.fx.add({ x: m.x, y: m.y + 0.4, z: m.z, size: 1.2, grow: 15, life: 0.5, kind: 7, hex: '#ffe9a8', a: 0.9, wind: 0, drag: 0 }); G.fx.add({ x, y: y + 0.2, z, size: 1.2, grow: 9, life: 0.35, kind: 7, hex: '#fff2c4', a: 0.9, wind: 0, drag: 0 }); works.quake(0.5, V(x, y, z)); }
  protected show() { Bells.m?.set(stage.y, this.k, this.lean); }
}

/** The big hand gets up and walks round. It is at shin height, and it has right of way. */
export class Hand extends Peril {
  private static m: Sweeper; a = 0; private v = 0; private dir = 1; private leg = 0; private rest = 0; private z: Zone | null = null; private me = 0; private had = new Map<Foe, number>(); private off = 0;
  constructor(lead = 2.4) { super('hand', lead, 1.4); }
  protected fresh() { Hand.m ??= new Sweeper(SITE.x, SITE.z); this.a = SITE.yaw + G.tower.handA; this.v = 0; this.dir = this.r() < 0.5 ? -1 : 1; this.leg = 9; this.rest = 1.3; this.z = null; this.me = this.off = 0; this.had.clear(); }
  tell() { return [this.a % TAU, this.dir, this.leg, this.rest]; }
  protected told([a, dir, leg, rest]: number[]) { const d = wrapPi(a - this.a); if (Math.abs(d) > 0.8) { this.a += d; this.off = 0; } else this.off = d; this.dir = dir; if (Math.abs(leg - this.leg) > 0.25) this.leg = leg; if (Math.abs(rest - this.rest) > 0.25 && (rest > 0 || this.rest > 0)) this.rest = Math.max(rest, 0.01); }
  protected step(dt: number, on: boolean) {
    const top = 0.86 / slow(); this.me -= dt; if (this.k >= 1 && on) { if (this.rest > 0) { this.rest -= dt; if (this.rest <= 0) emit('tower', 'grind', this.dir); } else if ((this.leg -= dt) < 0) { this.leg = 7 + 4 * this.r(); this.rest = 1.35 * slow(); if (this.r() < 0.62) this.dir *= -1; emit('tower', 'tock'); } }
    const go = on && this.k >= 1 && this.rest <= 0 ? this.dir * top : 0; this.v = damp(this.v, go, 2.6, dt); const was = this.a, by = this.off * Math.min(1, dt * 5); this.off -= by; this.a += this.v * dt + by; this.show(); if (!this.z && on && this.k > 0.5) this.z = works.zone('cone', stage.x, stage.z, 12.4, { a: 0.3, b: 0.24, hex: '#ff6a3a' });
    if (this.z) { if (!on) { this.z.drop(); this.z = null; } else { const w = 0.34; this.z.a = w; this.z.yaw = this.a + this.dir * (w + 0.05); this.z.fill = this.rest > 0 ? 1 - clamp(this.rest / 1.35) : 0.55 + 0.2 * Math.sin(this.t * 7); } }
    if (this.k < 1 || Math.abs(this.v) < 0.12) return; const s = Math.sign(this.v), under = (x: number, z: number, feet: number, r: number) => { const dx = x - stage.x, dz = z - stage.z, l = Math.hypot(dx, dz); if (l < 3.2 || l > 12.5 + r || feet > 0.5) return false; const b = wrapPi(Math.atan2(dx, dz) - was) * s, w = (Math.abs(this.a - was) * l + 0.32 + r) / l; return b > -(0.32 + r) / l && b < w; };
    const push = (x: number, z: number) => { const dx = x - stage.x, dz = z - stage.z, l = Math.hypot(dx, dz) || 1; return [(dz / l) * s, (-dx / l) * s]; }, P = G.player; if (this.me < 0 && under(P.pos.x, P.pos.z, P.pos.y - stage.y, 0.2)) { const [x, z] = push(P.pos.x, P.pos.z); if (works.lands(P.pos.x - x * 1.4, P.pos.z - z * 1.4, { hurt: 0.5, push: 6.5, heavy: true }) !== 'miss') { this.me = 0.8; emit('tower', 'clonk', 3); } }
    for (const f of folk()) if (f.y < 0.4 && (this.had.get(f) ?? 0) < this.t && under(f.pos.x, f.pos.z, 0, f.r)) { this.had.set(f, this.t + 3.4); const [x, z] = push(f.pos.x, f.pos.z); f.struck({ dmg: 1, dx: x, dz: z, push: 7, lift: 4.6, kind: 'heavy' }); emit('tower', 'clonk', 3); }
  }
  protected show() { Hand.m?.set(stage.y, this.k, this.a); }
  gone() { super.gone(); this.z?.drop(); this.z = null; }
}

/** Somebody has left a window open. Three breaths of an ice age at a time, and what was hanging on the frame. */
export class Draught extends Peril {
  private at = 0; private yaw = 0; private streak = 0; private blown = false;
  constructor(private ice = true, lead = 3.4) { super('gust', lead, 0.6); }
  protected fresh() { this.at = 1.4; this.yaw = this.r() * TAU; this.blown = false; stage.gust = 0; }
  tell() { return [this.at, this.yaw, +this.blown, 0]; }
  protected told([at, yaw, b]: number[]) { if (!!b !== this.blown && Math.abs(at - this.at) < 1) return; if (Math.abs(at - this.at) > 0.25) this.at = at; this.blown = !!b; this.yaw = yaw; }
  protected step(dt: number, on: boolean) {
    const LEN = 3.1, WARN = 1.3 * slow(), PAUSE = 5.4; if (on) this.at -= dt; const t = -this.at; /* seconds since the last one began */ if (on && t > LEN + PAUSE) { this.at = 0; this.blown = false; }
    const near = clamp(1 - this.at / WARN), blow = on && t > 0 ? smooth(0, 0.35, t) * smooth(LEN, LEN - 0.7, t) : 0; if (on && !this.blown && this.at < WARN) { this.blown = true; this.yaw += 0.8 + this.r() * 2.2; emit('tower', 'draught'); if (this.ice) for (const [i, p] of pair().entries()) for (let j = 0; j < (slow() > 1 ? 1 : 2); j++) this.fall(p, 0.7 + j * 1.15 + i * 0.4); }
    stage.gust = blow; const wind = near * 0.35 * (t < 0 ? 1 : 0) + blow, x = Math.sin(this.yaw), z = Math.cos(this.yaw), P = G.player, held = G.brolly.guarding ? 0.18 : P.state === 'glide' ? 1.5 : 1; if (blow > 0 && G.mode === 'play' && !P.frozen && !P.led) { P.pos.x += x * 3.5 * blow * held * dt; P.pos.z += z * 3.5 * blow * held * dt; } for (const f of folk()) if (!f.k.heavy && f.k.id !== 'wolf') { f.pos.x += x * 1.5 * blow * dt; f.pos.z += z * 1.5 * blow * dt; }
    this.streak += dt * (wind * 70); while (this.streak > 1) { this.streak--; const F = G.fx, u = (F.rand() - 0.5) * 25, l = F.rand() * 6 - 13, big = F.rand() < 0.3; F.add({ x: stage.x + x * l + z * u, y: stage.y + 0.2 + 3.4 * F.rand(), z: stage.z + z * l - x * u, vx: x * (13 + 5 * F.rand()), vz: z * (13 + 5 * F.rand()), vy: 0.4 - F.rand(), size: big ? 0.5 : 0.09 + 0.07 * F.rand(), grow: big ? 1.6 : 0, life: 1.4, kind: big ? 0 : F.rand() < 0.4 ? 8 : 2, hex: '#f2fbff', a: big ? 0.28 : 0.9, drag: 0.15, wind: 0 }); }
  }
  /** One of the icicles has had enough of the draught. */
  private fall(p: Prey, wait: number) { const a = this.r() * TAU, l = this.r() * 1.6; G.after(wait, () => { if (!stage.on || this.k <= 0) return; let x = p.pos.x + p.vel.x * 0.5 + Math.sin(a) * l, z = p.pos.z + p.vel.z * 0.5 + Math.cos(a) * l; const d = Math.hypot(x - stage.x, z - stage.z), m = stage.r - 1; if (d > m) { x = stage.x + ((x - stage.x) / d) * m; z = stage.z + ((z - stage.z) / d) * m; } G.giants.lob(clockwork, 'ice', V(x + 0.6, stage.y + 15, z + 0.4), x, z, 1.25 * slow(), 1.5, { hurt: 0.5, push: 4 }, { gy: 14, r: 0.62, hex: '#bfeaff', onLand: () => { for (let i = 0; i < 5; i++) { const b = (i / 5) * TAU + a; G.giants.spike(x + Math.sin(b) * 0.95, z + Math.cos(b) * 0.95, 0.75); } } }); }); }
  protected show() {} gone() { super.gone(); stage.gust = 0; }
}

/** Inspection. Whoever stands where the lines cross is not in the inventory. */
export class Lines extends Peril {
  private at = 0; private live: { z: Zone; t: number }[] = []; private n = 0;
  constructor(lead = 3.6) { super('lanes', lead, 0.6); }
  protected fresh() { this.at = 1.2; this.live = []; this.n = 0; }
  tell() { return [this.at, this.n, 0, 0]; }
  protected told([at, n]: number[]) { const c = Math.abs(n - this.n); if (c === 1 || (!c && Math.abs(at - this.at) < 0.2)) return; this.at = at; this.n = n; }
  protected step(dt: number, on: boolean) {
    const T = 1.5 * slow(); if (on && (this.at -= dt) < 0) { const l = pair(), p = l[this.n++ % l.length].pos, a = this.r() * PI, more = this.n % 3 === 0; this.at = 5.8 * slow(); emit('tower', 'scan'); for (const b of more ? [0, PI / 3, -PI / 3] : [0, PI / 2]) this.rule(p, a + b); }
    for (let i = this.live.length - 1; i >= 0; i--) { const q = this.live[i]; q.t += dt; q.z.fill = clamp(q.t / T); if (q.t < T) continue; this.live.splice(i, 1); this.fire(q.z, i === 0); }
  }
  private rule(p: V3, yaw: number) { const x = Math.sin(yaw), z = Math.cos(yaw), rx = p.x - stage.x, rz = p.z - stage.z, b = rx * x + rz * z, h = Math.sqrt(Math.max(1, stage.r ** 2 - (rx * rx + rz * rz - b * b))); this.live.push({ z: works.zone('lane', p.x - x * (b + h), p.z - z * (b + h), h * 2, { yaw, a: 0.82 / (h * 2), hex: '#4fd8ff' }), t: 0 }); }
  private fire(q: Zone, first: boolean) {
    q.fire({ hurt: 0.5, push: 5, top: 2.6 }); if (first) emit('tower', 'zap', V(q.x, stage.y, q.z)); const x = Math.sin(q.yaw), z = Math.cos(q.yaw), F = G.fx; for (let l = 0.4; l < q.R; l += 0.62) for (const s of [-1, 1]) F.add({ x: q.x + x * l + z * s * 0.7, y: stage.y + 0.2, z: q.z + z * l - x * s * 0.7, vy: 6 + 3 * F.rand(), size: 0.34, life: 0.34, kind: 8, hex: '#9fecff', a: 0.9, wind: 0, drag: 1.5 });
    for (const f of folk()) if (f.k.id !== 'tidier' && q.inside(f.pos.x, f.pos.z)) f.struck({ dmg: 1.5, dx: z, dz: -x, push: 4, kind: 'heavy', lift: 4 });
  }
  protected show() {} gone() { super.gone(); this.live = []; }
}

/** The evening somebody keeps switching on. */
const EVENING: Air = { sky: '#131a3c', fog: '#1d2247', glow: '#3a3f78', sun: '#7f8fd8', shade: '#3b4180', cloudA: '#2b3163', cloudB: '#1a1f44', waterA: '#2a3568', waterB: '#141a3c', stars: 1, cloud: 0.4, day: 0.3, sunSize: 1.4, fogD: 0.012 };
/** They put the lamps out. A good knock lights one again. */
export class Dark extends Peril {
  lamps!: Lamps; private static m: Lamps; private next = 0; private much = 0;
  constructor(lead = 1.6) { super('dark', lead, 1.5); }
  protected fresh() { this.lamps = Dark.m ??= new Lamps(SITE.x, SITE.z, SITE.yaw); this.lamps.lit.fill(true); this.next = 0.5; this.much = 0; }
  /** Somebody was hit hard enough, or has gone. */
  knock(at: { x: number; z: number }) { const i = this.lamps.nearest(at, false); if (i >= 0 && this.k >= 1) this.swap(i, true); }
  private swap(i: number, on: boolean) { this.light(i, on); G.climb.rope.say('lamp', i, on); }
  /** The other side has seen to lamp `i`. */
  lamp(i: number, on: boolean) { if (this.lamps && this.lamps.lit[i] !== on) this.light(i, on); }
  private odd = 0; tell() { return [this.lamps.lit.reduce((s, b, i) => s + (b ? 1 << i : 0), 0), 0, 0, 0]; }
  protected told([m]: number[]) { const l = this.lamps.lit, bad = l.some((b, i) => b !== !!(m & (1 << i))); this.odd = bad ? this.odd + 1 : 0; if (this.odd > 4) { this.odd = 0; l.forEach((b, i) => { const q = !!(m & (1 << i)); if (b !== q) this.light(i, q); }); } }
  private light(i: number, on: boolean) { const L = this.lamps, q = L.at[i]; L.lit[i] = on; const F = G.fx, y = stage.y + 2.35; if (on) { emit('tower', 'lit', V(q.x, y, q.z)); F.add({ x: q.x, y, z: q.z, size: 0.6, grow: 7, life: 0.35, kind: 6, hex: '#ffe2a0', a: 0.9, wind: 0, drag: 0 }); F.burst(9, { x: q.x, y, z: q.z, size: 0.18, life: 0.8, kind: 5, hex: '#ffe9a8', vy: 1.2, g: 2, drag: 1.4 }, 0.3, 2.6); } else { emit('tower', 'out-lamp', V(q.x, y, q.z)); F.burst(8, { x: q.x, y, z: q.z, size: 0.25, grow: 0.8, life: 0.9, hex: '#6d6a8c', a: 0.7, vy: 0.9, drag: 2 }, 0.2, 0.8); } }
  protected step(dt: number, on: boolean) {
    const L = this.lamps; if (this.k >= 1 && on && !visiting() && (this.next -= dt) < 0) { const first = this.t < 5.2, i = [0, 3, 1, 4, 2, 5].find((j) => L.lit[j]) ?? -1, by = folk().length > 0; if (i >= 0 && by && (first || L.n > 1)) this.swap(first ? i : [0, 1, 2, 3, 4, 5].filter((j) => L.lit[j])[Math.floor(this.r() * L.n)], false); this.next = first ? 0.42 : 6.5 * slow(); }
    if (!on && this.k > 0) L.lit.fill(true); this.much = damp(this.much, on ? 1 - L.n / 6 : 0, 2.2, dt); G.giants.gloom = this.much > 0.02 ? { air: EVENING, k: this.much * 0.96 } : null; L.set(stage.y, this.k, dt);
  }
  protected show() { if (this.k <= 0) { Dark.m?.set(stage.y, 0, 0.016); G.giants.gloom = null; } }
}

/** Somebody has shuffled the calendar: outside, and up here, it is now this age and now that. */
export class Shuffle extends Peril {
  /** The age it is just now, and the one it was. */ now = 0; private from = 0; private q = 1; private at = 0;
  constructor(private ages: [number, number], lead = 3) { super('shuffle', lead, 0.4); }
  protected fresh() { this.now = this.from = G.era; this.q = 1; this.at = 1.6; this.odd = 0; }
  private odd = 0; tell() { return [this.at, this.now, 0, 0]; }
  protected told([at, now]: number[]) { if (now !== this.now) { if (++this.odd > 4 && this.q >= 1) { this.odd = 0; this.turn(now); this.at = at; } return; } this.odd = 0; if (Math.abs(at - this.at) > 0.25 && at > 0.3) this.at = at; }
  protected step(dt: number, on: boolean) {
    if (on && this.q >= 1 && (this.at -= dt) < 0) this.turn(this.ages[this.now === this.ages[0] ? 1 : 0]); if (!on && this.q >= 1 && this.now !== G.era) this.turn(G.era);
    if (this.q < 1) { this.q = Math.min(1, this.q + dt / 1.25); G.world.apply(this.q >= 1 ? this.now : lerp(this.from, this.now, ease(this.q))); } if (on) for (const f of (G.foes.guests?.foes ?? []) as Foe[]) if (!visiting()) f.ghostly = !f.out && f.k.era !== this.now;
  }
  private turn(to: number) { this.from = this.now; this.now = to; this.q = 0; this.at = 7.4; emit('tower', 'tock'); G.tower.strike(); const { x, y, z } = stage, F = G.fx; F.add({ x, y: y + 0.12, z, size: 1, grow: 22, life: 0.62, kind: 7, hex: '#ffe9a8', a: 0.9, wind: 0, drag: 0 }); for (let i = 0; i < 26; i++) { const a = F.rand() * TAU; F.add({ x: x + Math.sin(a) * 2, y: y + 0.3, z: z + Math.cos(a) * 2, vx: Math.sin(a) * 9, vz: Math.cos(a) * 9, vy: 1.4, size: 0.2, life: 0.9, kind: 5, hex: '#ffe08a', a: 1, drag: 0.8, wind: 0, spin: 4 }); } }
  protected show() {}
  /** Whatever has been turned over is turned back, in less than no time. */
  gone() { super.gone(); if (stage.on && G.s !== G.era) G.world.apply(G.era); this.q = 1; this.now = G.era; }
  /** Until the calendar is where it belongs. */ get busy() { return this.q < 1 || this.now !== G.era; }
}
