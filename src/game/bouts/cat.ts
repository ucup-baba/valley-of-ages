import { emit, G } from '../../core/g';
import { tx } from '../../core/i18n';
import { clamp, lerp, smooth, TAU } from '../../core/math';
import { CAT } from '../../actors/giants';
import { Quad } from '../../actors/quad';
import type { Mounts } from '../mounts';
import type { Air } from '../../world/world';
import { floor, Giant, PULSE, V, type Act, type Trick, type V3, type Zone } from '../giants';

const HEAD = V(), Q = V(), COLD = '#7fdcff';
/** Ten thousand years BC: three metres at the shoulder, extremely quick, and convinced that everything is string. */
export class Frostfang extends Giant {
  id = 'cat'; name = tx('Frostfang', 'Taring Beku'); title = tx('Everything is string, if it runs', 'Semua yang lari adalah mainan'); q: Quad;
  readonly meets = { gap: 0.60, cam: [4.9, 1.4, 1.7] as [number, number, number], look: [1.35, 1.55] as [number, number], fov: 47 };
  /** Its own weather: snow, sideways. */ readonly air: Air = { sky: '#4f6fa8', fog: '#9db6d6', sun: '#cfe0ff', shade: '#6a84c0', cloudA: '#b8cdea', cloudB: '#5b76aa', cloud: 0.85, wind: 2.2, fogD: 0.013, day: 0.85 }; private side = 1; private swap = 2;
  constructor() {
    super(1, 200, 1.9); this.q = this.body = new Quad(CAT, 1.15, 1, this.skin); this.keep = 7.5; this.walk = 3.4; this.run = 9; this.turn = 2.4; this.dust = '#eef6ff'; this.hex = '#2f8fe0'; this.kind = { id: 'cat', name: this.name, boss: this.name, heavy: true, dust: this.dust };
    this.q.onStep = (_: number, v: number, p: V3) => { emit('giant', this, 'pad', p, v); if (v > 4) this.bits(p.x, p.z, 3, 1.8, '#ffffff', 0.3); };
    this.lumps = [['mid', 1.0, 1.0], ['hip', 0.95, 1.0], ['sh', 1.05, 1.2], ['head', 0.7, 0.7, 0.5], ['fL2', 0.4, 1.2], ['fR2', 0.4, 1.2], ['t4', 0.3, 0.4]];
    this.part('chest', 1.05, 2.2, (o) => this.bone('sh', o, 0.2, -1.1)); this.part('rump', 0.95, 2.0, (o) => this.bone('hip', o, 0, -1.0), { mul: 0.8 }); this.part('tail', 0.5, 1.4, (o) => this.bone('t5', o, 0, -0.5), { mul: 0.8 }); this.part('head', 0.8, 1.9, (o) => this.bone('head', o, 0.55, -0.5), { mul: 1.4, stag: 1.6 });
  }
  face(o: V3) { return this.bone('head', o, 0.5, 0.1); } nose(o: V3) { return this.bone('head', o, 1.05, -0.1); }
  // ---- how it holds itself
  private pose(o: Partial<Quad['goal']>, rate = 6) { this.q.rate = rate; Object.assign(this.q.goal, { crouch: 0.35, roll: 0, twist: 0, jaw: 0.05, ear: 0, tail: 0, wag: 0.25, rear: 0, hop: 0, bow: 0, sit: 0, lie: 0, paw: 0, lid: 0, ny: 0 }, o); }
  private stance(rate = 6) { this.q.set('alert'); this.pose({ np: 0.36, hp: -0.02, crouch: 0.55, ear: 0.7, wag: 0.4, tail: 0.25 }, rate); }
  protected ready() { this.q.air = false; this.q.clawW = [0, 0]; this.stance(8); this.gaze(true); }
  settle() { const g = this.q.goal; this.q.air = false; this.q.clawW = [0, 0]; this.q.look = null; if (this.won) { this.q.set('stand'); this.pose({ lie: 0.98, np: 0.08, hp: 0.06, crouch: 0, wag: 0.15, tail: -0.1 }, 3); } else { this.pose({ lie: 1.02, crouch: 0, np: -0.42, nc: -0.2, hp: 0.05, lid: 1, ny: 0.55, wag: 0.02, tail: -0.12, jaw: 0, ear: 0.3 }, 3); } void g; }
  protected rest(dt: number) { this.halt(); this.settle(); this.q.goal.np = -0.42 + 0.03 * Math.sin(this.t * 1.2); if (this.t % 4.8 < dt) { this.nose(HEAD); G.fx.burst(4, { x: HEAD.x, y: HEAD.y, z: HEAD.z, size: 0.25, grow: 1.1, life: 1.5, hex: '#ffffff', a: 0.4, vy: 0.3 }, 0.1, 0.5); emit('giant', this, 'snore', this.pos); } }
  protected friend(dt: number) {
    this.halt(); const { d, a } = this.toward(), near = d < 8; this.q.look = d < 15 && Math.abs(a) < 2.2 ? HEAD.copy(this.prey.pos).setY(this.prey.pos.y + 1.2).clone() : null; this.q.set('stand'); this.pose({ lie: 0.98, crouch: 0, np: 0.45, wag: near ? 0.35 : 0.1, tail: -0.1 + 0.15 * Math.sin(this.t * 0.9), lid: near ? 0.62 + 0.2 * Math.sin(this.t * 1.6) : 0.15, ear: 0 }, 3); if (near && this.t % 2.2 < dt) emit('giant', this, 'purr', this.pos);
  }
  kneel() { this.pose({ lie: 0.96, crouch: 0, np: 0.4, wag: 0.3 }, 5); }
  mounted() { this.gaze(false); this.q.clawW = [0, 0]; this.pose({ crouch: 0.12, ear: 0.1 }, 5); }
  /** One bound, and winter comes down with it. */
  feat(t: number, now: (k: number) => boolean, _dt: number, m: Mounts) {
    this.pose(t < 0.34 ? { crouch: 0.4, rear: 0.62, np: 0.8, jaw: 1, ear: 1 } : { crouch: 0.9, rear: -0.04, np: -0.05, jaw: 0.9, ear: 1, tail: 0.6 }, t < 0.34 ? 9 : 24); this.charge = 1; if (now(0.05)) emit('giant', this, 'roar', this.pos);
    if (now(0.5)) { this.ahead(3.4, 0, HEAD); m.ring(HEAD, 7, '#dff6ff'); emit('giant', this, 'slam', HEAD); this.quake(0.9, HEAD); this.bits(HEAD.x, HEAD.z, 26, 7, '#ffffff', 0.7); m.shock(HEAD, 5.5, { dmg: 4, push: 8, lift: 7, kind: 'plunge', stop: 0.09 }); for (let i = 0; i < 9; i++) { const a = this.yaw + (i - 4) * 0.27, l = 5.2 + (i % 3) * 1.7; G.after(0.03 + (i % 3) * 0.07, () => G.giants.spike(this.pos.x + Math.sin(a) * l, this.pos.z + Math.cos(a) * l, 1.5 + (i % 3) * 0.5)); } this.ahead(8, 0, HEAD); m.shock(HEAD, 5.5, { dmg: 2, push: 5, lift: 7, kind: 'pop', stop: 0.03 }); }
  }
  /** Round and round, never quite in reach. */
  protected wander(dt: number, d: number, a: number) {
    this.gaze(true); this.stance(5); this.aim(dt, this.turn * (Math.abs(a) > 1 ? 1.6 : 1)); if ((this.swap -= dt) < 0) { this.swap = 1.6 + 2.4 * this.rnd(); this.side = -this.side; } const { yaw } = this.toward(), out = clamp((this.keep - d) * 0.6, -1, 1), v = d > this.keep + 5 ? this.run * 0.7 : this.walk; const s = Math.sin(yaw), c = Math.cos(yaw), w = 1 - Math.abs(out) * 0.7; this.vx = (c * this.side * w - s * out) * v; this.vz = (-s * this.side * w - c * out) * v; this.q.goal.jaw = 0.15 + 0.12 * Math.sin(this.t * 3);
  }

  // ---- what it does about you
  tricks: Trick[] = [
    { id: 'claw', near: 0, far: 7.5, odds: 1.4, run: () => this.swipe([1, 2, 3][this.phase]) }, { id: 'pounce', near: 5, far: 30, odds: 1.5, run: () => this.pounce(1 + (this.phase > 1 ? 2 : this.phase)) }, { id: 'shards', near: 3, far: 30, odds: 1, run: () => this.shards() },
    { id: 'spikes', near: 0, far: 30, odds: 1.1, from: 1, run: () => this.spikes() }, { id: 'breath', near: 2, far: 13, odds: 1.1, from: 1, run: () => this.breath0() }, { id: 'blizzard', near: 0, far: 30, odds: 1.5, from: 2, run: () => this.blizzard() },
  ];
  /** A paw the size of a hearth rug, from the left and then from the right. */
  private *swipe(n: number): Act {
    let i: 0 | 1 = this.toward().a > 0 ? 0 : 1; for (let k = 0; k < n; k++) {
      const T = this.wind(k ? 0.52 : 0.85), s = i ? -1 : 1, z = this.zone('cone', this.pos.x, this.pos.z, 6.6, { yaw: this.yaw, a: 1.0, b: 0.16 }); this.gaze(false); this.halt(); if (!k) emit('giant', this, 'rear', this.pos);
      const at = (f: number, w: number, h: number) => { this.ahead(f, w * s, this.q.claw[i]); this.q.claw[i].y = this.pos.y + h; };
      yield* this.wait(T, (q, dt) => { if (q < 0.7) this.aim(dt, 3.2); if (this.toward().d > 5) this.go(3.4); else this.halt(); z.yaw = this.yaw; z.x = this.pos.x; z.z = this.pos.z; z.fill = q; const e = smooth(0, 0.6, q); this.q.clawW[i] = e; at(1.4, 2.5, 2.9 * e + 0.4); this.pose({ np: 0.35, crouch: 0.6, twist: 0.45 * s * e, roll: -0.10 * s * e, jaw: 0.6, ear: 1, tail: 0.5 }, 9); this.warn(q); });
      emit('giant', this, 'swish', this.pos); this.go(4); let hit = false; yield* this.wait(0.22, (q) => { const e = smooth(0, 1, q), a = lerp(1.05, -1.0, e); at(1.2 + 2.9 * Math.cos(a), 3.3 * Math.sin(a), 1.9 - 1.0 * Math.sin(e * Math.PI)); this.pose({ np: 0.2, crouch: 0.75, twist: lerp(0.45, -0.55, e) * s, roll: 0.10 * s, jaw: 0.9, ear: 1, tail: 0.5 }, 30); this.bone(i ? 'fR2' : 'fL2', HEAD); G.fx.add({ x: HEAD.x, y: HEAD.y, z: HEAD.z, size: 1.0, grow: 1.5, life: 0.22, kind: 2, hex: COLD, a: 0.7, wind: 0, drag: 0 }); G.fx.burst(3, { x: HEAD.x, y: HEAD.y, z: HEAD.z, size: 0.18, life: 0.4, kind: 8, hex: '#eafaff', drag: 1, g: 4 }, 0.3, 4); if (!hit && q > 0.4) { hit = true; z.fire({ hurt: 1, push: 8, top: 2.4, parry: true }); } });
      this.halt(); this.warn(0); this.quake(0.35); yield* this.wait(0.12, (q) => { this.q.clawW[i] = 1 - q; }); this.q.clawW[i] = 0; i = i ? 0 : 1;
    }
    yield* this.breath(1.05, () => this.pose({ np: 0.1, hp: -0.2, crouch: 0.75, jaw: 0.4, wag: 0.3 }, 5));
  }
  /** Down in front, up behind, a certain amount of wriggling, and then all of it at once. */
  private *pounce(n: number): Act {
    for (let k = 0; k < n; k++) {
      const T = this.wind(k ? 0.75 : 1.25), P = this.prey, z = this.zone('disc', P.pos.x, P.pos.z, 3.3); this.halt(); this.gaze(true); emit('giant', this, 'wriggle', this.pos);
      yield* this.wait(T, (q, dt) => { if (q < 0.74) { this.aim(dt, 5); const v = 0.35, h = this.home; let x = P.pos.x + P.vel.x * v, zz = P.pos.z + P.vel.z * v; const l = Math.hypot(x - h.x, zz - h.z), m = this.reach; if (l > m) { x = h.x + ((x - h.x) / l) * m; zz = h.z + ((zz - h.z) / l) * m; } const e = 1 - Math.exp(-9 * dt); z.x += (x - z.x) * e; z.z += (zz - z.z) * e; } z.fill = q; this.pose({ bow: 0.75, crouch: 0.7, np: 0.15, twist: 0.16 * Math.sin(q * 34), wag: 0.9, tail: 0.8, ear: 1, jaw: 0.25 }, 9); this.warn(q); });
      const x0 = this.pos.x, z0 = this.pos.z, a = Math.atan2(z.x - x0, z.z - z0), l = Math.max(0, Math.hypot(z.x - x0, z.z - z0) - 1.3), x1 = x0 + Math.sin(a) * l, z1 = z0 + Math.cos(a) * l; this.yaw = a; this.gaze(false); emit('giant', this, 'leap', this.pos); this.bits(x0, z0, 14, 5, '#ffffff', 0.7); this.q.air = true; const D = 0.62, y0 = floor(x0, z0), y1 = floor(x1, z1);
      yield* this.wait(D, (q) => { this.pos.x = lerp(x0, x1, q); this.pos.z = lerp(z0, z1, q); this.high = lerp(y0, y1, q) + 4.2 * 4 * q * (1 - q) * clamp(l / 9, 0.55, 1); this.pose({ crouch: 0.1, rear: lerp(0.42, -0.30, q), np: 0.3, jaw: 0.95, ear: 1, tail: 0.4 }, 14); z.fill = 1; }); this.high = null; this.q.air = false; this.halt();
      this.pose({ crouch: 1.0, np: 0.05, jaw: 1, ear: 1, tail: 0.7 }, 26); z.fire({ hurt: 1, push: 8, top: 2.2, heavy: true }); emit('giant', this, 'slam', this.pos); this.quake(1.05); this.bits(z.x, z.z, 24, 7, '#ffffff', 0.8); this.wave(z.x, z.z, this.phase ? 13 : 9, { hurt: 1 }, 8.6, '#cdf2ff'); this.warn(0);
      if (this.phase) for (let i = 0; i < 10; i++) { const q = (i / 10) * TAU, r = 3.6 + (i % 2) * 0.9; G.giants.spike(z.x + Math.sin(q) * r, z.z + Math.cos(q) * r, 1.3 + (i % 2) * 0.5); }
      yield* this.wait(k < n - 1 ? 0.35 : 0.3, () => this.pose({ crouch: 0.9, np: 0.1, jaw: 0.5, ear: 0.8 }, 6));
    }
    yield* this.breath(1.15, (_, dt) => { this.stance(4); this.q.goal.jaw = 0.4; this.aim(dt, 0.8); });
  }
  /** Shakes its shoulders, and what was growing there comes off. */
  private *shards(): Act {
    const n = [5, 7, 10][this.phase], P = this.prey; this.halt(); this.gaze(true); emit('giant', this, 'inhale', this.pos); const up: V3[] = []; for (let i = 0; i < n; i++) up.push(V());
    const place = (i: number, q: number) => { const a = lerp(-1.25, 1.25, n > 1 ? i / (n - 1) : 0.5); this.bone('sh', up[i], -0.3, 1.0 + 1.9 * q * Math.cos(a)); const c = Math.cos(this.yaw), s = Math.sin(this.yaw), w = Math.sin(a) * 3.1 * q; up[i].x += c * w; up[i].z -= s * w; return up[i]; };
    yield* this.wait(this.wind(1.15), (q, dt) => { this.aim(dt, 1.6); this.charge = q; this.warn(q * 0.8); this.pose({ np: 0.75, crouch: 0.3, twist: 0.10 * Math.sin(q * 40) * (1 - q), ear: 1, jaw: 0.3 + 0.5 * q, tail: 0.6 }, 8); for (let i = 0; i < n; i++) { const p = place(i, smooth(0, 0.6, q)); G.fx.add({ x: p.x, y: p.y, z: p.z, size: 0.55 * q + 0.15, life: 0.07, kind: 2, hex: COLD, a: 0.55, wind: 0, drag: 0 }); if (this.rnd() < dt * 9) G.fx.add({ x: p.x, y: p.y, z: p.z, size: 0.5, life: 0.25, kind: 5, hex: '#ffffff', a: 0.9, wind: 0, drag: 0 }); } });
    this.warn(0); emit('giant', this, 'roar2', this.pos); for (let k = 0; k < n; k++) { const i = k % 2 ? n - 1 - (k >> 1) : k >> 1, p = place(i, 1).clone(), l = p.distanceTo(P.pos), v = 17, lead = (l / v) * 0.55; Q.set(P.pos.x + P.vel.x * lead, P.pos.y + 0.95, P.pos.z + P.vel.z * lead).sub(p).normalize().multiplyScalar(v); G.giants.shoot(this, 'ice', p, Q, { b: { hurt: 1, push: 3.5, parry: true }, bat: true, r: 0.42, life: 2.4, hex: '#bfefff' }); emit('giant', this, 'fling', p); yield* this.wait(this.wind(0.16), (_, dt) => { this.aim(dt, 2.4); this.pose({ np: 0.25, crouch: 0.55, jaw: 0.95, ear: 1 }, 14); }); }
    yield* this.breath(0.9, (_, dt) => { this.stance(4); this.aim(dt, 1); });
  }
  /** Both paws on the ice, and the ice does as it is told. */
  private *spikes(): Act {
    const n = this.phase === 2 ? 3 : 2; for (let k = 0; k < n; k++) {
      const T = this.wind(k ? 0.7 : 0.95), R = 17, m = this.phase === 2 ? 5 : 3, l: Zone[] = []; this.halt(); this.gaze(false); this.aim(0.3, 3); for (let i = 0; i < m; i++) l.push(this.zone('lane', this.pos.x, this.pos.z, R, { yaw: this.yaw + (i - (m - 1) / 2) * 0.42, a: 0.95 / R })); if (!k) emit('giant', this, 'rear', this.pos);
      yield* this.wait(T, (q, dt) => { if (q < 0.55) this.aim(dt, 2.4); l.forEach((z, i) => { z.yaw = this.yaw + (i - (m - 1) / 2) * 0.42; z.x = this.pos.x; z.z = this.pos.z; z.fill = q; }); const e = smooth(0, 0.7, q); this.pose({ rear: 0.55 * e, crouch: 0.3, np: 0.55, jaw: 0.6 * e, ear: 1, tail: -0.2 }, 9); this.charge = q; this.warn(q); });
      this.pose({ rear: -0.05, crouch: 1.0, np: -0.05, jaw: 1, ear: 1, tail: 0.8 }, 28); yield* this.wait(0.11); emit('giant', this, 'slam', this.pos); this.quake(0.9); this.warn(0); for (const z of l) { z.fire({ hurt: 1, push: 5.5, top: 1.9 }); for (let i = 1; i < 9; i++) { const r = 1.6 + i * 1.8, x = z.x + Math.sin(z.yaw) * r, zz = z.z + Math.cos(z.yaw) * r; G.after(i * 0.028, () => G.giants.spike(x, zz, 0.9 + i * 0.13)); } } yield* this.wait(0.42, () => this.pose({ crouch: 0.9, np: 0.0, jaw: 0.6, ear: 0.9 }, 8));
    }
    yield* this.breath(1.1, () => this.pose({ crouch: 0.8, np: -0.1, hp: -0.25, jaw: 0.45, wag: 0.2 }, 4));
  }
  /** A long breath of the coldest night there ever was, from one side to the other. */
  private *breath0(): Act {
    const s = this.toward().a > 0 ? 1 : -1, R = 12.5, z = this.zone('cone', this.pos.x, this.pos.z, R, { yaw: this.yaw, a: 0.95, b: 0.12 }); this.halt(); this.gaze(false); emit('giant', this, 'inhale', this.pos); const y0 = this.yaw + this.toward().a; yield* this.wait(this.wind(1.2), (q, dt) => { this.yaw += (y0 - this.yaw) * Math.min(1, dt * 4); z.yaw = y0; z.x = this.pos.x; z.z = this.pos.z; z.fill = q; this.pose({ np: 0.85, hp: 0.15, crouch: 0.35, ny: 0.75 * s * smooth(0, 0.6, q), jaw: 0.2, ear: 1, tail: 0.3 }, 8); this.charge = q; this.warn(q); });
    z.done = true; z.hot = 0.9; this.warn(0); emit('giant', this, 'breath', this.pos); let tick = 0; yield* this.wait(1.7, (q, dt) => {
      const a = y0 + 0.95 * s * (1 - 2 * smooth(0.04, 0.96, q)); this.pose({ np: 0.10, hp: -0.12, crouch: 0.6, ny: (a - this.yaw) * 0.9, jaw: 1, ear: 1, tail: 0.6 }, 14); this.nose(HEAD); this.charge = 1; const F = G.fx, dx = Math.sin(a), dz = Math.cos(a); for (let i = 0; i < 4; i++) { const w = (F.rand() - 0.5) * 0.42, v = 14 + 6 * F.rand(); if (i < 2) F.add({ x: HEAD.x, y: HEAD.y, z: HEAD.z, vx: (dx + dz * w) * v, vy: -2.6 - 1.6 * F.rand(), vz: (dz - dx * w) * v, size: 0.22 + 0.2 * F.rand(), grow: 2.3, life: 0.6, hex: i % 2 ? '#ffffff' : '#c4eeff', a: 0.30, drag: 0.4, wind: 0 }); else F.add({ x: HEAD.x, y: HEAD.y, z: HEAD.z, vx: (dx + dz * w) * v * 1.3, vy: -2, vz: (dz - dx * w) * v * 1.3, size: 0.5, life: 0.5, kind: 8, hex: '#eafcff', a: 0.9, drag: 0.2, wind: 0 }); }
      const P = G.player.pos, px = P.x - this.pos.x, pz = P.z - this.pos.z, l = Math.hypot(px, pz), off = Math.abs(((Math.atan2(px, pz) - a + 3 * Math.PI) % TAU) - Math.PI); if ((tick -= dt) < 0 && l < R && l > 1.4 && off < 0.26 && P.y - floor(P.x, P.z) < 2.6) { tick = 0.6; this.lands(this.pos.x, this.pos.z, { hurt: 1, push: 6 }); }
      if (this.rnd() < dt * 9) { const r = 3 + this.rnd() * (R - 4), b = a + (this.rnd() - 0.5) * 0.4; G.giants.spike(this.pos.x + Math.sin(b) * r, this.pos.z + Math.cos(b) * r, 0.7 + this.rnd() * 0.6); }
    }); yield* this.breath(1.1, () => this.pose({ np: 0.0, hp: -0.2, crouch: 0.7, jaw: 0.4 }, 5));
  }
  /** Calls the weather by its first name. */
  private *blizzard(): Act {
    this.halt(); this.gaze(false); emit('giant', this, 'inhale', this.pos); yield* this.wait(0.8, (q) => { this.pose({ sit: 0.9 * q, crouch: 0, np: 1.15, hp: 0.6, jaw: 0.2, ear: 0.6 }, 7); this.charge = q; }); emit('giant', this, 'howl', this.pos); const P = this.prey; for (let k = 0; k < 5; k++) {
      for (let i = 0; i < 6; i++) { const a = this.rnd() * TAU, d = i ? 2.4 + this.rnd() * 7 : 0.2, x = P.pos.x + Math.cos(a) * d + P.vel.x * 0.5, z = P.pos.z + Math.sin(a) * d + P.vel.z * 0.5, y = floor(x, z); G.giants.lob(this, 'ice', V(x + (this.rnd() - 0.5) * 6, y + 18, z + (this.rnd() - 0.5) * 6), x, z, this.wind(1.15) + i * 0.05, 1.5, { hurt: 1, push: 4, top: 2.4 }, { gy: 8, r: 0.6, hex: '#dff6ff', onLand: (s) => G.giants.spike(s.p.x, s.p.z, 1.2) }); }
      yield* this.wait(0.62, () => { this.pose({ sit: 0.9, crouch: 0, np: 1.2, hp: 0.7, jaw: 0.9, ear: 0.5 }, 8); this.charge = 1; const F = G.fx; for (let i = 0; i < 3; i++) { const a = F.rand() * TAU, r = 3 + F.rand() * 12; F.add({ x: this.home.x + Math.cos(a) * r, y: this.pos.y + 1 + F.rand() * 6, z: this.home.z + Math.sin(a) * r, vx: -Math.sin(a) * 9, vz: Math.cos(a) * 9, vy: -1, size: 0.07 + 0.08 * F.rand(), life: 0.9, hex: '#ffffff', a: 0.9, wind: 0, drag: 0.1 }); } });
    }
    yield* this.wait(0.35, () => this.stance(6)); yield* this.pounce(1);
  }
  private *bellow(b: number): Act { emit('giant', this, 'inhale', this.pos); yield* this.wait(0.45, (q) => { this.pose({ bow: 0.35, crouch: 0.6, np: 0.05, hp: -0.3, jaw: 0.1, ear: 1 }, 8); this.charge = q; }); emit('giant', this, 'roar', this.pos); let k = 0; yield* this.wait(b, (q, dt) => { this.pose({ crouch: 0.15, rear: 0.16, np: 0.9, hp: 0.18, jaw: 1 - 0.3 * smooth(0.8, 1, q), ear: 1, tail: 0.8, wag: 0.5 }, 13); this.charge = 1; this.quake(0.6 * (1 - q)); if ((k -= dt) < 0) { k = PULSE; this.face(HEAD); G.fx.add({ x: HEAD.x, y: HEAD.y, z: HEAD.z, size: 1.2, grow: 15, life: 0.5, kind: 6, hex: '#dff6ff', a: 0.35, drag: 0, wind: 0 }); } }); }
  protected *roar(): Act { this.gaze(false); yield* this.bellow(0.35); this.wave(this.pos.x, this.pos.z, 17, { hurt: 0.5, push: 10 }, 13, this.phase === 2 ? '#c79bff' : '#bfefff', 0.8); this.bits(this.pos.x, this.pos.z, 26, 9, '#ffffff', 0.9); const n = this.phase === 2 ? 16 : 10; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, r = 4.6 + (i % 2) * 1.2; G.giants.spike(this.pos.x + Math.sin(a) * r, this.pos.z + Math.cos(a) * r, 1.5 + (i % 2) * 0.7); } yield* this.wait(1.0, () => this.pose({ crouch: 0.1, rear: 0.2, np: 0.95, hp: 0.2, jaw: 1, ear: 1, tail: 0.9 }, 12)); yield* this.wait(0.3, () => this.stance()); }
  protected *down(): Act { this.gaze(false); this.high = null; this.q.clawW = [0, 0]; const s = this.rnd() < 0.5 ? 1 : -1; emit('giant', this, 'groan', this.pos); yield* this.wait(0.4, (q) => this.pose({ np: 1.0, hp: 0.3, jaw: 0.8, roll: 0.3 * s * q, crouch: 0.3 }, 10)); this.q.air = true; yield* this.wait(0.36, () => this.pose({ lie: 1.0, crouch: 0, roll: 1.25 * s, np: -0.05, hp: 0, jaw: 0.5, lid: 0.5, ny: -0.2 * s }, 12)); this.quake(1.1); this.bits(this.pos.x, this.pos.z, 28, 7, '#ffffff', 0.9); emit('giant', this, 'thud', this.pos); this.pose({ lie: 1.0, crouch: 0, roll: 1.25 * s, np: -0.1, hp: -0.05, jaw: 0.45, lid: 0.6, ny: -0.2 * s, ear: 0.4, wag: 0.1 }, 5); }
  protected *up(): Act { if (!this.q.air) return; yield* this.wait(0.5, (q) => { this.pose({ lie: 1 - q, roll: 0.3 * (1 - q), np: 0.3, crouch: 0.6 }, 8); if (q > 0.55) this.q.air = false; }); this.q.air = false; yield* this.wait(0.3, () => this.stance(6)); }
  *fall(): Act { this.high = null; this.q.air = false; yield* this.wait(1.6, () => this.pose({ sit: 1, crouch: 0, np: 0.55, hp: -0.15, jaw: 0.3, lid: 0.7, ear: 0.4, wag: 0.1 }, 5)); }
  // ---- woken from a nap that had been going rather well
  *intro(): Act {
    const eye = V(), shot = { pos: V(), look: V(), fov: 30 }; this.gaze(false); const frame = (f: number, sd: number, up: number, lf: number, ls: number, lu: number, fov: number) => { this.ahead(f, sd, shot.pos); shot.pos.y = floor(shot.pos.x, shot.pos.z) + up; this.ahead(lf, ls, shot.look); shot.look.y = this.pos.y + lu; shot.fov = fov; };
    // an ear, an eye
    this.bone('head', eye, 0.4, 0.15); const yw = this.yaw + 0.55; shot.look.copy(eye); shot.pos.set(eye.x + Math.sin(yw + 0.5) * 4.6, eye.y + 0.5, eye.z + Math.cos(yw + 0.5) * 4.6); G.cam.to(shot, 0.35); yield* this.wait(0.8, (q) => { this.rest(0); this.q.goal.ear = q > 0.5 ? Math.sin(q * 60) : 0.3; }); emit('giant', this, 'open', this.pos); yield* this.wait(0.7, (q) => { this.q.goal.lid = 0; this.charge = q; this.q.goal.hp = 0.15; });
    // a stretch, because one is still a cat
    this.stage(); frame(6.5, 5.2, 0.8, 0.4, 0, 1.6, 48); G.cam.to(shot, 0); emit('giant', this, 'rise', this.pos); yield* this.wait(0.7, (q) => this.pose({ lie: 1 - smooth(0, 0.8, q), crouch: 0.2, np: 0.3 }, 7)); yield* this.wait(1.0, (q) => { this.pose({ bow: 1.05 * Math.sin(Math.min(1, q * 1.4) * Math.PI * 0.5), crouch: 0.35, np: 0.45, hp: 0.35, jaw: Math.sin(q * Math.PI) * 1.05, tail: 1.1, lid: 0.8 * Math.sin(q * Math.PI), ear: 0.8 }, 7); });
    // and then not a pet at all
    frame(7.4, -2.0, 0.7, 1.2, 0, 3.2, 52); G.cam.to(shot, 0); emit('giant', this, 'card', this.pos); yield* this.bellow(1.5); yield* this.wait(0.5, () => this.stance(5));
  }
}
