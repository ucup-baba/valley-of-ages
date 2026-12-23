import type { XZ } from '../world/layout';

const C = 2, HALF = 112, N = (2 * HALF) / C, OUT: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
const cell = (v: number) => Math.min(N - 1, Math.max(0, Math.floor((v + HALF) / C))), mid = (i: number) => (i + 0.5) * C - HALF;
/**
 * A way through the valley for somebody large. Looked for a few milliseconds at a time, so that nobody notices her thinking:
 * call `work` every frame until `done`. `path` stays null when there is no way.
 */
export class Route {
  done = false; path: XZ[] | null = null; private job: Generator<void>;
  constructor(from: XZ, to: XZ, free: (x: number, z: number) => boolean) { this.job = this.find(from, to, free); }
  work(ms = 2) { for (const till = performance.now() + ms; !this.done && performance.now() < till; ) this.done = !!this.job.next().done; return this.done; }
  private *find(a: XZ, b: XZ, free: (x: number, z: number) => boolean): Generator<void> {
    const s0 = cell(a[1]) * N + cell(a[0]), s1 = cell(b[1]) * N + cell(b[0]), bx = s1 % N, bz = (s1 / N) | 0, G = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), ok = new Uint8Array(N * N), shut = new Uint8Array(N * N);
    const good = (i: number) => { if (!ok[i]) { const x = mid(i % N), z = mid((i / N) | 0); ok[i] = Math.hypot(x - a[0], z - a[1]) < 4 || Math.hypot(x - b[0], z - b[1]) < 3 || free(x, z) ? 1 : 2; } return ok[i] === 1; }, left = (i: number) => { const dx = Math.abs((i % N) - bx), dz = Math.abs(((i / N) | 0) - bz); return Math.max(dx, dz) + 0.42 * Math.min(dx, dz); };
    const heap: [number, number][] = []; const push = (f: number, i: number) => { heap.push([f, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } }, pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let k = 0; for (;;) { let m = k; for (const c of [2 * k + 1, 2 * k + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top[1]; };
    G[s0] = 0; push(left(s0), s0); let n = 0, hit = false;
    while (heap.length) {
      const i = pop(); if (shut[i]) continue; shut[i] = 1; if (i === s1) { hit = true; break; } const x = i % N, z = (i / N) | 0;
      for (const [dx, dz, w] of OUT) { const u = x + dx, v = z + dz; if (u < 0 || v < 0 || u >= N || v >= N) continue; const j = v * N + u; if (shut[j] || !good(j)) continue; if (w > 1 && !(good(z * N + u) && good(v * N + x))) continue; const g = G[i] + w; if (g < G[j] - 1e-4) { G[j] = g; from[j] = i; push(g + left(j), j); } }
      if (++n % 12 === 0) yield;
    }
    if (!hit) return; const p: XZ[] = [[...b]]; for (let i = from[s1]; i >= 0 && i !== s0; i = from[i]) p.unshift([mid(i % N), mid((i / N) | 0)]); p.unshift([...a]);
    const clear = (p0: XZ, p1: XZ) => { const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), m = Math.ceil(l / 1.4); for (let k = 1; k < m; k++) { const x = p0[0] + ((p1[0] - p0[0]) * k) / m, z = p0[1] + ((p1[1] - p0[1]) * k) / m; if (Math.hypot(x - a[0], z - a[1]) > 4 && Math.hypot(x - b[0], z - b[1]) > 3 && !free(x, z)) return false; } return true; };
    const out: XZ[] = [p[0]]; for (let i = 0; i < p.length - 1; ) { let j = Math.min(p.length - 1, i + 14); while (j > i + 1 && !clear(p[i], p[j])) { j--; yield; } out.push(p[j]); i = j; yield; } this.path = out;
  }
}
/** Follows a path with an eye on what is a few metres ahead, so that corners are walked round and not turned at. */
export class Trail {
  private k = 0; private s = 0; constructor(public p: XZ[]) {}
  get end() { return this.p[this.p.length - 1]; }
  /** Metres still to go. */
  left(x: number, z: number) { let l = 0; const q = this.p; for (let i = this.k + 1; i < q.length - 1; i++) l += Math.hypot(q[i + 1][0] - q[i][0], q[i + 1][1] - q[i][1]); const n = q[Math.min(q.length - 1, this.k + 1)]; return l + Math.hypot(n[0] - x, n[1] - z); }
  /** The point `ahead` metres further along than whoever stands at x, z. */
  aim(x: number, z: number, ahead: number): XZ {
    const q = this.p; for (;;) { const a = q[this.k], b = q[this.k + 1]; if (!b) return this.end; const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2; this.s = Math.min(1, Math.max(this.s, t)); if (this.s >= 0.995 && this.k < q.length - 2) { this.k++; this.s = 0; continue; } break; }
    let i = this.k, a = q[i], b = q[i + 1], x0 = a[0] + (b[0] - a[0]) * this.s, z0 = a[1] + (b[1] - a[1]) * this.s; for (let l = ahead; ; ) { const d = Math.hypot(b[0] - x0, b[1] - z0); if (d >= l || i >= q.length - 2) { const f = d ? Math.min(1, l / d) : 1; return [x0 + (b[0] - x0) * f, z0 + (b[1] - z0) * f]; } l -= d; i++; a = b; b = q[i + 1]; [x0, z0] = a; }
  }
}
