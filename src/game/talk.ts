import { emit, G } from '../core/g';
import { inp } from '../core/input';
import { L, type Tx } from '../core/i18n';
import { save, touch } from '../core/state';
import type { Npc } from '../actors/npc';
import type { Feeling } from '../actors/human';
import { feelOf, listen, REST, settle } from './moods';
import { hold } from './interact';

export interface Say { k: 'say'; who: string; t: Tx; id: string; mood: number; /** The face it is said with. */ feel: Feeling }
export interface Ask { k: 'ask'; opts: Tx[] }
export type Beat = Say | Ask | number | (() => void);
export type Script = Generator<Beat, void, any>;
/** A name for a line, taken from its own first words, so that a recording can be found for it. */
export const lineId = (who: string, en: string) => `${who}-${en.toLowerCase().replace(/[*’'“”"]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').split('-').slice(0, 7).join('-')}`;
/** A voice: `const P = as('penhallow'); yield P('There you *are*.', 'Nah, *ini* dia.')`. */
export const as = (who: string) => (en: string, id: string, mood = 0, feel?: Feeling): Say => ({ k: 'say', who, t: [en, id], id: lineId(who, en), mood, feel: feel ?? feelOf(who, en, mood) });
export const ask = (...opts: Tx[]): Ask => ({ k: 'ask', opts });
/** True the first time only. */
export const once = (id: string) => { if (save.said.includes(id)) return false; save.said.push(id); touch(); return true; };
export const said = (id: string) => save.said.includes(id);
export interface Topic { when?: boolean; q: Tx; id: string; run: () => Script }
/** A handful of things to ask about. Asked ones drop to the bottom; the last choice always ends it. */
export function* hub(list: Topic[], bye: Tx, after: () => Script): Script {
  for (;;) { const l = list.filter((t) => t.when !== false && !said(t.id)).slice(0, 3); if (!l.length) break; const i = yield ask(...l.map((t) => t.q), bye); if (i >= l.length) break; once(l[i].id); yield* l[i].run(); }
  yield* after();
}

/** A recording of a line; it may still be on its way. */
export interface Take { dur: number; ready: boolean; failed: boolean; on?: boolean; wait?: number; env: () => number; stop: () => void }
export interface Word { s: string; em: boolean; t: number; gap: number }
/** Splits a line into words with *stress*, and works out how long each takes to say. */
export function words(s: string, rate = 5.6): Word[] {
  const out: Word[] = []; let em = false; for (const raw of s.split(/\s+/)) { if (!raw) continue; let w = raw; const start = w.startsWith('*') || w.startsWith('“*') || w.startsWith('‘*'); if (start) { em = true; w = w.replace('*', ''); } const end = w.includes('*'); w = w.replace('*', ''); const syl = Math.max(1, (w.match(/[aeiouy]+/gi) ?? []).length), stop = /[.!?…]["’”)]*$/.test(w) ? 0.34 : /[,;:]["’”)]*$/.test(w) ? 0.16 : 0.0; out.push({ s: w, em, t: (syl / rate) * (em ? 1.25 : 1), gap: 0.035 + stop }); if (end) em = false; } return out;
}
interface Live { npc: Npc | null; script: Script; line: Say | null; words: Word[]; i: number; t: number; pause: number; ask: Ask | null; full: boolean; done?: () => void; auto: boolean; held: number; scale: number; cast: Record<string, Npc | null>; frame: boolean }
/** Conversations: one line at a time, one word at a time. */
export class Talk {
  live: Live | null = null; /** A recorded line, when there is one: set by the audio side. */ voice: ((s: Say) => Take | null) | null = null; private rec: Take | null = null; private env = 0; private opened = 0;
  get active() { return !!this.live; }
  start(npc: Npc | null, script: Script, o: { done?: () => void; auto?: boolean; frame?: boolean } = {}) {
    if (this.live) return; const p = G.player; this.live = { npc, script, line: null, words: [], i: 0, t: 0, pause: 0.35, ask: null, full: true, done: o.done, auto: !!o.auto, held: 0, scale: 1, cast: {}, frame: o.frame !== false }; hold('talk', true); this.opened = G.time; p.frozen = true; p.goal = null;
    if (npc) { npc.attend = true; npc.to = null; const a = p.pos, b = npc.pos, d = Math.hypot(a.x - b.x, a.z - b.z), h = npc.height; if (o.frame !== false) G.cam.frameTalk(a, b, npc.seat ? h * 0.98 : Math.min(h, 1.62) * (npc.robot ? 0.95 : 0.98)); void d; this.turn = 0.5; }
    emit('talk', npc?.id ?? null);
  }
  private turn = 0;
  private next() {
    const l = this.live; if (!l) return; let a: any; this.rec?.stop(); this.rec = null;
    for (let n = 0; n < 400; n++) { const r = l.script.next(a); a = undefined; if (r.done) { this.end(); return; } const b = r.value as Beat; if (typeof b === 'function') { b(); if (!this.live) return; continue; } if (typeof b === 'number') { l.pause = b; l.line = null; l.full = true; emit('hushline'); return; } if (b.k === 'ask') { l.ask = b; l.line = l.line; emit('ask', b.opts); return; } this.say(b); return; }
  }
  private say(b: Say) { const l = this.live, rate = 5.6; l.line = b; l.ask = null; l.words = words(L(b.t), rate); l.i = 0; l.t = 0; l.full = false; l.held = 0; this.rec = this.voice?.(b) ?? null; l.scale = 1; const n = this.speaker(b.who); for (const q of Object.values(G.cast.people) as Npc[]) if (q !== n) q.env = 0; if (n) n.mood = b.mood; this.faces(b, l.words.reduce((s, w) => s + w.t + w.gap, 0.7)); emit('line', b, l.words); }
  /** The one who speaks wears the line; the one who listens takes it in. */
  private faces(b: Say, sec: number) { const l = this.live, me = G.player.human, n = this.speaker(b.who), o = l.npc, put = (h: any, f: Feeling) => { if (!h) return; const r = settle(f); h.feel(r); if (r !== f) h.feel(f, sec); }; if (b.who === 'merryn') { put(me, b.feel); put(o?.human ?? o?.robot, listen(b.feel)); } else { put(n?.human ?? n?.robot, b.feel); put(me, listen(b.feel)); } }
  private speaker(who: string): Npc | null { return this.live?.npc && this.live.npc.id === who ? this.live.npc : (G.cast.people[who] as Npc | undefined)?.era === G.era ? G.cast.people[who] : null; }
  /** True while the line being said has a recording. */ get recorded() { return !!this.rec; }
  /** The one button: finish the line, or go on to the next. */
  press() { inp.take('act'); inp.take('jump'); const l = this.live; if (!l || l.ask || G.time - this.opened < 0.25) return; if (!l.full) { this.finish(); return; } if (l.line) { l.pause = 0; this.next(); } }
  private finish() { const l = this.live; l.i = l.words.length; l.full = true; l.held = 0; this.rec?.stop(); this.rec = null; emit('lineall'); }
  pick(i: number) { const l = this.live; if (!l?.ask || i < 0 || i >= l.ask.opts.length) return; l.ask = null; emit('picked', i); let a: any = i; for (let n = 0; n < 400; n++) { const r = l.script.next(a); a = undefined; if (r.done) { this.end(); return; } const b = r.value as Beat; if (typeof b === 'function') { b(); if (!this.live) return; continue; } if (typeof b === 'number') { l.pause = b; l.line = null; l.full = true; return; } if (b.k === 'ask') { l.ask = b; emit('ask', b.opts); return; } this.say(b); return; } }
  /** Esc: on to the next choice, or the end. */
  skip() { const l = this.live; if (!l || l.ask) return; for (let n = 0; n < 400 && this.live && !this.live.ask; n++) this.next(); if (this.live?.ask && !this.live.line) emit('ask', this.live.ask.opts); }
  end() { const l = this.live; if (!l) return; this.rec?.stop(); this.rec = null; this.live = null; for (const n of Object.values(G.cast.people) as Npc[]) { n.attend = false; n.env = 0; n.mood = 0; (n.human ?? n.robot).feel(REST[n.id] ?? 'calm'); } G.player.human.feel('calm'); G.player.frozen = false; G.player.human.look = null; G.player.human.talk = 0; if (l.frame && l.npc && G.cam.shot) G.cam.to(null, 0.9); hold('talk', false); emit('talkend', l.npc?.id ?? null); l.done?.(); }
  update(dt: number) {
    const l = this.live; if (!l) return; if (this.turn > 0 && l.npc) { this.turn -= dt; const p = G.player, w = Math.atan2(l.npc.pos.x - p.pos.x, l.npc.pos.z - p.pos.z); let d = w - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); p.yaw += d * Math.min(1, dt * 9); }
    if (l.npc || !l.frame) { const n = l.line ? this.speaker(l.line.who) : null; if (n) n.env = this.env; } G.player.human.talk = l.line?.who === 'merryn' ? this.env : 0; G.player.human.look = l.npc ? l.npc.head() : null;
        if (!l.line && !l.ask) { l.pause -= dt; if (l.pause <= 0) this.next(); this.env = 0; return; }
    const R = this.rec; if (l.line && !l.full && R && !R.on) { if (R.ready) { R.on = true; l.scale = Math.max(0.2, R.dur / l.words.reduce((s, w) => s + w.t + w.gap, 0)); } else if (R.failed || (R.wait = (R.wait ?? 0) + dt) > 2.5) { R.stop(); this.rec = null; emit('mumble', l.line, l.words); } else { this.env = 0; return; } }
    if (l.line && !l.full) {
      l.t += dt / l.scale; let t = 0; for (let i = 0; i < l.words.length; i++) { const w = l.words[i]; if (l.t >= t && i >= l.i) { l.i = i + 1; emit('word', i, w, l.line); if (w.em) this.speaker(l.line.who)?.nudge(1); } if (l.t < t + w.t) { const q = (l.t - t) / w.t, syl = Math.max(1, Math.round(w.t * 5.6)); this.env = this.rec ? this.rec.env() : Math.max(0, Math.abs(Math.sin(q * Math.PI * syl)) ** 0.7 * (w.em ? 1 : 0.72)); break; } t += w.t + w.gap; this.env = 0; }
      if (l.t >= l.words.reduce((s, w) => s + w.t + w.gap, 0)) { l.full = true; l.held = 0; this.env = 0; emit('lineall'); }
    } else { this.env = 0; if (l.line && !l.ask && l.auto) { l.held += dt; if (l.held > 0.9 + l.words.length * 0.05) this.next(); } }
  }
}
