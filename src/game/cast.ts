import * as THREE from 'three';
import { emit, G, on, who } from '../core/g';
import { clamp, damp, lerp, smooth, TAU, wrapPi } from '../core/math';
import { rng } from '../core/rng';
import { flag, setFlag, visiting } from '../core/state';
import { Beast } from '../actors/beast';
import { ELEPHANT, HORSE, STAG } from '../actors/steeds';
import { CALF, CAT, DEER, DOG, LONGNECK, MAMMOTH, SHEEP, TRIKE } from '../actors/beasts';
import { Flock } from '../actors/birds';
import { Crab } from '../actors/crab';
import type { Npc } from '../actors/npc';
import { ofAge } from '../actors/rig';
import { ERAS } from '../world/eras';
import { CAMP } from '../world/era1';
import { houseAt, HOUSE } from '../world/era2';
import { AT, type XZ } from '../world/layout';
import { pushOut, type Col } from '../world/colliders';
import { model } from '../world/eraworld';
import { makePeople } from './people';
import { Ptero } from '../actors/ptero';
import { PTERO } from './flight';
import type { CrabRec } from './mounts';

type V3 = THREE.Vector3; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
interface Placed { root: THREE.Object3D; s: number; era: number; /** Not at home: see `Cast.lend`. */ out?: boolean }
/** Where the pen's gap is, so that sheep know which way is in. */
export const GATE: XZ = [AT.pen[0] + Math.sin(0.483) * 5.4, AT.pen[1] + Math.cos(0.483) * 5.4];
export const HERD: XZ = [AT.herd[0], AT.herd[1]];
/** Where the horse, the elephant and the old stag wait, and which way they face. */
/** Where the great pterosaurs sit when nobody is flying them: by the lake, on the High Rock, on the hill in the east. */
export const ROOSTS: [number, number, number][] = [[10, 20, 2.6], [-31.7, -84, 0.6], [85.5, -2, -1.9]];
export const DENS: Record<'horse' | 'elephant' | 'stag', [number, number, number]> = { horse: [-12.5, 0.5, 0.35], elephant: [3.5, -15.5, -0.9], stag: [15.5, -9, -1.1] };
const face = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.atan2(b.x - a.x, b.z - a.z);

/** A crab that is told where to be still walks there itself. */
function crawl(k: CrabRec, L: { x: number; z: number; yaw: number }, dt: number) {
  const p = k.pos, x0 = p.x, z0 = p.z, q = 1 - Math.exp(-14 * dt); if (Math.hypot(L.x - x0, L.z - z0) > 9) { p.set(L.x, G.terrain.h(L.x, L.z), L.z); k.yaw = L.yaw; k.c.place(p, k.yaw); } else { p.x += (L.x - x0) * q; p.z += (L.z - z0) * q; p.y = G.terrain.h(p.x, p.z); k.yaw += wrapPi(L.yaw - k.yaw) * q; }
  for (const c of k.cols) { c.x = p.x; c.z = p.z; c.y0 = p.y - 0.5; c.y1 = p.y + k.s * 0.9; } k.c.update(dt, p, (p.x - x0) / Math.max(dt, 1e-3), (p.z - z0) / Math.max(dt, 1e-3), k.yaw);
}

/** Everyone and everything that breathes, in all six ages, and what they do when nobody is asking them to do anything. */
export class Cast {
  people: Record<string, Npc>; sheep: Beast[] = []; deer: Beast[] = []; longs: Beast[] = []; trikes: Beast[] = []; mammoths: Beast[] = []; calf: Beast; dog: Beast; cat: Beast; crabs: CrabRec[] = [];
  /** The three that wait by the way for company. */ horse: Beast; elephant: Beast; stag: Beast; /** Where whoever can be ridden belongs. */ private dens = new Map<Beast | CrabRec, { x: number; z: number; yaw: number }>();
  flocks: Record<number, Flock> = {}; pteros: Flock; /** The three that will carry somebody, and where they roost. */ wings: { b: Ptero; x: number; z: number; yaw: number }[] = []; private all: Placed[] = []; private r = rng(4242); /** The stick is in the air, on the ground, or in the dog's mouth. */ stick: { m: THREE.Group; p: V3; v: V3; st: 'none' | 'air' | 'down' | 'mouth'; /** Whose stick it is. */ by?: { pos: V3 } }; wrenStick = false; fetched = 0; private purr = 0; matriarch: Beast; /** Taken over by a ride. */ busy = new Set<Beast | CrabRec>();
  private put(era: number, root: THREE.Object3D, s = 1, reflect = true, shadow = true) { G.r.show(root, shadow ? { shadow: 'dynamic', reflect } : { reflect }); G.eras[era].group.add(root); root.visible = false; this.all.push({ root, s, era }); }
  /** Somebody is wanted elsewhere, out of every age; or is back. */
  lend(root: THREE.Object3D, out: boolean) { const a = this.all.find((q) => q.root === root); if (!a || !!a.out === out) return; a.out = out; (out ? G.r.scene : G.eras[a.era].group).add(root); root.visible = false; }
  private beast(era: number, b: Beast) { this.put(era, b.q.root, b.s); if (b.cols.length) G.eras[era].actors.push({ cols: b.cols }); b.q.onStep = (i, v, p) => emit('hoof', b.d.id, v, p, b.s); return b; }

  *build(): Generator<void> {
    this.people = makePeople(); for (const n of Object.values(this.people)) { this.put(n.era, n.root, n.scale); G.eras[n.era].actors.push({ cols: [n.col] }); } this.settle(); yield;
    const r = this.r, B = (e: number, d: any, s: number, x: number, z: number, yaw: number, o: any) => ofAge(e, () => new Beast(d, s, (x * 7 + z * 3) | 0, x, z, yaw, o));
    for (let i = 0; i < 6; i++) { const a = i * 1.1, x = AT.pasture[0] + Math.cos(a) * (3 + i), z = AT.pasture[1] + Math.sin(a) * (3 + i * 0.8); this.sheep.push(this.beast(2, B(2, SHEEP, r.range(0.92, 1.08), x, z, r() * TAU, { walk: 0.9, run: 5.4, turn: 3.4, r: 0.38, solid: 0.42 }))); } yield;
    { const [x, z] = houseAt(6.9, 10.6); this.cat = this.beast(2, B(2, CAT, 1, x, z, HOUSE.yaw, { walk: 0.8, run: 3.4, turn: 4, r: 0.14, solid: 0.13 })); this.cat.home = { x, z }; } yield;
    this.dog = this.beast(1, B(1, DOG, 1, AT.wren[0] + 1, AT.wren[1] + 1, 0, { walk: 1.5, run: 7.4, turn: 5, r: 0.26, solid: 0.2 })); this.settle(); yield;
    for (const [x, z, s, y] of [[HERD[0] - 5, HERD[1] + 3, 1, 2.2], [HERD[0] + 4, HERD[1] - 2, 0.92, -1.2], [HERD[0] + 1, HERD[1] + 7, 0.86, 3]]) { this.mammoths.push(this.beast(1, B(1, MAMMOTH, s, x, z, y, { walk: 1, run: 4.4, turn: 0.7, r: 1.3, solid: 0.95, shy: 9 }))); yield; }
    { const h = flag('calf') === 'home'; this.calf = this.beast(1, B(1, CALF, 0.42, h ? HERD[0] - 1 : AT.calf[0], h ? HERD[1] + 1 : AT.calf[1], 0.6, { walk: 1, run: 4.4, turn: 2.2, r: 1.1, solid: 0.9 })); } yield;
    for (const [x, z, s, y] of [[-45, -21, 1, 1.3], [-52, -13, 0.9, 2.6], [-41, -28, 0.55, 0.4]]) { this.trikes.push(this.beast(0, B(0, TRIKE, s, x, z, y, { walk: 0.9, run: 3, turn: 0.9, r: 1.25, solid: 0.95, shy: 9 }))); yield; }
    for (const [x, z, s, y] of [[55, -6, 1.46, -1.4], [5, 45, 1.16, -1.1], [64, 24, 1.0, 2.4]]) { const b = B(0, LONGNECK, s, x, z, y, { walk: 1.2, run: 3.6, turn: 0.32, r: 2.4, solid: 1.15, shy: 11 }); this.longs.push(this.beast(0, b)); yield; } this.matriarch = this.longs[0];
    for (const [x, z] of [[-9, -39], [-13, -43], [-5, -45], [44, 24], [49, 27]]) this.deer.push(this.beast(4, B(4, DEER, r.range(0.94, 1.08), x, z, r() * TAU, { walk: 1.1, run: 9, turn: 3.8, r: 0.4, solid: 0.3 }))); yield;
    for (const [e, k, D, s, o] of [[2, 'horse', HORSE, 1, { walk: 1.5, run: 7, turn: 2.6, r: 0.5, solid: 0.42 }], [3, 'elephant', ELEPHANT, 0.9, { walk: 1, run: 3.4, turn: 0.9, r: 1.05, solid: 0.8 }], [4, 'stag', STAG, 1.42, { walk: 1.3, run: 8, turn: 2.6, r: 0.42, solid: 0.34 }]] as const) { const [x, z, y] = DENS[k], b = this.beast(e, B(e, D, s, x, z, y, o)); this[k] = b; this.dens.set(b, { x, z, yaw: y }); yield; }
    for (const b of [...this.trikes, ...this.mammoths]) this.dens.set(b, { x: b.pos.x, z: b.pos.z, yaw: b.yaw });
    for (const [i, [x, z, s]] of ([[9, 14, 1.25], [-14, 20, 1.6], [24, -8, 1.1], [-26, -14, 1.9], [40, 22, 1.35], [-3, 37, 2.7]] as const).entries()) { const c = ofAge(5, () => new Crab(s, i + 1, ['#a8483a', '#8d4a52', '#b8644a', '#96506a', '#a8583c', '#7d3f4c'][i])), pos = V(x, G.terrain.h(x, z), z), yaw = r() * TAU; c.place(pos, yaw); this.put(5, c.root, s); const cols: Col[] = [{ t: 'c', x, z, y0: pos.y - 0.5, y1: pos.y + s * 0.9, r: s * 0.6, noStand: true, noCam: s < 2, tag: 'crab' }], k: CrabRec = { c, pos, yaw, dir: 1, t: r.range(1, 5), v: 0, s, cols }; G.eras[5].actors.push({ cols }); if (s > 2) this.dens.set(k, { x, z, yaw }); this.crabs.push(k); } yield;
    for (const [i, [x, z, yaw]] of ROOSTS.entries()) { const b = ofAge(0, () => new Ptero(PTERO.s, i + 1)); this.put(0, b.root, PTERO.s); G.eras[0].actors.push({ cols: b.cols }); this.wings.push({ b, x, z, yaw }); yield; }
    const flock = (era: number, f: Flock) => { this.flocks[era] = f; for (const b of f.birds) this.put(era, b.root, b.s, era !== 5, false); };
    flock(0, new Flock(7, 'ptero', 0.3, '#fff', '#fff', 20, 40)); this.pteros = new Flock(3, 'ptero', 1.15, '#fff', '#fff', 40, 34); for (const b of this.pteros.birds) this.put(0, b.root, b.s, true, true); yield;
    flock(1, new Flock(7, 'bird', 1.0, '#fdfbf6', '#8b93a6', 17, 44)); yield; flock(2, new Flock(7, 'bird', 0.95, '#fbf8f0', '#5c6872', 18, 46)); yield; flock(3, new Flock(7, 'bird', 0.95, '#f4f7f4', '#3f7f8a', 21, 48)); yield; flock(4, new Flock(7, 'bird', 1.0, '#f6d9a4', '#b86a4a', 17, 42)); yield; flock(5, new Flock(7, 'bird', 0.8, '#e6c6c0', '#a08296', 13, 36)); yield;
    { const m = model((g) => g.set('bark', '#8a6d52').tube([V(-0.02, 0, -0.24), V(0.01, 0.01, 0.05), V(0, 0, 0.24)], (t) => lerp(0.02, 0.014, t), 6, { rows: 6 }), r); m.visible = false; this.put(1, m); this.stick = { m, p: V(), v: V(), st: 'none' }; this.all.pop(); }
    on('flag', (k: string) => { if (k === 'beacon' || k === 'buried') this.settle(); }); on('arrive', () => { this.settle(true); this.stable(); }); on('near', (k: number) => this.lie(k));
  }
  /** Everybody of an age that is coming into view stands where they will be found. Until then they have not stood anywhere, which is to say: in the middle, where the machine is. */
  private lie(k: number) {
    /* dressed at full size, and only then small with distance: hair and coat tails measure themselves against the world */ for (const a of this.all) if (a.era === k && !a.out) a.root.scale.setScalar(a.s); this.settle(true); this.stable(); const dt = 1 / 60, w = ERAS[k].water; for (const n of Object.values(this.people)) if (n.era === k) n.update(dt);
    /* twice: from far away they only listen every other time */ for (const b of this.of(k)) for (let i = 0; i < 2; i++) b.q.update(dt, b.pos, 0, 0, b.yaw);
    if (k === 5) for (const c of this.crabs) c.c.update(dt, c.pos, 0, 0, c.yaw); this.flocks[k]?.update(dt, w); if (k === 0) { this.nest(); this.pteros.update(dt, w); }
  }
  /** The animals of one age. */
  private of(k: number): Beast[] { return [[...this.trikes, ...this.longs], [...this.mammoths, this.calf, this.dog], [...this.sheep, this.cat, this.horse], [this.elephant], [...this.deer, this.stag], []][k]; }
  /** The great ones keep to the pinnacle, unless they are showing somebody the way. */
  private nest() { if (!this.pteros.goal) { const [x, z] = AT.pinnacle; this.pteros.home.set(x, 40, z); } }
  /** Puts people where the story has left them. */
  settle(arriving = false) {
    const n = this.people, wren = n.wren, seven = n.seven;
    if (!flag('beacon')) { const [x, z] = AT.wren, a = Math.atan2(70 - x, -22 - z), f = (l: number, q: number): XZ => [x + Math.cos(a) * l + Math.sin(a) * q, z - Math.sin(a) * l + Math.cos(a) * q], [wx, wz] = f(-0.25, -0.2); wren.place(wx, wz, a, 0.18); if (this.dog) { const [dx, dz] = f(0.3, 0.98); this.dog.place(dx, dz, a - 0.12); this.dog.home = { x: dx, z: dz }; this.dog.set('guard'); } }
    else if (arriving || !wren.to) { const [x, z] = [CAMP.fire[0] + 1.9, CAMP.fire[1] - 2.6]; if (!(wren as any).home1) { (wren as any).home1 = true; wren.place(x, z, face({ x, z }, { x: 0, z: -5 }), 0); if (this.dog) { this.dog.place(x + 1.5, z - 0.6, 1); this.dog.home = { x: x + 1.5, z: z - 0.6 }; this.dog.set('idle', 1); } } }
    const open = !!flag('buried'), [sx, sz] = open ? houseAt(2.15, -0.2) : houseAt(2.3, 10.6); if (Math.hypot(seven.home.x - sx, seven.home.z - sz) > 0.5) { seven.floor = open ? G.terrain.h(HOUSE.x, HOUSE.z) + 0.55 : null; seven.place(sx, sz, HOUSE.yaw - (open ? 0.35 : 0)); }
  }
  /** Everybody who has been ridden off, back where they belong. */
  private stable() { for (const [b, d] of this.dens) { if (this.busy.has(b)) continue; if ('c' in b) { b.pos.set(d.x, G.terrain.h(d.x, d.z), d.z); b.yaw = d.yaw; b.v = 0; b.c.place(b.pos, b.yaw); for (const c of b.cols) { c.x = d.x; c.z = d.z; } } else { b.halt(); b.place(d.x, d.z, d.yaw); b.home = { x: d.x, z: d.z }; b.set('idle', b.r.range(1, 5)); } } }
  /** Everybody where the save, or a fresh start, says they are. */
  restore() {
    const pen: number[] = flag('penned') ?? []; for (const [i, b] of this.sheep.entries()) { const a = i * 1.1, inn = pen.includes(i), k = inn ? 1.9 : 3 + i, [x, z] = inn ? AT.pen : AT.pasture; b.halt(); b.place(x + Math.cos(a) * k, z + Math.sin(a) * k * (inn ? 1 : 0.9), a * 2); b.set('idle', 1 + i * 0.7); }
    const h = flag('calf') === 'home'; this.calf.halt(); this.calf.place(h ? HERD[0] - 1 : AT.calf[0], h ? HERD[1] + 1 : AT.calf[1]); this.calf.set('idle', 2); this.stick.st = 'none'; this.stick.m.visible = false; this.fetched = 0; this.purr = 0; (this.people.wren as any).home1 = false; this.settle(true); this.stable();
  }
  /** Seen from a story moment: Wren runs home. */
  wrenRunsHome() { const w = this.people.wren; (w as any).home1 = true; const x = CAMP.fire[0] + 1.9, z = CAMP.fire[1] - 2.6; w.place(x + 13, z + 3.5, -1.8, 0); w.goTo(x, z, () => { w.home = { x, z, yaw: face({ x, z }, { x: 0, z: -5 }) }; }, true); this.dog.place(x + 15, z + 5, -1.8); this.dog.home = { x: x + 1.5, z: z - 0.6 }; this.dog.go(x + 1.5, z - 0.6, true, 0.6, () => this.dog.set('play', 4)); this.dog.set('home', 9); }

  update(dt: number) {
    const s = G.s, moving = G.travel?.moving, e = G.era; for (const a of this.all) { if (a.out) continue; const g = smooth(0.32, 0.05, Math.abs(s - a.era)); a.root.visible = g > 0.002; if (g < 1) a.root.scale.setScalar(Math.max(0.001, g) * a.s); else if (a.root.scale.x !== a.s) a.root.scale.setScalar(a.s); } if (moving) return;
    for (const n of Object.values(this.people)) if (n.era === e) n.update(dt);
    if (e === 0) this.giants(dt); else if (e === 1) this.winter(dt); else if (e === 2) this.home(dt); else if (e === 3) this.waiting(dt, this.elephant, 'elephant'); else if (e === 4) this.garden(dt); else if (e === 5) this.shore(dt);
    const f = this.flocks[e]; if (f) f.update(dt, ERAS[e].water); if (e === 0) this.pteros.update(dt, ERAS[0].water);
  }
  // ---------------------------------------------------------------- 66,000,000 BC
  private giants(dt: number) {
    this.nest();
    for (const [i, b] of this.trikes.entries()) {
      if (this.busy.has(b)) continue; const P = who(b.pos), p = P.pos, d = b.dist(), boss = i === 0; if (d < 6.5 * b.s + 1 && P.speed > 4.6 && P.state !== 'ride') { if (b.state !== 'warn') { b.set('warn', 4); b.halt(); if (boss) emit('animal', 'trike', b.pos, 1); } } if (b.state === 'warn') { b.face = b.bearing(); b.pose('graze'); b.q.goal.wag = 0.4; if ((d > 10 && b.wait < 0) || (b.t > 2.4 && P.speed < 1.8)) { b.set('idle', 5); b.pose('alert'); b.q.goal.wag = 0.2; b.face = null; } }
      else if (!b.to && b.wait < 0) { const h = b.home, go = b.r() < 0.45; if (go) { const q = b.spot(h.x, h.z, 9); if (q) b.go(q.x, q.z, false, 1.5); b.pose('stand'); b.wait = 2; } else { b.pose(b.r() < 0.7 ? 'graze' : 'alert'); b.wait = b.r.range(5, 12); } b.face = null; } b.q.look = d < 13 && b.state !== 'warn' && !b.to ? V(p.x, p.y + 1.3, p.z) : null; b.update(dt);
    }
    for (const [i, b] of this.longs.entries()) { if (this.busy.has(b)) { b.update(dt); continue; }
      if (!b.to && b.wait < 0) { if (i === 1) { const drink = b.state !== 'drink'; b.set(drink ? 'drink' : 'idle', drink ? 14 : b.r.range(8, 14)); b.pose(drink ? 'down' : b.r() < 0.5 ? 'alert' : 'stand'); b.face = -1.15; } else { const go = b.r() < 0.5, q = go ? b.spot(b.home.x, b.home.z, i ? 13 : 6) : null; if (q) { b.go(q.x, q.z, false, 2.5); b.pose('stand'); b.wait = 3; } else { b.pose(['alert', 'stand', 'graze'][b.r.int(0, 2)] as any); b.wait = b.r.range(8, 15); if (b.r() < 0.35) emit('animal', 'longneck', b.pos, b.s); } } }
      const p = who(b.pos).pos, d = b.dist(); b.q.look = d < 24 && !b.to && b.state !== 'drink' ? V(p.x, p.y + 1.2, p.z) : null; b.update(dt); }
  }
  // ---------------------------------------------------------------- 12,000 BC
  private winter(dt: number) {
    const home = flag('calf') === 'home';
    for (const [i, b] of this.mammoths.entries()) { if (this.busy.has(b)) continue;
      const p = who(b.pos).pos, d = b.dist(), near = home && i === 0 && this.calf.dist(b.pos) < 6; if (!b.to && b.wait < 0) { const q = b.r() < 0.4 && !near ? b.spot(HERD[0], HERD[1], 11) : null; if (q) { b.go(q.x, q.z, false, 2); b.pose('stand'); b.wait = 4; b.q.goal.trunk = 0; } else { b.pose(b.r() < 0.6 ? 'graze' : 'stand'); b.wait = b.r.range(6, 13); b.q.goal.trunk = b.r() < 0.3 ? 1 : 0; if (b.r() < 0.25) emit('animal', 'mammoth', b.pos, b.s); } }
      b.q.look = near ? this.calf.pos.clone().setY(this.calf.pos.y + 1) : d < 15 && !b.to ? V(p.x, p.y + 1.4, p.z) : null; b.update(dt);
    }
    { const b = this.calf, p = who(b.pos).pos, st = flag('calf'), d = b.dist(), m = this.mammoths[0], here = !visiting(); if (here && !st && this.busy.has(m) && b.dist(m.pos) < 11) { setFlag('calf', 'follow'); emit('animal', 'calf', b.pos, 0.7); } else if (st === 'follow') {
        if (here && (Math.hypot(b.pos.x - HERD[0], b.pos.z - HERD[1]) < 15 || b.dist(m.pos) < 11)) { setFlag('calf', 'home'); emit('animal', 'mammoth', m.pos, 1.2); b.go(m.pos.x + 1.5, m.pos.z + 1.5, true, 3.4, () => { b.pose('alert'); b.q.goal.trunk = 1; m.q.goal.trunk = 0.6; }); m.halt(); m.wait = 12; m.face = m.bearing(b.pos); }
        else if (d > 3.4) { if (!b.to || Math.hypot(b.to.x - p.x, b.to.z - p.z) > 1.5) b.go(p.x, p.z, d > 7, 2.6); } else { b.halt(); b.face = b.bearing(); } b.q.goal.trunk = d < 4 ? 0.7 : 0.1; b.q.goal.wag = 0.7; b.pose('stand'); if (b.r() < dt * 0.05) emit('animal', 'calf', b.pos, 0.6); if (d > 45) { const q = b.spot(p.x, p.z, 22, 14); if (q) b.place(q.x, q.z); }
      } else if (!b.to && b.wait < 0) { const c = st === 'home' ? m.pos : { x: AT.calf[0], z: AT.calf[1] }, q = b.spot(c.x, c.z, st === 'home' ? 7 : 4, st === 'home' ? 3 : 0); if (q && b.r() < 0.6) b.go(q.x, q.z, st === 'home' && b.r() < 0.4, 0.8); b.wait = b.r.range(2, 6); b.pose(b.r() < 0.5 ? 'stand' : 'alert'); b.q.goal.trunk = b.r() < 0.5 ? 1 : 0; if (!st && b.r() < 0.5) emit('animal', 'calf', b.pos, 0.7); }
      b.q.look = d < 12 && !b.to ? V(p.x, p.y + 1.4, p.z) : null; b.update(dt); }
    this.dogThinks(dt);
  }
  /** Fetch is a serious business. */
  private dogThinks(dt: number) {
    const b = this.dog, g = b.q.goal, S = this.stick, p = (S.st !== 'none' && S.by ? S.by : who(b.pos)).pos, d = b.dist(p), back = !!flag('beacon'); g.sit = g.lie = g.bow = 0; g.wag = 0.35;
    if (S.st === 'air') { S.v.y -= 11 * dt; S.p.addScaledVector(S.v, dt); S.m.rotation.x += dt * 9; const y = b.q.ground(S.p.x, S.p.z) + 0.03; if (S.p.y < y) { S.p.y = y; S.st = 'down'; S.m.rotation.set(0, S.m.rotation.y, 0); emit('step', 'snow', 1, S.p.x, S.p.y, S.p.z); } }
    if (S.st === 'air' || S.st === 'down') { S.m.position.copy(S.p); const l = Math.hypot(S.p.x - b.pos.x, S.p.z - b.pos.z); if (!b.to || Math.hypot(b.to.x - S.p.x, b.to.z - S.p.z) > 0.4) b.go(S.p.x, S.p.z, true, 0.45); b.pose('run'); g.wag = 1; if (S.st === 'down' && l < 0.75) { S.st = 'mouth'; b.halt(); emit('animal', 'dog', b.pos, 0.7); } }
    else if (S.st === 'mouth') { b.q.mouth.getWorldPosition(S.p); S.m.position.copy(S.p); S.m.rotation.set(0, b.yaw + Math.PI / 2, 0); g.wag = 1; if (d > 1.5) { if (!b.to || Math.hypot(b.to.x - p.x, b.to.z - p.z) > 0.6) b.go(p.x, p.z, true, 1.3); } else { b.halt(); b.face = b.bearing(p); g.sit = 1; if (b.v < 0.1 && b.t > 0) { S.st = 'none'; S.m.visible = false; this.fetched++; emit('fetched', this.fetched); b.set('play', 5); } } }
    else if (!back) { g.sit = 1; b.face = d < 9 ? b.bearing() : b.yaw; b.pose(d < 9 ? 'alert' : 'stand'); g.wag = d < 6 ? 0.9 : 0.1; b.q.look = d < 14 ? V(p.x, p.y + 1.4, p.z) : null; if (d < 9 && b.t > 6) { b.t = 0; emit('animal', 'dog', b.pos, 0.8); } }
    else if (b.state === 'home') { if (b.wait < 0) b.set('idle', 2); }
    else if (b.state === 'play') { b.pose('alert'); g.wag = 1; if (d > 13) b.set('idle', 1); else if (b.to) { /* running rings */ } else { b.face = b.bearing(); g.bow = b.t % 3.4 < 1.7 ? 1 : 0; if (b.t % 3.4 < dt) emit('animal', 'dog', b.pos, 0.9); if (b.wait < 0) { const a = b.r() * TAU; b.go(p.x + Math.cos(a) * 3.2, p.z + Math.sin(a) * 3.2, true, 0.6); b.wait = b.r.range(3, 6); } } if (b.t > 22 && b.r() < dt * 0.3) b.set('idle', 12); }
    else { const h = b.home, hd = b.dist(h as any); if (hd > 2 && !b.to) b.go(h.x, h.z, false, 0.6); else if (!b.to) { g.lie = b.t > 8 ? 1 : 0; g.sit = b.t > 8 ? 0 : 1; b.pose(d < 8 ? 'alert' : 'stand'); g.wag = d < 6 ? 0.8 : 0.08; if (d < 5.5 && b.wait < 0) b.set('play', 3); } }
    if (back) b.q.look = d < 12 ? V(p.x, p.y + 1.2, p.z) : null; b.update(dt);
  }
  /** From the player's hand. */
  throwStick(p: { pos: V3; yaw: number } = G.player) { const S = this.stick; S.by = p; S.p.set(p.pos.x + Math.sin(p.yaw) * 0.4, p.pos.y + 1.7, p.pos.z + Math.cos(p.yaw) * 0.4); S.v.set(Math.sin(p.yaw) * 9.5, 5.2, Math.cos(p.yaw) * 9.5); S.st = 'air'; S.m.visible = true; S.m.scale.setScalar(1); if (p === G.player) emit('thrown'); }
  /** Everybody in an age who is in one place at a time, in an order both sides agree on. */
  movers(e: number): (Beast | CrabRec | Npc)[] { return [...[[...this.trikes, ...this.longs], [...this.mammoths, this.calf, this.dog], [...this.sheep, this.horse, this.cat], [this.elephant], [this.stag, ...this.deer], this.crabs][e], ...Object.values(this.people).filter((n) => n.era === e)]; }
  /** Nobody is told any more where to be. */
  loose() { for (let e = 0; e < 6; e++) for (const b of this.movers(e)) b.led = null; for (const n of Object.values(this.people)) n.place(n.home.x, n.home.z, n.home.yaw, n.seat); }
  // ---------------------------------------------------------------- 1899
  private home(dt: number) {
    const inPen: number[] = flag('penned') ?? [], bait = (q: any) => q?.hand.kind === 'carrot', two = G.both?.other; let scare = false; for (const b of this.sheep) { const q = who(b.pos); if (b.dist() < 5.5 && q.speed > 3.2 && !bait(q)) scare = true; }
    for (const [i, b] of this.sheep.entries()) {
      const P = bait(G.player) && b.dist(G.player.pos) < 15 ? G.player : bait(two) && b.dist(two.pos) < 15 ? two : who(b.pos), p = P.pos, carrot = bait(P), d = b.dist(p), pen = { x: AT.pen[0], z: AT.pen[1] }, dp = Math.hypot(b.pos.x - pen.x, b.pos.z - pen.z), done = inPen.includes(i); b.q.goal.wag = 0.15;
      if (!done && dp < 3.6 && !visiting()) { setFlag('penned', [...inPen, i]); b.set('idle', 0); b.halt(); emit('penned', inPen.length + 1); emit('animal', 'sheep', b.pos, 0.8); }
      else if (done) { if (!b.to && b.wait < 0) { const a = b.r() * TAU, k = Math.sqrt(b.r()) * 3.0; if (b.r() < 0.4) b.go(pen.x + Math.cos(a) * k, pen.z + Math.sin(a) * k, false, 0.5); b.wait = b.r.range(4, 11); b.pose(b.r() < 0.75 ? 'graze' : 'stand'); } if (dp > 5) b.go(pen.x, pen.z, false, 2); }
      else if (carrot && d < 15) { // single file, more or less
        const back = 1.7 + i * 0.75, tx = p.x - Math.sin(P.yaw) * back + Math.cos(P.yaw) * (i % 2 ? 0.5 : -0.5), tz = p.z - Math.cos(P.yaw) * back - Math.sin(P.yaw) * (i % 2 ? 0.5 : -0.5), l = Math.hypot(tx - b.pos.x, tz - b.pos.z); b.set('follow'); b.pose('stand'); if (l > 1.1) { if (!b.to || Math.hypot(b.to.x - tx, b.to.z - tz) > 0.7) b.go(tx, tz, l > 3.4, 0.7); } else { b.halt(); b.face = b.bearing(p); } b.q.look = V(p.x, p.y + 1, p.z);
        const ip = Math.hypot(p.x - pen.x, p.z - pen.z); if (ip < 5.2 && dp > 3.4) { const g = { x: GATE[0], z: GATE[1] }, thru = dp > 6.4 || (Math.hypot(b.pos.x - g.x, b.pos.z - g.z) > 2 && dp > 5.2); b.go(thru ? g.x : pen.x, thru ? g.z : pen.z, l > 4, 0.8); }
      }
      else if (scare && d < 15 && b.state !== 'bolt') { const a = Math.atan2(b.pos.x - p.x, b.pos.z - p.z) + b.r.range(-0.35, 0.35), R = b.r.range(8, 13); b.set('bolt', 3.2); b.pose('run'); for (const k of [0, 0.6, -0.6, 1.2, -1.2]) { const x = b.pos.x + Math.sin(a + k) * R, z = b.pos.z + Math.cos(a + k) * R; if (b.free(x, z)) { b.go(x, z, true, 1); break; } } if (i % 2) emit('animal', 'sheep', b.pos, 1); }
      else if (b.state === 'bolt') { if (b.wait < 0 && !b.to) b.set('idle', b.r.range(1, 3)); }
      else if (!b.to && b.wait < 0) { b.set('idle'); const c = { x: 0, z: 0, n: 0 }; for (const [j, o] of this.sheep.entries()) if (!inPen.includes(j)) { c.x += o.pos.x; c.z += o.pos.z; c.n++; } const hx = lerp(c.x / c.n, AT.pasture[0], 0.3), hz = lerp(c.z / c.n, AT.pasture[1], 0.3), q = b.r() < 0.45 ? b.spot(hx, hz, 7) : null; if (q) { b.go(q.x, q.z, false, 0.6); b.pose('graze'); b.wait = 2; } else { b.pose(b.r() < 0.78 ? 'graze' : 'alert'); b.wait = b.r.range(4, 11); if (b.r() < 0.22) emit('animal', 'sheep', b.pos, 0.8); } }
      if (b.state !== 'follow') b.q.look = d < 5 && b.state !== 'bolt' ? V(p.x, p.y + 1.2, p.z) : null; b.q.goal.jaw = b.state === 'idle' && !b.to ? Math.max(0, Math.sin(b.t * 6)) * 0.35 : 0; b.update(dt);
    }
    this.bishop(dt); this.waiting(dt, this.horse, 'horse');
  }
  /** The Bishop keeps hours of his own: sits, washes, moves on, sits. */
  private bishop(dt: number) {
    const b = this.cat, g = b.q.goal, d = b.dist(), spots: XZ[] = [houseAt(6.9, 10.6), houseAt(1.2, 6.6), houseAt(3.4, 10.6), houseAt(8.6, 6.4)]; this.purr = Math.max(0, this.purr - dt); g.wag = this.purr ? 0.02 : 0.05; g.paw = 0;
    if (b.to) { g.sit = g.lie = 0; b.pose('stand'); g.tail = 0.9; } else { g.tail = 0; if (b.wait < 0) { b.set(b.state === 'wash' ? 'sit' : b.state === 'sit' ? (b.r() < 0.5 ? 'nap' : 'walk') : 'wash', b.r.range(7, 16)); if (b.state === 'walk') { const [x, z] = spots[b.r.int(0, 3)]; b.go(x, z, false, 0.3); b.wait = 1; } }
      if (b.state === 'nap') { g.lie = 1; g.sit = 0; b.q.set('graze'); } else { g.sit = 1; g.lie = 0; if (b.state === 'wash' && !this.purr) { g.paw = 1; b.q.set('graze'); g.hp += 0.14 * Math.sin(b.t * 8); g.np = b.d.pose.stand[0] * 0.5; } else b.pose('stand'); } }
    if (this.eyed) { g.paw = this.swat; b.pose('stand'); g.sit = 1; g.lie = 0; } b.q.look = this.eyed ? this.eyed : (d < 6 && b.state !== 'nap' && b.state !== 'wash') || this.purr > 0 ? V(who(b.pos).pos.x, who(b.pos).pos.y + 1.2, who(b.pos).pos.z) : null; b.update(dt);
  }
  /** Something in the air that wants watching, and how far the paw is out after it: for a film. */ eyed: V3 | null = null; swat = 0;
  /** On a chair, this high; or down off it again. */ seatCat(x: number, z: number, yaw: number, up = 0) { const k = this.cat; k.halt(); k.q.ground = up ? () => G.terrain.h(x, z) + up : (a, b) => G.terrain.h(a, b); k.place(x, z, yaw); k.set('sit', 120); }
  petCat() { this.purr = 6; this.cat.halt(); this.cat.set('sit', 9); emit('animal', 'purr', this.cat.pos, 1); }
  // ---------------------------------------------------------------- 802,701
  private garden(dt: number) {
    this.waiting(dt, this.stag, 'stag'); const led = this.busy.has(this.stag) && (G.player.state === 'ride' || G.both?.other?.state === 'ride'); for (const [i, b] of this.deer.entries()) {
      if (led && b.dist() < 30) { // the old one is running, so everybody runs
        const l = this.stag, k = 3 + i * 1.7, sd = i % 2 ? 1 : -1, x = l.pos.x - Math.sin(l.yaw) * k + Math.cos(l.yaw) * sd * (1.7 + i * 0.35), z = l.pos.z - Math.cos(l.yaw) * k - Math.sin(l.yaw) * sd * (1.7 + i * 0.35), far = Math.hypot(x - b.pos.x, z - b.pos.z); b.set('herd', 2); b.q.look = null; b.o.run = 13; if (far > 2) { if (!b.to || Math.hypot(b.to.x - x, b.to.z - z) > 0.9) b.go(x, z, far > 4 || l.v > 3, 0.8); b.pose(far > 4 ? 'run' : 'alert'); } else { b.halt(); b.pose('alert'); } b.update(dt); continue;
      } else if (b.state === 'herd') { b.o.run = 9; b.home = { x: b.pos.x, z: b.pos.z }; b.set('watch', 3); b.halt(); }
      const P = who(b.pos), p = P.pos, d = b.dist(), noise = P.speed * 1.9 + (P.airborne ? 5 : 0), calm = P.state === 'sit'; if (b.state !== 'bolt' && !calm && d < 4.5 + noise) { const a = Math.atan2(b.pos.x - p.x, b.pos.z - p.z) + b.r.range(-0.6, 0.6); b.set('bolt', 3); b.pose('run'); for (const k of [0, 0.5, -0.5, 1.1, -1.1, 1.7]) { const x = b.pos.x + Math.sin(a + k) * 19, z = b.pos.z + Math.cos(a + k) * 19; if (b.free(x, z)) { b.go(x, z, true, 1.2); break; } } emit('animal', 'deer', b.pos, 0.8); }
      else if (b.state === 'bolt') { if (!b.to) { b.set('watch', 4); b.pose('alert'); b.face = b.bearing(); } }
      else if (d < 17 && !calm && b.state !== 'watch' && P.speed > 0.4) { b.set('watch', b.r.range(3, 5)); b.halt(); b.pose('alert'); }
      else if (b.state === 'watch') { if (b.wait < 0) { if (d < 10) { const a = b.bearing() + Math.PI, q = b.spot(b.pos.x + Math.sin(a) * 9, b.pos.z + Math.cos(a) * 9, 4); if (q) b.go(q.x, q.z, false, 0.8); } b.set('idle', 3); } }
      else if (!b.to && b.wait < 0) { b.set('idle'); const h = this.deer[i < 3 ? 0 : 3], q = b.r() < 0.4 ? b.spot(lerp(h.pos.x, b.home.x, 0.4), lerp(h.pos.z, b.home.z, 0.4), 8) : null; if (q) { b.go(q.x, q.z, false, 0.8); b.wait = 1; } else { b.pose(b.r() < 0.7 ? 'graze' : 'alert'); b.wait = b.r.range(4, 9); } b.face = null; }
      b.q.look = d < 20 && b.state !== 'bolt' && (b.state === 'watch' || d < 9) ? V(p.x, p.y + 1.3, p.z) : null; b.update(dt);
    }
  }
  /** Waiting for company: grazes near its post, looks up when somebody comes, and does not mind being climbed on. */
  private waiting(dt: number, b: Beast, id: 'horse' | 'elephant' | 'stag') {
    if (this.busy.has(b)) return; const P = who(b.pos), p = P.pos, d = b.dist(), g = b.q.goal, den = this.dens.get(b), away = Math.hypot(b.pos.x - den.x, b.pos.z - den.z), near = d < (id === 'elephant' ? 9.5 : 7.5) && P.state !== 'ride';
    if (near) { if (b.to && d < 6) b.halt(); if (b.state !== 'greet') { const first = b.t > 6; b.set('greet', 2.2); b.pose('alert'); if (first) emit('animal', id === 'stag' ? 'deer' : id, b.pos, b.s); g.wag = 0.5; } b.q.look = V(p.x, p.y + 1.35, p.z); g.jaw = 0; if (id === 'elephant') { g.trunk = b.wait > 0 ? 0.95 : 0.22 + 0.12 * Math.sin(b.t * 1.3); g.ear = 0.45 + 0.35 * Math.sin(b.t * 2.2); } else if (id === 'stag') { const bow = b.wait > 0.4 && b.wait < 1.9; g.bow = damp(g.bow, bow ? 0.55 : 0, 6, dt); b.pose(bow ? 'graze' : 'alert'); } else if (b.wait < 0 && b.r() < dt * 0.12) { emit('animal', 'huff', b.pos, 1); b.wait = 3; } }
    else {
      if (b.state === 'greet') { b.set('idle', 1.5); g.trunk = 0; g.ear = 0; g.bow = 0; g.wag = 0.2; }
      if (away > 16 && d > 38) { if (!b.to) b.go(den.x, den.z, id !== 'elephant', 1, () => { b.face = den.yaw; b.home = { x: den.x, z: den.z }; }); }
      else if (!b.to && b.wait < 0) { b.set('idle'); b.face = null; const q = b.r() < 0.35 ? b.spot(b.home.x, b.home.z, id === 'horse' ? 3.4 : 5) : null; if (q) { b.go(q.x, q.z, false, 0.6); b.pose('stand'); b.wait = 2; } else { b.pose(id === 'elephant' ? 'stand' : b.r() < 0.72 ? 'graze' : 'alert'); b.wait = b.r.range(5, 11); if (id === 'elephant') g.trunk = b.r() < 0.3 ? 1 : 0; } }
      b.q.look = null; if (id === 'elephant') { g.ear = 0.3 + 0.3 * Math.sin(b.t * 1.4); if (g.trunk > 0.9 && b.wait > 3 && b.wait < 4.4 && d < 45 && b.q.cur.trunk > 0.8) { const o = b.q.mouth.getWorldPosition(V()), F = G.fx; for (let i = 0; i < 2; i++) F.add({ x: o.x, y: o.y, z: o.z, vx: -Math.sin(b.yaw) * (2.2 + F.rand()) + (F.rand() - 0.5), vy: 2.6 + F.rand(), vz: -Math.cos(b.yaw) * (2.2 + F.rand()) + (F.rand() - 0.5), g: 9, size: 0.03 + 0.04 * F.rand(), life: 0.8, kind: 3, hex: '#e6f8ff', a: 0.9, drag: 0.2, wind: 0 }); } }
      g.jaw = b.state === 'idle' && !b.to && id !== 'elephant' ? Math.max(0, Math.sin(b.t * 5)) * 0.3 : 0;
    }
    b.update(dt);
  }
  // ---------------------------------------------------------------- 30,000,000
  private shore(dt: number) {
    for (const k of this.crabs) {
      if (this.busy.has(k as any)) continue; if (k.led) { crawl(k, k.led, dt); continue; } const p = who(k.pos).pos, d = Math.hypot(p.x - k.pos.x, p.z - k.pos.z), near = d < 3.2 + k.s * 1.3; k.t -= dt; for (const c of k.cols) { c.x = k.pos.x; c.z = k.pos.z; c.y0 = k.pos.y - 0.5; c.y1 = k.pos.y + k.s * 0.9; } /* the big one has nothing to prove */ k.c.guard = damp(k.c.guard, near && k.s < 2 ? 1 : 0, 4, dt); if (near) { k.v = damp(k.v, 0, 5, dt); k.yaw += clamp(wrapPi(Math.atan2(p.x - k.pos.x, p.z - k.pos.z) - k.yaw), -0.7, 0.7) * dt; if (k.t < 0) { k.t = 3; emit('animal', 'crab', k.pos, k.s); } }
      else if (k.to != null) { const o = wrapPi(k.to - k.yaw); k.v = damp(k.v, 0, 5, dt); k.yaw += clamp(o * 3, -1.3, 1.3) * dt; if (Math.abs(o) < 0.05) { k.to = null; k.t = Math.max(k.t, 3); } }
      else { if (k.t < 0) { k.t = this.r.range(4, 10); k.dir = this.r() < 0.3 ? 0 : this.r.sign(); if (k.dir) k.to = k.yaw + this.r.range(-0.4, 0.4); } k.v = damp(k.v, k.dir * 0.32 * Math.sqrt(k.s), 2, dt); }
      const vx = Math.cos(k.yaw) * k.v, vz = -Math.sin(k.yaw) * k.v, x = k.pos.x + vx * dt, z = k.pos.z + vz * dt, y = G.terrain.h(x, z), q = { x, z }, dry = ERAS[5].water + 0.1, r0 = Math.hypot(k.pos.x, k.pos.z), r1 = Math.hypot(x, z); pushOut(q, k.s * 0.6, y + 0.4, y + 1, 0.5, k.cols);
      /* the way out of the water, or home from too far away, is always open */ if (Math.hypot(q.x - x, q.z - z) < 0.01 && (y > dry || y >= k.pos.y) && (r1 < 70 || r1 <= r0) && (r1 > 7 || r1 >= r0)) k.pos.set(x, y, z);
      else if (k.to == null && k.v) { k.v = 0; if (y > dry) { k.dir = -k.dir; k.to = k.yaw + this.r.sign() * this.r.range(0.4, 0.9); } else { const n = G.terrain.normal(k.pos.x, k.pos.z, V()), h = Math.atan2(-n.x, -n.z), a = h - Math.PI / 2, b = h + Math.PI / 2; k.dir = Math.abs(wrapPi(a - k.yaw)) < Math.abs(wrapPi(b - k.yaw)) ? 1 : -1; k.to = k.dir > 0 ? a : b; k.t = 9; } } k.c.update(dt, k.pos, vx, vz, k.yaw);
    }
  }
}
