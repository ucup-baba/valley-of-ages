import { clamp, wrapPi } from '../core/math';

/** Seconds, wrapped well before a small float loses count of the milliseconds. */
const clock = () => (performance.now() / 1000) % 4096;
/** Numbers from the other side, a frame at a time. They are played back a moment late, so that there is nearly always a frame on either side of now. */
export class Tape {
  private q: Float32Array[] = []; private off = 1e9; private out: Float32Array; /** How long ago the newest one was sent, more or less, in seconds. */ get age() { const l = this.q[this.q.length - 1]; return l ? clock() - this.off - l[0] : 99; }
  /** `turns` are angles, `quats` begin a quaternion, everything from `hard` on is taken as it is; the three numbers at `at` are a place, and a leap of `far` metres is a leap. */
  constructor(size: number, private o: { turns?: number[]; quats?: number[]; hard: number; at?: number; far?: number; snap?: [number, number]; /** Between two frames that differ in one of these there is nothing halfway. */ same?: number[] }) { this.out = new Float32Array(size); }
  put(v: DataView) { const f = new Float32Array(v.buffer, 4), l = this.q[this.q.length - 1]; if (l && l[0] - f[0] > 2000) this.clear(); else if (l && f[0] <= l[0]) return; const d = clock() - f[0]; this.off = Math.min(d, this.off + 0.002); if (d - this.off > 3) this.off = d; this.q.push(f); if (this.q.length > 16) this.q.shift(); }
  clear() { this.q.length = 0; this.off = 1e9; }
  /** How things stood `late` seconds ago. The frame returned is used again next time. */
  read(late = 0.085): Float32Array | null {
    const q = this.q, { o, out } = this; if (!q.length) return null; const t = clock() - this.off - late; while (q.length > 2 && q[1][0] <= t) q.shift(); const a = q[0], b = q[1] ?? a; let k = a === b ? 0 : clamp((t - a[0]) / (b[0] - a[0])); const i0 = o.at; if (i0 != null && Math.hypot(b[i0] - a[i0], b[i0 + 1] - a[i0 + 1], b[i0 + 2] - a[i0 + 2]) > (o.far ?? 6)) k = k < 1 ? 0 : 1; if (o.same?.some((i) => a[i] !== b[i])) k = k < 0.5 ? 0 : 1;
    const n = Math.min(out.length, a.length, b.length); for (let i = 0; i < o.hard; i++) out[i] = a[i] + (b[i] - a[i]) * k; for (let i = o.hard; i < n; i++) out[i] = k < 0.5 ? a[i] : b[i]; for (const i of o.turns ?? []) out[i] = a[i] + wrapPi(b[i] - a[i]) * k;
    if (o.snap) for (let i = o.snap[0]; i < o.snap[1]; i++) if (Math.abs(b[i] - a[i]) > 3) out[i] = k < 0.5 ? a[i] : b[i];
    for (const i of o.quats ?? []) { let d = 0, l = 0; for (let j = i; j < i + 4; j++) d += a[j] * b[j]; for (let j = i; j < i + 4; j++) { out[j] = a[j] + ((d < 0 ? -b[j] : b[j]) - a[j]) * k; l += out[j] ** 2; } l = Math.sqrt(l) || 1; for (let j = i; j < i + 4; j++) out[j] /= l; } return out;
  }
}
/** A sheet for such a frame: `kind` says what it is about. */
export function page(kind: number, size: number) { const bytes = new Uint8Array(4 + size * 4); bytes[0] = kind; return { bytes, f: new Float32Array(bytes.buffer, 4), stamp() { this.f[0] = clock(); return bytes; } }; }
