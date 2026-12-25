import { G, on } from '../core/g';
import { clamp, damp } from '../core/math';
import type { Giant } from '../game/giants';
import type { Mix, PlayOpts, XYZ } from './mix';
import type { Music } from './music';
import { duelOf, type Track } from './score';
import type { Clockwork } from './tower';

/** Wanted the moment somebody very large wakes up, so they are made while she is still walking over. */
const ALL = 'g.stomp g.slam g.sweep g.inhale g.tumble g.gong g.shing g.launch g.dive g.impact g.heart g.thunder g.zap g.firework clang ting parry dizzy rocks quake glint whoomph chimes swish hit smack hup oof clink block sit sip land'.split(' ');
const OWN: Record<string, string[]> = Object.fromEntries(Object.entries({
  rex: 'g.snore g.chomp huff paw purr', cat: 'g.snore g.frost icefall crack howl purr paw rustle', wyrm: 'g.whistle g.steam g.flame g.firework g.chomp ignite creak detent psst whoosh', halcyon: 'g.servo g.zap g.beam g.steam bleep detent creak pop',
  empress: 'whoosh gust.blow chimes g.beam pop purr', tide: 'g.snore g.geyser g.surge g.zap g.slither blow whale bubs splash bubbles purr',
  cuckoo: 'creak detent clang crack whoosh gust.blow purr pop rustle g.cuc t.tick t.clonk t.bell t.ratchet t.iris t.grind t.spring t.feathers t.knock t.gold t.alarm t.whirl',
}).map(([k, v]) => [k, [...v.split(' '), `g.roar.${k}`, `g.cry.${k}`]]));
/** What they stand on: the sound of a foot, its loudness, its pitch, and what rattles when it comes down. */
const FOOT: Record<string, [string, number, number, string?, number?, number?]> = { rex: ['g.stomp', 0.62, 1], cat: ['heavy', 0.4, 1.25, 'paw', 0.4, 0.7], wyrm: ['g.stomp', 0.4, 1.2, 'clang', 0.16, 0.62], halcyon: ['g.stomp', 0.7, 0.92, 'g.servo', 0.3, 1.25], cuckoo: ['g.stomp', 0.4, 1.4, 'detent', 0.5, 0.8] };
/** What it is like to hit one. */
const HIDE: Record<string, [string, number, number]> = { rex: ['land', 0.6, 0.72], cat: ['land', 0.5, 0.86], wyrm: ['clang', 0.34, 0.74], halcyon: ['clang', 0.3, 0.56], empress: ['step.cloth', 0.9, 0.7], tide: ['stroke', 0.7, 0.7], cuckoo: ['step.wood', 1, 0.6] };

/** Everything one hears of a very large argument: the shouting, and the orchestra, which has opinions of its own. */
export class Duel {
  private act: 'off' | 'hush' | 'play' | 'won' = 'off'; private g: Giant = null; private till = 0; private made = new Set<string>(); private look = 0; private beat = 0; private pulse = false; private said = new Map<string, number>(); private two = 0; private three = 0;
  constructor(private m: Mix, private mu: Music, private clock: Clockwork) { on('giant', (g: Giant | null, what: string, at?: XYZ, x?: any) => { if (g) this.hear(g, what, at ?? g.pos, x); else this.pulse = false; }); }
  private get now() { return this.m.ctx.currentTime; }
  /** What the orchestra should be doing about it, or undefined if this is none of its business. */
  get cue(): { t: Track | null; out: number; in: number; wait: number } | undefined { return this.act === 'off' ? undefined : this.act === 'play' ? { t: duelOf(this.g), out: 0.6, in: 0.02, wait: 0.1 } : { t: null, out: this.act === 'won' || G.giants.finale.on ? 0.5 : 1.6, in: 1, wait: 0 }; }
  private once(k: string, sec: number) { const t = this.now; if (t < (this.said.get(k) ?? 0)) return false; this.said.set(k, t + sec); return true; }
  private won(g: number) { if (this.act === 'won') return; this.act = 'won'; this.till = this.now + 11; void this.mu.sting('triumph', g).then((s) => (this.till = this.now + s + 0.6)); }
  /** Every frame. */
  update(dt: number) {
    const g = G.giants?.here, mu = this.mu, P = G.player; if ((this.look -= dt) <= 0) {
      this.look = 0.6; const d = g ? Math.hypot(P.pos.x - g.home.x, P.pos.z - g.home.z) : 1e9; if (g && d < 58) { mu.soon.duel = duelOf(g); if (!this.made.has(g.id)) { this.made.add(g.id); this.m.ready([...OWN[g.id], ...ALL]); void mu.prepare(duelOf(g)); } } else if (d > 90 && this.act === 'off') { mu.soon.duel = null; if (g) this.made.delete(g.id); }
    }
    const film = !!G.giants?.filming, tea = !!this.g && this.g === g && g.st === 'wait', on = !!this.g && this.g === g && (g.fighting || film || tea) && G.giants.two.near(g); if (tea && this.act === 'play') mu.hushTill = this.now + 0.3; if (this.act === 'won' ? this.now > this.till : this.act !== 'off' && !on) this.act = 'off'; const f = this.act === 'play' ? this.g.phase : 0; this.two = damp(this.two, f > 0 ? 1 : 0, 2.4, dt); this.three = damp(this.three, f > 1 ? 1 : 0, 2.4, dt); mu.two = this.two; mu.three = this.three;
    if (this.pulse && (this.beat -= dt) <= 0) { this.beat = 1.02; this.m.play('g.heart', { ui: true, g: 0.9, jit: 0 }); }
  }
  private hear(g: Giant, what: string, at: XYZ, x: any) {
    const m = this.m, mu = this.mu, id = g.id, v = typeof x === 'number' ? x : 1, A = { x: at.x, y: at.y + 1.2, z: at.z }, p = (n: string, vol: number, rate = 1, ref = 14, o: PlayOpts = {}) => m.play(n, { at: A, g: vol, rate, ref, jit: 0.04, wet: 0.3, ...o }), ui = (n: string, vol: number, rate = 1, delay = 0) => G.giants.two.near(g) && m.play(n, { ui: true, g: vol, rate, jit: 0.01, delay });
    const cry = (vol: number, rate = 1, delay = 0) => p('g.cry.' + id, vol, rate, 20, { wet: 0.45, delay }), roar = (vol = 1, rate = 1) => p('g.roar.' + id, vol, rate, 34, { wet: 0.6, jit: 0.02 }), run = (i: string, ns: number[], vol: number, gap: number, oct = 1, delay = 0) => ns.forEach((n, k) => mu.bell(i, n, vol, { delay: delay + k * gap, oct }));
    if (id === 'cuckoo' && this.clock.bird(what, at, x)) return;
    switch (what) {
      // ---- from the first look to the last
      case 'wake': this.g = g; this.act = 'hush'; this.made.add(id); m.ready([...OWN[id], ...ALL]); mu.soon.duel = duelOf(g); void mu.prepare(duelOf(g)); ui('g.heart', 0.9, 0.9); ui('g.heart', 0.7, 0.9, 1.3); break;
      case 'card': this.g = g; this.act = 'play'; ui('g.gong', 0.95); break; case 'begin': this.g = g; this.act = 'play'; break; case 'bored': this.act = 'off'; p('huff', 0.8, 0.6); break;
      case 'open': if (g.fighting) p('g.sweep', 0.5, 0.6); break; case 'rise': if (id === 'tide') { p('g.geyser', 0.8, 0.9); p('splash', 0.7, 0.55); } else if (id === 'empress') { p('whoosh', 0.8, 0.5); p('chimes', 0.6, 0.9); } else { p('g.tumble', 0.62, 1.05); if (id === 'halcyon') p('g.servo', 0.9, 0.62); if (id === 'wyrm') p('g.steam', 0.6, 0.8); if (id === 'cat') p('icefall', 0.8, 0.8); } break;
      case 'roar': roar(); break; case 'roar2': roar(0.8, 1.14); break; case 'inhale': p('g.inhale', 0.85, ({ rex: 0.86, cat: 1.1, halcyon: 1.3, empress: 1.5, tide: 0.7 } as Record<string, number>)[id] ?? 1); if (id === 'halcyon') p('g.servo', 0.6, 0.7); if (id === 'empress') p('chimes', 0.4, 1.2); break;
      case 'groan': cry(0.8, 0.72); break; case 'rear': cry(0.7, 0.86); break; case 'hurt': { const h = HIDE[id]; if (this.once('hide', 0.05)) p(h[0], h[1], h[2], 10); if (this.once('hurt', x === 'light' ? 1.6 : 0.9)) cry(0.5, 1.14); break; }
      case 'clang': p('clang', 0.8, 0.8, 10); break; case 'parried': cry(0.8, 1.1, 0.06); p('quake', 0.5, 1.3); break; case 'topple': cry(0.95, 0.8); p('dizzy', 0.9, 0.86, 14, { delay: 0.7 }); break; case 'thud': p('g.slam', 0.72, 0.9, 16); break;
      case 'phase': if (id !== 'tide') p('g.thunder', 0.7, 0.9, 30); ui('g.gong', 0.4, 1.25); break; case 'last': p('g.tumble', 0.7, 0.9, 20); void mu.prepare('triumph'); break;
      case 'offer': this.pulse = true; this.beat = 0.1; mu.hushTill = this.now + v; run('glass', [0, 2, 4, 5, 7, 9], 0.5, 0.11); run('celesta', [4, 7, 9, 11], 0.34, 0.16, 1, 0.5); break;
      // ---- the last word
      case 'cut': this.pulse = false; this.g = g; this.act = 'hush'; mu.hushTill = 0; ui('g.shing', 0.95); ui('g.impact', 0.3, 1.7, 0.02); break; case 'glint': ui('ting', 0.9); ui('glint', 0.6); break; case 'launch': ui('umb.open', 0.9, 0.9); ui('g.launch', 0.85, 1, 0.14); break; case 'leap': ui('whoomph', 0.9); break;
      case 'apex': ui('chimes', 0.5, 0.8); run('choir', [0, 4, 7], 0.5, 0, 0, 0.1); break; case 'dive': ui('g.dive', 1); ui('g.sweep', 0.9, 1.3); break; case 'impact': ui('g.impact', 0.86); break; case 'boom': p('g.slam', 0.66, 0.86, 30); p('rocks', 0.7, 0.9, 20, { delay: 0.8 }); break;
      case 'land': ui('land', 0.8); ui('umb.close', 0.5, 0.9, 0.3); break; case 'encore': p('g.firework', 0.7, 0.7, 40); p('g.slam', 0.55, 0.8, 40); this.won(1); break; case 'damai': p('chimes', 0.7, 1, 30); break;
      case 'pat': this.pulse = false; mu.hushTill = 0; if (this.act === 'play') this.won(0.8); if (id === 'halcyon') [0, 0.16, 0.34].forEach((d, i) => p('bleep', 0.6, 1 + i * 0.16, 10, { delay: 0.7 + d })); else if (id === 'empress') run('glass', [4, 5, 7], 0.4, 0.16, 1, 0.6); else if (id === 'wyrm') p('g.whistle', 0.4, 1.4, 14, { delay: 0.8 }); else p('purr', 1, id === 'tide' ? 0.42 : 0.55, 12, { delay: 0.5 }); break;
      case 'friend': if (x) run('celesta', [0, 2, 4, 7, 9], 0.55, 0.1); break;
      // ---- moving about
      case 'step': case 'pad': case 'clank': case 'tread': { const f = FOOT[id] ?? FOOT.rex, k = 0.6 + 0.6 * clamp(v / 8); p(f[0], f[1] * k, f[2], 12, { jit: 0.07 }); if (f[3]) p(f[3], f[4] * k, f[5], 9, { jit: 0.1 }); break; }
      case 'swish': p('g.sweep', 0.8); break; case 'swing': p('g.sweep', 0.8 * v, 1.06 / v); break; case 'lunge': cry(0.7, 1.05); p('g.sweep', 0.7, 0.9); break; case 'swoop': cry(0.6, 1.1); p('g.sweep', 0.9, 0.8); break;
      case 'slam': if (this.once('slam', 0.05)) p('g.slam', clamp(0.66 * v, 0.4, 0.98), 1.12 - 0.12 * v, 18); if (id === 'tide') p('splash', 0.9, 0.5, 12); break; case 'chomp': p('g.chomp', 0.95, id === 'wyrm' ? 0.86 : 0.94); if (id === 'wyrm') p('clang', 0.5, 0.7); break;
      case 'snore': p('g.snore', 0.8, id === 'cat' ? 1.2 : id === 'tide' ? 0.62 : 0.84, 12, { jit: 0.05 }); break; case 'purr': p('purr', 1, id === 'rex' ? 0.5 : id === 'tide' ? 0.42 : 0.6, 10); break; case 'snort': p('huff', 1, 0.55); break; case 'paw': p('paw', 0.9, 0.5); p('rocks', 0.24, 1.3); break; case 'wriggle': p('rustle', 0.9, 0.6); break; case 'fling': p('splash', 0.7, 0.9); break;
      case 'crash': this.crash(id, String(x), p); break; case 'pop': if (id === 'tide') { p('pop', 0.9, 0.7); p('bubs', 0.8, 0.9); } else { p('pop', 0.8, 1.2); p('glint', 0.4, 1.3); } break; case 'return': p('ting', 0.9, 1.3); p('whoosh', 0.6, 1.4); break;
      case 'bolt': { const near = this.once('bolt', 0.42); p('g.thunder', near ? 0.85 : 0.4, near ? 1 : 1.3, 24, { jit: 0.1 }); if (near) p('g.zap', 0.6); break; } case 'firework': p('g.firework', this.once('fw', 0.22) ? 0.8 : 0.34, 1, 30, { jit: 0.12, wet: 0.5 }); break; case 'zap': p('g.zap', 0.9 * clamp(v, 0.5, 1)); break;
      // ---- a winter's worth of lungs
      case 'leap': cry(0.6); p('g.sweep', 0.8, 0.8); break; case 'breath': p('g.frost', 1, 0.95, 18); break; case 'howl': if (id === 'cat') { p('howl', 1, 0.6, 30, { wet: 0.7 }); roar(0.5, 0.86); } else { p('whale', 1, 0.7, 34, { wet: 0.7 }); roar(0.6, 0.8); } break;
      // ---- steam, brass and gunpowder
      case 'whistle': p('g.whistle', 0.8, 1 + 0.12 * (x ?? 0), 24, { wet: 0.5, jit: 0.005 }); break; case 'chuff': for (let i = 0, n = Math.max(1, (x ?? 0) / 2); i < n; i++) p('g.steam', 0.42 - 0.03 * i, 1.7 - 0.05 * i, 12, { delay: i * Math.max(0.09, 0.26 - 0.02 * i), jit: 0.06 }); break; case 'cord': p('creak', 0.7, 1.5); p('detent', 0.8, 0.8, 10, { delay: 0.12 }); break; case 'cough': p('psst', 0.8, 0.8); p('g.steam', 0.5, 1.8); break;
      case 'hiss': p('g.steam', 0.7, 1.1); break; case 'steam': p('g.steam', 1, 0.72, 18); break; case 'fire': p('g.flame', 0.95, 1, 18); break; case 'burn': p('whoomph', 0.8, 0.9); p('ignite', 0.7, 0.8); break; case 'fizz': p('psst', 0.6, 1.4); break; case 'brake': p('creak', 0.9, 0.5); p('g.steam', 0.7, 1.2); break; case 'fan': p('whoosh', 0.7, 0.8); p('detent', 0.6, 1.2); break;
      // ---- a great deal of gardening equipment
      case 'servo': p('g.servo', 0.9, 0.86); break; case 'jet': p('g.launch', 0.5, 1.25); break; case 'launch2': p('g.launch', 0.95, 0.9, 18); break; case 'dock': p('g.slam', 0.4, 1.5); p('clang', 0.5, 0.7); p('detent', 0.8, 0.7, 10, { delay: 0.14 }); break; case 'open2': p('g.servo', 0.8, 0.7); p('detent', 0.8, 0.9, 10, { delay: 0.5 }); break; case 'beam': p('g.beam', 0.95, 1, 20); break;
      case 'button': p('detent', 0.9, 1.2, 6); [0.2, 0.32, 0.46].forEach((d, i) => p('bleep', 0.6, 0.9 + i * 0.2, 8, { delay: d })); break; case 'chirp': p('bleep', 0.7, 1.3, 10); p('bleep', 0.6, 1.6, 10, { delay: 0.16 }); break; case 'bump': p('clang', 0.24, 1.3, 8); break;
      // ---- the moon, and somebody who knows it personally
      case 'flap': p('whoosh', 0.34 + 0.4 * clamp(v), id === 'wyrm' ? 0.55 : 0.46, 12, { jit: 0.08 }); break; case 'chime': mu.bell('glass', [0, 2, 4, 5, 7, 9][((x ?? 0) + 6) % 6], 0.5, { oct: 1, wet: 0.9 }); break; case 'lamp': p('whoomph', 0.75 * v, 0.9); mu.bell('bell', 0, 0.5, { oct: 0, len: 3 }); break; case 'gale': p('gust.blow', 1, 0.9, 20); break;
      case 'orb': mu.bell('celesta', [0, 2, 4, 5, 7][(x ?? 0) % 5], 0.46, { oct: 1, wet: 0.7 }); p('whoosh', 0.4, 1.3); break; case 'dust2': p('glint', 0.6, 0.8); p('whoosh', 0.4, 0.8); break; case 'moon': p('chimes', 0.7, 0.7, 20); [0, 2, 4].forEach((n) => mu.bell('choir', n, 0.5, { oct: 0, len: 2.6 })); break; case 'ray': p('g.beam', 0.8, 1.5, 18); p('glint', 0.8, 0.9); break;
      case 'bloom': if (this.once('bloom', 0.3)) { p('chimes', 0.6, 1, 16); run('harp', [0, 2, 4, 5, 7, 9], 0.4, 0.06, 0); } else p('pop', 0.6, 1.3); break; case 'sigh': p('huff', 0.7, 0.8); run('glass', [4, 2, 0], 0.3, 0.2, 0); break; case 'bell': mu.bell('bell', 4, 0.7, { oct: 0, len: 4, wet: 0.8 }); break; case 'bless': run('harp', [0, 2, 4, 5, 7, 9, 11, 12], 0.42, 0.08, 0); [0, 4, 7].forEach((n) => mu.bell('choir', n, 0.4, { oct: 0, len: 2.4 })); break;
      // ---- the sea, in person
      case 'spout': p('blow', 1, 0.56, 24, { wet: 0.5 }); break; case 'bubble': p('bubs', 0.8, 0.8 + 0.05 * ((x ?? 0) % 5)); p('plop', 0.6, 0.6); break; case 'draw': p('g.surge', 0.7, 1.5, 30); p('g.inhale', 0.8, 0.5, 24); break; case 'surge': p('g.surge', 1, 0.9, 40, { wet: 0.5 }); break; case 'sink': p('splash', 0.9, 0.5, 14); p('bubbles', 0.8, 0.6, 12, { delay: 0.3 }); break; case 'breach': p('g.geyser', 1, 0.8, 24); p('splash', 1, 0.45, 18); break; case 'slither': p('g.slither', 0.8, 0.9, 12); break;
    }
  }
  /** Something that was thrown has arrived. */
  private crash(id: string, kind: string, p: (n: string, vol: number, rate?: number, ref?: number, o?: PlayOpts) => unknown) {
    const loud = this.once('crash', 0.08) ? 1 : 0.5; switch (kind) {
      case 'ice': p('icefall', 0.8 * loud, 1.1); p('g.slam', 0.34 * loud, 1.5); break; case 'coal': p('whoomph', 0.6 * loud, 1.1); p('g.slam', 0.3 * loud, 1.5); break; case 'can': p('clang', 0.5 * loud, 1.2); p('g.slam', 0.4 * loud, 1.4); break; case 'rocket': p('g.slam', 0.7 * loud, 1.25); p('whoomph', 0.6 * loud); break;
      case 'pin': p('clang', 0.4 * loud, 0.9); p('g.slam', 0.6 * loud, 1.2); break; case 'orb': p('pop', 0.7 * loud, 0.9); p('glint', 0.5 * loud, 1.1); break; case 'drop': case 'bubble': p('splash', 0.8 * loud, 0.8); break; case 'line': p('quake', 0.8, 1); p('g.steam', 0.4, 0.9); break; default: p('g.slam', 0.62 * loud, 1.2); p(id === 'cat' ? 'crack' : 'rocks', 0.5 * loud, 1.1);
    }
  }
}
