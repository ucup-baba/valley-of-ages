import * as THREE from 'three';
import { emit, G, who } from '../core/g';
import { clamp, damp, ease, lerp, smooth, turnTo, wrapPi } from '../core/math';
import { U } from '../render/uniforms';
import { groundAt, type Col } from '../world/colliders';
import { Biped, gait } from './biped';
import { Human, type Look, type Pose } from './human';
import { rng } from '../core/rng';
import { EASY, Fidget, stand, type Habit } from './idle';
import { Robot } from './robot';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); type V3 = THREE.Vector3;
export type Gesture = 'open' | 'right' | 'point' | 'heart' | 'up' | 'shrug' | 'small' | 'nod' | 'left';
/** Where the hands go on a stressed word: [left, right], from the middle of the shoulders. */
const G_HANDS: Record<Gesture, [V3 | null, V3 | null]> = {
  open: [V(0.27, -0.2, 0.31), V(-0.27, -0.2, 0.31)], right: [null, V(-0.22, -0.1, 0.35)], left: [V(0.22, -0.1, 0.35), null], point: [null, V(-0.15, 0.0, 0.46)], heart: [null, V(-0.03, -0.15, 0.17)],
  up: [null, V(-0.2, 0.16, 0.3)], shrug: [V(0.38, -0.14, 0.2), V(-0.38, -0.14, 0.2)], small: [null, V(-0.15, -0.24, 0.3)], nod: [null, null],
};
/** How far the palm turns up as the hand goes out. */
const PALM: Record<Gesture, number> = { open: 1.15, right: 0.95, left: 0.95, point: 0, heart: 0, up: 0.4, shrug: 1.5, small: 0.8, nod: 0 };
/** Something carried. `grip` turns with the hand, `up` keeps itself upright; `close` is how far the fingers shut on it. */
export interface Held { obj: THREE.Object3D; hand: 'L' | 'R'; mode: 'grip' | 'up'; close?: number; e?: THREE.Euler; p?: V3; on?: () => boolean }
export type Routine = (n: Npc, P: Pose, t: number, dt: number) => void;
export interface NpcOpt { look?: Look; seat?: number; routine: Routine; gestures: Gesture[]; seed?: number; r?: number; speed?: number; /** Small things done between other things, what counts as a hello, and when the work can be left for a moment. */ habits?: Habit[]; hello?: Habit; free?: (n: Npc, t: number) => boolean; can?: (h: Habit) => boolean }

/** Resets a goal pose to standing easy. */
export function easy(P: Pose, c: number, seed = 0) {
  Object.assign(P, { y: 0, x: 0, z: 0, pitch: 0, roll: 0, yaw: 0, spine: 0.03, bend: 0, twist: 0, headP: 0, headY: 0, headR: 0, tl: 0, tr: 0, kl: 0.12, kr: 0.12, ku: 0.12, fs: 0, gl: 0.3, gr: 0.3, wl: 0, wr: 0, bl: 0, br: 0 });
  P.hl.set(0.212, -0.49, 0.05); P.hr.set(-0.212, -0.49, 0.05); P.el.set(0.4, -0.1, -1); P.er.set(-0.4, -0.1, -1); P.fl.set(0.1, 0, 0); P.fr.set(-0.1, 0, 0);
  stand(P, c, 1, seed);
}
const X0 = V();
/** Somebody who lives here: a home, something to do, and a habit of looking up when you come near. */
export class Npc {
  human: Human | null = null; robot: Robot | null = null; root: THREE.Object3D; pos = V(); yaw: number; home: { x: number; z: number; yaw: number }; t: number; seat: number; scale: number;
  /** Set while this person is in a conversation. */ attend = false; env = 0; mood = 0; to: { x: number; z: number; done?: () => void; run?: boolean } | null = null; speed: number;
  /** Where they are in somebody else's valley. */ led: { x: number; z: number; yaw: number } | null = null; /** The other visitor is talking to them. */ taken = false;
  /** A part in a film: has the last word on how they hold themselves. */ part: ((P: Pose, h: Human, dt: number) => void) | null = null;
  hidden = false; held: Held[] = []; biped: Biped; col: Col; lookAt: V3 | null = null; want: number | null = null; stop = 0; private v = 0; private gest: Gesture = 'nod'; private gt = 0; private gi = 0; private lastYaw = 0; aware = 0; floor: number | null = null;
  /** What the hands get up to. */ fid: Fidget; /** The day's work has its own clock, which waits while something else is going on. */ rt: number; /** Seconds until the next hello, and since the last one. */ greet = 0; hi = 99; private reply = -1;
  constructor(public id: string, public era: number, x: number, z: number, yaw: number, public o: NpcOpt) {
    this.pos.set(x, G.terrain.h(x, z), z); this.yaw = this.lastYaw = yaw; this.home = { x, z, yaw }; this.t = this.rt = (o.seed ?? 1) * 7.3; this.fid = new Fidget(rng((o.seed ?? 1) * 77 + 5), [1.5, 6], [3.5, 9], true); this.seat = o.seat ?? 0; this.speed = o.speed ?? 1.25; this.scale = o.look?.h ?? 1;
    if (o.look) { const h = (this.human = new Human(o.look, o.seed ?? 1)); this.root = h.root; this.biped = new Biped(this.scale); h.feet = this.biped.out; this.biped.reset(this.pos, yaw); this.biped.onStep = (i, v) => { const f = this.biped.feet[i].p; emit('npcstep', this, v, f); }; h.yaw = yaw; h.footW = this.seat ? 0 : 1; } else { const r = (this.robot = new Robot()); this.root = r.root; r.yaw = yaw; }
    this.col = { t: 'c', x, z, y0: this.pos.y - 0.5, y1: this.pos.y + 1.6 * this.scale, r: o.r ?? 0.36, noStand: true, noCam: true, tag: 'npc' };
  }
  carry(h: Held) { this.held.push(h); this.root.add(h.obj); return this; }
  goTo(x: number, z: number, done?: () => void, run = false) { if (!this.led) this.to = { x, z, done, run }; }
  /** Moves without walking: used while nobody is looking. */
  place(x: number, z: number, yaw: number, seat = 0) { if (this.led) return; this.pos.set(x, this.floor ?? G.terrain.h(x, z), z); this.home = { x, z, yaw }; this.yaw = this.lastYaw = yaw; this.seat = seat; this.to = null; this.v = 0; this.biped?.reset(this.pos, yaw); if (this.human) this.human.footW = seat ? 0 : 1; }
  /** Eye level, for the camera and for anyone looking at them. */
  head(o = V()) { return this.robot ? this.robot.head.getWorldPosition(o) : this.human.headTop.getWorldPosition(o).setY(o.y - 0.16 * this.scale); }
  get height() { return this.robot ? 1.6 : (this.seat ? this.seat + 0.78 * this.scale : 1.62 * this.scale); }
  /** Somebody over there is waving. */
  wavedAt() { if (this.hi > 6) this.reply = 0.8; }
  /** A stressed word: the hands say it too. */
  nudge(k = 1) { if (this.robot) this.robot.nudge(k); if (this.gt > 0.45) return; const l = this.o.gestures; this.gest = l[(this.gi = (this.gi + 1 + ((this.t * 13) | 0) % Math.max(1, l.length - 1)) % l.length)]; this.gt = 1; }

  update(dt: number) {
    this.t += dt; const with2 = !this.attend && this.taken && G.both?.friend, near1 = with2 || (this.attend ? G.player : who(this.pos)), p = near1.pos, d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z), eye = X0.set(p.x, p.y + (near1.eye ?? 1.45) + 0.08, p.z), cam = G.r.camera.position; if (this.hidden) { this.root.visible = false; return; }
    const far = Math.hypot(cam.x - this.pos.x, cam.z - this.pos.z); if (far > 130) { this.root.visible = false; return; }
    this.stop = Math.max(0, this.stop - dt); const attend = this.attend || !!with2; this.aware = damp(this.aware, attend || d < 4.4 ? 1 : 0, 3, dt);
    // ---- feet
    let vx = 0, vz = 0, want = this.want ?? this.home.yaw; if (this.led) { const L = this.led, k = 1 - Math.exp(-14 * dt), x0 = this.pos.x, z0 = this.pos.z; if (Math.hypot(L.x - x0, L.z - z0) > 6) { this.pos.x = L.x; this.pos.z = L.z; this.yaw = this.lastYaw = L.yaw; this.biped?.reset(this.pos, L.yaw); } else { vx = ((L.x - x0) * k) / Math.max(dt, 1e-3); vz = ((L.z - z0) * k) / Math.max(dt, 1e-3); this.v = Math.hypot(vx, vz); if (this.v < 0.12) { this.pos.x += vx * dt; this.pos.z += vz * dt; vx = vz = 0; } } want = L.yaw; this.to = this.v > 0.25 ? { x: L.x, z: L.z, run: this.v > 2.4 } : null; }
    else if (this.to && !attend && !this.stop) { const dx = this.to.x - this.pos.x, dz = this.to.z - this.pos.z, l = Math.hypot(dx, dz); if (l < 0.14) { const f = this.to.done; this.to = null; f?.(); } else { want = Math.atan2(dx, dz); const near = d < 1.1 && dx * (p.x - this.pos.x) + dz * (p.z - this.pos.z) > 0; this.v = damp(this.v, near ? 0 : (this.to.run ? 3.6 : this.speed) * clamp(l * 2 + 0.25) * clamp(1.4 - Math.abs(wrapPi(want - this.yaw)), 0.1, 1), 6, dt); vx = Math.sin(this.yaw) * this.v; vz = Math.cos(this.yaw) * this.v; } } else this.v = 0;
    if (this.led && !this.attend) { /* they know which way to look */ } else if (attend && !this.seat) want = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); else if (!this.to && this.aware > 0.6 && !this.seat && this.want == null && d < 3.2 && Math.abs(wrapPi(Math.atan2(p.x - this.pos.x, p.z - this.pos.z) - this.home.yaw)) > 1.2) want = Math.atan2(p.x - this.pos.x, p.z - this.pos.z);
    this.yaw = turnTo(this.yaw, want, (this.led ? 7 : this.to ? 4 : 2.6) * dt); this.pos.x += vx * dt; this.pos.z += vz * dt; const gy = this.floor ?? groundAt(this.pos.x, this.pos.z, this.pos.y + 0.3).y; this.pos.y = damp(this.pos.y, gy, 14, dt); const c = this.col; c.x = this.pos.x; c.z = this.pos.z; c.y0 = this.pos.y - 0.5; c.y1 = this.pos.y + 1.6 * this.scale; this.root.visible = true;
    this.gt = Math.max(0, this.gt - dt * 1.35); const gk = ease(smooth(0, 0.3, 1 - this.gt) * smooth(0, 0.45, this.gt));
    const look = attend || (this.aware > 0.3 && d < 5.5) ? eye : this.lookAt;
    const calm = !attend && !this.to && !G.scene?.on && !this.part, F = this.fid, free = calm && (this.o.free?.(this, this.rt) ?? true); this.greet -= dt; this.hi += dt; let hello = false; if (this.reply > 0 && (this.reply -= dt) <= 0) hello = calm; if (calm && this.greet <= 0 && d < 11 && d > 3.4 && G.mode === 'play' && (free || this.robot)) hello = true; if (hello) { this.greet = 90 + 40 * ((this.t * 0.37) % 1); this.hi = 0; if (this.o.hello && !this.robot) F.play(this.o.hello); }
    if (this.robot) { const r = this.robot; this.rt += dt; r.yaw = this.yaw; r.look = this.hi < 3 ? eye : look; r.talk = this.env; r.brow = this.mood; this.o.routine(this, null, this.rt, dt); r.update(dt, this.pos); return; }
    // ---- body
    const h = this.human, P = h.goal, s = this.scale, rate = wrapPi(this.yaw - this.lastYaw) / Math.max(dt, 1e-3), v = Math.hypot(vx, vz); this.lastYaw = this.yaw; easy(P, this.t, this.o.seed ?? 1); let k = 7; if (far > 45 && ((this.t * 60) | 0) % 2 && !this.to) { /* a small saving far away */ }
    if (this.seat) { const y = this.seat / s - 0.9; P.y = y; P.roll = P.x = 0; P.spine = 0.09 + Math.sin(this.t * 1.6) * 0.012; P.fl.set(0.11, 0.02, 0.42); P.fr.set(-0.11, 0.02, 0.36); P.kl = P.kr = 0.2; P.hl.set(0.12, -0.38, 0.27); P.hr.set(-0.12, -0.38, 0.27); }
    const under = (x: number, z: number, y: number) => this.floor ?? groundAt(x, z, y, 0.5, 0).y, S = F.S; this.biped.tip = S.tip; const g = this.seat ? null : !this.to && v < 0.02 && !S.free ? (this.biped.fight(dt, this.pos, this.yaw, S.feet ?? EASY, under, 0.28, 0.5), true) : this.biped.update(dt, this.pos, vx, vz, this.yaw, under); h.footW = damp(h.footW, this.seat || S.free ? 0 : 1, S.free ? 34 : 9, dt);
    if (g && v > 0.12) { const dx = Math.sin(this.yaw), dz = Math.cos(this.yaw), off = this.biped.feet.map((f) => clamp(((f.a.x - this.pos.x) * dx + (f.a.z - this.pos.z) * dz) / (0.42 * s), -1.2, 1.2)), run = smooth(2, 5.5, v / s), A = lerp(0.13, 0.27, run), q = (off[0] - off[1]) / 2, ln = gait(v / s).lean; P.pitch = ln * 0.55; P.spine = 0.03 + ln * 0.45; P.roll = clamp(-rate * v * 0.012, -0.3, 0.3); P.yaw = q * 0.13; P.twist = -q * lerp(0.16, 0.34, run); P.headP = -ln * 0.55; P.y = (this.biped.bob + this.biped.drop) / s; P.hl.set(lerp(0.225, 0.19, run), lerp(-0.485, -0.29, run), lerp(0.04, 0.12, run) - off[0] * A); P.hr.set(-lerp(0.225, 0.19, run), lerp(-0.485, -0.29, run), lerp(0.04, 0.12, run) - off[1] * A); k = 12; }
    else if (g) P.y = (this.biped.bob + this.biped.drop) / s;
    if (!F.cur) this.rt += dt; this.o.routine(this, P, this.rt, F.cur ? 0 : dt); F.step(dt, free || (calm && !!F.cur && F.cur === this.o.hello), () => (this.o.habits ?? []).filter((q) => (!this.seat || q.sit) && (!q.era || q.era.includes(this.era)) && (this.o.can?.(q) ?? true)), P, (f, sec) => h.feel(f, sec)); if (F.cur) k = Math.max(k, 12); if (S.puff === 'breath') h.puff(); if (F.cur && F.cur === this.o.hello) S.look ??= eye;
    if (this.attend) { P.headY *= 0.3; P.spine += 0.03; if (G.player.human.talk > 0 || !this.env) P.headP += 0.13 * Math.max(0, Math.sin(this.t * 2.9 + (this.o.seed ?? 0))) ** 6; }
    if (gk > 0.01) { const [l, r] = G_HANDS[this.gest], fist = this.gest === 'heart' ? 0.35 : 0.04; if (l) { P.hl.lerp(l, gk); P.gl = lerp(P.gl, fist, gk); P.wl += PALM[this.gest] * gk; } if (r) { P.hr.lerp(r, gk); P.gr = lerp(P.gr, this.gest === 'point' ? 0.5 : fist, gk); P.wr -= PALM[this.gest] * gk; } P.headP += (this.gest === 'nod' ? 0.22 : 0.09) * gk; P.spine += 0.04 * gk; P.headR += (this.gest === 'shrug' ? 0.12 : 0.03) * gk; k = Math.max(k, 11); }
    for (const q of this.held) if (!q.on || q.on()) { if (q.hand === 'L') { P.gl = q.close ?? 0.95; P.wl = 0; } else { P.gr = q.close ?? 0.95; P.wr = 0; } }
    h.yaw = this.yaw + S.spin; h.look = S.look ?? look; h.talk = this.env; h.brow = this.mood + gk * 0.6; const W = U.uWind.value; h.wind.set(W.x * W.z * 2.6, 0, W.y * W.z * 2.6); if (this.part) { this.part(P, h, dt); k = 8; } h.update(dt, this.pos, k);
    for (const q of this.held) { q.obj.visible = !q.on || q.on(); const o = q.hand === 'L' ? h.handL : h.handR; q.obj.position.copy(o.position); if (q.mode === 'grip') { q.obj.quaternion.copy(o.quaternion); if (q.e) q.obj.quaternion.multiply(new THREE.Quaternion().setFromEuler(q.e)); if (q.p) q.obj.position.add(q.p.clone().applyQuaternion(o.quaternion)); } else { q.obj.quaternion.setFromEuler(q.e ?? new THREE.Euler()); if (q.p) q.obj.position.add(q.p); } if (q.hand === 'R' && (S.toss || S.flip)) { q.obj.position.y += S.toss; q.obj.quaternion.multiply(FLIP.setFromAxisAngle(XX, S.flip)); } }
  }
}
const FLIP = new THREE.Quaternion(), XX = V(1, 0, 0);
