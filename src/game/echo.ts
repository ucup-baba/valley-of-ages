import { emit, G, on } from '../core/g';
import { fill, tx } from '../core/i18n';
import { party } from '../net/party';
import { CATCHES } from '../text/fishing';
import { PARTY } from '../text/party';
import { TINTS } from './brolly';
import { MOVES } from './moves';
import type { Friend } from './friend';

type P3 = { x: number; y: number; z: number }; const n2 = (n: number) => Math.round(n * 100) / 100, pack = (p: P3) => [n2(p.x), n2(p.y), n2(p.z)], open = ([x, y, z]: number[]): P3 => ({ x, y, z });
/** Bodies are shown a moment late, and so is whatever they do. */
const LATE = 0.07;
/** What the other one does that is not a matter of limbs: anything that makes a noise, throws up dust, or leaves a ring on the water. */
export class Echo {
  /** Playing something back, which is not to be sent back again. */ private again = false;
  constructor(private who: () => Friend | null) {
    const P = () => G.player, say = (k: string, ...a: unknown[]) => { if (!this.again && !G.both.mute && this.who()) party.say('e', [k, ...a]); }, near = (x: number, z: number, r = 3.4) => Math.hypot(x - P().pos.x, z - P().pos.z) < r;
    // ---- feet and hands
    for (const k of ['jump', 'mantle', 'zip', 'pogo', 'dodge', 'flop', 'sit', 'pick', 'daub', 'parry', 'unshielded', 'torchout', 'launched', 'landing', 'mounting']) on(k, () => say(k));
    on('land', (s: string, v: number) => say('land', s, n2(v))); on('leap', (id: string) => say('leap', id)); on('umbrella', (o: boolean) => say('umb', +o)); on('deed', (k: string) => say('deed', k)); on('bounce', (c: any) => say('bounce', c?.tag?.startsWith('tone') ? +c.tag[4] : -1)); on('state', (s: string, was: string) => { if (s === 'under' || s === 'roll' || s === 'boat' || (was === 'under' && s === 'swim')) say('turn', s); });
    on('splash', (x: number, z: number, k = 1) => { if (near(x, z, G.angler?.on ? 16 : 3.4)) say('splash', n2(x), n2(z), n2(k)); }); on('paddle', (x: number, z: number, k: number) => say('paddle', n2(x), n2(z), n2(k))); on('ignite', (at: P3) => say('ignite', pack(at))); on('carry', (k: unknown) => { if (k) say('carry'); }); on('thrown', () => say('thrown'));
    // ---- the umbrella
    on('swing', (id: string, w: number) => say('swing', id, w)); on('swish', (w: number, _p: unknown, id = '') => say('swish', w, id)); on('whoomph', (id: string) => say('whoomph', id)); on('quake', (at: P3) => say('quake', pack(at)));
    on('hit', (kind: string, at: P3) => say('hit', kind, pack(at), G.brolly.stroke[2])); on('clang', (at: P3) => say('clang', pack(at))); on('block', (at: P3) => say('block', pack(at))); on('ouch', (at: P3) => say('ouch', pack(at)));
    // ---- the rod
    on('cast', (k: number) => say('cast', n2(k))); on('float', (x: number, z: number) => say('float', n2(x), n2(z))); for (const k of ['nibble', 'bite', 'struck', 'leapt', 'snapped', 'slipped', 'hauled']) on(k, (at: P3) => say(k, pack(at))); on('plop', (at: P3, k: number) => { if (G.angler?.on) say('plop', pack(at), n2(k)); }); on('letgo', () => say('letgo')); on('caught', (c: { id: string }, h: { cm: number }) => say('caught', c.id, h.cm));
    party.hear('e', ([k, ...a]: any[]) => { if (this.who()) G.after(LATE, () => { const f = this.who(); if (!f?.here) return; this.again = true; try { this.play(f, k, a); } finally { this.again = false; } }); });
  }
  /** Rings and drops around somebody else's float. */
  private splish([x, , z]: number[], k: number, n = 0, up = 1.1, r = 0.05, out = 0.45) { if (G.iceY != null) return; G.r.water.ripple(x, z, k); if (n) G.wet.spray(x, z, n, up, r, out); }
  private play(f: Friend, k: string, a: any[]) {
    const B = G.brolly, w = { pos: f.pos, yaw: f.yaw }; emit('echo', k, a, f);
    switch (k) {
      case 'land': if (a[1] > 6 && f.dry) B.puff(f.pos, 6, 1.2); break; case 'dodge': B.puff(f.pos, 5, 1.1); break; case 'flop': B.puff(f.pos, 8, 1.2); break;
      case 'bounce': if (a[0] >= 0) G.side.tone(a[0]); break; case 'splash': emit('splash', a[0], a[1], a[2]); break; case 'paddle': G.r.water.ripple(a[0], a[1], 0.52); break; case 'thrown': G.cast.throwStick(f); break; case 'torchout': f.wick.smoke(f.hand.tip); break;
      case 'swish': { const m = MOVES[a[1]]; if (m && /^(thrust|dash|riposte)$/.test(m.id)) B.lance(w, m); break; } case 'whoomph': B.wave(w, MOVES[a[0]]?.tint ?? '#ffd977'); break; case 'quake': { if (f.state === 'ride') break; const at = open(a[0]); B.burstDown(at, 2.5); B.puff(at, 14, 3.4); break; } case 'pogo': B.burstDown(f.pos, 0.7); break;
      case 'hit': { const p = open(a[1]), dx = p.x - f.pos.x, dz = p.z - f.pos.z, l = Math.hypot(dx, dz) || 1; B.sparks(p, dx / l, dz / l, a[0] !== 'light', 0, TINTS[a[2]] ?? '#ffd977', a[2] % 2 ? 1 : -1); break; }
      case 'clang': { const p = open(a[0]); B.chips(p, f.pos); break; } case 'block': B.stopped(open(a[0])); break; case 'parry': B.gleam(w); break;
      case 'float': this.splish([a[0], 0, a[1]], 0.7, 7); break; case 'nibble': this.splish(a[0], 0.35); break; case 'bite': this.splish(a[0], 0.9, 9, 1.5, 0.06, 0.6); break; case 'struck': { this.splish(a[0], 1.1, 16, 2.6, 0.1, 0.9); const p = open(a[0]); G.fx.burst(7, { x: p.x, y: p.y + 0.15, z: p.z, kind: 5, size: 0.13, life: 0.34, hex: '#fff2b0', a: 1 }, 0.35, 1.5); break; }
      case 'caught': { const c = CATCHES.find((q) => q.id === a[0]); if (c) { const say = (i: 0 | 1) => fill(PARTY[c.body === 'thing' ? 'fished' : 'caught'][i], { what: c.name[i], cm: a[1] }); G.hud.tally('fish', tx(say(0), say(1))); } break; }
      case 'ouch': B.sting(open(a[0]), '#ff8a5a'); break;
    }
  }
}
