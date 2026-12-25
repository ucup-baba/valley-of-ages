import * as THREE from 'three';
import { G } from '../core/g';
import { clamp, easeOutBack, smooth, TAU } from '../core/math';
import { rng } from '../core/rng';
import { model } from '../world/eraworld';

/** One of them: a ring with the hours on it, and two hands in a hurry. */
interface Hole { g: THREE.Group; hands: THREE.Object3D[]; t: number; T: number; R: number; y: number; rise: number; dir: number; on: boolean; spark: number }
/** Holes in the time. A clock face with nothing behind it opens in the air, lets somebody through, and shuts again. */
export class Holes {
  private list: Hole[] = []; private r = rng(515);
  private make(): Hole {
    const gold = (g: any, k = 1) => g.set('glow', k > 0.9 ? '#ffd56a' : '#fff0b8', 0, { emit: k }), g = model((g) => {
      gold(g); g.torus(1, 0.05, 40, 6); gold(g, 0.8); g.torus(0.8, 0.022, 36, 5); for (let i = 0; i < 12; i++) g.at(0, 0, 0, () => g.at(0, 0, 0.9, () => g.box(i % 3 ? 0.035 : 0.075, 0.03, i % 3 ? 0.1 : 0.17, { mid: true, b: 0 })), (i / 12) * TAU);
    }, this.r, 'none', false), hands = [[0.72, 0.06], [0.5, 0.09]].map(([l, w]) => { const m = model((q) => { gold(q); q.at(0, 0, l / 2, () => q.box(w, 0.03, l, { mid: true, b: 0 })); q.at(0, 0, l * 0.72, () => q.box(w * 2, 0.03, w * 2, { mid: true, b: 0 }), Math.PI / 4); }, this.r, 'none', false); g.add(m); return m; });
    g.visible = false; G.r.scene.add(g); const h: Hole = { g, hands, t: 0, T: 1, R: 1, y: 0, rise: 0, dir: 1, on: false, spark: 0 }; this.list.push(h); return h;
  }
  /** Opens one at a height `y`, `R` wide, for `T` seconds; one that is to take somebody along goes up by `rise` the while. */
  open(x: number, y: number, z: number, R: number, T = 0.85, rise = 0) { const h = this.list.find((q) => !q.on) ?? (this.list.length < 14 ? this.make() : this.list[0]); Object.assign(h, { t: 0, T, R, y, rise, dir: rise ? -1 : 1, on: true, spark: 0 }); h.g.position.set(x, y, z); h.g.rotation.y = this.r() * TAU; h.g.scale.setScalar(0.001); h.g.visible = true; G.fx.add({ x, y, z, size: R * 0.4, grow: R * 3.4, life: 0.3, kind: 7, hex: '#ffe9a8', a: 0.9, wind: 0, drag: 0 }); }
  update(dt: number) {
    for (const h of this.list) {
      if (!h.on) continue; h.t += dt; const q = h.t / h.T; if (q >= 1) { h.on = false; h.g.visible = false; continue; } const s = h.R * (q < 0.24 ? easeOutBack(clamp(q / 0.24)) : 1 - smooth(0.74, 1, q)); h.g.scale.setScalar(Math.max(0.001, s)); h.g.position.y = h.y + h.rise * smooth(0.1, 0.8, q);
      h.hands[0].rotation.y = h.dir * h.t * 21; h.hands[1].rotation.y = h.dir * h.t * 7 + 1; h.g.rotation.y += h.dir * dt * 0.9; if ((h.spark -= dt) < 0) { h.spark = 0.03; const a = this.r() * TAU, p = h.g.position; G.fx.add({ x: p.x + Math.sin(a) * s, y: p.y, z: p.z + Math.cos(a) * s, vx: Math.sin(a) * 0.5, vz: Math.cos(a) * 0.5, vy: h.rise ? 0.9 : -0.6, g: h.rise ? 0 : 3, size: 0.14 + 0.12 * this.r(), life: 0.5, kind: this.r() < 0.4 ? 5 : 2, hex: '#ffdf86', a: 1, wind: 0, drag: 0.6, spin: 3 }); }
    }
  }
  clear() { for (const h of this.list) { h.on = false; h.g.visible = false; } }
}
