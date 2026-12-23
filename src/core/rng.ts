/** Seeded randomness and noise. Nothing in the world may use Math.random, so the valley is always the same valley. */
export interface Rng { (): number; range(a: number, b: number): number; int(a: number, b: number): number; pick<T>(a: T[]): T; sign(): number; chance(p: number): boolean; gauss(): number }

export function rng(seed: number): Rng {
  let a = (seed * 2654435761) >>> 0;
  const f = (() => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as Rng;
  f.range = (x, y) => x + (y - x) * f();
  f.int = (x, y) => Math.floor(f.range(x, y + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  f.chance = (p) => f() < p;
  f.gauss = () => (f() + f() + f() + f() - 2) * 0.866;
  return f;
}

const KX = 374761393, KY = 668265263, KZ = 2147483647, KS = 1274126177;
/** Stirs an integer into 0..1. */
const stir = (h: number): number => { h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function hash3(x: number, y: number, z = 0, s = 0): number { return stir((Math.imul(x, KX) + Math.imul(y, KY) + Math.imul(z, KZ) + Math.imul(s, KS)) | 0); }
const q = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Smooth value noise in -1..1. */
export function noise2(x: number, y: number, s = 0): number {
  const ix = Math.floor(x), iy = Math.floor(y), u = q(x - ix), v = q(y - iy);
  // neighbours differ by one constant, so each corner of the cell costs an addition instead of four products
  const h = (Math.imul(ix, KX) + Math.imul(iy, KY) + Math.imul(s, KS)) | 0, a = stir(h), b = stir((h + KX) | 0), c = stir((h + KY) | 0), d = stir((h + KX + KY) | 0);
  return (a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v) * 2 - 1;
}
export function noise3(x: number, y: number, z: number, s = 0): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), u = q(x - ix), v = q(y - iy), w = q(z - iz);
  const h = (Math.imul(ix, KX) + Math.imul(iy, KY) + Math.imul(iz, KZ) + Math.imul(s, KS)) | 0, g = (h + KZ) | 0;
  const a0 = stir(h), b0 = stir((h + KX) | 0), c0 = stir((h + KY) | 0), d0 = stir((h + KX + KY) | 0), a1 = stir(g), b1 = stir((g + KX) | 0), c1 = stir((g + KY) | 0), d1 = stir((g + KX + KY) | 0);
  const p0 = a0 + (b0 - a0) * u, q0 = c0 + (d0 - c0) * u, p1 = a1 + (b1 - a1) * u, q1 = c1 + (d1 - c1) * u, n0 = p0 + (q0 - p0) * v, n1 = p1 + (q1 - p1) * v;
  return (n0 + (n1 - n0) * w) * 2 - 1;
}
export function fbm2(x: number, y: number, oct = 4, s = 0): number {
  let a = 0.5, r = 0, n = 0;
  for (let i = 0; i < oct; i++) { r += a * noise2(x, y, s + i * 17); n += a; a *= 0.5; const t = x; x = x * 1.62 + y * 1.18 + 3.1; y = y * 1.62 - t * 1.18 + 7.7; }
  return r / n;
}
