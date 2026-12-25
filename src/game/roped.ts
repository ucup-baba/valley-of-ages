import { G, on } from '../core/g';
import { clamp } from '../core/math';
import { visiting } from '../core/state';
import { party } from '../net/party';
import { page } from '../net/tape';
import { PARTY } from '../text/party';
import type { Climb, Where } from './climb';
import { IS } from './friend';

const WHERE: Where[] = ['away', 'there', 'up', 'on', 'down'], PHASE = ['rest', 'ride', 'trial', 'film'] as const, HEAD = 10, sheet = page(8, HEAD + 16);
/** Where somebody is who comes in while the host is up there: the floor, the minutes made up, the next floor, the age both of them go back to, and how an argument is meant that is going on just now (or -1). */
export type Standing = [floor: number, got: number, next: number, from: number, mild: number];

/**
 * Two people and one tower. They go up together, ride together and come down together, as people do who are on the same rope.
 * It is the host's clock: the host decides what floor comes next, and when it begins. Whoever is through with a ride first
 * waits on the landing for the other. Whether anybody has been hit by a pendulum is settled where they were standing.
 */
export class Rope {
  /** Through with the ride to this floor, and waiting for the other one; and the floor where the other one waits. */ private ready = 0; private theirs = 0; private t = 0; private hush = false; private acc = 0; private last = 0; /** How long the two sides have been in different places. */ private odd = 0; /** How long the host has not answered. */ private idle = 0;
  constructor(private C: Climb) {
    party.catch(8, (v) => this.follow(new Float32Array(v.buffer, 4))); party.hear('tower', ([what, ...a]) => { if (this.on && C.ended) this.hear(what, a); });
    on('party', () => { this.last = this.odd = this.ready = this.theirs = this.idle = 0; });
  }
  /** There are two of them. */ get on() { return !!G.both?.live; }
  /** The other one is in the middle of a conversation, a picture, a cup of tea or a journey through time. */ get waits() { const o = G.both?.other; return this.on && (G.both.waits || !!(o && o.is & (IS.lever | IS.going | IS.tea))); }
  say(what: string, ...a: unknown[]) { if (this.on) party.say('tower', [what, ...a]); }
  /** Whatever this one was looking at can wait. */
  private drop() { for (let i = 0; i < 3 && G.scene.on; i++) G.scene.skip(); if (G.talk.active) G.talk.end(); if (G.travel.open) G.travel.leave(); }

  // ------------------------------------------------------------------------------------ what is said
  private hear(what: string, a: any[]) {
    const C = this.C, T = C.trial; switch (what) { // ---- either way
      case 'up': if (!C.ready()) return; this.drop(); if (a[2] && G.both.steed.aloft) C.alight(a[0]); else C.ascend({ a: a[0], first: a[1] }); return;
      case 'key': if (C.resting) C.beside(); return; case 'there': this.theirs = a[0]; return;
      case 'down': if (C.where !== 'on') return; this.drop(); C.descend(true); return;
      case 'lamp': T.lamp(a[0], a[1]); return; case 'bong': T.sentBack(); return;
    }
    if (!visiting()) switch (what) { // ---- to the host
      case 'wind': if (C.resting && !G.scene.on) C.haul(C.next, false); return; case 'catch': T.caught(); return;
    } else switch (what) { // ---- to the visitor
      case 'reveal': if (C.where === 'away') C.shown(); return; case 'home': this.drop(); C.loosen(); G.ending.start('home'); return;
      case 'ride': this.drop(); G.giants.two.mind(a[3]); if (C.where !== 'on') C.join([Math.max(1, a[0] - 1), a[2], a[0], G.era, -1]); this.off(); C.haul(a[0], !a[1], a[2]); return;
      case 'begin': this.drop(); this.off(); if (C.where !== 'on' || C.floor !== a[0]) C.join([a[0], a[2], a[0], G.era, a[1]]); else C.begin(a[0], a[1]); return;
      case 'over': T.allGone(); return; case 'won': if (C.phase === 'trial' && !C.top) T.win(C.trial.minutes.group.position.clone().set(a[0], 0, a[1])); return;
      case 'caught': T.caught(); return; case 'again': if (C.where === 'on') { this.drop(); C.again(); } return;
    }
  }
  /** This one is through with the ride to floor `f`. */
  arrived(f: number) { if (!this.on) { this.C.begin(f); return; } this.ready = f; this.t = 0; this.hush = false; this.say('there', f); }
  /** Off to somewhere else: whoever was waiting is not waiting for that any more. */
  off() { this.ready = this.theirs = 0; }

  // ------------------------------------------------------------------------------------ how it stands
  /** For somebody at the door: how far up the host is. */
  get standing(): Standing | null { const C = this.C; return C.where === 'on' ? [C.floor, C.got, C.next, C.from, C.phase === 'trial' ? G.giants.two.mild : -1] : null; }
  /** A valley is not to be entered while the host hangs on an umbrella over a lake. */
  get shut() { const C = this.C; return C.aloft && C.phase !== 'trial' && !C.resting; }
  /** A few times a second, for the visitor. */
  private speak() { const f = sheet.f, C = this.C, T = C.trial; f.fill(0); f[1] = WHERE.indexOf(C.where); f[2] = C.floor; f[3] = PHASE.indexOf(C.phase); f[4] = C.got; f[5] = C.next; f[6] = T.done; f[7] = T.all; f[8] = C.from; f[9] = this.standing?.[4] ?? -1; T.tell(f, HEAD); party.send(sheet.stamp()); }
  private follow(f: Float32Array) {
    const C = this.C; if (!visiting() || !this.on || !C.tower?.built || (f[0] <= this.last && this.last - f[0] < 2000)) return; const gap = clamp(f[0] - this.last, 0, 0.8), w = WHERE[f[1]], ph = PHASE[f[3]], here = C.where === 'on', there = w === 'on', same = here && there && C.floor === f[2]; this.last = f[0];
    if (same && ph === C.phase) { if (ph === 'rest') { C.got = f[4]; C.next = f[5]; } if (ph === 'trial') C.trial.told(f, HEAD, f[6], f[7]); }
    /* a word that got lost, or a telephone that was asleep in somebody's pocket */ const still = !G.scene.on && !G.ending.on && !G.travel.moving && !this.ready && !G.giants.film && !C.trial.busy, agree = same && (ph === C.phase || (ph === 'rest' && C.phase === 'ride')); this.odd = still && (there ? (ph === 'rest' || ph === 'trial') && !agree : here && w === 'there') ? this.odd + gap : 0;
    if (this.odd < 3.5) return; this.odd = 0; this.drop(); if (there) C.join([f[2], f[4], f[5], f[8], f[9]]); else C.descend(true);
  }
  update(dt: number) {
    const C = this.C; if (this.ready) { const f = this.ready; this.t += dt; if (!this.on || (!visiting() && (this.theirs === f || this.t > 16))) { this.off(); this.say('begin', f, G.giants.two.mild, C.got); C.begin(f); } else if (this.t > 2.2 && !this.hush) { this.hush = true; G.hud.say(PARTY.wait); } }
    if (!this.on) return; if (visiting()) { /* asked, and nobody answered */ this.idle = C.where === 'on' && C.phase === 'ride' && !G.scene.on && !G.travel.moving ? this.idle + dt : 0; if (this.idle > 4) { this.idle = 0; C.phase = 'rest'; } return; }
    /* both of them have had to sit down */ const o = G.both.other; if (C.where === 'on' && C.phase === 'trial' && !C.polite && G.brolly.out && o && o.is & IS.tea) { this.say('again'); C.again(); }
    if ((this.acc -= dt) < 0) { this.acc = C.where === 'on' ? 0.15 : 0.6; if (C.where !== 'away') this.speak(); }
  }
}
