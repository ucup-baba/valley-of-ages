import * as THREE from 'three';
import { clamp, lerp, smooth, TAU } from '../core/math';
import { heroPlain, outline } from '../render/hero';
import { Geo } from '../world/geo';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), RIBS = 8, LEN = 0.74, TOP = 0.98, STEPS = 24, FINE = 40;
/** Two colours of cloth each for the crown, the panels, the light band and the hem; then the lining, the handle and the ribbon. */
export type Dress = [string, string, string, string, string, string, string, string, string, string, string];
export const SUNNY: Dress = ['#2f7a96', '#2a6d88', '#f7bd4a', '#e8a038', '#fff4d8', '#f7e6c0', '#e2a83a', '#d6962f', '#d99a48', '#8a4a2e', '#c2452f'];
/** Rings of the canopy from the crown to the hem: from, to, rows, colours of the two sorts of panel. */
const BANDS: [number, number, number, number][] = [[0, 0.12, 2, 0], [0.12, 0.72, 6, 2], [0.72, 0.79, 1, 0], [0.79, 0.965, 2, 4], [0.965, 1, 1, 6]];
/** The curve of the open canopy, from the crown out: how far from the shaft, how far below the crown. */
const curve = (k: number) => { const p: [number, number][] = [[0, 0]]; for (let j = 1, r = 0, y = 0; j <= FINE; j++) { const t = (j - 0.5) / FINE, a = lerp(0.055 + 0.03 * Math.sin(t * 3), 1.42 - t * 0.66, k); r += (Math.sin(a) * LEN) / FINE; y -= (Math.cos(a) * LEN) / FINE; p.push([r, y]); } return p; };
const along = (p: [number, number][], i: 0 | 1, v: number) => { const s = i ? -1 : 1; for (let j = 1; j < p.length; j++) if (p[j][i] * s >= v) { const a = p[j - 1], b = p[j], f = (v - a[i] * s) / (b[i] * s - a[i] * s || 1); return lerp(a[1 - i], b[1 - i], f) * -s; } return -1; };
/** How much larger the umbrella is drawn when somebody has to sit in it, and how deep a person of that weight presses it in. */
export const HULL = 1.16, DRAUGHT = 0.16, WIDE = 0.745;
const OPEN = curve(1);
/** Upside down: how high the cloth stands above the crown at this distance from the shaft. */
export const bowl = (r: number) => { const y = along(OPEN, 0, r / HULL); return y < 0 ? 0.39 : y * HULL; };
/** Merryn's umbrella: parasol, parachute, shield, hook, sabre and, upside down, boat. The hand holds the origin; the shaft runs up +y. */
export class Umbrella {
  group = new THREE.Group(); open = 0; private canopy: THREE.Mesh; private ink: THREE.Mesh; private last = -1; private shapes: THREE.BufferGeometry[] = []; private stick: THREE.Mesh; private rest: Float32Array; slid = 0;
  constructor(private dress: Dress = SUNNY) {
    const g = new Geo(); g.wob = 0;
    g.set('wood', dress[9]).tube([V(0, -0.028, 0.078), V(0, -0.088, 0.070), V(0, -0.116, 0.034), V(0, -0.090, 0.002), V(0, -0.03, 0), V(0, 0.07, 0)], (t) => lerp(0.0165, 0.0135, t), 10, { rows: 20 }); g.set('brass', '#e6b553').at(0, -0.026, 0.0785, () => g.ball(0.0195, 0.016, 0.0195, 12)); g.set('leather', dress[10]); for (let i = 0; i < 5; i++) g.at(0, -0.028 + i * 0.0115, 0, () => g.torus(0.0142, 0.0052, 14, 5), 0, 0.06, 0.05);
    g.set('brass', '#e6b553').at(0, 0.062, 0, () => g.lathe([[0.0135, 0], [0.021, 0.004], [0.021, 0.012], [0.0155, 0.018], [0.0155, 0.034], [0.0195, 0.040], [0.012, 0.052]], 14)); g.set('iron', '#6d7f8a').at(0, 0.1, 0, () => g.cyl(0.0085, 0.0075, TOP - 0.09, 9)); g.set('brass', '#e6b553').at(0, TOP - 0.012, 0, () => g.lathe([[0.030, 0], [0.026, 0.010], [0.012, 0.018], [0.010, 0.040], [0.0145, 0.046], [0.010, 0.054], [0.0035, 0.098], [0, 0.100]], 14));
    g.set('linen', dress[10]).at(0, 0.055, 0.004, () => { for (const s of [1, -1]) g.surf(2, 7, (u, v) => V(s * (0.012 + v * 0.026) + (u - 0.5) * 0.016, -v * 0.105 - 0.004 * Math.sin(v * 9 + s), 0.016 + 0.012 * Math.sin(v * 5 + s) - u * 0.001), { us: 0.05, vs: 0.2 }).surf(2, 7, (u, v) => V(s * (0.012 + v * 0.026) + (u - 0.5) * 0.016, -v * 0.105 - 0.004 * Math.sin(v * 9 + s), 0.0145 + 0.012 * Math.sin(v * 5 + s) - u * 0.001), { flip: true, us: 0.05, vs: 0.2 }); });
    const stick = (this.stick = new THREE.Mesh(g.S.geometry(false), heroPlain())); this.rest = (stick.geometry.attributes.position.array as Float32Array).slice(); this.canopy = new THREE.Mesh(this.shape(0), heroPlain()); this.ink = outline(this.canopy); this.group.add(stick, outline(stick), this.canopy, this.ink);
  }
  /** Works out every stage of opening beforehand, so that nothing stutters when it is wanted in a hurry. */
  warm() { for (let i = 0; i <= STEPS; i++) this.shape(i); return this; }
  private shape(step: number) {
    const had = this.shapes[step]; if (had) return had; const k = step / STEPS, g = new Geo(), prof = curve(k); g.wob = 0;
    const at = (w: number) => { const q = clamp(w) * FINE, i = Math.min(FINE - 1, q | 0), f = q - i; return [lerp(prof[i][0], prof[i + 1][0], f), lerp(prof[i][1], prof[i + 1][1], f)]; };
    // rib = 1 halfway between two ribs: hollowed when open, folded over itself when shut
    const f = (u: number, w: number, off = 0) => { const a = u * TAU, rib = (1 - Math.cos(u * RIBS * TAU)) / 2, [r, y] = at(w), t = clamp(w), R = r * (1 - rib * t * 0.085 * k) * (1 + (1 - k) * (rib - 0.45) * 0.95 * smooth(0.02, 0.3, t)) + 0.0045, tw = (1 - k) * (rib - 0.5) * 0.5 * t, sag = rib * t * t * 0.055 * k; return V(Math.cos(a + tw) * (R + off), TOP - 0.004 + y + sag + off * k, Math.sin(a + tw) * (R + off)); };
    for (let i = 0; i < RIBS; i++) for (const [w0, w1, rows, c] of BANDS) g.set('linen', this.dress[c + (i % 2 ? 0 : 1)]).surf(5, rows, (u, v) => f((i + u) / RIBS, lerp(w0, w1, v)), { us: 0.4, vs: 0.4, flip: true, ao: (u, v) => lerp(1, 0.72, (1 - k) * (1 - Math.sin(u * Math.PI)) * smooth(0, 0.2, lerp(w0, w1, v))) });
    g.set('linen', this.dress[8]).surf(RIBS * 4, 8, (u, w) => f(u, w, -0.006), { close: true, us: 2, vs: 0.8, ao: (_, w) => lerp(0.5, 1, w) });
    g.set('iron', '#7a6a58'); if (k > 0.3) for (let i = 0; i < RIBS; i++) { const a = (i / RIBS) * TAU, [r, y] = at(0.56), e = V(Math.cos(a) * r, TOP + y - 0.014, Math.sin(a) * r); g.rod(V(0, TOP - 0.34, 0), e, 0.0042, 0.0034, 5); g.tube([V(Math.cos(a) * 0.02, TOP - 0.02, Math.sin(a) * 0.02), e, f(i / RIBS, 0.985, -0.010)], 0.0032, 4, { rows: 8 }); }
    g.set('brass', '#e6b553'); for (let i = 0; i < RIBS; i++) { const p = f(i / RIBS, 1.0, 0.002); g.at(p.x, p.y, p.z, () => g.ball(0.0085, 0.0105, 0.0085, 7)); } if (k > 0.3) g.set('brass', '#c99a3c').at(0, TOP - 0.355, 0, () => g.lathe([[0.010, 0], [0.018, 0.004], [0.018, 0.024], [0.010, 0.028]], 10));
    if (k < 0.05) { const [r, y] = at(0.62); g.set('leather', this.dress[10]).at(0, TOP + y, 0, () => g.lathe([[r * 1.10, -0.013], [r * 1.42 + 0.004, -0.010], [r * 1.42 + 0.004, 0.010], [r * 1.10, 0.013]], 16)); g.set('brass', '#e6b553').at(r * 1.42 + 0.005, TOP + y, 0, () => g.ball(0.006, 0.0085, 0.0085, 9)); }
    return (this.shapes[step] = g.S.geometry(false));
  }
  /** Pushes the shaft together like a telescope, by so many metres: nobody wants the handle in their face in a boat. */
  slide(t: number) { if (Math.abs(t - this.slid) < 1e-3) return; this.slid = t; const a = this.stick.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const y = this.rest[i * 3 + 1]; a.setY(i, y + t * (1 - smooth(0.2, TOP - 0.2, y))); } a.needsUpdate = true; }
  /** Upside down and pressed in this deep: how wide the hole is that it makes in the water. 0 if the water comes over the edge. */
  waterline(d: number) { return d <= 0 ? 0 : Math.max(0, along(curve(Math.max(0, this.last) / STEPS), 1, d)); }
  private side = new Float32Array(10); private sideOf = '';
  /** The same every 4.5 cm up from the crown, at scale `s`. Above the edge it stays as wide as the edge. */
  sides(s: number) { const k = `${this.last} ${s.toFixed(3)}`; if (k !== this.sideOf) { this.sideOf = k; let w = 0; for (let i = 0; i < 10; i++) this.side[i] = w = this.waterline((i * 0.045) / s) * s || w; } return this.side; }
  /** 0 furled, 1 open. */
  set(k: number) { this.open = k; const q = Math.round(clamp(k) * STEPS); if (q === this.last) return; this.last = q; this.canopy.geometry = this.ink.geometry = this.shape(q); }
}
