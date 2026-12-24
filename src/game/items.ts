import * as THREE from 'three';
import { G } from '../core/g';
import { lerp } from '../core/math';
import { rng } from '../core/rng';
import { TILE } from '../render/atlas';
import { drawn } from '../world/eraworld';
import type { Geo } from '../world/geo';
import * as P from '../world/props';

const { V } = P, r = rng(5150);
export type Item = 'torch' | 'carrot' | 'fern' | 'lantern' | 'tin' | 'stick' | 'seed';
/** A biscuit tin with a coach and horses on the lid, more or less. */
export const biscuitTin = (g: Geo, open = false) => { g.set('iron', '#b5342c', 0.02).at(0, 0, 0, () => g.box(0.3, 0.13, 0.21, { b: 0.02 })); g.set('iron', '#dcae4d'); for (const y of [0.012, 0.118]) g.at(0, y, 0, () => g.box(0.306, 0.01, 0.216, { b: 0.003 })); g.set('iron', '#f3ead2').at(0, 0.066, 0.107, () => g.box(0.18, 0.07, 0.003, { mid: true, b: 0.001 })); if (!open) { g.set('iron', '#a22d27').at(0, 0.13, 0, () => g.box(0.314, 0.03, 0.224, { b: 0.008 })); g.set('iron', '#f3ead2').at(0, 0.161, 0, () => g.box(0.2, 0.003, 0.13, { b: 0.001 })); } };
/** Something round, about the size of a fist, that has been waiting a long time to be planted. */
export const seedNut = (g: Geo, s = 1) => { g.set('wood', '#8f5a32').surf(16, 10, (u, w) => { const a = u * Math.PI * 2, q = w * Math.PI, k = 1 + 0.045 * Math.sin(a * 6) * Math.sin(q); return V(Math.cos(a) * Math.sin(q) * 0.085 * k * s, (-Math.cos(q) * 0.1 + 0.022 * Math.max(0, w - 0.8) * 5) * s, Math.sin(a) * Math.sin(q) * 0.085 * k * s); }, { close: true, us: 1, vs: 1 }); g.set('wood', '#d9b06a').at(0, -0.09 * s, 0, () => g.dome(0.05 * s, -0.02 * s, 10, 3)); };
const MAKE: Record<Item, (g: Geo) => void> = {
  torch: (g) => { g.set('bark', '#7a5f48').tube([V(0, -0.28, 0), V(0.008, 0.1, 0), V(0, 0.42, 0)], (t) => lerp(0.017, 0.024, t), 7, { rows: 8 }); g.set('fur', '#5b4334').at(0, 0.46, 0, () => g.ball(0.055, 0.085, 0.055, 12)); g.set('leather', '#8c705a').at(0, 0.39, 0, () => g.torus(0.032, 0.01, 12, 5)); },
  carrot: (g) => { g.set('plain', '#e8853a').tube([V(0, 0.05, 0), V(0.006, -0.06, 0), V(0, -0.2, 0.012)], (t) => lerp(0.03, 0.005, t), 9, { rows: 9 }); for (let i = 0; i < 6; i++) g.set('plain', '#7fae4f').tube([V(0, 0.04, 0), V(Math.cos(i) * 0.03, 0.16, Math.sin(i) * 0.03), V(Math.cos(i * 1.05) * 0.085, 0.26 + (i % 3) * 0.03, Math.sin(i * 1.05) * 0.085)], (t) => lerp(0.007, 0.003, t), 4, { rows: 5 }); g.mat('plant', { sway: 0.1 }).color('#8fbf5a', 0.1).at(0, 0.1, 0, () => g.tuft(TILE.fern, 0.24, 0.26, 3, true)); },
  fern: (g) => { g.set('bark', '#7d8f4a').rod(V(0, -0.2, 0), V(0, 0.12, 0), 0.02, 0.03, 6); g.mat('plant', { sway: 0.25 }); for (let i = 0; i < 5; i++) g.color(i % 2 ? '#c9d65e' : '#9fca5e', 0.08).at(0, 0.0, 0, () => g.tuft(TILE.fern, 0.95, 1.05, 2, true), i * 1.3, 0.25, 0); },
  lantern: (g) => g.at(0, -0.52, 0, () => P.lantern(g, 0.9, 1)), tin: (g) => g.at(0, -0.02, 0.06, () => biscuitTin(g)), seed: (g) => seedNut(g),
  stick: (g) => { g.set('bark', '#8a6d52').tube([V(-0.02, 0, -0.2), V(0.01, 0.01, 0.05), V(0, 0, 0.28)], (t) => lerp(0.018, 0.012, t), 6, { rows: 6 }); },
};
const made = new Map<Item, THREE.Group>();
export function itemModel(k: Item): THREE.Group { let m = made.get(k); if (!m) { m = drawn(MAKE[k], r); made.set(k, m); } return m; }
/** What Merryn has in the left hand. Everything else is in the bag, which is larger than it looks. */
export class InHand {
  private own: Map<Item, THREE.Group> | null; /** Somebody else's things are copies: two people can hold a lantern each. */ constructor(copy = false) { this.own = copy ? new Map() : null; }
  /** A copy has to be told about shadows all over again. */
  private of(k: Item) { if (!this.own) return itemModel(k); let m = this.own.get(k); if (!m) { m = itemModel(k).clone(); G.r.show(m, { shadow: 'dynamic', reflect: true }); this.own.set(k, m); } return m; }
  kind: Item | null = null; obj: THREE.Group | null = null; tip = V();
  set(k: Item | null) { if (k === this.kind) return; this.obj?.removeFromParent(); this.kind = k; this.obj = k ? this.of(k) : null; if (this.obj) G.r.scene.add(this.obj); }
  /** Follows the hand; keeps itself upright, more or less. */
  place(hand: THREE.Object3D, root: THREE.Object3D, yaw: number, show: boolean, lean = 0) { const o = this.obj; if (!o) return; o.visible = show; if (!show) return; o.position.copy(hand.position).applyMatrix4(root.matrixWorld); o.rotation.set(this.kind === 'torch' ? 0.22 + lean : this.kind === 'carrot' ? 0.5 : this.kind === 'fern' ? 0.35 : 0, yaw, 0, 'YXZ'); this.tip.set(0, 0.5, 0).applyQuaternion(o.quaternion).add(o.position); }
}
