import * as THREE from 'three';
import { G } from '../core/g';
import { col, lerp, mixHex, TAU } from '../core/math';
import { rng, noise2, type Rng } from '../core/rng';
import { flag } from '../core/state';
import { TILE } from '../render/atlas';
import { heroPlain, outline } from '../render/hero';
import { toonMaterial } from '../render/materials';
import { ARENAS } from './arenas';
import { Colliders } from './colliders';
import { ERAS } from './eras';
import { Forest, SPECIES } from './flora';
import { Buf, Geo } from './geo';
import { AT, type XZ } from './layout';
import { Mask, pathDist, rawHeight, HALF } from './terrain';

const CELL = 28, PAINTED = new Set<number>([TILE.daisy, TILE.poppy, TILE.bluebell, TILE.blossom, TILE.snowbough, TILE.lantern, TILE.coral, TILE.heather, TILE.lupin, TILE.buttercup, TILE.mushroom, TILE.cotton]);
interface Cell { S: Buf; F: Buf; T: Buf; v: string; x: number; z: number }
export interface PutOpt { s?: number; y?: number; sink?: number; variant?: string; flat?: boolean; noGround?: boolean }
export interface ScatterOpt { n: number; area?: [number, number, number]; min?: number; max?: number; slope?: number; path?: number; avoid?: number; hMin?: number; hMax?: number; gap?: number; clump?: number }

/** Everything that stands in one age: merged statics per 28 m cell, trees, colliders, ground mask, moving parts. */
export class EraWorld {
  group = new THREE.Group(); g = new Geo(); cols = new Colliders(); mask: Mask; forest = new Forest(); grow = { value: 0 }; r: Rng;
  /** Things with a life of their own; run every frame while this age is on stage. */ ticks: ((dt: number, near: boolean) => void)[] = [];
  /** Named sub-worlds that exist only when the story says so. */ when: Record<string, () => boolean> = {};
  /** Circles kept free of random planting. */ keep: [number, number, number][] = [];
  /** Treetops, for whoever flies: place, radius, height. */ crowns: [number, number, number, number][] = [];
  lifts: any[] = []; zips: any[] = []; actors: any[] = []; lamps: { x: number; y: number; z: number; k: number; on?: () => boolean }[] = []; built = false;
  private cells = new Map<string, Cell>(); private meshes: { m: THREE.Mesh; v: string; tuft: boolean; x: number; z: number }[] = [];
  constructor(public i: number, pathWidth: number) {
    this.mask = new Mask(pathWidth); this.r = rng(1000 + i * 77); this.g.cols = this.cols; this.group.visible = false;
    for (const [k, r] of [['machine', 8], ['stone', 6], ['jetty', 5], ['plot', 6], ['highrock', 9], ['pinnacle', 11]] as const) this.keep.push([AT[k][0], AT[k][1], r]);
    { const { x, z, r } = ARENAS[i]; this.keep.push([x, z, r + 1.5]); if (i !== 1 && i !== 5) this.mask.disc(x, z, r * 0.98, 1, 0.72, 0.55).disc(x, z, r * 0.8, 0, 0.42, 0.9).disc(x, z, r * 1.02, 3, 0.5, 0.35); }
  }
  h(x: number, z: number) { return G.terrain.h(x, z); }
  get water() { return ERAS[this.i].water; }
  private cell(x: number, z: number, v: string) { const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), k = `${v}|${cx},${cz}`; let c = this.cells.get(k); if (!c) this.cells.set(k, (c = { S: new Buf(), F: new Buf(true), T: new Buf(true), v, x: (cx + 0.5) * CELL, z: (cz + 0.5) * CELL })); return c; }
  /** Builds something on the ground at (x, z), turned by `ry`. Inside `fn` the pen's origin is at its foot. */
  put(x: number, z: number, ry: number, fn: (g: Geo, y: number) => void, o: PutOpt = {}) {
    const g = this.g, c = this.cell(x, z, o.variant ?? ''), y = o.y ?? this.h(x, z) - (o.sink ?? 0); g.S = c.S; g.F = c.F; g.T = c.T; g.variant = o.variant ?? ''; g.base = o.y ?? this.h(x, z); g.ground = !o.noGround; g.r = this.r; g.wob = 0.012; g.snow = this.i === 1 ? 1 : 0;
    g.at(x, y, z, () => fn(g, y), ry, 0, 0, o.s ?? 1); return this;
  }
  /** A leaf colour of this age. `k` 0 deep, 1 light. */
  green(k = this.r()) { const e = ERAS[this.i]; return mixHex(e.leafA, e.leafB, k); }
  tree(name: string, x: number, z: number, s = 1, solid = true) {
    const y = this.h(x, z), sp = SPECIES[name]; this.forest.add(name, x, y - 0.15, z, s, this.r() * TAU, col('#ffffff').clone().multiplyScalar(this.r.range(0.86, 1.1)), this.r); if (solid) this.cols.add({ t: 'c', x, z, y0: y - 1, y1: y + sp.h * s * 0.6, r: Math.max(0.22, sp.trunk * s * 1.15), noStand: true, noCam: sp.trunk * s < 0.35 });
    if (sp.h * s > 1.5) this.crowns.push([x, z, sp.r * s, y + sp.h * s]); this.mask.disc(x, z, sp.r * s * 0.95, 3, 0.55, 0.8); this.keep.push([x, z, 1.3 * s]);
  }
  /** A tree somewhere other than the ground: roof gardens, floating pots. */
  treeAt(name: string, x: number, y: number, z: number, s = 1) { this.crowns.push([x, z, SPECIES[name].r * s, y + SPECIES[name].h * s]); this.forest.add(name, x, y, z, s, this.r() * TAU, col('#ffffff').clone().multiplyScalar(this.r.range(0.9, 1.08)), this.r); }
  /** Seeded random planting that respects paths, water, slopes and everything already placed. */
  scatter(o: ScatterOpt, fn: (x: number, z: number, y: number, i: number) => void, seed = 0) {
    const r = rng(seed * 91 + this.i * 1013 + 7), [cx, cz, R] = o.area ?? [0, 0, 112]; let made = 0; const done: [number, number][] = [], v = new THREE.Vector3();
    for (let t = 0; t < o.n * 14 && made < o.n; t++) {
      const a = r() * TAU, d = Math.sqrt(r()) * R, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, y = this.h(x, z);
      if (Math.abs(x) > HALF - 2 || Math.abs(z) > HALF - 2 || y < (o.hMin ?? ERAS[this.i].water + 0.5) || y > (o.hMax ?? 99) || pathDist(x, z) < (o.path ?? 1.6) || G.terrain.normal(x, z, v).y < (o.slope ?? 0.8)) continue;
      if (o.clump && noise2(x / 13, z / 13, 200 + seed) < o.clump) continue; if (this.keep.some((k) => Math.hypot(k[0] - x, k[1] - z) < k[2] + (o.avoid ?? 0.4))) continue; if (o.gap && done.some((q) => Math.hypot(q[0] - x, q[1] - z) < o.gap)) continue;
      done.push([x, z]); fn(x, z, y, made++);
    }
    return this;
  }
  /** Small plants: [tile, width, height, tint or null, cards] scattered in drifts. */
  plants(list: [number, number, number, string | null, number?][], o: ScatterOpt, seed = 0) { this.scatter(o, (x, z, y, i) => { const [t, w, h, c, k] = list[i % list.length], s = this.r.range(0.75, 1.25); this.put(x, z, this.r() * TAU, (g) => { g.mat('plant', { sway: 0.75 }).color(c ?? (PAINTED.has(t) ? '#ffffff' : this.green()), c || !PAINTED.has(t) ? 0.14 : 0.05).tuft(t, w * s, h * s, k ?? 2); }, { sink: 0.03 }); }, seed); }
  rocks(n: number, hex: string, o: Partial<ScatterOpt> = {}, seed = 3, size = [0.3, 1.5]) { this.scatter({ n, path: 2.2, ...o }, (x, z, _, i) => { const s = lerp(size[0], size[1], this.r() ** 2.2); this.put(x, z, this.r() * TAU, (g) => { g.set('stone', hex, 0.12).at(0, s * 0.28, 0, () => g.rock(s, s * this.r.range(0.55, 0.85), s * this.r.range(0.7, 1), i + seed * 50, s > 0.8 ? 16 : 11)); if (s > 0.55) g.hitCyl(0, -1, 0, s * 0.82, 1 + s * 0.8, { surf: 'stone' }); }); if (s > 0.6) this.mask.disc(x, z, s * 1.5, 3, 0.5, 0.7); }, seed); }
  /** Hills beyond the playable valley get their own cheap woodland. */
  farWoods(names: string[], n: number, seed = 5) { const r = rng(seed + this.i * 9); for (let i = 0, t = 0; i < n && t < n * 9; t++) { const a = r() * TAU, d = r.range(112, 205), x = Math.cos(a) * d, z = Math.sin(a) * d, y = Math.abs(x) < HALF && Math.abs(z) < HALF ? this.h(x, z) : rawHeight(x, z); if (y < 7 || noise2(x / 30, z / 30, 77) < -0.15) continue; this.forest.add(r.pick(names), x, y - 0.6 + (ERAS[this.i].rim - 1) * y * (d > 150 ? 0.8 : 0.3), z, r.range(1, 1.6), r() * TAU, col('#ffffff').clone().multiplyScalar(r.range(0.8, 1.05)), r); i++; } }
  props: THREE.Group[] = [];
  /** A model of its own that can move. Drawn at its own origin; scaled up out of the ground with everything else. */
  prop(x: number, y: number, z: number, fn: (g: Geo) => void, o: { yaw?: number; shadow?: 'static' | 'dynamic' | 'none'; reflect?: boolean; s?: number; parent?: THREE.Object3D } = {}): THREE.Group {
    const gr = model(fn, this.r, o.shadow ?? 'dynamic', o.reflect ?? true); gr.position.set(x, y, z); gr.rotation.y = o.yaw ?? 0; gr.scale.setScalar(o.s ?? 1); (o.parent ?? this.group).add(gr); if (!o.parent) { gr.userData.s = o.s ?? 1; this.props.push(gr); } return gr;
  }
  finish() {
    const a2c = G.r.q.msaa > 0, S = toonMaterial({ stat: true, grow: this.grow }), F = toonMaterial({ leaf: true, stat: true, grow: this.grow, a2c }), T = toonMaterial({ leaf: true, stat: true, grow: this.grow, near: 58, a2c });
    for (const c of this.cells.values()) for (const [b, m] of [[c.S, S], [c.F, F], [c.T, T]] as const) { if (!b.ni) continue; const mesh = new THREE.Mesh(b.geometry(true), m); mesh.matrixAutoUpdate = false; const tuft = m === T; G.r.show(mesh, tuft ? {} : { shadow: 'static', reflect: true }); this.group.add(mesh); this.meshes.push({ m: mesh, v: c.v, tuft, x: c.x, z: c.z }); }
    this.cells.clear(); this.g = null; this.group.add(this.forest.build(this.grow, a2c)); this.mask.done(); this.built = true; this.refresh(); return this;
  }
  /** Re-reads the story flags: shows or hides variants and rebuilds what can be bumped into. */
  refresh() { const on = (v: string) => !v || !!this.when[v]?.(); for (const q of this.meshes) q.m.userData.on = on(q.v); this.cols.build(on); if (G.era === this.i) G.r.staticDirty = true; }
  on(v: string) { return !!this.when[v]?.(); }
  /** Per frame: hide what is too small or too far to matter. */
  cull(cam: THREE.PerspectiveCamera, quality: number) { const p = cam.position; for (const q of this.meshes) q.m.visible = q.m.userData.on && (!q.tuft || (quality > 0.3 && Math.hypot(q.x - p.x, q.z - p.z) < 58 + 20)); this.forest.cull(cam, false, quality < 0.6 ? 0.55 : 1); }
}
let solidMat: THREE.ShaderMaterial, leafMat: THREE.ShaderMaterial;
/** A free-standing model from the same pen as everything else. */
export function model(fn: (g: Geo) => void, r: Rng, shadow: 'static' | 'dynamic' | 'none' = 'dynamic', reflect = true): THREE.Group {
  solidMat ??= toonMaterial(); leafMat ??= toonMaterial({ leaf: true, a2c: G.r.q.msaa > 0 }); const g = new Geo(), gr = new THREE.Group(); g.r = r; fn(g);
  for (const [b, m] of [[g.S, solidMat], [g.F, leafMat], [g.T, leafMat]] as const) if (b.ni) gr.add(new THREE.Mesh(b.geometry(false), m)); G.r.show(gr, shadow === 'none' ? { reflect } : { shadow, reflect }); return gr;
}
/** The same, drawn the way people are: flat colour and an ink line. For whatever somebody holds, wears or flies about in. */
export function drawn(fn: (g: Geo) => void, r: Rng, mat: THREE.Material = heroPlain(), line = true): THREE.Group {
  const g = new Geo(), gr = new THREE.Group(); g.r = r; g.wob = 0; fn(g); if (g.S.ni) { const m = new THREE.Mesh(g.S.geometry(false), mat); gr.add(m); if (line) gr.add(outline(m)); }
  if (g.F.ni || g.T.ni) { leafMat ??= toonMaterial({ leaf: true, a2c: G.r.q.msaa > 0 }); for (const b of [g.F, g.T]) if (b.ni) gr.add(new THREE.Mesh(b.geometry(false), leafMat)); } G.r.show(gr, { shadow: 'dynamic', reflect: true }); return gr;
}
export const flagOn = (k: string) => () => !!flag(k);
export type { XZ };
