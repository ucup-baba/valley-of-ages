import { dsp } from './dsp';

/** Recordings that came with the page, by folder. The build writes the list in, so the game never asks for a file that is not there. */
const FILES: Record<string, string[]> = (typeof window !== 'undefined' && (window as any).VOA_FILES) || {};
export const fileOf = (dir: 'music' | 'sounds' | 'voice', name: string) => { const f = FILES[dir]?.find((x) => x.replace(/\.\w+$/, '') === name); return f ? `${dir}/${f.split('/').map(encodeURIComponent).join('/')}` : null; };

export interface Take { b: AudioBuffer; /** Pitch it was made at, in Hz; 0 for a noise. */ f: number }
interface Job { m: { id: number; name: string; a: number; v: number }; done: (r: any) => void }
/** Makes sounds on request, away from the picture, and remembers them. */
export class Bank {
  private w: Worker = null; private local: ((m: any) => void) = null; private n = 0; private jobs = new Map<number, Job>(); private have = new Map<string, Take | null>(); private asked = new Map<string, Promise<Take | null>>(); private busy = false;
  constructor(private ctx: BaseAudioContext) {
    try { const url = URL.createObjectURL(new Blob([`const run=(${dsp.toString()})((m,t)=>postMessage(m,t));onmessage=(e)=>run(e.data);`], { type: 'text/javascript' })); this.w = new Worker(url); this.w.onmessage = (e) => this.got(e.data); this.w.onerror = (e) => { e.preventDefault(); this.alone(); }; } catch { this.alone(); }
  }
  /** No worker to be had: do the sums here, one sound at a time, between frames. */
  private alone() { this.w = null; this.local = dsp((m) => this.got(m)); this.next(); }
  private next() { if (this.busy || !this.local) return; const j = this.jobs.values().next().value as Job; if (!j) return; this.busy = true; setTimeout(() => { this.local(j.m); this.busy = false; this.next(); }, 4); }
  private got(r: any) { const j = this.jobs.get(r.id); if (!j) return; this.jobs.delete(r.id); j.done(r); }
  private make(name: string, a: number, v: number) {
    return new Promise<Take | null>((ok) => { const m = { id: ++this.n, name, a, v }; this.jobs.set(m.id, { m, done: (r) => { if (r.none) { ok(null); return; } const b = this.ctx.createBuffer(r.ch.length, r.ch[0].length, r.sr); r.ch.forEach((c: Float32Array<ArrayBuffer>, i: number) => b.copyToChannel(c, i)); ok({ b, f: r.f }); } }); if (this.w) this.w.postMessage(m); else this.next(); });
  }
  private async fetched(url: string) { try { const r = await fetch(url); if (!r.ok) return null; return { b: await this.ctx.decodeAudioData(await r.arrayBuffer()), f: 0 }; } catch { return null; } }
  static key(name: string, a = 0, v = 0) { return `${name}|${a}|${v}`; }
  load(name: string, a = 0, v = 0): Promise<Take | null> {
    const k = Bank.key(name, a, v), was = this.asked.get(k); if (was) return was; const url = name.startsWith('i.') ? null : (fileOf('sounds', `${name}.${v + 1}`) ?? fileOf('sounds', name));
    const p = (async () => { const t = (url ? await this.fetched(url) : null) ?? (await this.make(name, a, v)); this.have.set(k, t); return t; })(); this.asked.set(k, p); return p;
  }
  /** What is ready now. Asking for something new starts making it. */
  get(name: string, a = 0, v = 0): Take | null { const t = this.have.get(Bank.key(name, a, v)); if (t === undefined) void this.load(name, a, v); return t ?? null; }
  /** Lets go of notes nobody is about to play. */
  forget(keep: Set<string>) { for (const k of [...this.have.keys()]) if (k.startsWith('i.') && !keep.has(k)) { this.have.delete(k); this.asked.delete(k); } }
  get size() { let n = 0; for (const t of this.have.values()) if (t) n += t.b.length * t.b.numberOfChannels * 4; return n; }
}
