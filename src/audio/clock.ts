/**
 * What a kitchen clock plays once it has a whole tower to do it in. The first phrase of the valley's tune has exactly eleven
 * notes: `D A | B D E | F# E | D | B C# D`. Those are the eleven minutes. Up in the tower they are in the minor, because
 * nobody has fetched them yet, and at home they are not.
 */
import { arp, bars, bass, fray, hold, low, P, pah, shape, tune, up, type Ch, type Note, type Score } from './notes';

/** The eleven of them, in semitones from the home note: at home, and up there. */
export const ELEVEN = [0, -5, -3, 0, 2, 4, 2, 0, -3, -1, 0], LOST = [0, -5, -4, 0, 2, 3, 2, 0, -4, -1, 0];
/** When each of them comes, in beats. */
export const WHEN = [0, 2, 3, 4, 5, 6, 8, 9, 12, 13, 14];

const lift = (n: Note[], tr: number): Note[] => n.map(([t, l, m, v]) => [t, l, m + tr, v]);
const late = (n: Note[], by: number, k: number): Note[] => n.map(([t, l, m, v]) => [t + by, l, m, v * k]);
/** Tick, tock. Two of them to three in a bar, which is the clock's own business. */
const ticks = (from: number, to: number, st: number, v: number, miss: number[] = []): Note[] => { const o: Note[] = []; for (let k = 0, t = from; t < to - 1e-6; k++, t = from + k * st) if (!miss.includes(t)) o.push([t, 0.1, k % 2 ? 61 : 60, v * (k % 2 ? 0.8 : 1)]); return o; };

// ---------------------------------------------------------------- the tower: a waltz, and exactly two ticks to the second
/** Eleven floors of it. Every storey brings a few more players in (`high`); rides open it up, and scuffles do what they do. */
function tower(): Score {
  const I = bars('Dm Dm Dm Dm'), A1 = bars('Dm Gm/D Dm/F Bb Gm Dm/F Em7b5 A7'), A2 = bars('Dm Gm/D Dm/F Bb Gm A7/C# Dm Dm'), B = bars('Bb C F Dm Gm C F F Bb C Am7 Dm Gm Em7b5 A7 A7'), G4 = bars('Dm Bb Gm A7'), R = [...G4, ...G4, ...G4, ...G4, ...G4], CO = bars('Gm Dm/F Em7b5 A7'), all = [...I, ...A1, ...A2, ...B, ...R, ...A2, ...CO];
  const a1 = 12, a2 = 36, b = 60, r = 108, a3 = 168, co = 192, end = 204, W = 12;
  const T1 = 'D5:2 A4 Bb4 D5 E5 F5:2 E5 D5:3 Bb4 D5 G5 F5:2 D5 E5 G5 Bb5 A5:3', T2 = 'D5:2 A4 Bb4 D5 E5 F5:2 A5 Bb5:2 A5 G5 Bb5 D5 C#5 E5 G5 F5:2 E5 D5:3', H2 = 'F4:2 F4 G4 Bb4 D5 D5:2 F5 F5:2 D5 Bb4 D5 Bb4 A4:2 C#5 D5:2 A4 F4:3';
  const B1 = 'F5:2 D5 G5:2 E5 A5:3 F5:2 A5 Bb5:2 D6 C6:2 Bb5 A5:3 C6 A5 F5', B2 = 'D6:3 C6:2 Bb5 A5:2 C6 F5:3 G5 A5 Bb5 Bb5:2 G5 E5:2 C#5 A4:3', TB = `${B1} ${B2}`, CB = 'D3:3 E3:3 F3:3 A3:2 F3 G3:3 E3:3 F3:3 A3:3 Bb3:3 G3:3 C3:3 D3:3 Bb2:3 G2:3 A2:3 C#3:3';
  // three wheels of different sizes, all of them turning round the same four bars
  const w1 = 'D5:2 A4 Bb4 D5 F5 G5:2 F5 E5:3', w2 = 'F5:2 D5 D5 F5 Bb5 Bb5 A5 G5 A5:3', w3 = 'A5:2 F5 D5:2 F5 G5 D5 Bb4 C#5:3', wheel = (from: number, list: string[], v: number, tr = 0) => list.flatMap((w, i) => shape(tune(r + (from + i) * W, w, v, tr), W));
  return { bpm: 120, beats: end, key: 2, scale: [0, 3, 5, 7, 10], g: 0.94, parts: [
    P('drum', 0.34, -0.1, 0.34, ticks(0, end, 1, 0.62, [11, 107])), P('drum', 0.2, 0.3, 0.4, [a1, a2, b, b + 24, r, r + 24, a3, co].flatMap((t): Note[] => [[t - 0.75, 0.6, 62, 0.4], [t, 0.4, 63, 0.7]])),
    P('box', 0.6, 0.12, 0.42, [...arp(0, I, 3, '0 2 2', 1, 74, 0.34, 1.6), ...shape(tune(a1, T1, 0.6, 12), 24), ...shape(tune(a2, T2, 0.62, 12), 24), ...wheel(0, [w1, w2, w3, w1], 0.56, 12), ...arp(r + 4 * W, G4, 3, '0 1 2 3 2 1', 0.5, 74, 0.4, 1), ...shape(tune(a3, T2, 0.5, 12), 24), ...shape(tune(co, 'Bb4 D5 G5 F5:2 D5 E5 G5 Bb5 A5:3', 0.46, 12), 12)]),
    P('celesta', 0.34, 0.34, 0.42, [...wheel(1, [w1, w2, w3, w1], 0.5, 12), ...shape(tune(b + 24, B2, 0.4), 24)]),
    P('pluck', 0.3, -0.34, 0.24, [...pah(a1, A1, 57, 0.42), ...pah(a2, A2, 57, 0.44), ...arp(r, R, 3, '0 2 1 3 2 1', 0.5, 57, 0.36, 0.4), ...pah(a3, A2, 57, 0.46), ...pah(co, CO, 57, 0.36)]),
    P('harp', 0.4, -0.2, 0.36, [...tune(0, 'D3:6 A2:6', 0.4), ...arp(b, B, 3, '0 2 4 5 4 2', 0.5, 50, 0.46), ...arp(a3, A2, 3, '0 2 4 6 4 2', 0.5, 50, 0.42)]),
    P('bass', 0.48, 0, 0.1, [...bass(a1, [...A1, ...A2], 3, 36, 0.6, [[0, 1.3, 0]]), ...bass(b, B, 3, 34, 0.56, [[0, 2.5, 0]]), ...bass(r, R, 3, 34, 0.6, [[0, 1.4, 0]]), ...bass(a3, [...A2, ...CO], 3, 36, 0.64, [[0, 1.5, 0]])]),
    P('reed', 0.28, -0.26, 0.34, [...shape(tune(b, B1, 0.6), 24), ...wheel(2, [w1, w2, w3], 0.5), ...shape(tune(a3, H2, 0.44), 24)], { a: 0.05, r: 0.16 }),
    P('flute', 0.24, 0.24, 0.44, [...shape(tune(b + 24, B2, 0.54), 24), ...wheel(3, [w2, w1], 0.44, 12)], { a: 0.07, r: 0.2 }),
    P('cello', 0.32, -0.12, 0.34, [...shape(tune(b, CB, 0.5), 24), ...bass(r, R, 3, 45, 0.4, [[0, 2.8, 0]]), ...bass(a3, A2, 3, 45, 0.42)], { a: 0.1, r: 0.3 }),
    P('pad', 0.24, 0, 0.5, [...hold(0, I, 3, 50, 2, 0.34), ...hold(a2, A2, 3, 53, 3, 0.26), ...hold(b, B, 3, 53, 3, 0.32), ...hold(r, R, 3, 53, 3, 0.26), ...hold(a3, [...A2, ...CO], 3, 53, 3, 0.32)], { a: 0.7, r: 1 }),
    P('bell', 0.28, 0.22, 0.62, [a1, a2, b, b + 24, r, a3].flatMap((t) => tune(t, 'D4:9', 0.44))),
    // further up there is more of everybody
    P('strings', 0.32, 0.16, 0.44, [...hold(a1, [...A1, ...A2], 3, 57, 3, 0.3), ...shape(tune(b, TB, 0.42), 24), ...hold(b, B, 3, 57, 3, 0.26), ...hold(r, R, 3, 57, 3, 0.36), ...shape(tune(a3, T2, 0.6), 24), ...hold(a3, A2, 3, 57, 3, 0.34)], { layer: 'high', a: 0.16, r: 0.5 }),
    P('horn', 0.34, -0.34, 0.5, [...bass(a1, A1, 3, 45, 0.4, [[0, 2.7, 0]]), ...lift(shape(tune(a2, H2, 0.46), 24), -12), ...bass(b, B, 3, 41, 0.42, [[0, 2.7, 0]]), ...lift(wheel(2, [w1, w1, w1], 0.42), -12), ...lift(shape(tune(a3, T2, 0.56), 24), -12)], { layer: 'high', a: 0.09, r: 0.4 }),
    P('choir', 0.28, 0, 0.7, [...hold(b, B, 3, 57, 3, 0.4), ...hold(r + 2 * W, R.slice(8), 3, 57, 3, 0.36), ...hold(a3, A2, 3, 57, 3, 0.4)], { layer: 'high', a: 0.4, r: 1 }),
    P('drum', 0.5, 0, 0.3, [...[a1, a2, b, r, a3].flatMap((t): Note[] => [[t, 0.4, 50, 0.6]]), ...[...A1, ...A2, ...B, ...R, ...A2].flatMap((_, k): Note[] => [[a1 + k * 3, 0.3, 35, k % 4 ? 0.3 : 0.5], ...(k % 4 === 3 ? ([[a1 + k * 3 + 2, 0.2, 35, 0.24], [a1 + k * 3 + 2.5, 0.2, 35, 0.34]] as Note[]) : [])])], { layer: 'high' }),
    P('celesta', 0.24, -0.42, 0.44, arp(0, all, 3, '3 5 4 6 5 7', 0.5, 69, 0.42), { layer: 'lift' }), P('strings', 0.24, 0.1, 0.5, hold(0, all, 3, 69, 3, 0.34), { layer: 'lift', a: 0.4, r: 0.8 }),
    ...fray(all, 3, 0.5, 1),
  ] };
}

// ---------------------------------------------------------------- the bird: everything it does comes again 1.3 seconds later
/** Two beats are one and a third of a second, to the hair: whoever listens knows when to jump. */
const BPM = 60 / 0.65;
const i0 = 0, a = 16, b = 48, c = 80, a3 = 112, BEATS = 144;
const I0 = bars('Dm Dm Bb A7'), CA = bars('Dm Bb C Dm Gm F A7sus4 A7'), CB = bars('Bb C Dm F Gm Dm/F Em7b5 A7'), CC = bars('Dm Dm Bb/D Bb/D Gm/D Gm/D A7 A7'), CE = bars('Dm Bb C Dm Gm F A7 Dm'), ALL = [...I0, ...CA, ...CB, ...CC, ...CE];
const T = 'D4:1.5 A3:.5 Bb3:.5 C4:.5 D4 F4:1.5 E4:.5 D4:2 E4:1.5 C4:.5 D4:.5 E4:.5 G4 F4 E4 D4:2 G4:1.5 D4:.5 F4:.5 G4:.5 Bb4 A4:1.5 G4:.5 F4:2 ', TA = T + 'E4 F4 G4 E4 A4:4', TE = T + 'E4 F4 G4 C#5 D5:4';
const TB = 'D5:3 F5 E5:2 C5 E5 F5:3 A5 A5:2 G5 F5 Bb5:3 A5 A5:2 F5 D5 E5 F5 G5 Bb5 A5:3 G5:.5 E5:.5', TC = 'D5:2 A4:2 Bb4 D5 E5:2 F5:2 E5:2 D5:4 G5:2 F5 E5 D5:2 Bb4:2 C#5 E5 G5 A5 Bb5:2 A5:2';
/** Three, three and two, twice over: where the weight falls, in sixteenths. */
const AC = [0, 3, 6, 8, 11, 14];
/** The third of every chord and then the note under it. It has only ever had the one thing to say. */
const call = (cs: Ch[], at: number, lo: number, v: number, l = 0.9): Note[] => cs.flatMap((h, k): Note[] => { const root = low({ ...h, b: h.t[0] }, lo), third = h.t[1] === undefined ? 4 : (h.t[1] - h.t[0] + 12) % 12, t = at + k * 4; return [[t, 0.42, root + third, v], [t + 0.5, l, root, v * 0.94]]; });
const quick = (cs: Ch[], at: number, v: number): Note[] => cs.flatMap((h, k) => { const r = low(h, 38), five = h.t.includes((r + 7) % 12) ? 7 : 12; return Array.from({ length: 16 }, (_, i): Note => [at + k * 4 + i / 4, 0.19, AC.includes(i) ? r : i % 2 ? r + 12 : r + five, AC.includes(i) ? v : v * 0.52]); });
const stabs = (cs: Ch[], at: number, lo: number, v: number, l = 0.42): Note[] => cs.flatMap((h, k) => [3, 6, 11, 14].flatMap((i) => up(h, lo, 3, h.h).map((m): Note => [at + k * 4 + i / 4, l, m, i === 3 ? v : v * 0.76])));
function cuckoo(): Score {
  const quiet = (t: number) => t >= c && t < c + 16;
  const skins: Note[] = ALL.flatMap((_, k) => { const t = k * 4, o: Note[] = []; if (!quiet(t) || k % 2 === 0) o.push([t, 0.4, 50, 0.9]); if (!quiet(t)) { for (const i of AC) o.push([t + i / 4, 0.3, 35, i ? 0.6 : 0.95]); for (const i of [2, 4, 7, 10, 12, 13]) o.push([t + i / 4, 0.2, 37, i === 4 || i === 12 ? 0.44 : 0.2]); o.push([t + 1, 0.3, 40, 0.6], [t + 3, 0.3, 40, 0.66]); } if (k % 4 === 3) for (let i = 0; i < 4; i++) o.push([t + 3 + i / 4, 0.2, i > 1 ? 35 : 40, 0.4 + i * 0.13]); if (t >= c + 24) for (let i = 0; i < 16; i++) o.push([t + i / 4, 0.2, 39, 0.12 + 0.46 * ((t - c - 24 + i / 4) / 8)]); return o; });
  return { bpm: BPM, beats: BEATS, key: 2, scale: [0, 3, 5, 7, 10], g: 0.74, parts: [
    // it is still a clock
    P('drum', 0.36, 0.1, 0.34, ticks(0, BEATS, 0.5, 0.7)), P('drum', 0.3, -0.3, 0.34, [i0 + 12, a + 28, b + 28, c + 24, c + 28, a3 + 28].flatMap((t): Note[] => [0, 1, 2, 3].map((i): Note => [t + i, 0.5, 62, 0.4 + 0.12 * i]))), P('drum', 0.6, 0, 0.26, skins), P('drum', 0.3, 0.14, 0.4, [a, a + 16, b, b + 16, c, a3, a3 + 16].map((t): Note => [t, 2, 49, 0.7])),
    P('bell', 0.42, 0, 0.62, [...[i0, i0 + 8, a, b, c, a3].flatMap((t) => tune(t, 'D4:7', 0.66)), ...tune(c + 16, 'D4:4 G3:4 A3:4 A3:4', 0.5)]),
    // cuckoo: once from the whole orchestra, and then in gold
    P('brass', 0.44, -0.18, 0.36, [...call(I0, i0, 57, 0.7), ...call(CA, a, 60, 0.62), ...call(CE, a3, 60, 0.68), ...call(CB, b, 57, 0.44)], { a: 0.02, r: 0.12 }), P('strings', 0.3, 0.26, 0.36, [...call(CA, a, 72, 0.5), ...call(CE, a3, 72, 0.56)], { a: 0.012, r: 0.1 }),
    P('glass', 0.34, 0.4, 0.62, [...late(call(I0, i0, 69, 0.6, 1.4), 2, 1), ...late(call(CA, a, 72, 0.6, 1.4), 2, 1), ...late(call(CB, b, 69, 0.6, 1.4), 2, 1), ...late(call(CE, a3, 72, 0.64, 1.4), 2, 1)]), P('celesta', 0.34, 0.34, 0.46, [...late(call(CA, a, 72, 0.6), 2, 1), ...late(call(CE, a3, 72, 0.62), 2, 1), ...arp(b, CB, 4, '3 5 4 6 5 7 6 4', 0.5, 69, 0.4)]),
    P('box', 0.5, 0.16, 0.5, [...call(I0.slice(0, 2), i0, 77, 0.5), ...shape(tune(c, TC, 0.64, 12), 16), ...late(shape(tune(c, TC, 0.64, 12), 16), 2, 0.3)]),
    // and underneath, the valley's own tune, twice as large
    P('horn', 0.42, -0.36, 0.44, [...shape(tune(a, TA, 0.62), 16), ...bass(b, CB, 4, 41, 0.5, [[0, 3.6, 0]]), ...bass(c + 16, CC.slice(4), 4, 38, 0.46, [[0, 3.8, 0]]), ...shape(tune(a3, TE, 0.7), 16)], { a: 0.05, r: 0.3 }), P('brass', 0.3, 0.2, 0.36, [...lift(shape(tune(a, TA, 0.5), 16), -12), ...lift(shape(tune(a3, TE, 0.6), 16), -12), ...tune(c + 24, 'A3:1.5 A3:1.5 C#4 E4:1.5 G4:1.5 A4', 0.6)], { a: 0.04, r: 0.2 }),
    P('cello', 0.4, -0.22, 0.18, [...quick(I0, i0, 0.5), ...quick(CA, a, 0.66), ...quick(CB, b, 0.6), ...quick(CC.slice(4), c + 16, 0.5), ...quick(CE, a3, 0.7)], { a: 0.008, r: 0.04 }), P('bass', 0.5, 0, 0.08, [...bass(0, [...I0, ...CA, ...CB], 4, 28, 0.7, [[0, 0.7, 0], [0.75, 0.6, 0], [1.5, 0.45, 7], [2, 0.7, 0], [2.75, 0.6, 0], [3.5, 0.45, 7]]), ...bass(c, CC, 4, 28, 0.5, [[0, 3.6, 0]]), ...bass(a3, CE, 4, 28, 0.74, [[0, 0.7, 0], [0.75, 0.6, 0], [1.5, 0.45, 7], [2, 0.7, 0], [2.75, 0.6, 0], [3.5, 0.45, 7]])]),
    P('strings', 0.4, 0.1, 0.4, [...shape(tune(b, TB, 0.68), 16), ...hold(c, CC, 4, 57, 3, 0.3)], { a: 0.06, r: 0.24 }), P('pluck', 0.3, -0.4, 0.26, arp(0, ALL, 4, '0 2 4 3 5 4 2 3', 0.25, 62, 0.46, 0.24)),
    // it gets serious
    P('strings', 0.32, 0.3, 0.32, [...stabs(CA, a, 57, 0.46), ...stabs(CB, b, 57, 0.4), ...stabs(CE, a3, 57, 0.5)], { layer: 'two', a: 0.012, r: 0.08 }), P('chorus', 0.42, 0, 0.55, [...hold(a, CA, 4, 57, 3, 0.4), ...hold(b, CB, 4, 60, 3, 0.48), ...hold(c, CC, 4, 57, 3, 0.36), ...shape(tune(a3, TE, 0.6), 16)], { layer: 'two', a: 0.1, r: 0.4 }),
    P('drum', 0.36, 0.2, 0.2, ALL.flatMap((_, k): Note[] => Array.from({ length: 16 }, (_x, i): Note => [k * 4 + i / 4, 0.1, 39, i % 4 === 0 ? 0.42 : i % 2 ? 0.16 : 0.26])), { layer: 'two' }),
    // it gets personal, and somebody has wound it up too far
    P('strings', 0.26, 0.42, 0.3, [...arp(a, CA, 4, '0 1 2 3 2 1 0 1 2 3 4 3 2 1 0 1', 0.25, 69, 0.52, 0.2), ...arp(b, CB, 4, '0 2 1 3 2 4 3 5 4 6 5 4 3 2 1 0', 0.25, 69, 0.5, 0.2), ...arp(c, CC, 4, '0 1 2 1', 0.25, 69, 0.34, 0.2), ...arp(a3, CE, 4, '0 1 2 3 2 1 0 1 2 3 4 3 2 1 0 1', 0.25, 69, 0.56, 0.2)], { layer: 'three', a: 0.008, r: 0.04 }),
    P('brass', 0.42, 0.06, 0.4, [...tune(a, 'D5:4 F5:4 G5:4 A5:4 Bb5:4 D6:4 E5:4 A5:4', 0.42), ...lift(shape(tune(b, TB, 0.6), 16), -12), ...tune(a3, 'D5:4 F5:4 G5:4 A5:4 Bb5:4 D6:4 C#6:4 D6:4', 0.5)], { layer: 'three', a: 0.05, r: 0.24 }), P('chorus', 0.46, 0, 0.55, [...lift(shape(tune(a, TA, 0.6), 16), 12), ...shape(tune(b, TB, 0.6), 16), ...lift(shape(tune(a3, TE, 0.66), 16), 12)], { layer: 'three', a: 0.05, r: 0.24 }), P('drum', 0.3, -0.3, 0.3, ALL.flatMap((_, k): Note[] => [[k * 4, 1, 49, k % 2 ? 0.2 : 0.46], [k * 4 + 2, 0.4, 51, 0.34]]), { layer: 'three' }),
  ] };
}

// ---------------------------------------------------------------- the pictures at the end
/** Where each of the eight pictures starts, in bars of 2.1 seconds. Whoever turns the page early takes the band along. */
export const PAGES = [0, 4, 8, 11, 16, 21, 26, 32], LAST = 37, BAR = 2.1;
/**
 * Taking eleven minutes home. The notes themselves are left out where the minutes are about to play them: ten of them come
 * down on the table one after another, and then everybody has to wait for the last.
 */
function home(): Score {
  const [p0, p1, p2, p3, p4, p5, p6, p7] = PAGES.map((x) => x * 3), W0 = bars('Dm Gm/D A7 D'), W2 = bars('Bm A/C# A7sus4'), W3 = bars('D G D/F# Em7 A7'), W4 = bars('Gmaj7 D/F# Em7 G A7sus4'), W6 = bars('Bm G D/F# G A7sus4 A7'), W7 = bars('D G D/F# A7 D'), END = 'D5:2 A4 B4 D5 E5 F#5:2 A5 G5 F#5 E5 D5:4';
  return { bpm: 180 / BAR, beats: LAST * 3 + 3, key: 2, scale: [0, 2, 4, 7, 9], g: 1, loop: false, parts: [
    // it had to duck
    P('pluck', 0.44, -0.2, 0.2, [...tune(p0, 'D3 - A2 D3 - G2 A2 - E3 D3 A2 D2'.replace(/ - /g, ' -:1 '), 0.62), ...pah(p0, W0, 57, 0.36), ...pah(p3, W3, 57, 0.4)]), P('reed', 0.34, 0.16, 0.3, [...tune(p0, 'F5:.75 D5:2.25 F5:.75 D5:2.25 E5:.75 C#5:2.25 F#5:.75 D5:2', 0.56), ...shape(tune(p3, 'D5:2 A4 B4 D5 E5 F#5:2 A5 G5:2 F#5 E5:2 C#5', 0.62), 15)], { a: 0.04, r: 0.16 }), P('celesta', 0.3, 0.3, 0.4, [...late(tune(p0, 'F5:.75 D5:2.25 F5:.75 D5:2.25 E5:.75 C#5:2', 0.4, 12), 1.5, 1), ...tune(p2, 'B4 D5 F#5 E5:2 C#5 D5:.5 E5:2.5', 0.5, 12)]),
    // the clock is on the wall the whole time, and nobody looks at it
    P('drum', 0.22, 0.34, 0.3, [...ticks(p1, p2, 0.75, 0.34), ...ticks(p5, p6, 0.75, 0.7)]), P('piano', 0.5, -0.06, 0.34, [...bass(p3, W3, 3, 38, 0.46, [[0, 1.4, 0]]), ...tune(p4, 'B4:3 A4:3 G4 A4 B4 D5:3 E5:2 D5', 0.46), ...bass(p4, W4, 3, 38, 0.34, [[0, 2.8, 0]]), ...tune(p6, 'D5:2 F#5 G5:3', 0.44)]),
    P('harp', 0.44, -0.3, 0.42, [...arp(p1, bars('D G A7'), 3, '0 2 4', 1, 45, 0.34, 3), ...tune(p1 + 9, 'A2:3', 0.3), ...'D3 A3 D4 F#4'.split(' ').flatMap((n, i) => tune(p1 + 10 + i * 0.09, `${n}:2`, 0.42)), ...arp(p4, W4, 3, '0 2 4', 1, 50, 0.28, 3), ...arp(p6 + 6, W6.slice(2), 3, '0 2 4 5 6 7', 0.5, 50, 0.44), ...arp(p7, W7.slice(0, 4), 3, '0 2 4 6 5 4', 0.5, 50, 0.5), ...'D3 A3 D4 F#4 A4 D5 F#5 A5 D6'.split(' ').flatMap((n, i) => tune(p7 + 12 + i * 0.12, `${n}:4`, 0.44))]),
    P('pad', 0.3, 0, 0.5, [...hold(p1, bars('D G A7'), 3, 54, 3, 0.36), ...tune(p1 + 9, 'A3:1', 0.3), ...tune(p1 + 9, 'E4:1', 0.3), ...hold(p1 + 10, bars('D'), 2, 54, 3, 0.4), ...hold(p2, W2, 3, 54, 3, 0.32), ...hold(p5, bars('D5 D5 D5 A7sus4 D'), 3, 50, 2, 0.34)], { a: 0.5, r: 1 }),
    P('strings', 0.36, 0.1, 0.48, [...hold(p3, W3, 3, 57, 3, 0.26), ...hold(p4, W4, 3, 57, 4, 0.36), ...hold(p6, W6, 3, 57, 4, 0.4), ...tune(p6 + 6, 'A4:2 D5 B4 D5 G5 A5:2 D5 E5 G5 C#6', 0.52), ...hold(p7, W7, 3, 57, 4, 0.44), ...shape(tune(p7, END, 0.68), 15), ...shape(tune(p7, END, 0.44, 12), 15)], { a: 0.2, r: 0.8 }), P('cello', 0.34, -0.2, 0.4, [...bass(p2, W2, 3, 45, 0.34), ...shape(tune(p4, 'G3:3 F#3:3 E3:3 G3:3 A3:3', 0.44), 15), ...bass(p6, [...W6, ...W7], 3, 45, 0.48)], { a: 0.16, r: 0.5 }),
    P('choir', 0.26, 0, 0.7, [...hold(p4 + 3, W4.slice(1), 3, 57, 3, 0.28), ...hold(p6 + 6, W6.slice(2), 3, 60, 3, 0.42), ...hold(p7, W7, 3, 60, 3, 0.5)], { a: 0.6, r: 1.4 }), P('flute', 0.26, 0.28, 0.44, [...tune(p3 + 6, 'A5:3 B5:3 A5:2 G5', 0.4), ...shape(tune(p7, END, 0.46, 12), 15)], { a: 0.08, r: 0.24 }),
    // up the chimney, and all the way back
    P('horn', 0.38, -0.32, 0.46, [...tune(p6 + 6, 'F#3:3 G3:3 A3:3 A3 C#4 E4', 0.5), ...shape(tune(p7, END, 0.6, -12), 15)], { a: 0.08, r: 0.6 }), P('brass', 0.3, 0.22, 0.44, [...tune(p7, 'F#3:3 G3:3 A3:3 G3:3 F#3:4', 0.5), ...tune(p7, 'A3:3 B3:3 D4:3 C#4:3 A3:4', 0.46)], { a: 0.06, r: 0.6 }), P('bass', 0.46, 0, 0.1, [...bass(p6, [...W6, ...W7], 3, 31, 0.6, [[0, 2.7, 0]])]), P('bell', 0.36, 0.2, 0.6, [...tune(p7, 'D5:6', 0.56), ...tune(p7 + 12, 'D5:6', 0.6), ...tune(p7 + 12, 'A5:6', 0.24)]),
    P('drum', 0.5, 0, 0.32, [...Array.from({ length: 9 }, (_, i): Note => [p7 - 1.5 + i / 6, 0.2, 35, 0.12 + i * 0.05]), [p7, 1, 50, 0.86], [p7, 2, 49, 0.6], [p7 + 3, 1, 35, 0.4], [p7 + 6, 1, 35, 0.44], [p7 + 9, 1, 35, 0.44], [p7 + 11, 1, 35, 0.4], [p7 + 11.5, 1, 35, 0.5], [p7 + 12, 1, 50, 0.9], [p7 + 12, 3, 49, 0.6]]),
  ] };
}

/** There it is. Half a second to a tick, four strokes of the great bell, and the tune the size of a building. */
function arrival(): Score {
  const cs = bars('D5 Dm Gm/D Dm/F A7 D D'), m = 3;
  return { bpm: 120, beats: 21, key: 2, scale: [0, 3, 5, 7, 10], g: 0.8, loop: false, parts: [
    P('brass', 0.46, -0.2, 0.42, [...tune(0, 'D4:3', 0.8), ...tune(0, 'A3:3', 0.7), ...tune(m, 'D4:2 A3 Bb3 D4 E4 F4:2 A4 G4 F4 E4 F#4:6', 0.72), ...tune(m, 'A3:3 G3:3 A3:3 A3:3 A3:6', 0.44)], { a: 0.03, r: 0.5 }), P('horn', 0.44, 0.28, 0.46, [...tune(0, 'D3:3 D3:3 D3:3 F3:3 A2:3 D3:6', 0.66), ...tune(m, 'F3:3 Bb3:3 A3:3 C#4:3 A3:6', 0.46)], { a: 0.05, r: 0.8 }),
    P('strings', 0.42, 0.1, 0.46, [...tune(0, 'D5:3', 0.7), ...tune(0, 'D6:3', 0.5), ...tune(m, 'D5:2 A4 Bb4 D5 E5 F5:2 A5 G5 F5 E5 F#5:3 A5:3', 0.7), ...hold(m, cs.slice(1), 3, 57, 3, 0.42)], { a: 0.04, r: 1 }), P('chorus', 0.42, 0, 0.6, [...hold(0, cs, 3, 60, 3, 0.52)], { a: 0.08, r: 1.4 }),
    P('bass', 0.54, 0, 0.12, bass(0, cs, 3, 31, 0.78)), P('harp', 0.4, -0.34, 0.44, [...arp(m, cs.slice(1, 5), 3, '0 2 4 5 6 7', 0.5, 50, 0.5), ...'D4 F#4 A4 D5 F#5 A5 D6 F#6'.split(' ').flatMap((n, i) => tune(15 + i * 0.14, `${n}:4`, 0.46))]), P('box', 0.4, 0.3, 0.5, tune(15, 'D6:.5 E6:.5 F#6:.5 A6:4', 0.5)),
    P('drum', 0.62, 0, 0.32, [[0, 1, 50, 1], [0, 3, 49, 0.9], [m, 1, 50, 0.8], [m + 3, 1, 35, 0.6], [m + 6, 1, 35, 0.6], [m + 9, 1, 35, 0.6], ...Array.from({ length: 12 }, (_, i): Note => [13.5 + i / 8, 0.2, 39, 0.12 + i * 0.04]), [15, 1, 50, 1], [15, 3, 49, 0.7]]), P('drum', 0.4, 0.1, 0.4, ticks(0, 21, 1, 0.7)),
  ] };
}

export const CLOCK_SCORES = { tower, duel6: cuckoo, home, arrival };
