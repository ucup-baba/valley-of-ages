import type * as THREE from 'three';
import type { Moth } from '../actors/moth';
import { G } from '../core/g';
import { tx } from '../core/i18n';
import { clamp, damp, lerp } from '../core/math';
import type { FlyDef, Winged } from './flight';
import type { Giant } from './giants';

type V3 = THREE.Vector3;
/** What it is like up there: slow, wide, and very well lit. */
export const MOON: FlyDef = { id: 'empress', era: 4, label: tx('Ride the Lantern Empress', 'Naiki Permaisuri Lentera'), voice: 'empress', s: 1.5, walk: 3.2, cruise: 12, fast: 22, climb: 7.4, turn: [1.55, 0.9], clear: 4.2, ceil: 74, r: 1.5, reach: 4.6, cam: 2.55, eye: 1.2, h: 0.12, legs: [0.50, -0.34, 0.16, 0.66], grip: [0.16, -0.12, 0.44], hop: [1.05, 1.3], back: [0.52, 0.5], lean: 0.42, room: 3.4, gust: { dur: 1.9, at: 0.75, R: 11, rest: 1.2 } };

/** The Empress as the rules of flying see her: four wings, one back, and an evening to deliver. */
export class Moonback implements Winged {
  goal = { open: 0, tuck: 0, eff: 0, flare: 0, crouch: 0, pitch: 0, roll: 0, jaw: 0, /** Wings up, for the blessing. */ show: 0, np: 0, nc: 0, hp: 0, ny: 0 }; cur = { open: 0 }; look: V3 | null = null; rate = 5; onBeat = () => {}; onStep = () => {}; ground: (x: number, z: number) => number = () => 0;
  constructor(private g: Giant, private q: Moth) {}
  get root() { return this.q.root; } get saddle() { return this.q.saddle; } get cols() { return this.g.cols; } get tips() { return this.q.tips; } set phase(v: number) { this.q.phase = v; }
  settle() { this.cur.open = 0; Object.assign(this.goal, { open: 0, tuck: 0, eff: 0, flare: 0, crouch: 0, pitch: 0, roll: 0, show: 0 }); this.look = null; }
  update(dt: number, pos: V3, yaw: number, vx: number, vz: number, aloft: boolean) {
    const { q, goal: o } = this, m = q.goal, v = Math.hypot(vx, vz), t = G.time; this.cur.open = damp(this.cur.open, aloft ? 1 : 0, 4, dt); q.look = this.look; q.rate = aloft ? 6 : o.crouch > 0.5 ? 7 : 4;
    if (aloft) { const e = o.eff, w = o.tuck, f = o.flare; Object.assign(m, { alt: 1.75 + 0.25 * f, pitch: o.pitch + 0.10 + 0.95 * f, roll: o.roll, twist: 0, beat: lerp(0.62, 1.75, e) + 0.3 * f, amp: lerp(0.13, 0.62, e) * (1 - 0.9 * w), dih: lerp(0.18, 0.05, w) + 0.10 * f, sweep: 0.72 * w, wrap: 0, bend: 0, curl: 0.04, nod: 0, turn: 0, tilt: 0, lid: 0.18 * w, ear: 0.2 - 0.9 * w, land: 0, x: 0, z: 0 }); }
    // she does not walk. She has never seen the need
    else if (v > 0.25) Object.assign(m, { alt: 2.05, pitch: 0.16, roll: 0, twist: 0, beat: 1.5, amp: 0.46, dih: 0.24, sweep: 0, curl: 0.12, land: 0, lid: 0, ear: 0.3, tilt: 0, nod: 0 });
    else Object.assign(m, { alt: lerp(1.28, 0.92, o.crouch), pitch: 0.04 - 0.10 * o.crouch, roll: 0, twist: 0, beat: 0.2, amp: 0.11, dih: lerp(G.flight?.riding || G.both?.steed.holds(this.g) ? 0.62 : 1.02, 0.30, o.crouch), sweep: 0, wrap: 0, bend: 0, curl: 0.05, nod: 0.12 * o.crouch, turn: 0, land: 1, lid: 0, ear: 0.3, tilt: 0.08 * Math.sin(t * 0.9), x: 0, z: 0 });
    if (o.show > 0.01) { const k = clamp(o.show); m.dih = lerp(m.dih, 0.95, k); m.amp *= 1 - 0.8 * k; m.sweep *= 1 - k; m.pitch = lerp(m.pitch, m.pitch + 0.35, k); m.bend = -0.08 * k; m.ear = lerp(m.ear, 1, k); m.lid = 0; q.rate = 9; }
    q.update(dt, pos, vx, vz, yaw); this.g.feel();
  }
}
