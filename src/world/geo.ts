import * as THREE from 'three';
import { clamp, col, lerp, smooth, TAU } from '../core/math';
import { noise3, rng, type Rng } from '../core/rng';
import { M } from '../render/materials';
import type { Col, Colliders } from './colliders';

type V = THREE.Vector3;
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** A growable vertex buffer in the layout the toon shader expects. */
export class Buf {
  n = 0; ni = 0; cap = 256; capi = 768;
  pos = new Float32Array(256 * 3); nor = new Int8Array(256 * 4); uv: Int16Array | Uint16Array; col = new Uint8Array(256 * 4); mat = new Uint8Array(256 * 4); base = new Float32Array(256);
  si: Uint8Array; sw: Uint8Array; idx = new Uint32Array(768);
  constructor(public leaf = false, public skin = false) {
    this.uv = leaf ? new Uint16Array(512) : new Int16Array(512);
    if (skin) { this.si = new Uint8Array(1024); this.sw = new Uint8Array(1024); }
  }
  private grow() {
    const g = (a: any, k: number) => { const b = new a.constructor(this.cap * 2 * k); b.set(a); return b; };
    this.pos = g(this.pos, 3); this.nor = g(this.nor, 4); this.uv = g(this.uv, 2); this.col = g(this.col, 4); this.mat = g(this.mat, 4); this.base = g(this.base, 1);
    if (this.skin) { this.si = g(this.si, 4); this.sw = g(this.sw, 4); }
    this.cap *= 2;
  }
  vert(): number { if (this.n >= this.cap) this.grow(); return this.n++; }
  tri(a: number, b: number, c: number) {
    if (this.ni + 3 > this.capi) { this.capi *= 2; const b2 = new Uint32Array(this.capi); b2.set(this.idx); this.idx = b2; }
    this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c;
  }
  geometry(stat: boolean): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), A = (a: any, k: number, norm = false) => new THREE.BufferAttribute(a.slice(0, this.n * k), k, norm);
    g.setAttribute('position', A(this.pos, 3)); g.setAttribute('normal', A(this.nor, 4, true)); g.setAttribute('uv', A(this.uv, 2, this.leaf));
    g.setAttribute('aCol', A(this.col, 4, true)); g.setAttribute('aMat', A(this.mat, 4));
    if (stat) g.setAttribute('aBase', A(this.base, 1));
    if (this.skin) { g.setAttribute('skinIndex', A(this.si, 4)); g.setAttribute('skinWeight', A(this.sw, 4, true)); }
    g.setIndex(new THREE.BufferAttribute(this.n < 65536 ? new Uint16Array(this.idx.subarray(0, this.ni)) : this.idx.slice(0, this.ni), 1));
    g.computeBoundingSphere(); if (stat) g.boundingSphere.radius += 1.5;
    return g;
  }
}

export interface SurfOpt { close?: boolean; /** Where the brush strokes start, instead of anywhere: for shaders that count on it. */ uv0?: [number, number]; /** Runs the brush strokes along v instead of round u. */ swap?: boolean; us?: number; vs?: number; flip?: boolean; /** Normals to use instead of the true ones, for faces and hair that should catch the light as one simple shape. */ nrm?: (u: number, v: number) => V; ao?: (u: number, v: number) => number; color?: (u: number, v: number) => void; weight?: (u: number, v: number, i: number) => void }

/** A pen that draws solids. Transform, colour and material are state, like a canvas context. */
export class Geo {
  S = new Buf(); F = new Buf(true); T = new Buf(true);
  m = new THREE.Matrix4(); private stack: THREE.Matrix4[] = [];
  c = [1, 1, 1]; id = 0; swayAmt = 0; emit = 0; snow = 0; base = 0; ground = false; wob = 0; aoK = 1;
  r: Rng = rng(1); cols: Colliders; variant = '';
  private bi = [0, 0, 0, 0]; private bw = [255, 0, 0, 0];
  /** Bones the next vertices follow: a, b with weight k for b; optionally a second pair c, d blended in by j. */
  bone(a: number, b = a, k = 0, c = a, d = a, l = 0, j = 0) { this.bi = [a, b, c, d]; this.bw = [(1 - k) * (1 - j), k * (1 - j), (1 - l) * j, l * j].map((w) => Math.round(w * 255)); return this; }
  private hue = 0; private hv: number | null = null; /** What kind of garment follows, for the creases drawn on it (people only; `mat` sets it back to 0). */ tag = 0;

  /** Somebody else's colours for the same clothes. Hair, skin and glass keep their own. */ dye: ((c: THREE.Color) => THREE.Color) | null = null;

  // ---- state
  color(hex: string | THREE.Color, jitter = 0): this {
    const k0 = typeof hex === 'string' ? col(hex) : hex, k = this.dye && this.id !== M.hair && this.id !== M.skin && this.id !== M.glass ? this.dye(k0) : k0, j = 1 + (jitter ? (this.r() - 0.5) * 2 * jitter : 0), w = jitter ? (this.r() - 0.5) * jitter * 0.5 : 0;
    this.c = [Math.sqrt(clamp(k.r * j * (1 + w))), Math.sqrt(clamp(k.g * j)), Math.sqrt(clamp(k.b * j * (1 - w)))]; return this;
  }
  mat(id: keyof typeof M, o: { sway?: number; emit?: number } = {}): this { this.id = M[id]; this.swayAmt = o.sway ?? 0; this.emit = o.emit ?? 0; this.tag = 0; return this; }
  set(id: keyof typeof M, hex: string | THREE.Color, jitter = 0, o: { sway?: number; emit?: number } = {}): this { return this.mat(id, o).color(hex, jitter); }
  /** How heavy the drawn outline is on what follows, 0 for none (people only; `mat` sets it back to 1). */
  line(w = 1): this { this.swayAmt = 1 - w; return this; }
  push() { this.stack.push(this.m.clone()); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  move(x: number, y: number, z: number) { this.m.multiply(new THREE.Matrix4().makeTranslation(x, y, z)); return this; }
  rot(x: number, y: number, z: number) { this.m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z, 'YXZ'))); return this; }
  scale(x: number, y = x, z = x) { this.m.multiply(new THREE.Matrix4().makeScale(x, y, z)); return this; }
  /** Runs `fn` with the origin moved and turned. */
  at(x: number, y: number, z: number, fn: () => void, ry = 0, rx = 0, rz = 0, s = 1) { this.push().move(x, y, z); if (rx || ry || rz) this.rot(rx, ry, rz); if (s !== 1) this.scale(s); fn(); return this.pop(); }
  /** Origin at `a`, y axis pointing to `b`. */
  along(a: V, b: V, fn: (len: number) => void) {
    const d = b.clone().sub(a), l = d.length() || 1e-3; d.divideScalar(l);
    this.push(); this.m.multiply(new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), d), v(1, 1, 1))); fn(l); return this.pop();
  }

  // ---- vertices
  private tmp = v();
  /** Adds a vertex given in local space; normals are filled in later or passed in world space. */
  private put(b: Buf, x: number, y: number, z: number, u: number, w: number, ao: number, raw = false): number {
    const t = this.tmp.set(x, y, z); if (!raw) t.applyMatrix4(this.m);
    if (this.wob) { const f = 0.9; t.x += noise3(t.x * f, t.y * f, t.z * f, 1) * this.wob; t.y += noise3(t.x * f, t.y * f, t.z * f, 2) * this.wob * 0.6; t.z += noise3(t.x * f, t.y * f, t.z * f, 3) * this.wob; }
    const i = b.vert(); b.pos[i * 3] = t.x; b.pos[i * 3 + 1] = t.y; b.pos[i * 3 + 2] = t.z;
    if (this.ground) ao *= lerp(0.55, 1, smooth(-0.1, 1.1, t.y - this.base));
    if (b.leaf) { b.uv[i * 2] = u * 65535; b.uv[i * 2 + 1] = w * 65535; } else { b.uv[i * 2] = clamp((u + this.hue) * 256, -32767, 32767); b.uv[i * 2 + 1] = clamp((w + (this.hv ?? this.hue * 0.7)) * 256, -32767, 32767); }
    b.col[i * 4] = this.c[0] * 255; b.col[i * 4 + 1] = this.c[1] * 255; b.col[i * 4 + 2] = this.c[2] * 255; b.col[i * 4 + 3] = clamp(ao * this.aoK) * 255;
    b.mat[i * 4] = this.id; b.mat[i * 4 + 1] = clamp(this.swayAmt) * 255; b.mat[i * 4 + 2] = clamp(this.emit) * 255; b.mat[i * 4 + 3] = this.snow ? 255 : this.tag;
    b.base[i] = this.base;
    if (b.skin) for (let q = 0; q < 4; q++) { b.si[i * 4 + q] = this.bi[q]; b.sw[i * 4 + q] = this.bw[q]; }
    return i;
  }
  private nrm(b: Buf, i: number, n: V) { b.nor[i * 4] = n.x * 127; b.nor[i * 4 + 1] = n.y * 127; b.nor[i * 4 + 2] = n.z * 127; }
  private wpos(b: Buf, i: number) { return v(b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2]); }

  /** The general curved surface: a grid of points from f(u, v), smooth normals, optional seam. */
  surf(nu: number, nv: number, f: (u: number, v: number) => V, o: SurfOpt = {}): this {
    const b = this.S, s = b.n, W = nu + 1, n = W * (nv + 1), N = new Float64Array(n * 3); this.hue = this.r() * 40; if (o.uv0) { this.hue = o.uv0[0]; this.hv = o.uv0[1]; }
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, w = j / nv, p = f(u, w); o.color?.(u, w);
      const tu = u * (o.us ?? 1), tw = w * (o.vs ?? 1), id = this.put(b, p.x, p.y, p.z, o.swap ? tw : tu, o.swap ? tu : tw, o.ao ? o.ao(u, w) : 1); o.weight?.(u, w, id);
    }
    const P = b.pos, flip = !!o.flip, face = (a: number, c: number, d: number) => {
      const i = (s + a) * 3, j = (s + c) * 3, k = (s + d) * 3, ax = P[i], ay = P[i + 1], az = P[i + 2], ux = P[j] - ax, uy = P[j + 1] - ay, uz = P[j + 2] - az, vx = P[k] - ax, vy = P[k + 1] - ay, vz = P[k + 2] - az;
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (flip) { x = -x; y = -y; z = -z; }
      if (x * x + y * y + z * z < 1e-14) return;
      a *= 3; c *= 3; d *= 3; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z; N[d] += x; N[d + 1] += y; N[d + 2] += z; if (flip) b.tri(i / 3, k / 3, j / 3); else b.tri(i / 3, j / 3, k / 3);
    };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i; face(a, a + W, a + 1); face(a + 1, a + W, a + W + 1); }
    if (o.close) for (let j = 0; j <= nv; j++) { const a = j * W * 3, c = a + nu * 3; for (let q = 0; q < 3; q++) N[c + q] = N[a + q] += N[c + q]; }
    for (const j of [0, nv]) { // poles: every copy of a collapsed row shares one normal
      const a = j * W; if (this.wpos(b, s + a).distanceToSquared(this.wpos(b, s + a + (nu >> 1))) > 1e-8) continue;
      for (let q = 0; q < 3; q++) { let sum = 0; for (let i = 0; i <= nu; i++) sum += N[(a + i) * 3 + q]; for (let i = 0; i <= nu; i++) N[(a + i) * 3 + q] = sum; }
    }
    const t = v(); for (let k = 0; k < n; k++) { if (o.nrm) t.copy(o.nrm((k % W) / nu, ((k / W) | 0) / nv)).transformDirection(this.m); else t.set(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]); this.nrm(b, s + k, t.lengthSq() ? t.normalize() : t.set(0, 1, 0)); }
    this.hv = null; return this;
  }
  /** Flat polygon (convex or not) from world-agnostic local points, counter-clockwise when seen from the front. */
  poly(pts: V[], ao = 1): this {
    const b = this.S, ids = pts.map((p) => 0); this.hue = this.r() * 40;
    const n = v(); for (let i = 0; i < pts.length; i++) { const a = pts[i], c = pts[(i + 1) % pts.length]; n.x += (a.y - c.y) * (a.z + c.z); n.y += (a.z - c.z) * (a.x + c.x); n.z += (a.x - c.x) * (a.y + c.y); }
    n.normalize(); const ax = Math.abs(n.y) > 0.7 ? v(1, 0, 0) : v(-n.z, 0, n.x).normalize(), ay = n.clone().cross(ax);
    const flat = pts.map((p) => new THREE.Vector2(p.dot(ax), p.dot(ay)));
    pts.forEach((p, i) => { ids[i] = this.put(b, p.x, p.y, p.z, flat[i].x, flat[i].y, ao); });
    const ts = pts.length === 3 ? [[0, 1, 2]] : pts.length === 4 ? [[0, 1, 2], [0, 2, 3]] : THREE.ShapeUtils.triangulateShape(flat, []);
    const A = this.wpos(b, ids[ts[0][0]]), wn = this.wpos(b, ids[ts[0][1]]).sub(A).cross(this.wpos(b, ids[ts[0][2]]).sub(A)).normalize();
    for (const [i, j, k] of ts) b.tri(ids[i], ids[j], ids[k]);
    for (const i of ids) this.nrm(b, i, wn);
    return this;
  }

  // ---- solids
  /** Box with softened edges. Origin at the centre of its base unless `mid`. */
  box(w: number, h: number, d: number, o: { b?: number; mid?: boolean; top?: number } = {}): this {
    const bv = Math.min(o.b ?? 0.03, w * 0.45, h * 0.45, d * 0.45), hx = w / 2, hz = d / 2, y0 = o.mid ? -h / 2 : 0, tp = o.top ?? 1, b = this.S; this.hue = this.r() * 40;
    const ids: number[] = [], N: V[] = [];
    // 8 corners x 3 faces: each corner keeps one vertex per face, and the chamfers share them
    for (let c = 0; c < 8; c++) {
      const sx = c & 1 ? 1 : -1, sy = c & 2 ? 1 : -1, sz = c & 4 ? 1 : -1, k = sy > 0 ? tp : 1;
      for (let f = 0; f < 3; f++) {
        const x = sx * (hx * k - (f === 0 ? 0 : bv)), y = y0 + (sy > 0 ? h : 0) - sy * (f === 1 ? 0 : bv), z = sz * (hz * k - (f === 2 ? 0 : bv));
        const lng = w > d; // grain runs along the longest side
        const uv = f === 0 ? (h > d ? [y, z] : [z, y]) : f === 1 ? (lng ? [x, z] : [z, x]) : h > w ? [y, x] : [x, y];
        ids.push(this.put(b, x, y, z, uv[0], uv[1], sy > 0 ? 1 : 0.86)); N.push(v());
      }
    }
    const q = (a: number, c: number, d2: number, e: number) => {
      const A = this.wpos(b, ids[a]), n = this.wpos(b, ids[c]).sub(A).cross(this.wpos(b, ids[e]).sub(A));
      const ctr = v(0, y0 + h / 2, 0).applyMatrix4(this.m), out = A.clone().sub(ctr);
      if (n.dot(out) < 0) { [c, e] = [e, c]; n.negate(); }
      b.tri(ids[a], ids[c], ids[d2]); b.tri(ids[a], ids[d2], ids[e]); return n.normalize();
    };
    const V3 = (c: number, f: number) => c * 3 + f;
    const faces: [number, number[]][] = [[0, [1, 3, 7, 5]], [0, [0, 4, 6, 2]], [1, [2, 6, 7, 3]], [1, [0, 1, 5, 4]], [2, [4, 5, 7, 6]], [2, [0, 2, 3, 1]]];
    for (const [f, cs] of faces) { const n = q(V3(cs[0], f), V3(cs[1], f), V3(cs[2], f), V3(cs[3], f)); for (const c of cs) N[V3(c, f)].copy(n); }
    if (bv > 0.004) {
      for (let c = 0; c < 8; c++) for (const [bit, f, g] of [[1, 1, 2], [2, 0, 2], [4, 0, 1]]) if (!(c & bit)) q(V3(c, f), V3(c | bit, f), V3(c | bit, g), V3(c, g));
      for (let c = 0; c < 8; c++) { const A = this.wpos(b, ids[V3(c, 0)]), n = this.wpos(b, ids[V3(c, 1)]).sub(A).cross(this.wpos(b, ids[V3(c, 2)]).sub(A)), out = A.sub(v(0, y0 + h / 2, 0).applyMatrix4(this.m)); if (n.dot(out) > 0) b.tri(ids[V3(c, 0)], ids[V3(c, 1)], ids[V3(c, 2)]); else b.tri(ids[V3(c, 0)], ids[V3(c, 2)], ids[V3(c, 1)]); }
    }
    N.forEach((n, i) => this.nrm(b, ids[i], n));
    return this;
  }
  /** Surface of revolution from [radius, height] pairs. Repeat a point for a hard edge. */
  lathe(prof: [number, number][], seg = 14, o: SurfOpt & { arc?: number; from?: number; flute?: (a: number) => number } = {}): this {
    let len = 0; prof.forEach((p, i) => { if (i) len += Math.hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]); }); const arc = o.arc ?? TAU, R = Math.max(...prof.map((p) => p[0]));
    return this.surf(seg, prof.length - 1, (u, w) => {
      const p = prof[Math.round(w * (prof.length - 1))], a = (o.from ?? 0) + u * arc, k = p[0] * (o.flute ? o.flute(a) : 1); return v(Math.cos(a) * k, p[1], Math.sin(a) * k);
    }, { close: arc >= TAU - 1e-3, us: R * arc, vs: len, ...o });
  }
  /** Tapered cylinder standing on the origin, edges softened, both ends closed. */
  cyl(r0: number, r1: number, h: number, seg = 12, b = 0.02): this {
    const k = Math.min(b, h * 0.4, Math.max(r0, r1) * 0.4), a = Math.max(r0 - k, 0), c = Math.max(r1 - k, 0);
    return this.lathe([[0, 0], [a, 0], [r0, Math.min(k, h / 2)], [r1, h - Math.min(k, h / 2)], [c, h], [0, h]], seg);
  }
  ball(rx: number, ry = rx, rz = rx, seg = 12): this {
    return this.surf(seg, Math.max(5, Math.round(seg * 0.6)), (u, w) => { const a = u * TAU, t = (w - 0.5) * Math.PI; return v(Math.cos(a) * Math.cos(t) * rx, Math.sin(t) * ry, Math.sin(a) * Math.cos(t) * rz); }, { close: true, us: rx * 4, vs: ry * 3 });
  }
  /** Half ball sitting on the origin. */
  dome(r: number, h = r, seg = 16, rows = 6, o: SurfOpt = {}): this {
    return this.surf(seg, rows, (u, w) => { const a = u * TAU, t = (w * Math.PI) / 2; return v(Math.cos(a) * Math.cos(t) * r, Math.sin(t) * h, Math.sin(a) * Math.cos(t) * r); }, { close: true, us: r * 6, vs: r * 1.6, ...o });
  }
  torus(R: number, r: number, seg = 24, side = 8, arc = TAU): this {
    return this.surf(seg, side, (u, w) => { const a = u * arc, t = w * TAU; return v(Math.cos(a) * (R + r * Math.cos(t)), r * Math.sin(t), -Math.sin(a) * (R + r * Math.cos(t))); }, { close: false, us: R * arc, vs: r * 6, flip: true });
  }
  /** Tube through points. `rad` gets 0..1 along it. */
  tube(pts: V[], rad: number | ((t: number) => number), seg = 8, o: { rows?: number; flat?: number; cap?: boolean; straight?: boolean } & SurfOpt = {}): this {
    const R = typeof rad === 'number' ? () => rad : rad, c = o.straight ? null : new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const rows = o.rows ?? (o.straight ? pts.length - 1 : Math.max(2, (pts.length - 1) * 3)), P: V[] = [], X: V[] = [], Y: V[] = [];
    for (let i = 0; i <= rows; i++) { if (c) P.push(c.getPoint(i / rows)); else { const k = (i / rows) * (pts.length - 1), a = Math.min(pts.length - 2, k | 0); P.push(pts[a].clone().lerp(pts[a + 1], k - a)); } }
    let up = Math.abs(P[1].clone().sub(P[0]).normalize().y) > 0.9 ? v(1, 0, 0) : v(0, 1, 0), len = 0;
    for (let i = 0; i <= rows; i++) { const t = P[Math.min(rows, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), x = up.clone().cross(t).normalize(); up = t.clone().cross(x).normalize(); X.push(x); Y.push(up); if (i) len += P[i].distanceTo(P[i - 1]); }
    const cap = o.cap ?? true, extra = cap ? 2 : 0;
    return this.surf(seg, rows + extra, (u, w) => {
      let i = Math.round(w * (rows + extra)), k = 1; if (cap) { if (i === 0) k = 0; else if (i === rows + 2) k = 0; i = clamp(i - 1, 0, rows); }
      const a = -u * TAU, r = R(i / rows) * k; return P[i].clone().addScaledVector(X[i], Math.cos(a) * r).addScaledVector(Y[i], Math.sin(a) * r * (o.flat ?? 1));
    }, { close: true, us: 6 * R(0.5), vs: len, ...o });
  }
  /** Straight timber between two points. */
  beam(a: V, b: V, w = 0.12, d = w, bv = 0.015): this { return this.along(a, b, (l) => this.box(w, l, d, { b: bv })); }
  rod(a: V, b: V, r0 = 0.04, r1 = r0, seg = 7): this { return this.along(a, b, (l) => this.cyl(r0, r1, l, seg, r0 * 0.3)); }
  rope(a: V, b: V, sag = 0.4, r = 0.02): this { const m = a.clone().lerp(b, 0.5); m.y -= sag; return this.tube([a, a.clone().lerp(m, 0.55).setY(lerp(a.y, m.y, 0.75)), m, b.clone().lerp(m, 0.55).setY(lerp(b.y, m.y, 0.75)), b], r, 5, { rows: 8 }); }
  /** Weathered stone: a ball with planes sliced off it and noise pressed in. */
  rock(rx: number, ry: number, rz: number, seed = 1, seg = 14, cuts = 9, rough = 0.1): this {
    const r = rng(seed * 7 + 3), pl = Array.from({ length: cuts }, () => { const n = v(r() - 0.5, r() * 0.9 - 0.35, r() - 0.5).normalize(); return { n, d: r.range(0.62, 0.92) }; });
    return this.surf(seg, Math.round(seg * 0.65), (u, w) => {
      const a = u * TAU, t = (w - 0.5) * Math.PI, p = v(Math.cos(a) * Math.cos(t), Math.sin(t), Math.sin(a) * Math.cos(t));
      for (const c of pl) { const k = p.dot(c.n) - c.d; if (k > 0) p.addScaledVector(c.n, -k); }
      p.multiplyScalar(1 + rough * noise3(p.x * 2.3 + seed, p.y * 2.3, p.z * 2.3, 5)); return p.set(p.x * rx, p.y * ry, p.z * rz);
    }, { close: true, us: rx * 5, vs: ry * 3.2 });
  }
  /** Extrudes a 2D outline (x, y) along z, with a softened rim. Origin in the middle of its depth. */
  extrude(out: [number, number][], depth: number, bv = 0.03): this {
    bv = Math.min(bv, depth * 0.4); // a bevel wider than the thing is thick would turn it inside out
    if (THREE.ShapeUtils.area(out.map((p) => new THREE.Vector2(...p))) < 0) out = [...out].reverse();
    const n = out.length, h = depth / 2, inset = out.map((p, i) => { const a = out[(i + n - 1) % n], c = out[(i + 1) % n], d1 = [p[0] - a[0], p[1] - a[1]], d2 = [c[0] - p[0], c[1] - p[1]], l1 = Math.hypot(d1[0], d1[1]) || 1, l2 = Math.hypot(d2[0], d2[1]) || 1; let nx = -(d1[1] / l1 + d2[1] / l2), ny = d1[0] / l1 + d2[0] / l2; const l = Math.hypot(nx, ny) || 1; return [p[0] + (nx / l) * bv, p[1] + (ny / l) * bv] as [number, number]; });
    this.poly(inset.map(([x, y]) => v(x, y, h))); this.poly([...inset].reverse().map(([x, y]) => v(x, y, -h)));
    for (let i = 0; i < n; i++) {
      const a = out[i], b = out[(i + 1) % n], ia = inset[i], ib = inset[(i + 1) % n];
      this.poly([v(a[0], a[1], h - bv), v(a[0], a[1], -h + bv), v(b[0], b[1], -h + bv), v(b[0], b[1], h - bv)]);
      this.poly([v(ia[0], ia[1], h), v(a[0], a[1], h - bv), v(b[0], b[1], h - bv), v(ib[0], ib[1], h)]); this.poly([v(ib[0], ib[1], -h), v(b[0], b[1], -h + bv), v(a[0], a[1], -h + bv), v(ia[0], ia[1], -h)]);
    }
    return this;
  }

  // ---- foliage cards
  private card(b: Buf, c: V, right: V, up: V, tile: number, n: V | null, ao: number, flip = false, lift = 0) {
    const e = 0.004, u0 = (tile % 8) / 8 + e, u1 = u0 + 0.125 - 2 * e, v0 = Math.floor(tile / 8) / 4 + e * 2, v1 = v0 + 0.25 - 4 * e, L = flip ? u1 : u0, Rr = flip ? u0 : u1, sw = this.swayAmt;
    const P = [[-1, -1, L, v1], [1, -1, Rr, v1], [1, 1, Rr, v0], [-1, 1, L, v0]].map(([x, y, u, w]) => { this.swayAmt = y > 0 ? sw : sw * lift; const p = c.clone().addScaledVector(right, x).addScaledVector(up, y); return this.put(b, p.x, p.y, p.z, u, w, ao); });
    this.swayAmt = sw;
    const nn = (n ?? right.clone().cross(up)).clone().transformDirection(this.m);
    for (const i of P) this.nrm(b, i, nn); b.tri(P[0], P[1], P[2]); b.tri(P[0], P[2], P[3]);
  }
  /** One leaf card, facing anywhere, lit as if it were part of a round mass (`n`). */
  leaf(c: V, right: V, up: V, tile: number, n: V, ao = 1, flip = false) { this.card(this.F, c, right, up, tile, n, ao, flip, 1); return this; }
  /** Small plant: `k` crossed cards standing on the origin. Hidden in the distance. */
  tuft(tile: number, w: number, h: number, k = 2, far = false) {
    const a0 = this.r() * Math.PI;
    for (let i = 0; i < k; i++) { const a = a0 + (i / k) * Math.PI, R = v(Math.cos(a) * w * 0.5, 0, Math.sin(a) * w * 0.5); this.card(far ? this.F : this.T, v(0, h * 0.48, 0), R, v((this.r() - 0.5) * 0.15 * h, h * 0.5, (this.r() - 0.5) * 0.15 * h), tile, v(0, 1, 0), far ? 0.9 : this.r(), this.r() < 0.5, 0); }
    return this;
  }
  /** A round clump of foliage. */
  clump(c: V, r: number, n: number, tile: number, size: number, o: { squash?: number; cx?: V; droop?: number } = {}) {
    const R = this.r, core = o.cx ?? c.clone().setY(c.y - r * 0.6);
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + R() * 0.8, k = Math.sqrt(1 - y * y), d = v(Math.cos(a) * k, y * (o.squash ?? 0.8), Math.sin(a) * k), p = c.clone().addScaledVector(d, r * R.range(0.55, 0.95));
      const nn = p.clone().sub(core).normalize(), face = d.clone().lerp(v(R() - 0.5, R() - 0.2, R() - 0.5), 0.45).normalize(); let up = v(0, 1, 0).addScaledVector(face, -face.y); if (up.lengthSq() < 0.05) up = v(1, 0, 0); up.normalize();
      const rt = up.clone().cross(face).normalize(), tw = (R() - 0.5) * 1.6, s = size * R.range(0.8, 1.2) * 0.5, u2 = up.clone().multiplyScalar(Math.cos(tw)).addScaledVector(rt, Math.sin(tw)), r2 = rt.clone().multiplyScalar(Math.cos(tw)).addScaledVector(up, -Math.sin(tw));
      if (o.droop) u2.y += o.droop;
      this.leaf(p, r2.multiplyScalar(s), u2.multiplyScalar(s), tile, nn, lerp(0.55, 1, smooth(-0.9, 0.6, d.y + (R() - 0.5) * 0.3)), R() < 0.5);
    }
    return this;
  }

  // ---- colliders, in the local space of the current transform (turned about y only)
  private cc(x: number, y: number, z: number) { const p = v(x, y, z).applyMatrix4(this.m), e = this.m.elements, s = Math.hypot(e[0], e[1], e[2]); return { p, s, c: e[0] / s, sn: -e[2] / s, sy: Math.hypot(e[4], e[5], e[6]) }; }
  hitBox(x: number, y: number, z: number, w: number, h: number, d: number, o: Partial<Col> = {}) { const k = this.cc(x, y, z); this.cols?.add({ t: 'b', x: k.p.x, z: k.p.z, y0: k.p.y, y1: k.p.y + h * k.sy, hx: (w / 2) * k.s, hz: (d / 2) * k.s, c: k.c, s: k.sn, ...o }, this.variant); return this; }
  hitCyl(x: number, y: number, z: number, r: number, h: number, o: Partial<Col> = {}) { const k = this.cc(x, y, z); this.cols?.add({ t: 'c', x: k.p.x, z: k.p.z, y0: k.p.y, y1: k.p.y + h * k.sy, r: r * k.s, ...o }, this.variant); return this; }
  /** Sloping top from height `ya` at -z to `yb` at +z. */
  hitRamp(x: number, y: number, z: number, w: number, d: number, ya: number, yb: number, o: Partial<Col> = {}) { const k = this.cc(x, y, z); this.cols?.add({ t: 'r', x: k.p.x, z: k.p.z, y0: k.p.y, y1: k.p.y + Math.max(ya, yb) * k.sy, ya: k.p.y + ya * k.sy, yb: k.p.y + yb * k.sy, hx: (w / 2) * k.s, hz: (d / 2) * k.s, c: k.c, s: k.sn, ...o }, this.variant); return this; }
  hitDome(x: number, y: number, z: number, r: number, h: number, o: Partial<Col> = {}) { const k = this.cc(x, y, z); this.cols?.add({ t: 'd', x: k.p.x, z: k.p.z, y0: k.p.y, y1: k.p.y + h * k.sy, r: r * k.s, ...o }, this.variant); return this; }
}
