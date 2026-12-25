import { emit, G, on, who } from '../core/g';
import { clamp } from '../core/math';
import { rng } from '../core/rng';
import { settings } from '../core/settings';
import { visiting } from '../core/state';
import { party } from '../net/party';
import { page } from '../net/tape';
import type { Giant, GiantState, Giants, V3 } from './giants';
import { stage } from './stage';

/** Somebody a giant can have in mind. */
export interface Prey { pos: V3; vel: V3 }
const STATES: GiantState[] = ['sleep', 'wake', 'stalk', 'act', 'stun', 'shift', 'last', 'fall', 'friend', 'wait'], UP = new Set<GiantState>(['stalk', 'act', 'stun', 'shift']), sheet = page(4, 18);
/** Whose giant it is: an age's, or the one on the roof of the clock. */ const home = (e: number) => e + (stage.on ? 10 : 0);
const r3 = (n: number) => Math.round(n * 1000) / 1000;

/**
 * What two people and one giant have to agree about. Both devices play the same scripts from the same dice; which one, and
 * what a blow is worth, is settled in the host's valley. Whether anybody was standing in the wrong place is settled where
 * they were standing.
 */
export class Accord {
  /** The host's idea of manners: 0 as it comes, 1 gentle, 2 no arguments at all. */ private manners = 0; private acc = 0; private odd = 0; private last = 0; private in = false; private was = false; /** The other one has said yes to the last word. */ nudged = false;
  constructor(private T: Giants) {
    party.catch(4, (v) => this.follow(new Float32Array(v.buffer, 4))); party.hear('giant', ([what, era, ...a]) => { const g = this.T.here; if (g && era === home(G.era) && !G.travel.moving && G.both?.friend) this.hear(g, what, a); });
    on('giant', (_: unknown, what: string) => { if (what === 'begin') this.in = true; else if (what === 'bored' || what === 'friend' || what === 'over') this.in = false; }); on('party', () => { this.last = this.odd = 0; });
  }
  /** There are two of them in this valley. */
  get on() { return !!G.both?.other; }
  /** …and this is somebody else's. */
  get led() { return visiting(); }
  get mild() { return this.led ? this.manners : settings.foes === 'off' ? 2 : settings.foes === 'gentle' ? 1 : 0; }
  /** Told what the manners are, before there is anybody to be polite to. */ mind(m: number) { this.manners = m; }
  /** From the host to the visitor. */
  tell(g: Giant, what: string, ...a: unknown[]) { if (party.host && this.on) party.say('giant', [what, home(g.era), ...a]); }
  /** From the visitor to the host. */
  ask(g: Giant, what: string, ...a: unknown[]) { if (this.led) party.say('giant', [what, home(g.era), ...a]); }
  /** From whoever is in the picture to whoever is not. */
  scene(g: Giant, what: string, ...a: unknown[]) { if (this.on) party.say('giant', [what, home(g.era), ...a]); }

  // ---- who is in it
  private gap(p: Prey, g: Giant) { return Math.hypot(p.pos.x - g.home.x, p.pos.z - g.home.z); }
  /** Whoever plays here is close enough for it to be any of their business. */
  near(g: Giant) { return !this.on || (this.was = this.gap(G.player, g) < g.home.r + (this.was ? 13 : 9)); }
  /** …and has nothing else on, so that the camera may go and look at something else. */
  watching(g: Giant) { return !this.on || (this.near(g) && G.mode === 'play' && !G.brolly.out && !G.mounts?.on && !G.ride?.on && !G.flight?.on && !G.travel.open && !G.talk.active && !G.angler?.on); }
  /** On their feet, within the ring, and willing. */
  fit(p: Prey, g: Giant) { return (p === G.player ? G.foes.mine : G.foes.theirs) && this.gap(p, g) < g.home.r + 6; }
  /** The one it has in mind can be set upon now. */
  ready(g: Giant) { return !this.on ? G.foes.fair && !G.brolly.shaken : this.fit(g.prey, g) && !(g.prey === G.player ? G.brolly.shaken : G.both.other.shaken); }
  /** Whom to mind next: rather the nearer one, but not always. */
  weigh(g: Giant, dice: number): Prey { const o = G.both?.other, P = G.player; if (!o) return P; const a = this.fit(P, g), b = this.fit(o, g); if (a !== b) return a ? P : o; const near = who(g.pos) as Prey; return dice < 0.64 ? near : near === P ? o : P; }
  /** The side of it on which people are standing. */
  bearing(g: Giant) { let x = 0, z = 0; for (const p of [G.player, G.both?.other]) if (p && this.gap(p, g) < g.home.r + 9) { const dx = p.pos.x - g.pos.x, dz = p.pos.z - g.pos.z, l = Math.hypot(dx, dz) || 1; x += dx / l; z += dz / l; } return Math.hypot(x, z) < 0.2 ? g.yaw : r3(Math.atan2(x, z)); }
  /** How much more there is to it when two people argue. */
  get weight() { const o = G.both?.other, g = this.T.here; return o && g && this.gap(o, g) < 46 && this.gap(G.player, g) < 46 ? 1.9 : 1; }

  // ---- what is said
  private hear(g: Giant, what: string, a: any[]) {
    const T = this.T, film = T.finale.on; switch (what) {
      // ---- to whoever is not in the picture, and to whoever is
      case 'take': this.nudged = true; return; case 'cut': if (!film) g.set('last', g.awe()); return; case 'land': if (film) return; if (!this.led) T.settle(g); g.hp = 0; g.boom(); emit('giant', g, 'boom', g.pos); g.set('last', g.fall()); return;
      case 'friend': if (film) return; T.film = null; g.set('friend'); g.settle(); emit('giant', g, 'friend', g.pos, a[0] && this.near(g)); return;
      case 'met': if (film) return; if (!this.led) T.settle(g); g.yaw = a[0]; g.set('friend'); g.settle(); /* up on the roof there is something to be had for it */ if (stage.on) emit('giant', g, 'friend', g.pos, false); return;
    }
    if (!this.led) switch (what) { // ---- to the host
      case 'wake': if ((g.st === 'sleep' || g.st === 'friend') && !T.film) g.wake(); return; case 'go': g.cue = true; return; case 'hit': g.parts[a[0]]?.struck(a[1]); return;
      case 'tire': g.tire(a[0]); return; case 'parry': g.parried(); return; case 'ouch': g.taken++; return;
    } else switch (what) { // ---- to the visitor
      case 'wake': g.max = g.hp = a[0]; this.manners = a[1]; g.rouse(); return; case 'begin': g.cue = true; if (g.st !== 'wake') g.join(); return; case 'act': g.prey = a[2] ? G.player : G.both.friend; g.told(a[0], rng(a[1]), a[3]); return; case 'flinch': g.recoil(); return;
      case 'over': g.over(); return; case 'shift': g.turnOver(); return; case 'last': [g.clock, g.blows, g.taken] = a[1]; g.finished(a[0]); return; case 'pause': if (g.fighting) g.pause(); return; case 'resume': if (g.st === 'wait') g.resume(); return;
      case 'bored': if (this.near(g)) emit('giant', g, 'bored', g.pos); T.clear(); g.reset(); return; case 'reset': T.clear(); g.reset(); return;
    }
  }
  /** How it stands, a few times a second. */
  private speak(g: Giant) { sheet.f.set([0, home(g.era), STATES.indexOf(g.st), g.pos.x, g.pos.z, g.yaw, g.vx, g.vz, g.hp, g.max, g.stag, g.phase, g.prey === G.player ? 0 : 1, this.mild, g.clock, g.blows, g.taken, 0]); party.send(sheet.stamp()); }
  private follow(f: Float32Array) {
    const g = this.T.here, o = G.both?.friend; if (!g || !o || !this.led || f[1] !== home(G.era) || G.travel.moving || (f[0] <= this.last && this.last - f[0] < 2000)) return; const gap = clamp(f[0] - this.last, 0, 0.6), st = STATES[f[2]], up = UP.has(st); this.last = f[0]; this.manners = f[13];
    g.goal = { x: f[3], z: f[4], yaw: f[5], vx: f[6], vz: f[7], at: performance.now() }; if (up || st === 'wait') { g.hp = f[8]; g.max = f[9]; if (g.st !== 'stun') g.stag = f[10]; g.clock = f[14]; g.blows = f[15]; g.taken = f[16]; if (g.st !== 'act') g.prey = f[12] ? G.player : o; if (g.fighting && g.st !== 'shift' && st !== 'shift') g.phase = f[11]; }
    /* it may have begun before anybody came */ const late = this.T.finale.on || g.st === 'wake' || g.st === 'last' ? 0 : up && !g.fighting ? 0.5 : g.fighting && (st === 'sleep' || st === 'friend') ? 1.5 : st === 'wait' && g.st !== 'wait' ? 0.5 : 0; this.odd = late ? this.odd + gap : 0; if (!late || this.odd < late) return; this.odd = 0; g.phase = f[11]; if (up) g.join(); else if (st === 'wait') g.pause(); else g.reset();
  }
  update(dt: number, g: Giant | null) {
    if (!g) return; const o = G.both?.other, T = this.T; if (!this.in && g.fighting && this.near(g)) emit('giant', g, 'begin', g.pos); if (this.in && !this.near(g) && this.gap(G.player, g) > g.home.r + 26) this.in = false;
    if (g.st === 'last' && !T.finale.on && !T.film && g.t > 9) { const first = !g.won; if (!this.led) T.settle(g); g.set('friend'); g.settle(); emit('giant', g, 'friend', g.pos, first && this.near(g)); } if (g.st === 'wake' && !g.seen && !this.on) g.cue = true;
    if (!o || !party.host) return; if (g.fighting && !this.fit(G.player, g) && !this.fit(o, g) && G.brolly.out) g.pause(); else if (g.st === 'wait' && this.fit(o, g)) g.resume();
    if ((this.acc -= dt) < 0) { this.acc = UP.has(g.st) ? 0.1 : 0.45; this.speak(g); }
  }
}
