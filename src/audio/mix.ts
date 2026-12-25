import { clamp } from '../core/math';
import { settings } from '../core/settings';
import type { Bank } from './bank';

export interface XYZ { x: number; y: number; z: number }
export interface PlayOpts { at?: XYZ; g?: number; rate?: number; /** How much pitch wanders from one time to the next. */ jit?: number; /** Metres at which it is as loud as it gets. */ ref?: number; wet?: number; v?: number; a?: number; ui?: boolean; delay?: number; lp?: number; /** Where to send it instead. */ to?: AudioNode }
interface Loop { s: AudioBufferSourceNode; g: GainNode; p: PannerNode; want: number; rate: number; seen: number; idle: number }
/** How many different takes there are of the things one hears often. */
const TAKES: [RegExp, number][] = [[/^step\./, 6], [/^(paw|heavy|clop)$/, 4], [/^bird\./, 7], [/^(sheep|dog|goose|crow|croak)$/, 5], [/^(splash|stroke|land|calf|crab|gull|owl|ptero|rustle|whoosh|swish|hit|hup|raptor|wolf|yelp|bleep|hoo|chimes|rocks|creak|bubbles|plop|seal|dolphin)$/, 3], [/^(longneck|howl|mammoth|horse|elephant|cuckoo|page|jot|dig)$/, 2], [/^g\.(stomp|sweep|servo|cry\..+)$/, 3], [/^g\.(slam|chomp|thunder|firework)$/, 2], [/^t\.(clonk|feathers|knock)$/, 3]];
const takes = (n: string) => TAKES.find(([r]) => r.test(n))?.[1] ?? 1;
const curve = (v: number) => v ** 1.6;

/** The desk: buses, two rooms, ducking, and where everything is. */
export class Mix {
  master: GainNode; world: GainNode; ui: GainNode; musicIn: GainNode; hallIn: GainNode; valleyIn: GainNode; voiceIn: GainNode; ear = { x: 0, y: 0, z: 0 }; private vMusic: GainNode; private vVoice: GainNode; private vSfx: GainNode; private lpM: BiquadFilterNode; private lpW: BiquadFilterNode; private duckM: GainNode; private duckW: GainNode; private loops = new Map<string, Loop>(); private last = new Map<string, number>(); private frame = 0; private live = 0; private now: Record<string, number> = {}; hrtf = true;
  constructor(public ctx: AudioContext, public bank: Bank) {
    const c = ctx, gain = (v: number, to?: AudioNode) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, low = (to: AudioNode) => { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 20000; f.Q.value = 0.4; f.connect(to); return f; };
    const safe = c.createDynamicsCompressor(); safe.threshold.value = -9; safe.knee.value = 6; safe.ratio.value = 14; safe.attack.value = 0.003; safe.release.value = 0.22; safe.connect(c.destination); this.master = gain(0, safe);
    this.vMusic = gain(0, this.master); this.vVoice = gain(0, this.master); this.vSfx = gain(0, this.master); this.duckM = gain(1, this.vMusic); this.duckW = gain(1, this.vSfx); this.lpM = low(this.duckM); this.lpW = low(this.duckW); this.musicIn = gain(1, this.lpM); this.world = gain(1, this.lpW); this.ui = gain(1, this.vSfx); this.voiceIn = gain(1, this.vVoice); this.hallIn = gain(1); this.valleyIn = gain(1); this.levels();
  }
  /** The two rooms are heavy, so they come a moment later. */
  async rooms(small: boolean) {
    const c = this.ctx, put = async (ir: string, from: AudioNode, to: AudioNode, g: number) => { const t = await this.bank.load(ir); if (!t) return; const v = c.createConvolver(); v.normalize = false; v.buffer = this.fit(t.b); const o = c.createGain(); o.gain.value = g; from.connect(v); v.connect(o); o.connect(to); };
    await put('ir.valley', this.valleyIn, this.world, 0.9); if (small) { const o = c.createGain(); this.hallIn.connect(o); o.connect(this.valleyIn); } else await put('ir.hall', this.hallIn, this.musicIn, 0.95);
  }
  /** A room has to be measured at the desk's own rate. */
  private fit(b: AudioBuffer) { const R = this.ctx.sampleRate, k = b.sampleRate / R; if (k === 1) return b; const o = this.ctx.createBuffer(b.numberOfChannels, Math.floor(b.length / k), R); for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c), y = o.getChannelData(c); for (let i = 0; i < y.length; i++) { const p = i * k, j = p | 0, f = p - j; y[i] = (x[j] * (1 - f) + (x[j + 1] ?? 0) * f) * k; } } return o; }
  levels() { const t = this.ctx.currentTime, s = (g: GainNode, v: number) => g.gain.setTargetAtTime(v, t, 0.05); s(this.vMusic, curve(settings.music) * 1.8); s(this.vVoice, curve(settings.voice) * 1.35); s(this.vSfx, curve(settings.sfx) * 1.1); }
  private to(k: string, p: AudioParam, v: number, tc: number) { if (Math.abs((this.now[k] ?? -1) - v) < Math.max(0.004, Math.abs(v) * 0.01)) return; this.now[k] = v; p.setTargetAtTime(v, this.ctx.currentTime, tc); }
  /** `music` and `world` are how much is left of each; `dull` how far everything has gone behind a door, 0..1; `water` the same for being under it. */
  state(music: number, world: number, dull: number, water: number) { this.to('dm', this.duckM.gain, music, 0.22); this.to('dw', this.duckW.gain, world, 0.22); this.to('lm', this.lpM.frequency, 20000 * 0.045 ** Math.max(dull, water * 1.1), 0.14); this.to('lw', this.lpW.frequency, 20000 * 0.04 ** Math.max(dull * 0.7, water * 1.15), 0.1); }
  fade(v: number, tc: number) { this.to('master', this.master.gain, v, tc); }
  listen(p: XYZ, fx: number, fy: number, fz: number) {
    const L = this.ctx.listener as any; this.ear.x = p.x; this.ear.y = p.y; this.ear.z = p.z; const h = Math.hypot(fx, fz) || 1, ux = (-fx / h) * fy, uz = (-fz / h) * fy;
    if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = fx; L.forwardY.value = fy; L.forwardZ.value = fz; L.upX.value = ux; L.upY.value = h; L.upZ.value = uz; } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(fx, fy, fz, ux, h, uz); }
  }
  panner(at: XYZ, ref: number) { const p = this.ctx.createPanner(); p.panningModel = this.hrtf ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.1; p.maxDistance = 400; Mix.move(p, at); return p; }
  static move(p: PannerNode, at: XYZ) { if (p.positionX) { p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z; } else (p as any).setPosition(at.x, at.y, at.z); }
  far(at: XYZ) { return Math.hypot(at.x - this.ear.x, at.y - this.ear.y, at.z - this.ear.z); }
  /** Has every take of these made, before anyone wants them. */
  ready(names: string[]) { for (const n of names) for (let v = 0; v < takes(n); v++) void this.bank.load(n, 0, v); }
  /** One sound, once. */
  play(name: string, o: PlayOpts = {}): AudioBufferSourceNode | null {
    const c = this.ctx; if (c.state !== 'running') return null; const g = o.g ?? 1, ref = o.ref ?? 4, d = o.at ? this.far(o.at) : 0, att = o.at ? ref / (ref + 1.1 * Math.max(0, d - ref)) : 1; if (g * att < 0.01 || (this.live > 34 && g * att < 0.25)) return null;
    const n = takes(name); let v = o.v ?? 0; if (o.v == null && n > 1) { v = Math.floor(Math.random() * n); if (v === this.last.get(name)) v = (v + 1) % n; this.last.set(name, v); } let t = this.bank.get(name, o.a ?? 0, v); if (!t && v) t = this.bank.get(name, o.a ?? 0, 0); if (!t) return null;
    const s = c.createBufferSource(), a = c.createGain(), j = o.jit ?? 0.05, when = c.currentTime + (o.delay ?? 0); s.buffer = t.b; s.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() - 0.5) * 2 * j); a.gain.value = g * (1 + (Math.random() - 0.5) * 0.24 * Math.min(1, j * 20)); s.connect(a); let end: AudioNode = a;
    const lp = Math.min(o.lp ?? 20000, o.at ? 19000 * Math.exp(-d / 70) + 500 : 20000); if (lp < 15000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.3; end.connect(f); end = f; }
    if (o.at) { const p = this.panner(o.at, ref); end.connect(p); end = p; } end.connect(o.to ?? (o.ui ? this.ui : this.world)); if (!o.ui && !o.to && (o.wet ?? 0.16) > 0) { const w = c.createGain(); w.gain.value = (o.wet ?? 0.16) * (1 + Math.min(2.4, d / 26)); end.connect(w); w.connect(this.valleyIn); }
    this.live++; s.onended = () => { this.live--; end.disconnect(); }; s.start(when); return s;
  }
  /** A sound that goes on. Say every frame how loud it is; one that is not mentioned dies away. */
  loop(key: string, name: string, g: number, o: { at?: XYZ; ref?: number; rate?: number; wet?: number; tc?: number; ui?: boolean } = {}) {
    let l = this.loops.get(key); const c = this.ctx, t = c.currentTime, r = o.rate ?? 1; if (!l) { if (g < 0.004 || c.state !== 'running') return; const k = this.bank.get(name); if (!k) return; const s = c.createBufferSource(), a = c.createGain(); s.buffer = k.b; s.loop = true; s.playbackRate.value = r; a.gain.value = 0; s.connect(a); let p: PannerNode = null; if (o.at) { p = this.panner(o.at, o.ref ?? 4); a.connect(p); } const out = p ?? a; out.connect(o.ui ? this.ui : this.world); if (o.wet) { const w = c.createGain(); w.gain.value = o.wet; out.connect(w); w.connect(this.valleyIn); } s.start(t, Math.random() * k.b.duration); l = { s, g: a, p, want: 0, rate: r, seen: 0, idle: 0 }; this.loops.set(key, l); }
    l.seen = this.frame; if (Math.abs(g - l.want) > Math.max(0.003, l.want * 0.02)) { l.want = g; l.g.gain.setTargetAtTime(g, t, o.tc ?? 0.25); } if (Math.abs(r - l.rate) > 0.006) { l.rate = r; l.s.playbackRate.setTargetAtTime(r, t, 0.12); } if (l.p && o.at) Mix.move(l.p, o.at);
  }
  sweep(dt: number) { for (const [k, l] of this.loops) { if (l.seen !== this.frame && l.want > 0) { l.want = 0; l.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); } l.idle = l.want < 0.004 ? l.idle + dt : 0; if (l.idle > 2) { l.s.stop(); l.g.disconnect(); l.p?.disconnect(); this.loops.delete(k); } } this.frame++; }
  get stats() { return { live: this.live, loops: Object.fromEntries([...this.loops].map(([k, l]) => [k, +l.want.toFixed(3)])), mb: +(this.bank.size / 1e6).toFixed(1) }; }
}
export const near = (d: number, a: number, b: number) => 1 - clamp((d - a) / (b - a));
