import * as THREE from 'three';
import { emit, G } from '../../core/g';
import { tx } from '../../core/i18n';
import { clamp, lerp, smooth, TAU } from '../../core/math';
import { WYRM } from '../../actors/giants';
import { Quad } from '../../actors/quad';
import type { Mounts } from '../mounts';
import type { Air } from '../../world/world';
import { floor, Giant, PULSE, V, type Act, type Trick, type V3, type Zone } from '../giants';

const HEAD = V(), Q = V(), M = V(), FIRE = new THREE.Color('#ff8a2a'), PARTY = ['#ff5a4a', '#ffd468', '#6fb2ff', '#fff6d8', '#ff9ad0'];
/** 1899: nine tons of boilerplate, ordered for the Jubilee, delivered the week after. Has kept itself in readiness since. */
export class Jubilee extends Giant {
  id = 'wyrm'; name = tx('The Jubilee Dragon', 'Naga Yubileum'); title = tx('Built for one parade, and still waiting for it', 'Dibuat untuk satu pawai, dan masih menunggunya'); q: Quad;
  /** The evening a fireworks display is supposed to happen on. */ readonly air: Air = { sky: '#3d4f8f', fog: '#d79a86', glow: '#ffb35a', sun: '#ffc58a', shade: '#8a7fae', cloudA: '#ff9f7a', cloudB: '#6a5a8f', stars: 0.5, cloud: 0.5, day: 0.78 }; private puffT = 0; private tootT = 4;
  constructor() {
    super(2, 290, 2.1); this.q = this.body = new Quad(WYRM, 1.2, 1, this.skin); this.keep = 7.4; this.walk = 2.6; this.run = 5.4; this.turn = 1.35; this.dust = '#cbb98f'; this.hex = '#ff5a24'; this.kind = { id: 'wyrm', name: this.name, boss: this.name, heavy: true, dust: this.dust };
    this.q.onStep = (_: number, v: number, p: V3) => { emit('giant', this, 'clank', p, v); this.quake(0.10 + v * 0.03, p); this.bits(p.x, p.z, 3, 1.4, this.dust, 0.3); };
    this.lumps = [['mid', 1.15, 1.2], ['hip', 1.05, 1.1], ['sh', 1.1, 1.2], ['head', 0.6, 0.6, 0.8], ['n3', 0.55, 0.6], ['fL2', 0.42, 1.2], ['fR2', 0.42, 1.2], ['hL2', 0.4, 1.1], ['hR2', 0.4, 1.1], ['t4', 0.45, 0.5]];
    for (const S of ['L', 'R']) this.part('leg' + S, 0.72, 2, (o) => this.bone(`f${S}2`, o, 0.1, 0.7), { mul: 0.85 }); this.part('boiler', 1.15, 2.4, (o) => this.bone('mid', o, 0, -0.9)); this.part('door', 0.8, 1.9, (o) => this.bone('sh', o, 1.5, -0.9), { mul: 1.25 }); this.part('tail', 0.5, 1.3, (o) => this.bone('t5', o), { mul: 0.8 }); this.part('head', 0.85, 1.8, (o) => this.bone('head', o, 0.8, 0), { mul: 1.5, stag: 1.6 });
  }
  face(o: V3) { return this.bone('head', o, 0.6, 0.2); } nose(o: V3) { return this.local('head', 0, -0.02, 1.36, o); }
  private mouth(o: V3) { return this.local('head', 0, -0.13, 1.30, o); }

  // ---- how it holds itself
  private pose(o: Partial<Quad['goal']>, rate = 6) { this.q.rate = rate; Object.assign(this.q.goal, { crouch: 0, roll: 0, twist: 0, jaw: 0.05, tail: 0, wag: 0.12, rear: 0, hop: 0, bow: 0, sit: 0, lie: 0, lid: 0, ny: 0, wing: [0.12, 0.55, 1][this.phase], flap: 0, spin: 0, tuck: 0 }, o); }
  private stance(rate = 6) { this.q.set('alert'); this.pose({}, rate); }
  protected ready() { this.q.air = false; this.q.reach = null; this.q.reachW = 0; this.stance(8); this.gaze(true); }
  settle() { this.q.air = false; this.q.reach = null; this.q.reachW = 0; this.q.look = null; if (this.won) this.pose({ lie: 0.98, np: -0.2, nc: -0.85, hp: -0.02, wing: 0.4, tail: -0.12 }, 3); else this.pose({ lie: 1.02, np: -0.46, nc: -0.45, hp: 0.05, lid: 1, jaw: 0, wing: 0, tail: -0.12, wag: 0 }, 3); }
  protected rest() { this.halt(); this.settle(); }
  protected friend(dt: number) {
    this.halt(); const { d, a } = this.toward(), near = d < 10; this.q.look = d < 16 && Math.abs(a) < 2.2 ? HEAD.copy(this.prey.pos).setY(this.prey.pos.y + 1.2).clone() : null; this.pose({ lie: 0.98, np: near ? -0.2 : 0.3, nc: -0.85, hp: -0.02, wing: near ? 0.55 + 0.18 * Math.sin(this.t * 1.5) : 0.4, tail: -0.12 + 0.12 * Math.sin(this.t * 1.1), wag: near ? 0.25 : 0.05, lid: near ? 0.35 : 0.1 }, 3); if (near && (this.tootT -= dt) < 0) { this.tootT = 9 + 6 * this.rnd(); this.toot(0.5); }
  }
  kneel() { this.pose({ lie: 0.96, np: 0.3, nc: -0.8, wing: 0.2 }, 5); }
  mounted() { this.gaze(false); this.pose({ wing: 0.3 }, 5); }
  update(dt: number) { super.update(dt); if (this.st !== 'sleep') this.wisps(dt, this.st === 'friend' ? 3 : [9, 13, 18][this.phase] + this.charge * 14, this.phase === 2 && this.fighting); }
  /** With somebody up: at a trot it walks like a dragon, and beyond that it goes like an express. */
  carried(dt: number, by: Mounts) {
    super.carried(dt, by); const v = Math.abs(by.v), g = this.q.goal, roll = v > 7.6 && !by.air; if (this.fast !== roll && !this.q.air) { this.fast = roll; emit('giant', this, roll ? 'chuff' : 'clank', this.pos, 4); } g.tuck = roll ? 1 : 0; g.crouch = roll ? 1.9 : 0; if (g.flap < 0.1) g.wing = roll ? 0.18 : 0.3; this.wisps(dt, 5 + v * 0.4, false, 0.55);
    if (roll) { const F = G.fx; if (F.rand() < dt * 30) for (const s of [1, -1]) { this.ahead(-1.6 + 3.3 * (F.rand() < 0.5 ? 1 : 0), 1.25 * s, Q); F.add({ x: Q.x, y: this.pos.y + 0.1, z: Q.z, vx: -Math.sin(this.yaw) * 3, vy: 1.5 + F.rand(), vz: -Math.cos(this.yaw) * 3, g: 6, size: 0.13, life: 0.4, kind: 5, hex: '#ffd27a', a: 1, drag: 1 }); } }
  }
  /** Out of the chimneys. */
  private wisps(dt: number, rate: number, hot: boolean, k = 1) {
    if ((this.puffT -= dt * rate) > 0) return; this.puffT = 1; const F = G.fx, s = F.rand() < 0.5 ? 1 : -1; this.local('head', 0.42 * s, 1.50, -0.46, Q); F.add({ x: Q.x, y: Q.y, z: Q.z, vx: this.vx * 0.3, vy: (2 + F.rand()) * (2 - k), vz: this.vz * 0.3, size: 0.3 * k, grow: 1.5 * k, life: 1.3 * k, hex: hot ? '#6d6470' : '#ffffff', a: 0.5 * k, drag: 0.7, wind: 1 }); if (hot) F.add({ x: Q.x, y: Q.y, z: Q.z, vy: 3, size: 0.42, grow: -0.3, life: 0.35, kind: 1, hex: '#ff9a3a', a: 0.9, wind: 0.3 });
  }
  /** The whistle, with its own cloud. */
  private toot(k = 1) { emit('giant', this, 'whistle', this.pos, k); this.local('hip', 0, 1.30, 0.23, Q); const up = G.mounts?.high === this || !!G.both?.steed.holds(this); G.fx.burst(Math.round(9 * k), { x: Q.x, y: Q.y, z: Q.z, size: up ? 0.2 : 0.35, grow: up ? 1.1 : 2.2, life: up ? 0.6 : 0.9, hex: '#ffffff', a: up ? 0.45 : 0.7, vy: up ? 11 : 5 * k, drag: 2 }, 0.1, 1.2); }
  /** From its mouth to there. */
  private flame(to: V3, k = 1) {
    this.mouth(M); this.beams[0].set(M, to, 0.34 * k, 0.75, FIRE, -1); const F = G.fx, d = Q.copy(to).sub(M), l = d.length(); d.divideScalar(l || 1); const v = l / 0.42; for (let i = 0; i < 4; i++) { const w = 0.16; F.add({ x: M.x, y: M.y, z: M.z, vx: (d.x + (F.rand() - 0.5) * w) * v, vy: (d.y + (F.rand() - 0.5) * w) * v, vz: (d.z + (F.rand() - 0.5) * w) * v, size: 0.4 + 0.3 * F.rand(), grow: (i % 2 ? 4.2 : 2.6) * k, life: 0.42, kind: i % 2 ? 2 : 1, hex: ['#ffb45a', '#ff9a3a', '#ff6a24'][i % 3], a: i % 2 ? 0.6 : 0.9, drag: 0, wind: 0 }); } if (F.rand() < 0.5) F.add({ x: to.x, y: to.y + 0.4, z: to.z, vy: 2, size: 0.8, grow: 1.6, life: 0.7, hex: '#7a6a66', a: 0.45, drag: 1 });
  }
  /** Straight ahead, with lights. */
  feat(t: number, now: (k: number) => boolean, _dt: number, m: Mounts) {
    this.charge = 1; if (now(0.03)) this.toot(0.8); if (t < 0.5) this.pose({ rear: 0.30, np: 1.2, nc: -0.7, hp: 0.2, jaw: 0.3, wing: 1 }, 9); else if (t < 1.45) { this.pose({ rear: 0.02, np: 0.12, nc: -0.5, hp: -0.12, jaw: 1, wing: 1, flap: 0.6, ny: 0.35 * Math.sin((t - 0.5) * 6.6) }, 14); const a = this.yaw + 0.32 * Math.sin((t - 0.5) * 6.6), x = this.pos.x + Math.sin(a) * 11, z = this.pos.z + Math.cos(a) * 11; this.flame(HEAD.set(x, floor(x, z) + 0.3, z), 1.3); } else this.beams[0].off();
    for (const [i, k] of [0.6, 0.9, 1.2].entries()) if (now(k)) { this.ahead(5 + i * 2.6, 0, HEAD); m.shock(HEAD, 4.6, { dmg: i ? 1.5 : 3, push: 6, lift: 6, kind: i ? 'pop' : 'plunge', stop: 0.04 }); emit('giant', this, i ? 'burn' : 'fire', HEAD); for (const s of [-1, 1]) { this.ahead(5.5 + i * 2.6, s * (0.6 + i * 0.5), Q); G.giants.burn(this, Q.x, Q.z, 0.9, 1.4, 'fire', { hurt: 0 }); } }
    if (now(1.35)) for (let i = 0; i < 4; i++) { this.ahead(3 + i * 3, i % 2 ? 4 : -4, HEAD); const x = HEAD.x, z = HEAD.z, y = this.pos.y + 7 + i; G.after(i * 0.13, () => G.giants.firework(x, y, z, PARTY[i], 1.1)); }
  }
  protected wander(dt: number, d: number, a: number) {
    this.gaze(true); this.stance(5); const off = Math.abs(a); this.aim(dt, this.turn * (off > 1.4 ? 1.5 : 1)); const v = d > this.keep + 1.4 ? clamp((d - this.keep) * 1.1, 1, d > 12 ? this.run : this.walk) : d < this.keep - 2.8 ? -1.7 : 0; this.go(off > 1.2 ? 0.8 : v * (off > 0.6 ? 0.5 : 1)); this.q.goal.jaw = 0.10 + 0.08 * Math.sin(this.t * 3); this.q.goal.wing = [0.12, 0.55, 1][this.phase] + 0.08 * Math.sin(this.t * 2); this.q.goal.roll = 0.03 * Math.sin(this.t * 2.2);
  }

  // ---- the programme for the afternoon
  tricks: Trick[] = [
    { id: 'snap', near: 0, far: 9, odds: 1.4, arc: [0, 1], run: () => this.snap([1, 2, 3][this.phase]) }, { id: 'steam', near: 0, far: 5.5, odds: 1.1, run: () => this.steam() }, { id: 'coals', near: 4, far: 30, odds: 0.9, run: () => this.coals() }, { id: 'rockets', near: 0, far: 30, odds: 1.1, run: () => this.rockets() }, { id: 'express', near: 5.5, far: 30, odds: 1.3, arc: [0, 1.3], run: () => this.express([1, 2, 3][this.phase]) },
    { id: 'fire', near: 2, far: 13, odds: 1.2, from: 1, run: () => this.sweep() }, { id: 'pins', near: 3, far: 30, odds: 1, from: 1, run: () => this.pins() }, { id: 'parade', near: 0, far: 30, odds: 1.6, from: 2, run: () => this.parade() },
  ];
  /** All of its neck, all at once. */
  private *snap(n: number): Act {
    for (let i = 0; i < n; i++) {
      const T = this.wind(i ? 0.62 : 1.05), z = this.zone('disc', this.pos.x, this.pos.z, 2.2), L = () => clamp(this.toward().d, 4.4, 7.4); let l = L(); this.gaze(false); if (!i) emit('giant', this, 'rear', this.pos);
      yield* this.wait(T, (q, dt) => { if (q < 0.72) { this.aim(dt, 2.6); l = L(); } this.go(l > 6 ? 3 : 0); const p = this.ahead(l, 0, HEAD); z.x = p.x; z.z = p.z; z.fill = q; const e = smooth(0, 0.7, q); this.q.reachW *= 0.8; this.pose({ np: 1.25, nc: -0.5, hp: -0.3 * e, jaw: 0.95 * e, crouch: 0.10 * e, tail: 0.2, wing: Math.max(0.3, this.phase * 0.5) }, 9); this.warn(q); });
      this.q.reach = Q.set(z.x - Math.sin(this.yaw) * 1.45, floor(z.x, z.z) + 1.0, z.z - Math.cos(this.yaw) * 1.45).clone(); emit('giant', this, 'lunge', this.pos); this.go(clamp((l - 5) / 0.14, 0, 16)); yield* this.wait(0.14, (q) => { this.q.reachW = Math.max(this.q.reachW, q * q); this.pose({ np: 0, nc: -0.6, hp: -0.7, bow: 0.3, jaw: 1, tail: 0.3 }, 30); }); this.halt(); this.q.reachW = 1; this.q.goal.jaw = 0;
      z.fire({ hurt: 1, push: 6.5, top: 2.4, parry: true }); emit('giant', this, 'chomp', HEAD.set(z.x, 0, z.z)); this.quake(0.75, HEAD); this.bits(z.x, z.z, 12, 4); this.clods(z.x, z.z, 12); G.fx.burst(10, { x: z.x, y: floor(z.x, z.z) + 0.4, z: z.z, size: 0.2, life: 0.5, kind: 5, hex: '#ffd27a', vy: 4, g: 9 }, 0.3, 5); this.warn(0);
      if (i < n - 1) yield* this.wait(0.22, () => { this.q.reachW *= 0.86; }); else yield* this.breath(1.45 - 0.2 * this.phase, (q) => { this.q.reachW = 1 - smooth(0.62, 0.95, q); this.pose({ np: 0.1, nc: -0.6, hp: -0.5, bow: 0.25 * (1 - q), jaw: 0.35 + 0.1 * Math.sin(q * 22) }, 5); });
    } this.q.reachW = 0; this.q.reach = null;
  }
  /** Every valve it has. */
  private *steam(): Act {
    const z = this.zone('disc', this.pos.x, this.pos.z, 6.4); this.halt(); this.gaze(false); emit('giant', this, 'hiss', this.pos); const F = G.fx; yield* this.wait(this.wind(1.0), (q) => { z.x = this.pos.x; z.z = this.pos.z; z.fill = q; this.pose({ crouch: 0.35 * q, roll: 0.03 * Math.sin(q * 70), np: 0.9, hp: -0.4, jaw: 0.1, wing: 0.1, spin: 6 * q }, 10); this.charge = q; this.warn(q); if (F.rand() < 0.35) { const s = F.rand() < 0.5 ? 1 : -1; this.ahead(F.rand() * 3 - 1.5, s * 1.1, HEAD); F.add({ x: HEAD.x, y: this.pos.y + 2.2, z: HEAD.z, vx: Math.cos(this.yaw) * s * 4, vy: 0.6, vz: -Math.sin(this.yaw) * s * 4, size: 0.25, grow: 2.2, life: 0.6, hex: '#ffffff', a: 0.6, drag: 1.5 }); } });
    this.pose({ crouch: 0, hop: 0.12, np: 1.2, jaw: 0.9, wing: 1 }, 26); z.fire({ hurt: 1, push: 11, top: 2.6 }); this.warn(0); emit('giant', this, 'steam', this.pos); this.quake(0.8); const n = 40; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + F.rand() * 0.2, v = 9 + 6 * F.rand(); F.add({ x: this.pos.x + Math.sin(a) * 1.4, y: this.pos.y + 0.6 + 1.8 * F.rand(), z: this.pos.z + Math.cos(a) * 1.4, vx: Math.sin(a) * v, vy: 0.8, vz: Math.cos(a) * v, size: 0.7, grow: 2.6, life: 0.9 + 0.3 * F.rand(), hex: i % 3 ? '#ffffff' : '#ffe9cf', a: 0.62, drag: 2.6, wind: 0.4 }); }
    if (this.phase) this.wave(this.pos.x, this.pos.z, 13, { hurt: 1 }, 9, '#ffffff'); yield* this.breath(1.0, () => this.pose({ crouch: 0.35, np: 0.3, hp: -0.2, jaw: 0.4 }, 5));
  }
  /** Fuel, returned to sender if anybody has an umbrella handy. */
  private *coals(): Act {
    const n = [4, 6, 8][this.phase], P = this.prey; this.halt(); this.gaze(true); emit('giant', this, 'inhale', this.pos); yield* this.wait(this.wind(0.95), (q, dt) => { this.aim(dt, 1.8); this.charge = q; this.warn(q * 0.8); this.pose({ np: 1.25, nc: -0.9, hp: 0.15, jaw: 0.25, wing: 0.4 + 0.3 * q }, 7); this.mouth(HEAD); G.fx.add({ x: HEAD.x, y: HEAD.y, z: HEAD.z, size: 0.4 + 0.5 * q, life: 0.08, kind: 2, hex: '#ffb04a', a: 0.7, wind: 0, drag: 0 }); }); this.warn(0);
    for (let k = 0; k < n; k++) { this.pose({ np: 0.5, nc: -0.9, hp: -0.15, jaw: 1, wing: 0.6, ny: this.toward().a * 0.6 }, 22); yield* this.wait(0.05); const p = this.mouth(V()), l = p.distanceTo(P.pos), v = 15, lead = (l / v) * 0.5, side = (k % 3 - 1) * 0.09; Q.set(P.pos.x + P.vel.x * lead, P.pos.y + 0.95, P.pos.z + P.vel.z * lead).sub(p).normalize(); const c = Math.cos(side), s = Math.sin(side); G.giants.shoot(this, 'coal', p, V(Q.x * c + Q.z * s, Q.y, Q.z * c - Q.x * s).multiplyScalar(v), { b: { hurt: 1, push: 3.5, parry: true }, bat: true, r: 0.42, life: 2.6, hex: '#ff8a2a', onLand: (s0) => { if (this.phase > 0) G.giants.burn(this, s0.p.x, s0.p.z, 0.9, 2.2); } }); emit('giant', this, 'cough', p); yield* this.wait(this.wind(0.2), (_, dt) => { this.aim(dt, 2.2); this.pose({ np: 0.8, nc: -0.9, hp: 0.05, jaw: 0.3, wing: 0.6 }, 14); }); }
    yield* this.breath(0.95, (_, dt) => { this.stance(4); this.q.goal.jaw = 0.4; this.aim(dt, 0.9); });
  }
  /** One rocket up a chimney, and somewhere for it to come down. */
  private rocket(i: number, x: number, z: number, T: number) { this.local('head', 0.42 * (i % 2 ? 1 : -1), 1.55, -0.46, Q); const c = PARTY[i % 5]; G.giants.lob(this, 'rocket', Q, x, z, T, 1.75, { hurt: 1, push: 4.5, top: 2.4 }, { gy: 13, r: 0.42, hex: c, onLand: (s) => G.giants.firework(s.p.x, s.p.y + 0.6, s.p.z, c, 0.9) }); emit('giant', this, 'fizz', Q); G.fx.burst(4, { x: Q.x, y: Q.y, z: Q.z, size: 0.3, life: 0.4, kind: 5, hex: '#ffe9a8', vy: 3, g: 5 }, 0.1, 2.5); }
  /** By kind permission, a display. */
  private *rockets(): Act {
    const n = [6, 9, 12][this.phase], P = this.prey; this.halt(); this.gaze(false); this.toot(); yield* this.wait(0.6, (q) => { this.pose({ np: 1.35, nc: -0.5, hp: 0.55 * q, jaw: 0.2, wing: 0.9, sit: 0.35 * q }, 8); this.charge = q; });
    for (let i = 0; i < n; i++) { const a = this.rnd() * TAU, d = i % 3 ? 2 + this.rnd() * 6.5 : 0.3, x = P.pos.x + Math.cos(a) * d + P.vel.x * 0.4, z = P.pos.z + Math.sin(a) * d + P.vel.z * 0.4; this.rocket(i, x, z, this.wind(1.7)); if (i % 4 === 1) { const hx = this.home.x + (this.rnd() - 0.5) * 16, hz = this.home.z + (this.rnd() - 0.5) * 16, y = this.pos.y + 14 + this.rnd() * 4, c = PARTY[(i + 2) % 5]; G.after(0.8, () => G.giants.firework(hx, y, hz, c, 1.5)); } yield* this.wait(0.17, () => { this.pose({ np: 1.35, nc: -0.5, hp: 0.5, jaw: 0.2, wing: 0.9, sit: 0.35, crouch: i % 2 ? 0.1 : 0 }, 16); this.charge = 1; }); }
    yield* this.breath(1.4, (_, dt) => { this.stance(4); this.q.goal.wing = 0.9; this.q.goal.flap = 0.3; this.aim(dt, 0.8); });
  }
  /** Feet up, wheels down, and no stops before the other end. */
  private *express(n: number): Act {
    for (let k = 0; k < n; k++) {
      const T = this.wind(k ? 0.95 : 1.4), R = 21, z = this.zone('lane', this.pos.x, this.pos.z, R, { yaw: this.yaw, a: 1.9 / R }), rails = [-1.22, 1.22].map((o) => ({ o, z: this.zone('lane', this.pos.x, this.pos.z, R, { yaw: this.yaw, a: 0.10 / R, hex: '#ffd468' }) })), F = G.fx; this.halt(); this.gaze(false); if (!k) this.toot(); emit('giant', this, 'chuff', this.pos, 0); let puff = 0;
      yield* this.wait(T, (q, dt) => { if (q < 0.72) this.aim(dt, k ? 5 : 2.8); z.yaw = this.yaw; z.x = this.pos.x; z.z = this.pos.z; z.fill = q; for (const r of rails) { this.ahead(0, r.o, HEAD); r.z.x = HEAD.x; r.z.z = HEAD.z; r.z.yaw = this.yaw; r.z.fill = 1; } this.pose({ crouch: 1.9 * smooth(0, 0.35, q), tuck: q > 0.12 ? 1 : 0, spin: 22 * q * q, np: 0.22, nc: -0.5, hp: 0.05, jaw: 0.4, wing: 0.12, tail: 0.15, roll: 0.02 * Math.sin(q * 90) }, 8); this.charge = q; this.warn(q); if ((puff -= dt) < 0) { puff = 0.06; for (const s of [1, -1]) { this.ahead(-1.7, 1.25 * s, HEAD); F.add({ x: HEAD.x, y: this.pos.y + 0.12, z: HEAD.z, vx: -Math.sin(this.yaw) * 7 * q, vy: 2 + 2 * F.rand(), vz: -Math.cos(this.yaw) * 7 * q, g: 8, size: 0.18, life: 0.45, kind: 5, hex: '#ffd27a', a: 1, drag: 0.6 }); } } });
      z.done = true; z.hot = 0.6; for (const r of rails) { r.z.done = true; r.z.hot = 0.8; } this.toot(0.7); emit('giant', this, 'chuff', this.pos, 12); let hit = false, trail = 0; const h = this.home; yield* this.wait(1.3, (q, dt) => {
        const v = 17 * smooth(0, 0.14, q) * (1 - smooth(0.76, 1, q)); this.go(v); this.pose({ crouch: 1.9, tuck: 1, spin: 0, np: 0.10, nc: -0.35, hp: 0, jaw: 0.8, wing: 0.05, tail: 0.1 }, 12); const P = G.player.pos, s = Math.sin(this.yaw), c = Math.cos(this.yaw), dx = P.x - this.pos.x, dz = P.z - this.pos.z, f = dx * s + dz * c, w = dx * c - dz * s; if (!hit && v > 5 && f > -2.4 && f < 5 && Math.abs(w) < 1.85 && P.y - floor(P.x, P.z) < 2.4) { hit = true; this.lands(this.pos.x, this.pos.z, { hurt: 1.5, push: 11, heavy: true, parry: true }); }
        if ((trail -= v * dt) < 0) { trail = 1.7; for (const s0 of [1, -1]) { this.ahead(-1.9, 1.25 * s0, HEAD); this.bits(HEAD.x, HEAD.z, 2, 1.5, '#ffffff', 0.5); if (this.phase && s0 === (Math.round(this.t * 9) % 2 ? 1 : -1)) G.giants.burn(this, HEAD.x, HEAD.z, 0.8, 2.6); } } if (Math.hypot(this.pos.x + s * 2 - h.x, this.pos.z + c * 2 - h.z) > h.r - 1.5 && f < 0) this.go(v * 0.25);
      }); this.halt(); this.warn(0); this.quake(0.5); emit('giant', this, 'brake', this.pos); if (k < n - 1) yield* this.wait(0.45, (_, dt) => { this.pose({ crouch: 1.9, tuck: 1, np: 0.5, wing: 0.1, spin: 4 }, 8); this.aim(dt, 6); });
    }
    yield* this.breath(1.25, (q, dt) => { this.pose({ crouch: q < 0.4 ? 1.2 : 0.4, tuck: q < 0.35 ? 1 : 0, np: 0.1, nc: -0.5, hp: -0.3, jaw: 0.6 }, 6); this.aim(dt, 0.5); });
  }
  /** From one side to the other, and the grass with it. */
  private *sweep(): Act {
    const s = this.toward().a > 0 ? 1 : -1, R = 12.5; this.halt(); this.gaze(false); emit('giant', this, 'inhale', this.pos); const y0 = this.yaw + this.toward().a, z = this.zone('cone', this.pos.x, this.pos.z, R, { yaw: y0, a: 0.98, b: 0.2 }); yield* this.wait(this.wind(1.25), (q, dt) => { this.yaw += (y0 - this.yaw) * Math.min(1, dt * 4); z.x = this.pos.x; z.z = this.pos.z; z.fill = q; this.pose({ np: 1.2, nc: -0.9, hp: 0.25, ny: 0.8 * s * smooth(0, 0.6, q), jaw: 0.2, wing: 0.5 + 0.5 * q, rear: 0.12 * q }, 8); this.charge = q; this.warn(q); this.mouth(HEAD); G.fx.add({ x: HEAD.x, y: HEAD.y, z: HEAD.z, size: 0.4 + 0.9 * q, life: 0.08, kind: 2, hex: '#ffb04a', a: 0.7, wind: 0, drag: 0 }); });
    z.done = true; z.hot = 0.8; this.warn(0); emit('giant', this, 'fire', this.pos); let tick = 0, lay = 0, i = 0; yield* this.wait(1.65, (q, dt) => {
      const a = y0 + 0.98 * s * (1 - 2 * smooth(0.04, 0.96, q)); this.pose({ np: 0.32, nc: -0.75, hp: -0.25, ny: (a - this.yaw) * 0.9, jaw: 1, wing: 1, flap: 0.5, tail: 0.3 }, 14); this.charge = 1; const x = this.pos.x + Math.sin(a) * 9.5, zz = this.pos.z + Math.cos(a) * 9.5; this.flame(HEAD.set(x, floor(x, zz) + 0.25, zz), 1.25);
      const P = G.player.pos, px = P.x - this.pos.x, pz = P.z - this.pos.z, l = Math.hypot(px, pz), off = Math.abs(((Math.atan2(px, pz) - a + 3 * Math.PI) % TAU) - Math.PI); if ((tick -= dt) < 0 && l < R && l > 2.4 && off < 0.2 && P.y - floor(P.x, P.z) < 2.6) { tick = 0.6; this.lands(this.pos.x, this.pos.z, { hurt: 1, push: 6 }); } if ((lay -= dt) < 0) { lay = 0.11; const r = [5.6, 9.2, 7.2, 11][i++ % 4]; G.giants.burn(this, this.pos.x + Math.sin(a) * r, this.pos.z + Math.cos(a) * r, 0.95, 2.4); }
    }); this.beams[0].off(); yield* this.breath(1.15, () => this.pose({ np: 0.2, nc: -0.6, hp: -0.3, jaw: 0.5, crouch: 0.2 }, 5));
  }
  /** Catherine wheels, off the lead. */
  private *pins(): Act {
    const n = this.phase === 2 ? 6 : 4; this.halt(); this.gaze(true); emit('giant', this, 'inhale', this.pos); yield* this.wait(this.wind(0.9), (q, dt) => { this.aim(dt, 2); this.pose({ rear: 0.35 * q, np: 1, nc: -0.9, wing: 1, flap: -0.5 * q, jaw: 0.3 }, 8); this.charge = q; this.warn(q * 0.8); }); this.warn(0);
    for (let k = 0; k < n; k++) { const s = k % 2 ? 1 : -1; emit('giant', this, 'flap', this.pos); this.ahead(2.2, 1.9 * s, HEAD); const p = HEAD.clone(); p.y = floor(p.x, p.z) + 0.6; const P = this.prey, a = Math.atan2(P.pos.x + P.vel.x * 0.35 - p.x, P.pos.z + P.vel.z * 0.35 - p.z) + (k % 3 - 1) * 0.16, v = 9.5; G.giants.shoot(this, 'pin', p, V(Math.sin(a) * v, 0, Math.cos(a) * v), { roll: true, bat: true, r: 0.52, b: { hurt: 1, push: 4, parry: true }, life: 2.6, hex: PARTY[k % 5], onLand: (o) => G.giants.firework(o.p.x, o.p.y + 0.3, o.p.z, o.hex, 0.6) }); yield* this.wait(0.26, (q, dt) => { this.aim(dt, 2.4); this.pose({ rear: 0.18, np: 0.8, nc: -0.9, wing: 1, flap: 1, jaw: 0.5, twist: 0.12 * s }, 14); void q; }); }
    yield* this.breath(1.0, (_, dt) => { this.stance(4); this.aim(dt, 0.9); });
  }
  /** What it was built for. */
  private *parade(): Act {
    this.halt(); this.gaze(false); this.toot(1.3); yield* this.wait(0.7, (q) => { this.pose({ sit: 0.8 * q, np: 1.25, nc: -0.6, hp: 0.4, jaw: 0.6, wing: 1, flap: 0.4 }, 7); this.charge = q; }); for (let k = 0; k < 3; k++) {
      const l: Zone[] = [], b = this.toward().yaw + (k % 2 ? Math.PI / 6 : 0), P = this.prey; for (let i = 0; i < 6; i++) l.push(this.zone('lane', this.pos.x, this.pos.z, 15, { yaw: b + (i * TAU) / 6, a: 1.05 / 15 })); for (let i = 0; i < 2; i++) { const a = this.rnd() * TAU; this.rocket(i + k * 2, P.pos.x + Math.cos(a) * 3.5, P.pos.z + Math.sin(a) * 3.5, this.wind(1.5)); }
      yield* this.wait(this.wind(1.0), (q) => { for (const z of l) z.fill = q; this.pose({ sit: 0.8, np: 1.25, nc: -0.6, hp: 0.4, jaw: 0.7, wing: 1, flap: 0.6 }, 10); this.charge = 1; this.warn(q); }); this.warn(0); emit('giant', this, 'fire', this.pos); this.quake(0.8); this.q.cur.hop = 0.12; for (const z of l) { z.fire({ hurt: 1, push: 5, top: 2.2 }); for (let j = 0; j < 4; j++) { const r = 3.4 + j * 3.1; G.giants.burn(this, z.x + Math.sin(z.yaw) * r, z.z + Math.cos(z.yaw) * r, 1.0, 0.85, 'fire', { hurt: 0 }); } } yield* this.wait(0.4);
    }
    yield* this.breath(1.5, () => this.pose({ crouch: 0.5, np: 0.1, nc: -0.6, hp: -0.35, jaw: 0.5, wing: 0.4 }, 4));
  }

  protected *roar(): Act {
    this.gaze(false); emit('giant', this, 'inhale', this.pos); yield* this.wait(0.55, (q) => { this.pose({ np: 0.2, nc: -0.6, hp: -0.4, crouch: 0.4 * q, wing: 0.05, jaw: 0.1 }, 8); this.charge = q; }); this.toot(1.4); emit('giant', this, 'roar', this.pos); this.wave(this.pos.x, this.pos.z, 17, { hurt: 0.5, push: 10 }, 13, '#ffd468', 0.8); this.bits(this.pos.x, this.pos.z, 26, 9, '#ffffff', 0.9);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, x = this.pos.x + Math.sin(a) * 8, z = this.pos.z + Math.cos(a) * 8, y = this.pos.y + 8 + (i % 2) * 3; G.after(0.15 + i * 0.12, () => G.giants.firework(x, y, z, PARTY[i % 5], 1.3)); } let k = 0; yield* this.wait(1.35, (q, dt) => { this.pose({ rear: 0.34, np: 1.2, nc: -0.5, hp: 0.35, jaw: 1, wing: 1, flap: 0.8 }, 13); this.charge = 1; this.quake(0.6 * (1 - q)); if ((k -= dt) < 0) { k = PULSE; this.face(HEAD); G.fx.add({ x: HEAD.x, y: HEAD.y, z: HEAD.z, size: 1.3, grow: 15, life: 0.5, kind: 6, hex: '#fff0c8', a: 0.35, drag: 0, wind: 0 }); } }); yield* this.wait(0.3, () => this.stance());
  }
  protected *down(): Act {
    this.gaze(false); this.q.reachW = 0; this.q.reach = null; this.beams[0].off(); const s = this.rnd() < 0.5 ? 1 : -1; emit('giant', this, 'groan', this.pos); yield* this.wait(0.45, (q) => { this.pose({ np: 1.0, hp: 0.3, jaw: 0.7, roll: 0.16 * s * Math.sin(q * 20), crouch: 0.3, wing: 0.7, spin: 14 }, 12); }); yield* this.wait(0.3, () => this.pose({ lie: 1.0, roll: 0.24 * s, np: -0.45, nc: -0.5, hp: -0.05, jaw: 0.5, lid: 0.6, wing: 0.22, spin: 3 }, 14)); this.quake(1.1); this.bits(this.pos.x, this.pos.z, 26, 7); emit('giant', this, 'thud', this.pos); this.local('mid', 0, 1, 0, HEAD); G.fx.burst(14, { x: HEAD.x, y: HEAD.y, z: HEAD.z, size: 0.24, life: 1, kind: 5, hex: '#ffd468', vy: 6, g: 12, spin: 6 }, 0.6, 5); this.pose({ lie: 1.0, roll: 0.24 * s, np: -0.5, nc: -0.5, hp: -0.05, jaw: 0.45, lid: 0.7, wing: 0.15, wag: 0.02, spin: 1 }, 5);
  }
  protected *up(): Act { if (this.q.goal.lie < 0.5) return; yield* this.wait(0.7, (q) => this.pose({ lie: 1 - q, np: 0.3, nc: -0.8, wing: 0.3 }, 8)); yield* this.wait(0.2, () => this.stance(6)); }
  *fall(): Act { this.q.air = false; yield* this.wait(1.6, () => this.pose({ sit: 0.95, np: 0.55, nc: -1.2, hp: -0.25, jaw: 0.35, lid: 0.7, wing: 0.25, wag: 0.02 }, 5)); }

  // ---- started by hand, first time in two years
  *intro(): Act {
    const eye = V(), cough = (k: number) => { emit('giant', this, 'cough', this.pos); for (const s of [1, -1]) { this.local('head', 0.42 * s, 1.5, -0.46, Q); G.fx.burst(6, { x: Q.x, y: Q.y, z: Q.z, size: 0.3 * k, grow: 1.6, life: 1.1, hex: '#7d7480', a: 0.7, vy: 2.4, drag: 1.4 }, 0.08, 1); } this.q.cur.np += 0.10 * k; this.q.cur.jaw = 0.5 * k; }; this.gaze(false); this.stage(10);
    this.local('head', 0.38, 0.215, 0.33, eye); const yw = this.yaw + 1.0; this.shot.look.copy(eye).setY(eye.y + 0.25); this.shot.pos.set(eye.x + Math.sin(yw) * 4.4, eye.y + 0.7, eye.z + Math.cos(yw) * 4.4); this.shot.fov = 36; G.cam.to(this.shot, 0); yield* this.wait(0.45, () => this.settle()); emit('giant', this, 'cord', this.pos); cough(0.8); yield* this.wait(0.5, () => this.settle()); emit('giant', this, 'cord', this.pos); cough(1.2); yield* this.wait(0.45, () => this.settle()); emit('giant', this, 'open', this.pos); yield* this.wait(0.7, (q) => { this.q.goal.lid = q < 0.25 || (q > 0.4 && q < 0.5) ? 0.8 : 0; this.charge = q; this.wisps(0.03, 20, false); });
    this.frame(9.5, 6.6, 0.8, 1.4, 0, 3.2, 52); G.cam.to(this.shot, 0); emit('giant', this, 'rise', this.pos); emit('giant', this, 'chuff', this.pos, 0); yield* this.wait(1.15, (q) => { this.pose({ lie: 1 - smooth(0, 0.75, q), np: lerp(-0.3, 0.9, q), nc: -0.9, wing: 0, spin: 10 * q, roll: 0.03 * Math.sin(q * 40) }, 7); this.charge = q; this.wisps(0.016, 24, false); });
    this.frame(11.5, -3.4, 0.6, 1.2, -0.6, 4.0, 56); G.cam.to(this.shot, 0); emit('giant', this, 'card', this.pos); this.toot(1.3); emit('giant', this, 'fan', this.pos); this.local('sh', 0, 0.6, 0.6, HEAD); G.fx.burst(26, { x: HEAD.x, y: HEAD.y, z: HEAD.z, size: 0.3, life: 1.1, kind: 5, hex: '#ffd468', vy: 4, g: 5, spin: 5, drag: 1 }, 0.8, 8); for (let i = 0; i < 5; i++) { this.ahead(-9 - i * 1.5, (i - 2) * 5, HEAD); const x = HEAD.x, z = HEAD.z, y = this.pos.y + 9 + ((i * 3) % 5); G.after(0.25 + i * 0.22, () => G.giants.firework(x, y, z, PARTY[i], 1.7)); } yield* this.wait(1.9, (q) => { this.pose({ rear: 0.16 * Math.sin(Math.min(1, q * 2) * Math.PI * 0.5), np: 1.15, nc: -0.9, hp: 0.2, jaw: q < 0.8 ? 1 : 0.2, wing: 1, flap: 0.2 }, 12); this.charge = 1; this.quake(0.35 * (1 - q)); }); yield* this.wait(0.4, () => this.stance(5));
  }
}
