import * as THREE from 'three';
import { emit, G } from '../core/g';
import { inp } from '../core/input';
import { clamp, lerp, smooth, TAU } from '../core/math';
import { settings } from '../core/settings';
import { U } from '../render/uniforms';
import type { Feeling, Human, Pose } from '../actors/human';
import { blocked, groundAt } from '../world/colliders';
import { hold } from './interact';
import { floor, surface, type Act, type Giant, type V3 } from './giants';
import { stage as loft } from './stage';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A = V(), B = V(), UP = V(0, 1, 0);
export type Beat = 'off' | 'offer' | 'cut' | 'rise' | 'top' | 'dive' | 'hit' | 'land' | 'pat';
/** How high one has to go to come down like that. */
const HIGH = 17, /** …and under a roof. */ ROOF = 10;
/**
 * The last word in an argument with something the size of a house: a look, a leap against the sun, and an umbrella coming
 * down like the lid on a teapot. Everything here is paced in real seconds; the picture is cut like a film.
 */
export class Finale {
  st: Beat = 'off'; t = 0; g: Giant | null = null; um: 'hand' | 'over' | 'lance' | 'back' = 'hand'; open = 0; mood: Feeling = 'firm'; /** Air rushing past whoever is falling. */ rush = V(); /** Seconds the offer stands. */ readonly patience = 4;
  private q = 0; private shot = { pos: V(), look: V(), fov: 40 }; private from = V(); private top = V(); private hit = V(); private dir = V(); private side = V(); private low = 0; /** How far to the side one stands, so that there is room for a second person who has the same idea. */ private apart = 0;
  get on() { return this.st !== 'off'; }
  private go(b: Beat) { this.st = b; this.t = 0; this.q = 0; }
  private *wait(sec: number, f?: (q: number, dt: number) => void): Act { let t = 0; while (t < sec) { const dt: number = yield; t += dt; this.t += dt; this.q = Math.min(1, t / sec); f?.(this.q, dt); } }
  /** Everything as it was, whatever was going on. */
  stop() { if (!this.on) return; const P = G.player, F = G.r.fx; this.st = 'off'; this.g = null; F.manga.value.x = 0; F.flash.value = 0; F.speed.value = 0; this.rush.set(0, 0, 0); G.brolly.spin = 0; hold('finale', false); P.frozen = false; if (P.state === 'finale') { const y = groundAt(P.pos.x, P.pos.z, P.pos.y).y; P.stand(P.pos.x, P.pos.z, y); } emit('giant', null, 'over'); }
  /** Dry ground near a spot, at about this distance from the giant, with nothing in front of the camera: the best there is, and rather this side than that. */
  private spot(g: Giant, a: number, l: number, o: V3) {
    if (loft.on) { /* somewhere on the terrace that is not somebody's doorstep */ let most = -1e9; for (let i = 0; i < 24; i++) { const q = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.27, x = g.pos.x + Math.sin(q) * l, z = g.pos.z + Math.cos(q) * l, [u, w] = G.tower.into(x, z), k = -Math.max(0, Math.hypot(u, w) - loft.r + 1.2) * 5 - Math.max(0, -11.5 - w) * 5 - i; if (k > most) { most = k; o.set(x, loft.y, z); } } return o; }
    let best = -1; for (let i = 0; i < 16; i++) {
      const q = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.22, s = Math.sin(q), c = Math.cos(q), x = g.pos.x + s * l, z = g.pos.z + c * l, y = floor(x, z); if (!((G.iceY != null || y > U.uWater.value + 0.05) && G.terrain.normal(x, z, B).y > 0.8)) { if (best < 0) o.set(x, y, z); continue; }
      let free = 1; for (let f = 0; f <= 4.2 && free; f += 0.7) for (const w of [0, -1.1, 1.1, -2.1, 2.1]) if (blocked(x + s * f + c * w, y + 1.4, z + c * f - s * w, 0.3)) { free = 0; break; } const k = 1 + free * 40 - i; if (k > best) { best = k; o.set(x, y, z); } if (free) break;
    } return o;
  }

  /** No argument, then: a hand held out, and something very large thinking about it. */
  *meet(g: Giant): Act {
    const P = G.player; this.g = g; this.go('pat'); hold('finale', true); P.frozen = true; this.um = 'back'; this.open = 0; this.dir.copy(P.pos).sub(g.pos).setY(0); if (this.dir.lengthSq() < 0.5) this.dir.set(Math.sin(g.yaw), 0, Math.cos(g.yaw)); this.dir.normalize(); G.giants.settle(g); G.giants.two.scene(g, 'met', Math.atan2(this.dir.x, this.dir.z)); this.apart = 0; emit('giant', g, 'open', g.pos); yield* this.pat(g); this.over(g, true);
  }
  *film(g: Giant, from?: number): Act {
    const two = G.giants.two; two.nudged = false; this.apart = 0; const P = G.player, h: Human = P.human, S = this.shot, cam = G.cam, first = !g.won, fx = G.fx, calm = settings.reduceMotion, F = G.r.fx; this.g = g; this.go('offer'); hold('finale', true); P.frozen = true; this.mood = 'firm'; G.brolly.freeze(0.14, 0.55);
    // ---- on its knees, or whatever it has: would anybody care to have the last word?
    this.dir.copy(P.pos).sub(g.pos).setY(0); if (this.dir.lengthSq() < 0.5) this.dir.set(Math.sin(g.yaw), 0, Math.cos(g.yaw)); this.dir.normalize(); this.side.set(this.dir.z, 0, -this.dir.x); const lay = (push: number) => { S.pos.copy(P.pos).addScaledVector(this.dir, 3.5 - push).addScaledVector(this.side, 1.25); S.pos.y = Math.max(P.pos.y + 0.85, floor(S.pos.x, S.pos.z) + 0.45); g.face(A); S.look.copy(P.pos).setY(P.pos.y + 1.1).lerp(A, 0.42); S.fov = 48; }; lay(0); cam.to(S, 0.9);
    yield* this.wait(0.55, (q) => lay(q * 0.2)); emit('giant', g, 'offer', g.pos, this.patience); inp.take('attack'); inp.take('act'); let taken = false;
    while (this.t < this.patience + 0.55 && !taken) { const dt: number = yield; this.t += dt; lay(0.2 + this.t * 0.16); taken = inp.take('attack') || inp.take('act') || inp.take('jump') || two.nudged; } if (!two.nudged) two.scene(g, 'take'); /* one for both, and both for one */
    // ---- a look
    this.go('cut'); emit('giant', g, 'cut', P.pos); two.scene(g, 'cut'); this.spot(g, from ?? Math.atan2(this.dir.x, this.dir.z), 9.5, this.from); this.dir.copy(this.from).sub(g.pos).setY(0).normalize(); this.side.set(this.dir.z, 0, -this.dir.x); if (two.on && G.both.waits) { this.apart = two.led ? 0.85 : -0.85; this.from.addScaledVector(this.side, this.apart); this.from.y = floor(this.from.x, this.from.z); this.side.multiplyScalar(-Math.sign(this.apart)); /* whoever is beside one is on the side the picture is taken from */ } const facing = Math.atan2(-this.dir.x, -this.dir.z); P.place(this.from.x, this.from.z, facing, this.from.y); P.frozen = true; P.set('finale'); h.look = null; this.mood = 'firm'; h.feel('firm'); this.um = 'hand'; this.open = 0; this.rush.copy(this.dir).multiplyScalar(7).addScaledVector(this.side, 3); g.set('last', g.awe());
    const close = (k: number) => { h.eyes(A); h.facing(B); S.pos.copy(A).addScaledVector(B, 0.86 - 0.12 * k); S.pos.x += this.side.x * 0.12; S.pos.z += this.side.z * 0.12; S.pos.y -= 0.01; S.look.copy(A).addScaledVector(UP, -0.022); S.fov = 21; }; close(0); cam.to(S, 0); let glint = false;
    yield* this.wait(1.45, (q) => { close(q); if (!glint && q > 0.62) { glint = true; emit('giant', g, 'glint', h.eyes(A).addScaledVector(this.side, -0.05)); this.mood = 'smug'; } });
    // ---- up
    this.go('rise'); emit('giant', g, 'launch', P.pos); g.face(this.hit); const near = clamp(Math.hypot(this.hit.x - this.from.x, this.hit.z - this.from.z) - 4.5, 0, 5); this.top.copy(this.from).addScaledVector(this.dir, -near * 0.6).setY(this.from.y + (loft.on ? ROOF : HIGH)); this.mood = 'firm'; let up = false;
    S.pos.copy(this.from).addScaledVector(this.dir, 3.6).addScaledVector(this.side, -1.9); S.pos.y = floor(S.pos.x, S.pos.z) + 0.42; S.look.copy(this.from).setY(this.from.y + 1.1); S.fov = 62; cam.to(S, 0);
    yield* this.wait(1.05, (q, dt) => {
      const e = clamp((q - 0.2) / 0.8), k = 1 - (1 - e) ** 2.6; if (e > 0 && !up) { up = true; emit('giant', g, 'leap', this.from); if (!calm) cam.shakeAmt = 1.1; fx.burst(26, { x: this.from.x, y: this.from.y + 0.2, z: this.from.z, size: 0.6, grow: 2, life: 0.9, hex: g.dust, a: 0.8, vy: 1, drag: 2.4 }, 0.4, 7); for (let i = 0; i < 3; i++) fx.add({ x: this.from.x, y: this.from.y + 0.16 + i * 0.5, z: this.from.z, size: 0.5, grow: 9 - i * 2, life: 0.4 + i * 0.06, kind: 7, hex: '#fff4c8', a: 1, wind: 0, drag: 0 }); }
      P.pos.lerpVectors(this.from, this.top, k); S.look.lerp(A.copy(P.pos).setY(P.pos.y + 0.7), 1 - Math.exp(-11 * dt)); S.pos.y = floor(S.pos.x, S.pos.z) + 0.42 + 6.5 * k * k; S.fov = lerp(62, 38, k); this.rush.set(0, -26 * (1 - e), 0); this.open = e > 0 ? 1 : 0; if (e > 0 && fx.rand() < dt * 70) { const a = fx.rand() * TAU, r = 0.4 + fx.rand(); fx.add({ x: P.pos.x + Math.cos(a) * r, y: P.pos.y + 1, z: P.pos.z + Math.sin(a) * r, vy: -9, size: 0.8, life: 0.2, kind: 8, hex: '#fff8dc', a: 0.8, wind: 0, drag: 0 }); }
    });
    // ---- there, for a moment, against the sun
    this.go('top'); emit('giant', g, 'apex', P.pos); const sun = A.copy(U.uSunDir.value).clone(), flat = Math.hypot(sun.x, sun.z) || 1, el = clamp(Math.asin(clamp(sun.y, -1, 1)), 0.2, 0.95); sun.set((sun.x / flat) * Math.cos(el), Math.sin(el), (sun.z / flat) * Math.cos(el)); const L = 14; S.fov = 17; let spark = false; /* two of them side by side, as the camera sees it */ const mid = this.top.clone().addScaledVector(this.side, Math.abs(this.apart)); if (this.apart) this.top.set(mid.x + (sun.z / Math.cos(el)) * this.apart, mid.y, mid.z - (sun.x / Math.cos(el)) * this.apart);
    yield* this.wait(1.0, (q, dt) => {
      P.pos.copy(this.top); P.pos.y += 0.5 * Math.sin(q * Math.PI * 0.5); S.look.set(mid.x, P.pos.y + 0.95, mid.z); S.pos.copy(S.look).addScaledVector(sun, -L + q * 1.6); if (this.t - dt <= 0) cam.to(S, 0); this.rush.set(0, 2, 0);
      if (!spark) { fx.add({ x: P.pos.x + sun.x * 3, y: P.pos.y + 0.95 + sun.y * 3, z: P.pos.z + sun.z * 3, size: 1.5, life: 1.05, kind: 2, hex: '#ffe2a0', a: 0.42, wind: 0, drag: 0 }); spark = true; } this.open = q < 0.4 ? 1 : 0;
    });
    // ---- and down, point first
    this.go('dive'); emit('giant', g, 'dive', P.pos); g.face(this.hit); this.um = 'lance'; this.open = 0; const a0 = P.pos.clone(), d = this.hit.clone().sub(a0), len = d.length(); d.normalize(); this.low = Math.atan2(-d.y, Math.hypot(d.x, d.z)); if (!calm) F.speed.value = 1.6; P.yaw = facing; let ring = 0;
    yield* this.wait(0.62, (q, dt) => {
      const k = q < 0.16 ? -0.02 * Math.sin((q / 0.16) * Math.PI) : ((q - 0.16) / 0.84) ** 1.7; g.face(this.hit); P.pos.lerpVectors(a0, B.copy(this.hit).addScaledVector(d, -1.5).addScaledVector(this.side, -Math.abs(this.apart) * 0.7), Math.max(0, k)); if (k < 0) P.pos.y += 0.3 * Math.sin((q / 0.16) * Math.PI); S.pos.copy(P.pos).addScaledVector(d, -lerp(3.4, 6.4, k)).addScaledVector(this.side, this.apart ? 0.85 : 1.7); S.pos.y += 1.5; S.look.copy(this.hit).lerp(P.pos, 0.25); S.fov = lerp(58, 84, k); if (this.t - dt <= 0) cam.to(S, 0); this.rush.copy(d).multiplyScalar(-24 * k);
      if ((ring -= dt) < 0 && k > 0) { ring = 0.16; fx.add({ x: P.pos.x + d.x * 1.9, y: P.pos.y + 0.9 + d.y * 1.9, z: P.pos.z + d.z * 1.9, vx: d.x * 5, vy: d.y * 5, vz: d.z * 5, size: 0.35, grow: 6, life: 0.26, kind: 6, hex: '#ffd36a', a: 0.9, wind: 0, drag: 0 }); } for (let i = 0; i < 3; i++) { const a = fx.rand() * TAU, r = i ? 0.5 + 0.9 * fx.rand() : 0.15; fx.add({ x: P.pos.x + d.x * 1.6 + Math.cos(a) * r, y: P.pos.y + 0.9 + d.y * 1.6, z: P.pos.z + d.z * 1.6 + Math.sin(a) * r, vx: -d.x * (i ? 14 : 3), vy: -d.y * (i ? 14 : 3), vz: -d.z * (i ? 14 : 3), size: i ? 0.8 : 0.42, life: i ? 0.13 : 0.10, kind: i ? 8 : 1, hex: i ? '#fff3cf' : '#ffb04a', a: i ? 0.8 : 0.7, wind: 0, drag: 1 }); }
    }); void len;
    // ---- contact. For a moment there is only ink
    this.go('hit'); F.speed.value = 0; this.rush.set(0, 0, 0); G.giants.settle(g); g.hp = 0; g.flash = 0; S.pos.copy(this.hit).addScaledVector(this.side, 12.5).addScaledVector(this.dir, 4.5); S.pos.y = Math.max(surface(S.pos.x, S.pos.z) + 1.4, this.hit.y - 1.2); S.look.copy(this.hit).setY(this.hit.y - 0.2); S.fov = 38; cam.to(S, 0); emit('giant', g, 'impact', this.hit); const M = F.manga.value, at = V(); F.mangaC.value.set(g.hex);
    const burst = () => { const p = this.hit, y = surface(p.x, p.z); g.boom(); for (let i = 0; i < 34; i++) { const a = fx.rand() * TAU, b = fx.rand() * 1.3 - 0.2, sp = 9 + 13 * fx.rand(); fx.add({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * Math.cos(b) * sp, vy: Math.sin(b) * sp, vz: Math.sin(a) * Math.cos(b) * sp, size: 0.6 + 0.6 * fx.rand(), life: 0.3 + 0.25 * fx.rand(), kind: 8, hex: i % 3 ? '#ffe49a' : '#ffffff', drag: 2, wind: 0 }); } fx.add({ x: p.x, y: p.y, z: p.z, size: 1.5, grow: 44, life: 0.2, kind: 6, hex: '#fff4cf', a: 1, wind: 0, drag: 0 }); fx.add({ x: p.x, y: p.y, z: p.z, size: 2.6, grow: 4, life: 0.5, kind: 5, hex: '#ffe07a', a: 1, wind: 0, drag: 0 }); fx.add({ x: g.pos.x, y: y + 0.3, z: g.pos.z, size: 1, grow: 22, life: 0.9, kind: 7, hex: '#ffe49a', a: 0.8, wind: 0, drag: 0 }); };
    let shown = false; yield* this.wait(calm ? 0.45 : 0.62, (q) => {
      P.pos.copy(this.hit).addScaledVector(d, -1.35).addScaledVector(this.side, -Math.abs(this.apart) * 0.7); if (!calm) { const f = this.t; at.copy(this.hit).project(G.r.camera); F.mangaP.value.set(at.x * 0.5 + 0.5, at.y * 0.5 + 0.5); M.set(f < 0.44 ? 1 : 0, f < 0.16 ? 0 : 1, Math.floor(f / 0.07), 0); /* once dark, once light, and out through the light: more would flicker */ } if (this.t > (calm ? 0.1 : 0.44) && !shown) { shown = true; F.flash.value = calm ? 0.25 : 0.9; burst(); emit('giant', g, 'boom', this.hit); if (!calm) cam.shakeAmt = 2.4; } if (shown) F.flash.value *= 0.86; void q;
    }); M.x = 0; F.flash.value = 0; g.set('last', g.fall());
    // ---- nobody looks round at explosions
    this.go('land'); two.scene(g, 'land'); emit('giant', g, 'land', this.from); this.um = 'hand'; this.open = 0; P.yaw = facing + Math.PI; this.mood = 'firm'; const past = this.from.clone().addScaledVector(this.dir, 0.4); past.y = floor(past.x, past.z); S.pos.copy(past).addScaledVector(this.dir, 3.5).addScaledVector(this.side, 1.0); S.pos.y = Math.max(past.y, floor(S.pos.x, S.pos.z)) + 0.9; S.look.copy(past).setY(past.y + 1.15).addScaledVector(this.dir, -1.2).addScaledVector(this.side, 0.95); S.fov = 47; cam.to(S, 0); let puff = 0;
    const done = first ? 2.7 : 2.5; let bang = false; yield* this.wait(done, (q, dt) => {
      const e = 1 - (1 - clamp(this.t / 0.5)) ** 3; P.pos.copy(past).addScaledVector(this.dir, -3.4 * (1 - e)); P.pos.y = floor(P.pos.x, P.pos.z); if (e < 0.97 && (puff -= dt) < 0) { puff = 0.03; fx.burst(2, { x: P.pos.x, y: P.pos.y + 0.12, z: P.pos.z, size: 0.35, grow: 1.4, life: 0.6, hex: g.dust, a: 0.7, vy: 0.9, drag: 2 }, 0.3, 1.6); } S.pos.addScaledVector(this.dir, -dt * 0.10);
      if (!bang && this.t > 0.95) { bang = true; g.boom(0.7); emit('giant', g, 'encore', g.pos); if (!calm) cam.shakeAmt = 0.9; const w = g.face(A); for (let i = 0; i < 46; i++) { const a = fx.rand() * TAU, sp = 3 + 7 * fx.rand(); fx.add({ x: w.x, y: w.y + 0.6, z: w.z, vx: Math.cos(a) * sp, vy: 5 + 7 * fx.rand(), vz: Math.sin(a) * sp, g: 7, size: 0.22 + 0.2 * fx.rand(), life: 2.4, kind: i % 3 ? 4 : 5, hex: ['#ffd84f', '#ff8a5a', '#fff6d8', '#8beaf8', '#ffb3c7'][i % 5], a: 1, drag: 1.5, spin: 4 }); } }
      if (this.t > 1.0) { this.open = 1; this.mood = 'smug'; } void q;
    }); emit('giant', g, 'damai', g.pos);
    // ---- and no hard feelings
    two.scene(g, 'friend', first); if (first) yield* this.pat(g); else g.set('friend'); this.over(g, first);
  }
  private *pat(g: Giant): Act {
    const P = G.player, S = this.shot, cam = G.cam, fx = G.fx; P.set('finale');
    {
      const M = g.meets; this.go('pat'); g.set('friend'); g.settle(); this.um = 'back'; this.open = 0; this.mood = 'happy'; const seat = () => { g.nose(A); B.set(Math.sin(g.yaw), 0, Math.cos(g.yaw)); P.pos.copy(A).addScaledVector(B, M.gap).setY(0); P.pos.x += Math.cos(g.yaw) * this.apart * 0.6; P.pos.z -= Math.sin(g.yaw) * this.apart * 0.6; P.pos.y = floor(P.pos.x, P.pos.z); P.yaw = g.yaw + Math.PI; }; g.yaw = Math.atan2(this.dir.x, this.dir.z); g.vx = g.vz = 0; g.ease(); seat();
      this.side.set(Math.cos(g.yaw), 0, -Math.sin(g.yaw)); if (this.apart < 0) this.side.multiplyScalar(-1); const frame = () => { S.pos.copy(P.pos).addScaledVector(this.side, M.cam[0]).addScaledVector(B.set(Math.sin(g.yaw), 0, Math.cos(g.yaw)), M.cam[1]); S.pos.y = Math.max(P.pos.y + M.cam[2], floor(S.pos.x, S.pos.z) + 0.6); S.look.copy(P.pos).addScaledVector(B, -M.look[0]).setY(P.pos.y + M.look[1]); S.fov = M.fov; }; frame(); cam.to(S, 0); emit('giant', g, 'pat', P.pos); let k = 0;
      yield* this.wait(3.4, (q, dt) => { seat(); if ((k -= dt) < 0) { k = 0.22; g.nose(A); fx.add({ x: A.x + (fx.rand() - 0.5) * 1.6, y: A.y + 0.5 + fx.rand() * 0.6, z: A.z + (fx.rand() - 0.5) * 1.6, vy: 0.7, size: 0.2, life: 1.1, kind: fx.rand() < 0.5 ? 4 : 5, hex: fx.rand() < 0.5 ? '#ff9ab0' : '#ffe08a', a: 1, wind: 0.2, drag: 0.6, spin: 1 }); } if (q > 0.35 && G.giants.skip) this.q = 1; });
    }
  }
  private over(g: Giant, first: boolean) {
    const P = G.player, cam = G.cam, p = P.pos; this.st = 'off'; this.g = null; P.stand(p.x, p.z, p.y); G.brolly.spin = 0; hold('finale', false); P.frozen = false; cam.yaw = P.yaw + Math.PI + 0.4; cam.pitch = 0.18; cam.to(null, 1.3); G.brolly.cups = 5; emit('cups', 5); emit('giant', g, 'friend', g.pos, first);
  }

  // -------------------------------------------------------------------------------------------- what the person does
  pose(p: Pose, h: Human, dt: number): number {
    const t = this.t, q = this.q, B0 = G.brolly, c = G.time; void h; void dt; p.gl = p.gr = 1; let k = 16;
    switch (this.st) {
      case 'cut': { p.y = -0.17; p.pitch = 0.16; p.spine = 0.10; p.twist = -0.55; p.yaw = -0.35; p.headY = 0.80; p.headP = -0.10; p.hr.set(-0.30, -0.30, -0.20); p.er.set(-0.8, 0.2, -0.6); p.hl.set(0.10, -0.30, 0.24); p.fl.set(0.16, 0, 0.34); p.fr.set(-0.20, 0, -0.30); p.kl = 0.5; B0.az = -2.5; B0.el = -0.12; k = 30; break; }
      case 'rise': { const e = smooth(0.16, 0.24, q); p.gl = 0.2; if (e <= 0) { p.y = -0.44; p.pitch = 0.42; p.spine = 0.35; p.headP = -0.55; p.hr.set(-0.30, -0.42, -0.10); p.hl.set(0.34, -0.42, -0.05); p.fl.set(0.15, 0, 0.12); p.fr.set(-0.15, 0, -0.08); p.kl = p.kr = 0.5; B0.az = -2.6; B0.el = -0.3; this.um = 'hand'; k = 34; } else { this.um = 'over'; p.fs = 1; p.pitch = -0.10; p.spine = -0.10; p.headP = -0.45; p.hr.set(-0.02, 0.53, 0.05); p.er.set(-1, -0.1, 0.1); p.hl.set(0.34, -0.34, 0.02); p.fl.set(0.10, 0.05, -0.10); p.fr.set(-0.10, 0.34, 0.12); p.tl = 1.0; p.tr = 1.0; k = 26; } break; }
      case 'top': { // over backwards once, and then very still
        const f = smooth(0, 0.46, q), s = smooth(0.42, 0.62, q); p.fs = 1; this.um = q < 0.42 ? 'over' : 'hand'; p.pitch = -TAU * f; if (q < 0.46) h.pose.pitch = p.pitch; else { p.pitch = 0.10 * s; if (h.pose.pitch < -3) h.pose.pitch += TAU; } p.spine = lerp(0.55, -0.16, s); p.headP = lerp(0.3, 0.28, s); p.twist = -0.55 * s; p.hr.set(lerp(-0.05, -0.20, s), lerp(0.46, 0.50, s), lerp(0.10, -0.06, s)); p.er.set(-1, 0.1, -0.2); p.hl.set(lerp(0.14, 0.42, s), lerp(-0.20, 0.12, s), lerp(0.34, 0.30, s)); p.gl = lerp(1, 0.02, s); p.fl.set(0.10, lerp(0.42, 0.46, s), lerp(0.24, 0.26, s)); p.fr.set(-0.10, lerp(0.40, 0.03, s), lerp(0.2, -0.16, s)); p.kl = 0.35; p.tl = 0.7; p.tr = 1.1; B0.az = lerp(-2.4, -0.2, smooth(0.5, 0.85, q)); B0.el = lerp(1.2, 0.62, s); k = q < 0.46 ? 40 : 18; break; }
      case 'dive': case 'hit': { p.fs = 1; p.pitch = Math.PI / 2 + this.low - 0.1; p.spine = -0.10; p.headP = -0.62; p.hr.set(-0.04, 0.53, 0.06); p.hl.set(0.05, 0.47, 0.08); p.er.set(-1, 0, 0.1); p.el.set(1, 0, 0.1); p.fl.set(0.08, 0.04 + 0.02 * Math.sin(c * 30), -0.06); p.fr.set(-0.08, 0.20, 0.06); p.tl = p.tr = 1.2; if (t < 0.05 && this.st === 'dive') h.pose.pitch = 1.0; k = 24; break; }
      case 'land': { const d = smooth(0.62, 1.0, t), o = smooth(1.0, 1.3, t); p.gl = 0.25; if (d < 1 && o === 0) { p.y = lerp(-0.50, -0.05, d); p.pitch = lerp(0.52, 0.02, d); p.spine = lerp(0.36, 0, d); p.headP = lerp(-0.42, 0.10, d); p.twist = lerp(-0.3, 0, d); p.hl.set(lerp(0.20, 0.22, d), lerp(-0.62, -0.46, d), lerp(0.30, 0.06, d)); p.hr.set(lerp(-0.52, -0.30, d), lerp(0.02, -0.30, d), lerp(-0.28, 0.12, d)); p.er.set(-0.6, 0.3, -0.6); p.fl.set(0.20, 0, lerp(0.34, 0.06, d)); p.fr.set(lerp(-0.24, -0.11, d), 0, lerp(-0.42, -0.06, d)); p.kl = p.kr = 0.6; B0.az = lerp(-2.0, -0.7, d); B0.el = lerp(0.35, 0.1, d); } else { // parasol on the shoulder, and not a hair out of place
          const s = Math.sin(c * 1.6) * 0.01; p.y = -0.02 + s; p.x = 0.02; p.roll = -0.03; p.spine = -0.02; p.headP = 0.06; p.headR = -0.09; p.headY = -0.14; p.hr.set(-0.13, -0.10 + s, 0.20); p.er.set(-0.7, -0.6, -0.1); p.hl.set(0.21, -0.23, 0.02); p.el.set(1, -0.2, -0.5); p.wl = 0.6; p.fl.set(0.12, 0, 0.10); p.fr.set(-0.10, 0, -0.04); B0.az = lerp(-0.7, -2.75, o); B0.el = lerp(0.1, 0.92, o); } k = t < 0.1 ? 60 : 15; break; }
      case 'pat': { if (this.g?.id === 'halcyon') { const e = smooth(0.55, 0.85, t), n = smooth(1.0, 1.25, t); p.y = -0.01; p.spine = 0.06; p.headP = -0.30; p.twist = 0.18 * e; p.hr.set(lerp(-0.24, -0.05, e), lerp(-0.42, 0.02, e), lerp(0.06, 0.55, e) - 0.05 * n); p.er.set(-0.8, -0.5, -0.2); p.hl.set(0.22, -0.23, 0.02); p.el.set(1, -0.2, -0.5); p.wl = 0.6; p.gr = 1; p.gl = 0.2; p.fl.set(0.12, 0, 0.16); p.fr.set(-0.11, 0, -0.12); k = 15; break; }
        const s = Math.sin(t * 5.2); p.y = -0.01; p.pitch = 0.05; p.spine = 0.10; p.headP = -0.16; p.headR = 0.08; p.hr.set(-0.10, 0.08 + 0.045 * s, 0.47); p.er.set(-0.6, -0.8, 0); p.hl.set(0.12, 0.02 - 0.03 * s, 0.44); p.el.set(0.6, -0.8, 0); p.gl = p.gr = 0.05; p.fl.set(0.10, 0, 0.12); p.fr.set(-0.11, 0, -0.10); k = 14; break; }
    }
    return k;
  }
}
