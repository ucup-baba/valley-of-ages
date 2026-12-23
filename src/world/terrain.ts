import * as THREE from 'three';
import { clamp, deg, lerp, segDist, smooth, wrapPi } from '../core/math';
import { fbm2, noise2 } from '../core/rng';
import { AT, LAKE_R, PATHS, type XZ } from './layout';

export const N = 193, CELL = 1.25, HALF = 120;
const FIELD = 384; // resolution of the path field and the ground masks

/** Path centrelines, sampled every couple of metres. */
export const pathLines: XZ[][] = PATHS.map((p) => {
  const c = new THREE.CatmullRomCurve3(p.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  return c.getSpacedPoints(Math.ceil(c.getLength() / 2)).map((v) => [v.x, v.z] as XZ);
});
const field = new Float32Array(FIELD * FIELD);
{
  field.fill(99);
  const cell = (2 * HALF) / FIELD, reach = 6;
  for (const line of pathLines) for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i];
    const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach + HALF) / cell)), x1 = Math.min(FIELD - 1, Math.ceil((Math.max(ax, bx) + reach + HALF) / cell));
    const z0 = Math.max(0, Math.floor((Math.min(az, bz) - reach + HALF) / cell)), z1 = Math.min(FIELD - 1, Math.ceil((Math.max(az, bz) + reach + HALF) / cell));
    for (let j = z0; j <= z1; j++) for (let k = x0; k <= x1; k++) {
      const d = segDist((k + 0.5) * cell - HALF, (j + 0.5) * cell - HALF, ax, az, bx, bz)[0], o = j * FIELD + k;
      if (d < field[o]) field[o] = d;
    }
  }
}
/** Metres to the middle of the nearest path (99 when far from all of them). */
export function pathDist(x: number, z: number): number {
  const u = clamp(((x + HALF) / (2 * HALF)) * FIELD - 0.5, 0, FIELD - 1.001), v = clamp(((z + HALF) / (2 * HALF)) * FIELD - 0.5, 0, FIELD - 1.001);
  const i = u | 0, j = v | 0, fu = u - i, fv = v - j, o = j * FIELD + i;
  return lerp(lerp(field[o], field[o + 1], fu), lerp(field[o + FIELD], field[o + FIELD + 1], fu), fv);
}

/** How open the valley is towards the sea in this direction, 0..1. */
export const seaGap = (az: number) => 1 - smooth(deg(21), deg(40), Math.abs(wrapPi(az - deg(203))));

export function rawHeight(x: number, z: number): number {
  const r = Math.hypot(x, z), az = Math.atan2(x, -z), gap = seaGap(az);
  let h = 3.1 + 1.2 * fbm2(x / 38, z / 38, 3, 11) + 0.3 * noise2(x / 9, z / 9, 12);
  const hill = (p: XZ, R: number, H: number) => { h += H * (1 - smooth(0.12, 1, Math.hypot(x - p[0], z - p[1]) / R)); };
  hill(AT.stone, 15, 3.0); hill(AT.highrock, 34, 11.5); hill(AT.mill, 30, 8); hill(AT.pinnacle, 20, 1.6);
  hill([52, -78], 26, 5); hill([-82, 26], 22, 4); hill([-88, -50], 26, 6);
  // The ring of hills. Steep enough that nobody walks out; open only where the sea is.
  const rj = r + 8 * noise2(Math.sin(az) * 2.2 + 5, Math.cos(az) * 2.2, 21);
  const rim = smooth(86, 130, rj);
  h += rim * Math.sqrt(rim) * (31 + 15 * fbm2(x / 44, z / 44, 3, 31)) * (1 - gap);
  if (r > 126) h += (1 - gap) * (r - 126) * (0.13 + 0.12 * fbm2(x / 90, z / 90, 2, 41));
  h = lerp(h, -7, gap * smooth(66, 106, r));
  // The lake, the island in it, and a sandbar that only low water uncovers.
  const lx = x - AT.lake[0], lz = z - AT.lake[1], la = Math.atan2(lz, lx);
  const d = Math.hypot(lx, lz) / (LAKE_R + 4 * noise2(Math.cos(la) * 1.7, Math.sin(la) * 1.7, 51));
  h = lerp(h, -5.6 + 0.7 * noise2(x / 11, z / 11, 52), 1 - smooth(0.56, 1.1, d));
  if (d < 1.3) {
    const [sd] = segDist(x, z, AT.jetty[0] + 2, AT.jetty[1] + 1, AT.island[0], AT.island[1]);
    h = Math.max(h, -1.5 - (sd / 3) ** 2 * 0.8 + 0.12 * noise2(x / 3, z / 3, 53));
    const di = Math.hypot(x - AT.island[0], z - AT.island[1]) + 1.1 * noise2(x / 6, z / 6, 54);
    h = Math.max(h, lerp(2.3, -6, smooth(3.6, 14, di)));
    h = Math.max(h, lerp(2.3, -1.5, smooth(3.2, 15, di)) - (sd / 2.5) ** 2 * 0.9); // where the sandbar comes ashore: a slope that can be walked
  }
  const flat = (p: XZ, a: number, b: number, y: number) => { h = lerp(y, h, smooth(a, b, Math.hypot(x - p[0], z - p[1]))); };
  flat(AT.machine, 5, 13, 3.0); flat(AT.house, 17, 29, 4.6); flat(AT.plot, 4, 10, 3.6); flat(AT.stone, 3.4, 8, 6.4);
  flat(AT.mill, 5.5, 12, 11.4); flat(AT.balloon, 5, 11, 4.4); flat(AT.highrock, 4, 9, 15.2); flat(AT.dig, 2, 5, 5.0); flat(AT.pen, 5, 10, 3.9);
  { // a step beside the Stone, where 1899 cuts its section
    const dx = x - 21.8, dz = z + 23.6, lx = Math.abs(dx * 0.506 - dz * 0.862), lz = dx * 0.862 + dz * 0.506, side = 1 - smooth(3.4, 6.2, lx);
    if (lz <= -1.5 && lz > -4.5) h = lerp(h, 6.28, side * smooth(-4.5, -2.6, lz)); else if (lz > -1.5 && lz < 5) h = lerp(h, 4.9, side * (1 - smooth(3, 5, lz)));
  }
  const p = pathDist(x, z);
  if (p < 2.4) h -= 0.13 * (1 - smooth(0.6, 2.2, p));
  return h;
}

export class Terrain {
  heights = new Float32Array(N * N);
  normals = new Float32Array(N * N * 3);
  heightTex: THREE.DataTexture;
  constructor() {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this.heights[j * N + i] = rawHeight(i * CELL - HALF, j * CELL - HALF);
    const v = new THREE.Vector3(), H = (i: number, j: number) => (i < 0 || j < 0 || i >= N || j >= N ? rawHeight(i * CELL - HALF, j * CELL - HALF) : this.heights[j * N + i]);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) v.set(H(i - 1, j) - H(i + 1, j), 2 * CELL, H(i, j - 1) - H(i, j + 1)).normalize().toArray(this.normals, (j * N + i) * 3);
    // Height and normal for the GPU: grass, water depth and footprints read it.
    const half = new Uint16Array(N * N * 4), f = THREE.DataUtils.toHalfFloat;
    for (let k = 0; k < N * N; k++) { half[k * 4] = f(this.heights[k]); half[k * 4 + 1] = f(this.normals[k * 3]); half[k * 4 + 2] = f(this.normals[k * 3 + 2]); half[k * 4 + 3] = f(1); }
    this.heightTex = new THREE.DataTexture(half, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
    this.heightTex.minFilter = this.heightTex.magFilter = THREE.LinearFilter;
    this.heightTex.needsUpdate = true;
  }
  /** Ground height, on exactly the triangles that are drawn. */
  h(x: number, z: number): number {
    const u = (x + HALF) / CELL, v = (z + HALF) / CELL;
    if (u < 0 || v < 0 || u >= N - 1 || v >= N - 1) return rawHeight(x, z);
    const i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * N + i, H = this.heights;
    const h00 = H[o], h10 = H[o + 1], h01 = H[o + N], h11 = H[o + N + 1];
    return a + b < 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
  }
  normal(x: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    const e = 0.5;
    return out.set(this.h(x - e, z) - this.h(x + e, z), 2 * e, this.h(x, z - e) - this.h(x, z + e)).normalize();
  }
  /** Fine mesh in 6x6 tiles for culling, plus one coarse sheet out to 420 m. */
  build(mat: THREE.Material): THREE.Group {
    const g = new THREE.Group(), T = 32;
    for (let tz = 0; tz < 6; tz++) for (let tx = 0; tx < 6; tx++) {
      const n = T + 1, pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), idx = new Uint16Array(T * T * 6);
      let k = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) {
        const gi = tx * T + i, gj = tz * T + j, o = gj * N + gi;
        pos[k] = gi * CELL - HALF; pos[k + 1] = this.heights[o]; pos[k + 2] = gj * CELL - HALF;
        nor.set(this.normals.subarray(o * 3, o * 3 + 3), k);
      }
      k = 0;
      for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const a = j * n + i; idx.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], k); k += 6; }
      g.add(this.mesh(pos, nor, idx, mat));
    }
    const M = 57, S = 15, R = 420, pos = new Float32Array(M * M * 3), nor = new Float32Array(M * M * 3), idx: number[] = [], v = new THREE.Vector3();
    for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k += 3) {
      const x = i * S - R, z = j * S - R, m = Math.max(Math.abs(x), Math.abs(z));
      pos[k] = x; pos[k + 2] = z; pos[k + 1] = rawHeight(x, z) - 3 * (1 - smooth(112, 150, m));
      v.set(rawHeight(x - 6, z) - rawHeight(x + 6, z), 12, rawHeight(x, z - 6) - rawHeight(x, z + 6)).normalize().toArray(nor, k);
    }
    for (let j = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) {
      const x = i * S - R, z = j * S - R;
      if (x >= -105 && x + S <= 105 && z >= -105 && z + S <= 105) continue; // overlaps the fine mesh by one cell, underneath
      const a = j * M + i; idx.push(a, a + M, a + 1, a + 1, a + M, a + M + 1);
    }
    const outer = this.mesh(pos, nor, new Uint16Array(idx), mat);
    outer.frustumCulled = false; g.add(outer);
    return g;
  }
  private mesh(pos: Float32Array, nor: Float32Array, idx: Uint16Array, mat: THREE.Material) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat);
    m.matrixAutoUpdate = false;
    return m;
  }
}

/**
 * What the ground is made of, one texture per age.
 * r path, g grass, b special surface (paving, drift, mud), a soft shade under trees and beside walls.
 */
export class Mask {
  data = new Uint8Array(FIELD * FIELD * 4);
  tex: THREE.DataTexture;
  constructor(pathWidth: number) {
    const s = (2 * HALF) / FIELD;
    for (let j = 0, k = 0; j < FIELD; j++) for (let i = 0; i < FIELD; i++, k += 4) {
      const d = field[j * FIELD + i];
      const p = pathWidth > 0 ? 1 - smooth(pathWidth * 0.45, pathWidth, d) : 0;
      this.data[k] = p * 255;
      this.data[k + 1] = 255 * clamp(1 - p * 1.6) * clamp(0.86 + 0.3 * noise2((i * s) / 7, (j * s) / 7, 71));
      this.data[k + 2] = 0; this.data[k + 3] = 0;
    }
    this.tex = new THREE.DataTexture(this.data, FIELD, FIELD, THREE.RGBAFormat);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
  }
  private each(x: number, z: number, r: number, fn: (k: number, x: number, z: number) => void) {
    const s = (2 * HALF) / FIELD, to = (v: number) => (v + HALF) / s;
    for (let j = Math.max(0, Math.floor(to(z - r))); j <= Math.min(FIELD - 1, Math.ceil(to(z + r))); j++)
      for (let i = Math.max(0, Math.floor(to(x - r))); i <= Math.min(FIELD - 1, Math.ceil(to(x + r))); i++)
        fn((j * FIELD + i) * 4, (i + 0.5) * s - HALF, (j + 0.5) * s - HALF);
  }
  /** Soft-edged disc: raises a channel towards `v`; grass (channel 1) is multiplied down instead. */
  disc(x: number, z: number, r: number, ch: number, v = 1, soft = 0.5) {
    this.each(x, z, r, (k, px, pz) => {
      const t = 1 - smooth(r * (1 - soft), r, Math.hypot(px - x, pz - z));
      if (ch === 1) this.data[k + 1] *= 1 - t * v; else this.data[k + ch] = Math.max(this.data[k + ch], 255 * v * t);
    });
    return this;
  }
  /** Soft rectangle: hx/hz half sizes, turned by yaw. */
  rect(x: number, z: number, hx: number, hz: number, yaw: number, ch: number, v = 1, edge = 0.8) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    this.each(x, z, Math.hypot(hx, hz) + edge, (k, px, pz) => {
      const dx = px - x, dz = pz - z, lx = Math.abs(dx * c - dz * s) - hx, lz = Math.abs(dx * s + dz * c) - hz;
      const t = 1 - smooth(-0.1, edge, Math.hypot(Math.max(lx, 0), Math.max(lz, 0)));
      if (ch === 1) this.data[k + 1] *= 1 - t * v; else this.data[k + ch] = Math.max(this.data[k + ch], 255 * v * t);
    });
    return this;
  }
  grassAt(x: number, z: number) {
    const s = (2 * HALF) / FIELD, i = clamp(Math.floor((x + HALF) / s), 0, FIELD - 1), j = clamp(Math.floor((z + HALF) / s), 0, FIELD - 1);
    return this.data[(j * FIELD + i) * 4 + 1] / 255;
  }
  done() { this.tex.needsUpdate = true; return this; }
}
