/**
 * QR codes, drawn and read without help. Two valleys that want to meet have to tell each other where they are, and
 * on one Wi-Fi with nobody in between the only thing they can both look at is a screen.
 * Only what is needed for that: bytes, the two lighter grades of repair (L and M), versions 1 to 20.
 */
const PER = { L: [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28], M: [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26] };
const BLOCKS = { L: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8], M: [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16] };
type Grade = 'L' | 'M'; const MAX = 20;
/** Everything that is not a function pattern, in modules. */
const raw = (v: number) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
const room = (v: number, g: Grade) => Math.floor(raw(v) / 8) - PER[g][v] * BLOCKS[g][v];
const aligned = (v: number) => { if (v === 1) return []; const n = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, l = [6]; for (let p = v * 4 + 10; l.length < n; p -= step) l.splice(1, 0, p); return l; };
const MASK: ((x: number, y: number) => boolean)[] = [(x, y) => (x + y) % 2 === 0, (_x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0, (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0];

// ---- the arithmetic of repair: a field of 256 numbers in which nothing is ever lost
const EXP = new Uint8Array(512), LOG = new Uint8Array(256); for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
const mul = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0), inv = (a: number) => EXP[255 - LOG[a]];
const divisor = (n: number) => { const r = new Uint8Array(n); r[n - 1] = 1; for (let i = 0, root = 1; i < n; i++, root = mul(root, 2)) for (let j = 0; j < n; j++) { r[j] = mul(r[j], root); if (j + 1 < n) r[j] ^= r[j + 1]; } return r; };
const rest = (data: Uint8Array, d: Uint8Array) => { const r = new Uint8Array(d.length); for (const b of data) { const f = b ^ r[0]; r.copyWithin(0, 1); r[r.length - 1] = 0; for (let i = 0; i < r.length; i++) r[i] ^= mul(d[i], f); } return r; };
/** Puts right what was read wrong, or gives up. `b` ends in `n` check bytes. */
function mend(b: Uint8Array, n: number): boolean {
  const syn = new Uint8Array(n); let bad = false; for (let i = 0; i < n; i++) { let s = 0; for (const c of b) s = mul(s, EXP[i]) ^ c; syn[i] = s; if (s) bad = true; } if (!bad) return true;
  let C = [1], B = [1], L = 0, m = 1, bb = 1; for (let i = 0; i < n; i++) { let d = syn[i]; for (let j = 1; j <= L; j++) d ^= mul(C[j] ?? 0, syn[i - j]); if (!d) { m++; continue; } const T = C.slice(), k = mul(d, inv(bb)); while (C.length < B.length + m) C.push(0); for (let j = 0; j < B.length; j++) C[j + m] ^= mul(k, B[j]); if (2 * L <= i) { L = i + 1 - L; B = T; bb = d; m = 1; } else m++; }
  if (L * 2 > n) return false; const at: number[] = []; for (let i = 0; i < b.length; i++) { let s = 0; for (let j = 0; j <= L; j++) s ^= mul(C[j] ?? 0, EXP[((255 - i) * j) % 255]); if (!s) at.push(i); } if (at.length !== L) return false;
  const om = new Uint8Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j <= Math.min(i, L); j++) s ^= mul(C[j] ?? 0, syn[i - j]); om[i] = s; }
  for (const i of at) { const xi = EXP[(255 - i) % 255]; let nu = 0, de = 0; for (let k = n - 1; k >= 0; k--) nu = mul(nu, xi) ^ om[k]; for (let j = 1; j <= L; j += 2) { let t = C[j] ?? 0; for (let k = 0; k < j - 1; k++) t = mul(t, xi); de ^= t; } if (!de) return false; b[b.length - 1 - i] ^= mul(EXP[i % 255], mul(nu, inv(de))); }
  for (let i = 0; i < n; i++) { let s = 0; for (const c of b) s = mul(s, EXP[i]) ^ c; if (s) return false; } return true;
}

/** The parts every code of this size has in common: 1 dark, 0 light, and which modules they take up. */
function frame(v: number) {
  const n = v * 4 + 17, on = new Uint8Array(n * n), fix = new Uint8Array(n * n), set = (x: number, y: number, d: boolean) => { if (x < 0 || y < 0 || x >= n || y >= n) return; on[y * n + x] = d ? 1 : 0; fix[y * n + x] = 1; };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  const A = aligned(v), l = A.length; for (let i = 0; i < l; i++) for (let j = 0; j < l; j++) if (!((i === 0 && j === 0) || (i === 0 && j === l - 1) || (i === l - 1 && j === 0))) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(A[i] + x, A[j] + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  for (let i = 0; i < 9; i++) { if (!fix[8 * n + i]) set(i, 8, false); if (!fix[i * n + 8]) set(8, i, false); if (i < 8) { set(n - 1 - i, 8, false); set(8, n - 1 - i, false); } } set(8, n - 8, true);
  if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const bits = (v << 12) | r; for (let i = 0; i < 18; i++) { const d = ((bits >>> i) & 1) === 1, a = n - 11 + (i % 3), b = Math.floor(i / 3); set(a, b, d); set(b, a, d); } }
  return { n, on, fix, set };
}
const formats = (g: Grade, mask: number) => { const d = ((g === 'L' ? 1 : 0) << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); return ((d << 10) | r) ^ 0x5412; };
/** Where the fifteen bits about the code itself are written, twice over: bit 0 first. */
const FORM1 = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]], form2 = (n: number) => Array.from({ length: 15 }, (_, i) => (i < 8 ? [n - 1 - i, 8] : [8, n - 15 + i]));
/** The way the bits run: up and down in pairs of columns, right to left. */
function* path(n: number, fix: Uint8Array): Generator<number> { for (let r = n - 1; r >= 1; r -= 2) { if (r === 6) r = 5; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const x = r - j, y = ((r + 1) & 2) === 0 ? n - 1 - k : k; if (!fix[y * n + x]) yield y * n + x; } } }

export interface Qr { n: number; /** Row by row, 1 is dark. */ on: Uint8Array }
export function encode(text: string): Qr {
  const data = new TextEncoder().encode(text); let v = 0, g: Grade = 'M'; const need = (q: number) => 4 + (q < 10 ? 8 : 16) + data.length * 8; for (let q = 1; q <= MAX && !v; q++) if (need(q) <= room(q, 'M') * 8 && q <= 11) v = q; if (!v) { g = 'L'; for (let q = 1; q <= MAX && !v; q++) if (need(q) <= room(q, 'L') * 8) v = q; } if (!v) throw new Error('too long for a code');
  const bits: number[] = [], put = (x: number, l: number) => { for (let i = l - 1; i >= 0; i--) bits.push((x >>> i) & 1); }; put(4, 4); put(data.length, v < 10 ? 8 : 16); for (const b of data) put(b, 8); const cap = room(v, g) * 8; put(0, Math.min(4, cap - bits.length)); while (bits.length % 8) bits.push(0); for (let p = 0xec; bits.length < cap; p ^= 0xec ^ 0x11) put(p, 8);
  const all = new Uint8Array(cap / 8); bits.forEach((b, i) => { all[i >> 3] |= b << (7 - (i & 7)); });
  const nb = BLOCKS[g][v], ne = PER[g][v], total = Math.floor(raw(v) / 8), short = Math.floor(total / nb), nshort = nb - (total % nb), d = divisor(ne), parts: Uint8Array[] = [], checks: Uint8Array[] = []; for (let i = 0, k = 0; i < nb; i++) { const l = short - ne + (i < nshort ? 0 : 1), p = all.slice(k, k + l); k += l; parts.push(p); checks.push(rest(p, d)); }
  const out: number[] = []; for (let i = 0; i <= short - ne; i++) for (const p of parts) if (i < p.length) out.push(p[i]); for (let i = 0; i < ne; i++) for (const c of checks) out.push(c[i]);
  const { n, on, fix } = frame(v); let k = 0; for (const at of path(n, fix)) { on[at] = k < out.length * 8 ? (out[k >> 3] >>> (7 - (k & 7))) & 1 : 0; k++; }
  let best: Uint8Array | null = null, low = 1e9; for (let m = 0; m < 8; m++) { const q = on.slice(); for (let i = 0; i < q.length; i++) if (!fix[i] && MASK[m](i % n, Math.floor(i / n))) q[i] ^= 1; const f = formats(g, m); for (const list of [FORM1, form2(n)]) list.forEach(([x, y], i) => { q[y * n + x] = (f >>> i) & 1; }); const p = ugliness(q, n); if (p < low) { low = p; best = q; } }
  return { n, on: best! };
}
/** How hard a pattern is on a camera: long runs, blocks, and things that look like a corner and are not. */
function ugliness(q: Uint8Array, n: number) {
  let p = 0, dark = 0; for (const b of q) dark += b; for (let a = 0; a < 2; a++) for (let i = 0; i < n; i++) { let run = 0, was = -1; let h = 0; for (let j = 0; j < n; j++) { const c = a ? q[j * n + i] : q[i * n + j]; if (c === was) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else { run = 1; was = c; } h = ((h << 1) | c) & 0x7ff; if (j >= 10 && (h === 0x5d0 || h === 0x05d)) p += 40; } }
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const c = q[y * n + x]; if (c === q[y * n + x + 1] && c === q[y * n + n + x] && c === q[y * n + n + x + 1]) p += 3; } return p + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
}

// ------------------------------------------------------------------------------------------------ reading one off a picture
interface P2 { x: number; y: number } interface Spot extends P2 { m: number; k: number }
/** Reads a grid of modules: undoes the mask, sorts the blocks, repairs, and spells it out. */
function decode(bit: (x: number, y: number) => number, n: number): string | null {
  const v = (n - 17) / 4; if (v < 1 || v > MAX || v % 1) return null; let g: Grade | null = null, mask = 0, near = 4;
  for (const list of [FORM1, form2(n)]) { let f = 0; list.forEach(([x, y], i) => { f |= bit(x, y) << i; }); for (const q of ['L', 'M'] as Grade[]) for (let m = 0; m < 8; m++) { let d = f ^ formats(q, m), c = 0; while (d) { d &= d - 1; c++; } if (c < near) { near = c; g = q; mask = m; } } } if (!g) return null;
  const { fix } = frame(v), nb = BLOCKS[g][v], ne = PER[g][v], total = Math.floor(raw(v) / 8), all = new Uint8Array(total); let k = 0; for (const at of path(n, fix)) { if (k >= total * 8) break; const x = at % n, y = Math.floor(at / n); all[k >> 3] |= (bit(x, y) ^ (MASK[mask](x, y) ? 1 : 0)) << (7 - (k & 7)); k++; }
  const short = Math.floor(total / nb), nshort = nb - (total % nb), parts = Array.from({ length: nb }, (_, i) => new Uint8Array(short + (i < nshort ? 0 : 1))); k = 0; for (let i = 0; i <= short - ne; i++) for (let j = 0; j < nb; j++) if (i < short - ne || j >= nshort) parts[j][i] = all[k++]; for (let i = 0; i < ne; i++) for (let j = 0; j < nb; j++) parts[j][parts[j].length - ne + i] = all[k++];
  const data: number[] = []; for (const p of parts) { if (!mend(p, ne)) return null; data.push(...p.subarray(0, p.length - ne)); }
  let at = 0; const take = (l: number) => { let r = 0; for (let i = 0; i < l; i++, at++) r = (r << 1) | ((data[at >> 3] >>> (7 - (at & 7))) & 1); return r; }; const out: number[] = []; while (at + 4 <= data.length * 8) { const mode = take(4); if (!mode) break; if (mode !== 4) return null; const l = take(v < 10 ? 8 : 16); if (at + l * 8 > data.length * 8) return null; for (let i = 0; i < l; i++) out.push(take(8)); }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(out)); } catch { return null; }
}
/** Four corners of the code to four places in the picture, and everything between. */
function warp(s: P2[], d: P2[]) {
  const sq = (p: P2[]) => { const [a, b, c, e] = p, dx1 = b.x - c.x, dx2 = e.x - c.x, dx3 = a.x - b.x + c.x - e.x, dy1 = b.y - c.y, dy2 = e.y - c.y, dy3 = a.y - b.y + c.y - e.y; const q = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / q, h = (dx1 * dy3 - dx3 * dy1) / q; return [b.x - a.x + g * b.x, e.x - a.x + h * e.x, a.x, b.y - a.y + g * b.y, e.y - a.y + h * e.y, a.y, g, h, 1]; };
  const m = sq(s), A = sq(d), I = [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]], T: number[] = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) T.push(A[r * 3] * I[c] + A[r * 3 + 1] * I[c + 3] + A[r * 3 + 2] * I[c + 6]);
  return (x: number, y: number): P2 => { const w = T[6] * x + T[7] * y + T[8]; return { x: (T[0] * x + T[1] * y + T[2]) / w, y: (T[3] * x + T[4] * y + T[5]) / w }; };
}
/** Looks for a code in a picture (RGBA, as a canvas gives it). Null when there is none, or it is too blurred to be sure of. */
export function read(px: Uint8ClampedArray, w: number, h: number): string | null {
  const lum = new Uint8Array(w * h); for (let i = 0, j = 0; i < lum.length; i++, j += 4) lum[i] = (px[j] * 77 + px[j + 1] * 151 + px[j + 2] * 28) >> 8;
  // light and dark are a matter of the neighbourhood
  const S = new Uint32Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += lum[y * w + x]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + row; } }
  for (const part of [12, 6, 24]) { const R = Math.max(8, Math.round(Math.min(w, h) / part)), dark = new Uint8Array(w * h); for (let y = 0; y < h; y++) { const y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1); for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1), sum = S[y1 * (w + 1) + x1] - S[y0 * (w + 1) + x1] - S[y1 * (w + 1) + x0] + S[y0 * (w + 1) + x0]; dark[y * w + x] = lum[y * w + x] * (x1 - x0) * (y1 - y0) < sum * 0.94 ? 1 : 0; } } const r = search(dark, w, h); if (r != null) return r; }
  return null;
}
function search(D: Uint8Array, w: number, h: number): string | null {
  const at = (x: number, y: number) => { const a = Math.round(x - 0.5), b = Math.round(y - 0.5); return a >= 0 && b >= 0 && a < w && b < h ? D[b * w + a] : 0; };
  /** One, one, three, one, one: is that a corner? Returns the size of a module. */
  const five = (r: number[]) => { const t = r[0] + r[1] + r[2] + r[3] + r[4]; if (t < 7 || !r[0] || !r[4]) return 0; const m = t / 7, e = m * 0.62; return Math.abs(r[0] - m) < e && Math.abs(r[1] - m) < e && Math.abs(r[2] - 3 * m) < 2.1 * e && Math.abs(r[3] - m) < e && Math.abs(r[4] - m) < e ? m : 0; };
  /** The same question along another line through that spot: from the middle outwards. */
  const cross = (cx: number, cy: number, dx: number, dy: number, lim: number) => { const r = [0, 0, 0, 0, 0], go = (s: number, k: number[]) => { let x = cx + (s > 0 ? dx : 0), y = cy + (s > 0 ? dy : 0); for (let q = 0; q < 3; q++) { const want = q === 1 ? 0 : 1; while (x >= 0 && y >= 0 && x < w && y < h && D[y * w + x] === want && r[k[q]] < lim) { r[k[q]]++; x += dx * s; y += dy * s; } } }; go(-1, [2, 1, 0]); const back = r[2]; go(1, [2, 3, 4]); const m = five(r); return m ? { m, o: (r[2] - back - back) / 2 + 0.5 } : null; };
  const spots: Spot[] = []; for (let y = 1; y < h; y += 2) { const r = [0, 0, 0, 0, 0]; let c = 0; for (let x = 0; x <= w; x++) { const b = x < w ? D[y * w + x] : 2; if (b === c) { r[4]++; continue; } if (c === 1) { const m = five(r); if (m) { const cx = Math.floor(x - r[4] - r[3] - r[2] / 2), v = cross(cx, y, 0, 1, m * 5); if (v && Math.abs(v.m - m) < m * 0.6) { const cy = y + v.o, u = cross(cx, Math.min(h - 1, Math.max(0, Math.floor(cy))), 1, 0, m * 5); if (u && cross(cx, Math.min(h - 1, Math.max(0, Math.floor(cy))), 1, 1, m * 5)) { const p = { x: cx + u.o, y: cy, m: (u.m + v.m) / 2, k: 1 }, o = spots.find((s) => Math.hypot(s.x - p.x, s.y - p.y) < s.m * 2.5 && Math.abs(s.m - p.m) < s.m * 0.6); if (o) { const t = o.k + 1; o.x += (p.x - o.x) / t; o.y += (p.y - o.y) / t; o.m += (p.m - o.m) / t; o.k = t; } else spots.push(p); } } } } r.shift(); r.push(1); c = b; } }
  const L = spots.filter((s) => s.k > 1).sort((a, b) => b.k - a.k).slice(0, 9), tries: { e: number; s: Spot[] }[] = [];
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) for (let k = j + 1; k < L.length; k++) { const t = [L[i], L[j], L[k]], d = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y), s = [d(t[1], t[2]), d(t[0], t[2]), d(t[0], t[1])], q = s.indexOf(Math.max(...s)), A = t[q], o = t.filter((_, z) => z !== q), a = d(A, o[0]), b = d(A, o[1]), m = (A.m + o[0].m + o[1].m) / 3; if (Math.min(a, b) < m * 12) continue; const e = Math.abs(a - b) / Math.max(a, b) + Math.abs(s[q] / Math.hypot(a, b) - 1) * 2 + (Math.max(A.m, o[0].m, o[1].m) / Math.min(A.m, o[0].m, o[1].m) - 1) * 0.5; if (e > 1.1) continue; const right = (o[0].x - A.x) * (o[1].y - A.y) - (o[0].y - A.y) * (o[1].x - A.x) > 0; tries.push({ e, s: right ? [A, o[0], o[1]] : [A, o[1], o[0]] }); }
  tries.sort((a, b) => a.e - b.e); for (const { s: [A, B, C] } of tries.slice(0, 5)) {
    const al = Math.atan2(B.y - A.y, B.x - A.x), be = Math.atan2(C.y - A.y, C.x - A.x), turned = (a: number) => Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) /* a slanting line through a square is longer */, m = ((A.m + B.m + C.m) / 3) * (turned(al) + turned(be)) * 0.5, dist = (Math.hypot(A.x - B.x, A.y - B.y) + Math.hypot(A.x - C.x, A.y - C.y)) / 2, guess = Math.round((dist / m + 7 - 17) / 4); for (const v of [0, -1, 1, -2, 2, -3, 3].map((d) => guess + d)) {
      if (v < 1 || v > MAX) continue; const n = v * 4 + 17, l = n - 7, ux = { x: (B.x - A.x) / l, y: (B.y - A.y) / l }, uy = { x: (C.x - A.x) / l, y: (C.y - A.y) / l }, corner = { x: B.x + C.x - A.x, y: B.y + C.y - A.y }; const src = [{ x: 3.5, y: 3.5 }, { x: n - 3.5, y: 3.5 }, { x: n - 3.5, y: n - 3.5 }, { x: 3.5, y: n - 3.5 }], ends: { s: P2; d: P2 }[] = [];
      if (v > 1) { // the small square near the fourth corner says how far the picture leans
        const px = A.x + ux.x * (l - 3) + uy.x * (l - 3), py = A.y + ux.y * (l - 3) + uy.y * (l - 3); let top = 0, bx = 0, by = 0, cnt = 0; const W = Math.min(9, 4 + v * 0.45); for (let oy = -W; oy <= W; oy += 0.34) for (let ox = -W; ox <= W; ox += 0.34) { const cx = px + ux.x * ox + uy.x * oy, cy = py + ux.y * ox + uy.y * oy; if (!at(cx, cy)) continue; let hit = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (at(cx + ux.x * a + uy.x * b, cy + ux.y * a + uy.y * b) === (Math.max(Math.abs(a), Math.abs(b)) === 1 ? 0 : 1)) hit++; const sc = hit - Math.hypot(ox, oy) * 0.12; if (sc > top + 0.45) { top = sc; bx = cx; by = cy; cnt = 1; } else if (sc > top - 0.45 && Math.hypot(cx - bx / cnt, cy - by / cnt) < m * 1.3) { bx += cx; by += cy; cnt++; } } if (top > 19.5) ends.push({ s: { x: n - 6.5, y: n - 6.5 }, d: { x: bx / cnt, y: by / cnt } });
      }
      ends.push({ s: src[2], d: corner }); for (const e of ends) { const f = warp([src[0], src[1], e.s, src[3]], [A, B, e.d, C]), r = decode((x, y) => { const p = f(x + 0.5, y + 0.5); return at(p.x, p.y); }, n); if (r != null) return r; }
    }
  }
  return null;
}
