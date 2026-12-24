import * as THREE from 'three';
import { G, emit } from '../core/g';
import { clamp, damp, easeOutBack, lerp, Spring, TAU, wrapPi } from '../core/math';
import { rng } from '../core/rng';
import type { Human, Pose } from '../actors/human';
import { bowl, DRAUGHT, WIDE } from '../actors/umbrella';
import { U } from '../render/uniforms';
import { swell } from '../render/water';
import { groundAt, pushOut } from '../world/colliders';
import { drawn } from '../world/eraworld';
import type { Geo } from '../world/geo';
import type { Player } from './player';

type V3 = THREE.Vector3; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const REACH = 1.12, GRIP = 0.25, FLIP = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 8, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0))), UNFLIP = FLIP.clone().invert();

/** A paddle with a blade at each end, along x. It comes apart in three and lives in the bag. */
const paddle = (g: Geo) => {
  g.set('wood', '#a8683c').rod(V(-0.72, 0, 0), V(0.72, 0, 0), 0.0135, 0.0135, 10); g.set('leather', '#c2452f'); for (const s of [1, -1]) for (let i = 0; i < 4; i++) g.at(s * (GRIP + (i - 1.5) * 0.027), 0, 0, () => g.torus(0.0142, 0.0055, 12, 5), 0, 0, Math.PI / 2);
  for (const s of [1, -1]) {
    g.set('brass', '#e6b553').rod(V(s * 0.045, 0, 0), V(s * 0.085, 0, 0), 0.0165, 0.0165, 12); g.rod(V(s * 0.665, 0, 0), V(s * 0.735, 0, 0), 0.0175, 0.0165, 12);
    // a blade: slightly hollow on the side that pulls, with a rib down the middle
    const half = (u: number, w: number, d: number) => { const t = lerp(0.70, REACH, w), q = (t - 0.70) / (REACH - 0.70), wd = 0.098 * Math.min(1, Math.sin(Math.min(1, q * 1.75 + 0.10) * Math.PI / 2)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (q - 0.80) / 0.2) ** 2.4)), y = (u - 0.5) * 2; return V(s * t, y * wd, 0.018 * y * y * Math.sin(q * Math.PI) + d * (0.009 * (1 - y * y) * (1 - q * 0.6) + 0.0015)); };
    for (const d of [1, -1]) for (const [a, b, hex] of [[0, 0.30, '#2f7a96'], [0.30, 0.36, '#fff4d8'], [0.36, 0.78, '#f2ab3c'], [0.78, 0.84, '#fff4d8'], [0.84, 1, '#c2452f']] as const) g.set('wood', hex).surf(6, 4, (u, w) => half(u, lerp(a, b, w), d), { flip: d * s < 0, us: 0.4, vs: 0.5 });
  }
};

/** What the paddle has to know about whoever holds it. */
export interface Crew { human: Human; yaw: number; t: number; spd: number; vel: V3 }
/**
 * The umbrella upside down: a very small, very round boat. It floats as deep as the weight in it asks for, rocks and
 * drifts as anything round does, and is driven by a paddle, one side after the other.
 */
export class Skiff {
  /** The hull as it lies in the water. The crown is where the player is. */ q = new THREE.Quaternion(); tilt = new THREE.Quaternion(); wag = 0;
  private roll = new Spring(0, 0.78, 0.17); private pitch = new Spring(0, 0.82, 0.17); private heave = new Spring(0, 1.45, 0.24); private spin = 0; private stroke = 0; work = 0; private paddle: THREE.Group; private wet = [false, false];
  begin(P: Player) { this.spin = 0; this.work = 0; this.stroke = 0.02; this.heave.x = P.pos.y + DRAUGHT - U.uWater.value; this.heave.v = 2.2; this.roll.kick(1.6); this.pitch.kick(-1.2); this.wet = [false, false]; }
  step(dt: number, P: Player, I: { x: number; z: number; m: number }) {
    const { pos, vel } = P, go = I.m > 0.05, off = go ? wrapPi(Math.atan2(I.x, I.z) - P.yaw) : 0, water = U.uWater.value;
    // no keel: she turns readily, and goes on turning
    this.spin = damp(this.spin, go ? clamp(off * 2.6, -1.8, 1.8) : 0, go ? 4.6 : 1.1, dt); P.yaw += this.spin * dt;
    this.work = damp(this.work, go ? 0.55 + 0.45 * I.m : 0, go ? 5 : 3.2, dt); if (this.work > 0.03) this.stroke += dt * (0.42 + 0.34 * this.work) * Math.min(1, this.work * 4);
    const a = this.stroke * TAU, fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), bite = clamp((Math.abs(Math.sin(a)) - 0.3) / 0.7), push = this.work * (go ? clamp(Math.cos(off) * 1.4 + 0.15) : 0) * (1.1 + 2.9 * bite);
    const v = Math.hypot(vel.x, vel.z), drag = Math.exp(-(0.32 + 0.16 * v) * dt), W = U.uWind.value; vel.x = vel.x * drag + (fx * push + W.x * W.z * 0.05) * dt; vel.z = vel.z * drag + (fz * push + W.y * W.z * 0.05) * dt; vel.y = 0;
    const side = (vel.x * fz - vel.z * fx) * (1 - Math.exp(-1.5 * dt)); vel.x -= side * fz; vel.z += side * fx; P.current(dt);
    const px = pos.x, pz = pos.z; pos.x += vel.x * dt; pos.z += vel.z * dt; const ex = Math.hypot(pos.x, pos.z); if (ex > 119) { pos.x *= 119 / ex; pos.z *= 119 / ex; }
    // stones, piles and jetties, and the bank: a bump, and a rocking hull
    const wx = pos.x, wz = pos.z; if (pushOut(pos, WIDE - 0.06, water - DRAUGHT, water + 1.2, 0.12)) this.bump(P, pos.x - wx, pos.z - wz);
    const H = (x: number, z: number) => G.terrain.h(x, z), over = (b: number) => H(pos.x + Math.sin(b) * 0.5, pos.z + Math.cos(b) * 0.5) - water + 0.07; let hit = false;
    for (let i = 0; i < 6; i++) { // a bank is a slope: she is turned back down it, and may slip along it
      const b = (i / 6) * TAU + P.yaw, o = over(b); if (o <= 0) continue; hit = true; const X = pos.x + Math.sin(b) * 0.5, Z = pos.z + Math.cos(b) * 0.5, gx = (H(X + 0.15, Z) - H(X - 0.15, Z)) / 0.3, gz = (H(X, Z + 0.15) - H(X, Z - 0.15)) / 0.3, g = Math.hypot(gx, gz), nx = g < 0.05 ? -Math.sin(b) : -gx / g, nz = g < 0.05 ? -Math.cos(b) : -gz / g, k = Math.min(0.1, o / Math.max(g, 0.05)); pos.x += nx * k; pos.z += nz * k; this.bump(P, nx, nz);
    }
    if (hit) for (let i = 0; i < 6; i++) if (over((i / 6) * TAU + P.yaw) > 0.04) { pos.x = px; pos.z = pz; break; }
    // what the surface does under a flat round bottom, and what the crew does on top of it
    const x = pos.x, z = pos.z, here = swell(x, z), sx = (swell(x + 0.4, z) - swell(x - 0.4, z)) / 0.8, sz = (swell(x, z + 0.4) - swell(x, z - 0.4)) / 0.8, net = push - v * (0.32 + 0.16 * v);
    this.pitch.step(-(sx * fx + sz * fz) * 1.2 - net * 0.016 + 0.012, dt); this.roll.step((sx * fz - sz * fx) * 1.2 - Math.sin(a) * 0.055 * this.work + this.spin * (0.02 + v * 0.018), dt); this.wag = damp(this.wag, Math.cos(a) * 0.05 * this.work, 9, dt);
    const y = water + this.heave.step(here, dt) - DRAUGHT; pos.y = P.t < 0.5 ? damp(pos.y, y, 11, dt) : y; P.airborne = false; P.spd = Math.hypot(vel.x, vel.z);
    this.tilt.setFromEuler(new THREE.Euler(clamp(this.pitch.x, -0.2, 0.2), 0, clamp(this.roll.x, -0.2, 0.2), 'YXZ')); this.q.setFromAxisAngle(UP, P.yaw + this.wag).multiply(this.tilt);
    // ashore as soon as there is something to step on
    if ((go || P.spd > 0.6) && P.t > 0.4) {
      const a0 = go ? Math.atan2(I.x, I.z) : Math.atan2(vel.x, vel.z);
      for (const r of [0.85, 1.1]) for (const t of [0, 0.4, -0.4]) { const x = pos.x + Math.sin(a0 + t) * r, z = pos.z + Math.cos(a0 + t) * r, y = this.footing(x, z, water); if (y != null) { P.leapTo(V(x, y, z), a0 + t); return; } }
    }
  }
  /** How high one would stand at a place beside the boat, or null: under water, on something no wider than a post, or with a wall in the way. Any bank by the water can be scrambled up. */
  private footing(x: number, z: number, water: number): number | null {
    const at = groundAt(x, z, water + 0.6), y = at.y; if (y < water - 0.38 || y > water + 0.95) return null; let n = at.col ? 0 : 6; for (let i = 0; i < 6 && at.col; i++) { const a = (i / 6) * TAU; if (Math.abs(groundAt(x + Math.sin(a) * 0.34, z + Math.cos(a) * 0.34, water + 0.6).y - y) < 0.3) n++; }
    const q = { x, z }; return n < 4 || (pushOut(q, 0.24, y + 0.2, y + 1.5) && Math.hypot(q.x - x, q.z - z) > 0.1) ? null : y;
  }
  private bump(P: Player, nx: number, nz: number) {
    const l = Math.hypot(nx, nz); if (l < 1e-5) return; nx /= l; nz /= l; const n = -(P.vel.x * nx + P.vel.z * nz); if (n <= 0) return; P.vel.x += nx * n * 1.45; P.vel.z += nz * n * 1.45;
    if (n > 0.35) { const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw); this.pitch.kick((nx * fx + nz * fz) * -n * 0.5); this.roll.kick((nx * fz - nz * fx) * n * 0.5); emit('bump', P.pos, clamp(n / 3)); G.r.water.ripple(P.pos.x - nx * WIDE, P.pos.z - nz * WIDE, 0.6); }
  }
  /** Where the paddle ought to be, in the room of the person holding it: middle, and which way its left end points. */
  private hold(c: V3, d: V3) { const a = this.stroke * TAU, s = Math.sin(a), k = this.work, u = Math.abs(s); c.set(0.25 * s * k, lerp(0.53, 0.54 + 0.20 * u, k), 0.15 + 0.03 * k); d.set(1, 0, 0).applyEuler(new THREE.Euler(0, -Math.cos(a) * 0.52 * k, -s * 0.70 * k, 'YXZ')); }
  /** Sitting cross-legged behind the shaft, with the paddle over the knees. */
  pose(P: Pose, h: Human) {
    const T = this.tilt, a = this.stroke * TAU, s = Math.sin(a), k = this.work, seat = V(0, bowl(0.2) + 0.118, -0.18).applyQuaternion(T); P.fs = 0; P.x = seat.x; P.z = seat.z; P.y = seat.y - 0.96;
    P.pitch = -0.10 + this.pitch.x * 0.7 + 0.05 * k; P.roll = this.roll.x * 0.55; P.spine = 0.13 + 0.05 * k; P.twist = 0.20 * s * k; P.bend = 0.10 * s * k; P.headP = -0.02; P.headY = -P.twist * 0.7; P.headR = -P.roll * 0.6 - P.bend * 0.5; P.yaw = this.wag;
    for (const i of [0, 1]) { const sd = i ? -1 : 1, f = i ? P.fr : P.fl; f.set(sd * 0.085, 0, 0.15); f.y = bowl(Math.hypot(f.x, f.z) + 0.06) + 0.012; f.applyQuaternion(T); } P.kl = P.kr = 0.62; P.ku = 0.62; P.tl = P.tr = -0.30 + this.pitch.x; P.gl = P.gr = 0.96;
    const c = V(), d = V(), iq = h.back.quaternion.clone().invert(), o = V(), y = V(), z = V(); this.hold(c, d); c.applyQuaternion(T); d.applyQuaternion(T);
    for (const i of [0, 1]) {
      const sd = i ? -1 : 1, hand = i ? h.handR : h.handL, p = i ? P.hr : P.hl; o.set(-sd * 0.016, -0.052, 0.006).applyQuaternion(hand.quaternion); p.copy(c).addScaledVector(d, sd * GRIP).sub(o).sub(h.back.position).applyQuaternion(iq); p.y -= 0.15;
      // turn the fist until the shaft lies across the palm
      y.set(0, 1, 0).applyQuaternion(hand.quaternion); z.set(0, 0, 1).applyQuaternion(hand.quaternion); const e = d.clone().addScaledVector(y, -d.dot(y)).normalize(); if (e.dot(z) < 0) e.negate(); const w = Math.atan2(y.dot(z.clone().cross(e)), z.dot(e)); if (i) P.wr = clamp(h.pose.wr + w, -1.7, 1.7); else P.wl = clamp(h.pose.wl + w, -1.7, 1.7);
    }
    P.el.set(0.95, -0.28, -0.35); P.er.set(-0.95, -0.28, -0.35);
  }
  /** Where the umbrella's handle goes, so that the crown is under the crew. */
  place(at: V3, q: THREE.Quaternion, p: V3, scale: number, top: number) { q.copy(this.q).multiply(FLIP); p.set(0, -top * scale, 0).applyQuaternion(q).add(at); }
  /** After the body has moved: the paddle lies in both hands, and does to the water what paddles do. */
  after(P: Crew, dt: number, on: boolean) {
    if (!on) { if (this.paddle) this.paddle.visible = false; return; }
    if (!this.paddle) { this.paddle = drawn(paddle, rng(808)); G.r.scene.add(this.paddle); }
    const h = P.human, o = this.paddle, a = h.root.localToWorld(h.handL.position.clone()), b = h.root.localToWorld(h.handR.position.clone()), x = a.clone().sub(b).normalize(), f = V(Math.sin(P.yaw), 0, Math.cos(P.yaw)), z = f.addScaledVector(x, -f.dot(x)).normalize(), y = z.clone().cross(x);
    o.visible = h.root.visible; o.position.copy(a).lerp(b, 0.5); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); o.scale.setScalar(lerp(0.25, 1, easeOutBack(P.t / 0.45)));
    const water = U.uWater.value; for (const i of [0, 1]) {
      const t = V((i ? -1 : 1) * (REACH - 0.12), 0, 0).applyQuaternion(o.quaternion).add(o.position), inn = t.y < water + 0.02 && P.t > 0.4; if (inn === this.wet[i]) continue; this.wet[i] = inn;
      if (inn) { G.r.water.ripple(t.x, t.z, 0.52); emit('paddle', t.x, t.z, clamp(P.spd / 3)); } else { const F = G.fx; for (let n = 0; n < 7; n++) { const u = F.rand(), w = F.rand() * TAU; F.add({ x: t.x, y: water + 0.05 + u * 0.1, z: t.z, vx: Math.cos(w) * 0.35 - P.vel.x * 0.3, vy: 0.7 + u * 0.8, vz: Math.sin(w) * 0.35 - P.vel.z * 0.3, g: 9.5, size: 0.011 + 0.012 * F.rand(), life: 0.32 + 0.1 * u, kind: 3, hex: '#f2fbff', a: 0.85, drag: 0.1, wind: 0 }); } }
    }
  }
  /** Somebody else's boat: how it lies is told by the umbrella. */
  read(q: THREE.Quaternion) { this.q.copy(q).multiply(UNFLIP); }
  /** What the water has to keep out of. */
  hull(P: { vel: V3 }, umb: { group: THREE.Group; waterline(d: number): number; sides(s: number): Float32Array }, top: number, who = 0) {
    const g = umb.group, s = g.scale.x, up = V(0, -1, 0).applyQuaternion(g.quaternion), crown = V(0, top, 0).multiplyScalar(s).applyQuaternion(g.quaternion).add(g.position), d = U.uWater.value - crown.y, r = umb.waterline(d / s) * s;
    if (r < 0.05 || up.y < 0.6) return false; const R = (r * r + d * d) / (2 * d); G.r.water.float(crown.x + up.x * R, crown.z + up.z * R, r + 0.012, P.vel.x, P.vel.z, 'boat', who); G.r.water.keel(crown, up, umb.sides(s), who); return true;
  }
  /** For cloth: stay inside, and on top of the canopy. What flies over the edge may do so. */
  room(P: { pos: V3 }) { const at = P.pos, q = this.q.clone(), iq = q.clone().invert(), l = V(); return (p: V3, gap: number) => { l.copy(p).sub(at).applyQuaternion(iq); if (l.y > 0.42) return; const r = Math.hypot(l.x, l.z), m = 0.38; if (r > m) { l.x *= m / r; l.z *= m / r; } l.y = Math.max(l.y, bowl(Math.min(r, m)) + gap + 0.02); p.copy(l.applyQuaternion(q)).add(at); }; }
}
