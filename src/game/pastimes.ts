import * as THREE from 'three';
import { emit, G } from '../core/g';
import { clamp, ease, lerp, smooth, TAU, turnTo, wrapPi } from '../core/math';
import { inp } from '../core/input';
import { rng } from '../core/rng';
import { settings } from '../core/settings';
import type { Human, Pose } from '../actors/human';
import { add, ache, behind, blow, both, brow, chin, cold, EASY, fan, Fidget, hand, hips, kick, L, look, now, on, R, scratch, shade, stand, stretch, via, wave, yawn, type Habit, type Stage, type T3 } from '../actors/idle';
import type { Npc } from '../actors/npc';
import { drawn } from '../world/eraworld';
import type { Geo } from '../world/geo';
import { current } from './interact';
import type { Player } from './player';

type V3 = THREE.Vector3; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), r = rng(1899);
const dir = (S: Stage, d: T3, k: number) => { S.um.dir.lerp(V(...d), k).normalize(); };
/** Fetches the umbrella from behind the shoulder, and puts it back at the end. Returns how far it is in the hand. */
const draw = (P: Pose, t: number, k: number, S: Stage, d: number) => {
  const a = on(t, 0, 0.62, 0.24, 0.3), b = on(t, d - 0.66, d, 0.3, 0.26), q = Math.max(a, b) * k; hand(P, R, [0.215, 0.2, -0.13], q, [0.75, 0.65, 0.15], 0.7); add(P, q, { twist: -0.16, headY: -0.3, spine: -0.03 });
  S.um.held = t > 0.27 && t < d - 0.32; return smooth(0.32, 0.8, t) * (1 - smooth(d - 0.82, d - 0.4, t));
};

/** Leaning on it with crossed ankles, like somebody in a musical. */
const cane: Habit = { id: 'cane', dur: 8.2, uses: 'lr', after: 9, w: 1.3, face: [[0.9, 'smug', 3], [4.4, 'happy', 2.6]], do(P, t, k, S) {
  const u = draw(P, t, k, S, 8.2), q = u * k; dir(S, [-0.1, -1, 0.02], u); S.um.face.set(-1, 0, 0.3); if (u > 0.86) S.um.foot = [-0.40, 0, 0.16]; hand(P, R, [0.31, -0.33, 0.15], q, [0.9, -0.1, -0.5], 1); hand(P, L, [0.175, -0.375, 0.04], q, [1, 0.1, -0.3], 0.35);
  const c = on(t, 1.1, 7.2, 0.5) * k; add(P, c, { wl: -0.9, x: -0.075, roll: -0.07, bend: 0.09, headR: 0.05, twist: 0.08 }); add(P, q, { headY: 0.45 * on(t, 1.6, 3.8) - 0.35 * on(t, 4.2, 6.6), headP: -0.08 }); if (t > 1.0 && t < 7.1) { S.feet = [[-0.075, 0.13, -0.3], [-0.085, -0.02, -0.25]]; S.tip[0] = 0.95 * on(t, 1.5, 6.9) * k; }
} };
/** Open, over one shoulder, and turning. */
const parasol: Habit = { id: 'parasol', dur: 9, uses: 'r', after: 9, w: 1.4, face: [[1, 'happy', 7]], do(P, t, k, S) {
  const u = draw(P, t, k, S, 9), q = u * k; dir(S, [-0.36, 0.74, -0.56], u); S.um.face.set(0, 0.5, 1); S.um.open = smooth(0.85, 1.05, t) * (1 - smooth(7.85, 8.05, t)); S.um.roll = 5.2 * Math.max(0, t - 1.2) - 0.9 * Math.sin(t * 1.7); hand(P, R, [0.165, -0.2, 0.225], q, [0.75, -0.75, -0.15], 1);
  const s = Math.sin(t * 2.1) * on(t, 1.2, 7.6); add(P, k, { x: 0.035 * s, roll: 0.05 * s, bend: -0.07 * s, headR: 0.09 * s, headY: 0.3 * Math.sin(t * 0.9), headP: -0.14 * on(t, 1.4, 7.4) }); hand(P, L, [0.25, -0.4, 0.02 - 0.09 * s], on(t, 1, 8) * k, undefined, 0.15); S.tip[0] = 0.4 * Math.max(0, -s) * k; S.tip[1] = 0.4 * Math.max(0, s) * k;
} };
/** Round, round, up, and caught. */
const baton: Habit = { id: 'baton', dur: 5, uses: 'r', after: 7, w: 1.3, face: [[0.8, 'firm', 1.5], [2.35, 'surprise', 0.75], [3.1, 'joy', 1.7]], do(P, t, k, S, dt) {
  const u = draw(P, t, k, S, 5), q = u * k, up = clamp((t - 2.28) / 0.86), air = t > 2.28 && t < 3.14, a = t < 0.75 ? 0 : t < 2.28 ? 7.4 * (t - 0.75) + 1.1 * (t - 0.75) ** 2 : 7.4 * 1.53 + 1.1 * 1.53 ** 2 + ease(up) * (TAU * 3 - ((7.4 * 1.53 + 1.1 * 1.53 ** 2) % TAU)); // it always lands the right way up
  dir(S, [0.06, Math.cos(a), Math.sin(a)], u); S.um.face.set(0.05, -Math.sin(a), Math.cos(a)); S.um.slide = 0.36 * on(t, 0.8, 3.6, 0.3); S.um.lift = air ? 4 * up * (1 - up) * 1.15 : 0; const w = Math.sin(t * 9) * on(t, 0.8, 2.2);
  hand(P, R, [0.285, -0.15 + 0.03 * w + 0.16 * on(t, 2.16, 2.5, 0.12, 0.2) - 0.12 * on(t, 3.1, 3.5, 0.06, 0.3), 0.33], q, [0.7, -0.75, -0.3], air && t > 2.36 && t < 3.06 ? 0.05 : 0.95); hand(P, L, [0.24, -0.34, 0.12], q, [0.8, -0.2, -0.7], 0.2);
  add(P, k, { headP: -0.42 * on(t, 2.3, 3.0, 0.15, 0.2), y: -0.045 * on(t, 2.1, 2.36, 0.12, 0.1) - 0.05 * on(t, 3.08, 3.6, 0.08, 0.35), headY: -0.14 * on(t, 0.7, 3.4), twist: -0.08 }); if (now(t, dt, 1.15) || now(t, dt, 1.75) || now(t, dt, 2.3)) emit('swish', 0); if (now(t, dt, 3.12)) emit('catch', G.player.pos);
} };
/** The fourteenth, a par three, over the lake. The crook makes a tolerable club. */
const golf: Habit = { id: 'golf', dur: 7.4, uses: 'lr', after: 14, w: 1.1, face: [[0.9, 'firm', 2.6], [3.7, 'curious', 1.5], [5.2, 'joy', 1.8]], do(P, t, k, S, dt) {
  const u = draw(P, t, k, S, 7.4), q = u * k, wag = Math.sin((t - 1) * 6) * 0.13 * on(t, 1.1, 1.95, 0.2), back = smooth(2.0, 2.75, t) * (1 - smooth(2.86, 3.08, t)), thru = smooth(2.96, 3.24, t) * (1 - smooth(5.0, 5.6, t)), a = wag - 2.35 * back + 2.65 * thru, s = Math.sin(a), c = Math.cos(a);
  dir(S, [-s, c * 0.95, -0.33 * c - 0.12], u); S.um.face.set(c, s, 0); S.um.slide = 0.84 * u; const h: T3 = [0.13 * s, -0.40 + 0.40 * (1 - c) * 0.62, 0.33 - 0.1 * Math.abs(s)], ad = on(t, 0.7, 3.0, 0.5, 0.4) * k; hand(P, R, [-h[0], h[1], h[2]], q, [0.6, -0.6, -0.5], 1); hand(P, L, [h[0], h[1] + 0.055, h[2] - 0.01], q, [0.6, -0.6, -0.5], 1);
  add(P, q, { twist: -0.75 * back + 0.85 * thru, yaw: -0.2 * back + 0.35 * thru, headY: 0.62 * back - 0.2 * thru, x: -0.03 * back + 0.05 * thru }); add(P, ad, { spine: 0.24, pitch: 0.12, headP: 0.2, y: -0.045 }); add(P, on(t, 3.5, 5.3) * k, { headP: -0.2, headY: 0.45, spine: -0.05 }); if (t > 0.9 && t < 5.9) S.feet = [[0.16, 0.0, 0.25], [-0.16, 0.0, -0.2]]; S.tip[1] = 0.85 * thru * k;
  if (now(t, dt, 2.98)) { emit('swish', 1); emit('swish', 2); S.puff = 'dust'; } if (t > 3.9 && t < 5.2) hand(P, L, [0.05, 0.262, 0.19], on(t, 3.9, 5.25, 0.35) * k, [1, -0.1, 0.25], 0.05);
} };
/** Three thrusts at nobody, and a salute. */
const fence: Habit = { id: 'fence', dur: 5.4, uses: 'lr', after: 12, w: 1.1, face: [[0.6, 'firm', 3], [3.75, 'smug', 1.8]], do(P, t, k, S, dt) {
  const u = draw(P, t, k, S, 5.4), q = u * k, j = [1.25, 1.85, 2.6].reduce((m, a) => Math.max(m, smooth(a, a + 0.11, t) * (1 - smooth(a + 0.24, a + 0.5, t))), 0), g = on(t, 0.7, 3.5, 0.35), sal = on(t, 3.55, 4.62, 0.25, 0.3), end = smooth(3.0, 3.25, t); dir(S, [0.02 - 0.3 * (1 - j) * (1 - sal), 0.24 * (1 - j) + 1.6 * sal, 1 - sal], u); S.um.face.set(0, -1, 0.2); void end;
  hand(P, R, via(j, [0, [0.2, -0.17, 0.29]], [1, [0.03, 0.015, 0.515]]), q * g, [0.55, -0.85, -0.2], 1); hand(P, R, [0.04, -0.045, 0.24], q * sal, [0.9, -0.5, 0], 1); hand(P, L, [0.27 - 0.02 * j, 0.1 - 0.26 * j, -0.2 - 0.12 * j], g * k, [0.9, 0.2, -0.2], 0.12); add(P, g * k, { twist: -0.55 + 0.35 * j, y: -0.06 - 0.09 * j, z: 0.1 * j, pitch: 0.14 * j, headY: 0.5 - 0.3 * j }); add(P, sal * k, { headP: 0.06, spine: -0.05 });
  if (t > 0.75 && t < 3.6) S.feet = [[0.12, -0.2, 1.05], [-0.06, 0.2 + 0.24 * (j > 0.3 ? 1 : 0), -0.05]]; for (const a of [1.25, 1.85, 2.6]) if (now(t, dt, a)) emit('swish', 0);
} };

/** The scarf has come forward again. */
const scarf: Habit = { id: 'scarf', dur: 2.3, uses: 'r', w: 1.1, face: [[0.7, 'smug', 1.8]], do(P, t, k, S) { const p = via(t, [0, [0.1, -0.2, 0.2]], [0.42, [0.0, -0.06, 0.185]], [0.85, [-0.165, 0.115, 0.07]], [1.15, [-0.12, 0.2, 0.13]], [2.3, [0.225, -0.46, 0.08]]); hand(P, R, p, on(t, 0, 2.2, 0.32, 0.5) * k, [0.7, -0.6, 0.05], t < 0.9 ? 0.85 : 0.1); add(P, on(t, 0.3, 1.2) * k, { twist: 0.2, headY: -0.25, headP: -0.1, headR: 0.08 }); add(P, on(t, 1, 2.1) * k, { headP: -0.12, spine: -0.05 }); S.gust = on(t, 0.72, 1.25, 0.1, 0.35); } };
const goggles: Habit = { id: 'goggles', dur: 3, uses: 'lr', sit: true, face: [[0.3, 'firm', 1.5], [1.9, 'smug', 1.4]], do(P, t, k) { const q = on(t, 0, 2.6, 0.4) * k, w = Math.sin(t * 15) * on(t, 0.5, 1.6); both(P, [0.112, 0.372 + 0.012 * w, 0.085], q, [1, 0.35, 0.1], 0.4); add(P, q, { headP: 0.1 - 0.02 * w, headR: 0.03 * w, spine: 0.02 }); add(P, on(t, 1.8, 2.5, 0.2) * k, { headP: -0.2 }); } };
/** Looks at the time, for what it is worth; taps it; listens to find out whether it is still going. */
const time: Habit = { id: 'time', dur: 6.6, uses: 'lr', w: 1.2, sit: true, after: 5, face: [[0.8, 'curious', 1.5], [2.35, 'worry', 1.7], [4.1, 'curious', 1.1], [5.2, 'smug', 1.4]], do(P, t, k, S, dt) {
  const p = via(t, [0, [0.2, -0.42, 0.1]], [0.4, [0.13, -0.37, 0.13]], [0.95, [0.045, -0.15, 0.27]], [3.05, [0.045, -0.15, 0.27]], [3.55, [0.135, 0.165, 0.035]], [4.65, [0.135, 0.165, 0.035]], [5.3, [0.13, -0.36, 0.13]], [6.6, [0.22, -0.46, 0.08]]), q = on(t, 0, 6.6, 0.35, 0.6) * k, ear = on(t, 3.3, 4.8, 0.3), read = on(t, 0.7, 3.2, 0.35), tap = on(t, 1.75, 2.95, 0.3) * k; hand(P, L, p, q, [0.75, -0.65, 0.0], 0.62); P.wl += -0.5 * read * k;
  hand(P, R, [-0.03, -0.075 - 0.035 * Math.max(0, Math.sin((t - 1.95) * 13)), 0.285], tap, [0.8, -0.6, -0.1], 0.35); add(P, k, { headP: 0.36 * read - 0.02 * ear, headY: 0.14 * read + 0.1 * ear, headR: -0.24 * ear, spine: 0.05 * read }); if (t > 0.5 && t < 5.1) S.prop = 'watch'; for (const a of [2.05, 2.53]) if (now(t, dt, a)) emit('tick', G.player.pos, 1); if (t > 3.6 && t < 4.6 && ((t - 3.6) % 0.33) < dt) emit('tick', G.player.pos, 0);
} };
/** Nobody is watching. */
const dance: Habit = { id: 'dance', dur: 6.8, uses: 'lr', after: 16, w: 1.2, face: [[0.2, 'joy', 6.2]], do(P, t, k, S, dt) {
  const T = 0.46, b = t / T, i = Math.floor(b) % 4, f = b % 1, hop = Math.sin(f * Math.PI), q = on(t, 0, 5.3, 0.3) * k, s = Math.sin((b * Math.PI) / 2), sp = clamp((t - 5.1) / 0.72), out = on(t, 5.0, 6.6, 0.2, 0.5) * k; hand(P, L, [0.25, -0.17 + 0.1 * s, 0.2 + 0.05 * s], q, [0.8, -0.6, -0.4], 0.6); hand(P, R, [0.25, -0.17 - 0.1 * s, 0.2 - 0.05 * s], q, [0.8, -0.6, -0.4], 0.6); add(P, q, { y: -0.055 * (1 - hop), x: 0.05 * s, roll: 0.09 * s, bend: -0.12 * s, twist: 0.16 * s, headR: 0.12 * s, headP: -0.04 + 0.08 * hop });
  if (t < 5.1) { S.feet = i < 2 ? [[0.17, i ? 0.02 : 0.12, 0.35], [-0.1, -0.02, -0.25]] : [[0.1, -0.02, 0.25], [-0.17, i === 2 ? 0.12 : 0.02, -0.35]]; S.tip[i < 2 ? 1 : 0] = 0.6 * hop * k; }
  both(P, [0.46, -0.02, 0.04], out, [0.5, -0.7, -0.5], 0.05); if (sp > 0 && sp < 1) { S.free = true; S.spin = TAU * ease(sp); P.y += 0.15 * Math.sin(Math.PI * sp) * k; P.fs = 1; P.fl.set(0.1, 0.12, 0.08); P.fr.set(-0.09, 0.2, -0.16); P.tl = 0.7; P.tr = 0.9; } if (now(t, dt, 5.12)) emit('swish', 0);
} };

const ALL: Habit[] = [look, hips, behind, stretch, shade(R), scratch(R), yawn(R), chin(R), cold, blow, fan(R), kick, scarf, goggles, time, cane, parasol, baton, golf, fence, dance, brow(L), ache];
const SEAT: Habit[] = [look, scratch(L), yawn(L), chin(L, false), brow(L)], HELLO = wave(R, 1), watch = (g: Geo) => { g.set('plain', '#f0c257').at(0, 0, 0, () => { g.at(0, 0, 0, () => g.lathe([[0, -0.0085], [0.026, -0.0085], [0.031, -0.004], [0.031, 0.004], [0.026, 0.0085], [0, 0.0085]], 26), 0, Math.PI / 2); g.at(0, 0.039, 0, () => g.torus(0.0075, 0.0022, 14, 5), 0, Math.PI / 2); g.rod(V(0, 0.029, 0), V(0, 0.035, 0), 0.005, 0.005, 8); }); g.set('ceramic', '#fff8e6').at(0, 0, 0.0088, () => g.cyl(0.0255, 0.0255, 0.0012, 26, 0.0004), 0, Math.PI / 2); g.set('plain', '#2b2320').at(0, 0.006, 0.0105, () => g.box(0.0022, 0.015, 0.001, { mid: true })); g.at(0.005, 0.0, 0.0105, () => g.box(0.012, 0.0022, 0.001, { mid: true })); g.set('plain', '#f7d67e').at(0, 0, -0.0088, () => g.torus(0.019, 0.0016, 24, 5), 0, Math.PI / 2); g.set('plain', '#e2ad42').at(0, 0.034, 0.018, () => g.lathe([[0, -0.003], [0.027, -0.003], [0.031, 0], [0.027, 0.003], [0, 0.003]], 26), 0, -0.35); g.set('plain', '#d9a441').tube([V(0, -0.03, 0), V(0.012, -0.05, -0.006), V(0.03, -0.085, -0.016), V(0.055, -0.1, -0.03)], 0.0024, 5, { rows: 14 }); };

/** Whatever Merryn gets up to when nobody is steering: breathing, looking about, and a repertoire. */
export class Pastimes {
  /** Everything there is to do, for anybody who wants to see it. */ list = [...ALL, HELLO]; fid = new Fidget(r, [3.2, 5], [1.6, 4.2]); /** How far the body has turned round by itself, which the game itself does not need to know. */ turn = 0; /** Seconds on the same spot. */ still = 0; get S() { return this.fid.S; }
  private aim = 0; private see: V3 | null = null; private seeT = 2; private mine = false; private tick: THREE.Group | null = null; private friend: Npc | null = null; private waved = new Map<string, number>(); private nap = 0; private planted: V3 | null = null; private tip = V();
  /** Nobody wants anything of Merryn just now. */
  private free(P: Player, v: number) { const B = G.brolly; return (P.state === 'ground' || P.state === 'sit') && !P.airborne && v < 0.12 && Math.hypot(inp.x, inp.y) < 0.12 && !P.goal && !P.shield && P.surf !== 'water' && !G.talk?.active && !G.scene?.on && !(B?.drawn > 0) && !B?.guarding && !B?.out && !G.foes?.close && !(G.foes?.busy > 0) && (G.mode === 'title' || (G.mode === 'play' && !P.frozen && !G.travel?.open && !G.travel?.moving) || (G.mode === 'machine' && !G.travel.moving && !G.travel.hold && G.travel.drag == null)); }
  private pool(P: Player): Habit[] {
    const sit = P.state === 'sit', left = !!P.hand.kind, wet = G.era === 1, calm = (G.calm?.(P) ?? 99) + 0.35; if (!sit && this.greet(P)) return [HELLO]; if (sit && G.leverBall) return SEAT; // the right hand stays on the lever
    return ALL.filter((h) => h.dur < calm && (!h.after || this.fid.since > h.after) && (!sit || h.sit) && (!left || h.uses === 'r' || !h.uses) && (!h.era || h.era.includes(G.era)) && !(wet && h.id === 'kick' && G.iceY != null && P.surf === 'ice') && !(settings.reduceMotion && h.id === 'dance'));
  }
  /** Is there somebody to wave to who has not been waved to lately? */
  private greet(P: Player) { this.friend = null; let best = 15; for (const n of Object.values(G.cast?.people ?? {}) as Npc[]) { if (n.era !== G.era || !n.root.visible || (this.waved.get(n.id) ?? -99) > G.time - 80) continue; const d = Math.hypot(n.pos.x - P.pos.x, n.pos.z - P.pos.z), a = Math.abs(wrapPi(Math.atan2(n.pos.x - P.pos.x, n.pos.z - P.pos.z) - P.yaw - this.turn)); if (d > 4 && d < best && a < 1.5) { best = d; this.friend = n; } } if (this.friend) { this.waved.set(this.friend.id, G.time); this.friend.wavedAt(); } return !!this.friend; }
  /** Somebody, or some thing, worth a look. */
  private interest(P: Player): V3 | null {
    const l: [number, V3][] = [], from = P.yaw + this.turn, put = (x: number, y: number, z: number, far: number, keen = 1) => { const dx = x - P.pos.x, dz = z - P.pos.z, d = Math.hypot(dx, dz); if (d > 1.2 && d < far && Math.abs(wrapPi(Math.atan2(dx, dz) - from)) < 1.45) l.push([d / keen, V(x, y, z)]); };
    for (const n of Object.values(G.cast?.people ?? {}) as Npc[]) if (n.era === G.era && n.root.visible) { const h = n.head(V()); put(h.x, h.y, h.z, 20, 1.6); } for (const a of ((G.cast as any)?.all ?? []) as { era: number; root: THREE.Object3D }[]) if (a.era === G.era && a.root.visible) { const p = a.root.position; put(p.x, p.y + 0.7, p.z, 24); }
    for (const f of (G.foes?.here ?? [])) if (f.solid) put(f.pos.x, f.pos.y + f.h * 0.8, f.pos.z, 30, 2); if (!l.length) return null; l.sort((a, b) => a[0] - b[0]); return l[Math.min(l.length - 1, Math.floor(r() * Math.min(3, l.length)))][1];
  }
  /** Adds to a pose that is already standing or sitting quietly. */
  pose(P: Pose, h: Human, p: Player, v: number, dt: number) {
    const st = p.state, ok = (st === 'ground' || st === 'sit') && v < 0.2; this.still = ok ? this.still + dt : 0; const F = this.fid, free = this.free(p, v), w = ok ? 1 - smooth(0.1, 0.2, v) : 0; if (w > 0 && st === 'ground') { const y = P.headY, x = P.headP; stand(P, G.time, w, 1); if (G.talk?.active) { P.headY = lerp(y, P.headY, 0.3); P.headP = lerp(x, P.headP, 0.3); } } // nobody lets the head wander off in the middle of a conversation
    F.step(dt, free, () => this.pool(p), P, (f, s) => h.feel(f, s), p.brace > 0.12); const S = F.S;
    if (F.cur?.id === 'wave' && this.friend) S.look = this.friend.head(this.tip); // eyes: the habit's own business first, then the neighbours
    if (free && !F.cur) { this.seeT -= dt; if (this.seeT < 0) { this.see = r() < 0.6 ? this.interest(p) : null; this.seeT = this.see ? r.range(1.8, 3.6) : r.range(1.4, 3.4); } } else this.see = null; const eye = S.look ?? this.see; if (eye && !G.talk?.active) { h.look = eye; this.mine = true; } else if (this.mine) { this.mine = false; if (!G.talk?.active) h.look = null; }
    // after a while, turn half round and let the face be seen
    if (free && st === 'ground' && G.mode === 'play') { const c = G.r.camera.position, a = wrapPi(Math.atan2(c.x - p.pos.x, c.z - p.pos.z) - p.yaw); if (current) this.aim = 0; else if (F.since > 7 && this.nap <= 0) { this.nap = r.range(11, 17); const s = r.sign(); this.aim = Math.abs(this.aim) > 0.1 && r() < 0.35 ? 0 : wrapPi(a + s * r.range(0.25, 0.75)); } this.nap -= dt; this.turn = turnTo(this.turn, this.aim, 2.4 * dt); } else { this.nap = 0; if (this.turn) { p.yaw = wrapPi(p.yaw + this.turn); this.turn = this.aim = 0; } }
    if (S.puff) this.puff(S.puff, h, p); this.show(S.prop, h, p);
  }
  /** Where the feet should be, or null if they may stay as they are. */
  feet(v: number) { return this.still > 0.5 && v < 0.12 ? this.S.feet ?? EASY : null; }
  private puff(k: 'breath' | 'dust' | 'snow', h: Human, p: Player) { const s = Math.sin(p.yaw + this.turn), c = Math.cos(p.yaw + this.turn); if (k === 'breath') h.puff(); else { const f = p.biped.feet[1].p; G.fx.burst(4, { x: f.x + s * 0.14, y: f.y + 0.04, z: f.z + c * 0.14, vx: s * 0.9, vz: c * 0.9, vy: 0.45, size: 0.05, grow: 0.26, life: 0.5, hex: ['#c9a878', '#ffffff', '#cfe0a8', '#e6ecdf', '#d9c48f', '#d9b9a4'][G.era], a: 0.42, drag: 2.6 }, 0.07, 0.5); } }
  private show(k: string | null, h: Human, p: Player) {
    if (!k) { if (this.tick) this.tick.visible = false; return; } if (!this.tick) { this.tick = drawn(watch, rng(12)); this.tick.scale.setScalar(1.5); G.r.scene.add(this.tick); } const m = this.tick; m.visible = h.root.visible; m.position.copy(h.handL.position).applyMatrix4(h.root.matrixWorld);
    const s = Math.sin(h.yaw), c = Math.cos(h.yaw), H = h.headTop.getWorldPosition(V()), near = m.position.distanceTo(H) < 0.3; m.position.y += 0.045; m.position.x -= s * 0.01; m.position.z -= c * 0.01; m.rotation.set(0, h.yaw + (near ? -Math.PI / 2 : Math.PI), 0, 'YXZ'); if (!near) m.rotateX(-1.2); // its face to the face that is reading it
  }
  /** Works out where the umbrella is while it is being played with. */
  place(h: Human, q: THREE.Quaternion, p: V3) {
    const u = this.S.um, root = h.root, wq = root.quaternion, d = u.dir.clone().applyQuaternion(wq).normalize(), f = u.face.clone().applyQuaternion(wq); p.copy(h.handR.position).applyMatrix4(root.matrixWorld);
    if (u.foot) { if (!this.planted) { this.planted = V(...u.foot).applyMatrix4(root.matrixWorld); this.planted.y = G.terrain && !G.player.col ? G.terrain.h(this.planted.x, this.planted.z) : this.planted.y; if (Math.abs(this.planted.y - root.position.y) > 0.3) this.planted.y = root.position.y; emit('tock', this.planted); } d.copy(this.planted).sub(p).normalize(); p.copy(this.planted).addScaledVector(d, -1.075); } else { this.planted = null; p.addScaledVector(d, -u.slide); p.y += u.lift; }
    f.addScaledVector(d, -f.dot(d)); if (f.lengthSq() < 1e-4) f.set(0, 0, 1).applyQuaternion(wq).addScaledVector(d, -d.z); f.normalize(); q.setFromRotationMatrix(M4.makeBasis(X.crossVectors(d, f), d, f)); if (u.roll) q.multiply(Q1.setFromAxisAngle(Y1, u.roll));
  }
  reset() { this.fid.cur = null; this.fid.S.reset(); this.turn = this.aim = this.still = 0; this.waved.clear(); this.show(null, null as any, null as any); }
}
const M4 = new THREE.Matrix4(), X = V(), Q1 = new THREE.Quaternion(), Y1 = V(0, 1, 0);
