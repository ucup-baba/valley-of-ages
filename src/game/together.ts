import { emit, G, on } from '../core/g';
import { clamp } from '../core/math';
import { lodge, save, setFlag, touch, visiting, type Save } from '../core/state';
import { party } from '../net/party';
import { PARTY } from '../text/party';
import { U } from '../render/uniforms';
import { pushOut, type Col } from '../world/colliders';
import { FINDS } from '../text/lines';
import { Echo } from './echo';
import { Friend, IS } from './friend';
import { page, Tape } from '../net/tape';
import { Aboard } from './aboard';
import { OtherRod } from './otherrod';
import { act, type Act } from './interact';
import { tx } from '../core/i18n';
import type { Npc } from '../actors/npc';
import type { Standing } from './roped';

interface Opts { /** The visit is over, and whether that was one's own idea. */ home: (mine: boolean) => void; /** Puts everything where the save says. */ restore: () => void; view: () => void }
interface Place { x: number; z: number }
/** What one is told at the door: everything that has happened, the machinery, and how far up the clock the host is. */
interface World { save: Save; works: number[]; up: Standing | null }
/** What a visitor leaves to the host: whatever the story hangs on. */
const HOSTS = /^(talk\.|bury|hole|plant|plot|seed|thimble|wax|ochre|hand$|hang|hearth|beacon|melt|cup|sphinx|keepsake|calf)/;
/** What somebody has learnt to do with their hands, and what they have seen or caught, stays with them. */
const LESSONS = ['brolly', 'riding', 'fish', 'sea'];
const LISTS = ['seen', 'said', 'visited', 'causes', 'finds', 'shards'] as const;
/** Everybody in an age who is in one place at a time, and the machinery: room for so many of each. */
const MOVERS = 24, WORKS = 6, HERD = 2 + MOVERS * 3 + WORKS, herd = page(5, HERD);

/** Two people in one valley. The host's is the one that counts; the visitor's is a copy that is kept in step with it. */
export class Together {
  friend: Friend | null = null; /** What the friend is up on, and whether there is room behind. */ steed = new Aboard(); private rod = new OtherRod(); /** What happens now is the friend's doing, and need not be told to the friend. */ mute = false; /** Both of them are in the same valley. */ live = false; private open = false; private asked = false; private sent = false; private world: ((d: World | null) => void) | null = null; private acc = 0; private slow = 0; private walk = 0; private n: Record<string, number> = {}; private notes = new Map<string, string>(); private beasts = new Tape(HERD, { turns: Array.from({ length: MOVERS }, (_, i) => 4 + i * 3), hard: HERD });
  constructor(private o: Opts) {
    on('party', (s: string, was: boolean, mine = false) => { if (s === 'open' && !was) this.open = this.asked = this.sent = false; if (s === 'lost') this.over(mine); }); const hear = party.hear.bind(party), host = (f: (d: any) => void) => (d: any) => { if (party.host) f(d); }, guest = (f: (d: any) => void) => (d: any) => { if (party.guest && visiting()) f(d); };
    new Echo(() => (this.live ? this.friend : null));
    // ---- coming in
    hear('knock', host(() => { this.asked = true; })); hear('world', (d) => { const f = this.world; this.world = null; f?.(d); }); hear('in', host(() => { this.begin(); G.hud.say(PARTY.invited); }));
    party.catch(2, (v) => { if (this.live) this.friend!.hears(v); }); party.catch(6, (v) => { if (this.live) this.steed.hears(v); }); party.catch(7, (v) => { if (this.live) this.rod.hears(v); }); party.catch(5, (v) => { if (this.live && party.guest && new Float32Array(v.buffer, 4)[1] === G.era) this.beasts.put(v); });
    // ---- what the host's story does, the visitor's does after it
    on('flag', (k: string, v: any) => { if (this.sent && party.host) { party.say('flag', [k, v]); this.notes.set(k, JSON.stringify(v)); } }); hear('flag', guest(([k, v]) => { if (k === 'melted' && G.era === 1 && !save.f.melted) G.fire.crumble(); setFlag(k, v, true); }));
    for (const k of ['shard', 'cause', 'effect', 'found']) on(k, (id: any) => { if (this.sent && party.host && (k !== 'found' || FINDS[id])) party.say('tell', [k === 'found' ? 'find' : k, id]); }); hear('tell', guest(([k, id]) => G.story.told(k, id)));
    hear('more', guest((d) => { for (const k of LISTS) for (const v of d[k] ?? []) if (!(save[k] as any[]).includes(v)) (save[k] as any[]).push(v); if (d.shards) { G.machine.setShards(save.shards); G.hud.crystal(); } for (const k in d.f ?? {}) save.f[k] = d.f[k]; }));
    /* a fish that stays goes into the one trough there is */ on('kept', (id: string) => { if (this.live && !this.mute) party.say('keep', [id, save.f.kept[id]]); }); hear('keep', ([id, s]: [string, number]) => { if (!this.live) return; (save.f.kept ??= {})[id] = s; touch(); this.mute = true; emit('kept', id); this.mute = false; });
    /* the visitor has walked up to a crystal; it is the host's */ hear('shard', host((i) => { if (G.era === i) G.story.shard(i, this.friend); }));
    on('talk', (id: string | null) => { if (this.sent && party.host) party.say('talk', id); }); on('talkend', () => { if (this.sent && party.host) party.say('talk', null); }); hear('talk', guest((id) => { for (const n of Object.values(G.cast.people) as Npc[]) n.taken = n.id === id; }));
    on('arrive', (i: number) => { this.beasts.clear(); this.steed.clear(); this.rod.clear(); if (this.live && G.travel.open) party.say('arrive', i); }); on('depart', () => { if (this.live && G.travel.open) party.say('depart'); }); hear('depart', () => { if (this.live) G.travel.take(); }); hear('arrive', (i) => { if (this.live) G.travel.got(i); }); on('ending', (b: boolean) => { if (b && this.live) { this.beasts.clear(); G.cast.loose(); } }); on('refuse', () => { if (this.waits) G.hud.say(PARTY.wait, { now: true }); });
    for (const n of Object.values(G.cast.people) as Npc[]) act({ id: 'greet.' + n.id, era: n.era, at: (o) => { n.head(o); o.y -= n.height * 0.38; return o; }, r: n.robot ? 3.2 : 2.9, rank: 0.2, lift: n.height * 0.52, label: tx('Wave', 'Lambaikan tangan'), when: () => visiting() && n.hi > 7, run: () => { const p = G.player; p.yaw = Math.atan2(n.pos.x - p.pos.x, n.pos.z - p.pos.z); p.act('wave', 1.3, () => n.wavedAt(), 0.3); n.hi = 6.5; } });
  }
  /** The other one, if there is one, and they are somewhere. */
  get other(): Friend | null { return this.live && this.friend!.here ? this.friend : null; }
  /** The friend sits at the lever: how it stands, and what the machine makes of it. */
  get pilot() { const o = this.other; return o && o.is & IS.lever ? o.when : null; }
  /** The friend is in the middle of something and cannot be taken anywhere. */
  get waits() { const o = this.live ? this.friend : null; /* also when they are in a picture, and nowhere to be seen */ return !!o && !!(o.is & IS.busy); }
  /** The colour of the other one's hair, which is what one looks for in a crowd. */
  get hue() { return party.host ? '#6fc3ea' : '#f0934a'; }
  /** Whoever is nearer to a place. */
  near(p: Place) { const o = this.other, a = G.player; return o && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < Math.hypot(a.pos.x - p.x, a.pos.z - p.z) ? o : a; }
  /** The friend stands on this, or in it. */
  on(c: Col) { const o = this.other; return !!o && (o.state === 'ground' || o.state === 'act' || o.state === 'sit') && Math.abs(o.pos.x - c.x) < (c.hx ?? c.r ?? 0) + 0.1 && Math.abs(o.pos.z - c.z) < (c.hz ?? c.r ?? 0) + 0.1 && Math.abs(o.pos.y - c.y1) < 0.9; }
  /** Whether this may be done here, or is the host's business, or somebody is doing it already. */
  may(a: Act, x: number, z: number) { if (!this.live) return true; if (visiting() && HOSTS.test(a.id)) return false; const o = this.other; if (!o) return true; if (o.state === 'sit' && a.era !== null && Math.hypot(o.pos.x - x, o.pos.z - z) < 0.85) return false; return a.id !== 'board' || !(o.is & (IS.lever | IS.going)); }

  // ------------------------------------------------------------------------------------ at the door
  private begin() { this.friend ??= new Friend(); this.friend.swap(party.guest); this.friend.hide(); this.live = true; this.acc = this.slow = this.walk = 0; this.beasts.clear(); this.steed.clear(); this.rod.clear(); G.r.water.company(true); }
  /** The visitor steps through the door. */
  async enter() {
    const d = await new Promise<World | null>((r) => { this.world = r; party.say('knock'); }); if (!d) { /* gone, between the door and the mat */ this.o.home(false); return; } const own = LESSONS.map((k) => save.f[k]); lodge(d.save); LESSONS.forEach((k, i) => { save.f[k] = own[i]; }); this.o.restore(); this.works(d.works); this.o.view(); const [x, z] = this.beside(save); G.player.place(x, z, Math.atan2(save.x - x, save.z - z)); G.cam.yaw = G.player.yaw + Math.PI; G.cam.snap();
    this.begin(); party.inside = true; G.mode = 'play'; if (d.up) G.climb.join(d.up); emit('resume'); party.say('in'); G.hud.remind(14);
  }
  /** A level, dry, empty place a step or two away from somebody. */
  beside(p: Place): [number, number] {
    const T = G.terrain, N = G.player.pos.clone(); for (const r of [1.5, 2.1, 2.9]) for (let i = 0; i < 10; i++) { const a = i * 2.4 + 0.6, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, y = T.h(x, z), q = { x, z }; if (Math.hypot(x, z) < 2.2 || Math.hypot(x, z) > 108 || (G.iceY == null && y < U.uWater.value + 0.1) || Math.abs(y - T.h(p.x, p.z)) > 0.9 || T.normal(x, z, N).y < 0.86) continue; pushOut(q, 0.42, y + 0.1, y + 1.7, 0.4); if (Math.hypot(q.x - x, q.z - z) < 0.02) return [x, z]; } return [p.x, p.z];
  }
  private over(mine: boolean) { const was = this.live, w = this.world; this.live = this.sent = this.asked = false; this.world = null; w?.(null); this.steed.left(party.guest && party.inside); this.steed.clear(); this.rod.clear(); if (this.friend) { this.friend.perch = null; this.friend.dread = 0; this.friend.swap(false); this.friend.hide(); } if (was) { G.r.water.company(false); G.cast.loose(); G.travel.alone(); for (const n of Object.values(G.cast.people) as Npc[]) n.taken = false; } if (party.guest && party.inside) this.o.home(mine); else if (was) G.hud.say(PARTY.gone); }

  // ------------------------------------------------------------------------------------ every frame
  /** Before anything moves: what has been said since the last time. */
  update(dt: number) {
    if (!party.on) return; if (party.host) {
      const now = (G.mode === 'play' || G.mode === 'machine' || (this.open && G.mode !== 'title')) && !G.travel.moving && !G.climb.rope.shut; /* there has to be a valley behind the door, and it has to stand still */ if (now !== this.open) party.say('door', { open: (this.open = now) });
      if (this.asked && now && !G.travel.moving) { this.asked = false; this.friend ??= new Friend(); this.friend.swap(false); for (const k of LISTS) this.n[k] = save[k].length; this.notes.clear(); for (const k in save.f) this.notes.set(k, JSON.stringify(save.f[k])); party.say('world', { save, works: this.works(), up: G.climb.rope.standing }); this.sent = true; }
      if (this.sent && (this.slow -= dt) < 0) { this.slow = 0.6; this.tidings(); }
    }
    /* both hands on one lever: it is the host's machine */ if (party.guest && this.live && G.travel.open && !G.travel.moving && this.pilot) G.travel.leave();
  }
  /** Before whoever is playing here is moved: whatever the friend rides, which may be what one is sitting on. */
  ahead(dt: number) { if (this.live) this.steed.update(dt, this.friend!); }
  /** After everybody has moved: where that leaves us, and where it leaves the other one. */
  after(dt: number) {
    if (!this.live) return; const f = this.friend!; f.update(dt); this.rod.update(dt, f); if ((this.acc -= dt) < 0) { this.acc = Math.max(this.acc + 0.04, 0); party.send(Friend.tell(this.mood())); for (const s of [this.steed.tell(), this.rod.tell()]) if (s) party.send(s); }
    const o = this.other, p = G.player; if (o && p.grounded && !o.airborne && !p.frozen && p.state === 'ground' && Math.abs(o.pos.y - p.pos.y) < 1.2) { /* nobody stands inside anybody */ const dx = p.pos.x - o.pos.x, dz = p.pos.z - o.pos.z, d = Math.hypot(dx, dz), m = 0.46; if (d < m) { const a = d > 0.02 ? Math.atan2(dx, dz) : p.yaw + (party.host ? 1.5 : -1.5), k = (m - d) * Math.min(1, dt * 7); p.pos.x += Math.sin(a) * k; p.pos.z += Math.cos(a) * k; } }
    if (G.ending.on) return; /* everybody is where the picture wants them */ if (party.host) { if ((this.walk -= dt) < 0) { this.walk = 0.1; this.drove(); } } else this.follow();
  }
  /** What one is up to, in bits. */
  private mood() { const T = G.travel; let b = 0; if (T.open) b |= IS.lever; if (T.moving) b |= IS.going; if (G.brolly.out) b |= IS.tea; if (G.foes.mine) b |= IS.fair; if (G.brolly.shaken) b |= IS.reel; if (G.talk.active || G.scene.on || G.ending.on || G.giants.filming || G.mode === 'cutscene') b |= IS.busy; return b; }
  /** The host's books, for whatever has been written in them lately. */
  private tidings() {
    const d: any = {}; let any = false; for (const k of LISTS) if (save[k].length > this.n[k]) { d[k] = (save[k] as any[]).slice(this.n[k]); this.n[k] = save[k].length; any = true; }
    for (const k in save.f) { if (LESSONS.includes(k)) continue; const s = JSON.stringify(save.f[k]); if (s !== this.notes.get(k)) { this.notes.set(k, s); (d.f ??= {})[k] = save.f[k]; any = true; } } if (any) party.say('more', d);
  }
  // ------------------------------------------------------------------------------------ animals, people and machinery
  /** How far every lift and the balloon are up; with numbers, puts them there. */
  private works(set?: number[]): number[] { const b = G.eras[2].balloon, l = G.eras[3].lift; if (set) { b.up = set[0]; b.want = !!set[1]; l.k = set[2]; l.want = set[3]; G.fire.phase = set[4]; } return [b.up, +b.want, l.k, l.want, G.fire.phase]; }
  private drove() {
    if (G.travel.moving) return; const f = herd.f, l = G.cast.movers(G.era); f.fill(0); f[1] = G.era; l.slice(0, MOVERS).forEach((b: any, i: number) => { f[2 + i * 3] = b.pos.x; f[3 + i * 3] = b.pos.z; f[4 + i * 3] = b.yaw; }); this.works().forEach((v, i) => { f[2 + MOVERS * 3 + i] = v; }); party.send(herd.stamp());
  }
  private follow() {
    if (G.travel.moving) return; const f = this.beasts.read(0.16), busy = G.cast.busy; if (!f || f[1] !== G.era) return;
    G.cast.movers(G.era).slice(0, MOVERS).forEach((b: any, i: number) => { if (busy.has(b)) { /* being ridden, by one or the other */ b.led = null; return; } const L = (b.led ??= { x: 0, z: 0, yaw: 0 }); L.x = f[2 + i * 3]; L.z = f[3 + i * 3]; L.yaw = f[4 + i * 3]; });
    const k = 2 + MOVERS * 3, b = G.eras[2].balloon, l = G.eras[3].lift, near = (a: number, c: number) => a + clamp(c - a, -0.02, 0.02); if (G.era === 2) b.up = near(b.up, f[k]); if (G.era === 3) l.k = near(l.k, f[k + 2]); if (G.era === 1) { /* one wind for both */ const d = f[k + 4] - G.fire.phase; if (Math.abs(d) > 0.12 && Math.abs(d) < 6.5) G.fire.phase = Math.abs(d) > 0.8 ? f[k + 4] : G.fire.phase + d * 0.05; }
  }
}
