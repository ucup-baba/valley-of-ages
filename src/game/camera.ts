import * as THREE from 'three';
import { G } from '../core/g';
import { clamp, damp, dampAngle, ease, lerp, Spring, wrapPi } from '../core/math';
import { inp } from '../core/input';
import { settings } from '../core/settings';
import { U } from '../render/uniforms';
import { blocked, groundAt } from '../world/colliders';
import { stage } from './stage';

type V = THREE.Vector3; const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const BIG = V3();
export interface Shot { pos: V; look: V; fov?: number }

/** Third-person camera: orbits, follows, keeps out of walls, and frames conversations. */
export class Cam {
  yaw = 0; pitch = 0.2; dist = 5.6; focus = V3(0, 4, 0); private cur = 5.6; private idle = 9; private fov = 52; shakeAmt = 0; private bump = new Spring(0, 3, 0.35); private wide = 1; /** How much a giant is in the picture, and how tall it stands. */ private high = 0; private tall = 0; private peep = 0;
  /** When set, the camera goes to this shot instead of following. `blend` runs 0..1. */
  shot: Shot | null = null; private blend = 0; private from: Shot; private rate = 1.4;
  private look = V3();
  to(s: Shot | null, seconds = 1) {
    const c = G.r.camera as THREE.PerspectiveCamera; this.from = { pos: c.position.clone(), look: this.look.clone(), fov: c.fov }; this.rate = 1 / Math.max(0.001, seconds); this.blend = 0; this.shot = s;
    if (!s) this.snap(false);
  }
  /** Puts the orbit behind the player at once. */
  snap(hard = true) { const p = G.player; this.focus.copy(p.pos).add(V3(0, p.eye ?? 1.45, 0)); if (hard) { this.yaw = p.yaw + Math.PI; this.pitch = 0.2; this.cur = this.dist; this.shot = null; this.blend = 1; this.from = null; } }
  kick(v: number) { if (!settings.reduceMotion) this.bump.kick(-v); }
  update(dt: number) {
    const c = G.r.camera as THREE.PerspectiveCamera, p = G.player, tall = innerWidth / innerHeight < 0.8, baseFov = tall ? 62 : 52, free = G.mode === 'play' && !this.shot, big = free && G.giants?.on ? (G.giants.view(BIG) as V | null) : null; this.high = damp(this.high, big ? 1 : 0, 1.8, dt);
    if (free) {
      const sx = inp.lookX * settings.turn, sy = inp.lookY * settings.turn * (settings.invertY ? -1 : 1);
      if (sx || sy) this.idle = 0; else this.idle += dt;
      this.yaw -= sx; this.pitch = clamp(this.pitch + sy, -0.85, 1.25); this.dist = clamp(this.dist * (1 + inp.zoom), 3.2, 12);
      if (inp.take('recenter')) { this.yaw = p.yaw + Math.PI + wrapPi(this.yaw - p.yaw - Math.PI) * 0.001; this.pitch = 0.2; }
      const sp = Math.hypot(p.vel.x, p.vel.z);
      const row = big ? { x: big.x, z: big.z } : G.foes?.busy ? G.foes.centre() : null; // in a scuffle the camera keeps the trouble in the picture, unhurriedly
      if (row && settings.camFollow && this.idle > 0.8) { const a = Math.atan2(p.pos.x - row.x, p.pos.z - row.z), off = wrapPi(a - this.yaw), far = Math.hypot(p.pos.x - row.x, p.pos.z - row.z); const side = Math.sign(off) || 1, want = Math.abs(off) > 0.52 ? off - side * 0.52 : Math.abs(off) < 0.3 ? off - side * 0.3 : 0; if (want && far > 1) this.yaw += clamp(want, -1.5, 1.5) * (1 - Math.exp(-(Math.abs(off) > 0.5 ? 1.5 : 2.2) * dt)); this.pitch = damp(this.pitch, big ? 0.13 : 0.3, 0.8, dt); }
      else if (settings.camFollow && this.idle > 1.1 && sp > 1 && p.state !== 'swing' && p.state !== 'hurt') {
        const behind = p.yaw + Math.PI, off = wrapPi(behind - this.yaw), k = clamp(sp / 7) * (Math.abs(off) > 2.5 ? 0.15 : 1) * (p.airborne ? 1.7 : 0.9);
        this.yaw = dampAngle(this.yaw, behind, k, dt); this.pitch = damp(this.pitch, p.state === 'dive' ? 0.42 : p.state === 'glide' ? 0.26 : G.mounts?.high ? 0.38 : 0.2, 0.5, dt);
      }
    }
    const eye = p.eye ?? 1.45, f = V3(p.pos.x, p.pos.y + eye, p.pos.z);
    this.focus.x = damp(this.focus.x, f.x, 16, dt); this.focus.z = damp(this.focus.z, f.z, 16, dt); this.focus.y = damp(this.focus.y, f.y, p.airborne ? 11 : 8, dt);
    if (this.focus.distanceTo(f) > 6) this.focus.copy(f);
    const sp = Math.hypot(p.vel.x, p.vel.y * 0.7, p.vel.z), fast = clamp((sp - 4) / 10), want = this.dist * lerp(1, 1.28, fast) * (p.camScale ?? 1) * (this.wide = damp(this.wide, big ? 1.55 : G.foes?.busy ? 1.16 : 1, 2, dt));
    const d = V3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    let ok = want; for (let s = 0.35; s < want + 0.2; s += 0.22) if (blocked(this.focus.x + d.x * s, this.focus.y + d.y * s, this.focus.z + d.z * s, 0.24, G.mounts?.high || G.giants?.on ? 1.1 : 0)) { ok = Math.max(0.55, s - 0.34); break; }
    if (stage.on) { const x = this.focus.x - stage.x, z = this.focus.z - stage.z, a = d.x * d.x + d.z * d.z, b = x * d.x + z * d.z, q = b * b - a * (x * x + z * z - stage.cam ** 2); if (a > 1e-4 && q > 0) ok = Math.min(ok, Math.max(1.2, (Math.sqrt(q) - b) / a)); }
    this.cur = ok < this.cur ? damp(this.cur, ok, 26, dt) : damp(this.cur, ok, 3.2, dt);
    const pos = this.focus.clone().addScaledVector(d, this.cur); pos.y = Math.max(pos.y, G.terrain.h(pos.x, pos.z) + 0.26); if (G.iceY != null) pos.y = Math.max(pos.y, G.iceY + 0.25); if (stage.on) pos.y = Math.max(pos.y, stage.y + 0.28);
    pos.y += this.bump.step(0, dt) * 0.12;
    const look = this.focus.clone(); if (this.pitch < 0) look.y = Math.max(look.y, pos.y + Math.tan(-this.pitch) * Math.hypot(look.x - pos.x, look.z - pos.z)); /* the ground is in the way of the camera, not of looking up */ if (this.high > 0.01) { if (big) this.tall = damp(this.tall, clamp(big.y - this.focus.y, 0, 9), 3, dt); look.y += this.tall * 0.30 * this.high; } let fov = baseFov + (settings.reduceMotion ? 0.3 : 1) * (fast * 6 + (p.state === 'dive' ? 5 : 0));
    this.blend = Math.min(1, this.blend + dt * this.rate); const k = ease(this.blend);
    if (this.shot) { const a = this.from; pos.copy(a.pos).lerp(this.shot.pos, k); look.copy(a.look).lerp(this.shot.look, k); fov = lerp(a.fov, (this.shot.fov ?? 40) * (tall ? 1.35 : 1), k); }
    else if (this.blend < 1 && this.from) { pos.lerpVectors(this.from.pos, pos, k); look.lerpVectors(this.from.look, look, k); fov = lerp(this.from.fov, fov, k); }
    if (this.shakeAmt > 0.001 && !settings.reduceMotion) { const t = G.real * 31; pos.add(V3(Math.sin(t * 1.3), Math.sin(t * 1.7 + 1), Math.sin(t * 1.1 + 2)).multiplyScalar(this.shakeAmt * 0.12)); this.shakeAmt = damp(this.shakeAmt, 0, 2.5, dt); }
    this.fov = this.shot || this.blend < 1 ? fov : damp(this.fov, fov, 4, dt); c.fov = this.fov; c.position.copy(pos); this.look.copy(look); this.peep = damp(this.peep, free && this.blend >= 1 && !G.eye ? (G.mounts?.high ? 3 : big || G.flight?.on || G.both?.steed.winged ? 1.9 : p.camScale > 1.1 ? 1.7 : 1.15) : 0, 5, dt); U.uPeep.value.set(p.pos.x, p.pos.y + eye * 0.6, p.pos.z, this.peep < 0.02 ? 0 : this.peep); c.up.set(0, 1, 0); c.lookAt(look);
  }
  /** A two-shot of the player and whoever is talking, from the side with the clearer view. */
  frameTalk(a: V, b: V, height = 1.5) {
    const m = a.clone().lerp(b, 0.5), d = b.clone().sub(a).setY(0), l = Math.max(1.3, d.length()); d.normalize(); const side = V3(d.z, 0, -d.x), R = Math.max(2.5, l * 1.25);
    let best: V, bs = -9;
    // an upright screen has no room for two abreast: look past the player's shoulder instead
    if (innerWidth / innerHeight < 0.8) { for (const s of [1, -1]) { const p = a.clone().addScaledVector(d, -2.05).addScaledVector(side, s * 0.98); p.y = Math.max(a.y + height * 1.12, G.terrain.h(p.x, p.z) + 0.8); let sc = p.distanceTo(G.r.camera.position) * -0.06 + (s > 0 ? 0.6 : 0); const q = b.clone().setY(b.y + height); for (let i = 1; i < 9; i++) { const w = p.clone().lerp(q, i / 10); if (blocked(w.x, w.y, w.z, 0.1)) sc -= 1; } if (sc > bs) { bs = sc; best = p; } } const look = a.clone().lerp(b, 0.86); look.y = b.y + height * 0.62; this.to({ pos: best, look, fov: 33 }, 0.9); return; }
    const beasts = (G.dynCols ?? []).filter((c: any) => c.r && Math.hypot(c.x - b.x, c.z - b.z) > 0.45 && Math.hypot(c.x - a.x, c.z - a.z) > 0.45), q = b.clone().setY(b.y + height);
    for (const s of [1, -1]) for (const t of [-0.55, -0.25, -0.95]) for (const up of [0, 0.7]) {
      const p = m.clone().addScaledVector(side, s * R).addScaledVector(d, t * R * 1.1); p.y = Math.max(m.y + height * 1.02 + up, G.terrain.h(p.x, p.z) + 1.05);
      let sc = p.distanceTo(G.r.camera.position) * -0.06 - up * 0.9 - (t < -0.9 ? 0.5 : 0) - (p.y < groundAt(p.x, p.z, p.y).y + 1 ? 3 : 0); for (let i = 1; i < 9; i++) { const w = p.clone().lerp(q, i / 10); if (blocked(w.x, w.y, w.z, 0.1)) sc -= 1; if (w.y < groundAt(w.x, w.z, w.y).y + 0.55) sc -= 0.4; for (const c of beasts) if (Math.hypot(c.x - w.x, c.z - w.z) < c.r + 0.16 && w.y < c.y1 + 0.35 && w.y > c.y0 - 0.2) sc -= 0.8; } if (sc > bs) { bs = sc; best = p; }
    }
    const look = m.clone().lerp(b, 0.28); look.y = lerp(a.y, b.y, 0.5) + height * 0.86; this.to({ pos: best, look, fov: 36 }, 0.9);
  }
}
