import * as THREE from 'three';
import { G, on } from '../core/g';
import { fill, L, L2, tx, type Tx } from '../core/i18n';
import { inp } from '../core/input';
import { clamp } from '../core/math';
import { settings } from '../core/settings';
import { save } from '../core/state';
import type { Giant, Part } from '../game/giants';
import { GIANT } from '../text/giants';
import { announce, clear, cue, h, svg, ui } from './dom';
import { glyph } from './icons';
import { busy } from './nav';

const P = new THREE.Vector3();
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** Whoever is arguing with a house wants to know how the house is getting on. Also the lettering, when somebody makes an entrance. */
export class BossUi {
  private root: HTMLElement; private bar: HTMLElement; private name: HTMLElement; private epi: HTMLElement; private seg: HTMLElement[] = []; private lag: HTMLElement[] = []; private wind: HTMLElement; private word: HTMLElement; private aim: HTMLElement; private card: HTMLElement; private offer: HTMLButtonElement; private cut: HTMLElement; private end: HTMLElement;
  private g: Giant | null = null; private hp = 1; private late = 1; private film = false; private shown = false; /** What happens in a moment. */ private soon: { t: number; f: () => void }[] = []; private taught = 0;
  constructor(private say: (t: Tx, o?: { sec?: number; now?: boolean }) => void, private tally: (t: Tx) => void) {
    this.name = h('b', {}); this.epi = h('i', {}); const cells = [0, 1, 2].map(() => { const lag = h('s', {}), u = h('u', {}); this.lag.push(lag); this.seg.push(u); return h('span', { class: 'bcell' }, lag, u); });
    this.wind = h('u', {}); this.word = h('em', {}, GIANT.now); this.bar = h('div', { class: 'bossbar off', attr: { role: 'img' } }, h('div', { class: 'bn' }, this.name, this.epi), h('div', { class: 'bcells' }, ...cells), h('div', { class: 'bwind' }, this.wind), this.word);
    this.aim = h('div', { class: 'baim off', attr: { 'aria-hidden': 'true' } }, svg('<svg viewBox="-24 -24 48 48" width="48" height="48"><g fill="none" stroke-linecap="round"><path class="o" d="M-9 -17a19 19 0 0 0-8 8M9 -17a19 19 0 0 1 8 8M-9 17a19 19 0 0 1-8-8M9 17a19 19 0 0 0 8-8"/><path class="i" d="M-9 -17a19 19 0 0 0-8 8M9 -17a19 19 0 0 1 8 8M-9 17a19 19 0 0 1-8-8M9 17a19 19 0 0 0 8-8"/></g><path class="d" d="M0 -3.500L3.500 0 0 3.500-3.500 0z"/></svg>'));
    this.card = h('div', { class: 'bcard off', attr: { 'aria-hidden': 'true' } }); this.end = h('div', { class: 'bend off', attr: { 'aria-hidden': 'true' } }); this.cut = h('div', { class: 'cutin off', attr: { 'aria-hidden': 'true' } });
    this.offer = h<HTMLButtonElement>('button', { class: 'boffer off', attr: { tabindex: -1 }, click: () => inp.tap('attack') }); this.root = h('div', { class: 'titan' }, h('div', { class: 'lb t' }), h('div', { class: 'lb b' }), this.bar, this.aim, this.card, this.cut, this.offer, this.end); ui().append(this.root);
    on('giant', (g: Giant | null, what: string, _p: unknown, x?: any) => this.hear(g, what, x, _p as THREE.Vector3)); on('setting', (k: string) => { if (k === 'lang') this.g = null; });
  }
  private later(t: number, f: () => void) { this.soon.push({ t, f }); }
  private quiet() { this.soon.length = 0; for (const e of [this.card, this.cut, this.offer, this.end]) e.classList.add('off'); }
  /** Letters that arrive one after another. */
  private letters(t: string, cls: string) { return h('span', { class: cls }, ...t.split(' ').map((w, k) => h('span', { class: 'w' }, ...[...w].map((c, i) => h('span', { class: 'c', style: { '--i': String(i + k * 3) } }, c))))); }
  private hear(g: Giant | null, what: string, x?: any, at?: THREE.Vector3) {
    const R = this.root; if (g) R.style.setProperty('--bh', g.hex); switch (what) {
      case 'card': { clear(this.card).append(h('div', { class: 'slab' }), this.letters(L(g.name), 'bt'), h('span', { class: 'be' }, L(g.title)), ...(settings.both ? [h('span', { class: 'b2' }, `${L2(g.name)}. ${L2(g.title)}`)] : [])); this.card.classList.remove('off'); announce(`${L(g.name)}. ${L(g.title)}`); break; }
      case 'begin': this.quiet(); this.late = this.hp = 1; if (!(save.f.titans > 0) && settings.hints !== 'never') { this.taught = 1; this.later(1.2, () => this.say(GIANT.red, { sec: 5, now: true })); this.later(9, () => { if (this.g?.fighting) this.say(GIANT.guard, { sec: 5.5 }); }); } save.f.titans = (save.f.titans ?? 0) + 1; break;
      case 'topple': cue(this.word, 'go', 1500); if (this.taught === 1) { this.taught = 2; this.say(GIANT.down, { sec: 3.4, now: true }); } break;
      case 'phase': cue(this.bar, 'burst', 900); break;
      case 'offer': { const ring = svg(`<svg viewBox="0 0 100 100" class="ring"><circle cx="50" cy="50" r="44" class="r0"/><circle cx="50" cy="50" r="44" class="r1" pathLength="1" style="--p:${x}s"/></svg>`); clear(this.offer).append(h('span', { class: 'ok' }, ring, h('span', { class: 'gk', html: glyph('attack', L) })), h('span', { class: 'ot' }, h('b', {}, GIANT.now), h('i', {}, GIANT.offer))); this.offer.classList.remove('off'); announce(`${L(GIANT.now)} ${L(GIANT.offer)}`); break; }
      case 'cut': { this.quiet(); const lines = Array.from({ length: 30 }, (_, i) => { const r = (n: number) => { const s = Math.sin(i * n + 1.7) * 9173.1; return s - Math.floor(s); }; return h('i', { style: { top: (4 + 92 * r(12.9)).toFixed(1) + '%', width: (24 + 50 * r(4.1)).toFixed(0) + '%', height: (1 + 5 * r(7.7) ** 3).toFixed(1) + 'px', '--d': (-0.6 * r(3.3)).toFixed(2) + 's', '--s': (0.22 + 0.3 * r(9.3)).toFixed(2) + 's', opacity: (0.35 + 0.65 * r(2.2)).toFixed(2) } }); }); clear(this.cut).append(h('div', { class: 'band' }, ...lines), h('div', { class: 'ed e1' }), h('div', { class: 'ed e2' }), h('div', { class: 'ci c1' }), h('div', { class: 'ci c2' }), h('div', { class: 'glint' }), h('div', { class: 'mv' }, this.letters(L(GIANT.move[0]), 'm1'), this.letters(L(GIANT.move[1]) + '!', 'm2'), ...(settings.both ? [h('span', { class: 'm3' }, `${L2(GIANT.move[0])}: ${L2(GIANT.move[1])}`)] : []))); this.cut.classList.remove('off'); announce(`${L(GIANT.move[0])}: ${L(GIANT.move[1])}!`); break; }
      case 'glint': { P.copy(at!).project(G.r.camera); const q = this.cut.querySelector('.glint') as HTMLElement | null; if (q) { q.style.left = `${(50 + P.x * 50).toFixed(1)}%`; q.style.top = `${(50 - P.y * 50).toFixed(1)}%`; } cue(this.cut, 'shine', 700); break; } case 'launch': this.cut.classList.add('off'); break;
      case 'land': { const t = Math.round(g.clock), was = G.giants.best(g), best = was && was < t ? was : 0; this.later(1.0, () => { clear(this.end).append(this.letters(L(GIANT.settled), 'dt'), h('span', { class: 'dn' }, L(g.name)), h('span', { class: 'ds' }, fill(L(GIANT.time), { t: clock(t), n: g.blows }) + (best ? `, ${fill(L(GIANT.best), { t: clock(best) })}` : '')), ...(settings.both ? [h('span', { class: 'b2' }, L2(GIANT.settled))] : [])); this.end.classList.remove('off'); announce(`${L(GIANT.settled)}. ${L(g.name)}`); }); break; }
      case 'pat': this.later(0.2, () => this.end.classList.add('off')); break;
      case 'friend': this.quiet(); if (x && g !== G.giants.guest) this.later(1.2, () => this.tally(GIANT.tally(Object.keys(save.f.giants ?? {}).length))); break;
      case 'bored': this.quiet(); this.say(GIANT.bored, { sec: 3.4, now: true }); break; case 'over': this.quiet(); break;
    }
  }
  update(dt: number) {
    for (let i = this.soon.length - 1; i >= 0; i--) if ((this.soon[i].t -= dt) <= 0) this.soon.splice(i, 1)[0].f(); const T = G.giants, play = G.mode === 'play' && !busy() && !G.talk.active; if (!T) return; const on: Giant | null = play ? T.on : null, film = play && T.filming; if (film !== this.film) { this.film = film; this.root.classList.toggle('film', film); } this.root.classList.toggle('away', !play);
    const show = !!on && !film && on.st !== 'wait'; if (show !== this.shown) { this.shown = show; this.bar.classList.toggle('off', !show); } if (!show) { this.aim.classList.add('off'); if (!on) this.g = null; return; }
    if (this.g !== on) { this.g = on; this.name.textContent = L(on.name); this.epi.textContent = L(on.title); this.hp = -1; this.late = on.hp / on.max; const [a, b] = on.gates; [b, a - b, 1 - a].forEach((w, i) => { (this.seg[i].parentElement as HTMLElement).style.flexGrow = (w * 3).toFixed(3); }); }
    const q = clamp(on.hp / on.max); this.late = q > this.late ? q : Math.max(q, this.late - dt * (on.lastHit > 0.45 ? 0.35 : 0)); if (q !== this.hp) { if (q < this.hp) cue(this.bar, 'ow', 200); this.hp = q; this.bar.setAttribute('aria-label', L(tx(`${on.name[0]}, ${Math.ceil(q * 100)} percent`, `${on.name[1]}, ${Math.ceil(q * 100)} persen`))); }
    const [g1, g2] = on.gates; this.seg.forEach((u, i) => { const a = [0, g2, g1][i], w = [g2, g1, 1][i] - a; u.style.transform = `scaleX(${clamp((q - a) / w).toFixed(3)})`; this.lag[i].style.transform = `scaleX(${clamp((this.late - a) / w).toFixed(3)})`; }); this.wind.style.transform = `scaleX(${(on.stag / 100).toFixed(3)})`; this.bar.classList.toggle('down', on.st === 'stun');
    const t = G.brolly.target as unknown as Part | null, part = !!t && (t as any).part && t.solid; this.aim.classList.toggle('off', !part); if (part) { P.set(t.pos.x, t.pos.y + t.h * 0.5, t.pos.z).project(G.r.camera); const seen = P.z < 1; if (!seen) this.aim.classList.add('off'); this.aim.style.transform = `translate(${((P.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((0.5 - P.y * 0.5) * innerHeight).toFixed(1)}px)`; }
  }
}
