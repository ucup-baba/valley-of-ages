import { G } from '../core/g';
import { clamp, smooth } from '../core/math';
import { topAt, type Col, type Colliders } from './colliders';

const C = 2, HALF = 124, N = (2 * HALF) / C + 1;
/** The room a pair of wings wants on either side, and how gently the way over something begins. */
const WIDE = 3.4, SLOPE = 9;
/**
 * How high one has to be to clear whatever stands below: trees, roofs, rocks. One number every two metres, worked out once
 * for an age, so that something with wings can look where it is going without asking every tree.
 */
export class Roof {
  private m = new Float32Array(N * N); private tall: { x: number; z: number; r: number; top: number }[] = [];
  constructor(e: number) {
    const W = G.eras[e], m = this.m, h = (x: number, z: number) => G.terrain.h(x, z), water = W.water; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) m[j * N + i] = Math.max(h(i * C - HALF, j * C - HALF), water);
    const raise = (x: number, z: number, R: number, dist: (px: number, pz: number) => number, top: (px: number, pz: number) => number) => {
      const a = R + WIDE + SLOPE; for (let j = Math.max(0, Math.floor((z - a + HALF) / C)); j <= Math.min(N - 1, Math.ceil((z + a + HALF) / C)); j++) for (let i = Math.max(0, Math.floor((x - a + HALF) / C)); i <= Math.min(N - 1, Math.ceil((x + a + HALF) / C)); i++) { const px = i * C - HALF, pz = j * C - HALF, d = dist(px, pz); if (d > WIDE + SLOPE) continue; const g = Math.max(h(px, pz), water), t = top(px, pz); if (t > g) m[j * N + i] = Math.max(m[j * N + i], g + (t - g) * smooth(WIDE + SLOPE, WIDE, d)); }
    };
    for (const [x, z, r, top] of W.crowns as [number, number, number, number][]) { this.tall.push({ x, z, r, top }); raise(x, z, r, (px, pz) => Math.max(0, Math.hypot(px - x, pz - z) - r), () => top); }
    for (const l of (W.cols as Colliders).groups.values()) for (const c of l) { const R = c.r ?? Math.hypot(c.hx!, c.hz!), g = h(c.x, c.z); if (c.y1 - g < 1.3 || c.y0 - g > 30) continue; this.tall.push({ x: c.x, z: c.z, r: R, top: c.y1 }); raise(c.x, c.z, R, (px, pz) => this.out(c, px, pz), (px, pz) => topAt(c, px, pz)); }
  }
  private out(c: Col, x: number, z: number) { const dx = x - c.x, dz = z - c.z; if (c.r != null) return Math.max(0, Math.hypot(dx, dz) - c.r); return Math.hypot(Math.max(0, Math.abs(dx * c.c! - dz * c.s!) - c.hx!), Math.max(0, Math.abs(dx * c.s! + dz * c.c!) - c.hz!)); }
  at(x: number, z: number) { const u = clamp((x + HALF) / C, 0, N - 1.001), v = clamp((z + HALF) / C, 0, N - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, m = this.m, k = j * N + i; return (m[k] * (1 - f) + m[k + 1] * f) * (1 - g) + (m[k + N] * (1 - f) + m[k + N + 1] * f) * g; }
  /** Nothing within `r` that is taller than `y`. */
  clear(x: number, z: number, r: number, y: number) { for (const t of this.tall) if (t.top > y + 0.5 && (t.x - x) ** 2 + (t.z - z) ** 2 < (t.r + r) ** 2) return false; return true; }
}
const made = new Map<number, Roof>();
export const roofOf = (e: number) => { let r = made.get(e); if (!r) made.set(e, (r = new Roof(e))); return r; };
