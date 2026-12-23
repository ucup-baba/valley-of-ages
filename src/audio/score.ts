/**
 * The music, written down. One tune belongs to the valley (the waltz of 1899) and every other age remembers it or has not
 * heard it yet: `D A | B D E | F# E | D`. Each score is a list of parts; the player schedules them against the audio clock.
 */

/** Beat, length in beats, MIDI number, loudness 0..1. */
export type Note = [number, number, number, number];
export interface Part { /** Instrument, without its `i.`. */ i: string; g: number; pan: number; wet: number; /** Attack and release in seconds, for things that are bowed, blown or sung. */ a?: number; r?: number; /** Only heard when the valley asks for it: in the air, beside a fire, or in the middle of an argument. */ layer?: 'lift' | 'warm' | 'fray'; n: Note[] }
export interface Score { bpm: number; beats: number; /** Pitch class of the home note, and the notes small bells may choose from. */ key: number; scale: number[]; parts: Part[]; /** Loudness of the whole, so that the eight sit level. */ g: number; loop?: boolean }

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, acc = (s: string) => (s === '#' ? 1 : s === 'b' ? -1 : 0);
const midi = (s: string) => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return PC[m[1]] + acc(m[2]) + (+m[3] + 1) * 12; };
/** `D5:2 A4 -:1` … a tune; a note without a number lasts one beat. */
const tune = (at: number, s: string, v = 0.7, tr = 0): Note[] => { const o: Note[] = []; for (const w of s.trim().split(/\s+/)) { const [n, d] = w.split(':'), l = d ? +d : 1; if (n !== '-') o.push([at, l, midi(n) + tr, v]); at += l; } return o; };
/** Leans into the middle of each phrase and away again. */
const shape = (n: Note[], len: number, d = 0.22): Note[] => n.map(([t, l, m, v]) => [t, l, m, v * (1 - d + d * Math.sin(Math.PI * (((t % len) + 0.5) / len)) * 1.5)]);
const Q: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], 6: [0, 4, 7, 9], add9: [0, 2, 4, 7], 5: [0, 7] };
interface Ch { b: number; t: number[]; /** What held voices sing: a major seventh leaves the root to the bass. */ h: number[] }
const chord = (s: string): Ch => { const [c, sl] = s.split('/'), m = /^([A-G])([#b]?)(.*)$/.exec(c), r = (PC[m[1]] + acc(m[2]) + 12) % 12, q = Q[m[3]]; if (!q) throw Error(s); const b = sl ? (PC[sl[0]] + acc(sl[1]) + 12) % 12 : r; const t = q.map((x) => (x + r) % 12); return { b, t, h: m[3] === 'maj7' ? t.slice(1) : t }; };
const bars = (s: string) => s.trim().split(/\s+/).map(chord);
/** Every note of the chord from `lo` up, in order. */
const up = (c: Ch, lo: number, n: number, t = c.t) => { const o: number[] = []; for (let m = lo; o.length < n; m++) if (t.includes(((m % 12) + 12) % 12)) o.push(m); return o; };
const low = (c: Ch, lo: number) => { let m = lo; while (((m % 12) + 12) % 12 !== c.b) m++; return m; };
/** A pattern of chord notes: numbers count up from `lo`, dots are rests, one entry every `st` beats. */
const arp = (at: number, cs: Ch[], bar: number, pat: string, st: number, lo: number, v: number, l = st * 2): Note[] => { const p = pat.split(/\s+/), o: Note[] = []; cs.forEach((c, b) => { const u = up(c, lo, 10, c.h); for (let k = 0; k * st < bar - 1e-6; k++) { const x = p[(k + (p.length > bar / st ? b * Math.round(bar / st) : 0)) % p.length]; if (x !== '.') o.push([at + b * bar + k * st, Math.min(l, bar - k * st), u[+x], v * (k ? 0.82 : 1)]); } }); return o; };
/** Held chords that move as little as they can and do not strike again what is already sounding. */
const hold = (at: number, cs: Ch[], bar: number, lo: number, n: number, v: number): Note[] => {
  const o: Note[] = []; let was: number[] = [], open = new Map<number, Note>(); for (const [b, c] of cs.entries()) { let best: number[] = null, bd = 1e9; const all = up(c, lo - 5, n + 5, c.h), mid = was.length ? was.reduce((a, x) => a + x, 0) / was.length : lo + 6; for (let i = 0; i + n <= all.length; i++) { const v0 = all.slice(i, i + n), d = Math.abs(v0.reduce((a, x) => a + x, 0) / n - mid) + v0.filter((x) => !was.includes(x)).length * 0.6; if (d < bd) { bd = d; best = v0; } } const now = new Map<number, Note>(); for (const m of best) { const e = open.get(m); if (e) { e[1] += bar; now.set(m, e); } else { const x: Note = [at + b * bar, bar, m, v]; o.push(x); now.set(m, x); } } open = now; was = best; } return o;
};
const bass = (at: number, cs: Ch[], bar: number, lo: number, v: number, hits: [number, number, number][] = [[0, bar, 0]]): Note[] => cs.flatMap((c, b) => { const r = low(c, lo); return hits.map(([t, l, iv]): Note => [at + b * bar + t, l, iv === 7 ? (c.t.includes((r + 7) % 12) ? r + 7 : r) : r + iv, v * (t ? 0.8 : 1)]); });
/** Oom, pah, pah. */
const pah = (at: number, cs: Ch[], lo: number, v: number): Note[] => cs.flatMap((c, b) => { const u = up(c, lo, 3, c.h); return [1, 2].flatMap((t) => u.map((m): Note => [at + b * 3 + t, 0.8, m, v * (t === 1 ? 1 : 0.84)])); });
/** Drums: `36:0 38:2.5`, every bar. */
const beat = (at: number, n: number, bar: number, s: string, v: number): Note[] => { const h = s.split(/\s+/).map((x) => x.split(':').map(Number)); return Array.from({ length: n }, (_, b) => h.map(([m, t, k]): Note => [at + b * bar + t, 0.2, m, v * (k || 1)])).flat(); };
const P = (i: string, g: number, pan: number, wet: number, n: Note[], o: Partial<Part> = {}): Part => ({ i, g, pan, wet, n: n.sort((a, b) => a[0] - b[0]), ...o });

/** Somebody has taken offence: drums, cellos in a hurry, stabs where the accents fall. `st` is the length of a quick note, in beats. */
const fray = (all: Ch[], bar: number, st: number, g = 1): Part[] => {
  const k = Math.round(bar / st), A = ({ 6: [0, 3, 4], 8: [0, 3, 6], 12: [0, 3, 6, 8, 10], 16: [0, 3, 6, 9, 12, 14] } as Record<number, number[]>)[k], half = k === 6 ? 3 : k / 2, D: Note[] = [], H: Note[] = [], C: Note[] = [], U: Note[] = [], S: Note[] = [], O: Note[] = [];
  all.forEach((c, b) => {
    const r = low(c, 38), u = low(c, 28), five = c.t.includes((r + 7) % 12) ? 7 : 12, t0 = b * bar, tri = up(c, 58, 3, c.h);
    for (let i = 0; i < k; i++) { const on = A.includes(i); C.push([t0 + i * st, st * 0.62, on ? r : i % 2 ? r + 12 : r + five, on ? 0.66 : 0.36]); H.push([t0 + i * st, 0.1, i === k - 1 && b % 2 ? 44 : 42, on ? 0.6 : 0.28]); }
    for (const [n, i] of A.entries()) { D.push([t0 + i * st, 0.2, n % 2 ? 38 : 36, n ? 0.62 : 0.9]); U.push([t0 + i * st, st * 1.5, n % 2 ? u + (five === 7 ? 7 : 0) : u, n ? 0.56 : 0.7]); } D.push([t0 + half * st, 0.2, 40, 0.66]); if (b % 4 === 3) for (const [n, i] of [k - 3, k - 2, k - 1].entries()) D.push([t0 + i * st, 0.2, 40, 0.36 + n * 0.14]);
    if (b % 2 === 0) for (const i of A.slice(0, 2)) for (const m of tri) S.push([t0 + i * st, st * 1.3, m, i ? 0.4 : 0.52]); if (b % 4 === 0) D.push([t0, 0.3, 48, 0.4]); O.push([t0, bar * 0.92, low(c, 45), b % 2 ? 0.3 : 0.42]);
  });
  return [P('drum', 0.56 * g, 0, 0.2, D, { layer: 'fray' }), P('drum', 0.12 * g, 0.3, 0.1, H, { layer: 'fray' }), P('cello', 0.36 * g, -0.2, 0.2, C, { layer: 'fray', a: 0.012, r: 0.05 }), P('bass', 0.46 * g, 0, 0.06, U, { layer: 'fray' }), P('strings', 0.3 * g, 0.2, 0.34, S, { layer: 'fray', a: 0.02, r: 0.12 }), P('horn', 0.24 * g, -0.34, 0.4, O, { layer: 'fray', a: 0.08, r: 0.3 })];
};

// ---------------------------------------------------------------- the tune itself, in D
const A1 = 'D5:2 A4 B4 D5 E5 F#5:2 E5 D5:3 B4 C#5 D5 A4:2 F#4 G4 A4 B4 A4:3', cA1 = bars('D G D/F# Bm7 G D/F# Em7 A');
const A2 = 'D5:2 A4 B4 D5 E5 F#5:2 A5 G5:2 F#5 E5:1.5 F#5:.5 G5 F#5 D5 B4 A4 D5 C#5 D5:3', cA2 = bars('D G D/F# Em7 A7/C# Bm7 A7sus4 D');
const H2 = 'F#4:2 F#4 G4 B4 C#5 D5:2 F#5 E5:2 D5 C#5:1.5 D5:.5 E5 D5 B4 F#4 E4 A4 G4 F#4:3';
const B1 = 'F#5:2 F#5 E5 D5 E5 D5:2 B4 A4:3 G4 B4 D5 F#5:2 D5 E5:3 C#5 B4 C#5', cB = bars('Bm A/C# G D/F# G D/F# E7/G# A7'), CB = 'D3:3 C#3:3 B2:2 D3 F#3:3 G3:2 B3 A3:3 G#3:3 G3:2 E3';
const C1 = 'B4 D5 G5 F#5:2 D5 E5 G5 E5 D5:3 C5 E5 D5 B4:2 G4 A4 B4 C#5 D5:3', cC1 = bars('G D/F# Cmaj7 G/B Am7 G A7/C# D');
const C2 = 'B4 D5 G5 F#5:2 A5 G5 F#5 E5 D5:3 E5 G5 F#5 E5:2 D5 C#5 D5 E5 A4:3', cC2 = bars('G D/F# Em7 G/B Em7 G6 A7 A7');

/** 1899. Everybody knows it; nobody remembers who wrote it. */
function theme(): Score {
  const S = [12, 36, 60, 84, 108, 132, 156, 180], [a1, a2, b, a3, c1, c2, a4, co] = S, intro = bars('D G/D D A7sus4'), coda = bars('D G/D D D'), all = [...intro, ...cA1, ...cA2, ...cB, ...cA2, ...cC1, ...cC2, ...cA2, ...coda];
  return { bpm: 98, beats: 192, key: 2, scale: [0, 2, 4, 7, 9], g: 0.94, parts: [
    P('piano', 0.62, -0.12, 0.2, [...shape(tune(a1, A1, 0.72), 24), ...shape(tune(a3, A2, 0.74), 24), ...shape(tune(a4, A2, 0.66), 24), ...tune(co, 'D5:2 A4 B4 D5 E5 D5:3 D6:3', 0.5)]),
    P('piano', 0.4, 0.1, 0.16, [...pah(a1, cA1, 55, 0.36), ...pah(a2, cA2, 55, 0.36), ...pah(a3, cA2, 55, 0.42), ...pah(c1, cC1, 55, 0.34), ...pah(c2, cC2, 55, 0.38), ...pah(a4, cA2, 55, 0.42)]),
    P('bass', 0.5, 0, 0.08, [...bass(a1, [...cA1, ...cA2], 3, 36, 0.62, [[0, 2.4, 0]]), ...bass(b, cB, 3, 36, 0.55, [[0, 2.6, 0]]), ...bass(a3, [...cA2, ...cC1, ...cC2, ...cA2], 3, 36, 0.66, [[0, 1.8, 0]])]),
    P('harp', 0.42, 0.34, 0.3, [...arp(0, intro, 3, '0 2 4 5 4 2', 0.5, 50, 0.5), ...arp(b, cB, 3, '0 2 4 5 4 2', 0.5, 50, 0.42), ...arp(c1, cC1, 3, '0 2 3 4 3 2', 0.5, 55, 0.4), ...arp(a4, cA2, 3, '0 2 4 6 4 2', 0.5, 50, 0.42), ...arp(co, coda.slice(0, 2), 3, '0 2 4 5 4 2', 0.5, 50, 0.4), ...tune(co + 6, 'D3:6', 0.5)]),
    P('reed', 0.3, -0.3, 0.28, [...shape(tune(a2, A2, 0.62), 24), ...shape(tune(a3, H2, 0.4), 24), ...shape(tune(c2, C2, 0.6), 24)], { a: 0.05, r: 0.16 }),
    P('flute', 0.26, 0.26, 0.36, [...shape(tune(b, B1, 0.62), 24), ...shape(tune(a4, 'F#5:3 G5:3 A5:3 B5:3 A5:3 F#5:3 E5:3 F#5:3', 0.34), 24)], { a: 0.07, r: 0.2 }),
    P('celesta', 0.34, 0.2, 0.34, [...shape(tune(c1, C1, 0.55, 12), 24), ...shape(tune(a3, A2, 0.2, 12), 24)]),
    P('cello', 0.3, -0.24, 0.26, [...shape(tune(b, CB, 0.52), 24), ...bass(a4, cA2, 3, 48, 0.4)], { a: 0.12, r: 0.3 }),
    P('strings', 0.3, 0, 0.4, [...hold(a2, cA2, 3, 57, 3, 0.26), ...hold(b, cB, 3, 57, 3, 0.3), ...hold(a3, cA2, 3, 57, 3, 0.36), ...hold(c2, cC2, 3, 57, 3, 0.28), ...hold(a4, cA2, 3, 57, 4, 0.36), ...hold(co, coda, 3, 57, 3, 0.2), ...shape(tune(a4, A2, 0.5), 24)], { a: 0.28, r: 0.6 }),
    P('celesta', 0.24, -0.4, 0.42, arp(0, all, 3, '3 5 4 6 5 7', 0.5, 69, 0.4), { layer: 'lift' }),
    P('strings', 0.22, 0.1, 0.5, hold(0, all, 3, 69, 3, 0.3), { layer: 'lift', a: 0.5, r: 0.9 }),
    ...fray(all, 3, 0.5, 1),
  ] };
}
/** Before anything has happened: the same tune in a clockwork box. */
function title(): Score {
  const a1 = 6, a2 = 30, b = 54, a3 = 78, cs = [...bars('D D'), ...cA1, ...cA2, ...cB, ...cA2, ...bars('D D')];
  return { bpm: 74, beats: 108, key: 2, scale: [0, 2, 4, 7, 9], g: 0.86, parts: [
    P('box', 0.6, 0.06, 0.4, [...shape(tune(a1, A1, 0.6, 12), 24), ...shape(tune(a2, A2, 0.62, 12), 24), ...shape(tune(b, B1, 0.52, 12), 24), ...shape(tune(a3, A2, 0.62, 12), 24), ...tune(102, 'D6:3', 0.4)]),
    P('harp', 0.44, -0.22, 0.34, [...arp(0, cs, 3, '0 2 4', 1, 45, 0.42, 3)]),
    P('pad', 0.3, 0, 0.5, [...hold(0, cs, 3, 54, 3, 0.4)], { a: 1, r: 1.6 }),
    P('cello', 0.3, -0.1, 0.4, [...shape(tune(b, CB, 0.42), 24), ...bass(a3, cA2, 3, 48, 0.34)], { a: 0.2, r: 0.5 }),
    P('strings', 0.26, 0.1, 0.5, [...hold(a3, cA2, 3, 62, 3, 0.34)], { a: 0.6, r: 1 }),
    P('drum', 0.1, 0.3, 0.12, beat(0, 36, 3, '46:0 46:1:.6 46:2:.7', 0.5)),
  ] };
}
/** Sixty-six million years before the tune. Wood, skins, breath. */
function giants(): Score {
  const g1 = bars('Em Em A/E Em G D A Em7'), g2 = bars('G D A Em G D A Bm7'), a = 16, k = 48, b = 80, c = 112, o = 144, all = [...bars('Em Em A/E Em'), ...g1, ...g1, ...g2, ...g1, ...bars('Em A/E Em Em')], t = 1 / 3;
  const T1 = 'E5:3 B4 C#5 E5 F#5:2 G5:3 F#5 E5:4 D5 E5 G5:2 F#5:3 D5 E5 C#5 B4 A4 B4:4', T2 = 'B5:3 A5 F#5 A5 F#5:2 E5:3 C#5 E5:2 -:2 G5 A5 B5:2 A5:3 F#5 E5 F#5 E5 C#5 B4:4';
  return { bpm: 86, beats: 160, key: 4, scale: [0, 3, 5, 7, 10], g: 0.96, parts: [
    P('marimba', 0.56, -0.26, 0.2, [...arp(0, all, 4, '0 . 2 1 . 2 0 3 . 1 2 .', t, 52, 0.55), ...arp(b, g2, 4, '. . 4 . 5 . . 4 . 5 . 3', t, 52, 0.34)]),
    P('kalimba', 0.4, 0.34, 0.3, [...arp(k, g1, 4, '4 . . 5 . 3 . 4 . . 2 . 5 . 4 . . 3 4 . . . 2 .', t, 64, 0.5), ...arp(c, g1, 4, '. . 4 . . 5 . . 3 . . 4', t, 64, 0.38)]),
    P('bass', 0.56, 0, 0.1, bass(0, all, 4, 28, 0.7, [[0, 1.6, 0], [2 + 2 * t, 1, 0], [3 + t, 0.6, 7]])),
    P('bamboo', 0.34, 0.1, 0.46, [...shape(tune(a, T1, 0.6), 16), ...shape(tune(b, T2, 0.6), 16), ...shape(tune(c, T1, 0.52), 16)], { a: 0.1, r: 0.26 }),
    P('horn', 0.34, -0.36, 0.5, [...tune(0, 'E2:7 -:1 E2:7 -:1', 0.5), ...shape(tune(k, 'B3:4 D4:2 C#4:2 A3:4 B3:4 D4:2 E4:2 F#4:3 D4 C#4:4 B3:4', 0.44), 16), ...tune(o, 'E2:8 E2:7', 0.46)], { a: 0.35, r: 0.8 }),
    P('pad', 0.26, 0, 0.5, hold(a, [...g1, ...g1, ...g2, ...g1], 4, 52, 3, 0.34), { a: 0.9, r: 1.2 }),
    P('drum', 0.44, 0, 0.18, [...beat(0, 40, 4, `36:0 38:${1 + t}:.5 36:${2 + 2 * t}:.8 40:3:.5`, 0.62), ...beat(k, 24, 4, `40:${3 + 2 * t}:.4 38:2:.35`, 0.6)]),
    P('drum', 0.13, 0.42, 0.16, beat(16, 34, 4, Array.from({ length: 12 }, (_, i) => `42:${i * t}:${i % 3 ? (i % 3 === 1 ? 0.35 : 0.6) : 0.9}`).join(' '), 0.55)),
    P('kalimba', 0.32, -0.44, 0.4, arp(0, all, 4, '2 4 3 5 4 6', t, 71, 0.42), { layer: 'lift' }),
    P('flute', 0.2, 0.3, 0.5, hold(0, all, 4, 69, 2, 0.34), { layer: 'lift', a: 0.4, r: 0.8 }),
    ...fray(all, 4, 1 / 3, 1),
  ] };
}
/** Twelve thousand years ago. The tune in the minor, and a lot of room round it. */
function winter(): Score {
  const w1 = bars('Am Fmaj7 C G/B Am Fmaj7 Dm7 Em7'), w2 = bars('F G Am Am F G Cmaj7 E7'), i0 = bars('Am Am Fmaj7 Em7'), a = 16, f = 48, b = 80, c = 112, all = [...i0, ...w1, ...w1, ...w2, ...w1, ...bars('Am Fmaj7 Am Am')];
  const T = 'A4:3 E4 F4 A4 B4:2 C5:3 B4 G4:4 A4 C5 E5:2 D5 C5 A4:2 F4 A4 C5 A4 B4:4', T2 = 'A4:2 C5:2 B4:2 D5:2 C5 B4 A4:2 E4:4 F4 A4 C5:2 D5:3 B4 E5:3 D5 B4:2 G#4:2';
  return { bpm: 63, beats: 160, key: 9, scale: [0, 3, 5, 7, 10], g: 1.18, parts: [
    P('piano', 0.6, -0.08, 0.44, [...shape(tune(a, T, 0.56), 16), ...shape(tune(b, T2, 0.56), 16), ...shape(tune(c, T, 0.5), 16), ...arp(a, w1, 4, '0 . 2 .', 1, 45, 0.26, 3), ...arp(b, w2, 4, '0 2 4 2', 1, 45, 0.28, 3), ...arp(c, w1, 4, '0 2 4 2', 1, 45, 0.26, 3)]),
    P('glass', 0.3, 0.36, 0.6, [...arp(0, all, 4, '4 . . 5 . . 3 . . 6 . . . 4 . .', 1, 69, 0.42, 4), ...arp(f, w1, 4, '. 5 . 4 . 6 . 5', 0.5, 69, 0.24, 3)]),
    P('bamboo', 0.27, 0.16, 0.6, [...shape(tune(f, T, 0.5), 16)], { a: 0.16, r: 0.4 }),
    P('cello', 0.34, -0.24, 0.4, [...bass(0, all.slice(0, 20), 4, 45, 0.4), ...shape(tune(b, 'F3:4 D3:4 E3:4 A3:4 A3:4 G3:4 E3:4 E3:2 D3:2', 0.46), 16), ...bass(c, all.slice(28), 4, 45, 0.4)], { a: 0.5, r: 1 }),
    P('choir', 0.2, 0, 0.7, [...hold(0, i0, 4, 57, 2, 0.34), ...hold(f, [...w1, ...w2], 4, 60, 3, 0.36), ...hold(144, bars('Am Fmaj7 Am Am'), 4, 57, 3, 0.34)], { a: 1.4, r: 2 }),
    P('strings', 0.3, 0.05, 0.4, hold(0, all, 4, 55, 4, 0.4), { layer: 'warm', a: 0.8, r: 1.4 }),
    P('harp', 0.4, 0.3, 0.32, arp(0, all, 4, '0 2 3 4 5 4 3 2', 0.5, 52, 0.42), { layer: 'warm' }),
    P('drum', 0.34, 0, 0.12, beat(0, 40, 4, '36:0 36:.6:.55 36:2:.7', 0.5), { layer: 'warm' }),
    P('celesta', 0.24, -0.4, 0.5, arp(0, all, 4, '3 5 4 6 5 7 6 4', 0.5, 69, 0.4), { layer: 'lift' }),
    P('strings', 0.2, 0, 0.5, hold(0, all, 4, 69, 3, 0.34), { layer: 'lift', a: 0.6, r: 1 }),
    ...fray(all, 4, 0.25, 0.9),
  ] };
}
/** 2140. Everything works, and it has made the tune run on time. */
function city(): Score {
  const c1 = bars('Gmaj7 A/G Cmaj7 D Em7 D/F# Cmaj7 D'), c2 = bars('Cmaj7 D Bm7 Em7 Cmaj7 D G G'), i0 = bars('Gmaj7 A/G Cmaj7 D'), a = 16, a2 = 48, b = 80, d = 112, e = 144, o = 176, all = [...i0, ...c1, ...c1, ...c2, ...c1, ...c2, ...bars('Gmaj7 A/G Gmaj7 Gmaj7')];
  const T = 'G5:3 D5 E5 G5 A5:2 B5:3 A5 A5:2 F#5:2 G5:1.5 F#5:.5 E5:2 F#5 E5 D5:2 E5 D5 B4:2 A4:4', T2 = 'E5 G5 B5:2 A5:3 F#5 D5 F#5 A5:2 G5:4 E5 G5 C6:2 B5 A5 F#5:2 G5:6 -:2';
  return { bpm: 106, beats: 192, key: 7, scale: [0, 2, 4, 7, 9], g: 0.98, parts: [
    P('pluck', 0.34, 0.32, 0.3, [...arp(0, all.slice(0, 44), 4, '0 2 1 3 2 4 3 1', 0.5, 55, 0.46)]),
    P('pluck', 0.2, -0.42, 0.36, [...arp(a2, [...c1, ...c2, ...c1, ...c2], 4, '. 5 . . 6 . 4 .', 0.5, 62, 0.4)]),
    P('vibes', 0.36, -0.2, 0.34, [0, 1.5, 3].flatMap((t) => all.flatMap((c, k) => up(c, 57, 3, c.h).map((m): Note => [k * 4 + t, 1.2, m, t ? 0.26 : 0.34])))),
    P('celesta', 0.42, 0.08, 0.36, [...shape(tune(a, T, 0.56), 16), ...shape(tune(b, T2, 0.56), 16), ...shape(tune(e, T2, 0.5), 16), ...tune(o, 'G5:3 D5 E5 G5 A5:2 B5:4', 0.44)]),
    P('flute', 0.26, -0.1, 0.38, [...shape(tune(a2, T, 0.56), 16), ...shape(tune(d, T, 0.54), 16), ...shape(tune(e, 'G4:4 F#4:4 D5:4 B4:4 G4:4 A4:4 D5:8', 0.36), 16)], { a: 0.06, r: 0.18 }),
    P('bass', 0.5, 0, 0.06, bass(16, all.slice(4, 44), 4, 31, 0.6, [[0, 1.3, 0], [1.5, 1.2, 0], [3, 0.9, 7]])),
    P('pad', 0.3, 0, 0.5, hold(0, all, 4, 55, 4, 0.36), { a: 0.9, r: 1.4 }),
    P('drum', 0.22, 0.06, 0.12, [...beat(48, 32, 4, '36:0 36:2.5:.6', 0.6), ...beat(16, 40, 4, '46:1:.7 46:3:.7 46:3.5:.35', 0.5)]),
    P('drum', 0.1, -0.3, 0.1, beat(48, 32, 4, '42:.5 42:1.5 42:2.5 42:3.5 42:0:.5 42:2:.5', 0.5)),
    P('strings', 0.26, 0.1, 0.46, [...hold(b, c2, 4, 62, 3, 0.3), ...hold(e, c2, 4, 62, 3, 0.36)], { a: 0.4, r: 0.8 }),
    P('box', 0.22, 0.44, 0.42, arp(0, all, 4, '3 5 4 6 5 7 6 4', 0.5, 71, 0.42), { layer: 'lift' }),
    P('strings', 0.22, -0.1, 0.5, hold(0, all, 4, 69, 3, 0.36), { layer: 'lift', a: 0.4, r: 0.8 }),
    ...fray(all, 4, 0.5, 1),
  ] };
}
/** The Long Garden. The tune is still about, half asleep, a semitone lower than anybody left it. */
function garden(): Score {
  const g1 = bars('Db Gb Db/F Bbm7 Gb Db/F Ebm7 Absus4'), g2 = bars('Gb Ab Fm7 Bbm7 Gb Db/F Ebm7 Absus4'), i0 = bars('Db Gb/Db Db Absus4'), a = 16, c = 48, b = 80, d = 112, o = 144, all = [...i0, ...g1, ...g1, ...g2, ...g1, ...bars('Db Gb/Db Db Db')];
  const T = 'Db5:3 Ab4 Bb4 Db5 Eb5:2 F5:3 Eb5 Db5:4 Bb4 C5 Db5:2 Ab4:3 F4 Gb4 Ab4 Bb4:2 Ab4:4', T2 = 'Bb4 Db5 Gb5:2 F5:2 Eb5:2 Ab5:3 F5 Db5:4 Gb5 F5 Db5:2 F5:2 Ab4:2 Bb4 Db5 Eb5:2 Eb5:4';
  return { bpm: 72, beats: 160, key: 1, scale: [0, 2, 4, 7, 9], g: 1.08, parts: [
    P('harp', 0.46, -0.28, 0.44, arp(0, all.slice(0, 38), 4, '0 2 4 5 6 5 4 2', 0.5, 49, 0.44, 2.5)),
    P('kalimba', 0.34, 0.4, 0.46, arp(8, all.slice(2, 38), 4, '. . 4 . . . 6 . . 5 . . . . 3 .', 0.5, 68, 0.44)),
    P('reed', 0.27, 0.1, 0.46, [...shape(tune(a, T, 0.52), 16), ...shape(tune(d, 'F4:3 F4 Gb4 Bb4 Bb4:2 Ab4:3 Ab4 F4:4 Gb4 Ab4 Bb4:2 F4:3 Db4 Eb4 F4 Gb4:2 Eb4:4', 0.36), 16)], { a: 0.1, r: 0.34 }),
    P('choir', 0.28, 0, 0.66, [...hold(0, i0, 4, 56, 3, 0.3), ...shape(tune(c, T, 0.5), 16), ...hold(c, g1, 4, 53, 3, 0.26), ...hold(b, g2, 4, 56, 3, 0.32), ...shape(tune(d, T, 0.46), 16), ...hold(o, bars('Db Gb/Db Db Db'), 4, 56, 3, 0.3)], { a: 0.5, r: 1.1 }),
    P('bamboo', 0.27, -0.12, 0.52, shape(tune(b, T2, 0.54), 16), { a: 0.12, r: 0.34 }),
    P('bell', 0.24, 0.24, 0.62, [...tune(0, 'Db5:16', 0.4), ...[a, c, b, d].flatMap((t) => [...tune(t, 'Db5:16', 0.34), ...tune(t + 16, 'Ab5:16', 0.24)]), ...tune(o, 'Db5:8 Ab5:8', 0.3)]),
    P('bass', 0.44, 0, 0.12, bass(a, [...g1, ...g1, ...g2, ...g1], 4, 34, 0.5, [[0, 3, 0], [2.5, 1.4, 7]])),
    P('strings', 0.26, 0, 0.5, [...hold(a, g1, 4, 53, 3, 0.26), ...hold(b, g2, 4, 53, 3, 0.3), ...hold(d, g1, 4, 53, 4, 0.34)], { a: 0.8, r: 1.4 }),
    P('celesta', 0.24, 0.42, 0.5, arp(0, all, 4, '3 5 4 6 5 7 6 4', 0.5, 70, 0.4), { layer: 'lift' }),
    P('strings', 0.2, -0.1, 0.5, hold(0, all, 4, 68, 3, 0.34), { layer: 'lift', a: 0.6, r: 1 }),
    ...fray(all, 4, 0.25, 0.95),
  ] };
}
/** The Last Shore. A few notes of it are left, and then the box finds the rest. */
function shore(): Score {
  const s1 = bars('D5 D5 Gm/D Gm/D D5 D5 Bbmaj7 Bbmaj7 Gm7 Gm7 D/F# D/F# Em7 Em7 Asus4 A'), s2 = bars('D G D/F# Em7 A7/C# Bm7 A7sus4 D'), all = [...s1, ...s2, ...bars('D G/D D D5')], b = 64, o = 96;
  const F = 'D5:3 A4 -:4 Bb4 D5 F5:2 -:4 F#5:3 E5 -:4 D5:4 -:4 Bb4 C5 D5:2 -:4 A4:3 F#4 -:4 G4 A4 B4:2 -:4 A4:4 -:4', T = 'D5:3 A4 B4 D5 E5:2 F#5:3 A5 G5:3 F#5 E5:2 F#5 G5 F#5 D5 B4:2 A4:2 C#5:2 D5:4';
  return { bpm: 54, beats: 112, key: 2, scale: [0, 2, 4, 7, 9], g: 1.16, parts: [
    P('piano', 0.6, 0, 0.6, [...tune(0, F, 0.52), ...bass(b, s2, 4, 38, 0.3, [[0, 4, 0], [2, 2, 7]]), ...tune(o, 'D5:3 A4 -:4 D6:6', 0.38)]),
    P('box', 0.46, 0.14, 0.6, shape(tune(b, T, 0.5, 12), 16)),
    P('glass', 0.28, 0.4, 0.7, arp(0, all, 4, '. . 4 . . . . . . 5 . . 3 . . .', 1, 69, 0.42, 4)),
    P('cello', 0.36, -0.2, 0.5, [...bass(0, s1, 4, 38, 0.36), ...bass(b, [...s2, ...bars('D G/D D D5')], 4, 45, 0.4)], { a: 0.9, r: 1.6 }),
    P('choir', 0.24, 0, 0.8, [...hold(16, s1.slice(4), 4, 57, 3, 0.32), ...hold(b, [...s2, ...bars('D G/D D D5')], 4, 57, 3, 0.36)], { a: 1.8, r: 2.4 }),
    P('horn', 0.26, -0.3, 0.6, [...tune(24, 'Bb2:7 -:1 G2:7 -:1', 0.4), ...tune(56, 'A2:7', 0.36)], { a: 1.2, r: 1.8 }),
    P('strings', 0.26, 0.1, 0.6, hold(b, s2, 4, 62, 3, 0.34), { a: 1, r: 1.8 }),
    P('glass', 0.2, -0.4, 0.6, arp(0, all, 4, '3 5 4 6 5 7 6 4', 0.5, 69, 0.36), { layer: 'lift' }),
    P('strings', 0.22, 0, 0.6, hold(0, all, 4, 69, 3, 0.34), { layer: 'lift', a: 0.8, r: 1.4 }),
    ...fray(all, 4, 0.25, 0.85),
  ] };
}
/** Something has been found. Six seconds, in D; it is moved into the key of whatever is playing. */
function discovery(): Score {
  const c = bars('D');
  return { bpm: 104, beats: 11, key: 2, scale: [0, 2, 4, 7, 9], g: 0.92, loop: false, parts: [
    P('harp', 0.5, -0.2, 0.4, ['D4', 'F#4', 'A4', 'B4', 'D5', 'E5', 'F#5', 'A5'].flatMap((n, i) => tune(i * 0.17, `${n}:3`, 0.42 + i * 0.03)).concat(tune(3.5, 'D3:6 ', 0.5), tune(3.5, 'A3:6', 0.4))),
    P('celesta', 0.5, 0.2, 0.44, [...tune(1.5, 'D5:.5 E5:.5 F#5 A5:.5 D6:4', 0.62), ...tune(3.5, 'F#6:1 A6:3', 0.2)]),
    P('bell', 0.26, 0.3, 0.6, tune(3.5, 'D5:7', 0.5)),
    P('strings', 0.34, 0, 0.5, [...hold(1.5, c, 2, 57, 3, 0.4), ...hold(3.5, c, 4, 62, 4, 0.52)], { a: 0.35, r: 1.4 }),
    P('horn', 0.26, -0.3, 0.5, [...tune(1.5, 'A3:2 D4:4', 0.44)], { a: 0.16, r: 1 }),
    P('drum', 0.3, 0, 0.3, [...tune(3.5, 'C2:1', 0.5), ...tune(3.5, 'C3:1', 0.3)]),
  ] };
}
export const TRACKS = { title, theme, giants, winter, city, garden, shore, discovery };
export type Track = keyof typeof TRACKS;
const done = new Map<Track, Score>();
export const score = (t: Track) => { let s = done.get(t); if (!s) { s = TRACKS[t](); s.loop ??= true; done.set(t, s); } return s; };
/** The music of each age; 1899 has the tune itself. */
export const OF_AGE: Track[] = ['giants', 'winter', 'theme', 'city', 'garden', 'shore'];
