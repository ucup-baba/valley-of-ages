import * as THREE from 'three';
import { G } from '../../core/g';
import { clamp, col, damp, easeOutBack, lerp, smooth, TAU } from '../../core/math';
import { rng } from '../../core/rng';
import { toonMaterial } from '../../render/materials';
import { Buf, Geo } from '../geo';
import { cog, cone, SITE, V, type Fine } from './kit';
import * as P from './parts';
import { Circling, Clouds, Fall, Updraft } from './airs';
import { COAT, DRESS, DRESS_ROCK, DRESS_TOP } from './dress';
import { STOREYS, wheel } from './storeys';

export { SITE } from './kit';
type M3 = THREE.Object3D;
/** Wheels of either size between the pillars: three to a storey, and there are never more storeys than this while it grows. */ const COGS = 3 * 31;
/** The age each storey of the story's tower was taken from. */
export const PLAN = [2, 0, 1, 3, 2, 4, 5, 1, 0, 3, 4];
interface Storey { c: number; k: number; g: THREE.Group; fine: THREE.Mesh; far: THREE.Mesh; wf: THREE.Mesh; wc: THREE.Mesh; dress: { k: number; m: THREE.Object3D }[]; dir: number; /** 0 not here yet, 1 in its place. */ in: number }
/** Something drawn twice, for near and for far. */
interface Pair { near: THREE.Mesh; far: THREE.Mesh; at: THREE.Vector3; r: number }

/**
 * The clock that hangs over the island once the story is over. It belongs to no age, and so it is there in all of them;
 * what they leave on it (moss, snow, flower boxes, salt) comes and goes with them.
 */
export class Tower {
  group = new THREE.Group(); built = false; storeys: Storey[] = []; /** The terrace is on top of this many storeys, counted from the first there ever was. */ top = PLAN.length - 1; /** And this many of them have gone down into the stone: beyond some height it is the tower that moves. */ scroll = 0; /** Where the terrace is on its way to `top`: what comes out from under it are new storeys. */ reach = PLAN.length - 1;
  /** Where the floor is, in metres; how far the iris is open; where its hand points, and the key. */ y = SITE.y0; iris = 0; handA = 0; keyA = 0; /** Minutes past four, as the dials have it. */ minute = 10; /** How wide the bird's door is open. */ door = 0; /** What the small dial over that door makes of it, in minutes past four: it has been a minute to for years. */ wrong = -1; private told = -1; private small: M3[] = []; /** How far the railing has gone down into the floor: up on the terrace there is another. */ sunk = 0; private rails!: M3; /** Pushes the bell. */ private ding = 0; private shown = 10; private tick = 0;
  /** How much of it has come together: each part has its own moment. */ here = 1; private parts: { o: M3; from: number; p: THREE.Vector3; r: number; spin: number }[] = [];
  disc = new THREE.Group(); hand!: M3; key!: M3; blades: M3[] = []; crown = new THREE.Group(); leaves: M3[] = []; private pairs: Pair[] = []; private dials: { g: M3; h: M3; m: M3 }[] = []; private orbits: { g: THREE.Group; tilt: number; pre: number; spin: number; a: number; b: number }[] = []; private pend!: M3; private cones: M3[] = []; private bell!: M3; private vane!: M3; private cogs: { m: THREE.InstancedMesh; list: { s: Storey; a: number; x: number; y: number; r: number; w: number; o: number }[] }[] = []; private deep: M3[] = []; private arm = new THREE.Group(); private turned = 0; private coat = { value: new THREE.Vector4() }; private coatFloor = { value: new THREE.Vector4() }; private pw = 0; private swing = 0; private grown: { k: number; m: THREE.Object3D }[] = []; fall!: Fall; clouds!: Clouds; birds!: Circling; draft!: Updraft; /** How hard the wind goes up from the island, and how fast all the wheels are going. */ blow = 0; rush = 0; /** Without the stones that float about: somebody is coming through. Afterwards they come up again, in their own time. */ bare = false; private float = 1; private bits!: THREE.Mesh; /** How tightly the clouds have closed round it. */ shroud = 0;
  mats!: { solid: THREE.ShaderMaterial; floor: THREE.ShaderMaterial; grow: THREE.ShaderMaterial[]; leaf: THREE.ShaderMaterial[]; plain: THREE.ShaderMaterial };
  constructor() { this.group.position.set(SITE.x, 0, SITE.z); this.group.rotation.y = SITE.yaw; this.group.visible = false; this.group.name = 'tower'; }
  /** Height of the floor of storey `c`. */
  level(c: number) { return SITE.y0 + (c - this.scroll) * SITE.H; }
  /** From the tower's own way of facing to the valley's, and back. */
  out(x: number, y: number, z: number, o = V()) { const c = Math.cos(SITE.yaw), s = Math.sin(SITE.yaw); return o.set(SITE.x + x * c + z * s, y, SITE.z - x * s + z * c); }
  into(x: number, z: number): [number, number] { const c = Math.cos(SITE.yaw), s = Math.sin(SITE.yaw), dx = x - SITE.x, dz = z - SITE.z; return [dx * c - dz * s, dx * s + dz * c]; }

  /** Here, or not. */
  show(on: boolean) { this.group.visible = on; if (this.birds) this.birds.group.visible = on; if (this.draft && !on) this.draft.mesh.visible = false; }
  /** Draws everything, a piece at a time. */
  *build(): Generator<void> {
    if (this.built) return; const a2c = G.r.q.msaa > 0, r = rng(1100), E = G.eras, coat = this.coat, R = G.r, all = this.group; this.mats = { solid: toonMaterial({ peep: true, coat, a2c }), floor: toonMaterial({ coat: this.coatFloor }), plain: toonMaterial(), grow: E.map((e: any) => toonMaterial({ stat: true, grow: e.grow, peep: true, a2c })), leaf: E.map((e: any) => toonMaterial({ leaf: true, stat: true, grow: e.grow, a2c })) }; const M = this.mats;
    const pen = (fn: (g: Geo) => void) => { const g = new Geo(); g.r = r; g.wob = 0; fn(g); return g; }, solid = (fn: (g: Geo) => void) => pen(fn).S.geometry(false), mesh = (geo: THREE.BufferGeometry, m: THREE.Material, o: any = { shadow: 'dynamic', reflect: true }) => { const q = new THREE.Mesh(geo, m); R.show(q, o); return q; };
    /* near by, and from afar: two drawings, with a breath in between */ const pair = function* (fn: (g: Geo, f: Fine) => void, at: THREE.Vector3, rad: number, into: M3, m = M.solid) { const make = (f: Fine) => { const g = pen((q) => fn(q, f)), a = mesh(g.S.geometry(false), m, f ? { shadow: 'dynamic' } : { shadow: 'dynamic', reflect: true }); for (const b of [g.F, g.T]) if (b.ni) a.add(mesh(b.geometry(false), leafMat(), {})); return a; }, near = make(true); yield; const p: Pair = { near, far: make(false), at, r: rad }; into.add(p.near, p.far); this.pairs.push(p); }.bind(this);
    let lm: THREE.ShaderMaterial; const leafMat = () => (lm ??= toonMaterial({ leaf: true, a2c }));
    // ---- the stone, and what hangs under it
    const base = new THREE.Group(); base.position.y = SITE.y0; all.add(base); this.part(base, 0, V(0, -34, 0), 0, 0); yield* pair((g, f) => { P.rock(g, f); P.footing(g, f); }, V(0, -5, 0), 34, base, M.solid); yield;
    this.fall = new Fall(Math.sin(-0.86) * 20.6, Math.cos(-0.86) * 20.6, -0.4); base.add(this.fall.mesh); { const g = pen(P.debris); this.bits = mesh(g.S.geometry(false), M.solid); if (g.F.ni) this.bits.add(mesh(g.F.geometry(false), leafMat(), {})); all.add(this.bits); } yield;
    { const geo = solid((g) => cog(g, 4.4, 30, 0.9, { spokes: 6 })); for (const [a, y, x, tilt] of [[0.9, -3.6, 17.4, 0.5], [2.6, -6.4, 14.2, 0.8], [4.3, -4.2, 16.8, 0.35], [5.5, -8.0, 11.8, 1.0]]) { const o = new THREE.Group(), m = mesh(geo, M.solid); o.position.set(Math.sin(a) * x, y, Math.cos(a) * x); o.rotation.set(0, a, 0); const t = new THREE.Group(); t.rotation.x = Math.PI / 2 + tilt; o.add(t); t.add(m); base.add(o); this.deep.push(m); } } yield;
    { all.add(this.arm); this.part(this.arm, 0.3, V(), 0, 0); yield* pair((g, f) => P.bracket(g, f), V(0, 0, 20), 6, this.arm); const o = (this.pend = new THREE.Group()); o.position.z = 21.9; this.arm.add(o); yield* pair((g, f) => P.pendulum(g, 26, f), V(0, -20, 0), 26, o); } yield;
    for (const s of [-1, 1]) { const o = new THREE.Group(); o.position.set(s * 10.4, SITE.y0 - 9, 10.6); all.add(o); this.part(o, 0.05, V(0, -26, 0), 0, 0); yield* pair((g, f) => { cone(g, 5.4, 1.75, f); g.at(0, 15.2, 0, () => P.weightChain(g, 15.4, f)); }, V(0, -2, 0), 8, o); this.cones.push(o); } yield;
    const overgrow = (list: ((g: Geo) => void)[], into: M3) => list.forEach((f, e) => { const g = pen(f), o = new THREE.Group(); if (g.S.ni) o.add(mesh(g.S.geometry(true), M.grow[e], { reflect: true })); if (g.F.ni) o.add(mesh(g.F.geometry(true), M.leaf[e], { reflect: true })); o.visible = false; into.add(o); this.grown.push({ k: e, m: o }); }); overgrow(DRESS_ROCK, base); yield; overgrow(DRESS_TOP, this.crown); yield;
    // ---- one drawing of every kind of storey, near and far, and one of what is on it in every age
    const kinds: any[] = []; for (let k = 0; k < 6; k++) { kinds.push({ bf: solid((g) => STOREYS[k](g, true)), bc: solid((g) => STOREYS[k](g, false)) }); yield; Object.assign(kinds[k], { wf: solid((g) => wheel(g, k, true)), wc: solid((g) => wheel(g, k, false)) }); yield; }
    const growth: { S: THREE.BufferGeometry | null; F: THREE.BufferGeometry | null }[][] = []; for (let k = 0; k < 6; k++) { growth.push([0, 1].map(() => { const g = pen(DRESS[k]), of = (b: Buf) => (b.ni ? b.geometry(true) : null); return { S: of(g.S), F: of(g.F) }; })); yield; }
    this.sow = (c: number, k: number): Storey => {
      const g = new THREE.Group(), Q = kinds[k], q: Storey = { c, k, g, fine: mesh(Q.bf, M.solid, { shadow: 'dynamic' }), far: mesh(Q.bc, M.solid), wf: mesh(Q.wf, M.solid, { shadow: 'dynamic' }), wc: mesh(Q.wc, M.solid), dress: [], dir: c % 2 ? 1 : -1, in: 1 }; g.add(q.fine, q.far, q.wf, q.wc);
      for (let e = 0; e < 6; e++) { const o = new THREE.Group(), d = growth[e][c % 2]; if (d.S) o.add(mesh(d.S, M.grow[e], {})); if (d.F) o.add(mesh(d.F, M.leaf[e], {})); o.rotation.y = ((c * 5) % 12) * (TAU / 12); o.visible = false; g.add(o); q.dress.push({ k: e, m: o }); } all.add(g); return q;
    };
    // ---- wheels that stand upright between the pillars
    for (const [R1, n, w] of [[1.95, 20, 0.3], [1.15, 12, 0.3]] as const) { const geo = solid((g) => cog(g, R1, n, w, { spokes: n > 14 ? 6 : 4, seg: n > 14 ? 24 : 14 })), N = COGS, t = new Float32Array(N * 4); for (let i = 0; i < N; i++) t.set([1, 1, 1, 0], i * 4); geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(t, 4)); const m = new THREE.InstancedMesh(geo, M.solid, N); m.frustumCulled = false; R.show(m, { shadow: 'dynamic' }); all.add(m); this.cogs.push({ m, list: [] }); } yield;
    // ---- the head, the house, and the rings
    const C = this.crown; all.add(C); this.part(C, 0.62, V(0, 60, 0), 0, 0); yield* pair((g, f) => P.crown(g, f), V(0, 4, 0), 30, C); yield; yield* pair((g, f) => g.at(0, 0, -15.9, () => P.chalet(g, f)), V(0, 6, -18), 12, C); yield;
    for (const s of [-1, 1]) { const o = new THREE.Group(), m = mesh(solid((g) => P.leaf(g)), M.solid); o.position.set(s * -2.68, 0.1, -15.78); m.scale.x = 1; m.rotation.y = s > 0 ? 0 : Math.PI; o.add(m); C.add(o); this.leaves.push(o); }
    for (const [l, w] of [[1.28, 0.13], [0.86, 0.19]]) { const o = new THREE.Group(); o.position.set(0, 8.55, -15.9 + 0.16 + (l > 1 ? 0.2 : 0.14)); o.add(mesh(solid((g) => P.littleHand(g, l, w)), M.solid)); C.add(o); this.small.push(o); }
    { const f1 = pen((g) => P.dial(g, true)), f0 = pen((g) => P.dial(g, false)), a = f1.S.geometry(false), b = f0.S.geometry(false), hm = solid((g) => P.clockHand(g, 5.0, 0.42)), hh = solid((g) => P.clockHand(g, 3.4, 0.62)); for (let i = 0; i < 4; i++) { const o = new THREE.Group(); o.rotation.y = (i * TAU) / 4; const at = new THREE.Group(); at.position.set(0, -7.7, 20.75); o.add(at); const near = mesh(a, M.solid, { shadow: 'dynamic' }), far = mesh(b, M.solid); at.add(near, far); const w = V(0, -7.7, 20.75).applyAxisAngle(V(0, 1, 0), o.rotation.y); this.pairs.push({ near, far, at: w, r: 7 }); near.userData.up = C; const m = new THREE.Group(), h = new THREE.Group(); m.add(mesh(hm, M.solid)); h.add(mesh(hh, M.solid)); h.position.z = 0; at.add(m, h); C.add(o); this.dials.push({ g: o, h, m }); } } yield;
    this.bell = new THREE.Group(); this.bell.position.y = 22.7; this.bell.add(mesh(solid((g) => P.bell(g, true, 1.5)), M.solid)); C.add(this.bell); this.vane = new THREE.Group(); this.vane.position.y = 35.6; this.vane.add(mesh(solid((g) => P.vane(g)), M.solid)); C.add(this.vane); yield;
    for (const [i, [rad, tilt, pre, spin]] of ([[29, 0.4, 0.05, 0.09], [33, 0.33, -0.036, -0.07], [37, 0.24, 0.026, 0.055]] as const).entries()) { const o = new THREE.Group(), inner = new THREE.Group(); o.add(inner); all.add(o); this.part(o, 0.74 + i * 0.06, V(0, 0, 0), 0, 2.4); yield* pair((g, f) => P.orbit(g, rad, i, f), V(0, 0, 0), rad, inner); this.orbits.push({ g: o, tilt, pre, spin, a: i * 2.2, b: i * 1.7 }); yield; }
    // ---- the floor
    const D = this.disc; all.add(D); { const s = pen((g) => P.stage(g, true)), l = pen((g) => P.railing(g, true)); D.add(mesh(s.S.geometry(false), M.floor), (this.rails = mesh(l.S.geometry(false), M.solid))); this.hand = new THREE.Group(); this.hand.add(mesh(solid(P.hand), M.floor)); this.hand.position.y = 0.032; D.add(this.hand); this.key = new THREE.Group(); this.key.position.set(-4.4, 0, 11.7); this.key.add(mesh(solid(P.key), M.plain)); D.add(this.key); const N = 8; for (let i = 0; i < N; i++) { const o = new THREE.Group(), m = mesh(solid((g) => P.blade(g, i, N)), M.floor); o.rotation.y = (i / N) * TAU; o.add(m); D.add(o); this.blades.push(m); } } yield;
    this.clouds = new Clouds(); all.add(this.clouds.mesh); this.draft = new Updraft(); R.scene.add(this.draft.mesh); yield; this.birds = new Circling(new THREE.Group()); R.scene.add(this.birds.group); yield;
    this.lay(PLAN.slice(0, PLAN.length - 1)); R.scene.add(all); this.birds.group.visible = false; this.built = true;
  }
  private sow!: (c: number, k: number) => Storey;
  private part(o: M3, from: number, p: THREE.Vector3, r: number, spin: number) { this.parts.push({ o, from, p, r, spin }); }
  /** Which ages the storeys are from, lowest first, beginning with storey `first`; the terrace goes on top of the last one, there and then or, unless `now`, by and by. */
  lay(ages: number[], first = 0, now = true) {
    for (const s of this.storeys) this.group.remove(s.g); const was = this.storeys; this.storeys = ages.map((k, i) => { const c = first + i, o = was.find((q) => q.c === c && q.k === k); if (o) { this.group.add(o.g); return o; } return this.sow(c, k); }); this.top = first + ages.length; if (now) { this.reach = this.top; this.scroll = first; }
    const r = rng(77); this.cogs.forEach((q) => { q.list = []; }); for (const s of this.storeys) { const turn = 1 + Math.floor(r() * 3); /* never in front of the gate */ for (let j = 0; j < 3; j++) { const a = ((turn + j * 4) / 12) * TAU, w = 0.34 * (j % 2 ? 1 : -1); this.cogs[0].list.push({ s, a, x: -1.15, y: 2.25, r: 17.0, w, o: r() * TAU }); this.cogs[1].list.push({ s, a, x: 1.62, y: 1.25 + (j % 2) * 1.6, r: 17.0, w: (-w * 20) / 12, o: r() * TAU }); } }
    this.cogs.forEach((q) => { q.m.count = Math.min(q.list.length, COGS); });
  }
  strike() { this.ding = 1; this.tick = 1; }
  private static T = new THREE.Matrix4(); private static A = new THREE.Matrix4(); private static W = V();
  update(dt: number) {
    if (!this.built || !this.group.visible) return; const t = G.time, k = this.here, cam = G.r.camera.position, low = G.r.q.name === 'low'; this.turned += dt * (1 + 7 * this.rush); this.draft.update(dt, this.blow * smooth(0.9, 1, k), Math.max(G.terrain.h(SITE.x, SITE.z), G.iceY ?? -9));
    // what of it has arrived: from below, from above, or out of the air
    for (const p of this.parts) { const q = clamp((k - p.from) / 0.26), e = q >= 1 ? 1 : easeOutBack(q); p.o.visible = q > 0; p.o.userData.off = 1 - e; p.o.userData.q = q; p.o.userData.p = p; }
    const off = (o: M3) => (o.userData.p ? (o.userData.off as number) : 0);
    { const b = this.parts[0].o; b.position.y = SITE.y0 - 34 * off(b); }
    const n = Math.max(1, this.storeys.length); for (const [i, s] of this.storeys.entries()) { const from = 0.16 + (i / n) * 0.42, q = (s.in = clamp((k - from) / 0.1)), e = q >= 1 ? 1 : easeOutBack(q), up = clamp(s.c + 1 - this.scroll), out = clamp(this.reach - s.c), y = Math.max(SITE.y0, this.level(s.c)); /* folded away into the stone below, or not yet out from under the terrace */ s.g.visible = q > 0 && up > 0.01 && out > 0.01; s.g.scale.y = Math.max(0.01, Math.min(up, out)); s.g.position.y = y + (1 - e) * 46; s.g.rotation.y = (1 - e) * 2.6 * s.dir; const d = Math.hypot(cam.y - y - 2, Math.max(0, Tower.W.set(cam.x - SITE.x, 0, cam.z - SITE.z).length() - 14)), near = d < (low ? 11 : 34); s.fine.visible = s.wf.visible = near; s.far.visible = s.wc.visible = !near; const w = this.turned * 0.075 * s.dir + s.c; s.wf.rotation.y = s.wc.rotation.y = w; for (const g of s.dress) g.m.visible = G.eras[g.k].grow.value > 0.002; }
    this.cogs.forEach((q) => { q.list.forEach((l, j) => { if (j >= COGS) return; const s = l.s; if (!s.g.visible) { q.m.setMatrixAt(j, Tower.T.makeScale(0, 0, 0)); return; } const T = Tower.T, A = Tower.A, a = l.a; T.makeRotationY(a); T.setPosition(Math.sin(a) * l.r + Math.cos(a) * l.x, l.y, Math.cos(a) * l.r - Math.sin(a) * l.x); T.multiply(A.makeRotationX(Math.PI / 2)); T.multiply(A.makeRotationY(l.o + this.turned * l.w)); s.g.updateMatrix(); T.premultiply(s.g.matrix); q.m.setMatrixAt(j, T); }); q.m.instanceMatrix.needsUpdate = true; });
    this.deep.forEach((m, i) => { m.rotation.y = this.turned * [0.12, -0.16, 0.1, -0.2][i]; });
    // the pendulum keeps its own time, which is all the time there is
    this.pw += dt * (TAU / 6); this.swing = Math.sin(this.pw) * 0.21; this.pend.rotation.z = this.swing; this.arm.position.y = SITE.y0 + SITE.H - 30 * off(this.arm);
    this.cones.forEach((o, i) => { o.position.y = SITE.y0 - 11.2 + (i ? 1 : -1) * 3.2 * Math.cos(t * 0.021) - 30 * off(o); o.rotation.y = Math.sin(t * 0.3 + i * 2) * 0.25; });
    const C = this.crown; C.position.y = this.level(this.reach) + 60 * off(C);
    this.shown = damp(this.shown, this.minute, 7, dt); this.tick = Math.max(0, this.tick - dt * 2.2); const mm = this.shown + Math.sin(this.tick * 22) * this.tick * 0.22 + Math.max(0, Math.sin(this.pw * 2)) ** 14 * 0.03; for (const d of this.dials) { d.m.rotation.z = -(mm / 60) * TAU; d.h.rotation.z = -((4 + mm / 60) / 12) * TAU; }
    this.ding = Math.max(0, this.ding - dt * 0.28); this.bell.rotation.z = Math.sin(t * 5.2) * 0.42 * this.ding; this.vane.rotation.y = Math.sin(t * 0.17) * 1.4 + Math.sin(t * 0.61) * 0.35;
    const mid = this.level((this.scroll + this.reach - 1) * 0.5) + 2; for (const o of this.orbits) { o.a += dt * o.pre; o.b += dt * o.spin; const f = off(o.g); o.g.position.y = mid; o.g.rotation.set(0, o.a, 0); const q = o.g.children[0]; q.rotation.set(o.tilt * (1 - f), 0, 0); q.scale.setScalar(Math.max(0.001, lerp(1, 0.55, f))); for (const m of q.children) m.rotation.y = o.b * 1 + f * 3; }
    this.leaves.forEach((o, i) => { o.rotation.y = (i ? -1 : 1) * this.door * 2.0 * -1; }); this.told = damp(this.told, this.wrong, 16, dt); this.small.forEach((o, i) => { o.rotation.z = -(i ? (4 + this.told / 60) / 12 : this.told / 60) * TAU; });
    for (const q of this.grown) q.m.visible = G.eras[q.k].grow.value > 0.002; this.fall.update(dt, clamp(1 - 1.25 * G.eras[1].grow.value) * smooth(0.05, 0.3, k), this.out(Math.sin(-0.86) * 23, 0, Math.cos(-0.86) * 23, Tower.W)); this.clouds.set(smooth(0, 0.2, Math.max(k, this.shroud)), this.shroud); this.birds.update(dt, smooth(0.9, 1, k)); this.float = this.bare ? 0 : Math.min(1, this.float + dt / 5); this.bits.visible = k > 0.1 && this.float > 0.01; this.bits.rotation.y = this.turned * 0.02; this.bits.position.y = Math.sin(t * 0.3) * 0.5 - 30 * (1 - Math.min(smooth(0.1, 0.6, k), smooth(0, 1, this.float)));
    this.floor(); this.light();
    for (const p of this.pairs) { const o = p.near.parent as M3; o.updateWorldMatrix(true, false); const w = Tower.W.copy(p.near.userData.up ? V() : p.at).applyMatrix4(o.matrixWorld), d = w.distanceTo(cam) - p.r, near = d < (low ? 14 : 44); p.near.visible = near; p.far.visible = !near; }
  }
  private floor() { const D = this.disc; D.position.y = this.y; D.visible = this.here > 0.55; this.hand.rotation.y = this.handA; this.key.rotation.y = this.keyA; this.rails.position.y = -1.34 * smooth(0, 1, this.sunk); this.rails.visible = this.sunk < 0.999; this.blades.forEach((m) => { const e = smooth(0, 1, this.iris); m.position.set(Math.sin(0.4 + e * 0.5) * e * 2.75, -0.12 - e * 0.12, Math.cos(0.4 + e * 0.5) * e * 2.75); m.rotation.y = e * 0.75; m.visible = e < 0.999; }); }
  /** What has settled on it, at this point in time. */
  private light() { const s = clamp(G.s, 0, 5), i = Math.min(4, Math.floor(s)), f = s - i, a = COAT[i], b = COAT[i + 1], A = col(a[0]), B = col(b[0]), wa = a[1], wb = b[1], w = lerp(wa, wb, f), k = w > 0.001 ? (wb * f) / Math.max(1e-4, wa * (1 - f) + wb * f) : 0; this.coat.value.set(lerp(A.r, B.r, k), lerp(A.g, B.g, k), lerp(A.b, B.b, k), w); this.coatFloor.value.copy(this.coat.value); this.coatFloor.value.w *= 0.22; }
  /** Where the pendulum is in its swing, -1..1. */ get beat() { return Math.sin(this.pw); }
}
