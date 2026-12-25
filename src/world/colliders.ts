import { G } from '../core/g';
import { clamp, lerp } from '../core/math';

/** Simple solids. `c` cylinder, `b` turned box, `r` ramp (box with a sloping top), `d` dome; and `o`, a hoop, which is a wall for whoever is inside it. */
export interface Col {
  t: 'c' | 'b' | 'r' | 'd' | 'o'; x: number; z: number; y0: number; y1: number; r?: number; hx?: number; hz?: number; c?: number; s?: number; ya?: number; yb?: number;
  /** Platform only: you can land on it, but it never blocks from the side or from below. */ thin?: boolean;
  noStand?: boolean; noCam?: boolean; tag?: string; bounce?: number; surf?: string; vx?: number; vz?: number;
}
export interface GroundHit { y: number; col: Col | null }
const CELL = 8;

const inside = (c: Col, x: number, z: number, pad: number) => {
  const dx = x - c.x, dz = z - c.z;
  if (c.t === 'c' || c.t === 'd') return dx * dx + dz * dz <= (c.r + pad) ** 2; if (c.t === 'o') return false;
  return Math.abs(dx * c.c - dz * c.s) <= c.hx + pad && Math.abs(dx * c.s + dz * c.c) <= c.hz + pad;
};
export function topAt(c: Col, x: number, z: number): number {
  if (c.t === 'r') { const lz = (x - c.x) * c.s + (z - c.z) * c.c; return lerp(c.ya, c.yb, clamp((lz / c.hz) * 0.5 + 0.5)); }
  if (c.t === 'd') { const d = Math.hypot(x - c.x, z - c.z) / c.r; return c.y0 + (c.y1 - c.y0) * Math.sqrt(Math.max(0, 1 - d * d)); }
  return c.y1;
}

export class Colliders {
  groups = new Map<string, Col[]>([['', []]]);
  private grid = new Map<number, Col[]>();
  add(c: Col, variant = '') { (this.groups.get(variant) ?? this.groups.set(variant, []).get(variant)).push(c); return c; }
  /** Rebuilds the lookup from the variants that currently exist in the world. */
  build(active: (variant: string) => boolean) {
    this.grid.clear();
    for (const [k, list] of this.groups) if (!k || active(k)) for (const c of list) {
      const R = c.r ?? Math.hypot(c.hx, c.hz);
      for (let i = Math.floor((c.x - R) / CELL); i <= Math.floor((c.x + R) / CELL); i++) for (let j = Math.floor((c.z - R) / CELL); j <= Math.floor((c.z + R) / CELL); j++) {
        const key = i * 4096 + j; (this.grid.get(key) ?? this.grid.set(key, []).get(key)).push(c);
      }
    }
  }
  private out: Col[] = [];
  near(x: number, z: number, r: number): Col[] {
    const out = this.out; out.length = 0;
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++)
      for (const c of this.grid.get(i * 4096 + j) ?? []) if (!out.includes(c)) out.push(c);
    return out;
  }
}
const all = (x: number, z: number, r: number): Col[] => {
  const a = (G.cols as Colliders)?.near(x, z, r) ?? [];
  for (const d of G.dynCols ?? []) { const dx = d.x - x, dz = d.z - z, q = r + (d.r ?? Math.hypot(d.hx, d.hz)); if (dx * dx + dz * dz < q * q) a.push(d); }
  return a;
};

/** Highest surface at or below `feet + step`. */
export function groundAt(x: number, z: number, feet: number, step = 0.45, pad = 0.12): GroundHit {
  let y = G.terrain.h(x, z), col: Col | null = null;
  if (G.iceY != null && G.iceY > y) y = G.iceY;
  for (const c of all(x, z, 1)) if (!c.noStand && inside(c, x, z, pad)) { const t = topAt(c, x, z); if (t <= feet + step && t > y) { y = t; col = c; } }
  return { y, col };
}
/** Pushes an upright cylinder out of everything it overlaps. Returns the collider touched last, if any. */
export function pushOut(p: { x: number; z: number }, r: number, y0: number, y1: number, step = 0.45, skip?: Col[]): Col | null {
  let hit: Col | null = null;
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const c of all(p.x, p.z, r + 0.5)) {
      if (c.thin || skip?.includes(c) || c.y0 >= y1) continue;
      const dx = p.x - c.x, dz = p.z - c.z;
      if (c.t === 'o') { const d = Math.hypot(dx, dz), m = c.r - r; if (c.y1 > y0 && d > m && d < c.r + 3) { p.x = c.x + (dx / d) * m; p.z = c.z + (dz / d) * m; hit = c; moved = true; } continue; }
      if (c.t === 'c' || c.t === 'd') {
        let R = c.r;
        if (c.t === 'd') { const k = clamp((y0 + step - c.y0) / (c.y1 - c.y0)); if (k >= 1) continue; R = c.r * Math.sqrt(1 - k * k); } else if (c.y1 <= y0 + step) continue;
        const d = Math.hypot(dx, dz), m = R + r;
        if (d < m) { if (d < 1e-4) p.x += m; else { p.x = c.x + (dx / d) * m; p.z = c.z + (dz / d) * m; } hit = c; moved = true; }
      } else {
        const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c, qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz);
        const top = c.t === 'r' ? topAt(c, c.x + qx * c.c + qz * c.s, c.z - qx * c.s + qz * c.c) : c.y1;
        if (top <= y0 + step) continue;
        let ex = lx - qx, ez = lz - qz; const d = Math.hypot(ex, ez);
        if (d >= r) continue;
        let nx = lx, nz = lz;
        if (d > 1e-4) { nx = qx + (ex / d) * r; nz = qz + (ez / d) * r; }
        else { // centre is inside: leave by the nearest face
          const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz);
          if (px < pz) nx = Math.sign(lx || 1) * (c.hx + r); else nz = Math.sign(lz || 1) * (c.hz + r);
        }
        p.x = c.x + nx * c.c + nz * c.s; p.z = c.z - nx * c.s + nz * c.c; hit = c; moved = true;
      }
    }
    if (!moved) break;
  }
  return hit;
}
/** Lowest ceiling above `y`, for heads. */
export function ceilingAt(x: number, z: number, y: number): number {
  let m = Infinity;
  for (const c of all(x, z, 1)) if (!c.thin && c.y0 > y && c.y0 < m && inside(c, x, z, 0.05)) m = c.y0;
  return m;
}
/** Is this point inside something the camera should not enter? */
export function blocked(x: number, y: number, z: number, pad = 0.2, /** Does not mind anything thinner than this standing in between. */ slim = 0): boolean {
  if (y < G.terrain.h(x, z) + pad) return true;
  for (const c of all(x, z, 1)) if (!c.thin && !c.noCam && !(c.t === 'c' && c.r! < slim) && y > c.y0 - pad && inside(c, x, z, pad) && y < topAt(c, x, z) + pad) return true;
  return false;
}
