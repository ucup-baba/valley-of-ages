import { emit, G, on } from '../core/g';
import { clamp, damp, lerp, smooth, TAU } from '../core/math';
import { rng, type Rng } from '../core/rng';
import { visiting } from '../core/state';
import { TOWER } from '../text/tower';
import { Minutes, type Minute } from '../world/tower/minute';
import type { Foe } from './foes';
import { V, type V3 } from './giants';
import { Bells, Dark, Draught, Hand, Lines, pair, Pendulum, Peril, Shuffle } from './perils';
import { stage } from './stage';

/** Some of the people of one age: which, how many, and whether they bring whoever is in charge of them. */
type Lot = [age: number, n: number, boss?: boolean];
interface Plan { /** How much more than usual they can take. */ tough: number; waves: Lot[][]; /** How many at the same time. */ most: number; perils: Peril[]; /** More of them have a go at the same time. */ crush?: number; /** They all come at once, and stand round the edge until it is their turn, in twos. */ meeting?: boolean }
/** Floors to a landing; see `climb.ts`. */ const LAST = 11;
/** The ten floors of the story, the lowest first. The eleventh belongs to somebody else. */
const STORY: (() => Plan)[] = [
  () => ({ tough: 0.8, waves: [[[2, 2]], [[2, 3]]], most: 4, perils: [] }),
  () => ({ tough: 0.85, waves: [[[0, 2]], [[0, 3]]], most: 4, perils: [new Pendulum()] }),
  () => ({ tough: 0.9, waves: [[[1, 3]], [[1, 4]]], most: 5, perils: [new Draught()] }),
  () => ({ tough: 0.8, waves: [[[3, 2]], [[3, 2]], [[3, 0, true]]], most: 3, perils: [new Lines(5)] }),
  () => ({ tough: 0.9, waves: [[[2, 4]], [[2, 2, true]]], most: 5, perils: [new Bells()] }),
  () => ({ tough: 1, waves: [[[4, 3]], [[4, 4]]], most: 5, perils: [new Dark()] }),
  () => ({ tough: 1, waves: [[[5, 3]], [[5, 4]]], most: 5, perils: [new Hand()], crush: 1 }),
  () => ({ tough: 1, waves: [[[0, 4], [1, 4]]], most: 8, perils: [new Shuffle([1, 0])], crush: 1 }),
  () => ({ tough: 0.6, waves: [[[0, 0, true], [2, 0, true]], [[1, 0, true], [4, 0, true]], [[3, 0, true], [5, 0, true]]], most: 6, perils: [], crush: 1, meeting: true }),
  () => ({ tough: 0.95, waves: [[[2, 2], [0, 2], [1, 2], [3, 2], [4, 2], [5, 2]]], most: 5, perils: [new Pendulum(4), new Hand(26)], crush: 1 }),
];
/** Any floor after that: put together from what there is, always the same way for the same tower. */
function further(f: number, age: number, r: Rng): Plan {
  const b = Math.floor((f - 1) / LAST), i = (f - 1) % LAST, other = (age + 1 + Math.floor(r() * 5)) % 6, chief = i % 3 === 2, n = Math.min(4, 2 + Math.floor((i + b) / 4)), waves: Lot[][] = [[[age, n]], [[age, Math.max(1, n - 1)], [other, 2]]]; if (i > 5 || b > 1) waves.push([[other, n]]); if (chief) waves.push([[r() < 0.6 ? age : other, 1, true]]);
  const all: (() => Peril)[] = [() => new Pendulum(3), () => new Draught(age === 1), () => new Lines(4), () => new Bells(3), () => new Hand(5), () => new Dark(2)], k = Math.floor(r() * 6), l = [k], more = 1 + (r() < 0.35 + i * 0.05 ? 1 : 0) + (b > 1 && r() < 0.5 ? 1 : 0);
  while (l.length < more) { const q = Math.floor(r() * 6); /* two things cannot hang from the same place */ if (!l.includes(q) && !(q === 0 && l.includes(3)) && !(q === 3 && l.includes(0))) l.push(q); }
  return { /* after the second landing more of them, rather than more of each */ tough: 1 + 0.05 * Math.min(f - LAST, LAST) + 0.025 * Math.max(0, f - 2 * LAST), waves, most: 5 + (b > 1 ? 1 : 0), perils: l.map((q) => all[q]()), crush: Math.min(3, 1 + Math.floor(b / 3)) };
}

/** Everything there is to be done on one floor before the clock lets go of a minute. */
export class Trial {
  on = false; f = 1; t = 0; /** Nobody is to be hit: a minute has got loose, and wants catching. */ calm = false; /** Seen off so far, and all there are; or minutes caught. */ done = 0; all = 0; readonly minutes = new Minutes();
  private plan: Plan | null = null; private lots: Foe[][] = []; private wave = -1; private due: { f: Foe; t: number }[] = []; private queue: Foe[] = []; private met = new Set<Foe>(); private pause = 0; /** Minutes caught, as far as this side knows. */ private got = 0; private perils: Peril[] = []; private last = V(); private prize: { q: Minute; t: number } | null = null; private r = rng(1); private knocked = 0; private loose: { q: Minute; wind: number; dash: number; dx: number; dz: number; turn: number } | null = null; private wait = 0;
  /** Where the minutes are to wait while somebody large has the floor. */ aside: { p: V3; r: number } | null = null;
  constructor(private back: () => void) {
    on('seenoff', (f: Foe) => { if (!this.on) return; this.last.copy(f.pos); if (!visiting()) this.knock(f.pos); if (++this.served % 3 === 0) G.brolly.pour(); }); on('hit', (kind: string, at: V3) => { if (this.on && kind !== 'light' && this.t > this.knocked) { this.knocked = this.t + 0.9; this.knock(at); } });
    on('swing', () => { const q = this.loose?.q, P = G.player.pos; if (this.on && q && Math.hypot(q.p.x - P.x, q.p.z - P.z) < 2.2 && Math.abs(q.p.y - P.y - 1) < 1.8) { if (visiting()) G.climb.rope.say('catch'); else this.caught(); } });
  }
  /** There is still something to be done here, so one can still go without having done it. */ get open() { return this.on && !this.prize && !this.over; }
  /** What light there is on a floor where somebody has put it out. */ get lamps() { const d = this.perils.find((p) => p instanceof Dark) as Dark | undefined; return d && d.k > 0 ? d.lamps.at : []; }
  private knock(at: { x: number; z: number }) { for (const p of this.perils) if (p instanceof Dark) p.knock(at); }
  // ---- two people, one floor. It is the host's; see `roped.ts`
  /** Whose head the minutes fly round. */ get keeper(): { pos: V3; yaw: number } { return (visiting() && G.both?.other) || G.player; }
  /** All done, and on its way to whoever has done it. */ get busy() { return !!this.prize || this.over; }
  /** The other one has seen to a lamp; has sent the pendulum back; and, says the host, that was the last of them. */
  lamp(i: number, on: boolean) { for (const p of this.perils) if (p instanceof Dark) p.lamp(i, on); } sentBack() { for (const p of this.perils) if (p instanceof Pendulum) { p.back(); emit('tower', 'bong', V(stage.x, stage.y + 1.5, stage.z), true); } } allGone() { if (this.on && !this.prize) { this.over = true; G.giants.clear(); G.brolly.iframe = Math.max(G.brolly.iframe, 2.4); } }
  /** How it stands, from number `i` on. */
  tell(f: Float32Array, i: number) { if (this.calm) { const q = this.loose?.q; if (q) f.set([1, q.p.x, q.p.y, q.p.z, q.v.x, q.v.y, q.v.z], i); return; } this.perils.slice(0, 3).forEach((p, j) => f.set([...p.tell(), p.k], i + j * 5)); }
  /** …and what the visitor makes of it. */
  told(f: Float32Array, i: number, done: number, all: number) {
    if (!this.on || this.busy) return; if (!this.calm) { this.done = done; this.all = all; this.perils.slice(0, 3).forEach((p, j) => p.hear(f, i + j * 5)); return; }
    this.done = Math.max(this.done, done); if (!f[i]) return; if (!this.loose) { if (this.wait > 0) return; this.slip(f[i + 1], f[i + 3]); } const fast = Math.hypot(f[i + 4], f[i + 6]) > 7.2; if (fast && !this.seen.fast) emit('tower', 'flit', this.loose!.q.p); this.seen = { p: V(f[i + 1], f[i + 2], f[i + 3]), v: V(f[i + 4], f[i + 5], f[i + 6]), at: performance.now(), fast };
  }
  private seen = { p: V(), v: V(), at: 0, fast: false };
  /** Where it is over there, and where it was going. */
  private trail(dt: number) { this.wait -= dt; const L = this.loose, s = this.seen; if (!L || !s.at) return; const q = L.q, to = s.p.clone().addScaledVector(s.v, Math.min(0.3, (performance.now() - s.at) / 1000)); q.v.lerp(s.v, 1 - Math.exp(-12 * dt)); q.p.addScaledVector(q.v, dt); if (q.p.distanceTo(to) > 3) q.p.copy(to); else q.p.lerp(to, 1 - Math.exp(-7 * dt)); for (const p of pair()) q.fright = Math.max(q.fright, clamp(1.4 - p.pos.distanceTo(q.p) / 4)); }
  /** Pots of tea on account of one and the same floor of the story. Whoever is up there gets tired as well: they take less, they come fewer at a time, and in the end there is one thing less swinging about. */
  private tired = { f: 0, n: 0 }; lapse() { const q = this.tired; if (!this.on || this.calm || this.f >= LAST) return; if (q.f !== this.f) this.tired = { f: this.f, n: 1 }; else q.n = Math.min(4, q.n + 1); } get eased() { return this.tired.f === this.f && this.f < LAST ? this.tired.n : 0; }
  /** Begins floor `f`, whose storey is from `age`, with the dice of this tower. `mild`: 0 as it comes, 1 gentle, 2 nobody is to be hit. */
  start(f: number, age: number, seed: number, mild: number) {
    this.stop(); this.on = true; this.f = f; this.t = 0; this.done = this.got = 0; this.seen.at = 0; this.wave = -1; this.pause = 0.35; this.met.clear(); this.prize = null; this.over = false; this.served = this.knocked = 0; const r = (this.r = rng(seed * 977 + f * 31 + 3)); this.calm = mild === 2;
    if (this.calm) { this.all = f % LAST > 7 ? 3 : f % LAST > 3 ? 2 : 1; this.wait = 0.8; return; }
    const p = (this.plan = f < LAST ? STORY[f - 1]() : further(f, age, r)), two = !!G.both?.other; if (mild === 1) for (const w of p.waves) for (const l of w) if (l[1] > 1) l[1]--;
    const n = this.eased; if (n) { p.tough *= 1 - 0.12 * n; p.most = Math.max(2, p.most - Math.floor((n + 1) / 2)); p.crush = Math.max(0, (p.crush ?? 0) - Math.floor(n / 2)); if (n > 2 && p.perils.length > 1 && !two) p.perils.pop(); }
    // everybody who will be wanted; whoever comes twice comes back
    const need = new Map<number, [number, boolean]>(); for (const w of p.waves) for (const [a, n, b] of w) { const o = need.get(a) ?? [0, false]; need.set(a, [Math.max(o[0], n), o[1] || !!b]); } G.foes.crush = (p.crush ?? 0) * (mild ? 0 : 1);
    const all: Foe[] = G.foes.invite([...need].map(([a, [n, b]]) => [a, n, b] as Lot), p.tough * (two ? 1.4 : 1)); this.lots = p.waves.map((w) => w.flatMap(([a, n, b]) => [...(b ? all.filter((q) => q.k.era === a && q.boss) : []), ...all.filter((q) => q.k.era === a && !q.boss).slice(0, n)])); if (f === LAST - 1) this.lots = this.lots.map((l) => l.map((q) => [r(), q] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1])); this.all = this.lots.reduce((s, l) => s + l.length, 0);
    this.perils = p.perils; this.perils.forEach((q, i) => q.begin(seed * 13 + f * 7 + i)); if (p.meeting && !visiting()) this.lots.flat().forEach((q, i, l) => { const a = Math.atan2(G.player.pos.x - stage.x, G.player.pos.z - stage.z) + Math.PI + ((i - (l.length - 1) / 2) / l.length) * 4.4, R = stage.r - 1.7; q.bide(stage.x + Math.sin(a) * R, stage.z + Math.cos(a) * R); });
  }
  /** Off, whatever was going on. */
  stop() { const was = this.on || !!G.foes?.guests; this.on = false; this.plan = null; this.due.length = this.queue.length = 0; this.lots = []; this.prize = null; this.loose = null; this.minutes.list = this.minutes.list.filter((q) => q.st === 'flock'); for (const p of this.perils) p.gone(); this.perils = []; if (was && G.foes) { G.foes.dismiss(); G.foes.crush = 0; G.foes.holes.clear(); } G.giants?.clear(); if (G.giants) G.giants.gloom = null; stage.gust = 0; }
  /** The one that wants catching, if there is one. */ get prey(): V3 | null { return this.loose?.q.p ?? null; }
  /** Whoever is up and about. */
  private get up() { return [...this.met].filter((f) => !f.out); }
  /** Somewhere to come in: across the room from people, and not on top of anything. */
  private spot(f: Foe, i: number, n: number): [number, number] {
    const l = pair().map((p) => p.pos), a0 = Math.atan2(l[0].x - stage.x, l[0].z - stage.z) + Math.PI, ok = (x: number, z: number) => f.free(x, z) && l.every((p) => Math.hypot(x - p.x, z - p.z) > 3.4 + f.nose); for (let k = 0; k < 24; k++) { const a = a0 + ((i + 0.5) / n - 0.5) * Math.min(4.4, 0.95 * n) + (k ? (this.r() - 0.5) * (0.6 + k * 0.16) : 0), R = 4.6 + 4.2 * this.r(), x = stage.x + Math.sin(a) * R, z = stage.z + Math.cos(a) * R; if (ok(x, z)) return [x, z]; } return [stage.x + Math.sin(a0) * 6, stage.z + Math.cos(a0) * 6];
  }
  /** The next lot. */
  private next() { this.wave++; const l = this.lots[this.wave], p = this.plan!; if (p.meeting) { for (const f of l) { this.met.add(f); f.called(); } return; } this.queue = l.slice(); emit('tower', 'wave', this.wave); this.feed(); }
  private feed() { const p = this.plan!, room = p.most - this.up.length - this.due.length, l = this.queue.splice(0, Math.max(0, room)); l.forEach((f, i) => this.due.push({ f, t: 0.18 * i + 0.05 })); this.fan = l.length; }
  private fan = 1; private up4 = V(); /** The last of them has gone: whatever is still swinging, ringing or blowing has no more business with anybody. */ private over = false; /** Every third of them is worth a cup. */ private served = 0;

  update(dt: number) {
    const quiet = !this.on || !!this.prize || this.over; this.minutes.perch = this.aside && !this.prize ? this.aside : !quiet ? { p: this.up4.set(stage.x, stage.y + 4.5, stage.z), r: 10.6 } : null; this.minutes.update(dt, this.keeper); for (const p of this.perils) p.update(dt, !quiet); if (this.prize) { this.award(dt); return; } if (!this.on) return; const idle = G.mode !== 'play' && !G.both?.other; if (idle) return; this.t += dt; if (visiting()) { /* the rest is the host's business */ if (this.calm) this.trail(dt); return; } if (this.calm) { this.chase(dt); return; }
    // whoever is due drops in, one after another
    for (let i = this.due.length - 1; i >= 0; i--) { const d = this.due[i]; if ((d.t -= dt) > 0) continue; this.due.splice(i, 1); const [x, z] = this.spot(d.f, this.fan - 1 - i, Math.max(1, this.fan)); d.f.enter(x, z, 2.7); this.met.add(d.f); }
    const up = this.up.length, gone = this.lots.slice(0, Math.max(0, this.wave)).reduce((s, l) => s + l.length, 0); this.done = this.wave < 0 ? 0 : gone + this.lots[this.wave].filter((f) => this.met.has(f) && f.out).length - 0; if (this.queue.length && up + this.due.length < this.plan!.most) this.feed();
    if (this.queue.length || this.due.length) return; const more = this.wave + 1 < this.lots.length; if (!more && !up && !this.over) { this.allGone(); G.climb.rope.say('over'); } if (more ? up <= (this.fresh(this.wave + 1) ? 1 : 0) : up === 0) { if ((this.pause -= dt) < 0) { this.pause = 0.7; if (more) { for (const f of this.lots[this.wave + 1]) if (f.out) this.met.delete(f); this.next(); } else this.win(); } }
  }
  /** Whether that lot can come while somebody of the last one is still here: not if it is the same people. */
  private fresh(w: number) { return this.lots[w].every((f) => f.out || f.ghostly); }
  /** That was all of them. The clock lets go of what it was keeping. */
  win(at: V3 = this.last) { if (this.prize) return; if (Math.hypot(at.x - stage.x, at.z - stage.z) > stage.r) at = V(stage.x, stage.y, stage.z); this.done = this.all; const q = this.minutes.free(V(at.x, stage.y + 0.2, at.z), 1.9); this.prize = { q, t: 0 }; G.foes.settled(); emit('tower', 'won', q.p); if (!visiting()) G.climb.rope.say('won', q.p.x, q.p.z); }
  /** Up out of the last of the rings, once round, and over to whoever won it. */
  private award(dt: number) { const p = this.prize!, was = p.t; p.t += dt; if (p.t < 1.15) { p.q.p.y = stage.y + 0.2 + 2.2 * smooth(0, 1, p.t); p.q.fright = 1 - p.t; p.q.v.set(0, 2.2, 0); } else if (was < 1.15) this.minutes.come(p.q, () => { this.prize = null; this.on = false; this.end(); }); }
  /** The floor is quiet again. */
  private end() { for (const p of this.perils) p.gone(); this.perils = []; G.foes.dismiss(); G.foes.crush = 0; this.plan = null; this.back(); }

  // ------------------------------------------------------------------------------------ for whoever would rather not argue
  /** It has wings, and is quicker than anybody; but it tires, and a railing is a railing. */
  private chase(dt: number) {
    if (!this.loose) { if ((this.wait -= dt) > 0) return; const a = Math.atan2(G.player.pos.x - stage.x, G.player.pos.z - stage.z) + Math.PI, x = stage.x + Math.sin(a) * 5, z = stage.z + Math.cos(a) * 5; this.slip(x, z); return; }
    const L = this.loose, q = L.q, l = pair().map((p) => p.pos), P = l.reduce((a, b) => (Math.hypot(q.p.x - a.x, q.p.z - a.z) < Math.hypot(q.p.x - b.x, q.p.z - b.z) ? a : b)), dx = q.p.x - P.x, dz = q.p.z - P.z, d = Math.hypot(dx, dz) || 1, cx = q.p.x - stage.x, cz = q.p.z - stage.z, c = Math.hypot(cx, cz) || 1, m = stage.r - 0.7, edge = smooth(m - 3.4, m - 0.4, c);
    if (d < 0.95 && Math.abs(q.p.y - P.y - 1.1) < 1.5) { this.caught(); return; } let wx = 0, wz = 0, up = stage.y + 1.25 + 0.22 * Math.sin(G.time * 2.1);
    if (d < 5.4) { // away from people; and along the railing, once there is one
      const s = Math.sign(dx * cz - dz * cx) || L.turn, ux = dx / d, uz = dz / d, tx = (cz / c) * s, tz = (-cx / c) * s, k = edge, v = lerp(3.1, 6.3, L.wind) * clamp(1.6 - d / 5.4, 0.45, 1); wx = (ux * (1 - k) + tx * k - (cx / c) * 0.5 * k) * v; wz = (uz * (1 - k) + tz * k - (cz / c) * 0.5 * k) * v; q.fright = Math.max(q.fright, clamp(1.4 - d / 4)); L.wind = Math.max(0, L.wind - dt * (d < 3.2 ? 0.21 : 0.1)); up += 0.35 * L.wind;
      if (d < 2.1 && L.wind > 0.24 && L.dash <= 0) { L.dash = 0.42; L.wind -= 0.24; const a = Math.atan2(dx, dz) + L.turn * 1.25; L.turn *= -1; L.dx = Math.sin(a) * 8.8; L.dz = Math.cos(a) * 8.8; emit('tower', 'flit', q.p); }
    } else { L.wind = Math.min(1, L.wind + dt * 0.1); const a = Math.atan2(cx, cz) + L.turn * 0.8; wx = Math.sin(a) * 5.5 - cx; wz = Math.cos(a) * 5.5 - cz; const n = Math.hypot(wx, wz) || 1; wx *= 1.7 / n; wz *= 1.7 / n; }
    if (L.dash > 0) { L.dash -= dt; wx = L.dx; wz = L.dz; } q.v.x = damp(q.v.x, wx, L.dash > 0 ? 18 : 6, dt); q.v.z = damp(q.v.z, wz, L.dash > 0 ? 18 : 6, dt); q.v.y = damp(q.v.y, clamp((up - q.p.y) * 3, -3, 3), 8, dt); q.p.addScaledVector(q.v, dt); const ex = q.p.x - stage.x, ez = q.p.z - stage.z, e = Math.hypot(ex, ez); if (e > m) { q.p.x = stage.x + (ex / e) * m; q.p.z = stage.z + (ez / e) * m; }
  }
  /** Out through a hole in the time. */
  private slip(x: number, z: number) { G.foes.holes.open(x, stage.y + 2.6, z, 0.8, 0.9); this.loose = { q: this.minutes.free(V(x, stage.y + 2.5, z), 1.9), wind: 1, dash: 0, dx: 0, dz: 0, turn: this.r() < 0.5 ? -1 : 1 }; emit('tower', 'loose', this.loose.q.p); }
  /** Got it. */
  caught() { if (!this.on || !this.calm || this.prize || (!this.loose && !visiting())) return; if (!visiting()) G.climb.rope.say('caught'); const q = this.loose?.q ?? this.minutes.free(V(stage.x, stage.y + 1.4, stage.z), 1.9); this.loose = null; this.done = Math.min(this.all, this.got + 1); this.got = this.done; this.seen.at = 0; G.player.human.feel('happy', 1.6); emit('tower', 'caught', q.p, this.done); const F = G.fx; for (let i = 0; i < 14; i++) { const a = F.rand() * TAU; F.add({ x: q.p.x, y: q.p.y, z: q.p.z, vx: Math.sin(a) * 2.4, vz: Math.cos(a) * 2.4, vy: 1.6 * F.rand(), size: 0.2, life: 0.7, kind: 5, hex: '#ffe08a', a: 1, drag: 1.6, wind: 0, spin: 4 }); } if (this.done < this.all) { q.s = 1.2; q.st = 'leave'; q.t = 0; q.from.copy(q.p); q.to = V(stage.x, stage.y + 9, stage.z); this.wait = 1.1; G.hud.tally('clock', TOWER.caught, 2.6); } else { this.prize = { q, t: 0.9 }; } }
}
