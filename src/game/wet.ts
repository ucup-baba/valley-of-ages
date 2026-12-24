import * as THREE from 'three';
import { emit, G, on } from '../core/g';
import { clamp, damp, lerp, smooth, TAU } from '../core/math';
import { U } from '../render/uniforms';

const HEX = '#f2fbff', MOUTH = new THREE.Vector3(), AHEAD = new THREE.Vector3();
/** What water does about somebody being in it: splashes, rings, a wake, and wet clothes for a while afterwards. */
export class Wet {
  /** How soaked Merryn is, 1 to 0. */ soak = 0; private drip = 0; private ring = 0; private foot = 0; private puff = 0;
  constructor() {
    on('splash', (x: number, z: number, k = 1) => this.splash(x, z, k)); on('state', (s: string) => { if (s !== 'under') return; const p = G.player.pos; for (let i = 0; i < 26; i++) G.after(0.1 + i * 0.02, () => this.bubble(p.x + (G.fx.rand() - 0.5) * 0.7, p.y + 0.3 + 0.9 * G.fx.rand(), p.z + (G.fx.rand() - 0.5) * 0.7, 0.010 + 0.034 * G.fx.rand() ** 2)); }); on('step', (s: string, v: number, x: number, _y: number, z: number) => { if (s === 'water') this.wade(x, z, 0.2 + v * 0.07, v > 2.6 ? 0.5 : 0); });
    on('hoof', (_id: string, v: number, at: { x: number; y: number; z: number }, s: number) => { if (G.iceY == null && at.y < U.uWater.value - 0.03) this.wade(at.x, at.z, 0.35 + 0.25 * s, v > 1 ? 0.8 * s : 0.3 * s); });
  }
  /** One foot in the shallows. */
  wade(x: number, z: number, k: number, drops = 0) { if (this.far(x, z, 40)) return; this.water.ripple(x, z, Math.min(1, k)); if (drops > 0) this.spray(x, z, Math.round(5 + drops * 5), 0.9 + drops * 0.7, 0.12 + drops * 0.1); }
  private get water() { return G.r.water; }
  private far(x: number, z: number, r: number) { const c = G.r.camera.position; return (c.x - x) ** 2 + (c.z - z) ** 2 > r * r; }
  /** Drops thrown up in a ring. Each lasts exactly until it is back in the water. */
  spray(x: number, z: number, n: number, up: number, r: number, out = 0.7) {
    const F = G.fx, y = U.uWater.value; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + F.rand() * 0.5, v = up * lerp(0.55, 1.15, F.rand()), o = out * lerp(0.4, 1.2, F.rand()), big = i % 5 < 2; F.add({ x: x + Math.cos(a) * r, y: y + 0.03, z: z + Math.sin(a) * r, vx: Math.cos(a) * o, vy: v, vz: Math.sin(a) * o, g: 9.6, size: big ? lerp(0.03, 0.035 + 0.02 * up, F.rand()) : lerp(0.009, 0.026, F.rand() ** 2), life: (2 * v) / 9.6 + 0.05, kind: big ? 12 : 3, hex: big ? '#a4d8e9' : HEX, a: 0.9, drag: 0.08, wind: 0 }); }
  }
  /** Something goes in, or comes out: `k` 1 is a person off a jetty. */
  splash(x: number, z: number, k: number) {
    if (this.far(x, z, 60)) return; const F = G.fx, y = U.uWater.value, few = G.r.q.scale < 0.9 ? 0.6 : 1; this.water.ripple(x, z, Math.min(1.5, 0.7 + 0.6 * k)); G.after(0.22, () => this.water.ripple(x, z, Math.min(1.1, 0.4 + 0.45 * k)));
    this.spray(x, z, Math.round((14 + 20 * k) * few), 1.7 + 1.9 * Math.sqrt(k), 0.2 + 0.18 * k, 0.8 + 0.7 * k); this.spray(x, z, Math.round((5 + 9 * k) * few), 2.8 + 2.4 * Math.sqrt(k), 0.06, 0.35);
    // a crown of water thrown outwards, the column that shoots up in the middle once it has closed again, and a little mist
    const strand = (a: number, r: number, out: number, up: number, size: number) => F.add({ x: x + Math.cos(a) * r, y: y + 0.02, z: z + Math.sin(a) * r, vx: Math.cos(a) * out, vy: up, vz: Math.sin(a) * out, g: 9.6, size, life: (2 * up) / 9.6 + 0.04, kind: 12, hex: F.rand() < 0.4 ? '#b9e2ee' : '#8fcfe6', a: 0.85, drag: 0.05, wind: 0 }), q = Math.sqrt(k), n = Math.round((9 + 17 * k) * few);
    for (let i = 0; i < n; i++) strand((i / n) * TAU + F.rand() * 0.35, 0.1 + 0.2 * q, (0.55 + 0.75 * q) * lerp(0.75, 1.2, F.rand()), (1.3 + 1.9 * q) * lerp(0.6, 1.1, F.rand()), 0.05 + 0.12 * q * lerp(0.4, 1, F.rand()));
    if (k > 0.35) G.after(0.13 + 0.07 * q, () => { for (let i = 0; i < 4 + 5 * k * few; i++) strand(F.rand() * TAU, 0.05 * F.rand(), 0.22 * F.rand(), (2 + 2.2 * q) * lerp(0.55, 1.05, F.rand()), 0.06 + 0.10 * q * F.rand()); });
    for (let i = 0; i < Math.round((3 + 2 * k) * few); i++) { const a = F.rand() * TAU, r = (0.15 + 0.3 * F.rand()) * (0.6 + 0.5 * k); F.add({ x: x + Math.cos(a) * r, y: y + 0.06, z: z + Math.sin(a) * r, vx: Math.cos(a) * 0.9, vy: 0.35 + 0.3 * k * F.rand(), vz: Math.sin(a) * 0.9, g: 1.2, size: 0.07 + 0.07 * k * F.rand(), grow: 0.34, life: 0.35 + 0.2 * F.rand(), hex: '#ffffff', a: 0.2, drag: 2, wind: 0.05 }); }
  }
  update(dt: number) {
    const P = G.player, water = U.uWater.value, st = P.state, pos = P.pos, ice = G.iceY != null, W = this.water, v = Math.hypot(P.vel.x, P.vel.z), h = P.human;
    // cloth and hair float; but not over the edge into a dry boat
    h.level = ice || st === 'boat' || G.s % 1 ? -999 : water; h.room = st === 'boat' && P.t > 0.2 ? P.skiff.room(P) : (st === 'ride' && P.seat?.room) || null; h.gather = damp(h.gather, st === 'boat' ? 1 : 0, 9, dt); h.flow = damp(h.flow, st === 'under' || (st === 'swim' && P.spd > 1) ? clamp(P.spd / 1.8) : 0, 4, dt);
    const deep = ice ? 0 : water - pos.y, body = st === 'swim' ? (P.spd > 2.1 ? 0.24 : 0.19) : deep > 0.12 && deep < 1.5 && !P.airborne && st !== 'ride' && st !== 'sit' && st !== 'under' && !P.col ? lerp(0.12, 0.21, smooth(0.2, 1, deep)) : 0;
    const m = G.mounts, up = m?.riding && m.def?.swims && !m.air && !ice && G.terrain.h(pos.x, pos.z) < water - 0.3;
    if (up) W.float(pos.x + Math.sin(P.yaw) * 1.8, pos.z + Math.cos(P.yaw) * 1.8, 0.85, P.vel.x, P.vel.z, 'giant'); else if (!(st === 'boat' && P.skiff.hull(P, P.umb, 0.98))) W.float(pos.x + (st === 'swim' ? Math.sin(P.yaw) * 0.12 : 0), pos.z + (st === 'swim' ? Math.cos(P.yaw) * 0.12 : 0), ice || !h.root.visible ? 0 : body, P.vel.x, P.vel.z, 'person');
    if (st === 'swim') { this.ring -= dt * (0.7 + v * 0.75); if (this.ring < 0) { this.ring = 1; const s = (this.foot = 1 - this.foot) ? 1 : -1, a = P.yaw + s * 0.7; W.ripple(pos.x + Math.sin(a) * 0.42, pos.z + Math.cos(a) * 0.42, 0.2 + 0.1 * v); if (v > 2) this.spray(pos.x + Math.sin(a) * 0.5, pos.z + Math.cos(a) * 0.5, 5, 1.1, 0.06, 0.4); } }
    if (st === 'under') { // breath, on its way up
      const deepest = clamp(P.t, 0, 1); this.puff -= dt; if (this.puff < 0) { this.puff = 1.5 + G.fx.rand() * 1.3; const n = 5 + Math.round(4 * G.fx.rand()); h.eyes(MOUTH); h.facing(AHEAD); MOUTH.addScaledVector(AHEAD, 0.11).y -= 0.08; for (let i = 0; i < n; i++) G.after(i * 0.055 + G.fx.rand() * 0.05, () => this.bubble(MOUTH.x + (G.fx.rand() - 0.5) * 0.08, MOUTH.y + i * 0.02, MOUTH.z + (G.fx.rand() - 0.5) * 0.08, 0.012 + 0.030 * G.fx.rand() ** 2)); emit('bubbles', { x: MOUTH.x, y: MOUTH.y, z: MOUTH.z }, deepest); }
    } else this.puff = 0.35;
    // out again, and dripping
    if (st === 'swim' || st === 'under') this.soak = 1; else if (deep > 0.55 && !ice && st !== 'boat' && st !== 'ride') this.soak = Math.max(this.soak, clamp(deep - 0.2)); else this.soak = Math.max(0, this.soak - dt / 16);
    h.face.uSoak.value = damp(h.face.uSoak.value, this.soak, 4, dt);
    if (this.soak > 0.12 && deep < 0.9 && h.root.visible && st !== 'swim' && st !== 'under') { this.drip += dt * (3 + 15 * this.soak ** 2); while (this.drip > 1) { this.drip--; const F = G.fx, p = h.hem(F.rand()); const fall = Math.max(0.02, p.y - Math.max(pos.y, ice ? -99 : water)); F.add({ x: p.x, y: p.y, z: p.z, vx: P.vel.x * 0.4, vy: 0, vz: P.vel.z * 0.4, g: 9.6, size: 0.008 + 0.007 * F.rand(), life: Math.sqrt((2 * fall) / 9.6) + 0.04, kind: 3, hex: HEX, a: 0.8, drag: 0.1, wind: 0 }); } }
  }
  /** One bubble. It lasts until it is up. */
  bubble(x: number, y: number, z: number, size: number) { const up = 0.75 + 1.4 * Math.sqrt(size * 8), life = (U.uWater.value - 0.03 - y) / up; if (life > 0.05) G.fx.add({ x, y, z, vy: up, size, grow: size * 0.16, life: Math.min(life, 9), kind: 11, hex: '#e8fbff', a: 0.95, drag: 0, wind: 0 }); }
  reset() { this.soak = 0; }
}
