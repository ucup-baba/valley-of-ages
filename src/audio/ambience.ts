import { G } from '../core/g';
import { clamp, damp, smooth } from '../core/math';
import { U } from '../render/uniforms';
import { AT, LAKE_R } from '../world/layout';
import { houseAt } from '../world/era2';
import { near, type Mix } from './mix';

/** What is always there, by age: Giants, Winter, 1899, 2140, the Long Garden, the Last Shore. */
const BEDS: [string, number[]][] = [
  ['wind', [0.2, 0.42, 0.15, 0.18, 0.13, 0.24]], ['leaves', [0.34, 0.03, 0.4, 0.26, 0.32, 0]], ['insects', [0.4, 0, 0.13, 0.05, 0.2, 0]],
  ['crickets', [0, 0, 0, 0, 0.42, 0]], ['waves', [0, 0, 0, 0, 0, 0.72]], ['drone', [0, 0, 0, 0, 0, 0.34]], ['city', [0, 0, 0, 0.36, 0, 0]],
];
interface Far { n: string; /** Seconds between, at least and at most. */ gap: [number, number]; /** How far off. */ d: [number, number]; g: number; h?: number; rate?: number; lp?: number; at?: [number, number]; ref?: number; when?: () => boolean }
/** What is heard now and then, some of it a long way away. */
const NOW: Far[][] = [
  [{ n: 'croak', gap: [5, 13], d: [6, 16], g: 0.4, at: AT.lake as any, h: 0 }, { n: 'ptero', gap: [14, 40], d: [30, 70], g: 0.7, h: 24, ref: 16 }, { n: 'longneck', gap: [26, 64], d: [80, 130], g: 0.9, ref: 34, lp: 900, rate: 0.86 }, { n: 'rocks', gap: [45, 100], d: [60, 100], g: 0.7, h: 20, ref: 20, lp: 2400 }, { n: 'trike', gap: [55, 120], d: [70, 110], g: 0.7, ref: 26, lp: 1000 }, { n: 'bird.b', gap: [9, 22], d: [14, 34], g: 0.3, h: 7, rate: 0.55 }],
  [{ n: 'howl', gap: [36, 90], d: [90, 140], g: 0.7, ref: 32, lp: 1500, h: 14 }, { n: 'iceboom', gap: [28, 76], d: [4, 22], g: 0.8, at: AT.lake as any, ref: 20 }, { n: 'crow', gap: [16, 48], d: [30, 60], g: 0.6, h: 12, ref: 12 }],
  [{ n: 'bird.a', gap: [2, 6], d: [10, 30], g: 0.34, h: 6 }, { n: 'bird.b', gap: [5, 14], d: [16, 40], g: 0.3, h: 9 }, { n: 'bird.c', gap: [6, 15], d: [10, 26], g: 0.4, h: 5 }, { n: 'cuckoo', gap: [26, 70], d: [50, 80], g: 0.8, h: 8, ref: 16, lp: 2600 }, { n: 'sheep', gap: [12, 34], d: [2, 12], g: 0.6, at: AT.pasture as any, ref: 10 }, { n: 'dog', gap: [50, 120], d: [90, 130], g: 0.6, ref: 26, lp: 1500 }, { n: 'church', gap: [80, 190], d: [120, 160], g: 1, ref: 40 }, { n: 'train', gap: [70, 170], d: [130, 170], g: 0.9, ref: 36 }, { n: 'crow', gap: [30, 64], d: [40, 70], g: 0.5, h: 14, ref: 12 }],
  [{ n: 'tram', gap: [20, 48], d: [50, 90], g: 0.8, ref: 22 }, { n: 'gull', gap: [14, 40], d: [30, 60], g: 0.5, h: 18, ref: 14 }, { n: 'bird.a', gap: [5, 14], d: [12, 30], g: 0.3, h: 7 }, { n: 'bird.c', gap: [12, 30], d: [14, 34], g: 0.3, h: 9 }, { n: 'chimes', gap: [26, 60], d: [20, 40], g: 0.5, h: 5, ref: 9 }],
  [{ n: 'owl', gap: [15, 42], d: [26, 54], g: 0.7, h: 7, ref: 12 }, { n: 'chimes', gap: [12, 32], d: [14, 36], g: 0.6, h: 4, ref: 9 }, { n: 'bird.c', gap: [14, 40], d: [14, 34], g: 0.34, h: 7, rate: 0.66 }, { n: 'croak', gap: [9, 24], d: [6, 16], g: 0.34, at: AT.lake as any, h: 0 }, { n: 'whale', gap: [60, 130], d: [90, 130], g: 0.6, ref: 34, rate: 1.24, lp: 1100, h: 40 }],
  [{ n: 'whale', gap: [38, 90], d: [100, 150], g: 0.9, ref: 40, lp: 900 }, { n: 'rocks', gap: [30, 80], d: [40, 90], g: 0.6, h: 14, ref: 18, lp: 2200 }, { n: 'iceboom', gap: [60, 130], d: [110, 150], g: 0.5, ref: 34, lp: 800, rate: 0.7 }],
];
/** Everything that goes on by itself. */
export class Ambience {
  private t: number[][] = NOW.map((l) => l.map((f) => 2 + Math.random() * f.gap[0] * 1.4)); private era = -1; private air = 0; private quiet = 0;
  constructor(private mix: Mix) {}
  update(dt: number) {
    const m = this.mix, P = G.player, p = P.pos, s = G.s, W = (e: number) => clamp(1 - Math.abs(s - e) * 1.35), water = U.uWater.value, gh = G.terrain.h(p.x, p.z), high = clamp((p.y - gh) / 26); const trip = G.travel.moving ? 1 : 0, title = G.mode === 'title' ? 0.6 : 1; this.quiet = damp(this.quiet, trip, 3, dt); const all = (1 - this.quiet * 0.85) * title;
    const gust = G.era === 1 && G.fire ? G.fire.gust * G.fire.exposed(p.x, p.z) : 0;
    for (const [n, g] of BEDS) { let v = 0; for (let e = 0; e < 6; e++) v += g[e] * W(e); if (n === 'wind') v = v * (1 + high * 1.3) + gust * 0.36; if (n === 'leaves' || n === 'insects' || n === 'crickets') v *= 1 - high * 0.75; if (n === 'waves') v *= 0.55 + 0.45 * smooth(16, 70, p.z); m.loop(n, n, v * all, { tc: 0.5, rate: n === 'wind' ? 1 + gust * 0.35 + high * 0.12 : 1 }); }
    // water, where there is some: louder at the edge of the lake than in the middle of the valley
    const dl = Math.abs(Math.hypot(p.x - AT.lake[0], p.z - AT.lake[1]) - LAKE_R + 2), a = Math.atan2(p.x - AT.lake[0], p.z - AT.lake[1]), wet = G.era !== 1 && G.era !== 5 ? 1 : 0; m.loop('lap', 'lap', wet * 0.55 * near(dl, 3, 46) * all, { at: { x: AT.lake[0] + Math.sin(a) * (LAKE_R - 2), y: water, z: AT.lake[1] + Math.cos(a) * (LAKE_R - 2) }, ref: 9 });
    if (G.era === 2) { const d = Math.hypot(p.x - AT.mill[0], p.z - AT.mill[1]); m.loop('mill', 'mill', 0.7 * near(d, 12, 60) * W(2) * all, { at: { x: AT.mill[0], y: G.terrain.h(AT.mill[0], AT.mill[1]) + 8, z: AT.mill[1] }, ref: 9 }); }
    if (G.era === 3) { const [x, z] = houseAt(5.5, 14.5), d = Math.hypot(p.x - x, p.z - z); m.loop('fountain', 'fountain', 0.6 * near(d, 4, 40) * W(3) * all, { at: { x, y: G.terrain.h(x, z) + 1, z }, ref: 5 }); }
    if (G.era === 1 && G.fire) { const f = G.fire.nearest(p); if (f) m.loop('fire', 'fire', (0.55 + 0.25 * f.s) * near(f.d, 4, 44) * W(1) * all, { at: { x: f.x, y: f.y + 0.5, z: f.z }, ref: 3.2 + f.s, rate: 1.1 - f.s * 0.08 }); if (P.hand.kind === 'torch') m.loop('torch', 'fire', 0.26 * G.fire.k, { rate: 1.3 + gust * 0.4 }); }
    // the machine keeps its own company
    const M = G.machine?.group?.position; if (M && G.mode !== 'title') { const d = m.far(M), on = G.save?.inMachine ? 1 : 0.5; m.loop('hum', 'hum', 0.24 * on * near(d, 2, 16) * (1 - this.quiet), { at: { x: M.x, y: M.y + 1, z: M.z }, ref: 2.4, rate: 0.98 + 0.03 * Math.sin(G.time * 0.4) }); }
    const k = trip ? clamp(0.25 + Math.abs(G.travel.speed ?? 0) * 0.9) : 0; m.loop('warp', 'warp', k * 0.5, { rate: 0.84 + k * 0.34, tc: 0.4, wet: 0.2 });
    // her own passage through things
    const st = P.state, v = P.vel.length(), fly = st === 'glide' || st === 'dive' || st === 'air' || st === 'zip' || (st === 'ride' && (G.both?.steed.behind ? !G.both.steed.afoot : !G.mounts?.riding || G.flight?.aloft)); this.air = damp(this.air, fly ? smooth(3, 17, v) * (st === 'glide' ? 0.6 : st === 'zip' ? 0.7 : 1) : st === 'ride' ? smooth(5, 13, v) * 0.5 : smooth(5, 9, v) * 0.1, 4, dt); m.loop('air', 'air', this.air * 0.85, { rate: 0.8 + this.air * 0.55 }); m.loop('wire', 'wire', st === 'zip' ? 0.3 + clamp(v / 16) * 0.4 : 0, { rate: 0.75 + clamp(v / 14) * 0.5, tc: 0.08 }); m.loop('slide', 'slide', st === 'slide' ? 0.4 * clamp(v / 6) : 0, { rate: 0.7 + v * 0.05, tc: 0.08 }); m.loop('under', 'under', st === 'under' ? 0.8 : 0, { tc: 0.12 });
    this.few(dt, trip || G.mode === 'title' ? 0 : 1);
  }
  private few(dt: number, on: number) {
    const e = G.era; if (e !== this.era) { this.era = e; this.t[e] = NOW[e].map((f) => 1.5 + Math.random() * f.gap[0] * 1.2); } if (!on || G.mode === 'cutscene') return; const p = G.player.pos, m = this.mix, busy = G.talk.active ? 0.35 : 1;
    for (const [i, f] of NOW[e].entries()) { this.t[e][i] -= dt * busy; if (this.t[e][i] > 0) continue; this.t[e][i] = f.gap[0] + Math.random() * (f.gap[1] - f.gap[0]); if (f.when && !f.when()) continue; const a = Math.random() * 6.283, d = f.d[0] + Math.random() * (f.d[1] - f.d[0]), c = f.at ?? [p.x, p.z], x = c[0] + Math.sin(a) * d, z = c[1] + Math.cos(a) * d; m.play(f.n, { at: { x, y: Math.max(G.terrain.h(x, z), U.uWater.value) + (f.h ?? 1), z }, g: f.g, ref: f.ref ?? 7, rate: f.rate ?? 1, jit: 0.09, lp: f.lp, wet: 0.3 }); }
  }
}
