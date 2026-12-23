import * as THREE from 'three';
import { lerp, smooth } from '../core/math';
import type { Col } from '../world/colliders';
import type { Quad, QuadDef } from './quad';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** A lump of animal: the bone that carries it, where it is on the animal standing square, how wide, and how far it goes up and down from there. */
interface Lump { bone: string; y: number; z: number; r: number; up: number; dn: number; /** One of a row: tall enough to meet its neighbour. */ row?: boolean }
type Girth = { hull?: [string, number, number, number, number, number][]; neck?: (t: number) => number; tail?: (t: number) => number; /** Ahead of the joint, up from it, how big. */ head?: [number, number, number]; to?: number };
const GIRTH: Record<string, Girth> = {
  longneck: { hull: [['hip', 4.25, -2.75, 1.25, 1.05, 1.3], ['mid', 4.12, -1.45, 1.66, 1.26, 1.62], ['mid', 4.2, 0.1, 1.74, 1.38, 1.78], ['sh', 4.45, 1.55, 1.46, 1.24, 1.6], ['sh', 4.85, 2.75, 0.92, 0.86, 1.02]], neck: (t) => lerp(0.86, 0.3, smooth(-0.05, 0.75, t)) * lerp(1, 0.92, t), tail: (t) => Math.max(0.14, lerp(0.72, 0.045, t ** 0.62)), head: [0.32, 0.02, 0.36] },
  trike: { head: [0.05, 0.12, 0.72], tail: (t) => lerp(0.42, 0.1, t), to: 0.8 }, mammoth: { head: [0.12, 0.1, 0.62] }, calf: { head: [0.12, 0.1, 0.6] }, elephant: { head: [0.1, 0.1, 0.56] },
  horse: { hull: [['hip', 1.3, -0.62, 0.3, 0.2, 1.2], ['sh', 1.25, 0.58, 0.27, 0.25, 1.15]], neck: (t) => lerp(0.24, 0.15, t), head: [0.2, -0.02, 0.17] }, stag: { hull: [['hip', 0.95, -0.46, 0.2, 0.2, 0.9], ['sh', 0.93, 0.44, 0.19, 0.2, 0.88]], neck: (t) => lerp(0.17, 0.11, t), head: [0.12, 0, 0.13] }, deer: { hull: [['hip', 0.95, -0.44, 0.19, 0.2, 0.9], ['sh', 0.93, 0.42, 0.18, 0.2, 0.88]], neck: (t) => lerp(0.15, 0.1, t), head: [0.12, 0, 0.12] },
};
function lumps(d: QuadDef): Lump[] {
  const g = GIRTH[d.id], out: Lump[] = []; if (!g) return out; for (const [bone, y, z, r, up, dn] of g.hull ?? []) out.push({ bone, y, z, r, up, dn });
  const row = (pre: string, n: number, y: number, z0: number, seg: number, rad: (t: number) => number, to = 1) => { for (let i = 0; i < n; i++) for (const f of n > 4 ? [0.25, 0.75] : [0.5]) { const t = (i + f) / n; if (t > to) continue; const r = rad(t); out.push({ bone: pre + i, y, z: z0 + (i + f) * seg, r, up: r, dn: r, row: true }); } };
  const ny = d.sh + d.neck.y, nz = d.len / 2 + d.neck.z; if (g.neck) row('n', d.neck.n, ny, nz, d.neck.seg, g.neck); if (g.head) { const [z, y, r] = g.head; out.push({ bone: 'head', y: ny + y, z: nz + d.neck.n * d.neck.seg + z, r, up: r, dn: r }); }
  if (g.tail) row('t', d.tail.n, d.hip + d.tail.y, -d.len / 2 - d.tail.z, -d.tail.seg, g.tail, g.to); return out;
}
/**
 * What an animal is made of, as far as shoulders and umbrellas are concerned: a row of short upright drums that goes where its
 * bones go, from the nose to the end of the tail. Only worth the trouble while somebody is near enough to walk into it.
 */
export class Flesh {
  cols: Col[] = []; live = false; private at: Lump[]; private last = -1; private bones: [THREE.Bone, THREE.Vector3][] = [];
  constructor(private q: Quad, private s: number) {
    this.at = lumps(q.d); const stand = q.d.id === 'longneck'; for (const l of this.at) { const i = q.rig.id[l.bone], o = q.rig.rest[i]; this.bones.push([q.rig.bones[i], V(0, l.y - o.y, l.z - o.z)]); this.cols.push({ t: 'c', x: 1e5, z: 1e5, y0: 0, y1: 0, r: l.r * s, noStand: !stand, noCam: !stand || l.r * s < 0.5, tag: q.d.id, surf: 'dirt', vx: 0, vz: 0 }); }
  }
  /** After the bones have moved. `near`: whether anybody could notice. */
  update(time: number, near: boolean) {
    if (!near) { if (this.live) for (const c of this.cols) c.x = c.z = 1e5; this.live = false; return; }
    const dt = Math.max(1e-3, time - this.last), m = this.q.root.matrix, p = V(), s = this.s; this.q.root.updateMatrix(); this.last = time; let y0 = 0;
    this.at.forEach((l, i) => {
      const c = this.cols[i], [b, o] = this.bones[i]; p.copy(o).applyQuaternion(b.quaternion).add(b.position).applyMatrix4(m); const jump = !this.live || Math.hypot(p.x - c.x, p.z - c.z) > 1.5;
      if (jump) c.vx = c.vz = 0; else if (dt < 0.2) { c.vx = (p.x - c.x) / dt; c.vz = (p.z - c.z) / dt; } c.x = p.x; c.z = p.z; const tall = l.row && i && this.at[i - 1].row ? Math.min(0.6 * s, Math.abs(p.y - y0) / 2) : 0; c.y0 = p.y - l.dn * s - tall; c.y1 = p.y + l.up * s + tall * 0.4; y0 = p.y;
    }); this.live = true;
  }
}
