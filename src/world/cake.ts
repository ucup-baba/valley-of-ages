import { TAU } from '../core/math';
import type { Geo } from './geo';
import { RED, V } from './tower/kit';

/** A pot of jam, with its hat on; or without, and a spoon in it. */
export function jar(g: Geo, hex: string, lid: string, open = false) {
  g.set('ceramic', hex).lathe([[0, 0], [0.034, 0], [0.038, 0.01], [0.038, 0.066], [0.031, 0.078], [0, 0.078]], 16); g.set('linen', '#fdf6e4').at(0, 0.036, 0, () => g.lathe([[0.0388, -0.017], [0.0388, 0.017]], 16, { from: -0.7, arc: 1.4 }));
  if (open) { g.set('ceramic', '#e9e2d2').at(0, 0.076, 0, () => g.torus(0.032, 0.003, 16, 5)); g.set('brass', '#d7d3c8').at(0.006, 0.07, 0, () => g.rod(V(0, 0, 0), V(0.045, 0.1, 0), 0.0028, 0.0022, 6)); return; }
  g.set('cloth', lid, 0.04).surf(28, 5, (u, w) => { const a = u * TAU, r = w < 0.5 ? 0.04 * (w / 0.5) : 0.04 + 0.016 * ((w - 0.5) / 0.5) * (1 + 0.35 * Math.cos(a * 8)); return V(Math.cos(a) * r, 0.086 - Math.max(0, w - 0.5) * 0.05, Math.sin(a) * r); }, { close: true, us: 2, vs: 0.6 }); g.set('ceramic', RED).at(0, 0.077, 0, () => g.torus(0.037, 0.0022, 18, 4));
}
/** An eighth of a sponge, from the middle out along `a`. Two storeys, with jam between them. */
export function slice(g: Geo, a: number) {
  const R = 0.13, n = 4, w = (TAU / 8) * 0.96, ring = (y: number) => [V(0, y, 0), ...Array.from({ length: n + 1 }, (_, i) => { const q = -w / 2 + (i / n) * w; return V(Math.sin(q) * R, y, Math.cos(q) * R); })];
  const layer = (y0: number, y1: number, hex: string, kind: 'plain' | 'ceramic' = 'plain') => { const b = ring(y0), t = ring(y1); g.set(kind, hex, 0.03).poly(t); g.poly([...b].reverse()); for (let i = 0; i < b.length; i++) { const j = (i + 1) % b.length; g.poly([b[i], b[j], t[j], t[i]]); } };
  g.at(0, 0, 0, () => { layer(0, 0.032, '#e3b768'); layer(0.032, 0.037, '#b32c3f', 'ceramic'); layer(0.037, 0.043, '#fdf6e6'); layer(0.043, 0.075, '#e6bd70'); layer(0.075, 0.08, '#fff9ee'); g.set('ceramic', '#c22f3f').at(0, 0.086, R * 0.68, () => g.ball(0.0125, 0.012, 0.0125, 9)); g.set('plant', '#7fa85a').at(0, 0.097, R * 0.68, () => g.ball(0.007, 0.0025, 0.007, 6)); }, a);
}
/** Where things stand on that table: to the right, how high, towards the gate. */
export const CAKE: [number, number, number] = [0.3, 0.833, -0.3], PLATES: [number, number, number][] = [[0.41, 0.742, 0.0], [-0.3, 0.742, -0.27]], TOP = 0.74;
/** What the table has on it once there is time for a second slice: cake, jam, and plates to eat it off. Four of eight slices are left. */
export function feast(g: Geo) {
  g.at(CAKE[0], TOP - 0.005, CAKE[2], () => g.set('ceramic', '#f7f1e4').lathe([[0, 0], [0.07, 0], [0.028, 0.02], [0.024, 0.07], [0.05, 0.086], [0.165, 0.092], [0.17, 0.1], [0.06, 0.096], [0, 0.096]], 30)); g.at(...CAKE, () => { for (let i = 0; i < 4; i++) slice(g, ((i + 3) / 8) * TAU); });
  g.at(-0.42, TOP - 0.005, -0.06, () => jar(g, '#a8243a', '#f1ead9', true)); for (const [x, , z] of PLATES) g.at(x, TOP - 0.005, z, () => { g.set('ceramic', '#f7f1e4').lathe([[0, 0], [0.05, 0], [0.088, 0.012], [0.09, 0.016], [0.05, 0.006], [0, 0.006]], 22); g.set('plain', '#d6a765', 0.12); for (let i = 0; i < 5; i++) g.at(Math.cos(i * 2.3) * 0.03, 0.007, Math.sin(i * 1.7) * 0.03, () => g.ball(0.0045, 0.003, 0.004, 5)); });
}
