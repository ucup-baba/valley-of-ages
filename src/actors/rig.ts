import * as THREE from 'three';
import { clamp } from '../core/math';
import { Buf, Geo } from '../world/geo';
import { toonMaterial } from '../render/materials';
import { outline } from '../render/hero';

type V = THREE.Vector3;
let shared: THREE.ShaderMaterial;
export const actorMaterial = () => (shared ??= toonMaterial());

/**
 * A flat skeleton. Every bone sits directly under the root and rests unrotated, so animation code simply writes
 * where each joint is (in model space) and which way it faces, with no parent chain to unwind.
 */
// ------------------------------------------------------------------------------------------------ shapes that can wait
let forAge: number | null = null; const waiting: { age: number; /** Says whether there is more of it to come. */ draw: () => boolean }[] = [];
/** The age on stage while things are being made, or null to make everything at once. */
export const stage: { age: number | null } = { age: null };
/** Whoever is made inside `f` has bones at once, but gets a shape only when somebody asks for that age (see `drawUp`): nobody can see them yet. */
export function ofAge<T>(age: number, f: () => T, /** Not even for the age on stage: it is a long way off, and large. */ later = false): T { const was = forAge; forAge = stage.age == null || (age === stage.age && !later) ? null : age; try { return f(); } finally { forAge = was; } }
/** Draws the next shape of an age that is still waiting. False when there is none. */
export function drawUp(age: number): boolean { const i = waiting.findIndex((w) => w.age === age); if (i < 0) return false; const w = waiting[i]; if (!w.draw()) waiting.splice(waiting.indexOf(w), 1); return true; }
/** How many are waiting. */
export const undrawn = () => waiting.length;
/** Whether somebody of this age is still without a shape. */
export const owed = (age: number) => waiting.some((w) => w.age === age);
/** How a shape is made: at once, or in several sittings. */
export type Make = () => THREE.BufferGeometry | Generator<void, THREE.BufferGeometry>;
/** A shape, or an empty one that fills in later: whoever holds it need not know which. */
export function shape(make: Make): THREE.BufferGeometry {
  if (forAge == null) { const m = make(); if (m instanceof THREE.BufferGeometry) return m; for (;;) { const r = m.next(); if (r.done) return r.value; } } let work: ReturnType<Make> | null = null; const g = new THREE.BufferGeometry(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3);
  waiting.push({ age: forAge, draw: () => { let m = (work ??= make()); if (!(m instanceof THREE.BufferGeometry)) { const r = m.next(); if (!r.done) return true; m = r.value; } for (const k in m.attributes) g.setAttribute(k, m.attributes[k]); g.setIndex(m.index); if (m.boundingSphere) g.boundingSphere!.copy(m.boundingSphere); return false; } }); return g;
}
export class Rig {
  root = new THREE.Group();
  bones: THREE.Bone[] = [];
  id: Record<string, number> = {};
  rest: V[] = [];
  geo = new Geo();
  mesh: THREE.SkinnedMesh;
  constructor(names: Record<string, [number, number, number]>) {
    for (const [k, p] of Object.entries(names)) { this.id[k] = this.bones.length; const b = new THREE.Bone(); b.position.set(...p); this.bones.push(b); this.rest.push(b.position.clone()); }
    this.geo.S = new Buf(false, true);
  }
  /** The drawn outline, for people. */ ink: THREE.Mesh | null = null;
  /** With `like`, wears the shape of another body of the same make instead of its own. `draw` puts the shape down with this rig's pen: now, or when its age comes, and in one go or several. */
  finish(mat: THREE.Material = actorMaterial(), line: boolean | THREE.ShaderMaterial = false, like?: Rig, draw?: () => void | Generator<void>): this {
    const pen = this.geo, g = like ? like.mesh.geometry : shape(function* () { const d = draw?.(); if (d) yield* d; return pen.S.geometry(false); });
    this.mesh = new THREE.SkinnedMesh(g, mat);
    for (const b of this.bones) { this.root.add(b); b.updateMatrix(); b.matrixWorld.copy(b.matrix); }
    this.root.add(this.mesh);
    this.mesh.bind(new THREE.Skeleton(this.bones), new THREE.Matrix4());
    this.mesh.frustumCulled = false; this.mesh.boundingSphere = g.boundingSphere; this.geo = null; if (line) this.root.add((this.ink = outline(this.mesh, line === true ? undefined : line)));
    return this;
  }
  set(name: string, p: V, q?: THREE.Quaternion) { const b = this.bones[this.id[name]]; b.position.copy(p); if (q) b.quaternion.copy(q); return b; }
}

const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), MT = new THREE.Matrix4();
/** Rotation whose -y runs along `dir` and whose +z leans towards `front`. */
export function aim(dir: V, front: V, out = new THREE.Quaternion()): THREE.Quaternion {
  Y.copy(dir).negate().normalize(); X.crossVectors(Y, front);
  if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, Y);
  return out.setFromRotationMatrix(MT.makeBasis(X, Y, Z));
}
/** Two-bone IK. Returns the middle joint; `end` is pulled in if it is out of reach. */
export function ik(root: V, end: V, a: number, b: number, pole: V, mid = new THREE.Vector3()): V {
  const d = end.clone().sub(root); let l = d.length() || 1e-4; const max = (a + b) * 0.9995;
  if (l > max) { d.multiplyScalar(max / l); end.copy(root).add(d); l = max; }
  const min = Math.abs(a - b) + 1e-3; if (l < min) { d.multiplyScalar(min / l); end.copy(root).add(d); l = min; }
  const n = d.divideScalar(l), p = pole.clone().addScaledVector(n, -pole.dot(n)); if (p.lengthSq() < 1e-6) p.set(0, 0, 1); p.normalize();
  const x = clamp((a * a - b * b + l * l) / (2 * l), -a, a), h = Math.sqrt(Math.max(0, a * a - x * x));
  return mid.copy(root).addScaledVector(n, x).addScaledVector(p, h);
}

/** Verlet strand hanging from a moving anchor: scarves, coat panels, hair, tails. World space. */
export class Strand {
  p: V[] = []; private o: V[] = [];
  constructor(public n: number, public seg: number, public stiff = 0) { for (let i = 0; i < n; i++) { this.p.push(new THREE.Vector3()); this.o.push(new THREE.Vector3()); } }
  private live = false;
  step(dt: number, anchor: V, dir: V, wind: V, drag: number, gravity: number, collide?: (p: V, i: number) => void, /** Below this it floats, slowly. */ level = -999) {
    const { p, o } = this;
    if (!this.live || p[0].distanceToSquared(anchor) > 9) { for (let i = 0; i < this.n; i++) { p[i].copy(anchor).addScaledVector(dir, this.seg * i); o[i].copy(p[i]); } this.live = true; }
    p[0].copy(anchor); o[0].copy(anchor);
    const k0 = Math.exp(-drag * dt), k1 = Math.exp(-(drag + 4.2) * dt), t = new THREE.Vector3();
    for (let i = 1; i < this.n; i++) {
      t.copy(p[i]).sub(o[i]); o[i].copy(p[i]); const sunk = p[i].y < level, k = sunk ? k1 : k0;
      // velocity relative to the air decays, so the strand streams behind motion and along the wind
      p[i].addScaledVector(t, k); if (sunk) p[i].y += Math.min(1.3, (level - p[i].y) * 9) * dt * dt; else { p[i].x += wind.x * dt * (1 - k); p[i].y += (wind.y * (1 - k) - gravity * dt) * dt; p[i].z += wind.z * dt * (1 - k); }
    }
    for (let it = 0; it < 3; it++) for (let i = 1; i < this.n; i++) {
      if (this.stiff) { t.copy(i === 1 ? dir : t.copy(p[i - 1]).sub(p[i - 2]).normalize()).multiplyScalar(this.seg).add(p[i - 1]); p[i].lerp(t, this.stiff * (1 - i / (this.n + 1))); }
      collide?.(p[i], i);
      t.copy(p[i]).sub(p[i - 1]); const l = t.length() || 1e-4; t.multiplyScalar((l - this.seg) / l);
      if (i === 1) p[i].sub(t); else { p[i].addScaledVector(t, -0.6); p[i - 1].addScaledVector(t, 0.4); }
    }
    p[0].copy(anchor);
  }
}
