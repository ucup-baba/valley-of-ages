import * as THREE from 'three';
import { emit, G } from '../core/g';
import { inp } from '../core/input';
import { clamp, damp, ease, lerp, smooth, TAU } from '../core/math';
import { save, touch, writeSave } from '../core/state';
import { settings } from '../core/settings';
import { MACHINE } from '../actors/machine';

/** Sitting in the machine and going when. The valley follows `G.s`; there is nothing to load. */
export class Travel {
  open = false; lever = 0; hold = 0; drag: number | null = null; s = 2; speed = 0; private vel = 0; private auto: { a: number; b: number; t: number; T: number } | null = null; private from = 2; private away = false; private angle = 0; private refuse = 0; private lastDet = 2; /** The lever is only falling back after a trip by emblem; it means nothing by it. */ private slack = false; private fov = 46; /** Somebody else has the lever, and this one is holding on: on the way, or just arrived. */ along: 'going' | 'there' | null = null; private off = 0;
  /** How often the sun goes round between two ages, and how often from the next one on. The further, the faster, the fewer: night must not follow day more than three times a second. */ private days = 5; private pace = 5; private leg = -1; /** Time going by for somebody who isn't in the machine at all. */ private tour: { a: number; b: number; t: number; T: number; /** Days, all in all. */ n: number; done?: () => void } | null = null;
  /** The machine runs on one piece of crystal; the last age needs the whole of it. */
  get powered() { return save.shards.length > 0; }
  get whole() { return save.shards.length >= 5; }
  allowed(i: number) { return !G.both.waits && i >= 0 && i <= 5 && (i === this.from && !this.away || this.powered) && (i < 5 || this.whole); }
  get moving() { return !!this.tour || this.away || Math.abs(this.s - Math.round(this.s)) > 0.0005; }

  board() {
    if (this.open || this.along) return; const p = G.player; this.open = true; this.s = this.from = G.era; this.away = false; this.auto = null; this.lever = this.hold = this.vel = 0; this.slack = false; this.drag = null; this.angle = 0;
    p.goal = null; p.sit({ obj: G.machine.group, pos: G.machine.seat.clone(), yaw: 0, h: 0.44 }); G.mode = 'machine'; save.inMachine = true; touch(); this.shoot(1.1); emit('board');
  }
  /** Steps down on the near side. Only possible when the machine is somewhere in particular. */
  leave(): boolean {
    if (!this.open || this.moving) return false; this.open = false; const a = MACHINE.yaw, px = MACHINE.x + Math.cos(a) * 1.35 + Math.sin(a) * 0.35, pz = MACHINE.z - Math.sin(a) * 1.35 + Math.cos(a) * 0.35, p = G.player;
    G.leverBall = null; p.stand(px, pz, G.terrain.h(px, pz)); p.yaw = a + 0.9; p.safe.copy(p.pos); G.cam.yaw = p.yaw + Math.PI; G.cam.pitch = 0.2; G.cam.to(null, 1.1); G.mode = 'play'; save.inMachine = false; writeSave(); emit('unboard'); return true;
  }
  // ------------------------------------------------------------------------------------ as a passenger
  /** The other one has pulled the lever, and wherever this one is, they are coming along. */
  take() {
    if (this.open) return; const p = G.player, a = MACHINE.yaw, c = Math.cos(a), s = Math.sin(a), y = G.terrain.h(0, 0); this.off = 0; if (!this.along) {
      for (const q of [G.ride, G.mounts, G.flight, G.brolly]) q.reset(); G.angler.drop(); p.carry(null); p.goal = null; p.frozen = false; const q = p.pos.clone(); if (Math.hypot(q.x, q.z) > 3.4 || Math.abs(q.y - y) > 1.2) { for (const at of [q, { x: c * 1.7, y, z: -s * 1.7 }]) G.fx.burst(26, { x: at.x, y: at.y + 0.9, z: at.z, size: 0.05, life: 1.1, kind: 2, hex: '#8beaf8', a: 1, vy: 1.2, g: 0.6 }, 0.5, 1.8); p.pos.set(c * 1.7 - s * 0.4, y, -s * 1.7 - c * 0.4); emit('whoosh', p.pos, 0.7); }
      this.s = this.from = G.era; this.away = false; this.angle = 0; this.lastDet = G.era; G.mode = 'machine'; p.sit({ obj: G.machine.group, pos: new THREE.Vector3(0.58, 0.195, -0.42), yaw: 0, h: 0.88, pose: 'lean', hold: new THREE.Vector3(0.553, 1.58, -0.53) }); this.shoot(1);
    } this.along = 'going'; this.pace = 3; this.depart();
  }
  /** Here we are, says the one who can see the dial. */
  got(i: number) { if (this.along !== 'going') return; this.along = 'there'; this.off = 0.9; this.arrive(i); }
  private hop() { this.along = null; const a = MACHINE.yaw, c = Math.cos(a), s = Math.sin(a), x = c * 1.5 - s * 0.5, z = -s * 1.5 - c * 0.5, p = G.player; p.stand(x, z, G.terrain.h(x, z)); p.yaw = a + 1.2; p.safe.copy(p.pos); G.cam.yaw = p.yaw + Math.PI; G.cam.pitch = 0.2; G.cam.to(null, 1.1); G.mode = 'play'; emit('land', 'wood', 3); }
  /** Nobody at the lever any more: the nearest age will have to do. */
  alone() { if (!this.along) return; if (this.away) this.arrive(clamp(Math.round(this.s), 0, 5)); this.hop(); }

  go(i: number) {
    if (!this.open || this.auto || i === Math.round(this.s) && !this.moving) return; if (!this.allowed(i)) { this.deny(i); return; }
    const d = Math.abs(i - this.s); this.auto = { a: this.s, b: i, t: 0, T: (2.3 + 1.35 * d) * (settings.reduceMotion ? 0.7 : 1) }; this.pace = clamp(Math.floor((1.55 * this.auto.T) / d), 1, 5); this.depart();
  }
  /** The valley goes by while one stays where one is. No arrival either: nobody has gone anywhere. */
  drift(b: number, T: number, done?: () => void) { const a = G.era; this.s = this.from = this.lastDet = a; this.leg = -1; /* one stands in the middle of it, and not behind a lamp: one day a storey, however far it is, and let the shadows be seen to go round */ this.tour = { a, b, t: 0, T, n: settings.reduceMotion ? 1 : clamp(Math.round(T / 6), 1, 3), done }; }
  /** Never mind the rest of it. */
  cut() { const T = this.tour; if (!T) return; T.t = T.T; this.update(0); }
  /** Another life, or somebody else's journey: this one stands still, in age `e`. */
  halt(e: number) { this.open = false; this.tour = null; this.s = e; this.speed = 0; }
  deny(i: number) { if (G.real < this.refuse) return; this.refuse = G.real + 1.2; emit('refuse', i); }
  private depart() { if (this.away) return; this.away = true; this.leg = -1; this.from = Math.round(this.s); emit('depart', this.from); }
  private arrive(i: number) {
    const was = this.from, first = !save.visited.includes(i); this.s = i; this.vel = 0; this.auto = null; this.away = false; this.from = i; G.world.setEra(i); G.enterEra?.(i); save.era = i;
    if (first) save.visited.push(i); if (i !== was) save.stats.trips++; touch(); writeSave(); emit('arrive', i, first, was); if (!settings.reduceMotion) G.cam.kick(1.2);
  }
  /** The camera stands a little to the south, so that the valley's landmarks are always behind the machine. */
  private shoot(sec: number) { const a = 0.35 + Math.sin(this.angle) * 0.22, tall = innerWidth / innerHeight < 0.8, d = tall ? 9.2 : 7.6, y = G.terrain.h(0, 0); G.cam.to({ pos: new THREE.Vector3(Math.sin(a) * d, y + (tall ? 2.6 : 2.15), Math.cos(a) * d), look: new THREE.Vector3(0, y + (tall ? 0.9 : 1.15), 0), fov: this.fov }, sec); }

  update(dt: number) {
    const M = G.machine, tour = this.tour; if (tour) { tour.t += dt; this.s = lerp(tour.a, tour.b, ease(tour.t / tour.T)); if (tour.a !== tour.b) this.whirl(); if (tour.t >= tour.T) { this.tour = null; this.s = this.from = tour.b; G.world.setEra(tour.b); G.enterEra(tour.b); emit('drifted', tour.b, tour.a); tour.done?.(); } M.update(dt, 0, 0); return; }
    if (this.along) {
      const w = G.both.friend.when; if (this.along === 'going') { this.s = w.s; this.speed = damp(this.speed, w.speed, 8, dt); this.lever = w.lever; this.whirl(); } else { this.speed = damp(this.speed, 0, 4, dt); this.lever = damp(this.lever, 0, 8, dt); if ((this.off -= dt) < 0) { this.hop(); return; } } this.gaze(dt); return;
    }
    if (!this.open) { const w = G.both?.pilot; this.speed = damp(this.speed, w ? w.speed : 0, 5, dt); this.lever = damp(this.lever, w ? w.lever : 0, 12, dt); M.update(dt, this.speed, this.lever); return; }
    const max = this.whole ? 5 : 4, want = this.drag ?? (this.hold || clamp(Math.abs(inp.steer) > 0.25 ? inp.steer : 0, -1, 1)); this.lever = this.auto ? damp(this.lever, Math.sign(this.auto.b - this.auto.a) * 0.9, 5, dt) : damp(this.lever, want, this.drag != null ? 22 : 9, dt); const s0 = this.s;
    if (this.auto) { const A = this.auto; A.t += dt; this.s = lerp(A.a, A.b, ease(A.t / A.T)); if (A.t >= A.T) { this.arrive(A.b); this.slack = true; } }
    else if (this.slack && !want) { if (Math.abs(this.lever) < 0.06) this.slack = false; }
    else if (Math.abs(this.lever) > 0.06 && this.powered && !G.both.waits) { // the lever: slower through each age, so that it can be caught
      this.pace = 5; const near = smooth(0.3, 0.02, Math.abs(this.s - Math.round(this.s))), v = Math.sign(this.lever) * Math.abs(this.lever) ** 1.3 * lerp(0.46, 0.2, near); this.vel = damp(this.vel, v, 5, dt); let n = this.s + this.vel * dt; if (n < 0) { n = 0; this.vel = 0; } if (n > max) { if (max === 4 && this.lever > 0.5) this.deny(5); n = max; this.vel = 0; } if (Math.abs(n - Math.round(this.s)) > 0.004) this.depart(); this.s = n;
    } else if (Math.abs(this.lever) > 0.5) this.deny(this.lever > 0 ? 3 : 1);
    else if (this.away) { const i = Math.round(this.s), d = i - this.s; this.vel = damp(this.vel, clamp(d * 2.6, -0.5, 0.5), 7, dt); this.s += this.vel * dt; if (Math.abs(i - this.s) < 0.003) this.arrive(i); }
    if (this.away) this.whirl(); const v = Math.abs(this.s - s0) / Math.max(dt, 1e-3); this.speed = damp(this.speed, this.away ? clamp(0.25 + v * 1.7) : 0, this.away ? 3 : 4, dt); this.gaze(dt); G.leverBall = M.ball.getWorldPosition(new THREE.Vector3());
  }
  /** The valley in between. */
  private whirl() { const k = Math.floor(this.s), f = this.s - k; if (k !== this.leg || f < 0.0005) { this.leg = k; this.days = this.pace; } const q = this.tour, u = q ? (this.s - q.a) / (q.b - q.a) : 0; G.world.sunSpin = q ? (u < 0.0005 || u > 0.9995 ? 0 : u * TAU * q.n * Math.sign(q.b - q.a)) : f < 0.0005 ? 0 : f * TAU * (settings.reduceMotion ? 1 : this.days); G.world.outside = !!q; G.world.apply(this.s); const det = Math.round(this.s); if (det !== this.lastDet) { this.lastDet = det; emit('detent', det); } }
  private gaze(dt: number) {
    this.angle += dt * 0.11; const c = G.cam; if (c.shot) { const a = 0.35 + Math.sin(this.angle) * 0.22, tall = innerWidth / innerHeight < 0.8, d = (tall ? 9.2 : 7.6) - this.speed * 0.5, y = G.terrain.h(0, 0); c.shot.pos.set(Math.sin(a) * d, y + (tall ? 2.6 : 2.15), Math.cos(a) * d); c.shot.fov = this.fov + this.speed * 6; }
    G.r.fx.speed.value = settings.reduceMotion ? 0 : damp(G.r.fx.speed.value, this.speed * 0.45, 5, dt); G.machine.update(dt, this.speed, this.lever);
  }
}
