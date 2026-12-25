import { hash1 } from '../core/math';
import { Bank, fileOf } from './bank';
import { score, type Part, type Score, type Track } from './score';

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const HELD = new Set(['strings', 'cello', 'flute', 'reed', 'bamboo', 'horn', 'choir', 'pad', 'brass', 'chorus']), DRY = new Set(['drum']);
/** Instruments are recorded every few semitones and stretched in between. */
const base = (i: string, m: number) => (i === 'drum' ? m : HELD.has(i) ? Math.round(m / 3) * 3 : Math.round((m - 2) / 4) * 4 + 2);
/** How long a struck string goes on once its note is over. */
const RING: Record<string, number> = { piano: 0.16, harp: 0.5, vibes: 0.3, glass: 1.4, bell: 1.4, box: 0.8, celesta: 0.6, bass: 0.09, pluck: 0.1 };
/** How to strike a single note. */
export interface Strike { delay?: number; oct?: number; to?: AudioNode; wet?: number; len?: number }
interface Deck { t: Track; s: Score; tr: number; out: GainNode; wet: GainNode; parts: { p: Part; g: GainNode; lay: GainNode | null; k: number }[]; t0: number; pass: number; over: boolean; el?: HTMLAudioElement; stopAt?: number }
/** Plays scores: one deck at a time, two while one gives way to the other, and short pieces over the top. */
export class Music {
  deck: Deck = null; private old: Deck[] = []; private asked: Track = null; private gen = 0; private keep = new Map<Track, Set<string>>(); lift = 0; warm = 0; fray = 0; /** How far up a clock one is. */ high = 0; /** The second and third act of a very large argument. */ two = 0; three = 0; /** Somebody else has the floor until then. */ hushTill = 0; /** Pieces that may be wanted any moment, by whoever expects them: their notes are not let go of. */ soon: { duel?: Track | null; clock?: Track | null } = {};
  private under: GainNode; private underWet: GainNode; private low = 1;
  constructor(private ctx: BaseAudioContext, private bank: Bank, private dry: AudioNode, private hall: AudioNode) { this.under = ctx.createGain(); this.underWet = ctx.createGain(); this.under.connect(dry); this.underWet.connect(hall); }
  get now(): Track { return this.asked; }
  /** The home note of what is playing, against D. */
  get shift() { const k = this.deck?.s.key ?? 2; return ((k - 2 + 17) % 12) - 5; }
  get scale() { return this.deck?.s.scale ?? [0, 2, 4, 7, 9]; }
  private needs(s: Score, tr: number) { const o = new Set<string>(); for (const p of s.parts) for (const n of p.n) o.add(`i.${p.i}|${base(p.i, n[2] + (p.i === 'drum' ? 0 : tr))}`); return [...o]; }
  prepare(t: Track, tr = 0) { const l = this.needs(score(t), tr); this.keep.set(t, new Set(l.map((k) => `${k}|0`))); return Promise.all(l.map((k) => { const [n, a] = k.split('|'); return this.bank.load(n, +a); })); }
  /** Changes to another piece, or to none. Asking again for what is already playing does nothing. */
  want(t: Track | null, o: { out?: number; in?: number; wait?: number; g?: number } = {}) {
    if (t === this.asked) return; this.asked = t; const id = ++this.gen; if (this.deck) this.drop(this.deck, o.out ?? 2.2); this.deck = null; if (!t) return;
    const soon = this.ctx.currentTime + (o.wait ?? 0), url = fileOf('music', t); void (url ? Promise.resolve() : this.prepare(t)).then(() => { if (id !== this.gen) return; this.deck = this.make(t, 0, Math.max(soon, this.ctx.currentTime + 0.08), o.in ?? 1.6, o.g ?? 1, url); const keep = new Set<string>(); for (const k of [t, 'discovery', this.soon.duel, this.soon.clock, ...this.old.map((d) => d.t)] as Track[]) for (const x of this.keep.get(k) ?? []) keep.add(x); this.bank.forget(keep); });
  }
  make(t: Track, tr: number, t0: number, fade: number, g: number, url: string | null, over = false): Deck {
    const c = this.ctx, s = score(t), out = c.createGain(), wet = c.createGain(); for (const [n, to] of [[out, over ? this.dry : this.under], [wet, over ? this.hall : this.underWet]] as const) { n.gain.setValueAtTime(0.0001, t0 - 0.02 > 0 ? t0 - 0.02 : 0); n.gain.linearRampToValueAtTime(g * s.g, t0 + fade); n.connect(to); }
    const d: Deck = { t, s, tr, out, wet, parts: [], t0, pass: 0, over };
    if (url && 'createMediaElementSource' in c) { const el = new Audio(url); el.loop = !!s.loop; el.crossOrigin = 'anonymous'; (c as AudioContext).createMediaElementSource(el).connect(out); setTimeout(() => void el.play().catch(() => {}), Math.max(0, (t0 - c.currentTime) * 1000)); d.el = el; return d; }
    for (const p of s.parts) { const a = c.createGain(), pan = c.createStereoPanner(), send = c.createGain(); a.gain.value = p.g; pan.pan.value = p.pan; send.gain.value = p.wet * (DRY.has(p.i) ? 0.6 : 0.9); let lay: GainNode = null; if (p.layer) { lay = c.createGain(); lay.gain.value = this[p.layer]; a.connect(lay); lay.connect(pan); } else a.connect(pan); pan.connect(out); pan.connect(send); send.connect(wet); d.parts.push({ p, g: a, lay, k: 0 }); } return d;
  }
  private drop(d: Deck, sec: number) { const t = this.ctx.currentTime; for (const n of [d.out, d.wet]) { n.gain.cancelScheduledValues(t); n.gain.setValueAtTime(Math.max(0.0001, n.gain.value), t); n.gain.setTargetAtTime(0, t, sec / 3.2); } d.stopAt = t + sec * 1.6; this.old.push(d); }
  /** A short piece over everything, in the key of whatever is playing. Resolves to its length in seconds. */
  async sting(t: Track, g = 1) { const tr = this.shift; await this.prepare(t, tr); const d = this.make(t, tr, this.ctx.currentTime + 0.05, 0.02, g, fileOf('music', t), true); this.old.push(d); const sec = (d.s.beats * 60) / d.s.bpm; d.stopAt = d.t0 + sec + 2; this.hushTill = d.t0 + sec * 0.8; return sec; }
  /** One note of a small instrument, on step `n` of the present scale. */
  bell(i: string, n: number, g: number, o: Strike = {}) { const sc = this.scale; this.strike(i, 62 + this.shift + 12 * ((o.oct ?? 1) + Math.floor(n / sc.length)) + sc[((n % sc.length) + sc.length) % sc.length], g, o); }
  /** Notes in semitones from the home note, whatever scale is playing; `when` says at which moments, in seconds, or how far apart. */
  tones(i: string, ns: number[], g: number, when: number | number[] = 0, o: Strike = {}) { ns.forEach((n, k) => this.strike(i, 62 + this.shift + 12 * (o.oct ?? 1) + n, g, { ...o, delay: (o.delay ?? 0) + (typeof when === 'number' ? k * when : when[k]) })); }
  /** Has these notes made, for whoever is going to need them on the dot. */
  fetch(i: string, ns: number[], oct = 1) { for (const n of new Set(ns.map((s) => base(i, 62 + this.shift + 12 * oct + s)))) void this.bank.load('i.' + i, n); }
  /** How many seconds into this piece it is, if it is this piece. */
  at(t: Track): number | null { return this.deck?.t === t ? this.ctx.currentTime - this.deck.t0 : null; }
  /** Somebody has turned the page: everybody goes to second `sec` of what they are playing. */
  jump(sec: number) { const d = this.deck; if (!d || d.el) return; this.drop(d, 0.45); this.deck = this.make(d.t, d.tr, this.ctx.currentTime + 0.03 - sec, 0.02, 1, null); }
  private strike(i: string, m: number, g: number, o: Strike) {
    const b = base(i, m); const go = () => { const t = this.ctx.currentTime + (o.delay ?? 0), k = this.ctx.createGain(); k.gain.value = 1; k.connect(o.to ?? this.dry); const w = this.ctx.createGain(); w.gain.value = o.wet ?? 0.5; k.connect(w); w.connect(this.hall); this.note(i, k, t, o.len ?? 2, m, g * 0.62, 0.03, 0.5); }; if (this.bank.get('i.' + i, b)) go(); else void this.bank.load('i.' + i, b).then(go);
  }
  private note(i: string, out: AudioNode, t: number, len: number, m: number, v: number, a: number, r: number) {
    const c = this.ctx, k = this.bank.get('i.' + i, base(i, m)); if (!k) return; const s = c.createBufferSource(), g = c.createGain(), amp = v ** 1.25; s.buffer = k.b; s.playbackRate.value = i === 'drum' ? 1 : hz(m) / k.f; s.connect(g); g.connect(out); s.onended = () => g.disconnect();
    if (HELD.has(i)) { s.loop = true; const top = t + Math.min(a, len * 0.8); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, top); g.gain.setValueAtTime(amp, Math.max(top, t + len - 0.03)); g.gain.setTargetAtTime(0, Math.max(top, t + len - 0.03), r / 2.6); s.start(t, (hash1(m * 7.3 + t) % 1) * 1.8); s.stop(t + len + r * 2.2); }
    else { const R = RING[i]; g.gain.setValueAtTime(amp, t); s.start(t); const natural = k.b.duration / s.playbackRate.value; if (R && len < natural) { g.gain.setTargetAtTime(0, t + len, R); s.stop(Math.min(t + natural, t + len + R * 5)); } }
  }
  /** Writes the next moments into the audio clock. */
  pump(ahead = 0.6) {
    const c = this.ctx, t = c.currentTime, low = t < this.hushTill ? 0.3 : 1; if (low !== this.low) { this.low = low; for (const n of [this.under, this.underWet]) n.gain.setTargetAtTime(low, t, low < 1 ? 0.12 : 0.7); } for (const d of [this.deck, ...this.old]) { if (!d || d.el) continue; const q = 60 / d.s.bpm, dying = d.stopAt != null && !d.over;
      for (const x of d.parts) { if (x.lay && Math.abs(x.lay.gain.value - this[x.p.layer]) > 0.004) x.lay.gain.setTargetAtTime(this[x.p.layer], t, x.p.layer === 'lift' || x.p.layer === 'warm' ? 0.6 : 0.18); const N = x.p.n; for (;;) { const pass = Math.floor(x.k / N.length), e = N[x.k % N.length]; if (pass && !d.s.loop) break; const w = d.t0 + (pass * d.s.beats + e[0]) * q; if (w > t + ahead || (dying && w > d.stopAt)) break; x.k++; if (w < t - 0.05 || (x.p.layer && this[x.p.layer] < 0.02)) continue; const h = hash1(x.k * 1.7 + e[2]); this.note(x.p.i, x.g, Math.max(t, w + (h - 0.5) * 0.014), e[1] * q, e[2] + (x.p.i === 'drum' ? 0 : d.tr), Math.min(1, e[3] * (0.94 + 0.12 * h)), x.p.a ?? 0, x.p.r ?? 0.2); } } }
    this.old = this.old.filter((d) => { if (d.stopAt > t) return true; d.el?.pause(); d.out.disconnect(); d.wet.disconnect(); return false; });
  }
  get stats() { return { now: this.asked, on: this.deck?.t ?? null, beat: this.deck ? +(((this.ctx.currentTime - this.deck.t0) * this.deck.s.bpm) / 60).toFixed(1) : 0, old: this.old.map((d) => d.t) }; }
}
