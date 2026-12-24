import { emit, G } from '../../core/g';
import { tx } from '../../core/i18n';
import { clamp, lerp, smooth, TAU } from '../../core/math';
import { REX } from '../../actors/giants';
import { Strider } from '../../actors/strider';
import type { Mounts } from '../mounts';
import type { Air } from '../../world/world';
import { floor, Giant, PULSE, V, type Act, type Trick, type V3, type Zone } from '../giants';

const HEAD = V();
/** Sixty-six million years BC: five metres at the hip, and struck by lightning at an impressionable age. */
export class OldThunder extends Giant {
  id = 'rex'; name = tx('Old Thunder', 'Si Guntur Tua'); title = tx('Has never once been woken politely', 'Belum pernah dibangunkan dengan sopan'); q: Strider;
  /** Its own weather: a front coming in, and the light under it. */ readonly air: Air = { sky: '#5f7480', fog: '#a3a894', glow: '#ffe2a0', sun: '#ffe0b0', shade: '#7d93a0', cloudA: '#b9b49c', cloudB: '#56616a', cloud: 0.95, wind: 1.6, day: 0.92, fogD: 0.0085 };
  constructor() {
    super(0, 165, 2.1); this.q = this.body = new Strider(REX, 1.2, 1, this.skin); this.keep = 6.4; this.walk = 2.7; this.run = 6.5; this.turn = 1.35; this.dust = '#c9a878'; this.hex = '#ff5a24'; this.kind = { id: 'rex', name: this.name, boss: this.name, heavy: true, dust: this.dust };
    this.q.onStep = (_: number, v: number, p: V3) => { emit('giant', this, 'step', p, v); this.quake(0.12 + v * 0.03, p); this.bits(p.x, p.z, 4, 1.6, this.dust, 0.35); };
    this.lumps = [['cL', 0.55, 1.5], ['cR', 0.55, 1.5], ['mid', 1.35, 1.3], ['hip', 1.2, 1.2], ['sh', 1.15, 1.2], ['head', 0.75, 0.7, 0.9], ['t2', 0.7, 0.8], ['t5', 0.5, 0.6]];
    const foot = (i: 0 | 1) => (o: V3) => o.copy(this.q.feet[i].p).setY(this.q.feet[i].p.y + 0.95 + this.q.raise[i * 2]);
    this.part('footL', 0.72, 1.9, foot(0), { mul: 0.8 }); this.part('footR', 0.72, 1.9, foot(1), { mul: 0.8 }); this.part('body', 1.3, 2.2, (o) => this.bone('mid', o), { when: () => this.st === 'stun' }); this.part('tail', 0.55, 1.2, (o) => this.bone('t6', o), { mul: 0.8 }); this.part('head', 0.85, 1.7, (o) => this.bone('head', o, 0.9, 0), { mul: 1.5, stag: 1.6 });
  }
  face(o: V3) { return this.bone('head', o, 0.6, 0.2); } nose(o: V3) { return this.bone('head', o, 2.05, -0.1); }
  // ---- how it holds itself
  private pose(o: Partial<Strider['goal']>, rate = 6) { this.q.rate = rate; Object.assign(this.q.goal, { crouch: 0, pitch: 0, roll: 0, twist: 0, jaw: 0.05, arm: 0.2, tail: 0, tside: 0, crest: [0.05, 0.4, 1][this.phase], legs: 0, tall: 0, lid: 0, ny: 0 }, o); }
  private stance(rate = 6) { this.q.set('alert'); this.pose({}, rate); }
  protected ready() { this.q.air = false; this.stance(8); this.gaze(true); }
  settle() { this.q.air = false; this.q.raise.fill(0); this.q.look = null; if (this.won) { this.q.set('alert'); this.pose({ crouch: 1.65, tside: 0.5, crest: 0 }, 3); } else { this.q.set('stand'); this.pose({ np: -0.62, nc: 0.25, hp: 0.12, crouch: 1.78, tside: 0.75, ny: 0.35, lid: 1, jaw: 0, crest: 0 }, 3); } }
  protected rest(dt: number) { this.halt(); this.settle(); this.q.goal.jaw = 0.10 + 0.10 * Math.sin(this.t * 1.1); this.q.goal.crouch = 1.78 + 0.035 * Math.sin(this.t * 1.1); if (this.t % 5.6 < dt) { this.bone('head', HEAD, 1.7, 0); G.fx.burst(3, { x: HEAD.x, y: HEAD.y, z: HEAD.z, size: 0.25, grow: 0.9, life: 1.4, hex: '#ffffff', a: 0.35, vy: 0.3 }, 0.1, 0.5); emit('giant', this, 'snore', this.pos); } }
  protected friend(dt: number) {
    this.halt(); const { d, a } = this.toward(), near = d < 9.5; this.q.look = d < 16 && Math.abs(a) < 2.2 ? HEAD.copy(this.prey.pos).setY(this.prey.pos.y + 1.2).clone() : null; this.q.set('alert'); this.pose({ crouch: 1.7 + 0.03 * Math.sin(this.t * 1.3), np: near ? 0.05 : 0.55, nc: 0.3, hp: near ? -0.1 : 0, crest: 0.05, lid: near ? 0.55 : 0.1, tside: near ? 0.5 * Math.sin(this.t * 3.2) : 0.5, jaw: 0.04 }, 3); void dt;
  }
  kneel() { this.pose({ crouch: 1.7, tail: -0.1 }, 5); }
  mounted() { this.gaze(false); this.pose({ crest: 0.35, jaw: 0.08, arm: 0.25 }, 5); }
  /** Up with the head, down with the jaws, and the weather comes too. */
  feat(t: number, now: (k: number) => boolean, _dt: number, m: Mounts) {
    const q = this.q; q.rate = t < 0.5 ? 8 : 20; if (t < 0.5) this.pose({ np: 1.35, nc: 0.9, hp: 0.2, pitch: 0.34, jaw: 0.95, arm: 0.8, crest: 1, tail: -0.15 }, 8); else if (t < 1.05) this.pose({ np: -0.55, nc: -0.35, hp: -0.55, pitch: -0.34, crouch: 0.7, jaw: t > 0.62 ? 0 : 1, arm: 0.9, crest: 1, tail: 0.35 }, 22); else this.pose({ np: 0.8, nc: 0.4, jaw: 0.9, crest: 1, arm: 0.6 }, 9); this.charge = 1;
    if (now(0.05)) emit('giant', this, 'roar', this.pos); if (now(0.62)) { this.ahead(6.2, 0, HEAD); emit('giant', this, 'chomp', HEAD); m.ring(HEAD, 6, '#bff0ff'); this.bits(HEAD.x, HEAD.z, 22, 6, this.dust, 0.7); this.clods(HEAD.x, HEAD.z, 16); this.quake(1, HEAD); m.shock(HEAD, 5, { dmg: 4, push: 9, lift: 7, kind: 'plunge', stop: 0.09 }); for (let i = 0; i < 5; i++) { const a = this.yaw + (i - 2) * 0.42, l = 7.5 + (i % 2) * 2.4; G.giants.strike(this.pos.x + Math.sin(a) * l, this.pos.z + Math.cos(a) * l, '#8fe6ff', 0.5); } this.ahead(9, 0, HEAD); m.shock(HEAD, 5.5, { dmg: 2, push: 5, lift: 6, kind: 'pop', stop: 0.03 }); }
  }
  protected wander(dt: number, d: number, a: number) {
    this.gaze(true); this.stance(5); const off = Math.abs(a); this.aim(dt, this.turn * (off > 1.4 ? 1.5 : 1)); const v = d > this.keep + 1.2 ? clamp((d - this.keep) * 1.1, 1, d > 12 ? this.run : this.walk) : d < this.keep - 2.4 ? -1.7 : 0; this.go(off > 1.2 ? 0.8 : v * (off > 0.6 ? 0.5 : 1)); this.q.goal.jaw = 0.12 + 0.1 * Math.sin(this.t * 3); this.q.goal.tside = 0.25 * Math.sin(this.t * 1.7);
  }

  // ---- what it does about you
  tricks: Trick[] = [
    { id: 'bite', near: 2.5, far: 9.5, odds: 1.3, upto: 1, arc: [0, 0.8], run: () => this.bite(1) }, { id: 'bites', near: 2.5, far: 11, odds: 1.5, from: 1, arc: [0, 0.8], run: () => this.bite(3) }, { id: 'stomp', near: 0, far: 7, odds: 1, run: () => this.stomp() },
    { id: 'tail', near: 0, far: 9, odds: 0.7, arc: [0.9, 4], run: () => this.sweep() }, { id: 'tail', near: 0, far: 6.5, odds: 0.45, run: () => this.sweep() }, { id: 'charge', near: 5, far: 30, odds: 1.1, arc: [0, 0.9], run: () => this.charging() }, { id: 'rocks', near: 0, far: 30, odds: 0.9, from: 1, run: () => this.rocks() }, { id: 'storm', near: 0, far: 30, odds: 1.5, from: 2, run: () => this.storm() },
  ];
  /** Up with the head, and down again on whoever is standing there. */
  private *bite(n: number): Act {
    for (let i = 0; i < n; i++) {
      const T = this.wind(i ? 0.62 : 1.05), z = this.zone('disc', this.pos.x, this.pos.z, 2.35), L = () => clamp(this.toward().d, 4.4, 7.2); this.gaze(false); emit('giant', this, 'rear', this.pos); let l = L();
      yield* this.wait(T, (q, dt) => { if (q < 0.72) { this.aim(dt, 2.6); l = L(); } this.go(l > 5.4 ? 3.2 : 0); const p = this.ahead(l, 0, HEAD); z.x = p.x; z.z = p.z; z.fill = q; const e = smooth(0, 0.7, q); this.pose({ np: lerp(0.8, 1.35, e), nc: 0.9, hp: 0.15 * e, pitch: 0.34 * e, jaw: 0.95 * e, arm: 0.7, crouch: 0.12 * e, crest: 1, tail: -0.15 }, 9); this.warn(q); });
      this.pose({ np: -0.60, nc: -0.35, hp: -0.55, pitch: -0.40, crouch: 0.85, jaw: 1, arm: 0.9, crest: 1, tail: 0.35 }, 26); emit('giant', this, 'lunge', this.pos); this.go(clamp((l - 4.5) / 0.14, 0, 20)); yield* this.wait(0.14); this.halt(); this.q.goal.jaw = 0; z.fire({ hurt: 1, push: 6.5, top: 2.4, parry: true }); emit('giant', this, 'chomp', HEAD.set(z.x, 0, z.z)); this.quake(0.75, HEAD); this.bits(z.x, z.z, 12, 4); this.clods(z.x, z.z, 12); this.warn(0);
      if (i < n - 1) yield* this.wait(0.24); else yield* this.breath(1.45 - 0.2 * this.phase, (q) => { this.pose({ np: lerp(-0.62, -0.3, smooth(0.6, 1, q)), nc: -0.35, hp: -0.5, pitch: -0.36, crouch: 0.8, jaw: 0.3 + 0.1 * Math.sin(q * 20), arm: 0.4 }, 5); });
    }
  }
  /** One foot up, and the whole of it down. */
  private *stomp(): Act {
    const T = this.wind(1.1), s = Math.sin(this.yaw), c = Math.cos(this.yaw), P = this.prey.pos, i = (P.x - this.pos.x) * c - (P.z - this.pos.z) * s > 0 ? 0 : 1, f = this.q.feet[i].p, z = this.zone('disc', f.x + s * 1.1, f.z + c * 1.1, 3.0); this.halt(); this.gaze(false);
    yield* this.wait(T, (q) => { const e = smooth(0, 0.6, q); this.q.raise[i * 2] = 2.3 * e; this.q.raise[i * 2 + 1] = 1.5 * e; z.fill = q; this.pose({ pitch: 0.30 * e, roll: (i ? -1 : 1) * 0.16 * e, np: 0.9, hp: -0.5 * e, jaw: 0.5 * e, arm: 0.6, tail: -0.2, crest: 0.8 }, 9); this.warn(q); });
    yield* this.wait(0.09, (q) => { this.q.raise[i * 2] = 2.3 * (1 - q * q); }); this.q.raise[i * 2] = 0; this.pose({ pitch: -0.10, crouch: 0.55, np: 0.5, jaw: 1, arm: 0.8 }, 20); z.fire({ hurt: 1, push: 7, top: 1.5, heavy: true }); this.wave(z.x, z.z, 13, { hurt: 1 }, 8.4); this.quake(1.25, f); this.bits(z.x, z.z, 20, 6, this.dust, 0.8); this.clods(z.x, z.z, 22, 8); emit('giant', this, 'slam', f); this.warn(0);
    if (this.phase === 2) { const n = 5, b = this.rnd() * TAU, l: Zone[] = []; for (let k = 0; k < n; k++) l.push(this.zone('lane', z.x, z.z, 13, { yaw: b + (k / n) * TAU, a: 0.9 / 13, hex: '#59c8ff' })); this.charge = 1; yield* this.wait(this.wind(0.8), (q) => l.forEach((o) => (o.fill = q))); for (const o of l) { o.fire({ hurt: 1, push: 5, top: 1.4 }); for (let k = 1; k < 4; k++) G.giants.strike(o.x + Math.sin(o.yaw) * k * 3.6, o.z + Math.cos(o.yaw) * k * 3.6, '#8fe6ff', 0.4); } this.quake(0.8); }
    yield* this.wait(0.25, (q) => { this.q.raise[i * 2 + 1] = 1.5 * (1 - q); }); this.q.raise.fill(0); yield* this.breath(0.9, () => this.pose({ crouch: 0.35, np: 0.4, jaw: 0.35 }, 5));
  }
  /** All the way round, tail first. */
  private *sweep(): Act {
    const T = this.wind(0.85), z = this.zone('ring', this.pos.x, this.pos.z, 9.2, { a: 0.22 }), side = this.toward().a > 0 ? 1 : -1; this.halt(); this.gaze(false);
    yield* this.wait(T, (q) => { const e = smooth(0, 0.8, q); z.fill = q; this.pose({ twist: -0.5 * side * e, tside: 0.85 * side * e, tail: -0.40 * e, crouch: 0.45 * e, np: 0.5, ny: 0.5 * side, jaw: 0.3 }, 8); this.warn(q); }); emit('giant', this, 'swish', this.pos); const y0 = this.yaw; let hit = false; z.fill = 1;
    yield* this.wait(0.62, (q) => { this.yaw = y0 + side * TAU * smooth(0, 1, q); this.pose({ twist: 0.35 * side, tside: -0.9 * side, tail: -0.62, crouch: 0.5, pitch: 0.06, np: 0.4, ny: 0.3 * side, arm: 0.8 }, 22); this.bone('t7', HEAD); this.bits(HEAD.x, HEAD.z, 2, 3, this.dust, 0.6); if (!hit && q > 0.3) { hit = true; z.fire({ hurt: 1, push: 9, top: 1.25 }); } if (this.phase === 2) this.charge = 1; });
    if (this.phase >= 1) this.wave(this.pos.x, this.pos.z, 13, { hurt: 1 }, 9.5, this.phase === 2 ? '#7fd8ff' : '#ffe0a0'); this.quake(0.6); yield* this.breath(0.95, () => this.pose({ crouch: 0.3, np: 0.35, jaw: 0.4 }, 5));
  }
  /** Head down, and straight through. */
  private *charging(): Act {
    const n = this.phase === 2 ? 2 : 1; for (let k = 0; k < n; k++) {
      const T = this.wind(k ? 0.8 : 1.2), R = 20, z = this.zone('lane', this.pos.x, this.pos.z, R, { yaw: this.yaw, a: 2.1 / R }); this.halt(); this.gaze(false); emit('giant', this, 'snort', this.pos); let kick = 0;
      yield* this.wait(T, (q, dt) => { if (q < 0.75) this.aim(dt, 2.6); z.yaw = this.yaw; z.x = this.pos.x; z.z = this.pos.z; z.fill = q; this.pose({ np: -0.15, nc: -0.3, hp: -0.1, pitch: -0.14, crouch: 0.42, jaw: 0.45, arm: 0.1, crest: 1, tail: 0.3 }, 7); if ((kick -= dt) < 0) { kick = 0.42; this.ahead(-0.5, (this.rnd() - 0.5) * 2, HEAD); this.bits(HEAD.x, HEAD.z, 5, 2.4); emit('giant', this, 'paw', this.pos); } this.warn(q); });
      z.done = true; z.hot = 0.6; let hit = false, went = 0; const h = this.home; yield* this.wait(1.35, (q, dt) => {
        const v = 15.5 * smooth(0, 0.12, q) * (1 - smooth(0.72, 1, q)); this.go(v); went += v * dt; this.pose({ np: 0.0, nc: -0.2, hp: 0, pitch: -0.05, jaw: 0.75, arm: 0.1, crest: 1, tail: 0.2 }, 10); const P = G.player.pos, s = Math.sin(this.yaw), c = Math.cos(this.yaw), dx = P.x - this.pos.x, dz = P.z - this.pos.z, f = dx * s + dz * c, w = dx * c - dz * s; if (!hit && v > 5 && f > -1.5 && f < 4.6 && Math.abs(w) < 2.0 && P.y - floor(P.x, P.z) < 2.6) { hit = true; if (this.lands(this.pos.x, this.pos.z, { hurt: 1.5, push: 11, heavy: true, parry: true }) === 'parry') return; } if (Math.hypot(this.pos.x + s * 2 - h.x, this.pos.z + c * 2 - h.z) > h.r - 1.5 && f < 0) this.go(v * 0.25);
      }); this.halt(); this.warn(0); this.quake(0.5); this.bits(this.pos.x, this.pos.z, 12, 5, this.dust, 0.7); if (k < n - 1) yield* this.wait(0.5, (_, dt) => this.aim(dt, 5));
    }
    yield* this.breath(1.2, (_, dt) => { this.pose({ crouch: 0.6, np: 0.1, hp: -0.3, jaw: 0.6, pitch: -0.05 }, 5); this.aim(dt, 0.5); });
  }
  /** A roar that brings half the hillside down. */
  private *rocks(): Act {
    this.halt(); this.gaze(false); yield* this.bellow(0.9, 1.0); const P = this.prey.pos, n = 7 + this.phase * 2; for (let i = 0; i < n; i++) { const a = this.rnd() * TAU, d = i % 3 ? 2 + this.rnd() * 7 : 0.4, x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d; this.fallen(x, z, this.wind(1.25) + i * 0.13); if (i % 2) yield* this.wait(0.13); } yield* this.breath(1.3, (_, dt) => { this.stance(4); this.q.goal.jaw = 0.4; this.aim(dt, 0.7); });
  }
  private fallen(x: number, z: number, T: number) { const y = floor(x, z); G.giants.lob(this, 'rock', V(x + (this.rnd() - 0.5) * 9, y + 20, z + (this.rnd() - 0.5) * 9), x, z, T, 1.75, { hurt: 1, push: 4.5, top: 2.2 }, { gy: 9, r: 0.62 }); }
  /** Lightning never strikes the same place twice, unless it has been asked to. */
  private *storm(): Act {
    this.halt(); this.gaze(false); yield* this.bellow(0.7, 0.6); for (let k = 0; k < 4; k++) { const P = this.prey, l: Zone[] = [], v = 0.55; for (let i = 0; i < 6; i++) { const a = this.rnd() * TAU, d = 3 + this.rnd() * 7; l.push(this.zone('disc', P.pos.x + Math.cos(a) * d, P.pos.z + Math.sin(a) * d, 1.6, { hex: '#59c8ff' })); } l.push(this.zone('disc', P.pos.x + P.vel.x * v, P.pos.z + P.vel.z * v, 2.0, { hex: '#59c8ff' })); this.charge = 1; yield* this.wait(this.wind(0.95), (q, dt) => { for (const o of l) o.fill = q; this.pose({ np: 1.1, nc: 0.7, hp: 0.45, pitch: 0.25, jaw: 0.8, crest: 1, arm: 0.8 }, 6); this.aim(dt, 0.5); }); for (const o of l) { o.fire({ hurt: 1, push: 4, top: 9 }); G.giants.strike(o.x, o.z); } this.quake(0.7, P.pos); yield* this.wait(0.16); }
    yield* this.breath(1.5, () => this.pose({ crouch: 0.75, np: -0.35, hp: -0.4, pitch: -0.18, jaw: 0.5, crest: 0.4 }, 4));
  }
  /** Takes a breath, and uses it. */
  private *bellow(a: number, b: number): Act { emit('giant', this, 'inhale', this.pos); yield* this.wait(a, (q) => { this.pose({ np: 0.35, nc: 0.4, hp: -0.35, pitch: -0.10, crouch: 0.35, jaw: 0.1, arm: 0.3, crest: q }, 6); this.charge = q; }); emit('giant', this, 'roar', this.pos); this.face(HEAD); for (let i = 0; i < 5; i++) G.fx.add({ x: HEAD.x, y: HEAD.y, z: HEAD.z, vx: Math.sin(this.yaw) * (2 + i), vz: Math.cos(this.yaw) * (2 + i), size: 0.8 + i * 0.3, grow: 11, life: 0.45 + i * 0.05, kind: 9, hex: '#ffffff', a: 0.4, drag: 0, wind: 0 }); let k = 0; yield* this.wait(b, (q, dt) => { this.pose({ np: 0.95, nc: 0.4, hp: 0.10, pitch: 0.22, jaw: 1 - 0.3 * smooth(0.8, 1, q), arm: 1, crest: 1, tail: -0.1 }, 13); this.charge = 1; this.quake(0.7 * (1 - q)); if ((k -= dt) < 0) { k = PULSE; this.face(HEAD); G.fx.add({ x: HEAD.x, y: HEAD.y, z: HEAD.z, size: 1.4, grow: 16, life: 0.5, kind: 6, hex: '#ffffff', a: 0.35, drag: 0, wind: 0 }); } }); }
  protected *roar(): Act { this.gaze(false); yield* this.bellow(0.65, 0.35); this.wave(this.pos.x, this.pos.z, 17, { hurt: 0.5, push: 10 }, 13, this.phase === 2 ? '#7fd8ff' : '#ffd08a', 0.8); this.bits(this.pos.x, this.pos.z, 26, 9, this.dust, 0.9); if (this.phase === 2) for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; G.giants.strike(this.pos.x + Math.cos(a) * 4.5, this.pos.z + Math.sin(a) * 4.5); } yield* this.wait(1.15, () => this.pose({ np: 0.95, nc: 0.4, hp: 0.12, pitch: 0.24, jaw: 1, arm: 1, crest: 1 }, 12)); yield* this.wait(0.3, () => this.stance()); }
  protected *down(): Act { this.gaze(false); this.q.raise.fill(0); const s = this.rnd() < 0.5 ? 1 : -1; emit('giant', this, 'groan', this.pos); yield* this.wait(0.5, (q) => { this.pose({ np: 1.0, hp: 0.4, jaw: 0.8, roll: 0.35 * s * q, pitch: 0.2, arm: 1 }, 10); }); this.q.air = true; yield* this.wait(0.42, () => this.pose({ crouch: 1.72, roll: 1.18 * s, np: -0.6, nc: 0, hp: 0, jaw: 0.6, legs: 0.6, arm: 0.8, tail: -0.05, lid: 0.5, ny: -0.2 * s }, 11)); this.quake(1.3); this.bits(this.pos.x, this.pos.z, 28, 7, this.dust, 0.9); this.clods(this.pos.x, this.pos.z, 18, 7); emit('giant', this, 'thud', this.pos); this.pose({ crouch: 1.72, roll: 1.18 * s, np: -0.7, nc: 0, hp: -0.05, jaw: 0.45, legs: 0.6, arm: 0.6, tail: -0.05, lid: 0.62, ny: -0.2 * s }, 5); }
  protected *up(): Act { if (!this.q.air) return; yield* this.wait(0.55, (q) => { this.pose({ crouch: lerp(1.72, 0.9, q), roll: 0.3 * (1 - q), np: 0.4, jaw: 0.4, legs: 0.3 }, 7); if (q > 0.6) this.q.air = false; }); this.q.air = false; yield* this.wait(0.35, () => this.stance(6)); }
  *fall(): Act { this.q.air = false; yield* this.wait(1.6, () => this.pose({ crouch: 1.7, np: 0.35, nc: 0.3, hp: -0.1, jaw: 0.25, lid: 0.75, tside: 0.4, crest: 0 }, 4)); }
  // ---- the first morning in years somebody has been so rude
  *intro(): Act {
    const eye = V(), look = V(), side = 1, shot = { pos: V(), look: V(), fov: 30 }; this.face(eye); this.gaze(false);
    const frame = (f: number, sd: number, up: number, lf: number, ls: number, lu: number, fov: number) => { this.ahead(f, sd, shot.pos); shot.pos.y = floor(shot.pos.x, shot.pos.z) + up; this.ahead(lf, ls, shot.look); shot.look.y = this.pos.y + lu; shot.fov = fov; };
    // an eye, shut
    this.bone('head', eye, 0.42, 0.28); shot.look.copy(eye); this.ahead(6.8, 4.6 * side, shot.pos); shot.pos.y = eye.y + 0.5; G.cam.to(shot, 0.35); yield* this.wait(0.8, () => this.rest(0)); this.q.goal.lid = 0; emit('giant', this, 'open', this.pos); yield* this.wait(0.75, (q) => { this.q.goal.lid = 0; this.q.goal.jaw = 0; this.charge = q; });
    // up it gets, and goes on getting up
    this.stage(); frame(9, 3.4, 0.5, 0, 0, 2.0, 46); G.cam.to(shot, 0); emit('giant', this, 'rise', this.pos); yield* this.wait(1.7, (q) => { const e = smooth(0, 0.85, q); this.q.set('alert'); this.pose({ crouch: lerp(1.78, -0.08, e), np: lerp(-0.4, 0.8, e), nc: 0.5, hp: lerp(0, -0.35, e), pitch: 0.1 * Math.sin(e * Math.PI), jaw: 0.1, arm: 0.5 * e, tside: 0.75 * (1 - e), crest: 0.3 * e }, 7); shot.look.y = this.pos.y + lerp(1.4, 4.6, e); if (q < 0.7) this.quake(0.35); if (this.rnd() < 0.3) this.bits(this.pos.x, this.pos.z, 2, 3); });
    // and what it has to say
    frame(8.2, -1.6, 0.9, 1.2, 0, 5.4, 50); G.cam.to(shot, 0); emit('giant', this, 'card', this.pos); yield* this.bellow(0.3, 1.5); yield* this.wait(0.5, () => this.stance(5)); void look;
  }
}
