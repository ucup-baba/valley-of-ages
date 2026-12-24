import * as THREE from 'three';
import { G, who } from '../core/g';
import { clamp, damp, turnTo, wrapPi } from '../core/math';
import { rng, type Rng } from '../core/rng';
import { U } from '../render/uniforms';
import { pushOut, type Col } from '../world/colliders';
import { Flesh } from './flesh';
import { Quad, type NeckPose, type QuadDef } from './quad';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), N = V();
export interface BeastOpt { walk: number; run: number; turn: number; r: number; /** Keep this far from the machine. */ shy?: number; solid?: number; free?: (x: number, z: number) => boolean }
/** An animal that can get from here to there without walking into the lake. What it wants is somebody else's business. */
export class Beast {
  q: Quad; pos = V(); yaw: number; v = 0; /** Where the same animal is in somebody else's valley. There is only one of it, so that is where it is. */ led: { x: number; z: number; yaw: number } | null = null; /** The friend is up there: whoever looks after the friend looks after this, too. */ shown = false; to: { x: number; z: number; run: boolean; near: number; done?: () => void } | null = null; t = 0; state = 'idle'; wait: number; home: { x: number; z: number }; r: Rng; face: number | null = null; cols: Col[] = []; hidden = false; private dodge = 0; private side = 1; private chk = 0; private stuck = 0; /** Legs one could walk into, under a belly one can walk below. */ private legs: Col[] = []; flesh: Flesh;
  constructor(public d: QuadDef, public s: number, seed: number, x: number, z: number, yaw: number, public o: BeastOpt) {
    this.q = new Quad(d, s, seed); this.r = rng(seed * 77 + 5); this.wait = this.r.range(1, 6); this.pos.set(x, this.q.ground(x, z), z); this.home = { x, z }; this.yaw = yaw; this.q.place(this.pos, yaw);
    if (o.solid && d.id !== 'longneck') for (const k of d.heavy ? [-0.32, 0.4] : [0]) this.cols.push({ t: 'c', x, z, y0: this.pos.y - 0.5, y1: this.pos.y + (d.hip + 0.5) * s, r: o.solid * s, noStand: true, noCam: d.hip < 1.2, tag: d.id, hz: k * d.len * s });
    if (d.id === 'longneck') { this.legs = this.q.feet.map((f) => ({ t: 'c' as const, x: f.p.x, z: f.p.z, y0: this.pos.y - 0.5, y1: this.pos.y + 2.7 * s, r: 0.46 * s, noStand: true, tag: d.id })); this.cols.push(...this.legs); }
    this.flesh = new Flesh(this.q, s); this.cols.push(...this.flesh.cols);
  }
  place(x: number, z: number, yaw = this.yaw) { if (this.led) return; this.pos.set(x, this.q.ground(x, z), z); this.yaw = yaw; this.v = 0; this.to = null; this.q.place(this.pos, yaw); this.colliders(); }
  go(x: number, z: number, run = false, near = 0.5, done?: () => void) { if (this.led) return; this.to = { x, z, run, near, done }; this.face = null; this.stuck = 0; }
  halt() { this.to = null; }
  set(st: string, wait = 0) { if (st !== this.state) this.t = 0; this.state = st; this.wait = wait; }
  dist(p: { x: number; z: number } = who(this.pos).pos) { return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }
  bearing(p: { x: number; z: number } = who(this.pos).pos) { return Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }
  pose(p: NeckPose) { this.q.set(p); }
  /** Good going: not too steep, not wet, nothing in the way, not on top of the machine. */
  free(x: number, z: number, r = this.o.r * this.s) { const y = G.terrain.h(x, z); if (Math.hypot(x, z) > 106 || Math.hypot(x, z) < (this.o.shy ?? 4) + r) return false; if (G.iceY == null && y < U.uWater.value + 0.12) return false; if (G.terrain.normal(x, z, N).y < 0.76) return false; if (this.o.free && !this.o.free(x, z)) return false; const q = { x, z }; return !pushOut(q, r, y + 0.2, y + Math.min(2, this.d.hip * this.s), 0.4, this.cols) || Math.hypot(q.x - x, q.z - z) < 0.05; }
  /** A random free spot within `R` of a point. */
  spot(cx: number, cz: number, R: number, min = 0): { x: number; z: number } | null { for (let i = 0; i < 12; i++) { const a = this.r() * Math.PI * 2, d = min + (R - min) * Math.sqrt(this.r()), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (this.free(x, z)) return { x, z }; } return null; }
  colliders() { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); this.legs.forEach((q, i) => { const f = this.q.feet[i].p; q.x = f.x; q.z = f.z; q.y0 = this.pos.y - 0.5; q.y1 = this.pos.y + 2.7 * this.s; }); for (const q of this.cols) { if (q.hz == null) continue; q.x = this.pos.x + s * q.hz; q.z = this.pos.z + c * q.hz; const y = this.pos.y; q.y1 = y + (this.d.hip + 0.5) * this.s; q.y0 = y - 0.5; } this.flesh.update(G.time, this.dist() < 6 + this.d.len * this.s * 3.2); }
  private follow(dt: number, L: { x: number; z: number; yaw: number }) {
    const { pos } = this, x0 = pos.x, z0 = pos.z, k = 1 - Math.exp(-14 * dt); if (Math.hypot(L.x - x0, L.z - z0) > 9) { pos.set(L.x, this.q.ground(L.x, L.z), L.z); this.yaw = L.yaw; this.q.place(pos, L.yaw); this.colliders(); return; }
    pos.x += (L.x - x0) * k; pos.z += (L.z - z0) * k; this.yaw += wrapPi(L.yaw - this.yaw) * k; const vx = (pos.x - x0) / Math.max(dt, 1e-3), vz = (pos.z - z0) / Math.max(dt, 1e-3), v = Math.hypot(vx, vz), run = v > this.o.walk * 1.7; this.v = damp(this.v, v, 10, dt); if (v > 0.25) { this.to = { x: L.x, z: L.z, run, near: 0 }; this.pose(run ? 'run' : 'stand'); } else this.to = null;
    pos.y = damp(pos.y, this.q.ground(pos.x, pos.z), 10, dt); if (this.cols.length) this.colliders(); this.q.update(dt, pos, vx, vz, this.yaw);
  }
  update(dt: number) {
    if (this.shown) return; this.t += dt; this.wait -= dt; if (this.led) { this.follow(dt, this.led); return; } let want = this.yaw, sp = 0; const { pos, o } = this;
    if (this.to) {
      const T = this.to, dx = T.x - pos.x, dz = T.z - pos.z, l = Math.hypot(dx, dz); if (l < T.near) { this.to = null; T.done?.(); } else {
        want = Math.atan2(dx, dz); this.chk -= dt; if (this.chk <= 0) { this.chk = 0.22; const L = Math.min(l, this.d.len * this.s * 0.6 + o.r * this.s + this.v * 0.5 + 0.3), ok = (a: number) => this.free(pos.x + Math.sin(a) * L, pos.z + Math.cos(a) * L); this.dodge = 0; if (l > L * 0.8 && !ok(want)) { for (const a of [0.45, 0.9, 1.4, 1.9, 2.5]) { if (ok(want + a * this.side)) { this.dodge = a * this.side; break; } if (ok(want - a * this.side)) { this.side *= -1; this.dodge = a * this.side; break; } } } }
        want += this.dodge; const off = Math.abs(wrapPi(want - this.yaw)); sp = (T.run ? o.run : o.walk) * clamp(l / Math.max(0.6, this.d.len * this.s) + 0.25) * clamp(1.5 - off, 0.12, 1);
      }
    } else if (this.face != null) want = this.face;
    this.v = damp(this.v, sp, sp > this.v ? 1.6 + 2 / this.s : 3, dt); if (this.v < 0.02 && !sp) this.v = 0; const tr = o.turn * (this.v > o.walk * 1.4 ? 1.4 : 1); this.yaw = turnTo(this.yaw, want, tr * dt * clamp(Math.abs(wrapPi(want - this.yaw)) * 2.5, 0.15, 1));
    const vx = Math.sin(this.yaw) * this.v, vz = Math.cos(this.yaw) * this.v, x0 = pos.x, z0 = pos.z; if (this.v) { pos.x += vx * dt; pos.z += vz * dt; pushOut(pos, o.r * this.s, pos.y + 0.3, pos.y + 1.2, 0.5, this.cols); if (G.iceY == null && G.terrain.h(pos.x, pos.z) < U.uWater.value) { pos.x = x0; pos.z = z0; } const m = Math.hypot(pos.x - x0, pos.z - z0) / Math.max(dt, 1e-4); this.stuck = m < this.v * 0.35 ? this.stuck + dt : 0; if (this.stuck > 1.6) { this.to = null; this.stuck = 0; } }
    pos.y = damp(pos.y, this.q.ground(pos.x, pos.z), 10, dt); if (this.cols.length) this.colliders(); this.q.update(dt, pos, vx, vz, this.yaw);
  }
}
