import * as THREE from 'three';
import { FEEL, Human, Pose, type Feeling } from '../actors/human';
import { Umbrella, type Dress } from '../actors/umbrella';
import { emit, G } from '../core/g';
import { clamp, col, damp, lerp, smooth, wrapPi } from '../core/math';
import { Swoosh } from '../render/swoosh';
import { U } from '../render/uniforms';
import { TINTS } from './brolly';
import { Wick } from './fire';
import { InHand, type Item } from './items';
import { MERRYN, type Player, type State } from './player';
import { Skiff } from './skiff';
import type { Look } from '../actors/human';

type V3 = THREE.Vector3; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------------------------------------ what the other one wears
const vat = new Map<string, THREE.Color>(), H = { h: 0, s: 0, l: 0 };
/** Blue cloth comes out the colour of old wine, red ribbon comes out blue. Leather, brass and linen don't take it. */
const dye = (c: THREE.Color) => { const k = c.getHexString(); let q = vat.get(k); if (!q) { q = c.clone(); c.getHSL(H, THREE.SRGBColorSpace); if (H.s > 0.28 && H.h > 0.5 && H.h < 0.66) q.setHSL(0.972, Math.min(1, H.s * 1.08), H.l * 1.02, THREE.SRGBColorSpace); else if (H.s > 0.55 && (H.h < 0.045 || H.h > 0.95)) q.setHSL(0.555, H.s * 0.9, H.l, THREE.SRGBColorSpace); vat.set(k, q); } return q; };
/** There are two of you. This is normal, as far as anybody can tell: the other one is from a valley where the tailor had different cloth. */
export const OTHER: Look = { ...MERRYN, hair: '#2f64a8', tip: '#74c8ee', root: '#1d3f78', scarf: '#f0b23c', dye, face: { ...MERRYN.face, iris: ['#ffbe58', '#7a3a10'], lash: '#1b1c3a', brow: '#23427c', lip: '#6f2a38' } };
const WINE: Dress = ['#9c3245', '#872a3b', '#5fb7d3', '#4aa0c0', '#fff4d8', '#f3e6c6', '#e2b04a', '#d19d3c', '#3f86a3', '#5f3a2c', '#2f7fae'];

// ------------------------------------------------------------------------------------------------ frames of numbers
const clock = () => (performance.now() / 1000) % 4096;
/** Numbers from the other side, a frame at a time. They are played back a moment late, so that there is nearly always a frame on either side of now. */
export class Tape {
  private q: Float32Array[] = []; private off = 1e9; private out: Float32Array; /** How long ago the newest one was sent, more or less, in seconds. */ get age() { const l = this.q[this.q.length - 1]; return l ? clock() - this.off - l[0] : 99; }
  /** `turns` are angles, `quats` begin a quaternion, everything from `hard` on is taken as it is; the three numbers at `at` are a place, and a leap of `far` metres is a leap. */
  constructor(size: number, private o: { turns?: number[]; quats?: number[]; hard: number; at?: number; far?: number; snap?: [number, number] }) { this.out = new Float32Array(size); }
  put(v: DataView) { const f = new Float32Array(v.buffer, 4), l = this.q[this.q.length - 1]; if (l && l[0] - f[0] > 2000) this.clear(); else if (l && f[0] <= l[0]) return; const d = clock() - f[0]; this.off = Math.min(d, this.off + 0.002); if (d - this.off > 3) this.off = d; this.q.push(f); if (this.q.length > 16) this.q.shift(); }
  clear() { this.q.length = 0; this.off = 1e9; }
  /** How things stood `late` seconds ago. The frame returned is used again next time. */
  read(late = 0.085): Float32Array | null {
    const q = this.q, { o, out } = this; if (!q.length) return null; const t = clock() - this.off - late; while (q.length > 2 && q[1][0] <= t) q.shift(); const a = q[0], b = q[1] ?? a; let k = a === b ? 0 : clamp((t - a[0]) / (b[0] - a[0])); const i0 = o.at; if (i0 != null && Math.hypot(b[i0] - a[i0], b[i0 + 1] - a[i0 + 1], b[i0 + 2] - a[i0 + 2]) > (o.far ?? 6)) k = k < 1 ? 0 : 1;
    const n = Math.min(out.length, a.length, b.length); for (let i = 0; i < o.hard; i++) out[i] = a[i] + (b[i] - a[i]) * k; for (let i = o.hard; i < n; i++) out[i] = k < 0.5 ? a[i] : b[i]; for (const i of o.turns ?? []) out[i] = a[i] + wrapPi(b[i] - a[i]) * k;
    if (o.snap) for (let i = o.snap[0]; i < o.snap[1]; i++) if (Math.abs(b[i] - a[i]) > 3) out[i] = k < 0.5 ? a[i] : b[i];
    for (const i of o.quats ?? []) { let d = 0, l = 0; for (let j = i; j < i + 4; j++) d += a[j] * b[j]; for (let j = i; j < i + 4; j++) { out[j] = a[j] + ((d < 0 ? -b[j] : b[j]) - a[j]) * k; l += out[j] ** 2; } l = Math.sqrt(l) || 1; for (let j = i; j < i + 4; j++) out[j] /= l; } return out;
  }
}
/** A sheet for such a frame: `kind` says what it is about. */
export function page(kind: number, size: number) { const bytes = new Uint8Array(4 + size * 4); bytes[0] = kind; return { bytes, f: new Float32Array(bytes.buffer, 4), stamp() { this.f[0] = clock(); return bytes; } }; }

/** What a frame about a body says, in this order. What comes after `hard` cannot be anything in between. */
const SAYS = { t: 1, at: 3, yaw: 1, num: Pose.nums.length, vec: 18, feet: 10, vel: 3, soft: 9, look: 3, umb: 3, turn: 4, can: 3, sweep: 2, when: 3, down: 2, looks: 1, state: 1, mood: 1, item: 1, tint: 1, is: 1 };
const I = {} as Record<keyof typeof SAYS, number>; let size = 0; for (const k in SAYS) { I[k as keyof typeof SAYS] = size; size += SAYS[k as keyof typeof SAYS]; }
const VECS = ['hl', 'hr', 'el', 'er', 'fl', 'fr'] as const, STATES: State[] = ['ground', 'air', 'glide', 'dive', 'slide', 'mantle', 'roll', 'zip', 'swim', 'under', 'boat', 'sit', 'ride', 'act', 'swing', 'plunge', 'hurt', 'fish', 'finale'], MOODS = Object.keys(FEEL) as Feeling[], ITEMS: Item[] = ['torch', 'carrot', 'fern', 'lantern', 'tin', 'stick', 'seed'];
export const IS = { seen: 1, fair: 2, tea: 4, lever: 8, going: 16, held: 32, busy: 64 };
const mine = page(2, size);

/** The other person in the valley: somebody else's elbows, on this side of the wire. Coat and hair are blown about by the wind here. */
export class Friend {
  human = new Human(OTHER, 2); umb = new Umbrella(WINE).warm(); hand = new InHand(true); skiff = new Skiff(); readonly swoosh = new Swoosh(); pos = V(); vel = V(); yaw = 0; t = 0; spd = 0; state: State = 'ground'; /** Bits of `IS`. */ is = 0; /** Where they are in time, how fast they are going, and their hand on the lever. */ when = { s: 2, speed: 0, lever: 0 }; here = false; readonly eye = 1.45; readonly wick = new Wick(); /** How far the floor under them is out, compared with the one over there. */ private dy = 0; private gasp = 0;
  private tape = new Tape(size, { turns: [I.yaw, I.feet + 4, I.feet + 9], quats: [I.turn], hard: I.down, at: I.at, snap: [I.num, I.num + SAYS.num] }); private feet = [0, 1].map(() => ({ p: V(), pitch: 0, yaw: 0, down: false })); private sees = V(); private ring = 0; private side = 0; private swapped = false; private wears: Feeling = 'calm';
  constructor() { this.human.goal = this.human.pose; for (const o of [this.human.root, this.umb.group]) { o.visible = false; G.r.show(o, { shadow: 'dynamic', reflect: true }); G.r.scene.add(o); } G.r.show(this.swoosh.mesh, { late: true }); G.r.scene.add(this.swoosh.mesh); G.lights.push(this.wick.lamp); }
  get speed() { return this.spd; } get airborne() { return this.state === 'air' || this.state === 'glide' || this.state === 'dive'; } /** Not standing in anything wet. */ get dry() { return G.iceY != null || this.pos.y > U.uWater.value - 0.03; }
  /** The visitor is the one in the wine-red coat, on both sides: over there, this one is worn by whoever is playing. */
  swap(on: boolean) { if (on === this.swapped) return; this.swapped = on; const P = G.player as Player, h = P.human, u = P.umb; P.dress(this.human, this.umb); this.human = h; this.umb = u; h.goal = h.pose; h.look = null; this.hide(); }
  hide() { this.here = false; this.human.root.visible = this.umb.group.visible = false; this.hand.set(null); this.wick.lamp.k = 0; this.tape.clear(); this.swoosh.clear(); this.skiff.after(this, 0, false); G.r.water.float(0, 0, 0, 0, 0, 'person', 1); }
  hears(v: DataView) { this.tape.put(v); }
  /** Seconds since the last sign of life. */ get age() { return this.tape.age; }
  /** How tall they stand just now: where a label goes. */ top(o: V3) { return o.copy(this.human.headTop.position).applyMatrix4(this.human.root.matrixWorld); }

  /** One frame of whoever is playing here. */
  static tell(is: number): Uint8Array {
    const P = G.player as Player, h = P.human, p = h.pose, u = P.umb, g = u.group, o = mine.f, T = G.travel, at = h.root.position; let n = 1; const v = (q: V3) => { o[n++] = q.x; o[n++] = q.y; o[n++] = q.z; };
    v(at); o[n++] = h.yaw; for (const k of Pose.nums) o[n++] = p[k]; for (const k of VECS) v(p[k]); for (const f of P.biped.out) { v(f.p); o[n++] = f.pitch; o[n++] = f.yaw; } v(P.vel); for (const q of [h.footW, h.stress, h.gather, h.flow, h.talk, h.gaze.x, h.gaze.y, P.t, P.hand.kind === 'torch' ? G.fire.k : 0]) o[n++] = q; if (h.look) v(h.look); else n += 3;
    v(g.position); o[n++] = g.quaternion.x; o[n++] = g.quaternion.y; o[n++] = g.quaternion.z; o[n++] = g.quaternion.w; o[n++] = g.scale.x; o[n++] = u.open; o[n++] = u.slid; const s = G.brolly.stroke; o[n++] = s[0]; o[n++] = s[1]; o[n++] = T.s; o[n++] = T.speed; o[n++] = T.lever;
    for (const f of P.biped.out) o[n++] = f.down ? 1 : 0; o[n++] = h.look ? 1 : 0; o[n++] = STATES.indexOf(P.state); o[n++] = MOODS.indexOf(h.mood); o[n++] = P.hand.kind ? ITEMS.indexOf(P.hand.kind) : -1; o[n++] = s[2]; o[n++] = is | (h.root.visible ? IS.seen : 0) | (P.hand.obj?.visible ? IS.held : 0); return mine.stamp();
  }
  /** Reads the newest frames and stands the body up accordingly. */
  update(dt: number) {
    const f = this.tape.read(), h = this.human; if (!f) return; const p = h.pose; let n = I.num; const v = (q: V3, i: number) => q.set(f[i], f[i + 1], f[i + 2]), is = (this.is = f[I.is]), seen = !!(is & IS.seen), st = STATES[f[I.state]] ?? 'ground', S = I.soft;
    if (st !== this.state) { this.state = st; if (st === 'roll' || st === 'swing') this.swoosh.live = false; } this.here = seen; h.root.visible = this.umb.group.visible = seen; this.when.s = f[I.when]; this.when.speed = f[I.when + 1]; this.when.lever = f[I.when + 2]; v(this.pos, I.at); v(this.vel, I.vel); this.yaw = f[I.yaw]; this.t = f[S + 7]; this.spd = Math.hypot(this.vel.x, this.vel.z); this.swoosh.update(dt); if (!seen) { this.hand.set(null); this.wick.dark(dt); return; } this.dy = damp(this.dy, this.deck(), 14, dt); this.pos.y += this.dy;
    for (const k of Pose.nums) p[k] = f[n++]; for (const k of VECS) { v(p[k], n); n += 3; } for (const [i, q] of this.feet.entries()) { const o = I.feet + i * 5; v(q.p, o).y += this.dy; q.pitch = f[o + 3]; q.yaw = f[o + 4]; const down = f[I.down + i] > 0.5; if (down && !q.down) this.step(q.p); q.down = down; }
    h.feet = this.feet; h.footW = f[S]; h.stress = f[S + 1]; h.gather = f[S + 2]; h.flow = f[S + 3]; h.talk = f[S + 4]; h.gaze.set(f[S + 5], f[S + 6], 0); h.look = f[I.looks] > 0.5 ? v(this.sees, I.look).setY(this.sees.y + this.dy) : null; h.yaw = this.yaw; const mood = MOODS[f[I.mood]] ?? 'calm'; if (mood !== this.wears) h.feel((this.wears = mood));
    const water = U.uWater.value, ice = G.iceY != null, boat = st === 'boat', g = this.umb.group; h.level = ice || boat || G.s % 1 ? -999 : water; v(g.position, I.umb).y += this.dy; g.quaternion.set(f[I.turn], f[I.turn + 1], f[I.turn + 2], f[I.turn + 3]); g.scale.setScalar(f[I.can]); this.umb.set(clamp(f[I.can + 1])); this.umb.slide(f[I.can + 2]); if (boat) this.skiff.read(g.quaternion); h.room = boat && this.t > 0.2 ? this.skiff.room(this) : null;
    const W = U.uWind.value, ws = G.windNow ?? W.z; h.wind.set(W.x * ws * 2.6, 0, W.y * ws * 2.6); h.update(dt, this.pos); this.hand.set(ITEMS[f[I.item]] ?? null); this.hand.place(h.handL, h.root, h.yaw, !!(is & IS.held), clamp(this.spd * 0.05, 0, 0.3)); if (this.hand.kind === 'torch' && G.era === 1) this.wick.burn(dt, this.hand.tip, this.vel, f[S + 8], G.gustOn(this)); else this.wick.dark(dt);
    this.skiff.after(this, dt, boat); const k = f[I.sweep + 1]; this.swoosh.follow(g, dt, f[I.sweep], k, k > 0.02 && st === 'swing' ? col(TINTS[f[I.tint]] ?? '#ffb338') : null); this.swim(dt, st, water, ice);
  }
  /** What goes up and down over there does so here as well, but not to the centimetre. */
  private deck() { const c = G.era === 2 ? G.eras[2].balloon?.col : G.era === 3 ? G.eras[3].lift?.col : null; return c && G.both.on(c) ? clamp(c.y1 - this.pos.y, -0.6, 0.6) : 0; }
  private step(p: V3) { if (this.state !== 'ground' && this.state !== 'slide') return; if (G.iceY == null && p.y < U.uWater.value - 0.03) G.wet.wade(p.x, p.z, 0.2 + this.spd * 0.07, this.spd > 2.6 ? 0.5 : 0); else if (this.spd > 0.4) emit('npcstep', this, this.spd, p); }
  /** What a second person does to the water. */
  private swim(dt: number, st: State, water: number, ice: boolean) {
    const W = G.r.water, { pos, vel } = this, v = this.spd, deep = ice ? 0 : water - pos.y, s = st === 'swim', body = ice ? 0 : s ? (v > 2.1 ? 0.24 : 0.19) : deep > 0.12 && deep < 1.5 && st === 'ground' ? lerp(0.12, 0.21, smooth(0.2, 1, deep)) : 0, a = Math.sin(this.yaw) * 0.12, b = Math.cos(this.yaw) * 0.12;
    if (!(st === 'boat' && this.skiff.hull(this, this.umb, 0.98, 1))) W.float(pos.x + (s ? a : 0), pos.z + (s ? b : 0), body, vel.x, vel.z, 'person', 1); this.human.face.uSoak.value = damp(this.human.face.uSoak.value, s || st === 'under' ? 1 : 0, s ? 4 : 0.12, dt);
    if (st === 'under' && (this.gasp -= dt) < 0) { this.gasp = 1.5 + Math.random() * 1.3; const o = this.top(V()); for (let i = 0; i < 6; i++) G.after(i * 0.07, () => G.wet.bubble(o.x + (Math.random() - 0.5) * 0.16, o.y - 0.2, o.z + (Math.random() - 0.5) * 0.16, 0.02 + Math.random() * 0.05)); }
    if (s && (this.ring -= dt * (0.7 + v * 0.75)) < 0) { this.ring = 1; const q = (this.side = 1 - this.side) ? 1 : -1, y = this.yaw + q * 0.7; W.ripple(pos.x + Math.sin(y) * 0.42, pos.z + Math.cos(y) * 0.42, 0.2 + 0.1 * v); if (v > 2) G.wet.spray(pos.x + Math.sin(y) * 0.5, pos.z + Math.cos(y) * 0.5, 5, 1.1, 0.06, 0.4); }
  }
}
