import * as THREE from 'three';
import { ease, hash1, lerp, smooth } from '../core/math';
import type { Rng } from '../core/rng';
import type { Feeling, Pose } from './human';

type V3 = THREE.Vector3; export type T3 = [number, number, number];
/** 1 between two moments, soft at both ends. */
export const on = (t: number, a: number, b: number, e = 0.35, f = e) => smooth(a, a + e, t) * (1 - smooth(b - f, b, t));
/** Goes through a list of moments and places. */
export const via = (t: number, ...k: [number, T3][]): T3 => { let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++; const [a, p] = k[i], [b, q] = k[i + 1], w = ease((t - a) / (b - a)); return [lerp(p[0], q[0], w), lerp(p[1], q[1], w), lerp(p[2], q[2], w)]; };

type Num = 'y' | 'z' | 'x' | 'pitch' | 'roll' | 'yaw' | 'spine' | 'bend' | 'twist' | 'headP' | 'headY' | 'headR' | 'gl' | 'gr' | 'wl' | 'wr' | 'bl' | 'br';
const to = (v: V3, p: T3, k: number) => { v.x += (p[0] - v.x) * k; v.y += (p[1] - v.y) * k; v.z += (p[2] - v.z) * k; };
export const add = (P: Pose, k: number, o: Partial<Record<Num, number>>) => { for (const n in o) (P as any)[n] += (o as any)[n] * k; };
export const L = 1, R = -1; export type Side = 1 | -1;
/** Sends one hand somewhere: x is measured outwards on its own side, so both hands understand the same numbers. `e` is where the elbow points, `g` how far the fingers close. */
export const hand = (P: Pose, s: Side, p: T3, k: number, e?: T3, g?: number) => { to(s > 0 ? P.hl : P.hr, [p[0] * s, p[1], p[2]], k); if (e) to(s > 0 ? P.el : P.er, [e[0] * s, e[1], e[2]], k); if (g != null) { const n = s > 0 ? 'gl' : 'gr'; P[n] += (g - P[n]) * k; } };
export const both = (P: Pose, p: T3, k: number, e?: T3, g?: number) => { hand(P, L, p, k, e, g); hand(P, R, p, k, e, g); };

/** The umbrella, for the one person who has one. */
export class Um { held = false; /** Which way the tip points, and which way the crook opens, in body space. */ dir = new THREE.Vector3(); face = new THREE.Vector3(); /** Turn about its own shaft. */ roll = 0; /** How far from the handle it is held. */ slide = 0; open = 0; /** Thrown this high above the hand. */ lift = 0; /** Stands with its tip on the ground just here, in body space. */ foot: T3 | null = null; }
/** What a habit asks for beyond the pose. */
export class Stage {
  /** Where the feet would rather stand: left, forward, turned out. */ feet: [T3, T3] | null = null; /** Heels up, or toes up when negative; left and right. */ tip: [number, number] = [0, 0];
  /** Something to look at, in the world. */ look: V3 | null = null; /** Turn of the whole body. */ spin = 0; /** Both feet are off the ground. */ free = false; /** Some small thing in the hand. */ prop: string | null = null; um = new Um(); /** Thrown this high, and turned this far: whatever is in the right hand. */ toss = 0; flip = 0;
  /** Wind under the scarf. */ gust = 0; /** Set for one moment: a cloud of breath, dust from a shoe, a handful of snow. */ puff: 'breath' | 'dust' | 'snow' | null = null;
  reset() { this.feet = null; this.tip[0] = this.tip[1] = 0; this.look = null; this.spin = 0; this.free = false; this.prop = null; this.toss = this.flip = this.gust = 0; this.puff = null; const u = this.um; u.held = false; u.dir.set(0.45, -0.86, -0.2); u.face.set(0, 0, 1); u.roll = u.slide = u.open = u.lift = 0; u.foot = null; }
}
/** A small piece of private business. */
export interface Habit {
  id: string; dur: number; /** How often, next to the others. */ w?: number; /** Not before this many seconds of standing about. */ after?: number; /** Which hands have to be free. */ uses?: 'l' | 'r' | 'lr'; /** Only in these ages. */ era?: number[]; /** Can be done sitting down. */ sit?: boolean;
  /** Faces: from when, which, for how long. */ face?: [number, Feeling, number][]; /** `t` seconds into it; `k` how far it has taken hold of the body; `dt` the step, 0 while it is only fading out. */ do: (P: Pose, t: number, k: number, S: Stage, dt: number) => void;
}
/** True in the one step in which `t` passes `at`. */
export const now = (t: number, dt: number, at: number) => t >= at && t - dt < at;

/** Decides what somebody does with themselves while nothing is asked of them. */
export class Fidget {
  S = new Stage(); cur: Habit | null = null; t = 0; /** How far the habit has taken hold. */ k = 0; /** Seconds without anything to do. */ since = 0; private wait: number; private off = false; private recent: string[] = [];
  /** `busy`: somebody with work to do, whose habits wait for a gap in it instead of starting over. */
  constructor(private r: Rng, private first: [number, number], private gap: [number, number], private busy = false) { this.wait = r.range(...first); }
  play(h: Habit) { this.cur = h; this.t = 0; this.off = false; this.recent.unshift(h.id); if (this.recent.length > 5) this.recent.pop(); }
  /** Stops at once, but not with a jerk. */
  stop() { this.off = true; }
  /** One step. `free`: nobody wants anything; `pool`: what might be done just now; `lull`: not this moment, but it does not count as an interruption. */
  step(dt: number, free: boolean, pool: () => Habit[], P: Pose, feel: (f: Feeling, sec: number) => void, lull = false) {
    this.S.reset(); if (!free) { this.since = 0; if (this.cur) this.off = true; if (!this.busy) this.wait = Math.max(this.wait, this.first[0]); } else { this.since += dt; if (lull && this.cur) this.off = true; }
    if (!this.cur && (free || this.busy)) this.wait -= dt; if (!this.cur && free && !lull && this.wait <= 0) { const h = this.pick(pool()); if (h) this.play(h); else this.wait = 1; }
    const h = this.cur; if (!h) { this.k = 0; return; } const t0 = this.t; this.t += dt; this.k = this.off ? this.k - dt * 6.5 : Math.min(1, this.k + dt * 5);
    if (this.t >= h.dur || this.k <= 0) { this.cur = null; this.k = 0; this.off = false; this.wait = lull ? this.r.range(2.6, 4) : this.r.range(...this.gap); return; }
    if (!this.off) for (const [at, f, sec] of h.face ?? []) if (t0 <= at && this.t > at) feel(f, sec); h.do(P, this.t, ease(this.k), this.S, this.off ? 0 : dt);
  }
  private pick(l: Habit[]): Habit | null { const n = Math.min(this.recent.length, l.length - 1, 4), old = this.recent.slice(0, Math.max(0, n)), q = l.filter((h) => !old.includes(h.id)); let x = this.r() * q.reduce((s, h) => s + (h.w ?? 1), 0); for (const h of q) if ((x -= h.w ?? 1) <= 0) return h; return q[0] ?? null; }
}

/** One breath: in, and rather more slowly out. */
export const breath = (c: number) => { const u = (c * 0.29) % 1; return u < 0.4 ? ease(u / 0.4) : 1 - ease((u - 0.4) / 0.6); };
/** Feet as anybody puts them who is not on parade. */
export const EASY: [T3, T3] = [[0.108, 0.05, 0.24], [-0.110, -0.04, -0.3]];
/** Standing easy: the weight goes over to one leg and stays there a while, the chest rises and falls, and the head has thoughts of its own. */
export function stand(P: Pose, c: number, k = 1, seed = 0) {
  const q = Math.tanh(2.6 * Math.sin(c * 0.41 + 0.9 * Math.sin(c * 0.173 + seed) + seed)) * k, b = breath(c + seed) * k, n = Math.floor(c / 3.1 + 0.35 * Math.sin(c * 0.37)), h = hash1(n * 7.13 + seed * 3.1), g = hash1(n * 3.77 + seed + 9);
  add(P, 1, { x: q * 0.034, roll: q * 0.042, bend: -q * 0.062, twist: q * 0.05, yaw: -q * 0.03, y: -0.005 * k, spine: -b * 0.022, headR: q * 0.015, headP: b * 0.014 + (g - 0.55) * 0.2 * k, headY: (h < 0.3 ? 0 : (h - 0.65) * 1.6) * k });
  P.hl.x += b * 0.008; P.hl.y += b * 0.011; P.hl.z += (0.022 - q * 0.02) * k; P.hr.x -= b * 0.008; P.hr.y += b * 0.011; P.hr.z += (0.022 + q * 0.02) * k;
}

// ------------------------------------------------------------------------------------------------ things anybody might do
export const look: Habit = { id: 'look', dur: 4.2, sit: true, face: [[0.35, 'curious', 3]], do(P, t, k) { const a = on(t, 0.1, 2.1, 0.4), b = on(t, 2, 4.1, 0.45); add(P, k, { twist: 0.2 * a - 0.24 * b, headY: 0.62 * a - 0.7 * b, headP: -0.05 * (a + b), x: 0.012 * a - 0.03 * b, pitch: 0.04 * (a + b) }); } };
export const hips: Habit = { id: 'hips', dur: 4.8, uses: 'lr', do(P, t, k, S) { const q = on(t, 0, 4.8, 0.42) * k; both(P, [0.175, -0.375, 0.04], q, [1, 0.1, -0.3], 0.35); add(P, q, { wl: -0.9, wr: 0.9, x: -0.02, roll: -0.045, bend: 0.07, headR: -0.08, spine: -0.05, headY: 0.35 * on(t, 0.6, 2.2) - 0.4 * on(t, 2.2, 4.3) }); S.tip[0] = -0.42 * Math.max(0, Math.sin(t * 10)) * on(t, 1.4, 4) * k; } };
/** Hands behind the back, up on the toes, back on the heels. */
export const behind: Habit = { id: 'behind', dur: 5.6, uses: 'lr', face: [[0.5, 'happy', 4.4]], do(P, t, k, S) { const q = on(t, 0, 5.6, 0.5) * k, s = Math.sin(t * 2.7) * on(t, 0.6, 5.2); hand(P, L, [0.02, -0.43, -0.2], q, [0.9, 0.1, -0.3], 0.6); hand(P, R, [0.03, -0.455, -0.215], q, [0.9, 0.1, -0.3], 0.6); S.tip[0] = S.tip[1] = (s > 0 ? 0.55 * s : 0.3 * s) * k; add(P, q, { y: Math.max(0, s) * 0.05, z: s * 0.03, pitch: s * 0.03, spine: -0.07, headP: -0.16, headY: 0.4 * Math.sin(t * 1.2), headR: 0.08 * Math.sin(t * 1.35) }); } };
export const stretch: Habit = { id: 'stretch', dur: 4.8, uses: 'lr', sit: true, w: 0.8, after: 6, face: [[0.45, 'yawn', 1.5], [2.0, 'wince', 1.3], [3.3, 'happy', 1.8]], do(P, t, k, S) { const up = on(t, 0.05, 3.5, 0.65, 0.5) * k, out = on(t, 3.05, 4.7, 0.4, 0.8) * k * (1 - up), sw = Math.sin((t - 1.1) * 3) * on(t, 1.0, 3.1), tp = on(t, 0.7, 2.9, 0.5) * k; both(P, [0.035, 0.485, -0.02], up, [1, 0.1, 0.1], 0.8); both(P, via(t, [3.05, [0.26, 0.45, -0.03]], [3.45, [0.55, 0.17, -0.05]], [4.0, [0.5, -0.2, 0.0]], [4.8, [0.24, -0.46, 0.06]]), out, [0.5, -0.6, -0.7], 0.06); add(P, up, { spine: -0.17, pitch: -0.05, headP: -0.26, bend: 0.24 * sw, x: -0.025 * sw }); S.tip[0] = S.tip[1] = 0.55 * tp; P.y += 0.05 * tp - 0.03 * out; } };
export const shade = (s: Side = R): Habit => ({ id: 'shade', dur: 4.6, uses: s > 0 ? 'l' : 'r', face: [[0.3, 'curious', 3.8]], do(P, t, k, S) { const q = on(t, 0, 4.6, 0.42) * k, w = -Math.cos((t - 0.5) * 1.15) * on(t, 0.3, 4.4); hand(P, s, [0.05, 0.262, 0.19], q, [1, -0.1, 0.25], 0.05); add(P, q, { [s > 0 ? 'wl' : 'wr']: s * 0.9, twist: 0.3 * w, headY: 0.42 * w, spine: 0.07, pitch: 0.05, headP: -0.06, z: 0.02 }); S.tip[0] = S.tip[1] = 0.3 * on(t, 1.4, 3) * k; } });
export const scratch = (s: Side = R): Habit => ({ id: 'scratch', dur: 2.9, uses: s > 0 ? 'l' : 'r', sit: true, w: 0.8, face: [[0.3, 'worry', 1.4], [1.8, 'shy', 1.3]], do(P, t, k) { const q = on(t, 0, 2.9, 0.4) * k, w = Math.sin(t * 24) * on(t, 0.4, 2.3); hand(P, s, [0.075 + 0.014 * w, 0.225 + 0.01 * w, -0.125], q, [0.9, 0.55, -0.05], 0.45); add(P, q, { headR: -s * 0.15, headP: 0.14, headY: s * 0.12, spine: 0.05 }); } });
export const yawn = (s: Side = R): Habit => ({ id: 'yawn', dur: 3.6, uses: s > 0 ? 'l' : 'r', sit: true, w: 0.7, after: 9, face: [[0.3, 'yawn', 2.1], [2.5, 'tired', 1.1]], do(P, t, k) { const q = on(t, 0.05, 2.9, 0.45, 0.6) * k, b = on(t, 0.3, 2.4, 0.7, 0.5) * k; hand(P, s, [0.0, 0.10, 0.205], q, [0.75, -0.7, -0.05], 0.12); add(P, b, { headP: -0.24, spine: -0.12, headR: -s * 0.06 }); add(P, on(t, 2.3, 3.5) * k, { headP: 0.12, spine: 0.07 }); } });
/** Weighs something up. */
export const chin = (s: Side = R, two = true): Habit => ({ id: 'chin', dur: 4.6, uses: two ? 'lr' : s > 0 ? 'l' : 'r', sit: true, face: [[0.4, 'curious', 2], [2.6, 'smug', 1.8]], do(P, t, k) { const q = on(t, 0, 4.6, 0.42) * k; hand(P, s, [0.0, 0.032 + 0.008 * Math.sin(t * 7), 0.185], q, [0.55, -0.9, 0.1], 0.55); if (two) hand(P, -s as Side, [-0.1, -0.215, 0.165], q, [0.7, -0.6, -0.1], 0.3); add(P, q, { headR: -s * 0.1, headP: 0.06 - 0.16 * on(t, 2.3, 4.3), headY: s * 0.3 * on(t, 0.5, 2.4) - s * 0.35 * on(t, 2.4, 4.3), x: -s * 0.012 }); } });
/** Wipes the forehead with the back of the hand, and shakes off the result. */
export const brow = (s: Side = R): Habit => ({ id: 'brow', dur: 2.7, uses: s > 0 ? 'l' : 'r', face: [[0.2, 'tired', 1.4], [1.7, 'happy', 1.6]], do(P, t, k) { const p = via(t, [0, [0.2, -0.3, 0.12]], [0.45, [-0.07, 0.235, 0.175]], [1.35, [0.11, 0.25, 0.155]], [1.7, [0.4, 0.0, 0.14]], [2.7, [0.23, -0.46, 0.08]]); hand(P, s, p, on(t, 0, 2.7, 0.3, 0.5) * k, [0.9, 0.2, 0.05], 0.3); add(P, on(t, 0.2, 1.7) * k, { headP: -0.12, headR: s * 0.05, spine: -0.05 }); add(P, on(t, 1.5, 2.6) * k, { spine: 0.08, y: -0.02 }); } });
/** Both hands in the small of the back. */
export const ache: Habit = { id: 'ache', dur: 3.6, uses: 'lr', w: 0.7, face: [[0.5, 'wince', 1.5], [2.2, 'happy', 1.6]], do(P, t, k) { const q = on(t, 0, 3.6, 0.45) * k, b = on(t, 0.4, 2.4, 0.6) * k; both(P, [0.11, -0.36, -0.135], q, [1, 0.0, -0.25], 0.25); add(P, b, { spine: -0.26, headP: -0.2, pitch: -0.04, z: 0.03 }); } };
/** The two for snow: arms wrapped round, and breath on the fingers. */
export const cold: Habit = { id: 'cold', dur: 3.9, uses: 'lr', w: 3, era: [1], face: [[0.15, 'worry', 3.2]], do(P, t, k, S, dt) { const q = on(t, 0, 3.9, 0.35) * k, r = Math.sin(t * 11); hand(P, L, [-0.115, -0.13 + 0.05 * r, 0.175], q, [0.6, -0.75, 0.05], 0.2); hand(P, R, [-0.13, -0.17 - 0.05 * r, 0.155], q, [0.6, -0.75, 0.05], 0.2); add(P, q, { spine: 0.15, y: -0.025, headP: 0.1, x: 0.004 * Math.sin(t * 33) }); const st = Math.sin(t * 7.4) * on(t, 0.5, 3.4) * k; S.tip[0] = 0.55 * Math.max(0, st); S.tip[1] = 0.55 * Math.max(0, -st); if (now(t, dt, 1.2) || now(t, dt, 2.7)) S.puff = 'breath'; } };
export const blow: Habit = { id: 'blow', dur: 4, uses: 'lr', w: 2.4, era: [1], sit: true, face: [[0.3, 'shy', 1.9], [2.3, 'happy', 1.4]], do(P, t, k, S, dt) { const a = on(t, 0, 2.4, 0.4) * k, b = on(t, 2.1, 4, 0.35, 0.45) * k, w = Math.sin(t * 23) * 0.035; both(P, [0.028, 0.065, 0.2], a, [0.75, -0.7, 0.05], 0.3); hand(P, L, [0.022, -0.13, 0.27 + w], b, [0.8, -0.5, -0.1], 0.04); hand(P, R, [0.0, -0.13, 0.27 - w], b, [0.8, -0.5, -0.1], 0.04); add(P, a, { headP: 0.17, spine: 0.1 }); if (now(t, dt, 0.7) || now(t, dt, 1.45)) S.puff = 'breath'; } };
/** Fans the face with a hand that was not made for it. */
export const fan = (s: Side = R): Habit => ({ id: 'fan', dur: 3.8, uses: s > 0 ? 'l' : 'r', w: 2, era: [0, 5], face: [[0.2, 'tired', 3]], do(P, t, k) { const q = on(t, 0, 3.8, 0.4) * k, w = Math.sin(t * 14); hand(P, s, [0.115 + 0.055 * w, 0.035, 0.3 - 0.02 * w], q, [0.75, -0.8, -0.1], 0.02); hand(P, -s as Side, [0.05, -0.035, 0.175], q * (s < 0 ? 1 : 0), [0.8, -0.65, 0], 0.7); add(P, q, { [s > 0 ? 'wl' : 'wr']: s * (0.9 + 0.7 * w), [s > 0 ? 'bl' : 'br']: 0.35 * w, headP: -0.17, headR: s * 0.09, spine: -0.06 }); } });
/** Scuffs at the ground with a shoe. */
export const kick: Habit = { id: 'kick', dur: 2.6, uses: 'lr', w: 0.8, face: [[0.2, 'worry', 1.6]], do(P, t, k, S, dt) { const q = on(t, 0, 2.6, 0.4) * k; both(P, [0.175, -0.42, 0.065], q, [0.9, 0.1, -0.7], 0.75); add(P, q, { headP: 0.3, spine: 0.09, x: 0.03, roll: 0.03 }); const a = t % 1.05; if (t < 2.1) { S.feet = [[0.09, 0, 0.2], a < 0.5 ? [-0.11, -0.2, -0.2] : [-0.07, 0.26, -0.1]]; if (now(t, dt, 0.68) || now(t, dt, 1.73)) S.puff = 'dust'; } } };
/** Hello, over there. */
export const wave = (s: Side = R, joy = 1, out = 0): Habit => ({ id: 'wave', dur: 2.7, uses: s > 0 ? 'l' : 'r', face: [[0.15, joy > 0.8 ? 'joy' : 'happy', 2.3]], do(P, t, k, S) { const q = on(t, 0, 2.7, 0.32, 0.45) * k, w = Math.sin(t * 13) * on(t, 0.25, 2.3); hand(P, s, [0.27 + out + (0.035 + 0.05 * joy) * w, 0.13 + 0.2 * joy, 0.18 - 0.09 * joy], q, [0.8, -0.6, -0.25], 0.02); add(P, q, { bend: -s * 0.06, headR: -s * 0.07, spine: -0.03 }); S.tip[0] = S.tip[1] = 0.4 * joy * on(t, 0.3, 2.2) * k; P.y += 0.032 * joy * on(t, 0.3, 2.2) * k; } });
/** Rests the eyes for a moment. A moment. */
export const nodoff: Habit = { id: 'nodoff', dur: 6, sit: true, face: [[0.9, 'tired', 1.4], [2.2, 'asleep', 1.9], [4.05, 'surprise', 0.9], [5, 'shy', 1.2]], do(P, t, k) { const d = smooth(0.5, 3.6, t) * (1 - smooth(4, 4.14, t)) + 0.05 * Math.sin(t * 1.9) * on(t, 2.4, 4); add(P, k, { headP: 0.55 * d, spine: 0.17 * d, y: -0.03 * d, bend: 0.05 * d }); add(P, on(t, 4.02, 4.9, 0.1, 0.6) * k, { headP: -0.24, spine: -0.1 }); } };
