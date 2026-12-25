import * as THREE from 'three';
import { emit, G, on } from '../core/g';
import { tx } from '../core/i18n';
import { clamp, damp, lerp, smooth, TAU } from '../core/math';
import { flag, save, setFlag, touch } from '../core/state';
import { U } from '../render/uniforms';
import { CAMP, HEARTHS } from '../world/era1';
import { ERAS } from '../world/eras';
import { act } from './interact';
import { stage } from './stage';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PERIOD = 7.2, CALM = 3.6, WARN = 1.0; interface Spot { x: number; y: number; z: number; s: number; on: () => boolean; acc: number }
export const lit = (i: number) => (flag('hearths') ?? []).includes(i);
/** The burning end of a stick: flames, sparks, and the light they give. */
export class Wick {
  lamp = { x: 0, y: 0, z: 0, k: 0 }; private acc = 0;
  /** `k` 0..1 is how well it burns, `blow` how hard the wind pulls at it. */
  burn(dt: number, T: THREE.Vector3, v: { x: number; z: number }, k: number, blow: number) {
    if (k > 0) { const F = G.fx, W = U.uWind.value; this.acc += dt * 34 * lerp(0.5, 1, k); while (this.acc > 1) { this.acc--; const q = F.rand(); F.add({ x: T.x + (q - 0.5) * 0.05, y: T.y - 0.05, z: T.z + (F.rand() - 0.5) * 0.05, vx: v.x * 0.75 + W.x * blow * 4, vz: v.z * 0.75 + W.y * blow * 4, vy: lerp(0.5, 1.2, q) * (1 - blow * 0.6), size: lerp(0.09, 0.17, q) * lerp(0.4, 1, k), grow: -0.1, life: lerp(0.24, 0.42, q), kind: 1, a: 0.95, hex: '#ffffff', drag: 0.1, wind: 0 }); if (q > 0.94) F.add({ x: T.x, y: T.y, z: T.z, vy: 0.9, vx: W.x * blow * 5, vz: W.y * blow * 5, size: 0.017, life: 0.8, kind: 2, hex: '#ffb45a', a: 1 }); } }
    this.lamp.x = T.x; this.lamp.y = T.y + 0.15; this.lamp.z = T.z; this.lamp.k = damp(this.lamp.k, k * 1.05, 9, dt);
  }
  dark(dt: number) { this.lamp.k = damp(this.lamp.k, 0, 8, dt); }
  /** What is left of it when it goes out. */
  smoke(T: THREE.Vector3) { G.fx.burst(7, { x: T.x, y: T.y, z: T.z, size: 0.14, grow: 0.5, life: 1.3, a: 0.45, hex: '#9a959c', vy: 0.8 }, 0.05, 0.4); }
}
/** Fire, and the wind that wants it. All of it is in the winter age. */
export class Fire {
  /** The torch: 1 burning well, 0 out. */ k = 0; /** The wind, 0..1, and how near the next gust is, 0..1. */ gust = 0; warn = 0; /** How far along the wind is with breathing in and out, in seconds. */ phase = 0; private spots: Spot[] = []; private wick = new Wick(); private streak = 0; private falling = -1; private chunks: { m: THREE.Group; v: THREE.Vector3; w: THREE.Vector3; home: THREE.Vector3 }[] = []; private said = 0;
  init() {
    const W = G.eras[1], h = (x: number, z: number) => W.h(x, z), P = () => G.player, spot = (x: number, z: number, s: number, dy: number, on: () => boolean, k: number) => { const y = h(x, z) + dy; this.spots.push({ x, y, z, s, on, acc: 0 }); W.lamps.push({ x, y: y + 0.9 * s, z, k, on }); };
    spot(CAMP.fire[0], CAMP.fire[1], 1, 0.12, () => true, 1.5); HEARTHS.forEach(([x, z], i) => spot(x, z, 0.72, 0.1, () => lit(i), 1.05)); spot(CAMP.wood[0], CAMP.wood[1], 2.6, 0.5, () => !!flag('beacon'), 2.6); G.lights.push(this.wick.lamp);
    const at = (x: number, z: number, dy = 0.9) => { const p = V(x, h(x, z) + dy, z); return (o: THREE.Vector3) => o.copy(p); }, take = () => P().act('reach', 1.0, () => { P().carry('torch'); this.k = 1; emit('ignite', P().pos); }, 0.55), held = () => P().hand.kind === 'torch', burning = () => held() && this.k > 0.02;
    act({ id: 'torch', era: 1, at: at(...CAMP.fire, 1), r: 2.3, rank: 0.2, label: () => (held() ? L(['Light it again', 'Nyalakan lagi']) : L(['Light a torch', 'Nyalakan obor'])), when: () => !held() || this.k < 0.7, run: take });
    act({ id: 'untorch', era: 1, at: at(...CAMP.fire, 1), r: 2.0, label: tx('Put the torch back', 'Kembalikan obornya'), when: () => held() && this.k >= 0.7 && !!flag('beacon') && !!flag('melted'), run: () => { P().carry(null); this.k = 0; } });
    HEARTHS.forEach(([x, z], i) => {
      act({ id: 'hearth' + i, era: 1, at: at(x, z), r: 2.1, rank: 0.2, label: tx('Light the hearth', 'Nyalakan tungkunya'), when: () => burning() && !lit(i), run: () => P().act('reach', 1.0, () => { setFlag('hearths', [...(flag('hearths') ?? []), i]); this.k = 1; emit('ignite', P().pos); emit('hearth', flag('hearths').length); }, 0.55) });
      act({ id: 'relight' + i, era: 1, at: at(x, z), r: 2.1, label: () => (held() ? L(['Light the torch again', 'Nyalakan lagi obornya']) : L(['Light a torch', 'Nyalakan obor'])), when: () => lit(i) && (!held() || this.k < 0.7), run: take });
    });
    act({ id: 'beacon', era: 1, at: at(...CAMP.wood, 1.6), r: 2.9, rank: 0.5, label: tx('Light the beacon', 'Nyalakan suarnya'), when: () => burning() && !flag('beacon'), run: () => P().act('reach', 1.3, () => { setFlag('beacon', true); emit('ignite', P().pos); emit('beacon'); }, 0.6) });
    act({ id: 'melt', era: 1, at: at(...CAMP.ice, 2.4), r: 3.1, up: 4, rank: 0.5, label: tx('Hold the torch to the ice', 'Dekatkan obor ke es'), when: () => burning() && !flag('melted'), run: () => P().act('reach', 2.0, () => this.melt(), 0.7) });
    // pieces for the ice to fall into
    const [ix, iz] = CAMP.ice; for (let i = 0; i < 13; i++) { const a = i * 2.4, big = i < 5, s = big ? 0.75 : 0.36 + (i % 3) * 0.1, home = V(ix + Math.cos(a) * (big ? 0.5 : 0.9), (big ? 0.5 + i * 0.42 : 0.3 + (i % 4) * 0.45), iz + Math.sin(a) * (big ? 0.45 : 0.85)); const m = W.prop(home.x, home.y, home.z, (g: any) => { g.set('ice', i % 2 ? '#cfe9f3' : '#b7dcec', 0.04); g.rock(s, s * 0.9, s * 0.85, 31 + i, 11, 9, 0.06); }, { shadow: 'dynamic' }); m.visible = false; this.chunks.push({ m, v: V(), w: V(), home }); }
    G.gustOn = (p: any) => (stage.on ? stage.gust : G.era === 1 && G.mode !== 'cutscene' ? this.gust * this.exposed(p.pos.x, p.pos.z) : 0); /* seconds until the wind next has something to say here */ G.calm = (p: any) => (!stage.on && G.era === 1 && this.exposed(p.pos.x, p.pos.z) > 0.12 ? (CALM + WARN - this.phase + PERIOD) % PERIOD : 99); on('arrive', () => { this.k = 0; this.wick.lamp.k = 0; G.windNow = null; });
  }
  /** 0 in the lee of the huts and at the shelter, 1 out in the open. */
  exposed(x: number, z: number) { return smooth(6, 10, Math.hypot(x - CAMP.fire[0], z - CAMP.fire[1])) * smooth(2.2, 4, Math.hypot(x - 88, z + 26)); }
  melt() { G.iceFalling = true; setFlag('melted', true); this.crumble(); }
  /** How that looks. */
  crumble() { G.iceFalling = true; this.falling = 0; for (const c of this.chunks) { c.m.position.copy(c.home); c.m.rotation.set(0, 0, 0); c.m.visible = true; } emit('ice', 'crack', V(CAMP.ice[0], 1.2, CAMP.ice[1])); G.cam.shakeAmt = 0.5; G.eras[1].refresh(); }
  private collapse(dt: number) {
    const t0 = this.falling, t = (this.falling += dt), F = G.fx, [x, z] = CAMP.ice; for (const [i, c] of this.chunks.entries()) {
      if (t < 1) { const j = 0.02 + t * 0.035; c.m.position.set(c.home.x + Math.sin(t * 53 + i) * j, c.home.y, c.home.z + Math.cos(t * 47 + i) * j); }
      else { if (t0 < 1) { const a = i * 2.4; c.v.set(Math.cos(a) * (1 + (i % 3)), 1.5 + (i % 4) * 0.9, Math.sin(a) * (1 + (i % 3))); c.w.set((i % 3) - 1, (i % 5) - 2, ((i * 7) % 3) - 1).multiplyScalar(2.2); } c.v.y -= 12 * dt; c.m.position.addScaledVector(c.v, dt); if (c.m.position.y < 0.15) { c.m.position.y = 0.15; c.v.multiplyScalar(0.55).setY(Math.abs(c.v.y) * 0.22); c.w.multiplyScalar(0.6); } c.m.rotation.x += c.w.x * dt; c.m.rotation.y += c.w.y * dt; c.m.rotation.z += c.w.z * dt; c.m.scale.setScalar(clamp(1 - (t - 1.7) / 0.8)); }
    }
    if (t < 1.4 && F.rand() < dt * 40) F.add({ x: x + (F.rand() - 0.5) * 2, y: 0.4 + F.rand() * 2, z: z + (F.rand() - 0.5) * 2, vy: 0.9, size: 0.3, grow: 0.7, life: 1.2, a: 0.4, hex: '#f4fbff' }); if (t0 < 1 && t >= 1) { emit('ice', 'fall', V(x, 1, z)); G.cam.shakeAmt = 0.9; F.burst(26, { x, y: 1.1, z, size: 0.4, grow: 0.8, life: 1.4, a: 0.55, hex: '#f2fbff', vy: 0.8 }, 1, 2.6); F.burst(40, { x, y: 1.4, z, size: 0.05, life: 1.1, kind: 2, hex: '#bfeeff', a: 1, vy: 2.4, g: 7 }, 0.9, 3); }
    if (t > 2.6) { this.falling = -1; G.iceFalling = false; for (const c of this.chunks) { c.m.visible = false; c.m.scale.setScalar(1); } G.eras[1].refresh(); emit('thawed'); }
  }
  /** The nearest thing alight in the winter, for the ears. */
  nearest(p: { x: number; z: number }) { let b: Spot = null, d = 1e9; for (const s of this.spots) if (s.on()) { const q = Math.hypot(s.x - p.x, s.z - p.z); if (q < d) { d = q; b = s; } } return b ? { x: b.x, y: b.y, z: b.z, s: b.s, d } : null; }
  private flames(s: Spot, dt: number, wind: number) {
    const p = G.r.camera.position, d = Math.hypot(p.x - s.x, p.z - s.z); if (d > 120) return; const F = G.fx, W = U.uWind.value; s.acc += dt * (d < 40 ? 26 : 13) * Math.sqrt(s.s); while (s.acc > 1) {
      s.acc--; const q = F.rand(), a = F.rand() * TAU, r = 0.26 * s.s * Math.sqrt(F.rand()); F.add({ x: s.x + Math.cos(a) * r, y: s.y + 0.1, z: s.z + Math.sin(a) * r, vx: W.x * wind * 0.5, vz: W.y * wind * 0.5, vy: lerp(0.7, 1.7, q) * Math.sqrt(s.s), size: lerp(0.2, 0.34, q) * s.s, grow: -0.16 * s.s, life: lerp(0.45, 0.85, q), kind: 1, a: 0.95, hex: '#ffffff', drag: 0.2, wind: 0.2 });
      if (q < 0.16) F.add({ x: s.x, y: s.y + 0.9 * s.s, z: s.z, vx: W.x * wind, vz: W.y * wind, vy: 1.2 + s.s * 0.5, size: 0.3 * s.s, grow: 0.5 * s.s, life: 3 + s.s, a: 0.2, hex: '#8f8a92', wind: 0.6 }); if (q > 0.9) F.add({ x: s.x, y: s.y + 0.4, z: s.z, vx: (F.rand() - 0.5) * 1.2, vz: (F.rand() - 0.5) * 1.2, vy: 1.8 + q, size: 0.024, life: 1.3, kind: 2, hex: '#ffb45a', a: 1, wind: 0.8 });
    }
  }
  update(dt: number) {
    if (this.falling >= 0) this.collapse(dt); const P = G.player, here = G.era === 1 && !G.travel.moving && !stage.on, held = P.hand.kind === 'torch'; if (!here) { this.wick.lamp.k = 0; this.gust = this.warn = 0; if (held && G.era !== 1) { P.carry(null); this.k = 0; } G.windNow = null; return; }
    // ---- the wind breathes in, and then it doesn't
    const p0 = this.phase; this.phase = (this.phase + dt) % PERIOD; const t = this.phase; this.warn = t > CALM && t < CALM + WARN ? (t - CALM) / WARN : 0; this.gust = smooth(CALM + WARN - 0.15, CALM + WARN + 0.35, t) * smooth(PERIOD, PERIOD - 0.6, t); const ex = this.exposed(P.pos.x, P.pos.z), g = this.gust * ex; if (p0 < CALM && t >= CALM) emit('gust', 'warn', ex); if (p0 < CALM + WARN && t >= CALM + WARN) emit('gust', 'blow', ex);
    const base = ERAS[1].wind, w = (G.windNow = lerp(base * 0.55, base * 2.1, Math.max(this.gust, this.warn * 0.3))); U.uWind.value.z = damp(U.uWind.value.z, w, 5, dt);
    { const c = P.pos, W = U.uWind.value, n = (this.warn * 9 + this.gust * 46) * ex; this.streak += n * dt; while (this.streak > 1) { this.streak--; const F = G.fx, a = F.rand() * TAU, r = 3 + F.rand() * 13, x = c.x + Math.cos(a) * r - W.x * 5, z = c.z + Math.sin(a) * r - W.y * 5; F.add({ x, y: Math.max(G.terrain.h(x, z), 0) + 0.15 + F.rand() * 2.2, z, vx: W.x * lerp(9, 15, F.rand()), vz: W.y * lerp(9, 15, F.rand()), vy: (F.rand() - 0.4) * 0.8, size: 0.24 + F.rand() * 0.45, grow: 0.7, life: 0.85, a: 0.26, hex: '#f6f9ff', drag: 0.1, wind: 0 }); } }
    for (const s of this.spots) if (s.on()) this.flames(s, dt, 0.4 + this.gust * 2.4 * this.exposed(s.x, s.z));
    // ---- the torch
    if (!held) { this.wick.dark(dt); this.k = 0; return; }
    const cover = P.shield ? 1 : 0, was = this.k; if (this.k > 0) { this.k += (g > 0.25 && !cover ? -0.62 * g : 0.2) * dt; if (P.state !== 'ground' && P.state !== 'act' && g > 0.25) this.k -= 0.2 * dt; this.k = Math.min(1, this.k); if (this.k <= 0) { this.k = 0; save.f.tOut = (save.f.tOut ?? 0) + 1; touch(); emit('torchout'); this.wick.smoke(P.hand.tip); } } if (was > 0.5 && this.k <= 0.5 && g > 0.2) emit('gutter');
    if (g > 0.4 && !cover && this.k > 0 && G.time > this.said) { this.said = G.time + 40; emit('unshielded'); }
    this.wick.burn(dt, P.hand.tip, P.vel, this.k, g * (cover ? 0.15 : 1));
  }
}
import { L as Lx, type Tx } from '../core/i18n'; const L = (t: Tx) => Lx(t);
