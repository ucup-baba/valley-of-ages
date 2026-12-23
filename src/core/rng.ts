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

export function hash3(x: number, y: number, z = 0, s = 0): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647) + Math.imul(s, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const q = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Smooth value noise in -1..1. */
export function noise2(x: number, y: number, s = 0): number {
  const ix = Math.floor(x), iy = Math.floor(y), u = q(x - ix), v = q(y - iy);
  const a = hash3(ix, iy, 0, s), b = hash3(ix + 1, iy, 0, s), c = hash3(ix, iy + 1, 0, s), d = hash3(ix + 1, iy + 1, 0, s);
  return (a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v) * 2 - 1;
}
export function noise3(x: number, y: number, z: number, s = 0): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), u = q(x - ix), v = q(y - iy), w = q(z - iz);
  const L = (a: number, b: number, t: number) => a + (b - a) * t;
  const f = (k: number) => L(L(hash3(ix, iy, k, s), hash3(ix + 1, iy, k, s), u), L(hash3(ix, iy + 1, k, s), hash3(ix + 1, iy + 1, k, s), u), v);
  return L(f(iz), f(iz + 1), w) * 2 - 1;
}
export function fbm2(x: number, y: number, oct = 4, s = 0): number {
  let a = 0.5, r = 0, n = 0;
  for (let i = 0; i < oct; i++) { r += a * noise2(x, y, s + i * 17); n += a; a *= 0.5; const t = x; x = x * 1.62 + y * 1.18 + 3.1; y = y * 1.62 - t * 1.18 + 7.7; }
  return r / n;
}
