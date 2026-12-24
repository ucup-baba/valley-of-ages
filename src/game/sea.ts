import * as THREE from 'three';
import { bodyOf } from '../actors/seafolk';
import { emit, G } from '../core/g';
import { clamp, damp, lerp, smooth, TAU, turnTo, wrapPi } from '../core/math';
import { rng, type Rng } from '../core/rng';
import { save, touch } from '../core/state';
import { Swarm } from '../render/swim';
import { U } from '../render/uniforms';
import { FOUND, SEA } from '../text/sea';
import { AT } from '../world/layout';
import { HOMES } from '../world/reef';

/** shoal: together; roam: alone; drift: wherever the water goes; home: never far from an anemone; crawl: on foot; guest: curious about swimmers; far: out where it is deep; hole: comes up for a look */
type Mind = 'shoal' | 'roam' | 'drift' | 'home' | 'crawl' | 'guest' | 'far' | 'hole';
interface Role {
  id: string; body: string; mind: Mind; n: number; /** How many on a small machine. */ low?: number; where: [number, number, number]; /** Metres under the surface it likes best. */ deep: [number, number]; /** The least water it will go into. */ need: number;
  speed: number; dash?: number; turn?: number; spread?: number; size?: [number, number]; tint?: string[]; beat?: number; /** Comes up to breathe: every so many seconds, for so many. */ air?: [number, number]; /** Jumps: every so many seconds, and how fast it leaves the water. */ leap?: [number, number, number]; /** Only the shape of it, through the ice. */ shade?: boolean; back?: boolean; /** Lifts its head when it is up. */ rear?: number; /** Stands up in the water to look about. */ stand?: boolean;
}
const LAKE: [number, number, number] = [AT.lake[0], AT.lake[1], 28], CREST: [number, number, number] = [-28, 45, 14], DEEP: [number, number, number] = [-19, 55, 13], WEST: [number, number, number] = [-44, 48, 14], BAY: [number, number, number] = [-38, 98, 26], ALL: [number, number, number] = [-31, 68, 40];
/** Who is at home in which age. */
const ROLES: Role[][] = [
  [
    { id: 'silverling', body: 'silverling', mind: 'shoal', n: 36, low: 18, where: CREST, deep: [0.9, 3], need: 1.6, speed: 1.35, dash: 5, spread: 1.7, size: [0.85, 1.2], tint: ['#ffffff', '#f2fff4', '#e8f6ff'] }, { id: 'ammonite', body: 'ammonite', mind: 'drift', n: 10, low: 6, where: LAKE, deep: [1.1, 4.6], need: 2.3, speed: 0.32, size: [0.7, 1.35], tint: ['#ffffff', '#ffe9d0', '#f0f4ff'], back: true },
    { id: 'gar', body: 'gar', mind: 'roam', n: 3, where: WEST, deep: [0.5, 1.3], need: 1.7, speed: 0.6, dash: 4, turn: 0.9, size: [0.85, 1.15] }, { id: 'horseshoe', body: 'horseshoe', mind: 'crawl', n: 11, low: 7, where: LAKE, deep: [-0.5, 0.5], need: 0, speed: 0.10, size: [0.8, 1.35] },
    { id: 'turtle', body: 'turtle', mind: 'roam', n: 2, where: ALL, deep: [1.0, 3.2], need: 2.6, speed: 0.9, turn: 0.45, size: [0.85, 1.1], air: [24, 5] }, { id: 'plesiosaur', body: 'plesiosaur', mind: 'roam', n: 1, where: ALL, deep: [1.5, 3.4], need: 3.1, speed: 1.7, turn: 0.34, air: [22, 8], rear: 0.105 },
  ], [
    { id: 'char', body: 'salmon', mind: 'shoal', n: 15, low: 10, where: LAKE, deep: [0.5, 0.8], need: 1.2, speed: 1.0, spread: 2.3, size: [0.9, 1.35], shade: true }, { id: 'old', body: 'gar', mind: 'roam', n: 1, where: LAKE, deep: [0.6, 0.9], need: 2, speed: 1.15, turn: 0.22, size: [4.6, 4.7], shade: true }, { id: 'ringed', body: 'seal', mind: 'hole', n: 1, where: [-27, 41, 1], deep: [0, 0], need: 0, speed: 0, tint: ['#e8eef6'] },
  ], [
    { id: 'trout', body: 'trout', mind: 'shoal', n: 14, low: 9, where: LAKE, deep: [0.7, 2.4], need: 1.4, speed: 1.0, dash: 5, spread: 2.1, size: [0.8, 1.25], leap: [9, 26, 3.4] }, { id: 'perch', body: 'perch', mind: 'shoal', n: 16, low: 9, where: CREST, deep: [0.9, 2.8], need: 1.3, speed: 0.8, dash: 4.5, spread: 1.3, size: [0.8, 1.25] }, { id: 'pike', body: 'pike', mind: 'roam', n: 2, where: CREST, deep: [0.9, 2.4], need: 1.5, speed: 0.35, dash: 6, turn: 0.9, size: [0.9, 1.15] },
    { id: 'herring', body: 'herring', mind: 'shoal', n: 46, low: 22, where: DEEP, deep: [1.0, 3.6], need: 2.4, speed: 1.7, dash: 5.5, spread: 2.1, size: [0.85, 1.2] }, { id: 'salmon', body: 'salmon', mind: 'shoal', n: 6, low: 4, where: LAKE, deep: [0.9, 2.2], need: 2, speed: 1.5, dash: 5, spread: 2.4, size: [0.9, 1.15], leap: [6, 17, 5.2] },
    { id: 'grey', body: 'seal', mind: 'guest', n: 2, where: ALL, deep: [0.8, 2.8], need: 1.7, speed: 1.5, dash: 4, turn: 1.3, size: [0.95, 1.1], tint: ['#ffffff', '#e4dccf'], air: [14, 7], stand: true }, { id: 'basker', body: 'basker', mind: 'roam', n: 1, where: ALL, deep: [0.75, 1.1], need: 2.7, speed: 0.85, turn: 0.26 },
  ], [
    { id: 'tang', body: 'tang', mind: 'shoal', n: 24, low: 12, where: CREST, deep: [0.8, 2.8], need: 1.2, speed: 1.0, dash: 4.5, spread: 1.5, size: [0.85, 1.25] }, { id: 'clown', body: 'clown', mind: 'home', n: 14, low: 9, where: CREST, deep: [1, 4], need: 1, speed: 0.5, dash: 3, size: [0.75, 1.2] }, { id: 'butterfly', body: 'butterfly', mind: 'shoal', n: 10, low: 6, where: CREST, deep: [1.1, 3], need: 1.2, speed: 0.6, dash: 4, spread: 1.6, size: [0.85, 1.2] },
    { id: 'parrot', body: 'parrot', mind: 'shoal', n: 6, low: 4, where: CREST, deep: [1.4, 3.4], need: 1.4, speed: 0.7, dash: 4, spread: 2.2, size: [0.85, 1.2], tint: ['#ffffff', '#ffe0f0', '#e0fff4'] }, { id: 'moon', body: 'moon', mind: 'drift', n: 16, low: 9, where: LAKE, deep: [0.7, 3.4], need: 2, speed: 0.1, size: [0.7, 1.4] },
    { id: 'manta', body: 'manta', mind: 'roam', n: 2, where: LAKE, deep: [1.1, 2.8], need: 2.3, speed: 1.25, turn: 0.5, size: [0.85, 1.05], beat: 0.62 }, { id: 'dolphin', body: 'dolphin', mind: 'guest', n: 3, where: ALL, deep: [0.8, 2.6], need: 2, speed: 2.6, dash: 7, turn: 1.6, size: [0.9, 1.08], air: [9, 1.2], leap: [6, 15, 6.4] },
  ], [
    { id: 'lantern', body: 'lantern', mind: 'shoal', n: 36, low: 18, where: DEEP, deep: [1.3, 4], need: 2, speed: 1.0, dash: 4.5, spread: 2, size: [0.8, 1.3] }, { id: 'veil', body: 'veil', mind: 'shoal', n: 9, low: 6, where: CREST, deep: [0.6, 1.8], need: 1.2, speed: 0.55, dash: 2.6, spread: 2.3, size: [0.8, 1.2], tint: ['#ffffff', '#ffe8c8', '#fff4f0'] }, { id: 'lamp', body: 'lamp', mind: 'drift', n: 15, low: 9, where: LAKE, deep: [0.8, 3.2], need: 2.6, speed: 0.1, size: [0.6, 1.25], tint: ['#ffffff', '#ffd0f4', '#d0ffd8', '#fff0b8'] },
    { id: 'gardenback', body: 'gardenback', mind: 'roam', n: 1, where: LAKE, deep: [0.9, 1.7], need: 2.4, speed: 0.6, turn: 0.35, size: [1, 1.05], air: [18, 12] }, { id: 'ribbon', body: 'ribbon', mind: 'roam', n: 2, where: DEEP, deep: [1.4, 3.6], need: 2.2, speed: 0.9, turn: 0.7, size: [0.8, 1.1], beat: 1.6 },
  ], [
    { id: 'crawler', body: 'crawler', mind: 'crawl', n: 12, low: 8, where: LAKE, deep: [-0.9, 0.4], need: 0, speed: 0.22, size: [0.8, 1.4], tint: ['#ffffff', '#ffe0c8', '#e8c8d8'] }, { id: 'pale', body: 'pale', mind: 'shoal', n: 16, low: 9, where: DEEP, deep: [0.8, 2.6], need: 1.2, speed: 0.7, dash: 3.5, spread: 1.6, size: [0.8, 1.3] }, { id: 'rust', body: 'rust', mind: 'drift', n: 8, low: 5, where: LAKE, deep: [0.7, 1.7], need: 2.2, speed: 0.08, size: [0.6, 1.1] }, { id: 'whale', body: 'whale', mind: 'far', n: 1, where: BAY, deep: [1.9, 2.4], need: 3.2, speed: 1.5, turn: 0.13, air: [15, 7] },
  ],
];
interface Fry { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; bend: number; v: number; ph: number; s: number; tint: number[]; k: number; ox: number; oy: number; oz: number; gx: number; gy: number; gz: number; /** Until it thinks of somewhere else to go. */ t: number; fear: number; /** Up in the air, and how fast. */ up: boolean; vy: number; /** Until it next breathes, jumps. */ gasp: number; hop: number; hold: number; /** How far it is out of the water, 0 to 1. */ lift: number; nod: number; lit: number; blew: boolean; /** Until it next says something. */ say: number }
const N = new THREE.Vector3(), F0 = new THREE.Vector3(), EYE = new THREE.Vector3(), ONE = [1, 1, 1];
/** Where it is being looked at from. */
const eye = () => (G.eye ? EYE.set(G.eye[0], G.eye[1], G.eye[2]) : (G.r.camera.position as THREE.Vector3));
class School {
  list: Fry[] = []; lead: Fry; swarm: Swarm; L: number; seen = 0;
  constructor(public R: Role, public era: number, n: number, r: Rng) {
    const b = bodyOf(R.body); this.L = b.L; this.swarm = new Swarm(b, n, G.eras[era].grow, R.shade);
    const fry = (): Fry => { const c = R.tint ? new THREE.Color(r.pick(R.tint)) : null, k = r(); return { x: 0, y: 0, z: 0, yaw: r() * TAU, pitch: 0, roll: 0, bend: 0, v: R.speed, ph: r() * TAU, s: lerp(...(R.size ?? [1, 1]), r()), tint: c ? [Math.sqrt(c.r), Math.sqrt(c.g), Math.sqrt(c.b)] : ONE, k, ox: 0, oy: 0, oz: 0, gx: 0, gy: 0, gz: 0, t: 0, fear: 0, up: false, vy: 0, gasp: R.air ? R.air[0] * (0.2 + 0.8 * r()) : 1e9, hop: R.leap ? lerp(R.leap[0], R.leap[1], r()) : 1e9, hold: 0, lift: 0, nod: 0, lit: 0, blew: false, say: 2 + 5 * r() }; };
    this.lead = fry(); for (let i = 0; i < n; i++) { const f = fry(), a = i * 2.4, q = Math.cbrt((i + 0.5) / n) * (R.spread ?? 1); f.ox = Math.cos(a) * q * (0.7 + 0.6 * r()); f.oz = Math.sin(a) * q * (0.7 + 0.6 * r()); f.oy = (r() - 0.5) * q * 0.85; this.list.push(f); }
  }
}

/** The lake, the bay, and everybody in them. */
export class Sea {
  private schools: (School[] | null)[] = [null, null, null, null, null, null]; private r = rng(4711); private low = false; private glance = 0; /** The seal's hole. */ private hole = { t: 3, up: 0, st: 'down' as 'down' | 'up' };
  init() { this.low = G.r.q.name === 'low'; }
  /** Makes one age's animals. Called while the valley is being put together. */
  stock(e: number) { if (this.schools[e]) return; const l = (this.schools[e] = [] as School[]); for (const R of ROLES[e]) { if (R.mind === 'home' && !HOMES[e]?.length) continue; const s = new School(R, e, this.low ? R.low ?? R.n : R.n, this.r); G.eras[e].group.add(s.swarm.group); l.push(s); this.place(s); } }
  /** Everything there is to draw, for getting the shaders ready. */
  get groups() { return this.schools.flatMap((l) => (l ?? []).map((s) => s.swarm.group)); }
  private water(e: number) { return e === 1 ? 0 : G.eras[e].water; }
  private bed(x: number, z: number) { return G.terrain.h(x, z); }
  /** Somewhere in `area` with at least `need` of water. */
  private spot(area: [number, number, number], need: number, w: number, o: { x: number; z: number }, most = 99) { for (let i = 0; i < 60; i++) { const a = this.r() * TAU, d = Math.sqrt(this.r()) * area[2] * (i > 40 ? 1.4 : 1), x = area[0] + Math.cos(a) * d, z = area[1] + Math.sin(a) * d; if (Math.hypot(x, z) > 118) continue; const dip = w - this.bed(x, z); if (dip >= need && dip <= most) { o.x = x; o.z = z; return true; } } return false; }
  private place(s: School) {
    const R = s.R, w = this.water(s.era), p = { x: R.where[0], z: R.where[1] }; this.spot(R.where, R.need, w, p); const l = s.lead; l.x = l.gx = p.x; l.z = l.gz = p.z; l.y = l.gy = w - lerp(...R.deep, 0.5); l.t = 0;
    for (const [i, f] of s.list.entries()) {
      if (R.mind === 'shoal') { f.x = l.x + f.ox; f.y = l.y + f.oy; f.z = l.z + f.oz; f.yaw = l.yaw; } else if (R.mind === 'home') { const h = HOMES[s.era], q = h[(i >> 1) % h.length]; f.gx = q[0]; f.gy = q[1]; f.gz = q[2]; f.x = q[0] + f.ox * 0.4; f.y = q[1] + 0.25; f.z = q[2] + f.oz * 0.4; }
      else if (R.mind === 'hole') { f.x = R.where[0]; f.z = R.where[1]; f.y = -3; } else { this.spot(R.where, R.mind === 'crawl' ? R.deep[0] : R.need, w, p, R.mind === 'crawl' ? R.deep[1] : 99); f.x = p.x; f.z = p.z; f.y = R.mind === 'crawl' ? this.bed(p.x, p.z) : w - lerp(...R.deep, f.k); f.gx = f.x; f.gz = f.z; f.gy = f.y; }
    }
  }
  /** One stroke towards a place. Fish only ever swim forwards; to be somewhere else they have to turn. */
  private go(f: Fry, R: Role, L: number, w: number, tx: number, ty: number, tz: number, speed: number, turn: number, dt: number) {
    let want = Math.atan2(tx - f.x, tz - f.z); const la = L * 0.55 + f.v * 0.9 + 0.35, at = (a: number, q: number) => w - this.bed(f.x + Math.sin(a) * q, f.z + Math.cos(a) * q), dep = (a: number) => Math.min(at(a, la), at(a, la * 0.45));
    if (R.need > 0 && dep(f.yaw) < R.need) { // too shallow ahead: round the side with more water, or straight back down the slope if it is up there already
      if (at(0, 0) < R.need * 0.75) { G.terrain.normal(f.x, f.z, N); want = Math.atan2(N.x, N.z); } else want = f.yaw + (dep(f.yaw + 0.9) > dep(f.yaw - 0.9) ? 1.6 : -1.6); turn *= 1.8; f.t = Math.min(f.t, 0.4);
    }
    const y0 = f.yaw; f.yaw = turnTo(f.yaw, want, turn * dt); const rate = wrapPi(f.yaw - y0) / Math.max(dt, 1e-4), flat = Math.hypot(tx - f.x, tz - f.z);
    f.pitch = damp(f.pitch, clamp(Math.atan2(f.y - ty, Math.max(flat, L * 0.9 + 0.4)), -0.8, 0.8), 2.6, dt); f.v = damp(f.v, speed, speed > f.v ? 4 : 1.6, dt); const c = Math.cos(f.pitch); f.x += Math.sin(f.yaw) * c * f.v * dt; f.z += Math.cos(f.yaw) * c * f.v * dt; f.y -= Math.sin(f.pitch) * f.v * dt;
    const g = this.bed(f.x, f.z), lo = g + 0.18 + L * 0.10, hi = w - 0.10 - L * 0.07; if (hi < lo) { G.terrain.normal(f.x, f.z, N); f.x += N.x * dt * 2.4; f.z += N.z * dt * 2.4; } const y = clamp(f.y, Math.min(lo, hi), f.hold > 0 ? 99 : hi); f.y = damp(f.y, y, 9, dt);
    f.roll = damp(f.roll, clamp(rate * -0.22 * (L > 2 ? 1.6 : 1), -0.75, 0.75), 4, dt); f.bend = damp(f.bend, clamp(rate / Math.max(f.v, 0.5) * 0.45, -0.55 / L, 0.55 / L), 6, dt); f.ph += dt * Math.min(24, (L > 2 ? 0.7 : 2.2) + (9 * f.v * (R.beat ?? 1)) / L);
  }
  /** Out of the water, over, and in again. Returns whether it is still in the air. */
  private fly(f: Fry, w: number, L: number, dt: number) { f.vy -= 9.6 * dt; f.y += f.vy * dt; f.x += Math.sin(f.yaw) * f.v * dt; f.z += Math.cos(f.yaw) * f.v * dt; f.pitch = -Math.atan2(f.vy, f.v); f.roll = damp(f.roll, 0, 3, dt); f.ph += dt * 9; if (f.vy < 0 && f.y < w - 0.05) { f.up = false; f.gy = w - 1.6; f.y = w - 0.1; if (this.near(f, 60)) emit('splash', f.x, f.z, clamp(L * 0.42, 0.12, 1.4)); } return f.up; }
  private near(f: { x: number; z: number }, r: number) { const c = eye(); return (c.x - f.x) ** 2 + (c.z - f.z) ** 2 < r * r; }
  private blow(f: Fry, L: number, w: number) {
    if (!this.near(f, 120)) return; const Q = G.fx, big = L > 8, n = big ? 46 : 7, up = big ? 9.5 : 1.8, bx = f.x + Math.sin(f.yaw) * L * 0.33, bz = f.z + Math.cos(f.yaw) * L * 0.33; emit('blow', { x: bx, y: w + 0.3, z: bz }, L);
    for (let i = 0; i < n; i++) { const a = Q.rand() * TAU, v = up * lerp(0.55, 1, Q.rand()), o = big ? 0.25 + 1.5 * (v / up) ** 2 * Q.rand() : 0.35 * Q.rand(), put = () => Q.add({ x: bx, y: w + (big ? 0.7 : 0.15), z: bz, vx: Math.cos(a) * o, vy: v, vz: Math.sin(a) * o, g: big ? 3.6 : 2.4, size: big ? lerp(0.10, 0.26, Q.rand()) : 0.09, grow: big ? lerp(0.7, 1.3, Q.rand()) : 0.35, life: big ? lerp(1.1, 2.3, Q.rand()) : 0.7, hex: '#ffffff', a: big ? 0.26 : 0.4, drag: big ? 0.9 : 0.5, wind: 0.4 }); if (big) G.after(0.55 * Q.rand() ** 1.5, put); else put(); }
    if (big) for (let i = 0; i < 26; i++) { const a = Q.rand() * TAU, v = 4.5 + 4 * Q.rand(), o = 0.5 + 1.3 * Q.rand(); Q.add({ x: bx, y: w + 0.6, z: bz, vx: Math.cos(a) * o, vy: v, vz: Math.sin(a) * o, g: 9.6, size: 0.02 + 0.03 * Q.rand(), life: (2 * v) / 9.6, kind: 3, hex: '#ffffff', a: 0.8, drag: 0.1, wind: 0.2 }); }
  }
  update(dt: number) {
    for (let e = 0; e < 6; e++) { const l = this.schools[e]; if (!l || !G.eras[e].group.visible) continue; if (e !== Math.round(G.s)) { for (const s of l) s.swarm.group.visible = false; continue; } const w = this.water(e); for (const s of l) this.school(s, w, dt); }
    if ((this.glance -= dt) < 0) { this.glance = 0.25; if (this.look()) this.glance = 2.6; }
  }
  private school(s: School, w: number, dt: number) {
    const R = s.R, P = G.player, me = P.pos, cam = eye(), sunk = U.uSea.value.w > 0.5, wet = P.state === 'swim' || P.state === 'under' || P.state === 'boat' || (me.y < w - 0.25 && G.iceY == null), L0 = s.L; if (dt > 0.1) dt = 0.1;
    const l = s.lead, far = R.mind === 'shoal' ? Math.hypot(l.x - cam.x, l.z - cam.z) - 12 : 0, sleep = far > 80 && R.mind === 'shoal';
    if (R.mind === 'shoal' && !sleep) { l.t -= dt; if (l.t < 0 || Math.hypot(l.gx - l.x, l.gz - l.z) < 1.6) { l.t = 9 + 9 * this.r(); const p = { x: l.gx, z: l.gz }; this.spot(R.where, R.need * 1.25, w, p); l.gx = p.x; l.gz = p.z; l.gy = w - Math.min(lerp(...R.deep, this.r()), (w - this.bed(p.x, p.z)) * 0.78); } this.go(l, R, 0.6, w, l.gx, l.gy, l.gz, R.speed * (0.75 + 0.35 * Math.sin(G.time * 0.3 + l.k * 9)), 0.8, dt); }
    const reach = this.low ? 6.5 : 11; s.swarm.begin();
    for (const f of s.list) {
      const L = L0 * f.s, dx = f.x - me.x, dy = f.y - (me.y + 0.7), dz = f.z - me.z, d = Math.hypot(dx, dy, dz) || 1e-3;
      if (!sleep) this.think(s, f, L, w, d, dx, dy, dz, wet, dt); const cx = f.x - cam.x, cy = f.y - cam.y, cz = f.z - cam.z, q = Math.hypot(cx, cy, cz), above = f.y > w - 0.5 - L * 0.08, most = R.shade ? 60 : above ? 60 + L * 9 : sunk ? 40 + L : 34 + L * 2.5;
      if (q > most || (R.mind === 'hole' && this.hole.up < 0.02)) continue; const t = f.lit > 0 ? [f.tint[0] * (1 + f.lit), f.tint[1] * (1 + f.lit), f.tint[2] * (1 + f.lit)] : f.tint; const k = R.stand ? f.lift : 0; s.swarm.add(q > reach * Math.max(1, L * 0.7), f.x, lerp(f.y, w - 0.27 + 0.03 * Math.sin(G.time * 1.6 + f.k * 9), k), f.z, f.s, f.yaw, lerp(f.pitch, -1.2, k), f.roll * (1 - k), f.bend * (1 - k), f.ph, 1 - 0.6 * k, t, (R.rear ?? 0) * f.lift, f.nod + 1.05 * k);
    }
    s.swarm.end();
  }
  private think(s: School, f: Fry, L: number, w: number, d: number, dx: number, dy: number, dz: number, wet: boolean, dt: number) {
    const R = s.R, me = G.player.pos; f.lit = Math.max(0, f.lit - dt * 0.9);
    if (f.up) { this.fly(f, w, L, dt); return; }
    if (R.mind === 'crawl') { // a step, a rest, and out of the way of boots
      f.t -= dt; const shy = d < 2.1; if (shy) { f.yaw = turnTo(f.yaw, Math.atan2(dx, dz), 2.4 * dt); f.v = damp(f.v, R.speed * 4, 5, dt); } else { if (f.t < 0) { f.t = 2 + 5 * this.r(); f.fear = this.r() < 0.4 ? 0 : 1; f.gx = f.yaw + (this.r() - 0.5) * 1.8; } f.yaw = turnTo(f.yaw, f.gx, 0.5 * dt); f.v = damp(f.v, f.fear * R.speed, 3, dt); }
      const x = f.x + Math.sin(f.yaw) * f.v * dt, z = f.z + Math.cos(f.yaw) * f.v * dt, g = this.bed(x, z), dip = w - g; if (dip < R.deep[0] || dip > R.deep[1]) { f.gx = f.yaw + 2.4; f.yaw += 1.6 * dt; } else { f.x = x; f.z = z; } f.y = this.bed(f.x, f.z) - 0.01; G.terrain.normal(f.x, f.z, N); const sy = Math.sin(f.yaw), cy = Math.cos(f.yaw); f.pitch = Math.atan2(N.x * sy + N.z * cy, N.y); f.roll = -Math.atan2(N.x * cy - N.z * sy, N.y); f.ph += dt * (1 + f.v * 40); return;
    }
    if (R.mind === 'hole') { this.peep(f, d, dt); return; }
    if (R.mind === 'drift') { // up with every beat, down in between
      const rise = Math.max(0, Math.cos(f.ph)), lo = w - R.deep[1], hi = w - R.deep[0], g = this.bed(f.x, f.z) + 0.3 * L + 0.2; f.ph += dt * (R.back ? 1.6 : 2.1) * (0.85 + 0.3 * f.k); if ((f.t -= dt) < 0) { f.t = 6 + 9 * this.r(); f.gx = f.yaw + (this.r() - 0.5) * 2.2; f.gy = lerp(Math.max(lo, g), hi, this.r()); if (w - this.bed(f.x + Math.sin(f.gx) * 2.5, f.z + Math.cos(f.gx) * 2.5) < R.need) f.gx += 2.6; }
      f.yaw = turnTo(f.yaw, f.gx, 0.25 * dt); const up = clamp((f.gy - f.y) * 0.6, -1, 1), v = R.speed * (0.4 + 1.2 * rise); f.y += (R.back ? up * 0.12 : up > 0 ? rise * 0.42 * up : up * 0.10) * dt + Math.sin(G.time * 0.7 + f.k * 20) * 0.02 * dt; const a = R.back ? f.yaw + Math.PI : f.yaw; f.x += Math.sin(a) * v * dt; f.z += Math.cos(a) * v * dt; if (w - this.bed(f.x, f.z) < R.need) { G.terrain.normal(f.x, f.z, N); f.x += N.x * dt; f.z += N.z * dt; } f.y = clamp(f.y, g, w - 0.25 * L - 0.1);
      f.pitch = damp(f.pitch, R.back ? -0.12 * up + 0.05 * Math.sin(f.ph) : 0.16 * Math.sin(G.time * 0.4 + f.k * 9), 2, dt); f.roll = 0.10 * Math.sin(G.time * 0.33 + f.k * 14); if (d < 0.75 + L * 0.3) { f.x += (dx / d) * dt * 0.8; f.z += (dz / d) * dt * 0.8; if (f.lit < 0.05 && !R.back) { f.lit = 1; emit('tingle', { x: f.x, y: f.y, z: f.z }); } } return;
    }
    // ---- those who swim
    const dash = R.dash ?? R.speed * 2.2, turn = R.turn ?? 3; if (R.dash && R.mind !== 'guest' && wet && d < (G.player.state === 'boat' ? 2 : 1.7 + 0.45 * G.player.spd) + L * 0.4) f.fear = 0.7 + 0.7 * f.k; f.fear -= dt;
    if (f.fear > 0) { this.go(f, R, L, w, f.x + (dx / d) * 4 + (f.k - 0.5) * 3, f.y + (dy > 0 ? 0.6 : -0.8), f.z + (dz / d) * 4 + (0.5 - f.k) * 3, dash, 9, dt); return; }
    if (R.mind === 'home') { const hide = wet && d < 3.2, t = G.time * (0.5 + 0.3 * f.k) + f.k * 30, r = hide ? 0.10 : 0.34 + 0.24 * Math.sin(t * 0.7), y = f.gy + (hide ? 0.03 : 0.24 + 0.14 * Math.sin(t * 1.3)); this.go(f, R, L, w, f.gx + Math.cos(t) * r, y, f.gz + Math.sin(t) * r, hide ? 0.35 : R.speed * 0.55, 3.4, dt); return; }
    f.hop -= dt; if (f.hop < 0) { if (w - this.bed(f.x, f.z) > R.need * 1.05 && this.near(f, 75)) { if (f.y > w - 0.30 - L * 0.10) { const vy = R.leap[2] * lerp(0.85, 1.08, f.k), v = Math.max(f.v, vy * 0.62), on = (v * vy * 2) / 9.6 + L; if (w - this.bed(f.x + Math.sin(f.yaw) * on, f.z + Math.cos(f.yaw) * on) < R.need) { f.hop = 1.5; return; } f.up = true; f.vy = vy; f.v = v; f.y = w - 0.05; f.hop = lerp(R.leap[0], R.leap[1], this.r()); emit('splash', f.x, f.z, clamp(L * 0.30, 0.10, 1)); return; } this.go(f, R, L, w, f.x + Math.sin(f.yaw) * 1.5, w + 0.8, f.z + Math.cos(f.yaw) * 1.5, dash, 2, dt); return; } f.hop = 2 + 3 * f.k; }
    if (R.mind === 'shoal') { const b = s.lead, t = G.time * 0.6 + f.k * 40, tx = b.x + f.ox + Math.sin(t) * 0.25, ty = b.y + f.oy + Math.sin(t * 1.3) * 0.15, tz = b.z + f.oz + Math.cos(t * 0.8) * 0.25, q = Math.hypot(tx - f.x, tz - f.z), a = s.lead.yaw; // each keeps its place, and points the way they are all going
      this.go(f, R, L, w, tx + Math.sin(a) * 1.6, ty, tz + Math.cos(a) * 1.6, clamp(s.lead.v * (0.55 + 0.55 * q), 0.15, dash * 0.8), turn, dt); return; }
    // ---- alone, or nearly
    f.t -= dt; f.gasp -= dt; const guest = R.mind === 'guest' && wet && d < 34; let sp = R.speed, tn = turn;
    if (R.air && f.gasp < 0 && f.hold <= 0) { f.hold = R.air[1]; f.gasp = R.air[0] * (0.8 + 0.4 * this.r()) + R.air[1]; f.blew = false; } const up = f.hold > 0; if (f.blew || !up) f.hold -= dt;
    if (guest) { const st = G.player.state, a = G.time * (0.5 + 0.1 * f.k) + f.k * TAU, r = (st === 'boat' ? 3.4 : 2.6) + L * 0.35, lead = st === 'boat' ? 2.4 : 0; f.gx = me.x + Math.cos(a) * r + Math.sin(G.player.yaw) * lead; f.gz = me.z + Math.sin(a) * r + Math.cos(G.player.yaw) * lead; f.gy = Math.min(w - 0.5, me.y + 0.6 + Math.sin(a * 1.7) * 0.9); f.t = 1; sp = Math.max(R.speed, G.player.spd * 1.15) * (d > 9 ? 1.6 : 1); tn = turn * 1.4; }
    else if (f.t < 0 || Math.hypot(f.gx - f.x, f.gz - f.z) < 1.2 + L * 0.5) { const p = { x: f.gx, z: f.gz }; this.spot(R.where, R.need * 1.1, w, p); f.gx = p.x; f.gz = p.z; f.gy = w - Math.min(lerp(...R.deep, this.r()), (w - this.bed(p.x, p.z)) * 0.8); f.t = 14 + 16 * this.r(); }
    const top = w - L * 0.052 + 0.02, rise = up && !f.blew ? L * 1.1 + 0.8 : 0; /* straight up and forward, for air; but not out of the world */ let ax = f.x + Math.sin(f.yaw) * rise, az = f.z + Math.cos(f.yaw) * rise; const rim = 112 / Math.max(112, Math.hypot(ax, az)); ax *= rim; az *= rim; this.go(f, R, L, w, rise ? ax : f.gx, up ? top + 0.25 : f.gy, rise ? az : f.gz, (up && R.mind !== 'guest' ? sp * 0.75 : sp) * (R.stand ? 1 - 0.85 * f.lift : 1), tn, dt); if (up) { f.y = Math.min(f.y, top); if (!f.blew && f.y > top - 0.12) { f.blew = true; if (R.body === 'whale' || R.body === 'dolphin' || R.body === 'seal' || R.body === 'plesiosaur' || R.body.endsWith('turtle')) this.blow(f, L, w); G.r.water.ripple(f.x, f.z, clamp(L * 0.2, 0.3, 1)); } }
    if ((f.say -= dt) < 0) { f.say = 6 + 9 * this.r(); if (d < 18 && R.mind === 'guest' && (!R.stand || f.lift > 0.6)) emit('animal', R.body, { x: f.x, y: f.y, z: f.z }, 0.3); }
    f.lift = damp(f.lift, up && f.blew && (R.rear || R.stand) && f.hold > 0.8 ? 1 : 0, up ? 1.6 : 2.4, dt); if (d < 0.9 + L * 0.32 && L > 1) { const k = (0.9 + L * 0.32 - d) * 2 * dt; f.x += (dx / d) * k; f.z += (dz / d) * k; } // nobody is swum through
  }
  /** Winter: a round head in a round hole. It is as curious as whoever is looking at it, up to a point. */
  private peep(f: Fry, d: number, dt: number) {
    const H = this.hole, who = G.both.near(f), me = who.pos; d = Math.min(d, Math.hypot(me.x - f.x, me.z - f.z)); H.t -= dt; const scare = d < 3.4 && (who.spd > 2 || d < 2); if (H.st === 'down') { if (H.t < 0 && d > 3.4 && d < 60) { H.st = 'up'; H.t = 6 + 6 * this.r(); emit('plop', { x: f.x, y: 0.1, z: f.z }, 0.6); this.puff(f); } } else if (H.t < 0 || scare) { H.st = 'down'; H.t = scare ? 7 : 3 + 5 * this.r(); emit('plop', { x: f.x, y: 0.1, z: f.z }, scare ? 1 : 0.5); if (scare) for (let i = 0; i < 12; i++) { const Q = G.fx, a = (i / 12) * TAU; Q.add({ x: f.x + Math.cos(a) * 0.35, y: 0.1, z: f.z + Math.sin(a) * 0.35, vx: Math.cos(a) * 0.9, vy: 2 + Q.rand(), vz: Math.sin(a) * 0.9, g: 9.6, size: 0.02, life: 0.5, kind: 3, hex: '#eaf8ff', a: 0.9 }); } }
    if (H.st === 'up' && (f.say -= dt) < 0) { f.say = 7 + 8 * this.r(); if (d < 16) emit('animal', 'seal', { x: f.x, y: 0.4, z: f.z }, 0.3); }
    H.up = damp(H.up, H.st === 'up' ? 1 : 0, H.st === 'up' ? 3.2 : 7, dt); const L = this.schools[1]?.find((s) => s.R.mind === 'hole')?.L ?? 1.75; f.yaw = turnTo(f.yaw, d < 26 ? Math.atan2(me.x - f.x, me.z - f.z) : f.yaw + Math.sin(G.time * 0.7) * dt, 2.2 * dt); f.pitch = -1.34 + 0.05 * Math.sin(G.time * 0.8); f.nod = 1.22 + 0.10 * Math.sin(G.time * 0.62) - 0.25 * smooth(9, 3, d); f.roll = 0.12 * Math.sin(G.time * 0.55 + 1) * smooth(26, 6, d); f.y = lerp(-1.5, -0.135 * L + 0.03 * Math.sin(G.time * 1.7), H.up); f.ph += dt * 1.4; f.lift = 0; f.bend = 0;
  }
  private puff(f: Fry) { const Q = G.fx; for (let i = 0; i < 6; i++) Q.add({ x: f.x, y: 0.55, z: f.z, vx: (Q.rand() - 0.5) * 0.4, vy: 0.5 + 0.4 * Q.rand(), vz: (Q.rand() - 0.5) * 0.4, size: 0.10, grow: 0.3, life: 1.1, hex: '#ffffff', a: 0.4, drag: 1, wind: 0.3 }); }
  /** Who is there to be seen, and has not been before? */
  private look(): boolean {
    if (G.mode !== 'play' || G.travel.open || G.s % 1) return false; const l = this.schools[G.era]; if (!l) return false; const cam = G.r.camera, c = cam.position, w = this.water(G.era), sunk = U.uSea.value.w > 0.5, got: string[] = save.f.sea ?? []; cam.getWorldDirection(F0);
    for (const s of l) {
      if (got.includes(s.R.id)) continue; let hit = false; for (const f of s.list) { const dx = f.x - c.x, dy = f.y - c.y, dz = f.z - c.z, q = Math.hypot(dx, dy, dz), L = s.L * f.s; if ((dx * F0.x + dy * F0.y + dz * F0.z) / q < 0.72) continue; const dip = w - f.y, most = s.R.shade ? 13 + L : sunk ? 12 + L * 3 : dip < 0.45 + L * 0.06 ? 16 + L * 5.5 : dip < 2 ? 9 + L : 0; if (s.R.mind === 'hole' && this.hole.up < 0.6) continue; if (q < most) { hit = true; break; } }
      s.seen = hit ? s.seen + 0.25 : Math.max(0, s.seen - 0.1); if (s.seen >= 0.75) { const list: string[] = save.f.sea ?? (save.f.sea = []); list.push(s.R.id); touch(); G.hud?.tally('fish', FOUND(SEA.find((q) => q.id === s.R.id).name, list.length)); emit('sighted', s.R.id, list.length); return true; }
    }
    return false;
  }
  /** Everybody back to where they belong, for a new game or another age. */
  reset() { for (const l of this.schools) for (const s of l ?? []) { this.place(s); s.seen = 0; } this.hole = { t: 3, up: 0, st: 'down' }; }
  /** For the tests and the pictures. */
  who(id: string, e = G.era) { return this.schools[e]?.find((s) => s.R.id === id); }
}
