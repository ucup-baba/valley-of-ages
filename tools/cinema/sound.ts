/**
 * What the film sounds like. The orchestra, the noises and the two rooms are the game's own; what they play here was written
 * for the pictures. There is one tune in all of it, the waltz of 1899: a music box runs away with it, six ages take a bar
 * each, everybody plays it at once, a giant has it in the minor and in a hurry, and it comes home in time for tea.
 */
import { settings } from '../../src/core/settings';
import { Bank, type Take } from '../../src/audio/bank';
import { Mix, type PlayOpts } from '../../src/audio/mix';
import { Music } from '../../src/audio/music';
import { arp, bars, bass, beat, hold, low, P, pah, shape, tune, up, type Ch, type Note, type Part } from '../../src/audio/notes';
import { triumph } from '../../src/audio/duel';

const SR = 48000, /** Everything is recorded this much late, so that the desk has time to settle. */ LEAD = 0.5;
export interface Heard { id: string; at: number; sec: number; ears: [number, 'p' | 'l' | 'b', string, any][]; cams: number[][] }
let dice = 1; const roll = () => { dice = (dice + 0x6d2b79f5) | 0; let t = Math.imul(dice ^ (dice >>> 15), 1 | dice); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- the desk
/** Eight pairs of hands making sounds, and a list of everything that was ever asked for. */
class Hands {
  private b = Array.from({ length: 8 }, () => new Bank(new OfflineAudioContext(2, SR, SR))); asked = new Set<string>();
  private of(n: string, a: number, v: number) { let h = 7; for (const c of `${n}${a}${v}`) h = (h * 31 + c.charCodeAt(0)) | 0; return this.b[Math.abs(h) % 8]; }
  load(n: string, a = 0, v = 0) { this.asked.add(`${n}|${a}|${v}`); return this.of(n, a, v).load(n, a, v); }
  get(n: string, a = 0, v = 0): Take | null { this.asked.add(`${n}|${a}|${v}`); return this.of(n, a, v).get(n, a, v); }
  /** Until all of it is there. */
  async ready() { await Promise.all([...this.asked].map((k) => { const [n, a, v] = k.split('|'); return this.load(n, +a, +v); })); }
}
const hands = new Hands();
interface Desk { ctx: OfflineAudioContext; mix: Mix; mu: Music; /** What the clock on the desk says at a given second of the film. */ x: (t: number) => number; /** Where the orchestra goes in: straight, and by way of the hall. */ dry: GainNode; wet: GainNode; veil: BiquadFilterNode[] }
/** A piece of the film to be recorded on its own, from a second to a second, with room at the end for it to die away. */
interface Job { from: number; till: number; tail?: number; /** Has to be quiet by then. */ fade?: boolean; play: (d: Desk) => void }
/** Records everything, several pieces at a time, and lays them on top of each other. It is all gone through twice: once to find out what is needed, and once properly. */
const record = async (sec: number, jobs: Job[]): Promise<Float32Array[]> => {
  settings.music = settings.sfx = settings.voice = 1; const T = [performance.now()], lap = () => T.push(performance.now()), out = [0, 1].map(() => new Float32Array(Math.ceil(sec * SR)));
  const open = async (j: Job): Promise<Desk> => {
    const ctx = new OfflineAudioContext(2, Math.ceil((j.till - j.from + (j.tail ?? 4) + LEAD) * SR), SR); Object.defineProperty(ctx, 'state', { get: () => 'running' }); const mix = new Mix(ctx as any, hands as any); mix.master.disconnect(); mix.master.connect(ctx.destination); mix.master.gain.value = 1; await mix.rooms(false);
    const dry = ctx.createGain(), wet = ctx.createGain(), veil = [0, 1].map(() => { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 20000; f.Q.value = 0.5; return f; }); dry.connect(veil[0]); veil[0].connect(mix.musicIn); wet.connect(veil[1]); veil[1].connect(mix.hallIn); return { ctx, mix, mu: new Music(ctx, hands as any, dry, wet), x: (t) => Math.max(0, LEAD + t - j.from), dry, wet, veil };
  };
  for (const j of jobs) { const d = await open(j); dice = 1899; j.play(d); } lap(); await hands.ready(); lap(); const left = [...jobs]; await Promise.all(Array.from({ length: 6 }, async () => { for (let j = left.shift(); j; j = left.shift()) { const d = await open(j); dice = 1899; j.play(d); const b = await d.ctx.startRendering(), skip = Math.round(LEAD * SR), at = Math.round(j.from * SR); for (const [c, o] of out.entries()) { const y = b.getChannelData(c); const n = y.length - skip, end = Math.round((j.till - j.from) * SR); for (let i = 0; i < n && at + i < o.length; i++) o[at + i] += y[skip + i] * (i < end || !j.fade ? 1 : (1 - (i - end) / (n - end)) ** 2); } } })); lap();
  console.log(`${sec.toFixed(1)} s in ${jobs.length} pieces: ${T.slice(1).map((t, i) => ((t - T[i]) / 1000).toFixed(1)).join(' + ')} s, ${hands.asked.size} sounds`); return out;
};

// ---------------------------------------------------------------- the music stand
interface Where { /** Second of the film at which beat 0 falls. */ at: number; bpm: number; g?: number; /** Semitones; may change on the way. */ tr?: number | ((t: number) => number); /** For music that cannot keep time. */ when?: (b: number) => number; loose?: number }
const lay = (d: Desk, parts: Part[], o: Where) => {
  const q = 60 / o.bpm, when = o.when ?? ((b: number) => o.at + b * q); for (const p of parts) {
    const a = d.ctx.createGain(), pan = d.ctx.createStereoPanner(), send = d.ctx.createGain(); a.gain.value = p.g * (o.g ?? 1); pan.pan.value = p.pan; send.gain.value = p.wet * (p.i === 'drum' ? 0.6 : 0.9); a.connect(pan); pan.connect(d.dry); pan.connect(send); send.connect(d.wet);
    for (const [b, l, m, v] of p.n) { const h = roll(), t = when(b), tr = p.i === 'drum' ? 0 : typeof o.tr === 'function' ? o.tr(t) : (o.tr ?? 0); (d.mu as any).note(p.i, a, d.x(t + (h - 0.5) * (o.loose ?? 0.01)), Math.max(0.05, when(b + l) - t), m + tr, Math.min(1, v * (0.95 + 0.1 * h)), p.a ?? 0, p.r ?? 0.2); }
  }
};
const lift = (n: Note[], tr: number): Note[] => n.map(([t, l, m, v]) => [t, l, m + tr, v]);
/** Louder and louder, or the other way round. */
const grow = (n: Note[], a: number, b: number): Note[] => { const t0 = Math.min(...n.map((x) => x[0])), t1 = Math.max(...n.map((x) => x[0])); return n.map(([t, l, m, v]) => [t, l, m, v * (a + (b - a) * ((t - t0) / (t1 - t0 || 1)))]); };
const rollOf = (m: number, a: number, b: number, st: number, v0: number, v1: number): Note[] => Array.from({ length: Math.round((b - a) / st) }, (_, i, k = i / Math.round((b - a) / st)): Note => [a + i * st, 0.2, m, v0 + (v1 - v0) * k * k]);
/** Something one feels in the chair. */
const boom = (d: Desk, t: number, g: number, f0 = 74, f1 = 31, T = 0.55) => { const c = d.ctx, o = c.createOscillator(), a = c.createGain(), s = d.x(t); o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + T * 0.8); a.gain.setValueAtTime(0, s); a.gain.linearRampToValueAtTime(g, s + 0.006); a.gain.setTargetAtTime(0, s + 0.03, T); o.connect(a); a.connect(d.dry); o.start(s); o.stop(s + T * 7); };
let hush: AudioBuffer = null; const hiss = () => { if (!hush) { hush = new AudioBuffer({ length: SR * 4, sampleRate: SR, numberOfChannels: 2 }); for (let c = 0; c < 2; c++) { const x = hush.getChannelData(c); let s = 77 + c; for (let i = 0; i < x.length; i++) { s = (Math.imul(s, 1103515245) + 12345) | 0; x[i] = (s >>> 8) / 8388608 - 1; } } } return hush; };
/** Air on its way to something: up into a blow, or down after one. */
const sweep = (d: Desk, t0: number, t1: number, g: number, f0: number, f1: number, o: { q?: number; fall?: boolean; end?: number } = {}) => { const c = d.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(), x = d.x(t0), y = d.x(t1); s.buffer = hiss(); s.loop = true; f.type = 'bandpass'; f.Q.value = o.q ?? 1.1; f.frequency.setValueAtTime(f0, x); f.frequency.exponentialRampToValueAtTime(f1, y); a.gain.setValueAtTime(o.fall ? g : 0.0008, x); a.gain.exponentialRampToValueAtTime(o.fall ? 0.0008 : g, y); a.gain.linearRampToValueAtTime(0, y + (o.end ?? 0.03)); s.connect(f); f.connect(a); a.connect(d.dry); const w = c.createGain(); w.gain.value = 0.3; a.connect(w); w.connect(d.wet); s.start(x); s.stop(y + 0.2); };
/** A cymbal played backwards, over at `t`. */
const back = (d: Desk, t: number, g: number, rate = 1) => { const k = hands.get('i.drum', 49); if (!k) return; const c = d.ctx, b = new AudioBuffer({ length: k.b.length, sampleRate: k.b.sampleRate, numberOfChannels: k.b.numberOfChannels }), s = c.createBufferSource(), a = c.createGain(); for (let ch = 0; ch < k.b.numberOfChannels; ch++) b.copyToChannel(k.b.getChannelData(ch).slice().reverse(), ch); s.buffer = b; s.playbackRate.value = rate; a.gain.value = g; s.connect(a); a.connect(d.dry); const w = c.createGain(); w.gain.value = 0.4; a.connect(w); w.connect(d.wet); const from = d.x(t) - b.duration / rate; s.start(Math.max(0, from), Math.max(0, -from) * rate); };
/** A held note that is not staying where it is. */
const slide = (d: Desk, i: string, t0: number, t1: number, m0: number, m1: number, v0: number, v1: number, pan = 0, wet = 0.3) => { const b = Math.round(m0 / 3) * 3, k = hands.get('i.' + i, b); if (!k) return; const c = d.ctx, s = c.createBufferSource(), a = c.createGain(), p = c.createStereoPanner(), w = c.createGain(), hz = (m: number) => (440 * 2 ** ((m - 69) / 12)) / k.f, x = d.x(t0), y = d.x(t1); s.buffer = k.b; s.loop = true; s.playbackRate.setValueAtTime(hz(m0), x); s.playbackRate.exponentialRampToValueAtTime(hz(m1), y); a.gain.setValueAtTime(0.0008, x); a.gain.exponentialRampToValueAtTime(Math.max(0.001, v0), x + Math.min(0.2, (t1 - t0) * 0.3)); a.gain.exponentialRampToValueAtTime(Math.max(0.001, v1), y); a.gain.linearRampToValueAtTime(0, y + 0.04); p.pan.value = pan; w.gain.value = wet; s.connect(a); a.connect(p); p.connect(d.dry); p.connect(w); w.connect(d.wet); s.start(x, roll()); s.stop(y + 0.1); };

// ---------------------------------------------------------------- the tune, in all its clothes
const A1 = 'D5:2 A4 B4 D5 E5 F#5:2 E5 D5:3 B4 C#5 D5 A4:2 F#4 G4 A4 B4 A4:3', cA1 = bars('D G D/F# Bm7 G D/F# Em7 A');
const A2 = 'D5:2 A4 B4 D5 E5 F#5:2 A5 G5:2 F#5 E5:1.5 F#5:.5 G5 F#5 D5 B4 A4 D5 C#5 D5:3', cA2 = bars('D G D/F# Em7 A7/C# Bm7 A7sus4 D');
const HOME = 'B4 D5 G5 F#5:2 A5 G5 F#5 E5 D5:3', cHOME = bars('G D/F# A7sus4 D');
const TE = 'D4:1.5 A3:.5 Bb3:.5 C4:.5 D4 F4:1.5 E4:.5 D4:2 E4:1.5 C4:.5 D4:.5 E4:.5 G4 F4 E4 D4:2 G4:1.5 D4:.5 F4:.5 G4:.5 Bb4 A4:1.5 G4:.5 F4:2 E4 F4 G4 C#5 D5:4';
const AC = [0, 3, 6], stabs = (cs: Ch[], at: number, lo: number, n: number, v: number, l = 0.7): Note[] => cs.flatMap((h, k) => AC.flatMap((i) => up(h, lo, n, h.h).map((m): Note => [at + k * 4 + i / 2, l, m, i ? v * 0.8 : v])));

/** Beats 0 to 30 of a music box whose spring has been wound by a time machine: steady for twelve, and after that nobody is in charge. */
const LN = 1.9036, runaway = (b: number) => (b <= 12 ? 0.8 * b : 9.6 + (4.8 * Math.log(1 + ((b - 12) * 0.8 * LN) / 4.8)) / LN);
const box = (d: Desk) => {
  const cs = [...bars('D D'), ...cA1], tr = (t: number) => (t < 9.6 ? 0 : 5 * ((t - 9.6) / 4.8) ** 2), o: Where = { at: 0, bpm: 75, when: runaway, tr, g: 1.05, loose: 0.006 };
  lay(d, [P('box', 0.6, 0.06, 0.4, [...grow(shape(tune(6, A1, 0.6, 12), 24), 0.9, 1.2), /* the tea is too hot */ ...tune(8, 'Bb4:.4', 0.5, 12)]), P('harp', 0.44, -0.22, 0.34, arp(0, cs.slice(0, 8), 3, '0 2 4', 1, 45, 0.42, 3)), P('pad', 0.3, 0, 0.5, hold(0, cs.slice(0, 5), 3, 54, 3, 0.4), { a: 1, r: 1.6 }), P('drum', 0.12, 0.3, 0.12, [...beat(0, 4, 3, '46:0 46:1:.6 46:2:.7', 0.5), ...beat(12, 6, 3, '46:0 46:.5:.5 46:1:.7 46:1.5:.5 46:2:.7 46:2.5:.5', 0.8)])], o);
  lay(d, [P('piano', 0.5, 0, 0.2, grow(tune(18, 'D3 D3 D3 D3 D3 D3 E3 E3 E3 E3 E3 E3', 0.6), 0.5, 1.3)), P('strings', 0.36, 0.2, 0.3, grow(cs.slice(4).flatMap((c, k) => up(c, 62, 3, c.h).flatMap((m) => [0, 1, 2].map((i): Note => [12 + k * 3 + i, 0.5, m, 0.5]))), 0.1, 1.1), { a: 0.02, r: 0.08 })], o);
  for (const [i, m] of [57, 61, 64, 67].entries()) slide(d, 'strings', 11.9, 14.36, m, m + 9, 0.012, 0.16, (i - 1.5) * 0.4); sweep(d, 12.2, 14.38, 0.36, 300, 7000); back(d, 14.38, 0.5); boom(d, 14.4, 0.95, 96, 28, 0.8);
  // what is left of it comes down again, in no particular order
  const bits: Note[] = []; for (let i = 0, t = 0.12; i < 15; i++) { bits.push([t, 0.6, 74 + Math.round(roll() * 21) - i * 0.9 + (roll() - 0.5) * 0.8, 0.62 * (1 - i / 19)]); t += 0.045 + 0.012 * i * (0.6 + roll()); } lay(d, [P('box', 0.6, 0.1, 0.5, bits)], { at: 14.4, bpm: 60, g: 1.3 }); lay(d, [P('box', 0.6, 0.1, 0.5, [[0, 0.7, 80.7, 0.42], [0.62, 0.7, 80.4, 0.3], [1.3, 0.9, 80.1, 0.2]])], { at: 15.95, bpm: 60, g: 1.3 });
};

/** One valley, six ages: a bar of the tune for each, on whatever they had to play it on. A hundred to the minute, three in a bar. */
const ages = (d: Desk) => {
  const c = bars('D G D/F# Bm7 Em7 A7'), one = (k: number) => [c[k]], o: Where = { at: 18, bpm: 100, g: 1 };
  lay(d, [
    P('bass', 0.52, 0, 0.08, grow(bass(0, c, 3, 36, 0.66, [[0, 2.4, 0]]), 0.8, 1.15)), P('piano', 0.42, 0.1, 0.16, [...pah(0, one(0), 55, 0.42), ...pah(3, one(1), 55, 0.3)]),
    P('piano', 0.62, -0.12, 0.2, tune(0, 'D5:2 A4', 0.74)), P('reed', 0.34, -0.3, 0.28, tune(0, 'D5:2 A4', 0.62), { a: 0.05, r: 0.16 }),
    P('glass', 0.56, 0.2, 0.55, [...tune(3, 'B5 D6 E6', 0.62), ...arp(3, one(1), 3, '3 5 4 6 5 7', 0.5, 67, 0.3, 1.4)]), P('celesta', 0.44, -0.2, 0.4, tune(3, 'B5 D6 E6', 0.6)), P('choir', 0.4, 0, 0.6, [...hold(3, one(1), 3, 62, 3, 0.4), ...hold(12, one(4), 3, 64, 3, 0.56)], { a: 0.12, r: 0.5 }),
    P('bamboo', 0.62, 0.1, 0.4, tune(6, 'F#5:2 E5', 0.76), { a: 0.03, r: 0.2 }), P('marimba', 0.66, -0.26, 0.2, arp(6, one(2), 3, '0 2 1 3 2 4', 0.5, 50, 0.66)), P('kalimba', 0.5, 0.34, 0.3, arp(6, one(2), 3, '4 5 . 6 5 4', 0.5, 62, 0.56)), P('drum', 0.5, 0, 0.18, beat(6, 1, 3, '36:0 38:1 40:1.5:.6 36:2 38:2.5:.7', 0.76)),
    P('vibes', 0.56, -0.1, 0.32, [...tune(9, 'D5:3', 0.74), ...up(c[3], 59, 3, c[3].h).map((m): Note => [9, 2.6, m, 0.4])]), P('pluck', 0.5, 0.36, 0.26, arp(9, one(3), 3, '0 2 4 5 4 2 3 5 6 5 4 2', 0.25, 54, 0.56, 0.3)), P('pluck', 0.34, -0.42, 0.3, arp(9, one(3), 3, '5 . 6 . 7 .', 0.5, 66, 0.5)), P('drum', 0.4, 0, 0.12, beat(9, 1, 3, '36:0 42:.5:.6 36:1 42:1.5:.6 36:2 42:2.25:.4 42:2.5:.7', 0.7)),
    P('harp', 0.56, -0.3, 0.4, arp(12, one(4), 3, '0 2 4 5 6 7 8 7 6 5 4 6', 0.25, 50, 0.56, 0.9)), P('celesta', 0.5, 0.3, 0.44, tune(12, 'E6 F#6 G6', 0.66)),
    P('horn', 0.52, -0.3, 0.4, tune(15, 'A4:3', 0.76), { a: 0.05, r: 0.3 }), P('bell', 0.4, 0.2, 0.6, tune(15, 'A3:3', 0.6)), P('strings', 0.5, 0.2, 0.34, grow(tune(15, 'A4:.25 B4:.25 C#5:.25 D5:.25 E5:.25 F#5:.25 G5:.25 A5:.25 B5:.25 C#6:.25 D6:.25 E6:.25', 0.8), 0.6, 1.1), { a: 0.012, r: 0.06 }),
    // and a good many people underneath, who have been waiting for this
    P('strings', 0.42, 0.1, 0.4, grow(tune(0, 'D5:2 A4 B4 D5 E5 F#5:2 E5 D5:3 E5 F#5 G5 A5:3', 0.8), 0.3, 1), { a: 0.06, r: 0.2 }), P('strings', 0.34, -0.1, 0.4, grow(hold(0, c, 3, 57, 3, 0.7), 0.3, 0.9), { a: 0.2, r: 0.4 }),
    P('cello', 0.42, -0.24, 0.2, grow(c.slice(2).flatMap((h, k) => Array.from({ length: 6 }, (_, i): Note => [6 + k * 3 + i / 2, 0.32, low(h, 38) + (i % 2 ? 12 : i === 2 ? 7 : 0), i % 2 ? 0.44 : 0.62])), 0.6, 1.25), { a: 0.012, r: 0.05 }),
    P('drum', 0.6, 0, 0.3, [[0, 2, 50, 0.5], [3, 2, 50, 0.56], [6, 2, 50, 0.66], [9, 2, 50, 0.72], [12, 2, 50, 0.8], [15, 2, 50, 0.9], ...rollOf(50, 16, 18, 0.25, 0.2, 0.8)]), P('drum', 0.42, 0.1, 0.24, rollOf(39, 15, 18, 0.125, 0.08, 0.8)),
  ], o); for (const [i, t] of [19.8, 21.6, 23.4, 25.2, 27].entries()) { back(d, t, 0.2 + 0.03 * i, 1.7); boom(d, t, 0.34 + 0.05 * i, 80, 40, 0.24); } sweep(d, 26.6, 28.78, 0.3, 260, 6400); back(d, 28.78, 0.5);
};

/** Everybody, at last. Twelve bars: over the valley, along it, under it, and home by way of the lake. */
const waltz = (d: Desk) => {
  const c = [...cA2, ...cHOME], all = `${A2} ${HOME}`, o: Where = { at: 28.8, bpm: 100, g: 1 }, bar = (k: number) => k * 3, but = (n: Note[], ...no: number[]) => n.filter(([t]) => !no.includes(Math.floor(t / 3 + 1e-6)));
  lay(d, [
    P('strings', 0.6, 0.2, 0.38, shape(tune(0, all, 0.88, 12), 12), { a: 0.03, r: 0.2 }), P('strings', 0.54, -0.1, 0.38, shape(tune(0, all, 0.84), 12), { a: 0.03, r: 0.2 }), P('brass', 0.5, -0.24, 0.34, but(shape(tune(0, all, 0.72, -12), 12), 7, 9), { a: 0.03, r: 0.18 }),
    P('horn', 0.34, -0.36, 0.4, [...tune(0, 'F#4:3 G4:3 A4:3 B4:3 A4:3 F#4:3 E4:3 F#4:3', 0.66), ...tune(24, 'D4:3 A4:3 G4:3 F#4:3', 0.62)], { a: 0.06, r: 0.3 }), P('chorus', 0.3, 0, 0.55, [...hold(0, c.slice(0, 5), 3, 62, 3, 0.5), ...hold(18, c.slice(6, 8), 3, 62, 3, 0.56), ...hold(30, c.slice(10), 3, 62, 3, 0.56)], { a: 0.1, r: 0.5 }),
    P('strings', 0.24, 0.1, 0.4, hold(0, c, 3, 57, 3, 0.5), { a: 0.1, r: 0.4 }), P('bass', 0.56, 0, 0.08, bass(0, c, 3, 36, 0.76, [[0, 1.8, 0]])), P('piano', 0.44, 0.1, 0.16, but(pah(0, c, 55, 0.5), 5, 7)), P('cello', 0.34, -0.24, 0.24, but(c.flatMap((h, k) => Array.from({ length: 6 }, (_, i): Note => [k * 3 + i / 2, 0.32, low(h, 38) + (i % 2 ? 12 : i === 2 ? 7 : 0), i % 2 ? 0.42 : 0.6])), 5, 7), { a: 0.012, r: 0.05 }),
    P('harp', 0.5, 0.34, 0.34, [...arp(0, c, 3, '0 2 4 6 4 2', 0.5, 50, 0.5), ...arp(15, [c[5]], 3, '0 1 2 3 4 5 6 7 8 9 8 7', 0.25, 50, 0.6, 0.8), ...arp(30, c.slice(10), 3, '0 2 4 5 6 7 8 9 8 7 6 5', 0.25, 50, 0.5, 0.8)]), P('celesta', 0.36, -0.4, 0.42, arp(0, c, 3, '3 5 4 6 5 7', 0.5, 69, 0.44)),
    P('drum', 0.62, 0, 0.26, but(c.flatMap((_, k): Note[] => [[k * 3, 2, 50, k % 4 ? 0.62 : 0.86], [k * 3, 0.4, 35, 0.5]]), 5, 7)), P('drum', 0.32, 0.12, 0.2, but(beat(0, 12, 3, '39:1:.6 39:2:.7 39:2.5:.36 42:0:.5 42:.5:.3 42:1.5:.3', 0.6), 5, 7, 11)), P('drum', 0.36, 0.1, 0.34, [[0, 2, 49, 0.9], [12, 2, 49, 0.5], [24, 2, 49, 0.76], [33, 2, 49, 0.5]]),
    // the ones who come and go: something large, a town, the bottom of the sea, a fish
    P('brass', 0.5, 0.2, 0.3, [...tune(bar(4), 'A2:1 A2:1 C#3:1', 0.76), ...tune(bar(4), 'E3:1 E3:1 G3:1', 0.6)], { a: 0.02, r: 0.12 }), P('flute', 0.4, 0.26, 0.4, tune(bar(5), 'F#5:.5 A5:.5 B5:.5 D6:.5 E6:.5 F#6:.5', 0.66), { a: 0.03, r: 0.2 }), P('pluck', 0.42, 0.36, 0.26, arp(bar(6), [c[6]], 3, '0 2 4 5 4 2 3 5 6 5 4 2', 0.25, 57, 0.56, 0.3)), P('vibes', 0.6, -0.1, 0.4, [...arp(bar(7), [c[7]], 3, '0 2 4 3 5 4', 0.5, 62, 0.6, 1.6)]), P('choir', 0.44, 0, 0.7, hold(bar(7), [c[7]], 3, 62, 3, 0.6), { a: 0.1, r: 0.6 }),
    P('reed', 0.5, -0.3, 0.26, tune(bar(9), 'F#5:.5 G5:.5 F#5:.5 E5:.5 F#5:.5 A5:.5', 0.74), { a: 0.02, r: 0.08 }), P('pluck', 0.5, 0.2, 0.2, tune(bar(9), 'D4:.5 -:.5 F#4:.5 -:.5 A4:.5 -:.5', 0.66)), P('celesta', 0.5, 0.2, 0.44, tune(bar(11), '-:1 A5:.25 B5:.25 D6:.25 E6:.25 F#6:.25 A6:.25 D7:.5', 0.6)),
  ], o);
  boom(d, 28.8, 0.7, 84, 34, 0.5); boom(d, 43.2, 0.4, 80, 38, 0.4); boom(d, 48.6, 0.36, 80, 38, 0.4); back(d, 43.18, 0.3, 1.5); back(d, 48.58, 0.3, 1.5); sweep(d, 47.6, 49.4, 0.12, 500, 5200);
};

/** On tiptoe, past something asleep. */
const tiptoe = (d: Desk) => {
  // a note for every step of the tiptoeing; the eighth foot comes down on a twig
  const feet = [0.35, 0.82, 1.3, 1.77, 2.21, 2.6, 3.08], tip = [50, 53, 52, 56, 57, 53, 52], on = (up: number, v: number): Note[] => feet.map((t, i): Note => [t, i === 6 ? 0.3 : 0.36, tip[i] + up, v]);
  lay(d, [P('pluck', 0.7, -0.14, 0.36, on(0, 0.66)), P('marimba', 0.5, 0.24, 0.34, on(12, 0.56)), P('bass', 0.5, 0.1, 0.2, on(-12, 0.6)), P('reed', 0.3, 0.3, 0.4, [[2.21, 0.12, 69, 0.4]], { a: 0.03, r: 0.1 })], { at: 50.4, bpm: 60, g: 1.15 });
  lay(d, [P('cello', 0.34, -0.2, 0.4, grow([[0, 3.2, 38, 0.36], [0, 3.2, 26, 0.4]], 1, 1), { a: 1.1, r: 0.3 })], { at: 50.7, bpm: 60, g: 1 });
  // one eye, and then the rest
  lay(d, [P('bell', 0.3, 0.2, 0.7, tune(0, 'G#5:2', 0.4)), P('glass', 0.34, -0.3, 0.7, [[0, 2, 86, 0.4], [0.05, 2, 87, 0.34]]), P('cello', 0.4, -0.2, 0.4, [[0, 1.7, 26, 0.6], [0, 1.7, 38, 0.5], [0.4, 1.3, 39, 0.36]], { a: 0.5, r: 0.4 })], { at: 55.2, bpm: 60, g: 1.15 });
  for (const [i, m] of [38, 45, 50, 53, 57, 62, 63].entries()) slide(d, i < 3 ? 'cello' : 'strings', 56.4, 58.34, m, m + (i % 2 ? 1.6 : 2.4), 0.03, i < 3 ? 0.24 : 0.17, (i - 3) * 0.2, 0.4); for (const [i, m] of [50, 57, 62].entries()) slide(d, 'chorus', 56.9, 58.34, m, m + 2, 0.01, 0.2, (i - 1) * 0.5, 0.6);
  lay(d, [P('drum', 0.7, 0, 0.3, rollOf(50, 0, 1.94, 0.11, 0.06, 0.9))], { at: 56.4, bpm: 60 }); sweep(d, 56.9, 58.3, 0.24, 200, 3000); back(d, 58.36, 0.55);
};

/** The same tune, in the minor and in a hurry. Eleven bars at a hundred and fifty, one for each disagreement. */
const duel = (d: Desk) => {
  const c = bars('Dm Dm Bb C Dm Gm Bb A7 Dm Gm A7'), b = (k: number) => k * 4, n = c.length, full = c.slice(1, 10), run: Note[] = c.slice(1, 10).flatMap((h, k) => { const r = low(h, 38), five = h.t.includes((r + 7) % 12) ? 7 : 12; return Array.from({ length: 8 }, (_, i): Note => [b(k + 1) + i / 2, 0.32, AC.includes(i) ? r : i % 2 ? r + 12 : r + five, AC.includes(i) ? 0.74 : 0.44]); });
  const skins: Note[] = [[0, 2, 50, 1], [1.5, 1, 50, 0.7], [3, 1, 50, 0.8], [3.5, 0.2, 40, 0.5], [3.75, 0.2, 40, 0.6]]; for (let k = 1; k < 10; k++) { const t = b(k); skins.push([t, 0.3, 50, 0.9]); for (const i of AC) skins.push([t + i / 2, 0.3, 35, i ? 0.66 : 0.86]); for (const i of [1, 2, 4, 5, 7]) skins.push([t + i / 2, 0.2, 37, i === 4 ? 0.46 : 0.24]); if (k % 4 === 0) for (let i = 0; i < 6; i++) skins.push([t + 2.5 + i / 4, 0.2, i > 3 ? 35 : 40, 0.3 + i * 0.1]); }
  const snare: Note[] = Array.from({ length: 6 }, (_, k) => [0, 0.5, 0.75, 1, 1.5, 1.75, 2, 2.5, 2.75, 3, 3.25, 3.5, 3.75].map((t, i): Note => [b(k + 4) + t, 0.2, 39, t === 1 || t === 3 ? 0.84 : 0.34 + 0.1 * (i % 2)])).flat(), one = (k: number) => [c[k]], end = tune(b(9), 'D5:.5 E5:.5 F5:.5 G5:.5 Bb5:2', 0.8), last = tune(b(10), 'C#5 E5 G5 Bb5', 0.9);
  lay(d, [
    P('drum', 0.7, 0, 0.24, skins), P('drum', 0.44, 0.16, 0.2, snare), P('drum', 0.36, 0.1, 0.34, [0, 1, 5, 8, 9].map((k): Note => [b(k), 2, 49, k ? 0.7 : 1])), P('cello', 0.46, -0.22, 0.18, run, { a: 0.01, r: 0.05 }), P('bass', 0.56, 0, 0.06, [...tune(0, 'D2:1.5 D2:1.5 A2:1', 0.9), ...bass(b(1), full, 4, 28, 0.78, [[0, 1.3, 0], [1.5, 1.2, 0], [3, 0.9, 7]])]),
    P('brass', 0.56, -0.24, 0.36, [...tune(0, 'D3:1.4 -:.1 D3:1.4 -:.1 A3:1', 0.9), ...tune(0, 'D4:1.4 -:.1 F4:1.4 -:.1 E4:1', 0.8), ...shape(tune(b(1), TE, 0.78), 16), ...lift(end, -12)], { a: 0.025, r: 0.16 }), P('horn', 0.46, -0.36, 0.4, [...tune(0, 'A2:1.4 -:.1 D3:1.4 -:.1 C#3:1', 0.8), ...lift(shape(tune(b(1), TE, 0.62), 16), -12), ...lift(end, -24)], { a: 0.05, r: 0.24 }),
    P('strings', 0.34, 0.22, 0.32, stabs(full, b(1), 57, 3, 0.5), { a: 0.012, r: 0.1 }), P('strings', 0.46, 0.3, 0.36, [...lift(shape(tune(b(1), TE, 0.7), 16), 12), ...end], { a: 0.03, r: 0.16 }), P('strings', 0.36, 0.4, 0.3, arp(b(5), c.slice(5, 10), 4, '0 1 2 3 2 1 0 1 2 3 4 3 2 1 0 1', 0.25, 69, 0.56, 0.22), { a: 0.008, r: 0.04 }),
    P('chorus', 0.42, 0, 0.55, [...hold(b(3), c.slice(3, 8), 4, 57, 3, 0.5), ...shape(tune(b(8), 'D5:4', 0.8), 16), ...end, ...lift(end, -5)], { a: 0.06, r: 0.3 }), P('brass', 0.44, 0.1, 0.36, tune(b(5), 'Bb4:4 D5:4 C#5:4 D5:4', 0.66), { a: 0.05, r: 0.24 }), P('bell', 0.36, 0.3, 0.6, [0, 1, 3, 5, 7, 8, 9].map((k): Note => [b(k), 5, low(c[k], 50), 0.6])),
    // each to his own
    P('marimba', 0.56, -0.3, 0.2, arp(b(1), one(1), 4, '0 2 1 3 2 1 4 2', 0.5, 52, 0.7)), P('bamboo', 0.5, 0.14, 0.5, tune(b(1), 'D5:3 A5:1', 0.7), { a: 0.04, r: 0.2 }), P('kalimba', 0.46, 0.36, 0.3, arp(b(2), one(2), 4, '4 5 6 5 4 5 7 6', 0.5, 62, 0.6)), P('drum', 0.4, 0.34, 0.2, beat(b(1), 2, 4, '46:.5 46:1 46:2 46:2.5 46:3.5', 0.5)),
    P('glass', 0.5, 0.38, 0.5, arp(b(3), one(3), 4, '4 5 6 7 6 5 7 8', 0.5, 72, 0.6, 1.2)), P('choir', 0.46, 0, 0.7, [...hold(b(3), one(3), 4, 60, 3, 0.6), ...hold(b(7), one(7), 4, 64, 3, 0.6)], { a: 0.1, r: 0.5 }), P('piano', 0.6, 0.1, 0.2, [...[0.5, 1.5, 2.5, 3.5].flatMap((t) => up(c[4], 57, 3, c[4].h).map((m): Note => [b(4) + t, 0.4, m, 0.56])), ...tune(b(5), 'G2:1 D3:1 G2:1 D3:1', 0.6)]), P('reed', 0.5, 0.3, 0.26, tune(b(4), 'F5 E5 D5:2', 0.74), { a: 0.02, r: 0.08 }),
    P('pluck', 0.46, 0.36, 0.26, arp(b(5), c.slice(5, 7), 4, '0 3 1 4 2 5 3 4 0 3 1 4 2 5 6 5', 0.25, 55, 0.6, 0.3)), P('drum', 0.46, 0, 0.1, beat(b(5), 2, 4, '36:0 42:.5:.7 36:1 42:1.5:.7 36:2 42:2.5:.7 36:3 42:3.5:.7 42:.25:.3 42:1.25:.3 42:2.25:.3 42:3.25:.3', 0.66)), P('harp', 0.56, -0.3, 0.36, arp(b(7), one(7), 4, '0 2 4 5 6 7 8 9 8 7 6 5 6 7 8 9', 0.25, 50, 0.6, 0.8)), P('celesta', 0.5, 0.38, 0.4, arp(b(7), one(7), 4, '5 7 6 8 7 9 8 7', 0.5, 68, 0.56)), P('piano', 0.62, 0, 0.3, stabs(c.slice(8, 10), b(8), 26, 2, 0.8, 1.3)),
    // four blows, and then nobody says a word
    ...(['brass', 'strings', 'chorus'] as const).map((i, k) => P(i, 0.56, [-0.2, 0.2, 0][k], 0.36, [...last, ...lift(last, -12), ...(k ? [] : lift(last, -24))].map(([t, , m, v]): Note => [t, 0.7, m, v]), { a: 0.015, r: 0.08 })), P('piano', 0.6, 0, 0.3, [0, 1, 2, 3].flatMap((i): Note[] => [[b(10) + i, 0.8, 33, 0.8], [b(10) + i, 0.8, 45, 0.8]])), P('drum', 0.76, 0, 0.26, [0, 1, 2, 3].flatMap((i): Note[] => [[b(10) + i, 0.8, 50, 0.8 + i * 0.06], [b(10) + i, 0.3, 35, 0.8], [b(10) + i + 0.5, 0.2, 40, 0.5], [b(10) + i + 0.75, 0.2, 40, 0.6]])), P('drum', 0.32, 0.1, 0.3, [[b(10), 1, 49, 0.6], [b(10) + 2, 1, 49, 0.7]]), P('drum', 0.44, 0.16, 0.2, rollOf(39, b(10), b(n), 0.25, 0.3, 0.9)),
  ], { at: 58.4, bpm: 150, g: 1.02, loose: 0.006 }); boom(d, 58.4, 0.95, 90, 30, 0.7); for (const [i, t] of [60, 63.2, 64.8, 68, 69.6, 71.2].entries()) boom(d, t, 0.4 + 0.03 * i, 84, 38, 0.24); back(d, 71.18, 0.34, 1.6); sweep(d, 73.2, 75.98, 0.26, 300, 6400);
};

/** A look, a leap, and the lid on the teapot. */
const verdict = (d: Desk) => {
  boom(d, 76.02, 0.4, 60, 30, 0.7); lay(d, [P('glass', 0.4, 0.2, 0.8, [[0.1, 3, 81, 0.34], [0.14, 3, 86, 0.3]]), P('strings', 0.3, 0.1, 0.5, [[0.2, 1.4, 81, 0.3]], { a: 0.8, r: 0.2 })], { at: 76, bpm: 60, g: 1 });
  // up …
  lay(d, [P('strings', 0.54, 0.2, 0.34, grow(tune(0, 'D4 E4 F4 G4 A4 Bb4 C#5 D5 E5 F5 G5 A5 Bb5 C#6 D6 E6', 0.86), 0.6, 1.1), { a: 0.01, r: 0.05 }), P('harp', 0.5, -0.3, 0.4, grow(tune(0, 'D3 F3 A3 C#4 D4 F4 A4 C#5 D5 F5 A5 C#6 D6 F6 A6 C#7', 0.7), 0.6, 1.1)), P('drum', 0.6, 0, 0.26, rollOf(50, 0, 16, 1, 0.2, 0.9))], { at: 77.6, bpm: (16 * 60) / 0.88, g: 1.05 }); sweep(d, 77.5, 78.5, 0.22, 400, 5200); back(d, 78.5, 0.34, 1.8);
  // … where it is very quiet, and there is the sun …
  lay(d, [P('choir', 0.62, 0, 0.8, [[0, 1.45, 62, 0.66], [0, 1.45, 66, 0.66], [0, 1.45, 69, 0.66], [0, 1.45, 74, 0.6]], { a: 0.06, r: 0.5 }), P('strings', 0.34, 0.1, 0.6, [[0, 1.45, 78, 0.5], [0, 1.45, 81, 0.5]], { a: 0.1, r: 0.4 }), P('box', 0.6, 0.06, 0.6, tune(0.06, 'D6:.5 A5:.25 B5:.25 D6:.25 E6:.25', 0.62)), P('bell', 0.36, 0.2, 0.7, [[0, 2, 74, 0.5]])], { at: 78.52, bpm: 60, g: 0.36 });
  // … and down.
  for (const [i, m] of [86, 81, 74, 69].entries()) slide(d, 'strings', 80, 80.76, m, m - 21, 0.12, 0.2, (i - 1.5) * 0.4); sweep(d, 79.98, 80.78, 0.5, 7000, 240, { q: 0.8 }); lay(d, [P('drum', 0.7, 0, 0.24, rollOf(50, 0, 0.76, 0.076, 0.3, 1)), P('drum', 0.4, 0.1, 0.24, rollOf(39, 0, 0.76, 0.05, 0.1, 0.9))], { at: 80, bpm: 60 }); back(d, 80.78, 0.6, 2.2);
  const big = (t: number, v: number, l: number, hi: number[]): Part[] => [P('brass', 0.56, -0.2, 0.44, [50, 57, 62, 66].map((m): Note => [t, l, m, v]), { a: 0.015, r: 1 }), P('horn', 0.46, 0.3, 0.46, [38, 45, 50].map((m): Note => [t, l, m, v]), { a: 0.02, r: 1 }), P('strings', 0.46, 0.1, 0.46, hi.map((m): Note => [t, l, m, v * 0.9]), { a: 0.02, r: 1.2 }), P('chorus', 0.46, 0, 0.6, [62, 66, 69, 74].map((m): Note => [t, l, m, v * 0.86]), { a: 0.04, r: 1.2 }), P('piano', 0.66, 0, 0.3, [26, 38, 50].map((m): Note => [t, l, m, v])), P('bell', 0.42, 0.24, 0.7, [50, 62, 74].map((m): Note => [t, 4, m, v * 0.7])), P('drum', 0.8, 0, 0.3, [[t, 2, 50, v], [t, 1, 35, v]]), P('drum', 0.4, 0.1, 0.36, [[t, 3, 49, v]])];
  lay(d, [...big(0, 1, 1.5, [74, 78, 81]), ...big(1.6, 0.9, 1.3, [78, 81, 86]), P('harp', 0.5, -0.3, 0.5, 'D3 F#3 A3 D4 F#4 A4 D5 F#5 A5 D6 F#6 A6'.split(' ').flatMap((m, i) => tune(1.6 + i * 0.045, `${m}:3`, 0.5))), P('celesta', 0.44, 0.3, 0.5, tune(2.1, 'A5:.12 B5:.12 D6:.12 E6:.12 F#6:.12 A6:1', 0.5))], { at: 80.8, bpm: 60, g: 0.92, loose: 0.002 }); boom(d, 80.8, 1.1, 110, 26, 1.1); boom(d, 82.4, 0.6, 84, 32, 0.6);
};

/** One voice; two voices; a good many legs; and the wind. Four bars, seventy-five to the minute. */
const friends = (d: Desk) => {
  const c = bars('D G D/F# A7sus4'); lay(d, [
    P('piano', 0.7, -0.12, 0.34, [...tune(0, 'D5:2 A4 B4 D5 E5', 0.6), ...tune(6, 'F#5:2 E5 D5:2 C#5', 0.66)]), P('reed', 0.44, 0.34, 0.34, [...tune(3, 'G4 B4 C#5', 0.62), ...tune(6, 'D5:2 C#5 B4:2 A4', 0.6)], { a: 0.05, r: 0.2 }), P('harp', 0.46, 0.3, 0.4, [...tune(0, 'D3 A3 D4', 0.44), ...arp(3, c.slice(1, 3), 3, '0 2 4 5 4 2', 0.5, 50, 0.46), ...arp(9, c.slice(3), 3, '0 2 4 5 6 7 8 9 8 7 8 9', 0.25, 50, 0.5, 0.9)]), P('pad', 0.34, 0, 0.5, hold(0, c, 3, 54, 3, 0.44), { a: 0.3, r: 0.8 }),
    P('bass', 0.5, 0, 0.1, bass(3, c.slice(1), 3, 36, 0.6, [[0, 2.2, 0]])), P('marimba', 0.54, -0.26, 0.24, arp(6, [c[2]], 3, '0 2 1 3 2 4', 0.5, 52, 0.6)), P('drum', 0.44, 0, 0.2, beat(6, 1, 3, '36:0 38:1:.7 36:1.5:.6 38:2:.8 40:2.5:.5', 0.6)), P('strings', 0.42, 0.1, 0.46, [...grow(hold(6, c.slice(2), 3, 57, 3, 0.6), 0.6, 1), ...tune(6, 'F#5:2 E5 D5:2 C#5', 0.5, 12)], { a: 0.12, r: 0.4 }), P('flute', 0.36, 0.26, 0.4, tune(9, 'A5:1 B5:1 C#6:1', 0.56), { a: 0.06, r: 0.2 }),
  ], { at: 84, bpm: 75, g: 1.15 }); sweep(d, 92.4, 93.58, 0.12, 400, 4600); back(d, 93.58, 0.3, 1.6);
};

/** Settled, and in the major: a strip for every age, and at the top of it a name. */
const title = (d: Desk) => {
  const c = bars('D G D/F# G D D D'), o: Where = { at: 93.6, bpm: 100, g: 1.05 }; lay(d, triumph().parts, { ...o, g: 1.1 }); lay(d, [
    P('strings', 0.56, 0.24, 0.4, shape(tune(0, 'D6:2 A5 B5 D6 E6 F#6:2 E6 D6 E6 G6 F#6 A6 D6:5', 0.72), 24), { a: 0.03, r: 0.5 }), P('cello', 0.4, -0.24, 0.2, c.slice(0, 4).flatMap((h, k) => Array.from({ length: 6 }, (_, i): Note => [k * 3 + i / 2, 0.32, low(h, 38) + (i % 2 ? 12 : i === 2 ? 7 : 0), i % 2 ? 0.44 : 0.62])), { a: 0.012, r: 0.05 }), P('piano', 0.44, 0.1, 0.16, pah(0, c.slice(0, 4), 55, 0.5)),
    P('drum', 0.66, 0, 0.3, [[3, 2, 50, 0.7], [6, 2, 50, 0.76], [7.5, 2, 50, 0.7], [9, 2, 50, 0.8], [10.5, 2, 50, 0.86], [12, 3, 35, 1], ...rollOf(50, 10.5, 12, 0.125, 0.1, 0.9)]), P('drum', 0.36, 0.12, 0.2, beat(0, 3, 3, '39:1:.6 39:2:.7 39:2.5:.4', 0.6)), P('chorus', 0.42, 0, 0.6, [62, 66, 69, 74, 78].map((m): Note => [12, 6.6, m, 0.72]), { a: 0.05, r: 1.4 }), P('celesta', 0.4, -0.3, 0.46, arp(12, c.slice(4, 6), 3, '3 5 4 6 5 7', 0.5, 69, 0.46)),
  ], o); boom(d, 93.6, 0.5, 80, 36, 0.4); for (const [i, b] of [3, 6, 7.5, 9, 10.5].entries()) boom(d, 93.6 + b * 0.6, 0.4 + 0.05 * i, 84, 40, 0.2); sweep(d, 98.6, 100.78, 0.4, 260, 7600); back(d, 100.78, 0.6); boom(d, 100.8, 1, 100, 28, 1);
};

/** The box again. It has been put back together, and stops politely before the last note until everybody has sat down. */
const home = (d: Desk) => { const c = bars('Bm7 A7sus4'); lay(d, [P('box', 0.6, 0.06, 0.4, tune(0, 'F#5 D5 B4 A4 D5 C#5', 0.6, 12)), P('harp', 0.44, -0.22, 0.34, arp(0, c, 3, '0 2 4', 1, 45, 0.42, 2.4)), P('pad', 0.3, 0, 0.5, hold(0, c, 3, 54, 3, 0.4), { a: 0.5, r: 0.5 }), P('drum', 0.12, 0.3, 0.12, beat(0, 2, 3, '46:0 46:1:.6 46:2:.7', 0.5))], { at: 105.6, bpm: 75, g: 1.05 }); lay(d, [P('box', 0.66, 0.06, 0.5, [[0, 2, 86, 0.66], [0.02, 2, 74, 0.4]]), P('harp', 0.46, -0.22, 0.4, tune(0, 'D3:.08 A3:.08 D4:.08 F#4:2', 0.46))], { at: 111.92, bpm: 60, g: 1.05 }); };

/** The whole orchestra, from the first note to the last. Under water one hears it through the wall; and it makes room for a bang. */
export const music = (sec: number) => {
  const both = (d: Desk, f: (g: AudioParam, wet: boolean) => void) => { f(d.dry.gain, false); f(d.wet.gain, true); }, dip = (d: Desk, t: number, to: number, till: number, tc = 0.25) => both(d, (g) => { g.setTargetAtTime(to, d.x(t), 0.02); g.setTargetAtTime(1, d.x(till), tc); });
  return record(sec, [
    { from: 0, till: 18, play: box }, { from: 18, till: 28.8, play: ages }, { from: 28.8, till: 50.4, play: (d) => { waltz(d); for (const f of d.veil) { const q = f.frequency; q.setValueAtTime(20000, d.x(41.3)); q.exponentialRampToValueAtTime(620, d.x(41.46)); q.setValueAtTime(620, d.x(42.7)); q.exponentialRampToValueAtTime(20000, d.x(43.2)); } } },
    { from: 50.4, till: 58.4, play: (d) => { tiptoe(d); dip(d, 54, 0.0001, 54.8); } }, { from: 58.4, till: 76, play: (d) => { duel(d); dip(d, 58.42, 0.72, 59.5); both(d, (g, wet) => g.setTargetAtTime(wet ? 0.5 : 0.0001, d.x(75.98), 0.012)); } },
    { from: 76, till: 84, tail: 5, play: verdict }, { from: 84, till: 93.6, play: friends }, { from: 93.6, till: 105.6, tail: 3, play: title }, { from: 105.6, till: sec, tail: 0.1, play: home },
  ]);
};

// ---------------------------------------------------------------- everything that is not music
/** What is always there, by age: as in the game. */
const BEDS: [string, number][][] = [[['wind', 0.2], ['leaves', 0.34], ['insects', 0.4]], [['wind', 0.5]], [['wind', 0.12], ['leaves', 0.36], ['insects', 0.13]], [['wind', 0.16], ['leaves', 0.2], ['city', 0.4]], [['wind', 0.13], ['leaves', 0.3], ['insects', 0.16], ['crickets', 0.42]], [['wind', 0.24], ['waves', 0.72], ['drone', 0.34]]];
/** When somebody changes the scenery in the middle of a scene: [second, age]. */
const AGE: Record<string, [number, number][]> = { valley: [[0, 2]], tea: [[0, 2]], spool: [[0, 2]], ages: [[0, 2], [1.79, 1], [3.59, 0], [5.39, 3], [7.19, 4], [8.99, 5]], fly: [[0, 0]], neck: [[0, 0]], horse: [[0, 2]], mammoth: [[0, 1]], stag: [[0, 4]], glide: [[0, 3]], sail: [[0, 5]], fish: [[0, 2]], seed: [[0, 2], [1.75, 3]], wake: [[0, 0]], storm: [[0, 0]], pack: [[0, 0], [0.8, 1]], frost: [[0, 1]], blaze: [[0, 2]], tin: [[0, 3], [0.8, 2]], fist: [[0, 3]], moth: [[0, 4]], flood: [[0, 5]], rush: [[0, 4], [0.4, 5], [0.8, 1], [1.2, 0]], last: [[0, 0]], alone: [[0, 5]], pair: [[0, 5]], truce: [[0, 0]], wings: [[0, 4]], home: [[0, 2]] };
interface More extends PlayOpts { /** Metres to the right of the camera, ahead of it, and up. */ x?: number; z?: number; y?: number; /** The second at which it breaks off. */ cut?: number }
/** What the game had no reason to say, or said before the camera was running. */
const HAND: Record<string, [number, string, number, More?][]> = {
  valley: [[0.7, 'church', 0.5, { x: -14, z: 60, ref: 40, wet: 0.5, jit: 0 }], [0.35, 'bird.a', 0.34, { x: 7, z: 8, y: 4 }], [1.95, 'bird.b', 0.3, { x: -9, z: 12, y: 6 }], [2.9, 'bird.a', 0.32, { x: -6, z: 9, y: 4 }], [3.3, 'sheep', 0.5, { x: 16, z: 26, ref: 10 }], [3.9, 'bird.c', 0.36, { x: 9, z: 8, y: 5 }]],
  tea: [[0.3, 'bird.c', 0.3, { x: -8, z: 9, y: 5 }], [1.14, 'sip', 0.95, { rate: 1.1 }], [1.7, 'hup', 0.8, { rate: 1.28, jit: 0 }], [1.99, 'clink', 0.8, { rate: 0.95 }], [2.03, 'splash', 0.12, { rate: 2.4 }], [2.5, 'huff', 0.26, { rate: 1.7 }], [3.12, 'ting', 0.3, { rate: 1.2, jit: 0 }], [3.7, 'bird.a', 0.3, { x: 8, z: 10, y: 5 }]],
  spool: [[0.45, 'detent', 0.8, { rate: 0.9 }], [1.0, 'detent', 0.7, { rate: 1 }], [3.5, 'creak', 0.5, { rate: 0.8 }], [4.15, 'creak', 0.6, { rate: 1.1 }], [4.5, 'creak', 0.7, { rate: 1.4 }], [4.8, 'g.impact', 0.5, { wet: 0.5 }], [4.82, 'g.slam', 0.8, { rate: 0.8, wet: 0.5 }], [4.95, 'whoosh', 0.8, { rate: 0.6 }], [5.35, 'glint', 0.6, { x: -4, z: 6 }], [5.9, 'glint', 0.5, { x: 5, z: 6, rate: 0.9 }], [6.35, 'glint', 0.4, { x: 2, z: 8, rate: 0.8 }], [6.72, 'psst', 0.4, { rate: 0.9 }], [7.18, 'oof', 0.62, { rate: 1.2, jit: 0 }], [7.75, 'bird.b', 0.24, { x: -9, z: 14, y: 6 }]],
  ages: [[2.05, 'howl', 0.42, { x: -30, z: 40, ref: 26, wet: 0.6 }], [3.85, 'longneck', 0.6, { x: 30, z: 40, ref: 26, wet: 0.5 }], [5.6, 'tram', 0.5, { x: -20, z: 30, ref: 20 }], [6.0, 'bleep', 0.3, { x: 6, z: 8 }], [7.45, 'owl', 0.5, { x: -12, z: 12, y: 5 }], [9.3, 'whale', 0.6, { x: 20, z: 60, ref: 40, wet: 0.6 }]],
  fly: [[0.3, 'ptero', 0.75, { x: 2, z: 5, rate: 0.86 }], [1.82, 'whoosh', 0.7, { rate: 0.7 }], [2.15, 'ptero', 0.8, { x: -2, z: 4, rate: 0.96 }]], neck: [[0.25, 'longneck', 0.95, { x: 3, z: 6, ref: 14, wet: 0.5 }]], horse: [[0.95, 'horse', 0.42, { x: 1, z: 5 }]], mammoth: [[0.12, 'mammoth', 1, { x: 0, z: 9, ref: 16, wet: 0.4 }]], stag: [[0.28, 'whoosh', 0.7, { rate: 1.1 }], [0.55, 'chimes', 0.36, { wet: 0.7 }]], glide: [[0.12, 'whoosh', 0.7, { x: -1, z: 1, rate: 1.1 }], [0.86, 'whoosh', 0.6, { x: 1, z: 1, rate: 1.25 }], [0.3, 'chimes', 0.3]],
  dive: [[0, 'stroke', 0.8, { rate: 0.6 }], [0.15, 'bubbles', 0.7], [0.9, 'bubbles', 0.6, { rate: 1.2 }], [0.45, 'whale', 0.5, { x: 14, z: 30, ref: 20, rate: 1.2 }]], sail: [[0.2, 'step.cloth', 0.5, { rate: 0.7 }]], seed: [[0.36, 'dig', 0.6, { rate: 1.2 }], [0.76, 'dig', 0.7, { rate: 1 }], [1.3, 'rustle', 0.6], [1.62, 'creak', 0.5, { rate: 0.7 }], [1.8, 'rustle', 0.9, { rate: 0.8 }], [1.95, 'creak', 0.6, { rate: 0.55 }], [2.2, 'rustle', 0.9, { rate: 0.7 }], [2.72, 'chimes', 0.5], [2.72, 'whoosh', 0.6], [2.95, 'hup', 0.6, { rate: 1.32, x: 3, z: 8 }], [3.05, 'creak', 0.3, { rate: 1.3, x: 3, z: 8 }]],
  wake: [[0.45, 'g.snore', 0.85, { rate: 0.84, x: -1.5, z: 11, ref: 12, cut: 3.61, jit: 0 }], [4.4, 'g.snore', 0.95, { rate: 0.84, x: -1.5, z: 11, ref: 12, cut: 5.2, jit: 0 }], [5.2, 'ting', 0.35, { rate: 0.7, jit: 0 }], [3.6, 'step.wood', 1, { rate: 2.3, jit: 0 }], [3.61, 'crack', 0.55, { rate: 3.4, jit: 0 }], [7.0, 'g.inhale', 0.7, { rate: 0.8 }], [8, 'g.impact', 0.7, { wet: 0.5 }], [7.95, 'g.roar.rex', 1.3, { rate: 0.86, wet: 0.6, jit: 0 }], [7.95, 'g.roar.rex', 0.9, { rate: 0.6, wet: 0.6, jit: 0 }]], frost: [[0, 'g.frost', 1, { wet: 0.4 }], [0.1, 'gust.blow', 0.7]], blaze: [[0, 'g.flame', 1, { wet: 0.4 }], [0.3, 'whoomph', 0.7, { rate: 0.8 }]], moth: [[0.05, 'chimes', 0.6], [0.8, 'g.firework', 0.8, { wet: 0.5 }], [0.8, 'glint', 0.8]], flood: [[0, 'g.surge', 1, { rate: 0.9, wet: 0.5 }], [1.5, 'g.surge', 1, { rate: 0.7, wet: 0.5 }], [2.75, 'g.geyser', 0.9, { rate: 0.8 }], [2.95, 'splash', 1, { rate: 0.5 }]],
  pair: [[0.85, 'blow', 0.8, { x: -8, z: 8, rate: 0.62, ref: 14, wet: 0.5 }], [1.2, 'whale', 0.5, { x: -16, z: 30, ref: 30, wet: 0.6 }]], truce: [[0.2, 'g.cry.rex', 0.55, { x: -4, z: 5, rate: 0.9, wet: 0.4 }]], wings: [[0.3, 'chimes', 0.4]],
  title: [...([[1.8, 'g.cry.rex', 0.5], [3.6, 'howl', 0.5], [4.5, 'bleep', 0.6], [5.4, 'chimes', 0.7], [6.3, 'splash', 0.9]] as [number, string, number][]).flatMap(([t, n, g], i): [number, string, number, More?][] => { const x = [-9, -5, 3, 6, 9][i]; return [[t - 0.2, 'whoosh', 0.7, { rate: 1.1 + i * 0.06, x, z: 6 }], [t, 'land', 1, { rate: 0.8 + i * 0.05, x, z: 5 }], [t, 'detent', 0.9, { rate: 0.74 + i * 0.06, x, z: 5 }], [t + 0.03, n, g, { x, z: 7, wet: 0.4 }]]; }), [0.1, 'bird.a', 0.4], [7.2, 'g.impact', 0.7, { wet: 0.6 }], [7.22, 'g.gong', 0.5], [8.05, 'glint', 0.8, { wet: 0.6 }], [8.35, 'ting', 0.3, { rate: 1.3 }], [9.56, 'ui.ok', 0.3, { ui: true }]],
  home: [[0.4, 'bird.a', 0.32, { x: 8, z: 9, y: 5 }], [1.55, 'clink', 0.4, { rate: 1.1 }], [2.6, 'huff', 0.3, { rate: 1.3 }], [3.62, 'clink', 0.7, { rate: 0.95 }], [4.5, 'g.stomp', 0.75, { rate: 0.95, x: 10, z: 10, ref: 12, wet: 0.4 }], [4.53, 'clink', 0.5, { rate: 1.3 }], [4.56, 'clink', 0.3, { rate: 1.7 }], [5, 'g.stomp', 1, { rate: 0.9, x: 7, z: 8, ref: 12, wet: 0.4 }], [5.03, 'clink', 0.6, { rate: 1.2 }], [5.08, 'clink', 0.4, { rate: 1.5 }], [5.35, 'huff', 0.9, { rate: 0.5, x: 3, z: 3 }], [5.72, 'g.cry.rex', 0.36, { rate: 1.12, x: 2, z: 3, wet: 0.2 }], [6.6, 'purr', 0.9, { rate: 0.5, x: 2, z: 3 }], [7.5, 'sip', 2.4, { rate: 0.5, x: 1, z: 2, wet: 0.3 }], [8.32, 'clink', 0.8, { rate: 0.9, x: 1, z: 2 }]],
};
/** Things that go on for a while: [from, till, name, loudness at either end, pitch at either end]. */
const DRONE: Record<string, [number, number, string, number, number, number, number][]> = { spool: [[0, 4.8, 'hum', 0.16, 0.6, 0.9, 1.7], [2.2, 4.8, 'warp', 0.04, 0.8, 0.8, 1.7], [5.2, 8.4, 'hum', 0.05, 0.12, 0.6, 0.66]], ages: [0.84, 2.64, 4.44, 6.24, 8.04].map((a): [number, number, string, number, number, number, number] => [a, a + 0.96, 'warp', 0.1, 0.62, 0.8, 1.3]), fly: [[0, 3.6, 'air', 0.6, 0.6, 1.1, 1.2]], neck: [[0, 1.8, 'air', 0.12, 0.12, 0.8, 0.8]], horse: [[0, 1.8, 'air', 0.3, 0.3, 1, 1]], mammoth: [[0, 1.8, 'air', 0.2, 0.3, 0.9, 1]], stag: [[0.2, 1.8, 'air', 0.3, 0.1, 1, 0.8]], glide: [[0, 1.8, 'air', 0.5, 0.5, 1, 1]], dive: [[0, 1.8, 'under', 0.9, 0.9, 1, 1]], sail: [[0, 1.8, 'lap', 0.5, 0.5, 1, 1]], fish: [[0, 1.8, 'lap', 0.5, 0.5, 1, 1]], blaze: [[0, 1.6, 'fire', 0.8, 0.8, 0.8, 0.8]], flood: [[0, 3.2, 'waves', 0.5, 1.4, 0.9, 1.3]], alone: [[0, 2.4, 'lap', 0.4, 0.4, 1, 1]], pair: [[0, 2.4, 'lap', 0.4, 0.4, 1, 1]], truce: [[0, 2.4, 'air', 0.3, 0.3, 1, 1]], wings: [[0, 2.4, 'air', 0.5, 0.5, 1, 1.1]] };
/** Nobody walks while being carried. */
const UP = new Set(['glide', 'fly', 'neck', 'horse', 'mammoth', 'stag', 'truce', 'wings']);
/** How much of a scene's own noise there should be, and of what goes on around it. */
const LOUD: Record<string, [number, number]> = { valley: [1.7, 1.6], tea: [1, 1.1], home: [1, 1.1], wake: [1, 1.2] };

const scene = (d: Desk, h: Heard) => {
  const { ctx, mix } = d, L = ctx.listener, x = (t: number) => d.x(h.at + t), [own, air] = LOUD[h.id] ?? [1, 1], cams = h.cams?.length ? h.cams : [[0, 0, 1, 0, 0, 1, 1]], at = (t: number) => { let i = 0; while (i + 1 < cams.length && cams[i + 1][0] <= t + 1e-6) i++; return cams[i]; }, view = (c: number[]) => { const f = [c[4] - c[1], c[5] - c[2], c[6] - c[3]], n = Math.hypot(...f) || 1; return f.map((v) => v / n); };
  // one hears from where the picture is taken; a cut is a cut for the ears as well
  let was: number[] = null; for (const c of cams) { const f = view(c), t = x(c[0]), cut = !was || Math.hypot(c[1] - was[1], c[2] - was[2], c[3] - was[3]) > 1.6, set = (p: AudioParam, v: number) => (cut ? p.setValueAtTime(v, t) : p.linearRampToValueAtTime(v, t)); set(L.positionX, c[1]); set(L.positionY, c[2]); set(L.positionZ, c[3]); set(L.forwardX, f[0]); set(L.forwardY, f[1]); set(L.forwardZ, f[2]); was = c; }
  const play = (t: number, n: string, o: PlayOpts) => { const c = at(t); Object.assign(mix.ear, { x: c[1], y: c[2], z: c[3] }); (mix as any).live = 0; mix.play(n, { ...o, g: (o.g ?? 1) * own, delay: x(t) + (o.delay ?? 0) }); };
  for (const [t, k, n, o] of h.ears) { if (n === 'g.snore' || n === 'jot' || (h.id === 'seed' && n === 'wash') || (UP.has(h.id) && n.startsWith('step.')) || (h.id === 'wake' && t > 3.5 && t < 5.3) || (h.id === 'last' && t < 5.6 && n.startsWith('step.'))) continue; if (k === 'p') play(t, n, o); else if (k === 'b') { const s = h.at + t, sc = s > 58 && s < 78.4 ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9], m = 62 + 12 * ((o.oct ?? 1) + Math.floor(o.n / 5)) + sc[((o.n % 5) + 5) % 5], a = ctx.createGain(), w = ctx.createGain(); a.gain.value = own * 1.4; w.gain.value = o.wet ?? 0.5; a.connect(d.dry); a.connect(w); w.connect(d.wet); (d.mu as any).note(n, a, x(t) + (o.delay ?? 0), o.len ?? 2, m, o.g * 0.62, 0.03, 0.5); } }
  for (const [t, n, g, o = {}] of HAND[h.id] ?? []) { const { x: X, z: Z, y: Y, cut, ...rest } = o, c = at(t), f = view(c), q = Math.hypot(f[0], f[2]) || 1, u = [f[0] / q, f[2] / q]; if (cut) { const e = ctx.createGain(); e.gain.setTargetAtTime(0, x(cut), 0.012); e.connect(mix.world); rest.to = e; } play(t, n, { jit: 0.03, ...rest, g, ...(X == null && Z == null ? {} : { at: { x: c[1] - u[1] * (X ?? 0) + u[0] * (Z ?? 0), y: c[2] + (Y ?? 0), z: c[3] + u[0] * (X ?? 0) + u[1] * (Z ?? 0) }, ref: rest.ref ?? 8 }) }); }
  /** Something that goes round and round. */
  const go = (n: string, t0: number, t1: number, g0: number, g1: number, r0: number, r1: number, edge = 0.03, to: AudioNode = mix.world) => { const k = hands.get(n); if (!k) return; const s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = k.b; s.loop = true; s.playbackRate.setValueAtTime(r0, x(t0)); s.playbackRate.linearRampToValueAtTime(r1, x(t1)); a.gain.setValueAtTime(0, x(t0)); a.gain.linearRampToValueAtTime(g0, x(t0) + edge); a.gain.linearRampToValueAtTime(g1, x(t1)); a.gain.linearRampToValueAtTime(0, x(t1) + edge * 1.5); s.connect(a); a.connect(to); s.start(x(t0), roll() * k.b.duration); s.stop(x(t1) + 0.3); };
  const a = AGE[h.id] ?? []; a.forEach(([t, e], i) => { const end = a[i + 1]?.[0] ?? h.sec; for (const [n, g] of BEDS[e]) if (h.id === 'wake') { go(n, 0, 3.6, g * air, g * air, 1, 1, 0.05); if (n === 'wind') go(n, 4.6, h.sec, 0.02, 0.4, 0.8, 1.1, 0.4); } else go(n, t, end, g * air, g * air, 1, 1, h.id === 'valley' && !t ? 1.4 : 0.04); });
  for (const [t0, t1, n, g0, g1, r0, r1] of DRONE[h.id] ?? []) go(n, t0, t1, g0 * own, g1 * own, r0, r1, 0.06);
  const loops = new Map<string, [number, number, string, any][]>(); for (const [t, k, n, o] of h.ears) if (k === 'l') { const l = loops.get(o.key) ?? []; loops.set(o.key, l); l.push([t, o.g, n, o]); }
  for (const l of loops.values()) { const k = hands.get(l[0][2]); if (!k) continue; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = k.b; s.loop = true; g.gain.setValueAtTime(0, x(l[0][0])); let last = -1; for (const [t, v, , o] of l) { if (t - last < 0.045) continue; last = t; g.gain.setTargetAtTime(v * own, x(t), 0.04); s.playbackRate.setTargetAtTime(o.rate ?? 1, x(t), 0.05); } const end = l[l.length - 1][0] + 0.03; g.gain.setTargetAtTime(0, x(end), 0.05); s.connect(g); if (l[0][3].at) { const p = mix.panner(l[0][3].at, l[0][3].ref ?? 4); g.connect(p); p.connect(mix.world); } else g.connect(mix.world); s.start(x(l[0][0])); s.stop(x(end) + 0.5); }
};
/** How long a scene goes on being heard when it is over; a silence has to be one. */
const TAIL: Record<string, number> = { ages: 1.2, storm: 1, flood: 0.6, rush: 0.3, last: 3, home: 1.4 };
/** Everything else there is to hear, scene by scene. */
export const noise = (sec: number, film: Heard[]) => record(sec, film.map((h) => ({ from: h.at, till: h.at + h.sec, tail: TAIL[h.id] ?? 2, fade: true, play: (d: Desk) => scene(d, h) })));
