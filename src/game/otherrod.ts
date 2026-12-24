import type * as THREE from 'three';
import { drip, Gear } from '../actors/gear';
import { emit, G } from '../core/g';
import { clamp, lerp } from '../core/math';
import { page, Tape } from '../net/tape';
import { U } from '../render/uniforms';
import { CATCHES } from '../text/fishing';
import type { Friend } from './friend';

type V3 = THREE.Vector3;
/** What a frame about a rod says, in this order; from `on` onwards there is nothing in between. */
const SAYS = { t: 1, out: 1, load: 1, sway: 1, crank: 1, sag: 1, hum: 1, s: 1, pitch: 1, roll: 1, tail: 1, beat: 1, amp: 1, yaw: 1, pull: 3, float: 3, up: 3, end: 3, p: 3, on: 1, bob: 1, line: 1, lies: 1, seen: 1, c: 1 };
const I = {} as Record<keyof typeof SAYS, number>; let size = 0; for (const k in SAYS) { I[k as keyof typeof SAYS] = size; size += SAYS[k as keyof typeof SAYS]; } const mine = page(7, size);
const NUMS = ['out', 'load', 'sway', 'crank', 'sag', 'hum', 's', 'pitch', 'roll', 'tail', 'beat', 'amp', 'yaw'] as const, VECS = ['pull', 'float', 'up', 'end', 'p'] as const, BITS = ['bob', 'line', 'lies', 'seen'] as const;

/** What the friend is fishing with, and what has taken it. */
export class OtherRod {
  private gear: Gear | null = null; private tape = new Tape(size, { turns: [I.yaw], hard: I.on, at: I.p, far: 3, same: [I.c, I.seen, I.on] }); private rest = 0; private ring = 0; private ticks = 0; private turned = 0; private hush = 0;
  hears(v: DataView) { this.tape.put(v); }
  clear() { this.tape.clear(); this.gear?.hide(); }
  /** One frame about the rod in one's own hands; and, for a moment afterwards, that there is none. */
  tell(): Uint8Array | null {
    const A = G.angler, f = mine.f, k = A.gear.k; if (!A.on) { if (--this.rest < 0) return null; f.fill(0); return mine.stamp(); } this.rest = 10;
    for (const n of NUMS) f[I[n]] = k[n]; for (const n of VECS) { f[I[n]] = k[n].x; f[I[n] + 1] = k[n].y; f[I[n] + 2] = k[n].z; } for (const n of BITS) f[I[n]] = +k[n]; f[I.on] = 1; f[I.c] = k.c ? CATCHES.indexOf(k.c) : -1; return mine.stamp();
  }
  /** After the friend has been stood up: the rod starts from the umbrella in those hands. */
  update(dt: number, o: Friend) {
    const f = this.tape.read(); if (!f || f[I.on] < 0.5 || this.tape.age > 1.5 || !o.here || o.state !== 'fish') { this.gear?.hide(); return; }
    const g = (this.gear ??= new Gear(o.umb)), k = g.k; g.clip(o.umb); for (const n of NUMS) k[n] = f[I[n]]; for (const n of VECS) (k[n] as V3).set(f[I[n]], f[I[n] + 1], f[I[n] + 2]); for (const n of BITS) k[n] = f[I[n]] > 0.5; k.pull.normalize(); k.up.normalize(); g.pick(CATCHES[f[I.c]] ?? null); g.root(o.umb.group); const tip = g.rod(); g.rest(); this.water(dt, o, k, tip);
  }
  /** The rings, the drops, and the small brass noises. */
  private water(dt: number, o: Friend, k: Gear['k'], tip: V3) {
    const w = U.uWater.value, n = Math.floor(k.crank / 0.9), pulls = k.hum > 0; this.ring -= dt; this.hush -= dt;
    if (pulls && G.iceY == null && this.ring < 0) { this.ring = 0.2; const a = clamp((tip.y - w) / Math.max(0.01, tip.y - k.p.y)); G.r.water.ripple(lerp(tip.x, k.p.x, a), lerp(tip.z, k.p.z, a), 0.42); }
    if (k.seen && k.line && !k.bob && !pulls && k.p.y > w + 0.15 && this.ring < 0) { this.ring = 0.022; drip(k.p); }
    if (pulls && this.hush < 0) { if (n > this.ticks) { this.hush = 0.09; emit('echo', 'reeling', [clamp(k.hum)], o); } else if (k.crank < this.turned - 0.004 && Math.random() < 0.2) { this.hush = 0.12; emit('echo', 'lineout', [], o); } } this.ticks = n; this.turned = k.crank;
  }
}
