import * as THREE from 'three';
import { add, both, hand, L, on, R, via, type Side, type T3 } from '../actors/idle';
import type { Feeling, Human, Pose } from '../actors/human';
import { emit, G, on as when } from '../core/g';
import { tx, type Tx } from '../core/i18n';
import { inp } from '../core/input';
import { clamp, ease, lerp, smooth, TAU, turnTo, wrapPi } from '../core/math';
import { party } from '../net/party';
import { U } from '../render/uniforms';
import { blocked } from '../world/colliders';
import type { Player } from './player';

type V3 = THREE.Vector3; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A = V(), B = V(), D = V();
/** `s` is the hand that speaks, `two` whether the other one may help; `d` is where the thing is, from the shoulder, in body space. */
type Do = (P: Pose, t: number, k: number, s: Side, two: boolean, d: T3) => void;
export interface Sign { id: string; /** Name of its picture. */ icon: string; t: Tx; dur: number; face: Feeling; /** What it is about: a place somebody points at, the machine, or whoever makes it. */ mark?: 'there' | 'machine' | 'me'; do: Do }

const other = (s: Side) => -s as Side, POINT = 0.5;
/** An arm that ends where the finger would be, if gloves had one to spare. */
const point = (P: Pose, s: Side, d: T3, reach: number, k: number) => hand(P, s, [0.17 + d[0] * s * reach, 0.02 + d[1] * reach, d[2] * reach], k, [0.7, -0.8, -0.3], 0.18);
/** Eight things that can be said without a word, across a whole lake. */
export const SIGNS: Sign[] = [
  { id: 'hello', icon: 'wave', t: tx('Hello!', 'Hai!'), dur: 2.4, face: 'joy', do(P, t, k, s) {
    const w = Math.sin(t * 13) * on(t, 0.2, 2.1); hand(P, s, [0.30 + 0.085 * w, 0.36, 0.08], k, [0.8, -0.6, -0.25], 0.02); add(P, k, { bend: -s * 0.08, headR: -s * 0.1, headP: -0.05, spine: -0.03 }); P.y += 0.03 * Math.abs(Math.sin(t * 6.5)) * k; } },
  { id: 'here', icon: 'here', t: tx('Over here!', 'Ke sini!'), dur: 2.7, face: 'happy', mark: 'me', do(P, t, k, s, two) {
    const q = 0.5 - 0.5 * Math.cos(t * TAU * 1.35); hand(P, s, via(q, [0, [0.21, 0.36, 0.33]], [1, [0.07, 0.07, 0.25]]), k, [0.9, -0.45, -0.1], 0.05 + 0.6 * q); if (two) hand(P, other(s), [0.115, 0.085, 0.165], k, [0.95, -0.55, -0.1], 0.35); add(P, k, { pitch: -0.05 * q, spine: -0.04 - 0.05 * q, headP: -0.12, twist: -s * 0.12 * (1 - q) }); } },
  { id: 'look', icon: 'look', t: tx('Look at that!', 'Lihat itu!'), dur: 2.6, face: 'surprise', mark: 'there', do(P, t, k, s, two, d) {
    point(P, s, d, POINT - 0.05 * on(t, 0.5, 0.8, 0.1) - 0.05 * on(t, 0.95, 1.25, 0.1), k); if (two) hand(P, other(s), [0.075, 0.325, 0.15], on(t, 0.7, 2.6, 0.3) * k, [1, 0.05, 0.05], 0.05); add(P, k, { twist: clamp(Math.atan2(d[0], d[2]), -0.5, 0.5) * 0.6, pitch: 0.05, spine: -0.04 }); } },
  { id: 'hooray', icon: 'hooray', t: tx('Hooray!', 'Hore!'), dur: 2.3, face: 'joy', do(P, t, k, s, two) {
    const b = Math.abs(Math.sin(t * 7.6)), p: T3 = [0.215 + 0.03 * Math.sin(t * 15), 0.40 + 0.075 * b, 0.07]; if (two) both(P, p, k, [0.95, 0.1, -0.15], 0.85); else hand(P, s, p, k, [0.95, 0.1, -0.15], 0.85); add(P, k, { y: -0.06 + 0.1 * b, headP: -0.2, spine: -0.07 }); } },
  { id: 'wait', icon: 'wait', t: tx('Wait!', 'Tunggu!'), dur: 2.4, face: 'firm', do(P, t, k, s, two) {
    const push = on(t, 0.12, 0.42, 0.1, 0.2); hand(P, s, [0.10, 0.10, 0.435 + 0.045 * push], k, [0.75, -0.75, -0.1], 0); P[s > 0 ? 'bl' : 'br'] -= 1.15 * k; if (two) hand(P, other(s), [0.175, -0.375, 0.04], k, [1, 0.1, -0.3], 0.35); add(P, k, { spine: -0.05, headY: 0.13 * Math.sin((t - 0.3) * 9) * on(t, 0.35, 1.5, 0.2), twist: s * 0.16 }); } },
  { id: 'go', icon: 'go', t: tx('To the machine!', 'Ayo ke mesin waktu!'), dur: 2.6, face: 'happy', mark: 'machine', do(P, t, k, s, two, d) {
    const w = 1 - smooth(0.18, 0.46, t), c = Math.abs(Math.sin((t - 0.46) * 6.4)) * on(t, 0.5, 2.1, 0.1); if (w > 0) hand(P, s, [0.28, 0.12, -0.22], w * k, [0.9, -0.2, -0.6], 0.6); point(P, s, d, POINT - 0.09 * c, (1 - w) * k); if (two) hand(P, other(s), [0.2, -0.16 + 0.05 * c, 0.23], k, [0.7, -0.8, -0.4], 0.85); add(P, k, { pitch: 0.1 - 0.12 * w, twist: s * (0.2 * w) + clamp(Math.atan2(d[0], d[2]), -0.5, 0.5) * 0.6 * (1 - w), headP: -0.08 }); } },
  { id: 'help', icon: 'help', t: tx('Help!', 'Tolong!'), dur: 2.7, face: 'worry', mark: 'me', do(P, t, k, s, two) {
    const c = Math.cos(t * 8.6), p: T3 = [0.16 + 0.17 * c, 0.455 - 0.05 * Math.abs(c), 0.1]; if (two) both(P, p, k, [0.95, 0.05, -0.05], 0.03); else hand(P, s, p, k, [0.95, 0.05, -0.05], 0.03); add(P, k, { headP: -0.14, spine: -0.03, y: 0.02 * Math.abs(Math.sin(t * 8.6)) - 0.01 }); } },
  { id: 'thanks', icon: 'thanks', t: tx('Thanks!', 'Makasih!'), dur: 2.4, face: 'happy', do(P, t, k, s, two) {
    const b = ease(on(t, 0.3, 1.75, 0.4, 0.5)) * k; hand(P, s, [-0.035, -0.065, 0.17], k, [0.85, -0.55, -0.05], 0.06); if (two) hand(P, other(s), [0.235, -0.45, -0.05], k, [0.6, -0.1, -0.9], 0.2); add(P, b, { pitch: 0.24, spine: 0.24, headP: 0.26, y: -0.015 }); } },
];
/** Something that is being said: over whose head, and for how much longer. */
export interface Said { sign: Sign; t: number }
/** Something that has been pointed at; `m` is which of the moving things it is, if it is one. */
export interface Mark { sign: Sign; at: V3; m: number; t: number }
interface Thing { x: number; y: number; z: number; r: number; m: number }

/** Making oneself understood. The friend's elbows arrive by the usual way; what is sent here is only which sign it is, and what it is about. */
export class Signs {
  cur: Sign | null = null; t = 0; /** The list of them is open. */ open = false; /** Over one's own head, and over the friend's. */ said: (Said | null)[] = [null, null]; marks: (Mark | null)[] = [null, null]; /** Seconds for which the friend wants to be found. */ calling = 0;
  private side: Side = R; private two = true; private place = V(); private wait = 0; private to: T3 = [0, 0, 1]; private gaze = V(); private mine = false;
  constructor() {
    party.hear('s', ([i, x, y, z, m]: number[]) => { const s = SIGNS[i]; if (!s || !G.both.other) return; this.say(1, s, V(x, y, z), m); if (s.mark === 'me') this.calling = 10; });
    when('digit', (n: number) => { if (G.mode === 'play') this.make(n - 1); }); for (const e of ['arrive', 'title']) when(e, () => this.clear()); when('party', (s: string) => { if (s === 'lost') this.clear(); });
  }
  clear() { this.cur = null; this.open = false; this.said = [null, null]; this.marks = [null, null]; this.calling = 0; }
  /** Somebody is there to see it, and nothing else is going on. */
  get may() { return !!G.both.other && G.mode === 'play' && !G.paused && !G.talk.active && !G.scene.on && !G.giants?.filming && !G.travel.open; }
  /** Closes the list; false if it was not open. */
  shut() { const was = this.open; this.open = false; return was; }
  make(i: number): boolean {
    const s = SIGNS[i], P = G.player as Player; if (!s || !this.may || this.wait > 0) return false; this.wait = 0.8; this.open = false; const at = V(); let m = -1;
    if (s.mark === 'there') m = this.aim(at); else if (s.mark === 'machine') at.set(0, G.terrain.h(0, 0), 0); else at.copy(P.pos); const n = (v: number) => Math.round(v * 100) / 100; party.say('s', [i, n(at.x), n(at.y), n(at.z), m]); this.say(0, s, at, m);
    this.cur = s; this.t = 0; this.place.copy(at); const held = !!P.hand.kind, out = G.brolly.out || G.brolly.drawn > 0 || G.brolly.guarding || P.shield || !!G.leverBall; this.two = !held && !out; if (s.mark === 'there' || s.mark === 'machine') A.copy(at).sub(P.pos); else { const o = G.both.other; A.copy(o ? o.pos : at).sub(P.pos); }
    const a = wrapPi(Math.atan2(A.x, A.z) - P.yaw), left = this.stands(P) ? false : a > 0.15; this.side = out ? L : held ? R : left && s.mark ? L : R; P.idle.fid.stop(); P.human.feel(s.face, s.dur * 0.92); return true;
  }
  private say(w: 0 | 1, s: Sign, at: V3, m: number) {
    this.said[w] = { sign: s, t: 0 }; if (s.mark === 'there' || s.mark === 'machine') { this.marks[w] = { sign: s, at, m, t: 0 }; if (s.mark === 'there') { const g = this.where(this.marks[w]!, B); G.fx.burst(12, { x: g.x, y: g.y + 0.2, z: g.z, vy: 0.6, kind: 5, size: 0.2, life: 0.75, hex: w ? G.both.hue : '#ffe39a', a: 1 }, 0.5, 2.2); } }
    if (s.id === 'hooray') { const o = w ? G.both.other : G.player, p = o.pos as V3; for (let j = 0; j < 3; j++) G.after(0.15 + j * 0.42, () => G.fx.burst(9, { x: p.x, y: p.y + 2.05, z: p.z, vy: 1.4, g: 3.2, kind: 5, size: 0.15, life: 0.8, hex: ['#ffd977', '#8beaf8', '#ff9a7a'][j], a: 1 }, 0.35, 1.7)); }
    emit('sign', s.id, !w, w ? G.both.other!.pos : G.player.pos);
  }
  // ------------------------------------------------------------------------------------------------ pointing
  /** Everything that moves and might be worth a finger. The order is the same on both sides. */
  private things(): Thing[] {
    const l: Thing[] = [], put = (m: number, p: V3, up: number, r: number) => l.push({ x: p.x, y: p.y + up, z: p.z, r, m });
    G.cast.movers(G.era).forEach((b: any, i: number) => { if (!b.hidden) put(i, b.pos, b.c ? b.s * 0.4 : b.d ? b.d.hip * b.s * 0.9 : b.height * 0.6, b.c ? b.s * 0.7 : b.d ? Math.max(0.5, b.d.hip * b.s * 0.7) : 0.5); }); (G.flight.list as any[]).forEach((f, i) => { if (f.d.era === G.era && !f.giant) put(100 + i, f.pos, 0.9, 1.4); });
    (G.foes.all as any[]).forEach((f, i) => { if (f.solid && G.foes.here.includes(f)) put(200 + i, f.pos, f.h * 0.6, 0.8); }); const g = G.giants.here; if (g) put(300, g.pos, 2.6, 2.8); return l;
  }
  /** Where a mark is by now: the thing may have walked off with it. */
  where(k: Mark, o: V3): V3 { if (k.m < 0) return o.copy(k.at); const p = k.m < 100 ? G.cast.movers(G.era)[k.m]?.pos : k.m < 200 ? G.flight.list[k.m - 100]?.pos : k.m < 300 ? G.foes.all[k.m - 200]?.pos : G.giants.here?.pos; if (p) k.at.set(p.x, p.y + (k.m === 300 ? 4.4 : k.m >= 200 ? 1.2 : k.m >= 100 ? 1.8 : k.at.y - p.y > 0 && k.at.y - p.y < 12 ? k.at.y - p.y : 1.2), p.z); return o.copy(k.at); }
  /** What is in the middle of the picture, behind one's own back of the head: preferably somebody; or else a place. */
  private aim(o: V3): number {
    const c = G.r.camera as THREE.PerspectiveCamera, e = c.position, d = c.getWorldDirection(D), P = G.player.pos as V3, l0 = Math.hypot(P.x - e.x, P.z - e.z) + 1.2; let best: Thing | null = null, bar = 0.11; const s = G.story.shardAt?.(), l = this.things(); if (s) l.push({ x: s.x, y: s.y, z: s.z, r: 0.6, m: -1 }); l.push({ x: 0, y: G.terrain.h(0, 0) + 1.2, z: 0, r: 1.2, m: -1 });
    for (const q of l) { A.set(q.x, q.y, q.z).sub(e); const n = A.length(); if (n < l0 || n > 130) continue; const off = Math.acos(clamp(A.dot(d) / n, -1, 1)) - Math.atan(q.r / n); if (off < bar) { bar = Math.max(off, 0.004 * n * 0.01); best = q; } }
    if (best) { o.set(best.x, best.y + best.r * 0.7, best.z); return best.m; }
    for (let n = l0, step = 0.5; n < 125; n += step, step *= 1.012) { o.copy(d).multiplyScalar(n).add(e); if (Math.hypot(o.x, o.z) > 128) break; const g = Math.max(G.terrain.h(o.x, o.z), G.iceY ?? U.uWater.value); if (o.y < g + 0.05) { o.y = g + 0.1; return -1; } if (blocked(o.x, o.y, o.z, 0.05)) return -1; } o.copy(d).multiplyScalar(70).add(e); return -1;
  }
  // ------------------------------------------------------------------------------------------------ every frame
  /** Standing about, so that the whole body can turn to whatever it is. */
  private stands(P: Player) { return P.state === 'ground' && !P.airborne && P.speed < 0.3 && Math.hypot(inp.x, inp.y) < 0.12 && !P.goal; }
  update(dt: number) {
    this.wait -= dt; this.calling = Math.max(0, this.calling - dt); for (const i of [0, 1]) { const s = this.said[i]; if (s && (s.t += dt) > 3.4) this.said[i] = null; const m = this.marks[i]; if (m && (m.t += dt) > 9) this.marks[i] = null; } if (this.open && !this.may) this.open = false;
    const s = this.cur, P = G.player as Player; if (!s) { if (this.mine) { this.mine = false; P.human.look = null; } return; } this.t += dt; if (this.t > s.dur || !G.both.live) { this.cur = null; return; } const o = G.both.other;
    const p = s.mark === 'there' || s.mark === 'machine' ? (this.marks[0] ? this.where(this.marks[0], this.gaze) : this.gaze.copy(this.place)).setY(this.gaze.y + (s.mark === 'machine' ? 1 : 0)) : o ? o.top(this.gaze) : null; if (!p) return; if (s.id !== 'thanks' && s.id !== 'hooray') { P.human.look = p; this.mine = true; } if (this.stands(P) && (p.x - P.pos.x) ** 2 + (p.z - P.pos.z) ** 2 > 0.3) P.yaw = turnTo(P.yaw, Math.atan2(p.x - P.pos.x, p.z - P.pos.z), 9 * dt * (1 - smooth(0.5, 0.9, this.t)));
  }
  /** Adds to a pose that has something else to do; returns how fast the arms go there, or 0. */
  pose(P: Pose, h: Human, p: Player, um: string): number {
    const s = this.cur, st = p.state; if (!s || !(st === 'ground' || st === 'sit' || st === 'ride' || (st === 'swim' && p.spd < 1.4)) || p.airborne) return 0; if (um !== 'back' && um !== 'idle' && this.side === R) { this.side = L; this.two = false; } if (this.side === L && p.hand.kind) return 0; const k = ease(on(this.t, 0, s.dur, 0.2, 0.4)); if (k <= 0) return 0;
    A.copy(this.gaze).sub(p.pos); A.y -= 1.25; const a = Math.atan2(A.x, A.z) - h.yaw, f = Math.hypot(A.x, A.z), n = Math.hypot(f, A.y) || 1; let b = wrapPi(a); b = clamp(b, this.side > 0 ? -0.9 : -2.1, this.side > 0 ? 2.1 : 0.9); const c = f / n; this.to[0] = Math.sin(b) * c; this.to[1] = A.y / n; this.to[2] = Math.cos(b) * c; if (st === 'ride' || st === 'swim') { const y0 = P.y, p0 = P.pitch, s0 = P.spine; s.do(P, this.t, k, this.side, this.two, this.to); P.y = y0; P.pitch = lerp(P.pitch, p0, 0.7); P.spine = lerp(P.spine, s0, 0.4); } else s.do(P, this.t, k, this.side, this.two, this.to); return 15;
  }
}
