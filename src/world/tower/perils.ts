import * as THREE from 'three';
import { G } from '../../core/g';
import { clamp, smooth, TAU } from '../../core/math';
import { rng } from '../../core/rng';
import { gilded } from '../../render/echo';
import { model } from '../eraworld';
import type { Geo } from '../geo';
import { around, bar, BRASS, chain, DARK, globe, GOLD, OAK, RED, slab, V, WALNUT } from './kit';
import { bell, pendulum } from './parts';

type V3 = THREE.Vector3; const r = rng(2020);
/** A pendulum that comes through the room instead of keeping to the outside. It hangs from a beam, which comes down for the occasion. */
export class Swing {
  readonly L = 13.4; group = new THREE.Group(); private plane = new THREE.Group(); private arm = new THREE.Group(); /** The middle of the bob, in the world. */ bob = V();
  constructor(x: number, z: number, yaw: number) {
    const beam = model((g) => { g.set('wood', WALNUT).box(28.6, 0.95, 1.15, { mid: true, b: 0.1 }); g.set('brass', DARK); for (const s of [-1, 1]) for (const l of [3.4, 8.6, 13.4]) g.at(s * l, 0, 0, () => g.box(0.42, 1.15, 1.35, { mid: true, b: 0.05 })); g.set('brass', BRASS).at(0, -0.8, 0, () => g.cyl(1.5, 1.3, 1.5, 22, 0.1)); g.set('brass', GOLD).at(0, -0.86, 0, () => g.torus(1.36, 0.12, 26, 6)); for (const s of [-1, 1]) { g.set('wood', OAK); g.along(V(s * 1.2, -0.3, 0), V(s * 6.0, 0.3, 0), (l) => g.cyl(0.16, 0.16, l, 7)); } }, r, 'dynamic', false);
    this.group.position.set(x, 0, z); beam.rotation.y = yaw + 0.5; this.arm.add(model((g) => g.at(0, 0, 0, () => pendulum(g, 13.4 / 0.62, true, false), 0, 0, 0, 0.62), r, 'dynamic', false)); this.arm.position.y = -0.9; this.plane.add(this.arm); this.group.add(beam, this.plane); this.group.visible = false; G.r.scene.add(this.group);
  }
  /** Height of the floor, how far it has come down (0..1), which way it swings, and where in its swing it is. */
  set(y: number, down: number, a: number, th: number) { const g = this.group; g.visible = down > 0.001; g.position.y = y + 2.12 + this.L + 0.9 + 17 * (1 - smooth(0, 1, down)); this.plane.rotation.y = a; this.arm.rotation.z = th; this.bob.set(g.position.x + Math.cos(a) * Math.sin(th) * this.L, g.position.y - 0.9 - Math.cos(th) * this.L, g.position.z - Math.sin(a) * Math.sin(th) * this.L); }
}
/** The big hand, got up off the floor and gone for a walk. */
export class Sweeper {
  group = new THREE.Group(); private rolls: THREE.Object3D[] = [];
  constructor(x: number, z: number, /** The same one, a little later. */ late = false) {
    const NAVY = '#2b3f63', make = (fn: (g: Geo) => void, shadow: 'dynamic' | 'none') => (late ? gilded(fn, r) : model(fn, r, shadow, false)), m = make((g) => {
      g.set('brass', DARK); slab(g, 2.86, 3.34, 0.06, 0.4, 40); g.set('brass', GOLD).at(0, 0.4, 0, () => g.torus(3.1, 0.07, 40, 5)); g.set('iron', NAVY).at(0, 0.24, 5.3, () => g.box(0.5, 0.36, 4.3, { mid: true, b: 0.07 })); g.set('brass', GOLD); for (const s of [-1, 1]) g.at(s * 0.21, 0.43, 5.3, () => g.box(0.07, 0.05, 4.2, { mid: true, b: 0 }));
      g.set('iron', NAVY).at(0, 0.24, 8.25, () => g.torus(0.72, 0.2, 26, 8)); g.set('brass', GOLD).at(0, 0.42, 8.25, () => g.torus(0.72, 0.06, 26, 5)); g.set('ceramic', RED).at(0, 0.2, 8.25, () => g.cyl(0.46, 0.46, 0.14, 20, 0.04)); g.set('brass', BRASS).at(0, 0.34, 8.25, () => g.ball(0.2, 0.1, 0.2, 12));
      g.set('iron', NAVY).at(0, 0.06, 8.86, () => g.at(0, 0, 0, () => g.extrude([[-0.26, 0], [-0.64, 0.95], [0, 3.55], [0.64, 0.95], [0.26, 0]], 0.36, 0.05), 0, Math.PI / 2)); g.set('ceramic', RED).at(0, 0.26, 9.2, () => g.at(0, 0, 0, () => g.extrude([[-0.14, 0], [-0.32, 0.62], [0, 2.4], [0.32, 0.62], [0.14, 0]], 0.36, 0.03), 0, Math.PI / 2));
    }, 'dynamic'); this.group.add(m); for (const l of [4.6, 6.6, 10.2]) { const o = make((g) => { g.at(0, 0, 0, () => g.at(0, -0.36, 0, () => g.cyl(0.2, 0.2, 0.72, 14, 0.03)), 0, 0, Math.PI / 2); g.set('brass', BRASS); for (const s of [-1, 1]) g.at(s * 0.37, 0, 0, () => around(g, 6, 0.12, () => g.ball(0.035, 0.035, 0.035, 5))); g.set('brass', DARK); }, 'none'); o.position.set(0, 0.2, l); this.group.add(o); this.rolls.push(o); }
    this.group.position.set(x, 0, z); this.group.visible = false; G.r.scene.add(this.group);
  }
  /** Height of the floor, how far it has risen out of it, and where it points. */
  set(y: number, up: number, a: number) { const g = this.group, was = g.rotation.y; g.visible = up > 0.001; g.position.y = y + 0.02 - 0.72 * (1 - smooth(0, 1, up)); g.rotation.y = a; for (const o of this.rolls) o.rotation.x += ((a - was) * o.position.z) / 0.2 / 6; }
}
/** Six lamps round the edge, which can be put out, and lit again. */
export class Lamps {
  group = new THREE.Group(); lit: boolean[] = [true, true, true, true, true, true]; at: { x: number; y: number; z: number; k: number }[] = []; private on: THREE.Object3D[] = []; private off: THREE.Object3D[] = []; private glow: number[] = [1, 1, 1, 1, 1, 1];
  constructor(x: number, z: number, yaw: number) {
    for (let i = 0; i < 6; i++) { const a = yaw + ((i + 0.5) / 6) * TAU, o = new THREE.Group(), lamp = (light: string, emit: number) => model((g) => { globe(g, 2.35, 0.34, light, { emit, metal: DARK, seg: 14 }); g.set('brass', DARK).cyl(0.34, 0.2, 0.14, 12, 0.03); g.set('brass', GOLD).at(0, 1.2, 0, () => g.torus(0.13, 0.04, 12, 5)); g.at(0, 2.98, 0, () => g.torus(0.09, 0.024, 10, 5), 0, Math.PI / 2); }, r, 'dynamic', false), A = lamp('#ffd98a', 1), B = lamp('#39406a', 0); o.position.set(x + Math.sin(a) * 12.78, 0, z + Math.cos(a) * 12.78); o.add(A, B); this.group.add(o); this.on.push(A); this.off.push(B); this.at.push({ x: o.position.x, y: 0, z: o.position.z, k: 0 }); } this.group.visible = false; G.r.scene.add(this.group); void chain; void bar;
  }
  get n() { return this.lit.filter(Boolean).length; }
  /** Whichever of them is nearest to a place, among those that are lit, or not. */
  nearest(p: { x: number; z: number }, lit: boolean) { let b = -1, s = 1e9; this.at.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.z - p.z); if (this.lit[i] === lit && d < s) { s = d; b = i; } }); return b; }
  head(i: number, o: V3) { const q = this.at[i]; return o.set(q.x, q.y, q.z); }
  /** Height of the floor, how far they have come up out of it. */
  set(y: number, up: number, dt: number) { this.group.visible = up > 0.001; this.group.position.y = y - 3.3 * (1 - smooth(0, 1, up)); this.lit.forEach((l, i) => { this.glow[i] = clamp(this.glow[i] + (l ? dt * 5 : -dt * 4)); this.on[i].visible = this.glow[i] > 0.5; this.off[i].visible = !this.on[i].visible; this.at[i].y = this.group.position.y + 2.35; this.at[i].k = 1.15 * this.glow[i] * up; }); }
}
/** One of the bells, down from the top to practise. It hangs in the middle of the room, over the lid of the shaft. */
export class Belfry {
  group = new THREE.Group(); private body = new THREE.Group(); /** The mouth of it, in the world. */ mouth = V();
  constructor(x: number, z: number, yaw: number) {
    const hang = model((g) => { g.set('iron', '#4a4650'); g.at(0, 15.2, 0, () => chain(g, 14.4, 0.9)); g.set('brass', DARK).at(0, 0.36, 0, () => g.torus(0.3, 0.09, 14, 6), 0, Math.PI / 2); g.set('wood', WALNUT).at(0, 0.02, 0, () => g.box(2.5, 0.34, 0.42, { mid: true, b: 0.05 })); g.set('brass', GOLD); for (const s of [-1, 1]) g.at(s * 1.24, 0.02, 0, () => g.ball(0.16, 0.16, 0.16, 9)); }, r, 'dynamic', false), m = model((g) => bell(g, true, 1.45), r, 'dynamic', false);
    this.body.add(m); this.group.add(hang, this.body); this.group.rotation.y = yaw; this.group.position.set(x, 0, z); this.group.visible = false; G.r.scene.add(this.group);
  }
  /** Height of the floor, how far it has come down, and how far it is leaning. */
  set(y: number, down: number, lean: number) { const g = this.group; g.visible = down > 0.001; g.position.y = y + 6.4 + 19 * (1 - smooth(0, 1, down)); this.body.rotation.x = lean; this.mouth.set(g.position.x, g.position.y - 2.3, g.position.z); }
}
