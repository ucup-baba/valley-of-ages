import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
/** A number 0..1 out of a number, always the same one. */
export const hash1 = (x: number) => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3;
export const easeOutBack = (t: number) => { t = clamp(t) - 1; return 1 + 2.4 * t * t * t + 1.4 * t * t; };
/** Frame-rate independent approach of `a` towards `b`. */
export const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
export const wrapPi = (a: number) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const dampAngle = (a: number, b: number, k: number, dt: number) => a + wrapPi(b - a) * (1 - Math.exp(-k * dt));
export const turnTo = (a: number, b: number, max: number) => a + clamp(wrapPi(b - a), -max, max);
export const deg = (d: number) => (d * Math.PI) / 180;
export const dist2 = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);

/** Damped spring on a scalar: `f` is the frequency in Hz, `z` the damping ratio. */
export class Spring {
  v = 0;
  constructor(public x = 0, public f = 2, public z = 0.6) {}
  step(target: number, dt: number) {
    const w = TAU * this.f;
    if (!(dt > 0)) return this.x; let n = Math.max(1, Math.ceil(dt * w * 0.7)); const h = dt / n;
    while (n--) { this.v += (w * w * (target - this.x) - 2 * this.z * w * this.v) * h; this.x += this.v * h; }
    return this.x;
  }
  kick(v: number) { this.v += v; }
  set(x: number) { this.x = x; this.v = 0; return this; }
}

export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const dampV = (a: THREE.Vector3, b: THREE.Vector3, k: number, dt: number) => a.lerp(b, 1 - Math.exp(-k * dt));

/** Distance from (px,pz) to the segment a-b, plus how far along it the nearest point is. */
export function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): [number, number] {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const t = l ? clamp(((px - ax) * dx + (pz - az) * dz) / l) : 0;
  return [Math.hypot(px - ax - dx * t, pz - az - dz * t), t];
}

const hexCache = new Map<string, THREE.Color>();
/** sRGB hex string to a linear THREE.Color (cached, do not mutate). */
export function col(hex: string): THREE.Color {
  let c = hexCache.get(hex);
  if (!c) hexCache.set(hex, (c = new THREE.Color(hex)));
  return c;
}
export const mixHex = (a: string, b: string, t: number) => '#' + col(a).clone().lerp(col(b), t).getHexString();
