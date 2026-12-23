import * as THREE from 'three';
import { G } from '../core/g';
import { clamp, lerp, mixHex, TAU } from '../core/math';
import { rng, type Rng } from '../core/rng';
import { TILE } from '../render/atlas';
import { toonMaterial } from '../render/materials';
import { Geo } from './geo';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type Crown = 'round' | 'oval' | 'pine' | 'umbrella' | 'palm' | 'fern' | 'willow' | 'bare' | 'column' | 'snag';
export interface Species { crown: Crown; h: number; r: number; trunk: number; bark: string; tile: number; a: string; b: string; tile2?: number; snow?: boolean; lean?: number; size?: number; dens?: number; mat?: 'bark' | 'stone' | 'bone'; glow?: number; /** Not a tree at all: something that knows how to make itself. */ make?: (g: Geo, r: Rng, lod: number) => void; /** How many shapes it comes in; how near it is drawn in full; how near it is drawn at all. */ kinds?: number; full?: number; seen?: number }

export const SPECIES: Record<string, Species> = {
  oak: { crown: 'round', h: 9.5, r: 4.2, trunk: 0.42, bark: '#7d6750', tile: TILE.leaves, a: '#4f8a48', b: '#a9c765' }, birch: { crown: 'oval', h: 9, r: 2.2, trunk: 0.17, bark: '#e3ddd0', tile: TILE.birch, a: '#6fa34e', b: '#c3d576', lean: 0.12 },
  willow: { crown: 'willow', h: 7.5, r: 3.6, trunk: 0.38, bark: '#84725a', tile: TILE.willow, a: '#7ea653', b: '#bccf7c' }, apple: { crown: 'round', h: 4.8, r: 2.3, trunk: 0.2, bark: '#80695a', tile: TILE.blossom, a: '#f5e6e0', b: '#fffaf4', tile2: TILE.leaves, lean: 0.2 },
  pine: { crown: 'pine', h: 11, r: 2.5, trunk: 0.24, bark: '#7a5c4a', tile: TILE.needles, a: '#416f63', b: '#7fa07a' }, snowpine: { crown: 'pine', h: 10, r: 2.5, trunk: 0.24, bark: '#6f5a50', tile: TILE.snowbough, a: '#7f9f98', b: '#e6eef2', snow: true }, bare: { crown: 'bare', h: 7, r: 2.5, trunk: 0.2, bark: '#8d8078', tile: TILE.birch, a: '#a08a68', b: '#c3a878', snow: true, lean: 0.2 },
  bigfern: { crown: 'fern', h: 0.42, r: 2.1, trunk: 0.16, bark: '#6d523c', tile: TILE.palm, a: '#4f8a50', b: '#a3c460', lean: 0 },
  treefern: { crown: 'fern', h: 5.4, r: 3, trunk: 0.2, bark: '#6d523c', tile: TILE.palm, a: '#5c9157', b: '#a8c56a', lean: 0.25 }, araucaria: { crown: 'umbrella', h: 17, r: 4.6, trunk: 0.42, bark: '#80654f', tile: TILE.needles, a: '#4c8059', b: '#94b56c' }, ginkgo: { crown: 'oval', h: 10, r: 3, trunk: 0.32, bark: '#8b7862', tile: TILE.ginkgo, a: '#8caa4e', b: '#d9d077' }, palm: { crown: 'palm', h: 8.5, r: 3, trunk: 0.2, bark: '#8f7657', tile: TILE.palm, a: '#69984f', b: '#b7c96c', lean: 0.4 },
  plane: { crown: 'round', h: 7.5, r: 2.8, trunk: 0.24, bark: '#a39c8c', tile: TILE.leaves, a: '#4f9560', b: '#a5cf80' }, poplar: { crown: 'column', h: 11, r: 1.4, trunk: 0.2, bark: '#978c7a', tile: TILE.bush, a: '#5a9a66', b: '#a6cf86' }, cherry: { crown: 'round', h: 6, r: 2.9, trunk: 0.25, bark: '#7c625c', tile: TILE.blossom, a: '#f6dfe2', b: '#fff6f2', tile2: TILE.leaves, lean: 0.25 },
  gold: { crown: 'round', h: 11, r: 4.8, trunk: 0.5, bark: '#7e6a5f', tile: TILE.leaves, a: '#8f9650', b: '#e0c06a' }, rosewood: { crown: 'willow', h: 9, r: 4, trunk: 0.44, bark: '#7d655d', tile: TILE.vine, a: '#a79a5c', b: '#eccf96', lean: 0.2 }, blossom: { crown: 'oval', h: 8, r: 3, trunk: 0.3, bark: '#836b66', tile: TILE.blossom, a: '#f2cfc6', b: '#ffeedd', tile2: TILE.birch, lean: 0.2 },
  snag: { crown: 'snag', h: 4.5, r: 1.6, trunk: 0.3, bark: '#8a6f70', tile: TILE.coral, a: '#fff', b: '#fff', mat: 'stone', lean: 0.3 },
};

/** Grows one tree at the origin. `lod` 1 is the version seen from far away. */
export function growTree(g: Geo, s: Species, r: Rng, lod = 0) {
  if (s.make) { g.r = r; s.make(g, r, lod); g.emit = 0; g.swayAmt = 0; return { x: 0, z: 0 }; }
  g.r = r; g.snow = s.snow ? 1 : 0; const lean = (s.lean ?? 0.08) * s.h * 0.5, la = r() * TAU, top = V(Math.cos(la) * lean, s.h * (s.h < 1 ? 1 : s.crown === 'umbrella' ? 0.94 : s.crown === 'pine' ? 0.97 : 0.72), Math.sin(la) * lean), mid = top.clone().multiplyScalar(0.5).add(V((r() - 0.5) * s.trunk * 2.5, 0, (r() - 0.5) * s.trunk * 2.5));
  const seg = lod ? 5 : 9; g.set(s.mat ?? 'bark', s.bark); g.aoK = 1;
  g.tube([V(0, -0.5, 0), V(0, 0.25, 0), mid, top], (t) => s.trunk * (t < 0.12 ? lerp(1.9, 1.15, t / 0.12) : lerp(1.1, s.crown === 'fern' || s.crown === 'palm' ? 0.75 : 0.28, (t - 0.12) / 0.88)), seg, { rows: lod ? 4 : 9, cap: false });
  const size = s.size ?? 1, tint = (k: number) => g.color(mixHex(s.a, s.b, clamp(k)), 0.1), leaf = (sw: number) => g.mat('plant', { sway: sw, emit: s.glow ?? 0 });
  const branch = (from: number, to: THREE.Vector3, w: number) => { if (lod) return; const p = from < 0.5 ? V(0, 0, 0).lerp(mid, from * 2) : mid.clone().lerp(top, from * 2 - 1); g.set(s.mat ?? 'bark', s.bark).tube([p, p.clone().lerp(to, 0.5).add(V(0, -0.12 * p.distanceTo(to), 0)), to], (t) => w * lerp(1, 0.35, t), 5, { rows: 4, cap: false }); };
  const blob = (c: THREE.Vector3, R: number, k: number, tile = s.tile) => { leaf(0.55); const n = Math.round((lod ? 6 : 17) * (s.dens ?? 1) * clamp(R / 1.4, 0.7, 1.5)); for (let i = 0; i < n; i += 4) { const t2 = i % 8 === 4 && s.tile2 != null && r() < 0.6; if (t2) g.color('#8fb45c', 0.12); else tint(k + (r() - 0.5) * 0.5); g.clump(c, R, Math.min(4, n - i), t2 ? s.tile2 : tile, R * (lod ? 2.1 : 1.45) * size, { cx: V(top.x * 0.8, s.h * 0.45, top.z * 0.8) }); } };
  switch (s.crown) {
    case 'round': case 'oval': case 'column': {
      const n = s.crown === 'round' ? (lod ? 5 : 9) : s.crown === 'column' ? (lod ? 6 : 10) : lod ? 4 : 8, ry = s.crown === 'round' ? s.h * 0.24 : s.h * (s.crown === 'column' ? 0.4 : 0.31), cy = s.crown === 'round' ? s.h * 0.74 : s.h * (s.crown === 'column' ? 0.52 : 0.64);
      for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.6, y = lerp(-0.85, 1, (i + 0.5) / n), k = Math.sqrt(Math.max(0, 1 - y * y * 0.86)) * (s.crown === 'column' ? 0.36 : 1), c = V(top.x * 0.8 + Math.cos(a) * s.r * 0.62 * k, cy + y * ry, top.z * 0.8 + Math.sin(a) * s.r * 0.62 * k); branch(lerp(0.45, 0.95, (i + 0.5) / n), c, s.trunk * 0.3); blob(c, s.r * r.range(0.4, 0.52) * (s.crown === 'column' ? 1.75 : 1), 0.35 + y * 0.45); }
      break;
    }
    case 'umbrella': { const n = lod ? 5 : 10; for (let i = 0; i < n; i++) { const a = i * 2.4, tier = i % 3, R = s.r * lerp(0.45, 0.85, r()) * (1 - tier * 0.15), c = V(top.x + Math.cos(a) * R, s.h * (0.8 + tier * 0.075), top.z + Math.sin(a) * R); branch(0.86 + tier * 0.05, c, s.trunk * 0.24); leaf(0.5); tint(0.25 + tier * 0.3); g.clump(c, 1.25, lod ? 4 : 12, s.tile, 2.3, { squash: 0.42 }); } break; }
    case 'pine': {
      const tiers = lod ? 8 : 14; for (let i = 0; i < tiers; i++) {
        const q = i / (tiers - 1), k = 1 - (1 - q) ** 1.45, y = lerp(0.12, 0.95, k) * s.h, R = s.r * lerp(1, 0.13, k) * r.range(0.93, 1.09), n = Math.max(4, Math.round((lod ? 7 : 11) * lerp(1, 0.45, k)));
        for (let j = 0; j < n; j++) {
          const a = (j / n) * TAU + i * 0.9 + r() * 0.3, d = V(Math.cos(a), 0, Math.sin(a)), dr = lerp(0.34, 0.5, r()), out = d.clone().multiplyScalar(R * 0.56).setY(-R * dr * 0.62), c = V(top.x * k, y, top.z * k).addScaledVector(d, R * 0.5).add(V(0, -R * dr * 0.45, 0)), side = V(-d.z, 0, d.x).multiplyScalar(R * (lod ? 0.68 : 0.46)), nn = d.clone().multiplyScalar(0.75).setY(0.75).normalize();
          leaf(0.4); tint(k * 0.45 + r() * 0.5); g.leaf(c, side, out.clone().negate(), s.tile, nn, lerp(0.72, 1, k)); tint(k * 0.3 + r() * 0.25); g.leaf(c.clone().addScaledVector(d, -R * 0.12).setY(c.y - R * 0.13), side.clone().applyAxisAngle(d, lod ? (j % 2 ? 0.8 : -0.8) : 0.7), out.clone().negate(), s.tile, nn, 0.7); if (!lod) { g.leaf(c.clone().addScaledVector(d, -R * 0.12).setY(c.y - R * 0.13), side.clone().applyAxisAngle(d, -0.7), out.clone().negate(), s.tile, nn, 0.7); }
        }
      }
      for (let q = 0; q < 3; q++) { tint(0.7); const a = q * 1.05, side = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(s.r * 0.17); g.leaf(V(top.x, s.h * 0.97, top.z), side, V(0, s.h * 0.055, 0), s.tile, V(0, 1, 0), 1); }
      break;
    }
    case 'fern': case 'palm': { const n = lod ? 7 : s.crown === 'fern' ? 13 : 11; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r() * 0.3, up = i % 3 === 0 ? 0.55 : i % 3 === 1 ? 0.12 : -0.25, d = V(Math.cos(a), 0, Math.sin(a)), L = s.r * r.range(0.9, 1.15), side = V(-d.z, 0, d.x).multiplyScalar(L * 0.3); leaf(0.6); let p = top.clone(), dir = d.clone().multiplyScalar(0.85).setY(up + 0.35).normalize(); const parts = lod ? 1 : 3; for (let q = 0; q < parts; q++) { const e = p.clone().addScaledVector(dir, L / parts); tint(0.35 + up * 0.5 + r() * 0.3); frondPiece(g, p, e, side, s.tile, q / parts, (q + 1) / parts, d.clone().multiplyScalar(0.35).setY(0.9).normalize()); p = e; dir = dir.clone().add(V(0, -0.62, 0)).normalize(); } } if (s.crown === 'fern' && !lod) { g.set('fur', '#8a6a4c').at(top.x, top.y - 0.1, top.z, () => g.ball(0.26, 0.3, 0.26, 8)); } break; }
    case 'willow': { const n = lod ? 7 : 13; for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), R = s.r * Math.sqrt((i + 0.4) / n), d = V(Math.cos(a), 0, Math.sin(a)), c = V(top.x + d.x * R, s.h * (0.98 - 0.3 * (R / s.r) ** 2), top.z + d.z * R); if (i % 2) branch(0.8, c, s.trunk * 0.26); const L = s.h * r.range(0.4, 0.62) * (0.6 + 0.4 * R / s.r), w = s.r * (lod ? 0.55 : 0.4); leaf(0.8); for (const q of lod ? [0] : [0, 1.57]) { tint(0.3 + r() * 0.6); const side = V(Math.cos(a + 1.57 + q), 0, Math.sin(a + 1.57 + q)).multiplyScalar(w); g.leaf(V(c.x, c.y - L * 0.5, c.z), side, V(0, L * 0.5, 0), s.tile, d.clone().multiplyScalar(0.8).setY(0.55).normalize(), 0.9); } tint(0.5 + r() * 0.5); g.clump(c, s.r * 0.26, lod ? 2 : 5, TILE.bush, s.r * 0.5, { squash: 0.5 }); } break; }
    case 'bare': case 'snag': { const n = lod ? 4 : 9; for (let i = 0; i < n; i++) { const a = i * 2.4, k = 0.4 + 0.6 * (i / n), p = k < 0.5 ? V(0, 0, 0).lerp(mid, k * 2) : mid.clone().lerp(top, k * 2 - 1), e = p.clone().add(V(Math.cos(a) * s.r * (1.1 - k * 0.5), s.h * 0.2 * (0.5 + k), Math.sin(a) * s.r * (1.1 - k * 0.5))); g.set(s.mat ?? 'bark', s.bark).tube([p, p.clone().lerp(e, 0.5).add(V(0, s.h * 0.03, 0)), e], (t) => s.trunk * 0.34 * lerp(1, 0.2, t), 5, { rows: 4 }); if (!lod) for (const q of [-0.5, 0.45]) { const m = p.clone().lerp(e, 0.6), f = m.clone().add(V(Math.cos(a + q) * s.r * 0.4, s.h * 0.13, Math.sin(a + q) * s.r * 0.4)); g.rod(m, f, s.trunk * 0.13, s.trunk * 0.04, 4); if (s.crown === 'bare' && r() < 0.5) { leaf(0.6); tint(r()); g.clump(f, 0.4, 2, s.tile, 0.9); } } } break; }
  }
  g.snow = 0; g.emit = 0; g.swayAmt = 0; return { x: top.x, z: top.z };
}
/** A slice of a long leaf, so that palms and tree ferns can droop. */
function frondPiece(g: Geo, a: THREE.Vector3, b: THREE.Vector3, side: THREE.Vector3, tile: number, t0: number, t1: number, n: THREE.Vector3) {
  const F = g.F, e = 0.004, u0 = (tile % 8) / 8 + e, u1 = u0 + 0.125 - 2 * e, v0 = Math.floor(tile / 8) / 4 + e * 2, vh = 0.25 - 4 * e, put = (g as any).put.bind(g), ids = [[a, -1, t0], [a, 1, t0], [b, 1, t1], [b, -1, t1]].map(([p, s, t]: any) => { const q = p.clone().addScaledVector(side, s); return put(F, q.x, q.y, q.z, s < 0 ? u0 : u1, v0 + (1 - t) * vh, lerp(0.75, 1, t)); });
  for (const i of ids) (g as any).nrm(F, i, n.clone().transformDirection(g.m)); F.tri(ids[0], ids[1], ids[2]); F.tri(ids[0], ids[2], ids[3]);
}

const VARIANTS = 3, FAR = 46;
interface Proto { near: THREE.BufferGeometry[]; far: THREE.BufferGeometry[]; trunk: number }
const protos = new Map<string, Proto[]>();
function proto(name: string): Proto[] {
  let p = protos.get(name); if (p) return p; const s = SPECIES[name]; p = [];
  for (let v = 0; v < (s.kinds ?? VARIANTS); v++) { const mk = (lod: number) => { const g = new Geo(); growTree(g, s, rng(name.length * 131 + v * 17 + s.h * 7), lod); return [g.S.geometry(false), g.F.geometry(false)]; }; p.push({ near: mk(0), far: mk(1), trunk: s.trunk }); }
  protos.set(name, p); return p;
}
interface Tree { x: number; y: number; z: number; s: number; r: number; m: THREE.Matrix4; t: number[]; b: number }

/** All the trees of one age, drawn instanced: only what is in view, in two levels of detail. */
export class Forest {
  group = new THREE.Group(); private batches: { trees: Tree[]; near: THREE.InstancedMesh[]; far: THREE.InstancedMesh[]; full: number; seen: number }[] = []; private map = new Map<string, number>(); private sph = new THREE.Sphere(); private fr = new THREE.Frustum(); private pm = new THREE.Matrix4();
  private lists: { name: string; v: number; trees: Tree[] }[] = []; count = 0;
  /** Every tree of the age, for the map. */ get trees() { return this.lists.filter((l) => !SPECIES[l.name].make).flatMap((l) => l.trees); }
  add(name: string, x: number, y: number, z: number, s: number, yaw: number, tint: THREE.Color, r: Rng) {
    const v = Math.floor(r() * (SPECIES[name].kinds ?? VARIANTS)), k = name + v; if (!this.map.has(k)) { this.map.set(k, this.lists.length); this.lists.push({ name, v, trees: [] }); }
    const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.08, yaw, (r() - 0.5) * 0.08)), V(s, s * r.range(0.92, 1.1), s));
    this.lists[this.map.get(k)].trees.push({ x, y: y + SPECIES[name].h * s * 0.5, z, s, r: SPECIES[name].h * s * 0.62 + SPECIES[name].r * s * 0.4, m, t: [Math.sqrt(tint.r), Math.sqrt(tint.g), Math.sqrt(tint.b), r()], b: 0 }); this.count++;
  }
  build(grow: { value: number }, a2c: boolean) {
    const solid = toonMaterial({ grow }), leaf = toonMaterial({ leaf: true, grow, a2c });
    for (const l of this.lists) {
      const p = proto(l.name)[l.v], mk = (gs: THREE.BufferGeometry[]) => gs.map((g, i) => {
        if (!g.index.count) return null; const c = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) c.setAttribute(k, g.attributes[k]); c.setIndex(g.index); c.boundingSphere = new THREE.Sphere(V(), 1e4);
        c.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(l.trees.length * 4), 4)); const im = new THREE.InstancedMesh(c, i ? leaf : solid, l.trees.length); im.frustumCulled = false; im.matrixAutoUpdate = false; im.count = 0; G.r.show(im, { shadow: 'static', reflect: true }); this.group.add(im); return im;
      }).filter(Boolean) as THREE.InstancedMesh[];
      this.batches.push({ trees: l.trees, near: mk(p.near), far: mk(p.far), full: SPECIES[l.name].full ?? FAR, seen: SPECIES[l.name].seen ?? 1e9 });
    }
    return this.group;
  }
  private fill(ms: THREE.InstancedMesh[], list: Tree[]) {
    for (const m of ms) { m.count = list.length; m.visible = list.length > 0; if (!list.length) continue; const A = m.instanceMatrix.array as Float32Array, T = m.geometry.attributes.aTint as THREE.InstancedBufferAttribute, t = T.array as Float32Array; list.forEach((q, i) => { A.set(q.m.elements, i * 16); t.set(q.t, i * 4); }); m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, list.length * 16); m.instanceMatrix.needsUpdate = true; T.clearUpdateRanges(); T.addUpdateRange(0, list.length * 4); T.needsUpdate = true; }
  }
  private near: Tree[] = []; private farL: Tree[] = [];
  cull(cam: THREE.PerspectiveCamera, all = false, lodK = 1) {
    this.fr.setFromProjectionMatrix(this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const p = cam.position;
    for (const b of this.batches) { const n = this.near, f = this.farL; n.length = f.length = 0; for (const t of b.trees) { this.sph.center.set(t.x, t.y, t.z); this.sph.radius = t.r; if (!all && !this.fr.intersectsSphere(this.sph)) continue; const d = Math.hypot(t.x - p.x, t.z - p.z); if (!all && d > b.seen) continue; if (all || d > b.full * lodK) f.push(t); else n.push(t); } this.fill(b.near, n); this.fill(b.far, f); }
  }
}

