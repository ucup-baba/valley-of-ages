import * as THREE from 'three';
import { G, on } from '../core/g';
import { inp } from '../core/input';
import { L, L2, tx, type Tx } from '../core/i18n';
import { settings } from '../core/settings';
import { portrait } from '../render/portrait';
import { WHO } from '../text/who';
import type { Feeling } from '../actors/human';
import type { Say, Word } from '../game/talk';
import { announce, clear, h, svg, ui } from './dom';
import { glyph } from './icons';
import { enter, leave } from './nav';
import { keepFace } from './journal';

const HORN = `<svg viewBox="0 0 96 96" aria-hidden="true"><path d="M30 60C36 44 50 26 82 14c4 14 3 34-6 44-14-6-30-6-42 6z" fill="#dcae4d" stroke="#5b3f10" stroke-width="2"/><path d="M82 14c-9 9-13 30-6 44" fill="none" stroke="#5b3f10" stroke-width="2"/><rect x="12" y="66" width="60" height="18" rx="2" fill="#7a4a2a" stroke="#3a2210" stroke-width="2"/><g class="cyl"><rect x="20" y="54" width="34" height="13" rx="3" fill="#a4693c" stroke="#3a2210" stroke-width="2"/><path d="M26 54v13M32 54v13M38 54v13M44 54v13" stroke="#3a2210" stroke-width="1.200"/></g><path d="M58 60h10v-6" fill="none" stroke="#dcae4d" stroke-width="3" stroke-linecap="round"/></svg>`;
const SEAL = `<svg viewBox="0 0 96 96" aria-hidden="true"><path d="M10 26h76v48H10z" fill="#fbf7ea" stroke="#8a7a55" stroke-width="2"/><path d="M10 26l38 28 38-28" fill="none" stroke="#8a7a55" stroke-width="2"/><circle cx="48" cy="55" r="9" fill="#b5342c"/><path d="M45 59v-8h3.500a2.500 2.500 0 0 1 0 5H45" fill="none" stroke="#f7d9cf" stroke-width="1.800"/></svg>`;
/** The box at the bottom: who, what they said, and what one might say back. The line itself is the "go on" button. */
export class Dialogue {
  el: HTMLElement; private face: HTMLElement; private who: HTMLElement; private line: HTMLButtonElement; private text: HTMLElement; private alt: HTMLElement; private more: HTMLElement; private opts: HTMLElement; private spans: HTMLElement[] = []; private faces = new Map<string, HTMLCanvasElement>(); private last = ''; private cam = new THREE.PerspectiveCamera(22, 1, 0.05, 400); private shown = false; private say: Say | null = null;
  constructor() {
    this.face = h('div', { class: 'face', attr: { 'aria-hidden': 'true' } }); this.who = h('div', { class: 'nm' }); this.text = h('p', { class: 't' }); this.alt = h('p', { class: 'alt' }); this.more = h('span', { class: 'more', attr: { 'aria-hidden': 'true' } });
    this.line = h<HTMLButtonElement>('button', { class: 'line', click: () => G.talk.press() }, this.who, this.text, this.alt, this.more); this.opts = h('div', { class: 'opts', attr: { role: 'group', 'aria-label': tx('What to say', 'Mau bilang apa') } });
    const skip = h('button', { class: 'skip', attr: { 'aria-label': tx('Skip this conversation', 'Lewati percakapan ini') }, click: () => G.talk.skip() }, tx('Skip', 'Lewati')); this.el = h('section', { class: 'talk off', attr: { role: 'dialog', 'aria-label': tx('Conversation', 'Percakapan') } }, this.opts, h('div', { class: 'plate sheet' }, this.face, this.line, skip)); ui().append(this.el);
    on('talk', () => this.open()); on('talkend', () => this.close()); on('line', (s: Say, w: Word[]) => this.show(s, w)); on('word', (i: number) => this.spans[i]?.classList.add('on')); on('lineall', () => { for (const s of this.spans) s.classList.add('on'); this.more.classList.add('ok'); }); on('ask', (o: Tx[]) => this.ask(o)); on('picked', () => this.noAsk()); on('hushline', () => this.el.classList.add('hush'));
    on('btn', (b: string, e?: KeyboardEvent) => { if (!e || !G.talk?.active) return; if (b === 'act') { const a = document.activeElement as HTMLElement; if (G.talk.live.ask) { if (this.opts.contains(a)) a.click(); } else G.talk.press(); inp.take('act'); } });
    addEventListener('keydown', (e) => { if (!G.talk?.live?.ask || e.repeat) return; const n = +e.key; if (n >= 1 && n <= G.talk.live.ask.opts.length) G.talk.pick(n - 1); }); document.getElementById('view').addEventListener('click', () => { if (G.talk?.active && !G.talk.live.ask) G.talk.press(); }); on('device', () => this.keys()); on('setting', (k: string) => { if (k === 'lang' && this.say) this.plain(this.say); });
  }
  private keys() { this.more.innerHTML = inp.device === 'touch' ? '<i class="tri"></i>' : `${glyph('act', L)}<i class="tri"></i>`; }
  private open() { this.faces.clear(); this.kept.clear(); this.last = ''; this.shown = true; this.keys(); this.noAsk(); this.el.classList.remove('off'); this.el.classList.add('hush'); enter(this.el, () => G.talk.skip(), { focus: null, free: false }); requestAnimationFrame(() => this.line.focus({ preventScroll: true, focusVisible: false } as any)); }
  private close() { this.shown = false; this.say = null; this.el.classList.add('off'); this.noAsk(); leave(this.el); }
  private plain(s: Say) { const t = L(s.t).replace(/\*/g, ''); clear(this.text).append(t); this.spans = []; this.alt.textContent = settings.both ? L2(s.t).replace(/\*/g, '') : ''; }
  private show(s: Say, words: Word[]) {
    this.say = s; const w = WHO[s.who], E = this.el; E.classList.remove('hush'); E.classList.toggle('wax', s.who === 'wax'); E.classList.toggle('note', s.who === 'note'); E.classList.toggle('me', s.who === 'merryn'); E.style.setProperty('--t', w.tint); this.noAsk(); this.more.classList.remove('ok');
    const key = s.who + s.feel; if (this.last !== key) { if (!this.last.startsWith(s.who)) clear(this.who).append(L(w.name)); this.last = key; clear(this.face); if (s.who === 'wax') this.face.append(svg(HORN)); else if (s.who === 'note') this.face.append(svg(SEAL)); else { const c = this.portrait(s.who, s.feel); if (c) this.face.append(c); } }
    clear(this.text); this.spans = words.map((q) => h(q.em ? 'em' : 'span', { class: 'w' }, q.s)); this.spans.forEach((e, i) => { if (i) this.text.append(' '); this.text.append(e); }); this.alt.textContent = settings.both ? L2(s.t).replace(/\*/g, '') : ''; E.classList.toggle('silent', !settings.subtitles && G.talk.recorded); announce(`${L(w.name)}: ${L(s.t).replace(/\*/g, '')}`);
  }
  /** A small picture of whoever is talking, with the face the line asks for. */
  private portrait(who: string, feel: Feeling): HTMLCanvasElement | null {
    const old = this.faces.get(who + feel); if (old) return old; const me = who === 'merryn', n = me ? null : G.cast.people[who]; if (!me && (!n || n.era !== G.era || !n.root.visible)) return null; const H = new THREE.Vector3(), body = me ? G.player.human : (n.human ?? n.robot), k = n?.robot ? 1.42 : body.scale * (body.L.head ?? 1); if (n?.robot) n.head(H); else body.eyes(H);
    // from the side they are turned to, close enough for the face to fill the frame
    const f = body.facing(new THREE.Vector3()), a = Math.atan2(f.x, f.z) + (me ? -0.34 : 0.34), d = 2.1, c = this.cam; c.position.set(H.x + Math.sin(a) * d, H.y + 0.06, H.z + Math.cos(a) * d); c.fov = 2 * Math.atan((0.215 * k + 0.02) / d) * 57.3; c.lookAt(H.x, H.y + 0.004 * k, H.z); const shot = (f: Feeling) => body.wear(f, () => portrait(G.r, [body.root], c, H, 288, WHO[who].tint)), cv = shot(feel); this.faces.set(who + feel, cv); if (!this.kept.has(who)) { this.kept.add(who); keepFace(who, feel === 'calm' || feel === 'happy' ? cv : shot('happy')); } return cv;
  }
  private kept = new Set<string>();
  private ask(o: Tx[]) { this.el.classList.remove('hush'); this.more.classList.remove('ok'); clear(this.opts); o.forEach((t, i) => this.opts.append(h('button', { class: 'opt', click: () => G.talk.pick(i) }, h('b', { attr: { 'aria-hidden': 'true' } }, String(i + 1)), h('span', {}, t, settings.both ? h('small', {}, L2(t)) : null)))); this.el.classList.add('asking'); requestAnimationFrame(() => (this.opts.firstElementChild as HTMLElement)?.focus({ preventScroll: true, focusVisible: inp.device !== 'touch' } as any)); announce(o.map((t) => L(t)).join('. ')); }
  private noAsk() { if (!this.el.classList.contains('asking')) return; this.el.classList.remove('asking'); clear(this.opts); if (this.shown) this.line.focus({ preventScroll: true, focusVisible: false } as any); }
}
