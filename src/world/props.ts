import * as THREE from 'three';
import { clamp, lerp, mixHex, smooth, TAU } from '../core/math';
import { noise2, noise3 } from '../core/rng';
import { TILE } from '../render/atlas';
import type { Geo } from './geo';
import type { EraWorld } from './eraworld';
import { AT, type XZ } from './layout';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Rounded-square direction: n = 2 is a circle, larger is boxier. */
export const sup = (a: number, n: number): [number, number] => { const c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** n + Math.abs(s) ** n) ** (-1 / n); return [c * k, s * k]; };
/** Yaw that turns local +z from a towards b. */
export const face = (a: XZ, b: XZ) => Math.atan2(b[0] - a[0], b[1] - a[1]);

// ---------------------------------------------------------------- the Stone
export const STONE_YAW = face(AT.stone, AT.machine);
const stoneAt = (t: number, wear: number) => { const top = t > 0.8 ? Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2)) : 1; return { w: lerp(1.04, 0.74, t) * top * (1 - wear * 0.12), d: lerp(0.62, 0.42, t) * top * (1 - wear * 0.05), x: 0.16 * t * t + wear * 0.25 * t, y: 4.6 * (1 - 0.42 * wear) * t }; };
/** The one thing in every age. `wear` 0..1 rounds it off and brings it down. `hand` is the ochre print, 0..1 strong. */
export function theStone(g: Geo, hex: string, wear: number, moss = 0) {
  const n = lerp(4.2, 2.3, wear); g.set('stone', hex);
  g.surf(26, 20, (u, w) => { const a = u * TAU, t = w ** 0.92, s = stoneAt(t, wear), [cx, cz] = sup(a, n), y = s.y - 0.5 * (1 - w), k = 1 + 0.06 * noise3(cx * 2, y * 0.9, cz * 2, 8) + 0.03 * noise3(cx * 5, y * 2.6, cz * 5, 9) - wear * 0.09 * Math.max(0, noise3(cx * 2.4, y * 1.6, cz * 2.4, 10)); return V(s.x + cx * s.w * k, y, cz * s.d * k); },
    { close: true, us: 5, vs: 5, color: (u, w) => { const m = clamp(noise3(Math.cos(u * TAU) * 2, w * 5, Math.sin(u * TAU) * 2, 4) * 1.3 + (0.5 - w) * 0.9) * moss; g.color(mixHex(hex, '#7c9455', m * 0.8)); } });
  g.set('stone', hex); g.hitBox(0.05, -0.5, 0, 2, 4.9 * (1 - 0.42 * wear), 1.1, { noStand: false, surf: 'stone', tag: 'stone' });
}
/** Ochre handprint, laid on the front of the Stone exactly along its surface. */
export function handprint(g: Geo, wear: number, k: number, hex = '#b4552c') {
  const n = lerp(4.2, 2.3, wear), cx = 0.12, cy = 1.42, s = 1.75;
  const on = (x: number, y: number, up: number) => { const t = clamp(y / (4.6 * (1 - 0.42 * wear))), q = stoneAt(t, wear), a = Math.min(0.97, Math.abs((x - q.x) / q.w)), z = q.d * (1 - a ** n) ** (1 / n), c = [a * Math.sign(x - q.x), z / q.d]; return V(x, y, z * (1 + 0.06 * noise3(c[0] * 2, y * 0.9, c[1] * 2, 8) + 0.03 * noise3(c[0] * 5, y * 2.6, c[1] * 5, 9)) + up); };
  g.set('clay', hex); const pad = (x0: number, y0: number, x1: number, y1: number, r0: number, r1: number) => {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, P: THREE.Vector3[] = [], m = 14;
    for (let i = 0; i < m; i++) { const a = (i / m) * TAU, end = Math.cos(a) > 0, r = end ? r1 : r0, bx = end ? x1 : x0, by = end ? y1 : y0, ex = Math.cos(a) * r, ey = Math.sin(a) * r; P.push(on(cx + (bx + ux * ex - uy * ey) * s, cy + (by + uy * ex + ux * ey) * s, 0.012 + 0.004 * k)); }
    const c = on(cx + ((x0 + x1) / 2) * s, cy + ((y0 + y1) / 2) * s, 0.016 + 0.004 * k); for (let i = 0; i < m; i++) g.poly([c, P[i], P[(i + 1) % m]], 0.9);
  };
  pad(0, -0.02, 0.004, 0.02, 0.042, 0.045);
  for (const [a, l, r] of [[0.42, 0.075, 0.0115], [0.14, 0.092, 0.012], [-0.1, 0.086, 0.0118], [-0.36, 0.066, 0.0105]]) pad(Math.sin(-a) * 0.055, 0.004 + Math.cos(a) * 0.052, Math.sin(-a) * (0.055 + l), 0.004 + Math.cos(a) * (0.05 + l), r * 1.05, r * 0.85);
  pad(0.04, -0.02, 0.092, 0.024, 0.014, 0.0115);
}

// ---------------------------------------------------------------- the pinnacle and the high rock
export function pinnacle(W: EraWorld, H: number, hex: string, dark: string, green = 0) {
  const [x, z] = AT.pinnacle, ledge = (y: number) => { let k = 0; for (const [h, w, d] of [[2.2, 0.9, 0.7], [5.4, 0.6, 0.5], [8.9, 1.1, 0.85], [12.6, 0.7, 0.55], [15.2, 0.9, 0.7], [19.4, 1.0, 0.75], [22.6, 0.6, 0.4]]) k += d * Math.exp(-(((y - h) / w) ** 4)); return k; };
  const rad = (y: number) => { const t = clamp(y / H); return lerp(5.9, 2.55, smooth(0, 0.62, t)) + 0.95 * smooth(0.86, 0.985, t) + ledge(y) * lerp(0.9, 0.55, t); }, ox = (y: number) => 1.1 * Math.sin((clamp(y / H) * Math.PI)) * Math.sin(y * 0.21), oz = (y: number) => 0.8 * Math.sin((clamp(y / H) * Math.PI)) * Math.cos(y * 0.17 + 1);
  W.put(x, z, 0.4, (g) => {
    g.set('stone', hex); g.wob = 0.03;
    g.surf(40, 58, (u, w) => {
      const a = u * TAU, cap = w > 0.94, y = cap ? H + Math.sin(((w - 0.94) / 0.06) * 1.5) * 0.12 : -2.5 + (H + 2.5) * (w / 0.94), rr = cap ? rad(H) * (1 - (w - 0.94) / 0.06) : rad(y), c = Math.cos(a), s = Math.sin(a), f = smooth(1, 0.9, clamp(y / H));
      const k = 1 + (cap ? 0 : (0.2 * noise3(c * 1.1, y * 0.11, s * 1.1, 3) + 0.09 * noise3(c * 2.8, y * 0.4, s * 2.8, 5) - 0.07 * Math.abs(noise3(c * 4, y * 0.05, s * 4, 7))) * lerp(0.35, 1, f));
      return V(ox(y) + c * rr * k, y, oz(y) + s * rr * k);
    }, { close: true, us: 26, vs: H, color: (u, w) => { const y = w * H, b = noise2(Math.cos(u * TAU) * 0.6 + 4, y * 0.55, 6); g.color(mixHex(mixHex(hex, dark, clamp(b * 1.1 + 0.32)), '#87a356', clamp(green * (smooth(0.88, 0.95, w) + Math.max(0, noise2(u * 9, y * 0.3, 9)) * 0.75)))); } });
    for (let y = -2; y < H - 0.5; y += 1.9) g.hitCyl(ox(y + 1), y, oz(y + 1), rad(y + 1) - 0.2, Math.min(1.95, H - y - 0.05), { noStand: true, surf: 'stone' });
    g.hitCyl(0, H - 2, 0, rad(H) - 0.15, 2.02, { surf: 'stone', tag: 'pinnacle' });
    for (const [a, h, r] of [[0.7, 9.5, 2.0], [2.5, 6.2, 1.7], [4.3, 7.8, 1.9]]) { const bx = Math.cos(a) * 6.2, bz = Math.sin(a) * 6.2; g.set('stone', hex).at(bx, 0, bz, () => g.surf(20, 16, (u, w) => { const q = u * TAU, y = -3 + (h + 3) * w, k = Math.sqrt(Math.max(0, 1 - w ** 2.6)) * (1 + 0.16 * noise3(Math.cos(q) * 1.4 + a, y * 0.3, Math.sin(q) * 1.4, 4)); return V(Math.cos(q) * r * k - Math.cos(a) * w * 1.3, y, Math.sin(q) * r * k - Math.sin(a) * w * 1.3); }, { close: true, us: 9, vs: h, color: (u, w) => g.color(mixHex(mixHex(hex, dark, clamp(noise2(u * 3, w * 7, 12) + 0.3)), '#87a356', clamp(green * Math.max(0, noise2(u * 7, w * 5, 19)) * 0.8))) })); for (let y = 0; y < h - 1; y += 1.6) g.hitCyl(bx - Math.cos(a) * 0.6 * (y / h), y - 1, bz - Math.sin(a) * 0.6 * (y / h), r * Math.sqrt(1 - (y / h) ** 2.6) * 0.92, 1.65 + (y ? 0 : 0), { noStand: true, surf: 'stone' }); }
    if (green) for (let i = 0; i < 46 * green; i++) { const a = W.r() * TAU, d = W.r() * 3; g.mat('plant', { sway: 0.7 }).color(W.green(), 0.1).at(Math.cos(a) * d, H + 0.05, Math.sin(a) * d, () => g.tuft(i % 3 ? TILE.grass : TILE.fern, 0.7, 0.55, 2, true)); }
  });
  for (let i = 0; i < 12; i++) { const a = i * 0.55 + 0.2, d = 8.6 + W.r() * 3.4, s = W.r.range(0.6, 1.8), rx = x + Math.cos(a) * d, rz = z + Math.sin(a) * d; W.put(rx, rz, i, (g) => { g.set('stone', hex, 0.1).at(0, s * 0.18, 0, () => g.rock(s, s * 0.7, s * 0.85, i + 90, 14)); g.hitCyl(0, -1, 0, s * 0.8, 1 + s * 0.55, { surf: 'stone' }); }); W.keep.push([rx, rz, s + 0.5]); } W.mask.disc(x, z, 9, 1, 0.7, 0.5).disc(x, z, 11, 3, 0.6, 0.6); W.keep.push([x, z, 9]);
}
const slabK = (cx: number, cz: number, w: number, seed: number) => 1 + 0.15 * noise3(cx * 1.3 + seed, w * 2.2, cz * 1.3, 14) + 0.07 * noise3(cx * 3.6 + seed, w * 5, cz * 3.6, 15);
/** Where the sheltered face of the high rock is, `x` along it and `y` up. */
export function highFace(x: number, y: number): number { const w = ((y + 0.8) / 2.7) * 0.75, t = lerp(0.94, 1.02, w / 0.75); let k = t, cx = 0, cz = 1; for (let i = 0; i < 5; i++) { cx = clamp(x / (3.5 * k), -0.985, 0.985); cz = (1 - Math.abs(cx) ** 3.4) ** (1 / 3.4); k = t * slabK(cx, cz, w, 1); } return cz * 2.3 * k; }
/** The high rock: a stack you can climb, a sheltered wall to paint on, and a flat top to leave a light on. */
export const HIGH = { x: -30, z: -83.5, top: 3.75 };
export function highRock(W: EraWorld, hex: string, wear = 0) {
  W.put(HIGH.x, HIGH.z, 0, (g) => {
    const slab = (px: number, py: number, pz: number, rx: number, h: number, rz: number, seed: number, n = 3.4) => { g.set('stone', hex, 0.06).at(px, py, pz, () => g.surf(24, 12, (u, w) => { const a = u * TAU, [cx, cz] = sup(a, n), cap = w > 0.75, k = (cap ? 1 - ((w - 0.75) / 0.25) ** 2.2 : lerp(0.94, 1.02, w / 0.75)) * (1 + (slabK(cx, cz, w, seed) - 1) * (cap ? 1 - (w - 0.75) * 4 : 1)); return V(cx * rx * k, cap ? h + 0.06 * Math.sin((w - 0.75) * 6.2) : (w / 0.75) * h, cz * rz * k); }, { close: true, us: rx * 5, vs: h + rx })); };
    slab(0, -0.8, 0, 3.5, 2.7, 2.3, 1); slab(0.1, 1.7, 0.25, 3.7, HIGH.top - 1.7 - wear * 0.2, 2.75, 2, 3); slab(3.9, -0.8, 0.7, 1.35, 2.05, 1.3, 3); slab(4.7, -0.8, 1.9, 0.95, 1.35, 0.9, 4); slab(-3.9, -0.8, 0.4, 1.3, 1.5, 1.5, 5);
    g.hitBox(0, -1, 0, 6.9, HIGH.top + 1 - wear * 0.2, 4.7, { surf: 'stone', tag: 'highrock' }); g.hitBox(3.9, -1, 0.7, 2.5, 2.25, 2.4, { surf: 'stone' }); g.hitBox(4.7, -1, 1.9, 1.7, 1.55, 1.6, { surf: 'stone' }); g.hitBox(-3.9, -1, 0.4, 2.4, 1.7, 2.8, { surf: 'stone' });
  }); W.mask.disc(HIGH.x, HIGH.z, 7, 1, 0.8, 0.5).disc(HIGH.x, HIGH.z + 1, 6, 3, 0.7, 0.6); W.keep.push([HIGH.x, HIGH.z, 7]);
}

/** An iron crook on top of it, waiting; and Merryn's lantern, once somebody has carried it up. */
export function highLight(W: EraWorld, hex = '#5b5a5e') {
  const y = HIGH.top - 0.14, hook = V(0.62, 1.62, 0.1);
  W.put(HIGH.x, HIGH.z, 0, (g) => g.at(0, y, 0.2, () => { g.set('stone', '#9b8b86', 0.05); for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.3; g.at(Math.cos(a) * 0.17, -0.02, Math.sin(a) * 0.17, () => g.rock(0.13, 0.13, 0.12, 3 + i, 7)); } g.set('iron', hex, 0.04).tube([V(0, -0.2, 0), V(0.01, 0.8, 0), V(0, 1.6, 0.01), V(0.12, 2.02, 0.04), V(0.42, 2.1, 0.08), V(0.62, 1.94, 0.1), V(0.6, 1.8, 0.1), V(0.53, 1.8, 0.1)], (t) => 0.03 - 0.012 * t, 9); g.rod(V(0, 1.42, 0.01), V(0.3, 1.98, 0.06), 0.011, 0.011, 5); }));
  W.put(HIGH.x, HIGH.z, 0, (g) => g.at(0, y, 0.2, () => { g.set('iron', hex).rod(V(hook.x, 1.86, hook.z), V(hook.x, hook.y - 0.02, hook.z), 0.01, 0.01, 5); g.at(hook.x, hook.y - 0.96, hook.z, () => lantern(g, 1, 2.1)); }), { variant: 'light' });
  W.lamps.push({ x: HIGH.x + hook.x, y: W.h(HIGH.x, HIGH.z) + y + 1.1, z: HIGH.z + 0.3, k: 2.6, on: () => W.on('light') });
}

// ---------------------------------------------------------------- walls, fences, small furniture
/** Drystone wall along points, following the ground. */
export function wall(W: EraWorld, pts: XZ[], h = 0.95, hex = '#a9a598', gaps: [number, number, number][] = []) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z)), false, 'centripetal'), L = c.getLength(), n = Math.max(1, Math.round(L / 1.15));
  for (let i = 0; i < n; i++) {
    const a = c.getPointAt(i / n), b = c.getPointAt((i + 1) / n), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, len = a.distanceTo(b); if (gaps.some((q) => Math.hypot(q[0] - mx, q[1] - mz) < q[2])) continue;
    W.put(mx, mz, Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2, (g) => {
      const sl = (W.h(b.x, b.z) - W.h(a.x, a.z)) / len; g.push(); g.m.multiply(new THREE.Matrix4().set(1, 0, 0, 0, -sl, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)); g.wob = 0.035;
      for (let row = 0; row < 3; row++) { let x = -len / 2 - (row % 2) * 0.12; while (x < len / 2 - 0.05) { const w = W.r.range(0.32, 0.58), hh = h / 3.4; g.set('stone', hex, 0.17).at(x + w / 2, row * hh - 0.05, 0, () => g.box(w * 1.03, hh * 1.04, (0.5 - row * 0.06) * W.r.range(0.9, 1.08), { b: 0.055 }), (W.r() - 0.5) * 0.08); x += w; } }
      for (let x = -len / 2; x < len / 2 - 0.05; x += 0.23) g.set('stone', hex, 0.17).at(x + 0.1, h * 0.86, 0, () => g.box(0.17, h * 0.24, 0.42, { b: 0.05 }), 0, 0, (W.r() - 0.5) * 0.22);
      g.hitBox(0, -0.5, 0, len + 0.1, h + 0.55, 0.5, { surf: 'stone' }); g.pop();
    });
  } W.keep.push(...c.getSpacedPoints(Math.ceil(L / 1.5)).map((p) => [p.x, p.z, 0.75] as [number, number, number]));
}
export function fence(W: EraWorld, pts: XZ[], o: { h?: number; hex?: string; picket?: boolean; gaps?: [number, number, number][] } = {}) {
  const h = o.h ?? 1.05, hex = o.hex ?? '#96775a';
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1], [bx, bz] = pts[k], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.9)), yaw = Math.atan2(bx - ax, bz - az) + Math.PI / 2;
    for (let i = 0; i < n; i++) {
      const p = (t: number): XZ => [lerp(ax, bx, t), lerp(az, bz, t)], a = p(i / n), b = p((i + 1) / n), m: XZ = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = L / n; if (o.gaps?.some((q) => Math.hypot(q[0] - m[0], q[1] - m[1]) < q[2])) continue;
      const ya = W.h(...a) - W.h(...m), yb = W.h(...b) - W.h(...m);
      W.put(m[0], m[1], yaw, (g) => {
        g.set('wood', hex, 0.12); for (const [x, y] of [[-l / 2, yb], [l / 2, ya]]) g.at(x, y - 0.3, 0, () => g.box(0.11, h + 0.4, 0.11, { b: 0.02 }), 0, 0, (W.r() - 0.5) * 0.05);
        const Y = (x: number) => lerp(yb, ya, x / l + 0.5); for (const f of o.picket ? [0.3, 0.72] : [0.4, 0.82]) g.color(hex, 0.12).beam(V(-l / 2, yb + h * f, o.picket ? -0.05 : 0), V(l / 2, ya + h * f, o.picket ? -0.05 : 0), 0.05, 0.08);
        if (o.picket) for (let x = -l / 2 + 0.12; x < l / 2; x += 0.17) g.color(hex, 0.07).at(x, Y(x) + 0.08, 0.02, () => g.extrude([[-0.045, 0], [0.045, 0], [0.045, h * 0.86], [0, h * 0.95], [-0.045, h * 0.86]], 0.03, 0.006));
        g.hitBox(0, -0.4 + Math.min(ya, yb), 0, l, h + 0.4 + Math.abs(ya - yb) * 0.5, 0.16, { noCam: true, surf: 'wood' });
      });
      W.keep.push([m[0], m[1], 0.9]);
    }
  }
}
/** Small-paned window. `lit` makes the glass glow. */
export function win(g: Geo, w: number, h: number, o: { lit?: number; frame?: string; cols?: number; rows?: number; sill?: boolean; glass?: string } = {}) {
  const f = o.frame ?? '#f4efe2'; g.set('glass', o.lit ? '#ffd68c' : o.glass ?? '#7d97a3', 0.05, { emit: o.lit ?? 0 }).at(0, 0, 0.01, () => g.box(w, h, 0.03, { b: 0.002, mid: true })); g.set('wood', f, 0.03);
  for (const s of [-1, 1]) { g.at((s * w) / 2, 0, 0.03, () => g.box(0.08, h + 0.08, 0.09, { mid: true, b: 0.012 })); g.at(0, (s * h) / 2, 0.03, () => g.box(w + 0.08, 0.08, 0.09, { mid: true, b: 0.012 })); }
  const c = o.cols ?? 2, r = o.rows ?? 3; for (let i = 1; i < c; i++) g.at(-w / 2 + (w * i) / c, 0, 0.035, () => g.box(0.035, h, 0.045, { mid: true, b: 0.006 })); for (let i = 1; i < r; i++) g.at(0, -h / 2 + (h * i) / r, 0.035, () => g.box(w, 0.035, 0.045, { mid: true, b: 0.006 }));
  if (o.sill !== false) g.set('stone', '#c9c2b2', 0.05).at(0, -h / 2 - 0.09, 0.06, () => g.box(w + 0.26, 0.09, 0.2, { mid: true, b: 0.02 }));
}
export function door(g: Geo, w: number, h: number, hex: string, arch = false) {
  g.set('wood', '#6f5139', 0.05); for (const s of [-1, 1]) g.at((s * (w + 0.1)) / 2, 0, 0, () => g.box(0.13, h + 0.1, 0.18)); g.at(0, h + 0.02, 0, () => g.box(w + 0.3, 0.15, 0.2));
  const n = 5; for (let i = 0; i < n; i++) g.set('wood', hex, 0.07).at(-w / 2 + ((i + 0.5) * w) / n, 0.02, 0.02, () => g.box(w / n - 0.008, h - 0.02, 0.07, { b: 0.012 }));
  g.set('iron', '#4b4f55'); for (const y of [0.35, h - 0.4]) g.at(-0.06, y, 0.075, () => g.box(w * 0.86, 0.06, 0.02, { mid: true, b: 0.008 })); g.set('brass', '#dcae4d').at(w * 0.36, h * 0.48, 0.12, () => g.ball(0.045)); void arch;
}
/** Thick thatch over a box w (x) by d (z); the ridge runs along x and the ends droop. Origin: middle of the wall tops. */
export function thatch(g: Geo, w: number, d: number, h: number, o: { over?: number; t?: number; hex?: string; dormers?: number[] } = {}) {
  const ov = o.over ?? 0.5, t = o.t ?? 0.34, hex = o.hex ?? '#c4a261', L = w / 2 + ov, D = d / 2 + ov, nu = 30, nv = 26, wob = g.wob; g.set('thatch', hex); g.wob = 0.05;
  const Y = (x: number, a: number) => { const e = smooth(L - 1.5, L, Math.abs(x)); let y = h * (1 - Math.sqrt(a * a + 0.012) * 0.995) * (1 + ov / (d / 2)) - h * (ov / (d / 2)) - 0.14 * Math.sin(a * Math.PI) - e * e * (1 - a) * h * 0.42; for (const q of o.dormers ?? []) y += 0.98 * Math.exp(-(((x - q) / 0.95) ** 4)) * smooth(0.42, 0.9, a); return y; };
  g.surf(nu, nv, (u, w2) => { const iu = Math.round(u * nu), iv = Math.round(w2 * nv), eu = iu === 0 || iu === nu, ev = iv === 0 || iv === nv, x = lerp(-L, L, clamp((iu - 1) / (nu - 2))), s = clamp((iv - 1) / (nv - 2)) * 2 - 1, y = Y(x, Math.abs(s)) + t; return V(x * (eu ? 1 - 0.28 / L : 1), y - (eu || ev ? t * 1.15 : 0), s * D * (ev ? 1 - 0.3 / D : 1)); }, { us: w * 1.2, vs: d, color: (u, w2) => g.color(mixHex(hex, '#8d7a55', clamp(noise2(u * 7, w2 * 5, 31) * 0.8 + 0.2) * 0.55)) });
  g.set('thatch', '#a98a52'); g.tube(Array.from({ length: 9 }, (_, i) => { const x = lerp(-L + 0.25, L - 0.25, i / 8); return V(x, Y(x, 0) + t + 0.03, 0); }), 0.13, 8); g.wob = wob;
  for (const s of [-1, 1]) g.hitRamp(0, 0, (s * D) / 2, w + ov * 1.4, D, s < 0 ? t - h * (ov / (d / 2)) * 0.6 : h + t, s < 0 ? h + t : t - h * (ov / (d / 2)) * 0.6, { surf: 'thatch', noCam: false });
}
/** Brick chimney with two pots. */
export function chimney(g: Geo, w: number, h: number, d: number, hex = '#a9604a') { g.set('brick', hex, 0.06).box(w, h, d, { b: 0.03 }); for (const y of [h - 0.22, h - 0.06]) g.color(hex, 0.1).at(0, y, 0, () => g.box(w + 0.14 - (h - y) * 0.2, 0.12, d + 0.14 - (h - y) * 0.2, { b: 0.02 })); g.set('clay', '#c4825e'); for (const s of w > 0.8 ? [-1, 1] : [0]) g.at(s * w * 0.25, h, 0, () => g.lathe([[0.13, 0], [0.15, 0.08], [0.11, 0.16], [0.105, 0.42], [0.14, 0.46], [0.14, 0.52], [0.08, 0.52], [0.08, 0.3]], 10)); }

export const barrel = (g: Geo, s = 1, hex = '#94704d') => { g.set('wood', hex, 0.08).lathe([[0, 0], [0.26, 0], [0.28, 0.02], [0.34, 0.24], [0.355, 0.45], [0.34, 0.66], [0.28, 0.88], [0.25, 0.88], [0.24, 0.82], [0, 0.82]].map(([a, b]) => [a * s, b * s]) as any, 14); g.set('iron', '#5d5f63'); for (const y of [0.16, 0.7]) g.at(0, y * s, 0, () => g.torus(0.328 * s, 0.014 * s, 18, 5)); g.hitCyl(0, 0, 0, 0.36 * s, 0.86 * s, { surf: 'wood' }); };
export const crate = (g: Geo, w = 0.7, h = 0.6, d = 0.7, hex = '#a98359') => { g.set('wood', hex, 0.1).at(0, 0.02, 0, () => g.box(w - 0.06, h - 0.04, d - 0.06, { b: 0.01 })); for (const s of [-1, 1]) for (const q of [-1, 1]) g.color(hex, 0.12).at((s * (w - 0.08)) / 2, 0, (q * (d - 0.08)) / 2, () => g.box(0.09, h, 0.09, { b: 0.01 })); for (const y of [0.06, h - 0.06]) for (const q of [-1, 1]) { g.color(hex, 0.12).at(0, y, (q * d) / 2, () => g.box(w, 0.1, 0.035, { mid: true, b: 0.008 })); g.color(hex, 0.12).at((q * w) / 2, y, 0, () => g.box(0.035, 0.1, d, { mid: true, b: 0.008 })); } g.hitBox(0, 0, 0, w, h, d, { surf: 'wood' }); };
export const basket = (g: Geo, r = 0.28, h = 0.26, hex = '#b8925a') => { g.set('thatch', hex, 0.05).lathe([[0, 0], [r * 0.74, 0], [r * 0.95, h * 0.5], [r, h], [r * 0.9, h], [r * 0.82, h * 0.5], [r * 0.6, 0.05], [0, 0.05]], 14); g.at(0, h, 0, () => g.torus(r * 0.97, 0.022, 16, 5)); };
export const bench = (g: Geo, w = 1.5, hex = '#8c6b4c') => { for (let i = 0; i < 3; i++) g.set('wood', hex, 0.08).at(0, 0.42, -0.16 + i * 0.16, () => g.box(w, 0.05, 0.14, { b: 0.012 })); for (let i = 0; i < 2; i++) g.color(hex, 0.08).at(0, 0.66 + i * 0.2, -0.28 - i * 0.05, () => g.box(w, 0.13, 0.04, { b: 0.012 }), 0, -0.18); for (const s of [-1, 1]) { g.color(hex, 0.08).at(s * w * 0.42, 0, 0.12, () => g.box(0.07, 0.42, 0.07)); g.at(s * w * 0.42, 0, -0.22, () => g.box(0.07, 0.95, 0.07), 0, -0.12); g.at(s * w * 0.42, 0.6, -0.05, () => g.box(0.06, 0.05, 0.42)); } g.hitBox(0, 0, 0, w, 0.46, 0.5, { surf: 'wood', tag: 'bench' }); };
export function tea(g: Geo) { // round table, cloth, pot, three cups
  g.set('wood', '#8a6848').cyl(0.05, 0.05, 0.7, 8); for (let i = 0; i < 3; i++) g.at(0, 0, 0, () => g.rod(V(0, 0.22, 0), V(0.34, 0.02, 0), 0.03, 0.025), i * 2.09);
  g.set('linen', '#fbf6ea').surf(36, 5, (u, w) => { const a = u * TAU, r = w < 0.55 ? 0.62 * (w / 0.55) : 0.62 + 0.05 * Math.cos(a * 9) * ((w - 0.55) / 0.45) + 0.03; return V(Math.cos(a) * r, 0.735 - Math.max(0, w - 0.55) * 0.62, Math.sin(a) * r); }, { close: true, flip: true, us: 4, vs: 1 });
  g.set('ceramic', '#6f97b5').at(0.06, 0.735, -0.08, () => teapot(g)); for (const [x, z, a] of [[0.36, 0.2, 0], [-0.34, 0.22, 2], [-0.16, -0.38, 4]]) g.at(x, 0.735, z, () => cup(g), a);
  g.set('ceramic', '#f4efe4').at(-0.1, 0.735, 0.2, () => g.lathe([[0, 0], [0.09, 0], [0.16, 0.02], [0.15, 0.03], [0, 0.015]], 16)); g.set('plain', '#d6a765', 0.1); for (let i = 0; i < 4; i++) g.at(-0.1 + Math.cos(i * 1.6) * 0.06, 0.755, 0.2 + Math.sin(i * 1.6) * 0.06, () => g.cyl(0.04, 0.036, 0.03, 8, 0.01)); g.hitCyl(0, 0, 0, 0.62, 0.74, { surf: 'wood' });
}
export const teapot = (g: Geo) => { g.lathe([[0, 0], [0.06, 0], [0.1, 0.04], [0.105, 0.08], [0.075, 0.14], [0.05, 0.15], [0, 0.17]], 14).at(0, 0.18, 0, () => g.ball(0.018)); g.tube([V(0.09, 0.07, 0), V(0.14, 0.09, 0), V(0.17, 0.145, 0)], (t) => 0.02 - 0.008 * t, 6).tube([V(-0.08, 0.12, 0), V(-0.15, 0.12, 0), V(-0.14, 0.05, 0), V(-0.09, 0.045, 0)], 0.011, 5); };
export const cup = (g: Geo) => { g.set('ceramic', '#f7f1e4').lathe([[0, 0], [0.065, 0.008], [0.07, 0.014], [0, 0.01]], 12); g.lathe([[0, 0.012], [0.022, 0.012], [0.038, 0.04], [0.042, 0.065], [0.037, 0.065], [0.03, 0.04]], 12); g.set('plain', '#8d5a34').at(0, 0.055, 0, () => g.cyl(0.035, 0.035, 0.002, 10, 0)); g.set('ceramic', '#6f97b5').tube([V(0.038, 0.055, 0), V(0.062, 0.05, 0), V(0.034, 0.028, 0)], 0.005, 5); };
export const chair = (g: Geo, hex = '#6d8ba0') => { g.set('wood', hex, 0.04).at(0, 0.44, 0, () => g.box(0.42, 0.045, 0.42)); for (const s of [-1, 1]) { g.at(s * 0.18, 0, 0.18, () => g.box(0.04, 0.44, 0.04)); g.at(s * 0.18, 0, -0.18, () => g.box(0.04, 0.95, 0.04), 0, -0.07); } for (const x of [-0.09, 0, 0.09]) g.at(x, 0.46, -0.2, () => g.box(0.03, 0.42, 0.02), 0, -0.07); g.at(0, 0.88, -0.235, () => g.box(0.44, 0.1, 0.035)); };
/** Edison's horn. The stylus sits on a wax cylinder; the horn faces +z. */
export function phonograph(g: Geo, age = 0) {
  const brass = mixHex('#dcae4d', '#6e8f7c', age * 0.75), wood = mixHex('#7a4f30', '#8d7d74', age); g.set('wood', wood, 0.04).at(0, 0, 0, () => g.box(0.46, 0.06, 0.34)); g.at(0, 0.06, 0, () => g.box(0.42, 0.2, 0.3, { b: 0.02 })); g.at(0, 0.26, 0, () => g.box(0.47, 0.03, 0.35));
  g.set('wax', '#c9a26a').at(-0.1, 0.37, 0, () => g.cyl(0.045, 0.045, 0.2, 14, 0.004), 0, 0, -Math.PI / 2); g.set('brass', brass).at(-0.16, 0.37, 0, () => g.cyl(0.018, 0.018, 0.34, 8), 0, 0, -Math.PI / 2); for (const x of [-0.14, 0.15]) g.at(x, 0.29, 0, () => g.box(0.03, 0.1, 0.06)); g.tube([V(0.24, 0.17, 0), V(0.31, 0.17, 0), V(0.31, 0.09, 0), V(0.35, 0.09, 0)], 0.009, 6);
  g.tube([V(0, 0.42, 0), V(0, 0.52, -0.05), V(0, 0.6, 0.02), V(0, 0.62, 0.12)], (t) => 0.014 + t * 0.014, 8); g.at(0, 0.62, 0.12, () => g.surf(24, 9, (u, w) => { const a = u * TAU, r = 0.028 + 0.29 * w ** 2.4 * (1 + 0.05 * Math.cos(a * 8) * w); return V(Math.cos(a) * r, Math.sin(a) * r + w * w * 0.16, w * 0.56); }, { close: true })); g.set('brass', mixHex(brass, '#6a3b26', 0.5)).at(0, 0.62, 0.12, () => g.surf(24, 9, (u, w) => { const a = u * TAU, r = (0.028 + 0.29 * w ** 2.4 * (1 + 0.05 * Math.cos(a * 8) * w)) * 0.985; return V(Math.cos(a) * r, Math.sin(a) * r + w * w * 0.16, w * 0.558); }, { close: true, flip: true }));
}
export function campfire(g: Geo, r = 0.6, logs = true) { for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; g.set('stone', '#7f7b78', 0.12).at(Math.cos(a) * r, 0.06, Math.sin(a) * r, () => g.rock(0.19, 0.14, 0.17, i + 400, 9)); } if (logs) for (let i = 0; i < 5; i++) { const a = i * 1.26; g.set('bark', '#5a463a', 0.1).rod(V(Math.cos(a) * r * 0.72, 0.05, Math.sin(a) * r * 0.72), V(Math.cos(a + 2.6) * 0.1, 0.42, Math.sin(a + 2.6) * 0.1), 0.06, 0.045); } g.set('plain', '#3b3230').cyl(r * 0.8, r * 0.7, 0.05, 12); }
export function signpost(g: Geo, arms: [number, number][], hex = '#8c6b4c') { g.set('wood', hex, 0.06).box(0.13, 2.25, 0.13); g.at(0, 2.25, 0, () => g.lathe([[0.1, 0], [0.1, 0.03], [0, 0.14]], 4)); for (const [yaw, y] of arms) g.at(0, y, 0, () => g.set('wood', '#efe6d0', 0.04).at(0, 0, 0.5, () => g.extrude([[-0.42, -0.09], [0.3, -0.09], [0.44, 0], [0.3, 0.09], [-0.42, 0.09]], 0.035), -Math.PI / 2), yaw); g.hitCyl(0, 0, 0, 0.12, 2.2, { noStand: true, noCam: true }); }
export function rowBoat(g: Geo, hex = '#6d8ba0') { // upside down, for repairs since 1887
  g.set('wood', hex, 0.04).surf(14, 16, (u, w) => { const z = lerp(-1.6, 1.6, w), k = Math.sqrt(Math.max(0, 1 - (Math.abs(z) / 1.62) ** 2.6)), a = u * Math.PI; return V(Math.cos(a) * 0.62 * k, Math.sin(a) ** 0.8 * 0.5 * (0.35 + 0.65 * k) + 0.02, z); }, { flip: true, us: 2, vs: 3 }); g.set('wood', '#c9b48d', 0.05).tube(Array.from({ length: 9 }, (_, i) => { const z = lerp(-1.62, 1.62, i / 8), k = Math.sqrt(Math.max(0, 1 - (Math.abs(z) / 1.62) ** 2.6)); return V(0, 0.51 * (0.35 + 0.65 * k) + 0.02, z); }), 0.035, 6); g.hitBox(0, 0, 0, 1.1, 0.5, 2.9, { surf: 'wood' });
}
export const haystack = (g: Geo, r = 1.3, h = 2.1) => { g.set('thatch', '#d9b768', 0.05); const w = g.wob; g.wob = 0.09; g.surf(20, 9, (u, t) => { const a = u * TAU, k = t < 0.55 ? lerp(0.9, 1.06, t / 0.55) : 1.06 * Math.cos(((t - 0.55) / 0.45) * 1.57); return V(Math.cos(a) * r * k, h * t, Math.sin(a) * r * k); }, { close: true, us: 5, vs: 3 }); g.wob = w; g.hitCyl(0, 0, 0, r * 0.95, h * 0.72, { surf: 'grass', bounce: 5.5, tag: 'hay' }); };
/** Canvas ridge tent, open towards +z. */
export function tent(g: Geo, w = 2.4, d = 3, h = 1.9, hex = '#e9dfc4') {
  const N = 8; for (const s of [-1, 1]) for (const back of [0, 1]) g.set('linen', back ? mixHex(hex, '#a99a86', 0.45) : hex).surf(N, 6, (u, t) => { const z = lerp(-d / 2, d / 2, u); return V(s * (w / 2) * t * (1 + 0.04 * Math.sin(u * 9)), h * (1 - t) + 0.02 - Math.sin(t * Math.PI) * 0.1 - Math.sin(u * Math.PI) * 0.07 * (1 - t) - back * 0.015, z); }, { flip: (s < 0) !== (back === 1), us: 3, vs: 2 });
  g.color(hex).poly([V(-w / 2, 0, -d / 2), V(0, h, -d / 2), V(w / 2, 0, -d / 2)]).poly([V(w / 2, 0, -d / 2 + 0.01), V(0, h, -d / 2 + 0.01), V(-w / 2, 0, -d / 2 + 0.01)]); g.set('wood', '#8a6b4c'); for (const z of [-d / 2, d / 2]) g.at(0, 0, z, () => g.cyl(0.035, 0.03, h + 0.12, 7)); g.set('cloth', '#c8b68f'); for (const s of [-1, 1]) for (const z of [-1, 0, 1]) g.rod(V(s * w * 0.48, 0.12, (z * d) / 2.2), V(s * (w * 0.5 + 0.5), 0, (z * d) / 1.9), 0.012, 0.012, 4); g.hitBox(0, 0, 0, w * 0.75, h * 0.7, d * 0.94, { noStand: true, surf: 'cloth' });
}
/** Lamp on a post. The glass glows; add W.lamps for its light. */
export function lampPost(g: Geo, h = 2.6, o: { hex?: string; lit?: number; curl?: boolean } = {}) { const c = o.hex ?? '#48535a'; g.set('iron', c).lathe([[0, 0], [0.13, 0], [0.14, 0.05], [0.08, 0.14], [0.055, 0.35], [0.04, 0.5], [0.034, h - 0.2], [0, h - 0.2]], 10); if (o.curl) { g.tube([V(0, h - 0.3, 0), V(0, h, 0), V(0.18, h + 0.18, 0), V(0.4, h + 0.08, 0), V(0.42, h - 0.06, 0)], 0.025, 7); g.at(0.42, h - 0.5, 0, () => lantern(g, o.lit ?? 1)); } else g.at(0, h - 0.22, 0, () => lantern(g, o.lit ?? 1, 1.25)); g.hitCyl(0, 0, 0, 0.13, h, { noStand: true, noCam: true }); }
export function lantern(g: Geo, lit = 1, s = 1) { g.push().scale(s); g.set('brass', '#c99a45').lathe([[0, 0], [0.1, 0], [0.115, 0.02], [0.1, 0.05], [0.09, 0.05]], 10); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; g.rod(V(Math.cos(a) * 0.09, 0.04, Math.sin(a) * 0.09), V(Math.cos(a) * 0.09, 0.3, Math.sin(a) * 0.09), 0.009, 0.009, 5); } g.at(0, 0.3, 0, () => g.lathe([[0.12, 0], [0.12, 0.02], [0.05, 0.1], [0.045, 0.14], [0, 0.15]], 10)); g.at(0, 0.47, 0, () => g.torus(0.04, 0.008, 12, 5), 0, Math.PI / 2); g.set(lit ? 'glow' : 'glass', lit ? '#ffc873' : '#b9c4c2', 0, { emit: lit }).at(0, 0.05, 0, () => g.lathe([[0, 0], [0.045, 0.01], [0.07, 0.1], [0.055, 0.19], [0.03, 0.25], [0, 0.25]], 10)); g.pop(); }
/** Clump of flowers with leaves under it. */
export const flowers = (g: Geo, tile: number, n: number, r: number, h = 0.45, hex = '#ffffff') => { for (let i = 0; i < n; i++) { const a = g.r() * TAU, d = Math.sqrt(g.r()) * r; g.mat('plant', { sway: 0.55 }).color(hex, 0.08).at(Math.cos(a) * d, -0.03, Math.sin(a) * d, () => g.tuft(tile, h * g.r.range(0.8, 1.1), h * g.r.range(0.8, 1.2), 2)); } };
export const hedge = (g: Geo, w: number, h: number, d: number, a = '#5d8a4c', b = '#9dbb62') => { const n = Math.ceil((w * h) / 0.35); for (let i = 0; i < n; i++) { const x = (g.r() - 0.5) * w, y = g.r.range(0.15, h), z = (g.r() - 0.5) * d; g.mat('plant', { sway: 0.2 }).color(mixHex(a, b, y / h + (g.r() - 0.5) * 0.3)); g.clump(V(x, y, z), d * 0.5, 4, TILE.bush, d * 1.05, { cx: V(x, h * 0.2, 0) }); } g.set('plain', a).at(0, 0, 0, () => g.box(w * 0.94, h * 0.86, d * 0.5, { b: 0.1 })); g.hitBox(0, 0, 0, w, h, d * 0.9, { surf: 'grass' }); };

/** One great tree, built limb by limb: the seed's future in 2140 and in 802,701. */
export function greatTree(g: Geo, o: { h: number; trunk: number; spread: number; bark: string; a: string; b: string; tile: number; limbs: number; clumps: number; leaf: number; fork: number; roots?: number; bare?: boolean; mat?: 'bark' | 'stone'; seed: number }) {
  const r = g.r, m = o.mat ?? 'bark', rad = (t: number) => o.trunk * lerp(1.0, 0.5, t) * (1 + 0.5 * smooth(0.13, 0, t)), top = o.h * o.fork, cx = (y: number) => Math.sin(y * 0.16) * o.trunk * 0.3, cz = (y: number) => Math.cos(y * 0.13) * o.trunk * 0.3 - o.trunk * 0.3;
  g.set(m, o.bark).surf(30, 26, (u, w) => { const a = u * TAU, y = -1 + (top + 1) * w, k = rad(y / top) * (1 + 0.1 * Math.sin(a * 5 + y * 0.22) + 0.05 * Math.sin(a * 11 - y * 0.35) + 0.05 * noise3(Math.cos(a) * 2, y * 0.3, Math.sin(a) * 2, 6)); return V(cx(y) + Math.cos(a) * k, y, cz(y) + Math.sin(a) * k); }, { close: true, us: o.trunk * 5, vs: top, color: (u, w) => g.color(mixHex(o.bark, m === 'stone' ? '#6d5660' : '#7f9450', clamp(noise2(u * 6, w * 6, 21) * 0.9 - 0.05 + (0.25 - w) * 0.9) * 0.55)) });
  for (let i = 0; i < (o.roots ?? 0); i++) { const a = (i / o.roots) * TAU + r() * 0.4, L = o.trunk * r.range(1.9, 3.1); g.set(m, o.bark).tube([V(Math.cos(a) * o.trunk * 0.9, o.trunk * 0.75, Math.sin(a) * o.trunk * 0.9), V(Math.cos(a + 0.1) * o.trunk * 1.5, o.trunk * 0.3, Math.sin(a + 0.1) * o.trunk * 1.5), V(Math.cos(a - 0.1) * L, -0.05, Math.sin(a - 0.1) * L), V(Math.cos(a) * L * 1.25, -0.7, Math.sin(a) * L * 1.25)], (t) => o.trunk * lerp(0.42, 0.1, t), 9, { rows: 10 }); g.hitBox(Math.cos(a) * o.trunk * 1.5, -0.4, Math.sin(a) * o.trunk * 1.5, o.trunk * 0.5, o.trunk * 0.42 + 0.4, o.trunk * 0.5, { surf: 'wood' }); }
  const tips: [THREE.Vector3, number][] = []; for (let i = 0; i < o.limbs; i++) {
    const a = i * 2.4 + r() * 0.4, t = (i + 0.5) / o.limbs, y0 = top * lerp(0.72, 1, t), L = o.spread * lerp(1.0, 0.55, t) * r.range(0.85, 1.1), up = lerp(0.18, 0.95, t), p0 = V(cx(y0), y0, cz(y0)), p1 = p0.clone().add(V(Math.cos(a) * L * 0.4, L * 0.2 * up + o.h * 0.03, Math.sin(a) * L * 0.4)), p2 = p0.clone().add(V(Math.cos(a + 0.2) * L * 0.78, L * 0.5 * up + o.h * 0.05, Math.sin(a + 0.2) * L * 0.78)), p3 = p0.clone().add(V(Math.cos(a + 0.1) * L, L * 0.72 * up + o.h * 0.09, Math.sin(a + 0.1) * L));
    g.set(m, o.bark).tube([p0, p1, p2, p3], (q) => o.trunk * lerp(0.42, 0.07, q ** 0.7) * lerp(1, 0.75, t), 8, { rows: 10 }); tips.push([p3, 1], [p2.clone().add(V(0, o.h * 0.03, 0)), 0.85]); for (const s of [-1, 1]) { const e = p2.clone().add(V(Math.cos(a + s * 1.1) * L * 0.36, o.h * 0.055, Math.sin(a + s * 1.1) * L * 0.36)); g.tube([p1.clone().lerp(p2, 0.6), p2.clone().lerp(e, 0.4), e], (q) => o.trunk * lerp(0.16, 0.05, q), 6, { rows: 6 }); tips.push([e, 0.9]); }
  } if (o.bare) return tips; const crown = V(0, top * 0.86, 0); tips.push([V(cx(top), o.h * 0.93, cz(top)), 1.15]);
  for (const [p, s] of tips) for (let k = 0; k < o.clumps; k++) { const R = o.leaf * s, c = p.clone().add(V((r() - 0.5) * R * 1.5, (r() - 0.35) * R * 0.9, (r() - 0.5) * R * 1.5)), hk = clamp((c.y - top * 0.7) / (o.h * 0.36)); g.mat('plant', { sway: 0.42 }).color(mixHex(o.a, o.b, clamp(hk * 0.8 + (r() - 0.5) * 0.5)), 0.08); g.clump(c, R * 0.95, 9, o.tile, R * 1.25, { cx: crown }); }
  return tips;
}
/** A slender lamp of the later ages: a stem that opens round a globe. */
export function globeLamp(g: Geo, h: number, hex: string, glow: string, lit = 0.7) { g.set('ceramic', hex).lathe([[0, 0], [0.16, 0], [0.12, 0.12], [0.055, 0.5], [0.04, h - 0.5], [0.05, h - 0.15], [0.1, h], [0, h]], 12); for (let i = 0; i < 4; i++) g.at(0, h - 0.06, 0, () => g.tube([V(0.05, 0, 0), V(0.2, 0.12, 0), V(0.17, 0.36, 0)], 0.014, 5), i * 1.571); g.set('glow', glow, 0, { emit: lit }).at(0, h + 0.17, 0, () => g.ball(0.145, 0.16, 0.145, 14)); g.hitCyl(0, 0, 0, 0.12, h, { noStand: true, noCam: true }); }
/** Fluted column, broken off at `h` if `broken`. */
export function column(g: Geo, r: number, h: number, hex: string, broken = false, seed = 1) { g.set('stone', hex, 0.04).at(0, -0.4, 0, () => g.box(r * 2.9, 0.62, r * 2.9, { b: 0.05 })); g.surf(24, 10, (u, w) => { const a = u * TAU, k = r * (1 + 0.07 * Math.abs(Math.sin(a * 6))) * lerp(1.06, 0.9, w), y = 0.2 + (h - 0.2) * w + (broken && w > 0.95 ? 0.5 * noise3(Math.cos(a) * 1.4 + seed, 1, Math.sin(a) * 1.4, 3) : 0); return V(Math.cos(a) * k, y, Math.sin(a) * k); }, { close: true, us: r * 6, vs: h }); if (!broken) { g.at(0, h - 0.05, 0, () => g.lathe([[r * 0.9, 0], [r * 1.25, 0.18], [r * 1.35, 0.25], [r * 1.35, 0.4], [0, 0.4]], 20)); } else g.at(0, h - 0.12, 0, () => g.cyl(r * 0.88, r * 0.8, 0.2, 14, 0.05)); g.hitCyl(0, -0.4, 0, r * 1.15, h + 0.4 + (broken ? 0 : 0.35), { surf: 'stone' }); }

/** Brass, nothing to look at. It gets about. */
export const thimble = (g: Geo, s = 1) => g.at(0, 0, 0, () => { g.set('brass', '#dcae4d').lathe([[0.026, 0], [0.027, 0.008], [0.023, 0.012], [0.02, 0.045], [0.009, 0.056], [0, 0.057]], 14); }, 0, 0, 0, s);

/** A ring to fly through: brass and bunting in 1899, china and light in 2140, vine and lanterns after that. Faces +z. */
export const hoop = (g: Geo, R: number, era: number) => {
  if (era === 2) { g.set('brass', '#dcae4d').at(0, 0, 0, () => g.torus(R, 0.055, 44, 8), 0, Math.PI / 2); for (let i = 0; i < 10; i++) { const a = i * (TAU / 10), c = V(Math.cos(a) * R, Math.sin(a) * R, 0); g.at(c.x, c.y, 0, () => { g.set('cloth', i % 2 ? '#f7ecd2' : '#c8493a').at(0, 0, 0, () => g.torus(0.085, 0.045, 10, 5), a, 0); }); } g.set('linen', '#c8493a'); for (const s of [-1, 1]) for (const f of [true, false]) g.surf(4, 6, (u, w) => V(s * (0.05 + w * 0.5) + (u - 0.5) * 0.14, R + 0.05 + (u - 0.5) * 0.16 + w * 0.2 - w * w * 0.5, (f ? 0.004 : -0.004) + Math.sin(w * 5) * 0.03), { flip: f }); }
  else if (era === 3) { g.set('ceramic', '#f3f2ec').at(0, 0, 0, () => g.torus(R, 0.09, 48, 10), 0, Math.PI / 2); g.set('crystal', '#8beaf8', 0, { emit: 0.9 }).at(0, 0, 0, () => g.torus(R - 0.1, 0.03, 48, 6), 0, Math.PI / 2); g.set('brass', '#dcae4d'); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; g.at(Math.cos(a) * R, Math.sin(a) * R, 0, () => g.ball(0.13, 0.13, 0.13, 10)); } }
  else { for (const k of [0, 1]) g.set('bark', k ? '#8a7a5a' : '#7c8f52', 0.06).tube(Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * TAU, r = R + 0.06 * Math.cos(a * 9 + k * Math.PI); return V(Math.cos(a) * r, Math.sin(a) * r, 0.06 * Math.sin(a * 9 + k * Math.PI)); }), 0.045, 6, { rows: 96, cap: false }); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, x = Math.cos(a) * R, y = Math.sin(a) * R; if (i % 3 === 0) { g.set('plain', '#ffcf7a', 0.03, { emit: 1 }).at(x * 1.02, y * 1.02 - 0.12, 0, () => g.ball(0.11, 0.14, 0.11, 10)); } else g.mat('plant', { sway: 0.12 }).color('#a9c86a', 0.12).clump(V(x, y, 0), 0.2, 4, TILE.ivy, 0.4); } }
};
