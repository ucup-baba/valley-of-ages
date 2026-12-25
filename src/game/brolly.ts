import * as THREE from 'three';
import { emit, G, on } from '../core/g';
import { clamp, col, damp, deg, lerp, smooth, TAU, turnTo, wrapPi } from '../core/math';
import { inp } from '../core/input';
import { settings } from '../core/settings';
import { save, touch, visiting } from '../core/state';
import { MACHINE } from '../actors/machine';
import type { Feeling, Human, Pose } from '../actors/human';
import { Swoosh } from '../render/swoosh';
import { U } from '../render/uniforms';
import { groundAt } from '../world/colliders';
import { drawn } from '../world/eraworld';
import { cup } from '../world/props';
import { rng } from '../core/rng';
import { blockedBy, current, hold } from './interact';
import { stage } from './stage';
import { CHAIN, fresh, GUARD, MOVES, sample, type Move, type Win } from './moves';
import type { Foe } from './foes';
import type { Player } from './player';

type V3 = THREE.Vector3; type Spot = { x: number; y: number; z: number }; interface Body { pos: Spot; yaw: number } const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), W = V();
/** Something is about to land on the player. */
export interface Threat { foe: Foe; x: number; z: number; hurt: number; push: number; soap?: boolean; ring?: boolean; /** An open umbrella does not stop all of it. */ heavy?: boolean }
interface Intent { x: number; z: number; m: number; sprint: boolean }
export const CUPS = 5, PARRY = 0.24, TINTS = [...new Set(Object.values(MOVES).map((m) => m.tint))];
/** Merryn's umbrella, when it is not raining: swings, guards, parries, and the composure of the person holding it. */
export class Brolly {
  /** Composure, in cups of tea. */ cups = CUPS; /** Blows landed without a pause, and the seconds left to land another. */ combo = 0; comboT = 0; move: Move | null = null; target: Foe | null = null; guarding = false; /** Seconds the umbrella stays in the hand. */ drawn = 0; riposte = 0; iframe = 0; /** Sitting down with a cup of tea. */ out = false; /** 0..1, for the picture: a parry has just stopped the clock. */ bright = 0; /** How long the last step really took. */ beat = 0;
  /** Where the tip points in body space, and how far round the body has spun on top of its heading. */ az = 0; el = 0; spin = 0; open = 0; both = 0; feet: 'fight' | 'free' | 'walk' = 'walk'; stance: [number, number, number][] = [[0.13, -0.2, 0.7], [-0.09, 0.24, 0]]; readonly swoosh = new Swoosh(); /** The stroke being painted: how far out, how strong, in which colour. */ stroke: [number, number, number] = [1, 0, 0];
  private want = 0; private leap = 0; private stamp = 0; private chain = 0; private chainT = 0; private face = 0; private dist = 0; private fired = false; private swished = 0; private F = fresh(); private stop = 0; private slow = 0; private last = 0; private guardT = 9; private again = 0; private calm = 0; private jolt = 0; private teaT = 0; private airs = 0; private knock = 1; private foeAz = 0; private lit = 0;
  constructor() { G.r.show(this.swoosh.mesh, { late: true }); G.r.scene.add(this.swoosh.mesh); on('scuffle', (go: boolean, _: any, won?: boolean, f?: Foe) => { if (go) this.drawn = Math.max(this.drawn, 1.5); else if (won) { this.last = settings.reduceMotion ? 0 : 0.42; if (f) this.face = Math.atan2(f.pos.x - G.player.pos.x, f.pos.z - G.player.pos.z); } }); on('arrive', () => this.reset()); }
  reset() { this.cups = CUPS; this.combo = 0; this.move = null; this.target = null; this.guarding = false; this.drawn = this.riposte = this.iframe = this.stop = this.slow = this.last = this.want = this.leap = 0; this.swoosh.clear(); if (this.out) { this.out = false; hold('tea', false); G.r.fx.fade.value = 0; G.player.frozen = false; } emit('cups', this.cups); }
  /** Nobody should be hit again while still reeling. */
  get shaken() { return this.iframe > 0.25 || this.out; }
  /** How much of a moment passes for Merryn and for everybody else: blows land with a jolt, parries stop the clock. */
  pace(dt: number): [number, number] { this.beat = dt; this.stop -= dt; this.slow -= dt; this.last -= dt; if (G.both?.other) return [this.stop > 0 ? dt * 0.04 : this.slow > 0 ? dt * 0.72 : dt, dt]; /* nobody can stop somebody else's clock */ if (this.stop > 0) return [dt * 0.04, dt * 0.04]; if (this.slow > 0) return [dt * 0.62, dt * 0.16]; if (this.last > 0) return [dt * 0.4, dt * 0.4]; return [dt, dt]; }
  /** Stops the clock for a moment, and lets it start again slowly. */
  freeze(sec: number, slow = 0) { this.stop = Math.max(this.stop, sec); this.slow = Math.max(this.slow, sec + slow); }
  private get able() { const P = G.player; return G.mode === 'play' && !P.frozen && !P.goal && !blockedBy.size && !G.talk.active && !G.scene.on && !G.ending.on && !G.travel.open && !G.travel.moving && !G.mounts?.on && P.state !== 'fish' && !this.out; }
  /** Reads the buttons, once a frame and in real time. */
  update(dt: number) {
    const P = G.player as Player, able = this.able, near = !!G.foes?.near; if (this.out) this.tea(dt);
    if (able && (inp.take('attack') || (near && !current && inp.device !== 'kb' && inp.take('act')))) this.want = 0.28; else this.want -= dt; this.leap -= dt; this.again -= dt;
    const st = P.state, g = able && !!inp.held.guard && (st === 'ground' || (st === 'swing' && !P.airborne && P.t > 0.12)); if (g && !this.guarding) { this.guardT = this.again > 0 ? 9 : 0; this.again = 0.42; if (st === 'swing' && !this.move?.air) this.end(P); emit('guard', true); } this.guarding = g && P.state === 'ground'; if (g) this.guardT += dt; else this.guardT = 9;
    this.iframe -= dt; this.riposte -= dt; this.chainT -= dt; if (this.chainT <= 0 && !this.move) this.chain = 0; if (!P.airborne) this.airs = 0; this.drawn = G.foes?.busy && able ? Math.max(this.drawn, 1.2) : this.drawn - dt; this.bright = damp(this.bright, 0, 7, dt); this.jolt = damp(this.jolt, 0, 14, dt); if (this.combo && (this.comboT -= dt) <= 0) this.drop();
    this.calm += dt; if (this.cups < CUPS && !this.out && this.calm > (G.foes?.busy ? 11 : 5)) { this.calm -= G.foes?.busy ? 5 : 1.1; this.cups = Math.min(CUPS, Math.floor(this.cups) + 1); emit('cups', this.cups, 1); }
    if (this.target && (!this.target.solid || this.target.dist() > 9)) this.target = null; if (!this.move) { const f = this.nearest(7, true); if (f) this.target = f; else if (!near) this.target = null; }
    if (this.want > 0 && able && this.begin(P)) this.want = 0; this.swoosh.update(dt); this.lit = damp(this.lit, 0, 8, dt);
  }
  private drop() { if (this.combo > 1) emit('comboend', this.combo); this.combo = 0; }
  /** Whoever is most worth hitting: near, and roughly where Merryn is looking or being steered. */
  private nearest(R: number, any = false): Foe | null {
    const P = G.player, l = Math.hypot(inp.x, inp.y), c = G.cam.yaw, dir = l > 0.25 ? Math.atan2(-Math.sin(c) * inp.y + Math.cos(c) * inp.x, -Math.cos(c) * inp.y - Math.sin(c) * inp.x) : P.yaw; let b: Foe | null = null, s = 1e9;
    for (const f of (G.foes?.here ?? []) as Foe[]) { if (!f.solid) continue; const dx = f.pos.x - P.pos.x, dz = f.pos.z - P.pos.z, d = Math.hypot(dx, dz) - f.r; if (d > R || Math.abs(f.pos.y - P.pos.y) > 4) continue; const a = Math.abs(wrapPi(Math.atan2(dx, dz) - dir)); if (!any && l > 0.25 && a > 1.7) continue; const q = d + a * (l > 0.25 ? 1.9 : 0.8) - (f.st === 'stun' ? 0.6 : 0) - (f === this.target ? 0.35 : 0); if (q < s) { s = q; b = f; } } return b;
  }
  /** Which move the press means just now. True when it was used. */
  private begin(P: Player): boolean {
    const st = P.state, m = this.move, sw = st === 'swing'; if (sw && m && P.t < m.next) return false; if (st === 'hurt' && P.t < 0.26) return false; if (st === 'roll' && P.t < 0.38) return false;
    const gl = st === 'glide' || st === 'dive'; if (gl || ((st === 'air' || (sw && P.airborne)) && this.airs >= 2)) { if (P.pos.y - groundAt(P.pos.x, P.pos.z, P.pos.y).y < (gl ? 1 : 0.3)) return false; this.plunge(P); return true; }
    if (st === 'air' || (sw && P.airborne)) { this.target = this.nearest(3.4) ?? this.target; this.start(P, this.airs % 2 ? 'round' : 'air'); this.airs++; return true; }
    if (!(st === 'ground' || st === 'slide' || st === 'roll' || sw || st === 'hurt')) return false; if (P.shield) P.shield = false; const run = st === 'ground' && P.speed > 5.4 && !!P.sprinting; this.target = this.nearest(run ? 5.6 : 3.6) ?? this.nearest(2.2, true);
    let id: string; if (this.riposte > 0) { id = 'riposte'; this.riposte = 0; const f = this.nearest(4.6, true); if (f) this.target = f; } else if (this.guarding) id = 'bash'; else if (run || (st === 'roll' && this.target)) id = 'dash';
    else { const i = this.chainT > 0 || sw ? this.chain : 0, crowd = ((G.foes?.here ?? []) as Foe[]).filter((f) => f.solid && f.dist() - f.r < 2.4).length; id = i >= 2 && crowd >= 3 ? 'whirl' : CHAIN[i % CHAIN.length]; this.chain = id === 'whirl' || i >= CHAIN.length - 1 ? 0 : i + 1; }
    if (id === 'dash') this.chain = 1; if (id === 'riposte' || id === 'bash') this.chain = 0; this.start(P, id); return true;
  }
  private start(P: Player, id: string) {
    const m = MOVES[id], t = this.target; this.move = m; this.stamp++; this.fired = false; this.swished = 0; this.guarding = false; this.leap = 0; this.swoosh.live = false; this.swoosh.cut(); const l = Math.hypot(inp.x, inp.y), c = G.cam.yaw; let gap = 0; if (t) { this.face = Math.atan2(t.pos.x - P.pos.x, t.pos.z - P.pos.z); gap = t.dist() - t.r; } else this.face = l > 0.25 ? Math.atan2(-Math.sin(c) * inp.y + Math.cos(c) * inp.x, -Math.cos(c) * inp.y - Math.sin(c) * inp.x) : P.yaw;
    const reach = m.hits[0]?.reach ?? 1; this.dist = !m.go ? 0 : t ? clamp(gap - reach * 0.66, 0, m.go[2]) : m.go[2] * (id === 'dash' ? 1 : 0.6); if (P.airborne) { if (P.vel.y < 1.2) P.vel.y = Math.max(P.vel.y * 0.2, 1.0); } else { P.vel.set(0, 0, 0); P.spd = 0; } P.set('swing'); P.t = 0; this.drawn = 3.2; this.chainT = 0; P.human.feel((m.cry ?? 'firm') as Feeling, m.dur * 0.8); emit('swing', id, m.weight, P.pos, this.combo);
  }
  private end(P: Player) { this.move = null; this.chainT = 0.45; this.swoosh.live = false; if (P.state === 'swing') { P.set(P.airborne ? 'air' : 'ground'); if (P.airborne) P.t = 0.1; P.spd = 0; } }
  private plunge(P: Player) { this.airs = 0; this.move = null; this.stamp++; this.target = this.nearest(4.2) ?? null; P.set('plunge'); P.t = 0; P.wantUmb = false; this.drawn = 3; this.swoosh.live = false; this.swoosh.cut(); this.fired = false; P.human.feel('firm', 0.8); emit('swing', 'plunge', 2, P.pos, this.combo); }
  /** Out of the way, whichever way the stick says; without one, a hop backwards. */
  dodge(P: Player, I: Intent) { this.end(P); this.iframe = Math.max(this.iframe, 0.42); this.combo && (this.comboT = Math.max(this.comboT, 1.2)); if (I.m > 0.2) { P.yaw = Math.atan2(I.x, I.z); P.set('roll'); P.t = 0; emit('dodge', P.pos); } else { P.vel.set(-Math.sin(P.yaw) * 5.4, 3.4, -Math.cos(P.yaw) * 5.4); P.spd = 5.4; P.fallTop = P.pos.y; P.airborne = true; P.set('air'); P.t = 0.02; emit('dodge', P.pos); } this.puff(P.pos, 5, 1.1); }
  /** Dust from under somebody's boots. */
  puff(p: Spot, n: number, sp: number) { const e = G.era; G.fx.burst(n, { x: p.x, y: p.y + 0.12, z: p.z, size: 0.2, grow: 0.8, life: 0.5, hex: ['#c9a878', '#ffffff', '#cfe0a8', '#e6ecdf', '#d9c48f', '#d9b9a4'][e], a: 0.65, vy: 0.5, drag: 2.8 }, 0.25, sp); }

  /** One step of physics while swinging, plunging or reeling. */
  step(dt: number, P: Player, I: Intent, press: boolean) {
    const t = P.t, t0 = t - dt, st = P.state, { pos, vel } = P; if (press) this.leap = 0.3;
    if (st === 'hurt') { this.reel(dt, P, I); return; } if (st === 'plunge') { this.fall(dt, P); return; } const m = this.move; if (!m) { P.set(P.airborne ? 'air' : 'ground'); return; }
    if (this.leap > 0 && t > 0.09 && !P.airborne) { if (inp.held.guard) { this.leap = 0; this.dodge(P, I); return; } if (t > Math.min(m.next, (m.hits[0]?.to ?? 0) + 0.02) && m.id !== 'rise') { this.leap = 0; this.target = this.nearest(3) ?? this.target; this.airs = 0; this.start(P, 'rise'); return; } }
    const T = this.target; if (T?.solid && t < (m.hits[0]?.from ?? 0.1) + 0.03) this.face = Math.atan2(T.pos.x - pos.x, T.pos.z - pos.z); if (t < 0.16) P.yaw = turnTo(P.yaw, this.face, 26 * dt);
    if (m.hop && t0 < m.hop[0] && t >= m.hop[0]) { vel.y = m.hop[1]; P.airborne = true; P.fallTop = pos.y; pos.y += 0.02; this.puff(pos, 7, 1.6); }
    if (P.airborne) {
      vel.y = Math.max(vel.y - (vel.y > 0 ? 17 : 6.5) * dt, -4.5); let vx = 0, vz = 0; if (T?.solid) { const dx = T.pos.x - pos.x, dz = T.pos.z - pos.z, d = Math.hypot(dx, dz) || 1, g = clamp((d - T.r - 0.95) * 6, -2, 6.5); vx = (dx / d) * g; vz = (dz / d) * g; if (T.st === 'air' && m.air) vel.y = Math.max(vel.y, clamp((T.pos.y + T.h * 0.4 - pos.y - 0.9) * 3.5, -3, 3.5)); } else { vx = I.x * 3; vz = I.z * 3; } vel.x = damp(vel.x, vx, 9, dt); vel.z = damp(vel.z, vz, 9, dt); P.fallTop = pos.y; P.fly(dt); if (P.state !== 'swing') { this.end(P); return; }
    } else {
      let sp = 0; if (m.go && t > m.go[0] && t0 < m.go[1]) sp = (this.dist / (m.go[1] - m.go[0])) * (1.6 - 1.2 * clamp((t - m.go[0]) / (m.go[1] - m.go[0]))); const nx = pos.x + Math.sin(P.yaw) * (sp * dt + 0.3), nz = pos.z + Math.cos(P.yaw) * (sp * dt + 0.3), ny = groundAt(nx, nz, pos.y).y; if (sp && (pos.y - ny > 0.5 || (G.iceY == null && U.uWater.value - ny > 0.9))) { sp = 0; this.dist = 0; } vel.set(Math.sin(P.yaw) * sp, 0, Math.cos(P.yaw) * sp); pos.x += vel.x * dt; pos.z += vel.z * dt; if (P.col?.vx != null) { pos.x += P.col.vx * dt; pos.z += P.col.vz * dt; } P.settle(); if (P.state !== 'swing') { this.end(P); return; }
      if (m.id === 'dash' && sp > 4 && G.fx.rand() < dt * 60) this.puff(pos, 1, 0.5);
    }
    for (const [i, w] of m.hits.entries()) if (t > w.from && t0 < w.to) this.reach(P, w, this.stamp * 8 + i);
    if (m.swish.length > this.swished && t >= m.swish[this.swished]) { this.swished++; emit('swish', m.weight, pos, m.id); if (m.id === 'thrust' || m.id === 'dash' || m.id === 'riposte') this.lance(P, m); } if (m.at != null && !this.fired && t >= m.at) { this.fired = true; this.burst(P, m); }
    if (t >= m.dur) this.end(P);
  }
  /** Everybody within the sweep. */
  private reach(P: Player, w: Win, id: number) {
    const near = (x: number, z: number, r: number) => { const dx = x - P.pos.x, dz = z - P.pos.z, d = Math.hypot(dx, dz); return d - r < w.reach && Math.abs(wrapPi(Math.atan2(dx, dz) - P.yaw)) < w.arc + Math.atan2(r, Math.max(d, 0.3)) * 0.8; };
    for (const f of (G.foes?.here ?? []) as Foe[]) { if (!f.solid || f.mark === id || !near(f.pos.x, f.pos.z, f.r) || f.pos.y > P.pos.y + (w.up ?? 2.1) || f.pos.y + f.h < P.pos.y - (w.down ?? 0.5)) continue; f.mark = id; this.connect(P, f, w); }
    const hit = (p: V3, r: number) => near(p.x, p.z, r) && Math.abs(p.y - P.pos.y - 1) < 1.5; if ((G.foes?.bat(hit) ?? 0) + (G.giants?.bat(hit) ?? 0)) { this.stop = Math.max(this.stop, 0.05); this.count(); }
  }
  private count() { this.combo++; this.comboT = 2.8; save.stats.hits++; if (this.combo > save.stats.best) save.stats.best = this.combo; touch(); emit('combo', this.combo); }
  connect(P: Player, f: Foe, w: Win) {
    const dx = f.pos.x - P.pos.x, dz = f.pos.z - P.pos.z, l = Math.hypot(dx, dz) || 1, was = f.st, r = f.struck({ dmg: w.dmg, dx: dx / l, dz: dz / l, push: w.push, lift: w.lift, kind: w.kind, daze: w.daze }); if (r === 'none') return; const y = clamp(P.pos.y + 1.05, f.pos.y + f.h * 0.35, f.pos.y + f.h * 0.9), x = f.pos.x - (dx / l) * f.r * 0.8, z = f.pos.z - (dz / l) * f.r * 0.8, big = w.kind !== 'light'; W.set(x, y, z);
    if (r === 'clang') { this.stop = Math.max(this.stop, 0.05); this.chips(W, P.pos); emit('clang', W); return; }
    this.count(); this.stop = Math.max(this.stop, w.stop * (settings.reduceMotion ? 0.6 : 1) + (f.hp <= 0 ? 0.05 : 0)); this.sparks(W, dx / l, dz / l, big, w.lift ?? 0, this.move?.tint ?? '#ffd977', this.move && /back|round/.test(this.move.id) ? 1 : -1); if (!settings.reduceMotion) G.cam.shakeAmt = Math.max(G.cam.shakeAmt, big ? (w.kind === 'riposte' ? 0.75 : 0.42) : 0.16); if (f.y > 0.3 && P.airborne && P.vel.y < 1.6) P.vel.y = 1.6; inp.buzz(big ? 0.7 : 0.35, big ? 130 : 70); emit('hit', w.kind, W, f, this.combo, was);
  }
  // ---- what it looks like, whoever is doing it
  /** A blow that lands: a star, streaks the way the stroke went, and a ring if it was a good one. (`dx`, `dz`) points from the one to the other. */
  sparks({ x, y, z }: Spot, dx: number, dz: number, big: boolean, lift: number, hex: string, side: number) {
    const k = big ? 1 : 0.6, fx = G.fx; fx.add({ x, y, z, size: 0.62 + 0.5 * k, grow: 1.1, life: 0.16 + 0.05 * k, kind: 5, hex, a: 1, wind: 0, drag: 0, spin: 1.5 });
    const cx = dz * side, cz = -dx * side; for (let i = 0; i < 4 + 6 * k; i++) { const u = fx.rand() * 2 - 1, v = fx.rand(), sp = 5 + 9 * fx.rand() * k; fx.add({ x, y, z, vx: (cx * (0.55 + v) + dx * 0.8 * v + u * 0.4) * sp, vy: (u * 0.9 + (lift ? 0.8 : 0.1)) * sp * 0.7, vz: (cz * (0.55 + v) + dz * 0.8 * v - u * 0.4) * sp, size: 0.24 + 0.26 * v * k, life: 0.14 + 0.14 * v, kind: 8, hex: i % 3 ? hex : '#ffffff', drag: 3.5, wind: 0 }); }
    if (big) fx.add({ x, y, z, size: 0.3, grow: 5.5, life: 0.2, kind: 6, hex, a: 0.8, wind: 0, drag: 0 });
  }
  /** …and one that only makes a noise. */
  chips({ x, y, z }: Spot, from: Spot) { const dx = from.x - x, dz = from.z - z, l = Math.hypot(dx, dz) || 1; G.fx.burst(9, { x, y, z, vx: (dx / l) * 3, vz: (dz / l) * 3, vy: 2, size: 0.2, life: 0.26, kind: 8, hex: '#ffd9a0', g: 9, drag: 1 }, 0.1, 4); }
  /** Seen coming. */
  gleam(P: Body) { const s = Math.sin(P.yaw), c = Math.cos(P.yaw), x = P.pos.x + s * 0.95, y = P.pos.y + 1.2, z = P.pos.z + c * 0.95, fx = G.fx; fx.add({ x, y, z, size: 0.95, grow: 1.6, life: 0.24, kind: 5, hex: '#bff4ff', a: 1, wind: 0, drag: 0, spin: 2 }); fx.add({ x, y, z, size: 0.4, grow: 6.5, life: 0.28, kind: 6, hex: '#8fe6ff', a: 0.85, wind: 0, drag: 0 }); fx.burst(18, { x, y, z, vx: s * 3, vz: c * 3, size: 0.4, life: 0.3, kind: 8, hex: '#dffaff', drag: 2.5 }, 0.15, 11); }
  /** Stopped by the cloth. */
  stopped({ x, y, z }: Spot) { G.fx.burst(7, { x, y, z, size: 0.22, life: 0.24, kind: 8, hex: '#fff0c0', drag: 2 }, 0.2, 5); G.fx.add({ x, y, z, size: 0.3, grow: 3.5, life: 0.18, kind: 6, hex: '#fff0c0', a: 0.7, wind: 0 }); }
  /** Not stopped by anything. */
  sting({ x, y, z }: Spot, hex: string) { G.fx.add({ x, y, z, size: 0.8, grow: 1, life: 0.18, kind: 5, hex, a: 1, wind: 0 }); }
  /** The point of the thing: straight lines and a ring. */
  lance(P: Body, m: Move) { const s = Math.sin(P.yaw), c = Math.cos(P.yaw), y = P.pos.y + 1.12, fx = G.fx, x = P.pos.x + s * 0.7, z = P.pos.z + c * 0.7, big = m.weight + (m.id === 'riposte' ? 1 : 0); for (let i = 0; i < 6 + big * 3; i++) { const a = fx.rand() * TAU, r = 0.06 + 0.3 * fx.rand(), sp = 8 + 10 * fx.rand(); fx.add({ x: x + c * Math.cos(a) * r, y: y + Math.sin(a) * r, z: z - s * Math.cos(a) * r, vx: s * sp, vy: 0, vz: c * sp, size: 0.4 + 0.45 * fx.rand(), life: 0.12 + 0.1 * fx.rand(), kind: 8, hex: i % 3 ? m.tint : '#ffffff', a: 0.8, drag: 2.5, wind: 0 }); } for (let i = 0; i <= big; i++) fx.add({ x: x + s * (1.0 - i * 0.45), y, z: z + c * (1.0 - i * 0.45), size: 0.14 + i * 0.05, grow: 3.2 - i * 0.6, life: 0.2 + i * 0.05, kind: 9, hex: m.tint, a: 0.95, wind: 0, drag: 0, vx: s * 2.4, vz: c * 2.4 }); this.puff(P.pos, 5, 1.4); }
  /** Whoomph. */
  private burst(P: Player, m: Move) { emit('whoomph', m.id, P.pos); this.wave(P, m.tint); }
  wave(P: Body, tint: string) { const s = Math.sin(P.yaw), c = Math.cos(P.yaw), y = P.pos.y + 1.15, fx = G.fx; this.puff(P.pos, 7, 2.2); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = 0.7, sp = 5.5; fx.add({ x: P.pos.x + s * 0.9 + c * Math.cos(a) * r, y: y + Math.sin(a) * r, z: P.pos.z + c * 0.9 - s * Math.cos(a) * r, vx: (s * 0.9 + c * Math.cos(a)) * sp, vy: Math.sin(a) * sp, vz: (c * 0.9 - s * Math.cos(a)) * sp, size: 0.3, life: 0.2, kind: 8, hex: i % 2 ? tint : '#ffffff', drag: 4, wind: 0 }); } fx.add({ x: P.pos.x + s * 1.2, y, z: P.pos.z + c * 1.2, vx: s * 3, vz: c * 3, size: 0.6, grow: 5.5, life: 0.24, kind: 9, hex: tint, a: 0.95, wind: 0, drag: 0 }); }
  /** Straight down, point first. Anybody underneath makes a very good trampoline. */
  private fall(dt: number, P: Player) {
    const { pos, vel } = P, T = this.target, t = P.t; if (t < 0.15) { vel.y = damp(vel.y, 1.6, 14, dt); } else { if (!this.fired) { this.fired = true; emit('swish', 2, pos); } vel.y = Math.max(vel.y - 110 * dt, -19); } let vx = 0, vz = 0; if (T?.solid) { const dx = T.pos.x - pos.x, dz = T.pos.z - pos.z; vx = clamp(dx * 8, -7, 7); vz = clamp(dz * 8, -7, 7); } vel.x = damp(vel.x, vx, 9, dt); vel.z = damp(vel.z, vz, 9, dt); P.fallTop = pos.y; const y0 = pos.y, vy = vel.y; P.fly(dt);
    if (P.state === 'plunge') { if (vy < -5) { for (const f of (G.foes?.here ?? []) as Foe[]) { const top = f.pos.y + f.h * 0.92; if (!f.solid || Math.hypot(f.pos.x - pos.x, f.pos.z - pos.z) > f.r + 0.42 || pos.y > top || y0 < top - 0.7) continue; this.connect(P, f, { from: 0, to: 0, reach: 0, arc: 0, dmg: 2.5, push: 2, kind: 'plunge', stop: 0.09 }); vel.y = 8.2; pos.y = Math.max(pos.y, top); P.set('air'); P.t = 0.02; this.airs = 0; this.swoosh.live = false; emit('pogo', pos); this.burstDown(pos, 0.7); return; } if (G.fx.rand() < dt * 50) G.fx.add({ x: pos.x + (G.fx.rand() - 0.5) * 0.5, y: pos.y + 1.6, z: pos.z + (G.fx.rand() - 0.5) * 0.5, vy: -14, size: 0.6, life: 0.12, kind: 8, hex: '#ffffff', a: 0.8, wind: 0, drag: 0 }); } return; }
    const landed = (P.state as string) === 'ground' || (P.state as string) === 'roll'; if (landed) { this.quake(P, 2.5); this.target = null; this.start(P, 'thud'); }
  }
  burstDown(p: Spot, R: number) { G.fx.add({ x: p.x, y: p.y + 0.14, z: p.z, size: 0.4, grow: R * 5, life: 0.26, kind: 7, hex: '#fff0c0', a: 1, wind: 0, drag: 0 }); }
  /** What happens to a lawn when an umbrella arrives in it. */
  private quake(P: Player, R: number) { const p = P.pos; emit('quake', p); if (!settings.reduceMotion) G.cam.shakeAmt = Math.max(G.cam.shakeAmt, 0.85); this.burstDown(p, R); this.puff(p, 14, 3.4); for (const f of (G.foes?.here ?? []) as Foe[]) if (f.solid && f.dist() - f.r < R && Math.abs(f.pos.y - p.y) < 1.5) this.connect(P, f, { from: 0, to: 0, reach: R, arc: 4, dmg: 2, push: 5.5, lift: 5.6, kind: 'plunge', stop: 0.09 }); }
  /** Somebody else's turn: does it land, is it turned aside, or was it seen coming? */
  meet(h: Threat): 'hit' | 'block' | 'parry' | 'miss' {
    const P = G.player as Player, st = P.state; if (!G.foes.mine || this.iframe > 0 || st === 'mantle' || (st === 'roll' && P.t < 0.46) || this.out) return 'miss'; const m = this.move; if (m && (m.id === 'riposte' || m.id === 'whirl' || (m.id === 'rise' && P.t > 0.06))) return 'miss';
    const dx = P.pos.x - h.x, dz = P.pos.z - h.z, l = Math.hypot(dx, dz) || 1, off = Math.abs(wrapPi(Math.atan2(-dx, -dz) - P.yaw)), shut = this.guarding && (off < 1.75 || !!h.ring), pop = !!m && m.id === 'pop' && P.t > 0.17 && P.t < 0.56 && off < 1.3; this.calm = Math.min(this.calm, 2);
    if (shut && this.guardT < PARRY) { this.slow = 0.36; this.bright = 1; this.riposte = 1.3; this.iframe = 0.5; this.lit = 1; save.stats.parries++; touch(); this.target = h.foe; P.yaw = Math.atan2(-dx, -dz); this.gleam(P); if (!settings.reduceMotion) G.cam.shakeAmt = Math.max(G.cam.shakeAmt, 0.4); this.count(); inp.buzz(0.65, 90); P.human.feel('smug', 0.9); emit('parry', P.pos, h.foe); return 'parry'; }
    if (shut || pop) { this.jolt = 1; const k = h.push * 0.34; P.vel.x += (dx / l) * k; P.vel.z += (dz / l) * k; this.iframe = 0.16; W.set(P.pos.x - (dx / l) * 0.8, P.pos.y + 1.1, P.pos.z - (dz / l) * 0.8); this.stopped(W); emit('block', W, h.foe); if (h.heavy) { this.jolt = 1.6; this.cups = Math.max(0, this.cups - (settings.foes === 'gentle' ? 0.25 : 0.5)); emit('cups', this.cups, -1); if (!settings.reduceMotion) G.cam.shakeAmt = Math.max(G.cam.shakeAmt, 0.6); if (this.cups <= 0) this.sitdown(P); } return 'block'; }
    // ow
    this.drop(); this.want = 0; this.move = null; this.target = h.foe; this.iframe = 1.05; this.calm = 0; this.stop = 0.07; this.cups = Math.max(0, this.cups - h.hurt * (settings.foes === 'gentle' ? 0.5 : 1)); const fly = P.airborne; P.vel.set((dx / l) * h.push, fly ? 2.2 : 0, (dz / l) * h.push); this.knock = off < 1.57 ? 1 : -1; P.wantUmb = false; P.running = false; P.set('hurt'); P.t = 0; P.human.feel('wince', 0.6); if (!settings.reduceMotion) G.cam.shakeAmt = Math.max(G.cam.shakeAmt, 0.55); W.set(P.pos.x - (dx / l) * 0.3, P.pos.y + 1.15, P.pos.z - (dz / l) * 0.3); this.sting(W, h.soap ? '#bff4ff' : '#ff8a5a'); inp.buzz(0.9, 160); emit('ouch', W, h.foe, this.cups); emit('cups', this.cups, -1); if (this.cups <= 0) this.sitdown(P); return 'hit';
  }
  private reel(dt: number, P: Player, I: Intent) { const { pos, vel } = P; if (P.airborne) { vel.y -= 21 * dt; P.fallTop = pos.y; P.fly(dt); if (P.state !== 'hurt' && (P.state as string) !== 'air') return; } else { const k = Math.exp(-6.5 * dt); vel.x *= k; vel.z *= k; pos.x += vel.x * dt; pos.z += vel.z * dt; P.settle(); if (P.state !== 'hurt') return; } P.spd = 0; void I; if (P.t > 0.42) { P.set(P.airborne ? 'air' : 'ground'); P.t = 0.1; } }

  // -------------------------------------------------------------------------------------------- no more composure: tea
  private sitdown(P: Player) { this.out = true; this.teaT = 0; this.fired = false; hold('tea', true); P.frozen = true; save.stats.rests = (save.stats.rests ?? 0) + 1; touch(); emit('sitdown'); }
  private tea(dt: number) {
    const P = G.player as Player, was = this.teaT, t = (this.teaT += dt), at = (s: number) => was < s && t >= s, f = G.r.fx.fade;
    if (at(0.45)) { P.airborne = false; P.pos.y = groundAt(P.pos.x, P.pos.z, P.pos.y).y; P.sit({ pos: P.pos.clone(), yaw: P.yaw, h: 0.24 }); P.human.feel('tired', 3); this.puff(P.pos, 8, 1.2); emit('flop', P.pos); }
    f.value = t < 1.5 ? 0 : t < 2.3 ? smooth(1.5, 2.3, t) : 1 - smooth(2.7, 3.7, t);
    if (at(2.4) && stage.on) { const c = G.climb.tea(); P.place(c.x, c.z, c.yaw, stage.y); P.sit({ pos: V(c.x, stage.y, c.z), yaw: c.yaw, h: 0.24 }); G.cam.yaw = c.yaw + Math.PI + 0.6; G.cam.pitch = 0.2; P.t = 1; G.cam.snap(); this.cups = CUPS; P.human.feel('tired', 1.2); emit('cups', this.cups, 1); }
    else if (at(2.4)) { const R = G.giants?.refuge(), a = R ? R.yaw - 0.5 : MACHINE.yaw + 1.2, m = MACHINE.yaw, x = R ? R.x : MACHINE.x + Math.cos(m) * 2.0 + Math.sin(m) * 0.7, z = R ? R.z : MACHINE.z - Math.sin(m) * 2.0 + Math.cos(m) * 0.7, y = groundAt(x, z, G.terrain.h(x, z) + 0.6).y; P.place(x, z, a); P.sit({ pos: V(x, y, z), yaw: a, h: 0.24 }); if (R) { G.cam.yaw = R.yaw + Math.PI + 0.5; G.cam.pitch = 0.16; } P.t = 1; if (!G.both?.other) G.foes.muster(); G.cam.snap(); this.cups = CUPS; P.human.feel('tired', 1.2); emit('cups', this.cups, 1); }
    if (at(3.3)) { emit('deed', 'drink'); G.story.think('tiredtea', { again: true }); } if (at(4.6)) P.human.feel('happy', 2);
    if (t > 6.4) { P.stand(); P.frozen = false; f.value = 0; hold('tea', false); this.out = false; this.iframe = 2; const g = G.giants?.on; if (g?.st === 'wait' && !visiting()) g.resume(); }
  }
  /** A fresh pot, before anything serious. */
  /** Somebody pours. */ pour(n = 1) { if (this.cups > 0 && this.cups < CUPS && !this.out) { this.cups = Math.min(CUPS, this.cups + n); emit('cups', this.cups, 1); } }
  refill() { if (this.cups < CUPS) { this.cups = CUPS; emit('cups', CUPS, 1); } }
  /** 0..1: how far the teacup is raised while recovering. */
  get sip() { const t = this.teaT; return this.out && t > 2.4 ? smooth(3.4, 3.9, t) * (1 - smooth(5.1, 5.7, t)) : 0; }

  private mug: THREE.Group | null = null; private steam = 0;
  /** Puts the cup in the right hand while there is tea to be drunk. */
  serve(h: Human, dt: number) {
    const on = this.out && this.teaT > 2.4; if (!on) { if (this.mug) this.mug.visible = false; return; } if (!this.mug) { this.mug = drawn(cup, rng(31)); this.mug.scale.setScalar(1.45); G.r.scene.add(this.mug); }
    const m = this.mug, q = this.sip, s = Math.sin(h.yaw), c = Math.cos(h.yaw); m.visible = true; m.position.copy(h.handR.position).applyMatrix4(h.root.matrixWorld); m.position.x += s * 0.035 + c * 0.03; m.position.z += c * 0.035 - s * 0.03; m.position.y -= 0.03; m.rotation.set(-0.75 * q, h.yaw + 2.4, 0, 'YXZ'); if (q) m.rotation.set(0, h.yaw, 0, 'YXZ'), m.rotateX(-0.75 * q);
    if ((this.steam -= dt) < 0) { this.steam = 0.3; G.fx.add({ x: m.position.x, y: m.position.y + 0.12, z: m.position.z, vy: 0.22, size: 0.05, grow: 0.09, life: 1.3, hex: '#ffffff', a: 0.4, wind: 0.2 }); }
  }

  // -------------------------------------------------------------------------------------------- the picture
  /** Fills in the pose for whatever is going on. Returns how briskly the body should follow, or 0 if there is nothing to add. */
  pose(p: Pose, h: Human, P: Player, dt: number): number {
    const st = P.state, t = P.t, c = G.time, T = this.target; h.look = this.drawn > 0 && T?.solid && !G.talk?.active ? T.eyeLevel(W2) : this.looked ? null : h.look; this.looked = h.look === W2; this.feet = 'walk'; this.spin = 0; this.both = 0;
    if (st === 'swing' && this.move) {
      const m = this.move, F = sample(m.track, t, this.F), l = m.light, up = P.airborne || (!!l && t > l[0] && t < l[1]); p.y = F.y; p.x = F.x; p.z = F.z; p.twist = F.tw; p.spine = F.sp; p.pitch = F.pi; p.roll = F.ro; p.yaw = F.ya; p.headP = F.hp; p.headY = F.hy; p.headR = F.ht; p.hr.set(...F.hr); p.hl.set(...F.hl); p.er.set(-0.7, -0.5, -0.55); p.el.set(0.7, -0.4, -0.6); this.az = deg(F.az); this.el = deg(F.el); this.open = F.op; this.spin = F.spin * TAU; const two = m.id === 'pop' || m.id === 'bash' || (m.id === 'thud' && t < 0.2); p.gr = 1; p.gl = two ? 1 : 0.12; this.both = two ? 1 : 0;
      if (up) { this.feet = 'free'; p.fs = 1; p.fl.set(...F.al); p.fr.set(...F.ar); p.tl = F.tl; p.tr = F.tr; } else { this.feet = 'fight'; this.stance[0] = F.fl; this.stance[1] = F.fr; } p.kl = 0.35; p.kr = 0.35; return t < 0.05 ? 55 : 95;
    }
    if (st === 'plunge') { this.feet = 'free'; const q = smooth(0, 0.14, t); p.fs = 1; p.pitch = lerp(-0.12, 0.16, q); p.spine = lerp(-0.1, 0.2, q); p.headP = 0.25 * q; p.hr.set(-0.03, lerp(0.42, 0.02, q), lerp(0.1, 0.36, q)); p.hl.set(0.04, lerp(0.36, 0.1, q), lerp(0.14, 0.36, q)); p.er.set(-1, -0.1, -0.2); p.el.set(1, -0.1, -0.2); p.fl.set(0.11, 0.46, 0.06); p.fr.set(-0.11, 0.36, -0.08); p.tl = 0.9; p.tr = 1.1; p.kl = p.kr = 0.7; p.gl = p.gr = 1; this.both = 1; this.az = 0; this.el = lerp(1.4, -Math.PI / 2, q); this.open = 0; this.spin = 0; return 45; }
    if (st === 'hurt') { const q = clamp(t / 0.42), k = 1 - smooth(0.45, 1, q), s = this.knock; this.feet = P.airborne ? 'free' : 'fight'; this.stance[0] = [0.17, -0.12 * s, 0.4]; this.stance[1] = [-0.15, 0.2 * s, -0.3]; p.pitch = -0.36 * k * s; p.spine = -0.22 * k * s; p.headP = 0.4 * k * s; p.headR = 0.16 * k; p.twist = 0.3 * k; p.y = -0.1 * k; p.hl.set(0.34, -0.06, 0.36 * s); p.hr.set(-0.36, -0.12, 0.3 * s); p.hl.lerp(V(0.2, -0.34, 0.1), 1 - k); p.hr.lerp(V(-0.21, -0.2, 0.27), 1 - k); p.gr = 1; p.gl = 0.05; if (P.airborne) { p.fs = 1; p.fl.set(0.12, 0.1, 0.24); p.fr.set(-0.12, 0.16, 0.1); } this.az = lerp(-0.1, -1.3, k); this.el = lerp(0.45, 0.9, k); this.open = 0; return 34; }
    if (st !== 'ground' || P.shield) return 0;
    if (this.guarding || this.lit > 0.05) { // behind the canopy
      const f = T?.solid ? wrapPi(Math.atan2(T.pos.x - P.pos.x, T.pos.z - P.pos.z) - P.yaw) : 0, j = this.jolt, v = P.speed, z = this.lit; this.foeAz = damp(this.foeAz, clamp(f, -1.1, 1.1), 14, dt); this.az = this.foeAz; this.el = 0.2 + 0.5 * z; this.open = 1; p.twist = this.foeAz * 0.5 - 0.1; p.y = -0.15 - 0.05 * j; p.spine = 0.16 - 0.12 * j; p.pitch = 0.1 - 0.16 * j + 0.1 * z; p.headP = -0.06; p.headY = this.foeAz * 0.4; p.hr.set(-0.09, -0.12 + 0.12 * z, 0.32 - 0.14 * j + 0.16 * z); p.hl.set(0.05, -0.17 + 0.12 * z, 0.3 - 0.14 * j + 0.15 * z); p.er.set(-0.8, -0.5, -0.3); p.el.set(0.8, -0.5, -0.3); p.gl = p.gr = 1; this.both = 1; if (v < 0.3) { this.feet = 'fight'; this.stance[0] = [0.13, 0.26, 0.05]; this.stance[1] = [-0.14, -0.22, -0.7]; } return 34;
    }
    if (this.drawn <= 0) return 0; const v = P.speed, r = smooth(0.25, 1.6, v), bob = Math.sin(c * 5.2) * 0.012, w = clamp(this.drawn / 0.35); // en garde
    p.hr.lerp(V(lerp(GUARD.hr[0], -0.25, r), lerp(GUARD.hr[1] + bob, -0.37, r), lerp(GUARD.hr[2], 0.02 + (p.hr.z - 0.08) * 0.45, r)), w); p.gr = 1; this.az = lerp(deg(GUARD.az), deg(-168), smooth(0.2, 1, r)); this.el = lerp(deg(GUARD.el) + bob * 2, deg(-14), r); this.open = 0; if (r < 0.5) { const q = (1 - r * 2) * w; p.twist += GUARD.tw * q; p.yaw += GUARD.ya * q; p.y += (GUARD.y + bob) * q; p.headY += GUARD.hy * q; if (!P.hand.kind) p.hl.lerp(V(...GUARD.hl), q); p.pitch += 0.05 * q; this.feet = 'fight'; this.stance[0] = GUARD.fl; this.stance[1] = GUARD.fr; } return 18;
  }
  private looked = false;
  /** Where a guarding or waiting Merryn should face. */
  heading(P: Player): number | null { const T = this.target; return T?.solid && T.dist() < 9 ? Math.atan2(T.pos.x - P.pos.x, T.pos.z - P.pos.z) : null; }
  /** Lays the paint for this frame between where the umbrella was and where it is now. */
  trail(u: THREE.Object3D, dt: number) {
    const m = this.move, P = G.player as Player, s = P.state === 'swing' ? m?.sweep?.find((q) => P.t >= q[0] && P.t <= q[1] + 0.02) : undefined, k = s ? s[3] * smooth(s[1] + 0.02, s[1] - 0.05, P.t) : 0;
    this.stroke = [s?.[2] ?? 1, k, m ? TINTS.indexOf(m.tint) : 0]; this.swoosh.follow(u, dt, s?.[2], k, s && m ? col(m.tint) : null);
  }
  /** A remark for a run of blows, or nothing. */
  static remark = [5, 10, 15, 20, 30];
}
const W2 = V();
