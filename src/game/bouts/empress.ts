import * as THREE from 'three';
import { emit, G } from '../../core/g';
import { tx } from '../../core/i18n';
import { clamp, damp, lerp, smooth, TAU, wrapPi } from '../../core/math';
import { EMPRESS } from '../../actors/giants';
import { Moth } from '../../actors/moth';
import type { Air } from '../../world/world';
import { floor, Giant, PULSE, surface, V, type Act, type Trick, type V3, type Zone } from '../giants';
import { MOON, Moonback } from '../moonback';
import type { Mounts } from '../mounts';

const HEAD = V(), Q = V(), M = V(), BEAM = new THREE.Color('#d6dcff');
type Poise = Partial<Moth['goal']>;
const SPARK = ['#ffe9a8', '#ff9dbf', '#cdb6ff', '#8ff5e6'];

/** 802,701: somebody has to see to the evening. She has done it every day for longer than there have been days with names, and does not care to be hurried. */
export class LanternEmpress extends Giant {
  id = 'empress'; name = tx('The Lantern Empress', 'Permaisuri Lentera'); title = tx('Brings the evening with her', 'Membawa senja di sayapnya'); q: Moth; private side = 1; private glint = 0; private drift = 0;
  readonly air: Air = { sky: '#2b3a86', fog: '#7d6bab', glow: '#e6d2ff', sun: '#a9b6ff', shade: '#706cb4', cloudA: '#a58fd8', cloudB: '#4a4690', waterA: '#7d8fd0', waterB: '#34407e', stars: 1, cloud: 0.3, day: 0.72, sunSize: 2.6, fogD: 0.0075 };
  constructor() {
    super(4, 230, 1.6); this.q = this.body = new Moth(EMPRESS, 1, 1, this.skin); this.keep = 5.2; this.walk = 2.6; this.run = 6; this.turn = 1.8; this.dust = '#e8d6ff'; this.hex = '#ff9adf'; this.kind = { id: 'empress', name: this.name, boss: this.name, heavy: true, dust: this.dust };
    this.q.onBeat = (k) => { emit('giant', this, 'flap', this.pos, k); if (this.q.cur.alt < 4.5 && k > 0.3) this.bits(this.pos.x, this.pos.z, 3, 3.5, this.dust, 0.35); };
    this.lumps = [['thorax', 0.85, 0.8], ['ab1', 0.72, 0.7], ['ab3', 0.4, 0.5], ['head', 0.58, 0.55, 0.1], ['fL1', 1.5, 1.7], ['fR1', 1.5, 1.7], ['hL1', 1.2, 1.4], ['hR1', 1.2, 1.4]];
    const low = (p: V3) => p.y < floor(p.x, p.z) + 2.4; this.part('lampL', 0.6, 1.4, (o) => o.copy(this.q.lamps[0]), { mul: 0.85, stag: 1.7, when: () => low(this.q.lamps[0]) }); this.part('lampR', 0.6, 1.4, (o) => o.copy(this.q.lamps[1]), { mul: 0.85, stag: 1.7, when: () => low(this.q.lamps[1]) });
    this.part('tail', 0.75, 1.5, (o) => this.bone('ab2', o)); this.part('belly', 1.05, 2.3, (o) => this.bone('thorax', o, 0, -0.1)); this.part('head', 0.85, 1.4, (o) => this.bone('head', o, 0.25), { mul: 1.45, stag: 1.5 });
  }
  face(o: V3) { return this.bone('head', o, 0.5, 0.05); } nose(o: V3) { return this.st === 'sleep' || this.st === 'wake' ? o.copy(this.q.lamps[0]) : this.bone('head', o, 0.62, -0.05); }
  readonly meets = { gap: 0.60, cam: [4.6, 1.5, 1.5] as [number, number, number], look: [1.0, 1.45] as [number, number], fov: 48 };
  /** Folded up, she is about as easy to walk through as a bell tent. */
  protected solid() { super.solid(); const bud = this.q.cur.wrap > 0.6; for (let i = 4; i < 8; i++) if (!bud) { const c = this.cols[i]; c.y0 = -99; c.y1 = -98; } }

  // ---- how she holds herself
  private pose(o: Poise, rate = 5) { this.q.rate = rate; Object.assign(this.q.goal, { alt: 3.0 + 0.2 * Math.sin(this.t * 1.1), pitch: 0.80, roll: 0, twist: 0, beat: 1.05, amp: 0.42, dih: 0.14, sweep: 0, wrap: 0, bend: 0, curl: 0.2, nod: 0, turn: 0, tilt: 0, lid: [0, 0.10, 0.22][this.phase], ear: 0.3 * this.phase, land: 0, x: 0, z: 0 }, o); }
  /** Lets go of both lanterns. */
  private slack(k = 0.82) { this.q.lureW[0] *= k; this.q.lureW[1] *= k; }
  private lamp(i: 0 | 1, x: number, y: number, z: number, w: number) { this.q.lure[i].set(x, y, z); this.q.lureW[i] = w; }
  protected ready() { this.high = null; this.pose({}, 6); this.gaze(true); this.q.lureW[0] = this.q.lureW[1] = 0; }
  settle() { this.high = null; this.q.look = null; this.q.lureW[1] = 0; if (this.won || this.thanked) { this.q.lureW[0] = 0; this.pose({ alt: 1.28, pitch: 0.04, land: 1, amp: 0.10, beat: 0.16, dih: 0.66, curl: 0.05, lid: 0, ear: 0.2 }, 2.5); } else { const p = this.ahead(4.9, 0.9, Q); this.lamp(0, p.x, floor(p.x, p.z) + 1.75 + 0.05 * Math.sin(this.t * 1.3), p.z, 1); this.pose({ alt: 4.05 + 0.05 * Math.sin(this.t * 0.8), pitch: 1.45, wrap: 1, amp: 0.012, beat: 0.18, dih: 0, lid: 1, ear: -0.5, curl: 0.12 }, 3); } }
  protected rest() { this.halt(); this.settle(); }
  protected friend(dt: number) {
    this.halt(); this.slack(0.96); const { d, a } = this.toward(), near = d < 9; this.gaze(near && Math.abs(a) < 2.2); this.pose({ alt: 1.28, pitch: 0.04, land: 1, amp: near ? 0.16 : 0.10, beat: near ? 0.26 : 0.16, dih: near && !this.thanked ? 1.02 : 0.66, curl: 0.05 + 0.04 * Math.sin(this.t * 0.7), tilt: near && !this.thanked ? 0.10 * Math.sin(this.t * 0.9) : 0, lid: this.thanked ? 0.75 : near ? 0 : 0.35 + 0.3 * Math.sin(this.t * 0.4), ear: near ? 0.5 : 0.1 }, this.thanked ? 6 : 2.5);
    if (this.thanked && (this.drift -= dt) < 0) { this.drift = 1.4; emit('giant', this, 'purr', this.pos); }
  }
  // ---- a light of her own, wherever she goes
  update(dt: number) { super.update(dt); this.shine(dt); }
  carried(dt: number, by: Mounts) { super.carried(dt, by); this.slack(0.9); this.shine(dt); }
  private shine(dt: number) {
    const [a, b] = this.q.lamps, up = this.st !== 'sleep', k = up ? 1.15 : 0.7, F = G.fx; this.lights = [{ x: a.x, y: a.y, z: a.z, k }, { x: b.x, y: b.y, z: b.z, k }]; const { d } = this.toward(); if (d > 55 || (this.glint -= dt) > 0) return; this.glint = this.st === 'sleep' ? 0.22 : this.st === 'friend' ? 0.14 : 0.035;
    if (F.rand() < 0.35) for (const p of [a, b]) F.add({ x: p.x, y: p.y, z: p.z, size: 0.9, life: 0.14, kind: 2, hex: '#ffd98a', a: 0.22, wind: 0, drag: 0 }); if (this.q.cur.wrap > 0.8) { const q = F.rand() * TAU; this.ahead(2.2 + 2.4 * Math.cos(q), 2.4 * Math.sin(q), Q); F.add({ x: Q.x, y: Q.y + 0.3 + 5 * F.rand(), z: Q.z, vy: 0.35, size: 0.10, life: 2.4, kind: 2, hex: SPARK[(F.rand() * 4) | 0], a: 0.8, wind: 0.3, drag: 0.4 }); return; }
    const S = F.rand() < 0.5 ? 'L' : 'R', s = S === 'L' ? 1 : -1; this.local('f' + S + '1', s * (F.rand() * 3.6 - 1.2), -0.1, F.rand() * 2 - 2.2, Q); F.add({ x: Q.x, y: Q.y, z: Q.z, vx: (F.rand() - 0.5) * 0.7, vy: -0.5, vz: (F.rand() - 0.5) * 0.7, g: 0.5, size: 0.08 + 0.09 * F.rand(), life: 2.2, kind: F.rand() < 0.5 ? 5 : 2, hex: SPARK[(F.rand() * 4) | 0], a: 0.9, wind: 0.5, drag: 0.7, spin: 3 });
  }
  /** A handful of light, thrown. */
  private flare(p: V3, n: number, sp: number, k = 1) { const F = G.fx; for (let i = 0; i < n; i++) { const a = F.rand() * TAU, b = F.rand() * 1.4 - 0.2, s = sp * (0.5 + 0.7 * F.rand()); F.add({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * Math.cos(b) * s, vy: Math.sin(b) * s + 1, vz: Math.sin(a) * Math.cos(b) * s, g: 3.5, drag: 1.8, size: (0.16 + 0.16 * F.rand()) * k, life: 0.8 + 0.6 * F.rand(), kind: i % 3 ? 5 : 2, hex: SPARK[i % 4], a: 1, wind: 0.2, spin: 4 }); } F.add({ x: p.x, y: p.y, z: p.z, size: 0.5 * k, grow: 9 * k, life: 0.3, kind: 6, hex: '#fff2cf', a: 0.9, wind: 0, drag: 0 }); F.add({ x: p.x, y: p.y, z: p.z, size: 1.7 * k, life: 0.15, kind: 2, hex: '#ffe6b0', a: 0.8, wind: 0, drag: 0 }); }

  protected wander(dt: number, d: number, a: number) {
    this.gaze(true); this.slack(); this.pose({ roll: 0.10 * Math.sin(this.t * 0.7) }, 4); this.aim(dt, this.turn * (Math.abs(a) > 1.2 ? 1.6 : 1)); const s = Math.sin(this.t * 0.55 + this.era) * 2.0, r = clamp((d - this.keep) * 0.9, -2.6, d > 11 ? this.run : this.walk * 1.4), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw); this.vx = damp(this.vx, sy * r + cy * s, 3, dt); this.vz = damp(this.vz, cy * r - sy * s, 3, dt);
  }
  /** How far one can go that way without leaving. */
  private room(yaw: number, most: number) { const h = this.home, m = this.reach, s = Math.sin(yaw), c = Math.cos(yaw), dx = this.pos.x - h.x, dz = this.pos.z - h.z, b = dx * s + dz * c, q = b * b - (dx * dx + dz * dz - m * m); return clamp(-b + Math.sqrt(Math.max(0, q)), 0, most); }
  protected get reach() { return this.home.r - 1; }

  // ---- what the evening is for
  tricks: Trick[] = [
    { id: 'flail', near: 0, far: 9.5, odds: 1.7, run: () => this.flail([3, 4, 6][this.phase]) }, { id: 'whirl', near: 0, far: 8.5, odds: 1.2, run: () => this.whirl([1.5, 2, 2.6][this.phase]) }, { id: 'gale', near: 0, far: 13, odds: 1.0, arc: [0, 1.3], run: () => this.gale([1, 2, 2][this.phase]) }, { id: 'dive', near: 5, far: 40, odds: 1.3, run: () => this.dive([1, 2, 3][this.phase]) },
    { id: 'orbs', near: 3, far: 40, odds: 1.2, run: () => this.orbs([5, 7, 9][this.phase]) }, { id: 'sow', near: 4, far: 40, odds: 0.9, run: () => this.sow([1, 2, 2][this.phase]) }, { id: 'moon', near: 0, far: 40, odds: 1.3, from: 1, run: () => this.moon([0, 6, 9][this.phase]) }, { id: 'mandala', near: 0, far: 40, odds: 1.7, from: 2, run: () => this.mandala(3) },
  ];
  /** A lantern is a perfectly good weight on the end of a string. */
  private *flail(n: number): Act {
    const P = this.prey; this.gaze(true); for (let i = 0; i < n; i++) {
      const both = this.phase > 0 && i === n - 1, s = (this.side = -this.side), k: 0 | 1 = s > 0 ? 0 : 1, js: (0 | 1)[] = both ? [0, 1] : [k], z = this.zone('disc', P.pos.x, P.pos.z, both ? 3.0 : 2.0), T = this.wind(i ? (both ? 1.05 : 0.70) : 1.05), up = [V(), V()], start = [this.q.lamps[0].clone(), this.q.lamps[1].clone()]; emit('giant', this, 'chime', this.pos, i);
      yield* this.wait(T, (q, dt) => {
        this.halt(); if (q < (i ? 0.45 : 0.6)) { this.aim(dt, 2.6); const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, l = Math.hypot(dx, dz) || 1, m = Math.min(1, 10 / l), ex = this.pos.x + dx * m - z.x, ez = this.pos.z + dz * m - z.z, e = Math.hypot(ex, ez) || 1, g = Math.min(1, (6.5 * dt) / e); z.x += ex * g; z.z += ez * g; } z.fill = q; this.warn(q);
        const e = smooth(0, 0.6, q), y = floor(z.x, z.z); for (const j of js) { const o = j ? -1 : 1, bx = this.pos.x - z.x, bz = this.pos.z - z.z, l = Math.hypot(bx, bz) || 1; up[j].set(z.x + (bx / l) * 2.2 + (bz / l) * o * 1.6, y + 6.2, z.z + (bz / l) * 2.2 - (bx / l) * o * 1.6); Q.lerpVectors(start[j], up[j], e); this.lamp(j, Q.x, Q.y + 1.5 * Math.sin(e * Math.PI), Q.z, Math.max(this.q.lureW[j], e)); } for (const j of [0, 1] as const) if (!js.includes(j)) this.q.lureW[j] *= 0.9;
        this.pose({ pitch: 1.05, alt: 3.5, twist: -0.35 * (both ? 0 : s) * e, dih: 0.30, amp: 0.22 }, 7);
      });
      emit('giant', this, 'swing', this.pos); let trail = 0; yield* this.wait(0.13, (q, dt) => { const e = q * q; for (const j of js) { Q.set(z.x + (both ? (j ? -0.8 : 0.8) : 0), floor(z.x, z.z) + 0.85, z.z); Q.lerpVectors(up[j], Q, e); this.lamp(j, Q.x, Q.y, Q.z, 1); if ((trail -= dt) < 0) G.fx.add({ x: Q.x, y: Q.y - 0.4, z: Q.z, vy: 7, size: 1.2, life: 0.22, kind: 8, hex: '#ffe2a0', a: 0.9, wind: 0, drag: 0 }); } this.pose({ pitch: 0.55, alt: 3.0, twist: 0.4 * (both ? 0 : s), dih: -0.12, amp: 0.05 }, 22); });
      this.warn(0); HEAD.set(z.x, floor(z.x, z.z) + 0.5, z.z); z.fire({ hurt: both ? 1.5 : 1, push: both ? 8 : 6, top: 2.2, parry: true, heavy: both }); emit('giant', this, 'lamp', HEAD, both ? 1.4 : 1); this.flare(HEAD, both ? 34 : 18, both ? 8 : 6, both ? 1.5 : 1); this.quake(both ? 0.9 : 0.55, HEAD); if (both) this.wave(z.x, z.z, 11, { hurt: 1 }, 8.5, '#ffd9f2'); if (this.phase === 2) G.giants.burn(this, z.x, z.z, 1.25, 2.2, 'dust', { hurt: 0.5, push: 2 });
      yield* this.wait(i < n - 1 ? 0.12 : 0.3);
    } yield* this.breath(1.5 - 0.15 * this.phase, (q, dt) => { this.slack(0.86); this.pose({ alt: 2.35, pitch: 0.62, lid: 0.3 * (1 - q), amp: 0.36 }, 4); this.aim(dt, 0.8); });
  }
  /** Round and round and round, with a lantern in either hand. */
  private *whirl(n: number): Act {
    const R = 6.2, z = this.zone('ring', this.pos.x, this.pos.z, R + 1.1, { a: 2.7 / (R + 1.1) }), s = (this.side = -this.side), put = (r: number, h: number, w: number) => { for (const j of [0, 1] as const) { const a = this.yaw + (j ? -1 : 1) * Math.PI * 0.5; this.lamp(j, this.pos.x + Math.sin(a) * r, floor(this.pos.x + Math.sin(a) * r, this.pos.z + Math.cos(a) * r) + h, this.pos.z + Math.cos(a) * r, w); } }; this.gaze(false); emit('giant', this, 'inhale', this.pos);
    yield* this.wait(this.wind(1.05), (q, dt) => { this.go(2.2 * (1 - q)); z.x = this.pos.x; z.z = this.pos.z; z.fill = q; this.warn(q); this.yaw -= s * dt * 1.1 * smooth(0, 0.6, q); const e = smooth(0, 0.7, q); put(lerp(3.4, R, e), 1.35, Math.max(this.q.lureW[0], e)); this.pose({ pitch: 1.3, alt: 4.2, dih: 0.35, amp: 0.10, beat: 0.6, curl: 0.05, lid: 0.8 * e }, 7); });
    this.warn(0); z.done = true; z.hot = 0.5; const T = n * 0.92; let hit = 0, grit = 0, whoosh = 0; yield* this.wait(T, (q, dt) => {
      const w = s * 7.4 * smooth(0, 0.12, q) * (1 - smooth(0.82, 1, q)), { yaw, d } = this.toward(); this.yaw = wrapPi(this.yaw + w * dt); this.vx = Math.sin(yaw) * (d > 3 ? 1.7 : 0); this.vz = Math.cos(yaw) * (d > 3 ? 1.7 : 0); put(R, 1.35, 1); this.pose({ pitch: 1.36, alt: 4.1, dih: 0.10, bend: 0.12, amp: 0.05, beat: 0.6, curl: 0, lid: 0.9 }, 9); if ((whoosh -= Math.abs(w) * dt) < 0) { whoosh = Math.PI; emit('giant', this, 'swing', this.pos, 1.1); }
      const p = G.player.pos; hit -= dt; for (const j of [0, 1]) { const l = this.q.lamps[j], dx = p.x - this.pos.x, dz = p.z - this.pos.z, r = Math.hypot(dx, dz), off = wrapPi(Math.atan2(dx, dz) - Math.atan2(l.x - this.pos.x, l.z - this.pos.z)), lr = Math.hypot(l.x - this.pos.x, l.z - this.pos.z); if (hit < 0 && Math.abs(r - lr) < 1.35 && Math.abs(off) * r < 1.25 && p.y - floor(p.x, p.z) < 1.05) { hit = 0.8; this.lands(l.x - Math.cos(this.yaw) * s, l.z + Math.sin(this.yaw) * s, { hurt: 1, push: 7.5, parry: true }); } G.fx.add({ x: l.x, y: l.y, z: l.z, vx: -Math.sign(s) * Math.cos(Math.atan2(dx, dz)) * 0, size: 0.8, grow: -0.9, life: 0.34, kind: 2, hex: j ? '#ffb0dc' : '#ffe2a0', a: 0.75, wind: 0, drag: 0 }); if ((grit -= dt) < 0) { grit = 0.09; this.bits(l.x, l.z, 1, 2.4, this.dust, 0.32); } }
    }); this.halt(); yield* this.breath(1.7, (q, dt) => { this.slack(0.88); this.pose({ alt: 2.2, pitch: 0.55, roll: 0.22 * Math.sin(q * 14) * (1 - q), lid: 0.5 * (1 - q), tilt: 0.3 * Math.sin(q * 11) * (1 - q), amp: 0.38 }, 5); this.aim(dt, 0.9); });
  }
  /** Fourteen metres of wing, shut at once. */
  private *gale(n: number): Act {
    const F = G.fx; for (let i = 0; i < n; i++) {
      const R = 14, z = this.zone('cone', this.pos.x, this.pos.z, R, { yaw: this.yaw, a: 0.52, b: 0.10 }); this.halt(); this.gaze(true); emit('giant', this, 'inhale', this.pos);
      yield* this.wait(this.wind(i ? 0.72 : 1.05), (q, dt) => { if (q < 0.55) this.aim(dt, 2.2); z.x = this.pos.x; z.z = this.pos.z; z.yaw = this.yaw; z.fill = q; this.warn(q); const e = smooth(0, 0.7, q); this.slack(); this.pose({ pitch: 1.12, alt: 3.3, dih: lerp(0.14, 1.12, e), bend: -0.10 * e, amp: 0.03, beat: 0.3, z: -0.7 * e, curl: 0.35 * e }, 8); if (F.rand() < 0.7) { const a = this.yaw + (F.rand() - 0.5) * 1.2, r = 4 + 7 * F.rand(), x = this.pos.x + Math.sin(a) * r, zz = this.pos.z + Math.cos(a) * r; F.add({ x, y: floor(x, zz) + 0.4 + 2 * F.rand(), z: zz, vx: -Math.sin(a) * 9, vy: 2, vz: -Math.cos(a) * 9, size: 0.5, life: 0.35, kind: 8, hex: '#ffffff', a: 0.4, wind: 0, drag: 0 }); } });
      this.warn(0); emit('giant', this, 'gale', this.pos); yield* this.wait(0.09, () => this.pose({ pitch: 0.72, alt: 3.0, dih: -0.62, bend: 0.22, amp: 0.02, z: 0.7 }, 30)); z.fire({ hurt: 0.5, push: 11, top: 5, parry: true }); this.quake(0.7); const s = Math.sin(this.yaw), c = Math.cos(this.yaw); for (let j = 0; j < 64; j++) { const a = (F.rand() - 0.5) * 1.24, sa = s * Math.cos(a) + c * Math.sin(a), ca = c * Math.cos(a) - s * Math.sin(a), v = 15 + 12 * F.rand(), r = 1.5 + 3 * F.rand(); F.add({ x: this.pos.x + sa * r, y: this.pos.y + 0.3 + 3.2 * F.rand(), z: this.pos.z + ca * r, vx: sa * v, vy: (F.rand() - 0.4) * 2, vz: ca * v, size: j % 3 ? 0.55 : 0.2, life: 0.5 + 0.2 * F.rand(), kind: j % 3 ? 8 : j % 2 ? 4 : 5, hex: j % 3 ? '#ffffff' : SPARK[j % 4], a: j % 3 ? 0.55 : 1, drag: 1.1, wind: 0, spin: 6 }); } for (let j = 1; j < 5; j++) this.bits(this.pos.x + s * j * 2.6, this.pos.z + c * j * 2.6, 5, 5, this.dust, 0.7);
      yield* this.wait(0.34, () => this.pose({ pitch: 0.7, alt: 3.0, dih: -0.55, bend: 0.2, amp: 0.02, z: 0.5 }, 14));
    } yield* this.breath(1.3, (_, dt) => { this.pose({ alt: 2.5, pitch: 0.7 }, 4); this.aim(dt, 1); });
  }
  /** Down, through, and up again. */
  private *dive(n: number): Act {
    for (let i = 0; i < n; i++) {
      const T = this.wind(i ? 0.85 : 1.2), z = this.zone('lane', this.pos.x, this.pos.z, 12, { yaw: this.yaw, a: 0.14 }); let a = this.yaw, L = 12; this.gaze(true); emit('giant', this, 'inhale', this.pos);
      yield* this.wait(T, (q, dt) => { const { yaw } = this.toward(); if (q < 0.78) { this.aim(dt, 4); a = yaw; } this.go(-3.2 * (1 - q)); L = Math.max(7, this.room(a, 24)); z.x = this.pos.x; z.z = this.pos.z; z.yaw = a; z.R = L; z.a = 1.75 / L; z.fill = q; this.warn(q); this.slack(); this.pose({ alt: lerp(3.4, 6.4, smooth(0, 0.7, q)), pitch: lerp(0.9, 0.25, smooth(0.5, 1, q)), dih: 0.5, amp: 0.5 * (1 - q), beat: 1.6, sweep: 0.3 * smooth(0.6, 1, q) }, 6); });
      z.done = true; z.hot = 0.7; this.warn(0); this.yaw = a; emit('giant', this, 'swoop', this.pos); const v = 18; let hit = false, t = 0, puff = 0; const go = L / v; while (t < go) { const dt: number = yield; t += dt; const q = clamp(t / go), low = smooth(0, 0.30, q) * (1 - smooth(0.80, 1, q)); this.go(v); this.pose({ alt: lerp(6.2, 1.75, low), pitch: lerp(-0.42, 0.06, smooth(0, 0.35, q)) + 0.5 * smooth(0.8, 1, q), sweep: 0.72, dih: 0.16, amp: 0.02, curl: -0.03, lid: 0.3 }, 16); const P = G.player.pos, dx = P.x - this.pos.x, dz = P.z - this.pos.z, f = dx * Math.sin(a) + dz * Math.cos(a), w = dx * Math.cos(a) - dz * Math.sin(a); if (!hit && low > 0.4 && Math.abs(w) < 1.7 && f < 1.8 && f > -1.5 && P.y - floor(P.x, P.z) < 2.6) { hit = true; if (this.lands(P.x - Math.sin(a) * 2, P.z - Math.cos(a) * 2, { hurt: 1.5, push: 10, heavy: true, parry: true }) === 'parry') return; } if ((puff -= dt) < 0) { puff = 0.045; this.bits(this.pos.x, this.pos.z, 1, 4, this.dust, 0.5); for (const p of this.q.tips) G.fx.add({ x: p.x, y: p.y, z: p.z, size: 0.4, grow: -0.4, life: 0.5, kind: 2, hex: '#ffd9f2', a: 0.8, wind: 0, drag: 0 }); } }
      this.quake(0.35); yield* this.wait(0.42, (q, dt) => { this.go(v * 0.45 * (1 - q)); this.pose({ alt: 3.8, pitch: 1.0, amp: 0.5, beat: 1.5 }, 6); this.aim(dt, 5); }); this.halt();
    } yield* this.breath(1.5, (_, dt) => { this.pose({ alt: 2.3, pitch: 0.65, lid: 0.25 }, 4); this.aim(dt, 1.2); });
  }
  /** Some of the light she keeps. It would like a word. */
  private *orbs(n: number): Act {
    const F = G.fx, at = (i: number, o: V3) => { const a = this.t * 1.5 + (i / n) * TAU, y = this.yaw; this.bone('thorax', o); const x = Math.cos(a) * 3.0, u = Math.sin(a) * 2.3 + 1.2; o.x += Math.cos(y) * x + Math.sin(y) * 0.8; o.y += u; o.z += -Math.sin(y) * x + Math.cos(y) * 0.8; return o; }, left = new Set(Array.from({ length: n }, (_, i) => i)); this.gaze(true); emit('giant', this, 'chime', this.pos, 0);
    const show = (q: number) => { for (const i of left) if (q * n > i) { at(i, Q); F.add({ x: Q.x, y: Q.y, z: Q.z, size: 0.62, life: 0.07, kind: 2, hex: SPARK[i % 4], a: 0.9, wind: 0, drag: 0 }); if (F.rand() < 0.1) F.add({ x: Q.x, y: Q.y, z: Q.z, vy: -0.6, size: 0.12, life: 0.8, kind: 5, hex: SPARK[i % 4], a: 1, spin: 3 }); } };
    let was = 0; yield* this.wait(this.wind(1.15), (q, dt) => { this.halt(); this.slack(); this.aim(dt, 1.8); this.pose({ pitch: 1.1, alt: 3.5, dih: 0.25, amp: 0.12, beat: 0.8 }, 5); this.charge = q; show(q); if (Math.floor(q * n) > was) { was = Math.floor(q * n); emit('giant', this, 'chime', this.pos, was); } });
    for (let i = 0; i < n; i++) { at(i, Q); left.delete(i); HEAD.copy(this.prey.pos).setY(this.prey.pos.y + 1.1).sub(Q).normalize(); HEAD.y += 0.18; G.giants.shoot(this, 'orb', Q.clone(), HEAD.clone().multiplyScalar(9.5 + this.phase), { b: { hurt: 1, push: 4, parry: true }, bat: true, r: 0.42, life: 4, home: 10 + 2 * this.phase, hex: SPARK[i % 4] }); emit('giant', this, 'orb', Q, i); yield* this.wait([0.42, 0.34, 0.27][this.phase], (_, dt) => { this.aim(dt, 1.8); this.pose({ pitch: 1.0, alt: 3.4, dih: 0.2, amp: 0.2, beat: 0.9 }, 5); show(1); }); }
    yield* this.breath(1.4, (_, dt) => { this.pose({ alt: 2.5 }, 3); this.aim(dt, 1); });
  }
  /** Whoever breathes this in is asleep before the end of the sentence. */
  private *sow(n: number): Act {
    const F = G.fx; for (let i = 0; i < n; i++) {
      const P = this.prey, a0 = this.toward().yaw, th = a0 + (this.rnd() - 0.5) * 0.3, L = Math.max(8, this.room(th, 22)), z = this.zone('lane', this.pos.x, this.pos.z, L, { yaw: th, a: 1.7 / L, hex: '#c9a2ff' }), x0 = this.pos.x, z0 = this.pos.z; void P; this.halt(); emit('giant', this, 'dust2', this.pos); yield* this.wait(this.wind(i ? 0.6 : 0.95), (q) => { this.yaw += wrapPi(th - this.yaw) * 0.14; this.slack(); this.pose({ alt: lerp(3.2, 5.4, q), pitch: 0.18, amp: 0.55, beat: 1.4 }, 6); z.fill = q; this.warn(q * 0.6); }); this.warn(0); z.done = true; z.hot = 0.3;
      let l = 0, next = 1; while (l < L) { const dt: number = yield; l += 10.5 * dt; this.yaw = th; this.go(10.5); this.pose({ alt: 5.0, pitch: 0.08, amp: 0.42, beat: 1.8, curl: 0.15 }, 6); for (let j = 0; j < 3; j++) { this.local(F.rand() < 0.5 ? 'fL1' : 'fR1', (F.rand() - 0.5) * 3, -0.1, -1.4 * F.rand(), Q); F.add({ x: Q.x, y: Q.y, z: Q.z, vy: -5 - 3 * F.rand(), vx: (F.rand() - 0.5) * 2, vz: (F.rand() - 0.5) * 2, size: 0.14 + 0.16 * F.rand(), life: 0.8, kind: j ? 2 : 5, hex: j === 1 ? '#ffe9a8' : '#d9b8ff', a: 0.9, drag: 0.6, spin: 4 }); } if (l > next && next < L - 0.8) { const x = x0 + Math.sin(th) * next, zz = z0 + Math.cos(th) * next, side = (this.rnd() - 0.5) * 1.2; next += 2.3; G.after(0.42, () => { if (this.fighting) G.giants.burn(this, x + Math.cos(th) * side, zz - Math.sin(th) * side, 1.5, 4.6, 'dust', { hurt: 0.5, push: 1.5 }); }); } }
      this.halt(); yield* this.wait(0.35, (_, dt) => { this.pose({ alt: 3.8, pitch: 0.9 }, 5); this.aim(dt, 5); });
    } yield* this.breath(1.0, (_, dt) => { this.pose({ alt: 2.7 }, 4); this.aim(dt, 1.2); });
  }
  /** The moon has been asked to help. */
  private *moon(n: number): Act {
    const P = this.prey, rays: { z: Zone; t: number; T: number; b: 0 | 1; done: boolean }[] = [], gap = this.phase === 2 ? 0.34 : 0.46; let i = 0, wait = 0, b: 0 | 1 = 0; this.halt(); this.gaze(false); emit('giant', this, 'moon', this.pos); yield* this.wait(this.wind(0.8), (q) => { this.slack(); this.pose({ pitch: 1.35, alt: 4.2, dih: 0.42, amp: 0.05, beat: 0.5, nod: -0.5, lid: 0.6 }, 5); this.charge = q; });
    while (i < n || rays.length) {
      const dt: number = yield; this.charge = 1; this.pose({ pitch: 1.35, alt: 4.2 + 0.2 * Math.sin(this.t * 2), dih: 0.42, amp: 0.06, beat: 0.6, nod: -0.4, lid: 0.5 }, 5); if ((wait -= dt) < 0 && i < n) { wait = gap; const far = i % 3 === 2, a = this.rnd() * TAU, r = far ? 2.5 + 2.5 * this.rnd() : 0; rays.push({ z: this.zone('disc', P.pos.x + P.vel.x * 0.25 + Math.cos(a) * r, P.pos.z + P.vel.z * 0.25 + Math.sin(a) * r, 1.8, { hex: '#c9d2ff' }), t: 0, T: this.wind(1.0), b, done: false }); b = (1 - b) as 0 | 1; i++; emit('giant', this, 'chime', this.pos, i); }
      for (let j = rays.length - 1; j >= 0; j--) { const r = rays[j], z = r.z; r.t += dt; z.fill = clamp(r.t / r.T); const y = floor(z.x, z.z); if (r.t < r.T) { if (r.t > r.T * 0.45) this.beams[r.b].set(M.set(z.x, y + 46, z.z), HEAD.set(z.x, y - 0.4, z.z), 0.07 + 0.05 * z.fill, 0.5 * z.fill, BEAM); continue; } if (!r.done) { r.done = true; z.fire({ hurt: 1, push: 5, top: 9 }); HEAD.set(z.x, y + 0.4, z.z); emit('giant', this, 'ray', HEAD); this.flare(HEAD, 16, 6, 1.2); this.quake(0.45, HEAD); G.fx.add({ x: z.x, y: y + 0.15, z: z.z, size: 0.8, grow: 11, life: 0.3, kind: 7, hex: '#e4e8ff', a: 1, wind: 0, drag: 0 }); if (this.phase === 2 && j % 2) G.giants.burn(this, z.x, z.z, 1.2, 1.6, 'dust', { hurt: 0.5, push: 1.5 }); } const k = (r.t - r.T) / 0.32; if (k >= 1) { this.beams[r.b].off(); rays.splice(j, 1); } else this.beams[r.b].set(M.set(z.x, y + 46, z.z), HEAD.set(z.x, y - 0.4, z.z), 1.5 * (1 - k * k * 0.8), 0.72 * (1 - k ** 3), BEAM); }
    } yield* this.breath(1.7, (_, dt) => { this.gaze(true); this.pose({ alt: 2.3, pitch: 0.62, lid: 0.3 }, 3.5); this.aim(dt, 1); });
  }
  /** Everything her wings have on them, written out large on the lawn. */
  private *mandala(rounds: number): Act {
    const h = this.home, F = G.fx, N = 5; this.gaze(false); emit('giant', this, 'moon', this.pos); yield* this.wait(0.7, (q) => { this.vx = (h.x - this.pos.x) * 1.6; this.vz = (h.z - this.pos.z) * 1.6; this.slack(); this.pose({ pitch: 1.3, alt: 4.4, dih: 0.2, amp: 0.2, beat: 1, lid: 0.7 }, 5); this.charge = q; }); this.halt(); let base = this.toward().yaw;
    for (let r = 0; r < rounds; r++) {
      const half = Math.PI / N / 2, zs = Array.from({ length: N }, (_, k) => this.zone('cone', this.pos.x, this.pos.z, 16, { yaw: base + (k / N) * TAU, a: half * 0.97, b: 0.05, hex: SPARK[(k + r) % 4] })); emit('giant', this, 'inhale', this.pos);
      yield* this.wait(this.wind(r ? 1.12 : 1.5), (q) => { this.charge = q; this.warn(q); for (const z of zs) { z.x = this.pos.x; z.z = this.pos.z; z.fill = q; } this.pose({ pitch: 1.3, alt: 4.6, dih: 0.12 + 0.05 * Math.sin(this.t * 9), amp: 0.02, beat: 0.4, twist: 0.12 * Math.sin(this.t * 2), lid: 0.7 * (1 - q) }, 6); for (let k = 0; k < 2; k++) { const a = base + (Math.floor(F.rand() * N) / N) * TAU + (F.rand() - 0.5) * half * 1.8, l = 16 * Math.sqrt(F.rand()), x = this.pos.x + Math.sin(a) * l, zz = this.pos.z + Math.cos(a) * l; F.add({ x, y: floor(x, zz) + 0.1, z: zz, vy: 1.2 + 2.5 * q, size: 0.16, life: 0.7, kind: 5, hex: SPARK[k * 2 + (r % 2)], a: 1, wind: 0, spin: 4 }); } });
      this.warn(0); let met = false; for (const z of zs) { const P = G.player.pos; if (!met && z.inside(P.x, P.z)) { met = true; z.fire({ hurt: 1.5, push: 6, top: 12 }); } else { z.done = true; z.fill = 1; z.hot = 1; } } emit('giant', this, 'bloom', this.pos, r); this.quake(0.8); for (const z of zs) for (let k = 0; k < 20; k++) { const a = z.yaw + (F.rand() - 0.5) * half * 1.9, l = 2 + 13.5 * F.rand(), x = this.pos.x + Math.sin(a) * l, zz = this.pos.z + Math.cos(a) * l, y = floor(x, zz); F.add({ x, y: y + 0.2, z: zz, vy: 9 + 9 * F.rand(), size: 1.0, life: 0.32, kind: 8, hex: SPARK[(k + r) % 4], a: 0.95, wind: 0, drag: 1 }); if (k % 3 === 0) F.add({ x, y: y + 0.5, z: zz, size: 2.2, grow: 1.5, life: 0.24, kind: 2, hex: SPARK[(k + r) % 4], a: 0.6, wind: 0, drag: 0 }); }
      yield* this.wait(0.3); base += half * 2 * (this.rnd() < 0.5 ? 1 : -1) * (r % 2 ? 1 : 1);
    } emit('giant', this, 'sigh', this.pos); yield* this.breath(2.6, (q, dt) => { this.gaze(true); this.pose({ alt: 1.95, pitch: 0.42, lid: 0.55 * (1 - q), amp: 0.34, beat: 0.8, ear: -0.5 }, 3.5); this.aim(dt, 0.7); });
  }

  protected *flinch(): Act { this.halt(); this.q.lureW[0] = this.q.lureW[1] = 0; const s = this.side; yield* this.wait(1.3, (q, dt) => { this.go(-3.4 * (1 - smooth(0, 0.6, q))); this.aim(dt, 0.3); this.pose({ alt: 2.7, pitch: 1.15 - 0.4 * q, roll: 0.5 * s * Math.sin(q * 9) * (1 - q), dih: 0.7 * (1 - q), amp: 0.3, beat: 2.2, lid: 0.5, ear: -0.8 }, 9); }); this.halt(); }
  protected *roar(): Act {
    this.gaze(false); emit('giant', this, 'inhale', this.pos); const F = G.fx; yield* this.wait(0.85, (q) => { this.slack(0.8); this.pose({ pitch: 1.4, alt: 4.2, wrap: smooth(0, 0.6, q), amp: 0, lid: 1, curl: 0.2 }, 10); this.charge = q; if (F.rand() < 0.9) { const a = F.rand() * TAU, r = 6 + 3 * F.rand(); F.add({ x: this.pos.x + Math.cos(a) * r, y: this.pos.y + 6 * F.rand(), z: this.pos.z + Math.sin(a) * r, vx: -Math.cos(a) * r * 2, vy: 2, vz: -Math.sin(a) * r * 2, size: 0.2, life: 0.45, kind: 5, hex: SPARK[(F.rand() * 4) | 0], a: 1, wind: 0, drag: 0, spin: 5 }); } });
    this.bloom(1.4); this.wave(this.pos.x, this.pos.z, 17, { hurt: 0.5, push: 10 }, 13, '#ffc9ee', 0.8); let k = 0; yield* this.wait(1.35, (q, dt) => { this.pose({ pitch: 1.28, alt: 4.6, wrap: 0, dih: 0.16 + 0.05 * Math.sin(q * 40), amp: 0.02, lid: 0, ear: 1 }, 14); this.charge = 1; this.quake(0.5 * (1 - q)); if ((k -= dt) < 0) { k = PULSE; this.face(HEAD); F.add({ x: HEAD.x, y: HEAD.y, z: HEAD.z, size: 1, grow: 17, life: 0.5, kind: 6, hex: SPARK[(F.rand() * 4) | 0], a: 0.5, wind: 0, drag: 0 }); } }); yield* this.wait(0.3, () => this.pose({}, 5));
  }
  /** Open, all at once. */
  private bloom(k = 1) { this.bone('thorax', HEAD); emit('giant', this, 'roar', this.pos); this.flare(HEAD, Math.round(60 * k), 11 * k, 1.5); const F = G.fx; for (let i = 0; i < 40 * k; i++) { const a = F.rand() * TAU, v = 5 + 7 * F.rand(); F.add({ x: HEAD.x, y: HEAD.y + (F.rand() - 0.5) * 3, z: HEAD.z, vx: Math.cos(a) * v, vy: 1 + 3 * F.rand(), vz: Math.sin(a) * v, g: 2, drag: 1.2, size: 0.24, life: 2.2, kind: 4, hex: SPARK[i % 4], a: 1, wind: 0.6, spin: 5 }); } this.bits(this.pos.x, this.pos.z, 24, 9); }
  protected *down(): Act {
    this.gaze(false); this.q.lureW[0] = this.q.lureW[1] = 0; emit('giant', this, 'groan', this.pos); const s = this.side; yield* this.wait(0.62, (q) => this.pose({ alt: lerp(3.6, 1.6, q * q), pitch: 0.9 - 0.7 * q, roll: 0.55 * s * Math.sin(q * 7), dih: 0.8 * (1 - q), amp: 0.35, beat: 2.6, lid: 0.7, ear: -0.8 }, 11)); this.pose({ alt: 0.92, pitch: -0.04, land: 1, dih: -0.09, amp: 0.012, beat: 0.5, lid: 0.62, ear: -1, nod: 0.18, tilt: 0.2 * s, curl: 0.02 }, 13); yield* this.wait(0.16); emit('giant', this, 'thud', this.pos); this.quake(1.1); this.bits(this.pos.x, this.pos.z, 34, 8, this.dust, 0.8); this.bone('thorax', HEAD); this.flare(HEAD, 40, 7, 1.2); this.q.rate = 4;
  }
  protected *up(): Act { if (!this.q.goal.land) return; yield* this.wait(0.75, (q) => this.pose({ alt: lerp(1.3, 3.2, q * q), pitch: 0.8 * q, land: 1 - smooth(0.1, 0.5, q), dih: 0.3, amp: 0.6 * smooth(0, 0.3, q), beat: 1.9 }, 8)); yield* this.wait(0.2, () => this.pose({}, 6)); }
  *fall(): Act { this.q.lureW[0] = this.q.lureW[1] = 0; yield* this.wait(1.7, (q) => this.pose({ alt: 1.15, pitch: 0.05, land: 1, dih: lerp(0.05, 0.5, smooth(0.5, 1, q)), amp: 0.03, beat: 0.3, lid: 0.9 - 0.3 * smooth(0.6, 1, q), nod: 0.22, ear: -0.7 }, 6)); }

  // ---- ring once, and mind the curtains
  *intro(): Act {
    const F = G.fx, b = V(), S = this.shot; this.gaze(false); const swing = (k: number) => { const p = this.ahead(4.9 + 0.55 * k * Math.sin(this.t * 5), 0.9 + 0.3 * k * Math.cos(this.t * 5), Q); this.lamp(0, p.x, floor(p.x, p.z) + 1.75, p.z, 1); };
    // a bell, and the light goes
    this.nose(b); S.look.copy(b).setY(b.y + 0.1); this.ahead(8.0, 2.0, S.pos).setY(b.y - 0.35); S.fov = 38; G.cam.to(S, 0.35); emit('giant', this, 'bell', b); this.flare(b, 18, 4); yield* this.wait(1.35, (q) => { this.settle(); swing(1 - q * 0.6); this.charge = 0.8 * (1 - q); this.nose(b); S.look.lerp(b, 0.08); });
    // somebody is awake in there
    this.stage(10.5); this.bone('head', b, 0.3, 0.05); this.ahead(3.1, 0.45, S.pos).setY(b.y - 0.35); S.look.copy(b); S.fov = 38; G.cam.to(S, 0); emit('giant', this, 'open', this.pos); yield* this.wait(1.25, (q) => { this.settle(); this.q.goal.lid = q < 0.3 ? 1 : 0; this.q.rate = 7; this.charge = 1.2 * smooth(0.25, 0.7, q); });
    // lamps, one after another
    this.stage(); this.frame(12.5, 4.0, 0.7, 1.6, 0, 3.6, 54); G.cam.to(S, 0); emit('giant', this, 'rise', this.pos); yield* this.wait(1.15, (q) => { this.settle(); this.q.goal.lid = 0; this.q.goal.roll = 0.03 * Math.sin(q * 60) * q; this.q.goal.alt = 4.05 + 0.6 * q; this.charge = q * 1.5; for (let i = 0; i < 2; i++) { const a = F.rand() * TAU, r = 7 + 4 * F.rand(); this.ahead(2, 0, Q); F.add({ x: Q.x + Math.cos(a) * r, y: Q.y + 7 * F.rand(), z: Q.z + Math.sin(a) * r, vx: -Math.cos(a) * r * 1.6, vy: (F.rand() - 0.3) * 2, vz: -Math.sin(a) * r * 1.6, size: 0.18, life: 0.6, kind: 5, hex: SPARK[(F.rand() * 4) | 0], a: 1, wind: 0, drag: 0, spin: 5 }); } });
    // and there is the evening
    this.frame(11.5, -1.0, 0.7, 0, 0, 4.6, 62); G.cam.to(S, 0); this.q.lureW[0] = 0; this.bloom(1.5); emit('giant', this, 'card', this.pos); this.quake(0.8); yield* this.wait(2.3, (q, dt) => { this.pose({ pitch: 1.2, alt: 4.6 + 0.5 * q, wrap: 0, dih: 0.20, amp: 0.10, beat: 0.5, lid: 0, ear: 0.6 }, 9); this.charge = 1; this.gaze(true); if (F.rand() < dt * 30) { const a = F.rand() * TAU; F.add({ x: this.pos.x + Math.cos(a) * 6 * F.rand(), y: this.pos.y + 8, z: this.pos.z + Math.sin(a) * 6 * F.rand(), vy: -0.7, size: 0.2, life: 3, kind: 4, hex: SPARK[(F.rand() * 4) | 0], a: 1, wind: 0.7, drag: 0.5, spin: 3 }); } }); yield* this.wait(0.35, () => this.pose({}, 5));
  }
  // ---- and with somebody on her back, who has been told to hold on to the fur and not to touch the lamps
  private back: Moonback | null = null; get wings() { return { d: MOON, b: (this.back ??= new Moonback(this, this.q)) }; }
  /** A blessing: everything she has been keeping lit, handed out. */
  feat(t: number, now: (k: number) => boolean, _dt: number, m: Mounts) {
    const F = G.fx, o = this.back!.goal; o.show = t < 0.72 ? smooth(0, 0.45, t) : 1 - smooth(0.8, 1.25, t); this.charge = t < 0.75 ? 1.6 * smooth(0, 0.7, t) : this.charge; this.bone('thorax', HEAD); if (now(0.02)) emit('giant', this, 'chime', this.pos, 2); if (now(0.36)) emit('giant', this, 'chime', this.pos, 5);
    if (t < 0.7) for (let i = 0; i < 2; i++) { const a = F.rand() * TAU, r = 5 + 3 * F.rand(); F.add({ x: HEAD.x + Math.cos(a) * r, y: HEAD.y + (F.rand() - 0.3) * 5, z: HEAD.z + Math.sin(a) * r, vx: -Math.cos(a) * r * 1.9, vy: 0.5, vz: -Math.sin(a) * r * 1.9, size: 0.24, life: 0.5, kind: 5, hex: SPARK[(F.rand() * 4) | 0], a: 1, wind: 0, drag: 0, spin: 5 }); }
    if (!now(0.75)) return; const R = MOON.gust.R, s = Math.sin(this.yaw), c = Math.cos(this.yaw), up = this.pos.y - floor(this.pos.x, this.pos.z), lead = up > 2 ? 5 + Math.min(9, up * 0.35) : 3.5, X = this.pos.x + s * lead, Z = this.pos.z + c * lead, drop = (x: number, z: number) => Math.max(0.28, Math.min(1.3, (HEAD.y - surface(x, z)) / 24)); this.flare(HEAD, 44, 9, 1.4); emit('giant', this, 'bless', this.pos); m.shake(0.3);
    for (let i = 0; i < 26; i++) { const r = R * 0.94 * Math.sqrt((i + 0.5) / 26), a = i * 2.39996, x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r, y = surface(x, z), T = drop(x, z) + 0.012 * i, k = SPARK[i % 4], x0 = HEAD.x + (F.rand() - 0.5) * 9, y0 = HEAD.y + 1.5 * F.rand(), z0 = HEAD.z + (F.rand() - 0.5) * 9, v = { vx: (x - x0) / T, vy: (y - y0) / T, vz: (z - z0) / T }; for (const [size, kind, h] of [[0.75, 2, k], [0.34, 2, '#fffbe6'], [1.3, 8, k]] as const) F.add({ x: x0, y: y0, z: z0, ...v, size, life: T, kind, hex: h, a: 0.95, wind: 0, drag: 0, g: 0 }); G.after(T, () => { F.add({ x, y: y + 0.12, z, size: 0.3, grow: 4.4, life: 0.4, kind: 7, hex: k, a: 0.9, wind: 0, drag: 0 }); F.burst(4, { x, y: y + 0.2, z, size: 0.2, life: 1.5, kind: 4, hex: k, vy: 3.2, g: 3, drag: 1.4, spin: 5 }, 0.4, 1.6); F.burst(3, { x, y: y + 0.2, z, size: 0.17, life: 1.2, kind: 5, hex: '#fff2c4', vy: 2.4, g: 1, drag: 1.2, spin: 4 }, 0.5, 1); F.add({ x, y: y + 0.4, z, size: 1.1, life: 0.2, kind: 2, hex: k, a: 0.7, wind: 0, drag: 0 }); }); }
    G.after(drop(X, Z) + 0.1, () => { const at = V(X, surface(X, Z), Z); m.ring(at, R, '#ffe9f6'); m.shock(at, R, { dmg: 3, push: 3.5, lift: 5.2, kind: 'heavy', stop: 0.05 }); emit('giant', this, 'bloom', at, 1); });
  }
}
