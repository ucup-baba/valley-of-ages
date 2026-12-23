import * as THREE from 'three';
import { G } from '../core/g';
import { clamp, damp, dampAngle, lerp, mixHex, smooth, TAU, wrapPi } from '../core/math';
import { rng } from '../core/rng';
import { heroPlain } from '../render/hero';
import { Rig } from './rig';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const E = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
export type Wing = 'bird' | 'ptero';
/** Shapes already made, by kind and colours: a flock wears one between them. */
const MADE = new Map<string, Rig>();
/** Something with two wings of two parts each. Span about 1 for a bird, 5 for a pterosaur. */
export class Flyer {
  rig: Rig; root: THREE.Group; pos = V(); vel = V(0, 0, 1); yaw = 0; roll = 0; pitch = 0; flap = 0; glide = 0; private t: number; perched = 0;
  constructor(public kind: Wing, public s = 1, seed = 1, hex = '#f7f3ea', tip = '#4a5560') {
    this.t = seed * 1.7; const P = kind === 'ptero', n = (this.rig = new Rig({ body: [0, 0, 0], head: [0, 0.03, P ? 0.42 : 0.16], tail: [0, 0, P ? -0.35 : -0.15], aL: [0.05, 0.03, 0], bL: [P ? 0.62 : 0.3, 0.03, 0], aR: [-0.05, 0.03, 0], bR: [P ? -0.62 : -0.3, 0.03, 0] })), g = n.geo, B = n.id, make = kind + hex + tip, like = MADE.get(make);
    if (like) { /* nothing to draw */ } else if (!P) {
      g.bone(B.body).set('fur', hex).surf(12, 12, (u, v) => { const a = u * TAU, z = lerp(-0.2, 0.17, v), r = 0.062 * Math.sin(Math.PI * clamp(v * 0.93 + 0.05)) ** 0.7; return V(Math.cos(a) * r, Math.sin(a) * r * 0.95, z); }, { close: true, flip: true, swap: true, us: 0.6, vs: 0.6 });
      g.bone(B.head).at(0, 0.03, 0.16, () => { g.ball(0.042, 0.042, 0.05, 10); g.set('bone', '#e2a13c').at(0, -0.004, 0.044, () => g.surf(7, 3, (u, v) => { const a = u * TAU, q = 0.014 * (1 - v); return V(Math.cos(a) * q, Math.sin(a) * q * 0.8 - v * v * 0.008, v * 0.05); }, { close: true, flip: true })); g.set('ceramic', '#1b1613'); for (const s of [1, -1]) g.at(s * 0.032, 0.012, 0.022, () => g.ball(0.006, 0.0075, 0.0075, 6)); });
      g.bone(B.tail).set('fur', tip); for (const f of [false, true]) g.surf(6, 2, (u, v) => V((u - 0.5) * lerp(0.03, 0.15, v), f ? -0.002 : 0.002, -0.15 - v * (0.15 - 0.035 * Math.abs(u - 0.5) * 2)), { flip: !f, swap: true, us: 0.5, vs: 0.4 });
      for (const s of [1, -1]) for (const f of [false, true]) g.surf(14, 5, (u, v) => { const x = lerp(0.03, 0.56, u), ch = lerp(0.15, 0.03, smooth(0.35, 1, u)) * (1 + 0.1 * Math.abs(Math.sin(u * 22)) * v), le = 0.06 * Math.sin(u * 2.4) - 0.09 * smooth(0.5, 1, u); return V(s * x, 0.03 + (f ? -0.004 : 0.004) + 0.012 * Math.sin(u * 3), le + 0.03 - v * ch); }, { flip: (s > 0) === f, us: 1.6, vs: 0.5, color: (u, v) => { g.set('fur', u > 0.78 || (v > 0.75 && u > 0.3) ? tip : hex); const L = s > 0 ? 'L' : 'R', k = smooth(0.42, 0.58, u); g.bone(u < 0.06 ? B.body : B['a' + L], B['b' + L], k); } });
    } else {
      const A = '#a8745a', M = '#d9a97f', D = '#63483f'; g.bone(B.body).set('scale', A).surf(16, 14, (u, v) => { const a = u * TAU, z = lerp(-0.42, 0.4, v), r = 0.13 * Math.sin(Math.PI * clamp(v * 0.9 + 0.06)) ** 0.75; return V(Math.cos(a) * r, Math.sin(a) * r, z); }, { close: true, flip: true, us: 1, vs: 1 });
      g.bone(B.head).at(0, 0.03, 0.42, () => { g.set('scale', A).ball(0.085, 0.09, 0.14, 12); g.set('bone', '#d9b778').at(0, -0.01, 0.08, () => { g.surf(10, 6, (u, v) => { const a = u * TAU, q = 0.05 * (1 - v) ** 0.8; return V(Math.cos(a) * q * 0.7, Math.sin(a) * q, v * 0.5); }, { close: true, flip: true }); }); g.set('scale', '#c2553c').surf(12, 5, (u, v) => { const a = u * TAU, q = 1 - v; return V(Math.cos(a) * 0.018 * q, 0.03 + v * 0.16 + Math.sin(a) * 0.05 * q, -0.06 - v * 0.34); }, { close: true }); g.set('ceramic', '#1a1210'); for (const s of [1, -1]) g.at(s * 0.068, 0.03, 0.05, () => g.ball(0.014, 0.018, 0.018, 8)); });
      g.bone(B.tail).set('scale', D).rod(V(0, 0, -0.35), V(0, -0.01, -0.75), 0.03, 0.008, 6); for (const s of [1, -1]) g.set('scale', A).rod(V(s * 0.06, -0.05, -0.34), V(s * 0.13, -0.08, -0.72), 0.03, 0.012, 6);
      for (const s of [1, -1]) { for (const f of [false, true]) g.surf(22, 6, (u, v) => { const x = lerp(0.04, 2.35, u ** 1.1), le = 0.16 * Math.sin(u * Math.PI * 0.75) - 0.32 * smooth(0.35, 1, u), ch = lerp(0.62, 0.02, smooth(0.0, 1, u) ** 0.8) * (1 - 0.13 * Math.sin(u * Math.PI * 3) ** 2); return V(s * x, 0.03 + (f ? -0.006 : 0.006) - 0.05 * Math.sin(v * Math.PI) * (1 - u), le - v * ch); }, { flip: (s > 0) === f, us: 5, vs: 1.4, color: (u, v) => { g.set('leather', mixHex(v < 0.12 ? A : M, D, 0.55 * smooth(0.75, 1, u) + 0.35 * smooth(0.7, 1, v))); const L = s > 0 ? 'L' : 'R', k = smooth(0.24, 0.32, u); g.bone(u < 0.03 ? B.body : B['a' + L], B['b' + L], k); } }); g.bone(B[s > 0 ? 'bL' : 'bR']).set('bone', '#e8d9b8').at(s * 0.64, 0.05, 0.2, () => g.lathe([[0.016, 0], [0, 0.07]], 5), 0, 1.2); }
    }
    n.finish(heroPlain(), P, like); if (!like) MADE.set(make, n); this.root = n.root; this.root.scale.setScalar(s);
  }
  /** Moves the wings and places the body; `eff` 0 glides, 1 beats hard. */
  update(dt: number, eff: number) {
    const P = this.kind === 'ptero', f = (P ? 0.62 : 3.1) * lerp(0.75, 1.25, eff) / Math.sqrt(P ? this.s : 1); this.t += dt * f; this.flap = damp(this.flap, eff, 2.4, dt); const c = this.t * TAU, A = lerp(P ? 0.05 : 0.08, P ? 0.55 : 0.95, this.flap), up = Math.sin(c) * A + lerp(0.12, 0.05, this.flap), out = Math.sin(c - 0.9) * A * 0.8 - lerp(0.1, 0.12, this.flap), R = this.rig, bob = -Math.cos(c) * 0.03 * this.flap * (P ? 2 : 1), fold = this.perched, el = P ? 0.57 : 0.25;
    this.root.position.copy(this.pos); this.root.quaternion.copy(E(-this.pitch, this.yaw, this.roll)); R.set('body', V(0, bob, 0), E(0, 0, 0)); R.set('head', V(0, 0.03 + bob, P ? 0.42 : 0.16), E(this.pitch * 0.5, 0, -this.roll * 0.4)); R.set('tail', V(0, bob, P ? -0.35 : -0.15), E(0.1 * Math.sin(c), 0, 0));
    for (const s of [1, -1]) { const L = s > 0 ? 'L' : 'R', a = lerp(up, 0.35, fold), b = lerp(up + out, -0.5, fold), qa = E(0, s * -fold * 1.2, s * a), sh = V(s * 0.05, 0.03 + bob, 0); R.set('a' + L, sh, qa); R.set('b' + L, V(s * el, 0, 0).applyQuaternion(qa).add(sh), E(0, s * (0.1 * this.flap - fold * 2.4), s * b)); }
  }
}
/** Seven birds that have somewhere to be, and will wait if you haven't quite caught up. */
export class Flock {
  birds: Flyer[] = []; group = new THREE.Group(); home = V(0, 22, 0); goal: THREE.Vector3 | null = null; private r = rng(31); private lead = V(20, 26, 0); private ph = 0; private a = 0; calling = 0;
  constructor(n: number, public kind: Wing, scale: number, hex: string, tip: string, public high = 24, public wide = 46) { for (let i = 0; i < n; i++) { const b = new Flyer(kind, scale * this.r.range(0.88, 1.12), i + 2, hex, tip); b.pos.set(this.r.range(-20, 20), high, this.r.range(-20, 20)); this.birds.push(b); this.group.add(b.root); } }
  update(dt: number, water: number) {
    this.ph += dt; const p = G.player.pos, L = this.lead, t = this.ph; let tx: number, ty: number, tz: number, sp = this.kind === 'ptero' ? 7.5 : 7;
    if (this.goal) { // guide: fly from the player towards the goal, circling back when they lag
      const g = this.goal, dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz) || 1, on = Math.min(d, 9 + 5 * Math.sin(t * 0.9)); const near = d < 14; tx = near ? g.x + Math.cos(t * 0.9) * 5 : p.x + (dx / d) * on + Math.sin(t * 0.7) * 2.5; tz = near ? g.z + Math.sin(t * 0.9) * 5 : p.z + (dz / d) * on + Math.cos(t * 0.6) * 2.5; ty = Math.max(G.terrain.h(tx, tz), water) + (near ? 4.2 : 5) + Math.sin(t) * 0.7; sp = 9.5;
    } else { this.a += (dt * sp) / this.wide; const w = this.wide * (0.8 + 0.25 * Math.sin(t * 0.07)); tx = Math.cos(this.a) * w + p.x * 0.35; tz = Math.sin(this.a) * w * 0.85 + p.z * 0.35; ty = this.high + Math.sin(t * 0.17) * 5 + Math.max(0, G.terrain.h(tx, tz) - 8) * 0.7; }
    L.set(damp(L.x, tx, 1.6, dt), damp(L.y, ty, 1.4, dt), damp(L.z, tz, 1.6, dt)); const N = this.birds.length;
    this.birds.forEach((b, i) => {
      const lead = this.birds[0], row = Math.ceil(i / 2), sd = i % 2 ? 1 : -1, k = this.kind === 'ptero' ? 5.5 : 1.15, cy = Math.cos(lead.yaw), sy = Math.sin(lead.yaw), ox = sd * row * k, oz = -row * k * 0.9, tgt = i ? V(L.x + cy * ox + sy * oz + Math.sin(t * 1.1 + i * 2) * 0.35 * k, L.y + Math.sin(t * 0.8 + i) * 0.35 * k, L.z - sy * ox + cy * oz + Math.cos(t * 0.9 + i * 3) * 0.35 * k) : L.clone();
      const d = tgt.sub(b.pos), far = d.length(), want = d.divideScalar(far || 1).multiplyScalar(clamp(far * 1.5, sp * 0.55, sp * 1.7)); for (let j = 0; j < N; j++) if (j !== i) { const q = b.pos.clone().sub(this.birds[j].pos), l = q.length(); if (l < k * 0.7 && l > 1e-3) want.addScaledVector(q, ((k * 0.7 - l) * 3) / l); }
      b.vel.lerp(want, 1 - Math.exp(-2.2 * dt)); b.pos.addScaledVector(b.vel, dt); const fl = Math.max(G.terrain.h(b.pos.x, b.pos.z), water) + 1.2; if (b.pos.y < fl) { b.pos.y = damp(b.pos.y, fl, 6, dt); b.vel.y = Math.max(0, b.vel.y); }
      const yaw = Math.atan2(b.vel.x, b.vel.z), dy = wrapPi(yaw - b.yaw); b.yaw = dampAngle(b.yaw, yaw, 5, dt); b.roll = damp(b.roll, clamp(-dy * 1.6, -0.9, 0.9), 4, dt); b.pitch = damp(b.pitch, clamp(b.vel.y / 9, -0.6, 0.6), 4, dt); b.update(dt, clamp(0.45 + b.vel.y * 0.22 + (Math.sin(t * 0.45 + i * 1.3) > 0.35 ? -0.4 : 0.15) + (far > 3 ? 0.35 : 0)));
    });
  }
}
