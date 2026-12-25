import * as THREE from 'three';
import { emit, G, on } from '../core/g';
import { L } from '../core/i18n';
import { lerp, TAU } from '../core/math';
import { rng } from '../core/rng';
import { save } from '../core/state';
import { U } from '../render/uniforms';
import { KEEPSAKES } from '../text/fight';
import { groundAt } from '../world/colliders';
import { drawn } from '../world/eraworld';
import type { Geo } from '../world/geo';
import type { Foe } from './foes';
import { act, facing } from './interact';
import { stage } from './stage';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), star = (R: number, r: number, z: number) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU + Math.PI / 2, q = i % 2 ? r : R; return V(Math.cos(a) * q, Math.sin(a) * q, z); });
/** A disc standing up and facing +z, drawn round a rim. */
const disc = (g: Geo, R: number, d: number) => g.at(0, 0, 0, () => g.cyl(R, R, d, 24, 0.012), 0, Math.PI / 2);
/** One for each age. All of them a good deal larger than they need to be, so as to be found again in long grass. */
const MAKE: ((g: Geo) => void)[] = [
  // a crest feather, still indignant
  (g) => { const c = (v: number) => V(0.1 * v * v, 0.72 * v, 0), w = (v: number) => 0.13 * Math.sin(Math.PI * Math.min(1, 0.06 + v) ** 0.72) * (1 - 0.25 * v); g.set('ceramic', '#f3ead2').tube([V(0, -0.12, 0), c(0.15), c(0.55), c(0.98)], (t) => lerp(0.014, 0.004, t), 6, { rows: 10 }); for (const s of [1, -1]) for (const f of [false, true]) { g.set('plain', s > 0 ? '#e4572e' : '#f2a33a'); g.surf(5, 16, (u, v) => { const q = 0.12 + 0.88 * v, o = c(q), k = u * w(v) * (1 + 0.07 * Math.sin(v * 46) * u); return V(o.x + s * k, o.y - 0.07 * u + 0.004, 0.012 * Math.sin(u * 2.4)); }, { flip: s > 0 ? !f : f }); } },
  // somebody's favourite stick
  (g) => { g.set('bark', '#8a5f3d').tube([V(-0.42, 0.04, 0), V(-0.14, 0.055, 0.03), V(0.12, 0.05, -0.02), V(0.42, 0.045, 0.02)], (t) => 0.034 + 0.008 * Math.sin(t * 19) - 0.006 * t, 9, { rows: 18 }); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = i * 1.3; g.set('wood', '#e6c893').rod(V(s * 0.4, 0.045, 0.01), V(s * (0.47 + 0.02 * (i % 3)), 0.045 + Math.cos(a) * 0.026, 0.01 + Math.sin(a) * 0.026), 0.013, 0.004, 5); } g.set('bark', '#8a5f3d').tube([V(0.1, 0.06, -0.02), V(0.15, 0.13, -0.05), V(0.17, 0.19, -0.05)], (t) => lerp(0.017, 0.008, t), 6, { rows: 6 }); for (const [x, a] of [[-0.24, 0.4], [-0.05, 2.2], [0.24, 1.1]]) g.set('wood', '#f0d9ab').at(x, 0.05, 0, () => g.torus(0.031, 0.008, 12, 5), 0, a, Math.PI / 2); },
  // first prize, for temperament
  (g) => { g.at(0, 0.3, 0, () => { for (const [R, n, hex, z] of [[0.17, 22, '#b5342c', 0], [0.12, 18, '#f3f4ee', 0.022]] as [number, number, string, number][]) for (const f of [false, true]) g.set('linen', hex).surf(n * 4, 2, (u, v) => { const a = u * TAU, r = lerp(0.03, R, v); return V(Math.cos(a) * r, Math.sin(a) * r, z + 0.014 * Math.sin(a * n) * v); }, { close: true, flip: f }); g.at(0, 0, 0.04, () => { g.set('iron', '#dcae4d'); disc(g, 0.07, 0.03); }); g.set('plain', '#10293a').at(0, 0, 0.078, () => { g.at(0.004, 0, 0, () => g.box(0.017, 0.07, 0.006, { mid: true, b: 0.002 })); g.at(-0.012, 0.024, 0, () => g.box(0.026, 0.013, 0.006, { mid: true, b: 0.002 }), 0, 0, 0.7); g.at(0.004, -0.035, 0, () => g.box(0.045, 0.012, 0.006, { mid: true, b: 0.002 })); }); }); for (const s of [1, -1]) for (const f of [false, true]) g.set('linen', s > 0 ? '#b5342c' : '#8f2822').surf(4, 8, (u, v) => { const x = (u - 0.5) * 0.09, y = 0.24 - 0.25 * v - (v > 0.86 ? 0.05 * (1 - Math.abs(u - 0.5) * 2) * -1 : 0); return V(s * (0.03 + 0.09 * v) + x * Math.cos(s * 0.3), y + x * s * 0.3, -0.02 + 0.016 * Math.sin(v * 8 + s)); }, { flip: f }); },
  // Employee of the Month
  (g) => { g.at(0, 0.2, 0, () => { g.set('iron', '#eef4f3'); disc(g, 0.17, 0.03); g.at(0, 0, 0.018, () => { g.set('iron', '#1f8f8c'); disc(g, 0.145, 0.03); }); g.set('iron', '#ffd35c').poly(star(0.1, 0.044, 0.056)); g.set('iron', '#eef4f3').at(0, -0.18, 0.01, () => g.box(0.24, 0.05, 0.03, { mid: true, b: 0.01 })); g.set('plain', '#10293a'); for (let i = 0; i < 5; i++) g.at(-0.08 + i * 0.04, -0.18, 0.029, () => g.box(0.022, 0.012, 0.004, { mid: true, b: 0.001 })); }); },
  // for very small candles
  (g) => { g.set('plain', '#d9a43c').lathe([[0.1, 0], [0.108, 0.01], [0.1, 0.022], [0.075, 0.09], [0.038, 0.17], [0.012, 0.205], [0, 0.21]], 20); g.at(0, 0.215, 0, () => g.ball(0.018)); g.tube([V(0.05, 0.13, 0), V(0.2, 0.19, 0.01), V(0.36, 0.23, 0), V(0.47, 0.24, -0.01)], (t) => lerp(0.013, 0.01, t), 8, { rows: 10 }); g.at(0.5, 0.245, -0.01, () => g.torus(0.034, 0.01, 18, 7), 0, 0, 0); },
  // one brass button
  (g) => { g.at(0, 0.15, 0, () => { g.set('plain', '#d9a43c'); disc(g, 0.15, 0.03); g.set('plain', '#f0c764').at(0, 0, 0.026, () => g.torus(0.128, 0.018, 28, 8), 0, Math.PI / 2); g.set('plain', '#4a3208'); for (const x of [-0.042, 0.042]) for (const y of [-0.042, 0.042]) g.at(x, y, 0.024, () => disc(g, 0.02, 0.01)); }); },
];
const LEAN = [0, 0, -0.32, -0.3, 0, -0.42];
/** What a leader leaves behind on leaving in a hurry. It lies where it fell until somebody picks it up. */
export class Keepsakes {
  private m: (THREE.Group | null)[] = [null, null, null, null, null, null]; /** The age whose keepsake is lying about, or -1. */ e = -1; readonly p = V(); private v = V(); private floor = 0; private t = 0; private down = false;
  init() {
    on('seenoff', (f: Foe) => { if (f.boss && !stage.on && !save.finds.includes('k' + G.era)) this.drop(G.era, f.head(V()), f.pos); }); on('arrive', () => this.reset());
    act({ id: 'keepsake', era: null, at: (o) => o.set(this.p.x, this.p.y + 0.35, this.p.z), r: 1.9, rank: 0.45, label: () => L(KEEPSAKES['k' + Math.max(0, this.e)].pick), when: () => this.e >= 0 && this.down, run: () => { const e = this.e; facing(this.p.x, this.p.z, () => G.player.act('kneel', 1.2, () => { if (this.e !== e) return; this.reset(); emit('pick'); G.story.find('k' + e); }, 0.6)); } });
  }
  reset() { this.e = -1; for (const m of this.m) if (m) m.visible = false; }
  model(e: number) { return (this.m[e] ??= (() => { const m = drawn(MAKE[e], rng(700 + e)); m.visible = false; G.r.scene.add(m); return m; })()); }
  private drop(e: number, from: THREE.Vector3, at: THREE.Vector3) {
    this.reset(); this.e = e; const me = G.player.pos, dx = me.x - at.x, dz = me.z - at.z, l = Math.hypot(dx, dz) || 1, dry = (x: number, z: number) => G.iceY != null || G.terrain.h(x, z) > U.uWater.value + 0.05; let x = at.x + (dx / l) * Math.min(1.3, l * 0.5), z = at.z + (dz / l) * Math.min(1.3, l * 0.5); if (!dry(x, z)) { x = me.x + 0.8; z = me.z; } if (!dry(x, z)) { x = me.x; z = me.z; }
    this.floor = groundAt(x, z, Math.max(at.y, G.terrain.h(x, z)) + 0.5).y; this.p.copy(from); const T = 0.75; this.v.set((x - from.x) / T, (this.floor - from.y + 0.5 * 14 * T * T) / T, (z - from.z) / T); this.t = 0; this.down = false; const m = this.model(e); m.visible = true; m.rotation.set(0, 0, 0);
  }
  update(dt: number) {
    if (this.e < 0) return; const m = this.m[this.e], p = this.p, v = this.v; this.t += dt;
    if (!this.down) { v.y -= 14 * dt; p.addScaledVector(v, dt); m.rotation.set(this.t * 9, this.t * 7, 0); if (p.y < this.floor && v.y < 0) { p.y = this.floor; if (v.y < -3) { v.set(v.x * 0.25, -v.y * 0.36, v.z * 0.25); emit('dropped', p); } else { this.down = true; this.t = 0; const c = G.r.camera.position; m.rotation.set(LEAN[this.e], Math.atan2(c.x - p.x, c.z - p.z), 0, 'YXZ'); } } }
    m.position.copy(p); if (this.down && this.t % 1.6 < dt) { G.fx.add({ x: p.x + (G.fx.rand() - 0.5) * 0.3, y: p.y + 0.35 + G.fx.rand() * 0.25, z: p.z + (G.fx.rand() - 0.5) * 0.3, size: 0.34, life: 0.7, kind: 5, hex: '#fff3c4', a: 0.95, wind: 0, drag: 0, spin: 1.2 }); if (this.t % 8 < dt * 1.5) emit('glint', p); }
  }
}
