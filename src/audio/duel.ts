/**
 * What the orchestra plays while somebody the size of a house disagrees with somebody with an umbrella. It is the valley's
 * own tune, in the minor and in a hurry: `D A | Bb C D | F E | D`. Every age brings its own instruments to it, and each act
 * of the argument wakes another row of players: `two` when it gets serious, `three` when it gets personal.
 */
import { arp, bars, bass, hold, low, P, shape, tune, up, type Ch, type Note, type Part, type Score } from './notes';

// ---------------------------------------------------------------- in D minor, four in a bar
const I0 = bars('Dm Dm Bb A7'), CA = bars('Dm Bb C Dm Gm Bb A7sus4 A7'), CE = bars('Dm Bb C Dm Gm Bb A7 Dm'), CB = bars('Bb C Dm F Gm Dm/F Em7b5 A7'), CC = bars('Dm Dm Bb/D Bb/D Gm/D Gm/D A7 A7');
const T = 'D4:1.5 A3:.5 Bb3:.5 C4:.5 D4 F4:1.5 E4:.5 D4:2 E4:1.5 C4:.5 D4:.5 E4:.5 G4 F4 E4 D4:2 G4:1.5 D4:.5 F4:.5 G4:.5 Bb4 A4:1.5 G4:.5 F4:2 ', TA = T + 'E4 F4 G4 E4 A4:4', TE = T + 'E4 F4 G4 C#5 D5:4';
const TB = 'D5:3 F5 E5:2 C5 E5 F5:3 A5 A5:2 G5 F5 Bb5:3 A5 A5:2 F5 D5 E5 F5 G5 Bb5 A5:3 G5:.5 E5:.5', TOP = 'D5:4 F5:4 G5:4 A5:4 Bb5:4 D6:4 C#6:4 D6:4', LOW = 'D3:2 A2:2 Bb2:2 F2:2 C3:2 G2:2 D3:2 A2:2 G2:2 D3:2 Bb2:2 F2:2 A2:2 E3:2 A2:4';
/** The valley's tune as it always was, for eight bars, in the middle of everything. */
const TC = 'D5:2 A4:2 Bb4 D5 E5:2 F5:2 E5:2 D5:4 G5:2 F5 E5 D5:2 Bb4:2 C#5 E5 G5 A5 Bb5:2 A5:2';
const i0 = 0, a = 16, a2 = 48, b = 80, a3 = 112, c = 144, BEATS = 176, ALL = [...I0, ...CA, ...CE, ...CB, ...CE, ...CC];

/** Three, three and two: where the weight falls, in eighths. */
const AC = [0, 3, 6];
/** Low strings that never sit down. */
const run = (v: number): Note[] => ALL.flatMap((h, k) => { const r = low(h, 38), five = h.t.includes((r + 7) % 12) ? 7 : 12; return Array.from({ length: 8 }, (_, i): Note => [k * 4 + i / 2, 0.32, AC.includes(i) ? r : i % 2 ? r + 12 : r + five, AC.includes(i) ? v : v * 0.55]); });
/** Chords where the weight falls. */
const stabs = (cs: Ch[], at: number, lo: number, n: number, v: number, l = 0.7): Note[] => cs.flatMap((h, k) => AC.flatMap((i) => up(h, lo, n, h.h).map((m): Note => [at + k * 4 + i / 2, l, m, i ? v * 0.8 : v])));
/** Skins: the big one, two hands, and a run into every eighth bar. */
const skins = (v: number): Note[] => ALL.flatMap((_, k) => { const o: Note[] = [], t = k * 4, quiet = t >= c && t < c + 16; if (!quiet || k % 2 === 0) o.push([t, 0.3, 50, v]); if (!quiet) { for (const i of AC) o.push([t + i / 2, 0.3, 35, v * (i ? 0.72 : 0.95)]); for (const i of [1, 2, 4, 5, 7]) o.push([t + i / 2, 0.2, 37, v * (i === 4 ? 0.5 : 0.26)]); } if (k % 4 === 3) for (let i = 0; i < 6; i++) o.push([t + 2.5 + i / 4, 0.2, i > 3 ? 35 : 40, v * (0.3 + i * 0.11)]); if (t >= c + 24) for (let i = 0; i < 16; i++) o.push([t + i / 4, 0.2, 39, v * (0.16 + 0.5 * ((t - c - 24 + i / 4) / 8))]); return o; });
/** A side drum that has been waiting for this. */
const snare = (v: number): Note[] => ALL.flatMap((_, k) => [0, 0.5, 0.75, 1, 1.5, 1.75, 2, 2.5, 2.75, 3, 3.25, 3.5, 3.75].map((t, i): Note => [k * 4 + t, 0.2, 39, v * (t === 1 || t === 3 ? 0.9 : 0.36 + 0.1 * (i % 2))]));
const metal = (v: number): Note[] => [i0, a, a2, b, a3, c + 16].map((t): Note => [t, 2, 49, v]);
const wild = (lo: number, v: number): Note[] => arp(a, ALL.slice(4), 4, '0 1 2 3 2 1 0 1 2 3 4 3 2 1 0 1', 0.25, lo, v, 0.22);
const lift = (n: Note[], tr: number): Note[] => n.map(([t, l, m, v]) => [t, l, m + tr, v]);

/** The part of the orchestra that turns up whatever the age. */
const pit = (o: { lead?: number; voices?: number } = {}): Part[] => { const L = o.lead ?? 1, V = o.voices ?? 0; return [
  P('drum', 0.62, 0, 0.24, skins(0.86)), P('drum', 0.3, 0.1, 0.34, metal(0.7)),
  P('cello', 0.40, -0.22, 0.18, run(0.66), { a: 0.01, r: 0.05 }), P('bass', 0.5, 0, 0.06, bass(0, ALL, 4, 28, 0.72, [[0, 1.3, 0], [1.5, 1.2, 0], [3, 0.9, 7]])),
  P('brass', 0.40 * L, -0.24, 0.34, [...tune(i0, 'D3:1.5 D3:1.5 A3 D3:1.5 D3:1.5 F3 Bb2:1.5 Bb2:1.5 D3 A2:3 -:1', 0.62), ...shape(tune(a, TA, 0.66), 16), ...shape(tune(a2, TE, 0.68), 16), ...shape(tune(a3, TE, 0.74), 16), ...tune(c + 24, 'A3:1.5 A3:1.5 C#4 E4:1.5 G4:1.5 A4', 0.62)], { a: 0.03, r: 0.16 }),
  P('horn', 0.36, -0.36, 0.4, [...shape(tune(a, LOW, 0.5), 16), ...lift(shape(tune(a2, TE, 0.5), 16), -12), ...bass(b, CB, 4, 41, 0.5, [[0, 3.6, 0]]), ...lift(shape(tune(a3, TE, 0.56), 16), -12), ...bass(c + 16, CC.slice(4), 4, 38, 0.5, [[0, 3.8, 0]])], { a: 0.06, r: 0.3 }),
  P('strings', 0.30, 0.22, 0.32, [...stabs(I0, 0, 62, 3, 0.52), ...stabs(CA, a, 57, 3, 0.4), ...stabs(CE, a2, 57, 3, 0.42), ...stabs(CE, a3, 57, 3, 0.46)], { a: 0.012, r: 0.1 }),
  P('strings', 0.38, 0.12, 0.38, shape(tune(b, TB, 0.66), 16), { a: 0.05, r: 0.22 }),
  ...(V ? [P('chorus', 0.3 * V, 0, 0.5, [...shape(tune(a2, TE, 0.56), 16), ...hold(b, CB, 4, 57, 3, 0.44), ...shape(tune(a3, TE, 0.6), 16)], { a: 0.07, r: 0.3 })] : []),
  // it gets serious
  P('drum', 0.42, 0.16, 0.2, snare(0.62), { layer: 'two' }), P('strings', 0.42, 0.3, 0.36, [...lift(shape(tune(a, TA, 0.6), 16), 12), ...lift(shape(tune(a2, TE, 0.6), 16), 12), ...lift(shape(tune(a3, TE, 0.64), 16), 12)], { layer: 'two', a: 0.03, r: 0.16 }),
  P('chorus', 0.42, 0, 0.55, [...hold(a, CA, 4, 57, 3, 0.4), ...hold(b, CB, 4, 60, 3, 0.46), ...hold(c, CC, 4, 57, 3, 0.4)], { layer: 'two', a: 0.12, r: 0.5 }), P('brass', 0.34, 0.3, 0.34, [...stabs(CB, b, 53, 3, 0.5, 0.8), ...stabs(CC.slice(4), c + 16, 53, 3, 0.46, 0.6)], { layer: 'two', a: 0.02, r: 0.1 }),
  // it gets personal
  P('strings', 0.28, 0.4, 0.3, wild(69, 0.5), { layer: 'three', a: 0.008, r: 0.04 }), P('chorus', 0.5, 0, 0.5, [...lift(shape(tune(a, TA, 0.6), 16), 12), ...shape(tune(b, TB, 0.56), 16), ...lift(shape(tune(a3, TE, 0.66), 16), 12)], { layer: 'three', a: 0.05, r: 0.24 }),
  P('brass', 0.42, 0.1, 0.36, [...shape(tune(a2, TOP, 0.5), 32), ...lift(shape(tune(b, TB, 0.56), 16), -12), ...shape(tune(a3, TOP, 0.54), 32)], { layer: 'three', a: 0.05, r: 0.24 }), P('drum', 0.34, -0.2, 0.3, ALL.flatMap((_, k): Note[] => [[k * 4, 2, 49, k % 2 ? 0.24 : 0.5], [k * 4 + 2, 0.4, 51, 0.36]]), { layer: 'three' }), P('bell', 0.28, 0.3, 0.6, bass(0, ALL.filter((_, k) => k % 2 === 0), 8, 62, 0.44, [[0, 7, 0]]), { layer: 'three' }),
]; };
/** The whole thing somewhere else on the keyboard; the drums stay where they are. */
const moved = (ps: Part[], tr: number) => ps.map((p) => (p.i === 'drum' || !tr ? p : { ...p, n: lift(p.n, tr) }));
const duel = (bpm: number, tr: number, g: number, pitch: Part[]): Score => ({ bpm, beats: BEATS, key: (2 + tr + 24) % 12, scale: [0, 3, 5, 7, 10], g, parts: moved(pitch, tr) });
const hook = (i: string, g: number, pan: number, wet: number, pat: string, st: number, lo: number, v: number, l = st * 1.8, o: Partial<Part> = {}) => P(i, g, pan, wet, arp(0, ALL, 4, pat, st, lo, v, l), o);

export const DUEL_SCORES = {
  /** Wood, skins and lungs. */
  duel0: () => duel(146, 2, 0.8, [...pit(), hook('marimba', 0.5, -0.3, 0.2, '0 2 1 3 2 1 4 2', 0.5, 52, 0.6), P('kalimba', 0.34, 0.36, 0.3, [...arp(a2, CE, 4, '4 . 5 . 6 5 . 4', 0.5, 64, 0.5), ...arp(a3, CE, 4, '4 . 5 . 6 5 . 4', 0.5, 64, 0.5)]), P('bamboo', 0.42, 0.14, 0.5, [...tune(i0, 'D5:7 -:1 F5:3 E5:4', 0.6), ...shape(tune(c, TC, 0.6), 16)], { a: 0.06, r: 0.24 }), P('drum', 0.34, 0.34, 0.2, ALL.flatMap((_, k): Note[] => [0.5, 1, 2, 2.5, 3.5].map((t) => [k * 4 + t, 0.2, 46, t === 2 ? 0.5 : 0.28])))]),
  /** Ice in the strings, and a lot of voices a long way off. */
  duel1: () => duel(138, -5, 0.84, [...pit({ voices: 0.8 }), hook('glass', 0.3, 0.38, 0.5, '4 . 5 . 6 . 5 .', 0.5, 74, 0.44, 1.2), P('piano', 0.5, -0.1, 0.3, [...stabs(ALL, 0, 38, 2, 0.6, 1.2), ...shape(tune(c, TC, 0.56), 16)]), P('choir', 0.3, 0, 0.7, hold(0, ALL, 4, 57, 2, 0.4), { a: 0.6, r: 1 })]),
  /** The band is still in the bandstand, playing for its life. */
  duel2: () => duel(154, 0, 0.8, [...pit(), P('piano', 0.44, 0.1, 0.16, ALL.flatMap((h, k) => [0.5, 1.5, 2.5, 3.5].flatMap((t) => up(h, 57, 3, h.h).map((m): Note => [k * 4 + t, 0.4, m, 0.44])))), P('reed', 0.34, 0.3, 0.26, [...shape(tune(a, TA, 0.6, 12), 16), ...shape(tune(a2, TE, 0.6, 12), 16), ...shape(tune(a3, TE, 0.64, 12), 16)], { a: 0.02, r: 0.08 }), P('celesta', 0.36, -0.34, 0.34, [...arp(b, CB, 4, '3 5 4 6 5 7 6 4', 0.5, 69, 0.5), ...shape(tune(c, TC, 0.6, 12), 16)]), P('drum', 0.2, 0.2, 0.16, snare(0.42))]),
  /** Very much on time. */
  duel3: () => duel(150, 2, 0.78, [...pit(), hook('pluck', 0.34, 0.36, 0.26, '0 3 1 4 2 5 3 4 0 3 1 4 2 5 6 5', 0.25, 55, 0.5, 0.3), hook('pluck', 0.24, -0.42, 0.3, '. 5 . . 6 . 4 .', 0.5, 67, 0.5), P('vibes', 0.34, -0.1, 0.32, [...stabs(ALL, 0, 60, 3, 0.4, 0.9), ...shape(tune(c, TC, 0.6, 12), 16)]), P('drum', 0.4, 0, 0.1, ALL.flatMap((_, k): Note[] => [0, 1, 2, 3].flatMap((t): Note[] => [[k * 4 + t, 0.2, 36, 0.62], [k * 4 + t + 0.5, 0.2, 42, 0.5], [k * 4 + t + 0.25, 0.1, 42, 0.2], [k * 4 + t + 0.75, 0.1, 42, 0.24]])))]),
  /** By moonlight, and all of it slightly too beautiful to hurry. */
  duel4: () => duel(134, -4, 0.84, [...pit({ lead: 0.8, voices: 0.9 }), hook('harp', 0.46, -0.3, 0.36, '0 2 4 5 6 5 4 2 0 2 4 5 7 6 5 4', 0.25, 50, 0.46, 0.8), P('celesta', 0.36, 0.38, 0.4, [...arp(a, CA, 4, '5 . 4 . 6 . 5 7', 0.5, 70, 0.44), ...arp(b, CB, 4, '5 7 6 . 5 . 4 6', 0.5, 70, 0.44), ...shape(tune(c, TC, 0.6, 12), 16)]), P('bell', 0.3, 0.2, 0.6, bass(0, ALL, 4, 57, 0.44, [[0, 3.6, 0]])), P('choir', 0.32, 0, 0.6, [...tune(i0, 'D5:4 F5:4 F5:4 E5:4', 0.44), ...shape(tune(c, TC, 0.44), 16)], { a: 0.2, r: 0.6 })]),
  /** The last one. Everybody who is left. */
  duel5: () => duel(144, 0, 0.78, [...pit({ lead: 1.05, voices: 1.15 }), P('piano', 0.56, 0, 0.3, [...stabs(ALL, 0, 26, 2, 0.66, 1.3), ...shape(tune(c, TC, 0.5, 12), 16)]), P('bell', 0.4, 0.24, 0.6, bass(0, ALL.filter((_, k) => k % 2 === 0), 8, 50, 0.6, [[0, 7.6, 0]])), P('box', 0.36, 0.3, 0.5, shape(tune(c, TC, 0.6, 12), 16)), hook('glass', 0.22, -0.4, 0.5, '. 4 . 6 . 5 . 7', 0.5, 69, 0.4, 1), P('choir', 0.26, 0, 0.7, hold(0, [...I0, ...CA], 4, 53, 3, 0.4), { a: 0.4, r: 0.8 })]),
};
/** Settled. The tune comes home, in the major, with everything open. */
export function triumph(): Score {
  const cs = bars('D G D/F# G D D');
  return { bpm: 106, beats: 20, key: 2, scale: [0, 2, 4, 7, 9], g: 0.72, loop: false, parts: [
    P('brass', 0.46, -0.2, 0.4, [...tune(0, 'D4:2 A3 B3 D4 E4 F#4:2 E4 D4 E4 G4', 0.7), ...tune(12, 'F#4 A4 D5:5', 0.76), ...tune(12, 'D4:2 F#4:5', 0.5), ...tune(0, 'F#3:3 G3:3 A3:3 B3:3', 0.44)], { a: 0.03, r: 0.5 }),
    P('horn', 0.4, 0.3, 0.44, [...tune(0, 'D3:3 G2:3 F#2:3 G2:3 D3:7', 0.6), ...tune(12, 'A3:7', 0.5)], { a: 0.05, r: 0.8 }), P('strings', 0.4, 0.1, 0.44, [...tune(0, 'D5:2 A4 B4 D5 E5 F#5:2 E5 D5 E5 G5', 0.62), ...tune(12, 'F#5 A5 D6:5', 0.66), ...hold(0, cs, 3, 57, 3, 0.4)], { a: 0.04, r: 0.9 }),
    P('chorus', 0.34, 0, 0.56, [...hold(6, cs.slice(2), 3, 60, 3, 0.5)], { a: 0.2, r: 1.2 }), P('bass', 0.5, 0, 0.1, bass(0, cs, 3, 31, 0.7)), P('bell', 0.34, 0.26, 0.6, [...tune(0, 'D5:6', 0.5), ...tune(12, 'D5:7', 0.6), ...tune(14, 'A5:5', 0.3)]),
    P('harp', 0.46, -0.3, 0.44, [...arp(0, cs.slice(0, 4), 3, '0 2 4 5 6 7', 0.5, 50, 0.5), ...['D4', 'F#4', 'A4', 'B4', 'D5', 'F#5', 'A5', 'B5', 'D6', 'F#6'].flatMap((n, i) => tune(12 + i * 0.12, `${n}:4`, 0.42 + i * 0.02))]), P('celesta', 0.4, 0.3, 0.44, tune(14, 'A5:.5 B5:.5 D6:.5 E6:.5 F#6:3', 0.5)),
    P('drum', 0.6, 0, 0.3, [[0, 1, 50, 0.9], [0, 2, 49, 0.6], [3, 1, 35, 0.5], [6, 1, 35, 0.6], [9, 1, 35, 0.5], ...Array.from({ length: 12 }, (_, i): Note => [10.5 + i / 8, 0.2, 39, 0.16 + i * 0.05]), [12, 1, 50, 1], [12, 3, 49, 0.8], [13, 1, 35, 0.6], [14, 1, 50, 0.9]]),
  ] };
}
