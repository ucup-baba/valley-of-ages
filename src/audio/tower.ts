import { G, on } from '../core/g';
import { clamp, damp, smooth } from '../core/math';
import { stage } from '../game/stage';
import { SITE } from '../world/tower/kit';
import { ELEVEN, LOST, WHEN } from './clock';
import type { Mix, PlayOpts, XYZ } from './mix';
import type { Music } from './music';
import type { Track } from './score';

const PARTS = 't.tick t.ticking t.gears t.clonk t.bell t.ratchet t.iris t.grind t.flit t.gold chimes glint ting pop whoosh gust.blow gust.warn creak detent portal boing clang parry g.sweep g.cuc t.spring g.zap bleep ignite psst rocks'.split(' ');
/** The third note of a chord and then the first. It is all in how one says it. */
const COO = [1, 0.7937];

/**
 * What a tower full of clockwork sounds like: from the other side of the lake, from inside, and while somebody is getting
 * away with eleven minutes of it. The bird speaks here as well, because it lives here.
 */
export class Clockwork {
  private hush = false; private leapt = false; private near = false; private look = 0; private grows = 0; private hum = 5; private spun = 0; private high = 0; private gear = 0;
  constructor(private m: Mix, private mu: Music) { on('tower', (what: string, a?: any, b?: any) => this.hear(what, a, b)); on('home', (what: string, i?: number) => this.tea(what, i ?? 0)); }
  private get now() { return this.m.ctx.currentTime; }
  /** What ought to be playing, as far as that is any of its business; nothing at all while everything holds its breath. */
  get track(): Track | null | undefined { const w = G.climb?.where; return this.hush ? null : w === 'up' || w === 'on' || (w === 'down' && !this.leapt) ? 'tower' : undefined; }
  private get mid(): XYZ { return { x: SITE.x, y: G.tower.y + 4, z: SITE.z }; }
  private ui(n: string, g: number, rate = 1, delay = 0) { this.m.play(n, { ui: true, g, rate, delay, jit: 0.01 }); }
  private p(n: string, at: XYZ, g: number, rate = 1, ref = 12, o: PlayOpts = {}) { this.m.play(n, { at, g, rate, ref, jit: 0.04, wet: 0.3, ...o }); }
  /** The first `n` notes of the tune, the way it goes. */
  private phrase(i: string, n: number, g: number, beat: number, o: { oct?: number; delay?: number; len?: number; wet?: number } = {}, l = LOST) { this.mu.tones(i, l.slice(0, n), g, WHEN.map((t) => t * beat), o); }

  /** Every frame. */
  update(dt: number) {
    const m = this.m, mu = this.mu, c = G.climb, T = G.tower, P = G.player?.pos; if (!c || !T || !P) return; const w = c.where as string, in_ = w === 'on' || w === 'up' || w === 'down', seen = T.group.visible, d = seen ? Math.hypot(P.x - SITE.x, P.z - SITE.z) : 1e9; if (G.mode === 'play' && !G.scene?.on) this.hush = false;
    if ((this.look -= dt) <= 0) { this.look = 0.7; const owe = c.owing && !in_ && Math.hypot(P.x + 46, P.z + 18) < 60; if (d < 90 && !this.near) { this.near = true; m.ready(PARTS); } if (d > 160 && !in_) this.near = false; const want: Track | null = owe ? 'home' : seen && d < 60 && !in_ ? 'tower' : null; if (want !== (mu.soon.clock ?? null)) { mu.soon.clock = want; if (want) void mu.prepare(want); } }
    // from outside, a clock; from inside, a great deal of clock
    const run = clamp(T.rush), body: XYZ = { x: SITE.x, y: Math.max(30, Math.min(m.ear.y, T.y)), z: SITE.z }; this.gear = damp(this.gear, !seen || this.hush ? 0 : in_ ? 0.2 + 0.5 * run : 0.24 * run, 3, dt); m.loop('gears', 't.gears', this.gear, { at: in_ ? undefined : body, ref: 26, rate: 0.9 + 0.6 * run }); m.loop('ticking', 't.ticking', seen && !in_ && !this.hush && T.here >= 1 ? 0.5 * (G.talk?.active ? 0.4 : 1) : 0, { at: body, ref: 13, wet: 0.5 });
    // whichever minute is loose can be heard before it can be seen
    const l = c.trial.minutes.list as { p: XYZ; st: string; s: number; rest: number }[], prey = c.trial.prey as XYZ | null, fly = l.filter((q) => q.st !== 'set' && q.s > 0.1), q = prey ? { p: prey } : fly[0]; m.loop('flit', 't.flit', q && G.mode !== 'title' ? (prey ? 0.55 : Math.min(0.26, 0.08 + 0.02 * fly.length)) : 0, { at: q?.p ?? P, ref: prey ? 3.4 : 2.4 }); if (fly.length && w === 'there' && G.mode === 'play' && !G.talk?.active && (this.hum -= dt) < 0) { this.hum = 5 + 7 * Math.random(); mu.bell('box', [0, 2, 4, 5, 7][Math.floor(Math.random() * 5)], 0.12, { oct: 2, wet: 0.9 }); }
    this.spun = Math.max(0, this.spun - dt); const g = G.giants?.guest?.pos as XYZ | undefined; m.loop('whirl', 't.whirl', g && this.spun > 0.15 ? 0.8 : 0, { at: g ?? P, ref: 14, tc: 0.12 });
    const f = c.floor > 0 ? (((c.floor - 1) % 11) + 1) / 11 : 0, fight = c.phase === 'trial', tall = in_ ? smooth(0.05, 0.9, f) * (fight ? 1 : c.phase === 'ride' ? 0.85 : 0.5) : 0; this.high = damp(this.high, tall, 0.6, dt); mu.high = this.high;
  }

  private hear(what: string, a: any, b: any) {
    const { m, mu } = this, C = this.mid; switch (what) {
      // ---- how it got there
      case 'stop': this.hush = true; this.grows = 0; m.ready(PARTS); void mu.prepare('arrival'); mu.fetch('bell', LOST, 0); mu.fetch('box', LOST); [0, 0.62, 1.42].forEach((t, i) => this.ui('t.tick', 0.7 - 0.16 * i, i % 2 ? 0.84 - 0.05 * i : 1 - 0.05 * i, t)); break;
      case 'gather': this.ui('gust.warn', 0.6, 0.6); this.ui('chimes', 0.5, 0.7, 0.3); this.p('rocks', C, 0.6, 0.6, 60); break;
      case 'clonk': { const n = a as number; if (this.hush) { this.p('t.clonk', C, 0.52, 0.72 + 0.03 * n, 70, { wet: 0.5 }); mu.tones('bell', [LOST[(n - 1 + 11) % 11]], 0.72, 0, { oct: 0, len: 3, wet: 0.8 }); } else if (G.ending?.on) { this.p('t.clonk', C, 0.4, 1.2, 60, { wet: 0.6 }); this.p('t.gold', C, 0.4, 1, 60); } else if (G.climb.growth) { this.p('t.clonk', C, 0.8, 0.8, G.climb.where === 'on' ? 16 : 60, { wet: 0.6 }); mu.tones('bell', [LOST[this.grows++ % 11]], 0.42, 0, { oct: 0, len: 2, wet: 0.8 }); } else this.p('t.clonk', G.player.pos, 0.9, 1.15, 8); break; }
      case 'tock': if (this.hush) { this.p('t.clonk', C, 1, 0.6, 90); this.ui('g.gong', 0.5, 0.8); void mu.sting('arrival'); mu.hushTill = 0; break; }
        if (a) { const n = ((a - 1) % 11) + 1; this.ui('t.clonk', 0.62, 0.92); mu.hushTill = this.now + 0.5 + WHEN[n - 1] * 0.17; this.phrase('box', n, 0.5, 0.17, { delay: 0.35, len: 1.4, wet: 0.7 }, n === 11 ? ELEVEN : LOST); this.phrase('bell', n, 0.2, 0.17, { delay: 0.35, oct: 0, len: 1.4, wet: 0.7 }, n === 11 ? ELEVEN : LOST); } else { this.p('t.clonk', C, 0.6, 1.2, 12); this.p('t.ratchet', C, 0.4, 1.3, 12); } break;
      case 'bell': { const four = this.hush ? 4 : 1; for (let i = 0; i < four; i++) this.p('t.bell', C, 0.95, 1, 90, { delay: i * 1.5, jit: 0, wet: 0.6 }); break; }
      case 'there': this.hush = false; break; case 'grow': this.grows = 0; this.p('t.ratchet', C, 0.8, 0.7, 50); this.p('gust.blow', C, 0.6, 0.8, 50); break;
      // ---- in, up, and out
      case 'up': this.leapt = false; m.ready(PARTS); this.ui('gust.blow', 0.75, 0.9); this.ui('chimes', 0.4, 0.9, 0.6); break; case 'iris': this.p('t.iris', C, 0.9, 0.8, 16); break; case 'in': this.ui('t.clonk', 0.4, 1.3); mu.tones('box', [0, 3, 7, 10], 0.36, 0.1, { wet: 0.7 }); break;
      case 'key': this.p('t.ratchet', G.player.pos, 0.95, 0.9, 8); this.p('t.ratchet', G.player.pos, 0.7, 1.15, 8, { delay: 0.85 }); break; case 'ride': this.p('t.clonk', C, 0.7, 0.9, 16); this.p('t.grind', C, 0.6, 0.9, 14, { delay: 0.1 }); this.ui('whoosh', 0.4, 0.6, 0.3); if ((b ?? 1) > 1) this.ui('g.launch', 0.4, 0.8, 0.2); break;
      case 'floor': this.p('t.clonk', C, 0.95, 0.84, 18); this.p('t.iris', C, 0.5, 1, 14, { delay: 0.1 }); break; case 'gate': this.p('creak', G.player.pos, 0.8, 0.7, 8); this.p('t.clonk', G.player.pos, 0.6, 1.2, 8, { delay: 0.3 }); break; case 'leap': this.leapt = true; this.ui('whoosh', 0.8, 0.7); break;
      // ---- a floor
      case 'wave': this.p('t.ratchet', C, a ? 0.4 : 0.55, 1.2, 12); break; case 'won': this.p('t.gold', a, 0.8, 1, 9); this.p('t.flit', a, 0.6, 1, 7, { delay: 0.2 }); mu.tones('celesta', [0, 3, 7, 12], 0.4, 0.07, { delay: 0.15, wet: 0.7 }); break;
      case 'loose': this.p('pop', a, 0.8, 1.2, 9); this.p('t.flit', a, 0.7, 1, 9); break; case 'flit': this.p('t.flit', a, 0.8, 1.35, 7); this.p('glint', a, 0.3, 1.5, 6); break; case 'caught': this.p('pop', a, 0.9, 1.4, 8); this.p('t.gold', a, 0.7, 1.1, 8); mu.tones('celesta', [0, 7, 12], 0.44, 0.08, { wet: 0.6 }); break;
      case 'call': { const at = { x: C.x, y: C.y + 34, z: C.z }, far = { lp: 1500, wet: 0.8 }; this.p('t.spring', at, 0.6, 1, 30, far); COO.forEach((r, i) => this.p('g.cuc', at, 1, r, 34, { ...far, delay: 0.42 + i * 0.62, jit: 0 })); this.p('g.slam', at, 0.6, 1.2, 30, { ...far, delay: 2.1 }); this.ui('rocks', 0.2, 1.5, 2.3); break; }
      // ---- what is in the way
      case 'peril': switch (a as string) { case 'swing': this.p('t.ratchet', C, 0.8, 0.7, 14); this.p('creak', C, 0.6, 0.5, 12, { delay: 0.6 }); break; case 'bells': this.p('creak', C, 0.8, 0.5, 12); this.p('t.clonk', C, 0.7, 0.9, 12, { delay: 1.1 }); break; case 'hand': this.p('t.grind', C, 0.8, 0.8, 12); break; case 'gust': this.p('t.iris', C, 0.5, 0.7, 12); break; case 'lanes': [0, 0.16, 0.32].forEach((t, i) => this.p('bleep', C, 0.6, 0.8 + 0.15 * i, 12, { delay: t })); break; case 'dark': this.p('creak', C, 0.6, 0.9, 12); break; case 'shuffle': this.p('t.ratchet', C, 0.7, 1.4, 12); break; } break;
      case 'whoosh': this.p('g.sweep', a, 0.6, 0.78, 10); break; case 'bong': this.p('t.bell', a, 0.6, 1.498, 9, { jit: 0.01 }); this.p('clang', a, 0.5, 0.8, 9); if (b) this.p('parry', a, 0.8, 0.9, 9); break; case 'creak': this.p('creak', a, 0.8, 0.6, 9); break;
      case 'grind': this.p('t.grind', { x: SITE.x, y: stage.y + 0.5, z: SITE.z }, 0.85, a > 0 ? 1 : 0.94, 11); break; case 'draught': this.ui('gust.warn', 0.6, 1); this.ui('gust.blow', 0.85, 1, 1.25); break; case 'scan': [0, 0.12, 0.24].forEach((t, i) => this.p('bleep', C, 0.55, 1.1 + 0.2 * i, 12, { delay: t })); this.p('g.beam', C, 0.26, 1.7, 12); break;
      case 'zap': this.p('g.zap', a, 0.8, 1.1, 12); break; case 'lit': this.p('ignite', a, 0.6, 1.3, 8); this.p('ting', a, 0.4, 1.2, 8); break; case 'out-lamp': this.p('psst', a, 0.8, 1, 8); break;
    }
  }

  /** Eleven of them round a table, and back into the clock they came from. The band leaves these notes out, and they are played by whoever they belong to. */
  private tea(what: string, i: number) {
    const { mu } = this, home: XYZ = { x: SITE.x, y: 60, z: SITE.z }; switch (what) {
      case 'land': if (i === 11) { mu.tones('celesta', [16], 0.42, 0, { wet: 0.8 }); break; } mu.tones('box', [ELEVEN[i]], i === 10 ? 0.8 : 0.66, 0, { len: 2, wet: 0.7 }); mu.tones('glass', [ELEVEN[i]], i === 10 ? 0.4 : 0.2, 0, { oct: 2, wet: 0.9 }); this.ui('clink', 0.24, 1.5 + 0.03 * i); break;
      case 'rise': this.ui('t.flit', 0.3, 1.1); break; case 'had': mu.tones('glass', [[4, 7, 9, 12, 7, 12, 14, 16][i] ?? 12], 0.34, 0, { oct: 1, wet: 0.9 }); this.ui('t.gold', 0.32, 1.1 + 0.02 * i); break; case 'cake': this.ui('clink', 0.4, 1.35); this.ui('step.cloth', 0.3, 1.4); break;
      case 'glass': this.ui('creak', 0.24, 1.9); this.ui('ting', 0.3, 1.5, 0.75); break; case 'tick': this.ui('detent', 0.6, 1.3 - 0.03 * i); mu.tones('box', [ELEVEN[10 - i]], 0.6, 0, { len: 1.4, wet: 0.6 }); this.ui('t.flit', 0.14, 1.4); break;
      case 'hatch': this.ui('t.iris', 0.34, 1.7); this.ui('t.spring', 0.2, 2); break; case 'cuckoo': this.ui('t.cuc', 0.95, 1.1214 * COO[i & 1]); break; case 'shut': this.ui('step.wood', 0.8, 1.3); this.ui('detent', 0.4, 1.4, 0.05); break; case 'off': this.ui('whoosh', 0.2 + 0.02 * i, 1.7); this.ui('t.flit', 0.34, 1.2); this.p('t.gold', home, 0.3, 1 + 0.03 * i, 60, { delay: 3.3 }); break;
    }
  }

  /** The late bird. Answers whether that was one of its own noises; the rest it has in common with everybody that size. */
  bird(what: string, at: XYZ, x: any): boolean {
    const A = { x: at.x, y: at.y + 1.2, z: at.z }, mu = this.mu, k = typeof x === 'number' ? x : 1, p = (n: string, g: number, rate = 1, o: PlayOpts = {}, ref = 14) => this.p(n, A, g, rate, ref, o), near = G.giants.two.near(G.giants.guest); switch (what) {
      case 'flap': p('whoosh', 0.34 + 0.4 * clamp(k), 0.6, { jit: 0.08 }); p('t.feathers', 0.3 + 0.2 * clamp(k), 0.9); return true;
      case 'creak': p('creak', 0.7, 0.62); if (k > 0.5) p('t.grind', 0.26, 1.4); return true; case 'shut': p('g.slam', 0.5, 1.3); p('t.clonk', 0.8, 1.1); return true; case 'rattle': p('t.ratchet', 0.9, clamp(1.15 / Math.max(0.3, k), 0.8, 2.4)); p('t.feathers', 0.6, 1.1, { delay: 0.1 }); return true;
      case 'coo': p('g.cry.cuckoo', 0.34, 0.8); return true; case 'chirp': p('g.cry.cuckoo', 0.8, 1.6); return true; case 'groan': p('g.cry.cuckoo', 0.8, 0.7); p('t.feathers', 0.5, 0.8, { delay: 0.2 }); return true;
      case 'late': p('t.gold', 0.9); p('g.slam', 0.34, 1.5); return true; case 'tick': p('t.tick', 0.95, x % 2 ? 0.84 : 1); return true; case 'tock': p('t.clonk', 0.9, 1); return true; case 'hour': p('t.clonk', 0.9, 1.2); this.p('t.bell', A, 0.85, 1, 30, { jit: 0, delay: 0.1 }); return true;
      case 'boing': p('t.spring', clamp(0.8 * k, 0.4, 1), 1.1 / Math.sqrt(k)); return true; case 'cone': p('whoosh', 0.6, 1.1); p(x ? 't.gold' : 'rocks', x ? 0.6 : 0.3, 1.4); return true; case 'dart': p('swish', 0.8, 1.2); p(x ? 't.gold' : 'g.shing', x ? 0.6 : 0.3, 1.5); return true;
      case 'cuckoo': { const gold = x > 1, r = COO[x & 1]; p('g.cuc', gold ? 0.55 : 1, r, { jit: 0, wet: gold ? 0.9 : 0.5, lp: gold ? 2600 : undefined }, 30); if (gold) p('t.gold', 0.7, r); return true; }
      case 'peck': p('g.sweep', 0.5, 1.3); p('t.knock', clamp(0.9 * k, 0.4, 1), 1.05 / Math.max(0.8, k)); return true; case 'chime': if (near) mu.tones('glass', [[0, 3, 7, 10, 12, 15, 19, 22][x % 8]], 0.5, 0, { oct: 1, wet: 0.9 }); return true;
      case 'crank': p('detent', 0.9, 0.7 + 0.5 * k); p('t.tick', 0.6, 0.9 + 0.5 * k); return true; case 'spin': this.spun = k; p('g.sweep', 0.9, 0.8); return true; case 'grind': p('t.grind', 1, 0.86); p('g.tumble', 0.3, 1.2); return true; case 'clack': p('t.tick', 0.9, 0.7); p('whoosh', 0.4, 0.7); return true; case 'clonk': p('t.clonk', 1, 1.05, {}, 9); return true;
      case 'hatch': p('t.iris', 0.7, 1); return true; case 'lay': p('pop', 0.9, 0.6); p('t.spring', 0.34, 1.6); return true; case 'ring': p('t.alarm', 0.9, 1 + 0.04 * ((x ?? 0) % 3)); return true;
      // eleven strokes, and they are the same eleven
      case 'strike': { const gold = x >= 20, n = x % 20; this.p('t.bell', A, gold ? 0.34 : 0.7, 1, 26, { jit: 0, wet: 0.5 }); p(gold ? 't.gold' : 'g.slam', gold ? 0.6 : 0.5, gold ? 1 : 1.25); if (near && !gold) mu.tones('bell', [LOST[n % 11]], 0.62, 0, { oct: 0, len: 2, wet: 0.7 }); return true; } case 'never': mu.hushTill = this.now + 3; return true;
      case 'snap': p('crack', 1, 0.8, {}, 20); p('clang', 0.8, 0.6); p('t.spring', 0.8, 0.8, { delay: 0.05 }); return true;
    }
    return false;
  }
}
