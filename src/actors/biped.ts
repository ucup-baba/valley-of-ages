import * as THREE from 'three';
import { clamp, ease, lerp, smooth, wrapPi } from '../core/math';

/** speed m/s, stride m (two steps), share of the cycle on the ground, forward lean rad. From the brief. */
const GAIT = [[0.35, 0.62, 0.68, 0.03], [1.6, 1.52, 0.6, 0.085], [4, 2.55, 0.36, 0.19], [7.2, 3.75, 0.2, 0.34], [10.6, 4.75, 0.165, 0.5]];
export function gait(v: number) {
  v = clamp(v, GAIT[0][0], GAIT[4][0]); let i = 0; while (i < 3 && v > GAIT[i + 1][0]) i++;
  const a = GAIT[i], b = GAIT[i + 1], t = (v - a[0]) / (b[0] - a[0]);
  return { stride: lerp(a[1], b[1], t), duty: lerp(a[2], b[2], t), lean: lerp(a[3], b[3], t) };
}

interface Foot { p: THREE.Vector3; a: THREE.Vector3; from: THREE.Vector3; to: THREE.Vector3; pitch: number; yaw: number; down: boolean; t: number }
/** Decides where two feet go. A foot on the ground stays exactly where it landed until it lifts. */
export class Biped {
  phase = 0; moving = false; feet: Foot[]; out: { p: THREE.Vector3; pitch: number; yaw: number; down: boolean }[]; drop = 0; bob = 0; /** Heels up, or toes up when negative, while standing. */ tip: [number, number] = [0, 0];
  onStep: (foot: number, speed: number) => void = () => {};
  constructor(public scale = 1, public half = 0.095) {
    const f = (): Foot => ({ p: new THREE.Vector3(), a: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), pitch: 0, yaw: 0, down: true, t: 1 });
    this.feet = [f(), f()]; this.out = this.feet.map((q) => ({ p: q.a, pitch: 0, yaw: 0, down: true }));
  }
  reset(pos: THREE.Vector3, yaw: number) { for (const [i, f] of this.feet.entries()) { this.rest(i, pos, yaw, f.p); f.down = true; f.t = 1; f.yaw = yaw; f.pitch = 0; } this.moving = false; }
  /** The floor itself has moved, with somebody on it. */
  lift(dy: number) { for (const f of this.feet) for (const p of [f.p, f.a, f.from, f.to]) p.y += dy; }
  private rest(i: number, pos: THREE.Vector3, yaw: number, out: THREE.Vector3) { const s = (i ? -1 : 1) * this.half * this.scale * 1.05; return out.set(pos.x + Math.cos(yaw) * s, pos.y, pos.z - Math.sin(yaw) * s); }
  update(dt: number, pos: THREE.Vector3, vx: number, vz: number, yaw: number, h: (x: number, z: number, y: number) => number) {
    const S = this.scale, v = Math.hypot(vx, vz) / S, dx = v > 0.01 ? vx / v / S : Math.sin(yaw), dz = v > 0.01 ? vz / v / S : Math.cos(yaw), g = gait(v), stride = g.stride * S, T = v > 0.05 ? stride / (v * S) : 1;
    const was = this.moving; this.moving = v > 0.22;
    if (this.moving && !was) { // lead with whichever foot is further behind
      const back = (f: Foot) => (f.p.x - pos.x) * dx + (f.p.z - pos.z) * dz; this.phase = back(this.feet[0]) < back(this.feet[1]) ? g.duty : g.duty + 0.5;
    }
    if (this.moving) this.phase = (this.phase + dt / T) % 1;
    let limit = 9; const nominal = 0.92 * S;
    for (const [i, f] of this.feet.entries()) {
      const lift0 = (0.07 + 0.052 * v) * S;
      if (this.moving) {
        const ph = (this.phase + i * 0.5) % 1;
        if (ph < g.duty) {
          if (!f.down) { f.down = true; f.p.copy(f.to); f.p.y = h(f.p.x, f.p.z, pos.y); f.yaw = yaw; this.onStep(i, v); }
          const q = ph / g.duty, strike = v < 5 ? -0.32 * (1 - smooth(0, 0.18, q)) : 0; f.pitch = strike + smooth(0.52, 1, q) * lerp(0.7, 1.0, clamp(v / 6));
          f.t = 1;
        } else {
          if (f.down) { f.down = false; f.from.copy(f.a); }
          const t = (ph - g.duty) / (1 - g.duty), left = (1 - ph) * T, ahead = stride * g.duty * 0.42; f.t = t;
          this.rest(i, pos, yaw, f.to); f.to.x += vx * left + dx * ahead; f.to.z += vz * left + dz * ahead; f.to.y = h(f.to.x, f.to.z, pos.y);
          const s = lerp(t, ease(t), 0.8); f.p.lerpVectors(f.from, f.to, s);
          f.p.y += Math.sin(Math.PI * t ** 0.8) * lift0 * (1 - 0.25 * t);
          f.pitch = lerp(lerp(0.8, 1.25, clamp(v / 7)), v < 5 ? -0.32 : 0.02, smooth(0.05, 0.85, t)); f.yaw += wrapPi(yaw - f.yaw) * Math.min(1, dt * 14);
        }
      } else {
        const r = this.rest(i, pos, yaw, new THREE.Vector3()), o = this.feet[1 - i];
        if (f.t >= 1) { // standing: shuffle only when the body has really left the foot behind
          if (!f.down) { f.down = true; }
          const off = Math.hypot(f.p.x - r.x, f.p.z - r.z); if ((off > 0.11 * S || Math.abs(wrapPi(yaw - f.yaw)) > 0.5) && (o.t >= 1 || !o.down || off > 0.5 * S)) { f.from.copy(f.p); f.t = 0; f.down = true; }
          f.pitch += (this.tip[i] - f.pitch) * Math.min(1, dt * 16); if (off < 0.02) f.p.y += (h(f.p.x, f.p.z, pos.y) - f.p.y) * Math.min(1, dt * 10);
        } else { f.t = Math.min(1, f.t + dt / 0.24); r.y = h(r.x, r.z, pos.y); f.p.lerpVectors(f.from, r, ease(f.t)); f.p.y += Math.sin(Math.PI * f.t) * 0.06 * S; f.pitch = 0.35 * Math.sin(Math.PI * f.t); f.yaw += wrapPi(yaw - f.yaw) * Math.min(1, dt * 14); if (f.t >= 1) { f.down = true; f.yaw = yaw; f.p.copy(r); this.onStep(i, 0.6); } }
      }
      limit = Math.min(limit, this.ankle(i, f, pos, yaw, h));
    }
    // pelvis: as high as the planted legs allow, with a little spring in the run
    this.bob = this.moving ? Math.cos((this.phase + 0.5 - g.duty * 0.5) * 4 * Math.PI) * -lerp(0.012, 0.045, clamp((v - 1.5) / 5)) * S : 0;
    this.sink(limit - nominal, dt); return g;
  }
  private sink(d: number, dt: number) { const want = Math.max(-0.55 * this.scale, Math.min(0, d)); this.drop = want < this.drop ? want : this.drop + (want - this.drop) * Math.min(1, dt * 12); }
  /** Works out where the ankle is for a foot, writes it down, and says how high the hips may be. */
  private ankle(i: number, f: Foot, pos: THREE.Vector3, yaw: number, h: (x: number, z: number, y: number) => number) {
    const S = this.scale, th = f.pitch, up = 0.09 * S, dy = th > 0 ? (-0.09 + 0.09 * Math.cos(th) + 0.13 * Math.sin(th)) * S : 0.05 * Math.sin(-th) * S, fz = th > 0 ? (0.13 + 0.09 * Math.sin(th) - 0.13 * Math.cos(th)) * S : 0; let limit = 9;
    // the ankle rides up and over the ball of the foot as the heel lifts
    const flat = f.down ? 1 : 0; f.a.set(f.p.x + Math.sin(f.yaw) * fz * flat, f.p.y + up + dy * flat, f.p.z + Math.cos(f.yaw) * fz * flat); if (!f.down) f.a.y = Math.max(f.a.y, h(f.p.x, f.p.z, pos.y) + up * 0.9);
    if (f.down || f.t > 0.72) { const hx = pos.x + Math.cos(yaw) * (i ? -1 : 1) * 0.092 * S, hz = pos.z - Math.sin(yaw) * (i ? -1 : 1) * 0.092 * S, d2 = (f.a.x - hx) ** 2 + (f.a.z - hz) ** 2, L = 0.826 * S; limit = f.a.y + Math.sqrt(Math.max(0.05, L * L - d2)) - pos.y + (f.down ? 0 : (1 - smooth(0.72, 1, f.t)) * 0.2); }
    const o = this.out[i]; o.pitch = f.pitch; o.yaw = f.yaw; o.down = f.down; return limit;
  }
  /** Fighting footwork: a foot stays nailed to its spot until its place in the stance has moved away from it, then gets there in one quick step. Spots are left, forward and turned out, in body space. */
  fight(dt: number, pos: THREE.Vector3, yaw: number, spots: [number, number, number][], h: (x: number, z: number, y: number) => number, quick = 0.13, loud = 2.2) {
    const S = this.scale, s = Math.sin(yaw), c = Math.cos(yaw); this.moving = false; this.bob = 0; let limit = 9;
    for (const [i, f] of this.feet.entries()) {
      const [x, z, turn] = spots[i], o = this.feet[1 - i], r = f.to; r.set(pos.x + (c * x + s * z) * S, 0, pos.z + (-s * x + c * z) * S); r.y = h(r.x, r.z, pos.y); const off = Math.hypot(f.p.x - r.x, f.p.z - r.z), ty = yaw + turn;
      if (f.t >= 1) { f.down = true; f.pitch += (this.tip[i] - f.pitch) * Math.min(1, dt * 16); if ((off > (loud > 1 ? 0.15 : 0.06) * S || Math.abs(wrapPi(ty - f.yaw)) > 0.6) && (o.t >= 1 || o.t > 0.6 || off > 0.42 * S)) { f.from.copy(f.p); f.t = 0; f.down = false; } else if (off < 0.05) f.p.y += (h(f.p.x, f.p.z, pos.y) - f.p.y) * Math.min(1, dt * 10); }
      if (f.t < 1) { f.t = Math.min(1, f.t + dt / quick); f.p.lerpVectors(f.from, r, ease(f.t)); f.p.y += Math.sin(Math.PI * f.t) * 0.085 * S; f.pitch = 0.5 * Math.sin(Math.PI * f.t); f.yaw += wrapPi(ty - f.yaw) * Math.min(1, dt * 24); if (f.t >= 1) { f.down = true; f.yaw = ty; f.p.copy(r); f.pitch = 0; this.onStep(i, loud); } }
      limit = Math.min(limit, this.ankle(i, f, pos, yaw, h));
    }
    this.sink(limit - 0.92 * S, dt);
  }
}
