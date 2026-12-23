import { G, on } from '../core/g';
import { L, type Tx } from '../core/i18n';
import { hash1, lerp } from '../core/math';
import { settings } from '../core/settings';
import { lineId, type Say, type Word } from '../game/talk';
import { WHO } from '../text/who';
import { fileOf } from './bank';
import { Mix, type XYZ } from './mix';

/** Two resonances for each vowel, against a plain "uh". */
const VOWEL: Record<string, [number, number]> = { a: [1.42, 0.86], e: [1.04, 1.2], i: [0.64, 1.42], o: [1.06, 0.62], u: [0.68, 0.6], y: [0.7, 1.34] };
const HISS = /^(s|sh|z|c|ch|f|th|x|j|sy)/i, STOP = /^(p|t|k|b|d|g|q|c)/i;
interface Mouth { o: OscillatorNode; n: AudioBufferSourceNode; nv: GainNode; amp: GainNode; f1: BiquadFilterNode; f2: BiquadFilterNode; f3: BiquadFilterNode; puff: GainNode; out: GainNode; pan: PannerNode | null; who: string; till: number }
/**
 * What people sound like. If a line has been recorded it is played; if not, the speaker mumbles it: one murmured
 * syllable for each written one, on the vowel that is written, in a voice of their own.
 */
export class Voices {
  private m: Mouth = null; private noise: AudioBuffer; private rise = false; private n = 0; private words = 1; private rec: { s: AudioBufferSourceNode; an: AnalyserNode; g: GainNode } = null;
  constructor(private mix: Mix) {
    const start = (b2: Say, w: Word[]) => { this.words = w.length; this.n = 0; this.rise = /\?/.test(L(b2.t)); if (!G.talk.recorded) this.speak(b2.who, this.where(b2.who), b2.who === 'wax'); };
    const c = mix.ctx, b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1103515245) + 12345) | 0; d[i] = ((s >>> 8) / 8388608 - 1) * 0.8; } this.noise = b;
    on('line', start); on('mumble', start);
    on('word', (i: number, w: Word, b2: Say) => { if (!G.talk.recorded) this.say(b2.who, w, i / Math.max(1, this.words - 1)); });
    on('lineall', () => this.hush()); on('hushline', () => this.hush()); on('talkend', () => this.hush());
    on('caption', (kind: string, t: Tx | string, sec: number) => { if (kind === 'thought' && settings.narrator && !G.talk.active) this.aloud('merryn', t, null, 0.42, sec); });
    on('callout', (id: string, t: Tx, at: XYZ) => this.aloud(id, t, at, 1.2, 4));
    G.talk.voice = (b2: Say) => this.recorded(b2.id);
  }
  private where(who: string): XYZ | null { if (who === 'merryn' || who === 'wax' || who === 'note') return null; const n = G.cast.people[who]; return n && n.era === G.era ? n.head() : null; }
  /** Opens a mouth: a buzz and a breath through three resonances. */
  private speak(who: string, at: XYZ | null, thin = false, g = 1) {
    this.hush(); const c = this.mix.ctx, v = WHO[who]?.v; if (!v || c.state !== 'running') return; const plain = settings.clearVoice, t = c.currentTime;
    const o = c.createOscillator(), n = c.createBufferSource(), nv = c.createGain(), amp = c.createGain(), out = c.createGain(), puff = c.createGain(), hp = c.createBiquadFilter(), bp = (f: number, q: number) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; return b; }, f1 = bp(v.f[0], 3.2), f2 = bp(v.f[1], 5), f3 = bp(v.f[1] * 1.62, 6), g1 = c.createGain(), g2 = c.createGain(), g3 = c.createGain();
    o.type = v.wave; o.frequency.value = v.hz; n.buffer = this.noise; n.loop = true; nv.gain.value = v.breath * 0.9; amp.gain.value = 0; puff.gain.value = 0; hp.type = 'highpass'; hp.frequency.value = 3200; g1.gain.value = 1.5; g2.gain.value = 0.95; g3.gain.value = plain ? 0.75 : 0.4; o.connect(amp); n.connect(nv); nv.connect(amp); for (const [f, k] of [[f1, g1], [f2, g2], [f3, g3]] as const) { amp.connect(f); f.connect(k); k.connect(out); } n.connect(hp); hp.connect(puff); puff.connect(out);
    out.gain.value = g * 3 * (who === 'wax' ? 0.42 : who === 'note' ? 0.6 : 1) * (v.wave === 'triangle' ? 1.7 : v.wave === 'square' ? 0.62 : 0.95); let end: AudioNode = out, pan: PannerNode = null;
    if (thin && !plain) { const b = c.createBiquadFilter(), h = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 2300; b.Q.value = 1.2; h.type = 'highpass'; h.frequency.value = 520; end.connect(h); h.connect(b); end = b; }
    if (at) { pan = this.mix.panner(at, 3.4); end.connect(pan); end = pan; } end.connect(this.mix.voiceIn); const w = c.createGain(); w.gain.value = plain ? 0.03 : 0.12; end.connect(w); w.connect(this.mix.valleyIn); o.start(t); n.start(t, 0.1); this.m = { o, n, nv, amp, f1, f2, f3, puff, out, pan, who, till: 0 };
  }
  /** One word: a syllable for every vowel in it, higher where it is stressed, lower towards the end of the line. */
  private say(who: string, w: Word, k: number) {
    const m = this.m, v = WHO[who]?.v; if (!m || !v) return; const c = this.mix.ctx, s = w.s.toLowerCase().replace(/[^a-z]/g, ''), syl = s.match(/[^aeiouy]*[aeiouy]+/g) ?? [s || 'a'], d = w.t / syl.length; let t = Math.max(c.currentTime + 0.01, m.till); const line = this.rise ? lerp(1, 1.24, k ** 3) : lerp(1.07, 0.88, k), kf = [v.f[0] / 500, v.f[1] / 1500];
    for (const [i, y] of syl.entries()) {
      const ch = (y.match(/[aeiouy]/) ?? ['e'])[0], V = VOWEL[ch], h = hash1(y.charCodeAt(0) * 3.1 + this.n++ * 1.37), f = v.hz * line * (1 + (h - 0.5) * 2 * v.wob * 0.55) * (w.em ? 1.2 : 1) * (who === 'seven' ? 2 ** (Math.round((h - 0.5) * 6) / 12) : 1), loud = (w.em ? 1 : 0.74) * (i ? 0.86 : 1), L0 = Math.min(d, 0.26), a = 0.022, len = L0 * 0.82;
      const fr = m.o.frequency; fr.setTargetAtTime(f * 1.04, t, who === 'seven' ? 0.004 : 0.018); fr.setTargetAtTime(f * (who === 'seven' ? 1 : 0.95), t + len * 0.5, 0.05); m.f1.frequency.setTargetAtTime(500 * V[0] * kf[0], t, 0.022); m.f2.frequency.setTargetAtTime(1500 * V[1] * kf[1], t, 0.026); m.f3.frequency.setTargetAtTime(2500 * (0.8 + 0.2 * V[1]) * Math.sqrt(kf[1]), t, 0.03);
      const g = m.amp.gain, st = STOP.test(y) ? 0.024 : 0; g.setTargetAtTime(0, t, 0.008); g.setTargetAtTime(loud * 0.5, t + st, a); g.setTargetAtTime(loud * 0.36, t + st + len * 0.45, 0.05); g.setTargetAtTime(0.012, t + len, 0.022);
      if (HISS.test(y) || st) { const p = m.puff.gain, q = HISS.test(y) ? 0.085 : 0.05; p.setValueAtTime(0.0001, t); p.linearRampToValueAtTime(q * loud, t + 0.008); p.setTargetAtTime(0, t + (HISS.test(y) ? 0.05 : 0.012), 0.014); } t += L0;
    } m.till = t;
  }
  /** Somebody speaking outside a conversation: a thought, or a shout across the grass. */
  private aloud(who: string, t: Tx | string, at: XYZ | null, g: number, sec: number) {
    const en = Array.isArray(t) ? t[0] : t, text = (Array.isArray(t) ? L(t as Tx) : (t as string)).replace(/\*/g, ''); if (!text || this.mix.ctx.state !== 'running') return; const id = lineId(who, en), url = this.file(id); if (url) { void this.play(url, at, g); return; }
    this.speak(who, at, false, g); this.rise = /\?/.test(text); const v = WHO[who]?.v, ws = text.split(/\s+/).filter(Boolean), m = this.m; if (!m || !v) return; let all = 0; const len = ws.map((w) => { const syl = Math.max(1, (w.match(/[aeiouy]+/gi) ?? []).length), l = syl / Math.max(5.2, v.rate), p = /[.!?…]$/.test(w) ? 0.3 : /[,;:]$/.test(w) ? 0.14 : 0.03; all += l + p; return [l, p]; }), k = Math.min(1, (sec - 0.4) / all); const step = (i: number) => { if (this.m !== m) return; if (i >= ws.length) { setTimeout(() => { if (this.m === m) this.hush(); }, 260); return; } this.say(who, { s: ws[i], em: false, t: len[i][0] * k, gap: 0 }, i / Math.max(1, ws.length - 1)); setTimeout(() => step(i + 1), (len[i][0] + len[i][1]) * k * 1000); }; step(0);
  }
  private file(id: string) { return settings.lang === 'id' ? fileOf('voice', `id/${id}`) : fileOf('voice', id); }
  private async play(url: string, at: XYZ | null, g: number, until?: () => boolean) { const c = this.mix.ctx; try { const r = await fetch(url), b = await c.decodeAudioData(await r.arrayBuffer()); if (until?.()) return null; const s = c.createBufferSource(), an = c.createAnalyser(), o = c.createGain(); an.fftSize = 512; s.buffer = b; o.gain.value = g; s.connect(an); an.connect(o); let end: AudioNode = o; if (at) { const p = this.mix.panner(at, 3.4); end.connect(p); end = p; } end.connect(this.mix.voiceIn); s.start(); this.rec = { s, an, g: o }; return { b, s, an }; } catch { return null; } }
  /** For the conversation: a recording to follow, or nothing, and then it mumbles. */
  private recorded(id: string) {
    const url = this.file(id); if (!url || this.mix.ctx.state !== 'running') return null; let stopped = false, got: { b: AudioBuffer; s: AudioBufferSourceNode; an: AnalyserNode } = null; const buf = new Float32Array(512), who = id.split('-')[0], r = { dur: 0, ready: false, failed: false, env: () => { if (!got) return 0; got.an.getFloatTimeDomainData(buf); let e = 0; for (const v of buf) e += v * v; return Math.min(1, Math.sqrt(e / buf.length) * 5); }, stop: () => { stopped = true; try { got?.s.stop(); } catch { /* never started */ } } };
    this.hush(); void this.play(url, this.where(who), 1, () => stopped).then((x) => { if (x) { got = x; r.dur = x.b.duration; r.ready = true; } else r.failed = true; }); return r;
  }
  hush() { const m = this.m, t = this.mix.ctx.currentTime; if (!m) return; this.m = null; m.amp.gain.cancelScheduledValues(t); m.amp.gain.setTargetAtTime(0, t, 0.03); m.puff.gain.cancelScheduledValues(t); m.puff.gain.setTargetAtTime(0, t, 0.02); m.o.stop(t + 0.25); m.n.stop(t + 0.25); m.o.onended = () => { m.out.disconnect(); m.pan?.disconnect(); }; }
  get speaking() { return !!this.m; }
}
