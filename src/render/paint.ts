import * as THREE from 'three';
import { hash3 } from '../core/rng';
import { clamp } from '../core/math';

/**
 * The single 256² tileable "paint" texture that everything samples.
 * r soft Perlin-style clouds, g Worley cells, b brush strokes (Perlin stretched along u, broken by Worley), a paper grain.
 */
export function paintTexture(): THREE.DataTexture {
  const S = 256, out = new Uint8Array(S * S * 4), q = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const grad = (ix: number, iy: number, px: number, py: number, dx: number, dy: number, s: number) => {
    const a = hash3(((ix % px) + px) % px, ((iy % py) + py) % py, 0, s) * Math.PI * 2;
    return Math.cos(a) * dx + Math.sin(a) * dy;
  };
  const perlin = (x: number, y: number, px: number, py: number, s: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = q(fx), v = q(fy);
    const a = grad(ix, iy, px, py, fx, fy, s), b = grad(ix + 1, iy, px, py, fx - 1, fy, s), c = grad(ix, iy + 1, px, py, fx, fy - 1, s), d = grad(ix + 1, iy + 1, px, py, fx - 1, fy - 1, s);
    return (a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v) * 1.4;
  };
  const fbm = (u: number, v: number, px: number, py: number, oct: number, s: number) => {
    let r = 0, a = 0.5;
    for (let i = 0; i < oct; i++) { r += a * perlin(u * px, v * py, px, py, s + i); px *= 2; py *= 2; a *= 0.5; }
    return r;
  };
  const worley = (u: number, v: number, p: number, s: number) => {
    const x = u * p, y = v * p, ix = Math.floor(x), iy = Math.floor(y); let m = 9;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const cx = ((ix + i) % p + p) % p, cy = ((iy + j) % p + p) % p;
      m = Math.min(m, Math.hypot(ix + i + hash3(cx, cy, 1, s) - x, iy + j + hash3(cx, cy, 2, s) - y));
    }
    return m;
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
