import * as THREE from 'three';
import { emit, G, on } from '../core/g';
import { fill, tx, type Tx } from '../core/i18n';
import { inp } from '../core/input';
import { clamp, damp, lerp } from '../core/math';
import { add, flag, save, setFlag, touch, visiting, writeSave } from '../core/state';
import { SHARD_HEX, shard as shardGeo } from '../actors/machine';
import type { Npc } from '../actors/npc';
import { CAUSES, FINDS, GOALS, SHARDS, THOUGHTS, type GoalText } from '../text/lines';
import * as TALKS from '../text/talks';
import { WHO } from '../text/who';
import { causeCard, findCard, hushCards, shardCard } from '../ui/cards';
import { buttonName, type ICON } from '../ui/icons';
import { CAMP } from '../world/era1';
import { HOLE, houseAt, HOUSE } from '../world/era2';
import { treeStep } from '../world/era4';
import { AT, type XZ } from '../world/layout';
import * as PR from '../world/props';
import { act, after, facing } from './interact';
import { seedNut } from './items';
import { stage } from './stage';
import { party } from '../net/party';
import { once, said, type Script } from './talk';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); type V3 = THREE.Vector3;
export interface Goal { key: string; text: GoalText; pos: V3 | null; who?: string }
const got = (i: number) => save.shards.includes(i), been = (i: number) => save.visited.includes(i), h = (x: number, z: number) => G.terrain.h(x, z), on2 = ([x, z]: XZ, dy = 1) => V(x, h(x, z) + dy, z);
/** What has been done, what comes of it, and what might be done next. */
export class Story {
  goal: Goal = null; private shards: Record<number, THREE.Group> = {}; private seed: THREE.Group; private t = 0; private taking = -1; private glow = 0; private noted = new Set<string>();
  // ------------------------------------------------------------------------------------ records
  /** Merryn, to nobody in particular. Once per game unless `again`. */
  think(k: string, o: { again?: boolean; delay?: number } = {}) { if (visiting()) return; if (!o.again && !once('t.' + k)) return; const go = () => { if (G.ending?.on) { /* not with a film on */ after(1, go); return; } const t = THOUGHTS[k], v = (i: 0 | 1) => fill(t[i], { jump: buttonName('jump', i) }); G.hud?.say([v(0), v(1)] as Tx); }; if (o.delay) after(o.delay, go); else go(); }
  /** In somebody else's valley things happen to them, and one hears about it. */ private hears = false; private get deaf() { return visiting() && !this.hears; }
  told(what: 'shard' | 'cause' | 'effect' | 'find', id: any) { this.hears = true; try { (this[what] as (q: any) => void)(id); } finally { this.hears = false; } }
  find(id: string) { if (this.deaf || !add('finds', id)) return; const f = FINDS[id]; if (f) { findCard(f.icon as keyof typeof ICON, f.title, f.line); emit('found', id); emit('jot'); } }
  cause(id: string) { const c = CAUSES.find((q) => q.id === id); if (this.deaf || !c || !add('causes', id)) return; causeCard(c.card, undefined, c.icon as any); emit('cause', id); emit('jot'); writeSave(); }
  effect(id: string) { const c = CAUSES.find((q) => q.effects.some((e) => e.id === id)); if (this.deaf || !c || !save.causes.includes(c.id) || !add('causes', id)) return; causeCard(c.effects.find((e) => e.id === id).text, tx('Because of something you did', 'Karena sesuatu yang kamu lakukan'), c.icon as any, 8); emit('effect', id); emit('jot'); }
  thimble(n: number) { this.effect('thimble' + n); }
  /** A piece of the crystal, at last. */
  shard(i: number, by: { pos: V3 } = this.hears ? G.both.near(this.shards[i]?.position ?? G.player.pos) : G.player) { if (got(i)) return; if (this.deaf) { party.say('shard', i); return; } save.shards.push(i); touch(); const p = by.pos; G.machine.setShards(save.shards); G.machine.flash?.(); G.r.fx.flash.value = 0.85; G.fx.burst(34, { x: p.x, y: p.y + 1.3, z: p.z, size: 0.05, life: 1.6, kind: 2, hex: SHARD_HEX[i], a: 1, vy: 1.6, g: 1.4 }, 0.5, 2.4); shardCard(SHARDS[i]); emit('shard', i); writeSave(); const n = save.shards.length; if (n === 5) this.think('whole', { delay: 6 }); }
  /** Where the piece of this age is, if it is still to be had. */
  shardAt(e = G.era): V3 | null { if (e === 5 || got(e)) return null; if (e === 3) return flag('buried') ? on2(houseAt(2.15, -0.2)) : on2([HOUSE.x, HOUSE.z]); return this.shards[e]?.position ?? null; }

  // ------------------------------------------------------------------------------------ setting up
  init() {
    const P = () => G.player, people = G.cast.people as Record<string, Npc>;
    for (const i of [0, 1, 2, 4]) { const m = G.eras[i].prop(0, 0, 0, (g: any) => { g.wob = 0; g.at(0, -0.04, 0, () => shardGeo(g, i, 1.75, 0.55)); }, { shadow: 'dynamic' }) as THREE.Group; this.shards[i] = m; } this.placeShards();
    { const L0 = { x: AT.log[0], z: AT.log[1], yaw: PR.face(AT.log, [-60, -6]) }, x = L0.x + Math.sin(L0.yaw) * 0.55, z = L0.z + Math.cos(L0.yaw) * 0.55; this.seed = G.eras[0].prop(x, h(x, z) + 0.24, z, (g: any) => seedNut(g, 1.25), { shadow: 'dynamic' }); }
    for (const n of Object.values(people)) act({ id: 'talk.' + n.id, era: n.era, at: (o) => { n.head(o); o.y -= n.height * 0.38; return o; }, r: n.robot ? 2.9 : 2.5, rank: 0.35, lift: n.height * 0.52, label: () => { const w = WHO[n.id].name; return tx(`Talk to ${w[0]}`, `Bicara dengan ${w[1].replace(/^Sang /, 'sang ')}`)[langI()]; }, when: () => !n.to || n.id === 'pennalo' || n.id === 'wren', run: () => this.talk(n.id) });
    act({ id: 'board', era: null, at: (o) => o.set(0, h(0, 0) + 1.1, 0), r: 2.35, lift: 1.7, label: tx('Sit in the machine', 'Duduk di mesin waktu'), run: () => { P().carry(null); G.travel.board(); if (!save.shards.length) this.think('board', { delay: 1.2 }); } });
    // ---- 1899
    act({ id: 'bury', era: 2, at: (o) => o.copy(on2(HOLE, 0.35)), r: 2.1, rank: 0.5, label: tx('Bury the tin', 'Kubur kalengnya'), when: () => !!flag('tin') && !flag('buried'), run: () => { P().carry('tin'); facing(...HOLE, () => P().act('kneel', 2.6, () => { P().carry(null); setFlag('buried', true); emit('dug', P().pos); this.dust(HOLE); after(1.1, () => this.cause('tin')); this.think('buried', { delay: 3 }); }, 0.62)); } });
    act({ id: 'hole', era: 2, at: (o) => o.copy(on2(HOLE, 0.35)), r: 1.9, label: tx('Look in the hole', 'Lihat lubangnya'), when: () => !flag('tin') && !flag('buried') && !this.noted.has('hole'), run: () => { this.noted.add('hole'); this.think('hole', { again: true }); } });
    act({ id: 'plant', era: 2, at: (o) => o.copy(on2(AT.plot, 0.4)), r: 2.5, rank: 0.5, label: tx('Plant the seed', 'Tanam bijinya'), when: () => flag('seed') === true && !flag('planted'), run: () => { P().carry('seed'); facing(...AT.plot, () => P().act('kneel', 2.6, () => { P().carry(null); setFlag('planted', true); emit('dug', P().pos); this.dust(AT.plot); after(1.1, () => this.cause('seed')); this.think('planted', { delay: 3 }); }, 0.62)); } });
    act({ id: 'plot', era: 2, at: (o) => o.copy(on2(AT.plot, 0.4)), r: 2.3, label: tx('Look at the empty plot', 'Lihat petak kosong'), when: () => !flag('seed') && !flag('planted') && !this.noted.has('plot'), run: () => { this.noted.add('plot'); this.think('plot', { again: true }); } });
    // ---- the far past
    act({ id: 'seed', era: 0, at: (o) => o.copy(this.seed.position), r: 1.7, rank: 0.4, label: tx('Pick it up', 'Ambil'), when: () => !flag('seed') && !flag('planted'), run: () => { facing(this.seed.position.x, this.seed.position.z, () => P().act('kneel', 1.3, () => { setFlag('seed', true); this.find('seed'); this.think('seed', { delay: 1.4 }); this.think('seed2', { delay: 1.5 }); }, 0.6)); } });
    { const [gx, gz] = AT.gramophone, y = PR.face(AT.gramophone, [18, 60]), at = (a: number, b: number): XZ => [gx + Math.cos(y) * a + Math.sin(y) * b, gz - Math.sin(y) * a + Math.cos(y) * b], th = at(1.62, 0.12); act({ id: 'thimble', era: 0, at: (o) => o.copy(on2(th, 0.35)), r: 1.7, rank: 0.4, label: tx('Look in the picnic things', 'Lihat perlengkapan pikniknya'), when: () => flag('thimble') == null, run: () => facing(...th, () => P().act('kneel', 1.3, () => { setFlag('thimble', 'have'); this.find('thimble'); this.think('thimble', { delay: 1.2 }); }, 0.6)) });
      act({ id: 'wax1', era: 0, at: (o) => o.copy(on2([gx, gz], 1)), r: 2.2, label: tx('Wind up the phonograph', 'Putar engkol fonografnya'), run: () => this.listen('wax1', [gx, gz], y, TALKS.wax1) }); }
    // ---- winter
    act({ id: 'ochre', era: 1, at: (o) => o.copy(on2(CAMP.ochre, 0.6)), r: 1.7, label: tx('Put a hand in the red earth', 'Celupkan tangan ke tanah merah'), when: () => !flag('hand') && !flag('ochre'), run: () => facing(...CAMP.ochre, () => P().act('kneel', 1.3, () => { setFlag('ochre', true); emit('daub'); this.think('ochre'); }, 0.55)) });
    act({ id: 'hand', era: 1, at: (o) => { const [x, z] = AT.stone, a = PR.STONE_YAW; return o.set(x + Math.sin(a) * 0.8, h(x, z) + 1.3, z + Math.cos(a) * 0.8); }, r: 2.0, rank: 0.6, label: tx('Put your hand on the Stone', 'Tempelkan tangan di Batu Tegak'), when: () => !!flag('ochre') && !flag('hand'), run: () => facing(...AT.stone, () => P().act('stamp', 1.8, () => { setFlag('hand', true); emit('daub'); after(1, () => this.cause('hand')); this.think('hand', { delay: 2.4 }); }, 0.6)) });
    // ---- the garden and the end
    for (const e of [4, 5]) act({ id: 'hang' + e, era: e, at: (o) => o.set(PR.HIGH.x + 0.2, h(PR.HIGH.x, PR.HIGH.z) + PR.HIGH.top + 0.2, PR.HIGH.z + 0.6), r: 4.6, up: 6, rank: 0.8, label: tx('Hang the lantern on the high rock', 'Pasang lentera di batu tinggi'), when: () => flag('lantern') === 'have', run: () => { P().carry('lantern'); facing(PR.HIGH.x, PR.HIGH.z, () => P().act('reach', 1.7, () => { P().carry(null); setFlag('lantern', e === 4 ? 'placed' : 'shore'); emit('ignite', P().pos); after(0.9, () => { this.cause('lantern'); if (e === 5) after(2.5, () => this.effect('light5')); }); this.think('placed', { delay: 2.2 }); }, 0.7)); } });
    { const [ix, iz] = AT.island, y = PR.face(AT.island, AT.jetty); act({ id: 'wax2', era: 5, at: (o) => o.copy(on2([ix, iz], 1)), r: 2.3, rank: 0.3, label: tx('Wind up the phonograph', 'Putar engkol fonografnya'), run: () => this.listen('wax2', [ix, iz], y, TALKS.wax2) }); const cup: XZ = [ix + Math.cos(y) * 1.55 + Math.sin(y) * 0.4, iz - Math.sin(y) * 1.55 + Math.cos(y) * 0.4]; act({ id: 'cup', era: 5, at: (o) => o.copy(on2(cup, 0.7)), r: 1.6, label: tx('Look at the cup', 'Lihat cangkirnya'), when: () => !this.noted.has('cup'), run: () => { this.noted.add('cup'); if (flag('thimble') === 'given') { this.think('tablecup', { again: true }); after(1.8, () => { this.thimble(5); add('finds', 'thimble5'); }); } else this.think('cuponly', { again: true }); } }); }
    // ---- consequences
    on('flag', (k: string) => { if (['hand', 'beacon', 'melted', 'planted', 'buried', 'lantern', 'tin', 'thimble'].includes(k)) this.refresh(); if (k === 'melted') this.placeShards(); }); on('talk', () => hushCards(true)); on('talkend', () => { if (!G.scene?.on) hushCards(false); if (G.wantEnding) G.ending?.start(G.wantEnding === 'home' ? 'home' : 'end'); }); on('scene', (o: boolean) => hushCards(o && !G.sceneCards));
    on('arrive', (i: number, first: boolean) => { this.t = 0; if (first) this.think('era' + i, { delay: 5.5 }); if (i === 2) this.think('home', { delay: 5 }); if (i === 5 && flag('lantern') === 'placed') this.think('light5', { delay: 13 }); if (i === 5 && flag('lantern') === 'have') this.think('nolight5', { delay: 13 }); }); on('beacon', () => this.beacon()); on('thawed', () => this.placeShards());
    on('unshielded', () => { if (said('t.torch') && G.fire.k > 0) return; this.think(inp.device === 'touch' ? 'torchtouch' : 'torch'); }); on('gust', (w: string) => { if (w === 'warn' && G.player.torch && G.fire.k > 0) this.think('gust'); }); on('carry', (k: string) => { if (k === 'torch') this.think(inp.device === 'touch' ? 'torchtouch' : 'torch', { delay: 1 }); }); on('torchout', () => { this.think('out', { again: (save.f.tOut ?? 0) < 3 }); }); on('hearth', (n: number) => { if (n === 1) this.think('hearth'); if (n >= 5) this.think('hearths'); });
    on('state', (s: string) => { if (s === 'swim' && G.era === 2 && !got(2)) this.think('swimhint', { delay: 1.5 }); if (s === 'boat') this.think('water', { delay: 1 }); if (s === 'zip') this.noted.add('zip'); }); on('ridden', (o: boolean) => { if (o) this.think('ridden', { delay: 4 }); }); on('pick', () => this.think('ferns')); on('refuse', () => { if (!save.shards.length) this.think('board'); });
    on('scuffle', (go: boolean) => { if (!go) return; const f = G.foes.here.find((o: any) => o.st === 'notice'); if (f) this.think('foe_' + f.k.id, { delay: 0.9 }); });
    this.refresh();
  }
  /** A new game, or an old one taken up again. */
  reset() { this.noted.clear(); this.taking = -1; this.goal = null; G.wantEnding = false; G.iceFalling = false; this.refresh(); this.placeShards(); }
  /** Shows or hides everything that depends on what has been done, in all six ages. */
  refresh() { for (const e of G.eras) e.refresh(); if (this.seed) this.seed.userData.off = !!flag('seed') || !!flag('planted'); if (this.shards[4]) this.placeShards(); }
  private placeShards() {
    const put = (i: number, x: number, y: number, z: number) => { const m = this.shards[i]; m.position.set(x, y, z); m.userData.y = y; const s = m.userData; s.s = 1; }; const [px, pz] = AT.pinnacle; put(0, px, h(px, pz) + 25.95, pz); put(1, CAMP.ice[0], flag('melted') ? 1.0 : 1.25, CAMP.ice[1]); put(2, AT.island[0], h(...(AT.island as XZ)) + 1.05, AT.island[1]);
    if (flag('planted')) { const [x, y, z] = treeStep(20); put(4, x, h(...(AT.plot as XZ)) + y + 0.95, z); } else put(4, AT.plot[0], h(...(AT.plot as XZ)) + 22, AT.plot[1]);
  }
  private dust([x, z]: XZ) { G.fx.burst(16, { x, y: h(x, z) + 0.25, z, size: 0.22, grow: 0.5, life: 0.9, a: 0.4, hex: '#b89a78', vy: 0.7 }, 0.4, 0.9); }
  // ------------------------------------------------------------------------------------ talking
  talk(id: string) { const n = G.cast.people[id] as Npc; n.to && (n.stop = 60); (G.player.hand.kind === 'fern' || G.player.hand.kind === 'stick') && G.player.carry(null); const f = (TALKS as any)[id] as () => Script; G.talk.start(n, f(), { done: () => { n.stop = 0.6; } }); save.said.includes('met.' + id) || (save.said.push('met.' + id), touch()); }
  private listen(k: string, [x, z]: XZ, yaw: number, script: () => Script) { const y = h(x, z), p = G.player, tall = innerWidth / innerHeight < 0.8, a = yaw + 0.55, d = tall ? 4.6 : 3.6; facing(x, z, () => p.act('reach', 1, () => { emit('phono', true, V(x, y + 1, z)); G.cam.to({ pos: V(x + Math.sin(a) * d, y + 1.75, z + Math.cos(a) * d), look: V(x, y + 0.95, z), fov: 38 }, 1.2); G.talk.start(null, script(), { frame: false, done: () => { G.cam.to(null, 1.2); emit('phono', false); setFlag(k, true); add('finds', k); if (k === 'wax2') { this.think('wax2', { delay: 1 }); G.r.fx.flash.value = 0.1; } } }); }, 0.6)); }
  readLetter() { const p = G.player, sat = p.state === 'sit'; if (flag('letter') !== 'have' && flag('letterRead') == null) return; if (!sat && p.state === 'ground') p.act('read', 600); G.talk.start(null, TALKS.letter(), { frame: false, done: () => { if (p.state === 'act') p.set('ground'); setFlag('letter', 'read'); if (flag('letterRead') == null) { setFlag('letterRead', G.era); emit('letter', G.era); } } }); }
  // ------------------------------------------------------------------------------------ the beacon, seen from both ends
  private beacon() {
    const [x, z] = CAMP.wood, y = h(x, z), tall = innerWidth / innerHeight < 0.8, k = tall ? 1.35 : 1, [cx, cz] = CAMP.fire, cy = h(cx, cz); G.fire.k = 1; G.scene.play([
      { t: 3.4, blend: 0.9, shot: { pos: V(x + 5.6 * k, y + 2.0, z + 7.4 * k), look: V(x - 0.4, y + 2.1, z), fov: 44 }, tick: (q) => { if (q > 0.12 && q < 0.9 && G.fx.rand() < 0.5) G.fx.add({ x: x + (G.fx.rand() - 0.5) * 1.3, y: y + 0.9 + G.fx.rand(), z: z + (G.fx.rand() - 0.5) * 1.3, vy: 2.6 + G.fx.rand() * 2, size: 0.9, grow: -0.3, life: 0.8, kind: 1, hex: '#fff', a: 0.95 }); } },
      { t: 5.4, blend: 0, run: () => G.cast.wrenRunsHome(), shot: { pos: V(cx - 3.6 * k, cy + 2.0, cz + 4.6 * k), look: V(cx + 5.4, cy + 0.8, cz - 1.4), fov: 42 } },
    ], () => { G.player.carry(G.player.hand.kind === 'torch' && !flag('melted') ? 'torch' : null); if (!flag('melted')) G.fire.k = 1; this.cause('beacon'); after(6, () => this.effect('home')); this.think('beacon', { delay: 1.2 }); }, 1.1);
  }
  // ------------------------------------------------------------------------------------ what next
  private pick(): [string, V3 | null, string?] {
    const n = save.shards.length, machine = V(0, h(0, 0) + 0.6, 0), ps = G.cast.people, who = (id: string): [V3, string] => [(ps[id] as Npc).pos.clone(), id], leave = (): [string, V3] => [n >= 5 && !been(5) ? 'shore' : flag('wax2') ? 'gohome' : 'leave', machine];
    if (flag('ended')) return G.climb?.goal() ?? ['free', null];
    switch (G.era) {
      case 0: return !got(0) ? ['nest', on2(AT.pinnacle as XZ, 1)] : !flag('seed') && !flag('planted') ? ['seed', this.seed.position.clone()] : leave();
      case 1: { const torch = G.player.hand.kind === 'torch' && G.fire.k > 0; if (!said('haz.hello') && !(got(1) && flag('beacon'))) return ['hazel', ...who('hazel')]; if (!got(1)) return flag('melted') ? ['ice', this.shards[1].position] : torch ? ['ice', on2(CAMP.ice, 0.6)] : ['torch', this.fireNear()]; if (!flag('beacon')) return torch ? ['beacon', on2(CAMP.wood)] : ['torch', this.fireNear()]; return leave(); }
      case 2: if (!got(2)) return ['island', this.shards[2].position]; if (flag('wax2')) return ['tea', ...who('penhallow')]; if (flag('seed') && !flag('planted')) return ['plant', on2(AT.plot as XZ)]; if (flag('tin') && !flag('buried')) return ['bury', on2(HOLE)]; if (!flag('tin')) return ['tin', ...who('penhallow')]; return leave();
      case 3: return !flag('buried') ? ['needtin', machine] : !got(3) ? ['seven', ...who('seven')] : leave();
      case 4: return !got(4) ? (flag('planted') ? ['climb', (() => { const [x, y, z] = treeStep(G.player.pos.y > h(...(AT.plot as XZ)) + 1.5 ? 20 : 0); return V(x, h(...(AT.plot as XZ)) + y, z); })()] : ['needtree', machine]) : leave();
      default: return flag('wax2') ? ['gohome', machine] : ['phono', on2(AT.island as XZ)];
    }
  }
  /** The nearest fire that is burning. */
  private fireNear() { const p = G.player.pos, l: XZ[] = [CAMP.fire, ...((flag('hearths') ?? []) as number[]).map((i) => HE[i])]; l.sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z)); return on2(l[0]); }
  update(dt: number) {
    this.t += dt; const P = G.player, F = G.fx, e = G.era, fl = G.r.fx.flash; fl.value = damp(fl.value, 0, 3.2, dt); if (fl.value < 0.002) fl.value = 0; if (Math.floor(this.t * 4) !== Math.floor((this.t - dt) * 4) || !this.goal) { const [key, pos, w] = this.pick(); this.goal = { key, text: GOALS[key], pos, who: w }; this.near(); }
    if (this.seed) this.seed.visible = !this.seed.userData.off && G.s < 0.6; this.glow += dt;
    for (const i of [0, 1, 2, 4]) {
      const m = this.shards[i], show = !got(i) && Math.abs(G.s - i) < 0.56 && !(i === 1 && !flag('melted')); m.visible = show; if (!show || e !== i) continue; m.rotation.y += dt * 1.1; m.position.y = m.userData.y + Math.sin(this.t * 1.7) * 0.09; const q = m.position, d = q.distanceTo(P.pos.clone().setY(P.pos.y + 0.9)); if (F.rand() < dt * 9 && d < 90) F.add({ x: q.x + (F.rand() - 0.5) * 0.7, y: q.y + (F.rand() - 0.4) * 0.8, z: q.z + (F.rand() - 0.5) * 0.7, vy: 0.35, size: 0.035, life: 1.1, kind: 2, hex: SHARD_HEX[i], a: 1 }); if (F.rand() < dt * 8 && d < 120) F.add({ x: q.x, y: q.y + 0.1, z: q.z, size: lerp(0.8, 1.6, clamp(d / 60)), life: 0.5, kind: 2, hex: '#6fd6ea', a: 0.22 });
      if (d < 1.75 && this.taking < 0 && G.mode === 'play' && !G.talk.active && !G.iceFalling && !P.goal && P.state !== 'mantle') { this.taking = i; if (P.state === 'ground') { P.yaw = Math.atan2(q.x - P.pos.x, q.z - P.pos.z); P.act('reach', 1.05, () => { this.shard(i); this.taking = -1; }, 0.5); } else { this.shard(i); this.taking = -1; } if (i === 0) this.think('eggs', { delay: 6 }); }
    } if (this.taking >= 0 && P.state !== 'act') this.taking = -1;
  }
  /** Things that are noticed by walking up to them. */
  private near() {
    if (G.mode !== 'play' || G.talk.active || visiting() || stage.on) return; const p = G.player.pos, e = G.era, within = (at: XZ, r: number) => Math.hypot(p.x - at[0], p.z - at[1]) < r, plot = AT.plot as XZ, stone = AT.stone as XZ;
    if (e === 2) { if (flag('beacon') && within([22, -23], 6.5)) this.effect('ash'); if (flag('hand') && within(stone, 6)) this.effect('hand2'); } else if (e === 0) { if (!got(0)) { if (within(AT.pinnacle as XZ, 34)) this.think('nest'); if (within([52.4, -38.2], 9)) this.think('steam'); } } else if (e === 1) { if (!flag('melted') && within(CAMP.ice, 13)) this.think('ice'); }
    else if (e === 3) { if (flag('buried') && within(houseAt(0, 9), 13)) this.effect('museum'); if (!flag('buried') && within(houseAt(0, 9), 12)) this.think('museum'); if (flag('planted') && within(plot, 12)) this.effect('tree3'); }
    else if (e === 4) { if (flag('planted') && within(plot, 15)) { this.effect('tree4'); if (!got(4)) this.think('climb', { delay: 5 }); } if (!flag('planted') && within(plot, 13)) this.think('nospot'); } else if (e === 5) { if (flag('planted') && within(plot, 17)) this.effect('tree5'); if (flag('hand') && within(stone, 6)) { this.effect('hand5'); } else if (within(stone, 6)) this.think('mystone'); if (flag('lantern') === 'placed' && this.t > 9) this.effect('light5'); }
   
  }
}
import { HEARTHS as HE } from '../world/era1';
import { settings } from '../core/settings'; const langI = () => (settings.lang === 'id' ? 1 : 0);
