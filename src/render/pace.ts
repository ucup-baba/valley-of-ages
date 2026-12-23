import { clamp } from '../core/math';
import { G, on } from '../core/g';
import { onPhone } from '../core/phone';
import { settings } from '../core/settings';
import { setCoverage } from './materials';
import { QUALITY } from './renderer';

type Level = 'high' | 'low';
/** How sharp the picture was the last time, so that a good phone does not have to work its way up again. */
const KEY = 'voa.sharp', last = () => { try { return +(localStorage.getItem(KEY) ?? 0) || 0; } catch { return 0; } }, keep = (v: number) => { try { localStorage.setItem(KEY, v.toFixed(2)); } catch { /* it will find out again */ } };

/**
 * Keeps the picture moving. Chooses a level, then the number of pixels, from how long frames really take.
 * A phone starts with few pixels and is given more for as long as that costs it nothing, because small people need them; one step too many is taken back at once.
 */
export class Pace {
  level: Level; dpr = 1; private sum = 0; private n = 0; private bad = 0; private good = 0; private rest = 2; private long = 0; /** Seconds during which nothing is tried. */ private hold = 0;
  /** What there was before the last change, and how long frames took then. */ private was: { a: number; level: Level; dpr: number; up: boolean } | null = null;
  /** So many pixels were too many, and how long to wait before doubting that. */ private top = 9; private wait = 40;
  constructor() { this.reset(); on('setting', (k: string) => { if (k === 'quality') { this.reset(); this.apply(); } }); on('arrive', () => (this.rest = 2)); document.addEventListener('visibilitychange', () => (this.rest = 2)); }
  get max() { return Math.min(devicePixelRatio || 1, this.level === 'high' ? 1.5 : settings.quality === 'low' ? 1.25 : 2.25); }
  private get first() { return Math.min(this.max, this.level === 'high' ? 1.5 : 1.25); }
  private reset() { const q = settings.quality, weak = onPhone() || ((navigator as any).deviceMemory ?? 8) <= 3; this.level = q === 'auto' ? (weak ? 'low' : 'high') : q; this.dpr = this.first; if (q === 'auto' && this.level === 'low' && last()) this.dpr = clamp(last(), 0.8, this.max); this.rest = 2; this.hold = 0; this.was = null; this.top = 9; this.wait = 40; this.bad = this.good = 0; }
  apply() { G.r.q = { ...QUALITY[this.level] }; setCoverage(G.r.q.msaa > 0); G.r.staticDirty = true; this.size(); }
  private size() { G.r.resize(innerWidth, innerHeight, this.dpr); this.rest = 1.2; }
  update(ms: number) {
    if (this.rest > 0) { this.rest -= ms / 1000; this.sum = this.n = 0; return; } if (settings.quality !== 'auto' || document.hidden || G.travel?.moving) return; this.long = ms > 120 ? this.long + 1 : 0; if (this.long && this.long < 6) return; /* a hiccup, unless it goes on and on */ this.sum += ms; if (++this.n < 70 && this.sum < 2400) return; const a = this.sum / this.n; this.sum = this.n = 0; G.paceMs = a;
    const w = this.was; this.was = null;
    if (w?.up) { if (a > Math.max(17.1, w.a * 1.03)) { this.top = this.dpr; this.dpr = w.dpr; this.size(); return; } } // a step too far
    if (w && !w.up && a > w.a * 0.93) { const back = this.level !== w.level; this.level = w.level; this.dpr = w.dpr; this.top = 9; this.hold = this.wait; this.wait *= 2; if (back) this.apply(); else this.size(); return; } // a slow screen, not a slow machine: put it back, and leave it for a while
    if (w && this.level === 'low') keep(this.dpr); // that change was right
    if (this.hold > 0) { this.hold -= Math.max(1, (a * 70) / 1000); return; }
    const extra = this.level === 'low' && this.dpr > this.first * 1.02; // sharpness is a luxury, and never paid for with speed
    if (a > (extra ? 18.4 : 21.5)) { this.good = 0; if (++this.bad < 2) return; this.bad = 0; const least = 0.8 * Math.min(1, this.max), less = this.dpr * clamp(Math.sqrt(16 / a), 0.7, 0.88); this.was = { a, level: this.level, dpr: this.dpr, up: false }; this.top = this.dpr;
      if (this.dpr > least * 1.02) { this.dpr = Math.max(least, less); this.size(); } else if (this.level === 'high') { this.level = 'low'; this.dpr = this.first; this.top = 9; this.apply(); } else if (this.dpr > 0.6) { this.dpr = Math.max(0.6, less); this.size(); } else { this.was = null; return; }
      return; }
    this.bad = 0; if (a > 17.4) { this.good = 0; return; } const more = Math.min(this.max, this.dpr * 1.25, this.top * 0.92); this.good++;
    if (more > this.dpr * 1.04) { if (this.good >= 2) { this.good = 0; this.was = { a, level: this.level, dpr: this.dpr, up: true }; this.dpr = more; this.size(); } }
    else if (this.dpr < this.max * 0.99 && this.good > this.wait) { this.good = 0; this.wait *= 2; this.top *= 1.18; } // perhaps it was only a bad moment
  }
}
