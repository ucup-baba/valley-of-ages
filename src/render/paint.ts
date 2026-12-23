import * as THREE from 'three';
import { hash3 } from '../core/rng';
import { clamp } from '../core/math';

/**
 * The single 256² tileable "paint" texture that everything samples.
 * r soft Perlin-style clouds, g Worley cells, b brush strokes (Perlin stretched along u, broken by Worley), a paper grain.
 */
export function paintTexture(): THREE.DataTexture {
  const S = 256, out = new Uint8Array(S * S * 4), q = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  // every layer has its own seed, so its lattice of directions can be worked out once and kept under that number
  const dirs: Float64Array[] = [], pins: Float64Array[] = [];
  const lattice = (px: number, py: number, s: number) => { const l = (dirs[s] = new Float64Array(px * py * 2)); for (let y = 0, k = 0; y < py; y++) for (let x = 0; x < px; x++) { const a = hash3(x, y, 0, s) * Math.PI * 2; l[k++] = Math.cos(a); l[k++] = Math.sin(a); } return l; };
  const perlin = (x: number, y: number, px: number, py: number, s: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = q(fx), v = q(fy), l = dirs[s] ?? lattice(px, py, s);
    const x0 = ((ix % px) + px) % px, x1 = (x0 + 1) % px, y0 = (((iy % py) + py) % py) * px, y1 = ((((iy + 1) % py) + py) % py) * px, A = (y0 + x0) * 2, B = (y0 + x1) * 2, C = (y1 + x0) * 2, D = (y1 + x1) * 2;
    const a = l[A] * fx + l[A + 1] * fy, b = l[B] * (fx - 1) + l[B + 1] * fy, c = l[C] * fx + l[C + 1] * (fy - 1), d = l[D] * (fx - 1) + l[D + 1] * (fy - 1);
    return (a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v) * 1.4;
  };
  const fbm = (u: number, v: number, px: number, py: number, oct: number, s: number) => {
    let r = 0, a = 0.5;
    for (let i = 0; i < oct; i++) { r += a * perlin(u * px, v * py, px, py, s + i); px *= 2; py *= 2; a *= 0.5; }
    return r;
  };
  const worley = (u: number, v: number, p: number, s: number) => {
    const x = u * p, y = v * p, ix = Math.floor(x), iy = Math.floor(y); let m = 81, l = pins[s];
    if (!l) { l = pins[s] = new Float64Array(p * p * 2); for (let cy = 0, k = 0; cy < p; cy++) for (let cx = 0; cx < p; cx++) { l[k++] = hash3(cx, cy, 1, s); l[k++] = hash3(cx, cy, 2, s); } }
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const k = (((iy + j + p) % p) * p + ((ix + i + p) % p)) * 2, dx = ix + i + l[k] - x, dy = iy + j + l[k + 1] - y, d = dx * dx + dy * dy; if (d < m) m = d;
    }
    return Math.sqrt(m);
  };
  for (let y = 0, k = 0; y < S; y++) for (let x = 0; x < S; x++, k += 4) {
    const u = x / S, v = y / S;
    const w = worley(u, v, 9, 5), w2 = worley(u, v, 22, 6);
    out[k] = 255 * clamp(0.5 + fbm(u, v, 4, 4, 5, 1) * 1.05);
    out[k + 1] = 255 * clamp(1.05 - w * 1.05);
    const bend = fbm(u, v, 3, 3, 3, 40) * 0.05;
    const str = fbm(u, v + bend, 3, 26, 3, 60) * 1.25 + (0.42 - w2) * 0.35;
    out[k + 2] = 255 * clamp(0.5 + str);
    out[k + 3] = 255 * clamp(0.5 + fbm(u, v, 48, 48, 3, 80) * 0.9 + (hash3(x, y, 3, 9) - 0.5) * 0.22);
  }
  const t = new THREE.DataTexture(out, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
