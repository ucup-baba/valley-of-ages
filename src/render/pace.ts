import { G, on } from '../core/g';
import { settings } from '../core/settings';
import { setCoverage } from './materials';
import { QUALITY } from './renderer';

const coarse = () => matchMedia('(pointer: coarse)').matches, small = () => Math.min(screen.width, screen.height) < 560;
/** A phone, near enough: smaller leaf pictures and a lighter valley to begin with. */
export const phone = () => coarse() && small();
/** Keeps the picture moving. Chooses a level, then the number of pixels, from how long frames really take. */
export class Pace {
  level: 'high' | 'low'; dpr = 1; private sum = 0; private n = 0; private bad = 0; private good = 0; private falls = 0; private rest = 2; private was: { a: number; level: 'high' | 'low'; dpr: number } | null = null; private capped = false;
  constructor() { this.reset(); on('setting', (k: string) => { if (k === 'quality') { this.reset(); this.apply(); } }); on('arrive', () => (this.rest = 2)); document.addEventListener('visibilitychange', () => (this.rest = 2)); }
  get max() { return Math.min(devicePixelRatio || 1, this.level === 'high' ? 1.5 : 1.25); }
  private reset() { const q = settings.quality, weak = phone() || ((navigator as any).deviceMemory ?? 8) <= 3; this.level = q === 'auto' ? (weak ? 'low' : 'high') : q; this.dpr = this.max; this.falls = 0; this.rest = 2; this.was = null; this.capped = false; }
  apply() { G.r.q = { ...QUALITY[this.level] }; setCoverage(G.r.q.msaa > 0); G.r.staticDirty = true; G.r.resize(innerWidth, innerHeight, this.dpr); }
  update(ms: number) {
    if (this.rest > 0) { this.rest -= ms / 1000; this.sum = this.n = 0; return; } if (settings.quality !== 'auto' || document.hidden || G.travel?.moving) return; if (ms > 120) return; this.sum += ms; if (++this.n < 70) return; const a = this.sum / this.n; this.sum = this.n = 0; G.paceMs = a;
    if (this.was) { const w = this.was; this.was = null; if (a > w.a * 0.93) { this.level = w.level; this.dpr = w.dpr; this.capped = true; this.apply(); this.rest = 1.5; return; } } // a slow screen, not a slow machine: put it back and leave it
    if (this.capped) return;
    if (a > 21.5) { this.good = 0; if (++this.bad >= 2) { this.bad = 0; this.falls++; this.was = { a, level: this.level, dpr: this.dpr }; if (this.dpr > 0.82 * Math.min(1, this.max)) this.dpr = Math.max(0.8 * Math.min(1, this.max), this.dpr * 0.84); else if (this.level === 'high') { this.level = 'low'; this.dpr = this.max; } else if (this.dpr > 0.6) this.dpr = Math.max(0.6, this.dpr * 0.88); else return; this.apply(); this.rest = 1.5; } }
    else { this.bad = 0; if (a < 17.4 && this.dpr < this.max && this.falls < 3 && ++this.good > 12) { this.good = 0; this.dpr = Math.min(this.max, this.dpr * 1.12); this.apply(); this.rest = 1.5; } }
  }
}
