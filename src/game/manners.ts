import { G } from '../core/g';
import { clamp, ease, smooth, TAU } from '../core/math';
import type { Feeling } from '../actors/human';
import { ache, add, blow, both, brow, chin, cold, hand, kick, L, look, nodoff, on, R, scratch, stretch, via, wave, yawn, type Habit } from '../actors/idle';
import type { Npc } from '../actors/npc';
import type { Robot } from '../actors/robot';

/** The same habit, but done sitting down. */
const sat = (h: Habit): Habit => ({ ...h, sit: true });

// ---- Penhallow: nothing is ever quite straight enough
const specs: Habit = { id: 'specs', dur: 2.7, uses: 'r', w: 1.4, face: [[0.5, 'firm', 1], [1.5, 'smug', 1.2]], do(P, t, k) { const q = on(t, 0, 2.6, 0.42) * k; hand(P, R, [0.105, 0.195 + 0.008 * Math.sin(t * 11) * on(t, 0.5, 1.4), 0.155], q, [0.85, -0.7, 0], 0.5); add(P, q, { headP: 0.1 - 0.2 * on(t, 1.1, 2.2), headR: 0.03 }); } };
const apron: Habit = { id: 'apron', dur: 3.3, uses: 'lr', w: 1.2, face: [[1.9, 'happy', 1.4]], do(P, t, k) { both(P, via(t, [0, [0.18, -0.36, 0.12]], [0.45, [0.095, -0.2, 0.185]], [1.05, [0.125, -0.47, 0.175]], [1.5, [0.09, -0.22, 0.185]], [2.15, [0.13, -0.48, 0.175]], [3.3, [0.21, -0.47, 0.07]]), on(t, 0, 3.2, 0.35, 0.5) * k, [0.9, 0, -0.5], 0.1); add(P, on(t, 0.2, 2.3) * k, { headP: 0.32, spine: 0.09 }); add(P, on(t, 2.2, 3.2) * k, { spine: -0.07, headP: -0.08 }); } };
/** Hands folded, one foot counting. */
const fold: Habit = { id: 'fold', dur: 6, uses: 'lr', face: [[0.8, 'curious', 2.2], [3.4, 'calm', 2]], do(P, t, k, S) { const q = on(t, 0, 6, 0.5) * k; hand(P, L, [-0.005, -0.385, 0.2], q, [0.95, 0.1, -0.4], 0.45); hand(P, R, [0.03, -0.41, 0.215], q, [0.95, 0.1, -0.4], 0.45); add(P, q, { spine: -0.03, headP: -0.05, headY: 0.55 * on(t, 0.6, 2.9, 0.6) - 0.5 * on(t, 3, 5.4, 0.6) }); S.tip[1] = -0.4 * Math.max(0, Math.sin(t * 8.4)) * on(t, 1.2, 4.8) * k; } };

// ---- Miss Trubshaw: has found something, or is about to
const find: Habit = { id: 'find', dur: 5, uses: 'r', w: 1.7, face: [[0.3, 'curious', 1.6], [1.9, 'joy', 2.6]], do(P, t, k) { const h = on(t, 0.55, 4, 0.4), p = via(t, [0, [0.2, -0.42, 0.12]], [0.7, [0.055, 0.165, 0.33]], [1.7, [0.02, 0.2, 0.32]], [2.5, [0.075, 0.235, 0.3]], [3.9, [0.05, 0.19, 0.32]], [4.6, [0.19, -0.33, 0.1]], [5, [0.21, -0.46, 0.07]]); hand(P, R, p, on(t, 0, 5, 0.3, 0.3) * k, [0.85, -0.6, 0], 0.72); hand(P, L, [0.175, -0.375, 0.04], h * k, [1, 0.1, -0.3], 0.35); P.wr += 0.9 * Math.sin(t * 3.4) * h * k; add(P, h * k, { headP: -0.2, headY: -0.12, headR: 0.12 * Math.sin(t * 1.7), spine: -0.08, twist: -0.08 }); } };

// ---- Hazel: the stitches have to last the winter
const admire: Habit = { id: 'admire', dur: 4.4, w: 1.4, face: [[0.6, 'curious', 1.5], [2.3, 'happy', 2]], do(P, t, k) { const q = on(t, 0, 4.3, 0.5) * k, w = 0.03 * Math.sin(t * 2.4); hand(P, L, [0.12, -0.05 + w, 0.36], q, [0.7, -0.8, 0], 0.6); hand(P, R, [0.13, -0.045 - w, 0.36], q, [0.7, -0.8, 0], 0.6); add(P, q, { headP: 0.05, headR: 0.15 * Math.sin(t * 1.5), spine: -0.1 }); } };
const bite: Habit = { id: 'bite', dur: 2.6, w: 1.3, face: [[0.45, 'firm', 1], [1.6, 'smug', 1.1]], do(P, t, k) { const q = on(t, 0, 2.5, 0.35, 0.45) * k, j = smooth(1.05, 1.16, t); hand(P, L, [0.05, -0.075, 0.225], q, [0.75, -0.75, 0], 0.7); hand(P, R, via(j, [0, [0.0, 0.055, 0.205]], [1, [0.24, 0.02, 0.28]]), q, [0.8, -0.7, 0], 0.9); add(P, on(t, 0.15, 1.3) * k, { headP: 0.24, spine: 0.14 }); add(P, on(t, 1.05, 1.5, 0.07, 0.3) * k, { headR: 0.14, headY: 0.2, headP: -0.1 }); } };
/** Up the path. Still nobody. */
const path: Habit = { id: 'path', dur: 4.6, face: [[0.3, 'curious', 1.8], [2.4, 'worry', 1.8]], do(P, t, k) { const q = on(t, 0, 4.4, 0.55) * k; both(P, [0.1, -0.4, 0.25], q, undefined, 0.6); add(P, q, { twist: 0.32, headY: 0.75, headP: -0.16, spine: -0.07, y: 0.01 }); add(P, on(t, 2.7, 4.3, 0.5) * k, { headP: 0.22, spine: 0.08 }); } };

// ---- Wren: small, and it is snowing
const flakes: Habit = { id: 'flakes', dur: 6.2, uses: 'lr', w: 2, face: [[0.2, 'joy', 5.6]], do(P, t, k, S) { const q = on(t, 0, 6.1, 0.45) * k, sp = clamp((t - 2.1) / 2.4); hand(P, L, [0.42, 0.06 + 0.05 * Math.sin(t * 3), 0.1], q, [0.6, -0.8, -0.3], 0.04); hand(P, R, [0.42, 0.06 - 0.05 * Math.sin(t * 3), 0.1], q, [0.6, -0.8, -0.3], 0.04); add(P, q, { wl: 1.3, wr: -1.3, headP: -0.42, spine: -0.13, headR: 0.1 * Math.sin(t * 2) }); if (sp > 0 && sp < 1) { S.free = true; S.spin = TAU * 2 * ease(sp); const st = Math.sin(t * 13); P.fs = 1; P.fl.set(0.09, Math.max(0, st) * 0.09, 0.04); P.fr.set(-0.09, Math.max(0, -st) * 0.09, -0.04); P.tl = P.tr = 0.35; P.y += 0.02 + 0.03 * Math.abs(st); } } };
const nose: Habit = { id: 'nose', dur: 1.9, uses: 'r', sit: true, face: [[0.2, 'wince', 0.9], [1.1, 'happy', 1]], do(P, t, k) { hand(P, R, via(t, [0, [0.15, -0.3, 0.2]], [0.4, [-0.06, 0.1, 0.19]], [1.05, [0.13, 0.12, 0.19]], [1.9, [0.2, -0.4, 0.12]]), on(t, 0, 1.8, 0.28, 0.45) * k, [0.9, 0, 0.1], 0.6); add(P, on(t, 0.3, 1.2) * k, { headY: -0.16, headP: 0.1 }); } };
/** One look to each side, very fast: nobody saw. */
const peek: Habit = { id: 'peek', dur: 2.8, sit: true, face: [[0.1, 'surprise', 0.9], [1.9, 'smug', 1]], do(P, t, k) { add(P, k, { headY: 0.85 * on(t, 0.05, 1, 0.14) - 0.85 * on(t, 1, 2, 0.16), headP: -0.12 * on(t, 0, 2), y: 0.015 * on(t, 0, 2), spine: -0.09 * on(t, 0, 2) }); } };

// ---- Jory: big hands, small flowers
const collar: Habit = { id: 'collar', dur: 2.8, uses: 'l', face: [[1.4, 'happy', 1.5]], do(P, t, k) { const q = on(t, 0, 2.6, 0.42) * k, r = 0.03 * Math.sin(t * 7) * on(t, 0.5, 1.9); hand(P, L, [0.06 + r, 0.115, -0.1], q, [0.9, 0.5, 0], 0.35); add(P, q, { headP: 0.14 - 0.26 * on(t, 1.5, 2.4), headR: 0.12, bend: 0.04, headY: -0.15 }); } };
const sniff: Habit = { id: 'sniff', dur: 5, uses: 'l', w: 1.4, face: [[0.6, 'happy', 1.6], [2.2, 'joy', 2.4]], do(P, t, k) { const d = on(t, 0.1, 3.1, 0.8, 0.8) * k; hand(P, L, [0.05, -0.33, 0.42], d, [0.8, -0.4, -0.3], 0.3); add(P, d, { pitch: 0.26, spine: 0.36, headP: 0.02 + 0.05 * Math.sin(t * 5), y: -0.075, z: -0.05 }); add(P, on(t, 3, 4.8, 0.5) * k, { spine: -0.12, headP: -0.24, pitch: -0.03 }); } };
const beard = (s: 1 | -1): Habit => ({ id: 'beard', dur: 4.2, uses: s > 0 ? 'l' : 'r', w: 1.2, face: [[0.4, 'curious', 1.8], [2.5, 'happy', 1.6]], do(P, t, k) { const q = on(t, 0, 4.1, 0.45) * k, d = 0.5 - 0.5 * Math.cos(t * 4.2); hand(P, s, [0.005, 0.05 - 0.115 * d, 0.21 + 0.02 * d], q, [0.7, -0.75, 0], 0.55); add(P, q, { headP: -0.08, headR: -s * 0.07, headY: s * 0.35 * on(t, 0.7, 3.4, 0.7) }); } });

// ---- Ila: cannot leave a spanner alone
const spin: Habit = { id: 'spanner', dur: 4.4, w: 1.9, face: [[0.3, 'smug', 1.5], [2.2, 'surprise', 0.8], [3.1, 'joy', 1.2]], do(P, t, k, S) { const q = on(t, 0, 4.2, 0.35) * k; let up = 0; for (const [a, len, h, n] of [[0.55, 0.62, 0.38, 1], [1.45, 0.62, 0.42, 1], [2.3, 0.84, 0.78, 3]] as const) { const u = clamp((t - a) / len); if (u > 0 && u < 1) { up = 4 * u * (1 - u) * h; S.toss = up * k; S.flip = -TAU * n * u; } P.y -= (0.022 * on(t, a - 0.1, a + 0.06, 0.08, 0.06) + 0.03 * on(t, a + len - 0.04, a + len + 0.2, 0.05, 0.15)) * k; } hand(P, R, [0.17, -0.17 + 0.05 * Math.min(1, up * 4), 0.35], q, [0.75, -0.75, -0.1], up > 0.05 ? 0.05 : 0.95); add(P, q, { headP: 0.12 - 0.75 * Math.min(0.62, up), headY: -0.1 }); } };
/** Head on one side: it was making that noise a moment ago. */
const listenTo: Habit = { id: 'listen', dur: 4.2, uses: 'l', face: [[0.3, 'curious', 2.4], [2.9, 'happy', 1.3]], do(P, t, k) { const q = on(t, 0, 3.2, 0.5) * k; hand(P, L, [0.165, 0.2, 0.05], q, [1, -0.2, -0.1], 0.1); add(P, q, { spine: 0.24, pitch: 0.12, bend: -0.12, headR: -0.22, headY: -0.3, y: -0.03 }); add(P, on(t, 3, 4.1) * k, { headP: 0.1 * Math.sin(t * 10) }); } };

// ---- the pennalo: has all the time there is
const stars: Habit = { id: 'stars', dur: 6, w: 1.2, face: [[0.5, 'happy', 5]], do(P, t, k) { add(P, on(t, 0, 5.8, 0.9) * k, { headP: -0.46, spine: -0.13, headY: 0.35 * Math.sin((t - 1) * 0.9), headR: 0.07 * Math.sin(t * 0.7) }); } };
/** The spare lantern goes up, and the dark is looked into. */
const lamp: Habit = { id: 'lamp', dur: 4.8, face: [[0.5, 'curious', 2.8], [3.5, 'calm', 1]], do(P, t, k) { const q = on(t, 0, 4.7, 0.7) * k; hand(P, L, [0.17, 0.12 + 0.015 * Math.sin(t * 2.1), 0.37], q, [0.8, -0.6, -0.2], 0.95); add(P, q, { pitch: 0.05, spine: 0.08, headY: 0.4 * Math.sin((t - 0.6) * 1.25), headP: -0.06, twist: 0.1 * Math.sin((t - 0.6) * 1.25) }); } };

const lantern = () => !G.save?.f?.gotLantern;
export interface Manners { habits: Habit[]; hello: Habit; /** When the day's work can be left for a moment. */ free: (n: Npc, t: number) => boolean; /** What can be done with what is already in the hands. */ can?: (h: Habit) => boolean }
/** Everybody's repertoire. */
export const MANNERS: Record<string, Manners> = {
  penhallow: { habits: [specs, apron, fold, look, chin(R, false)], hello: wave(R, 0.25), free: (_, t) => { const q = t % 19; return q < 5.4 || q > 12.4; } },
  trubshaw: { habits: [find, brow(R), ache, stretch, look], hello: wave(L, 1, 0.13), free: (_, t) => { const q = t % 26; return q > 25.62 || (q > 17 && q < 17.2); } },
  hazel: { habits: [admire, bite, path, yawn(R)].map(sat), hello: sat(wave(R, 0.5)), free: (n, t) => !!n.seat && t % 2.6 < 0.3 },
  wren: { habits: [flakes, nose, peek, sat(cold), blow, kick, look], hello: sat(wave(L, 1, 0.13)), free: () => true, can: (h) => !(G.cast as any)?.wrenStick || !h.uses || h.uses === 'l' },
  jory: { habits: [collar, sniff, beard(L), brow(L), look], hello: wave(L, 0.6, 0.15), free: (_, t) => { const q = t % 14; return q < 0.8 || q > 11; } },
  ila: { habits: [spin, scratch(L), listenTo, brow(L), look], hello: wave(L, 1), free: (_, t) => t % 11 < 0.5 },
  pennalo: { habits: [stars, nodoff, lamp, beard(L), yawn(L)], hello: wave(L, 0.2), free: () => false, can: (h) => (h.id === 'lamp' ? lantern() : !h.uses || !lantern()) },
};

/** Seven has no lungs and nothing to be nervous about. It has picked these up from visitors. */
type Act = { id: string; dur: number; face?: [number, Feeling, number][]; do: (b: Robot, t: number, q: number) => void };
const go = (b: Robot, i: 0 | 1, x: number, y: number, z: number, k: number) => { const h = b.hands[i]; h.x += (x - h.x) * k; h.y += (y - h.y) * k; h.z += (z - h.z) * k; };
const ACTS: Act[] = [
  { id: 'tie', dur: 2.8, face: [[0.5, 'firm', 1], [1.6, 'smug', 1.2]], do(b, t, q) { const w = 0.006 * Math.sin(t * 14) * on(t, 0.5, 1.6); go(b, 0, 0.05 + w, 0.135, 0.255, q); go(b, 1, -0.05 + w, 0.135, 0.255, q); b.dip = 0.16 * q - 0.3 * on(t, 1.6, 2.5) * q; } },
  { id: 'sleeve', dur: 2.6, face: [[0.3, 'curious', 1.4], [1.8, 'happy', 1]], do(b, t, q) { go(b, 0, 0.22, -0.1, 0.25, q); go(b, 1, 0.15, 0.02 - 0.07 * (0.5 - 0.5 * Math.cos(t * 9)), 0.21, q); b.dip = 0.2 * q; b.turn = 0.45 * q; } },
  { id: 'tilt', dur: 3.4, face: [[0.2, 'curious', 2.6]], do(b, t) { b.tilt = 0.34 * on(t, 0.1, 1.6, 0.25) - 0.34 * on(t, 1.6, 3.2, 0.25); } },
  { id: 'twirl', dur: 3, face: [[0.2, 'joy', 2.6]], do(b, t, q) { go(b, 0, 0.44, 0.02, 0.1, q); go(b, 1, -0.44, 0.02, 0.1, q); const u = clamp((t - 0.45) / 1.7); b.spin = u < 1 ? TAU * ease(u) : 0; b.hop = 0.12 * Math.sin(Math.PI * u); } },
  { id: 'rehearse', dur: 4, face: [[0.4, 'happy', 1.4], [2.2, 'shy', 1.6]], do(b, t) { b.mood = t > 0.3 && t < 1.7 ? 'bow' : 'idle'; go(b, 1, -0.36, 0, 0.26, on(t, 1.9, 3.7, 0.4)); } },
  { id: 'scan', dur: 4.4, face: [[0.2, 'firm', 3], [3.4, 'happy', 1]], do(b, t, q) { go(b, 0, 0.06, -0.2, -0.27, q); go(b, 1, -0.06, -0.2, -0.27, q); b.turn = 0.85 * on(t, 0.4, 2, 0.4) - 0.85 * on(t, 2, 3.8, 0.5); } },
];
const SALUTE: Act = { id: 'salute', dur: 2.2, face: [[0.1, 'happy', 2]], do(b, t, q) { go(b, 1, -0.29, 0.4 + 0.02 * on(t, 1.3, 1.7, 0.1), 0.13, q); b.dip = -0.06 * q; } };
/** Hands, head and hover of a robot at leisure. */
export class Leisure {
  cur: Act | null = null; t = 0; wait = 3; private last = -1; list = [...ACTS, SALUTE];
  play(a: Act) { this.cur = a; this.t = 0; }
  /** True while something is being done. */
  step(n: Npc, dt: number) {
    const b = n.robot!; b.tilt = b.dip = b.turn = b.spin = b.hop = 0; if (this.cur?.id === 'rehearse') b.mood = 'idle'; if (n.attend || n.to || G.scene?.on) { this.cur = null; this.wait = 3; return false; }
    if (n.hi === 0) this.play(SALUTE); if (!this.cur) { if ((this.wait -= dt) > 0) return false; let i = Math.floor(((n.t * 0.7193) % 1) * ACTS.length); if (i === this.last) i = (i + 1) % ACTS.length; this.last = i; this.play(ACTS[i]); }
    const a = this.cur!, t0 = this.t, t = (this.t += dt); for (const [at, f, sec] of a.face ?? []) if (t0 <= at && t > at) b.feel(f, sec); if (t >= a.dur) { this.cur = null; this.wait = 2.5 + ((n.t * 0.377) % 1) * 5; return false; } a.do(b, t, on(t, 0, a.dur, 0.4)); return true;
  }
}
