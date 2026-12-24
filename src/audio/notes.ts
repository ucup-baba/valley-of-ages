/** Pen, ink and ruled paper: how the scores are written down. */

/** Beat, length in beats, MIDI number, loudness 0..1. */
export type Note = [number, number, number, number];
export interface Part { /** Instrument, without its `i.`. */ i: string; g: number; pan: number; wet: number; /** Attack and release in seconds, for things that are bowed, blown or sung. */ a?: number; r?: number; /** Only heard when the valley asks for it: in the air, beside a fire, in the middle of an argument, or in the second and third act of a very large one. */ layer?: 'lift' | 'warm' | 'fray' | 'two' | 'three'; n: Note[] }
export interface Score { bpm: number; beats: number; /** Pitch class of the home note, and the notes small bells may choose from. */ key: number; scale: number[]; parts: Part[]; /** Loudness of the whole, so that the eight sit level. */ g: number; loop?: boolean }

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, acc = (s: string) => (s === '#' ? 1 : s === 'b' ? -1 : 0);
export const midi = (s: string) => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return PC[m[1]] + acc(m[2]) + (+m[3] + 1) * 12; };
/** `D5:2 A4 -:1` … a tune; a note without a number lasts one beat. */
export const tune = (at: number, s: string, v = 0.7, tr = 0): Note[] => { const o: Note[] = []; for (const w of s.trim().split(/\s+/)) { const [n, d] = w.split(':'), l = d ? +d : 1; if (n !== '-') o.push([at, l, midi(n) + tr, v]); at += l; } return o; };
/** Leans into the middle of each phrase and away again. */
export const shape = (n: Note[], len: number, d = 0.22): Note[] => n.map(([t, l, m, v]) => [t, l, m, v * (1 - d + d * Math.sin(Math.PI * (((t % len) + 0.5) / len)) * 1.5)]);
const Q: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], 6: [0, 4, 7, 9], add9: [0, 2, 4, 7], m7b5: [0, 3, 6, 10], 5: [0, 7] };
export interface Ch { b: number; t: number[]; /** What held voices sing: a major seventh leaves the root to the bass. */ h: number[] }
export const chord = (s: string): Ch => { const [c, sl] = s.split('/'), m = /^([A-G])([#b]?)(.*)$/.exec(c), r = (PC[m[1]] + acc(m[2]) + 12) % 12, q = Q[m[3]]; if (!q) throw Error(s); const b = sl ? (PC[sl[0]] + acc(sl[1]) + 12) % 12 : r; const t = q.map((x) => (x + r) % 12); return { b, t, h: m[3] === 'maj7' ? t.slice(1) : t }; };
export const bars = (s: string) => s.trim().split(/\s+/).map(chord);
/** Every note of the chord from `lo` up, in order. */
export const up = (c: Ch, lo: number, n: number, t = c.t) => { const o: number[] = []; for (let m = lo; o.length < n; m++) if (t.includes(((m % 12) + 12) % 12)) o.push(m); return o; };
export const low = (c: Ch, lo: number) => { let m = lo; while (((m % 12) + 12) % 12 !== c.b) m++; return m; };
/** A pattern of chord notes: numbers count up from `lo`, dots are rests, one entry every `st` beats. */
export const arp = (at: number, cs: Ch[], bar: number, pat: string, st: number, lo: number, v: number, l = st * 2): Note[] => { const p = pat.split(/\s+/), o: Note[] = []; cs.forEach((c, b) => { const u = up(c, lo, 10, c.h); for (let k = 0; k * st < bar - 1e-6; k++) { const x = p[(k + (p.length > bar / st ? b * Math.round(bar / st) : 0)) % p.length]; if (x !== '.') o.push([at + b * bar + k * st, Math.min(l, bar - k * st), u[+x], v * (k ? 0.82 : 1)]); } }); return o; };
/** Held chords that move as little as they can and do not strike again what is already sounding. */
export const hold = (at: number, cs: Ch[], bar: number, lo: number, n: number, v: number): Note[] => {
  const o: Note[] = []; let was: number[] = [], open = new Map<number, Note>(); for (const [b, c] of cs.entries()) { let best: number[] = null, bd = 1e9; const all = up(c, lo - 5, n + 5, c.h), mid = was.length ? was.reduce((a, x) => a + x, 0) / was.length : lo + 6; for (let i = 0; i + n <= all.length; i++) { const v0 = all.slice(i, i + n), d = Math.abs(v0.reduce((a, x) => a + x, 0) / n - mid) + v0.filter((x) => !was.includes(x)).length * 0.6; if (d < bd) { bd = d; best = v0; } } const now = new Map<number, Note>(); for (const m of best) { const e = open.get(m); if (e) { e[1] += bar; now.set(m, e); } else { const x: Note = [at + b * bar, bar, m, v]; o.push(x); now.set(m, x); } } open = now; was = best; } return o;
};
export const bass = (at: number, cs: Ch[], bar: number, lo: number, v: number, hits: [number, number, number][] = [[0, bar, 0]]): Note[] => cs.flatMap((c, b) => { const r = low(c, lo); return hits.map(([t, l, iv]): Note => [at + b * bar + t, l, iv === 7 ? (c.t.includes((r + 7) % 12) ? r + 7 : r) : r + iv, v * (t ? 0.8 : 1)]); });
/** Oom, pah, pah. */
export const pah = (at: number, cs: Ch[], lo: number, v: number): Note[] => cs.flatMap((c, b) => { const u = up(c, lo, 3, c.h); return [1, 2].flatMap((t) => u.map((m): Note => [at + b * 3 + t, 0.8, m, v * (t === 1 ? 1 : 0.84)])); });
/** Drums: `36:0 38:2.5`, every bar. */
export const beat = (at: number, n: number, bar: number, s: string, v: number): Note[] => { const h = s.split(/\s+/).map((x) => x.split(':').map(Number)); return Array.from({ length: n }, (_, b) => h.map(([m, t, k]): Note => [at + b * bar + t, 0.2, m, v * (k || 1)])).flat(); };
export const P = (i: string, g: number, pan: number, wet: number, n: Note[], o: Partial<Part> = {}): Part => ({ i, g, pan, wet, n: n.sort((a, b) => a[0] - b[0]), ...o });
