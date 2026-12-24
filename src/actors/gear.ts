import * as THREE from 'three';
import { G } from '../core/g';
import { clamp } from '../core/math';
import { Swarm } from '../render/swim';
import { U } from '../render/uniforms';
import type { Catch } from '../text/fishing';
import { bodyOf } from './seafolk';
import { makeFloat, Reel, THINGS, Twine, Whip } from './tackle';

type V3 = THREE.Vector3; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), DIR = V(), ONE: readonly number[] = [1, 1, 1], /** The end of an umbrella, seen from its handle. */ END = V(0, 1.07, 0);
/** How it all stands, in numbers: enough to draw it from, and few enough to tell somebody else. */
export interface Rigging {
  /** How far the rod is out, how hard and which way it is pulled, and whether it trembles. */ out: number; load: number; pull: V3; sway: number; /** How often the handle has gone round. */ crank: number;
  bob: boolean; float: V3; up: V3; /** The line: to where, how slack, how loud, and whether it lies on the water. */ line: boolean; end: V3; sag: number; hum: number; lies: boolean;
  /** Who is on the end of it. */ c: Catch | null; seen: boolean; s: number; p: V3; pitch: number; yaw: number; roll: number; tail: number; beat: number; amp: number;
}
export const slack = (): Rigging => ({ out: 0, load: 0, pull: V(0, -1, 0), sway: 0, crank: 0, bob: false, float: V(), up: V(0, 1, 0), line: false, end: V(), sag: 0, hum: 0, lies: false, c: null, seen: false, s: 1, p: V(), pitch: 0, yaw: 0, roll: 0, tail: 0, beat: 0, amp: 1 });

/** An umbrella with a rod in it, a line, a float, and whatever was hungry. Does as the numbers say, whoever wrote them. */
export class Gear {
  readonly k = slack(); readonly reel = new Reel(); private whip = new Whip(); private twine = new Twine(); private bob = makeFloat(); private things: Record<string, THREE.Group> = {}; private swarms: Record<string, Swarm> = {}; private shown: Swarm | null = null; private thing: THREE.Group | null = null; private c: Catch | null = null; private tint = ONE; private spun = 0; private lit = false; private base = V(); private held: unknown = null;
  constructor(umb: { group: THREE.Group }) { for (const o of [this.whip.group, this.twine.group, this.bob]) { G.r.show(o, { shadow: 'dynamic', reflect: true }); o.visible = false; G.r.scene.add(o); } this.reel.group.visible = false; G.r.show(this.reel.group, { shadow: 'dynamic', reflect: true }); this.clip(umb); }
  /** The reel goes with whichever umbrella it is. */
  clip(umb: { group: THREE.Group }) { if (umb === this.held) return; this.held = umb; umb.group.add(this.reel.group); }
  /** Who it is going to be. The shape is cut out now, while there is time. */
  pick(c: Catch | null) {
    if (c === this.c) return; this.c = c; if (this.shown) this.shown.group.visible = false; if (this.thing) this.thing.visible = false; this.shown = this.thing = null; if (!c) return;
    if (c.body === 'thing') { this.thing = this.things[c.id] ??= (() => { const o = THINGS[c.id](); o.scale.setScalar(1.35); G.r.show(o, { shadow: 'dynamic', reflect: true }); G.r.scene.add(o); return o; })(); this.thing.visible = false; return; }
    this.shown = this.swarms[c.body] ??= (() => { const o = new Swarm(bodyOf(c.body), 1, { value: 1 }); G.r.scene.add(o.group); return o; })(); this.shown.group.visible = false; const t = c.tint ? new THREE.Color(c.tint) : null; this.tint = t ? [t.r, t.g, t.b] : ONE;
  }
  /** The end of the umbrella, where the rod comes out. */
  root(u: THREE.Object3D) { DIR.set(0, 1, 0).applyQuaternion(u.quaternion); return this.base.copy(END).multiplyScalar(u.scale.x).applyQuaternion(u.quaternion).add(u.position); }
  /** The rod, first of all: everything else hangs from the end of it, which is what comes back. */
  rod(): V3 { const { k, whip } = this; this.lit = true; this.reel.group.visible = k.out > 0.12; this.reel.turn(k.crank - this.spun); this.spun = k.crank; whip.out = k.out; whip.update(this.base, DIR, k.pull, k.load, k.sway); return whip.tip; }
  /** And then everything else. */
  rest() {
    const { k, bob, twine, thing, shown } = this; bob.visible = k.bob; bob.position.copy(k.float); bob.scale.setScalar(this.size); bob.quaternion.setFromUnitVectors(DIR.set(0, 1, 0), k.up); twine.group.visible = k.line; if (k.line) twine.update(this.whip.tip, k.end, k.sag, k.hum, k.lies ? G.iceY != null ? G.iceY + 0.01 : U.uWater.value + 0.008 : -99);
    if (thing) { thing.visible = k.seen; thing.position.copy(k.p); thing.rotation.set(k.pitch, k.yaw, k.roll); } if (shown) { shown.begin(); if (k.seen) shown.add(false, k.p.x, k.p.y, k.p.z, k.s, k.yaw, k.pitch, k.roll, k.tail, k.beat, k.amp, this.tint); shown.end(); }
  }
  /** A float is drawn a little larger the further off it is, or nobody would ever see it go under. */
  get size() { return clamp(G.r.camera.position.distanceTo(this.k.float) * 0.16, 0.9, 1.7); }
  hide() { if (!this.lit) return; this.lit = false; for (const o of [this.whip.group, this.twine.group, this.bob, this.reel.group]) o.visible = false; this.pick(null); }
}
/** Somebody has come out of the water in a hurry. */
export function drip(p: V3) {
  const F = G.fx, r = Math.random; F.add({ x: p.x + (r() - 0.5) * 0.3, y: p.y - 0.05, z: p.z + (r() - 0.5) * 0.3, vx: (r() - 0.5) * 0.9, vy: 0.4 * r(), vz: (r() - 0.5) * 0.9, g: 9.6, size: 0.014 + 0.022 * r(), life: 0.75, kind: r() < 0.4 ? 12 : 3, hex: '#dff6ff', a: 0.9, wind: 0 }); if (r() < 0.35) F.add({ x: p.x + (r() - 0.5) * 0.5, y: p.y + (r() - 0.5) * 0.4, z: p.z + (r() - 0.5) * 0.5, kind: 5, size: 0.07 + 0.08 * r(), life: 0.32, hex: '#fff2b0', a: 1 });
}
